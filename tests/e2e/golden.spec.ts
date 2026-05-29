import { test, expect } from '@playwright/test';

// Golden path: an in-page bot (mirroring the proven `autoPlay` strategy — gate
// electricity, hold high-jumps over fire/blocks, swim/dive in water) completes
// the level in Practice mode and reaches the Win scene. Exercises the full
// Phaser + sim loop, every path type, and the win flow in a real browser.
// (Headless GPU can be slow, so we poll progress with a generous budget.)
test('bot reaches the Win scene in practice mode', async ({ page }) => {
  test.setTimeout(260_000);
  await page.goto('/');
  await page.waitForFunction(() => window.__tj?.currentScene() === 'menu', undefined, { timeout: 20_000 });

  await page.evaluate(() => {
    const tj = window.__tj as unknown as {
      start(d: string, p: boolean): void;
      snapshot(): { status: string; elapsedMs: number; player: { x: number; grounded: boolean; inWater: boolean } } | null;
      press(a: string, d: boolean): void;
    };
    const game = (window as unknown as { __game: { scene: { getScene(k: string): { world?: unknown } } } }).__game;
    tj.start('easy', true);

    const isElecOn = (h: { cycleMs?: number; onRatio?: number; phaseMs?: number }, t: number) => {
      const cycle = h.cycleMs ?? 2000;
      const on = h.onRatio ?? 0.5;
      const ph = h.phaseMs ?? 0;
      const tt = (((t + ph) % cycle) + cycle) % cycle;
      return tt < cycle * on;
    };
    const dangerous = (h: { kind: string }, t: number) => (h.kind === 'fire' ? true : isElecOn(h as never, t));

    let holdHigh = 0;
    let i = 0;
    const id = window.setInterval(() => {
      const s = tj.snapshot();
      if (!s) return;
      if (s.status !== 'playing') {
        window.clearInterval(id);
        return;
      }
      const scene = game.scene.getScene('Game') as {
        world?: { hazards: { kind: string; box: { x: number; w: number }; cycleMs?: number; onRatio?: number; phaseMs?: number }[]; blocks: { box: { x: number; w: number }; tall: boolean; floating?: boolean }[] };
      };
      const world = scene?.world;
      if (!world) return;

      const ps = s.player;
      const x = ps.x;
      const now = s.elapsedMs;
      tj.press('left', false);
      tj.press('right', true);
      tj.press('jump', false);
      tj.press('high', false);

      let gating = false;
      for (const h of world.hazards) {
        if (h.kind !== 'electricity') continue;
        if (x > h.box.x - 80 && x < h.box.x + h.box.w && !ps.inWater) {
          if (dangerous(h, now) || dangerous(h, now + 400)) gating = true;
        }
      }
      if (gating) {
        tj.press('right', false);
        i++;
        return;
      }
      if (ps.inWater) {
        const floatAhead = world.blocks.some((b) => b.floating && b.box.x + b.box.w > x && b.box.x < x + 170);
        tj.press('jump', floatAhead ? false : i % 12 < 3);
        holdHigh = 0;
        i++;
        return;
      }
      if (holdHigh > 0) {
        holdHigh--;
        tj.press('high', true);
        i++;
        return;
      }
      if (ps.grounded) {
        let bestLeft = Infinity;
        let found = false;
        const consider = (l: number, r: number) => {
          if (r <= x + 6 || l - x > 200) return;
          if (l < bestLeft) {
            bestLeft = l;
            found = true;
          }
        };
        for (const h of world.hazards) {
          if (h.kind === 'electricity') continue;
          consider(h.box.x, h.box.x + h.box.w);
        }
        for (const b of world.blocks) {
          if (b.floating) continue;
          consider(b.box.x, b.box.x + b.box.w);
        }
        if (found && bestLeft - x < 130 && bestLeft - x > -10) {
          tj.press('high', true);
          holdHigh = 26;
        }
      }
      i++;
    }, 16);
  });

  // Poll progress with a generous budget (headless GPU can run the loop slowly).
  let won = false;
  let lastPct = -1;
  let stalls = 0;
  for (let i = 0; i < 80; i++) {
    const st = await page.evaluate(() => {
      const s = window.__tj?.snapshot() as { player: { x: number }; goalX: number; elapsedMs: number; status: string } | null;
      return {
        scene: window.__tj?.currentScene(),
        pct: s ? Math.round((100 * s.player.x) / s.goalX) : -1,
        simSec: s ? Math.round(s.elapsedMs / 1000) : -1,
      };
    });
    if (st.scene === 'win') {
      won = true;
      break;
    }
    if (st.scene === 'gameover') throw new Error(`bot lost at ${st.pct}%`);
    // eslint-disable-next-line no-console
    console.log(`golden: scene=${st.scene} pct=${st.pct}% simSec=${st.simSec}`);
    stalls = st.pct <= lastPct ? stalls + 1 : 0;
    lastPct = st.pct;
    if (stalls >= 10) throw new Error(`bot stalled at ${st.pct}% for 30s`);
    await page.waitForTimeout(3000);
  }

  expect(won, `reached scene at the end`).toBe(true);
});

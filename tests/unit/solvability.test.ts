import { compileLevel } from '../../src/levels/compile';
import { LEVEL_01 } from '../../src/levels/level01';
import { DIFFICULTIES, type DifficultyId } from '../../src/config/difficulty';
import { Simulation } from '../../src/core/simulation';
import { autoPlay, STEP_MS } from '../../src/core/simHarness';
import { isHazardDangerous } from '../../src/core/hazards';
import { emptyIntents } from '../../src/core/types';
import type { Intents, SimEvent } from '../../src/core/types';

const DIFF_IDS: DifficultyId[] = ['easy', 'brave', 'super'];

// ---------------------------------------------------------------------------
// A capable, deterministic "oracle" controller used to PROVE LEVEL_01 is
// completable on every difficulty. It is stronger than the shipped autoPlay:
//   - jumps EARLY and HOLDS the high-jump for full apex (clears fire/blocks)
//   - waits on dry land in front of an electricity gate until it is OFF
//   - swims forward and dives under floating blocks in water
// Because the sim is fully deterministic, these results are 100% reproducible
// (no flakiness). See the NOTE below about the shipped autoPlay heuristic.
// ---------------------------------------------------------------------------
function makeOracle() {
  let holdHigh = 0;
  return function oracle(sim: Simulation, i: number): Intents {
    const ps = sim.snapshot.player;
    const x = ps.x;
    const t = sim.snapshot.elapsedMs;
    const it = emptyIntents();
    it.right = true;

    // Electricity gating: stop a safe distance before a gate and wait until it
    // is (and will stay) off before crossing.
    for (const h of sim.world.hazards) {
      if (h.kind !== 'electricity') continue;
      const left = h.box.x;
      const right = h.box.x + h.box.w;
      const waitX = left - 80;
      if (x > waitX && x < right && !ps.inWater) {
        if (isHazardDangerous(h, t) || isHazardDangerous(h, t + 400)) {
          it.right = false;
          it.left = false;
        }
      }
    }

    if (ps.inWater) {
      const floatingAhead = sim.world.blocks.some(
        (b) => b.floating && b.box.x + b.box.w > x && b.box.x < x + 170,
      );
      it.jump = floatingAhead ? false : i % 12 < 3;
      return it;
    }

    if (holdHigh > 0) {
      holdHigh--;
      // keeping highJump pressed across frames => the sim reads it as "held",
      // giving the full high-jump apex (variable jump height).
      it.highJump = true;
      return it;
    }
    if (!ps.grounded || !it.right) return it;

    // nearest land obstacle (non-floating block or fire) within range
    let bestLeft = Infinity;
    let found = false;
    const consider = (left: number, right: number) => {
      if (right <= x + 6) return;
      if (left - x > 200) return;
      if (left < bestLeft) {
        bestLeft = left;
        found = true;
      }
    };
    for (const h of sim.world.hazards) {
      if (h.kind === 'electricity') continue; // handled by gating
      consider(h.box.x, h.box.x + h.box.w);
    }
    for (const b of sim.world.blocks) {
      if (b.floating) continue;
      consider(b.box.x, b.box.x + b.box.w);
    }
    if (found && bestLeft - x < 130 && bestLeft - x > -10) {
      it.highJump = true;
      holdHigh = 24;
    }
    return it;
  };
}

interface OracleRun {
  sim: Simulation;
  events: SimEvent[];
  maxX: number;
}

function runOracle(diffId: DifficultyId, opts: { practice?: boolean } = {}): OracleRun {
  const diff = DIFFICULTIES[diffId];
  const world = compileLevel(LEVEL_01, diff);
  const sim = new Simulation(world, diff, opts);
  const oracle = makeOracle();
  const events: SimEvent[] = [];
  const maxSteps = Math.floor(240_000 / STEP_MS);
  let maxX = 0;
  for (let i = 0; i < maxSteps && sim.status === 'playing'; i++) {
    events.push(...sim.step(oracle(sim, i), STEP_MS));
    maxX = Math.max(maxX, sim.snapshot.player.x);
  }
  return { sim, events, maxX };
}

// ---------------------------------------------------------------------------
// THE KEY TEST — LEVEL_01 is completable on every difficulty.
// ---------------------------------------------------------------------------
describe('SOLVABILITY — LEVEL_01 is completable on every difficulty', () => {
  for (const id of DIFF_IDS) {
    it(`an ideal player finishes LEVEL_01 on "${id}"`, () => {
      const { sim, maxX } = runOracle(id);
      if (sim.status !== 'won') {
        // eslint-disable-next-line no-console
        console.error(
          `[solvability:${id}] status=${sim.status} maxX=${maxX.toFixed(1)} ` +
            `goalX=${sim.world.goalX.toFixed(1)} hearts=${sim.snapshot.hearts}`,
        );
      }
      expect(sim.status).toBe('won');
      expect(sim.result().completed).toBe(true);
      expect(sim.snapshot.player.x).toBeGreaterThanOrEqual(sim.world.goalX);
      expect(sim.snapshot.hearts).toBeGreaterThanOrEqual(1); // finishing means alive
    });
  }
});

// ---------------------------------------------------------------------------
// The shipped autoPlay bot (src/core/simHarness.ts) also completes the level on
// every difficulty. (Fixed during M6.5: the variable-jump "velocity cut" applied
// every airborne frame and collapsed tapped jumps; it was replaced with a
// gravity-multiplier low-jump, and the bot now HOLDS jumps for full height and
// jumps earlier.) This is what the E2E + greybox playthroughs rely on.
// ---------------------------------------------------------------------------
describe('autoPlay bot completes LEVEL_01 on every difficulty', () => {
  for (const id of DIFF_IDS) {
    it(`autoPlay finishes "${id}"`, () => {
      const diff = DIFFICULTIES[id];
      const world = compileLevel(LEVEL_01, diff);
      const sim = new Simulation(world, diff);
      autoPlay(sim);
      expect(sim.status).toBe('won');
      expect(sim.snapshot.player.x).toBeGreaterThanOrEqual(world.goalX);
    });
  }
});

// ---------------------------------------------------------------------------
// PRACTICE mode — no death, no monster catches.
// ---------------------------------------------------------------------------
describe('PRACTICE mode — no death, no monster catches', () => {
  it('runs LEVEL_01 with no monster:catch events and never goes "lost"', () => {
    const { sim, events } = runOracle('easy', { practice: true });
    expect(events.filter((e) => e.type === 'monster:catch').length).toBe(0);
    expect(events.filter((e) => e.type === 'level:lost').length).toBe(0);
    // practice has no death path => 'won' or still 'playing'
    expect(['won', 'playing']).toContain(sim.status);
  });

  it('pins proximity to "far" and reports practice in the snapshot', () => {
    const world = compileLevel(LEVEL_01, DIFFICULTIES.super);
    const sim = new Simulation(world, DIFFICULTIES.super, { practice: true });
    sim.step(emptyIntents(), STEP_MS);
    expect(sim.snapshot.practice).toBe(true);
    expect(sim.snapshot.proximity).toBe('far');
  });

  it('takes no hazard damage in practice (hearts stay full through the level)', () => {
    const { sim } = runOracle('brave', { practice: true });
    expect(sim.snapshot.hearts).toBe(DIFFICULTIES.brave.hearts);
  });

  it('the monster gap never updates in practice (stays at base gap)', () => {
    const diff = DIFFICULTIES.easy;
    const world = compileLevel(LEVEL_01, diff);
    const sim = new Simulation(world, diff, { practice: true });
    for (let i = 0; i < 200; i++) sim.step({ ...emptyIntents(), right: true }, STEP_MS);
    expect(sim.chase.gap).toBe(diff.monsterBaseGap);
  });
});

// ---------------------------------------------------------------------------
// WATER is never instant death.
// ---------------------------------------------------------------------------
describe('WATER is never instant death', () => {
  it('a heart is never lost purely from being in water (only from hazard/catch)', () => {
    const diff = DIFFICULTIES.easy;
    const world = compileLevel(LEVEL_01, diff);
    const sim = new Simulation(world, diff);
    const oracle = makeOracle();

    let everInWater = false;
    let waterOnlyLoss = false;
    const maxSteps = Math.floor(240_000 / STEP_MS);

    for (let i = 0; i < maxSteps && sim.status === 'playing'; i++) {
      const wasInWater = sim.snapshot.player.inWater;
      const before = sim.snapshot.hearts;
      const events = sim.step(oracle(sim, i), STEP_MS);
      const after = sim.snapshot.hearts;

      if (wasInWater || sim.snapshot.player.inWater) everInWater = true;
      if (after < before) {
        // every heart loss must be explained by a hazard hit or a monster catch
        const explained = events.some(
          (e) => e.type === 'hazard:hit' || e.type === 'monster:catch',
        );
        if (!explained) waterOnlyLoss = true;
      }
    }

    expect(everInWater).toBe(true); // sanity: the bot really did swim
    expect(waterOnlyLoss).toBe(false); // water alone never cost a heart
  });

  it('crossing the pond in practice keeps hearts full (no drowning)', () => {
    const diff = DIFFICULTIES.easy;
    const world = compileLevel(LEVEL_01, diff);
    const sim = new Simulation(world, diff, { practice: true });
    const oracle = makeOracle();

    let enteredWater = false;
    const maxSteps = Math.floor(240_000 / STEP_MS);
    for (let i = 0; i < maxSteps && sim.status === 'playing'; i++) {
      if (sim.snapshot.player.inWater) enteredWater = true;
      sim.step(oracle(sim, i), STEP_MS);
    }
    expect(enteredWater).toBe(true);
    expect(sim.snapshot.hearts).toBe(diff.hearts);
  });

  it('entering water never directly subtracts a heart (no water damage path)', () => {
    // Stronger: there is NO heart:lost event on a step whose only state change
    // was entering water (player:swim with no hazard/catch in the same batch).
    const diff = DIFFICULTIES.brave;
    const world = compileLevel(LEVEL_01, diff);
    const sim = new Simulation(world, diff);
    const oracle = makeOracle();

    let badSwimLoss = false;
    const maxSteps = Math.floor(240_000 / STEP_MS);
    for (let i = 0; i < maxSteps && sim.status === 'playing'; i++) {
      const events = sim.step(oracle(sim, i), STEP_MS);
      const swam = events.some((e) => e.type === 'player:swim');
      const lostHeart = events.some((e) => e.type === 'heart:lost');
      const hazardish = events.some(
        (e) => e.type === 'hazard:hit' || e.type === 'monster:catch',
      );
      if (swam && lostHeart && !hazardish) badSwimLoss = true;
    }
    expect(badSwimLoss).toBe(false);
  });
});

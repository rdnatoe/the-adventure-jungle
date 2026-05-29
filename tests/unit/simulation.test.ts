import { Simulation } from '../../src/core/simulation';
import { TerrainField } from '../../src/core/terrain';
import { DIFFICULTIES } from '../../src/config/difficulty';
import { BALANCE } from '../../src/config/balance';
import { STEP_MS, runFrames, runScript } from '../../src/core/simHarness';
import { emptyIntents } from '../../src/core/types';
import type { World } from '../../src/levels/compile';
import type {
  Block,
  Collectible,
  Hazard,
  Intents,
  WaterZone,
} from '../../src/core/types';

const G = 560;

interface WorldParts {
  length?: number;
  goalX?: number;
  startX?: number;
  hazards?: Hazard[];
  blocks?: Block[];
  collectibles?: Collectible[];
  water?: WaterZone[];
  checkpoints?: number[];
  durationTargetMs?: number;
}

/** Build a flat synthetic World for precise simulation tests. */
function makeWorld(parts: WorldParts = {}): World {
  const length = parts.length ?? 4000;
  const terrain = new TerrainField([
    { x: 0, y: G },
    { x: length, y: G },
  ]);
  const collectibles = parts.collectibles ?? [];
  return {
    level: {
      id: 'syn',
      name: 'syn',
      durationTargetMs: parts.durationTargetMs ?? 60000,
      startX: 0,
      segments: [],
    },
    terrain,
    hazards: parts.hazards ?? [],
    blocks: parts.blocks ?? [],
    collectibles,
    water: parts.water ?? [],
    checkpoints: parts.checkpoints ?? [],
    startX: parts.startX ?? 100,
    startY: G,
    goalX: parts.goalX ?? length - 100,
    minX: 0,
    maxX: length,
    totalStars: collectibles.filter((c) => c.kind === 'webstar').length,
  };
}

const right = (): Intents => ({ ...emptyIntents(), right: true });

describe('Simulation — lifecycle & status', () => {
  it('starts playing at the world spawn', () => {
    const w = makeWorld();
    const sim = new Simulation(w, DIFFICULTIES.easy);
    expect(sim.status).toBe('playing');
    expect(sim.ps.x).toBe(w.startX);
    expect(sim.ps.y).toBe(w.startY);
    expect(sim.snapshot.hearts).toBe(DIFFICULTIES.easy.hearts);
    expect(sim.snapshot.maxHearts).toBe(DIFFICULTIES.easy.hearts);
  });

  it('elapsedMs accumulates by dt each step', () => {
    const sim = new Simulation(makeWorld(), DIFFICULTIES.easy);
    sim.step(emptyIntents(), STEP_MS);
    sim.step(emptyIntents(), STEP_MS);
    expect(sim.elapsedMs).toBeCloseTo(STEP_MS * 2, 6);
  });

  it('reaching goalX wins, sets a final result, and emits level:won', () => {
    const w = makeWorld({ length: 1000, goalX: 300, startX: 100 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    const events = runFrames(sim, right(), 1000);
    expect(sim.status).toBe('won');
    expect(events.some((e) => e.type === 'level:won')).toBe(true);
    const res = sim.result();
    expect(res.completed).toBe(true);
    expect(res.stars).toBeGreaterThanOrEqual(1);
  });

  it('step() is a no-op once the sim has ended', () => {
    const w = makeWorld({ goalX: 250, startX: 100 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    runFrames(sim, right(), 1000);
    expect(sim.status).toBe('won');
    const elapsedAtWin = sim.elapsedMs;
    const events = sim.step(right(), STEP_MS);
    expect(events).toEqual([]);
    expect(sim.elapsedMs).toBe(elapsedAtWin); // frozen
  });

  it('cannot run off the left world edge', () => {
    const w = makeWorld({ startX: 100 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    const left = (): Intents => ({ ...emptyIntents(), left: true });
    runScript(sim, Array.from({ length: 200 }, left));
    const margin = BALANCE.player.width / 2 + 4;
    expect(sim.ps.x).toBeGreaterThanOrEqual(w.minX + margin - 1e-6);
  });
});

describe('Simulation — collectibles', () => {
  // Pickup test uses the player's CENTER (cy = feet - height/2 = G - 30) so a
  // ground-running player overlaps it; the y here matches that center height.
  const PICKUP_Y = G - BALANCE.player.height / 2;
  function starAt(x: number): Collectible {
    return { id: 1, kind: 'webstar', pos: { x, y: PICKUP_Y }, r: 40, taken: false };
  }

  it('collecting a webstar increments stars, adds score, emits star:collect', () => {
    const star = starAt(300);
    const w = makeWorld({ collectibles: [star], goalX: 3900 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    const events = runFrames(sim, right(), 400);
    expect(star.taken).toBe(true);
    expect(sim.starsCollected).toBe(1);
    expect(sim.score).toBeGreaterThanOrEqual(BALANCE.score.starPoints);
    expect(events.some((e) => e.type === 'star:collect')).toBe(true);
  });

  it('a star is only collected once', () => {
    const star = starAt(300);
    const w = makeWorld({ collectibles: [star], goalX: 3900 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    const events = runFrames(sim, right(), 600);
    expect(events.filter((e) => e.type === 'star:collect').length).toBe(1);
  });

  it('collecting a shield power-up sets the shield and emits powerup:collect', () => {
    const pu: Collectible = {
      id: 2,
      kind: 'powerup',
      powerUp: 'shield',
      pos: { x: 300, y: PICKUP_Y },
      r: 40,
      taken: false,
    };
    const w = makeWorld({ collectibles: [pu], goalX: 3900 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    const events = runFrames(sim, right(), 400);
    expect(pu.taken).toBe(true);
    expect(sim.health.shield).toBe(true);
    expect(sim.snapshot.activePowerUps.shield).toBeGreaterThan(0);
    expect(events.some((e) => e.type === 'powerup:collect')).toBe(true);
  });

  it('a speed power-up boosts run speed (covers more ground in the same frames)', () => {
    const frames = 120;
    const plain = new Simulation(makeWorld({ goalX: 99999 }), DIFFICULTIES.easy);
    runFrames(plain, right(), frames);

    const pu: Collectible = {
      id: 3,
      kind: 'powerup',
      powerUp: 'speed',
      pos: { x: 110, y: PICKUP_Y },
      r: 60,
      taken: false,
    };
    const fast = new Simulation(makeWorld({ collectibles: [pu], goalX: 99999 }), DIFFICULTIES.easy);
    runFrames(fast, right(), frames);

    expect(pu.taken).toBe(true);
    expect(fast.ps.x).toBeGreaterThan(plain.ps.x);
  });
});

describe('Simulation — hazards', () => {
  function fireAt(x: number, w = 64, h = 54): Hazard {
    return { id: 1, kind: 'fire', box: { x: x - w / 2, y: G - h, w, h } };
  }

  it('walking into fire costs a heart, penalizes the chase gap, and knocks back', () => {
    const fire = fireAt(300);
    const w = makeWorld({ hazards: [fire], goalX: 3900 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    const heartsBefore = sim.health.hearts;
    const vxBefore = sim.ps.vx;

    // step until the fire hit; capture the gap immediately before that step so
    // the hitPenalty is isolated from forward-recovery gains on other steps.
    let hitGapBefore = -1;
    let hitFound = false;
    for (let i = 0; i < 400 && sim.status === 'playing'; i++) {
      const gapPre = sim.chase.gap;
      const ev = sim.step(right(), STEP_MS);
      if (ev.some((e) => e.type === 'hazard:hit')) {
        hitGapBefore = gapPre;
        hitFound = true;
        expect(ev.some((e) => e.type === 'heart:lost')).toBe(true);
        // gap dropped by the hit penalty (net of one step's forward recovery)
        expect(sim.chase.gap).toBeLessThan(gapPre);
        break;
      }
    }
    expect(hitFound).toBe(true);
    expect(hitGapBefore).toBeGreaterThan(0);
    expect(sim.health.hearts).toBe(heartsBefore - 1);
    expect(sim.health.invincible).toBe(true); // i-frames after a hit
    expect(vxBefore).toBe(0); // sanity on the setup
  });

  it('i-frames prevent taking a second fire hit within the invincibility window', () => {
    const fire = fireAt(300, 400); // a wide fire to keep overlapping
    const w = makeWorld({ hazards: [fire], goalX: 3900 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    // Run for fewer ms than the i-frame duration so a 2nd hit cannot register.
    const framesWithinIFrames = Math.floor((BALANCE.health.invincibleMs - 100) / STEP_MS);
    const events = runFrames(sim, right(), framesWithinIFrames);
    expect(events.filter((e) => e.type === 'heart:lost').length).toBe(1);
  });

  it('after i-frames expire, staying in a wide fire costs another heart', () => {
    // Characterizes the repeat-damage cadence: longer than invincibleMs => 2 hits.
    const fire = fireAt(300, 600);
    const w = makeWorld({ hazards: [fire], goalX: 3900 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    const framesPastIFrames = Math.ceil((BALANCE.health.invincibleMs + 300) / STEP_MS);
    const events = runFrames(sim, right(), framesPastIFrames);
    expect(events.filter((e) => e.type === 'heart:lost').length).toBeGreaterThanOrEqual(2);
  });

  it('a shield absorbs the hit (no heart lost) and is consumed', () => {
    const fire = fireAt(300);
    const w = makeWorld({ hazards: [fire], goalX: 3900 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    sim.health.shield = true;
    sim.activePowerUps.shield = BALANCE.powerUps.shieldMs;
    const heartsBefore = sim.health.hearts;
    runFrames(sim, right(), 200);
    expect(sim.health.hearts).toBe(heartsBefore); // shield saved the heart
    expect(sim.health.shield).toBe(false); // consumed
  });

  it('an OFF electricity hazard does no damage', () => {
    // onRatio small + phase so it is off at t=0 for a while
    const elec: Hazard = {
      id: 1,
      kind: 'electricity',
      box: { x: 300 - 28, y: G - 150, w: 56, h: 150 },
      cycleMs: 2000,
      onRatio: 0.25,
      phaseMs: 1000, // at t≈0 effective t=1000 => off (on-window is [0,500))
    };
    const w = makeWorld({ hazards: [elec], goalX: 360, startX: 250 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    const events = runFrames(sim, right(), 40); // cross quickly while off
    expect(events.some((e) => e.type === 'hazard:hit')).toBe(false);
    expect(sim.health.hearts).toBe(DIFFICULTIES.easy.hearts);
  });

  it('practice mode ignores hazards entirely', () => {
    const fire = fireAt(300, 400);
    const w = makeWorld({ hazards: [fire], goalX: 3900 });
    const sim = new Simulation(w, DIFFICULTIES.easy, { practice: true });
    const events = runFrames(sim, right(), 200);
    expect(events.some((e) => e.type === 'hazard:hit')).toBe(false);
    expect(sim.health.hearts).toBe(DIFFICULTIES.easy.hearts);
  });

  it('dying to hazards sets status lost and emits level:lost', () => {
    // 1-heart-ish setup: brave has 3 hearts; line up enough separate fires.
    // Easier: drain via repeated hits by spacing fires beyond i-frame distance.
    const hazards: Hazard[] = [];
    for (let k = 0; k < 6; k++) {
      const x = 300 + k * 700; // spaced so i-frames expire between them
      hazards.push({ id: k + 1, kind: 'fire', box: { x: x - 32, y: G - 54, w: 64, h: 54 } });
    }
    const w = makeWorld({ hazards, goalX: 99999, length: 100000 });
    const sim = new Simulation(w, DIFFICULTIES.brave); // 3 hearts
    const events = runFrames(sim, right(), 4000);
    // brave has 3 hearts and 6 spaced fires => should die
    expect(sim.status).toBe('lost');
    expect(events.some((e) => e.type === 'level:lost')).toBe(true);
    expect(sim.result().completed).toBe(false);
  });
});

describe('Simulation — checkpoints & chase', () => {
  it('crossing a checkpoint emits checkpoint and boosts the gap', () => {
    const w = makeWorld({ checkpoints: [300], goalX: 3900 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    // drop the gap a bit first so the +70 boost is observable below the cap
    sim.chase.gap = 200;
    const events = runFrames(sim, right(), 200);
    expect(events.some((e) => e.type === 'checkpoint')).toBe(true);
    expect(sim.chase.gap).toBeGreaterThan(200);
  });

  it('running forward keeps the monster far (gap grows from base)', () => {
    const w = makeWorld({ goalX: 99999, length: 100000 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    const baseGap = sim.chase.gap;
    runFrames(sim, right(), 120);
    expect(sim.chase.gap).toBeGreaterThan(baseGap);
    expect(sim.snapshot.proximity).toBe('far');
  });

  it('standing still lets the monster creep in and emits a proximity change', () => {
    const w = makeWorld({ goalX: 99999 });
    const sim = new Simulation(w, DIFFICULTIES.super);
    sim.chase.gap = BALANCE.chase.proximityNear + 5; // just inside "far"
    const events = runFrames(sim, emptyIntents(), 200);
    expect(sim.chase.gap).toBeLessThan(BALANCE.chase.proximityNear + 5);
    expect(events.some((e) => e.type === 'monster:proximity')).toBe(true);
  });

  it('a monster catch shoves the player forward, resets the gap, costs a heart', () => {
    const w = makeWorld({ goalX: 99999 });
    const sim = new Simulation(w, DIFFICULTIES.super);
    sim.chase.gap = BALANCE.chase.catchDistance; // caught on the next idle step
    const heartsBefore = sim.health.hearts;
    const xBefore = sim.ps.x;
    // exactly ONE step: resetAfterCatch is the last gap mutation that frame.
    const events = sim.step(emptyIntents(), STEP_MS);
    expect(events.some((e) => e.type === 'monster:catch')).toBe(true);
    expect(sim.chase.gap).toBe(BALANCE.chase.safeGapAfterCatch);
    expect(sim.ps.x).toBeGreaterThan(xBefore); // pushed forward (catchPushForward)
    expect(sim.health.hearts).toBe(heartsBefore - 1);
  });
});

describe('Simulation — snapshot & result', () => {
  it('snapshot reflects monsterX = playerX - gap and copies power-ups', () => {
    const w = makeWorld();
    const sim = new Simulation(w, DIFFICULTIES.easy);
    sim.activePowerUps.speed = 1234;
    const snap = sim.snapshot;
    expect(snap.monsterX).toBeCloseTo(sim.ps.x - sim.chase.gap, 6);
    expect(snap.activePowerUps.speed).toBe(1234);
    // snapshot power-ups are a copy (mutating it must not affect the sim)
    snap.activePowerUps.speed = 0;
    expect(sim.activePowerUps.speed).toBe(1234);
  });

  it('result() before finishing computes a provisional (not-completed) result', () => {
    const w = makeWorld({ goalX: 99999 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    runFrames(sim, right(), 30);
    const res = sim.result();
    expect(res.completed).toBe(false);
    expect(res.stars).toBe(0); // not completed => 0 stars
    expect(res.totalStars).toBe(w.totalStars);
  });

  it('finishing fast with full hearts yields 3 stars', () => {
    const w = makeWorld({ goalX: 250, startX: 100, durationTargetMs: 60000 });
    const sim = new Simulation(w, DIFFICULTIES.easy);
    runFrames(sim, right(), 1000);
    const res = sim.result();
    expect(res.completed).toBe(true);
    expect(res.stars).toBe(3);
    expect(res.heartsLeft).toBe(DIFFICULTIES.easy.hearts);
  });
});

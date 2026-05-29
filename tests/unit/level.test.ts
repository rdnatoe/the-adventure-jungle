import { compileLevel } from '../../src/levels/compile';
import { LEVEL_01 } from '../../src/levels/level01';
import { DIFFICULTIES } from '../../src/config/difficulty';
import type { LevelDef } from '../../src/levels/types';

const EASY = DIFFICULTIES.easy;
const BRAVE = DIFFICULTIES.brave;

describe('compileLevel — LEVEL_01', () => {
  it('compiles on easy and produces a sane World', () => {
    const w = compileLevel(LEVEL_01, EASY);
    expect(w.totalStars).toBeGreaterThan(0);
    expect(w.goalX).toBeGreaterThan(w.startX);
    expect(w.maxX).toBeGreaterThan(w.minX);
    // start is placed inside the world, goal a little before the right edge
    expect(w.startX).toBeGreaterThanOrEqual(w.minX);
    expect(w.goalX).toBeLessThanOrEqual(w.maxX);
    // startY sits on the ground at startX
    expect(w.startY).toBeCloseTo(w.terrain.groundY(w.startX), 6);
  });

  it('compiles on every difficulty', () => {
    for (const diff of Object.values(DIFFICULTIES)) {
      expect(() => compileLevel(LEVEL_01, diff)).not.toThrow();
    }
  });

  it('counts webstars as totalStars (matches authored count, never culled)', () => {
    const easy = compileLevel(LEVEL_01, EASY);
    const brave = compileLevel(LEVEL_01, BRAVE);
    // stars are never culled by density, so the count is the same on every difficulty
    expect(easy.totalStars).toBe(brave.totalStars);
    const authoredStars = LEVEL_01.segments
      .flatMap((s) => s.spawns)
      .filter((sp) => sp.kind === 'webstar').length;
    expect(easy.totalStars).toBe(authoredStars);
  });

  it('produces water zones (LEVEL_01 has a pond)', () => {
    const w = compileLevel(LEVEL_01, EASY);
    expect(w.water.length).toBeGreaterThan(0);
  });

  it('produces checkpoints in ascending x order', () => {
    const w = compileLevel(LEVEL_01, EASY);
    expect(w.checkpoints.length).toBeGreaterThan(0);
    for (let i = 1; i < w.checkpoints.length; i++) {
      expect(w.checkpoints[i]).toBeGreaterThan(w.checkpoints[i - 1]);
    }
  });
});

describe('compileLevel — difficulty density culling', () => {
  it('easy compiles fewer cull-eligible hazards/blocks than brave', () => {
    const easy = compileLevel(LEVEL_01, EASY); // obstacleDensity 0.7
    const brave = compileLevel(LEVEL_01, BRAVE); // obstacleDensity 1.0

    const easyObstacles = easy.hazards.length + easy.blocks.length;
    const braveObstacles = brave.hazards.length + brave.blocks.length;

    // brave keeps everything (density 1.0); easy culls some with a fixed seed.
    expect(easyObstacles).toBeLessThan(braveObstacles);
  });

  it('brave keeps all authored fire/electricity/block spawns (density 1.0)', () => {
    const brave = compileLevel(LEVEL_01, BRAVE);
    const authoredObstacles = LEVEL_01.segments
      .flatMap((s) => s.spawns)
      .filter((sp) => sp.kind === 'fire' || sp.kind === 'electricity' || sp.kind === 'block').length;
    expect(brave.hazards.length + brave.blocks.length).toBe(authoredObstacles);
  });

  it('is deterministic — recompiling yields the same obstacle count', () => {
    const a = compileLevel(LEVEL_01, EASY);
    const b = compileLevel(LEVEL_01, EASY);
    expect(a.hazards.length).toBe(b.hazards.length);
    expect(a.blocks.length).toBe(b.blocks.length);
    expect(a.collectibles.length).toBe(b.collectibles.length);
  });

  it('applies electricity forgiveness — easy on-ratio <= brave on-ratio', () => {
    const easy = compileLevel(LEVEL_01, EASY);
    const brave = compileLevel(LEVEL_01, BRAVE);
    const easyElec = easy.hazards.filter((h) => h.kind === 'electricity');
    const braveElec = brave.hazards.filter((h) => h.kind === 'electricity');
    expect(braveElec.length).toBeGreaterThan(0);
    // every compiled electricity gate is "on" no longer than the brave equivalent
    for (const h of [...easyElec, ...braveElec]) {
      expect(h.onRatio).toBeGreaterThanOrEqual(0.12); // never below the floor
    }
    // averages: easy should be at least as forgiving as brave
    const avg = (xs: number[]) => xs.reduce((s, n) => s + n, 0) / (xs.length || 1);
    const easyAvg = avg(easyElec.map((h) => h.onRatio ?? 0));
    const braveAvg = avg(braveElec.map((h) => h.onRatio ?? 0));
    expect(easyAvg).toBeLessThanOrEqual(braveAvg);
  });
});

describe('compileLevel — malformed level data THROWS', () => {
  function baseSegment(over: Partial<LevelDef['segments'][number]> = {}) {
    return {
      id: 'seg',
      type: 'road' as const,
      length: 1000,
      terrain: [
        { x: 0, y: 560 },
        { x: 1000, y: 560 },
      ],
      spawns: [],
      ...over,
    };
  }

  it('throws when a segment has fewer than 2 terrain points', () => {
    const bad: LevelDef = {
      id: 'bad',
      name: 'bad',
      durationTargetMs: 1000,
      startX: 0,
      segments: [baseSegment({ terrain: [{ x: 0, y: 560 }] })],
    };
    expect(() => compileLevel(bad, EASY)).toThrow(/2 terrain points/);
  });

  it('throws when a segment terrain does not start at x=0', () => {
    const bad: LevelDef = {
      id: 'bad',
      name: 'bad',
      durationTargetMs: 1000,
      startX: 0,
      segments: [
        baseSegment({
          terrain: [
            { x: 50, y: 560 }, // should be 0
            { x: 1000, y: 560 },
          ],
        }),
      ],
    };
    expect(() => compileLevel(bad, EASY)).toThrow(/start at x=0/);
  });

  it('throws when a segment terrain does not end at x=length', () => {
    const bad: LevelDef = {
      id: 'bad',
      name: 'bad',
      durationTargetMs: 1000,
      startX: 0,
      segments: [
        baseSegment({
          length: 1000,
          terrain: [
            { x: 0, y: 560 },
            { x: 800, y: 560 }, // should be 1000
          ],
        }),
      ],
    };
    expect(() => compileLevel(bad, EASY)).toThrow(/end at x=length/);
  });

  it('throws on a seam discontinuity between two segments', () => {
    const bad: LevelDef = {
      id: 'bad',
      name: 'bad',
      durationTargetMs: 1000,
      startX: 0,
      segments: [
        baseSegment({
          id: 's1',
          terrain: [
            { x: 0, y: 560 },
            { x: 1000, y: 560 }, // ends at y=560
          ],
        }),
        baseSegment({
          id: 's2',
          terrain: [
            { x: 0, y: 400 }, // starts at y=400 != 560 => discontinuity
            { x: 1000, y: 400 },
          ],
        }),
      ],
    };
    expect(() => compileLevel(bad, EASY)).toThrow(/[Ss]eam discontinuity/);
  });

  it('accepts continuous seams (no throw when ys match within epsilon)', () => {
    const ok: LevelDef = {
      id: 'ok',
      name: 'ok',
      durationTargetMs: 1000,
      startX: 0,
      segments: [
        baseSegment({
          id: 's1',
          terrain: [
            { x: 0, y: 560 },
            { x: 1000, y: 500 },
          ],
        }),
        baseSegment({
          id: 's2',
          terrain: [
            { x: 0, y: 500 }, // matches previous end
            { x: 1000, y: 500 },
          ],
        }),
      ],
    };
    expect(() => compileLevel(ok, EASY)).not.toThrow();
  });
});

import { ChaseModel } from '../../src/core/chase';
import { BALANCE } from '../../src/config/balance';
import { DIFFICULTIES } from '../../src/config/difficulty';

const EASY = DIFFICULTIES.easy;
const C = BALANCE.chase;

function run(model: ChaseModel, sig: Parameters<ChaseModel['update']>[1], steps: number, dtMs = 16) {
  for (let i = 0; i < steps; i++) model.update(dtMs, { ...sig });
}

describe('ChaseModel', () => {
  it('starts at the difficulty base gap', () => {
    const m = new ChaseModel(EASY);
    expect(m.gap).toBe(EASY.monsterBaseGap);
  });

  it('forward progress increases the gap', () => {
    const m = new ChaseModel(EASY);
    const start = m.gap;
    run(m, { forward: true, backward: false, sliding: false }, 30);
    expect(m.gap).toBeGreaterThan(start);
  });

  it('idle (no forward, no backward) slowly decreases the gap', () => {
    const m = new ChaseModel(EASY);
    const start = m.gap;
    run(m, { forward: false, backward: false, sliding: false }, 30);
    expect(m.gap).toBeLessThan(start);
  });

  it('backward (beyond the grace window) decreases the gap faster than idle', () => {
    const idle = new ChaseModel(EASY);
    const back = new ChaseModel(EASY);

    // First burn through the backward grace window on the "back" model only,
    // then compare an equal number of post-grace steps.
    const graceSteps = Math.ceil(C.backwardGraceMs / 16) + 2;
    run(back, { forward: false, backward: true, sliding: false }, graceSteps);

    const startIdle = idle.gap;
    const startBack = back.gap;
    run(idle, { forward: false, backward: false, sliding: false }, 30);
    run(back, { forward: false, backward: true, sliding: false }, 30);

    const idleLoss = startIdle - idle.gap;
    const backLoss = startBack - back.gap;
    expect(backLoss).toBeGreaterThan(idleLoss);
  });

  it('backward within the grace window behaves like idle (gentle approach)', () => {
    // Before backwardGraceMs elapses, backing up uses the gentle idle approach.
    const m = new ChaseModel(EASY);
    const start = m.gap;
    // a couple of frames, well under the 600ms grace
    run(m, { forward: false, backward: true, sliding: false }, 3, 16);
    const expectedIdleLoss = EASY.monsterApproachRate * 0.7 * (3 * 16) / 1000;
    expect(start - m.gap).toBeCloseTo(expectedIdleLoss, 3);
  });

  it('sliding boosts forward recovery (gap grows faster than plain forward)', () => {
    const plain = new ChaseModel(EASY);
    const sliding = new ChaseModel(EASY);
    run(plain, { forward: true, backward: false, sliding: false }, 20);
    run(sliding, { forward: true, backward: false, sliding: true }, 20);
    expect(sliding.gap).toBeGreaterThan(plain.gap);
  });

  it('gap is clamped to [0, maxGap]', () => {
    const m = new ChaseModel(EASY);
    // push way forward
    run(m, { forward: true, backward: false, sliding: true }, 5000);
    expect(m.gap).toBeLessThanOrEqual(C.maxGap);

    const m2 = new ChaseModel(EASY);
    run(m2, { forward: false, backward: true, sliding: false }, 5000);
    expect(m2.gap).toBeGreaterThanOrEqual(0);
  });

  it('caught is true when gap <= catchDistance', () => {
    const m = new ChaseModel(EASY);
    m.gap = C.catchDistance + 1;
    expect(m.caught).toBe(false);
    m.gap = C.catchDistance;
    expect(m.caught).toBe(true);
    m.gap = C.catchDistance - 1;
    expect(m.caught).toBe(true);
  });

  it('penalizeHit reduces the gap by hitPenalty (clamped at 0)', () => {
    const m = new ChaseModel(EASY);
    m.gap = 200;
    m.penalizeHit();
    expect(m.gap).toBe(200 - C.hitPenalty);

    m.gap = 10;
    m.penalizeHit();
    expect(m.gap).toBe(0);
  });

  it('resetAfterCatch sets the safe post-catch gap', () => {
    const m = new ChaseModel(EASY);
    m.gap = 0;
    m.resetAfterCatch();
    expect(m.gap).toBe(C.safeGapAfterCatch);
  });

  it('boost increases the gap (clamped to maxGap)', () => {
    const m = new ChaseModel(EASY);
    m.gap = 100;
    m.boost(50);
    expect(m.gap).toBe(150);

    m.gap = C.maxGap - 10;
    m.boost(1000);
    expect(m.gap).toBe(C.maxGap);
  });

  describe('proximity thresholds', () => {
    it('far when gap above proximityNear', () => {
      const m = new ChaseModel(EASY);
      m.gap = C.proximityNear + 1;
      expect(m.proximity()).toBe('far');
    });

    it('near when gap in (proximityDanger, proximityNear]', () => {
      const m = new ChaseModel(EASY);
      m.gap = C.proximityNear;
      expect(m.proximity()).toBe('near');
      m.gap = C.proximityDanger + 1;
      expect(m.proximity()).toBe('near');
    });

    it('danger when gap <= proximityDanger', () => {
      const m = new ChaseModel(EASY);
      m.gap = C.proximityDanger;
      expect(m.proximity()).toBe('danger');
      m.gap = 0;
      expect(m.proximity()).toBe('danger');
    });
  });

  it('monsterX = playerX - gap', () => {
    const m = new ChaseModel(EASY);
    m.gap = 200;
    expect(m.monsterX(1000)).toBe(800);
    m.gap = 0;
    expect(m.monsterX(1000)).toBe(1000);
  });

  it('slowMonsterMs further boosts recovery and counts down', () => {
    const plain = new ChaseModel(EASY);
    const slowed = new ChaseModel(EASY);
    slowed.slowMonsterMs = 5000;
    run(plain, { forward: true, backward: false, sliding: false }, 10);
    run(slowed, { forward: true, backward: false, sliding: false }, 10);
    expect(slowed.gap).toBeGreaterThan(plain.gap);
    expect(slowed.slowMonsterMs).toBeLessThan(5000); // ticked down
  });
});

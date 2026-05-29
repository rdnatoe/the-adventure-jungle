import { computeStars, computeScore } from '../../src/core/scoring';
import { BALANCE } from '../../src/config/balance';

describe('computeStars', () => {
  it('returns 0 when not completed (regardless of hearts/time)', () => {
    expect(
      computeStars({ completed: false, heartsLeft: 4, maxHearts: 4, timeMs: 0, targetMs: 1000 }),
    ).toBe(0);
  });

  it('returns 3 with full hearts AND within the time target', () => {
    expect(
      computeStars({ completed: true, heartsLeft: 4, maxHearts: 4, timeMs: 5000, targetMs: 10000 }),
    ).toBe(3);
  });

  it('treats the target time as inclusive (exactly target => still 3)', () => {
    expect(
      computeStars({ completed: true, heartsLeft: 3, maxHearts: 3, timeMs: 10000, targetMs: 10000 }),
    ).toBe(3);
  });

  it('drops to 2 when full hearts but over the time target', () => {
    expect(
      computeStars({ completed: true, heartsLeft: 4, maxHearts: 4, timeMs: 10001, targetMs: 10000 }),
    ).toBe(2);
  });

  it('returns 2 with >= 2 hearts (but not a full-and-fast run)', () => {
    expect(
      computeStars({ completed: true, heartsLeft: 2, maxHearts: 4, timeMs: 1000, targetMs: 10000 }),
    ).toBe(2);
    expect(
      computeStars({ completed: true, heartsLeft: 3, maxHearts: 4, timeMs: 1000, targetMs: 10000 }),
    ).toBe(2);
  });

  it('returns 1 with exactly 1 heart left', () => {
    expect(
      computeStars({ completed: true, heartsLeft: 1, maxHearts: 4, timeMs: 1000, targetMs: 10000 }),
    ).toBe(1);
  });

  it('full hearts on a 3-heart difficulty within target => 3', () => {
    expect(
      computeStars({ completed: true, heartsLeft: 3, maxHearts: 3, timeMs: 5000, targetMs: 10000 }),
    ).toBe(3);
  });
});

describe('computeScore', () => {
  const b = BALANCE.score;

  it('adds star points, heart-left points, and a time bonus', () => {
    const score = computeScore({ starsCollected: 5, heartsLeft: 3, timeMs: 0, targetMs: 10000 });
    // timeMs=0 => full time bonus
    const expected = 5 * b.starPoints + 3 * b.heartLeftPoints + b.timeBonusMax;
    expect(score).toBe(expected);
  });

  it('clamps the time bonus to 0 once way over target (never negative)', () => {
    const score = computeScore({
      starsCollected: 0,
      heartsLeft: 0,
      timeMs: 1_000_000,
      targetMs: 10_000,
    });
    expect(score).toBe(0);
    expect(score).toBeGreaterThanOrEqual(0);
  });

  it('time bonus decreases as time increases (monotonic in time)', () => {
    const fast = computeScore({ starsCollected: 0, heartsLeft: 0, timeMs: 1000, targetMs: 10000 });
    const slow = computeScore({ starsCollected: 0, heartsLeft: 0, timeMs: 8000, targetMs: 10000 });
    expect(fast).toBeGreaterThan(slow);
  });

  it('more stars never lowers the score', () => {
    const few = computeScore({ starsCollected: 1, heartsLeft: 2, timeMs: 5000, targetMs: 10000 });
    const many = computeScore({ starsCollected: 9, heartsLeft: 2, timeMs: 5000, targetMs: 10000 });
    expect(many).toBeGreaterThan(few);
  });

  it('more hearts left never lowers the score', () => {
    const lowHp = computeScore({ starsCollected: 3, heartsLeft: 1, timeMs: 5000, targetMs: 10000 });
    const highHp = computeScore({ starsCollected: 3, heartsLeft: 4, timeMs: 5000, targetMs: 10000 });
    expect(highHp).toBeGreaterThan(lowHp);
  });

  it('returns an integer (time bonus is rounded)', () => {
    const score = computeScore({ starsCollected: 2, heartsLeft: 1, timeMs: 3333, targetMs: 10000 });
    expect(Number.isInteger(score)).toBe(true);
  });
});

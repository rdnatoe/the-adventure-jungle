import { Rng } from '../../src/core/rng';

describe('Rng (mulberry32)', () => {
  it('produces an identical sequence for the same seed', () => {
    const a = new Rng(12345);
    const b = new Rng(12345);
    const seqA = Array.from({ length: 50 }, () => a.next());
    const seqB = Array.from({ length: 50 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('produces a different sequence for a different seed', () => {
    const a = new Rng(1);
    const b = new Rng(2);
    const seqA = Array.from({ length: 50 }, () => a.next());
    const seqB = Array.from({ length: 50 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
  });

  it('is deterministic when re-run from the same seed (replay safety)', () => {
    const first = (() => {
      const r = new Rng(0xc0ffee);
      return Array.from({ length: 20 }, () => r.next());
    })();
    const second = (() => {
      const r = new Rng(0xc0ffee);
      return Array.from({ length: 20 }, () => r.next());
    })();
    expect(first).toEqual(second);
  });

  it('next() stays within [0, 1)', () => {
    const r = new Rng(99);
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('range(min, max) stays within [min, max)', () => {
    const r = new Rng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r.range(-5, 17);
      expect(v).toBeGreaterThanOrEqual(-5);
      expect(v).toBeLessThan(17);
    }
  });

  it('int(min, maxInclusive) stays within [min, maxInclusive] and is integral', () => {
    const r = new Rng(42);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = r.int(3, 8);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(8);
      seen.add(v);
    }
    // Over many draws it should hit both endpoints (inclusive bounds).
    expect(seen.has(3)).toBe(true);
    expect(seen.has(8)).toBe(true);
  });

  it('int with equal bounds always returns that value', () => {
    const r = new Rng(5);
    for (let i = 0; i < 20; i++) expect(r.int(4, 4)).toBe(4);
  });

  it('pick() returns an element of the array', () => {
    const r = new Rng(123);
    const arr = ['a', 'b', 'c', 'd'] as const;
    for (let i = 0; i < 200; i++) {
      expect(arr).toContain(r.pick(arr));
    }
  });

  it('chance(0) is never true and chance(1) is always true', () => {
    const r = new Rng(321);
    for (let i = 0; i < 100; i++) {
      expect(r.chance(0)).toBe(false);
      expect(r.chance(1)).toBe(true);
    }
  });

  it('seed 0 is coerced to a non-zero state (still produces values)', () => {
    const r = new Rng(0);
    const v = r.next();
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  });
});

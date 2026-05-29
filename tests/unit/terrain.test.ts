import { TerrainField } from '../../src/core/terrain';

describe('TerrainField', () => {
  describe('constructor validation', () => {
    it('throws with fewer than 2 points', () => {
      expect(() => new TerrainField([])).toThrow();
      expect(() => new TerrainField([{ x: 0, y: 0 }])).toThrow(/at least 2/);
    });

    it('throws when x is not ascending', () => {
      expect(
        () =>
          new TerrainField([
            { x: 0, y: 0 },
            { x: 100, y: 0 },
            { x: 50, y: 0 },
          ]),
      ).toThrow(/ascending/);
    });

    it('accepts equal x values (non-descending is allowed)', () => {
      expect(
        () =>
          new TerrainField([
            { x: 0, y: 0 },
            { x: 0, y: 10 },
            { x: 100, y: 10 },
          ]),
      ).not.toThrow();
    });
  });

  describe('minX / maxX', () => {
    it('reports the first and last x', () => {
      const t = new TerrainField([
        { x: 10, y: 100 },
        { x: 200, y: 300 },
        { x: 999, y: 50 },
      ]);
      expect(t.minX).toBe(10);
      expect(t.maxX).toBe(999);
    });
  });

  describe('groundY linear interpolation', () => {
    const t = new TerrainField([
      { x: 0, y: 100 },
      { x: 100, y: 200 },
      { x: 300, y: 200 },
      { x: 400, y: 0 },
    ]);

    it('returns exact authored y at the authored points', () => {
      expect(t.groundY(0)).toBe(100);
      expect(t.groundY(100)).toBe(200);
      expect(t.groundY(300)).toBe(200);
      expect(t.groundY(400)).toBe(0);
    });

    it('interpolates at segment midpoints', () => {
      // 0->100 rises 100->200: midpoint x=50 => y=150
      expect(t.groundY(50)).toBeCloseTo(150, 6);
      // 100->300 is flat at 200
      expect(t.groundY(200)).toBeCloseTo(200, 6);
      // 300->400 drops 200->0: midpoint x=350 => y=100
      expect(t.groundY(350)).toBeCloseTo(100, 6);
    });

    it('interpolates at arbitrary fractional points', () => {
      // first segment slope = 1; at x=25 => 125
      expect(t.groundY(25)).toBeCloseTo(125, 6);
      // last segment slope = -2; at x=325 => 200 - 2*25 = 150
      expect(t.groundY(325)).toBeCloseTo(150, 6);
    });

    it('clamps to the first point left of the start', () => {
      expect(t.groundY(-50)).toBe(100);
      expect(t.groundY(-9999)).toBe(100);
    });

    it('clamps to the last point right of the end', () => {
      expect(t.groundY(450)).toBe(0);
      expect(t.groundY(9999)).toBe(0);
    });
  });

  describe('slopeAt sign and magnitude', () => {
    const t = new TerrainField([
      { x: 0, y: 100 }, // descending-right (y increases) => downhill to the right
      { x: 100, y: 200 },
      { x: 200, y: 200 }, // flat
      { x: 300, y: 0 }, // ascending-right (y decreases) => uphill to the right
    ]);

    it('is positive where ground descends to the right (downhill →)', () => {
      // y goes 100 -> 200 over 100px: slope = +1
      expect(t.slopeAt(50)).toBeCloseTo(1, 6);
      expect(t.slopeAt(50)).toBeGreaterThan(0);
    });

    it('is zero on flat ground', () => {
      expect(t.slopeAt(150)).toBeCloseTo(0, 6);
    });

    it('is negative where ground rises to the right (uphill →)', () => {
      // y goes 200 -> 0 over 100px: slope = -2
      expect(t.slopeAt(250)).toBeCloseTo(-2, 6);
      expect(t.slopeAt(250)).toBeLessThan(0);
    });

    it('returns 0 outside the authored x range', () => {
      expect(t.slopeAt(-10)).toBe(0);
      expect(t.slopeAt(99999)).toBe(0);
    });
  });

  describe('angleAt', () => {
    it('equals atan(slope)', () => {
      const t = new TerrainField([
        { x: 0, y: 0 },
        { x: 100, y: 100 },
      ]);
      expect(t.angleAt(50)).toBeCloseTo(Math.atan(1), 6);
      expect(t.angleAt(50)).toBeCloseTo(Math.PI / 4, 6);
    });

    it('is 0 on flat ground', () => {
      const t = new TerrainField([
        { x: 0, y: 50 },
        { x: 100, y: 50 },
      ]);
      expect(t.angleAt(50)).toBeCloseTo(0, 6);
    });
  });
});

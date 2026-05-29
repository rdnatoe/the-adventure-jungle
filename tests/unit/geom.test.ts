import { aabbOverlap, aabbOverlapArea, circleAabbOverlap, dist2 } from '../../src/core/geom';
import type { AABB } from '../../src/core/types';

const box = (x: number, y: number, w: number, h: number): AABB => ({ x, y, w, h });

describe('geom', () => {
  describe('aabbOverlap', () => {
    it('is true for overlapping boxes', () => {
      expect(aabbOverlap(box(0, 0, 10, 10), box(5, 5, 10, 10))).toBe(true);
    });

    it('is false for separated boxes', () => {
      expect(aabbOverlap(box(0, 0, 10, 10), box(20, 0, 10, 10))).toBe(false);
      expect(aabbOverlap(box(0, 0, 10, 10), box(0, 20, 10, 10))).toBe(false);
    });

    it('is false for merely touching edges (strict inequality)', () => {
      expect(aabbOverlap(box(0, 0, 10, 10), box(10, 0, 10, 10))).toBe(false);
    });
  });

  describe('aabbOverlapArea', () => {
    it('returns positive overlap extents when boxes intersect', () => {
      const { ox, oy } = aabbOverlapArea(box(0, 0, 10, 10), box(6, 4, 10, 10));
      expect(ox).toBeCloseTo(4, 6); // 10 - 6
      expect(oy).toBeCloseTo(6, 6); // 10 - 4
    });

    it('returns non-positive extents when separated', () => {
      const { ox } = aabbOverlapArea(box(0, 0, 10, 10), box(20, 0, 10, 10));
      expect(ox).toBeLessThanOrEqual(0);
    });
  });

  describe('circleAabbOverlap', () => {
    it('is true when the circle center is inside the box', () => {
      expect(circleAabbOverlap(5, 5, 1, box(0, 0, 10, 10))).toBe(true);
    });

    it('is true when the circle reaches the nearest edge', () => {
      // center 5px left of the box, radius 6 => reaches it
      expect(circleAabbOverlap(-5, 5, 6, box(0, 0, 10, 10))).toBe(true);
    });

    it('is false when the circle is too far from the box', () => {
      expect(circleAabbOverlap(-20, 5, 6, box(0, 0, 10, 10))).toBe(false);
    });

    it('handles a corner-distance case', () => {
      // nearest point is corner (0,0); distance^2 = 8, r^2 = 9 => overlap
      expect(circleAabbOverlap(-2, -2, 3, box(0, 0, 10, 10))).toBe(true);
      // r^2 = 4 < 8 => no overlap
      expect(circleAabbOverlap(-2, -2, 2, box(0, 0, 10, 10))).toBe(false);
    });
  });

  describe('dist2', () => {
    it('returns the squared distance between two points', () => {
      expect(dist2(0, 0, 3, 4)).toBe(25);
      expect(dist2(1, 1, 1, 1)).toBe(0);
      expect(dist2(-1, -1, 2, 3)).toBe(9 + 16);
    });
  });
});

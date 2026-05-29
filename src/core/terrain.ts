import type { Vec2 } from './types';

// The ground is a height-field, not a physics body. For any x we look up the
// surface y by linear interpolation between authored points. Slope drives the
// auto-slide. This is the whole reason hills work without a slope-physics engine.
export class TerrainField {
  readonly points: readonly Vec2[];

  constructor(points: Vec2[]) {
    if (points.length < 2) {
      throw new Error('TerrainField needs at least 2 points');
    }
    for (let i = 1; i < points.length; i++) {
      if (points[i].x < points[i - 1].x) {
        throw new Error(
          `TerrainField points must be x-ascending (index ${i}: ${points[i].x} < ${points[i - 1].x})`,
        );
      }
    }
    this.points = points;
  }

  get minX(): number {
    return this.points[0].x;
  }

  get maxX(): number {
    return this.points[this.points.length - 1].x;
  }

  private segIndex(x: number): number {
    const p = this.points;
    let lo = 0;
    let hi = p.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (p[mid].x <= x) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  /** Surface y at world x (clamped to the ends). */
  groundY(x: number): number {
    const p = this.points;
    if (x <= p[0].x) return p[0].y;
    if (x >= p[p.length - 1].x) return p[p.length - 1].y;
    const i = this.segIndex(x);
    const a = p[i];
    const b = p[i + 1];
    const t = (x - a.x) / (b.x - a.x || 1);
    return a.y + (b.y - a.y) * t;
  }

  /** dy/dx at x. Positive = ground descends to the right (downhill when moving →). */
  slopeAt(x: number): number {
    const p = this.points;
    if (x <= p[0].x || x >= p[p.length - 1].x) return 0;
    const i = this.segIndex(x);
    const a = p[i];
    const b = p[i + 1];
    return (b.y - a.y) / (b.x - a.x || 1);
  }

  /** Surface angle in radians. */
  angleAt(x: number): number {
    return Math.atan(this.slopeAt(x));
  }
}

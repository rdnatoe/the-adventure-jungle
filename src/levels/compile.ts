import { TerrainField } from '../core/terrain';
import { Rng } from '../core/rng';
import type {
  Block,
  Collectible,
  Hazard,
  PowerUpKind,
  Vec2,
  WaterZone,
} from '../core/types';
import type { DifficultyConfig } from '../config/difficulty';
import type { LevelDef } from './types';

export interface World {
  level: LevelDef;
  terrain: TerrainField;
  hazards: Hazard[];
  blocks: Block[];
  collectibles: Collectible[];
  water: WaterZone[];
  checkpoints: number[];
  startX: number;
  startY: number;
  goalX: number;
  minX: number;
  maxX: number;
  totalStars: number;
}

const SEAM_EPS = 0.6;

/**
 * Compile a data-only LevelDef into an absolute-coordinate World, applying the
 * chosen difficulty. Throws on malformed level data (bad segment bounds or a
 * discontinuous seam between segments) — this is asserted by unit tests.
 */
export function compileLevel(level: LevelDef, diff: DifficultyConfig): World {
  const rng = new Rng(0xc0ffee); // fixed seed => deterministic density culling

  // --- 1) Assemble the global terrain & assert seam continuity -------------
  const absPoints: Vec2[] = [];
  let offsetX = level.startX;
  let prevLastY: number | null = null;

  for (let s = 0; s < level.segments.length; s++) {
    const seg = level.segments[s];
    if (seg.terrain.length < 2) {
      throw new Error(`Segment "${seg.id}" needs >= 2 terrain points`);
    }
    if (Math.abs(seg.terrain[0].x) > SEAM_EPS) {
      throw new Error(`Segment "${seg.id}" terrain must start at x=0`);
    }
    const last = seg.terrain[seg.terrain.length - 1];
    if (Math.abs(last.x - seg.length) > SEAM_EPS) {
      throw new Error(
        `Segment "${seg.id}" terrain must end at x=length (${seg.length}), got ${last.x}`,
      );
    }
    if (prevLastY !== null && Math.abs(seg.terrain[0].y - prevLastY) > SEAM_EPS) {
      throw new Error(
        `Seam discontinuity before segment "${seg.id}": ${prevLastY} != ${seg.terrain[0].y}`,
      );
    }
    for (let i = 0; i < seg.terrain.length; i++) {
      if (s > 0 && i === 0) continue; // skip duplicated seam point
      absPoints.push({ x: offsetX + seg.terrain[i].x, y: seg.terrain[i].y });
    }
    prevLastY = last.y;
    offsetX += seg.length;
  }

  const terrain = new TerrainField(absPoints);

  // --- 2) Place spawns in absolute coords ---------------------------------
  const hazards: Hazard[] = [];
  const blocks: Block[] = [];
  const collectibles: Collectible[] = [];
  const water: WaterZone[] = [];
  const checkpoints: number[] = [];
  let hid = 1;
  let bid = 1;
  let cid = 1;

  let segOffset = level.startX;
  for (const seg of level.segments) {
    if (seg.type === 'water') {
      // Water fills only the dip (terrain below the rim), not the dry shore.
      const rim = Math.min(seg.terrain[0].y, seg.terrain[seg.terrain.length - 1].y);
      const n = seg.terrain.length;
      let dipLeft = Infinity;
      let dipRight = -Infinity;
      let deepest = rim;
      for (const p of seg.terrain) {
        if (p.y > rim + 2) {
          dipLeft = Math.min(dipLeft, p.x);
          dipRight = Math.max(dipRight, p.x);
          deepest = Math.max(deepest, p.y);
        }
      }
      if (dipLeft !== Infinity) {
        let leftRimX = seg.terrain[0].x;
        let rightRimX = seg.terrain[n - 1].x;
        for (const p of seg.terrain) if (p.y <= rim + 2 && p.x < dipLeft) leftRimX = p.x;
        for (let i = n - 1; i >= 0; i--) {
          const p = seg.terrain[i];
          if (p.y <= rim + 2 && p.x > dipRight) rightRimX = p.x;
        }
        water.push({
          box: {
            x: segOffset + leftRimX,
            y: rim + 4,
            w: rightRimX - leftRimX,
            h: deepest - rim + 160,
          },
        });
      }
    }

    for (const sp of seg.spawns) {
      const ax = segOffset + sp.x;
      const refY = sp.y ?? terrain.groundY(ax); // surface the object sits on

      // density culling makes Easy easier; never culls checkpoints/stars
      const cull =
        diff.obstacleDensity < 1 &&
        (sp.kind === 'fire' || sp.kind === 'electricity' || sp.kind === 'block') &&
        rng.next() > diff.obstacleDensity;
      if (cull) continue;

      switch (sp.kind) {
        case 'checkpoint':
          checkpoints.push(ax);
          break;
        case 'fire': {
          const long = sp.variant === 'long';
          const w = sp.width ?? (long ? 124 : 64);
          const h = sp.height ?? (long ? 92 : 54);
          hazards.push({ id: hid++, kind: 'fire', box: { x: ax - w / 2, y: refY - h, w, h } });
          break;
        }
        case 'electricity': {
          const w = sp.width ?? 56;
          const h = sp.height ?? 150;
          const cycleMs = sp.cycleMs ?? 2000;
          const baseOn = sp.onRatio ?? 0.5;
          const onRatio = Math.max(0.12, baseOn - diff.electricityForgiveness / cycleMs);
          hazards.push({
            id: hid++,
            kind: 'electricity',
            box: { x: ax - w / 2, y: refY - h, w, h },
            cycleMs,
            onRatio,
            phaseMs: sp.phaseMs ?? 0,
          });
          break;
        }
        case 'block': {
          const tall = sp.variant === 'tall';
          const w = sp.width ?? 58;
          const h = sp.height ?? (tall ? 152 : 64);
          blocks.push({
            id: bid++,
            box: { x: ax - w / 2, y: refY - h, w, h },
            tall,
            floating: sp.floating,
          });
          break;
        }
        case 'webstar':
          collectibles.push({
            id: cid++,
            kind: 'webstar',
            pos: { x: ax, y: refY - 92 },
            r: 34,
            taken: false,
          });
          break;
        case 'powerup': {
          if (rng.next() > diff.powerUpFrequency) break;
          collectibles.push({
            id: cid++,
            kind: 'powerup',
            powerUp: (sp.variant as PowerUpKind) ?? 'shield',
            pos: { x: ax, y: refY - 98 },
            r: 38,
            taken: false,
          });
          break;
        }
      }
    }
    segOffset += seg.length;
  }

  const startX = level.startX + 70;
  return {
    level,
    terrain,
    hazards,
    blocks,
    collectibles,
    water,
    checkpoints,
    startX,
    startY: terrain.groundY(startX),
    goalX: terrain.maxX - 90,
    minX: terrain.minX,
    maxX: terrain.maxX,
    totalStars: collectibles.filter((c) => c.kind === 'webstar').length,
  };
}

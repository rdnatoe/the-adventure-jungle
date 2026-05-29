import type { PathType, PowerUpKind } from '../core/types';

/** A point on the ground profile, RELATIVE to its segment's start. */
export interface TerrainPoint {
  x: number;
  y: number;
}

export type SpawnKind =
  | 'fire'
  | 'electricity'
  | 'block'
  | 'webstar'
  | 'powerup'
  | 'checkpoint';

export interface SpawnDef {
  kind: SpawnKind;
  /** Offset within the segment. */
  x: number;
  /** Optional; defaults to the ground surface at x. */
  y?: number;
  /** fire: 'small'|'long' · block: 'small'|'tall' · powerup: PowerUpKind */
  variant?: string;
  width?: number;
  height?: number;
  // electricity timing
  cycleMs?: number;
  onRatio?: number;
  phaseMs?: number;
  floating?: boolean;
}

export interface SegmentDef {
  id: string;
  type: PathType;
  length: number;
  /** Segment-relative ground profile. first.x must be 0, last.x must equal length. */
  terrain: TerrainPoint[];
  spawns: SpawnDef[];
}

export interface LevelDef {
  id: string;
  name: string;
  durationTargetMs: number;
  startX: number;
  segments: SegmentDef[];
}

export type { PowerUpKind };

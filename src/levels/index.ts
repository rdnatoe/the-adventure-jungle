import { LEVEL_01 } from './level01';
import type { LevelDef } from './types';

export { LEVEL_01 } from './level01';
export { compileLevel } from './compile';
export type { World } from './compile';
export type { LevelDef, SegmentDef, SpawnDef, SpawnKind, TerrainPoint } from './types';

export const LEVELS: Record<string, LevelDef> = {
  level01: LEVEL_01,
};

export const LEVEL_ORDER: string[] = ['level01'];

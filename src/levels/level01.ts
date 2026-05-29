import type { LevelDef } from './types';

// Level 1 — "The Adventure Jungle", the 120s-style MVP level.
// Five sections from the concept doc, stitched with continuous seams (every
// segment starts and ends at ground y = 560).
const G = 560;

export const LEVEL_01: LevelDef = {
  id: 'level01',
  name: 'The Adventure Jungle',
  durationTargetMs: 70_000, // ideal time for the 3rd star
  startX: 0,
  segments: [
    // 1) JUNGLE ROAD — learn run + jump over small fire/blocks
    {
      id: 's1-road',
      type: 'road',
      length: 1600,
      terrain: [
        { x: 0, y: G },
        { x: 1600, y: G },
      ],
      spawns: [
        { kind: 'webstar', x: 300 },
        { kind: 'fire', x: 520, variant: 'small' },
        { kind: 'webstar', x: 700 },
        { kind: 'block', x: 950, variant: 'small' },
        { kind: 'webstar', x: 1150 },
        { kind: 'fire', x: 1350, variant: 'small' },
        { kind: 'powerup', x: 1490, variant: 'speed' },
        { kind: 'checkpoint', x: 1580 },
      ],
    },
    // 2) GREEN HILL — uphill walk, downhill auto-slide, jump while sliding
    {
      id: 's2-hill',
      type: 'hill',
      length: 1700,
      terrain: [
        { x: 0, y: G },
        { x: 600, y: 400 }, // up
        { x: 1000, y: 400 }, // plateau
        { x: 1300, y: 580 }, // steep down (~31°) => auto-slide
        { x: 1700, y: G },
      ],
      spawns: [
        { kind: 'webstar', x: 300 },
        { kind: 'block', x: 620, variant: 'small' },
        { kind: 'powerup', x: 880, variant: 'superjump' },
        { kind: 'webstar', x: 1010 },
        { kind: 'webstar', x: 1180 }, // collect mid-slide
        { kind: 'fire', x: 1300, variant: 'small' }, // bottom of the hill
        { kind: 'checkpoint', x: 1680 },
      ],
    },
    // 3) SPARKY STONES — timed electricity + a tall block
    {
      id: 's3-electric',
      type: 'road',
      length: 1500,
      terrain: [
        { x: 0, y: G },
        { x: 1500, y: G },
      ],
      spawns: [
        { kind: 'webstar', x: 200 },
        { kind: 'electricity', x: 420, cycleMs: 2200, onRatio: 0.45, phaseMs: 0 },
        { kind: 'block', x: 680, variant: 'tall' },
        { kind: 'electricity', x: 950, cycleMs: 2000, onRatio: 0.45, phaseMs: 1000 },
        { kind: 'fire', x: 1180, variant: 'small' },
        { kind: 'webstar', x: 1280 },
        { kind: 'checkpoint', x: 1460 },
      ],
    },
    // 4) WATER POND — swim across, floating blocks, electric water
    {
      id: 's4-water',
      type: 'water',
      length: 1500,
      terrain: [
        { x: 0, y: G },
        { x: 300, y: G },
        { x: 500, y: 690 }, // pond floor
        { x: 1000, y: 690 },
        { x: 1200, y: G },
        { x: 1500, y: G },
      ],
      spawns: [
        { kind: 'fire', x: 220, variant: 'small' }, // shore
        { kind: 'webstar', x: 430 },
        { kind: 'block', x: 640, floating: true, y: 540, width: 90, height: 38 },
        { kind: 'webstar', x: 760, y: 600 },
        { kind: 'electricity', x: 950, y: 690, height: 150, cycleMs: 2400, onRatio: 0.4, phaseMs: 600 },
        { kind: 'webstar', x: 1120 },
        { kind: 'fire', x: 1320, variant: 'small' }, // far shore
        { kind: 'checkpoint', x: 1460 },
      ],
    },
    // 5) FINAL CHASE — everything at once, then the Queen's web castle
    {
      id: 's5-final',
      type: 'hill',
      length: 2000,
      terrain: [
        { x: 0, y: G },
        { x: 600, y: 470 },
        { x: 900, y: 470 },
        { x: 1400, y: G },
        { x: 2000, y: G },
      ],
      spawns: [
        { kind: 'webstar', x: 200 },
        { kind: 'fire', x: 420, variant: 'small' },
        { kind: 'block', x: 660, variant: 'small' },
        { kind: 'electricity', x: 920, cycleMs: 1800, onRatio: 0.4, phaseMs: 300 },
        { kind: 'webstar', x: 1120 },
        { kind: 'fire', x: 1180, variant: 'long' }, // needs a HIGH jump
        { kind: 'block', x: 1480, variant: 'tall' },
        { kind: 'webstar', x: 1640 },
        { kind: 'powerup', x: 1720, variant: 'shield' },
      ],
    },
  ],
};

// Core engine constants. The game runs a FIXED-timestep sim; Phaser only renders.
export const GAME = {
  WIDTH: 1280,
  HEIGHT: 720,
  /** Fixed simulation step. Physics is identical on 30/60/120/144 Hz displays. */
  FIXED_DT: 1 / 60,
  /** Clamp to avoid spiral-of-death after a tab stall; max sim steps per frame. */
  MAX_STEPS_PER_FRAME: 5,
  GROUND_BASE_Y: 560, // default ground surface height (world y, +y is down)
  GRAVITY: 2000, // px/s^2
  BG_COLOR: '#9fe7f5',
} as const;

export const DEPTH = {
  SKY: 0,
  PARALLAX_FAR: 1,
  PARALLAX_NEAR: 2,
  TERRAIN: 5,
  WATER: 6,
  COLLECTIBLE: 8,
  HAZARD: 10,
  BLOCK: 11,
  MONSTER: 14,
  PLAYER: 15,
  QUEEN: 16,
  FX: 20,
  HUD: 100,
} as const;

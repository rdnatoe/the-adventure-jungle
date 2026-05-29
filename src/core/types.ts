// ---------------------------------------------------------------------------
// Shared pure types for The Adventure Jungle.
// NOTHING in src/core imports Phaser — this whole layer is the deterministic,
// unit-testable "gameplay brain". Phaser is only a renderer/input/audio shell.
// ---------------------------------------------------------------------------

export interface Vec2 {
  x: number;
  y: number;
}

export type PathType = 'road' | 'hill' | 'water';

/** Movement/action intents produced by InputController, consumed by the sim. */
export interface Intents {
  left: boolean;
  right: boolean;
  jump: boolean; // edge handled inside the sim (buffer/coyote)
  highJump: boolean;
}

export function emptyIntents(): Intents {
  return { left: false, right: false, jump: false, highJump: false };
}

export type PlayerStateName =
  | 'idle'
  | 'run'
  | 'jump'
  | 'highjump'
  | 'slide'
  | 'swim'
  | 'hurt';

/** Mutable player state advanced by the deterministic sim. y is the FEET (bottom) position. */
export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  inWater: boolean;
  onBlock: boolean;
  state: PlayerStateName;
  facing: 1 | -1;
  coyoteMs: number; // remaining ms you can still jump after leaving ground
  jumpBufferMs: number; // remaining ms a pressed jump stays queued
  sliding: boolean;
}

// --- Compiled world entities (absolute world coords) ------------------------

export interface AABB {
  x: number; // left
  y: number; // top
  w: number;
  h: number;
}

export type HazardKind = 'fire' | 'electricity';

export interface Hazard {
  id: number;
  kind: HazardKind;
  box: AABB;
  // electricity only: on/off cycle
  cycleMs?: number; // full period
  onRatio?: number; // fraction of the period it is dangerous
  phaseMs?: number; // offset so neighbours don't sync
}

export interface Block {
  id: number;
  box: AABB; // solid: stand on top, blocked from the side
  tall: boolean; // needs a high jump
  floating?: boolean; // sits in water
}

export type CollectibleKind = 'webstar' | 'powerup';
export type PowerUpKind =
  | 'shield'
  | 'speed'
  | 'bubble'
  | 'superjump'
  | 'stickyweb';

export interface Collectible {
  id: number;
  kind: CollectibleKind;
  powerUp?: PowerUpKind;
  pos: Vec2; // center
  r: number; // pickup radius
  taken: boolean;
}

export interface WaterZone {
  box: AABB;
}

// --- Sim events (consumed by HUD / audio / FX in the Phaser layer) ----------

export type SimEventType =
  | 'player:jump'
  | 'player:highjump'
  | 'player:land'
  | 'player:slide'
  | 'player:swim'
  | 'block:bump'
  | 'hazard:hit'
  | 'star:collect'
  | 'powerup:collect'
  | 'heart:lost'
  | 'monster:catch'
  | 'monster:proximity'
  | 'checkpoint'
  | 'level:won'
  | 'level:lost';

export interface SimEvent {
  type: SimEventType;
  hazard?: HazardKind;
  powerUp?: PowerUpKind;
  hearts?: number;
  stars?: number;
  proximity?: ProximityLevel;
  x?: number;
  y?: number;
}

export type ProximityLevel = 'far' | 'near' | 'danger';

export type SimStatus = 'playing' | 'won' | 'lost';

/** Read-only snapshot the renderer/HUD/DebugAPI consume each frame. */
export interface SimSnapshot {
  status: SimStatus;
  elapsedMs: number;
  player: PlayerState;
  monsterX: number;
  gap: number;
  proximity: ProximityLevel;
  hearts: number;
  maxHearts: number;
  invincibleMs: number;
  stars: number;
  totalStars: number;
  score: number;
  goalX: number;
  practice: boolean;
  activePowerUps: Record<string, number>; // kind -> remaining ms
}

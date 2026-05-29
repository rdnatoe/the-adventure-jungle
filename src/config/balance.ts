// ---------------------------------------------------------------------------
// Tunable gameplay constants. This is the single knob-board for game feel.
// Values are starting points; the M6.5 greybox playtest tunes them.
// Units: distance px, time s (unless suffixed Ms), accel px/s^2, vel px/s.
// ---------------------------------------------------------------------------

export const BALANCE = {
  // Player body (AABB; x is center, y is feet/bottom)
  player: {
    width: 44,
    height: 60,
  },

  // Horizontal movement
  move: {
    baseRunSpeed: 270, // overridden per difficulty
    backwardFactor: 0.8,
    accel: 2600, // ground acceleration toward target speed
    airAccel: 1800,
    friction: 2400,
  },

  // Jumping (impulse = initial upward speed). apex ≈ v^2 / (2*gravity).
  jump: {
    impulse: 740, // apex ≈ 137px (held)
    highImpulse: 1010, // apex ≈ 255px (held)
    lowJumpGravityMult: 1.8, // released early => extra gravity = shorter hop (smooth, not collapsed)
    coyoteMs: 110, // grace after leaving ground
    bufferMs: 130, // grace for early press
  },

  // Hill slide
  slide: {
    thresholdRad: 0.30, // ~17°: steeper downhill auto-slides
    accel: 1400, // extra accel along the slope
    maxBoost: 180, // cap added speed
    uphillFactor: 0.6, // walking uphill is slower
  },

  // Water / swim
  water: {
    gravity: 360, // gentle sink
    drag: 3.0, // velocity damping per second
    swimUpImpulse: 360,
    horizontalFactor: 0.72,
    maxSinkSpeed: 220,
  },

  // Damage / health
  health: {
    invincibleMs: 1300,
    knockback: 160, // pushed back a touch on a hazard hit
    knockup: 260,
  },

  // Monster chase ("tension meter"). gap = px the monster is behind the player.
  chase: {
    catchDistance: 46, // gap <= this => caught
    safeGapAfterCatch: 320, // monster shoved back after a catch
    maxGap: 620,
    proximityNear: 260, // gap below this => "near"
    proximityDanger: 130, // gap below this => "danger / run!"
    hitPenalty: 110, // gap instantly lost when you take a hazard hit
    backwardGraceMs: 600, // how long you can reverse before it closes in
    catchPushForward: 70, // player nudged forward on catch so you can recover
  },

  // Scoring
  score: {
    starPoints: 10,
    heartLeftPoints: 50,
    timeBonusMax: 300,
  },

  // Power-up durations (ms)
  powerUps: {
    shieldMs: 12000, // absorbs one hit
    speedMs: 6000,
    speedFactor: 1.4,
    bubbleMs: 8000,
    bubbleFactor: 1.5,
    superJumpUses: 1, // next jump becomes a high jump
    stickyWebMs: 5000, // monster slowed (extra gap recovery)
  },
} as const;

export type Balance = typeof BALANCE;

import { BALANCE } from '../config/balance';
import { aabbOverlapArea } from './geom';
import type { World } from '../levels/compile';
import type { AABB, PlayerState, SimEvent } from './types';

export function createPlayerState(x: number, y: number): PlayerState {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    grounded: true,
    inWater: false,
    onBlock: false,
    state: 'idle',
    facing: 1,
    coyoteMs: 0,
    jumpBufferMs: 0,
    sliding: false,
  };
}

export function playerBox(ps: PlayerState): AABB {
  const { width, height } = BALANCE.player;
  return { x: ps.x - width / 2, y: ps.y - height, w: width, h: height };
}

/** Resolved per-step tuning (difficulty + active power-ups folded into BALANCE). */
export interface PlayerTuning {
  runSpeed: number;
  gravity: number;
  jumpImpulse: number;
  highJumpImpulse: number;
  coyoteMs: number;
  bufferMs: number;
  superJump: boolean; // next jump auto-becomes a high jump
  speedFactor: number; // Speed Legs
  bubbleFactor: number; // Bubble Swim
}

export interface PlayerInput {
  left: boolean;
  right: boolean;
  jumpPressed: boolean; // rising edge
  jumpHeld: boolean;
  highJumpPressed: boolean;
  highJumpHeld: boolean;
}

/**
 * Advance the player one fixed step. Pure: mutates `ps`, returns movement
 * events. Handles run/jump/high-jump/slide/swim, gravity, AABB blocks, and the
 * height-field ground clamp. Hazards/collectibles/chase are the sim's job.
 */
export function stepPlayer(
  ps: PlayerState,
  world: World,
  input: PlayerInput,
  t: PlayerTuning,
  dtMs: number,
): SimEvent[] {
  const dt = dtMs / 1000;
  const B = BALANCE;
  const events: SimEvent[] = [];

  // timers
  ps.coyoteMs = Math.max(0, ps.coyoteMs - dtMs);
  ps.jumpBufferMs = Math.max(0, ps.jumpBufferMs - dtMs);
  if (input.jumpPressed || input.highJumpPressed) ps.jumpBufferMs = t.bufferMs;

  // water state from current position
  const boxNow = playerBox(ps);
  const wasInWater = ps.inWater;
  ps.inWater = world.water.some((w) => {
    const o = aabbOverlapArea(boxNow, w.box);
    return o.ox > 0 && o.oy > 6;
  });
  if (ps.inWater && !wasInWater) events.push({ type: 'player:swim' });

  // ---- horizontal ----
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0) ps.facing = dir > 0 ? 1 : -1;

  let slopeFactor = 1;
  if (ps.grounded && !ps.inWater) {
    const sl = world.terrain.slopeAt(ps.x);
    if ((dir > 0 && sl < 0) || (dir < 0 && sl > 0)) slopeFactor = B.slide.uphillFactor;
  }

  const baseSpeed = ps.inWater
    ? t.runSpeed * B.water.horizontalFactor * t.bubbleFactor
    : t.runSpeed * t.speedFactor;
  let targetVx = dir * baseSpeed * slopeFactor;
  if (dir < 0) targetVx *= B.move.backwardFactor;

  const accel = ps.grounded ? B.move.accel : B.move.airAccel;
  if (targetVx > ps.vx) ps.vx = Math.min(targetVx, ps.vx + accel * dt);
  else if (targetVx < ps.vx) ps.vx = Math.max(targetVx, ps.vx - accel * dt);
  if (dir === 0 && ps.grounded && !ps.sliding) {
    if (ps.vx > 0) ps.vx = Math.max(0, ps.vx - B.move.friction * dt);
    else if (ps.vx < 0) ps.vx = Math.min(0, ps.vx + B.move.friction * dt);
  }

  // ---- vertical ----
  if (ps.inWater) {
    ps.vy += B.water.gravity * dt;
    ps.vy *= Math.max(0, 1 - B.water.drag * dt);
    if (ps.jumpBufferMs > 0 && (input.jumpPressed || input.highJumpPressed)) {
      ps.vy = -B.water.swimUpImpulse;
      ps.jumpBufferMs = 0;
      events.push({ type: 'player:swim' });
    }
    ps.vy = Math.min(ps.vy, B.water.maxSinkSpeed);
    ps.grounded = false;
    ps.sliding = false;
  } else {
    const canJump = ps.grounded || ps.coyoteMs > 0;
    if (ps.jumpBufferMs > 0 && canJump) {
      const high = input.highJumpPressed || input.highJumpHeld || t.superJump;
      ps.vy = -(high ? t.highJumpImpulse : t.jumpImpulse);
      ps.grounded = false;
      ps.onBlock = false;
      ps.coyoteMs = 0;
      ps.jumpBufferMs = 0;
      ps.sliding = false;
      events.push({ type: high ? 'player:highjump' : 'player:jump' });
    }
    // variable jump height via gravity multiplier: releasing early adds extra
    // gravity for a shorter hop. Smooth (unlike a per-frame velocity cut, which
    // collapses the jump) so both kids tapping and the bot get a usable arc.
    const lowJump = ps.vy < 0 && !input.jumpHeld && !input.highJumpHeld;
    ps.vy += t.gravity * dt * (lowJump ? B.jump.lowJumpGravityMult : 1);
  }

  // ---- integrate ----
  ps.x += ps.vx * dt;
  ps.y += ps.vy * dt;

  // left bound is enforced by the sim (monster wall); clamp the world right end
  if (ps.x > world.maxX) ps.x = world.maxX;

  // ---- blocks (AABB min-translation resolution) ----
  ps.onBlock = false;
  const pb = playerBox(ps);
  for (const b of world.blocks) {
    const { ox, oy } = aabbOverlapArea(pb, b.box);
    if (ox <= 0 || oy <= 0) continue;
    if (ox < oy) {
      // resolve horizontally — you must jump over it
      if (pb.x + pb.w / 2 < b.box.x + b.box.w / 2) ps.x -= ox;
      else ps.x += ox;
      ps.vx = 0;
      events.push({ type: 'block:bump' });
    } else {
      // resolve vertically
      if (pb.y + pb.h / 2 < b.box.y + b.box.h / 2) {
        // landed on top
        ps.y = b.box.y;
        ps.vy = 0;
        ps.grounded = true;
        ps.onBlock = true;
      } else {
        ps.y += oy;
        if (ps.vy < 0) ps.vy = 0;
      }
    }
    pb.x = ps.x - pb.w / 2;
    pb.y = ps.y - pb.h;
  }

  // ---- ground clamp (height-field) ----
  const gy = world.terrain.groundY(ps.x);
  let landed = false;
  if (ps.inWater) {
    if (ps.y > gy) {
      ps.y = gy;
      if (ps.vy > 0) ps.vy = 0;
    }
  } else if (ps.onBlock) {
    ps.grounded = true;
  } else if (ps.y >= gy && ps.vy >= 0) {
    if (!ps.grounded && ps.vy > 60) landed = true;
    ps.y = gy;
    ps.vy = 0;
    ps.grounded = true;
  } else if (ps.y < gy - 0.5) {
    if (ps.grounded) ps.coyoteMs = t.coyoteMs;
    ps.grounded = false;
  }
  if (landed) events.push({ type: 'player:land' });

  // ---- slide (grounded, steep downhill) ----
  if (ps.grounded && !ps.inWater && !ps.onBlock) {
    const slope = world.terrain.slopeAt(ps.x);
    const angle = Math.atan(slope);
    if (slope > 0 && angle > B.slide.thresholdRad) {
      const wasSliding = ps.sliding;
      ps.sliding = true;
      ps.vx = Math.min(
        ps.vx + B.slide.accel * Math.sin(angle) * dt,
        t.runSpeed + B.slide.maxBoost,
      );
      if (ps.vx < t.runSpeed * 0.6) ps.vx = t.runSpeed * 0.8;
      if (!wasSliding) events.push({ type: 'player:slide' });
    } else {
      ps.sliding = false;
    }
  } else if (!ps.inWater) {
    ps.sliding = false;
  }

  // ---- resolve state name ----
  if (ps.inWater) ps.state = 'swim';
  else if (!ps.grounded) ps.state = ps.state === 'highjump' && ps.vy < 0 ? 'highjump' : 'jump';
  else if (ps.sliding) ps.state = 'slide';
  else if (Math.abs(ps.vx) > 20) ps.state = 'run';
  else ps.state = 'idle';

  return events;
}

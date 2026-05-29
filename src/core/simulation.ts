import { GAME } from '../config/gameConfig';
import { BALANCE } from '../config/balance';
import type { DifficultyConfig } from '../config/difficulty';
import { ChaseModel } from './chase';
import { HealthModel } from './health';
import { isHazardDangerous } from './hazards';
import { aabbOverlap, circleAabbOverlap } from './geom';
import { computeScore, computeStars } from './scoring';
import { createPlayerState, playerBox, stepPlayer } from './player';
import type { PlayerInput, PlayerTuning } from './player';
import type { World } from '../levels/compile';
import type {
  AABB,
  Intents,
  PowerUpKind,
  ProximityLevel,
  SimEvent,
  SimSnapshot,
  SimStatus,
} from './types';
import { emptyIntents } from './types';

export interface SimOptions {
  practice?: boolean;
}

export interface SimResult {
  completed: boolean;
  stars: 0 | 1 | 2 | 3;
  starsCollected: number;
  totalStars: number;
  heartsLeft: number;
  timeMs: number;
  score: number;
}

/**
 * The deterministic, fixed-step game model. The Phaser GameScene and every
 * automated test drive THIS — there is no second copy of the rules, so the sim
 * harness and the real game can never diverge.
 */
export class Simulation {
  readonly world: World;
  readonly diff: DifficultyConfig;
  readonly practice: boolean;

  ps = createPlayerState(0, 0);
  health: HealthModel;
  chase: ChaseModel;

  status: SimStatus = 'playing';
  elapsedMs = 0;
  starsCollected = 0;
  score = 0;

  activePowerUps: Record<string, number> = {};
  private prev: Intents = emptyIntents();
  private lastProximity: ProximityLevel = 'far';
  private nextCheckpoint = 0;
  private finalResult: SimResult | null = null;

  constructor(world: World, diff: DifficultyConfig, opts: SimOptions = {}) {
    this.world = world;
    this.diff = diff;
    this.practice = !!opts.practice;
    this.health = new HealthModel(diff.hearts);
    this.chase = new ChaseModel(diff);
    this.ps = createPlayerState(world.startX, world.startY);
  }

  private tuning(): PlayerTuning {
    return {
      runSpeed: this.diff.runSpeed,
      gravity: GAME.GRAVITY,
      jumpImpulse: BALANCE.jump.impulse,
      highJumpImpulse: BALANCE.jump.highImpulse,
      coyoteMs: BALANCE.jump.coyoteMs + this.diff.jumpAssistMs,
      bufferMs: BALANCE.jump.bufferMs + this.diff.jumpAssistMs,
      superJump: (this.activePowerUps.superjump ?? 0) > 0,
      speedFactor: (this.activePowerUps.speed ?? 0) > 0 ? BALANCE.powerUps.speedFactor : 1,
      bubbleFactor: (this.activePowerUps.bubble ?? 0) > 0 ? BALANCE.powerUps.bubbleFactor : 1,
    };
  }

  /** Shrunken hurtbox so hazards feel fair (smaller than the art). */
  private hurtBox(): AABB {
    const b = playerBox(this.ps);
    const shrinkX = b.w * 0.22;
    const shrinkTop = b.h * 0.16;
    return { x: b.x + shrinkX, y: b.y + shrinkTop, w: b.w - shrinkX * 2, h: b.h - shrinkTop };
  }

  step(intents: Intents, dtMs: number): SimEvent[] {
    if (this.status !== 'playing') return [];
    const events: SimEvent[] = [];
    this.elapsedMs += dtMs;

    const input: PlayerInput = {
      left: intents.left,
      right: intents.right,
      jumpPressed: intents.jump && !this.prev.jump,
      jumpHeld: intents.jump,
      highJumpPressed: intents.highJump && !this.prev.highJump,
      highJumpHeld: intents.highJump,
    };

    const prevX = this.ps.x;
    const tuning = this.tuning();
    const moveEvents = stepPlayer(this.ps, this.world, input, tuning, dtMs);
    events.push(...moveEvents);

    // consume Super Jump Web on the jump it powered
    if (tuning.superJump && moveEvents.some((e) => e.type === 'player:highjump' || e.type === 'player:jump')) {
      delete this.activePowerUps.superjump;
    }

    // timers
    this.health.update(dtMs);
    for (const k of Object.keys(this.activePowerUps)) {
      if (k === 'superjump') continue;
      this.activePowerUps[k] -= dtMs;
      if (this.activePowerUps[k] <= 0) {
        if (k === 'shield') this.health.shield = false;
        delete this.activePowerUps[k];
      }
    }

    // world bounds (can't run off the left edge)
    const margin = BALANCE.player.width / 2 + 4;
    if (this.ps.x < this.world.minX + margin) {
      this.ps.x = this.world.minX + margin;
      if (this.ps.vx < 0) this.ps.vx = 0;
    }

    // ---- hazards ----
    if (!this.practice && !this.health.invincible) {
      const hb = this.hurtBox();
      for (const h of this.world.hazards) {
        if (!isHazardDangerous(h, this.elapsedMs)) continue;
        if (!aabbOverlap(hb, h.box)) continue;
        const res = this.health.damage(BALANCE.health.invincibleMs);
        if (res === 'ignored') break;
        this.chase.penalizeHit();
        this.ps.vx = -this.ps.facing * BALANCE.health.knockback;
        this.ps.vy = -BALANCE.health.knockup;
        this.ps.grounded = false;
        events.push({ type: 'hazard:hit', hazard: h.kind });
        if (res === 'hurt') events.push({ type: 'heart:lost', hearts: this.health.hearts });
        break;
      }
    }

    // ---- collectibles ----
    const cx = this.ps.x;
    const cy = this.ps.y - BALANCE.player.height / 2;
    for (const c of this.world.collectibles) {
      if (c.taken) continue;
      if (!circleAabbOverlap(cx, cy, c.r, { x: c.pos.x - c.r, y: c.pos.y - c.r, w: c.r * 2, h: c.r * 2 })) {
        // cheap AABB pre-check then precise circle
      }
      const dx = cx - c.pos.x;
      const dy = cy - c.pos.y;
      if (dx * dx + dy * dy > c.r * c.r) continue;
      c.taken = true;
      if (c.kind === 'webstar') {
        this.starsCollected++;
        this.score += BALANCE.score.starPoints;
        events.push({ type: 'star:collect', stars: this.starsCollected });
      } else {
        this.activatePowerUp(c.powerUp ?? 'shield');
        events.push({ type: 'powerup:collect', powerUp: c.powerUp });
      }
    }

    // ---- checkpoints ----
    while (
      this.nextCheckpoint < this.world.checkpoints.length &&
      this.ps.x >= this.world.checkpoints[this.nextCheckpoint]
    ) {
      this.nextCheckpoint++;
      this.chase.boost(70);
      events.push({ type: 'checkpoint' });
    }

    // ---- chase ----
    if (!this.practice) {
      const dx = this.ps.x - prevX;
      this.chase.update(dtMs, {
        forward: dx > 0.5,
        backward: dx < -0.5,
        sliding: this.ps.sliding,
      });

      if (this.chase.caught) {
        this.chase.resetAfterCatch();
        this.ps.x += BALANCE.chase.catchPushForward;
        const res = this.health.damage(BALANCE.health.invincibleMs);
        events.push({ type: 'monster:catch' });
        if (res === 'hurt') events.push({ type: 'heart:lost', hearts: this.health.hearts });
      }

      const prox = this.chase.proximity();
      if (prox !== this.lastProximity) {
        this.lastProximity = prox;
        events.push({ type: 'monster:proximity', proximity: prox });
      }
    }

    // ---- win / lose ----
    if (this.ps.x >= this.world.goalX) {
      this.status = 'won';
      this.finalResult = this.computeResult(true);
      this.score = this.finalResult.score;
      events.push({ type: 'level:won', stars: this.finalResult.stars });
    } else if (this.health.dead) {
      this.status = 'lost';
      this.finalResult = this.computeResult(false);
      events.push({ type: 'level:lost' });
    }

    this.prev = { ...intents };
    return events;
  }

  private activatePowerUp(kind: PowerUpKind): void {
    const p = BALANCE.powerUps;
    switch (kind) {
      case 'shield':
        this.health.shield = true;
        this.activePowerUps.shield = p.shieldMs;
        break;
      case 'speed':
        this.activePowerUps.speed = p.speedMs;
        break;
      case 'bubble':
        this.activePowerUps.bubble = p.bubbleMs;
        break;
      case 'superjump':
        this.activePowerUps.superjump = 999_999;
        break;
      case 'stickyweb':
        this.chase.slowMonsterMs = p.stickyWebMs;
        break;
    }
  }

  private computeResult(completed: boolean): SimResult {
    const stars = computeStars({
      completed,
      heartsLeft: this.health.hearts,
      maxHearts: this.health.maxHearts,
      timeMs: this.elapsedMs,
      targetMs: this.world.level.durationTargetMs,
    });
    const score = completed
      ? computeScore({
          starsCollected: this.starsCollected,
          heartsLeft: this.health.hearts,
          timeMs: this.elapsedMs,
          targetMs: this.world.level.durationTargetMs,
        })
      : this.starsCollected * BALANCE.score.starPoints;
    return {
      completed,
      stars,
      starsCollected: this.starsCollected,
      totalStars: this.world.totalStars,
      heartsLeft: this.health.hearts,
      timeMs: this.elapsedMs,
      score,
    };
  }

  result(): SimResult {
    return this.finalResult ?? this.computeResult(this.status === 'won');
  }

  get snapshot(): SimSnapshot {
    return {
      status: this.status,
      elapsedMs: this.elapsedMs,
      player: this.ps,
      monsterX: this.chase.monsterX(this.ps.x),
      gap: this.chase.gap,
      proximity: this.practice ? 'far' : this.chase.proximity(),
      hearts: this.health.hearts,
      maxHearts: this.health.maxHearts,
      invincibleMs: this.health.invincibleMs,
      stars: this.starsCollected,
      totalStars: this.world.totalStars,
      score: this.score,
      goalX: this.world.goalX,
      practice: this.practice,
      activePowerUps: { ...this.activePowerUps },
    };
  }
}

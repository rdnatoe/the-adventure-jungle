import { BALANCE } from '../config/balance';
import type { DifficultyConfig } from '../config/difficulty';
import type { ProximityLevel } from './types';

export interface ChaseSignals {
  forward: boolean; // net rightward progress this step
  backward: boolean; // moving left
  sliding: boolean;
}

/**
 * The monster as a "tension meter", not an AI chaser. `gap` is how far behind
 * the player the monster is. Mistakes close it; good play opens it. It can
 * never path-fail and is fully deterministic — the whole model is unit-tested.
 */
export class ChaseModel {
  gap: number;
  slowMonsterMs = 0; // Sticky Web Trap slows the monster (= faster recovery)
  private backwardMs = 0;

  constructor(private readonly diff: DifficultyConfig) {
    this.gap = diff.monsterBaseGap;
  }

  get caught(): boolean {
    return this.gap <= BALANCE.chase.catchDistance;
  }

  proximity(): ProximityLevel {
    if (this.gap <= BALANCE.chase.proximityDanger) return 'danger';
    if (this.gap <= BALANCE.chase.proximityNear) return 'near';
    return 'far';
  }

  monsterX(playerX: number): number {
    return playerX - this.gap;
  }

  update(dtMs: number, sig: ChaseSignals): void {
    const dt = dtMs / 1000;
    const c = BALANCE.chase;

    this.backwardMs = sig.backward ? this.backwardMs + dtMs : 0;
    if (this.slowMonsterMs > 0) this.slowMonsterMs = Math.max(0, this.slowMonsterMs - dtMs);

    let recover = this.diff.monsterRecoverRate;
    if (sig.sliding) recover *= 1.6;
    if (this.slowMonsterMs > 0) recover *= 1.8;

    if (sig.forward) {
      this.gap += recover * dt;
    } else if (sig.backward && this.backwardMs > c.backwardGraceMs) {
      this.gap -= this.diff.monsterApproachRate * dt;
    } else {
      // idle: monster creeps in, but more gently than active backward
      this.gap -= this.diff.monsterApproachRate * 0.7 * dt;
    }

    this.gap = Math.max(0, Math.min(c.maxGap, this.gap));
  }

  /** Instant gap loss when the player takes a hazard hit. */
  penalizeHit(): void {
    this.gap = Math.max(0, this.gap - BALANCE.chase.hitPenalty);
  }

  /** After a catch, shove the monster back so play continues (no instant death). */
  resetAfterCatch(): void {
    this.gap = BALANCE.chase.safeGapAfterCatch;
  }

  boost(px: number): void {
    this.gap = Math.min(BALANCE.chase.maxGap, this.gap + px);
  }
}

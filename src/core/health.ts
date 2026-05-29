export type DamageResult = 'ignored' | 'shielded' | 'hurt';

/** Hearts + invincibility frames + a one-shot Web Shield. Pure & testable. */
export class HealthModel {
  hearts: number;
  readonly maxHearts: number;
  invincibleMs = 0;
  shield = false;

  constructor(hearts: number) {
    this.hearts = hearts;
    this.maxHearts = hearts;
  }

  get dead(): boolean {
    return this.hearts <= 0;
  }

  get invincible(): boolean {
    return this.invincibleMs > 0;
  }

  update(dtMs: number): void {
    if (this.invincibleMs > 0) {
      this.invincibleMs = Math.max(0, this.invincibleMs - dtMs);
    }
  }

  /** Apply a hit. i-frames block repeats; a shield absorbs without losing a heart. */
  damage(invincibleMs: number): DamageResult {
    if (this.invincible) return 'ignored';
    if (this.shield) {
      this.shield = false;
      this.invincibleMs = invincibleMs;
      return 'shielded';
    }
    this.hearts = Math.max(0, this.hearts - 1);
    this.invincibleMs = invincibleMs;
    return 'hurt';
  }
}

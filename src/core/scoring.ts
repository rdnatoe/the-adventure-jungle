import { BALANCE } from '../config/balance';

export interface StarInput {
  completed: boolean;
  heartsLeft: number;
  maxHearts: number;
  timeMs: number;
  targetMs: number;
}

/**
 * Star rating (0 = not completed). Note: completing the level always means you
 * were alive (>=1 heart), so the bands are:
 *   3 — no hearts lost AND within the time target
 *   2 — finished with >= 2 hearts
 *   1 — finished with exactly 1 heart
 */
export function computeStars(p: StarInput): 0 | 1 | 2 | 3 {
  if (!p.completed) return 0;
  if (p.heartsLeft >= p.maxHearts && p.timeMs <= p.targetMs) return 3;
  if (p.heartsLeft >= 2) return 2;
  return 1;
}

export interface ScoreInput {
  starsCollected: number;
  heartsLeft: number;
  timeMs: number;
  targetMs: number;
}

export function computeScore(p: ScoreInput): number {
  const b = BALANCE.score;
  const timeBonus = Math.max(
    0,
    Math.round(b.timeBonusMax * (1 - p.timeMs / (p.targetMs * 1.6))),
  );
  return p.starsCollected * b.starPoints + p.heartsLeft * b.heartLeftPoints + timeBonus;
}

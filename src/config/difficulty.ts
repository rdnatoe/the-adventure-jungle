// Three difficulty presets from the concept doc. Applied at sim start; they
// scale the shared BALANCE knobs rather than forking gameplay code.

export type DifficultyId = 'easy' | 'brave' | 'super';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  ageHint: string;
  hearts: number;
  runSpeed: number;
  /** Monster gap recovery (px/s) earned by running forward. */
  monsterRecoverRate: number;
  /** Monster gap lost (px/s) while idle / backing up. */
  monsterApproachRate: number;
  monsterBaseGap: number;
  /** 0..1 — multiplies authored hazard density (skips some spawns when < 1). */
  obstacleDensity: number;
  /** Extra ms an electricity gate reads as "safe" before/after the on-phase. */
  electricityForgiveness: number;
  /** Extra coyote + buffer ms layered on BALANCE for younger players. */
  jumpAssistMs: number;
  /** 0..1 — fraction of authored power-ups that actually appear. */
  powerUpFrequency: number;
}

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy Adventure',
    ageHint: 'Ages 6–7',
    hearts: 4,
    runSpeed: 250,
    monsterRecoverRate: 150,
    monsterApproachRate: 120,
    monsterBaseGap: 380,
    obstacleDensity: 0.7,
    electricityForgiveness: 260,
    jumpAssistMs: 60,
    powerUpFrequency: 1.0,
  },
  brave: {
    id: 'brave',
    label: 'Brave Adventure',
    ageHint: 'Ages 8–9',
    hearts: 3,
    runSpeed: 290,
    monsterRecoverRate: 120,
    monsterApproachRate: 150,
    monsterBaseGap: 320,
    obstacleDensity: 1.0,
    electricityForgiveness: 140,
    jumpAssistMs: 20,
    powerUpFrequency: 0.8,
  },
  super: {
    id: 'super',
    label: 'Super Spider Challenge',
    ageHint: 'Ages 9–10',
    hearts: 3,
    runSpeed: 330,
    monsterRecoverRate: 95,
    monsterApproachRate: 185,
    monsterBaseGap: 280,
    obstacleDensity: 1.0,
    electricityForgiveness: 60,
    jumpAssistMs: 0,
    powerUpFrequency: 0.6,
  },
};

export const DEFAULT_DIFFICULTY: DifficultyId = 'easy';

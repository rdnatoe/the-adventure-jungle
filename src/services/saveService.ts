import { DEFAULT_DIFFICULTY, type DifficultyId } from '../config/difficulty';

export interface Settings {
  muteAll: boolean;
  music: number; // 0..1
  sfx: number; // 0..1
  reducedMotion: boolean;
}

export interface SaveData {
  version: 1;
  settings: Settings;
  bestStars: Record<string, number>;
  bestScore: Record<string, number>;
  lastDifficulty: DifficultyId;
}

export const SAVE_KEY = 'taj-save';
export const SAVE_VERSION = 1 as const;

export const DEFAULT_SETTINGS: Settings = {
  muteAll: false,
  music: 0.6,
  sfx: 0.85,
  reducedMotion: false,
};

const mem: Record<string, string> = {};
const memoryStorage: Pick<Storage, 'getItem' | 'setItem'> = {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => {
    mem[k] = v;
  },
};

function defaultStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  try {
    if (typeof localStorage !== 'undefined') {
      const probe = '__taj_probe__';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return localStorage;
    }
  } catch {
    /* fall through to memory (private mode / SSR / tests) */
  }
  return memoryStorage;
}

/** Versioned, corruption-tolerant persistence. Stores only settings + bests. */
export class SaveService {
  data: SaveData;

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> = defaultStorage()) {
    this.data = this.load();
  }

  private fresh(): SaveData {
    return {
      version: SAVE_VERSION,
      settings: { ...DEFAULT_SETTINGS },
      bestStars: {},
      bestScore: {},
      lastDifficulty: DEFAULT_DIFFICULTY,
    };
  }

  private load(): SaveData {
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return this.fresh();
      return this.migrate(JSON.parse(raw));
    } catch {
      return this.fresh();
    }
  }

  /** Forward-compatible migration: merge known fields onto a fresh default. */
  migrate(parsed: unknown): SaveData {
    const d = this.fresh();
    if (!parsed || typeof parsed !== 'object') return d;
    const p = parsed as Partial<SaveData>;
    if (p.settings && typeof p.settings === 'object') {
      Object.assign(d.settings, p.settings);
    }
    if (p.bestStars && typeof p.bestStars === 'object') d.bestStars = { ...p.bestStars };
    if (p.bestScore && typeof p.bestScore === 'object') d.bestScore = { ...p.bestScore };
    if (p.lastDifficulty) d.lastDifficulty = p.lastDifficulty;
    return d;
  }

  save(): void {
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      /* ignore quota / disabled storage */
    }
  }

  get settings(): Settings {
    return this.data.settings;
  }

  updateSettings(patch: Partial<Settings>): void {
    Object.assign(this.data.settings, patch);
    this.save();
  }

  recordResult(levelId: string, stars: number, score: number): void {
    this.data.bestStars[levelId] = Math.max(this.data.bestStars[levelId] ?? 0, stars);
    this.data.bestScore[levelId] = Math.max(this.data.bestScore[levelId] ?? 0, score);
    this.save();
  }

  setLastDifficulty(id: DifficultyId): void {
    this.data.lastDifficulty = id;
    this.save();
  }
}

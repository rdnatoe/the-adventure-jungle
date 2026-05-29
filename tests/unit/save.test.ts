import { SaveService, SAVE_KEY, DEFAULT_SETTINGS } from '../../src/services/saveService';
import { DEFAULT_DIFFICULTY } from '../../src/config/difficulty';

/** A tiny in-memory Storage-like object backed by a Map. */
function memStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe('SaveService', () => {
  it('starts with defaults when storage is empty', () => {
    const store = memStorage();
    const svc = new SaveService(store);
    expect(svc.data.version).toBe(1);
    expect(svc.settings).toEqual(DEFAULT_SETTINGS);
    expect(svc.data.bestStars).toEqual({});
    expect(svc.data.bestScore).toEqual({});
    expect(svc.data.lastDifficulty).toBe(DEFAULT_DIFFICULTY);
  });

  it('save() then reload yields the same data (round-trips through storage)', () => {
    const store = memStorage();
    const a = new SaveService(store);
    a.updateSettings({ music: 0.1, muteAll: true });
    a.recordResult('level01', 3, 1234);
    a.setLastDifficulty('super');

    // a fresh service over the SAME storage should read back identical data
    const b = new SaveService(store);
    expect(b.data).toEqual(a.data);
    expect(b.settings.music).toBe(0.1);
    expect(b.settings.muteAll).toBe(true);
    expect(b.data.bestStars.level01).toBe(3);
    expect(b.data.bestScore.level01).toBe(1234);
    expect(b.data.lastDifficulty).toBe('super');
  });

  it('persists to the underlying storage under SAVE_KEY', () => {
    const store = memStorage();
    const svc = new SaveService(store);
    svc.recordResult('level01', 2, 500);
    const raw = store.getItem(SAVE_KEY);
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw as string);
    expect(parsed.bestStars.level01).toBe(2);
  });

  describe('migrate() — corruption tolerance', () => {
    it('returns fresh defaults for non-object input (null/number/string)', () => {
      const svc = new SaveService(memStorage());
      const fresh = new SaveService(memStorage()).data;
      expect(svc.migrate(null)).toEqual(fresh);
      expect(svc.migrate(42 as unknown)).toEqual(fresh);
      expect(svc.migrate('garbage' as unknown)).toEqual(fresh);
      expect(svc.migrate(undefined)).toEqual(fresh);
    });

    it('merges partial settings onto defaults (keeps unknown defaults intact)', () => {
      const svc = new SaveService(memStorage());
      const merged = svc.migrate({ settings: { music: 0.2 } });
      expect(merged.settings.music).toBe(0.2);
      // untouched fields keep their defaults
      expect(merged.settings.sfx).toBe(DEFAULT_SETTINGS.sfx);
      expect(merged.settings.muteAll).toBe(DEFAULT_SETTINGS.muteAll);
    });

    it('keeps best maps and lastDifficulty when present', () => {
      const svc = new SaveService(memStorage());
      const merged = svc.migrate({
        bestStars: { level01: 3 },
        bestScore: { level01: 99 },
        lastDifficulty: 'brave',
      });
      expect(merged.bestStars).toEqual({ level01: 3 });
      expect(merged.bestScore).toEqual({ level01: 99 });
      expect(merged.lastDifficulty).toBe('brave');
    });

    it('ignores wrong-typed sub-objects gracefully', () => {
      const svc = new SaveService(memStorage());
      const merged = svc.migrate({ settings: 'nope', bestStars: 5, bestScore: null });
      expect(merged.settings).toEqual(DEFAULT_SETTINGS);
      expect(merged.bestStars).toEqual({});
      expect(merged.bestScore).toEqual({});
    });

    it('recovers to defaults when storage holds corrupt JSON', () => {
      const store = memStorage();
      store.setItem(SAVE_KEY, '{not valid json');
      const svc = new SaveService(store);
      expect(svc.settings).toEqual(DEFAULT_SETTINGS);
      expect(svc.data.bestStars).toEqual({});
    });

    it('recovers to defaults when storage holds partial JSON', () => {
      const store = memStorage();
      store.setItem(SAVE_KEY, JSON.stringify({ lastDifficulty: 'super' }));
      const svc = new SaveService(store);
      // present field kept, everything else defaulted
      expect(svc.data.lastDifficulty).toBe('super');
      expect(svc.settings).toEqual(DEFAULT_SETTINGS);
      expect(svc.data.bestStars).toEqual({});
    });
  });

  describe('recordResult — keeps the best', () => {
    it('keeps the MAX stars and MAX score across calls', () => {
      const svc = new SaveService(memStorage());
      svc.recordResult('level01', 2, 800);
      svc.recordResult('level01', 1, 1500); // fewer stars, higher score
      expect(svc.data.bestStars.level01).toBe(2); // best stars retained
      expect(svc.data.bestScore.level01).toBe(1500); // best score retained

      svc.recordResult('level01', 3, 100); // more stars, lower score
      expect(svc.data.bestStars.level01).toBe(3);
      expect(svc.data.bestScore.level01).toBe(1500);
    });

    it('tracks levels independently', () => {
      const svc = new SaveService(memStorage());
      svc.recordResult('level01', 3, 1000);
      svc.recordResult('level02', 1, 200);
      expect(svc.data.bestStars).toEqual({ level01: 3, level02: 1 });
    });
  });

  it('updateSettings merges and persists', () => {
    const store = memStorage();
    const svc = new SaveService(store);
    svc.updateSettings({ reducedMotion: true });
    expect(svc.settings.reducedMotion).toBe(true);
    // persisted
    expect(JSON.parse(store.getItem(SAVE_KEY) as string).settings.reducedMotion).toBe(true);
  });

  it('setLastDifficulty persists the choice', () => {
    const store = memStorage();
    const svc = new SaveService(store);
    svc.setLastDifficulty('brave');
    expect(JSON.parse(store.getItem(SAVE_KEY) as string).lastDifficulty).toBe('brave');
  });

  describe('default storage (no injected storage)', () => {
    // Under happy-dom, localStorage exists; this exercises defaultStorage().
    it('constructs and persists using the ambient localStorage', () => {
      try {
        localStorage.clear();
      } catch {
        /* ignore */
      }
      const svc = new SaveService();
      svc.recordResult('level01', 2, 321);
      const reload = new SaveService();
      expect(reload.data.bestStars.level01).toBe(2);
      expect(reload.data.bestScore.level01).toBe(321);
    });
  });

  describe('storage failure tolerance', () => {
    it('save() swallows a throwing setItem (e.g. quota / disabled storage)', () => {
      const throwing = {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceeded');
        },
      };
      const svc = new SaveService(throwing);
      // recordResult -> save() must not throw even though setItem throws
      expect(() => svc.recordResult('level01', 3, 999)).not.toThrow();
      // in-memory data still updated
      expect(svc.data.bestStars.level01).toBe(3);
    });

    it('load() falls back to defaults when getItem throws', () => {
      const throwing = {
        getItem: () => {
          throw new Error('disabled');
        },
        setItem: () => {},
      };
      const svc = new SaveService(throwing);
      expect(svc.settings).toEqual(DEFAULT_SETTINGS);
      expect(svc.data.version).toBe(1);
    });
  });
});

export type Handler<T> = (payload: T) => void;

/**
 * Tiny typed event emitter for decoupled cross-scene messaging. `on` returns an
 * unsubscribe fn; scenes MUST call it on shutdown so endless "Play Again"
 * restarts never accumulate duplicate listeners (verified by a unit test).
 */
export class TypedEmitter<Events extends Record<string, unknown>> {
  private map = new Map<keyof Events, Set<Handler<unknown>>>();

  on<K extends keyof Events>(key: K, handler: Handler<Events[K]>): () => void {
    let set = this.map.get(key);
    if (!set) {
      set = new Set();
      this.map.set(key, set);
    }
    set.add(handler as Handler<unknown>);
    return () => this.off(key, handler);
  }

  once<K extends keyof Events>(key: K, handler: Handler<Events[K]>): () => void {
    const off = this.on(key, (p) => {
      off();
      handler(p);
    });
    return off;
  }

  off<K extends keyof Events>(key: K, handler: Handler<Events[K]>): void {
    this.map.get(key)?.delete(handler as Handler<unknown>);
  }

  emit<K extends keyof Events>(key: K, payload: Events[K]): void {
    const set = this.map.get(key);
    if (!set) return;
    for (const h of [...set]) (h as Handler<Events[K]>)(payload);
  }

  listenerCount(key?: keyof Events): number {
    if (key !== undefined) return this.map.get(key)?.size ?? 0;
    let n = 0;
    for (const set of this.map.values()) n += set.size;
    return n;
  }

  clear(): void {
    this.map.clear();
  }
}

/** Global game-level events (settings, audio). Scene-local UI uses snapshots. */
export type GameEvents = {
  'settings:changed': void;
  'audio:unlock': void;
};

export const gameBus = new TypedEmitter<GameEvents>();

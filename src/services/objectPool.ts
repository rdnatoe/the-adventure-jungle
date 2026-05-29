/**
 * Generic object pool. Hazards, stars, particles and sparks are recycled rather
 * than created/destroyed each frame — this is what keeps the frame rate steady
 * on low-end tablets/Chromebooks (no GC stutter).
 */
export class ObjectPool<T> {
  private free: T[] = [];
  private inUse = new Set<T>();

  constructor(
    private readonly factory: () => T,
    private readonly reset: (item: T) => void,
    preallocate = 0,
  ) {
    for (let i = 0; i < preallocate; i++) this.free.push(factory());
  }

  get(): T {
    const item = this.free.pop() ?? this.factory();
    this.inUse.add(item);
    return item;
  }

  release(item: T): void {
    if (this.inUse.delete(item)) {
      this.reset(item);
      this.free.push(item);
    }
  }

  releaseAll(): void {
    for (const item of this.inUse) {
      this.reset(item);
      this.free.push(item);
    }
    this.inUse.clear();
  }

  get activeCount(): number {
    return this.inUse.size;
  }

  get freeCount(): number {
    return this.free.length;
  }

  get totalCount(): number {
    return this.inUse.size + this.free.length;
  }
}

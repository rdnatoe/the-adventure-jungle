import { ObjectPool } from '../../src/services/objectPool';

interface Particle {
  id: number;
  active: boolean;
}

let nextId = 0;
function makePool(preallocate = 0) {
  nextId = 0;
  return new ObjectPool<Particle>(
    () => ({ id: nextId++, active: true }),
    (item) => {
      item.active = false;
    },
    preallocate,
  );
}

describe('ObjectPool', () => {
  it('preallocates into the free list (totalCount reflects it)', () => {
    const pool = makePool(5);
    expect(pool.freeCount).toBe(5);
    expect(pool.activeCount).toBe(0);
    expect(pool.totalCount).toBe(5);
  });

  it('get() creates a new item when the free list is empty', () => {
    const pool = makePool(0);
    const a = pool.get();
    expect(a).toBeDefined();
    expect(pool.activeCount).toBe(1);
    expect(pool.freeCount).toBe(0);
    expect(pool.totalCount).toBe(1);
  });

  it('get() reuses a freed item (release then get returns the SAME instance)', () => {
    const pool = makePool(0);
    const a = pool.get();
    pool.release(a);
    const b = pool.get();
    expect(b).toBe(a); // same object identity, recycled
    expect(pool.activeCount).toBe(1);
  });

  it('reset() runs on release (recycled item is cleaned)', () => {
    const pool = makePool(0);
    const a = pool.get();
    a.active = true;
    pool.release(a);
    expect(a.active).toBe(false); // reset cleared it
  });

  it('counts are correct through get/release cycles', () => {
    const pool = makePool(0);
    const a = pool.get();
    const b = pool.get();
    const c = pool.get();
    expect(pool.activeCount).toBe(3);
    expect(pool.freeCount).toBe(0);
    expect(pool.totalCount).toBe(3);

    pool.release(b);
    expect(pool.activeCount).toBe(2);
    expect(pool.freeCount).toBe(1);
    expect(pool.totalCount).toBe(3);

    const d = pool.get(); // should reuse b
    expect(d).toBe(b);
    expect(pool.activeCount).toBe(3);
    expect(pool.freeCount).toBe(0);

    // silence unused-var lint while keeping references live
    expect([a, c, d].length).toBe(3);
  });

  it('releasing an item not in use is a no-op (no double free)', () => {
    const pool = makePool(0);
    const a = pool.get();
    pool.release(a);
    const before = { free: pool.freeCount, active: pool.activeCount, total: pool.totalCount };
    pool.release(a); // already released
    expect(pool.freeCount).toBe(before.free);
    expect(pool.activeCount).toBe(before.active);
    expect(pool.totalCount).toBe(before.total);
  });

  it('releaseAll() returns every active item to the free list and resets them', () => {
    const pool = makePool(0);
    const items = [pool.get(), pool.get(), pool.get()];
    items.forEach((i) => (i.active = true));
    expect(pool.activeCount).toBe(3);

    pool.releaseAll();
    expect(pool.activeCount).toBe(0);
    expect(pool.freeCount).toBe(3);
    expect(pool.totalCount).toBe(3);
    items.forEach((i) => expect(i.active).toBe(false)); // all reset
  });

  it('after releaseAll the freed items are reused (no new allocations)', () => {
    const pool = makePool(0);
    const a = pool.get();
    const b = pool.get();
    pool.releaseAll();
    const x = pool.get();
    const y = pool.get();
    // recycled instances (order may vary), but no growth in total
    expect(pool.totalCount).toBe(2);
    expect([a, b]).toContain(x);
    expect([a, b]).toContain(y);
    expect(x).not.toBe(y);
  });
});

import { TypedEmitter } from '../../src/services/eventBus';

type Events = {
  hello: string;
  ping: number;
  void: void;
};

describe('TypedEmitter', () => {
  it('on/emit delivers the payload to the handler', () => {
    const bus = new TypedEmitter<Events>();
    const received: string[] = [];
    bus.on('hello', (p) => received.push(p));
    bus.emit('hello', 'world');
    expect(received).toEqual(['world']);
  });

  it('delivers to multiple handlers for the same key', () => {
    const bus = new TypedEmitter<Events>();
    let a = 0;
    let b = 0;
    bus.on('ping', (n) => (a += n));
    bus.on('ping', (n) => (b += n));
    bus.emit('ping', 5);
    expect(a).toBe(5);
    expect(b).toBe(5);
  });

  it('emit with no listeners is a no-op', () => {
    const bus = new TypedEmitter<Events>();
    expect(() => bus.emit('hello', 'x')).not.toThrow();
  });

  it('the returned unsubscribe fn stops delivery', () => {
    const bus = new TypedEmitter<Events>();
    let count = 0;
    const off = bus.on('ping', () => count++);
    bus.emit('ping', 1);
    off();
    bus.emit('ping', 1);
    expect(count).toBe(1);
  });

  it('off(key, handler) stops delivery', () => {
    const bus = new TypedEmitter<Events>();
    let count = 0;
    const handler = () => count++;
    bus.on('ping', handler);
    bus.emit('ping', 1);
    bus.off('ping', handler);
    bus.emit('ping', 1);
    expect(count).toBe(1);
  });

  it('once fires exactly once then auto-unsubscribes', () => {
    const bus = new TypedEmitter<Events>();
    let count = 0;
    bus.once('ping', () => count++);
    bus.emit('ping', 1);
    bus.emit('ping', 1);
    bus.emit('ping', 1);
    expect(count).toBe(1);
  });

  it('once returns an unsubscribe that prevents the single fire', () => {
    const bus = new TypedEmitter<Events>();
    let count = 0;
    const off = bus.once('ping', () => count++);
    off();
    bus.emit('ping', 1);
    expect(count).toBe(0);
  });

  describe('listenerCount', () => {
    it('reports per-key counts accurately', () => {
      const bus = new TypedEmitter<Events>();
      expect(bus.listenerCount('ping')).toBe(0);
      const offA = bus.on('ping', () => {});
      bus.on('ping', () => {});
      expect(bus.listenerCount('ping')).toBe(2);
      offA();
      expect(bus.listenerCount('ping')).toBe(1);
    });

    it('reports the total across all keys when called with no key', () => {
      const bus = new TypedEmitter<Events>();
      bus.on('ping', () => {});
      bus.on('hello', () => {});
      bus.on('hello', () => {});
      expect(bus.listenerCount()).toBe(3);
    });

    it('does not double-count the same handler registered twice (Set semantics)', () => {
      const bus = new TypedEmitter<Events>();
      const h = () => {};
      bus.on('ping', h);
      bus.on('ping', h);
      expect(bus.listenerCount('ping')).toBe(1);
    });
  });

  it('a handler that unsubscribes mid-emit does not disturb the current dispatch', () => {
    // emit iterates over a copy ([...set]) so self-removal is safe.
    const bus = new TypedEmitter<Events>();
    const calls: string[] = [];
    const off = bus.on('hello', () => {
      calls.push('a');
      off();
    });
    bus.on('hello', () => calls.push('b'));
    bus.emit('hello', 'x');
    expect(calls).toEqual(['a', 'b']);
    // 'a' is now gone for subsequent emits
    bus.emit('hello', 'y');
    expect(calls).toEqual(['a', 'b', 'b']);
  });

  // --------------------------------------------------------------------------
  // TEARDOWN: simulates scene shutdown. After clear() there must be NO
  // listeners, so repeated "Play Again" restarts never accumulate duplicates.
  // --------------------------------------------------------------------------
  describe('clear() — scene teardown', () => {
    it('removes every listener so listenerCount() === 0', () => {
      const bus = new TypedEmitter<Events>();
      bus.on('ping', () => {});
      bus.on('hello', () => {});
      bus.once('void', () => {});
      expect(bus.listenerCount()).toBeGreaterThan(0);
      bus.clear();
      expect(bus.listenerCount()).toBe(0);
      expect(bus.listenerCount('ping')).toBe(0);
      expect(bus.listenerCount('hello')).toBe(0);
    });

    it('no handlers fire after clear() (no leakage across restarts)', () => {
      const bus = new TypedEmitter<Events>();
      let count = 0;
      bus.on('ping', () => count++);
      bus.clear();
      bus.emit('ping', 1);
      expect(count).toBe(0);
    });

    it('simulated restart loop never accumulates duplicate handlers', () => {
      const bus = new TypedEmitter<Events>();
      for (let restart = 0; restart < 10; restart++) {
        bus.on('ping', () => {});
        bus.on('hello', () => {});
        // scene shutdown
        bus.clear();
      }
      expect(bus.listenerCount()).toBe(0);
    });
  });
});

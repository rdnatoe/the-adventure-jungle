import {
  createPlayerState,
  playerBox,
  stepPlayer,
  type PlayerInput,
  type PlayerTuning,
} from '../../src/core/player';
import { TerrainField } from '../../src/core/terrain';
import { BALANCE } from '../../src/config/balance';
import { GAME } from '../../src/config/gameConfig';
import type { World } from '../../src/levels/compile';
import type { PlayerState } from '../../src/core/types';

const STEP = (1 / 60) * 1000;

/** A minimal flat World (no blocks/water/hazards) for unit-testing the player. */
function flatWorld(groundY = 560, length = 100000): World {
  const terrain = new TerrainField([
    { x: 0, y: groundY },
    { x: length, y: groundY },
  ]);
  return {
    level: {
      id: 'test',
      name: 'test',
      durationTargetMs: 60000,
      startX: 0,
      segments: [],
    },
    terrain,
    hazards: [],
    blocks: [],
    collectibles: [],
    water: [],
    checkpoints: [],
    startX: 100,
    startY: groundY,
    goalX: length - 100,
    minX: 0,
    maxX: length,
    totalStars: 0,
  };
}

function easyTuning(over: Partial<PlayerTuning> = {}): PlayerTuning {
  return {
    runSpeed: 250,
    gravity: GAME.GRAVITY,
    jumpImpulse: BALANCE.jump.impulse,
    highJumpImpulse: BALANCE.jump.highImpulse,
    coyoteMs: BALANCE.jump.coyoteMs + 60,
    bufferMs: BALANCE.jump.bufferMs + 60,
    superJump: false,
    speedFactor: 1,
    bubbleFactor: 1,
    ...over,
  };
}

function noInput(over: Partial<PlayerInput> = {}): PlayerInput {
  return {
    left: false,
    right: false,
    jumpPressed: false,
    jumpHeld: false,
    highJumpPressed: false,
    highJumpHeld: false,
    ...over,
  };
}

describe('player helpers', () => {
  it('createPlayerState initializes grounded & idle at the given position', () => {
    const ps = createPlayerState(123, 456);
    expect(ps.x).toBe(123);
    expect(ps.y).toBe(456);
    expect(ps.vx).toBe(0);
    expect(ps.vy).toBe(0);
    expect(ps.grounded).toBe(true);
    expect(ps.state).toBe('idle');
    expect(ps.facing).toBe(1);
  });

  it('playerBox is centered on x and rises height above feet-y', () => {
    const ps = createPlayerState(100, 500);
    const box = playerBox(ps);
    expect(box.w).toBe(BALANCE.player.width);
    expect(box.h).toBe(BALANCE.player.height);
    expect(box.x).toBe(100 - BALANCE.player.width / 2);
    expect(box.y).toBe(500 - BALANCE.player.height); // y is the top
  });
});

describe('player stepPlayer — DETERMINISM', () => {
  it('two fresh players with identical inputs reach identical positions', () => {
    const worldA = flatWorld();
    const worldB = flatWorld();
    const a = createPlayerState(worldA.startX, worldA.startY);
    const b = createPlayerState(worldB.startX, worldB.startY);
    const tuning = easyTuning();

    // a scripted mix of running and jumping
    for (let i = 0; i < 300; i++) {
      const input = noInput({
        right: true,
        jumpPressed: i % 40 === 0,
        jumpHeld: i % 40 < 10,
      });
      stepPlayer(a, worldA, { ...input }, tuning, STEP);
      stepPlayer(b, worldB, { ...input }, tuning, STEP);
    }

    expect(a.x).toBe(b.x);
    expect(a.y).toBe(b.y);
    expect(a.vx).toBe(b.vx);
    expect(a.vy).toBe(b.vy);
    expect(a.state).toBe(b.state);
  });
});

describe('player stepPlayer — jump arc', () => {
  function jumpAndTrackMinY(tuning: PlayerTuning, high: boolean): { minY: number; ps: PlayerState; ground: number } {
    const world = flatWorld();
    const ground = world.startY;
    const ps = createPlayerState(world.startX, ground);

    let minY = ps.y; // smaller y = higher (y grows downward)
    // press jump on frame 0, hold for the ascent so we get the full arc
    for (let i = 0; i < 200; i++) {
      const input = noInput({
        jumpPressed: i === 0 && !high,
        jumpHeld: i < 40 && !high,
        highJumpPressed: i === 0 && high,
        highJumpHeld: i < 40 && high,
      });
      stepPlayer(ps, world, input, tuning, STEP);
      if (ps.y < minY) minY = ps.y;
      // once we're back on the ground after the arc, stop
      if (i > 2 && ps.grounded && ps.y >= ground - 0.5) break;
    }
    return { minY, ps, ground };
  }

  it('a jump from grounded rises then returns to the ground', () => {
    const { minY, ps, ground } = jumpAndTrackMinY(easyTuning(), false);
    // it left the ground (rose well above start)
    expect(minY).toBeLessThan(ground - 50);
    // and came back down to rest on the ground
    expect(ps.grounded).toBe(true);
    expect(ps.y).toBeCloseTo(ground, 1);
  });

  it('a high jump apex is higher than a normal jump apex', () => {
    const normal = jumpAndTrackMinY(easyTuning(), false);
    const high = jumpAndTrackMinY(easyTuning(), true);
    const normalApex = normal.ground - normal.minY;
    const highApex = high.ground - high.minY;
    expect(highApex).toBeGreaterThan(normalApex);
  });

  it('superJump tuning turns a normal jump into a high jump', () => {
    const normal = jumpAndTrackMinY(easyTuning(), false);
    // superJump = a plain jump press becomes a high jump
    const world = flatWorld();
    const ground = world.startY;
    const ps = createPlayerState(world.startX, ground);
    const tuning = easyTuning({ superJump: true });
    let minY = ps.y;
    for (let i = 0; i < 200; i++) {
      const input = noInput({ jumpPressed: i === 0, jumpHeld: i < 40 });
      stepPlayer(ps, world, input, tuning, STEP);
      if (ps.y < minY) minY = ps.y;
      if (i > 2 && ps.grounded && ps.y >= ground - 0.5) break;
    }
    const superApex = ground - minY;
    const normalApex = normal.ground - normal.minY;
    expect(superApex).toBeGreaterThan(normalApex);
  });
});

describe('player stepPlayer — running', () => {
  it('reaches near the target run speed after enough steps', () => {
    const world = flatWorld();
    const ps = createPlayerState(world.startX, world.startY);
    const tuning = easyTuning();
    for (let i = 0; i < 120; i++) {
      stepPlayer(ps, world, noInput({ right: true }), tuning, STEP);
    }
    // moving right, grounded, no slope => vx should approach runSpeed
    expect(ps.vx).toBeGreaterThan(tuning.runSpeed * 0.95);
    expect(ps.vx).toBeLessThanOrEqual(tuning.runSpeed + 1e-6);
    expect(ps.state).toBe('run');
    expect(ps.facing).toBe(1);
  });

  it('faces left when moving left and applies the backward factor', () => {
    const world = flatWorld();
    const ps = createPlayerState(world.startX, world.startY);
    const tuning = easyTuning();
    for (let i = 0; i < 120; i++) {
      stepPlayer(ps, world, noInput({ left: true }), tuning, STEP);
    }
    expect(ps.facing).toBe(-1);
    // backward speed is capped at runSpeed * backwardFactor
    expect(Math.abs(ps.vx)).toBeLessThan(tuning.runSpeed * BALANCE.move.backwardFactor + 1);
    expect(Math.abs(ps.vx)).toBeGreaterThan(tuning.runSpeed * BALANCE.move.backwardFactor * 0.9);
  });

  it('decelerates to a stop (idle) when input is released on flat ground', () => {
    const world = flatWorld();
    const ps = createPlayerState(world.startX, world.startY);
    const tuning = easyTuning();
    for (let i = 0; i < 60; i++) stepPlayer(ps, world, noInput({ right: true }), tuning, STEP);
    expect(ps.vx).toBeGreaterThan(0);
    for (let i = 0; i < 120; i++) stepPlayer(ps, world, noInput(), tuning, STEP);
    expect(ps.vx).toBeCloseTo(0, 5);
    expect(ps.state).toBe('idle');
  });
});

describe('player stepPlayer — grounding', () => {
  it('a grounded player on flat terrain stays exactly at groundY', () => {
    const world = flatWorld(560);
    const ps = createPlayerState(world.startX, 560);
    const tuning = easyTuning();
    for (let i = 0; i < 200; i++) {
      stepPlayer(ps, world, noInput(), tuning, STEP);
      expect(ps.grounded).toBe(true);
      expect(ps.y).toBeCloseTo(560, 6);
      expect(ps.vy).toBe(0);
    }
  });

  it('clamps the player to the world right edge', () => {
    const world = flatWorld(560, 600);
    const ps = createPlayerState(550, 560);
    const tuning = easyTuning();
    for (let i = 0; i < 300; i++) {
      stepPlayer(ps, world, noInput({ right: true }), tuning, STEP);
    }
    expect(ps.x).toBeLessThanOrEqual(world.maxX);
    expect(ps.x).toBeCloseTo(world.maxX, 6);
  });
});

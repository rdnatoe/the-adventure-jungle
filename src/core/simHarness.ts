import { GAME } from '../config/gameConfig';
import { Simulation } from './simulation';
import { isHazardDangerous } from './hazards';
import type { Intents, SimEvent } from './types';
import { emptyIntents } from './types';

export const STEP_MS = GAME.FIXED_DT * 1000;

/** Step the sim with a constant intent for N frames (or until it ends). */
export function runFrames(sim: Simulation, intents: Intents, frames: number, dtMs = STEP_MS): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < frames && sim.status === 'playing'; i++) {
    all.push(...sim.step({ ...intents }, dtMs));
  }
  return all;
}

/** Step the sim through an explicit list of per-frame intents. */
export function runScript(sim: Simulation, script: Intents[], dtMs = STEP_MS): SimEvent[] {
  const all: SimEvent[] = [];
  for (const it of script) {
    if (sim.status !== 'playing') break;
    all.push(...sim.step(it, dtMs));
  }
  return all;
}

function floatingBlockAhead(sim: Simulation, x: number): boolean {
  return sim.world.blocks.some(
    (b) => b.floating && b.box.x + b.box.w > x && b.box.x < x + 170,
  );
}

/**
 * A capable, deterministic "ideal player" used by the SOLVABILITY test: if it
 * finishes a level on every difficulty, no section is unwinnable. Strategy:
 *   - high-jumps (held for full apex) over fire and ground blocks,
 *   - GATES electricity: waits on dry land until the gate is (and stays) off,
 *   - swims forward, diving under floating blocks.
 */
export function autoPlay(sim: Simulation, maxMs = 240_000): { events: SimEvent[]; steps: number } {
  const maxSteps = Math.floor(maxMs / STEP_MS);
  const events: SimEvent[] = [];
  let steps = 0;
  let holdHigh = 0;

  for (let i = 0; i < maxSteps && sim.status === 'playing'; i++) {
    const ps = sim.snapshot.player;
    const x = ps.x;
    const now = sim.snapshot.elapsedMs;
    const it: Intents = emptyIntents();
    it.right = true;

    // Electricity gating: stop just before an active gate until it is off.
    for (const h of sim.world.hazards) {
      if (h.kind !== 'electricity') continue;
      const left = h.box.x;
      const right = h.box.x + h.box.w;
      if (x > left - 80 && x < right && !ps.inWater) {
        if (isHazardDangerous(h, now) || isHazardDangerous(h, now + 400)) {
          it.right = false;
          it.left = false;
        }
      }
    }

    if (ps.inWater) {
      it.jump = floatingBlockAhead(sim, x) ? false : i % 12 < 3;
      holdHigh = 0;
    } else if (holdHigh > 0) {
      holdHigh--;
      it.highJump = true; // held across frames => full high-jump apex
    } else if (ps.grounded && it.right) {
      // nearest land obstacle (fire or non-floating block) just ahead
      let bestLeft = Infinity;
      let found = false;
      const consider = (left: number, right: number) => {
        if (right <= x + 6 || left - x > 200) return;
        if (left < bestLeft) {
          bestLeft = left;
          found = true;
        }
      };
      for (const h of sim.world.hazards) {
        if (h.kind === 'electricity') continue; // handled by gating
        consider(h.box.x, h.box.x + h.box.w);
      }
      for (const b of sim.world.blocks) {
        if (b.floating) continue;
        consider(b.box.x, b.box.x + b.box.w);
      }
      if (found && bestLeft - x < 130 && bestLeft - x > -10) {
        it.highJump = true;
        holdHigh = 26;
      }
    }

    events.push(...sim.step(it, STEP_MS));
    steps++;
  }
  return { events, steps };
}

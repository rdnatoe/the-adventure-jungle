import {
  isElectricityOn,
  isHazardDangerous,
  electricityIntensity,
} from '../../src/core/hazards';
import { STEP_MS } from '../../src/core/simHarness';
import type { Hazard } from '../../src/core/types';

function elec(partial: Partial<Hazard> = {}): Hazard {
  return {
    id: 1,
    kind: 'electricity',
    box: { x: 0, y: 0, w: 10, h: 10 },
    cycleMs: 2000,
    onRatio: 0.5,
    phaseMs: 0,
    ...partial,
  };
}

function fire(): Hazard {
  return { id: 2, kind: 'fire', box: { x: 0, y: 0, w: 10, h: 10 } };
}

describe('hazards', () => {
  describe('isElectricityOn', () => {
    it('is on during the on-window and off during the off-window', () => {
      const h = elec({ cycleMs: 2000, onRatio: 0.5, phaseMs: 0 });
      // on-window is [0, 1000)
      expect(isElectricityOn(h, 0)).toBe(true);
      expect(isElectricityOn(h, 500)).toBe(true);
      expect(isElectricityOn(h, 999)).toBe(true);
      // off-window is [1000, 2000)
      expect(isElectricityOn(h, 1000)).toBe(false);
      expect(isElectricityOn(h, 1500)).toBe(false);
      expect(isElectricityOn(h, 1999)).toBe(false);
    });

    it('wraps with the cycle period', () => {
      const h = elec({ cycleMs: 2000, onRatio: 0.5, phaseMs: 0 });
      // 2000 wraps back to t=0 (on); 3000 wraps to 1000 (off)
      expect(isElectricityOn(h, 2000)).toBe(true);
      expect(isElectricityOn(h, 2500)).toBe(true);
      expect(isElectricityOn(h, 3000)).toBe(false);
      expect(isElectricityOn(h, 3500)).toBe(false);
    });

    it('respects phaseMs (offset shifts the on-window)', () => {
      // phase 1000 shifts everything by 1000ms: effective t = (elapsed + 1000) % 2000
      const h = elec({ cycleMs: 2000, onRatio: 0.5, phaseMs: 1000 });
      // at elapsed 0 => t=1000 => off
      expect(isElectricityOn(h, 0)).toBe(false);
      // at elapsed 1000 => t=2000%2000=0 => on
      expect(isElectricityOn(h, 1000)).toBe(true);
    });

    it('respects onRatio (shorter dangerous window)', () => {
      const h = elec({ cycleMs: 2000, onRatio: 0.25, phaseMs: 0 });
      // on-window is [0, 500)
      expect(isElectricityOn(h, 499)).toBe(true);
      expect(isElectricityOn(h, 500)).toBe(false);
      expect(isElectricityOn(h, 1500)).toBe(false);
    });

    it('handles negative elapsed via the modulo normalization', () => {
      const h = elec({ cycleMs: 2000, onRatio: 0.5, phaseMs: 0 });
      // (((-500) % 2000) + 2000) % 2000 = 1500 => off
      expect(isElectricityOn(h, -500)).toBe(false);
      // -2000 => 0 => on
      expect(isElectricityOn(h, -2000)).toBe(true);
    });

    it('treats non-electricity hazards as always "on"', () => {
      expect(isElectricityOn(fire(), 0)).toBe(true);
      expect(isElectricityOn(fire(), 12345)).toBe(true);
    });

    it('uses defaults when timing fields are omitted', () => {
      const h: Hazard = { id: 3, kind: 'electricity', box: { x: 0, y: 0, w: 1, h: 1 } };
      // defaults: cycle 2000, onRatio 0.5 => on at 0, off at 1000
      expect(isElectricityOn(h, 0)).toBe(true);
      expect(isElectricityOn(h, 1000)).toBe(false);
    });
  });

  describe('isHazardDangerous', () => {
    it('fire is always dangerous', () => {
      const f = fire();
      for (const t of [0, 250, 1000, 5000, 99999]) {
        expect(isHazardDangerous(f, t)).toBe(true);
      }
    });

    it('electricity is dangerous only during its on-window', () => {
      const h = elec({ cycleMs: 2000, onRatio: 0.5, phaseMs: 0 });
      expect(isHazardDangerous(h, 100)).toBe(true);
      expect(isHazardDangerous(h, 1200)).toBe(false);
    });
  });

  describe('electricityIntensity', () => {
    it('returns 0 for non-electricity hazards', () => {
      expect(electricityIntensity(fire(), 0)).toBe(0);
    });

    it('is a calm low glow during the off phase', () => {
      const h = elec({ cycleMs: 2000, onRatio: 0.5, phaseMs: 0 });
      expect(electricityIntensity(h, 1500)).toBeCloseTo(0.12, 6);
    });

    it('peaks mid on-phase and ramps (never a hard flash)', () => {
      const h = elec({ cycleMs: 2000, onRatio: 0.5, phaseMs: 0 });
      // onMs = 1000; peak at t=500 => 0.35 + 0.65*sin(PI/2) = 1.0
      expect(electricityIntensity(h, 500)).toBeCloseTo(1.0, 6);
      // edges of on-window approach the 0.35 base (sin(0)=sin(PI)=0)
      expect(electricityIntensity(h, 0)).toBeCloseTo(0.35, 6);
    });

    it('stays within [0, 1]', () => {
      const h = elec({ cycleMs: 2000, onRatio: 0.5, phaseMs: 0 });
      for (let t = 0; t < 4000; t += 5) {
        const v = electricityIntensity(h, t);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    });

    // ----------------------------------------------------------------------
    // PHOTOSENSITIVITY (WCAG): the on-screen glow must NOT flash more than
    // 3 times per second. Because intensity ramps smoothly (one hump per
    // cycle), it should cross any upward threshold ~once per cycle.
    // For the default 2000ms cycle that is ~0.5 flashes/sec.
    // ----------------------------------------------------------------------
    it('flashes fewer than 3 times per second (ramps smoothly)', () => {
      const h = elec({ cycleMs: 2000, onRatio: 0.5, phaseMs: 0 });
      const seconds = 6;
      const totalMs = seconds * 1000;
      const threshold = 0.7; // a "flash" = the glow crossing brightly upward

      let prev = electricityIntensity(h, 0);
      let prevAbove = prev >= threshold;
      let flashes = 0;
      for (let t = STEP_MS; t <= totalMs; t += STEP_MS) {
        const v = electricityIntensity(h, t);
        const above = v >= threshold;
        if (above && !prevAbove) flashes++; // rising crossing
        prevAbove = above;
        prev = v;
      }
      const flashesPerSecond = flashes / seconds;
      // Expect roughly 0.5/sec; assert comfortably below the WCAG 3/sec limit.
      expect(flashesPerSecond).toBeLessThan(3);
      expect(flashesPerSecond).toBeLessThanOrEqual(1);
    });

    it('flashes stay below 3/sec even for the fastest authored cycle (1800ms)', () => {
      // Fastest electricity in LEVEL_01 is cycleMs 1800.
      const h = elec({ cycleMs: 1800, onRatio: 0.4, phaseMs: 0 });
      const seconds = 9;
      const totalMs = seconds * 1000;
      const threshold = 0.7;

      let prevAbove = electricityIntensity(h, 0) >= threshold;
      let flashes = 0;
      for (let t = STEP_MS; t <= totalMs; t += STEP_MS) {
        const above = electricityIntensity(h, t) >= threshold;
        if (above && !prevAbove) flashes++;
        prevAbove = above;
      }
      expect(flashes / seconds).toBeLessThan(3);
    });
  });
});

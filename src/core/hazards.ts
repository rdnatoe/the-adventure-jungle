import type { Hazard } from './types';

/**
 * Electricity is on for `onRatio` of each `cycleMs`, offset by `phaseMs`.
 * Fire is always dangerous. This is pure + deterministic so the timing,
 * the difficulty "forgiveness" window, and the photosensitivity test are
 * all verifiable without rendering.
 */
export function isElectricityOn(h: Hazard, elapsedMs: number): boolean {
  if (h.kind !== 'electricity') return true;
  const cycle = h.cycleMs ?? 2000;
  const onRatio = h.onRatio ?? 0.5;
  const phase = h.phaseMs ?? 0;
  const t = (((elapsedMs + phase) % cycle) + cycle) % cycle;
  return t < cycle * onRatio;
}

export function isHazardDangerous(h: Hazard, elapsedMs: number): boolean {
  return h.kind === 'fire' ? true : isElectricityOn(h, elapsedMs);
}

/**
 * Visual intensity 0..1 for electricity (used by the renderer). Crucially this
 * RAMPS rather than hard-flashing, so on-screen flashing stays below the WCAG
 * 3-flashes/sec photosensitivity threshold. Verified by an automated test.
 */
export function electricityIntensity(h: Hazard, elapsedMs: number): number {
  if (h.kind !== 'electricity') return 0;
  const cycle = h.cycleMs ?? 2000;
  const onRatio = h.onRatio ?? 0.5;
  const phase = h.phaseMs ?? 0;
  const t = (((elapsedMs + phase) % cycle) + cycle) % cycle;
  const onMs = cycle * onRatio;
  if (t >= onMs) {
    // off phase: a calm low glow
    return 0.12;
  }
  // on phase: smooth ramp up then down (no abrupt full-screen flash)
  const u = t / onMs; // 0..1
  return 0.35 + 0.65 * Math.sin(Math.PI * u);
}

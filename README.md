# 🕷️ The Adventure Jungle

A colorful 2D side-scrolling web game for children **aged 6–10**. Help **Tiny
Legs**, a brave little spider, run, jump, slide, and swim through the jungle to
reach the **Queen Spider** — while escaping a funny (never scary) jungle monster!

Built with **Phaser 3 + TypeScript + Vite**. All art and sound are generated at
runtime, so there are **no asset files and zero network requests**.

![status](https://img.shields.io/badge/tests-187%20passing-brightgreen)

## Play / Develop

```bash
npm install
npm run dev          # http://localhost:5173
```

| Script | What it does |
|--------|--------------|
| `npm run dev` | Start the dev server (hot reload) |
| `npm run build` | Typecheck + production build → `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Run unit + sim tests (Vitest) |
| `npm run coverage` | Tests with coverage report |
| `npm run e2e` | Run browser E2E (Playwright) |

Deploy `dist/` to any static host (Netlify, Cloudflare Pages, GitHub Pages, itch.io).

## Controls

| Action | Keyboard | Touch |
|--------|----------|-------|
| Move | ← → (or A / D) | ◀ ▶ buttons |
| Jump | Space | ⤒ Jump button |
| High jump | ↑ / W, or Shift+Space | ⤒⤒ High button |
| Swim up | Space / tap Jump (in water) | Jump button |
| Pause | Esc / P | ⏸ button |

Sliding happens automatically downhill. Swimming happens automatically in water.

## How it works (architecture)

The game is split into a **pure, deterministic gameplay core** and a thin
**Phaser presentation shell**. The exact same core runs in the browser and in
the tests, so they can never diverge.

```
src/
  core/        Deterministic, Phaser-free game brain (fully unit-tested)
               terrain · player · chase · health · scoring · hazards · simulation
  config/      Tunable balance, difficulty presets, asset keys
  levels/      Data-only level definitions + compiler (seam-checked)
  services/    EventBus, ObjectPool, versioned SaveService
  audio/       Web Audio synthesizer (SFX + adaptive BGM)
  assets/      Procedural texture generation
  input/       Keyboard + multi-touch → intents
  scenes/      Boot · Preload · Menu · Settings · Game · UI · Pause · Win · GameOver
  debug/       window.__tj test/automation API (dev)
tests/
  unit/        Vitest: 187 tests (terrain, chase, scoring, save, solvability, …)
  e2e/         Playwright: smoke, privacy(network=0), golden win
docs/          Implementation plan, test plan, credits
```

Key design decisions are documented in `docs/IMPLEMENTATION_PLAN.md` (ADRs) and
`docs/TEST_PLAN.md`.

### Notable techniques
- **Fixed-timestep deterministic sim** rendered by Phaser → identical physics on
  any refresh rate, and a test harness that matches the real game exactly.
- **Height-field terrain** (not a slope-physics engine) for hills + auto-slide.
- **Monster as a "tension meter"** rather than an AI chaser — always fair, never
  an instant game-over.
- **Data-driven levels** with compile-time seam-continuity checks.

## Accessibility & child-safety

- No chat, ads, in-app purchases, external links, or data collection.
- **Photosensitivity-safe**: electricity ramps smoothly (< 3 flashes/sec, WCAG
  2.3.1) — verified by a test.
- **Colorblind-safe**: hazards differ by shape + animation + sound, not color alone.
- **Reduced-motion** toggle, **mute / volume** controls, friendly (never harsh)
  lose messages.
- Three difficulties (Easy default for ages 6–7) + a no-pressure **Practice Mode**.

## Difficulty

| Mode | Ages | Notes |
|------|------|-------|
| Easy Adventure | 6–7 | 4 hearts, slower monster, fewer obstacles (default) |
| Brave Adventure | 8–9 | 3 hearts, balanced |
| Super Spider Challenge | 9–10 | 3 hearts, faster monster, more obstacles |

# Credits & Asset Licensing

## Art
**100% procedurally generated at runtime** with the Phaser Graphics API — see
`src/assets/textures.ts`. There are **no third-party image files** in this
project. Tiny Legs, the Queen Spider, the monster, hazards, blocks, Web Stars,
backgrounds, HUD icons and touch buttons are all drawn from primitives.

## Audio
**100% synthesized at runtime** with the Web Audio API — see
`src/audio/AudioManager.ts`. There are **no audio files**. Every sound effect
and the background music are generated from oscillators and noise.

## Why this matters
Because nothing is fetched, the game makes **zero external network requests**
(enforced by `tests/e2e/privacy.spec.ts`) and contains **no third-party
licensed content** — ideal for a safe, offline-capable children's game.

## Software
- **Phaser 3** — game framework (MIT License)
- **Vite**, **TypeScript**, **Vitest**, **Playwright** — tooling (MIT)

## Concept
Game design based on *The Adventure Jungle Game Concept* by Rakesh.

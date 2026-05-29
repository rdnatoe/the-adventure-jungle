/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

// The Adventure Jungle — Vite + Vitest config.
// base: './' keeps the build portable for static hosts (itch.io, GH Pages, Netlify).
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    sourcemap: true,
    chunkSizeWarningLimit: 2000, // Phaser is ~1.1MB; one bundle is fine for a static game
  },
  test: {
    globals: true,
    environment: 'happy-dom',
    include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // Only the pure, logic-heavy layers — never chase coverage on Phaser glue.
      include: [
        'src/core/**',
        'src/services/**',
        'src/config/**',
        'src/levels/**',
        'src/input/**',
      ],
    },
  },
});

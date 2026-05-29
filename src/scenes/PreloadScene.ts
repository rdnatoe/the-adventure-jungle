import Phaser from 'phaser';
import { GAME } from '../config/gameConfig';
import { generateAllTextures } from '../assets/textures';
import { DebugHooks } from '../debug/debugApi';

// All art is generated procedurally (no files to load), so this is fast.
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  create(): void {
    DebugHooks.currentScene = 'preload';
    this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT / 2, 'Loading…', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '32px',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    generateAllTextures(this);

    // one tick later so the loading frame can paint
    this.time.delayedCall(30, () => this.scene.start('Menu'));
  }
}

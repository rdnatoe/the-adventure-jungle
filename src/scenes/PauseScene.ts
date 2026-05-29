import Phaser from 'phaser';
import { GAME } from '../config/gameConfig';
import { T } from '../i18n/en';
import { makeButton } from '../ui/widgets';
import { DebugHooks } from '../debug/debugApi';
import type { DifficultyId } from '../config/difficulty';
import type { AudioManager } from '../audio/AudioManager';

export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create(): void {
    DebugHooks.currentScene = 'pause';
    const audio = this.registry.get('audio') as AudioManager;
    const difficulty = this.registry.get('difficulty') as DifficultyId;
    const practice = !!this.registry.get('practice');

    this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH, GAME.HEIGHT, 0x000000, 0.6).setInteractive();
    this.add
      .text(GAME.WIDTH / 2, 200, T.pause.title, {
        fontFamily: 'system-ui, sans-serif', fontSize: '54px', color: '#ffffff', fontStyle: 'bold',
      })
      .setOrigin(0.5);

    makeButton(this, GAME.WIDTH / 2, 320, T.pause.resume, () => {
      this.scene.resume('Game');
      this.scene.resume('UI');
      this.scene.stop();
    });

    makeButton(this, GAME.WIDTH / 2, 410, T.pause.restart, () => {
      this.scene.stop('UI');
      this.scene.stop('Game');
      this.scene.start('Game', { difficulty, practice });
      this.scene.stop();
    }, { bg: 0x00695c, bgHover: 0x00897b });

    makeButton(this, GAME.WIDTH / 2, 500, T.pause.menu, () => {
      audio?.stopMusic();
      this.scene.stop('UI');
      this.scene.stop('Game');
      this.scene.start('Menu');
      this.scene.stop();
    }, { bg: 0x455a64, bgHover: 0x607d8b });
  }
}

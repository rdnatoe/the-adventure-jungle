import Phaser from 'phaser';
import { GAME } from '../config/gameConfig';
import { TEX } from '../config/assetKeys';
import { T } from '../i18n/en';
import { makeButton } from '../ui/widgets';
import { DebugHooks } from '../debug/debugApi';
import type { DifficultyId } from '../config/difficulty';
import type { SimResult } from '../core/simulation';

interface OverData {
  result: SimResult;
  difficulty: DifficultyId;
  practice: boolean;
}

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(data: OverData): void {
    DebugHooks.currentScene = 'gameover';
    const { result, difficulty } = data;

    this.add.image(GAME.WIDTH / 2, GAME.HEIGHT / 2, TEX.bgFar).setTint(0xbcaaa4);
    this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH, GAME.HEIGHT, 0x000000, 0.35);

    this.add.image(GAME.WIDTH / 2, 250, TEX.player).setScale(2).setAngle(20);

    this.add
      .text(GAME.WIDTH / 2, 120, T.lose.title, {
        fontFamily: 'system-ui, sans-serif', fontSize: '40px', color: '#ffffff', fontStyle: 'bold',
        align: 'center', wordWrap: { width: 900 },
      })
      .setOrigin(0.5);
    this.add
      .text(GAME.WIDTH / 2, 175, T.lose.subtitle, {
        fontFamily: 'system-ui, sans-serif', fontSize: '24px', color: '#fff3e0',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME.WIDTH / 2, 380, `Web Stars: ${result.starsCollected}/${result.totalStars}`, {
        fontFamily: 'system-ui, sans-serif', fontSize: '26px', color: '#ffe082',
      })
      .setOrigin(0.5);

    makeButton(this, GAME.WIDTH / 2, 470, T.lose.tryAgain, () => {
      this.scene.start('Game', { difficulty, practice: false });
    }, { width: 340, height: 78 });

    makeButton(this, GAME.WIDTH / 2, 560, T.lose.practice, () => {
      this.scene.start('Game', { difficulty, practice: true });
    }, { width: 300, height: 66, bg: 0x6a1b9a, bgHover: 0x8e24aa });

    makeButton(this, GAME.WIDTH / 2, 640, T.lose.chooseDifficulty, () => {
      this.scene.start('Menu');
    }, { width: 260, height: 58, bg: 0x455a64, bgHover: 0x607d8b });
  }
}

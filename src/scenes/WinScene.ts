import Phaser from 'phaser';
import { GAME } from '../config/gameConfig';
import { TEX } from '../config/assetKeys';
import { T } from '../i18n/en';
import { makeButton } from '../ui/widgets';
import { DebugHooks } from '../debug/debugApi';
import type { DifficultyId } from '../config/difficulty';
import type { SimResult } from '../core/simulation';

interface WinData {
  result: SimResult;
  difficulty: DifficultyId;
  practice: boolean;
}

export class WinScene extends Phaser.Scene {
  constructor() {
    super('Win');
  }

  create(data: WinData): void {
    DebugHooks.currentScene = 'win';
    const { result, difficulty } = data;

    this.add.image(GAME.WIDTH / 2, GAME.HEIGHT / 2, TEX.bgFar);
    this.add.image(GAME.WIDTH / 2, GAME.HEIGHT / 2, TEX.bgNear);
    this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH, GAME.HEIGHT, 0x000000, 0.2);

    this.add.image(GAME.WIDTH / 2, 230, TEX.queen).setScale(1.3);

    this.add
      .text(GAME.WIDTH / 2, 90, T.win.title, {
        fontFamily: 'system-ui, sans-serif', fontSize: '46px', color: '#ffffff', fontStyle: 'bold',
        stroke: '#ad1457', strokeThickness: 6, align: 'center', wordWrap: { width: 900 },
      })
      .setOrigin(0.5);

    // earned stars
    for (let i = 0; i < 3; i++) {
      const star = this.add.image(GAME.WIDTH / 2 + (i - 1) * 110, 390, TEX.webstar).setScale(2.2);
      if (i < result.stars) {
        star.setTint(0xffd54f);
        this.tweens.add({ targets: star, scale: 2.6, duration: 300, delay: 200 + i * 150, yoyo: true });
      } else {
        star.setTint(0x555555).setAlpha(0.4);
      }
    }

    this.add
      .text(GAME.WIDTH / 2, 470, `Web Stars: ${result.starsCollected}/${result.totalStars}     Score: ${result.score}`, {
        fontFamily: 'system-ui, sans-serif', fontSize: '28px', color: '#fffde7',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME.WIDTH / 2, 515, T.win.subtitle, {
        fontFamily: 'system-ui, sans-serif', fontSize: '22px', color: '#e1f5fe', align: 'center', wordWrap: { width: 800 },
      })
      .setOrigin(0.5);

    makeButton(this, GAME.WIDTH / 2 - 180, 600, T.win.playAgain, () => {
      this.scene.start('Game', { difficulty, practice: false });
    }, { width: 320, height: 74 });

    makeButton(this, GAME.WIDTH / 2 + 180, 600, T.win.chooseDifficulty, () => {
      this.scene.start('Menu');
    }, { width: 320, height: 74, bg: 0x455a64, bgHover: 0x607d8b });

    // Note: "Next Level" intentionally hidden — single-level MVP.
  }
}

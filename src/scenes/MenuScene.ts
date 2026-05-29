import Phaser from 'phaser';
import { GAME } from '../config/gameConfig';
import { TEX } from '../config/assetKeys';
import { T } from '../i18n/en';
import { DIFFICULTIES, type DifficultyId } from '../config/difficulty';
import { makeButton } from '../ui/widgets';
import { DebugHooks } from '../debug/debugApi';
import type { SaveService } from '../services/saveService';

const DIFF_IDS: DifficultyId[] = ['easy', 'brave', 'super'];
const DIFF_COLORS: Record<DifficultyId, [number, number]> = {
  easy: [0x2e7d32, 0x43a047],
  brave: [0x00695c, 0x00897b],
  super: [0xc62828, 0xe53935],
};

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    DebugHooks.currentScene = 'menu';
    const save = this.registry.get('save') as SaveService;

    this.add.image(GAME.WIDTH / 2, GAME.HEIGHT / 2, TEX.bgFar);
    this.add.image(GAME.WIDTH / 2, GAME.HEIGHT / 2, TEX.bgNear);

    this.add.image(GAME.WIDTH / 2 - 280, 130, TEX.player).setScale(1.5);
    this.add.image(GAME.WIDTH / 2 + 280, 140, TEX.queen).setScale(0.85);

    this.add
      .text(GAME.WIDTH / 2, 96, T.title, {
        fontFamily: 'system-ui, sans-serif', fontSize: '62px', color: '#ffffff', fontStyle: 'bold',
        stroke: '#1b5e20', strokeThickness: 8,
      })
      .setOrigin(0.5);
    this.add
      .text(GAME.WIDTH / 2, 156, T.tagline, { fontFamily: 'system-ui, sans-serif', fontSize: '26px', color: '#fffde7' })
      .setOrigin(0.5);

    this.add
      .text(GAME.WIDTH / 2, 232, T.chooseDifficulty + ' — tap to play!', {
        fontFamily: 'system-ui, sans-serif', fontSize: '24px', color: '#ffffff',
      })
      .setOrigin(0.5);

    // Each difficulty button STARTS the game immediately (one tap).
    DIFF_IDS.forEach((id, i) => {
      const x = GAME.WIDTH / 2 + (i - 1) * 330;
      const d = DIFFICULTIES[id];
      const [bg, bgHover] = DIFF_COLORS[id];
      const best = save.data.bestStars['level01'];
      const stars = id === 'easy' && best ? `\n${'★'.repeat(best)}${'☆'.repeat(3 - best)}` : '';
      makeButton(
        this,
        x,
        330,
        `▶ ${d.label}\n${d.ageHint}${stars}`,
        () => {
          save.setLastDifficulty(id);
          this.scene.start('Game', { difficulty: id, practice: false });
        },
        { width: 300, height: 110, fontSize: 22, bg, bgHover },
      );
    });

    makeButton(this, GAME.WIDTH / 2, 470, T.practice, () => {
      this.scene.start('Game', { difficulty: save.data.lastDifficulty, practice: true });
    }, { width: 320, height: 70, fontSize: 28, bg: 0x6a1b9a, bgHover: 0x8e24aa });

    makeButton(this, GAME.WIDTH / 2, 560, T.settings, () => this.scene.start('Settings'), {
      width: 240, height: 60, fontSize: 24, bg: 0x455a64, bgHover: 0x607d8b,
    });

    this.add
      .text(GAME.WIDTH / 2, 648, 'Practice mode has no monster — perfect for learning!', {
        fontFamily: 'system-ui, sans-serif', fontSize: '18px', color: '#e0f2f1',
      })
      .setOrigin(0.5);
  }
}

import Phaser from 'phaser';
import { GAME, DEPTH } from '../config/gameConfig';
import { TEX } from '../config/assetKeys';
import { T } from '../i18n/en';
import type { Simulation } from '../core/simulation';
import type { InputController, TouchAction } from '../input/InputController';

export class UIScene extends Phaser.Scene {
  private sim!: Simulation;
  private controls!: InputController;
  private hearts: Phaser.GameObjects.Image[] = [];
  private starText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private meterText!: Phaser.GameObjects.Text;
  private practice = false;

  constructor() {
    super('UI');
  }

  create(): void {
    this.sim = this.registry.get('sim') as Simulation;
    this.controls = this.registry.get('input') as InputController;
    this.practice = !!this.registry.get('practice');
    this.hearts = [];

    // hearts (top-left)
    const max = this.sim.snapshot.maxHearts;
    for (let i = 0; i < max; i++) {
      const img = this.add.image(40 + i * 44, 40, TEX.heartFull).setScrollFactor(0).setDepth(DEPTH.HUD);
      this.hearts.push(img);
    }

    // star counter (top-center)
    this.add.image(GAME.WIDTH / 2 - 46, 40, TEX.webstar).setScrollFactor(0).setDepth(DEPTH.HUD).setScale(0.9);
    this.starText = this.add
      .text(GAME.WIDTH / 2 - 18, 40, '0', {
        fontFamily: 'system-ui, sans-serif', fontSize: '30px', color: '#ffffff', fontStyle: 'bold',
        stroke: '#1b5e20', strokeThickness: 4,
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.HUD);

    // timer (top-right, in a contrasting pill, clearly left of the pause button)
    const pill = this.add.graphics().setScrollFactor(0).setDepth(DEPTH.HUD);
    pill.fillStyle(0x000000, 0.4);
    pill.fillRoundedRect(GAME.WIDTH - 224, 22, 130, 44, 14);
    this.timeText = this.add
      .text(GAME.WIDTH - 159, 44, '⏱ 0:00', {
        fontFamily: 'system-ui, sans-serif', fontSize: '26px', color: '#ffffff', fontStyle: 'bold',
        stroke: '#000000', strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.HUD);

    // monster proximity meter (top-center, below stars)
    this.meterText = this.add
      .text(GAME.WIDTH / 2, 96, '', { fontFamily: 'system-ui, sans-serif', fontSize: '30px', color: '#ff5252', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.HUD);

    if (this.practice) {
      this.add
        .text(GAME.WIDTH / 2, GAME.HEIGHT - 40, T.practiceBanner, {
          fontFamily: 'system-ui, sans-serif', fontSize: '24px', color: '#ffffff',
          backgroundColor: '#00000055', padding: { x: 12, y: 6 },
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(DEPTH.HUD);
    }

    // pause button
    const pause = this.add
      .image(GAME.WIDTH - 44, 44, TEX.btnPause)
      .setScrollFactor(0)
      .setDepth(DEPTH.HUD)
      .setInteractive({ useHandCursor: true });
    pause.on('pointerdown', () => this.controls.queuePause());

    this.maybeBuildTouchControls();
  }

  private maybeBuildTouchControls(): void {
    const coarse =
      this.sys.game.device.input.touch ||
      (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches);
    if (!coarse) return;

    const H = GAME.HEIGHT;
    const W = GAME.WIDTH;
    const mk = (x: number, y: number, key: string, action: TouchAction) => {
      const b = this.add
        .image(x, y, key)
        .setScrollFactor(0)
        .setDepth(DEPTH.HUD)
        .setAlpha(0.78)
        .setInteractive({ useHandCursor: true });
      b.on('pointerdown', () => this.controls.setTouch(action, true));
      b.on('pointerup', () => this.controls.setTouch(action, false));
      b.on('pointerout', () => this.controls.setTouch(action, false));
      b.on('pointerupoutside', () => this.controls.setTouch(action, false));
      return b;
    };
    mk(110, H - 110, TEX.btnLeft, 'left');
    mk(250, H - 110, TEX.btnRight, 'right');
    mk(W - 110, H - 110, TEX.btnJump, 'jump');
    mk(W - 250, H - 130, TEX.btnHigh, 'high');
  }

  update(): void {
    const sim = this.registry.get('sim') as Simulation | undefined;
    if (!sim) return;
    const s = sim.snapshot;

    for (let i = 0; i < this.hearts.length; i++) {
      this.hearts[i].setTexture(i < s.hearts ? TEX.heartFull : TEX.heartEmpty);
    }
    this.starText.setText(`${s.stars}/${s.totalStars}`);

    const totalSec = Math.floor(s.elapsedMs / 1000);
    const mm = Math.floor(totalSec / 60);
    const ss = (totalSec % 60).toString().padStart(2, '0');
    this.timeText.setText(`⏱ ${mm}:${ss}`);

    if (this.practice) {
      this.meterText.setText('');
    } else if (s.proximity === 'danger') {
      this.meterText.setText(T.monster.danger).setColor('#ff5252');
    } else if (s.proximity === 'near') {
      this.meterText.setText(T.monster.near).setColor('#ffb300');
    } else {
      this.meterText.setText('');
    }
  }
}

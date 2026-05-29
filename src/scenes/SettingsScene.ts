import Phaser from 'phaser';
import { GAME } from '../config/gameConfig';
import { T } from '../i18n/en';
import { makeButton, makeStepper, makeToggle } from '../ui/widgets';
import { gameBus } from '../services/eventBus';
import { DebugHooks } from '../debug/debugApi';
import type { SaveService } from '../services/saveService';
import type { AudioManager } from '../audio/AudioManager';

export class SettingsScene extends Phaser.Scene {
  constructor() {
    super('Settings');
  }

  create(): void {
    DebugHooks.currentScene = 'settings';
    const save = this.registry.get('save') as SaveService;
    const audio = this.registry.get('audio') as AudioManager;

    this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH, GAME.HEIGHT, 0x1b5e20, 1);
    this.add
      .text(GAME.WIDTH / 2, 110, T.settings_screen.title, {
        fontFamily: 'system-ui, sans-serif', fontSize: '48px', color: '#ffffff', fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const apply = () => {
      audio.setSettings(save.settings);
      gameBus.emit('settings:changed', undefined);
    };

    const cx = GAME.WIDTH / 2;
    makeStepper(this, cx, 230, T.settings_screen.music, save.settings.music, (v) => {
      save.updateSettings({ music: v });
      apply();
    });
    makeStepper(this, cx, 300, T.settings_screen.sfx, save.settings.sfx, (v) => {
      save.updateSettings({ sfx: v });
      apply();
    });
    makeToggle(this, cx, 380, T.settings_screen.mute, save.settings.muteAll, (v) => {
      save.updateSettings({ muteAll: v });
      apply();
    });
    makeToggle(this, cx, 450, T.settings_screen.reducedMotion, save.settings.reducedMotion, (v) => {
      save.updateSettings({ reducedMotion: v });
      apply();
    });

    makeButton(this, cx, 580, T.settings_screen.back, () => this.scene.start('Menu'), {
      width: 240, height: 64, bg: 0x455a64, bgHover: 0x607d8b,
    });
  }
}

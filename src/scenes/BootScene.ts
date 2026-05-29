import Phaser from 'phaser';
import { SaveService } from '../services/saveService';
import { AudioManager } from '../audio/AudioManager';
import { DebugHooks } from '../debug/debugApi';

// Creates the shared services and wires the audio-autoplay unlock to the first
// user gesture, then hands off to Preload.
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    DebugHooks.currentScene = 'boot';
    const save = new SaveService();
    const audio = new AudioManager(save.settings);
    this.registry.set('save', save);
    this.registry.set('audio', audio);

    // Audio must unlock on a real user gesture (browser autoplay policy).
    // Attach to window so it survives scene transitions (BootScene stops here).
    const unlock = () => audio.unlock();
    const opts: AddEventListenerOptions = { once: true };
    window.addEventListener('pointerdown', unlock, opts);
    window.addEventListener('touchstart', unlock, opts);
    window.addEventListener('keydown', unlock, opts);

    this.scene.start('Preload');
  }
}

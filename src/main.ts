import Phaser from 'phaser';
import { GAME } from './config/gameConfig';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { MenuScene } from './scenes/MenuScene';
import { SettingsScene } from './scenes/SettingsScene';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';
import { PauseScene } from './scenes/PauseScene';
import { WinScene } from './scenes/WinScene';
import { GameOverScene } from './scenes/GameOverScene';
import { installDebugApi, DebugHooks } from './debug/debugApi';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: GAME.BG_COLOR,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME.WIDTH,
    height: GAME.HEIGHT,
  },
  fps: { target: 60, min: 30 },
  input: { activePointers: 3 }, // multi-touch: move + jump together
  render: { antialias: true, roundPixels: false },
  scene: [
    BootScene,
    PreloadScene,
    MenuScene,
    SettingsScene,
    GameScene,
    UIScene,
    PauseScene,
    WinScene,
    GameOverScene,
  ],
};

const game = new Phaser.Game(config);

// --- Debug/E2E API (window.__tj) ---
installDebugApi('0.1.0');

const STOPPABLE = ['Menu', 'Settings', 'Game', 'UI', 'Pause', 'Win', 'GameOver'];
const stopAll = () => {
  for (const key of STOPPABLE) {
    const s = game.scene.getScene(key);
    if (s && (game.scene.isActive(key) || game.scene.isPaused(key) || game.scene.isSleeping(key))) {
      game.scene.stop(key);
    }
  }
};

DebugHooks.start = (difficulty, practice) => {
  stopAll();
  game.scene.start('Game', { difficulty, practice });
};
DebugHooks.goto = (scene) => {
  stopAll();
  game.scene.start(scene);
};

(window as unknown as { __game: Phaser.Game }).__game = game;

// Vite HMR: Phaser doesn't hot-reload cleanly, so destroy the old game instance
// on update to avoid stacking multiple canvases/contexts during development.
const hot = (import.meta as unknown as { hot?: { dispose(cb: () => void): void } }).hot;
if (hot) hot.dispose(() => game.destroy(true));

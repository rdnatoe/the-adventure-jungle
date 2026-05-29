import Phaser from 'phaser';
import type { Intents } from '../core/types';

export type TouchAction = 'left' | 'right' | 'jump' | 'high';

/**
 * Translates keyboard AND on-screen touch buttons into intents. Game logic
 * never reads raw keys. Multi-touch friendly: left/right and jump are tracked
 * independently so you can move and jump at the same time.
 *
 * High jump: dedicated input (Up / W / dedicated touch button), plus Shift+Space
 * as the "two buttons together" combo from the concept doc — kept distinct from
 * a normal running jump so forward hops don't all become high jumps.
 */
export class InputController {
  private k = { left: false, right: false, jump: false, up: false, w: false, shift: false };
  private t: Record<TouchAction, boolean> = { left: false, right: false, jump: false, high: false };
  private pauseQueued = false;

  private onDown?: (e: KeyboardEvent) => void;
  private onUp?: (e: KeyboardEvent) => void;

  constructor(private readonly scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (kb) {
      kb.addCapture(['SPACE', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'W', 'A', 'D']);
      this.onDown = (e) => this.handle(e, true);
      this.onUp = (e) => this.handle(e, false);
      kb.on('keydown', this.onDown);
      kb.on('keyup', this.onUp);
    }
  }

  private handle(e: KeyboardEvent, down: boolean): void {
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA': this.k.left = down; break;
      case 'ArrowRight':
      case 'KeyD': this.k.right = down; break;
      case 'Space': this.k.jump = down; break;
      case 'ArrowUp': this.k.up = down; break;
      case 'KeyW': this.k.w = down; break;
      case 'ShiftLeft':
      case 'ShiftRight': this.k.shift = down; break;
      case 'Escape':
      case 'KeyP': if (down) this.pauseQueued = true; break;
    }
  }

  setTouch(action: TouchAction, down: boolean): void {
    this.t[action] = down;
  }

  queuePause(): void {
    this.pauseQueued = true;
  }

  consumePause(): boolean {
    const p = this.pauseQueued;
    this.pauseQueued = false;
    return p;
  }

  /** Release everything (used on pause / scene transitions). */
  reset(): void {
    this.k = { left: false, right: false, jump: false, up: false, w: false, shift: false };
    this.t = { left: false, right: false, jump: false, high: false };
  }

  get intents(): Intents {
    const left = this.k.left || this.t.left;
    const right = this.k.right || this.t.right;
    const rawJump = this.k.jump || this.t.jump;
    const rawHigh = this.k.up || this.k.w || this.t.high || (this.k.shift && rawJump);
    return { left, right, jump: rawJump && !rawHigh, highJump: rawHigh };
  }

  destroy(): void {
    const kb = this.scene.input.keyboard;
    if (kb && this.onDown && this.onUp) {
      kb.off('keydown', this.onDown);
      kb.off('keyup', this.onUp);
    }
  }
}

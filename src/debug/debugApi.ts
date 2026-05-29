import type { Simulation } from '../core/simulation';
import type { SimSnapshot } from '../core/types';
import type { DifficultyId } from '../config/difficulty';
import type { InputController, TouchAction } from '../input/InputController';

// Hooks the running scenes populate. Lets Playwright drive a canvas game by
// reading authoritative state and injecting input — the key to E2E on a canvas.
export const DebugHooks = {
  currentScene: 'boot',
  getSim: (): Simulation | null => null,
  getInput: (): InputController | null => null,
  start: (_difficulty: DifficultyId, _practice: boolean): void => {},
  goto: (_scene: string): void => {},
};

export interface TjApi {
  version: string;
  currentScene(): string;
  snapshot(): SimSnapshot | null;
  status(): string;
  start(difficulty?: DifficultyId, practice?: boolean): void;
  press(action: TouchAction, down: boolean): void;
  clearInput(): void;
  goto(scene: string): void;
}

export function installDebugApi(version: string): void {
  const api: TjApi = {
    version,
    currentScene: () => DebugHooks.currentScene,
    snapshot: () => DebugHooks.getSim()?.snapshot ?? null,
    status: () => DebugHooks.getSim()?.status ?? 'none',
    start: (difficulty = 'easy', practice = false) => DebugHooks.start(difficulty, practice),
    press: (action, down) => DebugHooks.getInput()?.setTouch(action, down),
    clearInput: () => DebugHooks.getInput()?.reset(),
    goto: (scene) => DebugHooks.goto(scene),
  };
  (window as unknown as { __tj: TjApi }).__tj = api;
}

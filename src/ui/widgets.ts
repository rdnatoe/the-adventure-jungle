import Phaser from 'phaser';
import { SFX } from '../config/assetKeys';
import type { AudioManager } from '../audio/AudioManager';

export interface ButtonOpts {
  width?: number;
  height?: number;
  fontSize?: number;
  bg?: number;
  bgHover?: number;
  textColor?: string;
}

function audioOf(scene: Phaser.Scene): AudioManager | undefined {
  return scene.registry.get('audio') as AudioManager | undefined;
}

/**
 * A big, friendly, tappable button. Uses an invisible Zone as the hit target
 * (reliable, single-click) and a fixed-size graphic (no hover-scale jitter that
 * caused missed clicks). Also unlocks audio on press (browser autoplay policy).
 */
export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  opts: ButtonOpts = {},
): Phaser.GameObjects.Container {
  const w = opts.width ?? 320;
  const h = opts.height ?? 78;
  const bg = opts.bg ?? 0x2e7d32;
  const bgHover = opts.bgHover ?? 0x43a047;
  const radius = Math.min(h / 2, 26);

  const g = scene.add.graphics();
  const draw = (color: number) => {
    g.clear();
    g.fillStyle(0x000000, 0.22);
    g.fillRoundedRect(-w / 2 + 3, -h / 2 + 5, w, h, radius);
    g.fillStyle(color, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, radius);
    g.lineStyle(3, 0xffffff, 0.9);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, radius);
  };
  draw(bg);

  const txt = scene.add
    .text(0, 0, label, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: `${opts.fontSize ?? 30}px`,
      color: opts.textColor ?? '#ffffff',
      fontStyle: 'bold',
      align: 'center',
    })
    .setOrigin(0.5);

  const hit = scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
  let pressed = false;
  hit.on('pointerover', () => draw(bgHover));
  hit.on('pointerout', () => {
    pressed = false;
    txt.setScale(1);
    draw(bg);
  });
  hit.on('pointerdown', () => {
    pressed = true;
    txt.setScale(0.95);
    draw(bgHover);
  });
  hit.on('pointerup', () => {
    if (!pressed) return;
    pressed = false;
    txt.setScale(1);
    draw(bg);
    const audio = audioOf(scene);
    audio?.unlock();
    audio?.play(SFX.click);
    onClick();
  });

  return scene.add.container(x, y, [g, txt, hit]);
}

/** Label + on/off pill toggle row (whole row is the hit target). */
export function makeToggle(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  initial: boolean,
  onChange: (value: boolean) => void,
): Phaser.GameObjects.Container {
  let value = initial;
  const txt = scene.add
    .text(-220, 0, label, { fontFamily: 'system-ui, sans-serif', fontSize: '26px', color: '#ffffff' })
    .setOrigin(0, 0.5);
  const pill = scene.add.graphics();
  const knob = scene.add.circle(0, 0, 16, 0xffffff);
  const draw = () => {
    pill.clear();
    pill.fillStyle(value ? 0x43a047 : 0x777777, 1);
    pill.fillRoundedRect(150, -20, 80, 40, 20);
    knob.setPosition(value ? 206 : 174, 0);
  };
  draw();

  const hit = scene.add.zone(0, 0, 480, 56).setInteractive({ useHandCursor: true });
  hit.on('pointerup', () => {
    value = !value;
    draw();
    audioOf(scene)?.unlock();
    audioOf(scene)?.play(SFX.click);
    onChange(value);
  });
  return scene.add.container(x, y, [txt, pill, knob, hit]);
}

/** Label + [−] value [+] stepper for a 0..1 volume (each control is a Zone). */
export function makeStepper(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  initial: number,
  onChange: (value: number) => void,
): Phaser.GameObjects.Container {
  let value = Math.round(initial * 10);
  const txt = scene.add
    .text(-220, 0, label, { fontFamily: 'system-ui, sans-serif', fontSize: '26px', color: '#ffffff' })
    .setOrigin(0, 0.5);
  const valueText = scene.add
    .text(150, 0, `${value * 10}%`, { fontFamily: 'system-ui, sans-serif', fontSize: '26px', color: '#ffe082' })
    .setOrigin(0.5);

  const mk = (lx: number, sym: string, sign: number) => {
    const t = scene.add
      .text(lx, 0, sym, { fontFamily: 'system-ui, sans-serif', fontSize: '38px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0.5);
    const z = scene.add.zone(lx, 0, 56, 56).setInteractive({ useHandCursor: true });
    z.on('pointerup', () => {
      value = Phaser.Math.Clamp(value + sign, 0, 10);
      valueText.setText(`${value * 10}%`);
      audioOf(scene)?.unlock();
      audioOf(scene)?.play(SFX.click);
      onChange(value / 10);
    });
    return [t, z];
  };

  return scene.add.container(x, y, [txt, ...mk(80, '−', -1), valueText, ...mk(220, '+', 1)]);
}

import { type SfxKey } from '../config/assetKeys';
import type { Settings } from '../services/saveService';

/**
 * All sound is SYNTHESIZED with the Web Audio API — no audio files, no network
 * (a hard privacy requirement). Handles the browser autoplay unlock, mute/volume,
 * and a jungle BGM whose tempo ramps up as the monster closes in.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private unlocked = false;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private tempoFactor = 1;
  private readonly scale = [392, 440, 523.25, 587.33, 659.25]; // G pentatonic

  constructor(private settings: Settings) {}

  private ensure(): boolean {
    if (this.ctx) return true;
    const AC: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.musicBus = this.ctx.createGain();
    this.sfxBus = this.ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.applySettings();
    return true;
  }

  /** Call from the first user gesture (tap/key) to satisfy autoplay policy. */
  unlock(): void {
    if (!this.ensure()) return;
    if (this.ctx!.state === 'suspended') void this.ctx!.resume();
    this.unlocked = true;
  }

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  setSettings(s: Settings): void {
    this.settings = s;
    this.applySettings();
  }

  private applySettings(): void {
    if (!this.ctx) return;
    this.master.gain.value = this.settings.muteAll ? 0 : 1;
    this.musicBus.gain.value = this.settings.music;
    this.sfxBus.gain.value = this.settings.sfx;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'sine',
    gain = 0.3,
    slideTo?: number,
    bus?: GainNode,
    delay = 0,
  ): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus ?? this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  private noise(dur: number, gain = 0.3, filterFreq = 1000): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, Math.max(1, Math.floor(this.ctx.sampleRate * dur)), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(t);
    src.stop(t + dur);
  }

  play(key: SfxKey): void {
    if (!this.unlocked || !this.ctx || this.settings.muteAll) return;
    switch (key) {
      case 'sfx-jump': this.tone(360, 0.18, 'sine', 0.3, 640); break;
      case 'sfx-highjump': this.tone(300, 0.28, 'sine', 0.34, 860); break;
      case 'sfx-slide': this.noise(0.4, 0.16, 2000); break;
      case 'sfx-splash': this.noise(0.34, 0.3, 900); break;
      case 'sfx-star': this.tone(880, 0.12, 'triangle', 0.3); this.tone(1320, 0.14, 'triangle', 0.24, undefined, undefined, 0.06); break;
      case 'sfx-zap': this.tone(150, 0.12, 'square', 0.22, 90); this.noise(0.08, 0.12, 2600); break;
      case 'sfx-fire': this.noise(0.3, 0.18, 700); break;
      case 'sfx-monster': this.tone(90, 0.18, 'sine', 0.3); break;
      case 'sfx-win': [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.3, undefined, undefined, i * 0.12)); break;
      case 'sfx-loseheart': this.tone(440, 0.26, 'sine', 0.3, 180); break;
      case 'sfx-powerup': [600, 800, 1000, 1300].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.26, undefined, undefined, i * 0.05)); break;
      case 'sfx-click': this.tone(700, 0.05, 'square', 0.2); break;
    }
  }

  startMusic(): void {
    if (!this.unlocked || !this.ctx || this.musicTimer !== null) return;
    const tick = () => {
      this.playMusicStep();
      const stepMs = (300 / this.tempoFactor);
      this.musicTimer = window.setTimeout(tick, stepMs);
    };
    tick();
  }

  private playMusicStep(): void {
    if (!this.ctx || this.settings.muteAll) return;
    const note = this.scale[this.musicStep % this.scale.length];
    this.tone(note, 0.26, 'triangle', 0.1, undefined, this.musicBus);
    if (this.musicStep % 4 === 0) {
      this.tone(note / 2, 0.5, 'sine', 0.08, undefined, this.musicBus); // bass
    }
    this.musicStep++;
  }

  /** 1 = calm, up to ~1.6 = frantic as the monster nears. */
  setTempoFactor(f: number): void {
    this.tempoFactor = Math.max(0.5, Math.min(2, f));
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

import Phaser from 'phaser';
import { GAME, DEPTH } from '../config/gameConfig';
import { BALANCE } from '../config/balance';
import { DIFFICULTIES, type DifficultyId } from '../config/difficulty';
import { TEX, SFX } from '../config/assetKeys';
import { PARALLAX } from '../assets/textures';
import { compileLevel, type World } from '../levels/compile';
import { LEVEL_01 } from '../levels/level01';
import { Simulation } from '../core/simulation';
import { electricityIntensity } from '../core/hazards';
import { InputController } from '../input/InputController';
import { DebugHooks } from '../debug/debugApi';
import type { Hazard, Block, Collectible, SimEvent } from '../core/types';
import type { AudioManager } from '../audio/AudioManager';
import type { SaveService } from '../services/saveService';

interface GameData {
  difficulty?: DifficultyId;
  practice?: boolean;
}

const POWERUP_TINT: Record<string, number> = {
  shield: 0x66ccff,
  speed: 0xffd54f,
  bubble: 0x80deea,
  superjump: 0xb39ddb,
  stickyweb: 0xc5e1a5,
};

export class GameScene extends Phaser.Scene {
  private sim!: Simulation;
  private world!: World;
  private controls!: InputController;
  private audio!: AudioManager;
  private save!: SaveService;
  private difficulty: DifficultyId = 'easy';
  private practice = false;

  private acc = 0;
  private ended = false;
  private lastProximity = 'far';

  private bgFar!: Phaser.GameObjects.TileSprite;
  private bgNear!: Phaser.GameObjects.TileSprite;
  private playerSprite!: Phaser.GameObjects.Image;
  private monsterSprite!: Phaser.GameObjects.Image;
  private queenSprite!: Phaser.GameObjects.Image;
  private hazardSprites: { h: Hazard; img: Phaser.GameObjects.Image }[] = [];
  private blockSprites: Phaser.GameObjects.Image[] = [];
  private collectibleSprites: { c: Collectible; img: Phaser.GameObjects.Image }[] = [];
  private burst!: Phaser.GameObjects.Particles.ParticleEmitter;
  private reducedMotion = false;

  constructor() {
    super('Game');
  }

  create(data: GameData): void {
    DebugHooks.currentScene = 'game';
    this.acc = 0;
    this.ended = false;
    this.hazardSprites = [];
    this.blockSprites = [];
    this.collectibleSprites = [];

    this.save = this.registry.get('save') as SaveService;
    this.audio = this.registry.get('audio') as AudioManager;
    this.reducedMotion = this.save.settings.reducedMotion;

    this.difficulty = data.difficulty ?? this.save.data.lastDifficulty;
    this.practice = !!data.practice;
    const diff = DIFFICULTIES[this.difficulty];

    this.world = compileLevel(LEVEL_01, diff);
    this.sim = new Simulation(this.world, diff, { practice: this.practice });
    this.controls = new InputController(this);

    this.registry.set('sim', this.sim);
    this.registry.set('input', this.controls);
    this.registry.set('practice', this.practice);
    this.registry.set('difficulty', this.difficulty);
    DebugHooks.getSim = () => this.sim;
    DebugHooks.getInput = () => this.controls;

    this.buildBackground();
    this.buildTerrain();
    this.buildWater();
    this.buildEntities();

    this.burst = this.add.particles(0, 0, TEX.particle, {
      lifespan: 480,
      speed: { min: 60, max: 180 },
      scale: { start: 0.9, end: 0 },
      quantity: 0,
      emitting: false,
    });
    this.burst.setDepth(DEPTH.FX);

    const cam = this.cameras.main;
    cam.setBounds(this.world.minX, 0, this.world.maxX - this.world.minX + 200, GAME.HEIGHT);
    cam.startFollow(this.playerSprite, true, 0.16, 0.12);
    cam.setFollowOffset(-200, 60);

    this.scene.launch('UI');
    this.audio.startMusic();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
  }

  private buildBackground(): void {
    this.bgFar = this.add
      .tileSprite(0, 0, GAME.WIDTH, GAME.HEIGHT, TEX.bgFar)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.PARALLAX_FAR);
    this.bgNear = this.add
      .tileSprite(0, 0, GAME.WIDTH, GAME.HEIGHT, TEX.bgNear)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.PARALLAX_NEAR);
  }

  private buildTerrain(): void {
    const g = this.add.graphics().setDepth(DEPTH.TERRAIN);
    const pts = this.world.terrain.points;
    const bottom = GAME.HEIGHT + 100;
    // dirt body
    g.fillStyle(0x7a4a23, 1);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) g.lineTo(p.x, p.y);
    g.lineTo(this.world.maxX, bottom);
    g.lineTo(this.world.minX, bottom);
    g.closePath();
    g.fillPath();
    // grass top strip
    g.lineStyle(14, 0x6abe30, 1);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) g.lineTo(p.x, p.y);
    g.strokePath();
  }

  private buildWater(): void {
    const g = this.add.graphics().setDepth(DEPTH.WATER);
    for (const w of this.world.water) {
      g.fillStyle(0x29b6f6, 0.42);
      g.fillRoundedRect(w.box.x, w.box.y, w.box.w, w.box.h, 10);
      g.lineStyle(4, 0xb3e5fc, 0.7);
      g.strokeRoundedRect(w.box.x, w.box.y, w.box.w, w.box.h, 10);
    }
  }

  private buildEntities(): void {
    // hazards
    for (const h of this.world.hazards) {
      const cx = h.box.x + h.box.w / 2;
      const key = h.kind === 'fire' ? TEX.fire : TEX.spark;
      const img = this.add
        .image(cx, h.box.y + h.box.h, key)
        .setOrigin(0.5, 1)
        .setDisplaySize(h.box.w, h.box.h)
        .setDepth(DEPTH.HAZARD);
      this.hazardSprites.push({ h, img });
    }
    // blocks
    for (const b of this.world.blocks) {
      const cx = b.box.x + b.box.w / 2;
      const img = this.add
        .image(cx, b.box.y + b.box.h, b.tall ? TEX.blockTall : TEX.block)
        .setOrigin(0.5, 1)
        .setDisplaySize(b.box.w, b.box.h)
        .setDepth(DEPTH.BLOCK);
      this.blockSprites.push(img);
    }
    // collectibles
    for (const c of this.world.collectibles) {
      const key = c.kind === 'webstar' ? TEX.webstar : TEX.powerup;
      const img = this.add.image(c.pos.x, c.pos.y, key).setDepth(DEPTH.COLLECTIBLE);
      if (c.kind === 'powerup') img.setTint(POWERUP_TINT[c.powerUp ?? 'shield'] ?? 0xffffff);
      if (!this.reducedMotion) {
        this.tweens.add({ targets: img, y: c.pos.y - 10, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        this.tweens.add({ targets: img, angle: 360, duration: 4000, repeat: -1 });
      }
      this.collectibleSprites.push({ c, img });
    }
    // monster
    this.monsterSprite = this.add
      .image(this.sim.snapshot.monsterX, this.world.terrain.groundY(this.world.startX), TEX.monster)
      .setOrigin(0.5, 1)
      .setDisplaySize(76, 68)
      .setDepth(DEPTH.MONSTER);
    // queen at the goal
    this.queenSprite = this.add
      .image(this.world.goalX + 40, this.world.terrain.groundY(this.world.goalX), TEX.queen)
      .setOrigin(0.5, 1)
      .setDisplaySize(96, 128)
      .setDepth(DEPTH.QUEEN);
    if (!this.reducedMotion) {
      this.tweens.add({ targets: this.queenSprite, scaleX: '*=1.04', scaleY: '*=1.04', duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    // player
    this.playerSprite = this.add
      .image(this.world.startX, this.world.startY, TEX.player)
      .setOrigin(0.5, 1)
      .setDisplaySize(54, 70)
      .setDepth(DEPTH.PLAYER);
  }

  update(time: number, delta: number): void {
    if (!this.sim || this.ended) return;

    if (this.controls.consumePause() && this.sim.status === 'playing') {
      this.pauseGame();
      return;
    }

    const FIXED = GAME.FIXED_DT * 1000;
    this.acc += Math.min(delta, 100);
    let steps = 0;
    const events: SimEvent[] = [];
    while (this.acc >= FIXED && steps < GAME.MAX_STEPS_PER_FRAME && this.sim.status === 'playing') {
      events.push(...this.sim.step(this.controls.intents, FIXED));
      this.acc -= FIXED;
      steps++;
    }
    if (this.acc > FIXED * GAME.MAX_STEPS_PER_FRAME) this.acc = 0;

    this.handleEvents(events, time);
    this.render(time);

    if (this.sim.status === 'won') this.endLevel('won');
    else if (this.sim.status === 'lost') this.endLevel('lost');
  }

  private handleEvents(events: SimEvent[], time: number): void {
    for (const e of events) {
      switch (e.type) {
        case 'player:jump': this.audio.play(SFX.jump); break;
        case 'player:highjump': this.audio.play(SFX.highJump); break;
        case 'player:slide': this.audio.play(SFX.slide); break;
        case 'player:swim': this.audio.play(SFX.splash); break;
        case 'star:collect':
          this.audio.play(SFX.star);
          this.burst.setParticleTint(0xffe066);
          this.burst.explode(10, this.playerSprite.x, this.playerSprite.y - 36);
          break;
        case 'powerup:collect':
          this.audio.play(SFX.powerup);
          this.burst.setParticleTint(0x80d8ff);
          this.burst.explode(14, this.playerSprite.x, this.playerSprite.y - 36);
          break;
        case 'hazard:hit':
          this.audio.play(e.hazard === 'electricity' ? SFX.zap : SFX.fire);
          if (!this.reducedMotion) this.cameras.main.shake(120, 0.006);
          break;
        case 'heart:lost': this.audio.play(SFX.loseHeart); break;
        case 'monster:catch':
          this.audio.play(SFX.monsterNear);
          if (!this.reducedMotion) this.cameras.main.shake(160, 0.008);
          break;
        case 'monster:proximity':
          this.lastProximity = e.proximity ?? 'far';
          this.audio.setTempoFactor(e.proximity === 'danger' ? 1.5 : e.proximity === 'near' ? 1.22 : 1);
          if (e.proximity === 'danger') this.audio.play(SFX.monsterNear);
          break;
        case 'checkpoint': this.audio.play(SFX.star); break;
      }
    }
  }

  private render(time: number): void {
    const s = this.sim.snapshot;
    const ps = s.player;

    this.playerSprite.setPosition(ps.x, ps.y);
    this.playerSprite.setFlipX(ps.facing < 0);
    const blink = s.invincibleMs > 0 && Math.floor(time / 80) % 2 === 0;
    this.playerSprite.setAlpha(blink ? 0.35 : 1);
    this.playerSprite.setAngle(ps.sliding ? 12 * ps.facing : 0);

    const my = this.world.terrain.groundY(s.monsterX) + (this.reducedMotion ? 0 : Math.sin(time / 120) * 4);
    this.monsterSprite.setPosition(s.monsterX, my);
    this.monsterSprite.setVisible(!this.practice);

    for (const { h, img } of this.hazardSprites) {
      if (h.kind === 'electricity') {
        img.setAlpha(0.25 + 0.65 * electricityIntensity(h, s.elapsedMs));
      }
    }
    for (const { c, img } of this.collectibleSprites) img.setVisible(!c.taken);

    const cam = this.cameras.main;
    this.bgFar.tilePositionX = cam.scrollX * PARALLAX.far;
    this.bgNear.tilePositionX = cam.scrollX * PARALLAX.near;
  }

  private pauseGame(): void {
    this.controls.reset();
    this.scene.launch('Pause');
    this.scene.pause();
    this.scene.pause('UI');
  }

  private endLevel(outcome: 'won' | 'lost'): void {
    if (this.ended) return;
    this.ended = true;
    this.controls.reset();
    this.audio.stopMusic();
    this.audio.setTempoFactor(1);
    const result = this.sim.result();
    this.scene.stop('UI');
    if (outcome === 'won') {
      this.audio.play(SFX.win);
      // Practice runs (no monster, no death) don't count toward your best.
      if (!this.practice) this.save.recordResult(this.world.level.id, result.stars, result.score);
      if (!this.reducedMotion) this.burst.explode(40, this.queenSprite.x, this.queenSprite.y - 60);
    }
    this.time.delayedCall(outcome === 'won' ? 700 : 400, () => {
      this.scene.start(outcome === 'won' ? 'Win' : 'GameOver', {
        result,
        difficulty: this.difficulty,
        practice: this.practice,
      });
    });
  }

  private onShutdown(): void {
    this.controls?.destroy();
    this.audio?.stopMusic();
    DebugHooks.getSim = () => null;
    DebugHooks.getInput = () => null;
  }
}

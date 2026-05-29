// Central registry of every asset key. Swapping generated art for sourced art
// later is a one-file change. Textures are generated at runtime (see assets/).

export const TEX = {
  player: 'tex-player',
  monster: 'tex-monster',
  queen: 'tex-queen',
  fire: 'tex-fire',
  spark: 'tex-spark',
  gatePost: 'tex-gatepost',
  block: 'tex-block',
  blockTall: 'tex-block-tall',
  webstar: 'tex-webstar',
  powerup: 'tex-powerup',
  particle: 'tex-particle',
  bgFar: 'tex-bg-far',
  bgNear: 'tex-bg-near',
  flag: 'tex-flag',
  // UI
  heartFull: 'tex-heart-full',
  heartEmpty: 'tex-heart-empty',
  btnLeft: 'tex-btn-left',
  btnRight: 'tex-btn-right',
  btnJump: 'tex-btn-jump',
  btnHigh: 'tex-btn-high',
  btnPause: 'tex-btn-pause',
} as const;

export const SFX = {
  jump: 'sfx-jump',
  highJump: 'sfx-highjump',
  slide: 'sfx-slide',
  splash: 'sfx-splash',
  star: 'sfx-star',
  zap: 'sfx-zap',
  fire: 'sfx-fire',
  monsterNear: 'sfx-monster',
  win: 'sfx-win',
  loseHeart: 'sfx-loseheart',
  powerup: 'sfx-powerup',
  click: 'sfx-click',
} as const;

export const BGM = {
  jungle: 'bgm-jungle',
} as const;

export type TexKey = (typeof TEX)[keyof typeof TEX];
export type SfxKey = (typeof SFX)[keyof typeof SFX];

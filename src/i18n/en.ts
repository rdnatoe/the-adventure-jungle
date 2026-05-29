// All user-facing copy in one place: easy to tweak, translate, or voice-over.
// Kept short and friendly — many players are 6 and can barely read.
export const T = {
  title: 'The Adventure Jungle',
  tagline: 'Help Tiny Legs reach the Queen Spider!',
  play: 'Play',
  practice: 'Practice',
  settings: 'Settings',
  chooseDifficulty: 'Choose Adventure',
  tapToStart: 'Tap or press a key to start',

  hud: {
    stars: 'Web Stars',
    time: 'Time',
  },

  monster: {
    far: '',
    near: 'Monster near!',
    danger: 'Run fast!',
  },

  win: {
    title: 'You reached the Queen Spider!',
    subtitle: 'Tiny Legs is now the Brave Spider of The Adventure Jungle!',
    playAgain: 'Play Again',
    nextLevel: 'Next Level',
    chooseDifficulty: 'Choose Adventure',
  },

  lose: {
    title: 'Oops! The monster caught Tiny Legs.',
    subtitle: 'Try again, brave spider!',
    tryAgain: 'Try Again',
    practice: 'Practice Mode',
    chooseDifficulty: 'Choose Adventure',
  },

  pause: {
    title: 'Paused',
    resume: 'Resume',
    restart: 'Restart',
    menu: 'Main Menu',
  },

  settings_screen: {
    title: 'Settings',
    music: 'Music',
    sfx: 'Sounds',
    mute: 'Mute All',
    reducedMotion: 'Reduced Motion',
    back: 'Back',
  },

  practiceBanner: 'Practice Mode — no monster, take your time!',
  rotateHint: 'Please rotate your device to landscape 🔄',
} as const;

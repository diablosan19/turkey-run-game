// Turkey Trot: Great Escape — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 618 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** Metres of farm to freedom; 14 scrolled pixels count as one metre. */
export const GOAL_M = 1000;
export const PX_PER_M = 14;

/** The turkey: fixed horizontal spot, vertical physics only. */
export const PLAYER = {
  x: 280,
  w: 66,
  h: 60,
  slideH: 34,
  gravity: 2400,
  jumpV: 1050,
  doubleV: 920,
  invuln: 1.6,
};

export const LIVES = 3;

/** The farmer starts this far behind (px) and catches the turkey at zero. */
export const FARMER = { startGap: 150, maxGap: 210, hitLoss: 55, slipLoss: 28, cleanGain: 6, drift: 1.5 };

/** Scroll speed: base, plus per metre, capped; hot sauce adds its own burst. */
export const SPEED = { base: 360, perMetre: 0.36, cap: 720, sauceBonus: 240, sauceSeconds: 4 };

export const SCORE = { perMetre: 2, corn: 10, feather: 25, pie: 50, nearMiss: 15, checkpoint: 100, escape: 500 };

/** Checkpoints: distance in metres, zone name, and the scenery flavour of that stretch. */
export const ZONES = [
  { until: 250, name: 'FARMYARD', tag: 'farmyard' },
  { until: 500, name: 'THE BARN', tag: 'barn' },
  { until: 750, name: 'CORNFIELD', tag: 'cornfield' },
  { until: 100000, name: 'THE FOREST', tag: 'forest' },
];

export const PALETTE = {
  backdrop: '#1c2436',
  skyDay: ['#6db9ef', '#cfeefb'],
  skyNoon: ['#f7b267', '#ffd9a0'],
  skyDusk: ['#2e2a55', '#ff7e5f'],
  sun: '#ffd94d',
  moon: '#f4f1de',
  cloud: 'rgba(255,255,255,0.85)',
  hillFar: '#7fae7a',
  hillNear: '#5d9153',
  ground: '#8a6b45',
  groundTop: '#a5855a',
  grass: '#6fa055',
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d22',
  turkeyHead: '#e8e2d4',
  wattle: '#e5534b',
  beak: '#f2a541',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#7a3b1e', '#c97b2d'],
  farmerShirt: '#b3392e',
  farmerOveralls: '#3a5a8c',
  farmerSkin: '#e8b98a',
  farmerHat: '#d9b96a',
  oven: '#3c3f4a',
  ovenFire: ['#ff9d00', '#ff5e00', '#ffd23e'],
  knifeBlade: '#d7dce4',
  knifeHandle: '#7a4a26',
  fence: '#9c7b4f',
  hay: '#e0aa4e',
  pumpkin: '#e67e22',
  puddle: '#5aa9e6',
  corn: '#f2c94c',
  goldCorn: '#ffd700',
  pie: '#a5673a',
  sauce: '#d9382b',
  shield: '#f4f6f8',
  panel: 'rgba(20, 24, 38, 0.92)',
  panelEdge: '#f2c94c',
  text: '#f4f1e8',
  muted: '#b9c0cc',
  danger: '#ff5a4d',
  good: '#7ee787',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best distance is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-trot.best-distance';

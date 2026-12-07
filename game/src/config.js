// Sunset Striker tuning: every number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;

export const PITCH = { x: 80, y: 100, w: 1120, h: 520 };
export const GOAL = { mouth: 150, depth: 30, post: 6 };

export const BALL = {
  radius: 9,
  friction: 0.55,
  maxSpeed: 1150,
  dribbleOffset: 20,
  stealRadius: 26,
  controlRadius: 26,
};

export const PLAYER = {
  radius: 15,
  speed: 265,
  sprintSpeed: 350,
  accel: 2400,
  kickPower: 620,
  maxChargePower: 1180,
  chargeTime: 0.8,
  staminaMax: 100,
  staminaDrain: 26,
  staminaRegen: 13,
  staminaSprintMin: 8,
};

export const AI = {
  thinkEvery: 0.12,
  passWhenPressed: 0.55,
  shootRange: 330,
  shootAngle: 0.55,
  pressRadius: 260,
  supportSpread: 170,
};

export const PALETTE = {
  skyTop: '#2b1a4d',
  skyMid: '#c94b6d',
  skyLow: '#ff8c42',
  sun: '#ffd166',
  sunGlow: '#ff9e5e',
  stand: '#3a2350',
  pitchA: '#3f9e4d',
  pitchB: '#379144',
  line: '#f5f7ee',
  orange: '#ff7a1a',
  orangeDark: '#c85a00',
  blue: '#1f6feb',
  blueDark: '#0f3f9e',
  ball: '#ffffff',
  ballPanel: '#222222',
  text: '#fff8ec',
  muted: '#ffd9a0',
  panel: 'rgba(20, 10, 40, 0.82)',
  banner: '#ffb703',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const SCREENS = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  GOAL: 'goal',
  END: 'end',
};

export const BEST_KEY = 'sunset-striker-best';

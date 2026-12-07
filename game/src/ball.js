// The ball: friction, post bounces, a shot that rises (height z with a
// shrinking shadow), dribbling glued to its carrier, and goal detection.
import { BALL, GOAL, PITCH, PLAYER } from './config.js';
import { clamp } from './random.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    carrier: null,
    free: true,
    lastTouch: null,
  };
}

export function resetBall(ball) {
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.carrier = null;
  ball.free = true;
  ball.lastTouch = null;
}

export function kickBall(ball, angle, power, height) {
  // Shot speed grows with the charge: a tap is a soft pass-like shot, a
  // full hold is a 1180 px/s rocket.
  const speed = PLAYER.kickPower * 0.35 + power * (PLAYER.maxChargePower - PLAYER.kickPower * 0.35);
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = height ? 260 + power * 260 : 0;
  ball.z = 0;
  ball.carrier = null;
  ball.free = true;
}

export function passBall(ball, from, to) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const speed = clamp(420 + dist * 0.9, 460, 900);
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = 0;
  ball.z = 0;
  ball.carrier = null;
  ball.free = true;
  ball.lastTouch = from;
}

// Advance the ball one fixed step. Returns 'goal-orange' | 'goal-blue' | null:
// orange attacks right, so a ball crossing the right line is an orange goal.
export function stepBall(ball, dt) {
  if (ball.carrier) {
    const c = ball.carrier;
    const angle = Math.atan2(c.vy, c.vx);
    const moving = Math.hypot(c.vx, c.vy) > 20;
    const lead = moving ? angle : 0;
    ball.x = c.x + (moving ? Math.cos(lead) * BALL.dribbleOffset : 0);
    ball.y = c.y + (moving ? Math.sin(lead) * BALL.dribbleOffset : BALL.dribbleOffset);
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.max(0, 1 - BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 12) {
    ball.vx = 0;
    ball.vy = 0;
  }
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const goalTop = PITCH.y + PITCH.h / 2 - GOAL.mouth / 2;
  const goalBottom = PITCH.y + PITCH.h / 2 + GOAL.mouth / 2;

  // Top / bottom touchlines: the ball bounces back in (arcade rules, no throw-ins).
  if (ball.y - BALL.radius < top) {
    ball.y = top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.7;
  }
  if (ball.y + BALL.radius > bottom) {
    ball.y = bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.7;
  }

  // Goal mouths: the ball's centre crossing the line inside the posts is a
  // goal (the real rule); the posts bounce, anything else bounces back in.
  if (ball.x - BALL.radius < left) {
    if (ball.y > goalTop && ball.y < goalBottom) {
      if (ball.x < left) return 'goal-blue';
    } else if (ball.y > goalTop - BALL.radius && ball.y < goalBottom + BALL.radius) {
      // Clip a post: bounce back off the woodwork.
      ball.x = left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.75;
    } else {
      ball.x = left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.6;
    }
  }
  if (ball.x + BALL.radius > right) {
    if (ball.y > goalTop && ball.y < goalBottom) {
      if (ball.x > right) return 'goal-orange';
    } else if (ball.y > goalTop - BALL.radius && ball.y < goalBottom + BALL.radius) {
      ball.x = right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.75;
    } else {
      ball.x = right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.6;
    }
  }
  return null;
}

// A loose ball rolls to a stop; a player close enough takes control of it.
export function tryControl(ball, player) {
  if (ball.carrier) return false;
  // A ball flying fast past a player cannot be trapped: only a slow ball
  // (or one rolling to a stop) can be taken under control. A non-finite
  // speed is treated as fast, never trappable.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (!Number.isFinite(speed) || speed > 350) return false;
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  if (Math.hypot(dx, dy) > BALL.controlRadius) return false;
  if (ball.z > 26) return false;
  ball.carrier = player;
  ball.free = false;
  player.hasBall = true;
  ball.lastTouch = player;
  return true;
}

export function releaseCarrier(ball) {
  if (ball.carrier) ball.carrier.hasBall = false;
  ball.carrier = null;
  ball.free = true;
}

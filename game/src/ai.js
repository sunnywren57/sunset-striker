// The AI: blue outfielders press, chase and shoot; orange teammates make
// support runs into space and pass when pressed; goalkeepers track the ball
// and dive at shots. Decisions refresh on a slow timer, movement every step.
import { AI, GOAL, PITCH, PLAYER } from './config.js';
import { clamp, distance } from './random.js';
import { kickBall, passBall } from './ball.js';
import { movePlayer, nearestPlayer } from './players.js';

export function makeAiState() {
  return { timer: 0, plan: new Map() };
}

function goalX(team) {
  return team === 'orange' ? PITCH.x + PITCH.w : PITCH.x;
}

function defendGoalX(team) {
  return team === 'orange' ? PITCH.x : PITCH.x + PITCH.w;
}

function decideOutfield(player, world, random) {
  const ball = world.ball;
  const myGoal = goalX(player.team);
  const theirGoal = defendGoalX(player.team);
  const toBall = distance(player.x, player.y, ball.x, ball.y);
  const iHaveIt = ball.carrier === player;
  const mateHasIt = ball.carrier && ball.carrier.team === player.team;

  if (iHaveIt) {
    // Carry toward goal; shoot in range, pass when a defender closes in.
    const toGoal = distance(player.x, player.y, myGoal, PITCH.y + PITCH.h / 2);
    const nearestFoe = nearestPlayer(world.foesOf(player.team), player.x, player.y);
    const foeClose = nearestFoe && distance(player.x, player.y, nearestFoe.x, nearestFoe.y) < 70;
    if (toGoal < AI.shootRange && Math.abs(player.y - (PITCH.y + PITCH.h / 2)) < PITCH.h * AI.shootAngle) {
      const aim = Math.atan2(PITCH.y + PITCH.h / 2 + (random() - 0.5) * 70 - player.y, myGoal - player.x);
      kickBall(ball, aim, 0.55 + random() * 0.45, true);
      player.hasBall = false;
      return { x: 0, y: 0 };
    }
    if (foeClose && random() < AI.passWhenPressed) {
      const mate = bestPassTarget(player, world);
      if (mate) {
        passBall(ball, player, mate);
        player.hasBall = false;
        return { x: 0, y: 0 };
      }
    }
    return { x: myGoal, y: PITCH.y + PITCH.h / 2 + (player.seedJitter - 0.5) * 120 };
  }

  if (mateHasIt) {
    // Support run: spread into space ahead of the carrier, toward goal.
    const carrier = ball.carrier;
    const forward = player.team === 'orange' ? 1 : -1;
    const lane = (player.index - 1.5) * AI.supportSpread;
    return {
      x: clamp(carrier.x + forward * 190 + (player.seedJitter - 0.5) * 60, PITCH.x + 40, PITCH.x + PITCH.w - 40),
      y: clamp(carrier.y + lane, PITCH.y + 50, PITCH.y + PITCH.h - 50),
    };
  }

  // No one has it: the nearest outfielder chases, the others press the lanes.
  const mates = world.matesOf(player.team);
  const chaser = nearestPlayer(mates.filter((p) => !p.gk), ball.x, ball.y);
  if (chaser === player) return { x: ball.x, y: ball.y };
  const ballSide = ball.x < PITCH.x + PITCH.w / 2 ? -1 : 1;
  const forward = player.team === 'orange' ? 1 : -1;
  return {
    x: clamp(ball.x + forward * 120, PITCH.x + 40, PITCH.x + PITCH.w - 40),
    y: clamp(ball.y + ballSide * 90 * (player.index - 1.5), PITCH.y + 50, PITCH.y + PITCH.h - 50),
  };
}

function bestPassTarget(player, world) {
  const mates = world.matesOf(player.team).filter((p) => p !== player && !p.gk);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const forward = player.team === 'orange' ? mate.x - player.x : player.x - mate.x;
    const foe = nearestPlayer(world.foesOf(player.team), mate.x, mate.y);
    const foeDist = foe ? distance(mate.x, mate.y, foe.x, foe.y) : 999;
    const score = forward * 0.6 + foeDist - distance(player.x, player.y, mate.x, mate.y) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function decideGoalkeeper(player, world) {
  const ball = world.ball;
  const gx = defendGoalX(player.team);
  const cy = PITCH.y + PITCH.h / 2;
  // Track the ball along the goal line, staying a step off it.
  const t = clamp((ball.y - cy) / (GOAL.mouth * 1.6), -1, 1);
  const targetY = cy + t * 55;
  const targetX = player.team === 'orange' ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
  const ballComing = ball.free && Math.hypot(ball.vx, ball.vy) > 500;
  const ballNear = distance(ball.x, ball.y, gx, cy) < 260;
  if (ballComing && ballNear && player.dive === 0) {
    // Dive at the shot: a fast ball inside the posts is saved more often than not.
    const shotOnTarget = ball.y > cy - GOAL.mouth / 2 - 10 && ball.y < cy + GOAL.mouth / 2 + 10;
    const headingHere = player.team === 'orange' ? ball.vx < 0 : ball.vx > 0;
    if (shotOnTarget && headingHere) {
      player.dive = 0.55;
      player.diveDir = ball.y > player.y ? 1 : -1;
      ball.vx *= 0.25;
      ball.vy = player.diveDir * 320;
      ball.vz = 120;
    }
  }
  return { x: targetX, y: targetY };
}

// Steer every AI-controlled player for one fixed step. `controlled` is the
// human's orange player (skipped here); orange teammates get support logic.
export function stepAi(world, dt, random, controlled) {
  const ai = world.ai;
  ai.timer -= dt;
  if (ai.timer <= 0) {
    ai.timer = AI.thinkEvery;
    for (const p of world.orange) {
      if (p === controlled || p.gk) continue;
      ai.plan.set(p, decideOutfield(p, world, random));
    }
    for (const p of world.blue) {
      if (p.gk) continue;
      ai.plan.set(p, decideOutfield(p, world, random));
    }
  }
  for (const p of [...world.orange, ...world.blue]) {
    if (p === controlled) continue;
    if (p.gk) {
      const target = decideGoalkeeper(p, world);
      movePlayer(p, target.x, target.y, dt, false);
      if (p.dive > 0) {
        p.dive -= dt;
        p.y += p.diveDir * 260 * dt;
      }
      continue;
    }
    const target = ai.plan.get(p) || { x: p.homeX, y: p.homeY };
    const sprint = distance(p.x, p.y, world.ball.x, world.ball.y) < 200 && world.ball.carrier !== p;
    movePlayer(p, target.x, target.y, dt, sprint);
    if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
  }
}

// A defender close to the carrier can win the ball back (arcade tackle).
export function tryTackles(world) {
  const ball = world.ball;
  if (!ball.carrier) return;
  const carrier = ball.carrier;
  const foes = world.foesOf(carrier.team);
  for (const foe of foes) {
    if (foe.tackleCooldown > 0) continue;
    if (distance(foe.x, foe.y, ball.x, ball.y) < 24) {
      foe.tackleCooldown = 0.9;
      ball.carrier = foe;
      carrier.hasBall = false;
      foe.hasBall = true;
      ball.lastTouch = foe;
      return;
    }
  }
}

export { PLAYER };

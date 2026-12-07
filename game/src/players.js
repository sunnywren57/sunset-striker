// The two teams: formation spots, stamina, movement and the controlled-player
// ring. Orange (Sunset FC) attacks right; Blue (Blue Tide) attacks left.
import { PITCH, PLAYER } from './config.js';
import { clamp, distance } from './random.js';

export const TEAM_ORANGE = 'orange';
export const TEAM_BLUE = 'blue';

// Kickoff formation: goalkeeper, two midfielders, one striker per team.
const FORMATION = {
  orange: [
    { x: 0.06, y: 0.5, gk: true },
    { x: 0.32, y: 0.28, gk: false },
    { x: 0.32, y: 0.72, gk: false },
    { x: 0.45, y: 0.5, gk: false },
  ],
  blue: [
    { x: 0.94, y: 0.5, gk: true },
    { x: 0.68, y: 0.28, gk: false },
    { x: 0.68, y: 0.72, gk: false },
    { x: 0.55, y: 0.5, gk: false },
  ],
};

const NAMES = {
  orange: ['Milo', 'Kiko', 'Raka', 'Dimas'],
  blue: ['Bimo', 'Seno', 'Tari', 'Lala'],
};

export function makePlayer(team, index, random) {
  const spot = FORMATION[team][index];
  return {
    team,
    index,
    name: NAMES[team][index],
    gk: spot.gk,
    x: PITCH.x + spot.x * PITCH.w,
    y: PITCH.y + spot.y * PITCH.h,
    vx: 0,
    vy: 0,
    homeX: PITCH.x + spot.x * PITCH.w,
    homeY: PITCH.y + spot.y * PITCH.h,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    hasBall: false,
    dive: 0,
    diveDir: 0,
    celebrate: 0,
    tackleCooldown: 0,
    seedJitter: random ? random() : 0,
  };
}

export function makeTeam(team, random) {
  const players = [];
  for (let i = 0; i < 4; i += 1) players.push(makePlayer(team, i, random));
  return players;
}

export function resetFormation(players, team) {
  for (const p of players) {
    const spot = FORMATION[team][p.index];
    p.x = PITCH.x + spot.x * PITCH.w;
    p.y = PITCH.y + spot.y * PITCH.h;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.dive = 0;
    p.celebrate = 0;
    p.tackleCooldown = 0;
  }
}

// Move a player toward a target point (or by a raw direction) at the right
// speed; sprinting drains stamina and a tired player slows down.
export function movePlayer(player, tx, ty, dt, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const wantSprint = sprint && player.stamina > PLAYER.staminaSprintMin;
  const tired = player.stamina < 25;
  let speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.speed;
  if (tired) speed *= 0.8;
  player.sprinting = wantSprint;
  if (wantSprint) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
  const step = Math.min(dist, speed * dt);
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  keepInsidePitch(player);
}

export function movePlayerDirection(player, dir, dt, sprint) {
  if (dir.x === 0 && dir.y === 0) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    return;
  }
  movePlayer(player, player.x + dir.x * 100, player.y + dir.y * 100, dt, sprint);
}

export function keepInsidePitch(player) {
  const m = PLAYER.radius + 2;
  const minX = player.gk ? PITCH.x - 26 : PITCH.x + m;
  const maxX = player.gk ? PITCH.x + PITCH.w + 26 : PITCH.x + PITCH.w - m;
  player.x = clamp(player.x, minX, maxX);
  player.y = clamp(player.y, PITCH.y + m, PITCH.y + PITCH.h - m);
}

// The orange outfield player nearest the ball is the one the human controls.
export function nearestOrangeToBall(orange, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of orange) {
    if (p.gk) continue;
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

export function nearestPlayer(players, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    const d = distance(p.x, p.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

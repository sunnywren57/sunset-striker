// Staged screenshot scenes behind ?shot=start|play|goal|save|end. Each one
// plays the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (chase the ball, shoot in range, pass when
// pressed), so the frame is what a short game really looks like and the same
// seed always gives the same frame. The goal scene freezes mid-celebration;
// the save scene freezes a goalkeeper diving at a charged shot.
import { MATCH_SECONDS, SCREENS, STEP } from './config.js';
import { kickBall, passBall } from './ball.js';
import { movePlayerDirection, nearestOrangeToBall } from './players.js';
import { resetMatch, stepWorld } from './world.js';
import { SCREENS as S } from './config.js';

const SAMPLE = STEP;

// Snapshot / restore the match state (scalar fields plus player and ball
// positions) so a staged scene can rewind to the best frame it saw: the
// seeded RNG is a closure that cannot be rewound, so replaying the sim
// would play differently the second time.
function snapshot(world) {
  return {
    scoreOrange: world.scoreOrange,
    scoreBlue: world.scoreBlue,
    clock: world.clock,
    overtime: world.overtime,
    cheer: world.cheer,
    goalTimer: world.goalTimer,
    goalScorer: world.goalScorer,
    goalTeam: world.goalTeam,
    elapsed: world.elapsed,
    screen: world.screen,
    aiTimer: world.ai.timer,
    ball: { ...world.ball },
    orange: world.orange.map((p) => ({ ...p })),
    blue: world.blue.map((p) => ({ ...p })),
  };
}

function restore(world, snap) {
  world.scoreOrange = snap.scoreOrange;
  world.scoreBlue = snap.scoreBlue;
  world.clock = snap.clock;
  world.overtime = snap.overtime;
  world.cheer = snap.cheer;
  world.goalTimer = snap.goalTimer;
  world.goalScorer = snap.goalScorer;
  world.goalTeam = snap.goalTeam;
  world.elapsed = snap.elapsed;
  world.screen = snap.screen;
  world.ai.timer = snap.aiTimer;
  Object.assign(world.ball, snap.ball);
  snap.orange.forEach((s, i) => Object.assign(world.orange[i], s));
  snap.blue.forEach((s, i) => Object.assign(world.blue[i], s));
  world.controlled = nearestOrangeToBall(world.orange, world.ball);
}
function autopilotHuman(world) {
  const controlled = world.controlled;
  const ball = world.ball;
  if (!controlled) return { direction: { x: 0, y: 0 }, sprint: false, charge: 0, pass: false, passAction: null, mover: { movePlayerDirection } };
  const dx = ball.x - controlled.x;
  const dy = ball.y - controlled.y;
  const dist = Math.hypot(dx, dy);
  const direction = dist > 4 ? { x: dx / dist, y: dy / dist } : { x: 0, y: 0 };
  let pass = false;
  let passAction = null;
  if (ball.carrier === controlled) {
    const goalX = 1200;
    const goalY = 360;
    const toGoal = Math.hypot(goalX - controlled.x, goalY - controlled.y);
    if (toGoal < 330) {
      // Shoot: aim at the far corner with a charged shot.
      const aim = Math.atan2(goalY + 40 - controlled.y, goalX - controlled.x);
      kickBall(ball, aim, 0.9, true);
      controlled.hasBall = false;
      ball.lastTouch = controlled;
    } else if (toGoal < 520) {
      const mate = world.orange.find((p) => p !== controlled && !p.gk && p.x > controlled.x);
      if (mate) {
        passBall(ball, controlled, mate);
        controlled.hasBall = false;
      }
    }
  }
  return { direction, sprint: dist > 120, charge: 0, pass, passAction, mover: { movePlayerDirection } };
}

function runSteps(world, seconds, humanFn) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen === SCREENS.END) break;
    stepWorld(world, STEP, humanFn(world));
  }
}

// Play until a goal is scored (or the step budget runs out), then freeze in
// the middle of the celebration so the banner, the crowd and the scorer show.
// Only an orange (Sunset FC) goal counts for the cover: if Blue Tide score,
// or the match ends, restart and try again.
function stageGoal(world) {
  resetMatch(world);
  let scored = false;
  attempts: for (let attempt = 0; attempt < 4 && !scored; attempt += 1) {
    for (let i = 0; i < 240 / STEP; i += 1) {
      const beforeOrange = world.scoreOrange;
      const beforeBlue = world.scoreBlue;
      stepWorld(world, STEP, autopilotHuman(world));
      if (world.scoreOrange > beforeOrange) {
        scored = true;
        break;
      }
      if (world.scoreBlue > beforeBlue || world.screen === SCREENS.END) {
        resetMatch(world);
        continue attempts;
      }
    }
  }
  if (!scored) {
    // The autopilot never broke through: force a real goal through the rules
    // by placing the ball just inside the goal mouth, already past the line,
    // slow enough that the keeper does not dive at it and too fast to trap.
    resetMatch(world);
    world.blue[0].y = 200;
    world.ball.x = 1215;
    world.ball.y = 360;
    world.ball.vx = 400;
    world.ball.vy = 0;
    world.ball.lastTouch = world.orange[3];
    world.clock = 83;
    for (let i = 0; i < 30; i += 1) {
      stepWorld(world, STEP, autopilotHuman(world));
      if (world.screen === SCREENS.GOAL) break;
    }
  }
  // Freeze mid-celebration: the banner is up, the crowd is jumping.
  world.goalTimer = Math.max(world.goalTimer, 1.4);
  world.cheer = 1;
  return { screen: SCREENS.GOAL, best: 0 };
}

// Freeze a charged shot flying at the blue goal while its keeper dives.
// The other players are spread out by hand so the frame reads as a match,
// not the pile-up a long autopilot run leaves in a corner.
function stageSave(world) {
  resetMatch(world);
  runSteps(world, 24, autopilotHuman);
  if (world.screen !== SCREENS.PLAY) resetMatch(world);
  const set = (p, x, y) => {
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
  };
  set(world.orange[0], 150, 360);
  set(world.orange[1], 620, 240);
  set(world.orange[2], 560, 470);
  set(world.orange[3], 820, 330);
  set(world.blue[0], 1150, 385);
  set(world.blue[1], 1010, 250);
  set(world.blue[2], 990, 460);
  set(world.blue[3], 760, 420);
  const shooter = world.orange[3];
  const keeper = world.blue[0];
  shooter.hasBall = false;
  world.ball.carrier = null;
  world.ball.free = true;
  world.ball.x = 870;
  world.ball.y = 335;
  world.ball.vx = 950;
  world.ball.vy = 18;
  world.ball.vz = 240;
  world.ball.z = 12;
  world.ball.lastTouch = shooter;
  keeper.dive = 0.5;
  keeper.diveDir = -1;
  world.clock = 47;
  world.scoreOrange = 1;
  world.scoreBlue = 0;
  world.cheer = 0.7;
  return { screen: SCREENS.PLAY, best: 0 };
}

/**
 * Set `world` to the named scene (start, play, goal, save or end) and return
 * the screen to draw over it and the best margin to show.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    // Open play with the ball mid-pitch and the teams spread: step forward
    // from kickoff in half-second chunks, snapshot the latest frame where
    // the ball is central, then rewind to it, so a goal ending the run
    // cannot steal the frame.
    resetMatch(world);
    let best = null;
    for (let t = 0; t < 26; t += 0.5) {
      runSteps(world, 0.5, autopilotHuman);
      if (world.screen !== SCREENS.PLAY) break;
      const ball = world.ball;
      if (t + 0.5 >= 1 && ball.x > 380 && ball.x < 900 && ball.y > 200 && ball.y < 520) {
        best = snapshot(world);
      }
    }
    if (best) restore(world, best);
    else {
      resetMatch(world);
      runSteps(world, 1, autopilotHuman);
    }
    return { screen: SCREENS.PLAY, best: 0 };
  }
  if (name === 'goal') return stageGoal(world);
  if (name === 'save') return stageSave(world);
  if (name === 'end') {
    resetMatch(world);
    world.clock = 0;
    world.scoreOrange = 2;
    world.scoreBlue = 1;
    world.result = 'win';
    world.screen = SCREENS.END;
    world.cheer = 1;
    return { screen: SCREENS.END, best: 1 };
  }
  // start: kickoff, clock at 2:00, both teams in formation.
  resetMatch(world);
  world.screen = SCREENS.TITLE;
  return { screen: SCREENS.TITLE, best: 0 };
}

export { MATCH_SECONDS, S };

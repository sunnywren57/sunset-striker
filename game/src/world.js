// The match itself: clock, score, kickoffs, goal celebrations, golden-goal
// overtime and the full-time screen. One fixed step advances everything.
import { MATCH_SECONDS, SCREENS, STEP } from './config.js';
import { makeBall, resetBall, stepBall, tryControl, releaseCarrier } from './ball.js';
import { makeTeam, resetFormation, nearestOrangeToBall, movePlayerDirection } from './players.js';
import { makeAiState, stepAi, tryTackles } from './ai.js';

export const EVENT_GOAL = 1;
export const EVENT_END = 2;

export function createWorld(random) {
  const world = {
    random,
    orange: makeTeam('orange', random),
    blue: makeTeam('blue', random),
    ball: makeBall(),
    ai: makeAiState(),
    screen: SCREENS.TITLE,
    scoreOrange: 0,
    scoreBlue: 0,
    clock: MATCH_SECONDS,
    overtime: false,
    goalTimer: 0,
    goalScorer: null,
    goalTeam: null,
    cheer: 0,
    elapsed: 0,
    controlled: null,
    shotPower: 0,
    result: null,
    best: 0,
  };
  world.controlled = nearestOrangeToBall(world.orange, world.ball);
  return world;
}

export function matesOf(world, team) {
  return team === 'orange' ? world.orange : world.blue;
}

export function foesOf(world, team) {
  return team === 'orange' ? world.blue : world.orange;
}

// Attach the lookup helpers the AI uses onto the world object.
export function bindWorld(world) {
  world.matesOf = (team) => matesOf(world, team);
  world.foesOf = (team) => foesOf(world, team);
  return world;
}

export function resetMatch(world) {
  world.scoreOrange = 0;
  world.scoreBlue = 0;
  world.clock = MATCH_SECONDS;
  world.overtime = false;
  world.goalTimer = 0;
  world.goalScorer = null;
  world.goalTeam = null;
  world.cheer = 0;
  world.elapsed = 0;
  world.result = null;
  world.shotPower = 0;
  resetFormation(world.orange, 'orange');
  resetFormation(world.blue, 'blue');
  resetBall(world.ball);
  world.controlled = nearestOrangeToBall(world.orange, world.ball);
  world.screen = SCREENS.PLAY;
}

export function kickoff(world, concedingTeam) {
  resetFormation(world.orange, 'orange');
  resetFormation(world.blue, 'blue');
  resetBall(world.ball);
  // The team that conceded kicks off: nudge the ball toward its striker.
  const kickers = concedingTeam === 'orange' ? world.orange : world.blue;
  const striker = kickers.find((p) => !p.gk && p.index === 3);
  if (striker) {
    world.ball.x = striker.x + (concedingTeam === 'orange' ? 22 : -22);
    world.ball.y = striker.y;
  }
  world.controlled = nearestOrangeToBall(world.orange, world.ball);
  world.screen = SCREENS.PLAY;
}

function scoreGoal(world, team, scorer) {
  if (team === 'orange') world.scoreOrange += 1;
  else world.scoreBlue += 1;
  world.goalTeam = team;
  world.goalScorer = scorer;
  world.goalTimer = 2.6;
  world.cheer = 1;
  world.screen = SCREENS.GOAL;
  if (scorer) scorer.celebrate = 2.6;
  releaseCarrier(world.ball);
  world.ball.vx = 0;
  world.ball.vy = 0;
}

function endMatch(world) {
  world.screen = SCREENS.END;
  const so = world.scoreOrange;
  const sb = world.scoreBlue;
  world.result = so > sb ? 'win' : so < sb ? 'lose' : 'draw';
  world.cheer = world.result === 'win' ? 1 : 0.3;
}

// One fixed step of a live match. `human` carries the human's move direction,
// shot charge and pass request; returns event flags.
export function stepWorld(world, dt, human) {
  world.elapsed += dt;

  if (world.screen === SCREENS.GOAL) {
    world.goalTimer -= dt;
    world.cheer = Math.max(0, world.cheer - dt * 0.35);
    for (const p of [...world.orange, ...world.blue]) {
      if (p.celebrate > 0) p.celebrate -= dt;
    }
    if (world.goalTimer <= 0) {
      if (world.overtime) endMatch(world);
      else kickoff(world, world.goalTeam === 'orange' ? 'blue' : 'orange');
    }
    return 0;
  }

  if (world.screen !== SCREENS.PLAY) return 0;

  // In golden-goal overtime the clock stays at 0:00 until the next goal.
  if (!world.overtime) world.clock -= dt;
  world.cheer = Math.max(0, world.cheer - dt * 0.25);

  // The human steers the orange player nearest the ball.
  const controlled = nearestOrangeToBall(world.orange, world.ball);
  world.controlled = controlled;
  if (controlled) {
    movePlayerDirection(controlled, human.direction, dt, human.sprint);
    if (human.pass && world.ball.carrier === controlled) {
      human.passAction(world, controlled);
    }
  }
  world.shotPower = human.charge;

  stepAi(world, dt, world.random, controlled);
  tryTackles(world);

  // Anyone near a loose ball takes it.
  if (!world.ball.carrier) {
    for (const p of [...world.orange, ...world.blue]) {
      if (tryControl(world.ball, p)) break;
    }
  }

  const goal = stepBall(world.ball, dt);
  if (goal) {
    const team = goal === 'goal-orange' ? 'orange' : 'blue';
    const scorer = world.ball.lastTouch && world.ball.lastTouch.team === team ? world.ball.lastTouch : null;
    scoreGoal(world, team, scorer);
    return EVENT_GOAL;
  }

  if (!world.overtime && world.clock <= 0) {
    world.clock = 0;
    if (world.scoreOrange === world.scoreBlue) {
      world.overtime = true;
      world.clock = 0;
      return 0;
    }
    endMatch(world);
    return EVENT_END;
  }
  return 0;
}

export { STEP };

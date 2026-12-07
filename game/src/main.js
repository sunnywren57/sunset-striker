// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play, paused, goal celebration and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|save|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, SCREENS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, bindWorld, resetMatch, stepWorld, EVENT_GOAL, EVENT_END } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_PASS, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { makeCrowd } from './pitch.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { kickBall, passBall } from './ball.js';
import { movePlayerDirection } from './players.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = bindWorld(createWorld(random));
const crowd = makeCrowd(random);
const renderer = createRenderer(canvas, crowd);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best margin then lasts this visit only.
  }
}

// Pick the teammate in the most space ahead of the carrier and pass to them.
function passToBestMate(world, carrier) {
  const mates = world.matesOf(carrier.team).filter((p) => p !== carrier && !p.gk);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const forward = carrier.team === 'orange' ? mate.x - carrier.x : carrier.x - mate.x;
    const foes = world.foesOf(carrier.team);
    let foeDist = 999;
    for (const foe of foes) foeDist = Math.min(foeDist, Math.hypot(mate.x - foe.x, mate.y - foe.y));
    const score = forward * 0.6 + foeDist - Math.hypot(mate.x - carrier.x, mate.y - carrier.y) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (best) {
    passBall(world.ball, carrier, best);
    carrier.hasBall = false;
    audio.kick(0.3);
  }
}

function shootAt(world, carrier, targetX, targetY, power) {
  const angle = Math.atan2(targetY - carrier.y, targetX - carrier.x);
  kickBall(world.ball, angle, Math.max(0.25, Math.min(1, power)), true);
  carrier.hasBall = false;
  world.ball.lastTouch = carrier;
  audio.kick(power);
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let prevCharge = 0;
  let passQueued = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.resume();
    audio.whistle(1);
    resetMatch(world);
    screen = SCREEN_PLAY;
    announce('Playing. Sunset FC versus Blue Tide. Two minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const margin = world.scoreOrange - world.scoreBlue;
    if (margin > best) {
      best = margin;
      saveBest(best);
    }
    audio.whistle(3);
    if (world.result === 'win') audio.cheer(2.5);
    announce(`Full time. Sunset ${world.scoreOrange}, Blue Tide ${world.scoreBlue}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      resetMatch(world);
      screen = SCREEN_PLAY;
      announce('Playing again.');
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_PASS) passQueued = true;
  }

  // Space released after a hold = shoot; a click shoots toward the cursor.
  function handleShooting() {
    if (screen !== SCREEN_PLAY) {
      prevCharge = 0;
      return;
    }
    const charge = input.charge();
    const carrier = world.ball.carrier;
    const controlled = world.controlled;
    if (prevCharge > 0.05 && charge === 0 && carrier === controlled && controlled) {
      shootAt(world, controlled, 1200, 360 + (controlled.y < 360 ? -40 : 40), 0.25 + 0.75 * prevCharge);
    }
    const click = input.takeClick();
    if (click) {
      audio.resume();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        prevCharge = charge;
        return;
      }
      if (carrier === controlled && controlled) {
        shootAt(world, controlled, click.x, click.y, 0.8);
      }
    }
    prevCharge = charge;
  }

  function step() {
    if (screen === SCREEN_TITLE || screen === SCREEN_PAUSED || screen === SCREEN_OVER) return;
    const passNow = passQueued;
    passQueued = false;
    const events = stepWorld(world, STEP, {
      direction: input.direction(),
      sprint: input.sprinting(),
      charge: input.charge(),
      pass: passNow && world.ball.carrier === world.controlled,
      passAction: (w, carrier) => passToBestMate(w, carrier),
    });
    if (events & EVENT_GOAL) {
      audio.cheer(2.5);
      audio.whistle(1);
      const scorer = world.goalScorer ? world.goalScorer.name : 'Sunset FC';
      announce(`Goal! ${scorer}. Sunset ${world.scoreOrange}, Blue Tide ${world.scoreBlue}.`);
    }
    if (events & EVENT_END) endGame();
    else if (world.screen === SCREENS.GOAL) screen = SCREENS.GOAL;
    else if (world.screen === SCREENS.END) endGame();
    else if (world.screen === SCREENS.PLAY) screen = SCREEN_PLAY;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += dt;
    world.elapsed += dt;
    handleActions();
    handleShooting();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREENS.GOAL) {
      while (accumulator >= STEP && (screen === SCREEN_PLAY || screen === SCREENS.GOAL)) {
        step();
        accumulator -= STEP;
      }
      if (screen === SCREEN_TITLE) accumulator = 0;
    } else {
      accumulator = 0;
    }
    // The renderer reads the world's screen during celebrations and full time.
    const drawScreen = screen === SCREENS.GOAL || world.screen === SCREENS.GOAL ? SCREENS.GOAL : screen;
    renderer.draw(world, drawScreen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunset Striker. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

// Debug hook for automated play-testing (read-only state inspection).
window.__sunset = world;

if (shot) runShot(shot);
else runGame();

// Everything the player sees: players with readable kits and stamina bars,
// the ball with its shadow (it shrinks as a shot rises), the scoreboard and
// clock, the GOAL! banner, and the title / pause / full-time screens.
import { FIELD, GOAL, PALETTE, PITCH, PLAYER, SCREENS } from './config.js';
import { drawStadium } from './pitch.js';

export const SCREEN_TITLE = SCREENS.TITLE;
export const SCREEN_PLAY = SCREENS.PLAY;
export const SCREEN_PAUSED = SCREENS.PAUSED;
export const SCREEN_GOAL = SCREENS.GOAL;
export const SCREEN_OVER = SCREENS.END;

export function createRenderer(canvas, crowd) {
  const ctx = canvas.getContext('2d');
  const scale = { x: 1, y: 1 };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    canvas.width = 1280;
    canvas.height = 720;
    scale.x = canvas.width / 1280;
    scale.y = canvas.height / 720;
  }

  function draw(world, screen, best) {
    resize();
    ctx.save();
    ctx.scale(scale.x, scale.y);
    drawStadium(ctx, world, crowd);
    drawPlayers(ctx, world, screen);
    drawBall(ctx, world);
    drawScoreboard(ctx, world, screen);
    if (screen === SCREENS.TITLE) drawTitle(ctx, world);
    if (screen === SCREENS.PAUSED) drawPaused(ctx);
    if (screen === SCREENS.GOAL) drawGoalBanner(ctx, world);
    if (screen === SCREENS.END) drawEnd(ctx, world, best);
    ctx.restore();
  }

  return { draw };
}

function kitColour(player) {
  return player.team === 'orange' ? PALETTE.orange : PALETTE.blue;
}

function kitDark(player) {
  return player.team === 'orange' ? PALETTE.orangeDark : PALETTE.blueDark;
}

function drawPlayers(ctx, world, screen) {
  const all = [...world.orange, ...world.blue];
  // Goalkeepers and outfielders together, sorted so lower players draw last.
  all.sort((a, b) => a.y - b.y);
  for (const p of all) {
    drawPlayer(ctx, world, p, screen);
  }
  // Ring around the human-controlled player, plus its stamina bar.
  const c = world.controlled;
  if (c && (screen === SCREENS.PLAY || screen === SCREENS.GOAL)) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(c.x, c.y, PLAYER.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawPlayer(ctx, world, p, screen) {
  const diving = p.dive > 0;
  const celebrate = p.celebrate > 0;
  const bob = celebrate ? Math.abs(Math.sin(world.elapsed * 10)) * 8 : 0;
  // A diving keeper stretches sideways along the goal line toward the shot.
  const diveShift = diving ? p.diveDir * 42 * (p.dive / 0.55) : 0;
  const x = p.x;
  const y = p.y - bob + diveShift;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER.radius + 3, PLAYER.radius * 0.95, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: kit circle with a darker ring, number, and a goalkeeper's gloves.
  ctx.fillStyle = kitColour(p);
  ctx.strokeStyle = kitDark(p);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (p.gk) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - 9, y - 4, 4, 0, Math.PI * 2);
    ctx.arc(x + 9, y - 4, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px ' + 'system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.index + 1), x, y + 1);
  // Stamina bar under every player; it drains when they sprint.
  const w = 30;
  const ratio = p.stamina / 100;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(x - w / 2, y + PLAYER.radius + 8, w, 4);
  ctx.fillStyle = ratio > 0.4 ? '#7CFC9A' : ratio > 0.2 ? '#ffd166' : '#ef476f';
  ctx.fillRect(x - w / 2, y + PLAYER.radius + 8, w * ratio, 4);
  // Name tag for the controlled player; below them near the top of the
  // pitch so it never overlaps the crowd strip or the scoreboard.
  if (p === world.controlled && screen === SCREENS.PLAY) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px system-ui, sans-serif';
    const tagY = y < 170 ? y + PLAYER.radius + 24 : y - PLAYER.radius - 12;
    ctx.fillText('YOU · ' + p.name.toUpperCase(), x, tagY);
  }
}

function drawBall(ctx, world) {
  const ball = world.ball;
  const height = ball.z;
  const shrink = 1 - Math.min(0.45, height / 500);
  // Shadow stays on the grass and shrinks as the ball rises.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 9, 11 * shrink + 2, 4.5 * shrink + 1, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height, with a spin marker that reads at speed.
  const y = ball.y - height;
  ctx.fillStyle = PALETTE.ball;
  ctx.strokeStyle = PALETTE.ballPanel;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ball.x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ballPanel;
  ctx.beginPath();
  ctx.arc(ball.x - 2, y - 2, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x + 4, y + 4, 2, 0, Math.PI * 2);
  ctx.fill();
}

function formatClock(world) {
  if (world.overtime) return 'GOLDEN GOAL';
  const total = Math.max(0, Math.ceil(world.clock));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawScoreboard(ctx, world, screen) {
  const w = 340;
  const h = 56;
  const x = FIELD.width / 2 - w / 2;
  const y = 8;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.orange;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('SUN', x + 52, y + 20);
  ctx.fillStyle = PALETTE.blue;
  ctx.fillText('BLU', x + w - 52, y + 20);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(`${world.scoreOrange} – ${world.scoreBlue}`, FIELD.width / 2, y + 20);
  ctx.fillStyle = world.overtime ? '#ffd166' : PALETTE.muted;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(formatClock(world) + (world.overtime ? ' · NEXT GOAL WINS' : ''), FIELD.width / 2, y + 43);
}

function drawGoalBanner(ctx, world) {
  ctx.fillStyle = 'rgba(20, 10, 40, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const pop = 1 + Math.sin(Math.min(1, (2.6 - world.goalTimer) * 4)) * 0.06;
  ctx.save();
  ctx.translate(FIELD.width / 2, 300);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('GOAL!', 0, 0);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px system-ui, sans-serif';
  const team = world.goalTeam === 'orange' ? 'SUNSET FC' : 'BLUE TIDE';
  const scorer = world.goalScorer ? ` · ${world.goalScorer.name}` : '';
  ctx.fillText(`${team}${scorer}  —  ${world.scoreOrange} : ${world.scoreBlue}`, 0, 70);
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(20, 10, 40, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.sun;
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.fillText('SUNSET STRIKER', FIELD.width / 2, 240);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('2-Minute 3v3 Arcade Soccer', FIELD.width / 2, 310);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Sunset FC (orange, you)  vs  Blue Tide (blue, AI)', FIELD.width / 2, 356);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('WASD / arrows to move · hold SPACE to charge a shot · click to shoot', FIELD.width / 2, 420);
  ctx.fillText('X to pass · SHIFT to sprint · P to pause', FIELD.width / 2, 452);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 26px system-ui, sans-serif';
  const blink = Math.sin(world.elapsed * 4) > -0.2;
  if (blink) ctx.fillText('Press SPACE or click to kick off', FIELD.width / 2, 520);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(20, 10, 40, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', FIELD.width / 2, 330);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Press P to resume · R to restart', FIELD.width / 2, 390);
}

function drawEnd(ctx, world, best) {
  ctx.fillStyle = 'rgba(20, 10, 40, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const result = world.result;
  const headline = result === 'win' ? 'SUNSET FC WIN!' : result === 'lose' ? 'BLUE TIDE WIN' : 'DRAW';
  ctx.fillStyle = result === 'win' ? PALETTE.banner : PALETTE.text;
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText(headline, FIELD.width / 2, 250);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`SUN ${world.scoreOrange} – ${world.scoreBlue} BLU`, FIELD.width / 2, 330);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  const line = world.overtime
    ? 'Golden goal decided it.'
    : result === 'win'
      ? 'The sunset crowd goes home happy.'
      : result === 'lose'
        ? 'Blue Tide take the sunset derby.'
        : 'Honours even under the sunset.';
  ctx.fillText(line, FIELD.width / 2, 388);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press R to play again', FIELD.width / 2, 450);
  if (best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(`Best margin this visit: ${best}`, FIELD.width / 2, 500);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

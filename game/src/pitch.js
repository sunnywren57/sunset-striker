// The sunset stadium: sky gradient and low sun, stands packed with a crowd
// that jumps when it cheers, then the striped pitch with its marked areas,
// goals and nets. All of it is drawn, no images.
import { FIELD, GOAL, PALETTE, PITCH } from './config.js';

export function makeCrowd(random) {
  const dots = [];
  const colours = ['#ffd166', '#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#e63946', '#a8dadc', '#ff8fa3'];
  for (let strip = 0; strip < 2; strip += 1) {
    for (let i = 0; i < 420; i += 1) {
      dots.push({
        strip,
        x: 20 + random() * (FIELD.width - 40),
        y: strip === 0 ? 14 + random() * 52 : FIELD.height - 34 + random() * 22,
        r: 2.4 + random() * 2.2,
        colour: colours[Math.floor(random() * colours.length)],
        phase: random() * Math.PI * 2,
      });
    }
  }
  return dots;
}

export function drawStadium(ctx, world, crowd) {
  // Sunset sky.
  const sky = ctx.createLinearGradient(0, 0, 0, PITCH.y + 40);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, PITCH.y + 40);

  // Low sun with a warm glow behind the stands.
  const sunX = FIELD.width * 0.78;
  const sunY = 62;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  glow.addColorStop(0, 'rgba(255, 209, 102, 0.9)');
  glow.addColorStop(0.4, 'rgba(255, 158, 94, 0.45)');
  glow.addColorStop(1, 'rgba(255, 158, 94, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();

  // Stands: a dark band with the crowd dots; the dots jump while cheering.
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, FIELD.width, 78);
  ctx.fillRect(0, FIELD.height - 40, FIELD.width, 40);
  const cheer = world.cheer;
  for (const dot of crowd) {
    const jump = cheer > 0 ? Math.abs(Math.sin(world.elapsed * 9 + dot.phase)) * 10 * cheer : 0;
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPitch(ctx);
  drawGoals(ctx);
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 8, PITCH.y, PITCH.w / 8, PITCH.h);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 90, 150, PITCH.h - 180);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + 180, 62, PITCH.h - 360);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cy = side === 0 ? PITCH.y : PITCH.y;
    ctx.beginPath();
    ctx.arc(x0, cy, 18, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0, PITCH.y + PITCH.h, 18, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  const top = cy - GOAL.mouth / 2;
  const bottom = cy + GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    // Net.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(Math.min(x0, x0 + dir * GOAL.depth), top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x0 + (dir * GOAL.depth * i) / 5, top);
      ctx.lineTo(x0 + (dir * GOAL.depth * i) / 5, bottom);
      ctx.stroke();
    }
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x0, top + (GOAL.mouth * i) / 4);
      ctx.lineTo(x0 + dir * GOAL.depth, top + (GOAL.mouth * i) / 4);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = GOAL.post;
    ctx.beginPath();
    ctx.moveTo(x0, top);
    ctx.lineTo(x0 + dir * GOAL.depth, top);
    ctx.lineTo(x0 + dir * GOAL.depth, bottom);
    ctx.lineTo(x0, bottom);
    ctx.stroke();
  }
}

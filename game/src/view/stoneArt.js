import { STONE_RADIUS } from '../rules/sheet.js';
import { createRandom } from '../rules/random.js';
import { TEAM } from './palette.js';

const SPRITE_RADIUS = 72;
const sprites = [paintStone(0), paintStone(1)];

/** Granite, a running band, and a painted handle, seen from straight above. */
function paintStone(team) {
  const canvas = new OffscreenCanvas(SPRITE_RADIUS * 2 + 4, SPRITE_RADIUS * 2 + 4);
  const ctx = canvas.getContext('2d');
  const random = createRandom(team + 5);
  const colours = TEAM[team];
  const R = SPRITE_RADIUS;
  ctx.translate(R + 2, R + 2);

  const granite = ctx.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R);
  granite.addColorStop(0, '#d3d8de');
  granite.addColorStop(0.7, '#9aa2ad');
  granite.addColorStop(1, '#4c5462');
  disc(ctx, R, granite);
  for (let i = 0; i < 240; i++) {
    const angle = random.range(0, Math.PI * 2);
    const r = R * Math.sqrt(random.next()) * 0.95;
    ctx.fillStyle = random.next() < 0.55 ? 'rgba(45,52,66,.5)' : 'rgba(255,255,255,.55)';
    ctx.fillRect(Math.cos(angle) * r, Math.sin(angle) * r, random.range(1.5, 4), random.range(1.5, 4));
  }
  ring(ctx, R - 2.5, 5, '#20283a');
  ring(ctx, R * 0.88, 3, 'rgba(255,255,255,.5)');

  const cap = ctx.createRadialGradient(-R * 0.2, -R * 0.25, R * 0.05, 0, 0, R * 0.78);
  cap.addColorStop(0, colours.light);
  cap.addColorStop(0.45, colours.main);
  cap.addColorStop(1, colours.deep);
  disc(ctx, R * 0.78, cap);
  ring(ctx, R * 0.78, 5, '#fdfdfb');

  // The handle: a bar on a gooseneck, so the turn of the stone can be read from the bank.
  for (const [width, colour, dy] of [[30, 'rgba(10,14,30,.45)', 5], [24, '#fffaf0', 0]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-R * 0.26, dy);
    ctx.lineTo(R * 0.5, dy);
    ctx.stroke();
  }
  return canvas;
}

function disc(ctx, radius, fill) {
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx, radius, width, colour) {
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.stroke();
}

/** Draws a stone at a place in the current units, `metre` units to the metre. */
export function drawStone(ctx, stone, x, y, metre, { alpha = 1, boost = 1 } = {}) {
  const r = STONE_RADIUS * metre * boost;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(16,28,62,.42)';
  ctx.beginPath();
  ctx.ellipse(r * 0.2, r * 0.3, r * 1.06, r * 1.02, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(stone.angle);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sprites[stone.team], -r, -r, r * 2, r * 2);
  ctx.restore();
}

/** An outline where a stone would come to rest. */
export function drawGhostStone(ctx, x, y, metre, team, alpha = 1) {
  const r = STONE_RADIUS * metre;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = team === 0 ? 'rgba(221,47,44,.35)' : 'rgba(36,88,216,.35)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(20,28,56,.75)';
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.restore();
}

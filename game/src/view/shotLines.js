import { FAR_HOG, SHEET_START } from '../rules/sheet.js';
import { forecastPath, stoneOnShot } from '../physics/forecast.js';
import { FRESH_ICE } from '../physics/iceMemory.js';
import { CLOSE } from './layout.js';
import { longX, longY } from './longView.js';
import { INK, LAMP, roundedBox, write } from './palette.js';
import { drawGhostStone } from './stoneArt.js';

/** Lines on the ice: the shot being planned, and where a running stone goes, swept or left alone. */
export class ShotLines {
  constructor() { this.age = 0; this.kept = null; this.tags = []; }

  draw(ctx, game, camera, reading) {
    this.tags = [];
    if (!game.options.showRead) return;
    if (game.phase === 'aim') this.drawPlan(ctx, game, camera, reading);
    else if (game.phase === 'run' && game.run.canSweep()) this.drawSweepChoice(ctx, game, camera);
    else this.kept = null;
  }

  /** Labels go on after the stones, so none of them is hidden. */
  drawTags(ctx) { for (const label of this.tags) tag(ctx, ...label); }

  drawPlan(ctx, game, camera, reading) {
    const read = game.readShot();
    this.plan = read;
    if (reading) this.drawFreshIceTwin(ctx, game, camera, read);
    traceBoth(ctx, camera, read.path, { colour: '#ffffff', width: 3.5, dash: [11, 9] });
    const x = camera.toScreenX(read.stop.x);
    const y = camera.toScreenY(read.stop.y);
    drawGhostStone(ctx, x, y, CLOSE.pixelsPerMetre, game.team);
    if (read.hit) drawKnock(ctx, camera, read);
  }

  /** The same shot on ice nobody has touched: the gap is what this end has done to the sheet. */
  drawFreshIceTwin(ctx, game, camera, read) {
    const twin = forecastPath(stoneOnShot(game.aim, game.team), FRESH_ICE, { others: game.match.stones });
    traceBoth(ctx, camera, twin.path, { colour: '#8fd8ff', width: 3, dash: [3, 8] });
    const place = ({ stop }) => [camera.toScreenX(stop.x), camera.toScreenY(stop.y)];
    const [x, y] = place(twin);
    drawGhostStone(ctx, x, y, CLOSE.pixelsPerMetre, game.team, 0.7);
    const [keenX, keenY] = place(read);
    const above = keenY < y ? -1 : 1;
    const gained = read.stop.x - twin.stop.x;
    this.tags.push(['ON FRESH ICE', x, y - above * 36, '#22315c', '#bfe6ff']);
    this.tags.push([`ON THIS ICE ${gained >= 0 ? '+' : ''}${gained.toFixed(1)} m`, keenX, keenY + above * 36, LAMP, INK]);
  }

  /** The heart of sweeping: two futures side by side, and the gap between them is the brush. */
  drawSweepChoice(ctx, game, camera) {
    if (this.kept === null || this.age++ % 3 === 0) {
      const others = game.match.stones.filter((stone) => stone !== game.delivered && !stone.out);
      this.kept = {
        left: forecastPath(game.delivered, game.ice, { others }),
        swept: forecastPath(game.delivered, game.ice, { others, sweepEffort: 0.95 }),
      };
    }
    const { left, swept } = this.kept;
    const sweeping = game.crew.effort > 0.1;
    traceBoth(ctx, camera, left.path, { colour: '#ffffff', width: 4, dash: [9, 10], alpha: sweeping ? 0.75 : 1 });
    traceBoth(ctx, camera, swept.path, { colour: LAMP, width: sweeping ? 6 : 3.5, alpha: sweeping ? 1 : 0.7 });
    drawGhostStone(ctx, camera.toScreenX(left.stop.x), camera.toScreenY(left.stop.y), CLOSE.pixelsPerMetre, game.team, 0.75);
    drawGhostStone(ctx, camera.toScreenX(swept.stop.x), camera.toScreenY(swept.stop.y), CLOSE.pixelsPerMetre, game.team);
    const above = swept.stop.y < left.stop.y;
    const sameEnd = Math.hypot(swept.stop.x - left.stop.x, swept.stop.y - left.stop.y) < 0.3;
    this.tags.push(['SWEPT', camera.toScreenX(swept.stop.x), camera.toScreenY(swept.stop.y) + (above ? -34 : 34), LAMP, INK]);
    if (!sameEnd) this.tags.push(['LEFT ALONE', camera.toScreenX(left.stop.x), camera.toScreenY(left.stop.y) + (above ? 34 : -34), '#22315c', '#e6f1ff']);
  }
}

function traceBoth(ctx, camera, path, style) {
  trace(ctx, path, (p) => [camera.toScreenX(p.x), camera.toScreenY(p.y)], style);
  trace(ctx, path, (p) => [longX(p.x), longY(p.y)], { ...style, width: 1.8, dash: style.dash ? [5, 4] : null });
}

function trace(ctx, path, place, { colour, width, dash = null, alpha = 1 }) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const point of path) if (point.x > SHEET_START) ctx.lineTo(...place(point));
  if (dash) ctx.setLineDash(dash);
  ctx.lineWidth = width + 3;
  ctx.strokeStyle = 'rgba(18,30,66,.55)';
  ctx.stroke();
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.stroke();
  ctx.restore();
}

/** An arrow on the stone that would be hit, showing which way it leaves. */
function drawKnock(ctx, camera, { stop, hit }) {
  if (stop.x < FAR_HOG) return;
  const length = Math.hypot(hit.x - stop.x, hit.y - stop.y);
  const ux = (hit.x - stop.x) / length;
  const uy = (hit.y - stop.y) / length;
  const x = camera.toScreenX(hit.x);
  const y = camera.toScreenY(hit.y);
  const reach = 34 + 62 * Math.min(1, Math.hypot(stop.vx, stop.vy));
  ctx.save();
  ctx.translate(x + ux * 20, y + uy * 20);
  ctx.rotate(Math.atan2(uy, ux));
  ctx.beginPath();
  ctx.moveTo(0, -4); ctx.lineTo(reach - 14, -4); ctx.lineTo(reach - 14, -11); ctx.lineTo(reach, 0);
  ctx.lineTo(reach - 14, 11); ctx.lineTo(reach - 14, 4); ctx.lineTo(0, 4);
  ctx.closePath();
  ctx.fillStyle = LAMP;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

function tag(ctx, text, x, y, fill, colour) {
  ctx.font = `700 15px "Segoe UI", Arial, sans-serif`;
  const width = ctx.measureText(text).width + 16;
  const left = Math.max(8, Math.min(1272 - width, x - width / 2));
  roundedBox(ctx, left, y - 12, width, 24, 6);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(14,20,46,.7)';
  ctx.stroke();
  write(ctx, text, left + width / 2, y + 1, { size: 15, weight: 700, colour, align: 'center' });
}

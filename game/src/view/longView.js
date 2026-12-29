import { SHEET_LENGTH, SHEET_START } from '../rules/sheet.js';
import { CLOSE, LONG, WIDTH } from './layout.js';
import { roundedBox, TEAM } from './palette.js';
import { drawStone } from './stoneArt.js';

const METRE = LONG.width / SHEET_LENGTH;
export const longX = (x) => LONG.x + (x - SHEET_START) * METRE;
export const longY = (y) => LONG.y + LONG.height / 2 + y * METRE;

/** The whole sheet from hack to house, with every stone, over the ice the painter has drawn. */
export function drawLongView(ctx, game, camera) {
  ctx.save();
  roundedBox(ctx, LONG.x, LONG.y, LONG.width, LONG.height, 4);
  ctx.clip();
  const half = WIDTH / 2 / CLOSE.pixelsPerMetre;
  ctx.fillStyle = 'rgba(8,16,44,.30)';
  ctx.fillRect(LONG.x, LONG.y, longX(camera.x - half) - LONG.x, LONG.height);
  ctx.fillRect(longX(camera.x + half), LONG.y, LONG.width, LONG.height);
  if (game.phase === 'run') {
    const stone = game.delivered;
    ctx.beginPath();
    ctx.arc(longX(stone.x), longY(stone.y), 10, 0, Math.PI * 2);
    ctx.strokeStyle = TEAM[stone.team].light;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (const stone of game.match.stones) {
    if (!stone.out) drawStone(ctx, stone, longX(stone.x), longY(stone.y), METRE, { boost: 1.45 });
  }
  ctx.restore();
  drawFrame(ctx);
}

function drawFrame(ctx) {
  roundedBox(ctx, LONG.x - 4, LONG.y - 4, LONG.width + 8, LONG.height + 8, 8);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#3d2618';
  ctx.stroke();
  roundedBox(ctx, LONG.x - 8, LONG.y - 8, LONG.width + 16, LONG.height + 16, 11);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,205,130,.4)';
  ctx.stroke();
}

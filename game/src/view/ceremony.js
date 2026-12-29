import { createRandom } from '../rules/random.js';
import { drawHandshake, drawPlayer } from './figures.js';
import { HEIGHT, WIDTH } from './layout.js';
import { LAMP, TEAM } from './palette.js';

const PLACES = [[1.05, -0.95], [1.5, 0.12], [1.05, 1.12]];

/** The end of the evening: skips shake hands on the button, and the bank throws paper. */
export class Ceremony {
  constructor() {
    const random = createRandom(66);
    this.paper = Array.from({ length: 150 }, () => ({
      x: random.range(0, WIDTH), y: random.range(-HEIGHT, 0), fall: random.range(70, 150), sway: random.range(0, 6),
      turn: random.range(2, 7), size: random.range(5, 10), shade: random.next(),
    }));
  }

  /** Drawn in metres, with the button at the origin. */
  drawRinks(ctx, game, colours, time) {
    const arrive = Math.min(1, game.phaseTime / 0.9);
    const step = (1 - arrive) ** 2 * 3;
    for (const team of [0, 1]) {
      const side = team === 0 ? -1 : 1;
      const won = game.match.winner === team;
      PLACES.forEach(([x, y], i) => {
        const jump = won ? Math.max(0, Math.sin(time * 8 + i * 2.1)) : 0;
        drawPlayer(ctx, { x: side * (x + step), y: y - jump * 0.07, facing: side > 0 ? Math.PI : 0, cheer: won ? 0.55 + jump * 0.45 : 0, ...colours[team] });
      });
    }
    drawHandshake(ctx, step * 0.6, colours[0], colours[1], arrive === 1 ? Math.sin(time * 13) * 0.045 * Math.max(0, 1 - game.phaseTime / 6) : 0);
  }

  /** Paper in the winner's colours, drawn over everything on the ice. */
  drawPaper(ctx, game) {
    const { winner } = game.match;
    const shades = [TEAM[winner].main, TEAM[winner].light, LAMP, '#fffaf0'];
    const start = game.phaseTime + 1.6;
    for (const bit of this.paper) {
      const y = (bit.y + bit.fall * start * 1.6) % (HEIGHT + 60);
      if (y < 0) continue;
      const x = bit.x + Math.sin(start * 1.7 + bit.sway) * 22;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(start * bit.turn * 0.6 + bit.sway);
      ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(start * bit.turn)));
      ctx.fillStyle = shades[Math.floor(bit.shade * shades.length)];
      ctx.fillRect(-bit.size / 2, -bit.size / 3, bit.size, bit.size * 0.66);
      ctx.restore();
    }
  }
}


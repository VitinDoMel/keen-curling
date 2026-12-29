import { BLUE, RED } from '../rules/match.js';
import { BOARD, WIDTH } from './layout.js';
import { INK, LAMP, PAPER, roundedBox, SERIF, TEAM, write } from './palette.js';

const HEADER = 30;
const ROW = 38;
const NAMES = 186;
const TOTALS = 74;
const STONES = 118;

/** The club's board: planks, nails, and a painted card hung up for every end. */
export class Scoreboard {
  constructor() { this.hungAt = new Map(); }

  /** `grown` goes from 0 in play to 1 at the end, when the board is brought forward. */
  draw(ctx, game, time, grown = 0) {
    const { match } = game;
    ctx.save();
    const scale = 1 + 0.42 * grown * (2 - grown);
    ctx.translate(WIDTH / 2, BOARD.y);
    ctx.scale(scale, scale);
    ctx.translate(-BOARD.width / 2, 0);
    drawPlanks(ctx);
    this.drawHeader(ctx, game.heading);
    const columns = Math.max(match.scheduledEnds, match.end, match.endScores.length);
    const width = (BOARD.width - NAMES - TOTALS - STONES - 26) / Math.max(4, columns);
    for (const team of [RED, BLUE]) {
      const y = HEADER + 6 + team * (ROW + 1);
      this.drawTeam(ctx, game, team, y);
      for (let i = 0; i < columns; i++) this.drawNailOrCard(ctx, match, team, i, NAMES + 14 + i * width, y, width, time);
      this.drawTotal(ctx, match, team, y);
      drawStonesLeft(ctx, match, team, y);
    }
    ctx.restore();
  }

  drawHeader(ctx, heading) {
    write(ctx, 'KEEN', 16, 18, { size: 21, weight: 700, face: SERIF, colour: LAMP, spacing: 3 });
    write(ctx, 'the ice remembers', 100, 19, { size: 18, weight: 400, face: SERIF, colour: '#ffe9bd' });
    write(ctx, heading, BOARD.width / 2 + 34, 18, { size: 22, weight: 700, face: SERIF, colour: '#fff', align: 'center', spacing: 1 });
    write(ctx, 'TOTAL', BOARD.width - STONES - TOTALS / 2 - 6, 19, { size: 13, weight: 700, colour: '#e9d6ae', align: 'center', spacing: 1 });
    write(ctx, 'STONES LEFT', BOARD.width - STONES / 2 - 4, 19, { size: 12, weight: 700, colour: '#e9d6ae', align: 'center', spacing: 1 });
  }

  drawTeam(ctx, game, team, y) {
    const throwing = !game.match.isEndOver && game.match.throwingTeam === team;
    roundedBox(ctx, 10, y, NAMES - 6, ROW - 3, 5);
    ctx.fillStyle = TEAM[team].card;
    ctx.fill();
    ctx.lineWidth = throwing ? 3 : 1.5;
    ctx.strokeStyle = throwing ? LAMP : 'rgba(255,255,255,.35)';
    ctx.stroke();
    write(ctx, game.teamNames?.[team] ?? TEAM[team].name, 20, y + ROW / 2 - 1, { size: 18, weight: 700, face: SERIF, colour: '#fff' });
    if (game.match.hammer === team) drawHammer(ctx, NAMES - 24, y + ROW / 2 - 2);
  }

  drawNailOrCard(ctx, match, team, index, x, y, width, time) {
    const score = match.endScores[index];
    const cx = x + width / 2;
    if (score === undefined) {
      const current = index === match.end - 1;
      roundedBox(ctx, x + 3, y, width - 6, ROW - 3, 4);
      ctx.fillStyle = current ? 'rgba(255,197,92,.24)' : 'rgba(0,0,0,.24)';
      ctx.fill();
      write(ctx, String(index + 1), cx, y + ROW / 2 - 1, { size: 15, weight: 600, face: SERIF, colour: current ? LAMP : 'rgba(255,240,210,.38)', align: 'center' });
      return;
    }
    if (!this.hungAt.has(score)) this.hungAt.set(score, time);
    const swing = Math.exp(-(time - this.hungAt.get(score)) * 2.2) * Math.sin(time * 11) * 0.5;
    ctx.save();
    ctx.translate(cx, y + 3);
    ctx.rotate(swing + ((index * 7 + team * 3) % 5 - 2) * 0.012);
    const points = score[team];
    roundedBox(ctx, -Math.min(width - 8, 46) / 2, -2, Math.min(width - 8, 46), ROW - 5, 3);
    ctx.fillStyle = points > 0 ? PAPER : '#b9a98a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,20,10,.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    write(ctx, String(points), 0, ROW / 2 - 3, { size: points > 0 ? 28 : 21, weight: 700, face: SERIF, colour: points > 0 ? TEAM[team].card : 'rgba(40,30,20,.55)', align: 'center' });
    ctx.fillStyle = '#2b1c14';
    ctx.beginPath();
    ctx.arc(0, 1, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawTotal(ctx, match, team, y) {
    const x = BOARD.width - STONES - TOTALS - 6;
    roundedBox(ctx, x, y - 1, TOTALS, ROW - 1, 4);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = TEAM[team].card;
    ctx.stroke();
    write(ctx, String(match.total(team)), x + TOTALS / 2, y + ROW / 2, { size: 34, weight: 700, face: SERIF, colour: INK, align: 'center' });
  }
}

function drawPlanks(ctx) {
  ctx.fillStyle = 'rgba(6,10,28,.45)';
  roundedBox(ctx, 5, 8, BOARD.width, BOARD.height, 9);
  ctx.fill();
  roundedBox(ctx, 0, 0, BOARD.width, BOARD.height, 8);
  ctx.save();
  ctx.clip();
  const shades = ['#4b3021', '#54371f', '#472c1f', '#503322'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = shades[i];
    ctx.fillRect(0, i * 28, BOARD.width, 28);
    ctx.fillStyle = 'rgba(20,8,4,.5)';
    ctx.fillRect(0, i * 28 + 27, BOARD.width, 1.4);
    ctx.strokeStyle = 'rgba(255,214,150,.05)';
    ctx.lineWidth = 1.3;
    for (let line = 0; line < 3; line++) {
      ctx.beginPath();
      for (let x = 0; x <= BOARD.width; x += 40) ctx.lineTo(x, i * 28 + 6 + line * 8 + Math.sin(x * 0.012 + i * 2 + line) * 2.4);
      ctx.stroke();
    }
  }
  const lamp = ctx.createLinearGradient(0, 0, 0, BOARD.height);
  lamp.addColorStop(0, 'rgba(255,190,100,.18)');
  lamp.addColorStop(1, 'rgba(10,5,20,.22)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, BOARD.width, BOARD.height);
  ctx.restore();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#26160e';
  ctx.stroke();
  // A ledge of snow, because the board stands outside.
  ctx.fillStyle = '#e9f1ff';
  ctx.beginPath();
  ctx.moveTo(2, 2);
  for (let x = 0; x <= BOARD.width; x += 26) ctx.quadraticCurveTo(x + 6, -5 - 2 * Math.sin(x * 0.05), x + 13, 3 + 1.6 * Math.sin(x * 0.083));
  ctx.lineTo(BOARD.width - 2, 0);
  ctx.closePath();
  ctx.fill();
}

/** The hammer: whoever has it on their nail throws the last stone. */
function drawHammer(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fillStyle = LAMP;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#3a220f';
  ctx.stroke();
  ctx.rotate(0.65);
  ctx.fillStyle = '#6b3d1c';
  ctx.fillRect(-2.2, -6, 4.4, 17);
  ctx.fillStyle = '#1f2636';
  roundedBox(ctx, -9, -11, 18, 8, 2);
  ctx.fill();
  ctx.restore();
}

function drawStonesLeft(ctx, match, team, y) {
  const left = match.stonesLeftFor(team);
  const gap = Math.min(14, (STONES - 14) / match.stonesPerTeam);
  for (let i = 0; i < match.stonesPerTeam; i++) {
    ctx.beginPath();
    ctx.arc(BOARD.width - STONES + 8 + i * gap, y + ROW / 2 - 1, gap * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = i < left ? TEAM[team].main : 'rgba(0,0,0,.35)';
    ctx.fill();
    if (i < left) { ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff3df'; ctx.stroke(); }
  }
}

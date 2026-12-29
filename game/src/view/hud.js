import { distanceToTee, HOUSE_RADIUS } from '../rules/sheet.js';
import { countEnd } from '../rules/scoring.js';
import { IN_TURN, weightName } from '../physics/delivery.js';
import { CLOSE, LEFT_TAG, RIGHT_TAG, WIDTH } from './layout.js';
import { CHALK, INK, LAMP, PAPER, roundedBox, SANS, SERIF, TEAM, write } from './palette.js';

const RIBBON_LOW = 474;

/** Everything written over the picture that is not the scoreboard. */
export class Hud {
  constructor() {
    this.message = null;
    this.toastTime = 0;
  }

  /** A short announcement on a ribbon across the ice. */
  say(title, note = '', seconds = 2.2, team = null) {
    this.message = { title, note, seconds, team };
    this.toastTime = 0;
  }

  update(seconds) {
    this.toastTime += seconds;
    if (this.message && this.toastTime > this.message.seconds) this.message = null;
  }

  /** The two slates beside the long view: the shot called, and the sweepers' breath. */
  drawSlates(ctx, game) {
    drawShotTag(ctx, game);
    drawBreathTag(ctx, game);
  }

  /** With the tray away for a close look, the ribbon hangs low so it covers no stones. */
  draw(ctx, game, lines, reading, tray = 1) {
    drawSkipsCall(ctx, game, lines);
    if (game.phase === 'slide' && game.isHumanTurn) drawReleaseGauge(ctx, game.slide);
    if (reading > 0.3) drawKeenLegend(ctx, reading);
    if (game.lesson) drawCoach(ctx, game.lesson);
    if (isCelebrating(game)) drawResult(ctx, game);
    else if (this.message) {
      ctx.save();
      ctx.translate(0, (1 - tray) * RIBBON_LOW);
      drawRibbon(ctx, this.message, this.toastTime);
      ctx.restore();
    }
  }
}

function slate(ctx, box) {
  ctx.fillStyle = 'rgba(5,9,26,.4)';
  roundedBox(ctx, box.x + 3, box.y + 5, box.width, box.height, 9);
  ctx.fill();
  roundedBox(ctx, box.x, box.y, box.width, box.height, 8);
  ctx.fillStyle = '#1d2740';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#4b3021';
  ctx.stroke();
}

function drawShotTag(ctx, game) {
  slate(ctx, LEFT_TAG);
  const { x, y, width } = LEFT_TAG;
  const shot = game.phase === 'aim' || game.phase === 'think' ? game.aim : game.shot ?? game.aim;
  const clockwise = shot.turn === IN_TURN;
  drawTurnArrow(ctx, x + 34, y + 38, clockwise, TEAM[game.team].main);
  write(ctx, weightName(shot.reach), x + 64, y + 27, { size: 23, weight: 700, face: SERIF, colour: LAMP });
  write(ctx, clockwise ? 'in-turn' : 'out-turn', x + 64, y + 50, { size: 15, colour: CHALK });
  // The weight ladder: a mark climbing from guard to peel.
  const share = Math.sqrt((shot.reach + 5.6) / 35.6);
  roundedBox(ctx, x + 16, y + 76, width - 32, 10, 5);
  const bar = ctx.createLinearGradient(x + 16, 0, x + width - 16, 0);
  bar.addColorStop(0, '#7fb7e8');
  bar.addColorStop(0.45, '#f2d48a');
  bar.addColorStop(1, '#ea5d3c');
  ctx.fillStyle = bar;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 16 + share * (width - 32), y + 81, 9, 0, Math.PI * 2);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawTurnArrow(ctx, x, y, clockwise, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, clockwise ? 1 : -1);
  ctx.beginPath();
  ctx.arc(0, 0, 15, -2.6, 1.7);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#fffaf0';
  ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = colour;
  ctx.stroke();
  ctx.translate(Math.cos(1.7) * 15, Math.sin(1.7) * 15);
  ctx.rotate(1.7 + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(11, 0); ctx.lineTo(-3, -8); ctx.lineTo(-3, 8);
  ctx.closePath();
  ctx.fillStyle = '#fffaf0';
  ctx.fill();
  ctx.restore();
}

function drawBreathTag(ctx, game) {
  slate(ctx, RIGHT_TAG);
  const { x, y, width } = RIGHT_TAG;
  const sweeping = game.crew.effort > 0.1;
  write(ctx, sweeping ? 'HURRY HARD!' : 'Sweepers', x + width / 2, y + 27, { size: sweeping ? 21 : 20, weight: 700, face: SERIF, colour: sweeping ? LAMP : CHALK, align: 'center' });
  write(ctx, 'breath', x + 16, y + 52, { size: 14, colour: '#aebbd6' });
  roundedBox(ctx, x + 16, y + 68, width - 32, 18, 9);
  ctx.fillStyle = '#0d1428';
  ctx.fill();
  const full = (width - 38) * game.crew.breath;
  if (full > 8) {
    roundedBox(ctx, x + 19, y + 71, full, 12, 6);
    ctx.fillStyle = game.crew.breath > 0.3 ? '#8fe0d2' : '#f07a4a';
    ctx.fill();
  }
}

/** The line under the board: what is at stake, in a skip's words. */
function drawSkipsCall(ctx, game, lines) {
  const { text, colour } = callFor(game, lines);
  if (!text) return;
  ctx.font = `700 19px ${SERIF}`;
  const width = ctx.measureText(text).width + 36;
  roundedBox(ctx, WIDTH / 2 - width / 2, 121, width, 30, 8);
  ctx.fillStyle = 'rgba(17,24,52,.88)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,197,92,.6)';
  ctx.stroke();
  write(ctx, text, WIDTH / 2, 137, { size: 19, weight: 700, face: SERIF, colour, align: 'center' });
}

function callFor(game, lines) {
  const { match } = game;
  const names = game.teamNames ?? ['Red', 'Blue'];
  if (game.phase === 'over' || game.phase === 'count' || game.phase === 'repebble') return { text: '' };
  if (match.isLastStone && game.phase !== 'settle') {
    const team = match.throwingTeam;
    const lead = match.lead(team);
    const need = lead < 0 ? `down ${-lead}` : lead > 0 ? `up ${lead}` : 'all square';
    const lying = countEnd(match.stones.filter((stone) => stone !== game.delivered));
    const lies = lying.team === null ? 'nothing in the house' : `${TEAM[lying.team].name.toLowerCase()} lies ${lying.points}`;
    if (game.isChallenge) return { text: `One stone, ${need}, ${lies}. ${game.goal}`, colour: '#ffe2a0' };
    return { text: `Hammer, last stone: ${names[team] === 'You' ? 'you are' : `${names[team]} is`} ${need}, ${lies}`, colour: '#ffe2a0' };
  }
  if (game.phase === 'think') {
    return game.plan
      ? { text: `${names[match.throwingTeam]}: "${game.plan.call.name}"`, colour: '#cfe0ff' }
      : { text: `${names[match.throwingTeam]} reads the ice...`, colour: '#cfe0ff' };
  }
  if (game.phase === 'aim' && game.options.showRead && lines.plan) return { text: describePlan(game, lines.plan), colour: CHALK };
  return { text: '' };
}

/** The planned shot in words, with what the ice itself will do to it. */
function describePlan(game, { stop, hit }) {
  const run = stop.x - game.aim.reach;
  const ice = hit === null && run > 0.25 ? `, keen ice carries it ${run.toFixed(1)} m on` : '';
  if (hit) return `${weightName(game.aim.reach)} onto the ${TEAM[hit.team].name.toLowerCase()} stone`;
  if (distanceToTee(stop) <= HOUSE_RADIUS) return `Stops ${distanceToTee(stop).toFixed(1)} m from the tee${ice}`;
  return stop.x < 0 ? `Stops ${(-stop.x).toFixed(1)} m short of the tee${ice}` : `Runs through the house${ice}`;
}

/** The release: a weight mark that climbs, and a needle that swings with the line. */
function drawReleaseGauge(ctx, slide) {
  const cx = WIDTH / 2 + 40;
  const y = CLOSE.centreY + 172;
  const half = 230;
  roundedBox(ctx, cx - half - 26, y - 34, half * 2 + 52, 72, 12);
  ctx.fillStyle = 'rgba(17,24,52,.92)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#4b3021';
  ctx.stroke();
  const bar = ctx.createLinearGradient(cx - half, 0, cx + half, 0);
  for (const [at, colour] of [[0, '#4d7fb8'], [0.4, '#a9d3ec'], [0.5, '#fff1b8'], [0.6, '#f3b76a'], [1, '#d6452f']]) bar.addColorStop(at, colour);
  roundedBox(ctx, cx - half, y - 2, half * 2, 18, 9);
  ctx.fillStyle = bar;
  ctx.fill();
  ctx.fillStyle = '#2fbf71';
  ctx.fillRect(cx - half * 0.075, y - 6, half * 0.15, 26);
  write(ctx, 'light', cx - half, y - 18, { size: 14, colour: '#b9d7f2' });
  write(ctx, 'LET GO ON THE GREEN', cx, y - 19, { size: 15, weight: 700, colour: '#c9f5d9', align: 'center', spacing: 1 });
  write(ctx, 'heavy', cx + half, y - 18, { size: 14, colour: '#f6b3a0', align: 'right' });
  const x = cx + slide.weightError * half;
  ctx.beginPath();
  ctx.moveTo(x, y + 20); ctx.lineTo(x - 9, y + 33); ctx.lineTo(x + 9, y + 33);
  ctx.closePath();
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.fillRect(x - 2, y - 7, 4, 28);
}

/** Everybody comes out on the ice after a match; a missed challenge just ends. */
export const isCelebrating = (game) => game.phase === 'over' && game.match.winner !== null && !(game.isChallenge && !game.made);

/** Who won, on the ribbon, for as long as the ceremony lasts. */
function drawResult(ctx, { match, teamNames, phaseTime }) {
  const { winner } = match;
  const name = teamNames[winner];
  const verb = name === 'You' ? 'win' : 'wins';
  const ahead = match.lead(winner) > 0;
  const title = ahead ? `${name} ${verb} ${match.total(winner)} to ${match.total(1 - winner)}` : `${name} ${verb} by a handshake`;
  ctx.save();
  ctx.translate(0, 382);
  drawRibbon(ctx, { title, note: '', seconds: Infinity, team: winner }, Math.max(0, phaseTime - 0.5));
  ctx.restore();
}

/** What the colours mean while reading the ice. */
function drawKeenLegend(ctx, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const x = 20;
  const y = 548;
  roundedBox(ctx, x, y - 22, 344, 54, 9);
  ctx.fillStyle = 'rgba(10,16,38,.9)';
  ctx.fill();
  const bar = ctx.createLinearGradient(x + 14, 0, x + 330, 0);
  for (const [at, colour] of [[0, '#1b3a66'], [0.08, '#9e2652'], [0.45, '#ff991f'], [1, '#fff7cc']]) bar.addColorStop(at, colour);
  roundedBox(ctx, x + 14, y + 10, 316, 12, 6);
  ctx.fillStyle = bar;
  ctx.fill();
  write(ctx, 'fresh pebble: curls', x + 14, y - 5, { size: 15, colour: '#bfe6ff' });
  write(ctx, 'glass: runs', x + 330, y - 5, { size: 15, colour: '#ffe9a8', align: 'right' });
  ctx.restore();
}

/** The lesson, chalked on a slate at the edge of the ice. */
function drawCoach(ctx, { title, text, goal }) {
  const lines = wrap(ctx, text, 290, 16);
  const box = { x: 20, y: 164, width: 330, height: 104 + lines.length * 21 };
  slate(ctx, box);
  write(ctx, title, box.x + 20, box.y + 30, { size: 25, weight: 700, face: SERIF, colour: LAMP });
  let y = box.y + 60;
  for (const line of lines) { write(ctx, line, box.x + 20, y, { size: 16, weight: 400 }); y += 21; }
  write(ctx, goal, box.x + 20, box.y + box.height - 22, { size: 17, weight: 700, colour: '#c9f5d9' });
}

function wrap(ctx, text, width, size) {
  ctx.font = `400 ${size}px ${SANS}`;
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = lines.at(-1) === '' ? word : `${lines.at(-1)} ${word}`;
    if (ctx.measureText(longer).width <= width) lines[lines.length - 1] = longer; else lines.push(word);
  }
  return lines;
}

function drawRibbon(ctx, { title, note, seconds, team }, time) {
  const shown = Math.min(1, time * 5, (seconds - time) * 4);
  if (shown <= 0) return;
  ctx.save();
  ctx.globalAlpha = shown;
  ctx.font = `700 40px ${SERIF}`;
  const titleWidth = ctx.measureText(title).width;
  ctx.font = `600 18px "Segoe UI", Arial, sans-serif`;
  const width = Math.max(titleWidth, ctx.measureText(note).width) + 110;
  const height = note ? 92 : 66;
  const y = 176 - (1 - shown) * 14;
  const x = WIDTH / 2 - width / 2;
  const fill = team === null ? '#26345f' : TEAM[team].card;
  ctx.fillStyle = team === null ? '#151e3d' : TEAM[team].deep;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    const edge = WIDTH / 2 + side * (width / 2);
    ctx.moveTo(edge - side * 20, y + 14); ctx.lineTo(edge + side * 34, y + 14);
    ctx.lineTo(edge + side * 18, y + 14 + height / 2); ctx.lineTo(edge + side * 34, y + height + 10);
    ctx.lineTo(edge - side * 20, y + height + 10);
    ctx.fill();
  }
  roundedBox(ctx, x, y, width, height, 4);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,240,205,.65)';
  ctx.stroke();
  write(ctx, title, WIDTH / 2, y + (note ? 36 : 34), { size: 40, weight: 700, face: SERIF, colour: '#fff', align: 'center' });
  if (note) write(ctx, note, WIDTH / 2, y + 70, { size: 18, colour: '#ffeec6', align: 'center' });
  ctx.restore();
}

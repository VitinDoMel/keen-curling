import { BACK_LINE, HACK, STONE_RADIUS } from '../rules/sheet.js';
import { otherTeam } from '../rules/match.js';
import { isMoving, speedOf } from '../physics/stone.js';
import { Camera } from './camera.js';
import { drawKeeper, drawSkip, drawSweeper, drawTargetBroom, drawThrower } from './figures.js';
import { Hud } from './hud.js';
import { IcePainter } from './icePainter.js';
import { Lakeside } from './lakeside.js';
import { CLOSE, fitWindow, HEIGHT, LONG, WIDTH } from './layout.js';
import { drawLongView } from './longView.js';
import { TEAM } from './palette.js';
import { Scoreboard } from './scoreboard.js';
import { ShotLines } from './shotLines.js';
import { Snowfall } from './snowfall.js';
import { drawStone } from './stoneArt.js';

const COUNT_RING = '#ffe08a';

/** Puts one frame of the game on screen: ice first, then everything that stands or slides on it. */
export class GameView {
  constructor(iceCanvas, topCanvas) {
    this.iceCanvas = iceCanvas;
    this.topCanvas = topCanvas;
    this.ctx = topCanvas.getContext('2d');
    this.ice = new IcePainter(iceCanvas);
    this.camera = new Camera();
    this.lakeside = new Lakeside();
    this.scoreboard = new Scoreboard();
    this.lines = new ShotLines();
    this.hud = new Hud();
    this.snow = new Snowfall();
    this.read = 0;
    this.wantsRead = false;
    this.lost = new Map();
    this.resize();
  }

  resize() {
    const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
    const width = Math.round(innerWidth * ratio);
    const height = Math.round(innerHeight * ratio);
    for (const canvas of [this.iceCanvas, this.topCanvas]) {
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    }
    this.fit = fitWindow(width, height);
    this.ratio = ratio;
  }

  /** From a mouse position in the window to a place on the design canvas. */
  toDesign(clientX, clientY) {
    return { x: (clientX * this.ratio - this.fit.left) / this.fit.scale, y: (clientY * this.ratio - this.fit.top) / this.fit.scale };
  }

  update(game, seconds) {
    this.camera.update(game, seconds);
    this.lakeside.update(seconds);
    this.hud.update(seconds);
    this.snow.update(seconds);
    this.read += ((this.wantsRead ? 1 : 0) - this.read) * Math.min(1, seconds * 9);
    if (game.phase === 'run') this.throwFrost(game);
    this.fadeLostStones(game, seconds);
  }

  throwFrost(game) {
    const stone = game.delivered;
    if (game.crew.effort > 0.15 && game.run.canSweep()) this.snow.puff(stone.x + 0.62, stone.y, 1, 0.8);
    if (speedOf(stone) > 2.6) this.snow.puff(stone.x - 0.15, stone.y, 1, 0.25);
  }

  /** Stones out of play stay a moment on the snow, then the crew lifts them away. */
  fadeLostStones(game, seconds) {
    for (const stone of game.match.stones) if (stone.out && !this.lost.has(stone)) this.lost.set(stone, 1);
    for (const [stone, left] of this.lost) {
      const next = left - (isMoving(stone) ? 0 : seconds * 1.4);
      if (next <= 0) this.lost.delete(stone); else this.lost.set(stone, next);
    }
  }

  draw(game, time) {
    const { ctx, camera, fit } = this;
    this.ice.paint({ ice: game.ice, camera, fit, time, read: this.read });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.topCanvas.width, this.topCanvas.height);
    ctx.setTransform(fit.scale, 0, 0, fit.scale, fit.left, fit.top);

    ctx.save();
    if (camera.shake > 0) ctx.translate(Math.sin(time * 90) * camera.shake * 3, Math.cos(time * 77) * camera.shake * 3);
    this.inMetres(() => {
      const half = this.topCanvas.width / fit.scale / 2 / CLOSE.pixelsPerMetre;
      this.lakeside.draw(ctx, camera.x - half, camera.x + half, time);
    });
    this.lines.draw(ctx, game, camera, this.wantsRead);
    this.inMetres(() => this.drawHouseCrew(game));
    if (game.phase === 'settle' || game.phase === 'count') this.ringCounting(game, time);
    this.inMetres(() => this.snow.drawFrost(ctx));
    for (const stone of game.match.stones) drawSpeed(ctx, stone, camera);
    for (const [stone, left] of this.lost) this.placeStone(stone, left);
    for (const stone of game.match.stones) if (!stone.out) this.placeStone(stone);
    this.inMetres(() => { this.snow.drawKnocks(ctx); this.drawWorkers(game, time); });
    this.lines.drawTags(ctx);
    ctx.restore();

    this.snow.drawFlakes(ctx);
    ctx.clearRect(LONG.x, LONG.y, LONG.width, LONG.height);
    drawLongView(ctx, game, camera);
    this.scoreboard.draw(ctx, game, time);
    this.hud.draw(ctx, game, this.lines, this.read);
    if (camera.blink > 0) {
      ctx.fillStyle = `rgba(214,230,250,${camera.blink * 0.7})`;
      ctx.fillRect(-WIDTH, 152, WIDTH * 3, HEIGHT - 280);
    }
  }

  inMetres(draw) {
    const { ctx, camera } = this;
    ctx.save();
    ctx.translate(camera.toScreenX(0), camera.toScreenY(0));
    ctx.scale(CLOSE.pixelsPerMetre, CLOSE.pixelsPerMetre);
    draw();
    ctx.restore();
  }

  placeStone(stone, alpha = 1) {
    drawStone(this.ctx, stone, this.camera.toScreenX(stone.x), this.camera.toScreenY(stone.y), CLOSE.pixelsPerMetre, { alpha });
  }

  uniform(game, team) {
    const { main, deep } = TEAM[team];
    const visitor = team === 1 && game.options.players !== 2;
    return { coat: main, deep, hat: visitor ? game.opponent.hat : team === 0 ? '#fff0d0' : '#bcd3ff' };
  }

  /** The skip with the broom down, and the other skip waiting at the back. */
  drawHouseCrew(game) {
    if (game.phase === 'over' || game.phase === 'repebble') return;
    const mine = this.uniform(game, game.team);
    const aiming = game.phase === 'aim' || game.phase === 'think';
    const broom = aiming ? game.aim.broom : game.shot?.broom ?? 0;
    drawSkip(this.ctx, { x: BACK_LINE + 0.62, y: Math.max(-1.9, Math.min(1.9, broom)), ...mine });
    drawSkip(this.ctx, { x: BACK_LINE + 1.15, y: broom > 0 ? -1.5 : 1.5, ...this.uniform(game, otherTeam(game.team)) });
    if (aiming || game.phase === 'slide') drawTargetBroom(this.ctx, 0, broom, mine.coat);
  }

  drawWorkers(game, time) {
    const { ctx } = this;
    if (game.phase === 'repebble') { drawKeeper(ctx, game.keeperX, time); return; }
    const stone = game.delivered;
    if (game.phase !== 'slide' && game.phase !== 'run') return;
    const colours = this.uniform(game, stone.team);
    if (stone.inHand) this.throwerX = stone.x;
    if (this.throwerX !== undefined) {
      drawThrower(ctx, { x: this.throwerX - 0.42, y: stone.inHand ? stone.y : (stone.y * (this.throwerX - HACK)) / (stone.x - HACK), holding: stone.inHand, ...colours });
    }
    if (game.phase === 'slide' || (!stone.touched && !stone.out && stone.x < BACK_LINE - 1)) {
      const { effort, stroke } = game.crew;
      const walking = effort > 0 ? stroke : stone.x * 3;
      for (const side of [-1, 1]) drawSweeper(ctx, { x: stone.x + 0.42, y: stone.y, side, effort, stroke: walking, ...colours });
    }
  }

  /** Lights a ring round every stone that is counting. */
  ringCounting(game, time) {
    const standing = game.phase === 'count' ? game.count : game.standing;
    if (!standing || (game.phase === 'settle' && !game.match.isEndOver)) return;
    const { ctx, camera } = this;
    for (const stone of standing.counting) {
      ctx.beginPath();
      ctx.arc(camera.toScreenX(stone.x), camera.toScreenY(stone.y), 24 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
      ctx.lineWidth = 5;
      ctx.strokeStyle = COUNT_RING;
      ctx.stroke();
    }
  }
}

/** A streak behind a stone that is really moving, as long as it is fast. */
function drawSpeed(ctx, stone, camera) {
  const speed = speedOf(stone);
  if (stone.inHand || speed < 0.3) return;
  const x = camera.toScreenX(stone.x);
  const y = camera.toScreenY(stone.y);
  const metre = CLOSE.pixelsPerMetre;
  const reach = Math.min(1.7, 0.25 + speed * 0.75) * metre;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const fade = ctx.createLinearGradient(x, y, x - ux * reach, y - uy * reach);
  fade.addColorStop(0, `rgba(255,255,255,${Math.min(0.85, 0.2 + speed * 0.5)})`);
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath();
  ctx.moveTo(x - uy * metre * STONE_RADIUS, y + ux * metre * STONE_RADIUS);
  ctx.lineTo(x - ux * reach, y - uy * reach);
  ctx.lineTo(x + uy * metre * STONE_RADIUS, y - ux * metre * STONE_RADIUS);
  ctx.fillStyle = fade;
  ctx.fill();
}

import { HALF_WIDTH } from '../rules/sheet.js';
import { createRandom } from '../rules/random.js';
import { drawBystander, drawDog } from './figures.js';
import { lanternsBetween } from './lanterns.js';

const COATS = ['#8c3b32', '#3d6b57', '#7a4b8c', '#b5702c', '#35557f', '#94385f', '#5b6b2f', '#6b4a35'];
const HATS = ['#f0c24b', '#e7eef6', '#cf4536', '#4fa392', '#f08a4b', '#c9a6e0'];
const SCARVES = ['#ffe7b0', '#e2574c', '#8fd0c4', '#f4f1e8', '#f0a63c'];

/** The bank of the Lanternmere: who stands there, what grows there, and the light they share. */
export class Lakeside {
  constructor() {
    const random = createRandom(2412);
    this.people = [];
    this.trees = [];
    for (const side of [-1, 1]) {
      for (let x = -40; x < 8; x += random.range(0.62, 1.9)) {
        const nearHouse = x > -11;
        if (!nearHouse && random.next() < 0.45) continue;
        this.people.push({
          x, y: side * (HALF_WIDTH + random.range(0.62, 0.92)),
          facing: side > 0 ? -Math.PI / 2 : Math.PI / 2,
          coat: random.pick(COATS), hat: random.pick(HATS), scarf: random.pick(SCARVES), beat: random.range(0, 6),
        });
      }
      for (let x = -42; x < 9; x += random.range(1.4, 3.2)) {
        this.trees.push({ x, y: side * (HALF_WIDTH + random.range(1.55, 1.95)), r: random.range(0.55, 0.95), art: random.next() < 0.5 ? 0 : 1 });
      }
    }
    this.treeArt = [paintPine(3), paintPine(11)];
    this.excitement = 0;
  }

  cheer(amount) { this.excitement = Math.min(1.4, this.excitement + amount); }
  update(seconds) { this.excitement = Math.max(0, this.excitement - seconds * 0.55); }

  /** Drawn in metres. */
  draw(ctx, from, to, time) {
    for (const person of this.people) {
      if (person.x < from - 0.6 || person.x > to + 0.6) continue;
      const jump = Math.max(0, Math.sin(time * 9 + person.beat)) * Math.min(1, this.excitement);
      drawBystander(ctx, { ...person, y: person.y - jump * 0.05, cheer: jump, sway: Math.sin(time * 0.9 + person.beat) });
    }
    if (from < -5 && to > -5) drawDog(ctx, -4.86, -HALF_WIDTH - 0.36, time);
    for (const lantern of lanternsBetween(from - 1, to + 1)) drawLanternPost(ctx, lantern, time);
    for (const tree of this.trees) {
      if (tree.x < from - 1 || tree.x > to + 1) continue;
      ctx.drawImage(this.treeArt[tree.art], tree.x - tree.r, tree.y - tree.r, tree.r * 2, tree.r * 2);
    }
  }
}

function drawLanternPost(ctx, { x, y, phase }, time) {
  const flicker = 0.92 + 0.08 * Math.sin(time * 5 + phase * 3);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1.5);
  glow.addColorStop(0, `rgba(255,196,96,${0.95 * flicker})`);
  glow.addColorStop(0.22, `rgba(255,150,50,${0.42 * flicker})`);
  glow.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-1.5, -1.5, 3, 3);
  ctx.globalCompositeOperation = 'source-over';
  // Four panes of light under an iron cap.
  ctx.rotate(Math.PI / 4 + phase * 0.1);
  ctx.fillStyle = '#fff0b8';
  ctx.fillRect(-0.16, -0.16, 0.32, 0.32);
  ctx.strokeStyle = '#8a5526';
  ctx.lineWidth = 0.022;
  ctx.strokeRect(-0.16, -0.16, 0.32, 0.32);
  ctx.beginPath();
  ctx.moveTo(-0.16, -0.16); ctx.lineTo(0.16, 0.16); ctx.moveTo(0.16, -0.16); ctx.lineTo(-0.16, 0.16);
  ctx.stroke();
  ctx.fillStyle = '#7a4a22';
  ctx.fillRect(-0.045, -0.045, 0.09, 0.09);
  ctx.restore();
}

/** A pine from above: rings of boughs, each with its load of snow. */
function paintPine(seed) {
  const size = 260;
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const random = createRandom(seed);
  ctx.translate(size / 2, size / 2);
  for (let ring = 0; ring < 6; ring++) {
    const outer = (size / 2 - 4) * (1 - ring * 0.155);
    const boughs = 13 - ring;
    for (const [colour, reach, drop] of [['rgba(8,14,34,.55)', 1, 5], ['#1c3a3f', 1, 0], ['#bccbe6', 0.8, -2]]) {
      ctx.fillStyle = colour;
      for (let i = 0; i < boughs; i++) {
        const angle = (i / boughs) * Math.PI * 2 + ring * 0.7 + random.range(-0.05, 0.05);
        ctx.save();
        ctx.translate(0, drop);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, -outer * 0.16);
        ctx.quadraticCurveTo(outer * 0.7, -outer * 0.2 * reach, outer * reach, 0);
        ctx.quadraticCurveTo(outer * 0.7, outer * 0.2 * reach, 0, outer * 0.16);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  ctx.fillStyle = '#eef4ff';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

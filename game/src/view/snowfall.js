import { createRandom } from '../rules/random.js';
import { HEIGHT, WIDTH } from './layout.js';

/** Slow flakes between the watcher and the lake, and puffs of frost thrown up by brushes and hits. */
export class Snowfall {
  constructor() {
    const random = createRandom(9);
    this.random = random;
    this.flakes = Array.from({ length: 70 }, () => ({
      x: random.range(0, WIDTH), y: random.range(0, HEIGHT), size: random.range(1, 2.6), drift: random.range(0, 6),
    }));
    this.frost = [];
    this.knocks = [];
  }

  /** Frost thrown from a place on the ice, in metres. */
  puff(x, y, count, force) {
    for (let i = 0; i < count && this.frost.length < 260; i++) {
      const angle = this.random.range(0, Math.PI * 2);
      const speed = this.random.range(0.2, 1) * force;
      this.frost.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, size: this.random.range(0.01, 0.026) });
    }
  }

  /** The flash where granite met granite. */
  knock(x, y, force) { this.knocks.push({ x, y, force: Math.min(1, force), life: 1 }); }

  update(seconds, wind = 1) {
    for (const knock of this.knocks) knock.life -= seconds * 2.6;
    this.knocks = this.knocks.filter((knock) => knock.life > 0);
    for (const flake of this.flakes) {
      flake.drift += seconds;
      flake.y = (flake.y + seconds * (14 + flake.size * 11)) % HEIGHT;
      flake.x = (flake.x + seconds * (9 * wind + Math.sin(flake.drift) * 8) + WIDTH) % WIDTH;
    }
    for (const bit of this.frost) {
      bit.x += bit.vx * seconds;
      bit.y += bit.vy * seconds;
      bit.vx *= 1 - seconds * 3;
      bit.vy *= 1 - seconds * 3;
      bit.life -= seconds * 1.7;
    }
    this.frost = this.frost.filter((bit) => bit.life > 0);
  }

  /** Drawn in metres. */
  drawFrost(ctx) {
    for (const bit of this.frost) {
      ctx.fillStyle = `rgba(255,255,255,${bit.life * 0.9})`;
      ctx.beginPath();
      ctx.arc(bit.x, bit.y, bit.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Drawn in metres, over the stones. */
  drawKnocks(ctx) {
    for (const { x, y, force, life } of this.knocks) {
      const reach = (0.16 + (1 - life) * 0.5) * (0.5 + force);
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = Math.min(1, life * 1.3);
      const flash = ctx.createRadialGradient(0, 0, 0, 0, 0, reach * 1.3);
      flash.addColorStop(0, 'rgba(255,255,240,.95)');
      flash.addColorStop(0.4, 'rgba(255,214,120,.5)');
      flash.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = flash;
      ctx.fillRect(-reach * 1.3, -reach * 1.3, reach * 2.6, reach * 2.6);
      ctx.strokeStyle = '#fffdf0';
      ctx.lineCap = 'round';
      ctx.lineWidth = 0.045;
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 + x * 7;
        const far = reach * (i % 2 ? 1 : 1.5);
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * far * 0.55, Math.sin(angle) * far * 0.55);
        ctx.lineTo(Math.cos(angle) * far, Math.sin(angle) * far);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawFlakes(ctx) {
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    for (const { x, y, size } of this.flakes) {
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

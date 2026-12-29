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

  /** The glow under a hit, in metres; the stones are drawn on top of it. */
  drawKnockGlow(ctx) {
    for (const { x, y, force, life } of this.knocks) {
      const reach = (0.45 + (1 - life) * 0.5) * (0.5 + force);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, reach);
      glow.addColorStop(0, `rgba(255,255,244,${life})`);
      glow.addColorStop(0.35, `rgba(255,226,150,${life * 0.75})`);
      glow.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    }
  }

  /** Splinters of light where granite met granite, in metres and over the stones. */
  drawKnocks(ctx) {
    ctx.fillStyle = '#fffdf0';
    for (const { x, y, force, life } of this.knocks) {
      const reach = (0.2 + (1 - life) * 0.6) * (0.5 + force);
      ctx.globalAlpha = Math.min(1, life * 1.4);
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2 + x * 7;
        const far = reach * (i % 2 ? 1.15 : 1.75);
        const across = 0.03 * life;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        ctx.beginPath();
        ctx.moveTo(x + cos * far * 0.5, y + sin * far * 0.5);
        ctx.lineTo(x + cos * far * 0.7 - sin * across, y + sin * far * 0.7 + cos * across);
        ctx.lineTo(x + cos * far, y + sin * far);
        ctx.lineTo(x + cos * far * 0.7 + sin * across, y + sin * far * 0.7 - cos * across);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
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

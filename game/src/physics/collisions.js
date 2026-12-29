import { STONE_RADIUS } from '../rules/sheet.js';

const BOUNCE = 0.86;
const RIM_FRICTION = 0.09;
const DIAMETER = STONE_RADIUS * 2;

/** Finds every pair of touching stones and knocks them apart. Granite never overlaps granite. */
export function collideStones(stones, onHit) {
  for (let pass = 0; pass < 3; pass++) {
    let touched = false;
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i];
        const b = stones[j];
        if (a.out || b.out) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const gap = dx * dx + dy * dy;
        if (gap >= DIAMETER * DIAMETER || gap === 0) continue;
        touched = true;
        knockApart(a, b, dx, dy, Math.sqrt(gap), onHit);
      }
    }
    if (!touched) return;
  }
}

function knockApart(a, b, dx, dy, distance, onHit) {
  rewindToContact(a, b, dx, dy);
  const nx = (b.x - a.x) / DIAMETER;
  const ny = (b.y - a.y) / DIAMETER;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing > 0) exchangeMomentum(a, b, nx, ny, closing);
  separate(a, b);
  a.touched = b.touched = true;
  if (onHit && closing > 0.02) onHit({ x: a.x + nx * STONE_RADIUS, y: a.y + ny * STONE_RADIUS, speed: closing, a, b });
}

/** Steps the pair back along their closing path to the instant the rims first touched. */
function rewindToContact(a, b, dx, dy) {
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const speed2 = rvx * rvx + rvy * rvy;
  if (speed2 < 1e-9) return;
  const half = dx * rvx + dy * rvy;
  const c = dx * dx + dy * dy - DIAMETER * DIAMETER;
  const root = half * half - speed2 * c;
  if (root < 0) return;
  const back = (half + Math.sqrt(root)) / speed2;
  if (back < 0 || back > 0.05) return;
  a.x -= a.vx * back; a.y -= a.vy * back;
  b.x -= b.vx * back; b.y -= b.vy * back;
}

function exchangeMomentum(a, b, nx, ny, closing) {
  const push = ((1 + BOUNCE) / 2) * closing;
  a.vx -= push * nx; a.vy -= push * ny;
  b.vx += push * nx; b.vy += push * ny;
  // The rims rub: a little of the slide turns into spin, and a little spin into sideways motion.
  const tx = -ny;
  const ty = nx;
  const rub = (a.vx - b.vx) * tx + (a.vy - b.vy) * ty + (a.spin + b.spin) * STONE_RADIUS;
  const grip = Math.max(-RIM_FRICTION * push, Math.min(RIM_FRICTION * push, rub / 6));
  a.vx -= grip * tx; a.vy -= grip * ty;
  b.vx += grip * tx; b.vy += grip * ty;
  const twist = (2 * grip) / STONE_RADIUS;
  a.spin -= twist;
  b.spin -= twist;
}

function separate(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy) || 1;
  const overlap = DIAMETER - distance;
  if (overlap <= 0) return;
  const push = overlap / 2 + 1e-6;
  a.x -= (dx / distance) * push; a.y -= (dy / distance) * push;
  b.x += (dx / distance) * push; b.y += (dy / distance) * push;
}

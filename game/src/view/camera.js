import { FAR_HOG, HACK } from '../rules/sheet.js';
import { forecastPath } from '../physics/forecast.js';
import { isMoving, speedOf } from '../physics/stone.js';
import { isCelebrating } from './hud.js';
import { CLOSE, WIDTH } from './layout.js';

export const HOUSE_CAMERA = -2.55;
const HACK_CAMERA = HACK + 4.6;
const LEAD = 4.75;
const HIT_ZOOM = 1.62;
const HARD_ENOUGH = 0.85;

const overTheIce = (x) => ({ x, y: 0, zoom: 1, centreY: CLOSE.centreY, tray: 1 });

/**
 * Follows the stone down the ice, leans in when granite is about to meet granite, and steps back
 * for the handshake. `tray` is 1 while the long view and the slates are up, 0 when they are away.
 */
export class Camera {
  constructor() {
    Object.assign(this, overTheIce(HOUSE_CAMERA));
    this.shake = 0;
    this.blink = 0;
    this.impact = null;
  }

  get metre() { return CLOSE.pixelsPerMetre * this.zoom; }

  target(game) {
    if (isCelebrating(game)) return { x: 0, y: 0, zoom: 1, centreY: 372, tray: 0 };
    if (this.impact) {
      const { x, y } = game.delivered.touched ? game.delivered : this.impact;
      return { x: (this.impact.x + x) / 2 + 0.35, y: (this.impact.y + y) * 0.72, zoom: HIT_ZOOM, centreY: 420, tray: 0 };
    }
    if (game.phase === 'slide') return overTheIce(HACK_CAMERA);
    if (game.phase === 'run') return overTheIce(Math.max(HACK_CAMERA, Math.min(HOUSE_CAMERA, game.delivered.x + LEAD)));
    return overTheIce(HOUSE_CAMERA);
  }

  /** Sees a hard hit coming a moment before it happens, and stays with it until the stones slow. */
  watchForImpact(game) {
    if (game.phase !== 'run') {
      if (game.phase !== 'settle' || game.phaseTime > 0.5) this.impact = null;
      return;
    }
    const stone = game.delivered;
    if (this.impact || stone.touched || stone.inHand || stone.x < FAR_HOG + 0.6 || speedOf(stone) < HARD_ENOUGH) return;
    const others = game.match.stones.filter((other) => other !== stone && !other.out && !isMoving(other));
    const { hit, stop } = forecastPath(stone, game.ice, { others, sample: 1e9 });
    if (hit !== null && Math.hypot(stop.vx, stop.vy) > HARD_ENOUGH) this.impact = { x: hit.x, y: hit.y };
  }

  update(game, seconds) {
    this.watchForImpact(game);
    const target = this.target(game);
    if (Math.abs(target.x - this.x) > 12) { Object.assign(this, target); this.blink = 1; }
    const follow = Math.min(1, seconds * 7);
    const lean = Math.min(1, seconds * 4.5);
    this.x += (target.x - this.x) * (this.impact ? lean : follow);
    for (const part of ['y', 'zoom', 'centreY', 'tray']) this[part] += (target[part] - this[part]) * lean;
    this.shake = Math.max(0, this.shake - seconds * 3.2);
    this.blink = Math.max(0, this.blink - seconds * 4);
  }

  toScreenX(x) { return WIDTH / 2 + (x - this.x) * this.metre; }
  toScreenY(y) { return this.centreY + (y - this.y) * this.metre; }
  toIceX(px) { return this.x + (px - WIDTH / 2) / this.metre; }
  toIceY(py) { return this.y + (py - this.centreY) / this.metre; }
  /** The ice at the top left corner of the design canvas. */
  get top() { return this.toIceY(0); }
  get left() { return this.toIceX(0); }
  /** How far the tray along the bottom has slid out of sight, in design units. */
  get trayDrop() { return (1 - this.tray) * 150; }
}

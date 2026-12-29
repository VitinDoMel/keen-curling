import { HACK } from '../rules/sheet.js';
import { CLOSE, WIDTH } from './layout.js';

export const HOUSE_CAMERA = -2.55;
const HACK_CAMERA = HACK + 4.6;
const LEAD = 4.75;

/** Follows the stone down the ice in the close view, and comes to rest over the house. */
export class Camera {
  constructor() {
    this.x = HOUSE_CAMERA;
    this.shake = 0;
    this.blink = 0;
  }

  /** The place on the ice the camera would like to look at in this phase. */
  static target(game) {
    if (game.phase === 'slide') return HACK_CAMERA;
    if (game.phase === 'run') {
      return Math.max(HACK_CAMERA, Math.min(HOUSE_CAMERA, game.delivered.x + LEAD));
    }
    return HOUSE_CAMERA;
  }

  update(game, seconds) {
    const target = Camera.target(game);
    if (Math.abs(target - this.x) > 12) { this.x = target; this.blink = 1; }
    this.x += (target - this.x) * Math.min(1, seconds * 7);
    this.shake = Math.max(0, this.shake - seconds * 3.2);
    this.blink = Math.max(0, this.blink - seconds * 4);
  }

  toScreenX(x) { return WIDTH / 2 + (x - this.x) * CLOSE.pixelsPerMetre; }
  toScreenY(y) { return CLOSE.centreY + y * CLOSE.pixelsPerMetre; }
  toIceX(px) { return this.x + (px - WIDTH / 2) / CLOSE.pixelsPerMetre; }
  toIceY(py) { return (py - CLOSE.centreY) / CLOSE.pixelsPerMetre; }
  /** World y at the top edge of the design canvas. */
  get top() { return -CLOSE.centreY / CLOSE.pixelsPerMetre; }
  get left() { return this.x - WIDTH / 2 / CLOSE.pixelsPerMetre; }
}

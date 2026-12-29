/** From full drawing to light: the top canvas in window pixels, the ice as a share of that. */
export const DETAILS = [
  { pixels: 2, ice: 1, flakes: true },
  { pixels: 1, ice: 0.7, flakes: true },
  { pixels: 0.8, ice: 0.55, flakes: false },
];

const WATCHED = 90;
const SLOW_FRAME = 21;
const TOO_MANY_SLOW = 0.4;
const A_PAUSE = 250;

/**
 * Watches how long frames really take. When too many come late the drawing gets lighter, one step
 * at a time, and stays there: ice that keeps changing its mind looks worse than plain ice.
 */
export class Pace {
  constructor() {
    this.step = 0;
    this.frames = 0;
    this.slow = 0;
  }

  /** Tells it how long the last frame took; true when the drawing should change. */
  note(milliseconds) {
    if (milliseconds > A_PAUSE) return false;
    this.frames++;
    if (milliseconds > SLOW_FRAME) this.slow++;
    if (this.frames < WATCHED) return false;
    const late = this.slow / this.frames > TOO_MANY_SLOW;
    this.frames = 0;
    this.slow = 0;
    if (!late || this.step === DETAILS.length - 1) return false;
    this.step++;
    return true;
  }
}

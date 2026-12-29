import { burnShortStone } from '../physics/forecast.js';
import { speedOf } from '../physics/stone.js';
import { STEP, stepStones } from '../physics/stoneMotion.js';
import { BRUSH_LEAD } from './sweeping.js';

const TRACK_LAG = 0.22;

/**
 * Runs the real stones on the real ice in fixed steps, and lets the ice remember all of it: the
 * band under every stone, and the wider band the brushes scrub in front of the delivered one.
 */
export class IceRun {
  constructor(match, ice) {
    this.match = match;
    this.ice = ice;
    this.delivered = null;
    this.pending = 0;
    this.listeners = { hit: null };
  }

  start(stone) {
    this.delivered = stone;
    this.pending = 0;
  }

  /** Can the brushes still help? Only a live stone nobody has touched yet, short of the tee. */
  canSweep() {
    const stone = this.delivered;
    return stone !== null && !stone.inHand && !stone.out && !stone.touched && speedOf(stone) > 0 && stone.x < 0;
  }

  /** Advances by some ice time. Returns true while anything is still moving. */
  advance(iceSeconds, effort) {
    this.pending += iceSeconds;
    let moving = true;
    while (this.pending >= STEP && moving) {
      this.pending -= STEP;
      moving = this.step(this.canSweep() ? effort : 0);
    }
    if (!moving) burnShortStone(this.delivered);
    return moving;
  }

  step(effort) {
    return stepStones(this.match.stones, this.ice, STEP, {
      sweep: effort > 0 ? { stone: this.delivered, effort } : null,
      onTravel: (stone, travelled, sweeping) => this.remember(stone, travelled, sweeping),
      onHit: this.listeners.hit,
    });
  }

  remember(stone, travelled, sweeping) {
    const speed = speedOf(stone);
    if (speed === 0) return;
    // Polished just behind the running band, so a stone never rides on its own track.
    this.ice.polishUnderStone(stone.x - (stone.vx / speed) * TRACK_LAG, stone.y - (stone.vy / speed) * TRACK_LAG, travelled);
    if (sweeping === 0) return;
    const x = stone.x + (stone.vx / speed) * BRUSH_LEAD;
    const y = stone.y + (stone.vy / speed) * BRUSH_LEAD;
    this.ice.polishWithBrush(x, y, travelled * sweeping);
  }
}

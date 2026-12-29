import { HACK, NEAR_HOG } from '../rules/sheet.js';
import { speedForReach } from '../physics/delivery.js';

const PUSH_OFF = 0.35;
const SWING = 1.5;
/** The moment the hand is exactly on the called weight. */
export const PERFECT_MOMENT = PUSH_OFF + SWING / 2;
export const LAST_MOMENT = PUSH_OFF + SWING;
const CLEAN = 0.075;
const WEIGHT_MISS = 5;
const SWAY = 0.27;
const SWAY_PERIOD = 0.95;

/**
 * The slide out of the hack. While the thrower holds on, the weight in the hand climbs from
 * light to heavy and the line sways from side to side; letting go keeps whatever they are now.
 */
export class Slide {
  constructor(shot, handSway, random) {
    this.shot = shot;
    this.handSway = handSway;
    this.steadyMoment = PERFECT_MOMENT + random.range(-0.12, 0.12);
    this.time = 0;
  }

  /** -1 far too light, 0 on the weight, +1 far too heavy. */
  get weightError() {
    return Math.max(-1, Math.min(1, (this.time - PERFECT_MOMENT) / (SWING / 2)));
  }

  /** How far the line has swung off the broom, in metres at the far tee. */
  get lineError() {
    const swing = Math.sin(((this.time - this.steadyMoment) / SWAY_PERIOD) * Math.PI * 2);
    return swing * SWAY * this.handSway;
  }

  get isClean() { return Math.abs(this.weightError) <= CLEAN; }
  get mustLetGo() { return this.time >= LAST_MOMENT; }

  /** Carries the stone along with the thrower, gathering speed out of the hack. */
  carry(stone, seconds, iceRate) {
    this.time += seconds;
    const top = Math.min(4.7, speedForReach(this.shot.reach) * iceRate);
    const speed = top * Math.min(1, this.time / 0.7) ** 1.5;
    stone.x = Math.min(NEAR_HOG - 0.3, stone.x + speed * seconds);
    stone.y = ((this.shot.broom + this.lineError * 0.3) * (stone.x - HACK)) / -HACK;
  }

  /** The shot as it leaves the hand right now. */
  thrownShot() {
    const miss = this.isClean ? 0 : this.weightError - Math.sign(this.weightError) * CLEAN;
    const heavier = 1 + Math.max(0, this.shot.reach) * 0.05;
    return {
      ...this.shot,
      reach: this.shot.reach + miss * WEIGHT_MISS * heavier * (0.6 + 0.4 * this.handSway),
      broom: this.shot.broom + this.lineError,
    };
  }
}

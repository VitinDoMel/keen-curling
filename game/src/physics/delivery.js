import { HACK, NEAR_HOG } from '../rules/sheet.js';
import { DRAG } from './stoneMotion.js';

const SPIN = 0.6;

/** The two handles. An in-turn turns clockwise and curls down the screen, an out-turn curls up. */
export const IN_TURN = 1;
export const OUT_TURN = -1;

/**
 * Weights by the sport's names. `reach` is where the stone would stop on fresh ice, in metres
 * past the tee, which is how skips talk about weight.
 */
export const WEIGHTS = [
  { name: 'Guard', reach: -3.6, note: 'stops short of the house' },
  { name: 'Draw', reach: 0, note: 'stops on the tee' },
  { name: 'Hack', reach: 3.7, note: 'just enough to nudge' },
  { name: 'Board', reach: 7.5, note: 'a soft takeout' },
  { name: 'Takeout', reach: 15, note: 'clears a stone' },
  { name: 'Peel', reach: 27, note: 'clears everything' },
];
export const LIGHTEST = -5.6;
export const HEAVIEST = 30;

const SHORT_OF_THE_RINGS = -2.05;

/** The name a skip would call for this reach. */
export function weightName(reach) {
  if (reach > SHORT_OF_THE_RINGS && reach < 1.9) return 'Draw';
  let best = WEIGHTS[0];
  for (const weight of WEIGHTS) {
    if (Math.abs(weight.reach - reach) < Math.abs(best.reach - reach)) best = weight;
  }
  return best.name;
}

/** Speed at the near hog line that runs a stone out at `reach` on fresh ice. */
export const speedForReach = (reach) => Math.sqrt(2 * DRAG * Math.max(1, reach - NEAR_HOG));

/** Aims a stone from the hack at the broom (a y on the far tee line) and lets it go. */
export function release(stone, { broom, reach, turn }) {
  const angle = Math.atan2(broom, -HACK);
  const speed = speedForReach(reach);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.y = Math.tan(angle) * (stone.x - HACK);
  stone.spin = turn * SPIN;
  return stone;
}

import { BACK_LINE, HALF_WIDTH, NEAR_HOG, SHEET_END, STONE_RADIUS } from '../rules/sheet.js';
import { collideStones } from './collisions.js';
import { isMoving } from './stone.js';

export const STEP = 1 / 120;

/** Fresh pebble slows a stone by this much: a draw takes about 14 s from hog line to hog line. */
export const DRAG = 0.0797;
const CURL = 0.0096;
const CURL_SOFTENING = 0.42;
const FULL_SPIN = 0.6;

/** What glass-smooth ice takes away from drag and from curl. */
export const KEEN_RUN = 0.115;
export const KEEN_STRAIGHT = 0.62;
/** What a hard sweep takes away while the brushes are on the ice in front of the stone. */
const SWEEP_RUN = 0.115;
const SWEEP_STRAIGHT = 0.5;

/** Drag and curl for a stone here and now: the ice decides, and the brushes help. */
const dragOn = (keen, sweepEffort) => DRAG * (1 - KEEN_RUN * keen) * (1 - SWEEP_RUN * sweepEffort);
const curlOn = (keen, sweepEffort) => CURL * (1 - KEEN_STRAIGHT * keen) * (1 - SWEEP_STRAIGHT * sweepEffort);

/** Moves one stone by one step: drag along its path, curl across it, stronger as it slows. */
export function slideStone(stone, ice, dt, sweepEffort = 0) {
  const speed = Math.sqrt(stone.vx * stone.vx + stone.vy * stone.vy);
  if (speed === 0) return 0;
  stone.angle += stone.spin * dt;
  if (stone.inHand) {
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    if (stone.x >= NEAR_HOG) stone.inHand = false;
    return speed * dt;
  }
  const keen = ice.keenUnderStone(stone.x, stone.y);
  const slowed = speed - dragOn(keen, sweepEffort) * dt;
  if (slowed <= 0) {
    stone.vx = stone.vy = stone.spin = 0;
    return 0;
  }
  const bite = Math.max(-1, Math.min(1, stone.spin / FULL_SPIN));
  const turn = (bite * curlOn(keen, sweepEffort) * dt) / (speed + CURL_SOFTENING * 0.1);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  stone.vx = (ux * cos - uy * sin) * slowed;
  stone.vy = (ux * sin + uy * cos) * slowed;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  return slowed * dt;
}

/** Takes a stone out of play when it touches a side board or clears the back line. */
export function judgeBounds(stone) {
  if (stone.out) return;
  if (Math.abs(stone.y) + STONE_RADIUS > HALF_WIDTH) { stone.out = true; stone.lostTo = 'side'; }
  else if (stone.x - STONE_RADIUS > BACK_LINE) { stone.out = true; stone.lostTo = 'back'; }
}

function stopAtTheSnow(stone) {
  const pastSide = Math.abs(stone.y) > HALF_WIDTH + 0.12;
  const pastEnd = stone.x > SHEET_END - 0.1;
  if (pastSide || pastEnd) stone.vx = stone.vy = stone.spin = 0;
}

/**
 * Advances every stone by one fixed step. `sweep` is { stone, effort } or null; `onTravel` hears
 * how far each stone slid (that is how the ice remembers) and `onHit` hears each collision.
 */
export function stepStones(stones, ice, dt, { sweep = null, onTravel = null, onHit = null } = {}) {
  let moving = false;
  for (const stone of stones) {
    if (!isMoving(stone)) continue;
    const effort = sweep !== null && sweep.stone === stone ? sweep.effort : 0;
    const travelled = slideStone(stone, ice, dt, effort);
    if (onTravel !== null && travelled > 0 && !stone.out) onTravel(stone, travelled, effort);
    judgeBounds(stone);
    if (stone.out) stopAtTheSnow(stone);
    moving ||= isMoving(stone);
  }
  if (moving) collideStones(stones, onHit);
  return moving;
}

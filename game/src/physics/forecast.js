import { FAR_HOG, HACK, NEAR_HOG, STONE_RADIUS } from '../rules/sheet.js';
import { sweptAhead } from './iceMemory.js';
import { release } from './delivery.js';
import { cloneStone, createStone } from './stone.js';
import { slideStone, stepStones } from './stoneMotion.js';

const COARSE = 1 / 30;
const FINE = 1 / 60;
const LONGEST = 45;

/** A stone just let go at the near hog line with this shot. */
export function stoneOnShot(shot, team = 0) {
  const stone = createStone(-1, team);
  stone.x = NEAR_HOG;
  release(stone, shot);
  stone.inHand = false;
  return stone;
}

/**
 * Runs one stone alone down the ice as it is now. Stops at rest, off the sheet, or at the first
 * of `others` it would touch. Returns the path, where it ends, and what it hits.
 */
export function forecastPath(start, lake, { others = [], sweepEffort = 0, sample = 6 } = {}) {
  const stone = cloneStone(start);
  const ice = sweptAhead(lake, sweepEffort);
  const path = [{ x: stone.x, y: stone.y }];
  const reach2 = (STONE_RADIUS * 2) ** 2;
  let hit = null;
  for (let time = 0, n = 0; time < LONGEST && hit === null; time += COARSE, n++) {
    if (slideStone(stone, ice, COARSE, sweepEffort) === 0) break;
    if (n % sample === 0) path.push({ x: stone.x, y: stone.y });
    if (Math.abs(stone.y) > 2.5 || stone.x > 4.8) break;
    if (stone.x < FAR_HOG - 1) continue;
    for (const other of others) {
      if ((other.x - stone.x) ** 2 + (other.y - stone.y) ** 2 < reach2) { hit = other; break; }
    }
  }
  path.push({ x: stone.x, y: stone.y });
  return { path, stop: { x: stone.x, y: stone.y, vx: stone.vx, vy: stone.vy }, hit };
}

/** Plays a whole shot out among the stones in play and returns the position it leaves. */
export function forecastPosition(shot, team, stones, ice) {
  const thrown = stoneOnShot(shot, team);
  const position = [...stones.map(cloneStone), thrown];
  for (let time = 0; time < LONGEST; time += FINE) {
    if (!stepStones(position, ice, FINE)) break;
  }
  burnShortStone(thrown);
  return { thrown, position };
}

/** A stone that never cleared the far hog line and touched nothing is taken off. */
export function burnShortStone(stone) {
  if (!stone.out && !stone.touched && stone.x - STONE_RADIUS <= FAR_HOG) {
    stone.out = true;
    stone.lostTo = 'hog';
  }
}

/** Finds the broom and weight that stop a stone on a spot, on the ice as this skip reads it. */
export function solveDraw(target, turn, ice, sweepEffort = 0) {
  const shot = { turn, broom: target.y - turn * 1.5, reach: target.x };
  for (let i = 0; i < 6; i++) {
    const { stop } = forecastPath(stoneOnShot(shot), ice, { sweepEffort, sample: 1e9 });
    shot.reach += target.x - stop.x;
    shot.broom += (target.y - stop.y) * (-HACK / (target.x - HACK));
    if (Math.hypot(target.x - stop.x, target.y - stop.y) < 0.015) break;
  }
  return shot;
}

/** Finds the broom that brings a stone of this weight through a point. */
export function solveThrough(target, turn, reach, ice) {
  const shot = { turn, reach, broom: target.y - turn * 0.5 };
  for (let i = 0; i < 5; i++) {
    const y = heightOnArrival(stoneOnShot(shot), target.x, ice);
    if (y === null) return null;
    const miss = target.y - y;
    shot.broom += miss * (-HACK / (target.x - HACK));
    if (Math.abs(miss) < 0.004) break;
  }
  return shot;
}

/** Where across the sheet a stone is when it gets to x, or null if it never does. */
export function heightOnArrival(start, x, lake, sweepEffort = 0) {
  const stone = cloneStone(start);
  const ice = sweptAhead(lake, sweepEffort);
  for (let time = 0; time < LONGEST; time += COARSE) {
    const { x: beforeX, y: beforeY } = stone;
    if (slideStone(stone, ice, COARSE, sweepEffort) === 0) return null;
    if (stone.x >= x) return beforeY + ((stone.y - beforeY) * (x - beforeX)) / (stone.x - beforeX);
  }
  return null;
}

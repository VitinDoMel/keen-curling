import { HACK } from '../rules/sheet.js';

/** A stone in the hack: at rest, in hand, waiting for its delivery. */
export function createStone(id, team) {
  return { id, team, x: HACK, y: 0, vx: 0, vy: 0, spin: 0, angle: 0, inHand: true, out: false, touched: false, lostTo: null };
}

export const cloneStone = (stone) => ({ ...stone });
export const speedOf = (stone) => Math.hypot(stone.vx, stone.vy);
export const isMoving = (stone) => stone.vx !== 0 || stone.vy !== 0;

/** Puts stones back where a photograph of the ice says they lay. */
export function restoreStones(photograph) {
  return photograph.map(({ id, team, x, y, angle }) => ({
    ...createStone(id, team), x, y, angle, inHand: false, touched: true,
  }));
}

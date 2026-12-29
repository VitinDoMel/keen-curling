import { isInGuardZone } from './sheet.js';

/** Remembers where every stone lay before a delivery, so an illegal one can be undone. */
export function photographStones(stones) {
  return stones.map((stone) => ({
    id: stone.id,
    team: stone.team,
    x: stone.x,
    y: stone.y,
    angle: stone.angle,
    guard: isInGuardZone(stone),
  }));
}

/** Early in an end, a delivery may move the other team's guards but never knock one out of play. */
export function removedProtectedGuard(before, stones, throwingTeam) {
  return before.some(
    (was) =>
      was.guard &&
      was.team !== throwingTeam &&
      !stones.some((stone) => stone.id === was.id && !stone.out),
  );
}

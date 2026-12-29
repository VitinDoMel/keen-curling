import { distanceToTee, isInHouse } from './sheet.js';

/**
 * Counts an end: the team with the stone nearest the tee scores one point for each of its
 * stones closer than the other team's best. Returns the counting stones, nearest first.
 */
export function countEnd(stones) {
  const inHouse = stones
    .filter((stone) => !stone.out && isInHouse(stone))
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));
  if (inHouse.length === 0) return { team: null, points: 0, counting: [] };
  const team = inHouse[0].team;
  const firstOther = inHouse.findIndex((stone) => stone.team !== team);
  const counting = firstOther === -1 ? inHouse : inHouse.slice(0, firstOther);
  return { team, points: counting.length, counting };
}

/** The end's score from one team's side: positive when that team is counting. */
export function signedCount(stones, team) {
  const { team: scoring, points } = countEnd(stones);
  return scoring === null ? 0 : scoring === team ? points : -points;
}

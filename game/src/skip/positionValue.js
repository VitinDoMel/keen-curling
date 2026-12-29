import { distanceToTee, isInGuardZone, isInHouse, STONE_RADIUS } from '../rules/sheet.js';
import { signedCount } from '../rules/scoring.js';

const HAMMER_WORTH = 0.75;

/** Chance of winning from a lead, with some ends still to come and the hammer held or not. */
export function winChance(lead, endsLeft, hammerShare) {
  if (endsLeft <= 0) return lead > 0 ? 1 : lead < 0 ? 0 : 0.3 + 0.4 * hammerShare;
  const edge = lead + HAMMER_WORTH * (hammerShare - 0.5);
  return 1 / (1 + Math.exp((-1.5 * edge) / Math.sqrt(endsLeft + 0.35)));
}

/** Is another stone standing in front of this one, close enough to its line to hide it? */
function isCovered(stone, stones) {
  return stones.some((other) =>
    other !== stone && !other.out && other.x < stone.x - 0.6 && Math.abs(other.y - stone.y) < STONE_RADIUS * 1.7);
}

/** Small reasons to like a position beyond the stones now counting: angles, cover, guards. */
function promise(stones, team, holdsHammer, stonesLeft) {
  const early = Math.min(1, stonesLeft / 10);
  let sum = 0;
  for (const stone of stones) {
    if (stone.out) continue;
    const sign = stone.team === team ? 1 : -1;
    if (isInHouse(stone)) {
      sum += sign * 0.3 * (1.1 - distanceToTee(stone) / 2.1);
      if (isCovered(stone, stones)) sum += sign * 0.22;
    } else if (isInGuardZone(stone)) {
      // The hammer wants the middle open; the other team wants it crowded.
      const central = Math.abs(stone.y) < 0.6;
      const helpsHammer = (central ? -0.34 : 0.26) * early;
      sum += holdsHammer ? helpsHammer : -helpsHammer;
    }
  }
  return sum;
}

/**
 * What a position is worth to `team` as a chance of winning the match. `match` supplies the
 * score and the hammer; `stonesLeft` counts the deliveries still to come this end.
 */
export function valuePosition(stones, team, match, stonesLeft) {
  const count = signedCount(stones, team);
  const holdsHammer = match.hammer === team;
  const endsLeft = Math.max(0, match.scheduledEnds - match.end);
  const lead = match.lead(team);
  if (stonesLeft === 0) {
    const hammerNext = count === 0 ? (holdsHammer ? 1 : 0) : count < 0 ? 1 : 0;
    return winChance(lead + count, endsLeft, hammerNext);
  }
  const unsettled = stonesLeft / (stonesLeft + 2.5);
  const lastWord = holdsHammer ? 0.9 : -0.9;
  const expected = count * (1 - unsettled) + lastWord * unsettled + promise(stones, team, holdsHammer, stonesLeft);
  const hammerNext = 0.5 - 0.5 * Math.tanh(expected * 1.5);
  // With nothing left after this end, a draw on points is worth an extra end, not a coin toss.
  if (endsLeft === 0) return 1 / (1 + Math.exp(-1.9 * (lead + expected)));
  return winChance(lead + expected, endsLeft, hammerNext);
}

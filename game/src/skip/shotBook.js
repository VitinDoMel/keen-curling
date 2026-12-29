import { distanceToTee, isInGuardZone, isInHouse, STONE_RADIUS } from '../rules/sheet.js';
import { IN_TURN, OUT_TURN } from '../physics/delivery.js';
import { forecastPath, solveDraw, solveThrough, stoneOnShot } from '../physics/forecast.js';

export const BOTH_TURNS = [IN_TURN, OUT_TURN];
const TOUCHING = STONE_RADIUS * 2;
export const LATE = 4;
const GAP_WEIGHTS = [-1.5, -0.4, 0.6, 7.5, 18];

/** Every shot worth a thought: where the skip would put the broom down, and why. */
export function callsWorthTrying(stones, team, holdsHammer, stonesLeft) {
  const mine = stones.filter((stone) => stone.team === team);
  const theirs = stones.filter((stone) => stone.team !== team);
  return [
    ...drawCalls(stones),
    ...freezeCalls(theirs),
    ...guardCalls(mine, holdsHammer),
    ...hitCalls(theirs),
    ...raiseCalls(mine),
    ...(stonesLeft <= LATE ? runBackCalls(stones, theirs) : []),
    // Late in an end, touching nothing can be the best shot there is.
    ...(stonesLeft <= LATE ? [-2, 2].map((y) => ({ kind: 'blank', name: 'Throw it through', x: 0, y, reach: 30 })) : []),
  ];
}

function drawCalls(stones) {
  const calls = [
    { kind: 'draw', name: 'Draw to the button', x: 0, y: 0 },
    { kind: 'draw', name: 'Draw the top of the four-foot', x: -0.62, y: 0 },
    { kind: 'draw', name: 'Draw to the wing', x: -0.35, y: 0.85 },
    { kind: 'draw', name: 'Draw to the wing', x: -0.35, y: -0.85 },
  ];
  for (const guard of stones.filter(isInGuardZone)) {
    calls.push({ kind: 'draw', name: 'Come around the guard', x: Math.max(-0.7, guard.x + 1.6), y: guard.y * 0.75 });
  }
  return calls;
}

const freezeCalls = (theirs) => theirs.filter(isInHouse).map((stone) => (
  { kind: 'draw', name: 'Freeze to the shot stone', x: stone.x - TOUCHING - 0.03, y: stone.y * 0.97 }));

function guardCalls(mine, holdsHammer) {
  const calls = holdsHammer
    ? [{ kind: 'guard', name: 'Corner guard', x: -3.2, y: 1.15 }, { kind: 'guard', name: 'Corner guard', x: -3.2, y: -1.15 }]
    : [{ kind: 'guard', name: 'Centre guard', x: -3.3, y: 0 }];
  const best = mine.filter(isInHouse).sort((a, b) => distanceToTee(a) - distanceToTee(b))[0];
  if (best) calls.push({ kind: 'guard', name: 'Guard the shot stone', x: Math.min(-2.5, best.x - 2.2), y: best.y * 0.9 });
  return calls;
}

function hitCalls(theirs) {
  const calls = [];
  for (const stone of theirs) {
    const reaches = isInHouse(stone) ? [7.5, 15] : [15, 27];
    for (const reach of reaches) {
      for (const offset of [-0.17, 0, 0.17]) {
        calls.push({
          kind: 'hit', name: offset === 0 ? 'Hit and stay' : 'Hit and roll', reach,
          x: stone.x - Math.sqrt(TOUCHING ** 2 - offset ** 2), y: stone.y + offset,
        });
      }
    }
  }
  return calls;
}

const raiseCalls = (mine) => mine.filter((stone) => stone.x < -0.8).map((stone) => (
  { kind: 'hit', name: 'Raise our own stone', reach: 3.2 - stone.x * 0.6, x: stone.x - TOUCHING, y: stone.y * 0.93 }));

/** Drives a stone standing in front back into the one that counts for them. */
function runBackCalls(stones, theirs) {
  const target = theirs.filter(isInHouse).sort((a, b) => distanceToTee(a) - distanceToTee(b))[0];
  if (!target) return [];
  const calls = [];
  for (const front of stones) {
    const ahead = target.x - front.x;
    const across = target.y - front.y;
    if (front === target || ahead < 0.6 || Math.abs(across) > ahead * 0.45) continue;
    const far = Math.hypot(ahead, across);
    for (const reach of [15, 24]) {
      calls.push({ kind: 'hit', name: 'Run the guard back', reach, x: front.x - (ahead / far) * TOUCHING, y: front.y - (across / far) * TOUCHING });
    }
  }
  return calls;
}

/** With the front crowded, stops asking where the stone should go and asks where it can. */
export function* sweepForGaps(stones, ice) {
  for (const turn of BOTH_TURNS) {
    for (const reach of GAP_WEIGHTS) {
      for (let broom = -1.95; broom <= 1.96; broom += 0.15) {
        const shot = { turn, reach, broom };
        const { hit, stop } = forecastPath(stoneOnShot(shot), ice, { others: stones, sample: 1e9 });
        const call = hit
          ? { kind: 'hit', name: 'Take what is open', x: stop.x, y: stop.y, reach }
          : { kind: 'draw', name: 'Find the gap', x: stop.x, y: stop.y };
        yield { ...shot, call };
      }
    }
  }
}

/** Turns a call into broom, weight and turn, on the ice as this skip reads it. */
export function planShot(call, turn, ice) {
  const shot = call.kind === 'draw' || call.kind === 'guard'
    ? solveDraw(call, turn, ice)
    : solveThrough(call, turn, call.reach, ice);
  if (shot === null || Math.abs(shot.broom) > 2.1) return null;
  return { ...shot, call };
}

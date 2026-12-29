import { distanceToTee, isInGuardZone, isInHouse, STONE_RADIUS } from '../rules/sheet.js';
import { IN_TURN, OUT_TURN } from '../physics/delivery.js';
import { solveDraw, solveThrough } from '../physics/forecast.js';

const TOUCHING = STONE_RADIUS * 2;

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
    ...(holdsHammer && stonesLeft === 1 ? [{ kind: 'blank', name: 'Throw it through', x: 0, y: 2.0, reach: 30 }] : []),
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

/** Turns a call into broom, weight and turn, on the ice as this skip reads it. */
export function planShot(call, turn, ice) {
  const shot = call.kind === 'draw' || call.kind === 'guard'
    ? solveDraw(call, turn, ice)
    : solveThrough(call, turn, call.reach, ice);
  if (shot === null || Math.abs(shot.broom) > 2.1) return null;
  return { ...shot, call };
}

export const BOTH_TURNS = [IN_TURN, OUT_TURN];

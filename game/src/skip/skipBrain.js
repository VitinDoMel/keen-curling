import { FRESH_ICE } from '../physics/iceMemory.js';
import { forecastPosition } from '../physics/forecast.js';
import { photographStones, removedProtectedGuard } from '../rules/freeGuardZone.js';
import { createRandom } from '../rules/random.js';
import { countEnd } from '../rules/scoring.js';
import { STONE_RADIUS } from '../rules/sheet.js';
import { valuePosition } from './positionValue.js';
import { BOTH_TURNS, callsWorthTrying, LATE, planShot, sweepForGaps } from './shotBook.js';

const SHORTLIST = 9;
const TRUST_IN_REPLY = 0.6;
const CROWDED = 4;

/**
 * Chooses a shot. A generator, so the thinking can be spread over frames: it yields while it
 * works and returns { broom, reach, turn, call, value }. Every shot is played out on the ice as
 * it is now (or on fresh ice, for a skip who does not read it), then the best few are rehearsed
 * with the rink's own shakes of the hand.
 */
export function* chooseShot({ match, ice, opponent, level, random }) {
  const team = match.throwingTeam;
  const believed = opponent.readsIce ? ice : FRESH_ICE;
  const stones = match.stones.filter((stone) => !stone.out);
  const left = match.stonesLeft - 1;
  const judge = (shot) => judgeShot(shot, { match, team, stones, ice: believed, left });

  const plans = [];
  for (const call of callsWorthTrying(stones, team, match.hammer === team, match.stonesLeft)) {
    for (const turn of BOTH_TURNS) {
      const plan = planShot(call, turn, believed);
      if (plan) plans.push({ ...plan, value: judge(plan) + styleBonus(call, opponent.style, left) });
      yield;
    }
  }
  if (level.looksAhead && match.stonesLeft <= LATE && stones.length >= CROWDED) {
    for (const plan of sweepForGaps(stones, believed)) {
      plans.push({ ...plan, value: judge(plan) + styleBonus(plan.call, opponent.style, left) });
      yield;
    }
  }
  plans.sort((a, b) => b.value - a.value);

  const shortlist = pickShortlist(plans);
  // Every plan is rehearsed with the same slips of the hand, so luck does not pick between them.
  const slips = Math.floor(random.next() * 1e9);
  for (const plan of shortlist) {
    // With no answer to fear, the time goes into how the shot fails, not how it looks on paper.
    const rehearsals = left === 0 ? level.rehearsals * 5 : level.rehearsals;
    const onPaper = left === 0 ? 0 : 1;
    let sum = plan.value * onPaper;
    const hand = createRandom(slips);
    for (let i = 0; i < rehearsals; i++) {
      sum += judge(shakeHands(plan, level, hand)) + styleBonus(plan.call, opponent.style, left);
      yield;
    }
    plan.value = sum / (rehearsals + onPaper);
    plan.value += random.gauss(level.misjudges);
    if (left === 0 || !level.looksAhead) continue;
    const { position } = forecastPosition(plan, team, stones, believed);
    const reply = yield* bestReply(position.filter((stone) => !stone.out), { match, team, ice: believed, left, level });
    plan.value += (1 - reply - plan.value) * TRUST_IN_REPLY + styleBonus(plan.call, opponent.style, left);
    yield;
  }
  shortlist.sort((a, b) => b.value - a.value);
  return shortlist[0];
}

/** The best plans, but never more than two of a kind, so a guard gets a hearing beside the hits. */
function pickShortlist(plans) {
  const seen = new Map();
  const shortlist = [];
  for (const plan of plans) {
    const count = seen.get(plan.call.name) ?? 0;
    if (count >= 2) continue;
    seen.set(plan.call.name, count + 1);
    shortlist.push(plan);
    if (shortlist.length === SHORTLIST) break;
  }
  return shortlist;
}

/** "And what do they do then?" The other team's best answer, thrown by an honest, unsteady hand. */
function* bestReply(stones, { match, team, ice, left, level }) {
  const them = 1 - team;
  const guardsProtected = match.thrown + 1 < match.protectedDeliveries;
  const before = photographStones(stones);
  const best = countEnd(stones);
  const calls = [{ kind: 'draw', x: 0, y: 0 }];
  if (best.team === team) {
    for (const stone of best.counting.slice(0, 2)) {
      for (const reach of [7.5, 15]) calls.push({ kind: 'hit', reach, x: stone.x - STONE_RADIUS * 2, y: stone.y });
    }
  }
  let top = valuePosition(stones, them, match, left - 1);
  for (const call of calls) {
    for (const turn of BOTH_TURNS) {
      const plan = planShot(call, turn, ice);
      if (plan === null) continue;
      let sum = 0;
      for (const side of [-1, 0, 1]) {
        const shot = { ...plan, broom: plan.broom + side * level.lineSpread, reach: plan.reach + side * turn * level.weightSpread };
        const { position } = forecastPosition(shot, them, stones, ice);
        const illegal = guardsProtected && removedProtectedGuard(before, position, them);
        sum += illegal ? 0 : valuePosition(position.filter((stone) => !stone.out), them, match, left - 1);
        yield;
      }
      top = Math.max(top, sum / 3);
    }
  }
  return top;
}

function judgeShot(shot, { match, team, stones, ice, left }) {
  const before = photographStones(stones);
  const { position } = forecastPosition(shot, team, stones, ice);
  if (match.guardsProtected && removedProtectedGuard(before, position, team)) return 0;
  return valuePosition(position.filter((stone) => !stone.out), team, match, left);
}

/** Style tips close calls early in an end; the last stones are played for the score. */
function styleBonus(call, style, stonesLeft) {
  const taste = style[call.kind] ?? 0;
  return taste * Math.min(1, stonesLeft / 6);
}

/** The shot as it really leaves the hand. */
export function shakeHands(shot, level, random) {
  const heavier = 1 + Math.max(0, shot.reach) * 0.05;
  return {
    ...shot,
    reach: shot.reach + random.gauss(level.weightSpread * heavier),
    broom: shot.broom + random.gauss(level.lineSpread),
  };
}

/** Runs the whole thought at once, for tests and for replays. */
export function chooseShotNow(situation) {
  const thinking = chooseShot(situation);
  let step = thinking.next();
  while (!step.done) step = thinking.next();
  return step.value;
}

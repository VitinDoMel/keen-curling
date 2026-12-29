import { BLUE, RED } from '../rules/match.js';
import { LAST_STONES } from './lastStones.js';
import { replayDeliveries } from './replay.js';
import { TurnFlow } from './turnFlow.js';

const DAY = 24 * 60 * 60 * 1000;
const STRIDE = 7;

/** The player's own calendar day, as 2026-12-29. */
export function dayName(date = new Date()) {
  const two = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** Everybody gets the same stone on the same day, and no stone comes back before all have gone. */
export function lastStoneFor(day) {
  const number = Math.round(Date.parse(day) / DAY);
  return LAST_STONES[(((number * STRIDE) % LAST_STONES.length) + LAST_STONES.length) % LAST_STONES.length];
}

const COUNTS = ['none', 'one', 'two', 'three', 'four', 'five', 'six'];

/** What the last stone has to do, given the points that win the match. */
export function goalFor(need) {
  if (need <= 0) return 'Give up nothing and you win.';
  return `Score ${COUNTS[need]}${need < 6 ? ' or more' : ''} to win.`;
}

/**
 * One stone, the last of a real match: fifteen have been thrown, the ice is worn by every one of
 * them, and only the right count wins. It can be tried again, but the first try is the one that
 * goes in the book.
 */
export class LastStoneFlow extends TurnFlow {
  constructor(options, listen) {
    const evening = lastStoneFor(options.day);
    super({ ...options, players: 1, ends: evening.scores.length + 1, stonesPerTeam: 8, hammer: RED, opponent: evening.skip, level: 'club' }, listen);
    this.evening = evening;
    this.isChallenge = true;
  }

  get heading() { return 'THE LAST STONE'; }

  begin() {
    const { match } = this;
    match.endScores = this.evening.scores.map((score) => [...score]);
    match.end = match.endScores.length + 1;
    const { hit } = this.run.listeners;
    this.run.listeners.hit = null;
    replayDeliveries(this.evening.deliveries, this);
    this.run.listeners.hit = hit;
    this.run.start(null);
    for (const crew of this.crews) crew.breath = 1;
    this.need = 1 - match.lead(RED);
    this.goal = goalFor(this.need);
    this.nextStone();
    return this;
  }

  /** No extra end here: a tie is a miss. */
  updateCount() {
    if (this.phaseTime < 2.6) return;
    this.made = this.match.lead(RED) > 0;
    this.match.winner = this.made ? RED : BLUE;
    this.enter('over');
    this.listen('over', { winner: this.match.winner, made: this.made });
  }
}

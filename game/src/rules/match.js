import { countEnd } from './scoring.js';
import { photographStones, removedProtectedGuard } from './freeGuardZone.js';
import { createStone, restoreStones } from '../physics/stone.js';

export const RED = 0;
export const BLUE = 1;
export const otherTeam = (team) => 1 - team;

/** One curling match: whose stone it is, what lies in play, who holds the hammer, and the score. */
export class Match {
  constructor({ ends = 4, stonesPerTeam = 8, hammer = BLUE } = {}) {
    this.scheduledEnds = ends;
    this.stonesPerTeam = stonesPerTeam;
    this.protectedDeliveries = stonesPerTeam >= 8 ? 5 : 3;
    this.end = 1;
    this.hammer = hammer;
    this.thrown = 0;
    this.stones = [];
    this.endScores = [];
    this.winner = null;
    this.nextId = 1;
  }

  get stonesInEnd() { return this.stonesPerTeam * 2; }
  get stonesLeft() { return this.stonesInEnd - this.thrown; }
  get isEndOver() { return this.thrown >= this.stonesInEnd; }
  get isLastStone() { return this.stonesLeft === 1; }
  get isExtraEnd() { return this.end > this.scheduledEnds; }
  get isLastEnd() { return this.end >= this.scheduledEnds; }
  get guardsProtected() { return this.thrown < this.protectedDeliveries; }

  /** The team without the hammer leads, then the teams alternate, so the hammer throws last. */
  get throwingTeam() {
    return this.thrown % 2 === 0 ? otherTeam(this.hammer) : this.hammer;
  }

  stonesLeftFor(team) {
    const leads = team !== this.hammer;
    return this.stonesPerTeam - Math.floor((this.thrown + (leads ? 1 : 0)) / 2);
  }

  total(team) {
    return this.endScores.reduce((sum, score) => sum + score[team], 0);
  }

  lead(team) { return this.total(team) - this.total(otherTeam(team)); }

  /** Puts the next stone in the throwing team's hand and remembers the ice before it. */
  beginDelivery() {
    this.beforeDelivery = photographStones(this.stones);
    const stone = createStone(this.nextId++, this.throwingTeam);
    this.stones.push(stone);
    return stone;
  }

  /** Rules on a delivery once every stone has stopped. Returns 'fair' or 'guard-violation'. */
  completeDelivery() {
    const team = this.throwingTeam;
    let ruling = 'fair';
    if (this.guardsProtected && removedProtectedGuard(this.beforeDelivery, this.stones, team)) {
      this.stones = restoreStones(this.beforeDelivery);
      ruling = 'guard-violation';
    } else {
      this.stones = this.stones.filter((stone) => !stone.out);
    }
    this.thrown++;
    return ruling;
  }

  /** Scores the end, passes the hammer to the team scored against, and says if the match is won. */
  completeEnd() {
    const count = countEnd(this.stones);
    const score = [0, 0];
    if (count.team !== null) {
      score[count.team] = count.points;
      this.hammer = otherTeam(count.team);
    }
    this.endScores.push(score);
    const lead = this.lead(RED);
    if (this.isLastEnd && lead !== 0) this.winner = lead > 0 ? RED : BLUE;
    return count;
  }

  beginNextEnd() {
    this.end++;
    this.thrown = 0;
    this.stones = [];
  }

  concede(team) { this.winner = otherTeam(team); }
}

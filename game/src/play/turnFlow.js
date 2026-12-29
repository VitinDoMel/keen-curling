import { HALF_WIDTH, SHEET_END, SHEET_START } from '../rules/sheet.js';
import { Match, RED, otherTeam } from '../rules/match.js';
import { createRandom } from '../rules/random.js';
import { countEnd } from '../rules/scoring.js';
import { HEAVIEST, IN_TURN, LIGHTEST, OUT_TURN, release, weightName, WEIGHTS } from '../physics/delivery.js';
import { forecastPath, stoneOnShot } from '../physics/forecast.js';
import { IceMemory } from '../physics/iceMemory.js';
import { speedOf } from '../physics/stone.js';
import { chooseShot, shakeHands } from '../skip/skipBrain.js';
import { shouldSweep } from '../skip/sweepCaller.js';
import { findLevel, findOpponent } from '../skip/opponents.js';
import { IceRun } from './iceRun.js';
import { PERFECT_MOMENT, Slide } from './slide.js';
import { SweepCrew } from './sweeping.js';

/** Ice seconds per real second: nobody at a screen wants to wait a true half minute per stone. */
const ICE_RATE = 2.2;
const THINKING_BUDGET_MS = 7;
const A_MERE_TAP = 0.3;

function defaultNames(players, opponent) {
  if (players === 1) return ['You', opponent.name];
  return players === 2 ? ['Red', 'Blue'] : ['Lanternmere', opponent.club];
}

/**
 * One game from first stone to handshake, as a small state machine:
 * aim or think, slide, run, settle, and after the last stone of an end, count and repebble.
 */
export class TurnFlow {
  constructor(options, listen = () => {}) {
    this.options = {
      ends: 4, stonesPerTeam: 8, level: 'club', opponent: 'ines', players: 1, hammer: 1,
      seed: 1, showRead: true, ...options,
    };
    this.random = createRandom(this.options.seed);
    this.level = findLevel(this.options.level);
    this.opponent = findOpponent(this.options.opponent);
    this.match = new Match(this.options);
    this.ice = new IceMemory();
    this.run = new IceRun(this.match, this.ice);
    this.run.listeners.hit = (hit) => this.hearHit(hit);
    this.crews = [new SweepCrew(), new SweepCrew()];
    this.listen = listen;
    // Each rink keeps its own broom and weight from one stone to the next.
    this.aims = [{ broom: 0, reach: 0, turn: IN_TURN }, { broom: 0, reach: 0, turn: IN_TURN }];
    this.aim = this.aims[RED];
    this.time = 0;
    this.slowMotion = 0;
    this.teamNames = this.options.teamNames ?? defaultNames(this.options.players, this.opponent);
    this.phase = 'waiting';
    this.phaseTime = 0;
  }

  begin() { this.nextStone(); return this; }

  get team() { return this.match.isEndOver ? this.lastTeam : this.match.throwingTeam; }
  get heading() {
    return this.match.isExtraEnd ? 'EXTRA END' : `END ${this.match.end} OF ${this.match.scheduledEnds}`;
  }
  get crew() { return this.crews[this.team]; }
  get isHumanTurn() { return this.options.players === 2 || (this.options.players === 1 && this.team === RED); }
  get delivered() { return this.run.delivered; }

  enter(phase) {
    this.phase = phase;
    this.phaseTime = 0;
    this.listen('phase', { phase });
  }

  // ---- Aiming -------------------------------------------------------------------------------

  setBroom(y) {
    if (this.phase !== 'aim') return;
    this.aim.broom = Math.max(-HALF_WIDTH + 0.1, Math.min(HALF_WIDTH - 0.1, y));
  }

  changeReach(metres) {
    if (this.phase !== 'aim') return;
    this.aim.reach = Math.max(LIGHTEST, Math.min(HEAVIEST, this.aim.reach + metres));
  }

  callWeight(index) {
    if (this.phase === 'aim' && WEIGHTS[index]) {
      this.aim.reach = WEIGHTS[index].reach;
      this.listen('tick');
    }
  }

  flipTurn() {
    if (this.phase !== 'aim') return;
    this.aim.turn = this.aim.turn === IN_TURN ? OUT_TURN : IN_TURN;
    this.listen('tick');
  }

  /** Where the called shot would go on the ice as it lies, up to the first stone it meets. */
  readShot(shot = this.aim) {
    return forecastPath(stoneOnShot(shot, this.team), this.ice, { others: this.match.stones });
  }

  // ---- Delivering ---------------------------------------------------------------------------

  startSlide(shot = this.aim, sway = this.level.handSway) {
    this.shot = { ...shot };
    this.slide = new Slide(this.shot, sway, this.random);
    this.crew.restBetweenStones();
    this.run.start(this.match.beginDelivery());
    this.callName = shot.call?.name ?? weightName(shot.reach);
    this.enter('slide');
  }

  letGo() {
    if (this.phase !== 'slide') return;
    if (this.isHumanTurn && this.slide.time < A_MERE_TAP) { this.stepBack(); return; }
    const thrown = this.isHumanTurn ? this.slide.thrownShot() : this.slide.shot;
    this.thrownShot = thrown;
    this.cleanRelease = this.slide.isClean && Math.abs(this.slide.lineError) < 0.06;
    release(this.delivered, thrown);
    this.enter('run');
    this.listen('release', { clean: this.isHumanTurn && this.cleanRelease });
  }

  /** A tap is not a delivery: the thrower settles back into the hack and aims again. */
  stepBack() {
    this.match.stones.pop();
    this.run.start(null);
    this.enter('aim');
  }

  hearHit(hit) {
    if (hit.speed > 0.5) this.slowMotion = 0.6;
    this.listen('hit', hit);
  }

  // ---- The other rink -----------------------------------------------------------------------

  startThinking() {
    this.thinking = chooseShot({
      match: this.match, ice: this.ice, opponent: this.opponent, level: this.level, random: this.random,
    });
    this.plan = null;
  }

  think() {
    const until = performance.now() + THINKING_BUDGET_MS;
    while (this.plan === null && performance.now() < until) {
      const step = this.thinking.next();
      if (step.done) {
        this.plan = step.value;
        this.phaseTime = Math.max(this.phaseTime, 0.4);
        this.listen('call', { plan: this.plan });
      }
    }
    if (this.plan === null) return;
    const { broom, reach, turn } = this.plan;
    this.aim.broom += (broom - this.aim.broom) * 0.12;
    this.aim.reach = reach;
    this.aim.turn = turn;
    if (this.phaseTime > 1.9) this.startSlide(shakeHands(this.plan, this.level, this.random), 0);
  }

  otherRinkSweeps() {
    if (!this.run.canSweep()) return false;
    if (this.phaseTime >= (this.nextLook ?? 0)) {
      this.nextLook = this.phaseTime + 0.25;
      const reads = this.random.next() < this.level.sweepsWell;
      this.hurry = reads && shouldSweep(this.delivered, this.plan.call, this.ice);
    }
    return this.hurry;
  }

  // ---- The clock ----------------------------------------------------------------------------

  /** Advances by real seconds. `hands` says what the player holds down: { sweep, hurryUp }. */
  update(seconds, hands = {}) {
    this.time += seconds;
    this.phaseTime += seconds;
    const step = { aim: null, think: this.think, slide: this.updateSlide, run: this.updateRun,
      waiting: null, settle: this.updateSettle, count: this.updateCount, repebble: this.updateRepebble, over: null }[this.phase];
    step?.call(this, seconds, hands);
  }

  updateSlide(seconds) {
    this.slide.carry(this.delivered, seconds, ICE_RATE);
    const otherLetsGo = !this.isHumanTurn && this.slide.time >= PERFECT_MOMENT;
    if (otherLetsGo || this.slide.mustLetGo) this.letGo();
  }

  updateRun(seconds, hands) {
    const wantsSweep = this.isHumanTurn ? Boolean(hands.sweep) : this.otherRinkSweeps();
    this.crew.update(wantsSweep && this.run.canSweep(), seconds);
    this.slowMotion = Math.max(0, this.slowMotion - seconds);
    if (this.run.advance(seconds * this.iceRate(hands), this.crew.effort)) return;
    this.crew.effort = 0;
    this.lastTeam = this.match.throwingTeam;
    this.nextLook = 0;
    this.hurry = false;
    this.ruling = this.match.completeDelivery();
    this.standing = countEnd(this.match.stones);
    this.enter('settle');
    this.listen('settle', { ruling: this.ruling, standing: this.standing });
  }

  iceRate(hands) {
    if (hands.hurryUp) return ICE_RATE * 3.2;
    if (this.slowMotion > 0) return ICE_RATE * 0.45;
    const stone = this.delivered;
    const crawling = speedOf(stone) < 0.3 && !this.match.isEndOver ? 1.25 : 1;
    return ICE_RATE * crawling * (this.isHumanTurn ? 1 : 1.35);
  }

  updateSettle() {
    if (this.phaseTime < (this.ruling === 'fair' ? 0.9 : 2.4)) return;
    if (!this.match.isEndOver) { this.nextStone(); return; }
    this.hammerBefore = this.match.hammer;
    this.count = this.match.completeEnd();
    this.enter('count');
    this.listen('count', { count: this.count });
  }

  updateCount() {
    if (this.phaseTime < 3.6) return;
    if (this.match.winner !== null) {
      this.enter('over');
      this.listen('over', { winner: this.match.winner });
    } else {
      this.match.beginNextEnd();
      this.enter('repebble');
    }
  }

  /** Between ends the keeper walks the sheet with the sprinkler, and the ice forgets. */
  updateRepebble() {
    this.keeperX = SHEET_START + (SHEET_END - SHEET_START) * Math.min(1, this.phaseTime / 2.6);
    this.ice.repebbleBehind(this.keeperX);
    if (this.phaseTime < 2.7) return;
    this.ice.repebble();
    this.nextStone();
  }

  nextStone() {
    this.crews[otherTeam(this.match.throwingTeam)].effort = 0;
    this.aim = this.aims[this.match.throwingTeam];
    if (this.isHumanTurn) { this.enter('aim'); return; }
    this.enter('think');
    this.startThinking();
  }

  concede() {
    this.match.concede(this.options.players === 2 ? this.team : RED);
    this.enter('over');
    this.listen('over', { winner: this.match.winner, conceded: true });
  }
}

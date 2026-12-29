import { distanceToTee, isInHouse } from '../rules/sheet.js';
import { BLUE } from '../rules/match.js';
import { IN_TURN } from '../physics/delivery.js';
import { forecastPath, stoneOnShot } from '../physics/forecast.js';
import { restoreStones } from '../physics/stone.js';
import { TurnFlow } from './turnFlow.js';

const WORN_LANE = { broom: -1.05, reach: 0.2, turn: IN_TURN };

/** Runs a few unseen stones down one lane, so the lesson starts on ice with a past. */
function wearLane(ice, shot, stones) {
  for (let i = 0; i < stones; i++) {
    const { path } = forecastPath(stoneOnShot(shot), ice, { sample: 1 });
    for (let p = 1; p < path.length; p++) ice.polishUnderStone(path[p].x, path[p].y, path[p].x - path[p - 1].x);
  }
}

export const LESSONS = [
  {
    title: 'Draw',
    text: 'Move the mouse to set the broom. The stone curls, so aim beside the tee. Hold click or Space to slide, and let go on the green.',
    goal: 'Stop a stone in the rings.',
    aim: { broom: -0.9, reach: 0, turn: IN_TURN },
    passed: ({ delivered }) => !delivered.out && isInHouse(delivered),
  },
  {
    title: 'Sweep',
    text: 'This one is called too light. Once it runs, hold click or Space again: brushes carry a stone farther and hold its line straight.',
    goal: 'Sweep it into the rings.',
    aim: { broom: -0.9, reach: -3.3, turn: IN_TURN },
    fixedWeight: true,
    passed: ({ delivered }) => !delivered.out && isInHouse(delivered),
  },
  {
    title: 'Take out',
    text: 'Blue sits on the tee. Press 5 or roll the wheel for takeout weight. A heavy stone curls less, so aim closer to it.',
    goal: 'Knock the blue stone out.',
    aim: { broom: -0.5, reach: 0, turn: IN_TURN },
    stones: [{ team: BLUE, x: -0.1, y: 0.05 }],
    passed: ({ match }) => match.stones.every((stone) => stone.team !== BLUE),
  },
  {
    title: 'Read the ice',
    text: 'Five stones have been down this gold line. Keen ice runs farther and curls less. Press I to read it, then call less weight or take fresh ice.',
    goal: 'Stop within a metre of the tee.',
    aim: { ...WORN_LANE },
    prepare: (ice) => wearLane(ice, WORN_LANE, 5),
    passed: ({ delivered }) => !delivered.out && distanceToTee(delivered) <= 1,
  },
];

/** Lessons and free practice: the same ice and stones as a match, without the score. */
export class DrillFlow extends TurnFlow {
  constructor(options, listen) {
    super({ ...options, players: 2, stonesPerTeam: 8, hammer: BLUE, teamNames: ['You', options.lessons ? 'The other rink' : 'Also you'] }, listen);
    this.lessonIndex = options.lessons ? 0 : -1;
  }

  get lesson() { return LESSONS[this.lessonIndex] ?? null; }
  get heading() { return this.lesson ? `LESSON ${this.lessonIndex + 1} OF ${LESSONS.length}` : 'PRACTICE'; }

  begin() { this.setUp(); return this; }

  setUp() {
    const { lesson } = this;
    this.ice.repebble();
    this.match.thrown = 0;
    this.match.stones = [];
    if (lesson) {
      this.match.stones = restoreStones((lesson.stones ?? []).map((stone, i) => ({ id: 100 + i, angle: 0.6, ...stone })));
      lesson.prepare?.(this.ice);
      this.aim = { ...lesson.aim };
    }
    for (const crew of this.crews) crew.breath = 1;
    this.enter('aim');
  }

  changeReach(metres) { if (!this.lesson?.fixedWeight) super.changeReach(metres); }
  callWeight(index) { if (!this.lesson?.fixedWeight) super.callWeight(index); }

  updateSettle() {
    if (this.phaseTime < 1.1) return;
    if (!this.lesson) { this.practiseOn(); return; }
    if (this.verdict === undefined) {
      this.verdict = this.lesson.passed(this);
      this.listen('lesson', { passed: this.verdict, last: this.lessonIndex === LESSONS.length - 1 });
    }
    if (this.phaseTime < 2.9) return;
    const passed = this.verdict;
    this.verdict = undefined;
    if (passed && this.lessonIndex === LESSONS.length - 1) {
      this.enter('over');
      this.listen('learned', {});
      return;
    }
    if (passed) this.lessonIndex++;
    this.setUp();
  }

  /** Practice never ends: when the stones run out, the sheet is cleared but the ice stays worn. */
  practiseOn() {
    if (this.match.isEndOver) { this.match.thrown = 0; this.match.stones = []; }
    this.enter('aim');
  }
}

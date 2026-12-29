// Plays evenings between two skips and keeps the ends that come down to a last stone worth
// throwing: makeable, not a gift, and a loss if it is thrown away. The deliveries are kept, not
// the ice: the game throws them again. Run several with different seeds, then --write.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { IceRun } from '../game/src/play/iceRun.js';
import { replayDeliveries } from '../game/src/play/replay.js';
import { SweepCrew } from '../game/src/play/sweeping.js';
import { forecastPosition } from '../game/src/physics/forecast.js';
import { IceMemory } from '../game/src/physics/iceMemory.js';
import { Match, RED } from '../game/src/rules/match.js';
import { createRandom } from '../game/src/rules/random.js';
import { signedCount } from '../game/src/rules/scoring.js';
import { findLevel, findOpponent, OPPONENTS } from '../game/src/skip/opponents.js';
import { chooseShotNow, shakeHands } from '../game/src/skip/skipBrain.js';
import { playMatch } from './rehearse.mjs';

const FOLDER = 'tmp/lastStones';
const HOME = 'game/src/play/lastStones.js';
const round = (number) => Math.round(number * 1000) / 1000;
const club = findLevel('club');

/** Sets the evening up the way the game will, and asks how often the best call wins it. */
function weigh(evening, seed) {
  const match = new Match({ ends: evening.scores.length + 1, hammer: RED });
  match.endScores = structuredClone(evening.scores);
  match.end = evening.scores.length + 1;
  const ice = new IceMemory();
  replayDeliveries(evening.deliveries, { match, run: new IceRun(match, ice), crews: [new SweepCrew(), new SweepCrew()] });
  if (!match.isLastStone || match.throwingTeam !== RED) return null;
  const need = 1 - match.lead(RED);
  const wins = (stones) => signedCount(stones.filter((stone) => !stone.out), RED) >= need;
  if (wins(match.stones)) return { refused: 'already won' };
  const random = createRandom(seed);
  const often = (shot) => {
    let made = 0;
    for (let i = 0; i < 50; i++) made += wins(forecastPosition(shakeHands(shot, club, random), RED, match.stones, ice).position) ? 1 : 0;
    return made / 50;
  };
  const best = chooseShotNow({ match, ice, opponent: findOpponent('fen'), level: findLevel('champion'), random });
  const plain = Math.max(...[1, -1].map((turn) => often({ turn, reach: 0, broom: -turn * 1.2 })));
  return { need, chance: often(best), plain, call: best.call.name, stones: match.stones.length };
}

function search(from) {
  mkdirSync(FOLDER, { recursive: true });
  const until = Date.now() + 50000;
  const refused = {};
  const refuse = (why) => { refused[why] = (refused[why] ?? 0) + 1; };
  const random = createRandom(from);
  for (let seed = from; Date.now() < until; seed++) {
    const skips = [random.pick(OPPONENTS).id, random.pick(OPPONENTS).id];
    let deliveries = [];
    playMatch({
      seed, skips, ends: 7,
      onDelivery: ({ match, thrown, swept }) => {
        if (match.thrown === 1) deliveries = [];
        deliveries.push([round(thrown.broom), round(thrown.reach), thrown.turn, ...swept]);
      },
      onCall: ({ match, team }) => {
        if (Date.now() > until) return 'stop';
        if (match.end < 2 || match.thrown < 15) return undefined;
        const lead = match.lead(team);
        if (lead > 1 || lead < -4) { refuse('the score'); return undefined; }
        const evening = {
          skip: skips[1 - team],
          scores: match.endScores.map((score) => (team === RED ? [...score] : [score[1], score[0]])),
          deliveries,
        };
        const worth = weigh(evening, seed);
        const why = worth === null ? 'no hammer' : worth.refused ?? (worth.chance < 0.3 ? 'too hard' : worth.chance > 0.84 ? 'too easy'
          : worth.plain > worth.chance - 0.1 ? 'a plain draw does it' : worth.stones < 5 ? 'too empty' : null);
        if (why) refuse(why); else {
          console.log(seed, JSON.stringify(worth));
          writeFileSync(`${FOLDER}/${seed}-${match.end}.json`, JSON.stringify({ ...evening, worth }));
        }
        return undefined;
      },
    });
  }
  console.log(from, JSON.stringify(refused));
}

function write() {
  const evenings = readdirSync(FOLDER).sort().map((name) => JSON.parse(readFileSync(`${FOLDER}/${name}`, 'utf8')));
  const lines = evenings.map(({ worth, ...evening }) => `  ${JSON.stringify(evening)},`);
  writeFileSync(HOME, `// Real last ends, found by tools/findLastStones.mjs: who was across the ice, the score, and all
// fifteen deliveries before the last one as [broom, reach, turn, swept from, to...].
export const LAST_STONES = [
${lines.join('\n')}
];
`);
  console.log(`${evenings.length} last stones in ${HOME}`);
}

if (process.argv[2] === '--write') write(); else search(Number(process.argv[2] ?? 1));

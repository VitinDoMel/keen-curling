// Plays whole matches between two skips without a browser, for balance and for tests.
import { IceMemory } from '../game/src/physics/iceMemory.js';
import { shakeHands, chooseShotNow } from '../game/src/skip/skipBrain.js';
import { shouldSweep } from '../game/src/skip/sweepCaller.js';
import { SweepCrew } from '../game/src/play/sweeping.js';
import { playDelivery } from '../game/src/play/replay.js';
import { IceRun } from '../game/src/play/iceRun.js';
import { Match } from '../game/src/rules/match.js';
import { createRandom } from '../game/src/rules/random.js';
import { findLevel, findOpponent } from '../game/src/skip/opponents.js';

/** From a yes or no every quarter second to the times the brushes went down and came up. */
function turnsOfTheBrush(words) {
  const turns = [];
  words.forEach((down, i) => { if (Boolean(words[i - 1]) !== down) turns.push(i); });
  if (turns.length % 2) turns.push(words.length);
  return turns;
}

export function playMatch({ seed = 1, ends = 4, stonesPerTeam = 8, skips = ['ines', 'fen'], level = 'club', onCall = () => {}, onDelivery = () => {}, onEnd = () => {} } = {}) {
  const random = createRandom(seed);
  const match = new Match({ ends, stonesPerTeam, hammer: seed % 2 });
  const ice = new IceMemory();
  const run = new IceRun(match, ice);
  const levels = Array.isArray(level) ? level.map(findLevel) : [findLevel(level), findLevel(level)];
  const crews = [new SweepCrew(), new SweepCrew()];
  while (match.winner === null) {
    while (!match.isEndOver) {
      const team = match.throwingTeam;
      const shot = chooseShotNow({ match, ice, opponent: findOpponent(skips[team]), level: levels[team], random });
      if (onCall({ match, ice, shot, team, crew: crews[team] }) === 'stop') return { match, ice, shot };
      const thrown = shakeHands(shot, levels[team], random);
      const words = [];
      const { stone, ruling } = playDelivery({ match, run, crew: crews[team] }, thrown, (word, moving) => {
        words[word] = run.canSweep() && shouldSweep(moving, shot.call, ice);
        return words[word];
      });
      onDelivery({ match, ice, shot, thrown, swept: turnsOfTheBrush(words), stone, ruling, team, crew: crews[team] });
    }
    const count = match.completeEnd();
    onEnd({ match, ice, count });
    if (match.winner === null) { match.beginNextEnd(); ice.repebble(); }
  }
  return { match, ice };
}

if (process.argv[1]?.endsWith('rehearse.mjs')) {
  const skips = [process.argv[2] ?? 'ines', process.argv[3] ?? 'fen'];
  const seed = Number(process.argv[4] ?? 1);
  const started = Date.now();
  let calls = 0;
  const { match } = playMatch({
    seed, skips,
    onDelivery: ({ match: m, shot, stone, ruling, team }) => {
      calls++;
      console.log(`end ${m.end} #${String(m.thrown).padStart(2)} ${'RB'[team]} ${shot.call.name.padEnd(30)} reach ${shot.reach.toFixed(1).padStart(5)} turn ${shot.turn} -> ${stone.out ? `out(${stone.lostTo})` : `${stone.x.toFixed(2)},${stone.y.toFixed(2)}`} ${ruling === 'fair' ? '' : ruling}`);
    },
    onEnd: ({ match: m, count }) => console.log(`== end ${m.end}: ${count.team === null ? 'blank' : 'RB'[count.team] + ' ' + count.points}  total ${m.total(0)}-${m.total(1)}`),
  });
  console.log('winner', 'RB'[match.winner], `${((Date.now() - started) / calls).toFixed(0)} ms per stone`);
}

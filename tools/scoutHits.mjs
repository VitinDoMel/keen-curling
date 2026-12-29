// Looks through real matches for a double takeout, and for a last stone that wins with a big end.
import { mkdirSync, writeFileSync } from 'node:fs';
import { forecastPosition } from '../game/src/physics/forecast.js';
import { countEnd } from '../game/src/rules/scoring.js';
import { playMatch } from './rehearse.mjs';

const skips = ['ines', 'otis'];
const [from, to] = process.argv.slice(2).map(Number);
const until = Date.now() + 55000;
mkdirSync('tmp', { recursive: true });

function keep(seed, match, ice, shot, crew) {
  const pack = (layer) => Buffer.from(layer.buffer).toString('base64');
  writeFileSync(`tmp/position-${skips.join('-')}-${seed}-${match.end}-${match.thrown}.json`, JSON.stringify({
    match: { end: match.end, thrown: match.thrown, hammer: match.hammer, endScores: match.endScores, stones: match.stones, nextId: match.nextId },
    shot, team: 0, breath: crew.breath, keen: pack(ice.keen), brushed: pack(ice.brushed),
  }));
}

function bestHit(match, ice) {
  let best = null;
  const blueBefore = match.stones.filter((stone) => stone.team === 1).length;
  for (const turn of [1, -1]) for (const reach of [9, 15, 22]) for (let broom = -1.7; broom <= 1.7; broom += 0.05) {
    const { position, thrown } = forecastPosition({ turn, reach, broom }, 0, match.stones, ice);
    const left = position.filter((stone) => !stone.out);
    const gone = blueBefore - left.filter((stone) => stone.team === 1).length;
    const count = countEnd(left);
    const points = count.team === 0 ? count.points : -count.points;
    const worth = gone * 2 + points + (thrown.out ? -1 : 0);
    if (gone >= 2 && (best === null || worth > best.worth)) best = { worth, gone, points, broom, reach, turn };
  }
  return best;
}

for (let seed = from; seed <= to && Date.now() < until; seed++) {
  playMatch({
    seed, ends: 4, skips, level: 'club',
    onCall: ({ match, ice, shot, team, crew }) => {
      if (team !== 0 || match.thrown < 9 || match.end < 2 || Date.now() > until + 15000) return undefined;
      const hit = bestHit(match, ice);
      const last = match.end === 4 && match.thrown === 15;
      const wins = last && hit && match.lead(0) + hit.points > 0 && match.lead(0) <= 0;
      if (hit && (hit.worth >= 8 || (wins && hit.points >= 2))) {
        keep(seed, match, ice, shot, crew);
        console.log(JSON.stringify({ seed, end: match.end, thrown: match.thrown, score: [match.total(0), match.total(1)], inPlay: match.stones.length, wins: Boolean(wins), ...hit, broom: +hit.broom.toFixed(2) }));
      }
      return undefined;
    },
  });
}

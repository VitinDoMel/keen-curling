// Looks through real matches for last stones worth a photograph, then for the shot that shows
// what sweeping is for: swept, it slips past the guard to the tee; left alone, it does not.
import { mkdirSync, writeFileSync } from 'node:fs';
import { forecastPath } from '../game/src/physics/forecast.js';
import { release } from '../game/src/physics/delivery.js';
import { IceMemory } from '../game/src/physics/iceMemory.js';
import { cloneStone, createStone } from '../game/src/physics/stone.js';
import { IceRun } from '../game/src/play/iceRun.js';
import { SweepCrew } from '../game/src/play/sweeping.js';
import { distanceToTee, isInHouse } from '../game/src/rules/sheet.js';
import { playMatch } from './rehearse.mjs';

const PAUSE_AT = -7.3;

function copyIce(ice) {
  const copy = new IceMemory();
  copy.keen.set(ice.keen);
  copy.brushed.set(ice.brushed);
  return copy;
}

/** Throws a shot, sweeping from `from`, up to the moment of the photograph. */
function throwUntilPhoto(match, ice, shot, from) {
  const stones = match.stones.map(cloneStone);
  const stone = release(createStone(999, 0), shot);
  stones.push(stone);
  const lake = copyIce(ice);
  const run = new IceRun({ stones }, lake);
  run.start(stone);
  const crew = new SweepCrew();
  while (stone.x < PAUSE_AT) {
    crew.update(stone.x > from, 1 / 60);
    if (!run.advance(2.2 / 60, crew.effort)) return null;
  }
  const others = stones.filter((other) => other !== stone);
  return {
    breath: crew.breath,
    swept: forecastPath(stone, lake, { others, sweepEffort: 0.95 }),
    alone: forecastPath(stone, lake, { others }),
    drift: Math.abs(stone.vy / stone.vx),
  };
}

function bestStory(match, ice) {
  let best = null;
  for (const turn of [1, -1]) {
    for (let broom = -1.9; broom <= 1.9; broom += 0.1) {
      for (const reach of [-1.95, -1.6, -1.1]) {
        const seen = throwUntilPhoto(match, ice, { broom, reach, turn }, -12.5);
        if (seen === null || seen.swept.hit) continue;
        const near = Math.hypot(seen.swept.stop.x, seen.swept.stop.y);
        const apart = Math.hypot(seen.swept.stop.x - seen.alone.stop.x, seen.swept.stop.y - seen.alone.stop.y);
        const worth = 2.2 - near * 1.8 + Math.min(1.6, apart) + (seen.alone.hit ? 0.8 : 0) + seen.drift * 8;
        if (near < 0.75 && (best === null || worth > best.worth)) best = { worth, broom, reach, turn, near, apart, blocked: Boolean(seen.alone.hit), breath: seen.breath };
      }
    }
  }
  return best;
}

const [from, to] = process.argv.slice(2).map(Number);
const skips = ['ines', 'fen'];
const until = Date.now() + 55000;
mkdirSync('tmp', { recursive: true });
for (let seed = from; seed <= to && Date.now() < until; seed++) {
  playMatch({
    seed, ends: 4, skips, level: 'club',
    onCall: ({ match, ice, shot, team, crew }) => {
      if (match.end !== 4 || match.thrown !== 15) return undefined;
      const lead = match.lead(0);
      if (team === 0 && Math.abs(lead) <= 2) {
        const house = [0, 1].map((side) => match.stones.filter((stone) => stone.team === side && isInHouse(stone)).length);
        const story = bestStory(match, ice);
        const pack = (layer) => Buffer.from(layer.buffer).toString('base64');
        writeFileSync(`tmp/position-${skips.join('-')}-${seed}-4-15.json`, JSON.stringify({
          match: { end: match.end, thrown: match.thrown, hammer: match.hammer, endScores: match.endScores, stones: match.stones, nextId: match.nextId },
          shot, team, breath: crew.breath, keen: pack(ice.keen), brushed: pack(ice.brushed),
        }));
        const round = (_, value) => (typeof value === 'number' ? +value.toFixed(2) : value);
        console.log(JSON.stringify({ seed, score: [match.total(0), match.total(1)], inPlay: match.stones.length, house, nearest: Math.min(...match.stones.map(distanceToTee)), story }, round));
      }
      return 'stop';
    },
  });
}

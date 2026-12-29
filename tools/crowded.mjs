// How well does a skip choose when the house is crowded? Takes late stones from real matches,
// asks for a call, and throws it many times with that rink's own hands.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { IceMemory } from '../game/src/physics/iceMemory.js';
import { forecastPath, forecastPosition, stoneOnShot } from '../game/src/physics/forecast.js';
import { Match } from '../game/src/rules/match.js';
import { createRandom } from '../game/src/rules/random.js';
import { findLevel, findOpponent } from '../game/src/skip/opponents.js';
import { valuePosition } from '../game/src/skip/positionValue.js';
import { playMatch } from './rehearse.mjs';

const THROWS = 120;
const KEPT = 'tmp/crowded.json';
const pack = (layer) => Buffer.from(layer.buffer).toString('base64');
const unpack = (text) => new Float32Array(new Uint8Array(Buffer.from(text, 'base64')).buffer);

function collect() {
  const found = [];
  for (let seed = 500; seed < 512; seed++) {
    playMatch({
      seed, ends: 2, skips: ['ines', 'otis'],
      onCall: ({ match, ice, team }) => {
        if (match.thrown < 13 || match.stones.length < 5) return;
        const { end, scheduledEnds, stonesPerTeam, thrown, hammer, endScores, stones, nextId } = match;
        found.push({ team, match: { end, scheduledEnds, stonesPerTeam, thrown, hammer, endScores, stones, nextId }, keen: pack(ice.keen), brushed: pack(ice.brushed) });
      },
    });
  }
  mkdirSync('tmp', { recursive: true });
  writeFileSync(KEPT, JSON.stringify(found));
  return found;
}

const { chooseShotNow, shakeHands } = await import(pathToFileURL(process.argv[2] ?? 'game/src/skip/skipBrain.js'));
const positions = existsSync(KEPT) ? JSON.parse(readFileSync(KEPT, 'utf8')) : collect();
const level = findLevel(process.argv[3] ?? 'club');
let worth = 0; let idle = 0; let ownFirst = 0; let regrets = 0; let slowest = 0;
const names = {};
positions.forEach((kept, n) => {
  const match = Object.assign(new Match({ ends: 2, stonesPerTeam: 8, hammer: 0 }), structuredClone(kept.match));
  const ice = new IceMemory();
  ice.keen.set(unpack(kept.keen));
  ice.brushed.set(unpack(kept.brushed));
  const { team } = kept;
  const left = match.stonesLeft - 1;
  const stones = match.stones.filter((stone) => !stone.out);
  const started = performance.now();
  const shot = chooseShotNow({ match, ice, opponent: findOpponent('fen'), level, random: createRandom(n) });
  slowest = Math.max(slowest, performance.now() - started);
  names[shot.call.name] = (names[shot.call.name] ?? 0) + 1;
  const random = createRandom(9000 + n);
  const untouched = valuePosition(stones, team, match, left);
  let sum = 0; let clipped = 0;
  for (let i = 0; i < THROWS; i++) {
    const thrown = shakeHands(shot, level, random);
    const { position } = forecastPosition(thrown, team, stones, ice);
    const value = valuePosition(position.filter((stone) => !stone.out), team, match, left);
    sum += value / THROWS;
    const { hit } = forecastPath(stoneOnShot(thrown), ice, { others: stones, sample: 1e9 });
    if (hit?.team === team && value < untouched) clipped++;
  }
  worth += sum; idle += untouched; ownFirst += clipped / THROWS;
  if (sum < untouched - 0.01) regrets++;
});
const { length } = positions;
console.log(JSON.stringify({ positions: length, worth: +(worth / length).toFixed(4), throwingNothing: +(idle / length).toFixed(4), hurtByOwnStone: `${((ownFirst / length) * 100).toFixed(1)}%`, worseThanNothing: regrets, slowestMs: Math.round(slowest), names }));

// Takes the screenshots. Each one starts from a real match played by the game's own engine up to
// one stone; that position is put on the page's ice and the stone is thrown there.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { serveGame } from '../serve.ts';
import { openPage } from './browser.mjs';
import { playMatch } from './rehearse.mjs';

const SCENES = JSON.parse(readFileSync(process.env.KEEN_SCENES ?? new URL('./scenes.json', import.meta.url), 'utf8'));
const LIMIT = 256 * 1024;

/** Plays the match up to a stone and keeps what lies on the ice, and in the ice. */
function positionBefore({ seed, end, thrown, skips = ['ines', 'fen'] }) {
  mkdirSync('tmp', { recursive: true });
  const kept = `tmp/position-${skips.join('-')}-${seed}-${end}-${thrown}.json`;
  if (existsSync(kept)) return JSON.parse(readFileSync(kept, 'utf8'));
  let found = null;
  playMatch({
    seed, skips,
    onCall: ({ match, ice, shot, team, crew }) => {
      if (match.end !== end || match.thrown !== thrown) return undefined;
      const pack = (layer) => Buffer.from(layer.buffer).toString('base64');
      found = {
        match: { end: match.end, thrown: match.thrown, hammer: match.hammer, endScores: match.endScores, stones: match.stones, nextId: match.nextId },
        shot, team, breath: crew.breath, keen: pack(ice.keen), brushed: pack(ice.brushed),
      };
      return 'stop';
    },
  });
  if (!found) throw new Error(`Match ${seed} never got to end ${end}, stone ${thrown + 1}`);
  writeFileSync(kept, JSON.stringify(found));
  return found;
}

/** Runs inside the page: lays the position out, throws the stone, and stops at the moment. */
async function stage(position, scene) {
  const { keen } = globalThis;
  const unpack = (text) => new Float32Array(Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0)).buffer);
  // The hidden browser draws without a graphics card; the pictures still show the full drawing.
  keen.pace = { step: 0, note: () => false };
  keen.chooseDetail();
  keen.menus.close();
  keen.start({ players: 1, opponent: scene.skips?.[1] ?? 'fen', level: 'club', seed: 1 });
  const { game, view } = keen;
  Object.assign(game.match, position.match);
  game.ice.keen.set(unpack(position.keen));
  game.ice.brushed.set(unpack(position.brushed));
  game.ice.version++;
  game.nextStone();
  Object.assign(game.aim, { broom: position.shot.broom, reach: position.shot.reach, turn: position.shot.turn }, scene.aim);
  view.hud.message = null;
  view.wantsRead = Boolean(scene.read);
  const settle = (seconds) => { for (let i = 0; i < seconds * 60; i++) keen.tick(1 / 60); };
  const freeze = () => { keen.tick = () => {}; };
  if (scene.moment === 'aim') { game.enter('aim'); settle(1.2); freeze(); return 'aim'; }

  const thrown = { ...game.aim, ...scene.throw, call: position.shot.call };
  game.plan = { ...thrown };
  game.startSlide(thrown, 0);
  game.slide.steadyMoment = 1.1;
  while (game.phase === 'slide') { if (game.slide.time >= 1.1) game.letGo(); else keen.tick(1 / 60); }
  view.hud.message = null;
  const seen = () => {
    const stone = game.delivered;
    if (scene.moment === 'over') return game.phase === 'over' && game.phaseTime > 2.4;
    if (scene.moment === 'count') return game.phase === 'count' && game.phaseTime > 1;
    if (scene.moment.moving) {
      const flying = game.match.stones.filter((other) => Math.hypot(other.vx, other.vy) > 0.3).length;
      if (flying >= scene.moment.moving || keen.photoClock > 0) keen.photoClock++;
      return keen.photoClock > scene.moment.after * 60;
    }
    if (scene.moment.hits) return keen.photoHits >= scene.moment.hits && (keen.photoClock += 1) > (scene.moment.after ?? 0) * 60;
    return stone.x >= scene.moment.x || game.phase !== 'run';
  };
  keen.photoHits = 0;
  keen.photoClock = 0;
  const hear = game.run.listeners.hit;
  game.run.listeners.hit = (hit) => { keen.photoHits++; hear(hit); };
  for (let i = 0; i < 60 * 60 && !seen(); i++) {
    const x = game.delivered.x;
    keen.input.mouseDown = (scene.sweep ?? []).some(([from, to]) => x >= from && x <= to);
    keen.tick(1 / 60);
  }
  freeze();
  return `${game.phase} at ${game.delivered.x.toFixed(2)}, ${game.delivered.y.toFixed(2)} score ${game.match.total(0)}-${game.match.total(1)}`;
}

async function photograph(scene, address, folder) {
  const position = positionBefore(scene);
  const page = await openPage(address);
  try {
    await page.until('globalThis.keen?.menus.name === "title"');
    console.log(scene.name, await page.evaluate(`(${stage})(${JSON.stringify(position)}, ${JSON.stringify(scene)})`));
    await page.wait(500);
    let picture;
    for (let quality = 95; quality >= 60; quality -= 3) {
      picture = await page.shot('jpeg', quality);
      if (picture.length <= LIMIT) break;
    }
    writeFileSync(`${folder}/${scene.name}.jpg`, picture);
    if (page.errors.length) throw new Error(page.errors.join('\n'));
  } finally {
    await page.close();
  }
}

const folder = process.argv[2] ?? 'screenshots';
const wanted = process.argv.slice(3);
mkdirSync(folder, { recursive: true });
const server = await serveGame(0, process.env.KEEN_GAME && resolve(process.env.KEEN_GAME));
const address = `http://127.0.0.1:${server.address().port}/`;
await Promise.all(SCENES.filter(({ name }) => wanted.length === 0 || wanted.some((part) => name.includes(part))).map((scene) => photograph(scene, address, folder)));
server.close();
server.closeAllConnections();

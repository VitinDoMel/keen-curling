import assert from 'node:assert/strict';
import { test } from 'node:test';
import { IN_TURN, OUT_TURN, release, WEIGHTS } from '../game/src/physics/delivery.js';
import { forecastPath, solveDraw, stoneOnShot } from '../game/src/physics/forecast.js';
import { FRESH_ICE, IceMemory } from '../game/src/physics/iceMemory.js';
import { createStone, isMoving, speedOf } from '../game/src/physics/stone.js';
import { slideStone, STEP, stepStones } from '../game/src/physics/stoneMotion.js';
import { IceRun } from '../game/src/play/iceRun.js';
import { Match } from '../game/src/rules/match.js';
import { createRandom } from '../game/src/rules/random.js';
import { FAR_HOG, STONE_RADIUS } from '../game/src/rules/sheet.js';

const drawShot = { broom: 0, reach: 0, turn: IN_TURN };

function deliver(shot, { effort = 0, ice = new IceMemory(), match = new Match() } = {}) {
  const stone = release(match.beginDelivery(), shot);
  const run = new IceRun(match, ice);
  run.start(stone);
  while (run.advance(STEP * 4, effort));
  return { stone, ice, match };
}

function restingStone(id, team, x, y) {
  return { ...createStone(id, team), x, y, inHand: false };
}

test('the same delivery always ends in the same place', () => {
  const a = deliver({ broom: 0.4, reach: 1, turn: OUT_TURN }).stone;
  const b = deliver({ broom: 0.4, reach: 1, turn: OUT_TURN }).stone;
  assert.deepEqual([a.x, a.y, a.angle], [b.x, b.y, b.angle]);
});

test('draw weight takes about fourteen seconds between the hog lines and stops at the tee', () => {
  const ice = new IceMemory();
  const stone = stoneOnShot(drawShot);
  let time = 0;
  while (stone.x < FAR_HOG) { slideStone(stone, ice, STEP); time += STEP; }
  assert.ok(time > 13 && time < 15, `${time}`);
  while (slideStone(stone, ice, STEP) > 0);
  assert.ok(Math.abs(stone.x) < 0.2, `${stone.x}`);
});

test('an in-turn curls down the screen and an out-turn curls up, by the same amount', () => {
  const down = deliver(drawShot).stone;
  const up = deliver({ ...drawShot, turn: OUT_TURN }).stone;
  assert.ok(down.y > 1.2 && down.y < 2, `${down.y}`);
  assert.ok(Math.abs(down.y + up.y) < 1e-9);
});

test('most of the curl comes late, as the stone slows', () => {
  const { path } = forecastPath(stoneOnShot(drawShot), new IceMemory(), { sample: 1 });
  const middle = path.find((point) => point.x > (path[0].x + path.at(-1).x) / 2);
  assert.ok(middle.y < path.at(-1).y * 0.3);
});

test('a swept stone goes farther and straighter', () => {
  const alone = deliver({ ...drawShot, reach: -4 }).stone;
  const swept = deliver({ ...drawShot, reach: -4 }, { effort: 1 }).stone;
  assert.ok(swept.x > alone.x + 2, `${alone.x} ${swept.x}`);
  assert.ok(swept.y < alone.y);
});

test('the ice remembers: a used lane runs farther and curls less until it is pebbled again', () => {
  const ice = new IceMemory();
  const first = deliver({ ...drawShot, reach: -2 }, { ice }).stone;
  let last = first;
  for (let i = 0; i < 4; i++) last = deliver({ ...drawShot, reach: -2 }, { ice }).stone;
  assert.ok(last.x > first.x + 0.7, `${first.x} ${last.x}`);
  assert.ok(last.y < first.y - 0.05);
  ice.repebble();
  assert.equal(deliver({ ...drawShot, reach: -2 }, { ice }).stone.x, first.x);
});

test('an unswept stone stops where the forecast said it would', () => {
  for (const shot of [drawShot, { broom: 0.8, reach: -2, turn: OUT_TURN }]) {
    const { stop } = forecastPath(stoneOnShot(shot), new IceMemory());
    const { stone } = deliver(shot);
    assert.ok(Math.hypot(stone.x - stop.x, stone.y - stop.y) < 0.15, `${stone.x - stop.x} ${stone.y - stop.y}`);
  }
});

test('a swept stone stops near the forecast for sweeping', () => {
  const { stop } = forecastPath(stoneOnShot({ ...drawShot, reach: -4 }), new IceMemory(), { sweepEffort: 1 });
  const { stone } = deliver({ ...drawShot, reach: -4 }, { effort: 1 });
  assert.ok(Math.hypot(stone.x - stop.x, stone.y - stop.y) < 0.5, `${stone.x - stop.x} ${stone.y - stop.y}`);
});

test('polish does not depend on how finely a slide is cut', () => {
  const coarse = new IceMemory();
  const fine = new IceMemory();
  for (let i = 0; i < 40; i++) coarse.polishUnderStone(-10 + i * 0.02, 0, 0.02);
  for (let i = 0; i < 160; i++) fine.polishUnderStone(-10 + i * 0.005, 0, 0.005);
  assert.ok(Math.abs(coarse.keenAt(-9.6, 0) - fine.keenAt(-9.6, 0)) < 0.02);
});

test('a head-on hit passes the motion on, and never makes any', () => {
  const thrown = { ...restingStone(1, 0, -1, 0), vx: 2 };
  const target = restingStone(2, 1, 0, 0);
  const stones = [thrown, target];
  while (target.vx === 0) stepStones(stones, new IceMemory(), STEP);
  assert.ok(target.vx > 1.5 && thrown.vx < 0.3 && thrown.vx >= 0);
  assert.ok(speedOf(thrown) ** 2 + speedOf(target) ** 2 < 4);
});

test('an off-centre hit sends the stones to opposite sides', () => {
  const thrown = { ...restingStone(1, 0, -1, 0.15), vx: 2 };
  const target = restingStone(2, 1, 0, 0);
  while (target.vx === 0) stepStones([thrown, target], new IceMemory(), STEP);
  assert.ok(target.vy < 0 && thrown.vy > 0);
});

test('nothing passes through anything, at any weight, in a crowded house', () => {
  const random = createRandom(4);
  for (let round = 0; round < 40; round++) {
    const stones = [];
    for (let id = 1; id < 12; id++) {
      const stone = restingStone(id, id % 2, random.range(-4, 1.4), random.range(-1.5, 1.5));
      if (stones.every((other) => Math.hypot(other.x - stone.x, other.y - stone.y) > STONE_RADIUS * 2)) stones.push(stone);
    }
    const thrown = { ...stoneOnShot({ broom: random.range(-1, 1), reach: 27, turn: 1 }), x: -7 };
    stones.push(thrown);
    let deepest = 0;
    while (stepStones(stones, FRESH_ICE, STEP)) {
      for (const a of stones) for (const b of stones) {
        if (a.id < b.id && !a.out && !b.out) deepest = Math.max(deepest, STONE_RADIUS * 2 - Math.hypot(a.x - b.x, a.y - b.y));
      }
    }
    assert.ok(deepest < 0.012, `overlap ${deepest}`);
    assert.ok(stones.every((stone) => !isMoving(stone)));
  }
});

test('the skip can find a broom and weight for any spot, on any ice', () => {
  const ice = new IceMemory();
  for (let i = 0; i < 3; i++) deliver(drawShot, { ice });
  for (const turn of [IN_TURN, OUT_TURN]) {
    for (const target of [{ x: 0, y: 0 }, { x: -3, y: 0.9 }, { x: 0.8, y: -0.7 }]) {
      const { stop } = forecastPath(stoneOnShot(solveDraw(target, turn, ice)), ice);
      assert.ok(Math.hypot(stop.x - target.x, stop.y - target.y) < 0.12, JSON.stringify({ target, stop }));
    }
  }
});

test('heavier calls are named heavier', () => {
  assert.deepEqual(WEIGHTS.map((weight) => weight.reach), WEIGHTS.map((weight) => weight.reach).toSorted((a, b) => a - b));
});

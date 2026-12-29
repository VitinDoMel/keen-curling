import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStone } from '../game/src/physics/stone.js';
import { BLUE, Match, RED } from '../game/src/rules/match.js';
import { countEnd } from '../game/src/rules/scoring.js';

const at = (team, x, y, id = Math.random()) => ({ ...createStone(id, team), x, y, inHand: false });

test('only the nearest team scores, once for each stone inside the other team\'s best', () => {
  const count = countEnd([at(RED, 0.2, 0), at(RED, -0.6, 0.3), at(BLUE, 0, 1), at(RED, 1.5, 0)]);
  assert.equal(count.team, RED);
  assert.equal(count.points, 2);
});

test('a stone biting the outer ring counts, one clear of it does not', () => {
  assert.equal(countEnd([at(BLUE, -2.0, 0)]).points, 1);
  assert.equal(countEnd([at(BLUE, -2.05, 0)]).points, 0);
});

test('the team without the hammer leads and the hammer throws last', () => {
  const match = new Match({ hammer: BLUE });
  assert.equal(match.throwingTeam, RED);
  match.thrown = 15;
  assert.equal(match.throwingTeam, BLUE);
  assert.ok(match.isLastStone);
  assert.equal(match.stonesLeftFor(RED), 0);
  assert.equal(match.stonesLeftFor(BLUE), 1);
});

test('the hammer passes to the team scored against, and a blank end keeps it', () => {
  const match = new Match({ hammer: BLUE });
  match.completeEnd();
  assert.equal(match.hammer, BLUE);
  match.beginNextEnd();
  match.stones = [at(BLUE, 0, 0)];
  match.completeEnd();
  assert.equal(match.hammer, RED);
  assert.deepEqual(match.endScores, [[0, 0], [0, 1]]);
});

test('a tie after the last end goes to an extra end', () => {
  const match = new Match({ ends: 1 });
  match.completeEnd();
  assert.equal(match.winner, null);
  match.beginNextEnd();
  assert.ok(match.isExtraEnd);
  match.stones = [at(RED, 0, 0)];
  match.completeEnd();
  assert.equal(match.winner, RED);
});

function knockOutGuard(thrown) {
  const match = new Match({ hammer: BLUE });
  match.thrown = thrown;
  match.stones = [at(1 - match.throwingTeam, -3, 0, 50)];
  match.beginDelivery();
  match.stones[0].out = true;
  return { match, ruling: match.completeDelivery() };
}

test('a guard knocked out in the first five stones goes back, and the thrower loses the stone', () => {
  const { match, ruling } = knockOutGuard(3);
  assert.equal(ruling, 'guard-violation');
  assert.equal(match.stones.length, 1);
  assert.deepEqual([match.stones[0].x, match.stones[0].y], [-3, 0]);
  assert.equal(match.thrown, 4);
});

test('from the sixth stone guards are fair game', () => {
  const { match, ruling } = knockOutGuard(5);
  assert.equal(ruling, 'fair');
  assert.ok(match.stones.every((stone) => stone.id !== 50));
});

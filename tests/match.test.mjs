import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playMatch } from '../tools/rehearse.mjs';

test('two rinks play a whole match by the rules, and the same seed replays it', () => {
  const calls = [];
  const watch = ({ match, shot, crew }) => {
    calls.push(shot.call.kind);
    assert.ok(crew.breath >= 0 && crew.breath <= 1);
    assert.ok(match.stones.length <= 16);
    assert.ok(match.stones.every((stone) => !stone.out && Number.isFinite(stone.x)));
  };
  const first = playMatch({ seed: 5, ends: 1, onDelivery: watch });
  const again = playMatch({ seed: 5, ends: 1 });
  assert.deepEqual(first.match.endScores, again.match.endScores);
  assert.notEqual(first.match.winner, null);
  assert.ok(new Set(calls).size >= 3, `only ${[...new Set(calls)]}`);
});

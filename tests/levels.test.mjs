import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playMatch } from '../tools/rehearse.mjs';

test('champions beat friendly rinks', () => {
  let won = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { match } = playMatch({ seed, ends: 1, stonesPerTeam: 5, skips: ['fen', 'fen'], level: ['champion', 'friendly'] });
    if (match.winner === 0) won++;
  }
  assert.ok(won >= 4, `won ${won} of 6`);
});

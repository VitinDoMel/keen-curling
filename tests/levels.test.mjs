import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playMatch } from '../tools/rehearse.mjs';

test('champions beat friendly rinks', () => {
  // Single short ends are close to a coin toss, so it takes many, from both sides of the hammer.
  let won = 0;
  for (let seed = 1; seed <= 12; seed++) {
    for (const champion of [0, 1]) {
      const level = champion === 0 ? ['champion', 'friendly'] : ['friendly', 'champion'];
      const { match } = playMatch({ seed, ends: 1, stonesPerTeam: 5, skips: ['fen', 'fen'], level });
      if (match.winner === champion) won++;
    }
  }
  assert.ok(won >= 15, `won ${won} of 24`);
});

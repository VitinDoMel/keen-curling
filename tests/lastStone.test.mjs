import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayName, lastStoneFor, LastStoneFlow } from '../game/src/play/lastStone.js';
import { LAST_STONES } from '../game/src/play/lastStones.js';
import { signedCount } from '../game/src/rules/scoring.js';
import { DETAILS, Pace } from '../game/src/view/pace.js';
import { bookLine, writeInBook } from '../game/src/ui/book.js';

const EMPTY = { day: null, tries: 0, firstTry: false, made: false, streak: 0, lastMade: null };
const day = (n) => new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10);

test('every day has a stone, the same for everybody, and none repeats before all have gone', () => {
  const month = Array.from(LAST_STONES, (_, n) => lastStoneFor(day(n)));
  assert.equal(new Set(month).size, LAST_STONES.length);
  assert.equal(lastStoneFor(day(3)), lastStoneFor(day(3)));
  assert.match(dayName(new Date(2026, 11, 30, 23, 59)), /^2026-12-30$/);
});

test('each evening comes down to one stone, not yet won, on worn ice', () => {
  for (let n = 0; n < LAST_STONES.length; n++) {
    const game = new LastStoneFlow({ day: day(n) }).begin();
    assert.equal(game.phase, 'aim');
    assert.ok(game.match.isLastStone && game.isHumanTurn);
    assert.ok(signedCount(game.match.stones, 0) < game.need, `day ${n} is already won`);
    assert.ok(game.ice.keen.some((keen) => keen > 0.3));
  }
});

test('an evening is laid out exactly the same every time', () => {
  const [one, two] = [0, 1].map(() => new LastStoneFlow({ day: day(5) }).begin());
  assert.deepEqual(one.match.stones.map(({ x, y }) => [x, y]), two.match.stones.map(({ x, y }) => [x, y]));
  assert.deepEqual(one.ice.keen, two.ice.keen);
});

test('the book counts tries until the stone is made, and days in a row', () => {
  let book = writeInBook(EMPTY, day(0), true);
  assert.equal(bookLine(book, day(0)), 'Made on the first try');
  book = writeInBook(book, day(1), false);
  assert.equal(bookLine(book, day(1)), '1 try, not made yet');
  book = writeInBook(writeInBook(book, day(1), true), day(1), false);
  assert.equal(bookLine(book, day(1)), 'Made in 2 tries, 2 days running');
  assert.equal(bookLine(book, day(2)), 'Not thrown yet');
  assert.equal(writeInBook(book, day(3), true).streak, 1);
});

test('drawing gets lighter only when frames keep coming late', () => {
  const pace = new Pace();
  for (let i = 0; i < 600; i++) assert.equal(pace.note(i % 10 === 0 ? 40 : 16.7), false);
  let changes = 0;
  for (let i = 0; i < 2000; i++) if (pace.note(30)) changes++;
  assert.equal(changes, DETAILS.length - 1);
});

// Plays the real page in a hidden browser with synthetic keys or mouse, and reports what broke.
import { serveGame } from '../serve.ts';
import { openPage } from './browser.mjs';

const check = (label, passed, more = '') => {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${label} ${more}`);
  if (!passed) process.exitCode = 1;
};

const server = await serveGame(0);
const url = `http://127.0.0.1:${server.address().port}/`;

async function withPage(run) {
  const page = await openPage(url);
  try {
    await page.until('globalThis.keen?.menus.name === "title"');
    await run(page);
    check('no errors on the page', page.errors.length === 0, page.errors.join(' | '));
  } finally {
    await page.close();
  }
}

const phase = (name) => `keen.game.phase === '${name}'`;
const tap = async (page, code) => { await page.key('keyDown', code); await page.wait(50); await page.key('keyUp', code); };

async function throwWith(page, press, letGo) {
  await page.until(phase('aim'), 60000);
  await press();
  await page.until('keen.game.phase !== "slide" || keen.game.slide.time >= 1.06', 8000);
  await letGo();
  await page.until(phase('run'), 5000);
}

async function keyboardOnly() {
  await withPage(async (page) => {
    await tap(page, 'Enter');
    await page.evaluate('document.activeElement.click()');
    await page.until('keen.menus.name === "setup"');
    await page.evaluate('keen.menus.root.querySelector("button.main").click()');
    await page.until('!keen.menus.isOpen');
    await page.until(phase('aim'), 60000);
    const before = await page.evaluate('({ ...keen.game.aim })');
    await page.key('keyDown', 'ArrowUp'); await page.wait(400); await page.key('keyUp', 'ArrowUp');
    await tap(page, 'KeyQ');
    await tap(page, 'Digit1');
    const after = await page.evaluate('({ ...keen.game.aim })');
    check('keys move broom, turn and weight', after.broom < before.broom && after.turn !== before.turn && after.reach === -3.6);
    await tap(page, 'Space');
    await page.wait(150);
    check('a mere tap throws nothing', await page.evaluate('keen.game.phase === "aim" && keen.game.match.stones.filter((stone) => stone.inHand).length === 0'));
    await throwWith(page, () => page.key('keyDown', 'Space', ' '), () => page.key('keyUp', 'Space', ' '));
    await page.until('keen.game.run.canSweep()', 8000);
    await page.key('keyDown', 'Space', ' ');
    await page.wait(900);
    check('space sweeps', await page.evaluate('keen.game.crew.effort > 0.3 && keen.game.crew.breath < 1'));
    await page.key('keyUp', 'Space', ' ');
    await tap(page, 'Escape');
    check('escape pauses', await page.evaluate('keen.menus.name === "pause"'));
    const still = await page.evaluate('keen.game.delivered.x');
    await page.wait(300);
    check('nothing moves while paused', still === await page.evaluate('keen.game.delivered.x'));
    await tap(page, 'Escape');
    check('escape closes the pause', await page.evaluate('!keen.menus.isOpen'));
    await page.key('keyDown', 'KeyF', 'f');
    await page.until('keen.game.match.thrown >= 2', 60000);
    await page.key('keyUp', 'KeyF', 'f');
    check('the other rink answers', true);
  });
}

async function mouseOnly() {
  await withPage(async (page) => {
    await page.evaluate('keen.menuActions().play({ players: 1, seed: 6 })');
    await page.until(phase('aim'), 60000);
    await page.mouse('mouseMoved', 700, 300);
    await page.wait(80);
    check('the mouse moves the broom', await page.evaluate('Math.abs(keen.game.aim.broom - (300 - 357) / 105) < 0.02'));
    await page.mouse('mouseWheel', 700, 300, { deltaX: 0, deltaY: -100 });
    check('the wheel adds weight', await page.until('keen.game.aim.reach > 0', 3000).then(() => true, () => false));
    const turn = await page.evaluate('keen.game.aim.turn');
    await page.mouse('mousePressed', 700, 300, { button: 'right', clickCount: 1 });
    await page.mouse('mouseReleased', 700, 300, { button: 'right', clickCount: 1 });
    check('right click flips the turn', turn !== await page.evaluate('keen.game.aim.turn'));
    const left = { button: 'left', clickCount: 1 };
    await throwWith(page, () => page.mouse('mousePressed', 700, 300, left), () => page.mouse('mouseReleased', 700, 300, left));
    check('the thrown weight is near the call', await page.evaluate('Math.abs(keen.game.thrownShot.reach - keen.game.shot.reach) < 3'));
    await page.until('keen.game.run.canSweep()', 8000);
    await page.mouse('mousePressed', 700, 300, left);
    await page.wait(700);
    check('holding the button sweeps', await page.evaluate('keen.game.crew.effort > 0.3'));
    await page.mouse('mouseReleased', 700, 300, left);
    for (const [open, name] of [['keen.menus.open("options", { back: "title" })', 'options'], ['keen.menus.open("setup")', 'setup'], ['keen.openPause()', 'pause'], ['keen.menus.open("result", { match: keen.game.match, names: keen.game.teamNames, winner: 0 })', 'result']]) {
      await page.evaluate(open);
      await tap(page, 'Escape');
      check(`escape leaves ${name}`, await page.evaluate(`keen.menus.name !== '${name}'`));
    }
  });
}

/** Runs whole matches and all lessons through the page's own clock, as fast as it will go. */
async function wholeGames() {
  await withPage(async (page) => {
    const result = await page.evaluate(`(async () => {
      keen.menus.close();
      keen.start({ players: 0, ends: 2, opponent: 'otis', level: 'club', seed: 11 });
      const game = keen.game;
      const phases = new Set();
      for (let i = 0; i < 60 * 900 && game.phase !== 'over'; i++) { keen.tick(1 / 60); phases.add(game.phase); if (i % 600 === 0) await 0; }
      return { phase: game.phase, winner: game.match.winner, phases: [...phases] };
    })()`);
    check('a match runs to the handshake', result.winner !== null, JSON.stringify(result));
    const lessons = await page.evaluate(`(async () => {
      keen.play({ lessons: true, level: 'friendly' });
      const seen = [];
      const answers = [{}, { sweep: true }, { reach: 15, broom: -0.65 }, { reach: -1.3 }];
      for (let i = 0; i < 60 * 240 && keen.playing.lessons; i++) {
        const game = keen.game;
        const answer = answers[game.lessonIndex];
        if (game.phase === 'aim') { Object.assign(game.aim, { reach: answer.reach ?? game.aim.reach, broom: answer.broom ?? game.aim.broom }); seen[game.lessonIndex] = (seen[game.lessonIndex] ?? 0) + 1; game.startSlide(game.aim, 0); }
        if (game.phase === 'slide' && game.slide.time >= 1.1) game.letGo();
        keen.input.mouseDown = Boolean(answer.sweep) && game.phase === 'run';
        keen.tick(1 / 60);
        if (i % 300 === 0) await 0;
      }
      return { seen, learned: keen.settings.learned };
    })()`);
    check('every lesson can be passed', lessons.learned, JSON.stringify(lessons));
  });
}

/** The day's stone: a miss can be tried again on the same ice, and the book keeps the count. */
async function lastStone() {
  await withPage(async (page) => {
    const throwIt = (aim) => page.evaluate(`(async () => {
      const { game } = keen;
      Object.assign(game.aim, ${JSON.stringify(aim)});
      game.startSlide(game.aim, 0);
      for (let i = 0; i < 60 * 60 && game.phase !== 'over'; i++) { if (game.phase === 'slide' && game.slide.time >= 1.1) game.letGo(); keen.tick(1 / 60); }
      return { phase: game.phase, made: game.made };
    })()`);
    await page.evaluate('[...keen.menus.root.querySelectorAll("button")].find((button) => button.textContent.startsWith("Today")).click()');
    const laid = await page.evaluate('JSON.stringify([keen.game.phase, keen.game.match.stones.map(({ x, y }) => [x, y])])');
    check('the day opens on its last stone', laid.startsWith('["aim"'));
    const missed = await throwIt({ reach: -5.6 });
    check('a stone thrown short misses', missed.phase === 'over' && missed.made === false, JSON.stringify(missed));
    await page.until('keen.menus.name === "lastStone"');
    await page.evaluate('keen.menus.root.querySelector("button.main").click()');
    check('another try lies exactly the same', laid === await page.evaluate('JSON.stringify([keen.game.phase, keen.game.match.stones.map(({ x, y }) => [x, y])])'));
    check('the book remembers the try', await page.evaluate('JSON.parse(localStorage.getItem("keen-settings")).book.tries === 1'));
  });
}

await Promise.all([keyboardOnly(), mouseOnly(), wholeGames(), lastStone()]);
server.close();
server.closeAllConnections();

// What does a frame cost? Runs a match in a hidden browser on the machine's own graphics card, at
// two window sizes and at every level of detail, and times the clock, the drawing and the card.
import { serveGame } from '../serve.ts';
import { openPage } from './browser.mjs';

async function measure(step, frames) {
  const { keen } = globalThis;
  const { DETAILS } = await import('/src/view/pace.js');
  keen.menus.close();
  keen.start({ players: 0, opponent: 'fen', level: 'club', ends: 4, seed: 3 });
  keen.frame = () => {};
  keen.view.setDetail(DETAILS[step]);
  const { gl } = keen.view.ice;
  const { ctx } = keen.view;
  const pixel = new Uint8Array(4);
  // Reading one pixel back makes the browser wait until everything before it is really drawn.
  const settle = () => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
  for (let i = 0; i < 60 * 70; i++) { keen.tick(1 / 60); if (i % 300 === 0) await new Promise((next) => setTimeout(next)); }
  const spent = { tick: [], draw: [], card: [] };
  for (let i = 0; i < frames; i++) {
    const start = performance.now();
    keen.tick(1 / 60);
    const ticked = performance.now();
    keen.view.draw(keen.game, i / 60);
    const drawn = performance.now();
    settle();
    const done = performance.now();
    if (i >= 20) { spent.tick.push(ticked - start); spent.draw.push(drawn - ticked); spent.card.push(done - drawn); }
    if (i % 4 === 0) await new Promise(requestAnimationFrame);
  }
  const at = (list, share) => +[...list].sort((a, b) => a - b)[Math.floor(list.length * share)].toFixed(2);
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const whole = spent.tick.map((tick, i) => tick + spent.draw[i] + spent.card[i]);
  return {
    canvas: `${ctx.canvas.width}x${ctx.canvas.height}`, tick: at(spent.tick, 0.5), draw: at(spent.draw, 0.5), card: at(spent.card, 0.5),
    middle: at(whole, 0.5), worst5: at(whole, 0.95), card_name: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER).slice(0, 60),
  };
}

const flags = process.argv.includes('--software') ? [] : ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'];
const frames = flags.length ? 260 : 60;
const server = await serveGame(0);
const rows = {};
// One at a time: they share a graphics card.
for (const [width, height] of [[1280, 720], [1920, 1080]]) {
  const page = await openPage(`http://127.0.0.1:${server.address().port}/`, { width, height, flags });
  for (const step of [0, 1, 2]) {
    await page.until('globalThis.keen?.game', 10000);
    rows[`${width}x${height} detail ${step}`] = await page.evaluate(`(${measure})(${step}, ${frames})`);
    await page.send('Page.reload');
    await page.wait(400);
  }
  if (page.errors.length) console.log(page.errors.join('\n'));
  await page.close();
}
server.close();
server.closeAllConnections();
console.table(rows);

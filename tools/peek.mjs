// Quick look at the game: node tools/peek.mjs out.jpg "<js to run first>" [width] [height]
import { writeFileSync } from 'node:fs';
import { serveGame } from '../serve.ts';
import { openPage } from './browser.mjs';

const [out, script = '', width = 1280, height = 720] = process.argv.slice(2);
const server = await serveGame(0);
const page = await openPage(`http://127.0.0.1:${server.address().port}/`, { width: Number(width), height: Number(height) });
try {
  await page.until('globalThis.keen !== undefined', 8000).catch(() => {});
  if (script) console.log(await page.evaluate(script));
  await page.wait(500);
  writeFileSync(out, await page.shot('jpeg', 85));
} finally {
  if (page.errors.length) console.log('ERRORS', page.errors.slice(0, 5).join('\n'));
  await page.close();
  server.close();
  server.closeAllConnections();
}

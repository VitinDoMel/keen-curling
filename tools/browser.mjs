// Drives a hidden Chromium over the DevTools protocol: no library, never touches the real mouse.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

function findBrowser() {
  if (process.env.KEEN_BROWSER) return process.env.KEEN_BROWSER;
  const shelf = join(process.env.LOCALAPPDATA ?? join(homedir(), '.cache'), 'ms-playwright');
  if (existsSync(shelf)) {
    const shells = readdirSync(shelf).filter((name) => name.startsWith('chromium_headless_shell')).sort().reverse();
    for (const shell of shells) {
      for (const inner of readdirSync(join(shelf, shell))) {
        for (const name of ['chrome-headless-shell.exe', 'headless_shell.exe', 'headless_shell', 'chrome-headless-shell']) {
          const path = join(shelf, shell, inner, name);
          if (existsSync(path)) return path;
        }
      }
    }
  }
  return 'chrome';
}

export async function openPage(url, { width = 1280, height = 720, flags = [] } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'keen-'));
  const child = spawn(findBrowser(), [
    '--headless', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${width},${height}`,
    '--hide-scrollbars', '--mute-audio', '--enable-unsafe-swiftshader', '--no-first-run', '--autoplay-policy=no-user-gesture-required', ...flags, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const gone = new Promise((done) => child.once('exit', done));
  const endpoint = await new Promise((found, failed) => {
    let said = '';
    child.stderr.on('data', (text) => { said += text; const match = said.match(/ws:\/\/\S+/); if (match) found(match[0]); });
    child.on('error', failed);
    child.on('exit', () => failed(new Error(`The browser closed: ${said}`)));
  });
  const base = endpoint.replace('ws://', 'http://').replace(/\/devtools.*/, '');
  const target = (await (await fetch(`${base}/json`)).json()).find((entry) => entry.type === 'page');
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((open) => socket.addEventListener('open', open));

  const waiting = new Map();
  const errors = [];
  let nextId = 1;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) { waiting.get(message.id)?.(message); waiting.delete(message.id); }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '));
  });
  const send = (method, params = {}) => new Promise((done, failed) => {
    const id = nextId++;
    waiting.set(id, (reply) => (reply.error ? failed(new Error(`${method}: ${reply.error.message}`)) : done(reply.result)));
    socket.send(JSON.stringify({ id, method, params }));
  });

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const evaluate = async (expression) => {
    const reply = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text);
    return reply.result.value;
  };
  return {
    errors, wait, evaluate, send,
    async until(expression, limit = 20000) {
      for (const end = Date.now() + limit; Date.now() < end; await wait(60)) if (await evaluate(expression).catch(() => false)) return;
      throw new Error(`Timed out waiting for: ${expression}`);
    },
    async shot(format = 'png', quality) {
      const { data } = await send('Page.captureScreenshot', { format, quality });
      return Buffer.from(data, 'base64');
    },
    key: (type, code, key = code) => send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: { Space: 32, Escape: 27, Enter: 13 }[code] ?? 0 }),
    mouse: (type, x, y, more = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'none', ...more }),
    async close() {
      // The connection may drop before the reply comes, so only the exit counts.
      send('Browser.close').catch(() => {});
      await Promise.race([gone, wait(4000).then(() => child.kill())]);
      socket.close();
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}

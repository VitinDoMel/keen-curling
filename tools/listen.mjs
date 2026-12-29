// Nobody here can hear the game, so this renders its sounds to memory in a hidden browser and
// reads the waveform: peaks, loudness, clipped samples, and where in the spectrum the energy is.
import { serveGame } from '../serve.ts';
import { openPage } from './browser.mjs';

async function listen() {
  const { RinkSound } = await import('/src/sound/rinkSound.js');
  const RATE = 44100;
  const quiet = { speed: 0, sweeping: 0, stroke: 0, excitement: 0, paused: false };
  const scenes = {
    'wind on the lake': { follow: () => quiet },
    'a draw running': { follow: () => ({ ...quiet, speed: 1.6 }) },
    'a takeout running': { follow: () => ({ ...quiet, speed: 3 }) },
    'running and swept': { follow: (t) => ({ ...quiet, speed: 1.6, sweeping: 1, stroke: t * 20 }) },
    'hard hit': { at: { 0.5: (s) => s.knock(3) } },
    'soft touch': { at: { 0.5: (s) => s.knock(0.3) } },
    'three hits at once': { at: { 0.5: (s) => { s.knock(3); s.knock(2.4); s.knock(1.8); } } },
    'clean release': { at: { 0.5: (s) => s.letGo(true) } },
    'bell for three': { at: { 0.5: (s) => s.bell(3) } },
    'applause': { at: { 0.3: (s) => s.applause(1.6) } },
    'the loudest moment': {
      follow: (t) => ({ ...quiet, speed: 3, sweeping: 1, stroke: t * 20, excitement: 1.4 }),
      at: { 0.6: (s) => { s.knock(3); s.knock(3); s.knock(2.4); s.applause(1.6); s.bell(4); } },
    },
    'muted': { muted: true, at: { 0.5: (s) => { s.knock(3); s.bell(3); } } },
  };
  const db = (x) => (x > 0 ? Math.round(200 * Math.log10(x)) / 10 : -200);
  const render = async ({ follow = () => quiet, at = {}, muted = false }) => {
    const audio = new OfflineAudioContext(1, RATE * 3, RATE);
    const sound = new RinkSound({ volume: 1, muted });
    sound.open(audio);
    for (let frame = 1; frame < 176; frame++) {
      const time = frame / 60;
      audio.suspend(time).then(() => {
        sound.follow({ time, ...follow(time) });
        for (const [when, play] of Object.entries(at)) if (Math.round(when * 60) === frame) play(sound);
        audio.resume();
      });
    }
    return (await audio.startRendering()).getChannelData(0);
  };
  const report = {};
  for (const [name, scene] of Object.entries(scenes)) {
    const samples = await render(scene);
    let peak = 0; let sum = 0; let clipped = 0; let jump = 0; let bias = 0; let loudest = 0; let low = 0; let lowSum = 0;
    const from = RATE * 0.4;
    let window = 0;
    for (let i = from; i < samples.length; i++) {
      const x = samples[i];
      peak = Math.max(peak, Math.abs(x));
      if (Math.abs(x) >= 1) clipped++;
      jump = Math.max(jump, Math.abs(x - samples[i - 1]));
      sum += x * x; bias += x; window += x * x;
      low += (x - low) * 0.028;
      lowSum += low * low;
      if ((i - from) % 4410 === 4409) { loudest = Math.max(loudest, window / 4410); window = 0; }
    }
    const n = samples.length - from;
    report[name] = { peak: db(peak), average: db(Math.sqrt(sum / n)), loudestTenth: db(Math.sqrt(loudest)), clipped, jump: +jump.toFixed(2), bias: +(bias / n).toFixed(4), under200Hz: `${Math.round((lowSum / sum) * 100)}%` };
  }
  return report;
}

const server = await serveGame(0);
const page = await openPage(`http://127.0.0.1:${server.address().port}/`);
try {
  const report = await page.evaluate(`(${listen})()`);
  console.table(report);
  if (Object.values(report).some(({ clipped }) => clipped > 0)) { console.log('CLIPPED'); process.exitCode = 1; }
} finally {
  await page.close();
  server.close();
  server.closeAllConnections();
}

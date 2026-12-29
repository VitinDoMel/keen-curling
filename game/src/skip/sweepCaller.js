import { forecastPath, heightOnArrival } from '../physics/forecast.js';

const WORTH_IT = 0.06;

/** How far the stone would miss its call from here, with this much sweeping. */
function missFromHere(stone, call, ice, effort) {
  if (call.kind === 'hit') {
    const y = heightOnArrival(stone, call.x, ice, effort);
    return y === null ? 5 : Math.abs(y - call.y);
  }
  const { stop } = forecastPath(stone, ice, { sweepEffort: effort, sample: 1e9 });
  return Math.hypot(stop.x - call.x, stop.y - call.y);
}

/** "Hurry!" or "Whoa!": does sweeping bring this stone nearer to what was called? */
export function shouldSweep(stone, call, ice) {
  if (call.kind === 'blank') return false;
  return missFromHere(stone, call, ice, 0.7) < missFromHere(stone, call, ice, 0) - WORTH_IT;
}

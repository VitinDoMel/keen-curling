import { release } from '../physics/delivery.js';

const FRAME = 1 / 60;
const ICE_PER_FRAME = 2.2 / 60;
/** Sweepers are told to go or to stop four times a second. */
export const FRAMES_PER_WORD = 15;

/**
 * Plays one delivery from hand to rest without a screen. `wantsSweep(word, stone)` is asked four
 * times a second whether the brushes should be down.
 */
export function playDelivery({ match, run, crew }, shot, wantsSweep) {
  const stone = match.beginDelivery();
  release(stone, shot);
  run.start(stone);
  crew.restBetweenStones();
  let sweeping = false;
  let moving = true;
  for (let frame = 0; moving; frame++) {
    if (frame % FRAMES_PER_WORD === 0) sweeping = wantsSweep(frame / FRAMES_PER_WORD, stone);
    crew.update(sweeping, FRAME);
    moving = run.advance(ICE_PER_FRAME, crew.effort);
  }
  return { stone, ruling: match.completeDelivery() };
}

/**
 * Throws a remembered end again, stone by stone, so its ice is worn exactly as it was. Each
 * delivery is [broom, reach, turn, from, to, from, to...], the pairs saying when it was swept.
 */
export function replayDeliveries(deliveries, { match, run, crews }) {
  for (const [broom, reach, turn, ...swept] of deliveries) {
    const wantsSweep = (word) => swept.some((from, i) => i % 2 === 0 && word >= from && word < swept[i + 1]);
    playDelivery({ match, run, crew: crews[match.throwingTeam] }, { broom, reach, turn }, wantsSweep);
  }
}

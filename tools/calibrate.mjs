// Prints how stones run on fresh, worn and swept ice, to check the numbers against the real game.
import { IceMemory } from '../game/src/physics/iceMemory.js';
import { forecastPath, stoneOnShot } from '../game/src/physics/forecast.js';
import { WEIGHTS } from '../game/src/physics/delivery.js';
import { slideStone, STEP } from '../game/src/physics/stoneMotion.js';
import { FAR_HOG } from '../game/src/rules/sheet.js';

const ice = new IceMemory();
for (const weight of WEIGHTS) {
  const stone = stoneOnShot({ broom: 0, reach: weight.reach, turn: 1 });
  let time = 0;
  while (stone.x < FAR_HOG && slideStone(stone, ice, STEP) > 0) time += STEP;
  const curlAtHog = stone.y;
  while (stone.x < 0 && slideStone(stone, ice, STEP) > 0);
  console.log(
    weight.name.padEnd(8), `hog to hog ${time.toFixed(1)} s`,
    `curl at hog ${curlAtHog.toFixed(2)}`, `at the tee ${stone.y.toFixed(2)}`,
  );
}

const draw = { broom: 0, reach: 0, turn: 1 };
const show = (label, sweepEffort = 0) => {
  const { stop } = forecastPath(stoneOnShot(draw), ice, { sweepEffort });
  console.log(label.padEnd(26), `stops at ${stop.x.toFixed(2)}`, `curl ${stop.y.toFixed(2)}`);
};
show('fresh');
show('fresh, swept all the way', 1);
for (let pass = 1; pass <= 6; pass++) {
  const { path } = forecastPath(stoneOnShot(draw), ice, { sample: 1 });
  for (let i = 1; i < path.length; i++) {
    ice.polishUnderStone(path[i].x, path[i].y, path[i].x - path[i - 1].x);
  }
  show(`after ${pass} stones on the lane`);
}

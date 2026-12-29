// People, seen from straight above, drawn in metres: the context is scaled before these are called.

function blob(ctx, x, y, rx, ry, fill, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function limb(ctx, x1, y1, x2, y2, width, colour) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.strokeStyle = colour;
  ctx.stroke();
}

/** A knitted hat from above: ribs running to a pompom that has flopped to one side. */
function headAndHat(ctx, x, hat, pompom = '#fff7e6') {
  blob(ctx, x + 0.06, 0, 0.085, 0.09, '#e8b48f');
  blob(ctx, x, 0, 0.125, 0.13, 'rgba(20,16,36,.45)');
  blob(ctx, x, 0, 0.115, 0.12, hat);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    limb(ctx, x - 0.03, 0.02, x + Math.cos(angle) * 0.1, Math.sin(angle) * 0.105, 0.009, 'rgba(20,16,36,.28)');
  }
  blob(ctx, x - 0.045, 0.03, 0.05, 0.05, pompom);
}

/** Runs `draw` in a frame centred on the figure and facing its way, over a soft shadow. */
function inPlace(ctx, x, y, facing, draw) {
  ctx.save();
  ctx.translate(x, y);
  blob(ctx, 0.05, 0.08, 0.3, 0.28, 'rgba(14,22,54,.34)');
  ctx.rotate(facing);
  draw();
  ctx.restore();
}

export function drawBystander(ctx, { x, y, facing, coat, hat, scarf, cheer = 0, sway = 0 }) {
  inPlace(ctx, x, y, facing + sway * 0.12, () => {
    const reach = 0.12 + cheer * 0.22;
    limb(ctx, 0, -0.22, reach, -0.25 - cheer * 0.05, 0.12, coat);
    limb(ctx, 0, 0.22, reach, 0.25 + cheer * 0.05, 0.12, coat);
    blob(ctx, reach + 0.05, -0.25 - cheer * 0.05, 0.055, 0.055, scarf);
    blob(ctx, reach + 0.05, 0.25 + cheer * 0.05, 0.055, 0.055, scarf);
    blob(ctx, 0, 0, 0.18, 0.29, coat);
    limb(ctx, 0.02, -0.12, 0.02, 0.12, 0.13, scarf);
    limb(ctx, 0.04, 0.09, 0.21, 0.13, 0.07, scarf);
    headAndHat(ctx, 0.03, hat);
  });
}

function drawBroom(ctx, x1, y1, x2, y2, padColour) {
  limb(ctx, x1, y1, x2, y2, 0.055, '#3b2a22');
  limb(ctx, x1, y1, x2, y2, 0.03, '#ffe3a3');
  ctx.save();
  ctx.translate(x2, y2);
  ctx.rotate(Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2);
  ctx.beginPath();
  ctx.roundRect(-0.12, -0.05, 0.24, 0.1, 0.035);
  ctx.fillStyle = padColour;
  ctx.fill();
  ctx.lineWidth = 0.018;
  ctx.strokeStyle = '#fffaf0';
  ctx.stroke();
  ctx.restore();
}

/** One sweeper beside the stone's path: `side` is -1 above it and 1 below, `effort` 0 to 1. */
export function drawSweeper(ctx, { x, y, side, effort, stroke, coat, hat, deep }) {
  const scrub = Math.sin(stroke + side) * 0.13 * effort;
  const lift = (1 - Math.min(1, effort * 3)) * 0.24;
  const bodyX = x + (side < 0 ? 0.3 : 0.62);
  const bodyY = y + side * (0.86 - effort * 0.06);
  const padX = x + (side < 0 ? -0.02 : 0.16);
  const padY = y + side * (0.09 + lift) + scrub;
  const step = Math.sin(stroke * 0.5 + side) * 0.13;
  inPlace(ctx, bodyX, bodyY, 0, () => {
    limb(ctx, step, side * 0.1, step + 0.13, side * 0.1, 0.12, '#1c2233');
    limb(ctx, -step, side * 0.26, -step + 0.13, side * 0.26, 0.12, '#1c2233');
  });
  drawBroom(ctx, bodyX - 0.02, bodyY + side * 0.1, padX, padY, coat);
  ctx.save();
  ctx.translate(bodyX, bodyY);
  ctx.rotate(Math.atan2(padY - bodyY, padX - bodyX));
  limb(ctx, 0, -0.2, 0.26, 0.0, 0.12, deep);
  limb(ctx, 0, 0.2, 0.42, 0.02, 0.12, deep);
  blob(ctx, 0.26, 0, 0.06, 0.06, '#fff2d8');
  blob(ctx, 0.42, 0.02, 0.06, 0.06, '#fff2d8');
  blob(ctx, 0, 0, 0.2, 0.29, coat);
  limb(ctx, -0.1, -0.2, -0.1, 0.2, 0.05, '#fffaf0');
  headAndHat(ctx, 0.08, hat);
  ctx.restore();
}

/** The thrower, low in the slide, one arm out to the stone and one leg trailing. */
export function drawThrower(ctx, { x, y, holding, coat, hat, deep }) {
  ctx.save();
  ctx.translate(x, y);
  blob(ctx, -0.45, 0.12, 0.85, 0.24, 'rgba(14,22,54,.32)');
  limb(ctx, -0.55, 0.08, -1.4, 0.16, 0.15, '#1c2233');
  limb(ctx, -1.4, 0.16, -1.52, 0.17, 0.17, '#e8e2d2');
  limb(ctx, -0.35, -0.12, -0.12, -0.2, 0.17, '#1c2233');
  limb(ctx, -0.3, 0.2, 0.12, 0.46, 0.05, '#ffe3a3');
  limb(ctx, -0.3, 0.16, -0.05, 0.38, 0.12, deep);
  limb(ctx, -0.25, -0.05, holding ? 0.42 : 0.3, holding ? 0 : -0.16, 0.12, deep);
  blob(ctx, -0.35, 0.02, 0.32, 0.23, coat);
  limb(ctx, -0.45, -0.14, -0.45, 0.18, 0.05, '#fffaf0');
  headAndHat(ctx, -0.08, hat);
  ctx.restore();
}

/** The skip behind the house, and the broom held out as the target. */
export function drawSkip(ctx, { x, y, coat, hat, deep, facing = Math.PI }) {
  inPlace(ctx, x, y, facing, () => {
    limb(ctx, 0, -0.2, 0.2, -0.14, 0.12, deep);
    limb(ctx, 0, 0.2, 0.2, 0.14, 0.12, deep);
    limb(ctx, 0.2, -0.42, 0.2, 0.42, 0.04, '#ffe3a3');
    blob(ctx, 0, 0, 0.19, 0.29, coat);
    limb(ctx, -0.08, -0.2, -0.08, 0.2, 0.05, '#fffaf0');
    headAndHat(ctx, 0.03, hat);
  });
}

/** A curler standing on the ice; `cheer` lifts both arms, broom and all. */
export function drawPlayer(ctx, { x, y, facing, coat, hat, deep, cheer = 0 }) {
  inPlace(ctx, x, y, facing, () => {
    const reach = 0.16 + cheer * 0.24;
    const wide = 0.22 + cheer * 0.12;
    if (cheer > 0) limb(ctx, reach + 0.05, -wide - 0.3, reach + 0.05, wide + 0.3, 0.045, '#ffe3a3');
    limb(ctx, 0, -0.2, reach, -wide, 0.12, deep);
    limb(ctx, 0, 0.2, reach, wide, 0.12, deep);
    blob(ctx, reach + 0.04, -wide, 0.06, 0.06, '#fff2d8');
    blob(ctx, reach + 0.04, wide, 0.06, 0.06, '#fff2d8');
    blob(ctx, 0, 0, 0.19, 0.29, coat);
    limb(ctx, -0.08, -0.2, -0.08, 0.2, 0.05, '#fffaf0');
    headAndHat(ctx, 0.03, hat);
  });
}

/** Two skips face each other across the button; `apart` lets them walk in, `shake` moves the hands. */
export function drawHandshake(ctx, apart, left, right, shake) {
  for (const [side, colours] of [[-1, left], [1, right]]) {
    inPlace(ctx, side * (0.46 + apart), 0, side > 0 ? Math.PI : 0, () => {
      const hand = -side * 0.02;
      limb(ctx, 0.02, 0.2, 0.42, hand + shake * -side, 0.13, colours.deep);
      limb(ctx, 0, -0.2, 0.14, -0.27, 0.12, colours.deep);
      blob(ctx, 0.44, hand + shake * -side, 0.075, 0.07, '#e8b48f');
      blob(ctx, 0, 0, 0.21, 0.31, colours.coat);
      limb(ctx, -0.09, -0.22, -0.09, 0.22, 0.055, '#fffaf0');
      headAndHat(ctx, 0.04, colours.hat);
    });
  }
}

export function drawTargetBroom(ctx, x, y, colour) {
  drawBroom(ctx, x + 0.85, y, x, y, colour);
}

/** The ice keeper with the sprinkler, giving the lake its pebble back. */
export function drawKeeper(ctx, x, time) {
  const swing = Math.sin(time * 5) * 0.9;
  for (let i = 0; i < 60; i++) {
    const a = i * 2.399;
    const r = 0.25 + ((i * 0.137 + time * 1.4) % 1) * 1.1;
    blob(ctx, x + 0.5 + Math.cos(a) * r * 0.5, swing + Math.sin(a) * r * 1.1, 0.02, 0.02, 'rgba(255,255,255,.9)');
  }
  limb(ctx, x - 0.05, 0.1, x + 0.5, swing, 0.05, '#3b2a22');
  inPlace(ctx, x - 0.2, 0, 0, () => {
    blob(ctx, -0.24, 0, 0.17, 0.2, '#b98b3e');
    blob(ctx, 0, 0, 0.19, 0.3, '#4d6b4a');
    headAndHat(ctx, 0.04, '#7d3b2c');
  });
}

export function drawDog(ctx, x, y, time) {
  inPlace(ctx, x, y, 1.45 + Math.sin(time * 0.7) * 0.06, () => {
    limb(ctx, -0.26, 0, -0.42, Math.sin(time * 9) * 0.1, 0.06, '#8a5a34');
    blob(ctx, -0.05, 0, 0.26, 0.13, '#a36c40');
    limb(ctx, 0.12, -0.1, 0.12, 0.1, 0.07, '#dd2f2c');
    blob(ctx, 0.23, 0, 0.12, 0.1, '#b57c4d');
    blob(ctx, 0.2, -0.09, 0.065, 0.04, '#6e4526', 0.5);
    blob(ctx, 0.2, 0.09, 0.065, 0.04, '#6e4526', -0.5);
    blob(ctx, 0.34, 0, 0.03, 0.03, '#1b1412');
  });
}

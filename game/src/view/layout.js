// Where things sit on the 1280 x 720 design canvas. Everything is drawn in these units and
// scaled to the window.
export const WIDTH = 1280;
export const HEIGHT = 720;

/** The close view of the ice. */
export const CLOSE = { pixelsPerMetre: 105, centreY: 357 };
/** The whole sheet, end to end, along the bottom. */
export const LONG = { x: 196, y: 611, width: 888, height: 95 };
export const BOARD = { x: 246, y: 6, width: 788, height: 112 };
export const LEFT_TAG = { x: 14, y: 606, width: 168, height: 104 };
export const RIGHT_TAG = { x: 1098, y: 606, width: 168, height: 104 };

/** Fits the design canvas into a window. */
export function fitWindow(width, height) {
  const scale = Math.min(width / WIDTH, height / HEIGHT);
  return { scale, left: (width - WIDTH * scale) / 2, top: (height - HEIGHT * scale) / 2 };
}

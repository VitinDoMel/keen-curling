import { HALF_WIDTH } from '../rules/sheet.js';

/** Lanterns stand in two staggered rows on the banks; the ice shader lights from the same rows. */
export const LANTERN_SPACING = 5;
export const LANTERN_BANK = HALF_WIDTH + 0.42;
export const UPPER_ROW_START = 2.45;
export const LOWER_ROW_START = 0;

/** Every lantern between two places on the sheet. */
export function lanternsBetween(from, to) {
  const lanterns = [];
  for (const [start, side] of [[UPPER_ROW_START, -1], [LOWER_ROW_START, 1]]) {
    for (let k = Math.ceil((from - start) / LANTERN_SPACING); start + k * LANTERN_SPACING <= to; k++) {
      lanterns.push({ x: start + k * LANTERN_SPACING, y: side * LANTERN_BANK, phase: k * 1.7 + side });
    }
  }
  return lanterns;
}

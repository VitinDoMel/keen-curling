import { HALF_WIDTH, SHEET_END, SHEET_START } from '../rules/sheet.js';

const COLUMNS = 556;
const ROWS = 176;
const CELL_X = (SHEET_END - SHEET_START) / COLUMNS;
const CELL_Y = (HALF_WIDTH * 2) / ROWS;

const STONE_TRACK = { polish: 0.17, halfLength: 0.12, spread: 0.075 };
const BRUSH_TRACK = { polish: 0.36, halfLength: 0.12, spread: 0.17 };

/**
 * The ice remembers. Fresh ice is pebbled; every stone that runs over it and every stroke of a
 * brush shaves the pebble flat. "Keen" is how polished a spot is, from 0 (fresh) to 1 (glass):
 * keen ice runs farther and curls less, and it stays keen until the end is over.
 */
export class IceMemory {
  constructor() {
    this.columns = COLUMNS;
    this.rows = ROWS;
    this.keen = new Float32Array(COLUMNS * ROWS);
    this.brushed = new Float32Array(COLUMNS * ROWS);
    this.version = 0;
  }

  /** The keeper sprays fresh pebble: the ice forgets everything. */
  repebble() {
    this.keen.fill(0);
    this.brushed.fill(0);
    this.version++;
  }

  /** The keeper walks down the ice: only what lies behind x has been sprayed. */
  repebbleBehind(x) {
    const last = Math.min(COLUMNS, Math.max(0, Math.floor((x - SHEET_START) / CELL_X)));
    for (let row = 0; row < ROWS; row++) {
      this.keen.fill(0, row * COLUMNS, row * COLUMNS + last);
      this.brushed.fill(0, row * COLUMNS, row * COLUMNS + last);
    }
    this.version++;
  }

  /** How keen the ice is at a point, blended between cells. */
  keenAt(x, y) {
    const cx = (x - SHEET_START) / CELL_X - 0.5;
    const cy = (y + HALF_WIDTH) / CELL_Y - 0.5;
    const column = Math.max(0, Math.min(COLUMNS - 2, Math.floor(cx)));
    const row = Math.max(0, Math.min(ROWS - 2, Math.floor(cy)));
    const fx = Math.max(0, Math.min(1, cx - column));
    const fy = Math.max(0, Math.min(1, cy - row));
    const i = row * COLUMNS + column;
    const k = this.keen;
    return (k[i] * (1 - fx) + k[i + 1] * fx) * (1 - fy)
      + (k[i + COLUMNS] * (1 - fx) + k[i + COLUMNS + 1] * fx) * fy;
  }

  /** What a stone feels: the ice under its running band, not under one point. */
  keenUnderStone(x, y) {
    return (this.keenAt(x, y - 0.06) + this.keenAt(x, y) + this.keenAt(x, y + 0.06)) / 3;
  }

  polishUnderStone(x, y, travelled) {
    this.polish(x, y, travelled, STONE_TRACK, this.keen);
    this.version++;
  }

  polishWithBrush(x, y, travelled) {
    this.polish(x, y, travelled, BRUSH_TRACK, this.keen);
    this.polish(x, y, travelled, { ...BRUSH_TRACK, polish: 0.8 }, this.brushed);
    this.version++;
  }

  /** Shaves the pebble in a soft-edged band; the result does not depend on the step size. */
  polish(x, y, travelled, { polish, halfLength, spread }, layer) {
    const rate = (-Math.log(1 - polish) * travelled) / (halfLength * 2);
    const firstColumn = Math.max(0, Math.round((x - halfLength - SHEET_START) / CELL_X));
    const lastColumn = Math.min(COLUMNS, Math.round((x + halfLength - SHEET_START) / CELL_X));
    const reach = spread * 2.2;
    const firstRow = Math.max(0, Math.floor((y - reach + HALF_WIDTH) / CELL_Y));
    const lastRow = Math.min(ROWS - 1, Math.ceil((y + reach + HALF_WIDTH) / CELL_Y));
    for (let row = firstRow; row <= lastRow; row++) {
      const offset = ((row + 0.5) * CELL_Y - HALF_WIDTH - y) / spread;
      const kept = Math.exp(-rate * Math.exp(-(offset ** 4) * 0.5));
      for (let column = firstColumn; column < lastColumn; column++) {
        const i = row * COLUMNS + column;
        layer[i] = 1 - (1 - layer[i]) * kept;
      }
    }
  }
}

/** The ice as a stone will find it if the brushes go ahead of it all the way from here. */
export function sweptAhead(ice, effort) {
  if (effort === 0) return ice;
  return {
    keenUnderStone(x, y) {
      const keen = ice.keenUnderStone(x, y);
      return keen + (1 - keen) * BRUSH_TRACK.polish * effort;
    },
  };
}

/** Ice nobody has touched: what a skip who cannot read the ice believes in. */
export const FRESH_ICE = { keenUnderStone: () => 0, keenAt: () => 0 };

/** How far in front of the stone's centre the brushes work. */
export const BRUSH_LEAD = 0.42;
const FULL_BREATH = 1;
const SECONDS_OF_BREATH = 7.5;
const REST_BETWEEN_STONES = 0.55;

/** The two sweepers of one rink: how hard they are going and how much breath is left. */
export class SweepCrew {
  constructor() {
    this.breath = FULL_BREATH;
    this.effort = 0;
    this.stroke = 0;
  }

  restBetweenStones() {
    this.breath = Math.min(FULL_BREATH, this.breath + REST_BETWEEN_STONES);
    this.effort = 0;
  }

  /** Brushes come down and lift quickly, but not at once; tired arms sweep softly. */
  update(wanted, seconds) {
    const strength = wanted && this.breath > 0 ? 0.45 + 0.55 * Math.min(1, this.breath * 4) : 0;
    this.effort += (strength - this.effort) * Math.min(1, seconds * 9);
    if (this.effort < 0.02) this.effort = 0;
    this.breath = Math.max(0, this.breath - (this.effort * seconds) / SECONDS_OF_BREATH);
    this.stroke += seconds * (5 + 15 * this.effort);
  }
}

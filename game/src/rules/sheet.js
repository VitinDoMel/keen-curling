// The sheet, in metres. x runs down the ice towards the far house, whose tee is the origin;
// y runs across it, and grows towards the bottom of the screen.
export const TEE_TO_TEE = 34.75;
export const HOUSE_RADIUS = 1.83;
export const EIGHT_FOOT = 1.22;
export const FOUR_FOOT = 0.61;
export const BUTTON = 0.18;
export const HALF_WIDTH = 2.21;
export const BACK_LINE = HOUSE_RADIUS;
export const FAR_HOG = -6.4;
export const NEAR_TEE = -TEE_TO_TEE;
export const NEAR_HOG = NEAR_TEE + 6.4;
export const HACK = NEAR_TEE - 3.66;
export const SHEET_START = NEAR_TEE - 4.88;
export const SHEET_END = 4.88;
export const SHEET_LENGTH = SHEET_END - SHEET_START;

/** A pond stone: a little broader than an arena stone, so it reads from the bank. */
export const STONE_RADIUS = 0.19;

/** How far a stone's centre is from the tee. */
export const distanceToTee = (stone) => Math.hypot(stone.x, stone.y);

/** A stone biting the outer ring counts as in the house. */
export const isInHouse = (stone) => distanceToTee(stone) <= HOUSE_RADIUS + STONE_RADIUS;

/** The free guard zone: between the hog line and the tee line, outside the house. */
export const isInGuardZone = (stone) =>
  stone.x - STONE_RADIUS > FAR_HOG && stone.x < 0 && !isInHouse(stone);

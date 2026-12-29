const KEY = 'keen-settings';
const DEFAULTS = { volume: 0.7, muted: false, showRead: true, light: false, opponent: 'ines', level: 'club', ends: 4, stonesPerTeam: 8, learned: false,
  // The book of last stones: the latest day tried, whether the first try made it, and days made in a row.
  book: { day: null, tries: 0, firstTry: false, made: false, streak: 0, lastMade: null } };

/** What the player chose last time. A browser that refuses storage just forgets. */
export function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch { /* private window: play on without remembering */ }
}

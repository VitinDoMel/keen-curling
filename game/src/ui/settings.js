const KEY = 'keen-settings';
const DEFAULTS = { volume: 0.7, muted: false, showRead: true, opponent: 'ines', level: 'club', ends: 4, stonesPerTeam: 8, learned: false };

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

// The skips of the Lanternmere bonspiel. Style is what a skip likes to call; how well the stones
// are thrown is the level's business.
export const OPPONENTS = [
  {
    id: 'marta', name: 'Marta Quill', trade: 'baker', club: 'Low Pier',
    line: 'Patient. Draws all day and never looks down at the ice.',
    style: { draw: 0.05, guard: 0, hit: -0.02 }, readsIce: false, coat: '#3f6fd1', hat: '#f3e6cf',
  },
  {
    id: 'otis', name: 'Otis Brann', trade: 'woodcutter', club: 'Pinehook',
    line: 'If it stands, he hits it. Hide something behind a guard.',
    style: { draw: -0.03, guard: -0.05, hit: 0.07 }, readsIce: true, coat: '#2f5bbd', hat: '#c96b3b',
  },
  {
    id: 'ines', name: 'Ines Hallow', trade: 'lamplighter', club: 'Wick Lane',
    line: 'Guards first, then a quiet stone around them.',
    style: { draw: 0.03, guard: 0.05, hit: -0.03 }, readsIce: true, coat: '#3a55a8', hat: '#ffd27a',
  },
  {
    id: 'fen', name: 'Old Fen Astor', trade: 'ice keeper', club: 'The Mere',
    line: 'Made this ice. Knows what every stone did to it.',
    style: { draw: 0, guard: 0.01, hit: 0 }, readsIce: true, coat: '#24468f', hat: '#e8eef5',
  },
];

/**
 * How cleanly a rink throws: spread in weight (metres of run) and in line (metres at the tee).
 * `misjudges` is how far off its skip can be about a shot, as a chance of winning the match.
 */
export const LEVELS = [
  { id: 'friendly', name: 'Friendly', weightSpread: 1.6, lineSpread: 0.24, misjudges: 0.14, looksAhead: false, rehearsals: 1, sweepsWell: 0.3, handSway: 0.55 },
  { id: 'club', name: 'Club', weightSpread: 0.7, lineSpread: 0.1, misjudges: 0.035, looksAhead: true, rehearsals: 4, sweepsWell: 0.8, handSway: 1 },
  { id: 'champion', name: 'Champion', weightSpread: 0.26, lineSpread: 0.036, misjudges: 0, looksAhead: true, rehearsals: 6, sweepsWell: 1, handSway: 1.25 },
];

export const findOpponent = (id) => OPPONENTS.find((skip) => skip.id === id) ?? OPPONENTS[0];
export const findLevel = (id) => LEVELS.find((level) => level.id === id) ?? LEVELS[1];

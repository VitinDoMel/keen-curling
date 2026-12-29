# KEEN

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/VitinDoMel/keen-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/VitinDoMel/keen-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Curling on a frozen lake, seen from above, where **the ice remembers**.

*Keen* is the curler's word for fast ice. In KEEN every stone and every stroke of a brush polishes
the pebble under it. Polished ice turns to a mirror with the lanterns in it; it runs farther and curls less, and
it stays that way until the keeper sprays fresh pebble at the end of the end. A lane you open early
helps your last stone, or theirs.

## Play

    node serve.ts          # Node 22.18 or later, then open http://localhost:8080

Any static server works: the game is the plain files in `game/`, with no build step, no library and
no network request.

| Do this | With the mouse | With the keys |
| --- | --- | --- |
| Move the broom | move | W S or up and down |
| Change the weight | wheel | A D, left and right, or 1 to 6 |
| Change the turn | right click | Q or E |
| Deliver | hold, let go on the green | hold and let go of Space |
| Sweep | hold | hold Space |
| Read the ice | | I |
| Hurry a stone along | | hold F |
| Pause, mute | | Esc, M |

Four skips with their own habits at three levels, two players on one keyboard, four short lessons,
and practice ice. **Today's last stone** is one throw a day, the same for everybody: fifteen stones
of a real end are already down, the ice is worn by all of them, and only the right count wins.

Matches run 2 to 8 ends with real rules: hammer, blank ends, the free guard zone,
hog lines and extra ends.

## How it works

- `game/src/rules`: the sheet, scoring, the free guard zone, and the match.
- `game/src/physics`: a fixed 120 Hz step with drag, late curl and collisions, over a grid that
  stores how polished each spot of ice is. A draw takes 14 seconds from hog line to hog line on
  fresh ice, as it does in the sport; the screen runs it 2.2 times faster.
- `game/src/skip`: the other rink. It plays each call out on the ice as it lies, rehearses the best
  with shaky hands, and asks what you would answer.
- `game/src/play`: the turn from slide to handshake, sweeping, the lessons, and the last stones,
  kept as deliveries and thrown again so that their ice is exact.
- `game/src/view`: the lake in a WebGL shader, and everything that stands on it in canvas. If
  frames keep coming late, `pace.js` makes the drawing lighter by itself.
- `game/src/sound`: every sound, made from noise and sine waves.

## Check

    node --test tests/*.test.mjs   # physics, rules, whole matches
    node tools/playtest.mjs        # plays the page in a hidden browser, keys only and mouse only
    node tools/listen.mjs          # renders the sounds and reads their levels
    node tools/pace.mjs            # what a frame costs, at 1280x720 and 1920x1080
    node tools/photograph.mjs      # retakes the screenshots

Each screenshot starts from a match played by the game's own engine; the last stone is then thrown
on the real page and the frame is saved as it is.

MIT licensed. All code, art and sound were made for this game.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>

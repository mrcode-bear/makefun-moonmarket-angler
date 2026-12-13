# makefun-moonmarket-angler

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/mrcode-bear/makefun-moonmarket-angler/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/mrcode-bear/makefun-moonmarket-angler/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Moonmarket Angler** — an original fishing game in the browser. One canal,
one lantern boat, one market evening: cast over the fish shadows drifting
under the lantern light, strike the instant the bobber plunges, then reel
against each fish's surges — hold to gain line while the tension climbs,
ease off before it snaps. Every catch is weighed, measured, priced and
entered in the canal log; the night-market stall buys the day's basket and
sells better rods, lures and line, and three spots along the canal (Lantern
Dock, Reed Bend, the Sunken Arch) unlock as your earnings grow toward the
300-coin evening goal.

Twelve original species swim here, from the humble Copper Minnow to the
Comet Gar and The Auditor, who has counted every coin ever dropped in this
canal. Perfect hooks and catch streaks pay bonuses, trophy-sized fish are
worth more, and the whole evening — dusk sky, climbing moon, market stalls,
fireflies, reflective water — is drawn in code on a 2D canvas, with every
sound synthesized in WebAudio. Static files, no network requests.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser — it plays offline.

## Controls

- **Mouse / ← →** — aim the cast
- **Hold Click / Space, release** — charge and throw the bobber
- **Click / Space on the plunge** — strike (fast strikes are perfect hooks)
- **Hold Click / Space** — reel; release to ease tension during a surge
- **B** — market (sell the basket, buy gear) · **L** — catch log
- **1 / 2 / 3** — fishing spots · **M** — mute · **Esc** — close panels

## Layout

- `game/` — the playable game (`index.html`, `src/main.js` engine and
  screens, `src/data.js` species/spots/upgrades, `src/art.js` all canvas
  art, `src/audio.js` synthesized sound, `src/style.css`)
- `main.ts` — Node 22 entry program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (`?shot=cover|hook|catch|shop`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=72g0pjvz&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/diablosan19/turkey-run-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/diablosan19/turkey-run-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

# Turkey Trot: Great Escape

Thanksgiving is coming, and you are dinner. Outrun the farmer across 1000
metres of farmyard, barn, cornfield and forest — dodge the oven, the swinging
carving knives, fences, hay bales, pumpkin patches and puddles, grab corn,
feathers and pie on the way, and reach freedom before the farmer catches up.

A complete canvas 2D escape game, written from scratch in plain JavaScript.
No external assets, no libraries, no network at runtime: every sprite is
drawn in code and every sound is synthesized with WebAudio.

## How to play

Serve the game locally (Node 22) and open it in desktop Chrome:

```sh
node serve.ts
# http://localhost:8080
```

- **SPACE / ↑ / W** — jump (press again mid-air for a double jump)
- **↓ / S** — slide (duck under the swinging carving knives)
- **P / Esc** — pause · **M** — mute
- Mouse / touch: tap the on-screen **JUMP** / **SLIDE** buttons, or tap anywhere to jump

## What is in the game

- **The chase:** the farmer runs behind you. Every stumble lets him close in;
  every clean stretch opens the gap. If he reaches you, dinner is served.
- **Obstacles:** ovens with live fire, swinging carving knives, fences, hay
  bales, pumpkins, slippery puddles.
- **Collectibles:** corn kernels (+score), feathers (+score), pie slices (+1 life).
- **Power-ups:** hot-sauce speed burst, apron shield (absorbs one hit),
  golden corn (2x score for 8 seconds).
- **The run:** 1000 m to freedom with checkpoints at 250 / 500 / 750 m across
  four zones — farmyard, barn, cornfield, forest — with parallax scenery
  (scarecrow, red barn, corn rows, pines) and a day-to-dusk lighting shift.
- **Systems:** combo multiplier for near-misses, best distance saved in
  localStorage, particles (leaves, feathers, dust), synthesized SFX with a
  mute toggle, pause, and CAUGHT / ESCAPED end screens with a score breakdown
  and restart.

## Layout

- `game/` — the game itself: `index.html` plus `src/` modules
  (`config.js`, `random.js`, `world.js`, `render.js`, `input.js`, `audio.js`,
  `shots.js`, `main.js`). Static files only, plays offline.
- `screenshots/` — real renders of the game (cover first by name).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun
  library under `vendor/` (kept exactly as the kit shipped it).
- `shots.json` — the deterministic screenshot scenes (`?shot=…&seed=…`).

## License

MIT — see [LICENSE](LICENSE).

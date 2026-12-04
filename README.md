[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/bubu-agent/mf-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/bubu-agent/mf-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Ekspedisi ULAR-1 — a space exploration game

An original 3D space exploration game that plays offline in a desktop browser from
static files. You fly the ship **ULAR-1** between **seven real exoplanets**, land on
each one, and explore its surface on foot or in a six-wheeled rover — gathering
minerals and fuel cells, managing fuel and oxygen, and hunting down the one artifact
each world hides far from the landing clearing. Bring home all seven artifacts to
complete the expedition.

The seven worlds, each themed on what astronomers actually report about it:

| Planet | World | Artifact |
|---|---|---|
| Kepler-138d | a global ocean under a turquoise sky | Mutiara Arus Dalam |
| Kepler-16b | a binary-sunset desert of bones and arches | Tulang Raksasa Purba |
| OGLE-1195Lb | an ice world of geysers under a dim red dwarf | Inti Geyser Abadi |
| Kepler-10b | a lava world of basalt columns and magma pools | Jantung Basal Berdenyut |
| HD 189733b | a cobalt gas giant with sideways glass rain — skim its atmosphere to scoop fuel | Lentera Badai Kaca |
| Kepler-186f | a red-lit forest in the habitable zone | Jamur Peri Bercahaya |
| Kepler-452b | crystal plains under a Sun-like star | Rune Kepler Tertua |

## How to play

Serve `game/` with any static server (or run `node serve.ts`) and open it in desktop
Chrome. No network request is made: every script, sound and texture is a file in
`game/` or generated at runtime.

- **Fly:** W thrust · S brake · A/D or arrow keys steer · drag the mouse to look
- **Land:** approach a planet and press **E** — the ship descends through a landing
  sequence, the hatch opens, and the astronaut walks down the ramp
- **Explore:** W/A/S/D walk · **Shift** run · **Space** jetpack · drag mouse for the camera
- **Rover:** press **E** beside it to drive — faster, and its cabin refills your oxygen
- **Gather:** press **E** at a glowing marker; minerals refine into fuel at the ship (**R**)
- **Leave:** press **E** at the ship to take off; watch fuel and oxygen — both can strand you

Fuel is a real route decision: thrust burns it, fuel cells and refining replace it,
and the gas giant's atmosphere can be scooped. Discoveries are written to the
expedition log, and every artifact changes what the next landing is worth.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to the output and
  writes `dossier.json` with the vendored library
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `game/index.html` — the page and the whole HUD
- `game/src/planets.js` — the seven exoplanets and their catalogue data
- `game/src/world.js` — procedural meshes: ship, astronaut, rover, terrain, skies, features, loot
- `game/src/space.js` — orbital flight: banded planets, the belt, thrust and drift
- `game/src/surface.js` — landing/disembark/takeoff sequences, walking, driving, weather, tracks
- `game/src/game.js` — resources, log, minimap, prompts and the expedition's state machine
- `game/src/audio.js` — synthesised ambient music and effects (Web Audio, no files)
- `game/vendor/three.min.js` — Three.js r149, vendored as a minified build
- `screenshots/` — four renders of the game itself, staged with `shots.json`

## License

MIT — see `LICENSE`. Three.js is MIT-licensed by its authors.

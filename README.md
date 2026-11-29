# Collapse Lab — build it, break it

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/forfito10/best-physics-sandbox-game-02/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/forfito10/best-physics-sandbox-game-02/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A physics sandbox game for the make.fun best-physics-sandbox-game bounty.
Build structures from beams, planks, balls and ropes with the toolbar, then
break them with bombs and a crane wrecking ball. Score by destruction and by
rolling balls into the gold goal.

## How to play

- **Tools (keys 1–8):** Beam, Plank, Ball, Rope, Wrecking Ball, Bomb, Wind, Eraser.
- **Build:** drag with Beam/Plank/Rope — ends snap to nearby joints so
  structures connect. Click with Ball to drop one.
- **Break:** click with Bomb to detonate; drag the wrecking ball and release
  to smash; toggle Wind to push everything sideways.
- **Challenges:** Sandbox (free play), Topple Tower (60% destruction wins),
  Bridge the Gap (roll a ball into the goal), Shelter the Gem (survive 20 s
  of meteors).
- **Keys:** Space pause, C clear, R restart challenge, M mute.

## How it works

100% original code, no libraries. A small verlet physics engine
(`game/src/physics.js`: points, breakable sticks, ropes, balls, collisions)
drives the world (`game/src/world.js`: tools, presets, scoring). Rendering
is plain canvas 2D with procedural wood/metal textures, dust, splinters and
explosion flashes (`game/src/render.js`). Sounds are generated with WebAudio
(`game/src/audio.js`) — no audio files, no network requests.

## Layout

- `game/index.html` — page, toolbar, HUD
- `game/src/main.js` — bootstrap, loop, HUD sync
- `game/src/config.js` — constants, palette, tools, challenges
- `game/src/random.js` — seeded RNG
- `game/src/physics.js` — verlet engine
- `game/src/world.js` — tools, challenges, scoring
- `game/src/render.js` — canvas drawing, particles
- `game/src/audio.js` — WebAudio synth
- `game/src/input.js` — mouse/keyboard
- `game/src/shots.js` — staged screenshot scenes (`?shot=`)
- `main.ts` — hand-in program (copies game/ + screenshots/, writes dossier)
- `serve.ts` — local static server (`node serve.ts`, port 8080)

## Screenshots

Staged with `?shot=` (real renders of the game's own code):
1-start (built tower + bridge, ball in flight), 2-build (half-built frame,
beam preview), 3-collapse (tower mid-collapse after a bomb), 4-score
(aftermath, destruction + score).

## Honest assessment

Rebuilt in a fresh session after the competition opened (29 Nov 10:00 WIB):
final polish adds drifting clouds and distant birds to the sky, driven by
simulation time only so staged screenshots stay deterministic. Playwright
17/17, dossier regenerates byte-identical across runs.

Strengths: real physics (structures genuinely stand, sag and snap), a clear
build-then-break loop, three challenges with win conditions, staged
screenshots that show all four required elements, clean file-per-job source.
Weaknesses: 2D canvas art is flat compared with a polished 3D sandbox;
the gem challenge's meteors are simple; no level editor beyond the sandbox.
Realistic: a solid mid-field entry — top 50 is plausible, top 10 needs the
judge to prefer readable physics play over flashier 3D entries.

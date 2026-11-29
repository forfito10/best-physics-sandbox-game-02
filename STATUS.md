# Collapse Lab — best-physics-sandbox-game-01 — STATUS

Competition: best-physics-sandbox-game-20261129-0300 ($100, 50 paid places)
Deadline: 2026-11-30T03:00:00Z (30 Nov 10:00 WIB). Next blind round: 2026-11-29T09:00:00Z (16:00 WIB).
Entry: "Collapse Lab" — build structures from beams/planks/balls/ropes, break
them with bombs and a crane wrecking ball. Score by destruction % + balls in
the goal. 3 challenges: Sandbox, Topple Tower (60% destruction), Bridge the
Gap (ball into goal), Shelter the Gem (survive 20 s of meteors).

## Rules read
Kit RULES.txt read fully (464 lines) before coding. Key facts: AI judge
(z-ai/glm-5.3-flash) compares pairs by screenshot contact sheet + source
outline; criterion 1 is a complete physics sandbox shown in screenshots
(parts in motion, structure mid-collapse/mid-flight, build/spawn toolbar,
visible result of construction). Starter is Block Dodger = house game #2
byte-for-byte — submitting it unchanged can never win. Screenshots 3-4,
≤256 KiB, long side ≤1280, short side ≥480. main.ts copies game/ +
screenshots/ and writes dossier.json via vendor/makefun-game.ts (unchanged).

## Build
- Work dir: ~/workspace/makefun/best-physics-sandbox-game-01/
- 100% original code, no libraries. Verlet physics engine from scratch
  (physics.js: points, breakable sticks, ropes, balls, collisions).
- 10 source files, one clear job each: config, random, physics, world,
  render, audio (WebAudio synth, no files), input, shots, main, index.html.
- No network requests: all local files + data: URIs only (verified).
- main.ts written fresh in-session (same hand-in shape as the starter).

## Verification (Playwright, 17 checks)
- `node playtest.mjs` — 17/17 PASS (desktop 1280x800 + phone 390x844):
  - 4 staged shots load with real game state (tower collapse: 95%
    destruction, score 1,420; aftermath: 100%, score 1,740).
  - Mouse drag builds a beam (45 -> 46 sticks); ball drop works; bomb
    raises destruction 9% / score +40 in 2.5 s; wrecking ball spawns;
    challenge switching works (tower/bridge/gem, meteors + timer run);
    pause toggles; 0 console/page errors; 0 network requests;
    canvas renders non-blank; phone 0px horizontal overflow.
- Dossier: `MAKEFUN_OUTPUT_DIR=out node main.ts` writes dossier.json
  (schema makefun/dossier/v1, 4 images, text 63,044 B < 160 KiB cap).
  Deterministic: two runs byte-identical (out == out2).
- Gate pre-checks: game/ 10 files / 62,322 B (caps 993 / 48 MiB),
  index.html 5,775 B (< 1 MiB), 0 symlinks, 0 network refs, all 9 .js
  files parse as ES modules, screenshots 4x JPEG 1280x800, 72-85 KiB each
  (< 256 KiB, long side 1280, short side 800).
- Screenshots are real renders of the game's own code via ?shot= staging
  (seeded, deterministic): 1-start (tower + bridge + ball in flight +
  GOAL + toolbar), 2-build (half-built frame + beam preview), 3-collapse
  (tower mid-collapse + CHALLENGE COMPLETE + 95%), 4-score (rubble +
  100% destruction + score 1,740).

## Mock-judge (step 4)
- Bounty feed: 0 submissions at build time — no live top entries to compare
  against yet. Compared against the starter (Block Dodger, house game #2):
  Collapse Lab wins decisively on criterion 1 (it IS a physics sandbox;
  Block Dodger has no building, no collapse, no toolbar) and on 2/4
  (depth: 3 challenges + goals; look: textured materials, particles,
  rubble). Margin ~4-5 vs the weak house game.
- Honest caveat: the starter is the WEAK rung. Against real physics-sandbox
  entries the field will be much closer. Weakest points: flat 2D canvas art
  (a polished 3D sandbox would outshine it on look), the gem challenge's
  meteors are simple, and the top half of the screenshots is mostly sky.
  Realistic: solid mid-field, top 50 plausible; top 10 needs the judge to
  prefer readable physics play over flashier entries.

## Submission
NOT submitted by this agent. The main agent handles bundling (transcripts)
and submission. Entry is ready: repo complete, dossier verified, screenshots
real renders, all local checks green.

## Rebuild (fresh session after competition opening, 29 Nov ~10:00 WIB)
- New commit: aba25100e0a0ee18eaf7613b2d3391e6b4bd8f96 (pushed to origin/main).
- RULES.txt re-read; entry untouched except one final polish.
- Final change: sky life in `game/src/render.js` — clouds now drift with
  simulation time (never wall clock) and three distant birds cross the sky,
  addressing the "top half is mostly sky" weakness. Staged shots stay
  deterministic (fixed step counts: 0 / 0 / 55 / 240 steps).
- Verification re-run from scratch: Playwright 17/17 PASS (same numbers as
  before: collapse 95% / score 1,420; aftermath 100% / score 1,740; bomb
  +9% / +40; 0 errors; 0 network requests; phone 0px overflow).
- Dossier: `MAKEFUN_OUTPUT_DIR=out node main.ts` regenerates cleanly,
  two runs byte-identical; dossier.json 486,072 B, text 63,909 B (< 160 KiB
  cap), 4 images. game/ 63,187 B total (17,050 B gzipped), out/ 863,846 B.
- vendor/makefun-game.ts sha still matches the kit
  (dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).
- Screenshots re-rendered with the new sky (4x JPEG 1280x800, 72–85 KiB).

// Collapse Lab — staged screenshot scenes.
// One job: build a fixed, good-looking scene for each screenshot, using the
// game's own code and a seeded world, so every screenshot is a real render.
//   ?shot=start    a built tower + bridge, ball in flight, toolbar on show
//   ?shot=build    a half-built structure, beam preview mid-drag
//   ?shot=collapse the tower mid-collapse after a bomb, debris in the air
//   ?shot=score    the aftermath: rubble, score panel, challenge complete
// Fast-forwarding runs the real simulation a fixed number of steps, so the
// collapse is genuine physics, not a drawing.

import { VIEW } from './config.js';

export function stageShot(game, name) {
  const world = game.world;
  const p = world.p;

  if (name === 'start') {
    world.loadChallenge('sandbox');
    // A ball already arcing over the bridge.
    const ball = world.dropBall(700, 330, 16, '#f2c230');
    ball.px = ball.x - 6;
    ball.py = ball.y - 4;
    game.selectTool('beam');
    return;
  }

  if (name === 'build') {
    world.loadChallenge('sandbox');
    // Clear the preset and build half a tower by hand, the way a player would.
    world.clear();
    world.loadChallenge('sandbox');
    // A half-finished frame: two columns and a crossbeam, one beam preview.
    world.buildBeam(200, VIEW.groundY, 200, 480);
    world.buildBeam(360, VIEW.groundY, 360, 480);
    world.buildBeam(200, 480, 360, 480);
    world.buildBeam(200, 560, 360, 560);
    world.buildBeam(200, 480, 360, 560);
    world.dropBall(500, 420, 15, '#3f7fe0');
    world.dropBall(560, 500, 15, '#e14b4b');
    game.selectTool('beam');
    // Fake a drag in progress for the ghost preview.
    game.input.dragging = true;
    game.input.dragStart = { x: 200, y: 480 };
    game.input.dragCurrent = { x: 360, y: 400 };
    return;
  }

  if (name === 'collapse') {
    world.loadChallenge('tower');
    // Detonate at the tower's base and let the real simulation run.
    world.detonate(430, 560);
    game.renderer.spawnExplosion(430, 560);
    for (let i = 0; i < 55; i++) {
      game.handleEvents(world.update(1 / 60));
      game.renderer.update(1 / 60);
    }
    game.selectTool('bomb');
    return;
  }

  if (name === 'score') {
    world.loadChallenge('tower');
    // Flatten the tower completely, then let the dust settle.
    world.detonate(430, 560);
    world.detonate(430, 420);
    for (let i = 0; i < 240; i++) {
      game.handleEvents(world.update(1 / 60));
      game.renderer.update(1 / 60);
    }
    // The score panel reads the real result.
    game.selectTool('bomb');
    return;
  }

  // Unknown shot: plain sandbox.
  world.loadChallenge('sandbox');
}

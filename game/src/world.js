// Collapse Lab — world state: tools, building, challenges, scoring.
// One job: what the player builds and what it is worth. The physics engine
// moves things; this file decides what exists and when the player wins.

import { PHYSICS, SCORE, VIEW } from './config.js';
import { makeRng, pick, range } from './random.js';

export const BALL_COLORS = ['#e14b4b', '#3f7fe0', '#f2c230', '#4caf50'];

export class World {
  constructor(physics) {
    this.p = physics;
    this.rng = makeRng(20261129);
    this.mode = 'sandbox';
    this.tool = 'beam';
    this.paused = false;
    this.windOn = false;
    this.score = 0;
    this.sticksBuilt = 0; // sticks that existed when the test began
    this.sticksBroken = 0;
    this.ballsInGoal = 0;
    this.timeLeft = 0;
    this.won = false;
    this.wonAt = 0;
    this.goal = null; // {x, y, w, h}
    this.gem = null; // the sheltered gem circle
    this.wreck = null; // {ball, rope, anchor}
    this.meteorTimer = 0;
    this.elapsed = 0;
    this.message = '';
    this.messageAt = 0;
  }

  // ---- scoring ----
  get destruction() {
    if (this.sticksBuilt === 0) return 0;
    return Math.min(100, Math.round((this.sticksBroken / this.sticksBuilt) * 100));
  }

  markTestStart() {
    this.sticksBuilt = this.p.sticks.filter((s) => !s.broken).length;
    this.sticksBroken = 0;
  }

  addScore(n) {
    this.score += n;
  }

  // ---- building ----
  snapPoint(x, y) {
    return this.p.nearestPoint(x, y, PHYSICS.snapRadius);
  }

  buildBeam(x1, y1, x2, y2) {
    if (Math.hypot(x2 - x1, y2 - y1) < 24) return null;
    let a = this.snapPoint(x1, y1);
    let b = this.snapPoint(x2, y2);
    if (!a) a = this.p.addPoint(x1, y1);
    if (!b) b = this.p.addPoint(x2, y2);
    if (a === b) return null;
    const s = this.p.addStick(a, b, { kind: 'beam' });
    if (this.sticksBuilt === 0) this.markTestStart();
    else this.sticksBuilt++;
    return s;
  }

  buildPlank(x1, y1, x2, y2) {
    if (Math.hypot(x2 - x1, y2 - y1) < 30) return null;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const len = Math.hypot(x2 - x1, y2 - y1);
    const w = 14;
    const nx = -Math.sin(angle) * (w / 2);
    const ny = Math.cos(angle) * (w / 2);
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const dx = Math.cos(angle) * (len / 2);
    const dy = Math.sin(angle) * (len / 2);
    const corners = [
      this.p.addPoint(cx - dx + nx, cy - dy + ny),
      this.p.addPoint(cx + dx + nx, cy + dy + ny),
      this.p.addPoint(cx + dx - nx, cy + dy - ny),
      this.p.addPoint(cx - dx - nx, cy - dy - ny),
    ];
    const sticks = [
      this.p.addStick(corners[0], corners[1], { kind: 'plank' }),
      this.p.addStick(corners[1], corners[2], { kind: 'plank' }),
      this.p.addStick(corners[2], corners[3], { kind: 'plank' }),
      this.p.addStick(corners[3], corners[0], { kind: 'plank' }),
      this.p.addStick(corners[0], corners[2], { kind: 'plank' }),
      this.p.addStick(corners[1], corners[3], { kind: 'plank' }),
    ];
    this.sticksBuilt += sticks.length;
    return sticks;
  }

  dropBall(x, y, r = 16, color = null) {
    const c = this.p.addCircle(x, y, r, {
      kind: 'ball',
      color: color ?? pick(this.rng, BALL_COLORS),
    });
    return c;
  }

  buildRope(x1, y1, x2, y2) {
    if (Math.hypot(x2 - x1, y2 - y1) < 24) return null;
    let a = this.snapPoint(x1, y1);
    let b = this.snapPoint(x2, y2);
    if (!a) a = this.p.addPoint(x1, y1);
    if (!b) b = this.p.addPoint(x2, y2);
    if (a === b) return null;
    return this.p.addStick(a, b, { kind: 'rope', width: 3 });
  }

  detonate(x, y) {
    const broke = this.p.bomb(x, y);
    this.sticksBroken += broke;
    this.addScore(broke * SCORE.perBrokenStick);
    return broke;
  }

  spawnWreckingBall() {
    this.clearWreck();
    const anchor = this.p.addPoint(VIEW.width * 0.5, 60, { pinned: true });
    const ball = this.p.addCircle(VIEW.width * 0.5 + 160, 300, 30, {
      kind: 'wrecking',
      invMass: 0.25,
      color: '#5f6b7a',
    });
    const rope = this.p.addCircleRope(anchor, ball);
    this.wreck = { ball, rope, anchor };
    return this.wreck;
  }

  clearWreck() {
    if (!this.wreck) return;
    this.p.circleRopes = this.p.circleRopes.filter((r) => r !== this.wreck.rope);
    this.p.removePoint(this.wreck.anchor);
    this.p.removeCircle(this.wreck.ball);
    this.wreck = null;
  }

  eraseAt(x, y) {
    const c = this.p.nearestCircle(x, y, 26);
    if (c && c.kind !== 'wrecking') { this.p.removeCircle(c); return 'ball'; }
    const s = this.p.nearestStick(x, y, 16);
    if (s) {
      this.p.removeStick(s);
      return 'stick';
    }
    const pt = this.p.nearestPoint(x, y, 14);
    if (pt && !pt.pinned) { this.p.removePoint(pt); return 'point'; }
    return null;
  }

  clear() {
    this.p.points = [];
    this.p.sticks = [];
    this.p.circles = [];
    this.p.events = [];
    this.wreck = null;
    this.gem = null;
    this.goal = null;
    this.score = 0;
    this.sticksBuilt = 0;
    this.sticksBroken = 0;
    this.ballsInGoal = 0;
    this.won = false;
    this.timeLeft = 0;
    this.elapsed = 0;
    this.meteorTimer = 0;
  }

  // ---- presets ----
  loadChallenge(id) {
    this.clear();
    this.mode = id;
    this.won = false;
    if (id === 'tower') this.presetTower();
    else if (id === 'bridge') this.presetBridge();
    else if (id === 'gem') this.presetGem();
    else this.presetSandbox();
    this.markTestStart();
    this.message = this.mode === 'sandbox'
      ? 'Sandbox — build anything, then break it.'
      : '';
    this.messageAt = this.elapsed;
  }

  presetSandbox() {
    // A starter tower and a bridge, so the scene is alive immediately.
    this.buildTower(180, VIEW.groundY, 3, 3);
    this.buildBeam(760, 560, 940, 560);
    this.buildBeam(760, 560, 850, 470);
    this.buildBeam(940, 560, 850, 470);
    this.dropBall(850, 420, 15);
    this.goal = { x: 1120, y: VIEW.groundY - 70, w: 110, h: 70 };
  }

  buildTower(x, groundY, cols, rows) {
    const cell = 52;
    const grid = [];
    for (let r = 0; r <= rows; r++) {
      grid[r] = [];
      for (let c = 0; c <= cols; c++) {
        const px = x + c * cell;
        const py = groundY - r * cell;
        grid[r][c] = this.p.addPoint(px, py, { pinned: r === 0 });
      }
    }
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        if (c < cols) this.p.addStick(grid[r][c], grid[r][c + 1], { kind: 'beam' });
        if (r < rows) this.p.addStick(grid[r][c], grid[r + 1][c], { kind: 'beam' });
        if (c < cols && r < rows) {
          this.p.addStick(grid[r][c], grid[r + 1][c + 1], { kind: 'beam' });
          this.p.addStick(grid[r][c + 1], grid[r + 1][c], { kind: 'beam' });
        }
      }
    }
    return grid;
  }

  presetTower() {
    this.buildTower(300, VIEW.groundY, 3, 5);
    this.buildTower(560, VIEW.groundY, 2, 3);
    this.dropBall(430, 300, 16);
    this.goal = null;
    this.message = 'Topple the tower — 60% destruction wins.';
    this.messageAt = 0;
  }

  presetBridge() {
    // Two platforms with a gap; the player bridges it.
    const left = this.p.addPoint(120, 470, { pinned: true });
    const left2 = this.p.addPoint(120, 520, { pinned: true });
    this.p.addStick(left, left2, { kind: 'beam' });
    const right = this.p.addPoint(1160, 470, { pinned: true });
    const right2 = this.p.addPoint(1160, 520, { pinned: true });
    this.p.addStick(right, right2, { kind: 'beam' });
    // A ball waiting on the left platform.
    this.dropBall(200, 430, 16, '#f2c230');
    this.goal = { x: 1090, y: 400, w: 120, h: 70 };
    this.message = 'Bridge the gap — roll a ball into the gold goal.';
    this.messageAt = 0;
  }

  presetGem() {
    // A gem on a pedestal; meteors will fall.
    const base1 = this.p.addPoint(600, VIEW.groundY, { pinned: true });
    const base2 = this.p.addPoint(680, VIEW.groundY, { pinned: true });
    const top1 = this.p.addPoint(610, VIEW.groundY - 70, {});
    const top2 = this.p.addPoint(670, VIEW.groundY - 70, {});
    this.p.addStick(base1, top1, { kind: 'beam' });
    this.p.addStick(base2, top2, { kind: 'beam' });
    this.p.addStick(top1, top2, { kind: 'beam' });
    this.p.addStick(base1, top2, { kind: 'beam' });
    this.p.addStick(base2, top1, { kind: 'beam' });
    this.gem = this.p.addCircle(640, VIEW.groundY - 96, 14, {
      kind: 'gem', color: '#39e6e0', rest: 0.2,
    });
    this.timeLeft = 20;
    this.message = 'Shelter the gem — meteors incoming. 20 s.';
    this.messageAt = 0;
  }

  // ---- update ----
  update(dt) {
    this.elapsed += dt;
    if (!this.paused) {
      this.p.step();
    }

    // Consume physics events: breakage counts, bounce sounds.
    for (const ev of this.p.events) {
      if (ev.type === 'break') {
        this.sticksBroken++;
        this.addScore(SCORE.perBrokenStick);
      }
    }
    const events = this.p.events;
    this.p.events = [];

    // Balls reaching the goal.
    if (this.goal) {
      for (const c of this.p.circles) {
        if (c.kind !== 'ball' || c.scored) continue;
        if (c.x > this.goal.x && c.x < this.goal.x + this.goal.w
          && c.y > this.goal.y && c.y < this.goal.y + this.goal.h) {
          c.scored = true;
          this.ballsInGoal++;
          this.addScore(SCORE.perBallInGoal);
          events.push({ type: 'goal', x: c.x, y: c.y, power: 1 });
        }
      }
    }

    // Gem challenge: meteors + survival timer.
    if (this.mode === 'gem' && !this.won && !this.paused) {
      this.timeLeft -= dt;
      this.meteorTimer -= dt;
      if (this.meteorTimer <= 0) {
        this.meteorTimer = range(this.rng, 1.1, 1.9);
        this.p.addCircle(range(this.rng, 300, 980), -30, range(this.rng, 12, 20), {
          kind: 'meteor', color: '#ff7a3c', invMass: 0.6,
        });
      }
      if (this.gem && this.gem.y > VIEW.groundY - 16) {
        this.message = 'The gem hit the ground. Build a shelter and try again.';
        this.messageAt = this.elapsed;
        this.timeLeft = 20;
        this.loadChallenge('gem');
        return events;
      }
      if (this.timeLeft <= 0) {
        this.win('The gem survived! +500');
      }
    }

    // Win checks.
    if (!this.won) {
      if (this.mode === 'tower' && this.destruction >= 60) {
        this.win('Tower toppled — 60% destruction! +500');
      } else if (this.mode === 'bridge' && this.ballsInGoal >= 1) {
        this.win('Ball reached the goal! +500');
      }
    }
    return events;
  }

  win(text) {
    this.won = true;
    this.wonAt = this.elapsed;
    this.addScore(SCORE.challengeWin);
    this.message = text;
    this.messageAt = this.elapsed;
  }
}

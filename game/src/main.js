// Collapse Lab — bootstrap and game loop.
// One job: wire the world, physics, renderer, input and HUD together, run
// the loop, and keep the DOM (toolbar, score, hints) in sync with the game.

import { CHALLENGES, TOOLS, VIEW } from './config.js';
import { Physics } from './physics.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const scoreEl = document.getElementById('score');
const destEl = document.getElementById('destruction');
const destFill = document.getElementById('destruction-fill');
const goalEl = document.getElementById('goal-text');
const hintEl = document.getElementById('hint');
const toolbarEl = document.getElementById('toolbar');
const challengeEl = document.getElementById('challenges');

class Game {
  constructor() {
    this.canvas = canvas;
    this.physics = new Physics(VIEW.width, VIEW.height, VIEW.groundY);
    this.world = new World(this.physics);
    this.renderer = new Renderer(canvas);
    this.sound = new Sound();
    this.input = new Input(canvas, this);
    this.hover = null;
    this.last = performance.now();
    this.acc = 0;
    this.frame = 0;
    this.buildToolbar();
    this.buildChallenges();
    this.bindButtons();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(320, Math.round(rect.width * dpr));
    canvas.height = Math.max(240, Math.round(rect.height * dpr));
    // The renderer draws in the game's fixed 1280x720 space; scale to fit.
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    const ox = (canvas.width - VIEW.width * scale) / 2;
    const oy = (canvas.height - VIEW.height * scale) / 2;
    this.viewTransform = { scale, ox, oy };
  }

  buildToolbar() {
    toolbarEl.innerHTML = '';
    for (const tool of TOOLS) {
      const btn = document.createElement('button');
      btn.className = 'tool';
      btn.dataset.tool = tool.id;
      btn.innerHTML = `<span class="tool-icon">${toolIcon(tool.id)}</span><span class="tool-name">${tool.name}</span><span class="tool-key">${tool.key}</span>`;
      btn.title = tool.hint;
      btn.addEventListener('click', () => this.selectTool(tool.id));
      toolbarEl.appendChild(btn);
    }
    this.selectTool('beam');
  }

  buildChallenges() {
    challengeEl.innerHTML = '';
    for (const ch of CHALLENGES) {
      const btn = document.createElement('button');
      btn.className = 'challenge';
      btn.dataset.challenge = ch.id;
      btn.textContent = ch.name;
      btn.addEventListener('click', () => this.loadChallenge(ch.id));
      challengeEl.appendChild(btn);
    }
    this.markChallenge('sandbox');
  }

  markChallenge(id) {
    for (const btn of challengeEl.querySelectorAll('.challenge')) {
      btn.classList.toggle('active', btn.dataset.challenge === id);
    }
  }

  bindButtons() {
    document.getElementById('btn-pause').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-clear').addEventListener('click', () => this.clearWorld());
    document.getElementById('btn-demo').addEventListener('click', () => this.loadChallenge('sandbox'));
    document.getElementById('btn-wreck').addEventListener('click', () => {
      this.selectTool('wreck');
      this.world.spawnWreckingBall();
    });
    document.getElementById('btn-sound').addEventListener('click', () => this.toggleMute());
    document.getElementById('btn-restart').addEventListener('click', () => this.reloadChallenge());
  }

  selectTool(id) {
    this.world.tool = id;
    for (const btn of toolbarEl.querySelectorAll('.tool')) {
      btn.classList.toggle('active', btn.dataset.tool === id);
    }
    const tool = TOOLS.find((t) => t.id === id);
    if (tool) hintEl.textContent = tool.hint;
    if (id === 'wreck' && !this.world.wreck) this.world.spawnWreckingBall();
    if (id === 'wind') this.toggleWind();
  }

  toggleWind() {
    this.world.windOn = !this.world.windOn;
    this.physics.wind = this.world.windOn ? 1 : 0;
    const btn = toolbarEl.querySelector('[data-tool="wind"]');
    if (btn) btn.classList.toggle('active', this.world.windOn);
    hintEl.textContent = this.world.windOn ? 'Wind is blowing from the left — structures will lean.' : 'Wind off.';
  }

  togglePause() {
    this.world.paused = !this.world.paused;
    document.getElementById('btn-pause').textContent = this.world.paused ? '▶ Resume' : '⏸ Pause';
  }

  toggleMute() {
    this.sound.muted = !this.sound.muted;
    document.getElementById('btn-sound').textContent = this.sound.muted ? '🔇 Muted' : '🔊 Sound';
  }

  clearWorld() {
    const mode = this.world.mode;
    this.world.clear();
    this.world.loadChallenge(mode);
    this.markChallenge(mode);
  }

  reloadChallenge() {
    this.world.loadChallenge(this.world.mode);
  }

  loadChallenge(id) {
    this.world.loadChallenge(id);
    this.markChallenge(id);
    const ch = CHALLENGES.find((c) => c.id === id);
    if (ch) hintEl.textContent = ch.goal;
  }

  onBomb(x, y) {
    this.renderer.spawnExplosion(x, y);
    this.sound.boom();
  }

  start() {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    const seed = Number(params.get('seed') || '1');
    if (shot) {
      stageShot(this, shot);
      // Staged shots freeze the moment: no further simulation.
      this.world.paused = true;
    } else {
      this.world.loadChallenge('sandbox');
    }
    document.title = 'Collapse Lab — build it, break it';
    requestAnimationFrame((t) => this.loop(t));
  }

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.frame++;

    if (!this.world.paused) {
      const events = this.world.update(dt);
      this.handleEvents(events);
      this.renderer.update(dt);
    }

    // Draw in the fixed 1280x720 space, scaled to the canvas.
    const ctx = this.renderer.ctx;
    const { scale, ox, oy } = this.viewTransform;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#11141b';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    this.renderer.draw(this.world, this.input.ghost());
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    this.syncHud();
  }

  handleEvents(events) {
    for (const ev of events) {
      if (ev.type === 'break') {
        this.renderer.spawnSplinters(ev.x, ev.y, 6);
        this.renderer.spawnDust(ev.x, ev.y, 5);
        this.renderer.spawnDebris(ev.x, ev.y);
        this.sound.crack();
      } else if (ev.type === 'bounce') {
        this.renderer.spawnDust(ev.x, ev.y, 3);
        if (ev.power > 0.4) this.sound.thud(ev.power);
      } else if (ev.type === 'bomb') {
        this.renderer.spawnExplosion(ev.x, ev.y);
      } else if (ev.type === 'goal') {
        this.renderer.spawnDust(ev.x, ev.y, 12, '#f2c230');
        this.sound.goal();
      }
    }
    if (this.world.won && !this.wonPlayed) {
      this.wonPlayed = true;
      this.sound.win();
    }
    if (!this.world.won) this.wonPlayed = false;
  }

  syncHud() {
    scoreEl.textContent = `Score ${this.world.score.toLocaleString('en-US')}`;
    const d = this.world.destruction;
    destEl.textContent = `Destruction ${d}%`;
    destFill.style.width = `${d}%`;
    const ch = CHALLENGES.find((c) => c.id === this.world.mode);
    let goal = ch ? ch.goal : '';
    if (this.world.mode === 'tower') goal = `Topple the tower — ${d}% / 60% destruction`;
    else if (this.world.mode === 'bridge') goal = `Bridge the gap — balls in goal: ${this.world.ballsInGoal} / 1`;
    else if (this.world.mode === 'gem') goal = `Shelter the gem — ${Math.max(0, Math.ceil(this.world.timeLeft))} s left`;
    goalEl.textContent = goal;
    if (this.world.message) {
      statusEl.textContent = this.world.message;
    } else if (this.world.won) {
      statusEl.textContent = 'Challenge complete!';
    }
  }
}

function toolIcon(id) {
  switch (id) {
    case 'beam': return '━';
    case 'plank': return '▬';
    case 'ball': return '●';
    case 'rope': return '～';
    case 'wreck': return '◉';
    case 'bomb': return '✹';
    case 'wind': return '≋';
    case 'eraser': return '⌫';
    default: return '•';
  }
}

const game = new Game();
game.start();
window.__collapseLab = game;

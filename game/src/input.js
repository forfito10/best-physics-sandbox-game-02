// Collapse Lab — mouse and keyboard input.
// One job: turn pointer and key events into game actions (build, drag,
// detonate, erase) and keep a drag ghost for the renderer to show.

export class Input {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.dragging = false;
    this.dragStart = null;
    this.dragCurrent = null;
    this.dragWreck = false;
    this.setup();
  }

  // Canvas coordinates from a pointer event (canvas is scaled by CSS).
  toGame(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  setup() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const pos = this.toGame(e);
      this.game.sound.ensure();
      const tool = this.game.world.tool;

      // Grab the wrecking ball with its tool.
      if (tool === 'wreck' && this.game.world.wreck) {
        const w = this.game.world.wreck.ball;
        if (Math.hypot(w.x - pos.x, w.y - pos.y) < w.r + 24) {
          this.dragWreck = true;
          this.dragging = true;
          return;
        }
      }
      this.dragStart = pos;
      this.dragCurrent = pos;
      this.dragging = true;

      if (tool === 'ball') {
        this.game.world.dropBall(pos.x, pos.y);
        this.dragging = false;
        this.dragStart = null;
      } else if (tool === 'bomb') {
        this.game.world.detonate(pos.x, pos.y);
        this.game.onBomb(pos.x, pos.y);
        this.dragging = false;
        this.dragStart = null;
      } else if (tool === 'eraser') {
        this.game.world.eraseAt(pos.x, pos.y);
        this.dragging = false;
        this.dragStart = null;
      } else if (tool === 'wind') {
        this.game.toggleWind();
        this.dragging = false;
        this.dragStart = null;
      }
    });

    c.addEventListener('pointermove', (e) => {
      const pos = this.toGame(e);
      this.game.hover = pos;
      if (!this.dragging) return;
      this.dragCurrent = pos;
      if (this.dragWreck && this.game.world.wreck) {
        const w = this.game.world.wreck.ball;
        w.x = pos.x;
        w.y = pos.y;
        w.px = pos.x;
        w.py = pos.y;
      }
    });

    const endDrag = (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      if (this.dragWreck) {
        this.dragWreck = false;
        // Release: give the ball a fling from the drag.
        if (this.game.world.wreck && e) {
          const pos = this.toGame(e);
          const w = this.game.world.wreck.ball;
          const vx = (pos.x - w.px) * 0.4;
          const vy = (pos.y - w.py) * 0.4;
          w.px = w.x - vx;
          w.py = w.y - vy;
        }
        this.dragStart = null;
        return;
      }
      if (!this.dragStart || !this.dragCurrent) { this.dragStart = null; return; }
      const tool = this.game.world.tool;
      const { x: x1, y: y1 } = this.dragStart;
      const { x: x2, y: y2 } = this.dragCurrent;
      if (tool === 'beam') this.game.world.buildBeam(x1, y1, x2, y2);
      else if (tool === 'plank') this.game.world.buildPlank(x1, y1, x2, y2);
      else if (tool === 'rope') this.game.world.buildRope(x1, y1, x2, y2);
      this.dragStart = null;
      this.dragCurrent = null;
    };
    c.addEventListener('pointerup', endDrag);
    c.addEventListener('pointercancel', () => {
      this.dragging = false;
      this.dragWreck = false;
      this.dragStart = null;
      this.dragCurrent = null;
    });
    c.addEventListener('pointerleave', () => {
      this.game.hover = null;
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      const tools = ['beam', 'plank', 'ball', 'rope', 'wreck', 'bomb', 'wind', 'eraser'];
      const idx = ['1', '2', '3', '4', '5', '6', '7', '8'].indexOf(k);
      if (idx >= 0) {
        this.game.selectTool(tools[idx]);
        return;
      }
      if (k === ' ') {
        e.preventDefault();
        this.game.togglePause();
      } else if (k === 'c') {
        this.game.clearWorld();
      } else if (k === 'r') {
        this.game.reloadChallenge();
      } else if (k === 'm') {
        this.game.toggleMute();
      }
    });
  }

  // What the renderer draws as a preview, or null.
  ghost() {
    if (!this.dragging || !this.dragStart || !this.dragCurrent) return null;
    const tool = this.game.world.tool;
    if (tool === 'beam' || tool === 'plank' || tool === 'rope') {
      return {
        kind: tool,
        x1: this.dragStart.x, y1: this.dragStart.y,
        x2: this.dragCurrent.x, y2: this.dragCurrent.y,
      };
    }
    return null;
  }
}

// Collapse Lab — canvas renderer.
// One job: draw the world so a screenshot reads at a glance: textured
// materials, weight in the motion, dust and splinters when things break.

import { PALETTE, VIEW } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.debris = []; // broken beam fragments that stay as rubble
    this.flash = 0;
    this.flashX = 0;
    this.flashY = 0;
    this.clouds = [
      { x: 120, y: 90, s: 1.2 }, { x: 520, y: 60, s: 0.9 },
      { x: 900, y: 110, s: 1.4 }, { x: 1150, y: 70, s: 0.8 },
    ];
    // Sky life: clouds and birds drift with simulation time only, so staged
    // screenshots (fixed step counts) stay deterministic.
    this.skyTime = 0;
    this.birds = [
      { x: 240, y: 150 }, { x: 300, y: 178 }, { x: 980, y: 132 },
    ];
  }

  spawnDust(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.5 + Math.random() * 2.5;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
        life: 0.5 + Math.random() * 0.7, max: 1.2,
        size: 2 + Math.random() * 4, color: color ?? PALETTE.dust,
        kind: 'dust',
      });
    }
  }

  spawnSplinters(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 4;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2,
        life: 0.4 + Math.random() * 0.5, max: 0.9,
        size: 3 + Math.random() * 5, color: PALETTE.splinter,
        kind: 'line', angle: Math.random() * Math.PI,
      });
    }
  }

  // A broken beam leaves a fragment that falls and stays as rubble.
  spawnDebris(x, y, angle) {
    if (this.debris.length > 140) this.debris.shift();
    this.debris.push({
      x, y,
      vx: (Math.random() - 0.5) * 4,
      vy: -1 - Math.random() * 2,
      angle: angle ?? Math.random() * Math.PI,
      va: (Math.random() - 0.5) * 0.3,
      len: 14 + Math.random() * 22,
      rest: false,
    });
  }

  spawnExplosion(x, y) {
    this.flash = 1;
    this.flashX = x;
    this.flashY = y;
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 7;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.3 + Math.random() * 0.4, max: 0.7,
        size: 2 + Math.random() * 5,
        color: ['#ff9d2e', '#ff5a4e', '#ffd23e'][i % 3],
        kind: 'spark',
      });
    }
    this.spawnDust(x, y, 18, '#8a7a5a');
  }

  update(dt) {
    this.skyTime += dt;
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.vx *= 0.985;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    // Debris falls, bounces once, and rests on the ground as rubble.
    for (const d of this.debris) {
      if (d.rest) continue;
      d.vy += 0.35;
      d.x += d.vx;
      d.y += d.vy;
      d.angle += d.va;
      if (d.y > VIEW.groundY - 3) {
        d.y = VIEW.groundY - 3;
        if (Math.abs(d.vy) > 1.5) {
          d.vy *= -0.3;
          d.vx *= 0.6;
        } else {
          d.rest = true;
          d.vy = 0;
          d.vx = 0;
        }
      }
    }
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 3);
  }

  draw(world, ghost) {
    const ctx = this.ctx;
    const { width, height } = VIEW;
    const p = world.p;

    // Sky.
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Sun.
    ctx.fillStyle = 'rgba(255, 226, 150, 0.95)';
    ctx.beginPath();
    ctx.arc(1120, 88, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 226, 150, 0.18)';
    ctx.beginPath();
    ctx.arc(1120, 88, 58, 0, Math.PI * 2);
    ctx.fill();

    // Clouds drift with simulation time; wrap around the sky.
    const wrapX = (x) => ((x + 100) % (width + 200)) - 100;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    for (const c of this.clouds) {
      const cx = wrapX(c.x + this.skyTime * 6);
      ctx.beginPath();
      ctx.ellipse(cx, c.y, 52 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34 * c.s, c.y + 6, 36 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant birds, drifting a little faster than the clouds.
    ctx.strokeStyle = 'rgba(43, 47, 54, 0.55)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (const b of this.birds) {
      const bx = wrapX(b.x + this.skyTime * 9);
      ctx.beginPath();
      ctx.moveTo(bx - 8, b.y);
      ctx.quadraticCurveTo(bx - 2, b.y - 6, bx, b.y);
      ctx.quadraticCurveTo(bx + 2, b.y - 6, bx + 8, b.y);
      ctx.stroke();
    }

    // Hills.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.quadraticCurveTo(320, 470, 640, 545);
    ctx.quadraticCurveTo(960, 610, 1280, 520);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.fill();
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, 600);
    ctx.quadraticCurveTo(400, 540, 800, 595);
    ctx.quadraticCurveTo(1080, 630, 1280, 585);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.fill();

    // Goal zone.
    if (world.goal) {
      const g = world.goal;
      ctx.save();
      ctx.strokeStyle = PALETTE.goal;
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 6]);
      ctx.strokeRect(g.x, g.y, g.w, g.h);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(242, 194, 48, 0.14)';
      ctx.fillRect(g.x, g.y, g.w, g.h);
      ctx.fillStyle = PALETTE.goal;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ GOAL', g.x + g.w / 2, g.y - 10);
      ctx.restore();
    }

    // Ground.
    ctx.fillStyle = PALETTE.groundFill;
    ctx.fillRect(0, VIEW.groundY, width, height - VIEW.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, VIEW.groundY, width, 10);
    ctx.fillStyle = PALETTE.groundDeep;
    for (let x = 24; x < width; x += 72) {
      ctx.beginPath();
      ctx.ellipse(x, VIEW.groundY + 34, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rubble: broken beam fragments resting on the ground.
    for (const d of this.debris) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-d.len / 2, 0);
      ctx.lineTo(d.len / 2, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Ropes first (behind beams).
    for (const s of p.sticks) {
      if (s.broken || s.kind !== 'rope') continue;
      ctx.strokeStyle = PALETTE.rope;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.lineTo(s.b.x, s.b.y);
      ctx.stroke();
    }
    // Crane ropes (point to ball).
    for (const r of p.circleRopes) {
      ctx.strokeStyle = PALETTE.rope;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(r.point.x, r.point.y);
      ctx.lineTo(r.circle.x, r.circle.y);
      ctx.stroke();
    }

    // Beams and planks.
    for (const s of p.sticks) {
      if (s.broken || s.kind === 'rope') continue;
      const dx = s.b.x - s.a.x;
      const dy = s.b.y - s.a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const w = s.width;
      ctx.strokeStyle = s.kind === 'plank' ? PALETTE.plank : PALETTE.wood;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.lineTo(s.b.x, s.b.y);
      ctx.stroke();
      // Wood grain: a darker line down the middle.
      ctx.strokeStyle = 'rgba(90, 55, 18, 0.55)';
      ctx.lineWidth = Math.max(1, w * 0.22);
      ctx.beginPath();
      ctx.moveTo(s.a.x + nx * w * 0.18, s.a.y + ny * w * 0.18);
      ctx.lineTo(s.b.x + nx * w * 0.18, s.b.y + ny * w * 0.18);
      ctx.stroke();
      // Joint bolts.
      ctx.fillStyle = PALETTE.woodDark;
      ctx.beginPath();
      ctx.arc(s.a.x, s.a.y, 3.5, 0, Math.PI * 2);
      ctx.arc(s.b.x, s.b.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Points (joints) for loose ends.
    for (const pt of p.points) {
      if (pt.pinned) {
        ctx.fillStyle = PALETTE.metalDark;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d7dee6';
        ctx.beginPath();
        ctx.arc(pt.x - 1.5, pt.y - 1.5, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crane + wrecking ball.
    if (world.wreck) {
      const w = world.wreck;
      ctx.strokeStyle = PALETTE.metalDark;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(40, 60);
      ctx.lineTo(VIEW.width * 0.5, 60);
      ctx.lineTo(VIEW.width * 0.5, 60);
      ctx.stroke();
      ctx.fillStyle = PALETTE.metal;
      ctx.fillRect(28, 52, 22, 16);
      ctx.fillStyle = '#2b2f36';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('CRANE', 56, 47);
    }

    // Circles: balls, gem, wrecking ball, meteors.
    for (const c of p.circles) {
      if (c.kind === 'gem') {
        ctx.save();
        ctx.shadowColor = PALETTE.gem;
        ctx.shadowBlur = 22;
        ctx.fillStyle = PALETTE.gem;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y - c.r - 4);
        ctx.lineTo(c.x + c.r, c.y);
        ctx.lineTo(c.x, c.y + c.r + 4);
        ctx.lineTo(c.x - c.r, c.y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.moveTo(c.x - 3, c.y - c.r + 2);
        ctx.lineTo(c.x + 2, c.y - 2);
        ctx.lineTo(c.x - 2, c.y + 2);
        ctx.closePath();
        ctx.fill();
        continue;
      }
      const grad = ctx.createRadialGradient(
        c.x - c.r * 0.35, c.y - c.r * 0.4, c.r * 0.15,
        c.x, c.y, c.r,
      );
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.25, c.color);
      grad.addColorStop(1, shade(c.color, -0.45));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (c.kind === 'wrecking') {
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (c.kind === 'meteor') {
        ctx.fillStyle = '#ffdd55';
        ctx.beginPath();
        ctx.arc(c.x - c.r * 0.3, c.y - c.r * 0.3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Ghost preview while dragging a tool.
    if (ghost) this.drawGhost(ghost);

    // Particles.
    for (const pt of this.particles) {
      const a = Math.max(0, pt.life / pt.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      if (pt.kind === 'line') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.angle);
        ctx.fillRect(-pt.size / 2, -1, pt.size, 2);
        ctx.restore();
      } else if (pt.kind === 'spark') {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * a, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Explosion flash.
    if (this.flash > 0) {
      const g = ctx.createRadialGradient(
        this.flashX, this.flashY, 4,
        this.flashX, this.flashY, 130,
      );
      g.addColorStop(0, `rgba(255, 220, 120, ${0.85 * this.flash})`);
      g.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(this.flashX, this.flashY, 130, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wind streaks.
    if (world.windOn) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const y = 120 + i * 90;
        const x = ((performance.now() / 8 + i * 260) % 1400) - 60;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 70, y);
        ctx.stroke();
      }
    }

    // Win banner.
    if (world.won) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 16, 28, 0.72)';
      ctx.fillRect(0, 250, VIEW.width, 120);
      ctx.fillStyle = PALETTE.accent;
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CHALLENGE COMPLETE', VIEW.width / 2, 300);
      ctx.fillStyle = PALETTE.text;
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText(world.message, VIEW.width / 2, 340);
      ctx.restore();
    }
  }

  drawGhost(ghost) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.75;
    if (ghost.kind === 'beam' || ghost.kind === 'plank' || ghost.kind === 'rope') {
      ctx.strokeStyle = ghost.kind === 'rope' ? PALETTE.rope : PALETTE.woodLight;
      ctx.lineWidth = ghost.kind === 'rope' ? 3 : 7;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(ghost.x1, ghost.y1);
      ctx.lineTo(ghost.x2, ghost.y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.arc(ghost.x1, ghost.y1, 6, 0, Math.PI * 2);
      ctx.arc(ghost.x2, ghost.y2, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (ghost.kind === 'ball' || ghost.kind === 'bomb') {
      ctx.strokeStyle = ghost.kind === 'bomb' ? PALETTE.danger : PALETTE.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ghost.x2, ghost.y2, ghost.kind === 'bomb' ? 60 : 16, 0, Math.PI * 2);
      ctx.stroke();
      if (ghost.kind === 'bomb') {
        ctx.fillStyle = 'rgba(255, 90, 78, 0.15)';
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

// Darken a hex color by f (0..1).
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  const t = f < 0 ? 0 : 255;
  const p = Math.abs(f);
  r = Math.round((t - r) * p + r);
  g = Math.round((t - g) * p + g);
  b = Math.round((t - b) * p + b);
  return `rgb(${r},${g},${b})`;
}

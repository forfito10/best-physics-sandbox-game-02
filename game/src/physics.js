// Collapse Lab — verlet physics engine.
// One job: move points, sticks, ropes and balls, and break things.
// Points are joints (beam ends). Sticks are distance constraints that can
// snap under strain. Circles are free balls. Everything is verlet-integrated
// in substeps, so a collapsing tower stays stable instead of exploding.

import { PHYSICS } from './config.js';

let nextId = 1;

export class Physics {
  constructor(width, height, groundY) {
    this.width = width;
    this.height = height;
    this.groundY = groundY;
    this.points = [];
    this.sticks = [];
    this.circles = [];
    this.circleRopes = []; // {point, circle, rest}: a rope from a pinned point to a ball
    this.wind = 0; // -1..1, horizontal push
    this.events = []; // {type:'break'|'bounce'|'bomb', x, y, power}
  }

  // ---- creation ----
  addPoint(x, y, opts = {}) {
    const p = {
      id: nextId++,
      x, y, px: x, py: y,
      invMass: opts.pinned ? 0 : (opts.invMass ?? 1),
      pinned: !!opts.pinned,
      r: opts.r ?? PHYSICS.pointRadius,
    };
    this.points.push(p);
    return p;
  }

  // A stick between two points. kind: 'beam' | 'plank' | 'rope'.
  // Beams and planks snap when stretched past their break strain.
  addStick(a, b, opts = {}) {
    const kind = opts.kind ?? 'beam';
    const rest = Math.hypot(b.x - a.x, b.y - a.y);
    const s = {
      id: nextId++,
      a, b, rest, kind,
      broken: false,
      breakStrain: opts.breakStrain ?? (
        kind === 'beam' ? PHYSICS.beamBreakStrain
          : kind === 'plank' ? PHYSICS.plankBreakStrain
          : PHYSICS.ropeBreakStrain),
      width: opts.width ?? (kind === 'plank' ? 14 : 7),
    };
    this.sticks.push(s);
    return s;
  }

  addCircle(x, y, r, opts = {}) {
    const c = {
      id: nextId++,
      x, y, px: x, py: y,
      r,
      invMass: opts.invMass ?? 1,
      kind: opts.kind ?? 'ball',
      color: opts.color ?? '#e14b4b',
      rest: opts.rest ?? PHYSICS.restitution,
      dead: false,
    };
    this.circles.push(c);
    return c;
  }

  removePoint(p) {
    this.sticks = this.sticks.filter((s) => s.a !== p && s.b !== p);
    this.points = this.points.filter((q) => q !== p);
  }

  removeStick(s) {
    this.sticks = this.sticks.filter((t) => t !== s);
  }

  // A rope from a fixed point to a free ball (the crane's wrecking ball).
  addCircleRope(point, circle, rest) {
    const r = {
      point, circle,
      rest: rest ?? Math.hypot(circle.x - point.x, circle.y - point.y),
    };
    this.circleRopes.push(r);
    return r;
  }

  removeCircle(c) {
    this.circles = this.circles.filter((d) => d !== c);
    this.circleRopes = this.circleRopes.filter((r) => r.circle !== c);
  }

  nearestPoint(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const p of this.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  nearestCircle(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const c of this.circles) {
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD + c.r) { best = c; bestD = d; }
    }
    return best;
  }

  nearestStick(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const s of this.sticks) {
      if (s.broken) continue;
      const d = distToSegment(x, y, s.a.x, s.a.y, s.b.x, s.b.y);
      if (d < bestD) { best = s; bestD = d; }
    }
    return best;
  }

  // ---- destruction ----
  bomb(x, y, radius = PHYSICS.bombRadius, power = PHYSICS.bombPower) {
    this.events.push({ type: 'bomb', x, y, power });
    let broke = 0;
    for (const s of this.sticks) {
      if (s.broken) continue;
      const mx = (s.a.x + s.b.x) / 2;
      const my = (s.a.y + s.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius) {
        s.broken = true;
        broke++;
        this.events.push({ type: 'break', x: mx, y: my, power: 1 });
      }
    }
    const push = (o, invMass) => {
      const dx = o.x - x;
      const dy = o.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < radius) {
        const f = (1 - d / radius) * power * invMass;
        o.px -= (dx / d) * f;
        o.py -= (dy / d) * f - f * 0.35;
      }
    };
    for (const p of this.points) if (!p.pinned) push(p, p.invMass);
    for (const c of this.circles) push(c, c.invMass);
    return broke;
  }

  // ---- stepping ----
  step() {
    const sub = PHYSICS.substeps;
    for (let i = 0; i < sub; i++) this.substep(1 / sub);
    // Breakage is checked once per frame, after the substeps settle.
    for (const s of this.sticks) {
      if (s.broken || s.kind === 'rope') continue;
      const len = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
      const strain = Math.abs(len - s.rest) / s.rest;
      if (strain > s.breakStrain) {
        s.broken = true;
        this.events.push({
          type: 'break',
          x: (s.a.x + s.b.x) / 2,
          y: (s.a.y + s.b.y) / 2,
          power: 1,
        });
      }
    }
  }

  substep(dt) {
    const g = PHYSICS.gravity * dt;
    const drag = PHYSICS.airDrag;

    // Integrate points.
    for (const p of this.points) {
      if (p.pinned) continue;
      const vx = (p.x - p.px) * drag + this.wind * 0.12 * dt;
      const vy = (p.y - p.py) * drag;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g;
    }
    // Integrate circles.
    for (const c of this.circles) {
      const vx = (c.x - c.px) * drag + this.wind * 0.15 * dt;
      const vy = (c.y - c.py) * drag;
      c.px = c.x;
      c.py = c.y;
      c.x += vx;
      c.y += vy + g;
    }

    // Solve stick constraints a few times.
    for (let it = 0; it < PHYSICS.iterations; it++) {
      for (const s of this.sticks) {
        if (s.broken) continue;
        const dx = s.b.x - s.a.x;
        const dy = s.b.y - s.a.y;
        const len = Math.hypot(dx, dy) || 0.0001;
        // Ropes only pull: slack ropes do nothing.
        if (s.kind === 'rope' && len <= s.rest) continue;
        const diff = (len - s.rest) / len;
        const w1 = s.a.invMass;
        const w2 = s.b.invMass;
        const w = w1 + w2;
        if (w === 0) continue;
        const f1 = (w1 / w) * diff;
        const f2 = (w2 / w) * diff;
        s.a.x += dx * f1;
        s.a.y += dy * f1;
        s.b.x -= dx * f2;
        s.b.y -= dy * f2;
      }
      // Ropes from a point to a ball (crane): only pull when stretched.
      for (const r of this.circleRopes) {
        const dx = r.circle.x - r.point.x;
        const dy = r.circle.y - r.point.y;
        const len = Math.hypot(dx, dy) || 0.0001;
        if (len <= r.rest) continue;
        const diff = (len - r.rest) / len;
        const w1 = r.point.invMass;
        const w2 = r.circle.invMass;
        const w = w1 + w2;
        if (w === 0) continue;
        r.point.x += dx * (w1 / w) * diff;
        r.point.y += dy * (w1 / w) * diff;
        r.circle.x -= dx * (w2 / w) * diff;
        r.circle.y -= dy * (w2 / w) * diff;
      }
    }

    // Collide circles with the ground, walls, sticks and each other.
    for (const c of this.circles) {
      this.collideCircleBounds(c);
      for (const s of this.sticks) {
        if (s.broken) continue;
        this.collideCircleStick(c, s);
      }
    }
    for (let i = 0; i < this.circles.length; i++) {
      for (let j = i + 1; j < this.circles.length; j++) {
        this.collideCircleCircle(this.circles[i], this.circles[j]);
      }
    }
    // Points rest on the ground and walls.
    for (const p of this.points) {
      if (p.pinned) continue;
      if (p.y > this.groundY - p.r) {
        p.y = this.groundY - p.r;
        p.px += (p.x - p.px) * (1 - PHYSICS.groundFriction);
      }
      if (p.x < p.r) p.x = p.r;
      if (p.x > this.width - p.r) p.x = this.width - p.r;
    }
  }

  collideCircleBounds(c) {
    if (c.y + c.r > this.groundY) {
      const impact = Math.abs(c.y - c.py);
      if (impact > 2.5) this.events.push({ type: 'bounce', x: c.x, y: this.groundY, power: Math.min(1, impact / 12) });
      c.y = this.groundY - c.r;
      const vy = (c.y - c.py) * -c.rest;
      c.py = c.y - vy;
      c.px += (c.x - c.px) * (1 - PHYSICS.groundFriction);
    }
    if (c.x - c.r < 0) { c.x = c.r; c.px = c.x + (c.x - c.px) * c.rest; }
    if (c.x + c.r > this.width) { c.x = this.width - c.r; c.px = c.x + (c.x - c.px) * c.rest; }
    if (c.y - c.r < 0) { c.y = c.r; c.py = c.y + (c.y - c.py) * c.rest; }
  }

  collideCircleStick(c, s) {
    const { x, y } = closestOnSegment(c.x, c.y, s.a.x, s.a.y, s.b.x, s.b.y);
    const dx = c.x - x;
    const dy = c.y - y;
    const d = Math.hypot(dx, dy);
    const minD = c.r + s.width / 2;
    if (d >= minD || d === 0) return;
    const nx = dx / d;
    const ny = dy / d;
    const push = minD - d;
    // Push the circle out; shove the stick's ends a little the other way.
    c.x += nx * push * 0.8;
    c.y += ny * push * 0.8;
    const w = s.a.invMass + s.b.invMass;
    if (w > 0) {
      const f = push * 0.2 / w;
      s.a.x -= nx * f * s.a.invMass;
      s.a.y -= ny * f * s.a.invMass;
      s.b.x -= nx * f * s.b.invMass;
      s.b.y -= ny * f * s.b.invMass;
    }
  }

  collideCircleCircle(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    const minD = a.r + b.r;
    if (d >= minD || d === 0) return;
    const nx = dx / d;
    const ny = dy / d;
    const push = (minD - d) / 2;
    const w = a.invMass + b.invMass;
    const fa = (a.invMass / w) * push * 2;
    const fb = (b.invMass / w) * push * 2;
    a.x -= nx * fa;
    a.y -= ny * fa;
    b.x += nx * fb;
    b.y += ny * fb;
  }
}

function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + t * dx, y: y1 + t * dy };
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const c = closestOnSegment(px, py, x1, y1, x2, y2);
  return Math.hypot(px - c.x, py - c.y);
}

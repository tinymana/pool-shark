// Pool physics. Pure maths, no rendering, so the game, the rivals and the tests all share it.
// Units are metres and seconds. x runs along the table, y across it, z is up.

export const R = 0.028575;          // ball radius
export const L = 1.27;              // half the playing length (9-foot table)
export const W = 0.635;             // half the playing width
const G = 9.81;
const MU_SLIDE = 0.2, MU_ROLL = 0.0105, SPIN_DECAY = 11;
const E_BALL = 0.96, MU_BALL = 0.025;
const MU_CUSHION = 0.16;
export const DT = 1 / 300;
export const HEAD_X = -L / 2, FOOT_X = L / 2;
export const MAX_SPEED = 10;

const CC = 0.095, SC = 0.070;       // how far cushions stop short of corner / side pockets
const JAW = 0.055;
export const CUSHION_DEPTH = 0.05;

export const POCKETS = [
  { x: -L - 0.005, y: -W - 0.005, r: 0.060, corner: true, ax: -L + 0.022, ay: -W + 0.022, name: 'bottom left corner' },
  { x: 0, y: -W - 0.055, r: 0.057, corner: false, ax: 0, ay: -W - 0.004, name: 'bottom side' },
  { x: L + 0.005, y: -W - 0.005, r: 0.060, corner: true, ax: L - 0.022, ay: -W + 0.022, name: 'bottom right corner' },
  { x: L + 0.005, y: W + 0.005, r: 0.060, corner: true, ax: L - 0.022, ay: W - 0.022, name: 'top right corner' },
  { x: 0, y: W + 0.055, r: 0.057, corner: false, ax: 0, ay: W + 0.004, name: 'top side' },
  { x: -L - 0.005, y: W + 0.005, r: 0.060, corner: true, ax: -L + 0.022, ay: W - 0.022, name: 'top left corner' },
];
// Direction a ball travels when it goes in dead centre
for (const p of POCKETS) {
  p.dx = p.corner ? Math.sign(p.x) * Math.SQRT1_2 : 0;
  p.dy = p.corner ? Math.sign(p.y) * Math.SQRT1_2 : Math.sign(p.y);
}

// Each rail: the nose from a to b, then the two jaws that fold back into the pockets.
export const RAILS = [];
{
  const c38 = Math.cos(38 * Math.PI / 180), s38 = Math.sin(38 * Math.PI / 180);
  const c76 = Math.cos(76 * Math.PI / 180), s76 = Math.sin(76 * Math.PI / 180);
  const k = CUSHION_DEPTH;
  const long = (sx, sy) => {        // half of a long rail, from side pocket to corner
    const a = [sx * SC, sy * W], b = [sx * (L - CC), sy * W];
    return { a, b, ja: [a[0] - sx * k * c76 / s76, a[1] + sy * k], jb: [b[0] + sx * k * c38 / s38, b[1] + sy * k], n: [0, -sy] };
  };
  const short = (sx) => {
    const a = [sx * L, -(W - CC)], b = [sx * L, W - CC];
    return { a, b, ja: [a[0] + sx * k, a[1] - k * c38 / s38], jb: [b[0] + sx * k, b[1] + k * c38 / s38], n: [-sx, 0] };
  };
  RAILS.push(long(1, 1), long(-1, 1), long(1, -1), long(-1, -1), short(1), short(-1));
}
const SEGS = [];
for (const r of RAILS) for (const [p, q, jaw] of [[r.a, r.b, 0], [r.a, r.ja, 1], [r.b, r.jb, 1]]) {
  const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
  SEGS.push({ x: p[0], y: p[1], ux: dx / len, uy: dy / len, len, jaw });
}

export function makeBall(id, x, y) {
  return { id, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, on: true, moving: false };
}
export const cloneBalls = (bs) => bs.map((b) => ({ ...b }));

// Small seeded random, so racks and rivals can be replayed in tests
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// side / top: where the tip meets the ball, -0.5..0.5 of the radius
export function strike(ball, angle, speed, side = 0, top = 0) {
  const dx = Math.cos(angle), dy = Math.sin(angle), k = 2.5 * speed / R;
  ball.vx = dx * speed; ball.vy = dy * speed;
  ball.wx = -dy * k * top; ball.wy = dx * k * top; ball.wz = -k * side * 0.8;
  ball.moving = true;
}

function friction(b, dt) {
  let t = dt;
  let ux = b.vx - R * b.wy, uy = b.vy + R * b.wx;
  const u = Math.hypot(ux, uy);
  if (u > 1e-4) {
    ux /= u; uy /= u;
    const ts = Math.min(t, u / (3.5 * MU_SLIDE * G));
    const a = MU_SLIDE * G * ts, al = 2.5 * a / R;
    b.vx -= a * ux; b.vy -= a * uy;
    b.wx -= al * uy; b.wy += al * ux;
    t -= ts;
  }
  if (t > 0) {
    const v = Math.hypot(b.vx, b.vy), dv = MU_ROLL * G * t;
    const k = v > dv ? (v - dv) / v : 0;
    b.vx *= k; b.vy *= k;
    b.wx = -b.vy / R; b.wy = b.vx / R;
  }
  const ds = SPIN_DECAY * dt;
  b.wz = Math.abs(b.wz) > ds ? b.wz - Math.sign(b.wz) * ds : 0;
  if (Math.abs(b.vx) + Math.abs(b.vy) < 0.002 && Math.abs(b.wx) + Math.abs(b.wy) < 0.1) {
    b.vx = b.vy = b.wx = b.wy = 0;
    if (b.wz === 0) b.moving = false;
  }
}

function hitBalls(a, b) {
  let nx = b.x - a.x, ny = b.y - a.y;
  const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;
  const rvx = a.vx - b.vx, rvy = a.vy - b.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn <= 0) return 0;
  const jn = 0.5 * (1 + E_BALL) * vn;
  // a little throw: cut and side spin drag the object ball slightly off line
  const tx = -ny, ty = nx;
  const vt = rvx * tx + rvy * ty + R * (a.wz + b.wz);
  const jt = Math.sign(vt) * Math.min(MU_BALL * jn, Math.abs(vt) / 7);
  a.vx -= jn * nx + jt * tx; a.vy -= jn * ny + jt * ty;
  b.vx += jn * nx + jt * tx; b.vy += jn * ny + jt * ty;
  const dw = 2.5 * jt / R;
  a.wz -= dw; b.wz -= dw;
  a.moving = b.moving = true;
  return vn;
}

// Packed balls (a rack, or a frozen cluster) all push on each other at once. Solving those hits one
// by one fires all the energy into the corner balls, so press them like stiff springs for a millisecond.
const NEAR = 0.0006, KS = 9e8, HS = 4e-6;
function touching(b, live, skip) {
  for (const o of live) if (o !== b && o !== skip && Math.hypot(o.x - b.x, o.y - b.y) < 2 * R + NEAR) return true;
  return false;
}
function burst(live, a) {
  const set = [a];
  for (let i = 0; i < set.length; i++) for (const o of live) if (!set.includes(o) && Math.hypot(o.x - set[i].x, o.y - set[i].y) < 2 * R + NEAR) set.push(o);
  const pairs = [];
  for (let i = 0; i < set.length; i++) for (let j = i + 1; j < set.length; j++) if (Math.hypot(set[i].x - set[j].x, set[i].y - set[j].y) < 2 * R + 0.004) pairs.push([set[i], set[j]]);
  let quiet = 0;
  for (let n = 0; n < 900 && quiet < 60; n++) {
    let busy = false;
    for (const [p, q] of pairs) {
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), o = 2 * R - d;
      if (o <= 0) continue;
      const nx = dx / d, ny = dy / d, vn = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
      if (o > 1e-7) busy = true;
      const f = Math.max(0, KS * o * Math.sqrt(o) * (1 + 0.012 * vn)) * HS;
      p.vx -= f * nx; p.vy -= f * ny; q.vx += f * nx; q.vy += f * ny;
    }
    for (const b of set) { b.x += b.vx * HS; b.y += b.vy * HS; }
    quiet = busy ? 0 : quiet + 1;
  }
  for (const b of set) if (b.vx || b.vy) b.moving = true;
}

function hitCushion(b, nx, ny) {     // n points from the cushion towards the ball
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return 0;
  const sp = -vn, e = Math.max(0.62, 0.9 - 0.03 * sp);
  const tx = -ny, ty = nx;
  const slip = b.vx * tx + b.vy * ty - R * b.wz;
  const j = Math.sign(slip) * Math.min(MU_CUSHION * (1 + e) * sp, Math.abs(slip) * 2 / 7);
  b.vx += (1 + e) * sp * nx - j * tx; b.vy += (1 + e) * sp * ny - j * ty;
  b.wz += 2.5 * j / R;
  // the cushion scrubs off roll towards itself, and keeps roll along the rail
  const wt = b.wx * nx + b.wy * ny;
  b.wx = wt * nx; b.wy = wt * ny;
  return sp;
}

// Time until a moving ball reaches a cushion segment (Infinity if it doesn't within dt)
function cushionTime(b, s, dt, out) {
  const px = b.x - s.x, py = b.y - s.y;
  const al = px * s.ux + py * s.uy;
  let nx = -s.uy, ny = s.ux, d = px * nx + py * ny;
  if (d < 0) { d = -d; nx = -nx; ny = -ny; }
  const vn = b.vx * nx + b.vy * ny;
  let best = Infinity;
  if (vn < 0) {
    const t = Math.max(0, (d - R) / -vn);
    if (t <= dt && d > R * 0.2) {
      const at = al + (b.vx * s.ux + b.vy * s.uy) * t;
      if (at >= 0 && at <= s.len) { best = t; out.nx = nx; out.ny = ny; }
    }
  }
  for (let e = 0; e < 2; e++) {
    const qx = px - (e ? s.ux * s.len : 0), qy = py - (e ? s.uy * s.len : 0);
    const B = qx * b.vx + qy * b.vy;
    if (B >= 0) continue;
    const A = b.vx * b.vx + b.vy * b.vy, C = qx * qx + qy * qy - R * R;
    const D = B * B - A * C;
    if (D < 0) continue;
    const t = Math.max(0, (-B - Math.sqrt(D)) / A);
    if (t <= dt && t < best) {
      best = t;
      const hx = qx + b.vx * t, hy = qy + b.vy * t, h = Math.hypot(hx, hy) || 1;
      out.nx = hx / h; out.ny = hy / h;
    }
  }
  return best;
}

const tmp = { nx: 0, ny: 0 };

// Advance every ball by dt. Contacts are solved at the moment they happen, so thin cuts stay accurate.
export function step(balls, dt = DT, events = null, time = 0) {
  const live = [];
  let any = false;
  for (const b of balls) if (b.on) { live.push(b); if (b.moving) { friction(b, dt); any = true; } }
  if (!any) return false;
  let left = dt;
  for (let iter = 0; iter < 60 && left > 0; iter++) {
    let t = left, A = null, B = null, nx = 0, ny = 0;
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      for (let j = i + 1; j < live.length; j++) {
        const b = live[j];
        if (!a.moving && !b.moving) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const vx = b.vx - a.vx, vy = b.vy - a.vy;
        const Bq = dx * vx + dy * vy;
        if (Bq >= 0) continue;
        const C = dx * dx + dy * dy - 4 * R * R;
        const Aq = vx * vx + vy * vy;
        if (C > 0 && -2 * Bq * t < C) continue;   // can't get there in time
        const D = Bq * Bq - Aq * C;
        if (D < 0) continue;
        const h = C <= 0 ? 0 : (-Bq - Math.sqrt(D)) / Aq;
        if (h < t) { t = h; A = a; B = b; }
      }
      if (a.moving && (Math.abs(a.x) > L - R - 0.03 || Math.abs(a.y) > W - R - 0.03)) {
        for (const s of SEGS) {
          const h = cushionTime(a, s, t, tmp);
          if (h < t) { t = h; A = a; B = s; nx = tmp.nx; ny = tmp.ny; }
        }
      }
    }
    for (const b of live) if (b.moving) { b.x += b.vx * t; b.y += b.vy * t; }
    left -= t;
    if (!A) break;
    if (B.id !== undefined) {
      const vn = ((A.vx - B.vx) * (B.x - A.x) + (A.vy - B.vy) * (B.y - A.y)) / (2 * R);
      const packed = vn > 0.02 && (touching(A, live, B) || touching(B, live, A));
      if (packed) burst(live, A);
      const v = packed ? vn : hitBalls(A, B);
      if (events && v > 0) events.push({ type: 'ball', a: A.id, b: B.id, v, t: time });
    } else {
      const v = hitCushion(A, nx, ny);
      if (events && v > 0) events.push({ type: 'cushion', a: A.id, v, t: time, jaw: B.jaw });
    }
  }
  for (const b of live) {
    if (!b.moving) continue;
    if (Math.abs(b.x) < L - 0.08 && Math.abs(b.y) < W - 0.02) continue;
    for (let p = 0; p < 6; p++) {
      const k = POCKETS[p], dx = b.x - k.x, dy = b.y - k.y;
      const lost = Math.abs(b.x) > L + 0.09 || Math.abs(b.y) > W + 0.12;
      if (dx * dx + dy * dy < k.r * k.r || (lost && dx * dx + dy * dy < 0.09)) {
        b.on = false; b.moving = false;
        if (events) events.push({ type: 'pot', a: b.id, p, v: Math.hypot(b.vx, b.vy), t: time, vx: b.vx, vy: b.vy });
        break;
      }
    }
  }
  return true;
}

// Run a shot to the end and return what happened
export function play(balls, shot, maxT = 25) {
  const events = [];
  strike(balls.find((b) => b.id === 0), shot.angle, shot.speed, shot.side, shot.top);
  let t = 0;
  while (t < maxT && step(balls, DT, events, t)) t += DT;
  for (const b of balls) { b.vx = b.vy = b.wx = b.wy = b.wz = 0; b.moving = false; }
  return events;
}

// Where the cue ball first touches something along a straight line
export function trace(balls, x, y, angle) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let best = 9, ball = null;
  for (const b of balls) {
    if (!b.on || b.id === 0) continue;
    const px = b.x - x, py = b.y - y, al = px * dx + py * dy;
    if (al <= 0) continue;
    const off = px * dy - py * dx, h = 4 * R * R - off * off;
    if (h <= 0) continue;
    const t = al - Math.sqrt(h);
    if (t < best) { best = Math.max(0, t); ball = b; }
  }
  const probe = { x, y, vx: dx, vy: dy };
  let n = null;
  for (const s of SEGS) {
    const t = cushionTime(probe, s, best, tmp);
    if (t < best) { best = t; ball = null; n = { x: tmp.nx, y: tmp.ny }; }
  }
  const hit = { x: x + dx * best, y: y + dy * best, dist: best, ball, n };
  if (ball) {
    const nx = (ball.x - hit.x) / (2 * R), ny = (ball.y - hit.y) / (2 * R);
    hit.ox = nx; hit.oy = ny;
    const c = dx * nx + dy * ny;
    hit.cut = c;
    const tx = dx - c * nx, ty = dy - c * ny, m = Math.hypot(tx, ty) || 1;
    hit.tx = tx / m; hit.ty = ty / m; hit.tm = m;
  }
  return hit;
}

export function freeSpot(balls, x, y, ignore = 0) {
  if (Math.abs(x) > L - R || Math.abs(y) > W - R) return false;
  return balls.every((b) => !b.on || b.id === ignore || Math.hypot(b.x - x, b.y - y) > 2 * R + 0.0005);
}

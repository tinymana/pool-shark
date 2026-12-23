// How rivals think: find shots, play the best few out in their head, then execute with a human hand.
import { R, L, W, POCKETS, HEAD_X, cloneBalls, play, freeSpot } from './physics.js';
import { targets, judge } from './rules.js';

const erf = (x) => { const t = 1 / (1 + 0.47047 * x); return 1 - (0.3480242 * t - 0.0958798 * t * t + 0.7478556 * t * t * t) * Math.exp(-x * x); };
export const gauss = (rand) => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

function clear(balls, x0, y0, x1, y1, skip, w = 2 * R) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1e-9, ux = dx / len, uy = dy / len;
  for (const b of balls) {
    if (!b.on || skip.includes(b.id)) continue;
    const px = b.x - x0, py = b.y - y0, al = Math.max(0, Math.min(len, px * ux + py * uy));
    if (Math.hypot(px - al * ux, py - al * uy) < w) return false;
  }
  return true;
}

// Every straight pot on the table with its odds for a given steadiness (sigma, radians)
export function pots(balls, cx, cy, ids, sigma) {
  const list = [];
  for (const id of ids) {
    const b = balls.find((k) => k.id === id);
    if (!b || !b.on) continue;
    for (let p = 0; p < 6; p++) {
      const k = POCKETS[p];
      let ox = k.ax - b.x, oy = k.ay - b.y;
      const dop = Math.hypot(ox, oy); ox /= dop; oy /= dop;
      const face = ox * k.dx + oy * k.dy;
      if (face < (k.corner ? 0.6 : 0.62) && dop > 0.08) continue;
      const gx = b.x - 2 * R * ox, gy = b.y - 2 * R * oy;
      if (Math.abs(gx) > L - R || Math.abs(gy) > W - R) continue;
      const ax = gx - cx, ay = gy - cy, dcg = Math.hypot(ax, ay) || 1e-6;
      const cut = (ax * ox + ay * oy) / dcg;
      if (cut < 0.2) continue;
      if (!clear(balls, cx, cy, gx, gy, [0, id], 2 * R * 0.995) || !clear(balls, b.x, b.y, k.ax, k.ay, [0, id], 2 * R * 0.98)) continue;
      const tol = 0.032 * face / Math.max(dop, 0.05);
      const err = sigma * (dcg + 0.12) / (2 * R * cut) + 0.0015;
      list.push({ id, p, angle: Math.atan2(ay, ax), cut, dcg, dop, prob: erf(tol / (Math.SQRT2 * err)) });
    }
  }
  return list.sort((a, b) => b.prob - a.prob);
}

const bestPot = (balls, ids, sigma) => { const c = balls[0]; const l = pots(balls, c.x, c.y, ids, sigma); return l.length ? l[0].prob : 0; };

const clone = (g) => ({ ...g, balls: cloneBalls(g.balls), groups: [...g.groups], fouls: [...g.fouls] });

// Play a shot out on a copy of the table and score it from the shooter's side
function tryShot(g, shot, sigma, who) {
  const c = clone(g);
  c.legal = targets(g, who);
  const ev = play(c.balls, shot, 14);
  const r = judge(c, ev, shot.called ?? null);
  if (r.winner !== null) return { v: r.winner === who ? 3 : -3, r };
  if (r.foul) return { v: -1.1, r };
  if (r.again) return { v: 1 + 0.9 * bestPot(c.balls, targets(c, who), sigma), r };
  return { v: -0.75 * bestPot(c.balls, targets(c, 1 - who), 0.0022), r };
}

function placeCue(g, sigma, rand) {
  const cue = g.balls[0], ids = targets(g);
  let best = null;
  for (let i = 0; i < 260; i++) {
    const x = (rand() * 2 - 1) * (L - R * 2), y = (rand() * 2 - 1) * (W - R * 2);
    if (!freeSpot(g.balls, x, y)) continue;
    const l = pots(g.balls, x, y, ids, sigma);
    if (!l.length) continue;
    const s = l[0].prob - (l[0].dcg < 0.15 ? 0.3 : 0) - (l[0].cut > 0.995 ? 0.05 : 0);
    if (!best || s > best.s) best = { s, x, y };
  }
  if (best) { cue.x = best.x; cue.y = best.y; return; }
  for (let i = 0; i < 400; i++) {
    const x = (rand() * 2 - 1) * (L - R), y = (rand() * 2 - 1) * (W - R);
    if (freeSpot(g.balls, x, y)) { cue.x = x; cue.y = y; return; }
  }
}

// mind: { sigma: steadiness, depth: how many ideas it weighs, plan: how much it thinks ahead 0..1 }
// A generator, so the game can spread the thinking over several frames.
export function* think(g, mind, rand = Math.random) {
  const { sigma, depth, plan } = mind, who = g.turn, cue = g.balls[0];
  if (g.isBreak) {
    cue.x = HEAD_X - 0.05; cue.y = (rand() - 0.5) * 0.3;
    const a = g.balls[1];
    return { angle: Math.atan2(a.y - cue.y, a.x - cue.x) + gauss(rand) * sigma, speed: 8.6 + rand() * 1.2, side: 0, top: 0.05, called: null };
  }
  if (g.hand) placeCue(g, sigma, rand);
  const ids = targets(g);
  const list = pots(g.balls, cue.x, cue.y, ids, sigma).slice(0, depth);
  let best = null;
  for (const c of list) {
    const need = Math.sqrt(2 * 0.35 * (c.dcg + c.dop / (c.cut * c.cut)) + 0.35) + 0.35;
    for (const k of plan > 0.5 ? [1, 1.35, 1.9] : [1.25]) for (const top of plan > 0.3 ? [0, 0.32, -0.32] : [0.1]) {
      const speed = Math.min(6.2, need * k);
      for (const nudge of [0, 0.0025, -0.0025]) {
        const shot = { angle: c.angle + nudge, speed, side: 0, top, called: c.p };
        const t = tryShot(g, shot, sigma, who);
        const sunk = t.r.potted.includes(c.id);
        const v = sunk || t.v < 0 ? c.prob * (1 + (t.v - 1) * plan) - (t.v < 0 ? 1.5 : 0) + (sunk ? 0 : -0.5) - 0.02 * k : -0.4;
        if (!best || v > best.v) best = { v, shot, sure: c.prob };
        yield;
        if (sunk && t.v > 0) break;
      }
    }
  }
  // Nothing on? Look for a legal hit that leaves the other side in trouble.
  if (!best || best.v < 0.18) {
    const n = 40 + depth * 12;
    let safe = null;
    for (let i = 0; i < n; i++) {
      const b = g.balls.find((k) => k.id === ids[i % ids.length]);
      const direct = i < n * 0.6;
      let ang = Math.atan2(b.y - cue.y, b.x - cue.x) + (rand() - 0.5) * 0.16 / Math.max(0.15, Math.hypot(b.x - cue.x, b.y - cue.y));
      if (!direct) {
        const rail = i % 4;
        const mx = rail === 0 ? 2 * (L - R) - b.x : rail === 1 ? -2 * (L - R) - b.x : b.x;
        const my = rail === 2 ? 2 * (W - R) - b.y : rail === 3 ? -2 * (W - R) - b.y : b.y;
        ang = Math.atan2(my - cue.y, mx - cue.x) + (rand() - 0.5) * 0.12;
      }
      const shot = { angle: ang, speed: 1.1 + rand() * 2.6, side: 0, top: (rand() - 0.5) * 0.5, called: null };
      const t = tryShot(g, shot, sigma, who);
      if (!safe || t.v > safe.v) safe = { v: t.v, shot };
      if (i % 2) yield;
    }
    if (!best || safe.v > best.v + 0.05) { best = { v: safe.v, shot: safe.shot, sure: 0 }; }
  }
  const s = best.shot;
  return { ...s, angle: s.angle + gauss(rand) * sigma, speed: s.speed * (1 + gauss(rand) * Math.min(0.08, sigma * 12)), sure: best.sure };
}

export function thinkNow(g, mind, rand) { const it = think(g, mind, rand); for (;;) { const n = it.next(); if (n.done) return n.value; } }

// Rough chance that `who` wins from here, used for raising and folding
export function chances(g, who) {
  if (g.isBreak) return 0.5;
  const count = (p) => (g.kind === 'nine' ? g.balls.filter((b) => b.on && b.id).length / 2 : g.groups[p] ? left8(g, p) : 7.5);
  const edge = (count(1 - who) - count(who)) * 0.36 + (g.turn === who ? 0.45 : -0.45) + (g.hand ? (g.turn === who ? 0.35 : -0.35) : 0)
    + (g.kind === 'nine' ? (g.turn === who ? 1 : -1) * (9 - g.balls.filter((b) => b.on && b.id).length) * 0.16 : 0);
  return 1 / (1 + Math.exp(-edge));
}
const left8 = (g, p) => targetsLeft(g, p) + 1;
const targetsLeft = (g, p) => { const t = targets(g, p); return t[0] === 8 ? 0 : t.length; };

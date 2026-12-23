// The house rules: racking, fouls, who shoots next, who wins.
import { R, HEAD_X, FOOT_X, L, makeBall, freeSpot } from './physics.js';

export const isSolid = (id) => id >= 1 && id <= 7;
export const isStripe = (id) => id >= 9;
export const groupOf = (id) => (id === 8 ? 'eight' : isSolid(id) ? 'solids' : 'stripes');

const shuffle = (a, rand) => {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export function rack(kind, rand = Math.random) {
  const balls = [makeBall(0, HEAD_X, 0)];
  const rowH = Math.sqrt(3) * R, gap = 1.0015;
  const put = (id, row, k, n) => balls.push(makeBall(id,
    FOOT_X + row * rowH * gap + (rand() - 0.5) * 0.00005,
    (k - (n - 1) / 2) * 2 * R * gap + (rand() - 0.5) * 0.00005));
  if (kind === 'nine') {
    const rows = [1, 2, 3, 2, 1], rest = shuffle([2, 3, 4, 5, 6, 7, 8], rand);
    rows.forEach((n, r) => { for (let k = 0; k < n; k++) put(r === 0 ? 1 : r === 2 && k === 1 ? 9 : rest.pop(), r, k, n); });
  } else {
    const s = shuffle([1, 2, 3, 4, 5, 6, 7], rand), t = shuffle([9, 10, 11, 12, 13, 14, 15], rand);
    const slots = {};
    slots['2,1'] = 8;
    if (rand() < 0.5) { slots['4,0'] = s.pop(); slots['4,4'] = t.pop(); } else { slots['4,0'] = t.pop(); slots['4,4'] = s.pop(); }
    const rest = shuffle([...s, ...t], rand);
    for (let r = 0; r < 5; r++) for (let k = 0; k <= r; k++) put(slots[`${r},${k}`] ?? rest.pop(), r, k, r + 1);
  }
  return balls;
}

// kind: 'eight' | 'nine' | 'run' (solo: keep potting until you miss)
export function newGame(kind, breaker = 0, rand = Math.random) {
  return { kind, balls: rack(kind, rand), turn: breaker, groups: [null, null], isBreak: true, hand: 'kitchen', winner: null, run: 0, fouls: [0, 0], count: 0 };
}

export const left = (g, group) => g.balls.filter((b) => b.on && b.id && groupOf(b.id) === group).length;

export function targets(g, who = g.turn) {
  const on = g.balls.filter((b) => b.on && b.id).map((b) => b.id);
  if (g.kind === 'run') return on;
  if (g.kind === 'nine') return on.length ? [Math.min(...on)] : [];
  const mine = g.groups[who];
  if (!mine) return on.filter((i) => i !== 8);
  const t = on.filter((i) => groupOf(i) === mine);
  return t.length ? t : [8];
}

function respot(g, id) {
  const b = g.balls.find((k) => k.id === id);
  let x = FOOT_X;
  while (x < L - R && !freeSpot(g.balls, x, 0, id)) x += R / 4;
  while (x > -L + R && !freeSpot(g.balls, x, 0, id)) x -= R / 4;
  Object.assign(b, { x, y: 0, on: true, moving: false });
}

// Read the events of a finished shot, update the game, and say what happened.
export function judge(g, events, called = null) {
  const me = g.turn, them = 1 - me, wasBreak = g.isBreak;
  const legal = targets(g, me);
  // `targets` runs after balls left the table, so rebuild what was legal before the shot
  const pots = events.filter((e) => e.type === 'pot');
  const potted = pots.map((e) => e.a).filter((i) => i);
  const before = g.legal ?? legal;
  const first = events.find((e) => e.type === 'ball' && (e.a === 0 || e.b === 0));
  const firstId = first ? first.a || first.b : null;
  const scratch = pots.some((e) => e.a === 0);
  const rail = first && events.some((e) => e.t >= first.t && (e.type === 'pot' || e.type === 'cushion'));
  const out = { foul: null, potted, scratch, winner: null, again: false, style: [], assigned: null, msg: '' };

  if (scratch) out.foul = 'Scratch';
  else if (!first) out.foul = 'Hit nothing';
  else if (g.kind !== 'run' && !wasBreak && !before.includes(firstId)) out.foul = 'Wrong ball first';
  else if (g.kind === 'nine' && wasBreak && firstId !== 1) out.foul = 'Wrong ball first';
  else if (g.kind !== 'run' && !rail) out.foul = 'No rail';

  if (g.kind === 'run') {
    g.count += potted.length;
    out.again = !out.foul && (potted.length > 0 || wasBreak);
    if (!out.again || !g.balls.some((b) => b.on && b.id)) out.winner = 0;
  } else if (g.kind === 'nine') {
    if (potted.includes(9)) { if (out.foul) respot(g, 9); else { out.winner = me; out.msg = wasBreak ? 'Nine on the break' : ''; } }
    out.again = !out.foul && potted.length > 0;
  } else {
    const eight = pots.find((e) => e.a === 8);
    if (eight) {
      if (wasBreak) {
        if (out.foul) respot(g, 8); else { out.winner = me; out.msg = 'Eight on the break'; }
      } else if (before[0] !== 8 || before.length > 1) { out.winner = them; out.msg = 'Eight went down early'; }
      else if (out.foul) { out.winner = them; out.msg = 'Fouled on the eight'; }
      else if (called !== null && eight.p !== called) { out.winner = them; out.msg = 'Eight in the wrong pocket'; }
      else out.winner = me;
    }
    if (!wasBreak && !out.foul && !g.groups[me] && out.winner === null) {
      const got = potted.find((i) => i !== 8);
      if (got) { g.groups[me] = groupOf(got); g.groups[them] = groupOf(got) === 'solids' ? 'stripes' : 'solids'; out.assigned = g.groups[me]; }
    }
    const mine = g.groups[me];
    out.again = !out.foul && potted.some((i) => i !== 8 && (!mine || groupOf(i) === mine));
  }

  // Anything the crowd would clap for
  if (!out.foul && !wasBreak && potted.length) {
    const good = potted.filter((i) => g.kind !== 'eight' || !g.groups[me] || groupOf(i) === g.groups[me] || i === 8);
    for (const id of good) {
      const end = pots.find((e) => e.a === id).t;
      const path = events.filter((e) => e.t <= end);
      if (path.some((e) => e.type === 'cushion' && e.a === id && !e.jaw)) out.style.push('bank');
      if (id !== firstId) out.style.push('combo');
      if (path.some((e) => e.type === 'cushion' && e.a === 0 && e.t < first.t)) out.style.push('kick');
    }
    if (good.length > 1) out.style.push('double');
  }

  g.run = out.again ? g.run + potted.length : 0;
  g.isBreak = false;
  g.hand = null;
  if (out.foul) {
    g.hand = 'anywhere';
    const cue = g.balls[0];
    if (!cue.on) {
      Object.assign(cue, { on: true, x: HEAD_X, y: 0, moving: false });
      for (let i = 0; i < 400 && !freeSpot(g.balls, cue.x, cue.y); i++) { cue.x = HEAD_X - (i % 20) * 0.03 + 0.2; cue.y = (Math.floor(i / 20) - 10) * 0.05; }
    }
  }
  if (out.winner !== null) g.winner = out.winner;
  else if (!out.again) g.turn = them;
  return out;
}

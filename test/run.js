// Plays shots and whole matches without a screen. Run with: npm test
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { RIVALS, LEADS, newCareer, placeBet, settle } from '../js/career.js';
import { R, L, W, POCKETS, makeBall, play, rng, step, strike, DT } from '../js/physics.js';
import { newGame, judge, targets } from '../js/rules.js';
import { thinkNow } from '../js/ai.js';

const check = (name, fn) => { fn(); console.log('ok  ' + name); };

check('a stun shot stops the cue ball dead', () => {
  const b = [makeBall(0, -0.2, 0), makeBall(1, 0, 0)];
  strike(b[0], 0, 2.5, 0, -0.08);
  for (let t = 0; t < 0.6; t += DT) step(b, DT);
  assert(Math.abs(b[0].x + 2 * R) < 0.09, `cue at ${b[0].x}`);
});
check('draw comes back, follow goes forward', () => {
  const at = (top) => { const b = [makeBall(0, -0.3, 0), makeBall(1, 0, 0)]; const ev = []; strike(b[0], 0, 2.4, 0, top); let t = 0; while (t < 1.3) { step(b, DT, ev, t); t += DT; } return b[0].x; };
  assert(at(-0.45) < -0.15, `draw ${at(-0.45)}`); assert(at(0.4) > 0.05, `follow ${at(0.4)}`);
});
check('side spin changes the angle off a cushion', () => {
  const off = (side) => { const b = [makeBall(0, 0, 0)]; strike(b[0], Math.atan2(1, 0.6), 1.6, side, 0); const e = []; while (!e.length) step(b, DT, e); return b[0].vx; };
  assert(off(0.45) !== off(-0.45)); assert(Math.abs(off(0.45) - off(-0.45)) > 0.1);
});
check('straight pots drop in all six pockets', () => {
  POCKETS.forEach((p, i) => {
    const bx = p.ax - p.dx * 0.4, by = p.ay - p.dy * 0.4;
    const b = [makeBall(0, bx - p.dx * 0.25, by - p.dy * 0.25), makeBall(1, bx, by)];
    const ev = play(b, { angle: Math.atan2(p.dy, p.dx), speed: 1.6, side: 0, top: -0.2 });
    assert(ev.some((e) => e.type === 'pot' && e.a === 1 && e.p === i), `pocket ${i}`);
  });
});
check('no ball ever leaves the table or overlaps after 60 breaks', () => {
  let dropped = 0;
  for (let s = 0; s < 60; s++) {
    const g = newGame('eight', 0, rng(s));
    const ev = play(g.balls, { angle: (s - 30) * 0.0004, speed: 9.4, side: 0, top: 0 });
    dropped += ev.filter((e) => e.type === 'pot').length;
    const on = g.balls.filter((b) => b.on);
    for (const b of on) assert(Math.abs(b.x) < L + 0.05 && Math.abs(b.y) < W + 0.06, `seed ${s} ball ${b.id} at ${b.x},${b.y}`);
    for (const a of on) for (const b of on) if (a.id < b.id) assert(Math.hypot(a.x - b.x, a.y - b.y) > 2 * R - 0.001, `overlap seed ${s}`);
  }
  console.log(`    ${(dropped / 60).toFixed(2)} balls drop on an average break`);
});
check('eight-ball: early eight loses, scratch gives ball in hand', () => {
  let g = newGame('eight', 0, rng(1)); g.isBreak = false; g.groups = ['solids', 'stripes']; g.legal = targets(g);
  g.balls.find((b) => b.id === 8).on = false;
  assert.equal(judge(g, [{ type: 'ball', a: 0, b: 1, t: 0 }, { type: 'pot', a: 8, p: 0, t: 1 }]).winner, 1);
  g = newGame('eight', 0, rng(1)); g.isBreak = false; g.legal = targets(g); g.balls[0].on = false;
  const r = judge(g, [{ type: 'ball', a: 0, b: 1, t: 0 }, { type: 'pot', a: 0, p: 0, t: 1 }]);
  assert.equal(r.foul, 'Scratch'); assert.equal(g.hand, 'anywhere'); assert.equal(g.turn, 1); assert(g.balls[0].on);
});

check('every rival quote has words and a recording', () => {
  const faces = Object.entries(RIVALS).flatMap(([id, r]) => (id === 'boss' ? Object.keys(LEADS) : [r.face]).map((f) => [f, r]));
  for (const [f, r] of faces) for (const k of ['line', 'raise', 'win', 'lose', 'call', 'fold']) {
    assert(r[k], `${f} has no ${k} text`); assert(existsSync(new URL(`../audio/voice/${f}-${k}.mp3`, import.meta.url)), `missing audio ${f}-${k}`);
  }
});
check('career score counts winnings and never drops', () => {
  const s = newCareer('him'); placeBet(s, 50); settle(s, 'seat', true); assert.equal(s.earned, 50); assert.equal(s.clout, 150);
  placeBet(s, 50); settle(s, 'seat', false); assert.equal(s.earned, 50); assert.equal(s.clout, 100);
});

export function match(kind, minds, seed) {
  const rand = rng(seed), g = newGame(kind, seed % 2, rand); let shots = 0, pots = 0, fouls = 0;
  while (g.winner === null && shots < 300) {
    g.legal = targets(g);
    const s = thinkNow(g, minds[g.turn], rand);
    g.legal = targets(g);
    const r = judge(g, play(g.balls, s), s.called);
    shots++; pots += r.potted.length; fouls += !!r.foul;
  }
  return { winner: g.winner, shots, pots, fouls };
}
const N = +process.argv[2] || 6;
const weak = { sigma: 0.011, depth: 2, plan: 0.1 }, mid = { sigma: 0.004, depth: 4, plan: 0.5 }, best = { sigma: 0.0012, depth: 6, plan: 0.9 };
for (const kind of ['eight', 'nine']) for (const [n, a, b] of [['weak v mid', weak, mid], ['mid v best', mid, best]]) {
  let w = 0, shots = 0, fouls = 0, t = Date.now();
  for (let s = 0; s < N; s++) { const m = match(kind, [a, b], s + 10); assert(m.winner !== null, 'match never finished'); w += m.winner; shots += m.shots; fouls += m.fouls; }
  console.log(`ok  ${kind} ${n}: stronger won ${w}/${N}, ${(shots / N).toFixed(0)} shots, ${(fouls / N).toFixed(1)} fouls, ${((Date.now() - t) / shots).toFixed(0)}ms per shot`);
}

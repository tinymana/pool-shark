// Screens, controls and the flow of a match.
import { R, L, W, DT, HEAD_X, MAX_SPEED, POCKETS, step, strike, trace, freeSpot } from './physics.js';
import { newGame, judge, targets, isStripe, groupOf } from './rules.js';
import { think, chances } from './ai.js';
import { TableView, ballColor } from './table.js';
import { sfx, wake, isMuted, setMuted, musicOn, setMusic, mix, speak, hush } from './sound.js';
import * as C from './career.js';

const $ = (q, el = document) => el.querySelector(q), ui = $('#ui'), pop = $('#pop'), hud = $('#hud'), fmt = C.fmt;
const face = (f) => `art/face-${f}.jpg`;
let save = C.load(), view = null, M = null;               // M is the match in play
if (save && save.bet) { save.bet = 0; save.losses++; save.streak = 0; C.save(save); save.walked = true; } // left mid-match: the stake stays

const touchy = matchMedia('(hover: none)').matches;

/* ---------- screens ---------- */
function title() {
  M = null; hush(); mix(0.3); hud.hidden = true; pop.hidden = true;
  ui.innerHTML = `<section class="title">${C.best().score ? `<p class="best">Best career: <b class="num">${fmt(C.best().score)}</b> earned by ${C.best().name}</p>` : ''}<img class="mark" src="art/logo.webp" alt="Pool Shark">
    <nav><button class="btn teal" id="go">${save ? 'Back to the tables' : 'Start hustling'}</button>
    <button class="btn line" id="two">Two players</button>${save ? '<button class="btn line" id="fresh">New shark</button>' : ''}<a class="btn line" href="index.html">Website</a></nav></section>`;
  $('#go').onclick = () => { wake(); save ? city() : pick(); };
  $('#two').onclick = () => { wake(); twoUp(); };
  if (save) $('#fresh').onclick = () => ask('Start over?', 'Your clout, titles and cues will be gone for good. Your best career score stays on the title screen.', [['Start over', 'red', pick], ['Keep playing', 'line', closePop]]);
}
function pick() {
  closePop();
  ui.innerHTML = `<section class="pick"><h1>Who's hustling?</h1>${Object.entries(C.LEADS).map(([k, l]) => `<button data-k="${k}"><h2>${l.name}</h2><span>${l.blurb}</span></button>`).join('')}</section>`;
  ui.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { save = C.newCareer(b.dataset.k); C.save(save); city(); }; });
}
function city(h = save.hall) {
  M = null; hud.hidden = true; closePop(); save.hall = h; C.save(save);
  const hall = C.HALLS[h], lock = C.lockOf(save, h), broke = save.clout < 10;
  const place = C.board(save).findIndex((p) => p.you) + 1;
  document.documentElement.style.setProperty('--glow', '#' + hall.glow.toString(16).padStart(6, '0'));
  ui.innerHTML = `<section class="city"><div class="bar"><button id="home" aria-label="Title screen"><img src="art/logo.webp" alt="Pool Shark"></button>
      <div class="you"><b class="num">${fmt(save.clout)} clout</b><span>${C.rankOf(save)}, number ${place} in the city</span><span class="score">Career score <b class="num">${fmt(save.earned)}</b></span></div></div>
    <div class="hall"><div class="halls">${C.HALLS.map((k, i) => `<button data-h="${i}" aria-pressed="${i === h}" class="${C.lockOf(save, i) ? 'shut' : ''} ${save.titles.includes(k.id) ? 'won' : ''}">${k.name}</button>`).join('')}</div>
      <header><h1>${hall.name}</h1><p>${hall.where}. Bets ${fmt(hall.min)} to ${fmt(hall.max)}.</p></header>
      ${lock ? `<p class="shutmsg">${lock}</p>` : `<div class="crew ${hall.crew.length < 2 ? 'solo' : ''}">${hall.crew.map((id) => {
        const r = C.rival(save, id), dry = C.maxBet(save, hall, r) < hall.min, why = save.clout < hall.min ? `Needs ${hall.min} clout to sit down` : 'Cleaned out. Back in a few matches.';
        return `<button class="foe" data-r="${id}" ${dry ? 'disabled' : ''} style="background-image:url(${face(r.face)})">${hall.title === id ? `<span class="tag">${save.titles.includes(hall.id) ? 'Beaten for the title' : 'House title'}</span>` : ''}
          <h3>${r.name}</h3><p>${r.game === 'eight' ? 'Eight-ball' : 'Nine-ball'}${r.race > 1 ? `, first to ${r.race}` : ''}. ${dry ? why : `Pays <em>${r.pays.toFixed(2)} to 1</em>`}</p>${r.w + r.l ? `<p>You ${r.w}, them ${r.l}</p>` : ''}</button>`; }).join('')}</div>`}
      <div class="more"><button id="solo">${broke ? 'Flat broke? Run the rack for clout' : 'Run the rack solo'}</button><button id="cues">Cue: ${C.cueOf(save).name}</button><button id="how">How to play</button><button id="mute">${isMuted() ? 'Sound off' : 'Sound on'}</button><button id="band">${musicOn() ? 'Music on' : 'Music off'}</button></div></div>
    <aside class="side"><h2>The Board</h2><ol>${C.board(save).map((p, i) => `<li class="${p.you ? 'you' : ''}"><i>${i + 1}</i><img src="${face(p.face)}" alt=""><span>${p.name}</span><i class="num">${fmt(p.clout)}</i></li>`).join('')}</ol></aside></section>`;
  $('#home').onclick = title;
  ui.querySelectorAll('[data-h]').forEach((b) => { b.onclick = () => city(+b.dataset.h); });
  ui.querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => betting(b.dataset.r); });
  $('#solo').onclick = soloRun; $('#cues').onclick = cueRack; $('#how').onclick = how;
  $('#mute').onclick = (e) => { setMuted(!isMuted()); e.target.textContent = isMuted() ? 'Sound off' : 'Sound on'; };
  $('#band').onclick = (e) => { wake(); setMusic(!musicOn()); e.target.textContent = musicOn() ? 'Music on' : 'Music off'; };
  mix(0.3);
  if (save.walked) { delete save.walked; C.save(save); ask('You walked out', 'You left in the middle of a match. The clout you had on the rail stayed there.', [['Fair enough', '', closePop]]); }
}
function show(html) { pop.innerHTML = `<div class="card" role="dialog">${html}</div>`; pop.hidden = false; const b = $('.btn', pop); b?.focus({ preventScroll: true }); }
function closePop() { pop.hidden = true; pop.innerHTML = ''; hush(); }
function ask(h, p, acts, extra = '') {
  show(`<h2>${h}</h2><p class="quote">${p}</p>${extra}<div class="acts">${acts.map(([t, c], i) => `<button class="btn ${c}" data-i="${i}">${t}</button>`).join('')}</div>`);
  pop.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => acts[+b.dataset.i][2](); });
}

function betting(id) {
  const hall = C.HALLS[save.hall], r = C.rival(save, id), hi = C.maxBet(save, hall, r), lo = hall.min;
  let bet = Math.max(lo, Math.min(hi, Math.round(save.clout * 0.25)));
  show(`<div class="faces"><img src="${face(r.face)}" alt=""><div><h2>${r.name}</h2><p class="quote">“${r.line}”</p></div></div>
    <div class="bet"><b class="big num" id="amt"></b><span id="pay"></span></div>
    <input type="range" id="range" min="${lo}" max="${hi}" value="${bet}" aria-label="Your bet">
    <div class="presets">${[['Table minimum', lo], ['A quarter', save.clout / 4], ['Half', save.clout / 2], [hi === save.clout ? 'Everything' : 'Table limit', hi]].map(([t, n]) => `<button data-n="${Math.max(lo, Math.min(hi, Math.floor(n)))}">${t}</button>`).join('')}</div>
    <div class="acts"><button class="btn teal" id="up">Put it up</button><button class="btn line" id="no">Not tonight</button></div>`);
  wake(); speak(r.face, 'line');
  const range = $('#range'), paint = () => { bet = +range.value; $('#amt').textContent = fmt(bet); $('#pay').textContent = `clout to win ${fmt(bet * r.pays)}`; range.style.setProperty('--p', `${hi > lo ? (bet - lo) / (hi - lo) * 100 : 100}%`); };
  range.oninput = paint; paint();
  pop.querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => { range.value = b.dataset.n; sfx.chips(); paint(); }; });
  $('#no').onclick = closePop;
  $('#up').onclick = () => { wake(); sfx.chips(); C.placeBet(save, bet); start({ kind: r.game, race: r.race, rival: r, hall, stake: bet }); };
}
function cueRack() {
  show(`<h2>Your cues</h2><div class="cues">${C.CUES.map((c) => { const own = save.cues.includes(c.id), hex = (n) => '#' + n.toString(16).padStart(6, '0'); return `<button data-c="${c.id}" aria-pressed="${save.cue === c.id}" ${own ? '' : 'disabled'}><b>${c.name}</b><small>${own ? `Sight ${Math.round(c.aim * 100)} cm` : c.from}</small><small>Power ${Math.round(c.power * 100)}, spin ${Math.round(c.spin * 100)}</small><i style="background:linear-gradient(90deg,#2f7fc4 1.5%,#f3ead6 1.5% 4%,${hex(c.shaft)} 4% 52%,#c58d45 52% 53%,${hex(c.butt)} 53% 68%,${hex(c.wrap)} 68% 88%,${hex(c.butt)} 88%)"></i></button>`; }).join('')}</div><div class="acts"><button class="btn" id="ok">Done</button></div>`);
  pop.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { save.cue = b.dataset.c; C.save(save); cueRack(); }; });
  $('#ok').onclick = () => city();
}
function how() {
  show(`<h2>How to play</h2><ul>
    <li><b>Aim:</b> ${touchy ? 'drag on the table to turn the cue, or tap a spot to point at it.' : 'move the mouse. Scroll or use the left and right arrows for a hair more.'}</li>
    <li><b>Shoot:</b> ${touchy ? 'pull down on the power bar and let go.' : 'hold the button, pull back, let go. The power bar works too.'}</li>
    <li><b>Spin:</b> tap the white ball at the bottom left. Low draws the cue ball back, high follows through, the sides bend it off cushions.</li>
    <li><b>Raise:</b> on your turn, double the stake. They match it or fold and hand you the pot. Then it is their turn to raise.</li>
    <li><b>Show off:</b> banks, combos, kicks and long runs earn clout from the crowd, win or lose.</li>
    <li><b>Career score:</b> every bit of clout you ever earn, added up. Losing a bet never lowers it.</li>
    <li><b>Hustle:</b> beat someone and they pay less next time. Lose to them and they get cocky and pay more.</li>
    </ul><div class="acts"><button class="btn" id="ok">Got it</button></div>`);
  $('#ok').onclick = closePop;
}
const soloRun = () => { wake(); start({ kind: 'run', race: 1, hall: C.HALLS[save.hall], stake: 0 }); };
const twoUp = () => ask('Two players', 'Pass the mouse or the phone. No clout on the line.', [['Eight-ball', 'teal', () => start({ kind: 'eight', race: 1, two: true, hall: C.HALLS[0], stake: 0 })], ['Nine-ball', 'teal', () => start({ kind: 'nine', race: 1, two: true, hall: C.HALLS[0], stake: 0 })], ['Back', 'line', closePop]]);

/* ---------- the match ---------- */
function start(o) {
  ui.innerHTML = ''; closePop(); hud.hidden = false;
  if (!view) { view = new TableView($('#table')); addEventListener('resize', () => view.fit()); }
  document.documentElement.style.setProperty('--glow', '#' + o.hall.glow.toString(16).padStart(6, '0'));
  const cue = save ? C.cueOf(save) : C.CUES[2], me = save ? C.LEADS[save.lead] : { name: 'Player one', face: 'him' };
  M = { ...o, cue: o.two ? C.CUES[2] : cue, score: [0, 0], breaker: Math.random() < 0.5 || !o.rival ? 0 : 1, raiser: null, raises: 0, crowd: 0, phase: 'wait', angle: 0, pull: 0, side: 0, top: 0, call: null, lockCall: null, bestRun: 0, acc: 0 };
  M.names = o.two ? ['Player one', 'Player two'] : [me.name, o.rival?.name];
  const f = o.two ? ['him', 'her'] : [me.face, o.rival?.face];
  view.setHall(o.hall); view.setCue(M.cue);
  [0, 1].forEach((i) => { const s = $('#seat' + i); s.hidden = !M.names[i]; if (M.names[i]) { $('img', s).src = face(f[i]); $('b', s).textContent = M.names[i]; } });
  mix(0.16);
  newRack();
}
function newRack() {
  M.g = newGame(M.kind, M.breaker); M.balls = M.g.balls; view.setBalls(M.balls); M.angle = 0; M.raiser = null;
  hint(M.kind === 'run' ? 'Each ball in a row pays one more clout than the last. Miss and it is over.' : touchy ? 'Drag to aim. Pull the power bar down and let go.' : 'Aim with the mouse. Hold, pull back and let go to break.', 9000);
  turn();
}
const human = () => M.two || !M.rival || M.g.turn === 0;

async function turn() {
  const m = M, g = m.g; g.legal = targets(g);
  m.side = m.top = 0; m.pull = 0; m.lockCall = null; m.call = null; paintSpin(); paintHud();
  view.callPocket(-1);
  if (human()) {
    m.phase = 'aim'; m.handled = false;
    aimAtNearest();
    if (g.hand === 'anywhere') { say('Ball in hand', 'Drag the cue ball anywhere'); }
    refresh(); return;
  }
  m.phase = 'think'; view.showAim(null); $('#power').classList.add('off');
  await wait(500); if (M !== m) return;
  // does the rival want more on it?
  if (!g.isBreak && m.raiser !== 1 && m.raises < 3 && save.clout >= m.stake && m.stake) {
    const p = chances(g, 1);
    if (p > 0.66 && Math.random() < m.rival.nerve * (p > 0.95 ? 0.3 : 0.8)) { if (!(await rivalRaise())) return; if (M !== m) return; }
  }
  const it = think(g, m.rival), t0 = performance.now(); let r;
  for (;;) { const f = performance.now(); do { r = it.next(); } while (!r.done && performance.now() - f < 7); if (r.done) break; await frame(); if (M !== m) return; }
  const s = r.value; m.side = s.side; m.top = s.top; m.call = s.called;
  if (g.legal[0] === 8 && g.kind === 'eight' && s.called !== null) view.callPocket(s.called);
  view.sync(m.balls, 0);
  // swing the cue round, settle, stroke
  let a0 = m.angle, d = Math.atan2(Math.sin(s.angle - a0), Math.cos(s.angle - a0)); const swing = 550 + Math.max(0, 500 - (performance.now() - t0)) + Math.random() * 400;
  await tween(swing, (k) => { m.angle = a0 + d * (1 - (1 - k) ** 3); refresh(true); }); if (M !== m) return;
  const p = Math.min(1, s.speed / 6);
  await tween(420, (k) => { m.pull = Math.sin(k * Math.PI) * 0.25 * p; refresh(true); }); await tween(380, (k) => { m.pull = k * (0.3 + 0.7 * p); refresh(true); }); if (M !== m) return;
  shoot(s.speed);
}
async function rivalRaise() {
  const m = M, to = m.stake * 2; speak(m.rival.face, 'raise');
  return new Promise((ok) => ask(`${m.rival.name} raises`, `“${m.rival.raise}”`, [
    [`Match it: ${fmt(to)}`, 'teal', () => { closePop(); C.placeBet(save, m.stake); m.stake = to; m.raiser = 1; m.raises++; sfx.chips(); paintHud(); ok(true); }],
    [`Fold and lose ${fmt(m.stake)}`, 'line', () => { closePop(); ok(false); finish(1, 'You folded'); }]],
  `<table><tr><td>On the rail now</td><td>${fmt(m.stake)}</td></tr><tr><td>Left in your pocket</td><td>${fmt(save.clout)}</td></tr></table>`));
}
function playerRaise() {
  const m = M; if (m.phase !== 'aim' || !canRaise()) return;
  const p = chances(m.g, 1), floor = 0.27 - m.rival.nerve * 0.14 + (Math.random() - 0.5) * 0.1;
  sfx.chips();
  if (p < floor) { finish(0, `${m.rival.name} folded`, true); return; }
  C.placeBet(save, m.stake); m.stake *= 2; m.raiser = 0; m.raises++; say(`${fmt(m.stake)} on the rail`); talk(m.rival.call, 2600); speak(m.rival.face, 'call'); paintHud();
}
const canRaise = () => M.rival && M.stake && !M.g.isBreak && M.raiser !== 0 && M.raises < 3 && save.clout >= M.stake && C.rival(save, M.rival.id).clout >= M.stake * 2 * M.rival.pays;

function shoot(speed) {
  const m = M, g = m.g, cue = m.balls[0];
  m.phase = 'roll'; m.events = []; m.seen = 0; m.t = 0; m.acc = 0; g.hand = null; g.isBreak || hint('');
  sfx.strike(Math.min(1, speed / 7)); strike(cue, m.angle, speed, m.side, m.top); m.pull = 0; m.after = 0;
  $('#power').classList.add('off'); view.showAim(null); view.kitchen.visible = false; paintHud();
}
function settleShot() {
  const m = M, g = m.g; m.phase = 'wait';
  for (const b of m.balls) { b.vx = b.vy = b.wx = b.wy = b.wz = 0; b.moving = false; }
  const wasBreak = g.isBreak, r = judge(g, m.events, m.call), me = r.winner === null && !r.again ? 1 - g.turn : g.turn;
  view.sync(m.balls, 0); view.callPocket(-1);
  if (g.kind === 'run') { m.bestRun = g.count; paintHud(); if (r.winner !== null) return soloOver(r); if (r.potted.length) say(`${g.count} down`, `+${soloPay(g.count)} clout so far`); return later(500, turn); }
  // crowd clout
  let bonus = 0; const why = [];
  if (me === 0 && !m.two && !r.foul && save) {
    const u = Math.max(4, m.hall.min * 0.4), names = { bank: ['Bank shot', 1], combo: ['Combo', 1.2], kick: ['Kick shot', 1.6], double: ['Two in one', 1] };
    for (const s of new Set(r.style)) { bonus += names[s][1] * u; why.push(names[s][0]); }
    if (g.run >= 3 && !wasBreak) { bonus += u * (g.run - 2) * 0.4; why.push(`${g.run} in a row`); }
    bonus = Math.round(bonus); if (bonus) { C.addClout(save, bonus); m.crowd += bonus; }
    save.bestRun = Math.max(save.bestRun, g.run);
  }
  paintHud();
  if (r.winner !== null) return later(500, () => rackOver(r.winner, r.msg));
  if (r.foul) say(r.foul, `${m.names[g.turn]} gets ball in hand`);
  else if (r.assigned) say(`${m.names[me]}: ${r.assigned}`, why.length ? `${why.join(', ')} +${bonus} clout` : '');
  else if (bonus) say(why.join(', '), `+${bonus} clout from the crowd`);
  later(r.foul || r.assigned || bonus ? 900 : 350, turn);
}
function rackOver(w, msg) {
  const m = M; m.score[w]++; paintHud();
  if (m.score[w] >= m.race) return finish(w, msg);
  m.breaker = w; say(`${m.names[w]} takes the rack`, `${m.score[0]} to ${m.score[1]}${msg ? `. ${msg}.` : ''}`); later(1900, newRack);
}
function finish(w, msg = '', folded = false) {
  const m = M; m.phase = 'over'; view.showAim(null); $('#power').classList.add('off');
  if (m.two) return ask(`${m.names[w]} wins`, msg, [['Again', 'teal', () => start({ kind: m.kind, race: 1, two: true, hall: m.hall, stake: 0 })], ['Done', 'line', title]]);
  const r = C.settle(save, m.rival.id, w === 0), won = w === 0; won ? sfx.win() : sfx.lose();
  const rows = [[won ? 'Your stake back' : 'Left on the rail', won ? r.stake : -r.stake], ...(won ? [['Winnings', r.gain]] : []), ...(m.crowd ? [['From the crowd', m.crowd]] : [])];
  const head = r.crowned ? 'You are the Pool Shark' : r.title ? `${r.title} is yours` : won ? 'You took them' : save.clout < 10 ? 'Cleaned out' : 'They took you';
  const quote = folded ? 'fold' : won ? 'lose' : 'win';
  later(700, () => {
    setTimeout(() => { if (M === m) speak(m.rival.face, quote); }, 500);
    ask(head, `${msg ? msg + '. ' : ''}“${m.rival[quote]}”`, [[r.crowned ? 'Take a bow' : 'Back to the city', 'teal', () => city()], ...(C.maxBet(save, m.hall, C.rival(save, m.rival.id)) >= m.hall.min ? [['Run it back', 'line', () => { city(); betting(m.rival.id); }]] : [])],
      `<p class="big num ${won ? '' : 'bad'}">${won ? '+' : '−'}${fmt(won ? r.gain : r.stake)}</p><table>${rows.map(([a, b]) => `<tr><td>${a}</td><td class="num">${b > 0 ? '+' : '−'}${fmt(Math.abs(b))}</td></tr>`).join('')}<tr><td>Your clout</td><td class="num">${fmt(save.clout)}</td></tr><tr><td>Career score</td><td class="num">${fmt(save.earned)}</td></tr></table>${r.cue ? `<p style="margin-top:14px">New cue: <b>${r.cue.name}</b>. It sees ${Math.round(r.cue.aim * 100)} cm down the line.</p>` : ''}`);
  });
}
const soloPay = (n) => n * (n + 1) / 2;
function soloOver(r) {
  const n = M.g.count, pay = soloPay(n); M.phase = 'over'; view.showAim(null); $('#power').classList.add('off');
  const best = n > save.solo; if (best) save.solo = n; C.addClout(save, pay); pay ? sfx.win() : sfx.lose();
  later(500, () => ask(n === 15 ? 'You ran the rack' : `${n} ${n === 1 ? 'ball' : 'balls'}`, r.foul ? r.foul + '.' : best && n ? 'Your best run yet.' : `Your best is ${save.solo}.`, [['Rack them again', 'teal', soloRun], ['Back to the city', 'line', () => city()]], `<p class="big num">+${pay}</p>`));
}

/* ---------- match display ---------- */
function paintHud() {
  const m = M, g = m.g, live = m.phase !== 'over';
  const dot = (i) => `<i class="${isStripe(i) && m.kind !== 'nine' || i === 9 ? 's' : ''}" style="--c:${ballColor(i)}"></i>`;
  [0, 1].forEach((i) => {
    if (!m.names[i]) return; const s = $('#seat' + i); s.classList.toggle('on', live && g.turn === i);
    const pts = m.race > 1 ? `<em>${m.score[i]} of ${m.race}</em>` : '';
    let t = ''; const on = g.balls.filter((b) => b.on && b.id).map((b) => b.id).sort((a, b) => a - b);
    if (m.kind === 'nine') t = g.turn === i ? on.map(dot).join('') : ''; else if (m.kind === 'eight') { const mine = on.filter((k) => groupOf(k) === g.groups[i]); t = g.groups[i] ? (mine.length ? mine : [8]).map(dot).join('') : ''; } else t = `<em>${g.count} potted, best ${save.solo}</em>`;
    $('.tray', s).innerHTML = pts + t;
  });
  $('#stake').innerHTML = m.stake ? `<b class="num">${fmt(m.stake)}</b><small>to win ${fmt(m.stake * m.rival.pays)}</small>` : m.kind === 'run' ? `<b class="num">+${soloPay(g.count)}</b><small>clout</small>` : '';
  const rb = $('#raise'); rb.hidden = !(m.phase === 'aim' && human() && canRaise()); rb.textContent = `Raise to ${fmt(m.stake * 2)}`;
}
let sayT, talkT, hintT;
function say(t, sub = '') { const e = $('#say'); e.innerHTML = `${t}${sub ? `<small>${sub}</small>` : ''}`; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), 1700); }
function talk(t, ms) { const e = $('#talk'); e.textContent = t; e.classList.add('on'); clearTimeout(talkT); talkT = setTimeout(() => e.classList.remove('on'), ms); }
function hint(t, ms) { const e = $('#hint'); e.textContent = t; clearTimeout(hintT); if (ms) hintT = setTimeout(() => { e.textContent = ''; }, ms); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), frame = () => new Promise(requestAnimationFrame);
const later = (ms, fn) => { const m = M; setTimeout(() => { if (M === m) fn(); }, ms); };
async function tween(ms, fn) { const m = M, t0 = performance.now(); for (;;) { const k = Math.min(1, (performance.now() - t0) / ms); fn(k); if (k >= 1) return; await frame(); if (M !== m) return; } }

function aimAtNearest() {
  const c = M.balls[0]; let b = null, best = 9;
  for (const id of M.g.legal) { const k = M.balls.find((o) => o.id === id), d = Math.hypot(k.x - c.x, k.y - c.y); if (d < best) { best = d; b = k; } }
  if (b) M.angle = Math.atan2(b.y - c.y, b.x - c.x);
}
function refresh(rival = false) {
  const m = M, c = m.balls[0], g = m.g, hit = trace(m.balls, c.x, c.y, m.angle);
  const bad = !!hit.ball && !g.isBreak && g.kind !== 'run' && !g.legal.includes(hit.ball.id);
  view.showAim({ x: c.x, y: c.y, angle: m.angle, hit: rival ? null : hit, pull: m.pull, side: m.side, top: m.top, bad, len: m.cue.aim });
  if (rival) return;
  // on the eight, call the pocket it is heading for (tap a pocket to insist)
  if (g.kind === 'eight' && g.legal[0] === 8 && g.legal.length === 1) {
    if (m.lockCall !== null) m.call = m.lockCall;
    else if (hit.ball?.id === 8) { let bst = -2; POCKETS.forEach((p, i) => { const dx = p.ax - hit.ball.x, dy = p.ay - hit.ball.y, d = (dx * hit.ox + dy * hit.oy) / Math.hypot(dx, dy); if (d > bst) { bst = d; m.call = i; } }); }
    view.callPocket(m.call ?? -1); hint('Eight goes in the lit pocket. Tap another to change it.');
  }
  $('#power').classList.toggle('off', m.phase !== 'aim'); $('#power').style.setProperty('--p', `${m.pull * 100}%`); $('#power').setAttribute('aria-valuenow', Math.round(m.pull * 100));
  view.kitchen.visible = g.hand === 'kitchen';
}
const release = () => { const m = M, p = m.pull; if (p < 0.04) { m.pull = 0; refresh(); return; } shoot(Math.max(0.35, p ** 1.6 * MAX_SPEED * m.cue.power)); };

/* ---------- controls ---------- */
const cv = $('#table'); let drag = null;
const aiming = () => M && M.phase === 'aim' && pop.hidden;
function pointAt(e) { const p = view.pick(e.clientX, e.clientY), c = M.balls[0]; if (p && Math.hypot(p.x - c.x, p.y - c.y) > R) M.angle = Math.atan2(p.y - c.y, p.x - c.x); }
cv.addEventListener('pointerdown', (e) => {
  if (!aiming()) { if (M?.phase === 'roll') M.fast = true; return; }
  cv.setPointerCapture(e.pointerId); const p = view.pick(e.clientX, e.clientY), c = M.balls[0]; if (!p) return;
  if (M.g.legal[0] === 8 && M.g.kind === 'eight') { const i = POCKETS.findIndex((k) => Math.hypot(k.x - p.x, k.y - p.y) < 0.085); if (i >= 0) { M.lockCall = i; refresh(); return; } }
  if (M.g.hand && Math.hypot(p.x - c.x, p.y - c.y) < (e.pointerType === 'mouse' ? 0.05 : 0.11)) { drag = { kind: 'place', x: c.x, y: c.y }; return; }
  if (view.mode === 'cue' || e.pointerType !== 'mouse') drag = { kind: 'turn', x: e.clientX, y: e.clientY, a: Math.atan2(p.y - c.y, p.x - c.x), moved: 0 };
  else drag = { kind: 'pull', x: e.clientX, y: e.clientY };
});
cv.addEventListener('pointermove', (e) => {
  if (!aiming()) return;
  if (!drag) { if (e.pointerType === 'mouse' && view.mode === 'over') { const p = view.pick(e.clientX, e.clientY), c = M.balls[0]; cv.style.cursor = M.g.hand && p && Math.hypot(p.x - c.x, p.y - c.y) < 0.05 ? 'grab' : 'crosshair'; pointAt(e); refresh(); } return; }
  const p = view.pick(e.clientX, e.clientY), c = M.balls[0];
  if (drag.kind === 'place') {
    if (!p) return; const x = Math.max(-L + R, Math.min(M.g.hand === 'kitchen' ? HEAD_X : L - R, p.x)), y = Math.max(-W + R, Math.min(W - R, p.y));
    if (freeSpot(M.balls, x, y)) { c.x = x; c.y = y; view.sync(M.balls, 0); } refresh();
  } else if (drag.kind === 'pull') { M.pull = Math.min(1, Math.hypot(e.clientX - drag.x, e.clientY - drag.y) / Math.min(300, innerHeight * 0.4)); refresh(); }
  else {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
    if (view.mode === 'cue') M.angle -= dx * 0.0022;
    else if (p) { const a = Math.atan2(p.y - c.y, p.x - c.x), d = Math.atan2(Math.sin(a - drag.a), Math.cos(a - drag.a)); drag.a = a; M.angle += d * 0.6; }
    refresh();
  }
});
const up = (e) => {
  const d = drag; drag = null; if (M) M.fast = false; if (!d || !aiming()) return;
  if (d.kind === 'pull') e.type === 'pointercancel' ? ((M.pull = 0), refresh()) : release();
  else if (d.kind === 'turn' && d.moved < 8) { pointAt(e); refresh(); }
  else if (d.kind === 'place') { if (!M.g.isBreak) aimAtNearest(); refresh(); }
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', (e) => { if (aiming()) { e.preventDefault(); M.angle += Math.sign(e.deltaY) * 0.0009; refresh(); } }, { passive: false });
const pw = $('#power'); let pd = null;
pw.addEventListener('pointerdown', (e) => { if (aiming()) { pw.setPointerCapture(e.pointerId); pd = e.clientY; } });
pw.addEventListener('pointermove', (e) => { if (pd !== null && aiming()) { M.pull = Math.max(0, Math.min(1, (e.clientY - pd) / (pw.clientHeight * 0.85))); refresh(); } });
pw.addEventListener('pointerup', () => { if (pd !== null) { pd = null; if (aiming()) release(); } });
pw.addEventListener('pointercancel', () => { pd = null; if (aiming()) { M.pull = 0; refresh(); } });
const keys = {};
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && M && pop.hidden) { matchMenu(); return; }
  if (!aiming() || e.target.matches?.('button:focus-visible')) return;
  if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (e.key === 'v') swap(); if (e.key === 'r') playerRaise();
  if (!keys[e.key]) keys[e.key] = performance.now();
});
addEventListener('keyup', (e) => { const had = keys[e.key]; delete keys[e.key]; if (e.key === ' ' && had && aiming() && M.pull) release(); });
addEventListener('blur', () => { for (const k in keys) delete keys[k]; });

function swap() { view.setMode(view.mode === 'over' ? 'cue' : 'over'); $('#view').textContent = view.mode === 'over' ? 'Low view' : 'High view'; if (view.mode === 'cue') hint('Drag to turn. Use the power bar or hold space to shoot.', 5000); }
$('#view').onclick = swap; $('#raise').onclick = playerRaise; $('#menu').onclick = matchMenu;
function matchMenu() {
  if (M.phase === 'over') return;
  const m = M; ask('Hold on', m.stake ? `${fmt(m.stake)} clout is on the rail. Walk out and it stays there.` : 'Nothing on the line.', [['Keep playing', 'teal', closePop], [isMuted() ? 'Turn sound on' : 'Turn sound off', 'line', () => { setMuted(!isMuted()); matchMenu(); }],
    ['Walk out', 'red', () => { if (m.two) return title(); if (m.stake) C.settle(save, m.rival.id, false); city(); }]]);
}
function paintSpin() { const i = $('#spin i'); i.style.left = `${50 + M.side * 90}%`; i.style.top = `${50 - M.top * 90}%`; }
$('#spin').onclick = () => {
  if (!aiming()) return; const lim = 0.48 * M.cue.spin;
  show('<h2>Spin</h2><p class="quote">Pick where the tip hits.</p><div id="ball"><i></i></div><div class="acts"><button class="btn" id="ok">Set</button><button class="btn line" id="mid">Centre</button></div>');
  const b = $('#ball'), i = $('i', b), draw = () => { i.style.left = `${50 + M.side * 90}%`; i.style.top = `${50 - M.top * 90}%`; paintSpin(); refresh(); };
  const set = (e) => { const r = b.getBoundingClientRect(); let x = ((e.clientX - r.left) / r.width - 0.5) / 0.9, y = -((e.clientY - r.top) / r.height - 0.5) / 0.9; const k = Math.hypot(x, y); if (k > lim) { x *= lim / k; y *= lim / k; } M.side = x; M.top = y; draw(); };
  b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); set(e); }; b.onpointermove = (e) => { if (e.buttons) set(e); };
  $('#ok').onclick = closePop; $('#mid').onclick = () => { M.side = M.top = 0; draw(); }; draw();
};

/* ---------- the clock ---------- */
let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(0.12, (now - last) / 1000); last = now;
  if (!M || !view) return;
  if (M.phase === 'aim' && pop.hidden) {
    const d = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0);
    if (d) { const held = (now - (keys.ArrowLeft || keys.ArrowRight)) / 1000; M.angle += d * dt * Math.min(0.9, 0.02 + held * held * 0.35); refresh(); }
    if (keys[' ']) { M.pull = Math.min(1, (now - keys[' ']) / 1500); refresh(); }
  }
  if (M.phase === 'roll') advance(dt * (M.fast ? 3 : 1));
  const c = M.balls[0]; view.handRing.visible = M.phase === 'aim' && !!M.g.hand; if (view.handRing.visible) view.handRing.position.set(c.x, 0.004, -c.y);
  if (M.phase !== 'roll') view.follow(c.x, c.y, M.angle, dt);
  view.render(dt, now / 1000);
}
function advance(dt) {
  const m = M; m.acc += dt; let live = true, n = 0;
  while (m.acc >= DT) { m.acc -= DT; m.t += DT; live = step(m.balls, DT, m.events, m.t); n++; if (!live) break; }
  view.sync(m.balls, n * DT);
  for (; m.seen < m.events.length; m.seen++) { const e = m.events[m.seen]; if (e.type === 'ball') sfx.ball(e.v); else if (e.type === 'cushion') sfx.cushion(e.v); else { sfx.pot(); view.drop(e); } }
  if (!live || m.t > 30) { m.after += dt; if (m.after > 0.25 || m.t > 30) settleShot(); }
}
requestAnimationFrame(tick);
document.fonts?.load('700 90px "Barlow Condensed"');
window.poolShark = { get match() { return M; }, get save() { return save; }, get view() { return view; }, advance, city, shoot, turn };
title();

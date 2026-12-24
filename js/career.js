// The city: halls, rivals, cues, and the clout ledger.
export const START_CLOUT = 100;

export const HALLS = [
  { id: 'shallows', name: 'The Shallows', where: 'Under a laundromat on Dock Street', gate: 0, min: 10, max: 50, cloth: 0x055c48, glow: 0x19d3bd, crew: ['cap', 'seat', 'hunch'], title: 'cap' },
  { id: 'reef', name: 'The Reef', where: 'Back room of a fish market', gate: 300, min: 25, max: 200, cloth: 0x08506e, glow: 0x2fb7ff, crew: ['lean', 'arms', 'shade'], title: 'shade' },
  { id: 'riptide', name: 'Riptide', where: 'Fourth floor, no sign on the door', gate: 1000, min: 100, max: 600, cloth: 0x741023, glow: 0xff3b57, crew: ['brim', 'cool', 'fold'], title: 'fold' },
  { id: 'trench', name: 'The Trench', where: 'An old bank vault downtown', gate: 3000, min: 250, max: 2000, cloth: 0x252d66, glow: 0x7f8bff, crew: ['dock', 'vest', 'beard'], title: 'beard' },
  { id: 'deep', name: 'The Deep End', where: 'Top of the tower. One table.', gate: 8000, min: 1000, max: 10000, cloth: 0x24272a, glow: 0xe8b75e, crew: ['boss'], title: 'boss' },
];

// sigma: how steady the hand is (smaller is better). nerve: how happily they raise and call.
// Every quote has a recording in audio/voice/<face>-<line|raise|win|lose|call|fold>.mp3. Change the words, re-record the line.
export const RIVALS = {
  hunch: { name: 'Quiet Lou', face: 'hunch', game: 'eight', race: 1, sigma: 0.0145, depth: 2, plan: 0.05, nerve: 0.15, clout: 180, pays: 0.8, line: "I mostly come for the heating.", win: 'Huh. Look at that.', lose: 'Yeah, that sounds right.', raise: 'Maybe... double it? Is that allowed?', call: "Oh. Um. Okay.", fold: "No, no. You have it." },
  seat: { name: 'Penny Tide', face: 'seat', game: 'nine', race: 1, sigma: 0.0115, depth: 2, plan: 0.1, nerve: 0.4, clout: 260, pays: 1, line: 'Nine-ball. Loser gets the coffees.', win: 'Two sugars.', lose: 'You were nicer when you were losing.', raise: 'Double. And a pastry.', call: "Fine. Large coffee.", fold: "Ugh. Keep it." },
  cap: { name: 'Dockside Danny', face: 'cap', game: 'eight', race: 1, sigma: 0.009, depth: 3, plan: 0.25, nerve: 0.5, clout: 450, pays: 1.3, line: 'My hall. My table. My clout.', win: 'Door sticks. Push hard.', lose: 'Take the cue. Tell nobody.', raise: 'You look nervous. Double.', call: "Your funeral. Matched.", fold: "Nah. Take it." },
  lean: { name: 'Eddie Overdue', face: 'lean', game: 'nine', race: 1, sigma: 0.0078, depth: 3, plan: 0.25, nerve: 0.75, clout: 700, pays: 1, line: 'I owe three people in this room. Rack them.', win: 'One down, two to go.', lose: 'Now I owe four.', raise: 'Double it. I need this.', call: "Yes! Yes. Matched.", fold: "I can't. I really can't." },
  arms: { name: 'Vera Coral', face: 'arms', game: 'eight', race: 1, sigma: 0.0066, depth: 4, plan: 0.4, nerve: 0.35, clout: 1100, pays: 1.1, line: "I've watched you play. It was short.", win: 'Shorter than I remembered.', lose: 'Fine. You practised.', raise: "I'd like to double. I'd like you to panic.", call: "Brave. Matched.", fold: "I know when to leave." },
  shade: { name: 'Mr. Lantern', face: 'shade', game: 'nine', race: 2, sigma: 0.0056, depth: 4, plan: 0.5, nerve: 0.5, clout: 1800, pays: 1.4, line: 'The glasses stay on.', win: 'I saw that coming.', lose: "I did not see that coming.", raise: 'Double. I like what I can see.', call: "I see you. Matched.", fold: "I've seen enough." },
  brim: { name: 'Jonah Brim', face: 'brim', game: 'eight', race: 1, sigma: 0.005, depth: 4, plan: 0.5, nerve: 0.7, clout: 2600, pays: 1, line: 'Everybody gets swallowed eventually.', win: 'Gulp.', lose: 'Spat out again.', raise: 'Double. In you go.', call: "Deeper, then. Matched.", fold: "Not hungry." },
  cool: { name: 'Nico Slate', face: 'cool', game: 'nine', race: 2, sigma: 0.0047, depth: 5, plan: 0.6, nerve: 0.45, clout: 3400, pays: 1.15, line: "Don't chalk near the jacket.", win: 'Not a crease.', lose: "It's the lighting in here.", raise: 'Double. It suits me.', call: "Stylish. Matched.", fold: "That's not a good look for me." },
  fold: { name: 'Big Current', face: 'fold', game: 'eight', race: 2, sigma: 0.0043, depth: 5, plan: 0.7, nerve: 0.85, clout: 5000, pays: 1.4, line: 'You can swim against me. People have.', win: 'Lie on your back and float.', lose: 'Strong swimmer. Respect.', raise: 'Double. Every time, double.', call: "Thought you'd never ask.", fold: "Tide's out. Take it." },
  dock: { name: 'Halloran', face: 'dock', game: 'nine', race: 2, sigma: 0.0039, depth: 5, plan: 0.75, nerve: 0.4, clout: 7000, pays: 1.05, line: 'I run one rack a night. Tonight it is yours.', win: 'Goodnight.', lose: 'I should have stayed at one.', raise: 'Double, and then I go home.', call: "If it's quick. Matched.", fold: "I'm going to bed." },
  vest: { name: 'Old Fathom', face: 'vest', game: 'eight', race: 2, sigma: 0.0035, depth: 6, plan: 0.85, nerve: 0.3, clout: 9500, pays: 1.2, line: 'I was beating kids like you before the balls were round.', win: 'Come back when your cue has a story.', lose: 'There it is. There it is.', raise: "I don't double often. I'm doubling.", call: "Go on, then. Matched.", fold: "I'm old, not stupid." },
  beard: { name: 'The Anchor', face: 'beard', game: 'eight', race: 2, sigma: 0.0031, depth: 6, plan: 0.9, nerve: 0.55, clout: 14000, pays: 1.5, line: 'Sit down. You will be here a while.', win: 'Most people sink.', lose: "Go on up. You're expected.", raise: 'Double. I do not move.', call: "I'm still here. Matched.", fold: "Hm. Up it comes." },
  boss: { name: '', face: '', game: 'nine', race: 3, sigma: 0.0027, depth: 7, plan: 0.95, nerve: 0.6, clout: 30000, pays: 2, line: 'I wondered which one of us it would be.', win: 'It was me. It was always me.', lose: 'Then the water is yours, shark.', raise: 'Double. Show me you belong here.', call: "There you are. Matched.", fold: "This one. Only this one." },
};

export const LEADS = {
  him: { name: 'Dez Marlow', face: 'him', blurb: 'Never takes the shades off. Never explains why.' },
  her: { name: 'Mari Voss', face: 'her', blurb: 'Reads the table first and the person second.' },
};

// aim: how much of the object ball's path you can see, in metres
export const CUES = [
  { id: 'house', name: 'House cue', from: 'Off the wall. Slightly bent.', aim: 0.26, power: 0.9, spin: 0.7, shaft: 0xd9a866, wrap: 0x17120f, butt: 0x5a2f1a },
  { id: 'dockside', name: 'Dockside', from: 'Win the title at The Shallows', aim: 0.38, power: 0.94, spin: 0.8, shaft: 0xe0b87a, wrap: 0x0f5e50, butt: 0x20312d },
  { id: 'coral', name: 'Coral', from: 'Win the title at The Reef', aim: 0.5, power: 0.96, spin: 1, shaft: 0xf0d9b5, wrap: 0xc64b4b, butt: 0x7d1f2c },
  { id: 'undertow', name: 'Undertow', from: 'Win the title at Riptide', aim: 0.62, power: 1, spin: 1, shaft: 0xcfc6b4, wrap: 0x14161a, butt: 0x3a0d16 },
  { id: 'blackfin', name: 'Black Fin', from: 'Win the title at The Trench', aim: 0.85, power: 1, spin: 1, shaft: 0x1a1c1e, wrap: 0xb9924a, butt: 0x0b0c0d },
];

export const RANKS = [[0, 'Minnow'], [250, 'Mackerel'], [800, 'Barracuda'], [2500, 'Hammerhead'], [7000, 'Mako'], [16000, 'Great White']];
export const rankOf = (s) => (s.crowned ? 'Pool Shark' : [...RANKS].reverse().find(([n]) => s.clout >= n)[1]);

const KEY = 'pool-shark-v1';
export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.earned === undefined) s.earned = Math.max(0, s.peak - START_CLOUT);   // saves from before career scores
    return s;
  } catch { return null; }
}
// The best career anyone has had on this device. It survives starting over.
const BEST = 'pool-shark-best';
export function best() { try { return JSON.parse(localStorage.getItem(BEST)) || { score: 0 }; } catch { return { score: 0 }; } }
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window: play on without saving */ } }

export function newCareer(lead) {
  const rivals = {};
  for (const [id, r] of Object.entries(RIVALS)) rivals[id] = { clout: r.clout, pays: r.pays, w: 0, l: 0 };
  return { v: 1, lead, clout: START_CLOUT, earned: 0, peak: START_CLOUT, titles: [], cues: ['house'], cue: 'house', rivals, wins: 0, losses: 0, streak: 0, bestStreak: 0, bestRun: 0, solo: 0, crowned: false, bet: 0, hall: 0 };
}

export function rival(s, id) {
  const r = { id, ...RIVALS[id] };
  if (id === 'boss') { const o = LEADS[s.lead === 'him' ? 'her' : 'him']; r.name = o.name; r.face = o.face; }
  return { ...r, ...s.rivals[id], base: RIVALS[id].clout };
}
export const cueOf = (s) => CUES.find((c) => c.id === s.cue);

export function lockOf(s, h) {
  const hall = HALLS[h];
  if (hall.id === 'deep' && s.titles.length < 4) return `Win all four house titles (${s.titles.length} of 4)`;
  if (s.peak < hall.gate) return `Opens at ${fmt(hall.gate)} clout`;
  return null;
}
export const maxBet = (s, hall, r) => Math.floor(Math.min(hall.max, s.clout, r.clout / r.pays));

export function placeBet(s, amount) { s.clout -= amount; s.bet += amount; save(s); }

// Career score is every bit of clout you ever earn. Losing a bet empties your pocket, never your score.
export function addClout(s, n, earned = n) {
  s.clout += n; s.earned += earned; s.peak = Math.max(s.peak, s.clout); save(s);
  if (s.earned > best().score) try { localStorage.setItem(BEST, JSON.stringify({ score: s.earned, name: LEADS[s.lead].name })); } catch { /* fine */ }
}

// Close out a match. Your stake was already on the rail, so a loss costs nothing more here.
export function settle(s, id, won) {
  const r = s.rivals[id], base = RIVALS[id], stake = s.bet, out = { stake, won, gain: 0, title: null, cue: null, crowned: false };
  s.bet = 0;
  // everyone else keeps playing, and slowly earns back what you took
  for (const k in s.rivals) if (k !== id) { const o = s.rivals[k], b = RIVALS[k].clout; if (o.clout < b) o.clout = Math.min(b, Math.ceil(o.clout + b * 0.12)); }
  if (won) {
    out.gain = Math.min(r.clout, Math.round(stake * r.pays));
    r.clout -= out.gain; r.w++; s.wins++; s.streak++;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
    r.pays = Math.max(0.4, +(r.pays * 0.85).toFixed(2));          // now they know what you are
    const h = HALLS.findIndex((k) => k.title === id), hall = HALLS[h];
    if (hall && !s.titles.includes(hall.id)) {
      s.titles.push(hall.id); out.title = hall.name;
      if (CUES[h + 1]) { out.cue = CUES[h + 1]; s.cues.push(out.cue.id); s.cue = out.cue.id; }
      if (id === 'boss') { s.crowned = true; out.crowned = true; }
    }
    addClout(s, stake + out.gain, out.gain);
  } else {
    r.clout += stake; r.l++; s.losses++; s.streak = 0;
    r.pays = Math.min(base.pays * 1.8, +(r.pays * 1.2).toFixed(2)); // now they think you're easy
    save(s);
  }
  return out;
}

export function board(s) {
  const you = { name: LEADS[s.lead].name, face: LEADS[s.lead].face, clout: s.clout + s.bet, you: true };
  return [you, ...Object.keys(RIVALS).map((id) => rival(s, id))].sort((a, b) => b.clout - a.clout);
}
export const fmt = (n) => Math.round(n).toLocaleString('en-US');

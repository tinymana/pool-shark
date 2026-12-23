// Every sound is made on the spot, so there are no audio files to load.
let ac = null, out = null, noise = null, muted = false;
try { muted = localStorage.getItem('pool-shark-muted') === '1'; } catch { /* fine */ }
export const isMuted = () => muted;
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.8; try { localStorage.setItem('pool-shark-muted', m ? '1' : '0'); } catch { /* fine */ } }

export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // low room murmur
  const n = ac.createBufferSource(); n.buffer = noise; n.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 170;
  const g = ac.createGain(); g.gain.value = 0.05; n.connect(f).connect(g).connect(out); n.start();
}
function burst(type, freq, q, vol, len, at = 0) {
  const t = ac.currentTime + at, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  n.connect(f).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + len);
}
function tone(freq, vol, len, at = 0, type = 'sine', to = freq) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
export const sfx = {
  ball(v) { if (!ac) return; const k = Math.min(1, v / 4); if (k < 0.01) return; tone(2300 + Math.random() * 300, 0.35 * k, 0.035); tone(4100, 0.12 * k, 0.02); burst('bandpass', 3200, 1.5, 0.5 * k, 0.018); },
  cushion(v) { if (!ac) return; const k = Math.min(1, v / 4); if (k < 0.03) return; tone(120, 0.4 * k, 0.09, 0, 'sine', 70); burst('lowpass', 500, 0.7, 0.3 * k, 0.06); },
  strike(p) { if (!ac) return; burst('bandpass', 1500, 1, 0.3 + 0.6 * p, 0.03); tone(420, 0.2 + 0.2 * p, 0.05, 0, 'triangle', 200); },
  pot() { if (!ac) return; tone(150, 0.5, 0.14, 0, 'sine', 60); for (let i = 0; i < 4; i++) burst('lowpass', 420, 1, 0.22, 0.05, 0.07 + i * 0.075); },
  chips() { if (!ac) return; for (let i = 0; i < 4; i++) { tone(3000 + Math.random() * 900, 0.08, 0.05, i * 0.045); burst('highpass', 4000, 1, 0.1, 0.02, i * 0.045); } },
  win() { if (!ac) return; [262, 330, 392, 523].forEach((f, i) => { tone(f, 0.16, 0.7, i * 0.1, 'triangle'); tone(f * 2, 0.05, 0.5, i * 0.1); }); },
  lose() { if (!ac) return; [294, 277, 233].forEach((f, i) => tone(f, 0.15, 0.6, i * 0.2, 'triangle')); },
};

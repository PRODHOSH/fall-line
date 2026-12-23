// Everything is synthesised. Wind and edge follow the board; each day you ride plays a note
// from the current chord, so a run is a melody made of commits.
const CHORDS = [[50, 57, 62, 66, 69], [47, 54, 59, 62, 66], [43, 50, 55, 59, 62], [45, 52, 57, 61, 64]];
const PENTA = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export class Sound {
  constructor() { this.muted = localStorage.getItem('fl:muted') === '1'; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)()); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; this.out.connect(comp).connect(c.destination);
    const len = c.sampleRate * 3, nb = c.createBuffer(1, len, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; this.noise = nb;
    const ir = c.createBuffer(2, c.sampleRate * 2.8, c.sampleRate); for (let k = 0; k < 2; k++) { const a = ir.getChannelData(k); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 3; }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = 0.34; this.verb.connect(vg).connect(this.out);
    const band = (type, f, q) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(0, Math.random() * 2); return { b, g }; };
    this.wind = band('bandpass', 420, 0.7); this.hiss = band('highpass', 3800, 0.4); this.edge = band('bandpass', 1500, 1.1); this.rumble = band('lowpass', 170, 0.6); this.jacket = band('bandpass', 620, 1.6); this.gust = 0; this.grain = 0;
    this.pad = c.createGain(); this.pad.gain.value = 0; this.padF = c.createBiquadFilter(); this.padF.type = 'lowpass'; this.padF.frequency.value = 700; this.pad.connect(this.padF); this.padF.connect(this.out); this.padF.connect(this.verb);
    this.bar = 0; this.next = c.currentTime + 0.1;
  }
  set(p, v, k = 0.08) { p.setTargetAtTime(v, this.ctx.currentTime, k); }
  toggle() { this.muted = !this.muted; localStorage.setItem('fl:muted', this.muted ? '1' : '0'); if (this.ctx) this.set(this.out.gain, this.muted ? 0 : 0.9, 0.05); return this.muted; }
  tick(st, mode, day) {
    const c = this.ctx; if (!c) return; const go = mode === 'ride' || mode === 'finish', sp = go ? Math.min(1, st.speed / 30) : 0.12, gr = st.grounded && go && st.down <= 0 ? 1 : 0;
    const t = c.currentTime; this.gust = 0.8 + 0.2 * Math.sin(t * 0.7) + 0.14 * Math.sin(t * 1.9 + 1) + 0.08 * Math.sin(t * 5.3); this.grain = this.grain * 0.6 + Math.random() * 0.4; this.set(this.jacket.g.gain, go ? sp * sp * (gr ? 0.05 : 0.12) * (0.5 + 0.5 * Math.sin(t * 74)) * (0.6 + 0.8 * this.grain) : 0, 0.008);
    this.set(this.wind.g.gain, (0.02 + sp * sp * 0.3 * (gr ? 1 : 1.25)) * this.gust); this.set(this.wind.b.frequency, 260 + sp * 900 + (gr ? 0 : 260)); this.set(this.hiss.g.gain, gr * sp * 0.035);
    this.set(this.edge.g.gain, gr * Math.min(1, Math.abs(st.edge) * 0.5 + Math.abs(st.slip) * 1.2 + st.brake) * sp * 0.5 * (0.45 + 0.95 * this.grain), 0.018); this.set(this.edge.b.frequency, 900 + Math.abs(st.slip) * 1300 + sp * 700); this.set(this.rumble.g.gain, gr * sp * 0.34);
    this.set(this.pad.gain, mode === 'pause' ? 0.02 : go ? 0.12 : 0.15, 0.8); this.set(this.padF.frequency, 520 + sp * 1000 + (day ?? 0) * 300, 0.5);
    while (this.next < c.currentTime + 0.3) { this.chord(this.next, CHORDS[this.bar % 4]); if (go) for (let i = 0; i < 8; i++) if ((i * 5 + this.bar * 3) % 8 < 3) this.pluck(this.next + i * 0.5, hz(CHORDS[this.bar % 4][(i * 3 + this.bar) % 5] + 12), 0.028, 1.2); this.bar++; this.next += 4; }
  }
  chord(at, notes) { const c = this.ctx; notes.forEach((m, i) => { for (const det of [-6, 5]) { const o = c.createOscillator(), g = c.createGain(); o.type = i === 0 ? 'triangle' : 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(i === 0 ? 0.3 : 0.085, at + 1.3); g.gain.setTargetAtTime(0, at + 3.2, 0.8); o.connect(g).connect(this.pad); o.start(at); o.stop(at + 7); } }); }
  pluck(at, f, v, len) { const c = this.ctx; for (const [mul, a] of [[1, 1], [2.01, 0.35], [3.99, 0.12]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * mul; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v * a, at + 0.006); g.gain.exponentialRampToValueAtTime(1e-4, at + len / mul ** 0.5); o.connect(g); g.connect(this.out); g.connect(this.verb); o.start(at); o.stop(at + len + 0.1); } }
  day(level, dow) { if (this.ctx) this.pluck(this.ctx.currentTime, hz(PENTA[Math.min(10, dow + (level - 1) * 1)]), 0.075 + level * 0.018, 1.5 + level * 0.3); }
  hit(f0, f1, len, v, noise = 0) { const c = this.ctx; if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(1e-3, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len); if (noise) { const s = c.createBufferSource(), b = c.createBiquadFilter(), n = c.createGain(); s.buffer = this.noise; b.type = 'lowpass'; b.frequency.value = 1500; n.gain.setValueAtTime(noise, t); n.gain.exponentialRampToValueAtTime(1e-3, t + len * 1.8); s.connect(b).connect(n).connect(this.out); s.start(t, Math.random()); s.stop(t + len * 2); } }
  // short noise gesture with its own filter sweep and place in the stereo field
  swish(f0, f1, len, v, pan = 0, q = 1.2) { const c = this.ctx; if (!c) return; const t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * 0.3); g.gain.exponentialRampToValueAtTime(1e-3, t + len); p.pan.value = pan; s.connect(b).connect(g).connect(p).connect(this.out); s.start(t, Math.random() * 2); s.stop(t + len + 0.05); }
  crunch(n, v) { for (let i = 0; i < n; i++) setTimeout(() => this.swish(1400 + Math.random() * 2600, 500 + Math.random() * 500, 0.05 + Math.random() * 0.06, v * (0.4 + Math.random() * 0.6), Math.random() - 0.5, 2.5), i * 22 + Math.random() * 18); }
  press() { this.hit(520, 260, 0.06, 0.1); this.crunch(3, 0.12); } key() { this.start(); this.swish(3200 + Math.random() * 900, 1800, 0.035, 0.07, 0, 3); }
  week(n, max, at) { if (!this.ctx) return; const m = PENTA[Math.round((Math.log1p(n) / Math.log1p(Math.max(1, max))) * 8)]; this.pluck(this.ctx.currentTime, hz(m), 0.018 + 0.03 * (n / Math.max(1, max)), 0.5); this.swish(4200, 2600, 0.03, 0.03, at * 1.4 - 0.7, 4); }
  shutter() { this.hit(1900, 900, 0.03, 0.14); setTimeout(() => this.hit(1300, 500, 0.04, 0.12), 70); }
  gate() { this.hit(300, 90, 0.09, 0.3); this.hit(1250, 900, 0.03, 0.1); this.crunch(8, 0.3); this.swish(300, 1500, 0.9, 0.22); }
  grab() { this.hit(210, 120, 0.05, 0.16); this.swish(2400, 900, 0.09, 0.12); }
  pop() { this.hit(150, 330, 0.09, 0.16, 0.16); this.hit(900, 500, 0.025, 0.08); this.swish(500, 2200, 0.32, 0.2); } land(f) { this.hit(110, 38, 0.28, 0.25 + f * 0.4, 0.2 + f * 0.35); this.hit(720, 380, 0.03, 0.12 * f); this.crunch(3 + Math.round(f * 9), 0.16 + f * 0.24); } crash() { this.hit(140, 30, 0.6, 0.6, 0.8); this.crunch(22, 0.34); this.swish(1800, 260, 0.9, 0.4); }
  trick(n) { if (!this.ctx) return; const t = this.ctx.currentTime; for (let i = 0; i <= Math.min(4, n); i++) this.pluck(t + i * 0.07, hz(74 + [0, 4, 7, 12, 16][i]), 0.07, 0.9); }
  thread(pan) { this.swish(700, 2600, 0.13, 0.32, pan, 0.8); }
  rise() { if (!this.ctx) return; const t = this.ctx.currentTime; PENTA.forEach((m, i) => this.pluck(t + i * 0.24, hz(m - 12), 0.05, 2.4)); this.hit(34, 62, 4.2, 0.55); this.swish(90, 420, 4.2, 0.5, 0, 0.6); this.crunch(60, 0.07); }
}

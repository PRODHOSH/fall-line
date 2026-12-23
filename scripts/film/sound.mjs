// Replays the game's own sound calls, frame by frame, into an offline mix that matches the cut.
//   node scripts/film/sound.mjs <cut.json> <out.wav>
import fs from 'node:fs'; import { chromium } from 'playwright';
const [, , cutFile, out] = process.argv, cut = JSON.parse(fs.readFileSync(cutFile)), rows = {}; for (const d of new Set(cut.map((f) => f[0]))) rows[d] = JSON.parse(fs.readFileSync(`film/${d}/rows.json`));
const frames = cut.map(([d, n]) => rows[d][n].l);
const b = await chromium.launch({ executablePath: process.env.FL_CHROME }), p = await b.newPage(); await p.goto('http://localhost:5287/icon.svg');
const wav = await p.evaluate(async (frames) => {
  const { Sound } = await import('/src/fx/audio.js'); const sr = 48000, off = new OfflineAudioContext(2, Math.ceil((frames.length / 60) * sr), sr), RealAC = window.AudioContext; localStorage.removeItem('fl:muted'); window.AudioContext = function () { return off; };
  const s = new Sound(); s.start(); window.AudioContext = RealAC; s.start = () => {}; const later = []; window.setTimeout = (f, ms = 0) => { later.push([off.currentTime + ms / 1000, f]); return 0; };
  const run = (i) => { for (const w of later.splice(0)) if (w[0] <= off.currentTime + 0.008) w[1](); else later.push(w); for (const [n, a] of frames[i]) if (n !== 'toggle') s[n](...a); };
  run(0); for (let i = 1; i < frames.length; i++) off.suspend(i / 60).then(() => { run(i); off.resume(); });
  const buf = await off.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), N = L.length; let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); const k = 2.2 / peak, lim = (x) => 0.89 * Math.tanh(x), fade = sr * 1.2, o = new Int16Array(N * 2);
  for (let i = 0; i < N; i++) { const g = Math.min(1, i / 400, (N - i) / fade) * 32767; o[i * 2] = lim(L[i] * k) * g; o[i * 2 + 1] = lim(R[i] * k) * g; } let t = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return { d: btoa(t), peak };
}, frames);
const pcm = Buffer.from(wav.d, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(out, Buffer.concat([h, pcm])); console.log(out, (pcm.length / 192000).toFixed(2), 's, mix peak', wav.peak.toFixed(2)); await b.close();

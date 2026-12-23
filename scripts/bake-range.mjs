// Carves the mountain range once, offline: ridged noise, then water erosion at three scales,
// then sun shadow, sky light and snow cover baked from the result. Run: node scripts/bake-range.mjs
// followed by: python3 scripts/textures.py range
import fs from 'node:fs';
import zlib from 'node:zlib';
import { perlin, rng, smooth, clamp, lerp } from '../src/world/rand.js';
import { RANGE } from '../src/world/range-size.js';

// The range is lit a little more from the side than the slope, so the faces ahead of you catch it.
const SUN = (() => { const v = [-0.86, 0.46, -0.22], l = Math.hypot(...v); return v.map((c) => c / l); })();
const { X, S, SIZE } = RANGE, N = 2048;
const a = perlin(71), b = perlin(72), c = perlin(73), r = rng(9);

// Ridge lines as [x, s, height, reach]. The hero massif sits ahead; the sun gets the gap to its left.
const RIDGES = [
  [[-900, 7300, 1500, 1500], [-250, 6500, 2350, 1500], [350, 6150, 2950, 1500], [1100, 6000, 2350, 1400], [1700, 5700, 2500, 1300], [2500, 5500, 2050, 1300], [3400, 5000, 1500, 1200]],
  [[2100, 600, 1500, 1050], [2350, 1700, 1250, 1050], [2300, 2700, 1500, 1050], [2700, 3700, 1150, 950]],
  [[2700, -900, 2300, 1300], [4300, 900, 2600, 1700], [5200, 3000, 2300, 1500]],
  [[-2300, 400, 1750, 1050], [-2700, 1500, 1500, 1000], [-3100, 2500, 1300, 1000], [-3500, 3500, 1150, 1000]],
  [[-3400, 5000, 1150, 1200], [-3000, 6500, 1250, 1300], [-2100, 7900, 1600, 1500], [-300, 8800, 2100, 1600]],
  [[-5200, 1500, 2300, 1500], [-5000, 4200, 2000, 1600], [-4700, 7200, 1900, 1700]],
  [[-1500, -1900, 2300, 1300], [0, -2100, 2500, 1200], [1500, -1900, 2400, 1300]],
];
function macro(x, s) {
  let h = 0;
  for (const line of RIDGES) for (let i = 0; i < line.length - 1; i++) {
    const p = line[i], q = line[i + 1], dx = q[0] - p[0], ds = q[1] - p[1], t = clamp(((x - p[0]) * dx + (s - p[1]) * ds) / (dx * dx + ds * ds));
    const d = Math.hypot(x - p[0] - dx * t, s - p[1] - ds * t), k = Math.max(0, 1 - d / lerp(p[3], q[3], t) / 1.6);
    h = Math.max(h, lerp(p[2], q[2], t) * (0.5 * k + 0.5 * k ** 2.2));
  }
  return h;
}
const ridged = (x, y, oct) => { let s = 0, amp = 1, w = 1, t = 0; for (let i = 0; i < oct; i++) { let n = Math.max(0, 1 - Math.abs((i & 1 ? b : a)(x + i * 17.3, y - i * 9.1)) * 1.75); n = n * n * w; w = clamp(n * 1.8); s += n * amp; t += amp; amp *= 0.5; x *= 2.03; y *= 2.03; } return s / t; };

let n = 512, H = new Float32Array(n * n);
for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
  let x = X + (j / n) * SIZE, s = S + (i / n) * SIZE; const wx = x + a(x / 900, s / 900) * 260 + b(x / 310, s / 310) * 90, ws = s + b(x / 900 + 5, s / 900) * 260 + a(x / 310, s / 310 + 7) * 90;
  const m = macro(wx, ws), rg = ridged(wx / 1150, ws / 1150, 6);
  H[i * n + j] = -420 + m * (0.62 + 1.05 * rg) + c(x / 500, s / 500) * 60 + rg * 90;
}

function erode(H, n, drops, size, seed) {
  const R = rng(seed), brush = []; let tw = 0; const rad = 2;
  for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) { const w = rad + 0.5 - Math.hypot(x, y); if (w > 0) { brush.push([y * n + x, w]); tw += w; } } const off = brush.map((q) => q[0]), wt = brush.map((q) => q[1] / tw);
  const flow = new Float32Array(n * n);
  for (let d = 0; d < drops; d++) {
    let x = 3 + R() * (n - 7), y = 3 + R() * (n - 7), dx = 0, dy = 0, v = 1, water = 1, load = 0;
    for (let life = 0; life < 48; life++) {
      const xi = x | 0, yi = y | 0, k = yi * n + xi, u = x - xi, w = y - yi, h0 = H[k], h1 = H[k + 1], h2 = H[k + n], h3 = H[k + n + 1];
      const gx = (h1 - h0) * (1 - w) + (h3 - h2) * w, gy = (h2 - h0) * (1 - u) + (h3 - h1) * u, h = (h0 * (1 - u) + h1 * u) * (1 - w) + (h2 * (1 - u) + h3 * u) * w;
      dx = dx * 0.06 - gx * 0.94; dy = dy * 0.06 - gy * 0.94; const l = Math.hypot(dx, dy); if (l < 1e-5) break; dx /= l; dy /= l; x += dx; y += dy;
      if (x < 3 || y < 3 || x > n - 4 || y > n - 4) break;
      const X = x | 0, Y = y | 0, K = Y * n + X, U = x - X, W = y - Y, nh = (H[K] * (1 - U) + H[K + 1] * U) * (1 - W) + (H[K + n] * (1 - U) + H[K + n + 1] * U) * W, dh = nh - h;
      flow[k] += water; const cap = Math.max(-dh / size, 0.012) * v * water * 9;
      if (load > cap || dh > 0) { const dep = dh > 0 ? Math.min(dh, load) : (load - cap) * 0.12; load -= dep; H[k] += dep * (1 - u) * (1 - w); H[k + 1] += dep * u * (1 - w); H[k + n] += dep * (1 - u) * w; H[k + n + 1] += dep * u * w; }
      else { const er = Math.min((cap - load) * 0.26, -dh); for (let q = 0; q < off.length; q++) H[k + off[q]] -= er * wt[q]; load += er; }
      v = Math.sqrt(Math.max(0.05, v * v * 0.9 - dh / size)); water *= 0.982;
    }
  }
  return flow;
}
// Rock steeper than it can hold breaks off and settles below.
function settle(H, n, passes, hold) {
  const lim = (SIZE / n) * hold, nb = [1, -1, n, -n, n + 1, n - 1, -n + 1, -n - 1], ln = [1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414];
  for (let p = 0; p < passes; p++) for (let i = 1; i < n - 1; i++) for (let j = 1; j < n - 1; j++) { const k = i * n + j; let m = 0, a = 0; for (let q = 0; q < 8; q++) { const d = H[k] - H[k + nb[q]] - lim * ln[q]; if (d > m) { m = d; a = nb[q]; } } if (m > 0) { H[k] -= m * 0.3; H[k + a] += m * 0.3; } }
}
function double(H, n) {
  const m = n * 2, O = new Float32Array(m * m), cub = (p, q, r, s, t) => q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p))), at = (i, j) => H[clamp(i, 0, n - 1) * n + clamp(j, 0, n - 1)];
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const y = i / 2, x = j / 2, yi = y | 0, xi = x | 0, u = x - xi, w = y - yi; if (!u && !w) { O[i * m + j] = H[yi * n + xi]; continue; } const row = (q) => cub(at(q, xi - 1), at(q, xi), at(q, xi + 1), at(q, xi + 2), u); O[i * m + j] = cub(row(yi - 1), row(yi), row(yi + 1), row(yi + 2), w); }
  return O;
}
const crag = (H, n, amp, f) => { const cell = SIZE / n; for (let i = 1; i < n - 1; i++) for (let j = 1; j < n - 1; j++) { const k = i * n + j, sl = Math.hypot(H[k + 1] - H[k - 1], H[k + n] - H[k - n]) / (2 * cell), x = j * cell, y = i * cell; T[k] = amp * smooth(0.45, 1.25, sl) * (ridged(x / f, y / f, 3) - 0.35); } for (let k = 0; k < n * n; k++) H[k] += T[k]; };
let T = new Float32Array(N * N), t0 = Date.now(); const log = (s) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', s);
settle(H, n, 20, 1.15); erode(H, n, 300e3, SIZE / n, 1); settle(H, n, 14, 1.3); log('512');
H = double(H, n); n = 1024; crag(H, n, 120, 260); settle(H, n, 8, 1.5); erode(H, n, 800e3, SIZE / n, 2); settle(H, n, 6, 1.7); log('1024');
H = double(H, n); n = 2048; crag(H, n, 46, 90); const flow = erode(H, n, 1300e3, SIZE / n, 3); settle(H, n, 4, 2.1); log('2048');

// ── bake light ──
const cell = SIZE / n, out = new Uint8Array(n * n * 3), hs = Math.hypot(SUN[0], SUN[2]), sx = SUN[0] / hs, sy = -SUN[2] / hs, sunTan = SUN[1] / hs;
const DIR = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * 6.283 + 0.2), Math.sin((i / 8) * 6.283 + 0.2)]);
for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
  const k = i * n + j, h = H[k], e = (di, dj) => H[clamp(i + di, 0, n - 1) * n + clamp(j + dj, 0, n - 1)];
  const nx = (e(0, -1) - e(0, 1)) / (2 * cell), ns = (e(-1, 0) - e(1, 0)) / (2 * cell), l = Math.hypot(nx, 1, ns), dot = (nx * SUN[0] + SUN[1] - ns * SUN[2]) / l;
  let hor = -1; for (let d = 1.5, q = 0; q < 46; q++, d *= 1.11) { const x = Math.round(j + sx * d), y = Math.round(i + sy * d); if (x < 0 || y < 0 || x >= n || y >= n) break; const g = (H[y * n + x] - h) / (d * cell); if (g > hor) hor = g; }
  const lit = Math.max(0, dot) * smooth(0.055, -0.045, hor - sunTan);
  let occ = 0; for (const [dx, dy] of DIR) { let m = 0; for (let d = 1.5, q = 0; q < 9; q++, d *= 1.8) { const x = Math.round(j + dx * d), y = Math.round(i + dy * d); if (x < 0 || y < 0 || x >= n || y >= n) break; const g = (H[y * n + x] - h) / (d * cell); if (g > m) m = g; } occ += 1 - m / Math.hypot(1, m); }
  const ao = occ / 8, slope = Math.hypot(nx, ns), curv = (e(0, -2) + e(0, 2) + e(-2, 0) + e(2, 0) - 4 * h) / cell, x = j * cell, y = i * cell;
  const rock = smooth(1.12, 1.62, slope - curv * 0.22 - Math.min(0.4, flow[k] * 0.012) + b(x / 170, y / 170) * 0.42 + a(x / 40, y / 22) * 0.34);
  out[k * 3] = 255 * Math.sqrt(clamp(lit)); out[k * 3 + 1] = 255 * ao; out[k * 3 + 2] = 255 * rock;
}
log('light'); fs.mkdirSync('art', { recursive: true }); fs.writeFileSync('art/range-light.raw', out);
// heights for the mesh, high and low bytes split and row-delta coded so they pack well
const M = RANGE.MESH, U = new Uint16Array(M * M), lo = -900, hi = 3600; let top = -1e9;
for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) { const y = Math.min(n - 1.001, (i / (M - 1)) * (n - 1)), x = Math.min(n - 1.001, (j / (M - 1)) * (n - 1)), yi = y | 0, xi = x | 0, u = x - xi, w = y - yi, k = yi * n + xi, h = (H[k] * (1 - u) + H[k + 1] * u) * (1 - w) + (H[k + n] * (1 - u) + H[k + n + 1] * u) * w; top = Math.max(top, h); U[i * M + j] = Math.round(((h - lo) / (hi - lo)) * 65535); }
const B = new Uint8Array(M * M * 2); for (let i = 0; i < M; i++) for (let j = 0, p = 0; j < M; j++) { const v = U[i * M + j], d = (v - p) & 65535; p = v; const z = d < 32768 ? d * 2 : (65535 - d) * 2 + 1; B[i * M + j] = z >> 8; B[M * M + i * M + j] = z & 255; }
fs.writeFileSync('public/range.bin', zlib.gzipSync(B, { level: 9 })); log('top ' + top.toFixed(0) + ' m, ' + fs.statSync('public/range.bin').size + ' bytes');

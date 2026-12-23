// Sculpts the rider from signed distance fields, one garment at a time, then skins it.
import fs from 'node:fs';
import { BONES } from '../src/game/skeleton.js';
import { perlin } from '../src/world/rand.js';
const n1 = perlin(4), n2 = perlin(9);
const len = Math.hypot, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const cone = (p, a, b, r1, r2, sz = 1) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = cl(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return len(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t, (p[2] - a[2] - dz * t) / sz) * (sz < 1 ? 0.5 + sz / 2 : 1) - (r1 + (r2 - r1) * t); };
const ell = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = len(x, y, z), g = len(x / r[0], y / r[1], z / r[2]); return g < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / g; };
const box = (p, c, b, r) => { const x = Math.abs(p[0] - c[0]) - b[0] + r, y = Math.abs(p[1] - c[1]) - b[1] + r, z = Math.abs(p[2] - c[2]) - b[2] + r; return len(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; };
const mir = (p) => [Math.abs(p[0]), p[1], p[2]];
const fold = (p, along, amp, f) => amp * (Math.sin(along * f + n1(p[0] * 9 + p[2] * 7, p[1] * 8) * 3.6) * (0.55 + 0.45 * n2(p[1] * 7, p[0] * 6 + p[2] * 5)));

const PARTS = [
  { name: 'jacket', col: 0, res: 0.0125, box: [[-0.74, 0.78, -0.25], [0.74, 1.62, 0.25]], bones: ['hips', 'spine', 'chest', 'neck', 'uarm', 'larm'], f(p) {
    const m = mir(p);
    let d = cone(p, [0, 0.93, 0], [0, 1.36, -0.01], 0.185, 0.2, 0.72);
    d = smin(d, cone(m, [0.04, 1.42, -0.01], [0.17, 1.43, -0.01], 0.105, 0.088, 0.9), 0.09);
    d = smin(d, cone(m, [0.17, 1.44, -0.01], [0.455, 1.42, -0.01], 0.086, 0.073), 0.07);
    d = smin(d, cone(m, [0.455, 1.42, -0.01], [0.655, 1.402, 0], 0.074, 0.062), 0.03);
    d = smin(d, cone(p, [0, 1.46, -0.005], [0, 1.555, 0.012], 0.092, 0.088, 0.95), 0.04);
    d = smin(d, ell(p, [0, 1.485, -0.115], [0.13, 0.095, 0.075]), 0.06); // hood
    d = smax(d, 0.845 + 0.02 * Math.cos(p[0] * 9) - p[1], 0.02);
    d = smax(d, -cone(p, [0, 1.545, 0.015], [0, 1.7, 0.02], 0.07, 0.08), 0.015);
    const arm = cl((m[0] - 0.2) / 0.1), cuff = Math.exp(-(((m[0] - 0.635) / 0.012) ** 2)) * 0.006;
    d += (1 - arm) * (fold(p, p[1], 0.005, 34) - 0.007 * Math.abs(Math.sin(p[1] * 21))) + arm * fold(p, m[0], 0.0075, 52) + cuff;
    d += Math.exp(-((p[0] / 0.006) ** 2)) * (p[2] > 0 ? 0.005 : 0); // zip
    return d; } },
  { name: 'pants', col: 1, res: 0.0125, box: [[-0.3, 0.08, -0.22], [0.3, 1.04, 0.22]], bones: ['hips', 'thigh', 'shin'], f(p) {
    const m = mir(p);
    let d = cone(p, [0, 0.9, 0], [0, 1.0, 0], 0.155, 0.15, 0.78);
    d = smin(d, cone(m, [0.095, 0.88, 0], [0.125, 0.5, 0.012], 0.112, 0.09), 0.05);
    d = smin(d, cone(m, [0.125, 0.5, 0.012], [0.14, 0.15, 0], 0.092, 0.104), 0.03);
    d = smax(d, 0.125 - p[1], 0.015);
    const knee = Math.exp(-(((p[1] - 0.5) / 0.16) ** 2)), hem = Math.exp(-(((p[1] - 0.2) / 0.1) ** 2));
    return d + fold(p, p[1], 0.005 + 0.007 * knee + 0.008 * hem, 44); } },
  { name: 'boots', col: 2, res: 0.011, box: [[-0.24, -0.01, -0.17], [0.24, 0.3, 0.24]], bones: ['foot'], f(p) {
    const m = mir(p);
    let d = cone(m, [0.14, 0.09, -0.02], [0.14, 0.26, -0.015], 0.075, 0.072);
    d = smin(d, box(m, [0.14, 0.055, 0.035], [0.056, 0.052, 0.145], 0.045), 0.05);
    d = Math.min(d, box(m, [0.14, 0.012, 0.035], [0.062, 0.014, 0.152], 0.012));
    d = Math.min(d, box(m, [0.14, 0.125, 0.045], [0.07, 0.016, 0.05], 0.012)); // strap
    return Math.min(d, box(m, [0.14, 0.085, 0.13], [0.062, 0.014, 0.03], 0.012)); } },
  { name: 'gloves', col: 2, res: 0.0095, box: [[-0.84, 1.3, -0.08], [0.84, 1.5, 0.1]], bones: ['hand'], f(p) {
    const m = mir(p);
    let d = ell(m, [0.735, 1.397, 0.004], [0.072, 0.04, 0.05]);
    d = smin(d, cone(m, [0.63, 1.403, 0], [0.7, 1.4, 0], 0.05, 0.042), 0.02);
    return smin(d, cone(m, [0.7, 1.395, 0.03], [0.745, 1.39, 0.068], 0.021, 0.017), 0.015); } },
  { name: 'helmet', col: 3, res: 0.0105, box: [[-0.17, 1.52, -0.18], [0.17, 1.86, 0.2]], bones: ['head'], f(p) {
    let d = ell(p, [0, 1.705, -0.005], [0.126, 0.13, 0.148]);
    d = smax(d, -(ell(p, [0, 1.655, 0.1], [0.098, 0.088, 0.13])), 0.014);
    d = smax(d, 1.605 + 0.05 * cl(p[2] * 5 + 0.3) - p[1], 0.02);
    d = smin(d, box(p, [0, 1.765, 0.13], [0.085, 0.006, 0.035], 0.006), 0.02);
    for (const x of [-0.045, 0, 0.045]) d = smax(d, -cone(p, [x, 1.83, -0.06], [x, 1.84, 0.03], 0.011, 0.011), 0.006);
    return d; } },
  { name: 'face', col: 4, res: 0.012, box: [[-0.14, 1.44, -0.12], [0.14, 1.78, 0.17]], bones: ['head', 'neck'], f(p) {
    let d = ell(p, [0, 1.66, 0.012], [0.088, 0.112, 0.1]);
    d = smin(d, ell(p, [0, 1.605, 0.045], [0.066, 0.05, 0.07]), 0.03);
    return smin(d, cone(p, [0, 1.46, 0], [0, 1.58, 0.01], 0.072, 0.07), 0.03) + 0.002 * Math.sin(p[1] * 160) * cl((1.61 - p[1]) * 20); } },
  { name: 'frame', col: 2, res: 0.009, box: [[-0.15, 1.59, -0.17], [0.15, 1.76, 0.19]], bones: ['head'], f(p) {
    const g = smax(ell(p, [0, 1.677, 0.055], [0.1, 0.054, 0.098]), 0.05 - p[2], 0.01);
    return Math.min(g, smax(Math.abs(ell(p, [0, 1.7, -0.005], [0.133, 0.1375, 0.1555])) - 0.0045, Math.abs(p[1] - 1.685) - 0.016, 0.003)); } },
  { name: 'lens', col: 5, res: 0.009, box: [[-0.13, 1.6, 0.04], [0.13, 1.76, 0.2]], bones: ['head'], f(p) { return smax(ell(p, [0, 1.677, 0.055], [0.09, 0.045, 0.107]), 0.085 - p[2], 0.006); } },
  { name: 'pack', col: 6, res: 0.0115, box: [[-0.2, 1.04, -0.36], [0.2, 1.52, 0.2]], bones: ['chest'], f(p) {
    let d = box(p, [0, 1.265, -0.215], [0.125, 0.19, 0.065], 0.05);
    d = smin(d, box(p, [0, 1.2, -0.285], [0.09, 0.085, 0.022], 0.02), 0.014);
    d += 0.003 * Math.sin(p[1] * 70 + p[0] * 6);
    const m = mir(p); // straps
    const tor = Math.abs(cone(p, [0, 1.05, 0], [0, 1.37, -0.01], 0.197, 0.208, 0.72)) - 0.007;
    d = Math.min(d, smax(smax(tor, Math.abs(m[0] - 0.105) - 0.018, 0.004), Math.max(1.12 - p[1], p[1] - 1.47), 0.01));
    return Math.min(d, box(p, [0.17, 1.24, -0.2], [0.008, 0.2, 0.008], 0.006)); } },
];

const segs = Object.fromEntries(BONES.map(([n, , x, y, z]) => { const kid = BONES.find((b) => b[1] === n && !(n === 'chest' && b[0] !== 'neck') && !(n === 'hips' && b[0] !== 'spine')); return [n, [[x, y, z], kid ? kid.slice(2) : n.startsWith('hand') ? [x * 1.15, y, z] : n === 'head' ? [0, 1.8, 0] : [x, y - 0.06, z + 0.12]]]; }));
const pos = [], nor = [], col = [], si = [], sw = [], idx = [];
for (const P of PARTS) {
  const [lo, hi] = P.box, h = P.res, N = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), id = (i, j, k) => (i * N[1] + j) * N[2] + k;
  const F = new Float32Array(N[0] * N[1] * N[2]);
  for (let i = 0; i < N[0]; i++) for (let j = 0; j < N[1]; j++) for (let k = 0; k < N[2]; k++) F[id(i, j, k)] = P.f([lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]);
  const vid = new Int32Array(F.length).fill(-1), start = pos.length / 3;
  const E = []; for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) { const x = a ^ b; if (x === 1 || x === 2 || x === 4) E.push([a, b]); }
  for (let i = 0; i < N[0] - 1; i++) for (let j = 0; j < N[1] - 1; j++) for (let k = 0; k < N[2] - 1; k++) {
    const v = []; let neg = 0; for (let c = 0; c < 8; c++) { const f = F[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; v.push(f); if (f < 0) neg++; }
    if (!neg || neg === 8) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    const p = [lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h];
    vid[id(i, j, k)] = pos.length / 3; pos.push(...p);
    const e = 0.004, g = [P.f([p[0] + e, p[1], p[2]]) - P.f([p[0] - e, p[1], p[2]]), P.f([p[0], p[1] + e, p[2]]) - P.f([p[0], p[1] - e, p[2]]), P.f([p[0], p[1], p[2] + e]) - P.f([p[0], p[1], p[2] - e])], l = len(...g) || 1;
    nor.push(g[0] / l, g[1] / l, g[2] / l); col.push(P.col);
    const side = p[0] >= 0 ? 'L' : 'R', cand = [];
    for (const b of P.bones) { const name = segs[b] ? b : b + side, [a, c] = segs[name]; let d = cone(p, a, c, 0, 0); if (name.startsWith('uarm')) d += Math.max(0, 0.2 - Math.abs(p[0])) * 0.8; if (name === 'hips' && P.name === 'pants') d += Math.max(0, 0.86 - p[1]) * 2; cand.push([BONES.findIndex((q) => q[0] === name), 1 / (Math.max(d, 0.01) ** 5)]); }
    cand.sort((a, b) => b[1] - a[1]); const top = cand.slice(0, 4), sum = top.reduce((s, c) => s + c[1], 0); while (top.length < 4) top.push([0, 0]);
    si.push(...top.map((c) => c[0])); sw.push(...top.map((c) => c[1] / sum));
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let i = 1; i < N[0] - 1; i++) for (let j = 1; j < N[1] - 1; j++) for (let k = 1; k < N[2] - 1; k++) {
    const f = F[id(i, j, k)] < 0;
    if (f !== F[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], f);
    if (f !== F[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], f);
    if (f !== F[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], f);
  }
  console.log(P.name, pos.length / 3 - start);
}
const V = pos.length / 3, head = new Uint32Array([V, idx.length]);
const bufs = [head, new Float32Array(pos), new Int8Array(nor.flatMap((v, i) => (i % 3 === 2 ? [v * 127, 0] : [v * 127]))), new Uint8Array(si), new Uint8Array(sw.map((w) => Math.round(w * 255))), new Uint32Array(idx), new Uint8Array(col)];
fs.writeFileSync(new URL('../public/rider.bin', import.meta.url), Buffer.concat(bufs.map((b) => Buffer.from(b.buffer))));
console.log(V, 'verts', idx.length / 3, 'tris');

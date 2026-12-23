// The year as ground. x runs across the week (Sunday on the rider's left), s runs
// downhill through the weeks. World space is (x, y, -s).
import { hash, rng, perlin, clamp, lerp, smooth } from './rand.js';

export const CELL = 34;
export const HALF = CELL * 3.5;
export const X0 = -230, NX = 461, S0 = -140, TAIL = 240;
const TREES = [0, 8, 13, 20, 30];

export function buildYear(data) {
  const first = new Date(data.days[0].date + 'T00:00:00Z').getUTCDay();
  const weeks = Math.ceil((first + data.days.length) / 7);
  const cells = new Array(weeks * 7).fill(null);
  const max = Math.max(1, ...data.days.map((d) => d.count));
  const logMax = Math.log1p(max);
  data.days.forEach((d, i) => {
    const k = i + first;
    cells[k] = { ...d, week: (k / 7) | 0, dow: k % 7, norm: d.count ? Math.max(0.12, Math.log1p(d.count) / logMax) : 0 };
  });
  const totals = Array.from({ length: weeks }, (_, w) => cells.slice(w * 7, w * 7 + 7).reduce((n, c) => n + (c?.count ?? 0), 0));
  const months = [];
  let last = null;
  for (const c of cells) if (c) { const m = c.date.slice(0, 7); if (m !== last) { if (last) months.push({ week: c.week, s: (c.week + c.dow / 7) * CELL, date: c.date }); last = m; } }
  return { user: data.user, rough: !!data.rough, total: data.total, cells, weeks, totals, months, max, from: data.days[0].date, to: data.days.at(-1).date, active: data.days.filter((d) => d.count > 0).length };
}

export function buildField(year) {
  const seed = hash(year.user.toLowerCase());
  const rand = rng(seed), n1 = perlin(seed + 1), n2 = perlin(seed + 2);
  const { weeks, cells, totals } = year;
  const L = weeks * CELL, NS = L + TAIL - S0 + 1;
  const cell = (w, d) => (w < 0 || w >= weeks || d < 0 || d > 6 ? null : cells[w * 7 + d]);
  const logTot = Math.log1p(Math.max(1, ...totals));
  const load = totals.map((t) => Math.log1p(t) / logTot);

  // Piste: cheapest way down the year that still wanders, found by dynamic programming.
  const cost = [], from = [];
  for (let w = 0; w < weeks; w++) {
    cost.push([]); from.push([]);
    const want = 3 + Math.sin(w * 0.52 + seed % 7) * 1.7 + Math.sin(w * 0.19 + seed % 5) * 1.1;
    for (let d = 0; d < 7; d++) {
      const own = [0, 0.5, 1.2, 2.6, 4][cell(w, d)?.level ?? 0] + Math.abs(d - want) * 0.75 + (d === 0 || d === 6 ? 2 : 0);
      let best = Infinity, arg = d;
      if (w === 0) best = Math.abs(d - 3) * 3;
      else for (let e = Math.max(0, d - 1); e <= Math.min(6, d + 1); e++) { const c = cost[w - 1][e] + Math.abs(e - d) * 0.3; if (c < best) { best = c; arg = e; } }
      cost[w][d] = best + own; from[w][d] = arg;
    }
  }
  const path = []; let d = cost[weeks - 1].indexOf(Math.min(...cost[weeks - 1]));
  for (let w = weeks - 1; w >= 0; w--) { path[w] = d; d = from[w][d]; }
  let px = new Float32Array(NS);
  for (let i = 0; i < NS; i++) {
    const s = i + S0, w = s / CELL - 0.5, a = clamp(Math.floor(w), 0, weeks - 1), b = clamp(a + 1, 0, weeks - 1);
    px[i] = s < CELL * 0.5 ? 0 : s > L - 10 ? 0 : (lerp(path[a], path[b], clamp(w - a)) - 3) * CELL;
  }
  for (let pass = 0; pass < 3; pass++) {
    const q = new Float32Array(NS), R = 24; let sum = 0;
    for (let i = -R; i <= R; i++) sum += px[clamp(i, 0, NS - 1)];
    for (let i = 0; i < NS; i++) { q[i] = sum / (2 * R + 1); sum += px[clamp(i + R + 1, 0, NS - 1)] - px[clamp(i - R, 0, NS - 1)]; }
    px = q;
  }
  const pisteX = (s) => { const f = clamp(s - S0, 0, NS - 1.001), i = f | 0; return lerp(px[i], px[i + 1], f - i); };

  // Pitch: busy weeks are steeper.
  const Y = new Float32Array(NS); let y = 0;
  for (let i = 0; i < NS; i++) {
    const s = i + S0, w = clamp(s / CELL - 0.5, 0, weeks - 1), a = w | 0, l = lerp(load[a], load[Math.min(a + 1, weeks - 1)], w - a);
    let deg = 17 + 8 * l + 2.5 * Math.sin(s / 95 + seed % 11);
    deg = lerp(2, deg, smooth(-34, 24, s));
    deg = lerp(deg, 1.5, smooth(L - 6, L + 70, s));
    deg = lerp(deg, -7, smooth(L + 90, L + 170, s));
    Y[i] = y; y -= Math.tan((deg * Math.PI) / 180);
  }
  const pitch = Y;

  // Kickers sit on the piste in the biggest weeks. Quiet years still get eight.
  const order = totals.map((t, w) => ({ t, w })).filter((o) => o.w >= 3 && o.w <= weeks - 3).sort((a, b) => b.t - a.t || ((a.w * 7919) % 53) - ((b.w * 7919) % 53));
  const kickers = [];
  for (const o of order) {
    if (kickers.length >= 12) break;
    if (kickers.some((k) => Math.abs(k.week - o.w) < 4)) continue;
    const s = (o.w + 0.55) * CELL, rank = kickers.length;
    kickers.push({ week: o.w, s, x: pisteX(s), h: rank < 2 ? 4.1 : rank < 6 ? 3.1 : 2.2, total: o.t, big: rank < 2 });
  }
  kickers.sort((a, b) => a.s - b.s);

  const H = new Float32Array(NX * NS);
  for (let i = 0; i < NS; i++) {
    const s = i + S0, z = s, c0 = px[i], w = Math.floor(s / CELL);
    const c1 = px[Math.min(NS - 1, i + 12)], cm = px[Math.max(0, i - 12)];
    const bank = clamp(((c1 - 2 * c0 + cm) / 144) * 9, -0.16, 0.16);
    const open = smooth(-30, 40, s) * (1 - smooth(L - 20, L + 50, s));
    const near = kickers.filter((k) => s > k.s - 24 && s < k.s + 5);
    for (let j = 0; j < NX; j++) {
      const x = j + X0, ax = Math.abs(x), dx = x - c0;
      const on = 1 - smooth(6, 17, Math.abs(dx));
      let h = Y[i] + (ax / 112) ** 2 * 3 * open;
      if (ax > 112) h += ((ax - 112) / 40) ** 1.6 * 9;
      const roll = n1(x / 120, z / 120) * 5 + n2(x / 38, z / 38) * 1.5;
      const drift = 1 - Math.abs(n2(x / 9 + z / 40, z / 21)) * 2, fine = n1(x / 11, z / 11) * 0.2 + drift * Math.abs(drift) * 0.2;
      const u = x / CELL + 3.5, d = Math.floor(u), c = cell(w, d);
      let bump = 0;
      if (ax < HALF) {
        const a = Math.sin(Math.PI * (u - d)) * Math.sin(Math.PI * (s / CELL - w));
        bump = c && c.level ? a * (0.5 + 2.2 * c.norm) : -a * 0.55;
      }
      h += (roll * lerp(1, 0.55, on) + (fine + bump) * lerp(1, 0.3, on)) * lerp(0.15, 1, open);
      h -= on * 0.8 * open;
      h += bank * clamp(dx, -13, 13) * on * open * -1;
      for (const k of near) {
        const across = 1 - smooth(4.6, 7.4, Math.abs(x - k.x)); if (!across) continue;
        const t = (s - (k.s - 20)) / 20;
        h += t < 0 ? 0 : t <= 1 ? k.h * t ** 1.75 * across : k.h * (1 - smooth(0, 3, s - k.s)) * across;
      }
      H[i * NX + j] = h;
    }
  }
  const bank = new Float32Array(NX * NS);
  const height = (x, s) => {
    const fx = clamp(x - X0, 0, NX - 1.001), fs = clamp(s - S0, 0, NS - 1.001), j = fx | 0, i = fs | 0, u = fx - j, v = fs - i, k = i * NX + j;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + NX] * (1 - u) + H[k + NX + 1] * u) * v;
  };

  // Every contribution level is a stand of spruce. Blank days stay blank.
  // Rock gorges squeeze the piste between jumps, so the run has rooms.
  const trees = [], rocks = [], gorges = [];
  for (let s = 150, i = 0; s < L - 150; s += 24) {
    const len = 52 + rand() * 34; if (kickers.some((k) => s + len > k.s - 34 && s - 12 < k.s + 78)) continue;
    gorges.push({ s, e: s + len }); for (const side of [-1, 1]) { const one = i % 3 === 2 && side > 0; for (let q = s + rand() * 5; q < s + len; q += 6.5 + rand() * 4) { if (one && rand() < 0.75) continue; const end = smooth(0, 0.3, (q - s) / len) * (1 - smooth(0.7, 1, (q - s) / len)), r = 3.4 + 4.6 * end + rand() * 2, x = pisteX(q) + side * (10.2 + r * 0.95 + rand() * 2.4); rocks.push({ x, s: q, y: height(x, q), r, tall: 1.05 + end * 0.9 + rand() * 0.35, rot: rand() * 6.28, seed: rand() }); } }
    s += len + 80 + rand() * 50; i++;
  }
  const clear = (x, s) => { const k = kickers.find((q) => s > q.s - 30 && s < q.s + 75); return Math.abs(x - pisteX(s)) > (k ? 11 : 8.5); };
  for (const c of cells) {
    if (!c?.level) continue;
    const n = TREES[c.level], placed = [], inset = 3.4, size = CELL - inset * 2;
    for (let t = 0; t < n * 9 && placed.length < n; t++) {
      const x = (c.dow - 3.5) * CELL + inset + rand() * size, s = c.week * CELL + inset + rand() * size;
      if (!clear(x, s) || s < 24 || s > L - 8 || rocks.some((q) => (q.x - x) ** 2 + (q.s - s) ** 2 < (q.r * 0.92) ** 2)) continue;
      if (placed.some((p) => (p.x - x) ** 2 + (p.s - s) ** 2 < 14)) continue;
      const tall = lerp(6.5, 13, c.level / 4) * (0.72 + rand() * 0.6) * (c.level === 4 && rand() < 0.2 ? 1.4 : 1);
      const p = { x, s, y: height(x, s) - 0.25, h: tall, r: 0.42 + tall * 0.022, cell: c.week * 7 + c.dow, tone: c.level / 4, rot: rand() * 6.28, seed: rand() };
      placed.push(p); trees.push(p);
    }
    if (c.level >= 3) for (let t = 0; t < 3; t++) {
      const x = (c.dow - 3.5 + 0.15 + rand() * 0.7) * CELL, s = (c.week + 0.15 + rand() * 0.7) * CELL;
      if (clear(x, s) && s < L - 10) { const r = 1 + rand() * 1.7; rocks.push({ x, s, y: height(x, s), r, tall: 0.75 + rand() * 0.4, rot: rand() * 6.28, seed: rand() }); }
    }
  }
  // Smaller stone tells the story of the big: rubble at the foot of each wall, half-buried boulders by the run.
  const stone = (x, s, r) => { if (clear(x, s) && s > 20 && s < L - 12) rocks.push({ x, s, y: height(x, s) - r * 0.28, r, tall: 0.6 + rand() * 0.35, wide: 0.75 + rand() * 0.6, rot: rand() * 6.28, seed: rand(), small: r < 0.75 }); };
  for (const q of rocks.slice()) if (q.r > 2.6) for (let i = 0; i < 6; i++) { const a = rand() * 6.28, d = q.r * (0.95 + rand() * 0.55); stone(q.x + Math.cos(a) * d, q.s + Math.sin(a) * d, 0.22 + rand() ** 2.4 * 1.3); }
  for (let s = 60; s < L - 60; s += 26 + rand() * 46) { const side = rand() < 0.5 ? -1 : 1, x = pisteX(s) + side * (11 + rand() * 9), big = 0.7 + rand() ** 1.6 * 2; stone(x, s, big); for (let i = 0, n = 2 + rand() * 4; i < n; i++) stone(x + side * (rand() - 0.2) * 5, s + (rand() - 0.5) * 7, 0.2 + rand() * 0.5); }
  // outcrops on the open slopes either side of the year
  for (let t = 0; t < 150; t++) { const side = rand() < 0.5 ? -1 : 1, x = side * (HALF + 8 + rand() ** 1.3 * 92), s = S0 + 60 + rand() * (NS - 120); if (side > 0 && Math.abs(x - 140) < 17) continue; const r = 2 + rand() ** 2.2 * 11; rocks.push({ x, s, y: height(x, s), r, tall: 0.7 + rand() * 0.75, wide: 0.7 + rand() * 0.7, rot: rand() * 6.28, seed: rand() }); }
  // wind banks snow against anything big; the riding line keeps its shape
  for (const q of rocks) { if (q.r < 1.6) continue; const R = q.r * 1.75, hi = Math.min(1.7, q.r * 0.24); for (let i = Math.max(1, Math.floor(q.s - R - S0)); i <= Math.min(NS - 2, q.s + R - S0); i++) for (let j = Math.max(1, Math.floor(q.x - R - X0)); j <= Math.min(NX - 2, q.x + R - X0); j++) { const x = j + X0, s = i + S0, d = Math.hypot(x - q.x, s - q.s) / R; if (d < 1) { const k = i * NX + j; H[k] += Math.max(0, hi * (1 - d * d) ** 1.5 - bank[k]) * smooth(7.5, 11, Math.abs(x - px[i])); bank[k] = Math.max(bank[k], hi * (1 - d * d) ** 1.5); } } }
  for (const t of trees) t.y = height(t.x, t.s) - 0.25;
  for (let t = 0; t < 3000; t++) {
    const side = rand() < 0.5 ? -1 : 1, x = side * (HALF + 9 + rand() ** 1.5 * 98), s = S0 + 10 + rand() * (NS - 20);
    if (n1(x / 45, s / 45 + 9) < -0.12 || (side > 0 && Math.abs(x - 140) < 7) || rocks.some((q) => (q.x - x) ** 2 + (q.s - s) ** 2 < (q.r * 0.95) ** 2)) continue;
    const h = 8 + rand() * 10;
    trees.push({ x, s, y: height(x, s) - 0.3, h, r: 0.42 + h * 0.022, cell: -1, tone: 0.8 + rand() * 0.4, rot: rand() * 6.28, seed: rand() });
  }

  const B = 8, buckets = new Map();
  const put = (o, r) => { const e = { x: o.x, s: o.s, y: o.y, r, h: o.h ?? o.r * (o.tall + 0.2), o }, reach = Math.ceil(Math.max(0, r - 5) / B), m = Math.floor(o.s / B); for (let k = m - reach; k <= m + reach; k++) { if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(e); } };
  trees.forEach((t) => put(t, t.r)); rocks.forEach((r) => { if (!r.small) put(r, r.r * 0.76); });
  const solids = (s, out = []) => { out.length = 0; const k = Math.floor(s / B); for (let i = k - 1; i <= k + 1; i++) { const b = buckets.get(i); if (b) out.push(...b); } return out; };

  const at = (x, s) => { const w = Math.floor(s / CELL), dd = Math.floor(x / CELL + 3.5); return cell(w, dd); };
  const normal = (x, s, out) => { const e = 0.9; return out.set(height(x - e, s) - height(x + e, s), 2 * e, height(x, s + e) - height(x, s - e)).normalize(); };
  return { year, seed, H, NS, L, height, normal, pisteX, kickers, gorges, trees, rocks, solids, at, finish: L + 34, drop: -height(0, L + 34), pitch };
}

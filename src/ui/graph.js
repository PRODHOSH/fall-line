import { clamp } from '../world/rand.js';
// One way to draw the year everywhere: rail, finish and share image.
const LV = ['rgb(255 255 255 / .14)', '#2f8f4a', '#3fb95f', '#6fe08a', '#b8f7c5'], NIGHT = { levels: LV, ridden: '#ff6b2c', line: '#fff' };
const CELL = 34, dayY = (x) => clamp(x / CELL + 3.5, 0.08, 6.92);

// Maps week positions to pixels. With a focus, the weeks around it swell like a lens.
function columns(weeks, width, focus, power) {
  const w = new Float32Array(weeks), x = new Float32Array(weeks + 1); let sum = 0;
  for (let i = 0; i < weeks; i++) { const d = i + 0.5 - focus; w[i] = 1 + power * Math.exp(-(d * d) / 14); sum += w[i]; }
  for (let i = 0; i < weeks; i++) { w[i] *= width / sum; x[i + 1] = x[i] + w[i]; }
  return { w, x, at: (p) => { p = clamp(p, 0, weeks - 1e-4); const i = p | 0; return x[i] + w[i] * (p - i); }, size: (p) => { p = clamp(p - 0.5, 0, weeks - 1.001); const i = p | 0; return w[i] + (w[i + 1] - w[i]) * (p - i); } };
}
export function drawYear(g, year, { x = 0, y, width, focus = -1, power = 0, days, since, now = 0, line, head, stroke = 2.5, look = NIGHT }) {
  const C = columns(year.weeks, width, focus, power), top = (p, d) => y - (7 - d) * C.size(p);
  for (const c of year.cells) {
    if (!c) continue; const id = c.week * 7 + c.dow, w = C.w[c.week], on = days?.has(id), cx = x + C.x[c.week] + w / 2, cy = y - (6.5 - c.dow) * w;
    const age = on && since ? clamp((now - (since.get(id) ?? -9)) / 0.5) : 1, pop = on ? 1 + 0.75 * (1 - age) ** 2 : 1, s = w * (c.level ? 0.8 : 0.34) * pop;
    g.globalAlpha = on || !days ? 1 : c.week < focus - 1 ? 0.55 : 1; g.fillStyle = on ? look.ridden : look.levels[c.level]; g.beginPath(); g.roundRect(cx - s / 2, cy - s / 2, s, s, s * 0.22); g.fill();
  }
  g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round';
  if (line?.length > 1) { g.strokeStyle = look.line; g.lineWidth = stroke; g.beginPath(); for (const [px, s] of line) g.lineTo(x + C.at(s / CELL), top(s / CELL, dayY(px))); if (head) g.lineTo(x + C.at(head[1] / CELL), top(head[1] / CELL, dayY(head[0]))); g.stroke(); }
  if (!head) return;
  const hx = x + C.at(head[1] / CELL), hy = top(head[1] / CELL, dayY(head[0])); g.fillStyle = look.line; g.beginPath(); g.arc(hx, hy, stroke * 2.1, 0, 7); g.fill();
}
export function fit(cv, w, h) { const r = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * r), H = Math.round(h * r); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; cv.style.width = w + 'px'; cv.style.height = h + 'px'; } const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); return g; }

export const clock = (t, d = 2) => { const k = 10 ** d, n = Math.floor(t * k + 1e-6), m = Math.floor(n / k / 60); return `${m}:${((n - m * 60 * k) / k).toFixed(d).padStart(d ? 3 + d : 2, '0')}`; };
export const nice = (date, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });


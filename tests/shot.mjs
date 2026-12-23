// Dev helper: drives the real page in Chromium and saves frames.
import { chromium } from 'playwright';
export async function session({ w = 1440, h = 900, path = '/?debug&dpr=1', touch = false, headless = true, base = 'http://localhost:5287', calm = false } = {}) {
  const b = await chromium.launch({ headless, executablePath: process.env.FL_CHROME, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, reducedMotion: calm ? 'reduce' : 'no-preference' }), p = await c.newPage(); const errs = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.text().slice(0, 700)); }); p.on('pageerror', (e) => errs.push('PAGE ' + e.stack?.slice(0, 500)));
  await p.goto(base + path); return { b, p, errs };
}

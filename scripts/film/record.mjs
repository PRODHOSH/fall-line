// Records the real game one frame at a time: the page's clock is stepped by hand, so every frame of
// the film is exactly 1/60 s apart. Needs the dev server on 5287.
//   node scripts/film/record.mjs run <user> <out>    whole visit: home, chart, mountain, ride, finish
//   node scripts/film/record.mjs jumps <user> <out>  each big jump again, from the side
import fs from 'node:fs'; import { chromium } from 'playwright';
const [, , kind = 'run', user = 'torvalds', out = 'film/run', limit = '9000'] = process.argv; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.FL_CHROME, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }), p = await c.newPage(); p.on('pageerror', (e) => console.log('PAGE', e.message));
await p.addInitScript(() => {
  let t = 0, id = 1, rafs = [], seed = 7; const timers = new Map(), chan = new MessageChannel(), waits = []; chan.port1.onmessage = () => waits.shift()?.();
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  performance.now = () => t; window.requestAnimationFrame = (f) => { rafs.push(f); return id++; }; window.setTimeout = (f, ms = 0, ...a) => { timers.set(++id, { at: t + ms, f, a }); return id; }; window.clearTimeout = (i) => timers.delete(i);
  const breathe = () => new Promise((r) => { waits.push(r); chan.port2.postMessage(0); });
  window.__step = async (dt) => {
    t += dt * 1000; for (const [i, w] of [...timers]) if (w.at <= t) { timers.delete(i); w.f(...w.a); } await breathe();
    const now = rafs; rafs = []; for (const f of now) f(t); await breathe();
    for (const a of document.getAnimations()) { if (!a.held) { a.pause(); a.held = 1; a.currentTime = a.currentTime ?? 0; } const end = a.effect.getComputedTiming().endTime; if (a.currentTime + dt * 1000 >= end) a.finish(); else a.currentTime += dt * 1000; } };
  window.__log = []; window.__sound = (s) => { const P = Object.getPrototypeOf(s); for (const n of Object.getOwnPropertyNames(P)) { if (['constructor', 'set'].includes(n)) continue; s[n] = (...a) => { if (n === 'start') return; if (n === 'tick') { const r = a[0]; a = [{ speed: r.speed, grounded: r.grounded, down: r.down, edge: r.edge, slip: r.slip, brake: r.brake }, a[1], a[2]]; } window.__log.push([n, a]); }; } };
});
await p.goto('http://localhost:5287/?debug' + (kind === 'run' ? '' : '&bot')); const cdp = await c.newCDPSession(p);
const D = 1 / 60, step = (dt = D) => p.evaluate((dt) => window.__step(dt), dt), rows = []; let n = 0;
const shoot = async (tag) => { const st = await p.evaluate(() => { const l = window.__log; window.__log = []; const r = window.fl.ride; return { l, m: fl.mode, s: r.s, x: r.pos.x, v: r.speed, g: r.grounded, air: r.airTime, day: 0 }; }); const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 }); fs.writeFileSync(`${out}/${String(n).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64')); rows.push({ n: n++, tag, ...st }); };
const flush = () => fs.writeFileSync(`${out}/rows.json`, JSON.stringify(rows));
for (let i = 0; i < 4000 && !(await p.evaluate(() => window.fl?.mode === 'home')); i++) { await step(); if (i % 20 === 0) await p.waitForTimeout(60); }
await p.evaluate(() => window.__sound(fl.sound)); for (let i = 0; i < 90; i++) await step(); const t0 = Date.now();
if (kind === 'run') {
  const film = async (k, tag) => { for (let i = 0; i < k; i++) { await step(); await shoot(tag); } };
  await film(40, 'home'); await p.focus('#user'); for (const ch of user) { await p.keyboard.type(ch); await film(6, 'type'); } await film(20, 'type'); await p.keyboard.press('Enter');
  const until = async (fn, tag, max) => { for (let i = 0; i < max && !(await p.evaluate(fn)); i++) await film(1, tag); };
  await until(() => fl.mode === 'gate', 'reveal', 1400); await film(20, 'gate'); await p.evaluate(() => fl.setBot(true)); await p.keyboard.press('Space');
  for (let i = 0; i < +limit && !(await p.evaluate(() => fl.mode === 'end')); i++) { await film(1, 'ride'); if (i % 300 === 0) { flush(); console.log(n, ((Date.now() - t0) / n) | 0, 'ms a frame'); } } await film(480, 'end');
} else {
  await p.fill('#user', user); await p.keyboard.press('Enter'); for (let i = 0; i < 3000 && !(await p.evaluate(() => fl.mode === 'gate')); i++) { await step(); if (i % 40 === 0) await p.waitForTimeout(40); }
  await p.addStyleTag({ content: 'body > :not(#view){display:none!important}' }); await p.evaluate(() => fl.drop()); const k = await p.evaluate(() => fl.world.field.kickers.length);
  for (let i = 0; i < k; i++) {
    await p.evaluate((i) => { const F = fl.world.field, r = fl.ride, s = F.kickers[i].s - 46, x = F.pisteX(s); r.pos.set(x, F.height(x, s), -s); r.vel.set(0, -7, -22); r.yaw = 0; r.grounded = true; r.down = 0; r.time = 5; fl.chase.snap(r, F); fl.world.trees.force(); fl.setDay([0.1, 0.16, 0.22, 0.28, 0.34, 0.4, 0.5, 0.6, 0.7, 0.8][i]);
      const side = i % 2 ? 1 : -1, C = fl.cam; window.__cam ??= Object.getPrototypeOf(fl.chase).update; const p0 = { x: 0, y: 0, z: 0, ok: 0 };
      fl.chase.update = (ride, f, dt) => { const g = { x: ride.pos.x + side * 2.5, y: ride.pos.y + 0.35, z: ride.pos.z + 3.7 }; const e = p0.ok ? 1 - Math.exp(-9 * dt) : 1; p0.ok = 1; for (const a of 'xyz') p0[a] += (g[a] - p0[a]) * e + (a === 'z' ? ride.vel.z : a === 'y' ? ride.vel.y : ride.vel.x) * dt * (1 - e) * (e < 1 ? 1 : 0); const y = Math.max(p0.y, f.height(p0.x, -p0.z) + 0.7); C.position.set(p0.x, y, p0.z); C.up.set(0, 1, 0); C.lookAt(ride.pos.x - side * 0.5, ride.pos.y + 1.05, ride.pos.z); C.fov = 50; C.updateProjectionMatrix(); }; }, i);
    for (let f = 0; f < 400 && !(await p.evaluate((i) => fl.ride.s > fl.world.field.kickers[i].s - 9, i)); f++) await step(); for (let f = 0; f < 190; f++) { await step(D * 0.55); await shoot('jump' + i); }
  }
}
flush(); console.log(kind, n, 'frames', ((Date.now() - t0) / 1000) | 0, 's'); await b.close();

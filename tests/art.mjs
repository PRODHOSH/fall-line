// Drives the artifact build from a plain static server: famous riders, the paste flow and sub-path assets.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { session } from './shot.mjs';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = 'dist-artifact' + decodeURIComponent(q.url.split('?')[0]).replace(/^\/a\/b/, '').replace(/\/$/, '/index.html'); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] ?? 'application/octet-stream'); fs.createReadStream(f).pipe(r); }).listen(5291);
const { b, p, errs } = await session({ w: 1100, h: 760, base: 'http://localhost:5291', path: '/a/b/?debug&dpr=1' }); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
await p.waitForFunction(() => window.fl?.mode === 'home', null, { timeout: 40000 }); await p.waitForTimeout(1500); await p.screenshot({ path: 'shots/a0.png' });
await p.fill('#user', 'gaearon'); await p.click('#go button'); await p.waitForTimeout(500); await p.screenshot({ path: 'shots/a1.png' }); await p.click('#b-back');
await p.click('#famous button'); await p.waitForFunction(() => fl.mode === 'gate', null, { timeout: 40000 }); await p.screenshot({ path: 'shots/a2.png' }); await p.keyboard.press('Space'); await p.waitForTimeout(4000); await p.screenshot({ path: 'shots/a3.png' });
console.log(await p.evaluate(() => [fl.mode, fl.world.year.user, fl.ride.s | 0, location.href]), errs); await b.close(); srv.close();

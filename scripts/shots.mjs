// README stills: rides a whole year on autopilot, then keeps the finish card, share panel, pause and year map.
// Needs: npx vite build --mode artifact && npx vite preview --outDir dist-artifact --port 5293
import fs from 'node:fs'; import { session } from '../tests/shot.mjs';
const { b, p, errs } = await session({ w: 1280, h: 720, base: 'http://localhost:5293', path: '/?debug&bot&dpr=1.5' }), jpg = (n) => p.screenshot({ path: `docs/${n}.jpg`, type: 'jpeg', quality: 84 });
await p.waitForFunction(() => window.fl?.mode === 'home', null, { timeout: 40000 }); await p.click('#go button'); await p.waitForFunction(() => fl.mode === 'gate', null, { timeout: 40000 }); await p.evaluate(() => fl.drop()); await p.waitForTimeout(42000);
await p.evaluate(() => fl.pause()); await p.waitForTimeout(1200); await p.click('#s-seg button:nth-child(2)'); await p.waitForTimeout(1200); await jpg('photo-mode'); await p.click('#s-swap'); await p.waitForTimeout(2600); await jpg('year-map'); await p.evaluate(() => fl.resume());
await p.waitForFunction(() => fl.mode === 'end' && document.querySelector('#card.on'), null, { timeout: 120000 }); await p.waitForTimeout(6500); await jpg('finish');
fs.writeFileSync('docs/card.png', Buffer.from(await p.evaluate(async () => { const u = new Uint8Array(await (await fetch(document.getElementById('card-img').src)).arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t); }), 'base64'));
await p.click('#share-open'); await p.waitForTimeout(600); await jpg('share'); console.log('done', errs); await b.close();

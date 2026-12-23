// Plays with real key presses and checks the things a player relies on.
import { session } from './shot.mjs';
const { b, p, errs } = await session({ path: '/?debug&dpr=1' }); const out = {}, ok = (n, v) => { out[n] = v; };
await p.waitForFunction(() => window.fl, null, { timeout: 25000 }); const st = (fn) => p.evaluate(fn);
await p.fill('#user', 'no such name'); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.getElementById('err').textContent, null, { timeout: 15000 }); ok('bad name', await st(() => document.getElementById('err').textContent)); await p.screenshot({ path: 'shots/err.png' });
await p.fill('#user', 'PRODHOSH'); await p.keyboard.press('Enter'); await p.waitForFunction(() => fl.mode === 'gate', null, { timeout: 30000 }); await p.waitForTimeout(500); await p.screenshot({ path: 'shots/gateBig.png', clip: { x: 470, y: 330, width: 500, height: 420 } });
await p.keyboard.press('Space'); await p.waitForTimeout(700); ok('space drops in', await st(() => fl.mode)); await p.screenshot({ path: 'shots/hint.png' });
const x0 = await st(() => fl.ride.yaw); await p.keyboard.down('d'); await p.waitForTimeout(450); const x1 = await st(() => fl.ride.yaw); await p.keyboard.up('d'); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(700); const x2 = await st(() => fl.ride.yaw); await p.keyboard.up('ArrowLeft'); ok('D turns right, left arrow turns left', [x1 > x0 + 0.1, x2 < x1 - 0.1]);
await p.keyboard.down('Space'); await p.waitForTimeout(500); ok('jump charges', await st(() => +fl.ride.charge.toFixed(2))); await p.keyboard.up('Space'); await p.waitForTimeout(150); ok('airborne', await st(() => !fl.ride.grounded));
await p.waitForTimeout(1500); await p.keyboard.press('Escape'); await p.waitForTimeout(400); const t0 = await st(() => fl.ride.time); await p.waitForTimeout(500); ok('escape pauses and clock stops', [await st(() => fl.mode), t0 === (await st(() => fl.ride.time))]);
const wide = await st(() => fl.cam.position.toArray()); await p.keyboard.press('m'); await p.waitForTimeout(1900); ok('M opens map', await st(() => fl.stop.view)); await p.screenshot({ path: 'shots/map.png' });
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#s-save')]); await dl.saveAs('shots/saved.png'); ok('save shot', dl.suggestedFilename());
await p.click('#s-sound'); ok('sound toggle', await p.getAttribute('#s-sound', 'aria-pressed')); await p.keyboard.press('Escape'); await p.waitForTimeout(1500); ok('resume', await st(() => fl.mode));
await p.keyboard.press('r'); await p.waitForTimeout(900); ok('R restarts', await st(() => [fl.mode, fl.ride.time < 1.5]));
await p.evaluate(() => { const F = fl.world.field, r = fl.ride, s = F.L - 60, x = F.pisteX(s); r.pos.set(x, F.height(x, s), -s); r.vel.set(0, -6, -20); }); await p.waitForFunction(() => fl.mode === 'end', null, { timeout: 15000 }); await p.waitForTimeout(6500); await p.screenshot({ path: 'shots/end1.png' });
const [d2] = await Promise.all([p.waitForEvent('download'), p.click('#share-open').then(() => p.click('#save'))]); await p.keyboard.press('Escape'); await d2.saveAs('shots/share.png'); ok('best saved', await st(() => !!localStorage.getItem('fl:best2:prodhosh')));
await p.click('#again'); await p.waitForTimeout(1600); ok('ghost', await p.textContent('#h-ghost')); await p.keyboard.press('Escape'); await p.waitForTimeout(500); await p.click('#s-home'); await p.waitForTimeout(1200); ok('leave', await st(() => [fl.mode, location.pathname]));
console.log(JSON.stringify(out, null, 1), 'errors:', [...new Set(errs)]); await b.close();

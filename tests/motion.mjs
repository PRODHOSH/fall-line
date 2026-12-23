// Frame strips of a real carve and of the rock gorges, for judging motion.
import { session } from './shot.mjs';
const { b, p, errs } = await session({ w: 1200, h: 750 }); await p.waitForFunction(() => window.fl, null, { timeout: 25000 }); await p.click('#go button'); await p.waitForFunction(() => fl.mode === 'gate', null, { timeout: 30000 }); await p.evaluate(() => fl.drop());
const put = (i) => p.evaluate((i) => { const F = fl.world.field, r = fl.ride, s = i < 0 ? 330 : F.gorges[i].s - 22, x = F.pisteX(s); r.pos.set(x, F.height(x, s), -s); r.vel.set(0, -7, -20); r.yaw = 0; r.grounded = true; r.down = 0; fl.chase.snap(r, F); fl.world.trees.force(); return F.gorges.length; }, i);
await put(-1); await p.waitForTimeout(500);
for (const [n, key] of [['c1', 'd'], ['c2', 'd'], ['c3', 'a'], ['c4', 'a']]) { await p.keyboard.down(key); await p.waitForTimeout(n === 'c3' ? 420 : 260); await p.screenshot({ path: `shots/${n}.png` }); if (n === 'c2' || n === 'c4') await p.keyboard.up(key); }
await p.evaluate(() => fl.setBot(true)); const n = await p.evaluate(() => fl.world.field.gorges.length); console.log('gorges', n); for (let i = 0; i < Math.min(4, n); i++) { await put(i); await p.waitForTimeout(1500); await p.screenshot({ path: `shots/g${i}.png` }); }
console.log(errs); await b.close();

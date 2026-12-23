// Shoots candidate frames for the link preview image, 1200 x 630 with the interface hidden.
import { session } from './shot.mjs';
const { b, p } = await session({ w: 1200, h: 630, path: '/?debug&bot&dpr=2' }); await p.waitForFunction(() => window.fl); await p.click('#go button'); await p.waitForFunction(() => fl.mode === 'gate', null, { timeout: 30000 });
await p.addStyleTag({ content: 'body > :not(#view){display:none!important}' }); await p.evaluate(() => fl.drop());
const n = await p.evaluate(() => fl.world.field.kickers.length);
for (let i = 0; i < Math.min(n, 6); i++) {
  await p.evaluate((i) => { const F = fl.world.field, r = fl.ride, s = F.kickers[i].s - 34, x = F.pisteX(s); r.pos.set(x, F.height(x, s), -s); r.vel.set(0, -7, -21); r.yaw = 0; r.grounded = true; r.down = 0; r.time = 5; fl.chase.snap(r, F); fl.world.trees.force(); fl.setDay(0.25); }, i);
  await p.waitForFunction(() => !fl.ride.grounded && fl.ride.airTime > 0.75, null, { timeout: 8000 }).catch(() => {}); await p.evaluate(() => { fl.pause(); });
  for (const [k, yaw, pitch, dist] of [['a', 0.55, 0.02, 4.6], ['b', -0.6, -0.04, 4.2]]) { await p.evaluate(([yaw, pitch, dist]) => { Object.assign(fl.stop, { gy: yaw, gp: pitch, gd: dist }); }, [yaw, pitch, dist]); await p.waitForTimeout(1100); await p.screenshot({ path: `shots/og${i}${k}.png` }); }
  await p.evaluate(() => fl.resume()); await p.waitForTimeout(900);
}
await b.close();

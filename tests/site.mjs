// Types a username into the built site and rides it. BASE=http://localhost:5292 node tests/site.mjs gaearon
import { session } from './shot.mjs'; const user = process.argv[2] ?? 'gaearon';
const { b, p, errs } = await session({ base: process.env.BASE ?? 'http://localhost:5292', path: '/?debug&dpr=1' }); await p.waitForFunction(() => window.fl?.mode === 'home', null, { timeout: 40000 });
await p.fill('#user', user); await p.click('#go button'); await p.waitForFunction(() => fl.mode === 'gate', null, { timeout: 40000 }); await p.keyboard.press('Space'); await p.waitForTimeout(4000); await p.screenshot({ path: 'shots/site.png' });
console.log(await p.evaluate(() => [fl.mode, fl.world.year.user, fl.world.year.total, fl.ride.s | 0, location.pathname]), errs);
await p.goto((process.env.BASE ?? 'http://localhost:5292') + '/antfu?debug'); await p.waitForFunction(() => window.fl?.mode === 'gate', null, { timeout: 40000 }); console.log('deep link', await p.evaluate(() => fl.world.year.user)); await b.close();

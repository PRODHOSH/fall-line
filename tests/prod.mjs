// The built site: deep link, live endpoint, reduced motion, and what the speakers actually get.
import { session } from './shot.mjs';
const kind = process.argv[2], { b, p, errs } = await session({ base: 'http://localhost:5288', path: kind === 'calm' ? '/?debug&bot&dpr=1' : '/PRODHOSH?debug&bot&dpr=1', calm: kind === 'calm' });
await p.waitForFunction(() => window.fl, null, { timeout: 25000 }); if (kind === 'calm') { await p.click('#go button'); } else await p.mouse.click(700, 300);
await p.waitForFunction(() => fl.mode === 'gate', null, { timeout: 30000 }); await p.waitForTimeout(400); await p.click('#gate');
await p.evaluate(() => { const s = fl.sound, a = s.ctx.createAnalyser(); a.fftSize = 2048; s.out.connect(a); const d = new Float32Array(2048); window.lv = { peak: 0, sum: 0, n: 0 }; setInterval(() => { a.getFloatTimeDomainData(d); for (const x of d) { lv.peak = Math.max(lv.peak, Math.abs(x)); lv.sum += x * x; lv.n++; } }, 40); });
await p.waitForTimeout(14000); await p.screenshot({ path: `shots/prod_${kind}.png` }); console.log(kind, await p.evaluate(() => ({ mode: fl.mode, s: fl.ride.s | 0, airs: fl.ride.airs, ms: +fl.avg.toFixed(1), audio: fl.sound.ctx.state, peak: +lv.peak.toFixed(3), rms: +Math.sqrt(lv.sum / lv.n).toFixed(3) })), [...new Set(errs)]); await b.close();

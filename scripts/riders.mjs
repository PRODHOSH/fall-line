// Snapshots the public graphs that ship inside the artifact. Run: node scripts/riders.mjs
import fs from 'node:fs'; import { getContributions } from '../server/contributions.js';
const out = [];
for (const u of ['PRODHOSH', 'torvalds', 'karpathy', 'steipete', 'mrdoob', 'sindresorhus']) for (let t = 0; ; t++) try { const d = await getContributions(u); out.push({ user: d.user, total: d.total, from: d.days[0].date, counts: d.days.map((x) => x.count), levels: d.days.map((x) => x.level).join('') }); break; } catch (e) { if (t > 3) throw e; await new Promise((r) => setTimeout(r, 1500)); }
fs.writeFileSync('src/data/riders.json', '[\n' + out.map((o) => JSON.stringify(o)).join(',\n') + '\n]\n'); console.log(out.map((o) => `${o.user} ${o.total}`).join(', '));

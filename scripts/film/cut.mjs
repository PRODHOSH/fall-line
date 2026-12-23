// The edit: which recorded frames, in what order. node scripts/film/cut.mjs
import fs from 'node:fs';
const J = (i, a, b) => ['jumps', i * 190 + a, i * 190 + b];
const EDIT = [J(6, 45, 170), ['run', 52, 107], ['run', 190, 310], ['run', 355, 860], ['run', 1407, 1589], ['run', 4085, 4204], J(5, 45, 149), ['run', 4900, 5009], J(7, 40, 119), J(9, 40, 179), ['run', 6880, 6974], ['run', 7300, 7489]];
const cut = EDIT.flatMap(([d, a, b]) => Array.from({ length: b - a + 1 }, (_, i) => [d, a + i]));
fs.writeFileSync('film/cut.json', JSON.stringify(cut)); fs.writeFileSync('film/frames.txt', cut.map(([d, n]) => `film/${d}/${String(n).padStart(5, '0')}.jpg`).join('\n')); console.log(cut.length, 'frames', (cut.length / 60).toFixed(1), 's');

import { defineConfig } from 'vite';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { handle } from './server/contributions.js';

const api = (server) => { server.middlewares.use('/api/contributions', handle); };
const ABOUT = 'Fall Line is a snowboarding game built from a GitHub contribution graph. A year of commits becomes a mountain: weeks run downhill, busy days grow trees and big weeks build jumps. Pick a well-known developer or paste your own profile page, then carve, jump and race the clock from last year to today. 3D, golden light, rock gorges and deep snow. Also: snowboard game, GitHub skyline, contribution graph game.';

// `vite build --mode artifact` makes the version that runs inside a Claude artifact.
const artifact = {
  name: 'artifact',
  transformIndexHtml: (html) => html.replace('./rider.bin', './rider.json').replace('/rider.bin', '/rider.json').replace(/(<title>[^<]*<\/title>)/, `$1\n<meta name="claude:search" content="${ABOUT}">\n<link rel="artifact-thumbnail" href="og.jpg">`),
  closeBundle() {
    for (const f of ['_headers', '_routes.json']) fs.rmSync(`dist-artifact/${f}`);
    const pack = (name, buf) => { fs.writeFileSync(`dist-artifact/${name}.json`, JSON.stringify([buf.toString('base64')])); fs.rmSync(`dist-artifact/${name}.bin`); };
    pack('range', zlib.gunzipSync(fs.readFileSync('public/range.bin'))); pack('rider', fs.readFileSync('public/rider.bin'));
  },
};
export default defineConfig(({ mode }) => ({
  base: mode === 'artifact' ? './' : '/',
  plugins: [{ name: 'contributions-api', configureServer: api, configurePreviewServer: api }, ...(mode === 'artifact' ? [artifact] : [])],
  // the CSS minifier folds font-stretch into the font shorthand as a percentage, which browsers reject
  build: { target: 'es2022', cssMinify: false, chunkSizeWarningLimit: 1200, outDir: mode === 'artifact' ? 'dist-artifact' : 'dist' },
}));

#!/usr/bin/env node
// Draws K, the pixel cat from github.com/Tways-study/k-the-pixel-cat, as ASCII: art/cat.json,
// read by generate.mjs. K's own sprite code does the drawing, so this stays true to the project.
// Run by hand when you want a different pose; needs a local Chrome, so CI never runs it.
//   node scripts/cat.mjs [state]        state: idle | happy | sleeping | thinking | curious ... (default happy)
//   CHROME=/path/to/chrome node scripts/cat.mjs
//   KCAT=/path/to/pixel-cat.js          use a local copy instead of downloading the latest

import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const STATE = process.argv[2] || 'happy';
const SOURCE = 'https://raw.githubusercontent.com/Tways-study/k-the-pixel-cat/main/pixel-cat.js';

const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kcat-'));
await fs.writeFile(path.join(dir, 'pixel-cat.js'), process.env.KCAT ? await fs.readFile(process.env.KCAT) : await (await fetch(SOURCE)).text());
await fs.writeFile(path.join(dir, 'page.html'), `<!doctype html><meta charset="utf-8"><pre id="o"></pre><script type="module">
try {
  const m = await import('./pixel-cat.js');
  const ctx = { lookX: 0, lookY: 0, blink: false, reduced: true, phase: 0, speed: 0, gait: 'stand', jumpH: 0, vy: 0, ear: 0, flick: 0 };
  const cat = new Uint8Array(m.W * m.H), fx = new Uint8Array(m.W * m.H);
  m.rasterize(m.poseFor(${JSON.stringify(STATE)}, 900, 0, ctx), cat, fx, false);
  o.textContent = JSON.stringify({ W: m.W, H: m.H, cat: [...cat].join(''), fx: [...fx].join('') });
} catch (e) { o.textContent = 'ERR ' + e.stack; }
</script>`);

// a module import needs http, not file://
const server = http.createServer(async (req, res) => {
  const file = path.join(dir, req.url === '/' ? 'page.html' : path.basename(req.url));
  try {
    const body = await fs.readFile(file); // read first, so a missing file (the favicon) can still answer 404
    res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : 'text/html' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
let dom;
try {
  // async, so this process can keep serving Chrome's requests for the page and the module
  dom = (await promisify(execFile)(CHROME, ['--headless=new', '--disable-gpu', '--virtual-time-budget=5000', '--dump-dom', `http://localhost:${server.address().port}/`], { maxBuffer: 1 << 26, timeout: 60000 })).stdout;
} finally { server.close(); await fs.rm(dir, { recursive: true }); }
const out = dom.match(/<pre id="o">(.*?)<\/pre>/s)?.[1] ?? '';
if (!out.startsWith('{')) throw new Error(`Chrome returned no sprite: ${out || dom.slice(0, 300)}`);
const { W, H, cat, fx } = JSON.parse(out);

// sprite cell codes: cat 1 body, 2 ink (eyes, whiskers), 3 outline, 4 and 5 calico patches; fx > 0 hearts, sparks, zzz
const at = (x, y) => [cat[y * W + x], fx[y * W + x]];
let x0 = W, x1 = 0, y0 = H, y1 = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [c, f] = at(x, y); if (c !== '0' || f !== '0') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
const chars = [], tones = [];
for (let y = y0; y <= y1; y++) {
  let line = '', tone = '';
  for (let x = x0; x <= x1; x++) {
    const [c, f] = at(x, y);
    // two characters per sprite pixel, so a pixel is square; ink and effects are the brightest
    const [ch, t] = f !== '0' ? ['@', '4'] : c === '2' ? ['@', '4'] : c === '3' ? ['#', '4'] : c !== '0' ? [':', '2'] : [' ', '0'];
    line += ch + ch; tone += t + t;
  }
  chars.push(line); tones.push(tone);
}
await fs.writeFile(path.join(ROOT, 'art/cat.json'), JSON.stringify({ cols: chars[0].length, rows: chars.length, aspect: +((x1 - x0 + 1) / (y1 - y0 + 1)).toFixed(4), chars, tones }, null, 1) + '\n');
console.log(`wrote art/cat.json (${chars[0].length}x${chars.length}, ${STATE})`);

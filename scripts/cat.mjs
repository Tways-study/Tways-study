#!/usr/bin/env node
// Draws K, the pixel cat from github.com/Tways-study/k-the-pixel-cat, as ASCII: art/cat.json,
// read by generate.mjs. K's own sprite code does the drawing, so this stays true to the project.
// The JSON holds every frame of a loop (tail wag, blinks, a hop) and when each one shows.
// Run by hand to change the moves; needs a local Chrome, so CI never runs it.
//   node scripts/cat.mjs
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
const SOURCE = 'https://raw.githubusercontent.com/Tways-study/k-the-pixel-cat/main/pixel-cat.js';

const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kcat-'));
await fs.writeFile(path.join(dir, 'pixel-cat.js'), process.env.KCAT ? await fs.readFile(process.env.KCAT) : await (await fetch(SOURCE)).text());
await fs.writeFile(path.join(dir, 'page.html'), `<!doctype html><meta charset="utf-8"><pre id="o"></pre><script type="module">
try {
  const m = await import('./pixel-cat.js');
  const ctx = { lookX: 0, lookY: 0, blink: false, reduced: false, phase: 0, speed: 0, gait: 'stand', jumpH: 6, vy: 0, ear: 0, flick: 0 };
  const draw = (state, e, sway, blink = false) => {
    const pose = m.poseFor(state, e, 0, { ...ctx, blink });
    if (sway !== null) { pose.tail.sway = sway; pose.hy = 0; } // standing: only the tail and eyes move
    const cat = new Uint8Array(m.W * m.H), fx = new Uint8Array(m.W * m.H);
    m.rasterize(pose, cat, fx, false);
    return { cat: cat.join(''), fx: fx.join('') };
  };
  const heart = draw('happy', 900, 0).fx; // the same heart floats beside every frame
  const wag = (step) => +(2.4 * Math.sin((step % 8) * Math.PI / 4)).toFixed(2);
  const STAND = 7500, WAG = 1500, BLINKS = [2500, 5500], BLINK = 150, LOOP = 10000;
  const { A, F, L } = m.JUMP, HAPPY = STAND + A + F + L, show = [];

  // standing: five slow wags, two blinks
  const cuts = new Set(BLINKS.flatMap((b) => [b, b + BLINK]));
  for (let i = 0; i < (STAND / WAG) * 8; i++) cuts.add(Math.round(i * WAG / 8));
  for (const t of [...cuts].sort((a, b) => a - b)) {
    const step = Math.floor((t + 0.5) / (WAG / 8));
    show.push([t, draw('idle', 900, wag(step), BLINKS.some((b) => t >= b && t < b + BLINK))]);
  }
  // hop: crouch, flight, landing
  for (const e of [0, A / 2, ...Array.from({ length: 8 }, (_, i) => A + (i * F) / 8), A + F, A + F + L / 2])
    show.push([Math.round(STAND + e), draw('jumping', e >= A && e < A + F ? e + F / 16 : e + 1, null)]);
  // pleased with itself: two quick wags
  for (let i = 0; i < 16; i++) show.push([Math.round(HAPPY + (i * (LOOP - HAPPY)) / 16), draw('happy', 900, wag(i))]);

  o.textContent = JSON.stringify({ W: m.W, H: m.H, heart, loop: LOOP, show });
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
const { W, H, heart, loop, show } = JSON.parse(out);

// sprite cell codes: cat 1 body, 2 ink (eyes, whiskers), 3 outline, 4 and 5 calico patches; heart > 0 is the heart
const sprites = [...new Set(show.map(([, f]) => f.cat))]; // the first is the still pose
let x0 = W, x1 = 0, y0 = H, y1 = 0; // one box around all frames, so K never shifts between them
for (const cat of sprites) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (cat[y * W + x] !== '0' || heart[y * W + x] !== '0') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
const frames = sprites.map((cat) => {
  const chars = [], tones = [];
  for (let y = y0; y <= y1; y++) {
    let line = '', tone = '';
    for (let x = x0; x <= x1; x++) {
      const c = cat[y * W + x];
      // two characters per sprite pixel, so a pixel is square; ink and the heart are the brightest
      const [ch, t] = heart[y * W + x] !== '0' ? ['@', '4'] : c === '2' ? ['@', '4'] : c === '3' ? ['#', '4'] : c !== '0' ? [':', '2'] : [' ', '0'];
      line += ch + ch; tone += t + t;
    }
    chars.push(line); tones.push(tone);
  }
  return { chars, tones };
});
const timeline = show.map(([t, f]) => [t, sprites.indexOf(f.cat)]).filter(([, f], i, all) => !i || f !== all[i - 1][1]);
const cols = (x1 - x0 + 1) * 2, rows = y1 - y0 + 1;
await fs.writeFile(path.join(ROOT, 'art/cat.json'), JSON.stringify({ cols, rows, aspect: +(cols / 2 / rows).toFixed(4), loop, timeline, frames }) + '\n');
console.log(`wrote art/cat.json (${cols}x${rows}, ${frames.length} frames, ${loop / 1000}s loop)`);

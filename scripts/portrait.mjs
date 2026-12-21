#!/usr/bin/env node
// Turns art/avatar.webp into ASCII art: art/portrait.json, read by generate.mjs.
// Run by hand when the avatar changes; needs a local Chrome, so CI never runs it.
//   node scripts/portrait.mjs [--print]
//   CHROME=/path/to/chrome node scripts/portrait.mjs

import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const OPT = {
  cols: 76, rows: 36,
  crop: { x: 180, y: 150, w: 680, h: 660 }, // of the 1024px avatar: forehead to chest, so the face leads
};

// Runs inside the browser.
function convert({ cols, rows, crop }) {
  const img = document.querySelector('img'); // in the markup, so the load event waits for it

  // 1. flood-fill the pale blue backdrop from the edges, at full size
  const S = 1024, full = new OffscreenCanvas(S, S).getContext('2d');
  full.drawImage(img, 0, 0, S, S);
  const px = full.getImageData(0, 0, S, S).data;
  const isBack = (i) => { const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2]; return b > 190 && b - r > 8 && g > 175; };
  const back = new Uint8Array(S * S), stack = [];
  const push = (x, y) => { const i = y * S + x; if (x >= 0 && y >= 0 && x < S && y < S && !back[i] && isBack(i)) { back[i] = 1; stack.push(i); } };
  for (let i = 0; i < S; i++) { push(i, 0); push(0, i); push(S - 1, i); push(i, S - 1); }
  while (stack.length) { const i = stack.pop(), x = i % S, y = (i / S) | 0; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }

  // a few marks float free of the figure (sparkles, steam); keep only the largest blob
  const seen = new Uint8Array(S * S); let keep = [];
  for (let s0 = 0; s0 < S * S; s0++) {
    if (back[s0] || seen[s0]) continue;
    const blob = [s0]; seen[s0] = 1;
    for (let h = 0; h < blob.length; h++) {
      const i = blob[h], x = i % S;
      for (const j of [x ? i - 1 : -1, x < S - 1 ? i + 1 : -1, i - S, i + S]) if (j >= 0 && j < S * S && !back[j] && !seen[j]) { seen[j] = 1; blob.push(j); }
    }
    if (blob.length > keep.length) keep = blob;
  }
  back.fill(1); for (const i of keep) back[i] = 0;

  // 2. find the drawn lines: pixels clearly darker than the area around them
  const lum = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) lum[i] = back[i] ? 1 : (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255;
  const sum = new Float64Array((S + 1) * (S + 1));
  for (let y = 0; y < S; y++) for (let x = 0, row = 0; x < S; x++) { row += lum[y * S + x]; sum[(y + 1) * (S + 1) + x + 1] = sum[y * (S + 1) + x + 1] + row; }
  const mean = (x, y, r) => {
    const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(S, x + r + 1), y1 = Math.min(S, y + r + 1);
    return (sum[y1 * (S + 1) + x1] - sum[y0 * (S + 1) + x1] - sum[y1 * (S + 1) + x0] + sum[y0 * (S + 1) + x0]) / ((x1 - x0) * (y1 - y0));
  };

  // 3. measure each cell: figure share, lightness, and the line crossing it
  const cw = crop.w / cols, ch = crop.h / rows, cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = Math.round(crop.x + c * cw), x1 = Math.round(crop.x + (c + 1) * cw), y0 = Math.round(crop.y + r * ch), y1 = Math.round(crop.y + (r + 1) * ch);
    let n = 0, fig = 0, l = 0, k = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0, red = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * S + x; n++;
      if (back[i]) continue;
      fig++; l += lum[i]; red += (px[i * 4] - px[i * 4 + 1]) / 255;
      if (lum[i] < mean(x, y, 16) - 0.13) {
        const u = (x - x0) / (x1 - x0), v = (y - y0) / (y1 - y0); // cell space, so tall cells don't bias the angle
        k++; sx += u; sy += v; xx += u * u; yy += v * v; xy += u * v;
      }
    }
    const mx = sx / k, my = sy / k;
    const angle = k ? 0.5 * Math.atan2(2 * (xy / k - mx * my), xx / k - mx * mx - (yy / k - my * my)) : 0;
    cells.push({
      fig: fig / n, lum: fig ? l / fig : 1, red: fig ? red / fig : 0, line: k / n,
      angle: (angle * 180) / Math.PI, pos: k ? my : 0.5,
      wide: mean(Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2), 22),
    });
  }
  return cells;
}

const avatar = await fs.readFile(path.join(ROOT, 'art/avatar.webp'), 'base64');
const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'portrait-'));
const page = path.join(dir, 'page.html');
await fs.writeFile(page, `<!doctype html><meta charset="utf-8"><pre id="o"></pre><img src="data:image/webp;base64,${avatar}"><script>
onload = () => { try { o.textContent = JSON.stringify((${convert})(${JSON.stringify(OPT)})); } catch (e) { o.textContent = 'ERR ' + e.stack; } };</script>`);
const dom = execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--dump-dom', `file://${page}`], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
await fs.rm(dir, { recursive: true });
const out = dom.match(/<pre id="o">(.*?)<\/pre>/s)?.[1] ?? '';
if (!out.startsWith('[')) throw new Error(`Chrome returned no cells: ${out || dom.slice(0, 300)}`);
const cells = JSON.parse(out);

// 4. pick a character and one of four brightness levels (1 dim .. 4 bright) per cell.
// Drawn lines are the brightest thing on screen; the surfaces behind them stay quiet.
const { cols, rows } = OPT;
const clamp = (v) => Math.min(1, Math.max(0, v));
const pick = (ramp, v) => ramp[Math.round(clamp(v) * (ramp.length - 1))];
function stroke({ line, angle, pos }) {
  if (line > 0.5) return '#';
  const a = Math.abs(angle);
  if (a > 60) return '|';
  if (a > 27) return angle > 0 ? '\\' : '/'; // y grows downwards
  return pos < 0.34 ? '"' : pos > 0.68 ? '_' : line > 0.3 ? '=' : '-';
}
function cell(k, i) {
  if (k.fig < 0.35) return [' ', 0];
  const low = i / cols > rows * 0.62; // below the chin: laptop, not hair
  const solid = k.wide < 0.44; // inside hair, laptop lid or trousers
  if (!solid && k.line > 0.1) return [stroke(k), 4];
  if (low && k.red < 0.07 && k.lum < 0.55) return k.lum < 0.31 ? ['%', 3] : [':', 2]; // lid, logo, trousers
  if (solid) { const v = (k.lum - 0.12) / 0.32; return [pick('%#*+=', 1 - v), v > 0.55 ? 3 : v > 0.2 ? 2 : 1]; }
  if (k.lum > 0.86 && k.red < 0.035) return ['@', 4]; // teeth
  if (k.red > 0.14 && k.lum < 0.66) return [pick('+=;:', (k.lum - 0.4) / 0.26), 2]; // shirt, open mouth
  return [k.lum > 0.8 ? '.' : ':', k.lum > 0.8 ? 1 : 2]; // skin
}
const chars = [], tones = [];
for (let r = 0; r < rows; r++) {
  const line = cells.slice(r * cols, (r + 1) * cols).map((k, c) => cell(k, r * cols + c));
  chars.push(line.map((p) => p[0]).join('')); tones.push(line.map((p) => p[1]).join(''));
}

await fs.writeFile(path.join(ROOT, 'art/portrait.json'), JSON.stringify({ cols, rows, aspect: +(OPT.crop.w / OPT.crop.h).toFixed(4), chars, tones }, null, 1) + '\n');
console.log(`wrote art/portrait.json (${cols}x${rows})`);
if (process.argv.includes('--print')) console.log(chars.join('\n'));

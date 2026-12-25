// The profile's SVG cards: a terminal session on a green CRT.
import { esc, trunc, wrap, MONO, langColor } from './util.mjs';

// Full cards (W), the half-width mission cards (NARROW) and phone cards drawn at the width a phone
// really shows (PHONE), because a shrunken full card is too small to read there.
export const W = 840, NARROW = 418, PHONE = 350;
const C = {
  bg: '#0a0f0d', pane: '#0e1512', bar: '#14201a', edge: '#26382f',
  text: '#e3f0e9', soft: '#a9bdb2', dim: '#839b8f',
  green: '#74d9a0', bright: '#c8ffdf', blue: '#7ab4ff', amber: '#f2c14e', coral: '#f28b7d', violet: '#b79bf2',
};
const TONE = ['', '#2f7d57', '#4fae7c', '#74d9a0', '#c8ffdf']; // portrait brightness 1..4
const HEAT = ['#17211c', '#1d4a35', '#2f7d57', '#4fb682', '#a5f3c6']; // contribution levels 0..4
const ACCENT = [C.green, C.blue, C.amber, C.coral, C.violet];

const fmt = (n) => Number(n).toLocaleString('en-US');
const ADV = 0.62; // widest advance of the fonts in MONO, so text always fits its box
const width = (s, size) => String(s).length * size * ADV;
const fit = (px, size) => Math.floor(px / (size * ADV));

const text = (x, y, s, { size = 14, fill = C.text, bold = false, anchor } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${bold ? ' font-weight="700"' : ''}${anchor ? ` text-anchor="${anchor}"` : ''}>${esc(s)}</text>`;
const rect = (x, y, w, h, fill, rx = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra}/>`;
const rule = (x1, y, x2) => `<path d="M${x1} ${y}H${x2}" stroke="${C.edge}"/>`;
/** Wrap into the fewest lines, then even them out so the last line is never a lone word. */
function balanced(s, max, lines) {
  const n = wrap(s, max, lines).length, total = String(s).replace(/\s+/g, ' ').trim().length;
  for (let m = Math.ceil(total / n); m < max; m++) {
    const w = wrap(s, m, lines);
    if (w.length === n && w.join(' ').length === total) return w;
  }
  return wrap(s, max, lines);
}
const para = (x, y, lines, lh, o) => lines.map((l, i) => text(x, y + i * lh, l, o)).join('');

/** One card, with `gap` px of clear space below it. `under` is painted below the scanlines, `over` (all text) above them. */
function card(w, h, label, under, over, { css = '', rx = 10, gap = 0, scan = true, plain = false, defs = '' } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + gap}" viewBox="0 0 ${w} ${h + gap}" role="img" aria-label="${esc(label)}">` +
    `<title>${esc(label)}</title><style>text{font-family:${MONO}}${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>` +
    `<defs><pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 .5H4" stroke="#000" stroke-opacity=".16"/></pattern>${defs}</defs>` +
    (plain ? '' : rect(0.5, 0.5, w - 1, h - 1, C.bg, rx, ` stroke="${C.edge}"`)) + under + (scan && !plain ? rect(1, 1, w - 2, h - 2, 'url(#scan)', rx) : '') + over + '</svg>';
}
const bar = (w, h = 34) => `<path d="M1 ${h}V10a9 9 0 0 1 9-9H${w - 10}a9 9 0 0 1 9 9V${h}Z" fill="${C.bar}"/>` + rule(1, h, w - 1);

/**
 * Draw every distinct row of the frames once, and switch rows on and off as the timeline plays.
 * Rows shown at the same times share a group. Without animation only frame 0 is visible.
 */
function animate({ rows, loop, timeline, frames }, row) {
  const groups = new Map(); // when it shows, one 0/1 per timeline step, then its default → rows
  for (let r = 0; r < rows; r++) {
    for (const line of new Set(frames.map((f) => f.chars[r]))) {
      const has = (f) => (f.chars[r] === line ? '1' : '0'), still = has(frames[0]) === '1';
      const key = timeline.map(([, i]) => has(frames[i])).join('') + (still ? '1' : '0');
      groups.set(key, (groups.get(key) ?? '') + row(r, line, frames.find((f) => f.chars[r] === line).tones[r], still));
    }
  }
  let css = '', art = '', n = 0;
  for (const [key, svg] of groups) {
    if (!key.includes('0')) { art += svg; continue; } // never changes
    const state = (i) => `{visibility:${key[i] === '1' ? 'visible' : 'hidden'}}`;
    const steps = timeline.map(([ms], i) => (!i || key[i] !== key[i - 1] ? `${+((ms / loop) * 100).toFixed(3)}%${state(i)}` : '')).join('');
    css += `.k${n}{animation:k${n} ${loop / 1000}s step-end infinite}@keyframes k${n}{${steps}}`;
    art += `<g class="k${n++}"${key.at(-1) === '1' ? '' : ' visibility="hidden"'}>${svg}</g>`;
  }
  return { css, art };
}

// ---------- terminal window: portrait and system readout ----------
export function terminal({ login, name, bio, languages, repos, stars, followers, city, web, shipped, hackathons, today, portrait, sections }, w = W) {
  const wide = w === W, top = 46, lx = 14, lw = wide ? 400 : w - 28, rx = wide ? 426 : 14, rw = wide ? 400 : w - 28;
  const pw = lw - (wide ? 28 : 16), ph = pw / portrait.aspect, px = lx + (lw - pw) / 2, py = top + 14;
  const lh = ph / portrait.rows, size = (pw / portrait.cols / 0.6).toFixed(2);

  // Every row is stretched to exactly its own width, so the cat keeps its shape in any monospace font.
  const cw = pw / portrait.cols;
  const row = (r, chars, tones, still) => {
    const line = chars.trim(), from = chars.indexOf(line), runs = [];
    if (!line) return '';
    [...line].forEach((ch, c) => {
      const t = +tones[from + c], last = runs.at(-1);
      if (last && (last.t === t || ch === ' ')) last.s += ch; else runs.push({ t, s: ch });
    });
    return `<text${still ? ` class="p" style="animation-delay:${(r * 0.028).toFixed(2)}s"` : ''} x="${+(px + from * cw).toFixed(2)}" y="${(py + (r + 0.8) * lh).toFixed(1)}" textLength="${+(line.length * cw).toFixed(2)}" lengthAdjust="spacingAndGlyphs">` +
      runs.map((k) => [k.t, esc(k.s).replace(/ /g, '\u00a0')]).map(([t, s]) => (t === 4 ? s : `<tspan class="t${t}">${s}</tspan>`)).join('') + '</text>';
  };
  const { css: moves, art } = animate(portrait, row);

  const who = py + ph + 30, paneH = who + 38 - top;
  const rt = wide ? top : top + paneH + 12; // the readout sits beside the portrait, or under it
  const x = rx + 18, vx = x + 92, room = fit(rx + rw - 14 - vx, 14);
  const one = (v) => [trunc(v, room)];
  const rows = [
    ['name', one(name)], ['bio', balanced(bio, room, 6)],
    ['code', wrap(languages.slice(0, 3).map((l) => l.name).join(', '), room, 2)],
    ['shipped', wrap(`${fmt(shipped)} projects, ${fmt(hackathons)} hackathons`, room, 2)],
    ['github', [`${fmt(repos)} repos, ${fmt(stars)} stars`]], ['followers', [fmt(followers)]], ['city', one(city)], ['web', one(web), C.blue],
  ].filter(([, v]) => v[0]);
  const count = rows.reduce((n, [, v]) => n + v.length, 0), y0 = rt + 76;
  const infoH = wide ? paneH : 76 + (count - 1) * 24 + 36;
  const step = Math.min(27, (rt + infoH - 30 - y0) / (count - 1));
  let y = y0, info = '';
  for (const [k, v, fill] of rows) {
    info += text(x, y.toFixed(1), k, { fill: C.green, bold: true }) + v.map((l, i) => text(vx, (y + i * step).toFixed(1), l, { fill })).join('');
    y += v.length * step;
  }

  const foot = rt + infoH + 12, H = foot + 30;
  const tabs = sections.join('  ·  ');
  const label = `${name}, @${login}. ${bio} ${fmt(repos)} repositories, ${fmt(stars)} stars, ${fmt(followers)} followers. Drawn in ASCII characters: K, a pixel-art cat with a heart, wagging its tail and hopping.`;
  return card(w, H, label,
    bar(w) + rect(lx, top, lw, paneH, C.pane, 4, ` stroke="${C.edge}"`) + rect(rx, rt, rw, infoH, C.pane, 4, ` stroke="${C.edge}"`) +
      `<path d="M1 ${foot}H${w - 1}V${H - 10}a9 9 0 0 1-9 9H10a9 9 0 0 1-9-9Z" fill="${C.bar}"/>` +
      `<path d="M1 ${foot}H98V${H - 1}H10a9 9 0 0 1-9-9Z" fill="${C.green}"/>`,
    [C.coral, C.amber, C.green].map((f, i) => `<circle cx="${20 + i * 17}" cy="17.5" r="5" fill="${f}"/>`).join('') +
      text(w / 2, 22, trunc(`${login}@github: ~/profile`, fit(w - 160, 13)), { size: 13, fill: C.soft, anchor: 'middle' }) +
      `<g font-size="${size}" font-weight="700" fill="${TONE[4]}">${art}</g>` +
      text(px, who, '$ whoami', { fill: C.green }) + text(px, who + 22, trunc(login, fit(pw - 16, 14)), { bold: true }) +
      `<rect class="cur" x="${px}" y="${who + 10}" width="9" height="15" fill="${C.green}" transform="translate(${(width(trunc(login, fit(pw - 16, 14)), 14) + 6).toFixed(0)} 0)"/>` +
      text(x, rt + 30, trunc(`${login}@github`, fit(rx + rw - 18 - x, 16)), { size: 16, fill: C.blue, bold: true }) + rule(x, rt + 46, rx + rw - 18) +
      info +
      text(49, foot + 20, 'profile', { size: 13, fill: C.bg, bold: true, anchor: 'middle' }) +
      (wide ? text(114, foot + 20, tabs, { size: 13 }) : '') + text(w - 14, foot + 20, `updated ${today}`, { size: 13, fill: C.soft, anchor: 'end' }),
    { css: `.p{animation:print .5s ease-out backwards}@keyframes print{from{opacity:.25}}.cur{animation:blink 1.1s steps(2,jump-none) 8}@keyframes blink{to{opacity:0}}.t2{fill:${TONE[2]}}${moves}` });
}

// ---------- link button ----------
export function button(label, primary = false) {
  const w = Math.ceil(width(label, 14)) + 44, fill = primary ? C.bg : C.text;
  return card(w, 44, label, primary ? rect(0, 0, w, 44, C.green, 8) : rect(1, 1, w - 2, 42, C.bar, 7),
    rect(15, 18, 8, 8, primary ? C.bg : C.green) + text(32, 27, label, { fill, bold: true }), { rx: 8, gap: 8, scan: !primary });
}

// ---------- section header: one slim strip, no number, no border ----------
export function heading(title, note, w = W) {
  const room = w - 36 - width(title, 16) - 24 > width(note, 13);
  return card(w, 34, title, rect(0, 0, w, 34, C.bar, 8),
    text(14, 22, '>', { size: 16, fill: C.green, bold: true }) + text(34, 22, title, { size: 16, bold: true }) +
      (room ? text(w - 14, 22, note, { size: 13, fill: C.soft, anchor: 'end' }) : ''), { plain: true, gap: 6 });
}

// ---------- mission: what it was for, and what came of it ----------
/** `lines`: room for the longest objective and result, so cards in a row line up. */
export function missionLines(list, w = NARROW) {
  const max = fit(w - 36, 13), most = (k, cap) => Math.min(cap, Math.max(...list.map((m) => wrap(m[k], max, cap).length)));
  return [most('objective', 4), most('result', 5)];
}
const DUO = `<filter id="duo" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".026 .052 .01 0 0  .129 .253 .047 0 0  .076 .149 .028 0 0  0 0 0 1 0"/></filter>`;
export function mission(m, i, w = W, lines) {
  const wide = w === W, accent = ACCENT[i % ACCENT.length], pad = 18, size = wide ? 14 : 13, lh = wide ? 22 : 20;
  const tag = m.team ? 'team project' : m.link.toLowerCase();
  const url = m.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const head = text(36, 23, m.name, { size: 15, bold: true }) + `<circle cx="22" cy="17.5" r="5" fill="${accent}"/>` +
    text(w - pad, 22, tag, { size: 13, fill: C.soft, anchor: 'end' }) + text(pad, 62, `> ${trunc(url, fit(w - pad * 2, 14) - 2)}`, { fill: accent });
  const label = `${m.name}, ${tag}. Objective: ${m.objective} Result: ${m.result}${m.shot ? ' A green-tinted screenshot of the app shows a chart review screen.' : ''}`;
  const block = (x, y, k, ls, fill) => text(x, y, k, { size: 13, fill: C.green, bold: true }) + para(x, y + lh, ls, lh, { size, fill });
  // objective, then result, in one column; returns where the text ends
  const column = (x, y, colW) => {
    const g = wrap(m.objective, fit(colW, size), 4), d = wrap(m.result, fit(colW, size), 5);
    const ry = y + lh * ((lines?.[0] ?? g.length) + 1) + 10;
    return { svg: block(x, y, 'objective', g, C.soft) + block(x, ry, 'result', d, C.text), end: ry + lh * (lines?.[1] ?? d.length) };
  };

  // a project with a screenshot: a green-tinted "monitor" beside the text, or above it on phones
  if (m.shot) {
    const iw = wide ? 300 : w - pad * 2, ih = Math.round((iw * 400) / 640), iy = 80;
    const pic = `<clipPath id="shot"><rect x="${pad}" y="${iy}" width="${iw}" height="${ih}" rx="6"/></clipPath>` +
      `<image href="data:image/jpeg;base64,${m.shot}" x="${pad}" y="${iy}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice" filter="url(#duo)" clip-path="url(#shot)"/>` +
      rect(pad, iy, iw, ih, 'none', 6, ` stroke="${C.edge}"`);
    const col = wide ? column(pad * 2 + iw, 92, w - pad * 3 - iw) : column(pad, iy + ih + 28, w - pad * 2);
    const H = Math.max(col.end, wide ? iy + ih : 0) + 20;
    return card(w, H, label, bar(w) + pic, head + col.svg, { defs: DUO });
  }
  if (wide) {
    const g = wrap(m.objective, fit((w - pad * 3) / 2, size), 4), d = wrap(m.result, fit((w - pad * 3) / 2, size), 5);
    return card(w, 92 + Math.max(g.length, d.length) * lh + 18, label, bar(w), head + block(pad, 92, 'objective', g, C.soft) + block(pad * 2 + (w - pad * 3) / 2, 92, 'result', d, C.text));
  }
  const col = column(pad, 90, w - pad * 2);
  return card(w, col.end + 20, label, bar(w), head + col.svg, { gap: 10 });
}

// ---------- contribution activity: an ASCII ship shoots at the busiest weeks ----------
export function shooter({ login, weeks, year, score, streak, best }, w = W) {
  const CELL = 11, STEP = 14, wide = w === W, SHOTS = wide ? 12 : 7, LOOP = wide ? 22 : 14;
  const cols = weeks.slice(wide ? -53 : -Math.floor((w - 54 - 18) / 14)), gx = wide ? 62 : 54, gy = 58, shipY = gy + 7 * STEP + 48, H = shipY + (wide ? 58 : 82);
  const top = cols.map((wk, i) => ({ i, day: wk.reduce((a, b) => (b.count > a.count ? b : a)), sum: wk.reduce((n, d) => n + d.count, 0) }))
    .filter((t) => t.sum > 0).sort((a, b) => b.sum - a.sum).slice(0, SHOTS).sort((a, b) => a.i - b.i);
  const hit = new Map(top.map((t, k) => [t.day.date, k]));

  let grid = '';
  cols.forEach((week, i) => week.forEach((d) => {
    const k = hit.get(d.date);
    grid += rect(gx + i * STEP, gy + d.weekday * STEP, CELL, CELL, HEAT[d.level], 2, k === undefined ? '' : ` class="t${k}"`);
  }));

  // timeline in % of the loop: glide to a column, hold, fire, then fly home
  const slot = 88 / Math.max(1, top.length), cx = (t) => gx + t.i * STEP + CELL / 2, pc = (n) => `${n.toFixed(2)}%`;
  const home = w / 2, at = (x) => `transform:translateX(${(x - home).toFixed(1)}px)`;
  let css = '', fly = '', shots = '';
  top.forEach((t, k) => {
    const arrive = k * slot + slot * 0.5, fire = arrive + slot * 0.12, land = fire + slot * 0.22, cy = gy + t.day.weekday * STEP;
    fly += `${pc(arrive)},${pc((k + 1) * slot)}{${at(cx(t))}}`;
    css += `.t${k}{animation:t${k} ${LOOP}s 3}@keyframes t${k}{0%,${pc(land)}{opacity:1}${pc(land + 0.6)},95%{opacity:.18}99%{opacity:1}}` +
      `.b${k}{animation:b${k} ${LOOP}s linear 3}@keyframes b${k}{0%,${pc(fire)}{opacity:0;transform:none}${pc(fire + 0.01)}{opacity:1;transform:none}${pc(land)}{opacity:1;transform:translateY(${cy - shipY + 24}px)}${pc(land + 0.01)},100%{opacity:0}}` +
      `.f${k}{animation:f${k} ${LOOP}s linear 3}@keyframes f${k}{0%,${pc(land)}{opacity:0}${pc(land + 0.01)}{opacity:1}${pc(land + 1.6)},100%{opacity:0}}`;
    shots += `<rect class="b${k}" opacity="0" x="${cx(t) - 1}" y="${shipY - 22}" width="2" height="9" fill="${C.amber}"/>` +
      `<path class="f${k}" opacity="0" d="M${cx(t) - 10} ${cy + 5.5}h20M${cx(t)} ${cy - 4.5}v20M${cx(t) - 7} ${cy - 1.5}l14 14M${cx(t) + 7} ${cy - 1.5}l-14 14" stroke="${C.amber}" stroke-width="2"/>`;
  });
  if (top.length) css += `.ship{animation:fly ${LOOP}s cubic-bezier(.6,0,.2,1) 3}@keyframes fly{0%,100%{${at(home)}}${fly}}`;

  const days = [['Mon', 1], ['Wed', 3], ['Fri', 5]].map(([d, n]) => text(gx - 12, gy + n * STEP + 10, d, { size: 13, fill: C.soft, anchor: 'end' })).join('');
  const lx = w - 18 - 38 - 5 * STEP;
  const legend = text(lx - 8, H - 16, 'less', { size: 13, fill: C.soft, anchor: 'end' }) + HEAT.map((f, i) => rect(lx + i * STEP, H - 26, CELL, CELL, f, 2)).join('') + text(w - 18, H - 16, 'more', { size: 13, fill: C.soft, anchor: 'end' });
  const stats = wide ? `contributions in ${year}, ${fmt(streak)} day streak, longest ${fmt(best)}` : `${year} so far, ${fmt(streak)} day streak, longest ${fmt(best)}`;
  return card(w, H, `@${login}: ${fmt(score)} contributions in ${year}. Current streak ${fmt(streak)} days, longest ${fmt(best)} days. An ASCII spaceship shoots at the ${top.length} busiest weeks shown.`,
    bar(w),
    text(18, 22, 'space shooter', { size: 13, bold: true }) + (top.length ? text(w - 18, 22, wide ? `target: my ${top.length} busiest weeks` : `${top.length} busiest weeks`, { size: 13, fill: C.soft, anchor: 'end' }) : '') +
      days + grid + shots +
      `<g class="ship" font-size="14" font-weight="700" fill="${C.green}"><text x="${home}" y="${shipY}" text-anchor="middle">/^\\</text><text x="${home}" y="${shipY + 13}" text-anchor="middle">&lt;[#]&gt;</text></g>` +
      text(18, H - 16, `score ${fmt(score)}`, { size: 14, fill: C.amber, bold: true }) +
      (wide ? text(18 + width(`score ${fmt(score)}`, 14) + 18, H - 16, stats, { size: 13, fill: C.soft }) : text(18, H - 40, stats, { size: 13, fill: C.soft })) + legend,
    { css });
}

// ---------- languages as htop meters, then the stack ----------
export function stack(languages, tools, w = W) {
  const wide = w === W, lh = 28, y0 = 36, bx = wide ? 168 : 138, TICKS = wide ? 72 : 22, bw = w - 18 - 62 - bx;
  const rows = languages.map((l, i) => {
    const y = y0 + i * lh, n = Math.max(1, Math.round((l.share / 100) * TICKS));
    const ticks = Array.from({ length: n }, (_, k) => `M${(bx + 12 + k * ((bw - 20) / TICKS)).toFixed(1)} ${y - 11}v13`).join('');
    return rect(18, y - 9, 9, 9, langColor(l.name, l.color), 2) + text(36, y, trunc(l.name, fit(bx - 44, 14)), { size: 14, bold: true }) +
      text(bx, y, '[', { fill: C.dim }) + `<path d="${ticks}" stroke="${C.green}" stroke-width="4"/>` + text(bx + bw, y, ']', { fill: C.dim, anchor: 'end' }) +
      text(w - 18, y, `${Math.round(l.share)}%`, { size: 14, anchor: 'end' });
  }).join('');
  const mid = y0 + languages.length * lh, PER = wide ? 5 : 2, colW = (w - 36) / PER;
  const list = tools.map((s, i) => text(18 + (i % PER) * colW, mid + 46 + Math.floor(i / PER) * 26, trunc(s, fit(colW - 8, 14)), { size: 14 })).join('');
  const H = mid + 46 + (Math.ceil(tools.length / PER) - 1) * 26 + 22;
  return card(w, H, `Languages: ${languages.map((l) => `${l.name} ${Math.round(l.share)}%`).join(', ')}. Stack: ${tools.join(', ')}.`,
    '', rows + rule(18, mid - 6, w - 18) + text(18, mid + 20, 'stack', { size: 13, fill: C.green, bold: true }) + list);
}

// ---------- how I build: each practice, and the project that shows it ----------
export function practices(items, w = W) {
  const wide = w === W;
  let y = 36, out = '';
  items.forEach((a, i) => {
    const lines = wrap(a.text, fit(w - 18 - 58, 13), wide ? 2 : 4);
    if (i) out += rule(18, y - 24, w - 18);
    out += text(18, y, '[', { fill: C.dim }) + `<path d="M29 ${y - 5}l4 4 7-8" fill="none" stroke="${C.green}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` + text(43, y, ']', { fill: C.dim }) +
      text(62, y, a.title, { size: 15, bold: true }) + (wide ? text(w - 18, y, a.earnedBy ?? '', { size: 13, fill: C.blue, anchor: 'end' }) : '') +
      para(62, y + 23, lines, 20, { size: 13, fill: C.soft }) +
      (wide ? '' : text(62, y + 25 + lines.length * 20, a.earnedBy ?? '', { size: 13, fill: C.blue }));
    y += 62 + (lines.length - (wide ? 1 : 0)) * 20;
  });
  return card(w, y - 24, items.map((a) => `${a.title}. ${a.text}`).join(' '), '', out);
}

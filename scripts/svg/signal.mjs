// The profile cards: contribution-grid hero, pilot, missions, power-ups and achievements.
import { esc, trunc, wrap, FONT, MONO, langColor } from './util.mjs';

const W = 840;
const C = {
  card: '#0a0c18', edge: '#1c2238', tile: '#11152a', text: '#e8ecf8', soft: '#8b93ad', dim: '#4d5570',
  cyan: '#22d3ee', gold: '#facc15', pink: '#f472b6', eaten: '#141a33',
};
// contribution levels 0..4: still ahead of the ship, and already flown over
const AHEAD = ['#12261f', '#0e4429', '#006d32', '#26a641', '#39d353'];
const BEHIND = ['#10152a', '#161d38', '#1a2342', '#1f2a4e', '#25325c'];
const BADGE = {
  JavaScript: ['JS', '#f1e05a'], TypeScript: ['TS', '#3178c6'], CSS: ['#', '#a98bd4'], HTML: ['<>', '#e34c26'],
  Python: ['Py', '#3572A5'], Shell: ['$', '#89e051'], Java: ['J', '#b07219'], 'C#': ['C#', '#178600'],
};

const fmt = (n) => Number(n).toLocaleString('en-US');

function open(h, label, style = '', defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}">` +
    `<title>${esc(label)}</title><style>text{font-family:${FONT}}.m{font-family:${MONO}}${style}` +
    `@media (prefers-reduced-motion: reduce){*{animation:none!important}}</style>` +
    (defs ? `<defs>${defs}</defs>` : '') +
    `<rect x=".5" y=".5" width="${W - 1}" height="${h - 1}" rx="14" fill="${C.card}" stroke="${C.edge}"/>`;
}

const text = (x, y, s, { size = 13, fill = C.text, weight = 400, mono = false, anchor, spacing } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}"${mono ? ' class="m"' : ''}` +
  `${anchor ? ` text-anchor="${anchor}"` : ''}${spacing ? ` letter-spacing="${spacing}"` : ''}>${esc(s)}</text>`;

const label = (x, y, s, fill = C.cyan) => text(x, y, s, { size: 11, fill, weight: 700, mono: true, spacing: 2 });

const rect = (x, y, w, h, fill, rx = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra}/>`;

function badge(x, y, lang, color) {
  const [abbr, fill] = BADGE[lang] ?? [String(lang ?? '?').slice(0, 2), langColor(lang, color)];
  const ink = ['JavaScript', 'Shell'].includes(lang) ? '#111111' : '#ffffff';
  return rect(x, y, 16, 16, fill, 3) + text(x + 8, y + 11.5, abbr, { size: 8, fill: ink, weight: 800, mono: true, anchor: 'middle' });
}

const face = (id, cx, cy, r, avatar) =>
  `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>` +
  `<image href="data:image/webp;base64,${avatar}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" clip-path="url(#${id})"/>`;

// ---------- Hero: the ship flies the real contribution grid ----------
export function hero({ login, weeks, year, score, streak, shipped, hackathons, languages, avatar }) {
  const H = 340, CELL = 11, STEP = 13;
  const cols = weeks.slice(-60);
  const gx = Math.round((W - (cols.length * STEP - 2)) / 2), gy = 56, gw = cols.length * STEP - 2;
  const cycle = 18, FLY = 90; // the ship takes 90% of the cycle to cross

  let behind = '', ahead = '', css = '';
  cols.forEach((week, i) => {
    let col = '';
    week.forEach((day) => {
      const x = gx + i * STEP, y = gy + day.weekday * STEP;
      behind += rect(x, y, CELL, CELL, BEHIND[day.level], 2);
      col += rect(x, y, CELL, CELL, AHEAD[day.level], 2);
    });
    const p = ((i / cols.length) * FLY).toFixed(2);
    ahead += `<g class="c${i}">${col}</g>`;
    css += `.c${i}{animation:c${i} ${cycle}s linear infinite}@keyframes c${i}{0%,${p}%{opacity:1}${(+p + 0.5).toFixed(2)}%,96%{opacity:0}100%{opacity:1}}`;
  });

  const sy = gy + 3 * STEP + 5;
  css += `.ship{animation:fly ${cycle}s linear infinite}@keyframes fly{0%{transform:translateX(0);opacity:1}${FLY}%{transform:translateX(${gw}px);opacity:1}93%,99%{transform:translateX(${gw}px);opacity:0}100%{transform:translateX(0);opacity:0}}` +
    `.trail{animation:trail .4s steps(2) infinite}@keyframes trail{50%{opacity:.35}}`;
  const ship = `<g class="ship"><g class="trail" stroke="${C.cyan}" stroke-width="2" stroke-linecap="round">` +
    `<path d="M${gx - 40} ${sy - 5}h20M${gx - 48} ${sy}h30M${gx - 36} ${sy + 5}h16"/></g>` +
    `<circle cx="${gx}" cy="${sy}" r="15" fill="${C.card}" stroke="${C.cyan}" stroke-width="2"/>${face('ship', gx, sy, 12, avatar)}</g>`;

  const tiles = [['LEVEL', String(year)], ['STREAK', `${fmt(streak)} DAYS`], ['SHIPPED', fmt(shipped)], ['HACKATHONS', fmt(hackathons)]]
    .map(([k, v], i) => {
      const x = 24 + i * 200;
      return rect(x, 170, 192, 60, C.tile, 8, ` stroke="${C.edge}"`) +
        label(x + 14, 191, k, C.dim) + text(x + 14, 217, v, { size: 20, weight: 800 });
    }).join('');

  let px = 118, chips = '';
  for (const l of languages.slice(0, 4)) {
    const w = 44 + l.name.length * 7.4;
    chips += rect(px, 246, w, 28, C.tile, 14, ` stroke="${langColor(l.name, l.color)}" stroke-opacity=".6"`) +
      badge(px + 12, 252, l.name, l.color) + text(px + 34, 264.5, l.name, { size: 12 });
    px += w + 10;
  }

  return open(H, `${login}: ${fmt(score)} contributions in ${year}, ${streak} day streak, ${shipped} projects shipped, ${hackathons} hackathons.`, css) +
    label(24, 32, `SIGNAL RUN · @${login.toUpperCase()}`) +
    text(W - 24, 32, `HI-SCORE ${fmt(score)}`, { size: 11, fill: C.gold, weight: 700, mono: true, anchor: 'end', spacing: 2 }) +
    text(W - 64 - `HI-SCORE ${fmt(score)}`.length * 8.6, 32, 'LIVES', { size: 11, fill: C.dim, weight: 700, mono: true, anchor: 'end', spacing: 2 }) +
    text(W - 40 - `HI-SCORE ${fmt(score)}`.length * 8.6, 32.5, '♥♥', { size: 13, fill: C.pink, anchor: 'end', spacing: 2 }) +
    behind + ahead + `<svg x="0" y="0" width="${W}" height="${H}" overflow="hidden">${ship}</svg>` +
    tiles + label(24, 264, 'POWER-UPS', C.soft) + chips +
    `<path d="M24 294H${W - 24}" stroke="${C.edge}"/>` +
    text(24, 319, 'the ship flies my real contribution grid and eats every busy day.', { size: 11, fill: C.dim, mono: true }) +
    '</svg>';
}

// ---------- Pilot: a player card ----------
// Rounded rect with the top-right corner cut off, used for the avatar frame.
const notched = (x, y, w, h, n) =>
  `M${x + 8} ${y}H${x + w - n}L${x + w} ${y + n}V${y + h - 8}Q${x + w} ${y + h} ${x + w - 8} ${y + h}H${x + 8}Q${x} ${y + h} ${x} ${y + h - 8}V${y + 8}Q${x} ${y} ${x + 8} ${y}Z`;

export function pilot({ name, tagline, bio, city, followers, repos, stars, nowPlaying, avatar }) {
  const H = 232, x0 = 204, TW = 112, GAP = 10;
  const css = `.pulse{animation:pulse 2.4s ease-in-out infinite}@keyframes pulse{50%{opacity:.35}}`;
  const tiles = [[fmt(followers), 'FOLLOWERS', C.text], [fmt(repos), 'REPOS', C.text], [fmt(stars), 'STARS', C.gold], [String(city).split(/[\s,]/)[0].toUpperCase(), 'HOME BASE', C.text]]
    .map(([v, k, fill], i) => {
      const x = x0 + i * (TW + GAP);
      return rect(x, 144, TW, 56, C.tile, 10, ` stroke="${C.edge}"`) +
        text(x + 14, 170, v, { size: v.length > 6 ? 17 : 20, fill, weight: 800, mono: true }) + label(x + 14, 188, k, C.dim).replace('font-size="11"', 'font-size="9"').replace('letter-spacing="2"', 'letter-spacing="1.3"');
    }).join('');
  const nx = x0 + 4 * (TW + GAP), nw = W - 24 - nx;
  const now = nowPlaying
    ? rect(nx, 144, nw, 56, C.gold, 10, ` fill-opacity=".07" stroke="${C.gold}" stroke-opacity=".4"`) +
      `<circle class="pulse" cx="${nx + 16}" cy="166" r="3.5" fill="${C.gold}"/>` +
      text(nx + 28, 170, 'NOW PLAYING', { size: 8.5, fill: C.gold, weight: 700, mono: true, spacing: 1.3 }) +
      text(nx + 16, 190, trunc(nowPlaying, 11), { size: 15, weight: 700 })
    : '';
  return open(H, `${name}. ${tagline} ${bio}`, css, `<clipPath id="pilot"><path d="${notched(34, 34, 136, 136, 18)}"/></clipPath>`) +
    `<path d="${notched(28, 28, 148, 148, 22)}" fill="${C.tile}" stroke="${C.cyan}" stroke-width="2"/>` +
    `<image href="data:image/webp;base64,${avatar}" x="34" y="34" width="136" height="136" preserveAspectRatio="xMidYMid slice" clip-path="url(#pilot)"/>` +
    rect(28, 184, 148, 22, C.cyan, 11, ` fill-opacity=".1" stroke="${C.cyan}" stroke-opacity=".6"`) +
    text(102, 199, 'PLAYER 1', { size: 10, fill: C.cyan, weight: 700, mono: true, anchor: 'middle', spacing: 2 }) +
    text(x0, 52, name, { size: 32, weight: 800 }) +
    text(x0, 78, tagline, { size: 15, fill: C.gold, weight: 700, mono: true }) +
    wrap(bio, 66, 2).map((l, i) => text(x0, 106 + i * 20, l, { size: 14.5, fill: C.soft })).join('') +
    tiles + now + '</svg>';
}

// ---------- Missions: hand-picked projects, objective and result ----------
export function missions(list) {
  const ROW = 104, TW = 120, TH = 75;
  const H = 60 + list.length * ROW;
  const rows = list.map((m, i) => {
    const y = 56 + i * ROW, tx = 28 + 34, x = tx + TW + 20;
    const thumb = m.thumb
      ? `<clipPath id="t${i}"><rect x="${tx}" y="${y + 6}" width="${TW}" height="${TH}" rx="6"/></clipPath>` +
        `<image href="data:image/jpeg;base64,${m.thumb}" x="${tx}" y="${y + 6}" width="${TW}" height="${TH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#t${i})"/>` +
        rect(tx, y + 6, TW, TH, 'none', 6, ` stroke="${C.cyan}" stroke-opacity=".55"`)
      : rect(tx, y + 6, TW, TH, C.tile, 6, ` stroke="${C.edge}"`) +
        text(tx + TW / 2, y + 6 + TH / 2 + 5, 'TEAM', { size: 13, fill: C.gold, weight: 800, mono: true, anchor: 'middle', spacing: 3 });
    const tag = m.team ? 'TEAM MISSION' : m.link;
    return (i ? `<path d="M28 ${y - 6}H${W - 28}" stroke="${C.edge}" stroke-opacity=".6"/>` : '') +
      text(28, y + 22, String(i + 1).padStart(2, '0'), { size: 11, fill: C.dim, mono: true }) + thumb +
      text(x, y + 20, m.name, { size: 16, weight: 800 }) +
      text(W - 28, y + 20, tag ? `${tag.toUpperCase()} ▸` : '', { size: 10, fill: C.cyan, weight: 700, mono: true, anchor: 'end', spacing: 1.5 }) +
      label(x, y + 44, 'OBJECTIVE', C.dim) + text(x + 86, y + 44, trunc(m.objective, 82), { size: 12, fill: C.soft }) +
      label(x, y + 66, 'RESULT', C.gold) + wrap(m.result, 82, 2).map((l, k) => text(x + 86, y + 66 + k * 17, l, { size: 12, fill: C.text })).join('');
  }).join('');
  return open(H, `Missions: ${list.map((m) => `${m.name}. Objective: ${m.objective} Result: ${m.result}`).join(' ')}`) +
    label(28, 36, `MISSIONS · ${list.length} CLEARED`) + rows + '</svg>';
}

// ---------- Power-ups: language share, then the stack I reach for ----------
export function powerups(languages, stack = []) {
  const BX = 180, BW = 560, top = 68 + languages.length * 30;
  const rows = languages.map((l, i) => {
    const y = 66 + i * 30, w = Math.max(10, (BW * l.share) / Math.max(...languages.map((x) => x.share)));
    return badge(28, y - 12, l.name, l.color) + text(54, y, l.name, { size: 13, weight: 600 }) +
      rect(BX, y - 9, BW, 10, C.tile, 5) +
      `<rect class="bar" style="animation-delay:${(i * 0.12).toFixed(2)}s" x="${BX}" y="${y - 9}" width="${w.toFixed(1)}" height="10" rx="5" fill="${BADGE[l.name]?.[1] ?? langColor(l.name, l.color)}"/>` +
      text(W - 28, y, `${Math.round(l.share)}%`, { size: 11, fill: C.soft, mono: true, anchor: 'end' });
  }).join('');

  let chips = '', cx = 28, cy = top + 26;
  for (const s of stack) {
    const w = 22 + s.length * 7.4;
    if (cx + w > W - 28) { cx = 28; cy += 36; }
    chips += rect(cx, cy, w, 26, C.tile, 13, ` stroke="${C.edge}"`) + text(cx + w / 2, cy + 17, s, { size: 12, anchor: 'middle' });
    cx += w + 8;
  }
  const H = stack.length ? cy + 46 : top;
  const css = `.bar{transform-box:fill-box;transform-origin:left;animation:grow 1s ease-out backwards}@keyframes grow{from{transform:scaleX(0)}}`;
  return open(H, `Languages: ${languages.map((l) => `${l.name} ${Math.round(l.share)}%`).join(', ')}. Stack: ${stack.join(', ')}.`, css) +
    label(28, 36, 'POWER-UPS') + rows +
    (stack.length ? `<path d="M28 ${top - 4}H${W - 28}" stroke="${C.edge}"/>` + label(28, top + 14, 'LOADOUT', C.soft) + chips : '') +
    '</svg>';
}

// ---------- Achievements: how I build, and the project that earned each one ----------
export function achievements(items) {
  const ROW = 58, H = 64 + items.length * ROW;
  const rows = items.map((a, i) => {
    const y = 56 + i * ROW, x = 80;
    const tagW = a.earnedBy ? 20 + a.earnedBy.length * 6.8 : 0, tx = x + a.title.length * 7.4 + 12;
    return (i ? `<path d="M28 ${y - 8}H${W - 28}" stroke="${C.edge}" stroke-opacity=".6"/>` : '') +
      rect(28, y + 2, 36, 36, C.tile, 8, ` stroke="${C.gold}" stroke-opacity=".7"`) +
      text(46, y + 26, '★', { size: 18, fill: C.gold, anchor: 'middle' }) +
      text(x, y + 16, a.title, { size: 14, weight: 700 }) +
      (a.earnedBy ? rect(tx, y + 3, tagW, 18, C.tile, 9, ` stroke="${C.cyan}" stroke-opacity=".5"`) +
        text(tx + tagW / 2, y + 15.5, a.earnedBy, { size: 10, fill: C.cyan, mono: true, anchor: 'middle' }) : '') +
      text(x, y + 36, trunc(a.text, 104), { size: 12, fill: C.soft });
  }).join('');
  return open(H, `Achievements unlocked: ${items.map((a) => `${a.title}. ${a.text}`).join(' ')}`) +
    label(28, 36, `ACHIEVEMENTS · ${items.length}/${items.length} UNLOCKED`) +
    text(W - 28, 36, 'how I build', { size: 11, fill: C.dim, mono: true, anchor: 'end' }) +
    rows + '</svg>';
}

// The profile cards: contribution-grid hero, pilot, missions, power-ups and flight log.
import { esc, trunc, wrap, FONT, MONO, langColor } from './util.mjs';

const W = 840;
const C = {
  card: '#0a0c18', edge: '#1c2238', tile: '#11152a', text: '#e8ecf8', soft: '#8b93ad', dim: '#4d5570',
  cyan: '#22d3ee', gold: '#facc15', eaten: '#141a33',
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
export function hero({ login, weeks, year, score, streak, stars, followers, languages, avatar }) {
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

  const tiles = [['LEVEL', String(year)], ['STREAK', `${fmt(streak)} DAYS`], ['STARS', fmt(stars)], ['FOLLOWERS', fmt(followers)]]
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

  return open(H, `${login}: ${fmt(score)} contributions in ${year}, ${streak} day streak, ${stars} stars, ${followers} followers.`, css) +
    label(24, 32, `SIGNAL RUN · @${login.toUpperCase()}`) +
    text(W - 24, 32, `HI-SCORE ${fmt(score)}`, { size: 11, fill: C.gold, weight: 700, mono: true, anchor: 'end', spacing: 2 }) +
    behind + ahead + `<svg x="0" y="0" width="${W}" height="${H}" overflow="hidden">${ship}</svg>` +
    tiles + label(24, 264, 'POWER-UPS', C.soft) + chips +
    `<path d="M24 294H${W - 24}" stroke="${C.edge}"/>` +
    text(24, 319, 'the ship flies my real contribution grid and eats every busy day.', { size: 11, fill: C.dim, mono: true }) +
    '</svg>';
}

// ---------- Pilot ----------
export function pilot({ name, bio, city, followers, repos, stars, avatar }) {
  const H = 184;
  const lines = wrap(bio, 72, 3).map((l, i) => text(28, 102 + i * 20, l, { size: 14, fill: '#c3c9dc' })).join('');
  return open(H, `${name}. ${bio}`) +
    label(28, 36, 'PILOT') + text(28, 72, name, { size: 28, weight: 800 }) + lines +
    text(28, 164, `${city} · ${fmt(followers)} followers · ${fmt(repos)} repositories · ★ ${fmt(stars)} stars`, { size: 11, fill: C.soft, mono: true }) +
    `<circle cx="${W - 96}" cy="92" r="55" fill="none" stroke="${C.cyan}" stroke-width="2"/>` + face('pilot', W - 96, 92, 51, avatar) +
    '</svg>';
}

// ---------- Missions: repositories by stars ----------
export function missions(list) {
  const H = 68 + list.length * 36;
  const rows = list.map((r, i) => {
    const y = 76 + i * 36;
    return (i ? `<path d="M28 ${y - 23}H${W - 28}" stroke="${C.edge}" stroke-opacity=".6"/>` : '') +
      text(28, y, String(i + 1).padStart(2, '0'), { size: 11, fill: C.dim, mono: true }) +
      badge(62, y - 12, r.language, r.color) +
      text(88, y, trunc(r.name, 28), { size: 14, weight: 700 }) +
      text(310, y, trunc(r.description || '', 66), { size: 12, fill: C.soft }) +
      text(W - 28, y, `★ ${fmt(r.stars)}`, { size: 12, fill: C.cyan, weight: 700, mono: true, anchor: 'end' });
  }).join('');
  return open(H, `Top repositories by stars: ${list.map((r) => r.name).join(', ')}.`) + label(28, 36, 'MISSIONS · BY STARS') + rows + '</svg>';
}

// ---------- Power-ups: language share ----------
export function powerups(languages) {
  const H = 68 + languages.length * 30;
  const BX = 180, BW = 560;
  const rows = languages.map((l, i) => {
    const y = 66 + i * 30, w = Math.max(10, (BW * l.share) / Math.max(...languages.map((x) => x.share)));
    return badge(28, y - 12, l.name, l.color) + text(54, y, l.name, { size: 13, weight: 600 }) +
      rect(BX, y - 9, BW, 10, C.tile, 5) +
      `<rect class="bar" style="animation-delay:${(i * 0.12).toFixed(2)}s" x="${BX}" y="${y - 9}" width="${w.toFixed(1)}" height="10" rx="5" fill="${BADGE[l.name]?.[1] ?? langColor(l.name, l.color)}"/>` +
      text(W - 28, y, `${Math.round(l.share)}%`, { size: 11, fill: C.soft, mono: true, anchor: 'end' });
  }).join('');
  const css = `.bar{transform-box:fill-box;transform-origin:left;animation:grow 1s ease-out backwards}@keyframes grow{from{transform:scaleX(0)}}`;
  return open(H, `Languages: ${languages.map((l) => `${l.name} ${Math.round(l.share)}%`).join(', ')}.`, css) +
    label(28, 36, 'POWER-UPS') + rows + '</svg>';
}

// ---------- Flight log: the last 26 weeks ----------
export function flightlog({ weeks, streak, best, score }) {
  const H = 184, CELL = 13, STEP = 16;
  const cells = weeks.slice(-26).map((week, i) =>
    week.map((d) => rect(28 + i * STEP, 56 + d.weekday * STEP, CELL, CELL, d.level ? AHEAD[d.level] : C.tile, 2)).join('')).join('');
  const stats = [['CURRENT RUN', `${fmt(streak)} days`], ['BEST RUN', `${fmt(best)} days`], ['SCORE THIS YEAR', fmt(score)]]
    .map(([k, v], i) => label(500, 62 + i * 42, k, C.soft) + text(500, 82 + i * 42, v, { size: 18, weight: 800 })).join('');
  return open(H, `Last 26 weeks. Current streak ${streak} days, best ${best} days, ${fmt(score)} contributions this year.`) +
    label(28, 36, 'FLIGHT LOG · 26 WEEKS') + cells + stats + '</svg>';
}

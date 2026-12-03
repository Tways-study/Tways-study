// Pixel-art cards: dark panels with notched corners and green "> TITLE" headings in the bitmap font.
import { esc, trunc, wrap, P, HEAT, FONT, MONO, langColor, svgOpen } from './util.mjs';
import { Px, textWidth, TWINKLE_CSS } from './pixel.mjs';

const UP_CSS = `.up{animation:up .6s steps(4) both}@keyframes up{from{opacity:0;transform:translateY(8px)}}`;
const CURSOR_CSS = `.cur{animation:cur 1s steps(1) infinite}@keyframes cur{50%{opacity:0}}`;

/** Card background: 2px grid, notched corners, a 2px edge and an inner highlight. */
function frame(W, H) {
  const px = new Px(2), w = W / 2, h = H / 2;
  px.r(1, 2, w - 2, h - 4, P.card).r(2, 1, w - 4, 1, P.card).r(2, h - 2, w - 4, 1, P.card);
  px.r(2, 0, w - 4, 1, P.edge).r(2, h - 1, w - 4, 1, P.edge).r(0, 2, 1, h - 4, P.edge).r(w - 1, 2, 1, h - 4, P.edge);
  px.r(1, 1, 1, 1, P.edge).r(w - 2, 1, 1, 1, P.edge).r(1, h - 2, 1, 1, P.edge).r(w - 2, h - 2, 1, 1, P.edge);
  px.r(2, 2, w - 4, 1, P.cardHi);
  return px.svg();
}

/** Green "> TEXT" heading with a drop shadow and a blinking block cursor. x, y in real px. */
function title(text, x, y, s = 2) {
  const px = new Px(s), sh = new Px(s), cur = new Px(s);
  const t = `> ${text}`;
  sh.text(t, x / s + 1 / s, y / s + 1 / s, P.greenLo);
  const tw = px.text(t, x / s, y / s, P.green);
  cur.r(x / s + tw + 2, y / s, 4, 7, P.green);
  return sh.svg() + px.svg() + cur.svg('class="cur"');
}

/** Small four-point pixel sparkle. */
function spark(x, y, delay = 0) {
  const px = new Px(2);
  px.r(x + 1, y, 1, 3, P.gold).r(x, y + 1, 3, 1, P.gold);
  return px.svg(`class="tw" style="animation-delay:${delay}s"`);
}

// ---------- About ----------
export function about(d) {
  const W = 840, H = 200, AX = 664, AY = 28, S = 144;
  const tag = wrap(d.tagline, 64, 2);
  const meta = `${d.city} · ${d.followers} followers · ${d.repos} repositories · ★ ${d.stars} stars`;
  const name = new Px(3);
  name.text(trunc(d.name, 26), 10, 56 / 3, P.text);
  const av = new Px(2);
  av.r((AX - 8) / 2, (AY - 8) / 2, (S + 16) / 2, (S + 16) / 2, P.edge).r((AX - 6) / 2 + 0.5, (AY - 6) / 2 + 0.5, (S + 12) / 2 - 1, (S + 12) / 2 - 1, P.green).r((AX - 4) / 2, (AY - 4) / 2, (S + 8) / 2, (S + 8) / 2, P.ink);
  const img = d.avatar
    ? `<image href="${d.avatar}" x="${AX}" y="${AY}" width="${S}" height="${S}" style="image-rendering:pixelated" preserveAspectRatio="xMidYMid slice"/>`
    : `<rect x="${AX}" y="${AY}" width="${S}" height="${S}" fill="${P.well}"/>`;
  const css = `${UP_CSS}${CURSOR_CSS}${TWINKLE_CSS}`;
  return svgOpen(W, H, `About ${d.name}: ${d.tagline} ${meta}`, css) +
    `<g class="up">${frame(W, H)}` + title('ABOUT', 30, 26) + name.svg() +
    tag.map((t, i) => `<text x="30" y="${112 + i * 22}" font-family="${FONT}" font-size="15" font-weight="600" fill="#c9d1d9">${esc(t)}</text>`).join('') +
    `<text x="30" y="${H - 26}" font-family="${MONO}" font-size="12" fill="${P.soft}">${esc(meta)}</text>` +
    av.svg() + img + spark(AX / 2 - 9, AY / 2 - 6, 0) + spark((AX + S) / 2 + 4, (AY + S) / 2 - 2, 1.3) +
    `</g></svg>`;
}

// ---------- Stats ----------
const ICONS = {
  commits: ['.......', '..###..', '.#...#.', '##...##', '.#...#.', '..###..', '.......'],
  prs: ['.#...#.', '###.###', '.#...#.', '.#...#.', '.#..#..', '.#.#...', '###....'],
  stars: ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'],
  streak: ['...#...', '..##...', '..###.#', '.#####.', '.##.##.', '.#...#.', '..###..'],
};

export function stats(d) {
  const W = 840, H = 112;
  const items = [
    { v: d.commits, label: 'COMMITS', icon: 'commits' },
    { v: d.prs, label: 'PULL REQS', icon: 'prs' },
    { v: d.stars, label: 'STARS', icon: 'stars' },
    { v: d.bestStreak, suffix: 'DAYS', label: 'BEST STREAK', icon: 'streak' },
  ];
  const N = 12, COL = 198, X0 = 34, S = 5, NY = 22;
  let body = '';
  const deco = new Px(2);
  items.forEach((it, i) => {
    const x = X0 + i * COL;
    if (i) for (let y = 24; y < 92; y += 6) deco.r((x - 16) / 2, y / 2, 1, 1, P.edge);
    deco.sprite(ICONS[it.icon], { '#': P.green }, x / 2, 76 / 2);
    for (let k = 1; k <= N; k++) {
      const v = Math.round((it.v * k) / N).toLocaleString('en-US');
      const px = new Px(S);
      const tw = px.text(v, x / S, NY / S, P.text);
      body += px.svg(`class="${k === N ? 'cl' : 'cf'}" style="animation-delay:${(0.35 + k * 0.07).toFixed(2)}s"`);
      if (k === N && it.suffix) {
        const sx = new Px(2);
        sx.text(it.suffix, (x + tw * S + 8) / 2, (NY + 21) / 2, P.soft);
        body += sx.svg();
      }
    }
    body += `<text x="${x + 22}" y="89" font-family="${FONT}" font-size="11.5" font-weight="700" letter-spacing="1.6" fill="${P.soft}">${it.label}</text>`;
  });
  const css = `${UP_CSS}
.cf{opacity:0;animation:blip .09s step-end}@keyframes blip{0%,100%{opacity:1}}
.cl{animation:hold .01s step-end backwards}@keyframes hold{from,to{opacity:0}}
@media (prefers-reduced-motion: reduce){.cf{display:none}}`;
  return svgOpen(W, H, `Stats: ${items.map((i) => `${i.v} ${i.label.toLowerCase()}`).join(', ')}`, css) +
    `<g class="up" style="animation-delay:.15s">${frame(W, H)}${deco.svg()}${body}</g></svg>`;
}

// ---------- Section heading ----------
export function heading(text) {
  const W = 840, H = 52;
  const tw = textWidth(`> ${text}`, 3) + 30;
  const dash = new Px(2);
  for (let x = 16 + tw + 24; x < W - 16; x += 12) dash.r(x / 2, 13, 3, 1, P.edge);
  return svgOpen(W, H, text, `${UP_CSS}${CURSOR_CSS}`) +
    `<g class="up">${title(text.toUpperCase(), 16, 15, 3)}${dash.svg()}</g></svg>`;
}

// ---------- Project card ----------
const PROJECT_ICONS = {
  clipboard: {
    pal: { k: P.ink, g: '#8b949e', b: '#b07a4a', w: '#f0e6d2', s: '#9aa3ad' },
    rows: ['.....kkkkkk.....', '....kggggggk....', '.kkkkggggggkkkk.', '.kbbbkkkkkkbbbk.', '.kbwwwwwwwwwwbk.', '.kbwwwwwwwwwwbk.', '.kbwkkwwwwkkwbk.', '.kbwkkkwwkkkwbk.',
      '.kbwwkkkkkkwwbk.', '.kbwwwwwwwwwwbk.', '.kbwssssssswwbk.', '.kbwwwwwwwwwwbk.', '.kbwsssssswwwbk.', '.kbwwwwwwwwwwbk.', '.kbbbbbbbbbbbbk.', '.kkkkkkkkkkkkkk.'],
  },
  cat: {
    pal: { k: P.ink, o: '#f0a04b', p: '#f4a3a8', e: P.green, g: '#c46f2a' },
    rows: ['................', '..k.........k...', '.kok.......kok..', '.kopk.....kpok..', '.koookkkkkoook..', 'koooooggoooooook', 'kooeeooooooeeook', 'kooekooooooekook',
      'kooooooooooooook', 'kooooooppooooook', 'kooooookkooooook', '.kooooooooooook.', '..kkkkkkkkkkkk..'],
  },
  pills: {
    pal: { k: P.ink, r: P.red, w: '#f0e6d2' },
    rows: ['.....kkkkkk.....', '.....krrrrk.....', '....kkkkkkkk....', '....krrrrrrk....', '...kkkkkkkkkk...', '...kwwwwwwwwk...', '...kwwwrrwwwk...', '...kwwrrrrwwk...',
      '...kwwwrrwwwk...', '...kwwwwwwwwk...', '...kwwwwwwwwk...', '...kwwwwwwwwkkk.', '...kwwwwwwwwkrrk', '...kwwwwwwwwkrwk', '...kkkkkkkkkkwwk', '.............kk.'],
  },
  chart: {
    pal: { k: P.ink, w: '#f0e6d2', b: P.green, r: P.red, s: '#9aa3ad' },
    rows: ['..kkkkkkkkkk....', '..kwwwwwwwwkk...', '..kwbbbbbwwkwk..', '..kwwwwwwwwkkkk.', '..kwwwwwwwwwwwk.', '..kwwwwwwrwwwwk.', '..kwwwwwrwrwwwk.', '..krrrrrwwwrrrk.',
      '..kwwwwwwwwrwwk.', '..kwwwwwwwwwwwk.', '..kwsssssssswwk.', '..kwwwwwwwwwwwk.', '..kwssssswwwwwk.', '..kwwwwwwwwwwwk.', '..kkkkkkkkkkkkk.'],
  },
  folder: {
    pal: { k: P.ink, y: P.gold },
    rows: ['................', '.kkkkk..........', '.kyyyyk.........', '.kyyyyykkkkkkkk.', '.kyyyyyyyyyyyyk.', '.kyyyyyyyyyyyyk.', '.kyyyyyyyyyyyyk.', '.kyyyyyyyyyyyyk.',
      '.kyyyyyyyyyyyyk.', '.kyyyyyyyyyyyyk.', '.kyyyyyyyyyyyyk.', '.kyyyyyyyyyyyyk.', '.kkkkkkkkkkkkkk.'],
  },
};
const STAR = ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'];

export function projectCard(p, index) {
  const W = 416, H = 148;
  const icon = PROJECT_ICONS[p.doodle] ?? PROJECT_ICONS.folder;
  const color = langColor(p.language, p.languageColor);
  const desc = wrap(p.description || 'No description yet.', 44, 3);
  const lang = p.language || '—';
  const langW = [...lang].reduce((n, ch) => n + (/[A-Z#+]/.test(ch) ? 8.2 : 6.6), 0);

  const art = new Px(2);
  art.r(12, 13, 40, 40, P.well).r(11, 14, 1, 38, P.well).r(52, 14, 1, 38, P.well).r(13, 12, 38, 1, P.well).r(13, 53, 38, 1, P.well);
  art.sprite(STAR, { '#': P.gold }, 61, 59);
  art.r((W - 24 - langW - 16) / 2, 60, 5, 5, color);
  const sprite = new Px(4);
  sprite.sprite(icon.rows, icon.pal, 8, 9 + Math.floor((16 - icon.rows.length) / 2));
  const nm = new Px(2), stars = new Px(2);
  nm.text(trunc(p.name, 22), 61, 15, P.text);
  stars.text(String(p.stars), 71, 59, P.text);

  const css = `${UP_CSS}${TWINKLE_CSS}`;
  return svgOpen(W, H, `${p.name}: ${p.description || ''} ★ ${p.stars}, ${lang}`, css) +
    `<g class="up" style="animation-delay:${(0.12 + index * 0.12).toFixed(2)}s">${frame(W, H)}` +
    art.svg() + sprite.svg() + spark(46, 10, (index * 0.7) % 2.6) + nm.svg() +
    desc.map((t, i) => `<text x="122" y="${64 + i * 17}" font-family="${FONT}" font-size="12.5" fill="#aab4bf">${esc(t)}</text>`).join('') +
    stars.svg() +
    `<text x="${W - 24}" y="129" text-anchor="end" font-family="${FONT}" font-size="12.5" font-weight="600" fill="${P.soft}">${esc(lang)}</text>` +
    `</g></svg>`;
}

// ---------- Activity ----------
export function activity(d) {
  const W = 840, H = 236;
  const weeks = d.weeks; // 26 arrays of 7 levels (null = no day)
  const cell = 14, gap = 3, x0 = 30, y0 = 58;
  let grid = '';
  weeks.forEach((wk, col) => wk.forEach((lvl, row) => {
    if (lvl == null) return;
    const delay = (0.3 + (col + row) * 0.025).toFixed(2);
    grid += `<rect class="hc" x="${x0 + col * (cell + gap)}" y="${y0 + row * (cell + gap)}" width="${cell}" height="${cell}" fill="${HEAT[lvl]}" style="animation-delay:${delay}s"/>`;
  }));
  const ly = y0 + 7 * (cell + gap) + 12;
  const legend =
    `<text x="${x0}" y="${ly + 10}" font-family="${FONT}" font-size="11.5" fill="${P.soft}">less</text>` +
    HEAT.map((h, i) => `<rect x="${x0 + 32 + i * 15}" y="${ly}" width="11" height="11" fill="${h}"/>`).join('') +
    `<text x="${x0 + 32 + 5 * 15 + 4}" y="${ly + 10}" font-family="${FONT}" font-size="11.5" fill="${P.soft}">more</text>`;
  const sx = 520;
  const deco = new Px(2);
  for (let y = 30; y < H - 26; y += 6) deco.r((sx - 26) / 2, y / 2, 1, 1, P.edge);
  const days = (n) => `${n.toLocaleString('en-US')} DAY${n === 1 ? '' : 'S'}`;
  const stat = (label, value, y, delay) => {
    const v = new Px(3);
    v.text(value, sx / 3, (y + 10) / 3, P.text);
    return `<g class="up" style="animation-delay:${delay}s"><text x="${sx}" y="${y}" font-family="${FONT}" font-size="11.5" font-weight="700" letter-spacing="1.6" fill="${P.soft}">${label}</text>${v.svg()}</g>`;
  };
  const css = `${UP_CSS}${CURSOR_CSS}
.hc{transform-box:fill-box;transform-origin:center;animation:pop .4s steps(3) both}@keyframes pop{from{opacity:0;transform:scale(.4)}}`;
  const plain = (n) => `${n.toLocaleString('en-US')} day${n === 1 ? '' : 's'}`;
  return svgOpen(W, H, `Activity: current streak ${plain(d.currentStreak)}, best streak ${plain(d.bestStreak)}, ${d.thisYear} contributions this year`, css) +
    `<g class="up" style="animation-delay:.25s">${frame(W, H)}` + title('ACTIVITY', 30, 26) + grid + legend + deco.svg() +
    stat('CURRENT STREAK', days(d.currentStreak), 62, 0.5) + stat('BEST STREAK', days(d.bestStreak), 120, 0.65) + stat('THIS YEAR', d.thisYear.toLocaleString('en-US'), 178, 0.8) +
    `</g></svg>`;
}

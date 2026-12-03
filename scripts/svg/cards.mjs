// Pixel-art cards: dark panels with notched corners and green "> TITLE" headings in the bitmap font.
import { esc, trunc, wrap, P, FONT, MONO, langColor, svgOpen } from './util.mjs';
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
  const meta = `${d.city} · ${d.repos} public repositories · ★ ${d.stars} stars`;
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

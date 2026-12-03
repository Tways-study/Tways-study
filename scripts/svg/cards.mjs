// Pixel-art section headings: green "> TITLE" in the bitmap font with a blinking block cursor.
import { P, svgOpen } from './util.mjs';
import { Px, textWidth } from './pixel.mjs';

const UP_CSS = `.up{animation:up .6s steps(4) both}@keyframes up{from{opacity:0;transform:translateY(8px)}}`;
const CURSOR_CSS = `.cur{animation:cur 1s steps(1) infinite}@keyframes cur{50%{opacity:0}}`;

/** Green "> TEXT" heading with a drop shadow and a blinking block cursor. x, y in real px. */
function title(text, x, y, s = 2) {
  const px = new Px(s), sh = new Px(s), cur = new Px(s);
  const t = `> ${text}`;
  sh.text(t, x / s + 1 / s, y / s + 1 / s, P.greenLo);
  const tw = px.text(t, x / s, y / s, P.green);
  cur.r(x / s + tw + 2, y / s, 4, 7, P.green);
  return sh.svg() + px.svg() + cur.svg('class="cur"');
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

import fs from 'node:fs';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const trunc = (s, n) => {
  s = String(s ?? '');
  return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
};

/** Word-wrap into at most `lines` lines of `max` chars; the last line gets an ellipsis if text remains. */
export function wrap(text, max, lines) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const out = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= max) { cur = next; continue; }
    out.push(trunc(cur || w, max));
    const rest = words.slice(cur ? i : i + 1);
    if (out.length === lines) {
      if (rest.length) out[lines - 1] = trunc(`${out[lines - 1]} ${rest.join(' ')}`, max);
      return out;
    }
    cur = cur ? w : '';
  }
  if (cur) out.push(trunc(cur, max));
  return out;
}

/** FNV-1a 32-bit. */
export function hash(str) {
  let h = 0x811c9dc5;
  for (const ch of String(str)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Small deterministic PRNG for repeatable layouts. */
export function rng(seed) {
  let a = hash(seed) || 1;
  return () => {
    a ^= a << 13; a >>>= 0;
    a ^= a >> 17;
    a ^= a << 5; a >>>= 0;
    return a / 4294967296;
  };
}

// ---------- palette (measured from the profile picture) ----------
export const P = {
  sky: '#c5e7f7', sky2: '#dcf0fa', ink: '#2c2c2e', soft: '#5b5d63',
  peach: '#f7dec6', blush: '#edcab4', rose: '#b67e7e', deep: '#84544d',
  gray: '#837e7f', gold: '#e8c66a',
};
/** Heatmap scale: empty, then peach to deep rose. */
export const HEAT = [P.sky2, P.peach, P.blush, P.rose, P.deep];

// ---------- type ----------
export const DISPLAY = `'Gaegu','Patrick Hand','Segoe Print','Comic Sans MS',cursive`;
export const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif`;
export const MONO = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace`;

export const LANG_COLORS = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', HTML: '#e34c26', CSS: '#563d7c', Python: '#3572A5',
  Java: '#b07219', 'C#': '#178600', 'C++': '#f34b7d', Go: '#00ADD8', Rust: '#dea584', Shell: '#89e051',
  Kotlin: '#A97BFF', Dart: '#00B4AB', PHP: '#4F5D95', Vue: '#41b883', Svelte: '#ff3e00',
};
export const langColor = (name, given) => given || LANG_COLORS[name] || '#8b949e';

// ---------- colour helpers ----------
const toRgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
/** Blend `a` toward `b` by t (0..1). */
export const mix = (a, b, t) => { const A = toRgb(a), B = toRgb(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); };
/** Soften a language colour so it sits in a pencil-and-watercolour palette. */
export const soften = (c, t = 0.4) => mix(c, P.peach, t);

// ---------- embedded assets ----------
const FONT_B64 = fs.readFileSync(new URL('../../art/fonts/Gaegu-Bold-subset.woff2', import.meta.url)).toString('base64');

const BASE_CSS = `@font-face{font-family:'Gaegu';font-weight:700;src:url(data:font/woff2;base64,${FONT_B64}) format('woff2')}
.k{fill:none;stroke:${P.ink};stroke-linecap:round;stroke-linejoin:round}.s{opacity:.35}
.d{font-family:${DISPLAY};font-weight:700}
.ink{filter:url(#boil)}
@media (prefers-reduced-motion: reduce){*{animation:none!important}.ink{filter:url(#rough)}}`;

/** Line boil: the displacement noise is re-seeded in discrete steps, like redrawn animation frames. */
const FILTERS =
  `<filter id="boil" x="-3%" y="-3%" width="106%" height="106%" color-interpolation-filters="sRGB">` +
  `<feTurbulence type="fractalNoise" baseFrequency="0.026" numOctaves="2" seed="1" result="t"><animate attributeName="seed" calcMode="discrete" values="1;2;3;4" dur="0.5s" repeatCount="indefinite"/></feTurbulence>` +
  `<feDisplacementMap in="SourceGraphic" in2="t" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter>` +
  `<filter id="rough" x="-3%" y="-3%" width="106%" height="106%" color-interpolation-filters="sRGB">` +
  `<feTurbulence type="fractalNoise" baseFrequency="0.026" numOctaves="2" seed="3" result="t"/>` +
  `<feDisplacementMap in="SourceGraphic" in2="t" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter>` +
  `<filter id="grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
  `<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="11"/>` +
  `<feColorMatrix values="0 0 0 0 .17  0 0 0 0 .17  0 0 0 0 .19  0 0 0 -2.4 1.3"/></filter>`;

/** Opens an SVG document with the shared font, filters and reduced-motion rules. Caller appends content and `</svg>`. */
export const svgOpen = (w, h, label, style, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">` +
  `<title>${esc(label)}</title><style>${BASE_CSS}\n${style}</style>` +
  `<defs>${FILTERS}${defs}</defs>`;

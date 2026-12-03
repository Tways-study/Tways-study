import { esc, trunc, wrap, hash, P, HEAT, DISPLAY, FONT, MONO, langColor, soften, svgOpen } from './util.mjs';
import { Pen, sparkle, squiggle, doodle, DOODLES, SPARKLE_CSS } from './sketch.mjs';

const f = (n) => Math.round(n * 10) / 10;
const UP_CSS = `.up{animation:up .8s cubic-bezier(.2,.8,.2,1) both}@keyframes up{from{opacity:0;transform:translateY(8px)}}`;

/** Sky-paper card with a wobbly ink border and a faint pencil grain. Returns {defs, open, close}. */
function card(W, H, seed, delay = 0.1) {
  const pen = new Pen(seed);
  const clip = new Pen(seed + '-clip').rectPath(6, 6, W - 12, H - 12, 16, 1.4);
  return {
    defs: `<clipPath id="paper"><path d="${clip}"/></clipPath>`,
    open:
      `<g class="up" style="animation-delay:${delay}s"><g class="ink">${pen.rect(6, 6, W - 12, H - 12, { fill: P.sky, sw: 2.8, r: 16, amp: 1.5 })}</g>` +
      `<g clip-path="url(#paper)"><rect width="${W}" height="${H}" filter="url(#grain)" opacity=".12"/></g>`,
    close: `</g>`,
  };
}

// ---------- About ----------
export function about(d) {
  const W = 840, H = 200;
  const c = card(W, H, 'about', 0.05);
  const pen = new Pen('about-art');
  const AX = 36, AY = 31, S = 138;
  const tag = wrap(d.tagline, 72, 2);
  const meta = `${d.city} · ${d.followers} followers · ${d.repos} repositories · ★ ${d.stars} stars`;
  const clipAv = new Pen('avatar-clip').rectPath(AX, AY, S, S, 8, 1.2);
  const css = `${UP_CSS}${SPARKLE_CSS}
.tilt{transform-box:fill-box;transform-origin:center}`;
  const defs = c.defs + `<clipPath id="av"><path d="${clipAv}"/></clipPath>`;
  const body =
    `<g transform="rotate(-2 ${AX + S / 2} ${AY + S / 2})">` +
    `<g class="ink">${pen.rect(AX - 8, AY - 8, S + 16, S + 16, { fill: P.peach, sw: 2.6, r: 12, amp: 1.3 })}</g>` +
    (d.avatar ? `<image href="${d.avatar}" x="${AX}" y="${AY}" width="${S}" height="${S}" clip-path="url(#av)" preserveAspectRatio="xMidYMid slice"/>` : `<rect x="${AX}" y="${AY}" width="${S}" height="${S}" fill="${P.sky2}"/>`) +
    `<g class="ink">${pen.rect(AX, AY, S, S, { sw: 2.2, r: 8, amp: 1 })}</g></g>` +
    sparkle(AX + S + 16, AY + 8, 10, 0) + sparkle(AX - 14, AY + S - 8, 6.5, 1.2) + sparkle(AX + S - 2, AY + S + 14, 5, 2.1) +
    `<text class="d" x="208" y="58" font-size="30" fill="${P.ink}">About</text>` + squiggle(208, 66, 76, P.deep, 3, 'about-h') +
    `<text class="d" x="208" y="108" font-size="42" fill="${P.ink}">${esc(d.name)}</text>` +
    tag.map((t, i) => `<text x="208" y="${134 + i * 21}" font-family="${FONT}" font-size="15" font-weight="600" fill="${P.soft}">${esc(t)}</text>`).join('') +
    `<text x="208" y="${H - 22}" font-family="${FONT}" font-size="13" fill="${P.soft}">${esc(meta)}</text>`;
  return svgOpen(W, H, `About ${d.name}: ${d.tagline} ${meta}`, css, defs) + c.open + body + c.close + `</svg>`;
}

// ---------- Stats ----------
function icon(kind, x, y) {
  const p = new Pen('icon-' + kind), o = { sw: 2.2, single: true };
  switch (kind) {
    case 'commits':
      return p.ellipse(x, y, 7, 7, { ...o, fill: P.peach }) + p.line([[x - 18, y], [x - 8, y]], o) + p.line([[x + 8, y], [x + 18, y]], o);
    case 'prs':
      return p.ellipse(x - 9, y - 10, 4.5, 4.5, { ...o, fill: P.peach }) + p.ellipse(x - 9, y + 11, 4.5, 4.5, { ...o, fill: P.peach }) + p.ellipse(x + 10, y + 11, 4.5, 4.5, { ...o, fill: P.peach }) +
        p.line([[x - 9, y - 5], [x - 9, y + 6]], o) + p.line([[x + 10, y + 6], [x + 10, y - 8], [x + 5, y - 3]], o) + p.line([[x + 10, y - 8], [x + 15, y - 3]], o);
    case 'stars': {
      const pts = [];
      for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 6 : 15; pts.push([x + Math.cos(a) * r, y + 1 + Math.sin(a) * r]); }
      return p.poly(pts, { sw: 2, fill: P.gold, amp: 0.5 });
    }
    default:
      return p.path(`M${x} ${y - 16}C${x + 3} ${y - 8} ${x + 14} ${y - 4} ${x + 12} ${y + 6}C${x + 10} ${y + 15} ${x - 10} ${y + 15} ${x - 12} ${y + 6}C${x - 13} ${y} ${x - 6} ${y - 2} ${x - 5} ${y - 9}C${x - 2} ${y - 6} ${x - 1} ${y - 11} ${x} ${y - 16}Z`, { sw: 2.2, fill: P.blush, single: true });
  }
}

export function stats(d) {
  const W = 840, H = 112;
  const c = card(W, H, 'stats', 0.2);
  const items = [
    { v: d.commits, label: 'COMMITS', icon: 'commits' },
    { v: d.prs, label: 'PULL REQS', icon: 'prs' },
    { v: d.stars, label: 'STARS', icon: 'stars' },
    { v: d.bestStreak, suffix: ' days', label: 'BEST STREAK', icon: 'streak' },
  ];
  const N = 12, COL = 198, X0 = 34;
  let body = '', ink = '';
  const dv = new Pen('stat-dividers');
  items.forEach((it, i) => {
    const x = X0 + i * COL;
    ink += icon(it.icon, x + 20, 48);
    if (i) ink += dv.line([[x - 12, 26], [x - 13, 88]], { sw: 2, single: true, stroke: P.rose });
    const tx = x + 48;
    for (let k = 1; k <= N; k++) {
      const v = Math.round((it.v * k) / N).toLocaleString('en-US');
      const last = k === N;
      const suffix = it.suffix ? `<tspan font-size="20">${esc(it.suffix)}</tspan>` : '';
      body += `<text class="d ${last ? 'cl' : 'cf'}" x="${tx}" y="64" font-size="46" fill="${P.ink}" style="animation-delay:${(0.35 + k * 0.07).toFixed(2)}s">${esc(v)}${suffix}</text>`;
    }
    body += `<text x="${tx}" y="86" font-family="${FONT}" font-size="11.5" font-weight="700" letter-spacing="1.6" fill="${P.soft}">${it.label}</text>`;
  });
  const css = `${UP_CSS}
.cf{opacity:0;animation:blip .09s step-end}@keyframes blip{0%,100%{opacity:1}}
.cl{animation:hold .01s step-end backwards}@keyframes hold{from,to{opacity:0}}
@media (prefers-reduced-motion: reduce){.cf{display:none}}`;
  return svgOpen(W, H, `Stats: ${items.map((i) => `${i.v} ${i.label.toLowerCase()}`).join(', ')}`, css, c.defs) +
    c.open + `<g class="ink">${ink}</g>${body}` + c.close + `</svg>`;
}

// ---------- Section heading ----------
export function heading(text) {
  const W = 840, H = 52;
  const pen = new Pen('heading-' + text);
  const tw = Math.round(text.length * 16.5 + 46);
  const css = `${SPARKLE_CSS}${UP_CSS}`;
  return svgOpen(W, H, text, css) +
    `<g class="up"><g class="ink">${pen.rect(8, 6, tw, 40, { fill: P.sky, sw: 2.6, r: 12, amp: 1.2 })}` +
    pen.line([[tw + 22, 27], [W * 0.5, 24], [W - 40, 28]], { sw: 2.2, single: true, stroke: P.rose }) + `</g>` +
    `<text class="d" x="30" y="38" font-size="34" fill="${P.ink}">${esc(text)}</text>` +
    squiggle(30, 43, tw - 44, P.deep, 2.6, 'h-' + text) + sparkle(W - 24, 26, 8, 0.4) + `</g></svg>`;
}

// ---------- Project card ----------
export function projectCard(p, index) {
  const W = 416, H = 148;
  const c = card(W, H, 'project-' + p.name, 0.12 + index * 0.12);
  const color = langColor(p.language, p.languageColor);
  const tint = soften(color, 0.42);
  const hs = hash(p.name);
  const kind = p.doodle || DOODLES[hs % DOODLES.length], tilt = p.doodle ? ((hs >>> 8) % 7) - 3 : ((hs >>> 8) % 13) - 6;
  const desc = wrap(p.description || 'No description yet.', 42, 3);
  const lang = p.language || '—';
  const langW = [...lang].reduce((n, ch) => n + (/[A-Z#+]/.test(ch) ? 8.6 : 6.9), 0);
  const pen = new Pen('pc-' + p.name);
  const star = [];
  for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 3.8 : 9; star.push([126 + Math.cos(a) * r, 124 + 1 + Math.sin(a) * r]); }
  const css = `${UP_CSS}${SPARKLE_CSS}`;
  const art =
    `<g class="ink">${pen.rect(22, 28, 82, 82, { fill: P.sky2, sw: 2.2, r: 14, amp: 1.2 })}` +
    `<g transform="rotate(${tilt} 63 69)">${doodle(kind, 63, 70, 50, tint, 'd-' + p.name)}</g>` +
    pen.poly(star, { fill: P.gold, sw: 1.8, amp: 0.4 }) +
    pen.ellipse(W - 24 - langW - 12, 121, 6, 6, { fill: soften(color, 0.2), sw: 1.8 }) + `</g>`;
  return svgOpen(W, H, `${p.name}: ${p.description || ''} ★ ${p.stars}, ${lang}`, css, c.defs) +
    c.open + art + sparkle(100, 32, 6, (index * 0.7) % 3) +
    `<text class="d" x="122" y="48" font-size="27" fill="${P.ink}">${esc(trunc(p.name, 22))}</text>` +
    desc.map((t, i) => `<text x="122" y="${70 + i * 17}" font-family="${FONT}" font-size="12.5" fill="${P.soft}">${esc(t)}</text>`).join('') +
    `<text class="d" x="140" y="131" font-size="21" fill="${P.ink}">${esc(p.stars)}</text>` +
    `<text x="${W - 24}" y="126" text-anchor="end" font-family="${FONT}" font-size="12.5" font-weight="600" fill="${P.soft}">${esc(lang)}</text>` +
    c.close + `</svg>`;
}

// ---------- Activity ----------
export function activity(d) {
  const W = 840, H = 236;
  const c = card(W, H, 'activity', 0.3);
  const weeks = d.weeks; // array of 26 arrays of 7 levels (null = no day)
  const cell = 14, gap = 3, x0 = 36, y0 = 78;
  const gp = new Pen('grid');
  let grid = '';
  weeks.forEach((wk, col) => wk.forEach((lvl, row) => {
    if (lvl == null) return;
    const delay = (0.35 + (col + row) * 0.03).toFixed(2);
    grid += `<rect class="hc" x="${x0 + col * (cell + gap)}" y="${y0 + row * (cell + gap)}" width="${cell}" height="${cell}" rx="3.5" fill="${HEAT[lvl]}" stroke="${P.ink}" stroke-opacity="${lvl ? 0.7 : 0.5}" stroke-width="1.2" style="animation-delay:${delay}s"/>`;
  }));
  const ly = y0 + 7 * (cell + gap) + 10;
  const legend =
    `<text x="${x0}" y="${ly + 9}" font-family="${FONT}" font-size="11.5" fill="${P.soft}">less</text>` +
    HEAT.map((h, i) => `<rect x="${x0 + 30 + i * 15}" y="${ly}" width="11" height="11" rx="3" fill="${h}" stroke="${P.ink}" stroke-opacity=".6" stroke-width="1"/>`).join('') +
    `<text x="${x0 + 30 + 5 * 15 + 4}" y="${ly + 9}" font-family="${FONT}" font-size="11.5" fill="${P.soft}">more</text>`;
  const sx = 556;
  const days = (n) => `${n.toLocaleString('en-US')} day${n === 1 ? '' : 's'}`;
  const stat = (label, value, y, delay) =>
    `<g class="up" style="animation-delay:${delay}s"><text x="${sx}" y="${y}" font-family="${FONT}" font-size="11.5" font-weight="700" letter-spacing="1.6" fill="${P.soft}">${label}</text>` +
    `<text class="d" x="${sx}" y="${y + 32}" font-size="36" fill="${P.ink}">${esc(value)}</text></g>`;
  const css = `${UP_CSS}${SPARKLE_CSS}
.hc{transform-box:fill-box;transform-origin:center;animation:pop .5s cubic-bezier(.2,.8,.2,1) both}
@keyframes pop{from{opacity:0;transform:scale(.4)}}`;
  return svgOpen(W, H, `Activity: current streak ${days(d.currentStreak)}, best streak ${days(d.bestStreak)}, ${d.thisYear} contributions this year`, css, c.defs) +
    c.open +
    `<text class="d" x="36" y="54" font-size="30" fill="${P.ink}">Activity</text>` + squiggle(36, 62, 84, P.deep, 3, 'act-h') +
    `<g class="ink">${grid}${gp.line([[sx - 24, 40], [sx - 25, 200]], { sw: 2, single: true, stroke: P.rose })}</g>` + legend +
    stat('CURRENT STREAK', days(d.currentStreak), 64, 0.5) + stat('BEST STREAK', days(d.bestStreak), 122, 0.65) + stat('THIS YEAR', d.thisYear.toLocaleString('en-US'), 180, 0.8) +
    sparkle(W - 40, 44, 9, 0.3) + sparkle(W - 70, 196, 6, 1.4) +
    c.close + `</svg>`;
}

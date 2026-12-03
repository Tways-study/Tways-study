// Hero: the studio room as a daytime pencil sketch. Weather and time of day come from real Iloilo data.
import { esc, trunc, rng, hash, P, MONO, FONT, langColor, soften, mix, svgOpen } from './util.mjs';
import { Pen, sparkle, steam, squiggle, SPARKLE_CSS, STEAM_CSS } from './sketch.mjs';

const W = 840, H = 360, FY = 272;
const GX = 46, GY = 70, GW = 132, GH = 108; // window glass
const f = (n) => Math.round(n * 10) / 10;

// glass gradients: [top, bottom] per weather kind, day and dusk
const SKY = {
  clear: { d: ['#bfe3f5', '#eaf7fd'], n: ['#b3a3d6', '#ebbac0'] },
  cloudy: { d: ['#cdd9e1', '#e8eef2'], n: ['#a99dc2', '#d9bdc6'] },
  rain: { d: ['#aebdca', '#d2dce4'], n: ['#958fb4', '#bda9c0'] },
  storm: { d: ['#9ea5b9', '#c2c6d4'], n: ['#837fa3', '#ab9bb5'] },
};

function cloudShape(pen, x, y, s, fill) {
  const o = { fill, sw: 1.7, amp: 0.5 };
  return pen.ellipse(x + 14 * s, y + 10 * s, 13 * s, 10 * s, o) + pen.ellipse(x + 44 * s, y + 11 * s, 14 * s, 10 * s, o) +
    pen.ellipse(x + 29 * s, y + 5 * s, 15 * s, 13 * s, o) + pen.rect(x + 8 * s, y + 8 * s, 42 * s, 13 * s, { fill, sw: 0 }) +
    pen.line([[x + 4 * s, y + 21 * s], [x + 30 * s, y + 22 * s], [x + 56 * s, y + 21 * s]], { sw: 1.7, single: true });
}

function windowGlass(pen, w, night) {
  const rand = rng('window');
  const cloudy = w.kind !== 'clear';
  const dim = w.kind === 'rain' || w.kind === 'storm';
  let out = `<rect x="${GX}" y="${GY}" width="${GW}" height="${GH}" fill="url(#sky)"/>`;

  // sun or moon (hidden by rain and storm clouds)
  if (!dim) {
    const sx = GX + 96, sy = GY + 36;
    if (night) {
      out += `<g class="moon">${pen.path(`M${sx + 4} ${sy - 14}A15 15 0 1 0 ${sx + 4} ${sy + 14}A19 19 0 0 1 ${sx + 4} ${sy - 14}Z`, { fill: '#f9f0cf', sw: 1.8 })}</g>`;
    } else {
      let rays = '';
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; rays += `M${f(sx + Math.cos(a) * 19)} ${f(sy + Math.sin(a) * 19)}L${f(sx + Math.cos(a) * 26)} ${f(sy + Math.sin(a) * 26)}`; }
      out += `<g class="sun"><path class="k" d="${rays}" stroke-width="2" style="stroke:${P.gold}"/>${pen.ellipse(sx, sy, 13, 13, { fill: P.gold, sw: 1.8 })}</g>`;
    }
  }

  // twinkling stars only at dusk or night, and only when the sky is open enough to see them
  if (night && !dim) {
    for (let i = 0; i < 9; i++) {
      out += sparkle(GX + 8 + rand() * (GW - 16), GY + 8 + rand() * (GH - 46), 2.6 + rand() * 2, +(rand() * 3).toFixed(2));
    }
  }

  // distant hills and rooftops
  const hill = night ? ['#9b8fb8', '#8d7fa6'] : ['#c4e0cf', '#e8cbb7'];
  out += `<path d="M${GX} ${GY + GH - 26}Q${GX + 30} ${GY + GH - 44} ${GX + 62} ${GY + GH - 30}T${GX + GW} ${GY + GH - 34}V${GY + GH}H${GX}Z" fill="${hill[0]}"/>`;
  out += pen.poly([[GX - 2, GY + GH], [GX - 2, GY + GH - 14], [GX + 14, GY + GH - 22], [GX + 30, GY + GH - 14], [GX + 30, GY + GH]], { fill: hill[1], sw: 1.7 });
  out += pen.poly([[GX + 34, GY + GH], [GX + 34, GY + GH - 11], [GX + 50, GY + GH - 18], [GX + 66, GY + GH - 11], [GX + 66, GY + GH]], { fill: hill[1], sw: 1.7 });

  if (cloudy) {
    const cf = dim ? (night ? '#b3a7c4' : '#a8b3bf') : (night ? '#efe3f0' : '#ffffff');
    out += `<g class="drift">${cloudShape(pen, GX + 6, GY + 12, 1, cf)}${cloudShape(pen, GX + 70, GY + 30, 0.8, cf)}</g>`;
    out += `<g class="drift2">${cloudShape(pen, GX + 26, GY + 52, 0.9, cf)}</g>`;
  }

  if (dim) {
    const n = w.kind === 'storm' ? 22 : 15;
    let drops = '', still = '';
    for (let i = 0; i < n; i++) {
      const x = GX + 4 + rand() * (GW - 8);
      const d = `M${f(x)} ${GY - 14}l-3 10`;
      drops += `<path class="drop" d="${d}" style="animation-duration:${(0.7 + rand() * 0.5).toFixed(2)}s;animation-delay:${(-rand() * 1.2).toFixed(2)}s"/>`;
      const y = GY + 20 + rand() * (GH - 30);
      still += `M${f(x)} ${f(y)}l-3 10`;
    }
    out += `<g fill="none" stroke="${night ? '#d9d3ee' : '#587fa8'}" stroke-width="1.7" stroke-linecap="round">${drops}<path class="rs" d="${still}"/></g>`;
  }
  if (w.kind === 'storm') {
    out += `<g class="flash"><rect x="${GX}" y="${GY}" width="${GW}" height="${GH}" fill="#fff8dc"/><path d="M${GX + 74} ${GY + 14}l-14 30h12l-8 26 22-36h-12l10-20z" fill="${P.gold}" stroke="${P.ink}" stroke-width="1.5" stroke-linejoin="round"/></g>`;
  }
  return out;
}

export function scene(d) {
  const { weather: w, clock, commits, languages, displayName, city } = d;
  const night = !w.isDay;
  const kind = SKY[w.kind] ? w.kind : 'clear';
  const sky = SKY[kind][night ? 'n' : 'd'];
  const pal = night
    ? { wall: '#a9c1d5', wash: '#bad0e0', floor: '#e2c6b8', lamp: '#f5d27a', glow: 0.6, dusk: 0.13 }
    : { wall: P.sky, wash: P.sky2, floor: P.peach, lamp: P.gold, glow: 0.22, dusk: 0 };
  const pen = new Pen('studio');

  // ---------- A: wall, floor, rug (static ink) ----------
  let A = `<rect width="${W}" height="${FY}" fill="${pal.wall}"/>`;
  A += pen.ellipse(150, 60, 150, 50, { fill: pal.wash, fo: 0.7, sw: 0 }) + pen.ellipse(520, 250, 260, 60, { fill: pal.wash, fo: 0.55, sw: 0 }) + pen.ellipse(760, 140, 110, 90, { fill: pal.wash, fo: 0.5, sw: 0 });
  A += `<rect y="${FY}" width="${W}" height="${H - FY}" fill="${pal.floor}"/>`;
  A += pen.line([[0, FY - 9], [W / 3, FY - 10], [W * 0.66, FY - 8.5], [W, FY - 9]], { sw: 1.6, amp: 0.8 });
  A += pen.line([[-4, FY], [W / 3, FY + 1], [W * 0.66, FY - 1], [W + 4, FY]], { sw: 2.6, amp: 0.9 });
  const fr = rng('floor');
  for (let row = 0; row < 3; row++) {
    const y = FY + 24 + row * 22;
    A += pen.line([[0, y], [W / 2, y + (fr() - 0.5) * 3], [W, y]], { sw: 1.5, single: true }).replace('class="k"', 'class="k" opacity=".28"');
    for (let x = ((row * 83) % 150) + 50; x < W; x += 170 + Math.floor(fr() * 60)) A += `<path class="k" opacity=".25" d="M${x} ${y - 22}l${f((fr() - 0.5) * 4)} 22" stroke-width="1.5"/>`;
  }
  A += pen.ellipse(420, 336, 205, 15, { fill: '#e3bdb9', fo: 0.55, sw: 0 });

  // ---------- B: window frame, plant pot, desk, monitor, lamp, mug, shelf, clock ----------
  let B = '';
  const fb = { fill: P.peach, sw: 2.4, r: 3 };
  B += pen.rect(GX - 9, GY - 9, GW + 18, 9, fb) + pen.rect(GX - 9, GY + GH, GW + 18, 9, fb) + pen.rect(GX - 9, GY, 9, GH, fb) + pen.rect(GX + GW, GY, 9, GH, fb);
  B += pen.rect(GX + GW / 2 - 3, GY, 6, GH, { fill: P.peach, sw: 1.8, r: 2 }) + pen.rect(GX, GY + GH / 2 - 3, GW, 6, { fill: P.peach, sw: 1.8, r: 2 });
  B += pen.rect(GX - 18, GY + GH + 9, GW + 36, 9, { fill: P.blush, sw: 2.4, r: 3 });

  // desk
  B += pen.rect(262, 260, 12, 66, { fill: P.blush, sw: 2.2, r: 3 }) + pen.rect(566, 260, 12, 66, { fill: P.blush, sw: 2.2, r: 3 });
  B += pen.line([[274, 276], [566, 276]], { sw: 0 }) ;
  B += pen.rect(248, 247, 344, 14, { fill: P.peach, sw: 2.6, r: 4 });
  B += pen.line([[258, 255], [330, 255.5]], { sw: 1.3, single: true, stroke: P.rose });

  // monitor (gray frame like the laptop in the portrait)
  const MX = 312, MY = 92, MW = 216, MH = 134;
  B += pen.rect(410, 224, 20, 20, { fill: P.gray, sw: 2.2, r: 2 }) + pen.rect(388, 238, 64, 10, { fill: P.gray, sw: 2.4, r: 4 });
  B += pen.rect(MX, MY, MW, MH, { fill: P.gray, sw: 2.8, r: 10 });
  B += pen.rect(MX + 10, MY + 10, MW - 20, MH - 32, { fill: '#eef8fd', sw: 2, r: 3 });
  B += pen.ellipse(MX + MW / 2, MY + MH - 11, 2.5, 2.5, { fill: P.rose, sw: 1 });
  B += pen.line([[MX + 20, MY + 14], [MX + 70, MY + 13]], { sw: 0 });
  B += [['#d9a3a0', 0], [P.gold, 1], ['#9cc9de', 2]].map(([c, i]) => pen.ellipse(MX + 22 + i * 10, MY + 21, 2.8, 2.8, { fill: c, sw: 1.1, single: true })).join('');

  // lamp
  B += pen.ellipse(272, 246, 18, 4.5, { fill: P.gray, sw: 2.2 });
  B += pen.line([[272, 244], [278, 218], [281, 192]], { sw: 3 });
  B += pen.poly([[270, 164], [292, 164], [306, 192], [256, 192]], { fill: pal.lamp, sw: 2.4, amp: 1 });
  B += pen.line([[272, 172], [290, 172.5]], { sw: 1.3, single: true, stroke: P.deep });

  // mug on the desk
  B += pen.line([[577, 230], [588, 231], [588, 241], [577, 243]], { sw: 2.2, single: true });
  B += pen.rect(548, 222, 30, 26, { fill: '#e0aeab', sw: 2.4, r: 6 });
  B += pen.ellipse(563, 222.5, 15, 3.2, { fill: P.deep, sw: 1.8, single: true });
  B += pen.line([[551, 238], [575, 238.5]], { sw: 1.6, single: true, stroke: P.deep });

  // plant pot
  B += pen.poly([[176, 283], [218, 283], [212, 324], [182, 324]], { fill: '#dba592', sw: 2.4, amp: 0.8 });
  B += pen.rect(172, 274, 50, 11, { fill: '#e3b3a0', sw: 2.4, r: 3 });

  // shelves: one book per language, softened
  const SX = 626, SW = 190;
  B += pen.poly([[642, 161], [642, 174], [654, 161]], { fill: P.blush, sw: 1.8 }) + pen.poly([[790, 161], [790, 174], [778, 161]], { fill: P.blush, sw: 1.8 });
  B += pen.poly([[642, 237], [642, 250], [654, 237]], { fill: P.blush, sw: 1.8 }) + pen.poly([[790, 237], [790, 250], [778, 237]], { fill: P.blush, sw: 1.8 });
  let bx = SX + 10;
  languages.slice(0, 7).forEach((l, i) => {
    const hs = hash(l.name), bw = 15 + (hs % 3) * 3, bh = 36 + (hs % 4) * 6;
    const col = soften(langColor(l.name, l.color), 0.38);
    const lean = i === Math.min(languages.length, 7) - 1 && i > 2;
    const book = pen.rect(bx, 152 - bh, bw, bh, { fill: col, sw: 2.1, r: 2, amp: 0.7 }) +
      pen.line([[bx + 1, 152 - bh + 8], [bx + bw - 1, 152 - bh + 8]], { sw: 1.3, single: true }) +
      pen.line([[bx + 1, 152 - 9], [bx + bw - 1, 152 - 9]], { sw: 1.3, single: true });
    B += lean ? `<g transform="rotate(9 ${bx + bw} 152)">${book}</g>` : book;
    bx += bw + 3;
  });
  B += pen.rect(SX, 152, SW, 9, { fill: P.blush, sw: 2.6, r: 3 }) + pen.rect(SX, 228, SW, 9, { fill: P.blush, sw: 2.6, r: 3 });
  // shelf 2: framed sparkle, succulent, lying books
  B += pen.rect(640, 184, 40, 44, { fill: P.peach, sw: 2.4, r: 3 }) + pen.rect(646, 190, 28, 32, { fill: P.sky2, sw: 1.6, r: 2 });
  B += pen.rect(702, 210, 24, 18, { fill: '#dba592', sw: 2.1, r: 3 });
  B += pen.ellipse(706, 202, 5, 9, { fill: '#a8d0b0', sw: 1.7 }) + pen.ellipse(714, 199, 5, 10, { fill: '#a8d0b0', sw: 1.7 }) + pen.ellipse(722, 203, 5, 8, { fill: '#a8d0b0', sw: 1.7 });
  B += pen.rect(744, 214, 66, 14, { fill: '#d9b6c3', sw: 2.1, r: 2 }) + pen.rect(750, 200, 56, 14, { fill: P.blush, sw: 2.1, r: 2 });
  B += pen.line([[752, 221], [802, 221]], { sw: 1.2, single: true });

  // wall clock
  const cx = 752, cy = 64;
  B += pen.ellipse(cx, cy, 26, 26, { fill: '#f4fbfe', sw: 2.8 });
  let ticks = '';
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, r1 = i % 3 ? 20 : 18, r2 = 22; ticks += `M${f(cx + Math.sin(a) * r1)} ${f(cy - Math.cos(a) * r1)}L${f(cx + Math.sin(a) * r2)} ${f(cy - Math.cos(a) * r2)}`; }
  B += `<path class="k" d="${ticks}" stroke-width="1.8"/>`;

  // ---------- glass (animated weather) ----------
  const glass = windowGlass(pen, w, night);

  // ---------- monitor typing ----------
  const lines = [{ t: '$ git log --oneline -3', soft: true }];
  if (commits.length) commits.slice(0, 3).forEach((c) => lines.push({ oid: c.oid, t: trunc(c.msg, 27 - String(c.oid).length - 1) }));
  else lines.push({ t: '-- no recent public commits', soft: true });
  const cycle = 14;
  let termCss = '', term = '';
  const LH = 16, TY = MY + 39;
  lines.forEach((ln, i) => {
    const len = (ln.oid ? ln.oid.length + 1 : 0) + ln.t.length;
    const start = 0.8 + i * 1.5, dur = Math.max(0.5, len * 0.04);
    const ps = ((start / cycle) * 100).toFixed(2), pe = (((start + dur) / cycle) * 100).toFixed(2);
    termCss += `@keyframes ty${i}{0%,${ps}%{clip-path:inset(0 100% 0 0);animation-timing-function:steps(${len},end)}${pe}%,93%{clip-path:inset(0 0 0 0)}95%,100%{clip-path:inset(0 100% 0 0)}}.ty${i}{animation:ty${i} ${cycle}s linear infinite}`;
    const body = ln.oid ? `<tspan fill="${P.deep}" font-weight="700">${esc(ln.oid)}</tspan> <tspan fill="${P.ink}">${esc(ln.t)}</tspan>` : `<tspan fill="${P.soft}">${esc(ln.t)}</tspan>`;
    term += `<text class="ty${i}" x="${MX + 20}" y="${TY + i * LH}" font-family="${MONO}" font-size="10.5">${body}</text>`;
  });
  const py = TY + lines.length * LH;
  term += `<text x="${MX + 20}" y="${py}" font-family="${MONO}" font-size="10.5" fill="${P.soft}">$</text><rect class="cursor" x="${MX + 32}" y="${py - 9}" width="6" height="11" fill="${P.ink}"/>`;

  // ---------- clock hands ----------
  const mAng = clock.m * 6, hAng = (clock.h % 12) * 30 + clock.m * 0.5;
  const hands =
    `<path d="M${cx} ${cy}L${cx} ${cy - 13}" stroke="${P.ink}" stroke-width="3.2" stroke-linecap="round" transform="rotate(${f(hAng)} ${cx} ${cy})"/>` +
    `<g transform="rotate(${mAng} ${cx} ${cy})"><path class="minute" d="M${cx} ${cy}L${cx} ${cy - 19}" stroke="${P.ink}" stroke-width="2.4" stroke-linecap="round"/></g>` +
    `<path class="second" d="M${cx} ${cy + 4}L${cx} ${cy - 20}" stroke="${P.deep}" stroke-width="1.4" stroke-linecap="round"/>` +
    `<circle cx="${cx}" cy="${cy}" r="2.6" fill="${P.ink}"/>`;

  // ---------- plant leaves ----------
  const lf = { fill: '#a8d0b0', sw: 2, amp: 0.6 };
  const leaf = (x, y, rx, ry, a) => `<g transform="rotate(${a} ${x} ${y})">${pen.ellipse(x, y, rx, ry, lf)}</g>`;
  const plant = `<g class="sway">` +
    pen.line([[197, 276], [196, 240], [199, 206]], { sw: 2.4, single: true }) +
    leaf(182, 238, 15, 7, -28) + leaf(214, 232, 15, 7, 30) + leaf(184, 212, 15, 7, -48) + leaf(212, 208, 15, 7, 46) + pen.ellipse(199, 196, 8, 14, lf) + `</g>`;

  // ---------- sleeping cat ----------
  const cc = '#f1cba4', cd = '#d6a47c';
  const cat = `<g class="cat" transform="translate(-26 0)">` +
    pen.ellipse(715, 342, 62, 6, { fill: P.ink, fo: 0.1, sw: 0 }) +
    `<g transform="rotate(-18 648 330)">${pen.ellipse(648, 330, 21, 7.5, { fill: cc, sw: 2.2 })}</g>` +
    `<g class="br">${pen.ellipse(692, 321, 47, 23, { fill: cc, sw: 2.4 })}` +
    pen.line([[676, 300], [680, 309]], { sw: 2, single: true, stroke: cd }) + pen.line([[690, 298], [694, 307]], { sw: 2, single: true, stroke: cd }) + pen.line([[704, 299], [707, 308]], { sw: 2, single: true, stroke: cd }) + `</g>` +
    pen.poly([[727, 312], [729, 291], [743, 305]], { fill: cc, sw: 2.2 }) + pen.poly([[746, 304], [759, 292], [761, 314]], { fill: cc, sw: 2.2 }) +
    pen.poly([[731, 306], [731, 297], [738, 304]], { fill: '#e8a9a6', sw: 0 }) + pen.poly([[750, 303], [756, 297], [757, 308]], { fill: '#e8a9a6', sw: 0 }) +
    pen.ellipse(743, 324, 22, 19, { fill: cc, sw: 2.4 }) +
    `<path class="k" d="M731 322q4 4 9 0M748 322q4 4 9 0" stroke-width="2.1"/>` +
    pen.ellipse(745, 329, 2.4, 1.8, { fill: '#d98f8f', sw: 0 }) +
    pen.line([[724, 327], [713, 326]], { sw: 1.2, single: true, stroke: P.soft }) + pen.line([[725, 331], [714, 333]], { sw: 1.2, single: true, stroke: P.soft }) +
    pen.line([[765, 326], [776, 325]], { sw: 1.2, single: true, stroke: P.soft }) + pen.line([[764, 331], [775, 333]], { sw: 1.2, single: true, stroke: P.soft }) +
    pen.ellipse(722, 340, 10, 5, { fill: '#f7dfc4', sw: 2 }) + `</g>`;
  const zs = [[772, 300, 22], [786, 280, 28], [798, 255, 34]]
    .map(([x, y, s], i) => `<text class="d zz" x="${x - 26}" y="${y}" font-size="${s}" fill="${P.soft}" style="animation-delay:${i * 1}s">z</text>`).join('');

  // ---------- name, sparkles, steam ----------
  const name = `<text class="d" x="420" y="62" text-anchor="middle" font-size="50" fill="${P.ink}">${esc(displayName)}</text>` +
    squiggle(300, 76, 240, P.deep, 3.2, 'name');
  const sparks = sparkle(262, 44, 8, 0) + sparkle(582, 36, 10, 1.1) + sparkle(606, 196, 9, 0.5) + sparkle(584, 166, 5.5, 1.7) + sparkle(244, 150, 6.5, 2.2);
  const steams = steam(556, 214, 1, 0) + steam(566, 214, 1.15, 1.3, -1) + steam(562, 214, 0.9, 2.5);
  const puff = `<ellipse cx="562" cy="176" rx="22" ry="14" fill="#f4fbfe" opacity=".5"/>`;

  const label = `${city} · ${Math.round(w.temp)}°C · ${w.label}`;
  const caption = `<text x="${GX - 16}" y="${GY + GH + 38}" font-family="${FONT}" font-size="12" font-weight="600" fill="${P.soft}">${esc(label)}</text>`;

  const css = `${SPARKLE_CSS}${STEAM_CSS}
.glow{opacity:${pal.glow};animation:glow 5s ease-in-out infinite}@keyframes glow{50%{opacity:${f(pal.glow * 0.78)}}}
.drift{animation:drift 10s ease-in-out infinite alternate}.drift2{animation:drift 8s ease-in-out infinite alternate-reverse}@keyframes drift{from{transform:translateX(-9px)}to{transform:translateX(11px)}}
.sun{transform-box:fill-box;transform-origin:center;animation:spin 40s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
.moon{animation:bob 6s ease-in-out infinite alternate}@keyframes bob{to{transform:translateY(3px)}}
.drop{animation:fall .9s linear infinite}@keyframes fall{from{transform:translate(0,0)}to{transform:translate(-8px,${GH + 26}px)}}
.rs{display:none}
.flash{opacity:0;animation:flash 8s linear infinite}@keyframes flash{0%,88%,100%{opacity:0}89%{opacity:.8}90%{opacity:0}92%{opacity:.55}94%{opacity:0}}
.cursor{animation:blink 1s step-end infinite}@keyframes blink{50%{opacity:0}}
.sway{transform-box:view-box;transform-origin:197px 276px;animation:sway 6s ease-in-out infinite alternate}@keyframes sway{from{transform:rotate(-1.6deg)}to{transform:rotate(1.6deg)}}
.second{transform-origin:${cx}px ${cy}px;animation:spin 60s steps(60,end) infinite}.minute{transform-origin:${cx}px ${cy}px;animation:spin 3600s linear infinite}
.br{transform-origin:692px 344px;animation:breathe 3.6s ease-in-out infinite alternate}@keyframes breathe{to{transform:scaleY(1.05)}}
.zz{opacity:.8;animation:zz 3.6s ease-out infinite}@keyframes zz{0%{opacity:0;transform:translate(0,5px)}25%{opacity:.85}100%{opacity:0;transform:translate(8px,-16px)}}
@media (prefers-reduced-motion: reduce){.drop{display:none}.rs{display:inline}}
${termCss}`;

  const defs =
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>` +
    `<radialGradient id="lampglow"><stop offset="0" stop-color="${pal.lamp}" stop-opacity="1"/><stop offset="1" stop-color="${pal.lamp}" stop-opacity="0"/></radialGradient>` +
    `<clipPath id="room"><rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="14"/></clipPath>` +
    `<clipPath id="glass"><rect x="${GX}" y="${GY}" width="${GW}" height="${GH}"/></clipPath>`;

  const aria = `A hand-drawn ${night ? 'dusk' : 'daytime'} sketch of a cozy studio: ${displayName} lettered on the wall, a window showing ${w.label} weather in ${city}, a monitor typing recent commits, a lamp, a steaming mug, a bookshelf, a clock and a sleeping cat.`;
  const border = new Pen('border').rect(4, 4, W - 8, H - 8, { sw: 3.2, r: 14, amp: 1.6 });
  return svgOpen(W, H, aria, css, defs) +
    `<g clip-path="url(#room)"><g class="ink">${A}</g>` +
    `<g clip-path="url(#glass)">${glass}</g>` +
    `<circle class="glow" cx="292" cy="212" r="92" fill="url(#lampglow)"/>` +
    `<g class="ink">${B}</g>` +
    `<g class="ink">${cat}</g><g class="ink">${plant}</g>` +
    (pal.dusk ? `<rect width="${W}" height="${H}" fill="#b9a3d0" opacity="${pal.dusk}"/>` : '') +
    `<rect width="${W}" height="${H}" filter="url(#grain)" opacity=".11"/>` +
    `<g class="ink">${name}</g>${caption}${term}${hands}${zs}${puff}${steams}${sparks}</g>` +
    `<g class="ink">${border}</g></svg>`;
}

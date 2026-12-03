// Hero: a jeepney cruising through Iloilo, in pixel art. Sky follows live weather and time of day,
// the route board types out recent commits, and the livery has one stripe per language.
import { esc, trunc, rng, P, MONO, langColor, svgOpen } from './util.mjs';
import { Px, textWidth, scrollCss, TWINKLE_CSS } from './pixel.mjs';

const W = 840, H = 360, U = 4, GW = W / U; // the scene grid is 210 x 90 units of 4px
const NOTCH = 8;

// sky bands, top to bottom: n = night, d = day
const SKY = {
  clear: { n: ['#0b1026', '#111a3a', '#1a2652', '#26336a'], d: ['#3f7fd0', '#5b97de', '#7fb2ea', '#a9cdf3'] },
  cloudy: { n: ['#10142a', '#171e3a', '#20294d', '#2a3560'], d: ['#6f8fb5', '#86a3c4', '#9fb8d2', '#bccfe0'] },
  rain: { n: ['#0b0f1f', '#11172d', '#182040', '#202a50'], d: ['#5a6b85', '#6c7d96', '#8090a7', '#97a6b9'] },
  storm: { n: ['#090b17', '#0e1224', '#141a33', '#1b2342'], d: ['#4a5670', '#5a667f', '#6c7890', '#808ca2'] },
};
const BANDS = [0, 16, 32, 46, 64];

const DISC = ['..mmmm..', '.mmmmmm.', 'mmmcmmmm', 'mmmmmmcm', 'mcmmmmmm', 'mmmmcmmm', '.mmmmmm.', '..mmmm..'];
const CLOUD = [
  '......cccc..........',
  '...cccccccc..ccc....',
  '..ccccccccccccccc...',
  '.ccccccccccccccccccc',
  'cccccccccccccccccccc',
  '.hhhhhhhhhhhhhhhhhh.',
];
const BOLT = ['...yy', '..yy.', '.yy..', 'yyyy.', '..yy.', '.yy..', '.y...'];
const FRONDS = [
  '....gg.....gg....',
  '..ggggg...ggggg..',
  '.gg..gggngggg..gg',
  'g.....ggnggg....g',
  '....gg.ggg.gg....',
  '...g...g.g...g...',
  '..g....g.g....g..',
];
const HORSE = ['...cc.', '..cccc', '.cc.c.', 'cccc..', 'c..c..', 'c..c..'];
const CAT = [
  '..........k...k.',
  '.........kok.kok',
  '..kkkkkkkkoooook',
  '.kooddooddoeoeok',
  'koooooooooooopok',
  'koooooooooooowwk',
  'kooddooddooooook',
  '.kwwoooooooowwk.',
  '..kkkkkkkkkkkk..',
];
const CAT_PAL = { k: '#1b1f27', o: '#f0a04b', d: '#c46f2a', w: '#f6efe6', p: '#f4a3a8', e: P.green };
const TAIL_UP = ['.kk.', 'kook', 'kok.', 'kok.', '.kok', '..ko'];
const TAIL_DOWN = ['....', '....', '....', 'kkk.', 'kooo', '.kkk'];

function sky(px, cols) {
  BANDS.slice(0, -1).forEach((y, i) => px.r(0, y, GW, BANDS[i + 1] - y, cols[i]));
}

/** A one-row checker between sky bands, so the gradient steps look dithered. */
function dither(cols) {
  let defs = '', rows = '';
  for (let i = 1; i < cols.length; i++) {
    defs += `<pattern id="dt${i}" width="8" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="${cols[i]}"/></pattern>`;
    rows += `<rect y="${(BANDS[i] - 1) * U}" width="${W}" height="${U}" fill="url(#dt${i})"/>`;
  }
  return { defs, rows };
}

function far(night) {
  const px = new Px(U), blink = new Px(U), rand = rng('far');
  const base = 62;
  const shades = night ? ['#151c31', '#1a223d', '#1f2846'] : ['#5d6f93', '#6a7ca0', '#7688aa'];
  const lit = night ? '#f2c14e' : '#c9d6ea', unlit = night ? '#0e1324' : '#4e5f80';
  const CH = 118, CW = 24; // the twin-towered church, a nod to Molo
  let x = 0;
  while (x < GW) {
    if (x >= CH - 2 && x < CH + CW) {
      const c = night ? '#29325a' : '#8494b4';
      px.r(CH + 4, 46, 16, 16, c).r(CH, 36, 5, 26, c).r(CH + 19, 36, 5, 26, c);
      px.r(CH + 1, 33, 3, 3, c).r(CH + 2, 30, 1, 3, c).r(CH + 20, 33, 3, 3, c).r(CH + 21, 30, 1, 3, c);
      px.r(CH + 8, 42, 8, 4, c).r(CH + 10, 40, 4, 2, c).r(CH + 11, 37, 2, 3, c).r(CH + 10, 38, 4, 1, c);
      px.r(CH + 11, 48, 2, 2, lit).r(CH + 10, 55, 4, 7, night ? '#f2c14e@0.7' : '#5d6f93');
      px.r(CH + 1, 40, 3, 2, lit).r(CH + 20, 40, 3, 2, lit);
      x = CH + CW + 1;
      continue;
    }
    let w = 9 + Math.floor(rand() * 12);
    if (x + w > GW) w = GW - x;
    if (x < CH - 2 && x + w > CH - 2) w = CH - 2 - x;
    const h = 12 + Math.floor(rand() * 22), top = base - h;
    px.r(x, top, w, h, shades[Math.floor(rand() * shades.length)]);
    if (w > 8 && rand() < 0.35) px.r(x + 2 + Math.floor(rand() * (w - 4)), top - 4, 1, 4, shades[0]);
    for (let wy = top + 2; wy < base - 2; wy += 3) {
      for (let wx = x + 2; wx < x + w - 2; wx += 3) {
        const v = rand();
        if (v < (night ? 0.34 : 0.12)) (v < 0.05 ? blink : px).r(wx, wy, 1, 1, lit);
        else px.r(wx, wy, 1, 1, unlit);
      }
    }
    x += w + (rand() < 0.3 ? 1 : 0);
  }
  return px.svg() + blink.svg('class="wb"');
}

function near(night) {
  const px = new Px(U), sign = new Px(2), shop = new Px(1);
  let glow = '';
  const pole = '#4a5262';
  px.r(0, 61, GW, 3, night ? '#343b4b' : '#8a93a3');
  for (let x = 0; x < GW; x += 10) px.r(x, 61, 1, 3, night ? '#2a303d' : '#7a8393');

  for (const x of [14, 84, 154]) { // streetlights
    px.r(x, 35, 1, 26, pole).r(x, 35, 6, 1, pole).r(x + 4, 36, 4, 1, pole);
    px.r(x + 5, 37, 2, 1, night ? '#ffe9a6' : '#9aa3ad');
    if (night) {
      const cone = new Px(U);
      for (let i = 0; i < 24; i++) { const w = 2 + Math.round(i * 0.6); cone.r(x + 6 - w / 2, 38 + i, w, 1, '#ffd77a@0.07'); }
      cone.r(x - 2, 61, 16, 1, '#ffd77a@0.22');
      glow += cone.svg();
    }
  }
  const frond = night ? '#2f6b3a' : '#3f8f4e';
  for (const x of [40, 125, 196]) { // palms
    for (let k = 0; k < 28; k++) px.r(x + Math.round(Math.sin(k / 9) * 2), 61 - k, 2, 1, '#6b4f3a');
    px.sprite(FRONDS, { g: frond, n: '#8a6a3f' }, x - 6, 31);
  }
  // sari-sari store
  px.r(92, 47, 24, 14, '#7a5c48').r(95, 50, 18, 7, night ? '#f2c14e@0.85' : '#a9c1d9');
  for (let i = 0; i < 8; i++) px.r(92 + i * 3, 44, 3, 3, i % 2 ? '#e6edf3' : P.red);
  [[96, '#3fb950'], [99, '#d64550'], [102, '#3178c6'], [105, '#f0a04b'], [108, '#e6edf3'], [111, '#3fb950']].forEach(([x, c]) => px.r(x, 54, 2, 3, c));
  px.r(95, 39, 20, 5, '#e6edf3');
  shop.text('SARI-SARI', 95 * U + (80 - textWidth('SARI-SARI')) / 2, 39 * U + 6, P.red);
  // road sign
  px.r(172, 40, 1, 21, pole).r(162, 31, 21, 9, '#e6edf3').r(163, 32, 19, 7, '#1f7a3e');
  sign.text('ILOILO', (163 * U + (76 - textWidth('ILOILO', 2)) / 2) / 2, (32 * U + 7) / 2, '#e6edf3');
  return glow + px.svg() + shop.svg() + sign.svg();
}

function wheel(px, cx, cy, frameA, frameB) {
  for (let dy = -7; dy < 7; dy++) { const hw = Math.floor(Math.sqrt(49 - (dy + 0.5) ** 2)); px.r(cx - hw, cy + dy, hw * 2, 1, '#15181e'); }
  for (let dy = -4; dy < 4; dy++) { const hw = Math.floor(Math.sqrt(16 - (dy + 0.5) ** 2)) || 1; px.r(cx - hw, cy + dy, hw * 2, 1, '#9aa3ad'); }
  px.r(cx - 1, cy - 1, 2, 2, '#5b6472');
  for (const [dx, dy] of [[-1, -3], [-1, 2], [-3, -1], [2, -1]]) frameA.r(cx + dx, cy + dy, 1, 1, '#3a414e');
  for (const [dx, dy] of [[-3, -3], [2, -3], [-3, 2], [2, 2]]) frameB.r(cx + dx, cy + dy, 1, 1, '#3a414e');
}

function jeepney(name, languages, night) {
  const px = new Px(U), lightsA = new Px(U), lightsB = new Px(U), wa = new Px(U), wb = new Px(U), tailA = new Px(U), tailB = new Px(U), eyes = new Px(U);
  const chrome = '#c9d1d9', chromeD = '#8b949e', chromeL = '#eef2f6', red = P.red, yellow = P.gold, glass = '#1d2a44', glassL = '#3a5585', person = '#0f1729';

  // roof and route sign
  px.r(33, 37, 108, 1, chromeL).r(32, 38, 110, 2, chromeD);
  px.r(39, 25, 98, 13, chromeD).r(40, 26, 96, 11, '#f4e9c8');
  const label = trunc(String(name).toUpperCase(), 15);
  px.text(label, 40 + Math.floor((96 - textWidth(label)) / 2), 28, '#9b2226');

  // cabin
  px.r(34, 40, 106, 2, chrome).r(34, 42, 106, 10, red);
  for (let i = 0; i < 6; i++) {
    const wx = 37 + i * 17;
    px.r(wx, 43, 14, 8, glass).r(wx + 1, 44, 1, 5, glassL);
    if ([1, 3, 4].includes(i)) px.r(wx + 5, 45, 4, 4, person).r(wx + 3, 49, 8, 2, person);
  }
  for (let x = 37; x < 138; x += 4) ((x / 4) % 2 ? lightsA : lightsB).r(x, 41, 1, 1, yellow);
  px.r(34, 52, 106, 2, yellow);
  px.r(35, 53, 104, 20, chromeD).r(36, 54, 102, 18, '#06090f');
  px.r(34, 73, 106, 5, red);
  const langs = languages.slice(0, 7);
  if (langs.length) {
    const seg = Math.floor(100 / langs.length);
    langs.forEach((l, i) => px.r(36 + i * seg, 74, seg - 1, 2, langColor(l.name, l.color)));
  }
  px.r(34, 78, 108, 2, chromeD);
  px.r(30, 70, 4, 10, chrome).r(31, 63, 2, 4, '#ff4d4d').r(27, 79, 4, 1, '#5b6472');

  // driver cab, hood and grille
  px.r(139, 40, 20, 2, chromeD).r(139, 42, 1, 36, chromeD).r(140, 42, 18, 36, red);
  px.r(142, 44, 13, 10, glass).r(143, 45, 1, 6, glassL).r(147, 47, 4, 4, person).r(151, 51, 3, 1, '#5b6472');
  px.r(157, 47, 2, 3, chromeD);
  px.r(158, 56, 18, 22, chrome).r(158, 55, 17, 1, chromeL).r(158, 64, 18, 2, yellow);
  px.r(176, 57, 3, 19, chromeD);
  for (let y = 59; y < 75; y += 2) px.r(177, y, 1, 1, '#3a414e');
  px.r(176, 61, 3, 3, '#ffe9a6').r(168, 76, 13, 3, chromeL);
  px.sprite(HORSE, { c: chromeL }, 162, 49);

  // wheel wells and wheels
  const wheels = new Px(U);
  for (const cx of [52, 156]) { px.r(cx - 8, 73, 16, 7, '#0b0f17'); wheel(wheels, cx, 81, wa, wb); }

  // the cat rides up front
  px.sprite(CAT, CAT_PAL, 141, 31);
  eyes.r(152, 34, 1, 1, CAT_PAL.o).r(154, 34, 1, 1, CAT_PAL.o);
  tailA.sprite(TAIL_UP, CAT_PAL, 138, 32);
  tailB.sprite(TAIL_DOWN, CAT_PAL, 138, 32);

  const beam = new Px(U);
  if (night) for (let i = 0; i < 32; i++) beam.r(179 + i, Math.round(61 - i * 0.35), 1, 3 + Math.round(i * 0.7), '#ffe9a6@0.10');

  return {
    body: px.svg() + lightsA.svg('class="la"') + lightsB.svg('class="lb"') + eyes.svg('class="blink"') + tailA.svg('class="ta"') + tailB.svg('class="tb"'),
    wheels: wheels.svg() + wa.svg('class="wa"') + wb.svg('class="wbb"'),
    beam: beam.svg('class="beam"'),
  };
}

export function scene(d) {
  const { weather: w, clock, commits, languages, displayName, city } = d;
  const night = !w.isDay;
  const kind = SKY[w.kind] ? w.kind : 'clear';
  const cols = SKY[kind][night ? 'n' : 'd'];
  const dim = kind === 'rain' || kind === 'storm';

  // ---- sky ----
  const sk = new Px(U);
  sky(sk, cols);
  const dt = dither(cols);
  let skyFx = '';
  if (night && !dim) {
    const rand = rng('stars');
    const groups = [new Px(U), new Px(U), new Px(U)];
    for (let i = 0; i < 34; i++) {
      const g = groups[i % 3], x = Math.floor(rand() * GW), y = 2 + Math.floor(rand() * 34);
      if (rand() < 0.22) g.r(x, y - 1, 1, 3, '#cfd8ff').r(x - 1, y, 3, 1, '#cfd8ff');
      else g.r(x, y, 1, 1, rand() < 0.5 ? '#ffffff' : '#9fb0e6');
    }
    skyFx += groups.map((g, i) => g.svg(`class="tw" style="animation-delay:${(i * 0.85).toFixed(2)}s"`)).join('');
  }
  if (!dim) {
    const orb = new Px(U);
    if (night) {
      skyFx += `<circle cx="${174 * U}" cy="${18 * U}" r="40" fill="#f4ecc8" opacity=".08"/>`;
      orb.sprite(DISC, { m: '#f4ecc8', c: '#d8cc9e' }, 170, 14);
    } else {
      orb.r(169, 17, 1, 2, P.gold).r(178, 17, 1, 2, P.gold).r(173, 13, 2, 1, P.gold).r(173, 22, 2, 1, P.gold);
      orb.sprite(DISC, { m: '#ffd75e', c: '#ffd75e' }, 170, 14);
    }
    skyFx += orb.svg();
  }
  if (kind !== 'clear') {
    const cloud = night ? (dim ? '#2b3350' : '#3a4466') : (dim ? '#8892a4' : '#eef3f8');
    const shade = night ? (dim ? '#20263d' : '#2b3350') : (dim ? '#6c7689' : '#c9d6e4');
    const a = new Px(U), b = new Px(U);
    const spots = dim ? [[6, 6], [50, 3], [96, 7], [140, 2], [176, 9]] : [[12, 8], [92, 4], [150, 12]];
    spots.forEach(([x, y], i) => (i % 2 ? b : a).sprite(CLOUD, { c: cloud, h: shade }, x, y));
    skyFx += a.svg('class="drift"') + b.svg('class="drift2"');
  }

  // ---- HUD: weather and local time ----
  const hud = new Px(2), hudShadow = new Px(2);
  const wx = `${String(city).toUpperCase()} ${Math.round(w.temp)}°C ${w.label.toUpperCase()}`;
  hudShadow.text(wx, 7, 7, '#000000@0.55');
  hud.text(wx, 6, 6, '#e6edf3');
  const hh = String(clock.h).padStart(2, '0'), mm = String(clock.m).padStart(2, '0');
  const clockW = textWidth('00:00', 3), clockX = (W - 14 - clockW) / 3;
  const ck = new Px(3), colon = new Px(3), ckShadow = new Px(3);
  ckShadow.text(`${hh} ${mm}`, clockX + 0.34, 4.34, '#000000@0.55');
  ck.text(hh, clockX, 4, P.greenHi);
  colon.text(':', clockX + 12, 4, P.greenHi);
  ck.text(mm, clockX + 18, 4, P.greenHi);

  // ---- road ----
  const road = new Px(U);
  road.r(0, 64, GW, 26, night ? '#1f232b' : '#3b414c').r(0, 64, GW, 1, '#59606e').r(0, 65, GW, 1, night ? '#2a2f39' : '#4a515d');
  const dash = new Px(U);
  for (let i = 0; i < 10; i++) dash.r(i * 21, 88, 10, 1, '#d8dee6@0.7');
  const shadow = new Px(U).r(30, 85, 152, 2, '#000000@0.35');

  // ---- jeepney + route board ----
  const j = jeepney(displayName, languages, night);
  const lines = [{ t: '$ git log --oneline -3', soft: true }];
  if (commits.length) commits.slice(0, 3).forEach((c) => lines.push({ oid: c.oid, t: trunc(c.msg, 58 - String(c.oid).length - 1) }));
  else lines.push({ t: '-- no recent public commits', soft: true });
  const cycle = 14, TX = 152, TY = 232, LH = 14;
  let termCss = '', term = '';
  lines.forEach((ln, i) => {
    const len = (ln.oid ? ln.oid.length + 1 : 0) + ln.t.length;
    const start = 0.8 + i * 1.6, dur = Math.max(0.5, len * 0.035);
    const ps = ((start / cycle) * 100).toFixed(2), pe = (((start + dur) / cycle) * 100).toFixed(2);
    termCss += `@keyframes ty${i}{0%,${ps}%{clip-path:inset(0 100% 0 0);animation-timing-function:steps(${len},end)}${pe}%,93%{clip-path:inset(0 0 0 0)}95%,100%{clip-path:inset(0 100% 0 0)}}.ty${i}{animation:ty${i} ${cycle}s linear infinite}`;
    const body = ln.oid
      ? `<tspan fill="${P.gold}" font-weight="700">${esc(ln.oid)}</tspan> <tspan fill="${P.greenHi}">${esc(ln.t)}</tspan>`
      : `<tspan fill="${P.soft}">${esc(ln.t)}</tspan>`;
    term += `<text class="ty${i}" x="${TX}" y="${TY + i * LH}" font-family="${MONO}" font-size="11">${body}</text>`;
  });

  // ---- exhaust ----
  const puffs = [0, 0.7, 1.4].map((dl) => `<rect class="puff" x="${26 * U}" y="${77 * U}" width="8" height="8" fill="#8b949e" style="animation-delay:${dl}s"/>`).join('');

  // ---- weather overlay ----
  let rain = '', flash = '';
  if (dim) {
    const rand = rng('rain'), n = kind === 'storm' ? 60 : 40;
    for (let i = 0; i < n; i++) {
      const x = Math.floor(rand() * (W + 40) / U) * U;
      rain += `<rect class="drop" x="${x}" y="-16" width="2" height="10" style="animation-duration:${(0.55 + rand() * 0.35).toFixed(2)}s;animation-delay:${(-rand() * 1.2).toFixed(2)}s"/>`;
    }
    rain = `<g fill="#9fb7d9" opacity=".55">${rain}</g>`;
  }
  if (kind === 'storm') {
    flash = `<g class="flash"><rect width="${W}" height="${H}" fill="#fff8dc" opacity=".55"/>${new Px(4).sprite(BOLT, { y: P.gold }, 16, 4, { scale: 2 }).svg()}</g>`;
  }

  const css = `${TWINKLE_CSS}
${scrollCss('far', W, 70, U)}${scrollCss('near', W, 22, U)}${scrollCss('dash', W, 7, U)}
.wb{animation:wb 6s steps(1) infinite}@keyframes wb{60%{opacity:0}}
.drift{animation:drift 16s steps(10) infinite alternate}.drift2{animation:drift 12s steps(8) infinite alternate-reverse}@keyframes drift{from{transform:translateX(-16px)}to{transform:translateX(16px)}}
.bounce{animation:bounce .5s steps(1) infinite}@keyframes bounce{50%{transform:translateY(-4px)}}
.wa{animation:wa .3s steps(1) infinite}@keyframes wa{50%{opacity:0}}.wbb{opacity:0;animation:wbx .3s steps(1) infinite}@keyframes wbx{50%{opacity:1}}
.la{animation:tw 1s steps(1) infinite}.lb{animation:tw 1s steps(1) infinite .5s}
.ta{animation:tail 2.4s steps(1) infinite}.tb{opacity:0;animation:tailb 2.4s steps(1) infinite}@keyframes tail{60%{opacity:0}}@keyframes tailb{60%{opacity:1}}
.blink{opacity:0;animation:blink 5s steps(1) infinite}@keyframes blink{94%{opacity:1}97%{opacity:0}}
.colon{animation:col 1s steps(1) infinite}@keyframes col{50%{opacity:0}}
.beam{animation:beam 3s steps(3) infinite alternate}@keyframes beam{to{opacity:.7}}
.puff{opacity:0;animation:puff 2.1s steps(7) infinite}@keyframes puff{0%{opacity:.55;transform:translate(0,0)}100%{opacity:0;transform:translate(-64px,-20px)}}
.drop{animation:fall .8s linear infinite}@keyframes fall{from{transform:translate(0,0)}to{transform:translate(-36px,${H + 30}px)}}
.flash{opacity:0;animation:flash 8s steps(1) infinite}@keyframes flash{89%{opacity:.8}90%{opacity:0}92%{opacity:.55}94%{opacity:0}}
@media (prefers-reduced-motion: reduce){.drop,.puff,.wbb,.tb,.blink{display:none}}
${termCss}`;

  const n = NOTCH;
  const clip = `M${n} 0H${W - n}V${n}H${W}V${H - n}H${W - n}V${H}H${n}V${H - n}H0V${n}H${n}Z`;
  const defs = dt.defs + `<clipPath id="frame"><path d="${clip}"/></clipPath>` +
    `<g id="farT">${far(night)}</g><g id="nearT">${near(night)}</g><g id="dashT">${dash.svg()}</g>`;
  const tile = (id, cls) => `<g class="${cls}"><use href="#${id}"/><use href="#${id}" x="${W}"/></g>`;

  const aria = `A pixel-art ${night ? 'night' : 'daytime'} scene: a jeepney with ${displayName} on its roof sign drives through ${city} past palm trees, streetlights, a sari-sari store and a twin-towered church. The sky shows ${w.label} weather, a clock shows the local time, the route board types out recent commits, and a cat rides on the roof.`;
  return svgOpen(W, H, aria, css, defs) +
    `<g clip-path="url(#frame)">` +
    sk.svg() + dt.rows + skyFx +
    tile('farT', 'far') + tile('nearT', 'near') +
    road.svg() + tile('dashT', 'dash') + shadow.svg() +
    j.beam + puffs +
    `<g class="bounce">${j.body}${term}</g>` + j.wheels +
    rain + flash +
    hudShadow.svg() + hud.svg() + ckShadow.svg() + ck.svg() + colon.svg('class="colon"') +
    `</g>` +
    `<path d="${clip}" fill="none" stroke="${P.edge}" stroke-width="4"/>` +
    `</svg>`;
}

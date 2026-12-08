// Hero: a cozy room in pixel art. The window shows live Iloilo weather and time of day,
// the MacBook types out recent commits, a cat naps on the sill, and the shelf has one book per language.
import { esc, trunc, rng, P, MONO, langColor, svgOpen, mix } from './util.mjs';
import { Px, textWidth, TWINKLE_CSS } from './pixel.mjs';

const W = 840, H = 360, U = 4; // the scene grid is 210 x 90 units of 4px
const NOTCH = 8;

// sky bands, top to bottom: n = night, d = day
const SKY = {
  clear: { n: ['#0b1026', '#111a3a', '#1a2652', '#26336a'], d: ['#3f7fd0', '#5b97de', '#7fb2ea', '#a9cdf3'] },
  cloudy: { n: ['#10142a', '#171e3a', '#20294d', '#2a3560'], d: ['#6f8fb5', '#86a3c4', '#9fb8d2', '#bccfe0'] },
  rain: { n: ['#0b0f1f', '#11172d', '#182040', '#202a50'], d: ['#5a6b85', '#6c7d96', '#8090a7', '#97a6b9'] },
  storm: { n: ['#090b17', '#0e1224', '#141a33', '#1b2342'], d: ['#4a5670', '#5a667f', '#6c7890', '#808ca2'] },
};
const BANDS = [0, 16, 32, 46, 64];

// the window, in grid units: glass rect, outer frame and sill
const GL = { x: 15, y: 13, w: 62, h: 40 };
const SKYLINE_DX = -98, SKYLINE_DY = -9; // moves the far skyline (church at x 118, base 62) into the glass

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
const PLANT = ['..g.g..', '.gg.gg.', 'g.ggg.g', '..ggg..', '.ppppp.', '.ppppp.', '..ppp..'];
const CACTUS = ['.g.', 'ggg', '.g.', 'ppp', '.p.'];

function sky(px, cols) {
  BANDS.slice(0, -1).forEach((y, i) => px.r(0, y, W / U, BANDS[i + 1] - y, cols[i]));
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

/** The Iloilo skyline with the twin-towered church, a nod to Molo. Seen through the window. */
function far(night) {
  const px = new Px(U), blink = new Px(U), rand = rng('far');
  const base = 62, GW = W / U;
  const shades = night ? ['#151c31', '#1a223d', '#1f2846'] : ['#5d6f93', '#6a7ca0', '#7688aa'];
  const lit = night ? '#f2c14e' : '#c9d6ea', unlit = night ? '#0e1324' : '#4e5f80';
  const CH = 118, CW = 24;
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

/** Everything seen through the glass: sky, sun or moon, stars, clouds, skyline, rain and lightning. */
function windowView(kind, night, dim) {
  const cols = SKY[kind][night ? 'n' : 'd'];
  const sk = new Px(U);
  sky(sk, cols);
  const dt = dither(cols);
  let fx = '';
  if (night && !dim) {
    const rand = rng('stars');
    const groups = [new Px(U), new Px(U), new Px(U)];
    for (let i = 0; i < 16; i++) {
      const g = groups[i % 3], x = GL.x + 1 + Math.floor(rand() * (GL.w - 2)), y = GL.y + 1 + Math.floor(rand() * 20);
      if (rand() < 0.22) g.r(x, y - 1, 1, 3, '#cfd8ff').r(x - 1, y, 3, 1, '#cfd8ff');
      else g.r(x, y, 1, 1, rand() < 0.5 ? '#ffffff' : '#9fb0e6');
    }
    fx += groups.map((g, i) => g.svg(`class="tw" style="animation-delay:${(i * 0.85).toFixed(2)}s"`)).join('');
  }
  if (!dim) {
    const orb = new Px(U), ox = 63, oy = 16;
    if (night) {
      fx += `<circle cx="${(ox + 4) * U}" cy="${(oy + 4) * U}" r="36" fill="#f4ecc8" opacity=".08"/>`;
      orb.sprite(DISC, { m: '#f4ecc8', c: '#d8cc9e' }, ox, oy);
    } else {
      orb.r(ox - 1, oy + 3, 1, 2, P.gold).r(ox + 8, oy + 3, 1, 2, P.gold).r(ox + 3, oy - 1, 2, 1, P.gold).r(ox + 3, oy + 8, 2, 1, P.gold);
      orb.sprite(DISC, { m: '#ffd75e', c: '#ffd75e' }, ox, oy);
    }
    fx += orb.svg();
  }
  if (kind !== 'clear') {
    const cloud = night ? (dim ? '#2b3350' : '#3a4466') : (dim ? '#8892a4' : '#eef3f8');
    const shade = night ? (dim ? '#20263d' : '#2b3350') : (dim ? '#6c7689' : '#c9d6e4');
    const a = new Px(U), b = new Px(U);
    const spots = dim ? [[10, 12], [32, 10], [54, 14], [70, 11]] : [[18, 15], [48, 12]];
    spots.forEach(([x, y], i) => (i % 2 ? b : a).sprite(CLOUD, { c: cloud, h: shade }, x, y));
    fx += a.svg('class="drift"') + b.svg('class="drift2"');
  }
  const skyline = `<g transform="translate(${SKYLINE_DX * U} ${SKYLINE_DY * U})">${far(night)}</g>`;

  let rain = '', flash = '';
  if (dim) {
    const rand = rng('rain'), n = kind === 'storm' ? 26 : 18;
    for (let i = 0; i < n; i++) {
      const x = (GL.x + Math.floor(rand() * (GL.w + 10))) * U;
      rain += `<rect class="drop" x="${x}" y="${(GL.y - 4) * U}" width="2" height="8" style="animation-duration:${(0.55 + rand() * 0.35).toFixed(2)}s;animation-delay:${(-rand() * 1.2).toFixed(2)}s"/>`;
    }
    rain = `<g fill="#9fb7d9" opacity=".6">${rain}</g>`;
  }
  if (kind === 'storm') {
    flash = `<g class="flash"><rect x="${GL.x * U}" y="${GL.y * U}" width="${GL.w * U}" height="${GL.h * U}" fill="#fff8dc" opacity=".55"/>${new Px(4).sprite(BOLT, { y: P.gold }, 24, 15, { scale: 2 }).svg()}</g>`;
  }

  // a faint glare on the glass
  const glare = new Px(U);
  for (let i = 0; i < 10; i++) glare.r(GL.x + 4 + i, GL.y + 14 - i, 1, 1, '#ffffff@0.10').r(GL.x + 8 + i, GL.y + 16 - i, 1, 1, '#ffffff@0.06');

  return {
    defs: dt.defs + `<clipPath id="glass"><rect x="${GL.x * U}" y="${GL.y * U}" width="${GL.w * U}" height="${GL.h * U}"/></clipPath>`,
    svg: `<g clip-path="url(#glass)">${sk.svg()}${dt.rows}${fx}${skyline}${rain}${flash}${glare.svg()}</g>`,
  };
}

/** Wall, window frame, sill, desk, lamp, shelf and the name plaque. */
function room(night, name, languages) {
  const t = (c) => (night ? mix(c, '#141026', 0.55) : c);
  const px = new Px(U), sign = new Px(2), lightsA = new Px(U), lightsB = new Px(U);
  const wall = t('#e9d6b4'), stripe = t('#e2cca6');
  const wood = t('#9a6a42'), woodL = t('#b98858'), woodD = t('#6e4a2e');
  const frame = t('#f1ece2'), frameD = t('#c9c0b0');

  // wallpaper
  px.r(0, 0, W / U, 66, wall);
  for (let x = 2; x < W / U; x += 8) px.r(x, 0, 2, 66, stripe);

  // window frame and sill
  px.r(GL.x - 3, GL.y - 3, GL.w + 6, GL.h + 4, frameD).r(GL.x - 2, GL.y - 2, GL.w + 4, GL.h + 2, frame);
  px.r(GL.x - 6, GL.y + GL.h, GL.w + 12, 2, frame).r(GL.x - 6, GL.y + GL.h + 2, GL.w + 12, 1, frameD);
  px.r(GL.x - 4, GL.y + GL.h + 3, GL.w + 8, 1, '#000000@0.12');
  const mullions = new Px(U);
  mullions.r(GL.x + GL.w / 2 - 1, GL.y, 2, GL.h, frame).r(GL.x, GL.y + 19, GL.w, 2, frame);

  // potted plant on the sill
  const deco = new Px(U);
  deco.sprite(PLANT, { g: t('#3f8f4e'), p: t('#c0603a') }, GL.x + 1, GL.y + GL.h - 7);

  // desk
  const desk = new Px(U);
  desk.r(0, 66, W / U, 1, woodL).r(0, 67, W / U, 3, wood).r(0, 70, W / U, 20, woodD);
  desk.r(8, 74, 44, 1, t('#5a3c25')).r(8, 74, 1, 12, t('#5a3c25')).r(51, 74, 1, 12, t('#5a3c25')).r(8, 85, 44, 1, t('#5a3c25'));
  desk.r(28, 79, 4, 1, t('#d9b77a'));

  // desk lamp
  const lampC = t('#2f5d50'), lampD = t('#24483e');
  desk.r(84, 64, 9, 2, lampD).r(88, 48, 1, 16, lampC).r(85, 42, 9, 1, lampC).r(84, 43, 11, 4, lampC).r(84, 47, 11, 1, lampD);
  desk.r(87, 48, 5, 1, night ? '#ffe9a6' : t('#f4ead0'));

  // shelf with one book per language, a cactus at the end
  const SX = 184;
  desk.r(SX, 34, 24, 2, woodL).r(SX, 36, 24, 1, woodD).r(SX + 2, 37, 1, 3, woodD).r(SX + 20, 37, 1, 3, woodD);
  const rand = rng('books');
  let bx = SX + 1;
  languages.slice(0, 7).forEach((l) => {
    const h = 8 + Math.floor(rand() * 4), c = t(langColor(l.name, l.color));
    desk.r(bx, 34 - h, 2, h, c).r(bx, 34 - h + 2, 2, 1, t('#ffffff') + '@0.5');
    bx += 3;
  });
  deco.sprite(CACTUS, { g: t('#4c9a5a'), p: t('#c0603a') }, Math.max(bx + 1, SX + 19), 29);

  // name plaque above the laptop
  const label = trunc(String(name).toUpperCase(), 15);
  const tw = textWidth(label) * 2 / U; // in grid units
  const PW = Math.ceil(tw) + 8, PX = Math.round(139 - PW / 2);
  px.r(PX, 9, PW, 10, t('#5a3c25')).r(PX + 1, 10, PW - 2, 8, '#1b1f27');
  sign.text(label, (PX * U + (PW * U - textWidth(label) * 2) / 2) / 2, (10 * U + 9) / 2, night ? '#ff8fb1' : '#f4a3a8');

  // fairy lights along the top of the wall
  const bulbs = ['#f2c14e', '#d64550', '#3fb950', '#5b97de'];
  for (let x = 88, i = 0; x < W / U; x++) {
    const y = 3 + Math.round(Math.abs(Math.sin((x - 88) / 10)) * 3);
    px.r(x, y, 1, 1, t('#3a2f2a'));
    if ((x - 88) % 6 === 3) { (i % 2 ? lightsA : lightsB).r(x, y + 1, 1, 2, bulbs[i % 4]); i++; }
  }

  return {
    back: px.svg() + lightsA.svg('class="la"') + lightsB.svg('class="lb"'),
    frame: mullions.svg() + deco.svg(),
    sign: sign.svg(night ? 'class="neon"' : ''),
    desk: desk.svg(),
  };
}

/** A pixel MacBook: aluminium rim, black bezel with a notch, a terminal on screen, deck on the desk. */
function macbook(commits) {
  const px = new Px(U);
  const LX = 100, LY = 22, LW = 78, LH = 41;
  px.r(LX, LY, LW, LH, '#b9c0c8').r(LX + 1, LY + 1, LW - 2, LH - 1, '#15181e');
  px.r(LX + 3, LY + 3, LW - 6, LH - 5, '#0b0f17');
  px.r(LX + LW / 2 - 4, LY + 1, 8, 2, '#15181e').r(LX + LW / 2, LY + 1, 1, 1, '#2a3142');
  // terminal title bar
  px.r(LX + 3, LY + 3, LW - 6, 3, '#1c2232');
  px.r(LX + 5, LY + 4, 1, 1, '#ff5f57').r(LX + 7, LY + 4, 1, 1, '#febc2e').r(LX + 9, LY + 4, 1, 1, '#28c840');
  // hinge and deck
  px.r(LX - 1, LY + LH - 1, LW + 2, 1, '#5b6472');
  px.r(LX - 7, LY + LH, LW + 14, 1, '#eef2f6').r(LX - 7, LY + LH + 1, LW + 14, 2, '#c9d1d9').r(LX - 6, LY + LH + 3, LW + 12, 1, '#8b949e');
  px.r(LX + LW / 2 - 6, LY + LH + 1, 12, 1, '#b9c0c8');

  const lines = [{ t: '$ git log --oneline -3', soft: true }];
  if (commits.length) commits.slice(0, 3).forEach((c) => lines.push({ oid: c.oid, t: trunc(c.msg, 44 - String(c.oid).length - 1) }));
  else lines.push({ t: '-- no recent public commits', soft: true });
  const cycle = 14, TX = (LX + 5) * U, TY = (LY + 7) * U + 12, LHt = 16;
  let css = '', term = '';
  lines.forEach((ln, i) => {
    const len = (ln.oid ? ln.oid.length + 1 : 0) + ln.t.length;
    const start = 0.8 + i * 1.6, dur = Math.max(0.5, len * 0.035);
    const ps = ((start / cycle) * 100).toFixed(2), pe = (((start + dur) / cycle) * 100).toFixed(2);
    css += `@keyframes ty${i}{0%,${ps}%{clip-path:inset(0 100% 0 0);animation-timing-function:steps(${len},end)}${pe}%,93%{clip-path:inset(0 0 0 0)}95%,100%{clip-path:inset(0 100% 0 0)}}.ty${i}{animation:ty${i} ${cycle}s linear infinite}`;
    const body = ln.oid
      ? `<tspan fill="${P.gold}" font-weight="700">${esc(ln.oid)}</tspan> <tspan fill="${P.greenHi}">${esc(ln.t)}</tspan>`
      : `<tspan fill="${P.soft}">${esc(ln.t)}</tspan>`;
    term += `<text class="ty${i}" x="${TX}" y="${TY + i * LHt}" font-family="${MONO}" font-size="10">${body}</text>`;
  });
  const cy = TY + lines.length * LHt;
  term += `<text x="${TX}" y="${cy}" font-family="${MONO}" font-size="10" fill="${P.soft}">$</text><rect class="cursor" x="${TX + 10}" y="${cy - 9}" width="6" height="11" fill="${P.greenHi}"/>`;
  return { svg: px.svg() + term, css };
}

/** Mug of coffee with rising steam. */
function mug(night) {
  const px = new Px(U), c = night ? '#b8b0c8' : '#f1ece2', d = night ? '#8a829c' : '#c9c0b0';
  px.r(188, 58, 7, 8, c).r(188, 58, 7, 1, '#4a2f1f').r(195, 60, 2, 1, c).r(196, 60, 1, 4, c).r(195, 63, 2, 1, c).r(188, 65, 7, 1, d);
  px.r(190, 61, 3, 2, P.red);
  const steam = [0, 0.8, 1.6].map((dl, i) => `<rect class="steam" x="${(189 + i * 2) * U}" y="${55 * U}" width="4" height="4" fill="#ffffff" style="animation-delay:${dl}s"/>`).join('');
  return px.svg() + steam;
}

export function scene(d) {
  const { weather: w, commits, languages, displayName, city } = d;
  const night = !w.isDay;
  const kind = SKY[w.kind] ? w.kind : 'clear';
  const dim = kind === 'rain' || kind === 'storm';

  const view = windowView(kind, night, dim);
  const r = room(night, displayName, languages);
  const mac = macbook(commits);

  // the cat naps on the sill, in front of the glass
  const cat = new Px(U), eyes = new Px(U), tailA = new Px(U), tailB = new Px(U);
  const CX = 56, CY = GL.y + GL.h - 9;
  cat.sprite(CAT, CAT_PAL, CX, CY);
  eyes.r(CX + 11, CY + 3, 1, 1, CAT_PAL.o).r(CX + 13, CY + 3, 1, 1, CAT_PAL.o);
  tailA.sprite(TAIL_UP, CAT_PAL, CX - 3, CY + 1);
  tailB.sprite(TAIL_DOWN, CAT_PAL, CX - 3, CY + 1);
  const catSvg = cat.svg() + eyes.svg('class="blink"') + tailA.svg('class="ta"') + tailB.svg('class="tb"');

  // night lighting: the lamp's pool and the laptop's screen glow
  let glow = '';
  if (night) {
    const cone = new Px(U);
    for (let i = 0; i < 18; i++) { const wd = 6 + Math.round(i * 0.9); cone.r(89.5 - wd / 2, 48 + i, wd, 1, '#ffd77a@0.06'); }
    glow += cone.svg() + `<circle cx="${89 * U}" cy="${46 * U}" r="170" fill="url(#lampGlow)"/>`;
    glow += `<rect x="${96 * U}" y="${66 * U}" width="${86 * U}" height="${4 * U}" fill="#7ee787" opacity=".06"/>`;
  } else {
    // daylight falling in from the window
    const beam = new Px(U);
    for (let i = 0; i < 12; i++) beam.r(GL.x + 10 + i * 2, GL.y + GL.h + 4 + i, GL.w - 20, 1, '#fff6d8@0.10');
    glow += beam.svg();
  }
  const roomFlash = kind === 'storm' ? `<rect class="flash" width="${W}" height="${H}" fill="#fff8dc" opacity=".14"/>` : '';

  // ---- HUD: city, temperature and weather ----
  const hud = new Px(2), hudShadow = new Px(2);
  const wx = `${String(city).toUpperCase()} ${Math.round(w.temp)}°C ${w.label.toUpperCase()}`;
  hudShadow.text(wx, 7, 7, night ? '#000000@0.55' : '#ffffff@0.5');
  hud.text(wx, 6, 6, night ? '#e6edf3' : '#3b2f2a');

  const css = `${TWINKLE_CSS}
.wb{animation:wb 6s steps(1) infinite}@keyframes wb{60%{opacity:0}}
.drift{animation:drift 16s steps(10) infinite alternate}.drift2{animation:drift 12s steps(8) infinite alternate-reverse}@keyframes drift{from{transform:translateX(-16px)}to{transform:translateX(16px)}}
.la{animation:tw 1.4s steps(1) infinite}.lb{animation:tw 1.4s steps(1) infinite .7s}
.ta{animation:tail 2.4s steps(1) infinite}.tb{opacity:0;animation:tailb 2.4s steps(1) infinite}@keyframes tail{60%{opacity:0}}@keyframes tailb{60%{opacity:1}}
.blink{opacity:0;animation:blink 5s steps(1) infinite}@keyframes blink{94%{opacity:1}97%{opacity:0}}
.cursor{animation:cur 1s steps(1) infinite}@keyframes cur{50%{opacity:0}}
.neon{animation:neon 4s steps(1) infinite}@keyframes neon{70%{opacity:1}72%{opacity:.4}74%{opacity:1}}
.steam{opacity:0;animation:steam 2.4s steps(6) infinite}@keyframes steam{0%{opacity:.5;transform:translate(0,0)}100%{opacity:0;transform:translate(4px,-28px)}}
.drop{animation:fall .8s linear infinite}@keyframes fall{from{transform:translate(0,0)}to{transform:translate(-24px,${(GL.h + 8) * U}px)}}
.flash{opacity:0;animation:flash 8s steps(1) infinite}@keyframes flash{89%{opacity:.8}90%{opacity:0}92%{opacity:.55}94%{opacity:0}}
@media (prefers-reduced-motion: reduce){.drop,.steam,.tb,.blink{display:none}}
${mac.css}`;

  const n = NOTCH;
  const clip = `M${n} 0H${W - n}V${n}H${W}V${H - n}H${W - n}V${H}H${n}V${H - n}H0V${n}H${n}Z`;
  const defs = view.defs +
    `<radialGradient id="lampGlow"><stop offset="0" stop-color="#ffd77a" stop-opacity=".22"/><stop offset=".5" stop-color="#ffd77a" stop-opacity=".07"/><stop offset="1" stop-color="#ffd77a" stop-opacity="0"/></radialGradient>` +
    `<clipPath id="frame"><path d="${clip}"/></clipPath>`;

  const aria = `A pixel-art cozy room at ${night ? 'night' : 'daytime'}: a MacBook on a wooden desk types out recent commits, a window looks out on ${city} under ${w.label} weather, a cat naps on the windowsill, a desk lamp and a mug of coffee sit beside the laptop, a shelf holds one book per language, and a plaque on the wall reads ${displayName}.`;
  return svgOpen(W, H, aria, css, defs) +
    `<g clip-path="url(#frame)">` +
    r.back + view.svg + r.frame + catSvg + r.sign +
    r.desk + glow + mac.svg + mug(night) +
    roomFlash + hudShadow.svg() + hud.svg() +
    `</g>` +
    `<path d="${clip}" fill="none" stroke="${P.edge}" stroke-width="4"/>` +
    `</svg>`;
}

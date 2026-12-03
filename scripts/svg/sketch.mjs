// Hand-drawn drawing helpers: wobbly outlines with a faint second pencil pass, sparkles, steam, doodles.
import { rng, P, mix } from './util.mjs';

const PAPER = mix(P.peach, '#ffffff', 0.65);

const f = (n) => Math.round(n * 10) / 10;
const pt = (p) => `${f(p[0])} ${f(p[1])}`;

export class Pen {
  constructor(seed) { this.r = rng(seed); }
  j(a) { return (this.r() - 0.5) * 2 * a; }

  /** Quadratic segment from a to b with a slight sideways bow, so straight lines look drawn. */
  seg(a, b, bow) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const m = this.j(bow);
    return `Q${pt([(a[0] + b[0]) / 2 - (dy / len) * m, (a[1] + b[1]) / 2 + (dx / len) * m])} ${pt(b)}`;
  }

  rectPath(x, y, w, h, r, amp) {
    r = Math.min(r, w / 2, h / 2);
    const c = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const J = (p) => [p[0] + this.j(amp), p[1] + this.j(amp)];
    let d = '', last = null, first = null;
    for (let i = 0; i < 4; i++) {
      const cur = c[i], prev = c[(i + 3) % 4], next = c[(i + 1) % 4];
      const u = (a, b) => { const dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy); return [dx / l, dy / l]; };
      const tp = u(prev, cur), tn = u(next, cur);
      const inP = J([cur[0] + tp[0] * r, cur[1] + tp[1] * r]);
      const outP = J([cur[0] + tn[0] * r, cur[1] + tn[1] * r]);
      if (i === 0) { d += `M${pt(inP)}`; first = inP; } else d += this.seg(last, inP, amp * 1.2);
      d += `Q${pt(J(cur))} ${pt(outP)}`;
      last = outP;
    }
    return d + this.seg(last, first, amp * 1.2) + 'Z';
  }

  ellPath(cx, cy, rx, ry, amp, open) {
    const n = Math.max(8, Math.min(30, Math.round((rx + ry) / 3.5)));
    const a0 = this.r() * 6.28, extra = open ? 2 : 0;
    const pts = [];
    for (let i = 0; i < n + extra; i++) {
      const a = a0 + (i * 6.2832) / n, k = 1 + this.j(amp / Math.max(rx, ry));
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    return smooth(pts, !open);
  }

  polyPath(pts, close, amp) {
    const J = pts.map((p) => [p[0] + this.j(amp), p[1] + this.j(amp)]);
    let d = `M${pt(J[0])}`;
    for (let i = 1; i < J.length; i++) d += this.seg(J[i - 1], J[i], amp);
    if (close) d += this.seg(J[J.length - 1], J[0], amp) + 'Z';
    return d;
  }

  /** Fill + ink outline + a fainter second pencil pass. `gen` makes a fresh wobbly path each call. */
  draw(gen, o = {}) {
    const sw = o.sw ?? 2.4;
    let out = '';
    if (o.fill) out += `<path d="${gen(0)}" fill="${o.fill}"${o.fo ? ` fill-opacity="${o.fo}"` : ''}/>`;
    if (sw > 0) {
      const col = o.stroke ? ` style="stroke:${o.stroke}"` : '';
      out += `<path class="k" d="${gen(1)}" stroke-width="${sw}"${col}/>`;
      if (!o.single) out += `<path class="k s" d="${gen(2)}" stroke-width="${f(sw * 0.5)}"${col}/>`;
    }
    return out;
  }

  rect(x, y, w, h, o = {}) { const a = o.amp ?? 1.1, r = o.r ?? 4; return this.draw(() => this.rectPath(x, y, w, h, r, a), o); }
  ellipse(cx, cy, rx, ry, o = {}) { const a = o.amp ?? 0.9; return this.draw((k) => this.ellPath(cx, cy, rx, ry, a, k > 0), o); }
  poly(pts, o = {}) { const a = o.amp ?? 0.9; return this.draw(() => this.polyPath(pts, o.close !== false, a), o); }
  /** Open hand-drawn stroke through points (stems, mouths, steam). */
  line(pts, o = {}) {
    const a = o.amp ?? 0.8;
    return this.draw((k) => (k === 0 ? '' : smooth(pts.map((p) => [p[0] + this.j(a), p[1] + this.j(a)]), false)), { ...o, fill: null });
  }
  /** Raw path data drawn with ink + a second faint pass shifted slightly. */
  path(d, o = {}) {
    const dx = this.j(1), dy = this.j(1);
    return this.draw((k) => d, { ...o, single: o.single })
      .replace(/(<path class="k s" d="[^"]*")/, `$1 transform="translate(${f(dx)} ${f(dy)})"`);
  }
}

/** Midpoint-quadratic smoothing through jittered points. */
export function smooth(pts, closed) {
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const n = pts.length;
  if (closed) {
    let d = `M${pt(mid(pts[n - 1], pts[0]))}`;
    for (let i = 0; i < n; i++) d += `Q${pt(pts[i])} ${pt(mid(pts[i], pts[(i + 1) % n]))}`;
    return d + 'Z';
  }
  let d = `M${pt(pts[0])}`;
  for (let i = 1; i < n - 1; i++) d += `Q${pt(pts[i])} ${pt(mid(pts[i], pts[i + 1]))}`;
  return d + `L${pt(pts[n - 1])}`;
}

/** Four-point gold sparkle with a thin ink outline, as in the portrait. `delay` offsets its twinkle. */
export function sparkle(x, y, s, delay = 0, extra = '') {
  const k = s * 0.14;
  const d = `M${f(x)} ${f(y - s)}Q${f(x + k)} ${f(y - k)} ${f(x + s)} ${f(y)}Q${f(x + k)} ${f(y + k)} ${f(x)} ${f(y + s)}Q${f(x - k)} ${f(y + k)} ${f(x - s)} ${f(y)}Q${f(x - k)} ${f(y - k)} ${f(x)} ${f(y - s)}Z`;
  return `<g class="sp"${extra} style="animation-delay:${delay}s"><path d="${d}" fill="${P.gold}" stroke="${P.ink}" stroke-width="1" stroke-linejoin="round"/></g>`;
}
export const SPARKLE_CSS = `.sp{transform-box:fill-box;transform-origin:center;animation:tw 3.2s ease-in-out infinite}@keyframes tw{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.72);opacity:.55}}`;

/** A wispy steam swirl rising from (x, y), like the curls beside the laptop in the portrait. */
export function steam(x, y, k = 1, delay = 0, flip = 1) {
  const d = `M${f(x)} ${f(y)}c${f(-7 * flip * k)} ${f(-8 * k)} ${f(8 * flip * k)} ${f(-14 * k)} ${f(1 * flip * k)} ${f(-24 * k)}s${f(-7 * flip * k)} ${f(-12 * k)} ${f(3 * flip * k)} ${f(-22 * k)}`;
  return `<path class="st" d="${d}" fill="none" stroke="${P.soft}" stroke-width="1.6" stroke-linecap="round" style="animation-delay:${delay}s"/>`;
}
export const STEAM_CSS = `.st{opacity:.7;animation:steam 4s ease-in-out infinite}@keyframes steam{0%{opacity:0;transform:translateY(7px)}35%{opacity:.75}100%{opacity:0;transform:translateY(-9px)}}`;

/** Hand-drawn wavy underline. */
export function squiggle(x, y, w, color = P.deep, sw = 3, seed = 'sq') {
  const r = rng(seed), n = Math.max(3, Math.round(w / 22));
  let d = `M${f(x)} ${f(y + (r() - 0.5) * 2)}`;
  const step = w / n;
  for (let i = 0; i < n; i++) d += `q${f(step / 2)} ${f(i % 2 ? 4.5 : -4.5 + (r() - 0.5))} ${f(step)} ${f((r() - 0.5) * 1.6)}`;
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/>`;
}

// ---------- doodle marks for project cards ----------
export const DOODLES = ['sun', 'flower', 'star', 'cloud', 'moon', 'sprout', 'heart', 'mug'];

export function doodle(kind, cx, cy, s, color, seed) {
  const p = new Pen(seed);
  const o = { fill: color, sw: 2.2 };
  switch (kind) {
    case 'sun': {
      let rays = '';
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4, r1 = s * 0.5, r2 = s * 0.78;
        rays += p.line([[cx + Math.cos(a) * r1, cy + Math.sin(a) * r1], [cx + Math.cos(a) * r2, cy + Math.sin(a) * r2]], { sw: 2.2, single: true });
      }
      return rays + p.ellipse(cx, cy, s * 0.36, s * 0.36, o);
    }
    case 'flower': {
      let out = '';
      for (let i = 0; i < 5; i++) {
        const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        out += p.ellipse(cx + Math.cos(a) * s * 0.36, cy + Math.sin(a) * s * 0.36, s * 0.24, s * 0.24, o);
      }
      return out + p.ellipse(cx, cy, s * 0.17, s * 0.17, { fill: P.gold, sw: 2 });
    }
    case 'star': {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? s * 0.24 : s * 0.62;
        pts.push([cx + Math.cos(a) * r, cy + 2 + Math.sin(a) * r]);
      }
      return p.poly(pts, { ...o, amp: 0.7 });
    }
    case 'cloud':
      return p.ellipse(cx - s * 0.3, cy + s * 0.1, s * 0.3, s * 0.27, o) + p.ellipse(cx + s * 0.32, cy + s * 0.12, s * 0.28, s * 0.25, o) +
        p.ellipse(cx, cy - s * 0.1, s * 0.34, s * 0.36, o) + p.rect(cx - s * 0.5, cy + s * 0.16, s * 1.0, s * 0.24, { fill: color, sw: 0, r: 6 }) +
        p.line([[cx - s * 0.52, cy + s * 0.4], [cx + s * 0.56, cy + s * 0.4]], { sw: 2.2, single: true });
    case 'moon': {
      const r = s * 0.5;
      const h = r * 0.93, d = `M${f(cx + r * 0.3)} ${f(cy - h)}A${f(r)} ${f(r)} 0 1 0 ${f(cx + r * 0.3)} ${f(cy + h)}A${f(r * 1.3)} ${f(r * 1.3)} 0 0 1 ${f(cx + r * 0.3)} ${f(cy - h)}Z`;
      return p.path(d, { ...o }) ;
    }
    case 'sprout':
      return p.line([[cx, cy + s * 0.55], [cx + 1, cy + s * 0.1], [cx - 1, cy - s * 0.25]], { sw: 2.4, single: true }) +
        `<g transform="rotate(-38 ${f(cx)} ${f(cy)})">${p.ellipse(cx - s * 0.3, cy - s * 0.18, s * 0.34, s * 0.17, o)}</g>` +
        `<g transform="rotate(38 ${f(cx)} ${f(cy)})">${p.ellipse(cx + s * 0.3, cy - s * 0.28, s * 0.34, s * 0.17, o)}</g>`;
    case 'heart': {
      const t = s * 0.55;
      const d = `M${f(cx)} ${f(cy + t)}C${f(cx - t * 1.6)} ${f(cy - t * 0.1)} ${f(cx - t * 0.9)} ${f(cy - t * 1.2)} ${f(cx)} ${f(cy - t * 0.45)}C${f(cx + t * 0.9)} ${f(cy - t * 1.2)} ${f(cx + t * 1.6)} ${f(cy - t * 0.1)} ${f(cx)} ${f(cy + t)}Z`;
      return p.path(d, { ...o });
    }
    // ----- one per featured project (mapped in config.json "doodles") -----
    case 'clipboard': { // mouStache: a clipboard with a moustache on the page
      const u = s / 50, my = cy - 6 * u;
      const X = (dx) => f(cx + dx * u), Y = (dy) => f(my + dy * u);
      const tache = `M${X(0)} ${Y(-1)}C${X(-4)} ${Y(-5)} ${X(-10)} ${Y(-5)} ${X(-13)} ${Y(-1)}C${X(-15)} ${Y(2)} ${X(-18)} ${Y(1)} ${X(-18)} ${Y(-3)}` +
        `C${X(-17)} ${Y(5)} ${X(-8)} ${Y(6)} ${X(0)} ${Y(2)}C${X(8)} ${Y(6)} ${X(17)} ${Y(5)} ${X(18)} ${Y(-3)}` +
        `C${X(18)} ${Y(1)} ${X(15)} ${Y(2)} ${X(13)} ${Y(-1)}C${X(10)} ${Y(-5)} ${X(4)} ${Y(-5)} ${X(0)} ${Y(-1)}Z`;
      return p.rect(cx - 0.5 * s, cy - 0.56 * s, s, 1.2 * s, { ...o, r: 5 }) +
        p.rect(cx - 0.38 * s, cy - 0.4 * s, 0.76 * s, 0.96 * s, { fill: PAPER, sw: 1.6, r: 2, single: true }) +
        p.rect(cx - 0.2 * s, cy - 0.66 * s, 0.4 * s, 0.2 * s, { fill: P.gray, sw: 2, r: 3 }) +
        p.path(tache, { fill: P.ink, sw: 1, single: true }) +
        [8, 15, 22].map((dy, i) => p.line([[cx - 12 * u, cy + dy * u], [cx + (12 - i * 5) * u, cy + dy * u]], { sw: 1.6, single: true, stroke: P.soft })).join('');
    }
    case 'cat': { // k-the-pixel-cat: a happy cat face with a few pixel squares on its forehead
      const u = s / 50, X = (dx) => cx + dx * u, Y = (dy) => cy + dy * u;
      const ear = (k) => p.poly([[X(20 * k), Y(-6)], [X(17 * k), Y(-26)], [X(4 * k), Y(-14)]], { ...o, amp: 0.5 }) +
        p.poly([[X(16 * k), Y(-11)], [X(15.5 * k), Y(-20)], [X(9 * k), Y(-14)]], { fill: '#e59a9c', sw: 0 });
      const side = (k) =>
        p.line([[X(13 * k), Y(0)], [X(9 * k), Y(-4)], [X(5 * k), Y(0)]], { sw: 2, single: true }) +
        p.ellipse(X(15 * k), Y(7), 4 * u, 2.5 * u, { fill: '#e59a9c', sw: 0 }) +
        p.line([[X(20 * k), Y(6)], [X(31 * k), Y(4)]], { sw: 1.4, single: true }) +
        p.line([[X(20 * k), Y(10)], [X(30 * k), Y(12)]], { sw: 1.4, single: true });
      const px = [[-5, -14], [-1, -16], [3, -14]].map(([dx, dy]) => `<rect x="${f(X(dx))}" y="${f(Y(dy))}" width="${f(3 * u)}" height="${f(3 * u)}" fill="${P.deep}" fill-opacity=".55"/>`).join('');
      return ear(-1) + ear(1) + p.ellipse(cx, Y(2), 24 * u, 20 * u, o) + px + side(-1) + side(1) +
        p.poly([[X(-2.5), Y(5)], [X(2.5), Y(5)], [X(0), Y(8)]], { fill: P.ink, sw: 1, amp: 0.2, single: true }) +
        p.line([[X(-5), Y(10)], [X(-2.5), Y(12)], [X(0), Y(9.5)], [X(2.5), Y(12)], [X(5), Y(10)]], { sw: 1.6, single: true, amp: 0.3 });
    }
    case 'pills': { // MedMinder: a medicine bottle with a cross label and a capsule
      const u = s / 50, X = (dx) => cx + dx * u, Y = (dy) => cy + dy * u;
      const capsule = `<g transform="rotate(-35 ${f(X(19))} ${f(Y(18))})">` +
        p.rect(X(8), Y(13), 22 * u, 10 * u, { fill: PAPER, sw: 0, r: 5 * u }) +
        p.rect(X(8), Y(13), 11 * u, 10 * u, { fill: P.rose, sw: 0, r: 5 * u }) +
        p.rect(X(8), Y(13), 22 * u, 10 * u, { sw: 2, r: 5 * u, amp: 0.5 }) +
        p.line([[X(19), Y(13.5)], [X(19), Y(22.5)]], { sw: 1.6, single: true }) + `</g>`;
      return p.rect(X(-22), Y(-12), 28 * u, 40 * u, { ...o, r: 5 }) +
        p.rect(X(-24), Y(-22), 32 * u, 11 * u, { fill: P.rose, sw: 2.2, r: 3 }) +
        p.rect(X(-19), Y(-2), 22 * u, 20 * u, { fill: PAPER, sw: 1.6, r: 2, single: true }) +
        p.line([[X(-8), Y(2)], [X(-8), Y(14)]], { sw: 2.6, single: true, stroke: P.deep }) +
        p.line([[X(-14), Y(8)], [X(-2), Y(8)]], { sw: 2.6, single: true, stroke: P.deep }) + capsule;
    }
    case 'chart': { // Basa: a paper clinic chart with a folded corner and a heartbeat line
      const u = s / 50, X = (dx) => cx + dx * u, Y = (dy) => cy + dy * u;
      return p.poly([[X(-22), Y(-28)], [X(12), Y(-28)], [X(22), Y(-18)], [X(22), Y(28)], [X(-22), Y(28)]], { fill: PAPER, sw: 2.2, amp: 0.6 }) +
        p.poly([[X(12), Y(-28)], [X(12), Y(-18)], [X(22), Y(-18)]], { fill: color, sw: 1.6, amp: 0.4, single: true }) +
        p.line([[X(-16), Y(-19)], [X(4), Y(-19)]], { sw: 3.2, single: true, stroke: color }) +
        p.poly([[X(-17), Y(2)], [X(-8), Y(2)], [X(-5), Y(-9)], [X(-1), Y(12)], [X(3), Y(-4)], [X(6), Y(2)], [X(17), Y(2)]],
          { close: false, sw: 2.4, single: true, stroke: P.rose, amp: 0.3 }) +
        p.line([[X(-16), Y(14)], [X(12), Y(14)]], { sw: 1.6, single: true, stroke: P.soft }) +
        p.line([[X(-16), Y(21)], [X(4), Y(21)]], { sw: 1.6, single: true, stroke: P.soft });
    }
    case 'mug':
    default:
      return p.line([[cx + s * 0.34, cy - s * 0.02], [cx + s * 0.62, cy - s * 0.02], [cx + s * 0.62, cy + s * 0.3], [cx + s * 0.32, cy + s * 0.3]], { sw: 2.2, single: true }) +
        p.rect(cx - s * 0.44, cy - s * 0.18, s * 0.8, s * 0.7, { ...o, r: 6 }) +
        p.line([[cx - s * 0.2, cy - s * 0.38], [cx - s * 0.12, cy - s * 0.58], [cx - s * 0.22, cy - s * 0.76]], { sw: 1.6, single: true, stroke: P.soft });
  }
}

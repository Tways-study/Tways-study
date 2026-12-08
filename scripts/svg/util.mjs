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

// ---------- type ----------
export const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif`;
export const MONO = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace`;

export const LANG_COLORS = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', HTML: '#e34c26', CSS: '#563d7c', Python: '#3572A5',
  Java: '#b07219', 'C#': '#178600', 'C++': '#f34b7d', Go: '#00ADD8', Rust: '#dea584', Shell: '#89e051',
  Kotlin: '#A97BFF', Dart: '#00B4AB', PHP: '#4F5D95', Vue: '#41b883', Svelte: '#ff3e00',
};
export const langColor = (name, given) => given || LANG_COLORS[name] || '#8b949e';

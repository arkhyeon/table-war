// 스타일 해석기: styles.css를 읽어 화면 나무(node.js)의 칸마다 값을 정함. 브라우저의 CSS 가운데 이 게임이 쓰는 부분만 지원
// ── 글 쪼개기 ──
export const splitTop = (s, sep) => { // 괄호 밖의 sep로 나눔 (sep=' '이면 빈칸 여럿을 하나로)
  const out = []; let d = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') d++; else if (ch === ')') d--;
    if (d === 0 && (sep === ' ' ? /\s/.test(ch) : ch === sep)) { if (sep !== ' ' || cur) out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim() || sep !== ' ') out.push(cur.trim());
  return out.filter((x) => x !== '');
};
function parseSheet(text) {
  text = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [], frames = {};
  let i = 0, order = 0;
  const block = () => { let d = 1, j = i; for (; j < text.length && d; j++) { if (text[j] === '{') d++; else if (text[j] === '}') d--; } const b = text.slice(i, j - 1); i = j; return b; };
  const run = (src, media) => {
    const [t0, i0] = [text, i]; text = src; i = 0;
    while (i < text.length) {
      const o = text.indexOf('{', i); if (o < 0) break;
      const head = text.slice(i, o).trim(); i = o + 1; const body = block();
      if (head.startsWith('@media')) run(body, [...media, head.slice(6).trim()]);
      else if (head.startsWith('@supports')) run(body, media);
      else if (head.startsWith('@keyframes')) frames[head.slice(10).trim()] = parseFrames(body);
      else if (!head.startsWith('@')) { const decl = parseDecl(body); for (const sel of splitTop(head, ',')) { const c = compile(sel); if (c) rules.push({ sel: c, decl, media, order: order++, spec: c.spec }); } }
    }
    [text, i] = [t0, i0];
  };
  run(text, []);
  return { rules, frames };
}
function parseFrames(body) {
  const out = [];
  for (const m of body.matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const k of m[1].split(',')) { const t = k.trim(); out.push({ at: t === 'from' ? 0 : t === 'to' ? 1 : parseFloat(t) / 100, decl: Object.fromEntries(parseDecl(m[2]).map((d) => [d[0], d[1]])) }); }
  return out.sort((a, b) => a.at - b.at);
}
const SIDES = ['top', 'right', 'bottom', 'left'];
const box4 = (v) => { const p = splitTop(v, ' '); return [p[0], p[1] ?? p[0], p[2] ?? p[0], p[3] ?? p[1] ?? p[0]]; };
// 줄임 속성을 풀어 [이름, 값, 중요] 목록으로
export function expand(k, v, imp = false) {
  const o = (list) => list.map(([a, b]) => [a, b, imp]);
  switch (k) {
    case 'margin': case 'padding': { const b = box4(v); return o(SIDES.map((s, i) => [`${k}-${s}`, b[i]])); }
    case 'inset': { const b = box4(v); return o(SIDES.map((s, i) => [s, b[i]])); }
    case 'border': case 'border-top': case 'border-right': case 'border-bottom': case 'border-left': {
      const ps = splitTop(v, ' '); let w = '0', st = 'none', c = 'currentColor';
      if (v === 'none' || v === '0') { w = '0'; } else for (const p of ps) { if (/^(solid|dashed|dotted|double|none)$/.test(p)) st = p; else if (/^[\d.]/.test(p) || p === 'thin') w = p; else c = p; }
      const ss = k === 'border' ? SIDES : [k.slice(7)];
      return o(ss.flatMap((s) => [[`border-${s}-width`, st === 'none' ? '0' : w], [`border-${s}-style`, st], [`border-${s}-color`, c]]));
    }
    case 'border-color': case 'border-width': case 'border-style': { const b = box4(v); return o(SIDES.map((s, i) => [`border-${s}-${k.slice(7)}`, b[i]])); }
    case 'border-radius': { const b = box4(v.split('/')[0]); return o([['border-top-left-radius', b[0]], ['border-top-right-radius', b[1]], ['border-bottom-right-radius', b[2]], ['border-bottom-left-radius', b[3]]]); }
    case 'background': {
      const cols = [], img = [];
      for (const l of splitTop(v, ',')) { if (/gradient\(/.test(l)) img.push(l.match(/[a-z-]*gradient\((?:[^()]|\([^()]*\))*\)/)?.[0] || l); else cols.push(l.trim() === 'none' ? 'transparent' : l); }
      return o([['background-image', img.join(', ') || 'none'], ['background-color', cols.pop() || 'transparent']]);
    }
    case 'flex': {
      if (v === 'none') return o([['flex-grow', '0'], ['flex-shrink', '0'], ['flex-basis', 'auto']]);
      if (v === 'auto') return o([['flex-grow', '1'], ['flex-shrink', '1'], ['flex-basis', 'auto']]);
      const p = splitTop(v, ' ');
      if (p.length === 1) return o([['flex-grow', p[0]], ['flex-shrink', '1'], ['flex-basis', '0%']]);
      return o([['flex-grow', p[0]], ['flex-shrink', p[1]], ['flex-basis', p[2] ?? '0%']]);
    }
    case 'flex-flow': return o(splitTop(v, ' ').map((p) => [/wrap/.test(p) ? 'flex-wrap' : 'flex-direction', p]));
    case 'gap': { const p = splitTop(v, ' '); return o([['row-gap', p[0]], ['column-gap', p[1] ?? p[0]]]); }
    case 'overflow': { const p = splitTop(v, ' '); return o([['overflow-x', p[0]], ['overflow-y', p[1] ?? p[0]]]); }
    case 'place-items': { const p = splitTop(v, ' '); return o([['align-items', p[0]], ['justify-items', p[1] ?? p[0]]]); }
    case 'grid-column': case 'grid-row': return o([[k, v]]);
    case 'font': return o(['font-size', 'font-weight', 'font-style', 'line-height'].map((x) => [x, v]));
    default: return [[k, v, imp]];
  }
}
export function parseDecl(body) {
  const out = [];
  for (const d of splitTop(body, ';')) {
    const c = d.indexOf(':'); if (c < 0) continue;
    const k = d.slice(0, c).trim().toLowerCase(); let v = d.slice(c + 1).trim(); const imp = /!important$/.test(v);
    if (imp) v = v.replace(/\s*!important$/, '');
    // var()가 든 줄임 속성은 값이 정해진 뒤 풀어야 하지만, 통째로 변수인 경우는 없어 이름만 나누면 충분
    out.push(...expand(k.startsWith('--') ? d.slice(0, c).trim() : k, v, imp));
  }
  return out;
}
// ── 고르개(selector) ──
function compile(sel) {
  sel = sel.trim();
  let pseudoEl = null;
  sel = sel.replace(/::?(before|after|placeholder)$/, (_, p) => { pseudoEl = p; return ''; });
  if (/::/.test(sel)) return null;
  const parts = []; let comb = ' ', i = 0, spec = pseudoEl ? 1 : 0;
  while (i < sel.length) {
    while (/\s/.test(sel[i])) i++;
    if ('>+~'.includes(sel[i])) { comb = sel[i++]; continue; }
    const c = { tag: null, id: null, cls: [], attr: [], ps: [] };
    const st = i;
    while (i < sel.length && !/[\s>+~]/.test(sel[i])) {
      const ch = sel[i];
      if (ch === '*') i++;
      else if (ch === '.' || ch === '#') { const m = /^[\w-]+/.exec(sel.slice(i + 1)); i += 1 + m[0].length; if (ch === '.') { c.cls.push(m[0]); spec += 1000; } else { c.id = m[0]; spec += 1e6; } }
      else if (ch === '[') { const e = sel.indexOf(']', i); const m = /^([\w-]+)\s*(?:([*^$~|]?=)\s*['"]?([^'"]*)['"]?)?$/.exec(sel.slice(i + 1, e)); c.attr.push(m.slice(1)); i = e + 1; spec += 1000; }
      else if (ch === ':') {
        const m = /^[\w-]+/.exec(sel.slice(i + 1)); i += 1 + m[0].length; let arg = null;
        if (sel[i] === '(') { let d = 1, j = i + 1; while (d) { if (sel[j] === '(') d++; else if (sel[j] === ')') d--; j++; } arg = sel.slice(i + 1, j - 1); i = j; }
        const p = { n: m[0], arg };
        if (/^(not|has|is|where)$/.test(p.n)) { p.list = splitTop(arg, ',').map((x) => { const lead = /^[>+~]/.exec(x.trim())?.[0]; const r = compile(lead ? x.trim().slice(1) : x); r.lead = lead || ' '; return r; }); if (p.n !== 'where') spec += Math.max(...p.list.map((x) => x.spec)); }
        else spec += 1000;
        if (/^nth/.test(p.n)) { const a = arg.trim(); const q = a === 'odd' ? [2, 1] : a === 'even' ? [2, 0] : /n/.test(a) ? (() => { const z = /^([+-]?\d*)n\s*([+-]\s*\d+)?/.exec(a); return [z[1] === '' || z[1] === '+' ? 1 : z[1] === '-' ? -1 : +z[1], z[2] ? +z[2].replace(/\s/g, '') : 0]; })() : [0, +a]; p.ab = q; }
        c.ps.push(p);
      } else { const m = /^[\w-]+/.exec(sel.slice(i)); if (!m) return null; c.tag = m[0].toLowerCase(); spec += 1; i += m[0].length; }
    }
    if (i === st) return null;
    parts.push({ c, comb }); comb = ' ';
  }
  if (!parts.length) return pseudoEl ? { parts: [{ c: { tag: null, id: null, cls: [], attr: [], ps: [] }, comb: ' ' }], pseudoEl, spec } : null;
  return { parts, pseudoEl, spec };
}
const cache = new Map();
export const compiled = (s) => { let r = cache.get(s); if (!r) cache.set(s, (r = splitTop(s, ',').map(compile).filter(Boolean))); return r; };
const nth = ([a, b], k) => (a === 0 ? k === b : (k - b) / a >= 0 && (k - b) % a === 0);
function one(c, n) {
  if (c.tag && c.tag !== n.tag) return false;
  if (c.id && c.id !== n.id) return false;
  for (const k of c.cls) if (!n.cls.has(k)) return false;
  for (const [k, op, v] of c.attr) {
    const a = k === 'style' ? n.styleText : k === 'open' ? (n.open ? '' : null) : n.attrs[k];
    if (a == null || a === false) return false;
    if (op === '=' ? String(a) !== v : op === '*=' ? !String(a).includes(v) : op === '^=' ? !String(a).startsWith(v) : false) return false;
  }
  for (const p of c.ps) {
    const el = () => n.parent ? n.parent.els() : [n];
    switch (p.n) {
      case 'hover': if (!n.hover) return false; break;
      case 'active': if (!n.active) return false; break;
      case 'focus': case 'focus-visible': if (!n.focused) return false; break;
      case 'disabled': if (!n.attrs.disabled) return false; break;
      case 'checked': if (!n.attrs.checked) return false; break;
      case 'root': if (n.parent) return false; break;
      case 'first-child': if (el()[0] !== n) return false; break;
      case 'last-child': if (el().at(-1) !== n) return false; break;
      case 'first-of-type': if (el().find((x) => x.tag === n.tag) !== n) return false; break;
      case 'nth-child': if (!nth(p.ab, el().indexOf(n) + 1)) return false; break;
      case 'nth-last-child': if (!nth(p.ab, el().length - el().indexOf(n))) return false; break;
      case 'not': if (p.list.some((s) => matches(s, n))) return false; break;
      case 'is': case 'where': if (!p.list.some((s) => matches(s, n))) return false; break;
      case 'has': if (!p.list.some((s) => has(s, n, n, s.lead === '>'))) return false; break;
      default: return false;
    }
  }
  return true;
}
const has = (s, scope, n, direct) => { for (const c of n.children) { if (!c.tag) continue; if (matches(s, c)) return true; if (!direct && has(s, scope, c)) return true; } return false; };
export function matches(s, n, i = s.parts.length - 1) {
  if (!one(s.parts[i].c, n)) return false;
  if (i === 0) return true;
  const comb = s.parts[i].comb;
  if (comb === '>') return !!n.parent && matches(s, n.parent, i - 1);
  if (comb === ' ') { for (let p = n.parent; p; p = p.parent) if (matches(s, p, i - 1)) return true; return false; }
  const sib = n.parent ? n.parent.els() : [], k = sib.indexOf(n);
  if (comb === '+') return k > 0 && matches(s, sib[k - 1], i - 1);
  for (let j = k - 1; j >= 0; j--) if (matches(s, sib[j], i - 1)) return true;
  return false;
}
// ── 값 ──
const NAMED = { transparent: [0, 0, 0, 0], white: [255, 255, 255, 1], black: [0, 0, 0, 1], red: [255, 0, 0, 1], gray: [128, 128, 128, 1], grey: [128, 128, 128, 1], gold: [255, 215, 0, 1], orange: [255, 165, 0, 1] };
const colCache = new Map();
export function color(v, cur) {
  if (!v) return NAMED.transparent;
  v = v.trim(); if (/^currentcolor$/i.test(v)) return cur || NAMED.white;
  let r = colCache.get(v); if (r) return r;
  if (v.startsWith('color-mix(')) { const [, A, B] = splitTop(v.slice(10, -1), ','), pa = splitTop(A, ' '), a = color(pa[0], cur), b = color(splitTop(B, ' ')[0], cur), t = (parseFloat(pa[1]) || 50) / 100, al = a[3] * t + b[3] * (1 - t) || 1; return [0, 1, 2].map((i) => (a[i] * a[3] * t + b[i] * b[3] * (1 - t)) / al).concat(al); }
  if (v[0] === '#') { let h = v.slice(1); if (h.length < 6) h = [...h].map((x) => x + x).join(''); r = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length > 6 ? parseInt(h.slice(6, 8), 16) / 255 : 1]; }
  else if (/^rgba?\(/.test(v)) { const p = v.match(/[\d.]+%?/g).map((x) => (x.endsWith('%') ? parseFloat(x) / 100 : +x)); r = [p[0], p[1], p[2], p[3] ?? 1]; }
  else if (/^hsla?\(/.test(v)) { const p = v.match(/-?[\d.]+/g).map(Number), S = p[1] / 100, L = p[2] / 100, f = (n) => { const k = (n + p[0] / 30) % 12; return 255 * (L - S * Math.min(L, 1 - L) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; r = [f(0), f(8), f(4), p[3] ?? 1]; }
  else r = NAMED[v.toLowerCase()] || NAMED.white;
  colCache.set(v, r); return r;
}
export const view = { w: 0, h: 0, sat: 0, sar: 0, sab: 0, sal: 0, coarse: false, hover: true, reduce: false };
// 길이: 숫자(px) · 'auto' 등 낱말 · 함수(바탕 길이 → px)
export function len(v, fs) {
  if (v == null || v === '') return undefined;
  v = String(v).trim();
  if (/^(auto|none|normal|max-content|min-content|fit-content)$/.test(v)) return v;
  const toks = v.match(/[a-z-]+\(|-?(?:\d+\.?\d*|\.\d+)(?:[a-z%]+)?|[-+*/(),]|[a-z-]+/gi); if (!toks) return 0;
  let i = 0, pct = false;
  const unit = (t) => {
    const m = /^(-?(?:\d+\.?\d*|\.\d+))([a-z%]*)$/i.exec(t); if (!m) return () => 0;
    const n = +m[1];
    switch (m[2]) { case '%': pct = true; return (b) => (b * n) / 100; case 'em': return () => n * fs; case 'rem': return () => n * 16; case 'vw': return () => (view.w * n) / 100; case 'vh': case 'dvh': case 'svh': return () => (view.h * n) / 100; case 'vmin': return () => (Math.min(view.w, view.h) * n) / 100; default: return () => n; }
  };
  const sum = () => { let a = prod(); while (toks[i] === '+' || toks[i] === '-' || /^-\d/.test(toks[i] || '')) { const t = toks[i]; if (/^-\d/.test(t)) { const x = a, y = prod(); a = (b) => x(b) + y(b); continue; } i++; const x = a, y = prod(); a = t === '+' ? (b) => x(b) + y(b) : (b) => x(b) - y(b); } return a; };
  const prod = () => { let a = atom(); while (toks[i] === '*' || toks[i] === '/') { const t = toks[i++], x = a, y = atom(); a = t === '*' ? (b) => x(b) * y(b) : (b) => x(b) / y(b); } return a; };
  const atom = () => {
    const t = toks[i++];
    if (t === '(' || t === 'calc(') { const a = sum(); i++; return a; }
    if (t === 'env(') { const nm = toks[i++]; let d = null; if (toks[i] === ',') { i++; d = sum(); } i++; const k = { 'safe-area-inset-top': 'sat', 'safe-area-inset-right': 'sar', 'safe-area-inset-bottom': 'sab', 'safe-area-inset-left': 'sal' }[nm]; return () => (k ? view[k] : d ? d(0) : 0); }
    if (/^(min|max|clamp)\($/.test(t)) { const l = [sum()]; while (toks[i] === ',') { i++; l.push(sum()); } i++; return t === 'min(' ? (b) => Math.min(...l.map((f) => f(b))) : t === 'max(' ? (b) => Math.max(...l.map((f) => f(b))) : (b) => Math.max(l[0](b), Math.min(l[1](b), l[2](b))); }
    return unit(t);
  };
  const f = sum();
  return pct ? f : f(0);
}
// ── 화면 조건 ──
function mediaOk(q) {
  return splitTop(q, ',').some((part) => part.split(/\band\b/).every((c) => {
    const m = /\(\s*([\w-]+)\s*:\s*([^)]+)\)/.exec(c); if (!m) return true;
    const [, k, v] = m, n = parseFloat(v);
    switch (k) { case 'max-width': return view.w <= n; case 'min-width': return view.w >= n; case 'max-height': return view.h <= n; case 'min-height': return view.h >= n; case 'pointer': return v.trim() === (view.coarse ? 'coarse' : 'fine'); case 'hover': return (v.trim() === 'none') !== view.hover; case 'prefers-reduced-motion': return view.reduce; case 'orientation': return v.trim() === (view.w > view.h ? 'landscape' : 'portrait'); default: return false; }
  }));
}
export class Sheet {
  constructor(text, ua) { const p = parseSheet(text), u = parseSheet(ua); u.rules.forEach((r) => { r.spec -= 1e9; }); this.all = [...u.rules, ...p.rules]; this.all.forEach((r, i) => { r.id = i; r.order = i; }); this.frames = p.frames; this.resolve(); }
  resolve() { // 화면 크기가 바뀔 때마다: 지금 맞는 규칙만 골라 끝 조각의 이름으로 나눠 둠
    this.by = { cls: new Map(), tag: new Map(), any: [] }; this.sigs = new Map(); this.pseudo = false;
    for (const r of this.all) {
      if (!r.media.every(mediaOk)) continue;
      const c = r.sel.parts.at(-1).c, put = (m, k) => { let l = m.get(k); if (!l) m.set(k, (l = [])); l.push(r); };
      if (c.cls.length) put(this.by.cls, c.cls[0]); else if (c.tag) put(this.by.tag, c.tag); else this.by.any.push(r);
    }
  }
  // 칸에 맞는 규칙들 → { main:[규칙], before, after }
  collect(n) {
    const out = { main: [], before: [], after: [] };
    const go = (l) => { if (l) for (const r of l) if (r.sel.pseudoEl !== 'placeholder' && matches(r.sel, n)) out[r.sel.pseudoEl || 'main'].push(r); };
    go(this.by.any); go(this.by.tag.get(n.tag)); for (const c of n.cls) go(this.by.cls.get(c));
    const by = (a, b) => a.spec - b.spec || a.order - b.order;
    out.main.sort(by); if (out.before.length) out.before.sort(by); if (out.after.length) out.after.sort(by);
    return out;
  }
}

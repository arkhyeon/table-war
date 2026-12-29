// 화면 나무: 브라우저 DOM 대신 쓰는 칸들. 화면 코드가 쓰는 만큼만 DOM과 같은 이름의 기능을 둠
import { fixJosa } from '../game/josa.js';
import { Sheet, matches, compiled, parseDecl, expand, color, len, view, splitTop } from './css.js';

const UA = `
div,p,h1,h2,h3,h4,ul,ol,li,details,summary,table,hr,html,body{display:block}
h1{font-size:2em;font-weight:700;margin:.67em 0}h2{font-size:1.5em;font-weight:700;margin:.83em 0}h3{font-size:1.17em;font-weight:700;margin:1em 0}h4{font-weight:700;margin:1.33em 0}
p{margin:1em 0}ul,ol{margin:1em 0;padding-left:40px}li{list-style:disc}ol>li{list-style:decimal}
b,strong,th{font-weight:700}i,em{font-style:italic}small{font-size:.8333em}
button,input,select,textarea,img,svg,canvas{display:inline-block}
button{text-align:center;cursor:default;letter-spacing:normal;text-shadow:none}
input,select{cursor:text;white-space:nowrap}select{cursor:pointer}
input[type=checkbox],input[type=radio]{width:13px;height:13px;margin:3px 3px 3px 4px;cursor:default}
input[type=range]{width:129px;height:16px;margin:2px;cursor:pointer}
a{color:#8fc7ff;text-decoration:underline;cursor:pointer}
table{display:table}tr{display:table-row}thead,tbody{display:table-row-group}td,th{display:table-cell;padding:1px;vertical-align:middle}th{text-align:center}
hr{border:1px inset #888;margin:.5em 0}`;
const INHERIT = new Set(['color', 'font-size', 'font-weight', 'font-style', 'line-height', 'text-align', 'white-space', 'letter-spacing', 'word-break', 'cursor', 'visibility', 'pointer-events', 'list-style', 'text-shadow', 'font-variant-numeric']);
const UNITLESS = new Set(['opacity', 'flex', 'flex-grow', 'flex-shrink', 'font-weight', 'line-height', 'z-index', 'order', 'zoom', 'stroke-width', '-webkit-line-clamp']);
const kebab = (k) => (k.startsWith('--') ? k : k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()).replace(/^webkit-/, '-webkit-'));
export const SELF = { sheet: null, root: null, body: null, cs: new Map(), nextCs: 1, dirtyStyle: true, dirtyLayout: true, dirtyPaint: true, onDirty: null, pass: 0, focus: null };
export const dirty = (k = 2) => { if (k >= 2) SELF.dirtyStyle = true; if (k >= 1) SELF.dirtyLayout = true; SELF.dirtyPaint = true; SELF.onDirty?.(); };
export function initSheet(text) { SELF.sheet = new Sheet(text, UA); }

class ClassList { constructor(n) { this.n = n; } contains(c) { return this.n.cls.has(c); } add(...c) { for (const x of c) this.n.cls.add(x); this.n.reclass(); } remove(...c) { for (const x of c) this.n.cls.delete(x); this.n.reclass(); } toggle(c, on = !this.n.cls.has(c)) { if (on) this.n.cls.add(c); else this.n.cls.delete(c); this.n.reclass(); return on; } }
const say = (t) => { const s = String(t); return s.includes(')') && /이\(가\)|을\(를\)|은\(는\)|과\(와\)|\(으\)로/.test(s) ? fixJosa(s) : s; }; // 화면에 나가는 글은 조사를 앞 글자에 맞춤
export class TextNode { constructor(t) { this.text = say(t); this.parent = null; } get textContent() { return this.text; } set nodeValue(t) { this.text = say(t); dirty(); } }
export class Node {
  constructor(tag) {
    this.tag = tag; this.id = ''; this.cls = new Set(); this.attrs = {}; this.children = []; this.parent = null;
    this.props = {}; this.styleObj = null; this.styleText = ''; this.styleDecl = null; this.lis = null;
    this.x = 0; this.y = 0; this.w = 0; this.h = 0; this.sx = 0; this.sy = 0; this.cw = 0; this.chh = 0; // sx·sy: 굴린 만큼, cw·chh: 안쪽 내용 크기
    this.hover = false; this.active = false; this.focused = false; this._open = false; this._hidden = false; this.cs = null;
    if (tag === 'canvas') this.real = document.createElement('canvas');
  }
  // ── 나무 ──
  els() { if (this._els) return this._els; return (this._els = this.children.filter((c) => c.tag)); }
  insert(c, before) { if (c.parent) c.parent.drop(c); const i = before ? this.children.indexOf(before) : -1; if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); c.parent = this; this._els = null; dirty(); }
  drop(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parent = null; this._els = null; if (c.real) c.real.remove(); dirty(); }
  append(...l) { for (const c of l) this.insert(typeof c === 'string' ? new TextNode(c) : c); }
  appendChild(c) { this.insert(c); return c; }
  remove() { this.parent?.drop(this); }
  get isConnected() { let n = this; while (n.parent) n = n.parent; return n === SELF.root; }
  contains(o) { for (let n = o; n; n = n.parent) if (n === this) return true; return false; }
  get textContent() { return this.children.map((c) => c.textContent).join(''); }
  set textContent(t) { this.children = []; this._els = null; this.insert(new TextNode(t)); }
  get innerText() { ensure(); const f = (n) => (n.tag ? (n.cs && n.cs.display === 'none' ? '' : ((s) => (/^(block|flex|grid|list-item|table-row|inline-flex)$/.test(n.cs?.display) ? '\n' + s + '\n' : s))(n.children.map(f).join(''))) : n.text); return this.children.map(f).join('').replace(/\n+/g, '\n').trim(); }
  get tagName() { return this.tag.toUpperCase(); }
  get className() { return [...this.cls].join(' '); }
  set className(v) { this.cls = new Set(String(v || '').split(/\s+/).filter(Boolean)); dirty(); }
  reclass() { dirty(); }
  get classList() { return (this._cl = this._cl || new ClassList(this)); }
  get dataset() { return (this._ds = this._ds || new Proxy({}, { get: (_, k) => (typeof k === 'string' ? this.attrs['data-' + kebab(k)] : undefined) })); }
  get style() { return (this._st = this._st || new Proxy({}, { set: (_, k, v) => { this.setStyle({ ...(this.styleObj || {}), [k]: v }); return true; }, get: (_, k) => (k === 'setProperty' ? (a, b) => this.setStyle({ ...(this.styleObj || {}), [a]: b }) : this.styleObj?.[k]) })); }
  setStyle(o) {
    this.styleObj = o; const t = [];
    if (o) for (const k in o) { const v = o[k]; if (v == null || v === false || v === '') continue; const n = kebab(k); t.push(`${n}: ${typeof v === 'number' && v !== 0 && !UNITLESS.has(n) && !n.startsWith('--') ? v + 'px' : v}`); }
    const s = t.join('; '); if (s === this.styleText) return; this.styleText = s; this.styleDecl = s ? parseDecl(s) : null; dirty();
  }
  getAttribute(k) { return this.attrs[k] ?? null; }
  setAttribute(k, v) { this.attrs[k] = v; dirty(); }
  get hidden() { return this._hidden; } set hidden(v) { if (this._hidden !== !!v) { this._hidden = !!v; dirty(); } }
  get open() { return this._open; } set open(v) { if (this._open !== !!v) { this._open = !!v; dirty(); } }
  get value() { return this.attrs.value ?? (this.tag === 'select' ? this.querySelector('option')?.attrs.value : ''); }
  get checked() { return !!this.attrs.checked; }
  get disabled() { return !!this.attrs.disabled; }
  get type() { return this.attrs.type || ''; }
  matches(s) { return compiled(s).some((c) => matches(c, this)); }
  closest(s) { const c = compiled(s); for (let n = this; n; n = n.parent) if (c.some((x) => matches(x, n))) return n; return null; }
  querySelectorAll(s) { const c = compiled(s), out = []; const go = (n) => { for (const k of n.children) if (k.tag) { if (c.some((x) => matches(x, k))) out.push(k); go(k); } }; go(this); return out; }
  querySelector(s) { const c = compiled(s); const go = (n) => { for (const k of n.children) if (k.tag) { if (c.some((x) => matches(x, k))) return k; const r = go(k); if (r) return r; } return null; }; return go(this); }
  // ── 크기 ──
  getBoundingClientRect() { ensure(); return SELF.rectOf(this); }
  get clientWidth() { ensure(); return Math.round(this.w - (this.cs ? this.cs.bw[1] + this.cs.bw[3] : 0)); }
  get clientHeight() { ensure(); return Math.round(this.h - (this.cs ? this.cs.bw[0] + this.cs.bw[2] : 0)); }
  get offsetHeight() { ensure(); return Math.round(this.h); }
  get offsetWidth() { ensure(); return Math.round(this.w); }
  get scrollHeight() { ensure(); return Math.max(this.clientHeight, this.chh); }
  get scrollTop() { return this.sy; } set scrollTop(v) { this.scrollTo(this.sx, v); }
  get scrollLeft() { return this.sx; } set scrollLeft(v) { this.scrollTo(v, this.sy); }
  maxScroll() { const c = this.cs; return c ? [Math.max(0, this.cw - (this.w - c.bw[1] - c.bw[3])), Math.max(0, this.chh - (this.h - c.bw[0] - c.bw[2]))] : [0, 0]; }
  scrollTo(x, y) { let smooth = false; if (typeof x === 'object') { smooth = x.behavior === 'smooth'; y = x.top ?? this.sy; x = x.left ?? this.sx; } ensure(); const [mx, my] = this.maxScroll(); x = Math.max(0, Math.min(mx, x)); y = Math.max(0, Math.min(my, y)); if (smooth && !view.reduce) { SELF.glide(this, x, y); return; } if (x === this.sx && y === this.sy) return; this.sx = x; this.sy = y; SELF.onScroll?.(this); dirty(0); }
  scrollIntoView(o = {}) {
    ensure();
    for (let p = this.parent; p; p = p.parent) {
      if (!p.cs || !/auto|scroll/.test(p.cs.ox + p.cs.oy)) continue;
      const a = SELF.rectOf(this), b = SELF.rectOf(p), mt = this.styleObj?.scrollMarginTop || 0, H = b.height; let dy = 0, dx = 0;
      const blk = o.block || 'start', top = a.top - b.top - mt, bot = a.bottom - b.bottom;
      if (blk === 'start') dy = top; else if (blk === 'center') dy = a.top + a.height / 2 - b.top - H / 2; else if (top < 0) dy = top; else if (bot > 0) dy = Math.min(bot, top);
      if (a.left < b.left) dx = a.left - b.left; else if (a.right > b.right) dx = Math.min(a.right - b.right, a.left - b.left);
      if (dx || dy) p.scrollTo({ left: p.sx + dx, top: p.sy + dy, behavior: o.behavior });
      if (o.behavior === 'smooth' || (o.block && o.block !== 'nearest' && p !== this.parent && p.cs.pos === 'fixed')) return;
    }
  }
  // ── 이벤트 ──
  addEventListener(t, f) { (this.lis = this.lis || {}); (this.lis[t] = this.lis[t] || new Set()).add(f); }
  removeEventListener(t, f) { this.lis?.[t]?.delete(f); }
  setPointerCapture(id) { SELF.capture?.(this, id); } releasePointerCapture() {}
  focus() { SELF.setFocus?.(this); } blur() { if (SELF.focus === this) SELF.setFocus?.(null); }
  click() { SELF.click?.(this); }
}

// ── 값 정하기 ──
const subVar = (v, vars, d = 0) => {
  if (typeof v !== 'string' || !v.includes('var(') || d > 8) return v;
  let out = '', i = 0;
  while (i < v.length) {
    const k = v.indexOf('var(', i); if (k < 0) { out += v.slice(i); break; }
    out += v.slice(i, k); let e = k + 4, dep = 1; while (dep) { if (v[e] === '(') dep++; else if (v[e] === ')') dep--; e++; }
    const [n, ...f] = splitTop(v.slice(k + 4, e - 1), ','); out += vars[n] ?? f.join(','); i = e;
  }
  return subVar(out, vars, d + 1);
};
export function parseTransform(v, fs) { if (!v || v === 'none') return null; const out = []; for (const m of v.matchAll(/([a-zA-Z]+)\(([^)]*(?:\([^)]*\))?[^)]*)\)/g)) out.push([m[1], splitTop(m[2], ',').map((x) => (/deg|turn/.test(x) ? (parseFloat(x) * (/turn/.test(x) ? 360 : 1) * Math.PI) / 180 : /^scale/.test(m[1]) ? parseFloat(x) : len(x, fs)))]); return out; }
export function parseShadow(v, cur) { if (!v || v === 'none') return null; return splitTop(v, ',').map((s) => { const inset = /\binset\b/.test(s), p = splitTop(s.replace(/\binset\b/, ''), ' '), n = p.filter((x) => /^-?[\d.]/.test(x)).map(parseFloat), c = p.find((x) => !/^-?[\d.]/.test(x)); return { inset, x: n[0] || 0, y: n[1] || 0, blur: n[2] || 0, spread: n[3] || 0, col: color(c || 'currentColor', cur) }; }); }
function parseGrad(v, cur) {
  if (!v || v === 'none') return null;
  return splitTop(v, ',').map((g) => {
    const kind = g.startsWith('radial') ? 'radial' : 'linear', a = splitTop(g.slice(g.indexOf('(') + 1, -1), ','); let ang = Math.PI, at = [0.5, 0.5], st = a;
    if (/^(to |-?[\d.]+deg)/.test(a[0])) { const t = a[0]; ang = t.endsWith('deg') ? (parseFloat(t) * Math.PI) / 180 : { 'to top': 0, 'to right': Math.PI / 2, 'to bottom': Math.PI, 'to left': Math.PI * 1.5 }[t] ?? Math.PI * 0.75; st = a.slice(1); }
    else if (kind === 'radial' && !/^(#|rgb|var|trans)/.test(a[0])) { const m = /at\s+(\S+)\s+(\S+)/.exec(a[0]); if (m) at = [m[1], m[2]].map((x) => (x === 'center' ? 0.5 : parseFloat(x) / 100)); st = a.slice(1); }
    const stops = st.map((s) => { const p = splitTop(s, ' '); return [color(p[0], cur), p[1] ? parseFloat(p[1]) / 100 : null]; });
    if (stops[0][1] == null) stops[0][1] = 0; if (stops.at(-1)[1] == null) stops.at(-1)[1] = 1;
    for (let i = 1; i < stops.length; i++) if (stops[i][1] == null) { let j = i; while (stops[j][1] == null) j++; for (let k = i; k < j; k++) stops[k][1] = stops[i - 1][1] + ((stops[j][1] - stops[i - 1][1]) * (k - i + 1)) / (j - i + 1); }
    return { kind, ang, at, stops, key: JSON.stringify(stops) };
  });
}
const EASE = { linear: [0, 0, 1, 1], ease: [0.25, 0.1, 0.25, 1], 'ease-in': [0.42, 0, 1, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in-out': [0.42, 0, 0.58, 1] };
const timing = (v) => { const p = splitTop(v, ' '), T = p.filter((x) => /^[\d.]+m?s$/.test(x)).map((x) => (x.endsWith('ms') ? parseFloat(x) : parseFloat(x) * 1000)); const e = p.find((x) => EASE[x] || x.startsWith('cubic')); return { dur: T[0] || 0, delay: T[1] || 0, ease: e ? EASE[e] || e.match(/-?[\d.]+/g).map(Number) : EASE.ease, inf: p.includes('infinite'), fwd: p.includes('forwards') || p.includes('both'), name: p.find((x) => SELF.sheet.frames[x]), prop: p[0] }; };
function make(decls, par, pseudo) {
  const v = {}, vars = par ? { ...par.vars } : {};
  for (const [k, x] of decls) if (k.startsWith('--')) vars[k] = x;
  for (const k in vars) vars[k] = subVar(vars[k], vars);
  for (const [k, x] of decls) { if (k.startsWith('--')) continue; if (typeof x === 'string' && x.includes('var(')) for (const [a, b] of expand(k, subVar(x, vars))) v[a] = b; else v[k] = x; }
  const P = par || {}, inh = (k) => v[k] === 'inherit' || (v[k] === undefined && INHERIT.has(k));
  const cs = { id: SELF.nextCs++, vars, pseudo };
  const f = v['font-size'];
  cs.fs = inh('font-size') || !f ? P.fs ?? 16 : /em$/.test(f) && !/rem$/.test(f) ? parseFloat(f) * (P.fs ?? 16) : /%$/.test(f) ? (parseFloat(f) / 100) * (P.fs ?? 16) : +len(f, P.fs ?? 16) || 16;
  const L = (k, d) => { const r = len(v[k], cs.fs); return r === undefined ? d : r; };
  cs.color = inh('color') ? P.color ?? [255, 255, 255, 1] : color(v.color, P.color);
  cs.fw = inh('font-weight') ? P.fw ?? 400 : v['font-weight'] === 'bold' ? 700 : v['font-weight'] === 'normal' ? 400 : +v['font-weight'];
  cs.it = inh('font-style') ? P.it ?? false : v['font-style'] === 'italic';
  cs.ff = v['-gl-font'] ? v['-gl-font'] === 'title' : P.ff ?? false;
  const lh = v['line-height']; cs.lhRaw = inh('line-height') || !lh ? P.lhRaw ?? 1.4 : lh === 'normal' ? 1.4 : /^[\d.]+$/.test(lh) ? +lh : { px: +len(lh, cs.fs) }; cs.lh = typeof cs.lhRaw === 'number' ? cs.lhRaw * cs.fs : cs.lhRaw.px;
  const I = (k, n, d) => { cs[n] = inh(k) ? P[n] ?? d : v[k] ?? d; };
  I('text-align', 'ta', 'left'); I('white-space', 'ws', 'normal'); I('word-break', 'wb', 'normal'); I('cursor', 'cursor', 'default'); I('visibility', 'vis', 'visible'); I('pointer-events', 'pe', 'auto'); I('list-style', 'ls', 'disc'); I('font-variant-numeric', 'num', 'normal');
  cs.sp = inh('letter-spacing') ? P.sp ?? 0 : v['letter-spacing'] === 'normal' ? 0 : +L('letter-spacing', 0) || 0;
  cs.tsh = inh('text-shadow') ? P.tsh ?? null : parseShadow(v['text-shadow'], cs.color);
  cs.display = v.display === '-webkit-box' ? 'block' : v.display || 'inline'; cs.clamp = +v['-webkit-line-clamp'] || 0;
  cs.pos = v.position || 'static'; cs.z = v['z-index'] == null || v['z-index'] === 'auto' ? null : +v['z-index'];
  for (const s of ['top', 'right', 'bottom', 'left']) cs[s] = L(s, 'auto');
  cs.wd = L('width', 'auto'); cs.ht = L('height', 'auto'); cs.minw = L('min-width', 'auto'); cs.minh = L('min-height', 'auto'); cs.maxw = L('max-width', 'none'); cs.maxh = L('max-height', 'none');
  const four = (a, b, d) => ['top', 'right', 'bottom', 'left'].map((s) => L(`${a}-${s}${b}`, d));
  cs.m = four('margin', '', 0); cs.p = four('padding', '', 0); cs.bw = four('border', '-width', 0).map((x) => +x || 0);
  cs.bc = ['top', 'right', 'bottom', 'left'].map((s) => color(v[`border-${s}-color`] || 'currentColor', cs.color)); cs.dash = v['border-top-style'] === 'dashed' || v['border-bottom-style'] === 'dashed';
  cs.br = ['top-left', 'top-right', 'bottom-right', 'bottom-left'].map((s) => L(`border-${s}-radius`, 0)); cs.round = cs.br.some((x) => x);
  cs.ox = v['overflow-x'] || 'visible'; cs.oy = v['overflow-y'] || 'visible'; if (cs.ox !== 'visible' && cs.oy === 'visible') cs.oy = 'auto'; if (cs.oy !== 'visible' && cs.ox === 'visible') cs.ox = 'auto'; cs.clip = cs.ox !== 'visible'; cs.eli = v['text-overflow'] === 'ellipsis';
  cs.fd = v['flex-direction'] || 'row'; cs.fwrap = (v['flex-wrap'] || 'nowrap') !== 'nowrap'; cs.grow = +(v['flex-grow'] ?? 0); cs.shrink = +(v['flex-shrink'] ?? 1); cs.basis = L('flex-basis', 'auto');
  cs.jc = v['justify-content'] || 'normal'; cs.ai = v['align-items'] || 'stretch'; cs.as = v['align-self'] || 'auto'; cs.ji = v['justify-items'] || 'stretch'; cs.js = v['justify-self'] || 'auto'; cs.ac = v['align-content'] || 'stretch';
  cs.rg = L('row-gap', 0); cs.cg = L('column-gap', 0); if (cs.rg === 'normal') cs.rg = 0; if (cs.cg === 'normal') cs.cg = 0; cs.order = +(v.order || 0);
  cs.cols = v['grid-template-columns'] && v['grid-template-columns'] !== 'none' ? v['grid-template-columns'] : null; cs.rows = v['grid-template-rows'] && v['grid-template-rows'] !== 'none' ? v['grid-template-rows'] : null; cs.gc = v['grid-column'] || null; cs.gr = v['grid-row'] || null;
  cs.va = v['vertical-align'] || 'baseline'; cs.bg = v['background-color'] === 'inherit' ? (P.bg || [0, 0, 0, 0]) : color(v['background-color'] || 'transparent', cs.color); cs.grads = parseGrad(v['background-image'], cs.color); cs.sh = parseShadow(v['box-shadow'], cs.color);
  cs.op = v.opacity == null ? 1 : +v.opacity; cs.tf = parseTransform(v.transform, cs.fs);
  cs.filter = v.filter && v.filter !== 'none' ? { gray: +(/grayscale\(([\d.]+)/.exec(v.filter)?.[1] || 0), bright: +(/brightness\(([\d.]+)/.exec(v.filter)?.[1] || 1) } : null;
  cs.under = /underline/.test(v['text-decoration'] || ''); cs.strike = /line-through/.test(v['text-decoration'] || ''); cs.content = v.content && v.content !== 'none' ? v.content.replace(/^['"]|['"]$/g, '') : null; if (/^attr\(/.test(cs.content || '')) cs.content = '';
  cs.anim = v.animation && v.animation !== 'none' ? splitTop(v.animation, ',').map(timing).filter((a) => a.name) : null; if (cs.anim && !cs.anim.length) cs.anim = null;
  cs.tran = v.transition && v.transition !== 'none' ? splitTop(v.transition, ',').map(timing) : null; cs.skin = v['-gl-skin'] || null; cs.accent = v['accent-color'] ? color(v['accent-color']) : null; cs.fit = v['object-fit']; cs.stroke = v.stroke; cs.fill = v.fill;
  cs.bgt = (v['background-clip'] === 'text' || v['-webkit-background-clip'] === 'text') && !!cs.grads;
  return cs;
}
const styleOf = (n, rules, par, inline, pseudo) => {
  let key = (par ? par.id : 0) + (pseudo || '') + '|'; for (const r of rules) key += r.id + ','; if (inline) key += '|' + n.styleText;
  let cs = SELF.cs.get(key);
  if (!cs) {
    const a = [], b = [];
    for (const r of rules) for (const d of r.decl) (d[2] ? b : a).push(d);
    if (inline) for (const d of inline) (d[2] ? b : a).push(d);
    cs = make([...a, ...b], par, pseudo); SELF.cs.set(key, cs);
  }
  return cs;
};
export function restyle() {
  if (SELF.cs.size > 6000) SELF.cs.clear();
  const go = (n, par) => {
    const R = SELF.sheet.collect(n), old = n.cs;
    n.cs = styleOf(n, R.main, par, n.styleDecl, '');
    if (n._hidden || n.attrs.hidden) n.cs = { ...n.cs, display: 'none' };
    if (old && old !== n.cs && n.cs.tran) SELF.transition?.(n, old, n.cs);
    if (old !== n.cs && SELF.animate) SELF.animate(n, old, n.cs);
    const ps = (k, l) => { const f = '_' + k; if (!l.length) { n[f] = null; return; } const c = styleOf(n, l, n.cs, null, k); if (c.content == null || c.display === 'none') { n[f] = null; return; } let q = n[f]; if (!q) { q = n[f] = new Node('::' + k); q.parent = n; } if (q.txt !== c.content) { q.txt = c.content; q.children = c.content ? [new TextNode(c.content)] : []; if (q.children[0]) q.children[0].parent = q; } q.cs = c; };
    if (R.before.length || n._before) ps('before', R.before); if (R.after.length || n._after) ps('after', R.after);
    n._box = null;
    if (n.cs.display === 'none') return;
    const shut = n.tag === 'details' && !n._open; let first = true;
    for (const c of n.children) if (c.tag) { if (shut && !(first && c.tag === 'summary')) { c.off = true; first = false; continue; } if (c.tag === 'summary') first = false; c.off = false; go(c, n.cs); }
  };
  go(SELF.root, null); SELF.dirtyStyle = false; SELF.dirtyLayout = true;
}
export function ensure() {
  if (SELF.busy) return; SELF.busy = true;
  try { if (SELF.dirtyStyle) restyle(); if (SELF.dirtyLayout) { SELF.dirtyLayout = false; SELF.pass++; SELF.layout(); } } finally { SELF.busy = false; }
}
export const resheet = () => { SELF.sheet.resolve(); SELF.cs.clear(); dirty(); };

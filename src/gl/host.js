// 화면 뼈대: React가 만든 화면을 HTML 대신 화면 나무에 붙이고, 손가락·마우스·자판을 나무에 전달하고, 바뀔 때만 다시 그림
import Reconciler from 'react-reconciler';
import { DefaultEventPriority, DiscreteEventPriority, ContinuousEventPriority, ConcurrentRoot } from 'react-reconciler/constants';
import { SELF, Node, TextNode, initSheet, dirty, resheet, ensure } from './node.js';
import { view } from './css.js';
import './layout.js';
import { paint, hit, build } from './paint.js';
import { Gpu } from './gpu.js';
import { resetFonts } from './text.js';
import { uiDpr, restMs, onGfx } from '../gfx.js';
import titleFont from './fonts/song-myung.woff2?inline';
import { uiSfx } from '../audio.js';
import { pressCue } from '../audio/cue.js';

const D = globalThis.document, Win = globalThis.window;
let gpu = null, glcv = null, prio = DefaultEventPriority;

// ── React 붙이기 ──
const SKIP = new Set(['children', 'className', 'style', 'key', 'ref', 'open', 'autoFocus', 'id', 'hidden']);
function apply(n, a, b) {
  n.props = b;
  if (a.className !== b.className) n.className = b.className;
  if (a.id !== b.id) { n.id = b.id || ''; dirty(); }
  if (a.style !== b.style) n.setStyle(b.style || null);
  if (a.open !== b.open) n.open = b.open; if (a.hidden !== b.hidden) n.hidden = b.hidden;
  let ch = false; const look = /^(disabled|value|checked|type|src|width|height|d|points|x|y|x1|x2|y1|y2|cx|cy|r|stroke|fill|strokeWidth|opacity|viewBox|placeholder|min|max|title|transform|strokeDasharray)$/;
  for (const k in { ...a, ...b }) { if (SKIP.has(k) || a[k] === b[k] || typeof b[k] === 'function' || (typeof a[k] === 'function' && b[k] == null)) continue; if (b[k] == null || b[k] === false) delete n.attrs[k]; else n.attrs[k] = b[k]; if (look.test(k) || k.startsWith('data-')) ch = true; }
  if (ch) dirty();
  if (n.edit && n.edit.el.value !== String(n.attrs.value ?? '')) n.edit.el.value = n.attrs.value ?? '';
}
const same = (a, b) => { for (const k in a) if (k !== 'children' && a[k] !== b[k]) return false; for (const k in b) if (k !== 'children' && !(k in a)) return false; return true; };
const R = Reconciler({
  supportsMutation: true, supportsPersistence: false, supportsHydration: false, isPrimaryRenderer: true, noTimeout: -1, scheduleTimeout: setTimeout, cancelTimeout: clearTimeout, supportsMicrotasks: true, scheduleMicrotask: queueMicrotask,
  getRootHostContext: () => 0, getChildHostContext: (c) => c, getPublicInstance: (n) => n.real || n, prepareForCommit: () => null, resetAfterCommit: () => {}, preparePortalMount: () => {}, clearContainer: () => {}, shouldSetTextContent: () => false,
  createInstance: (t, p) => { const n = new Node(t); if (n.real) n.real._node = n; apply(n, {}, p); return n; }, createTextInstance: (t) => new TextNode(t), appendInitialChild: (p, c) => p.insert(c), finalizeInitialChildren: (n, t, p) => !!p.autoFocus,
  commitMount: (n, t, p) => { if (p.autoFocus) setFocus(n); }, prepareUpdate: (n, t, a, b) => (same(a, b) ? null : true), commitUpdate: (n, u, t, a, b) => apply(n, a, b), commitTextUpdate: (n, a, b) => { n.nodeValue = b; },
  appendChild: (p, c) => p.insert(c), insertBefore: (p, c, b) => p.insert(c, b), removeChild: (p, c) => p.drop(c), appendChildToContainer: (p, c) => p.insert(c), insertInContainerBefore: (p, c, b) => p.insert(c, b), removeChildFromContainer: (p, c) => p.drop(c),
  hideInstance: (n) => { n.hidden = true; }, unhideInstance: (n) => { n.hidden = false; }, hideTextInstance: (n) => { n.nodeValue = ''; }, unhideTextInstance: (n, t) => { n.nodeValue = t; }, resetTextContent: () => {},
  getCurrentEventPriority: () => prio, getInstanceFromNode: () => null, beforeActiveInstanceBlur: () => {}, afterActiveInstanceBlur: () => {}, prepareScopeUpdate: () => {}, getInstanceFromScope: () => null, detachDeletedInstance: () => {},
});
export const createPortal = (kids, box, key = null) => R.createPortal(kids, box, null, key);
const run = (p, f) => { const o = prio; prio = p; try { return f(); } finally { prio = o; } };

// ── 그리기 차례 ──
let raf = 0, slowT = 0;
const need = () => { if (!raf && gpu && !gpu.lost) raf = requestAnimationFrame(frame); };
SELF.onDirty = need;
const stat = { n: 0, ms: 0, max: 0 };
function frame() {
  raf = 0; glides(); SELF.dirtyPaint = false; const t0 = performance.now(); const more = paint(gpu); const ms = performance.now() - t0; stat.n++; stat.ms += ms; stat.max = Math.max(stat.max, ms);
  if (more === 'slow' && !SELF.dirtyPaint) { clearTimeout(slowT); slowT = setTimeout(need, Math.max(45, restMs())); } else if (more || SELF.dirtyPaint || moving.size) need();
}
// 부드럽게 굴리기
const moving = new Map();
SELF.glide = (n, x, y) => { moving.set(n, { x, y, x0: n.sx, y0: n.sy, t0: performance.now(), dur: 280 }); need(); };
function glides() {
  const now = performance.now();
  for (const [n, g] of moving) {
    const [mx, my] = n.maxScroll();
    if (g.vx != null) { const dt = Math.min(40, now - g.t); g.t = now; n.sx = Math.max(0, Math.min(mx, n.sx + g.vx * dt)); n.sy = Math.max(0, Math.min(my, n.sy + g.vy * dt)); const f = Math.exp(-dt / 325); g.vx *= f; g.vy *= f; if (Math.hypot(g.vx, g.vy) < 0.02 || ((n.sy <= 0 || n.sy >= my) && (n.sx <= 0 || n.sx >= mx))) moving.delete(n); }
    else { const t = Math.min(1, (now - g.t0) / g.dur), u = 1 - (1 - t) ** 3; n.sx = g.x0 + (Math.min(mx, g.x) - g.x0) * u; n.sy = g.y0 + (Math.min(my, g.y) - g.y0) * u; if (t >= 1) moving.delete(n); }
    n.scT = now; SELF.dirtyPaint = true; SELF.stale = true; fire('scroll', n);
  }
}
SELF.onScroll = (n) => { n.scT = performance.now(); SELF.stale = true; fire('scroll', n); };

// ── 이벤트 ──
const glob = {}; // 화면 전체에 붙인 것: { 종류: [{f, cap, once}] }
const NAMES = { pointerdown: 'onPointerDown', pointermove: 'onPointerMove', pointerup: 'onPointerUp', pointercancel: 'onPointerCancel', pointerleave: 'onPointerLeave', pointerenter: 'onPointerEnter', click: 'onClick', wheel: 'onWheel', keydown: 'onKeyDown', change: 'onChange', input: 'onInput', toggle: 'onToggle', focus: 'onFocus', blur: 'onBlur', contextmenu: 'onContextMenu' };
const NOBUB = new Set(['toggle', 'focus', 'blur', 'pointerleave', 'pointerenter', 'scroll']);
export function fire(type, node, src = {}, extra = {}) {
  let stop = false, prevented = false; const pub = node.real || node;
  const e = { type, target: pub, currentTarget: pub, clientX: src.clientX ?? 0, clientY: src.clientY ?? 0, pointerId: src.pointerId ?? 0, pointerType: src.pointerType || 'mouse', button: src.button ?? 0, buttons: src.buttons ?? 0, shiftKey: !!src.shiftKey, ctrlKey: !!src.ctrlKey, metaKey: !!src.metaKey, altKey: !!src.altKey, deltaY: src.deltaY ?? 0, deltaX: src.deltaX ?? 0, key: src.key, nativeEvent: src, isPrimary: src.isPrimary !== false, preventDefault() { prevented = true; if (src.cancelable) src.preventDefault?.(); }, stopPropagation() { stop = true; }, get defaultPrevented() { return prevented; }, persist() {}, ...extra };
  const G = (cap) => { for (const l of [...(glob[type] || [])]) if (l.cap === cap && !stop) { if (l.once) off(type, l.f); l.f(e); } };
  const pr = /move|scroll|wheel/.test(type) ? ContinuousEventPriority : DiscreteEventPriority;
  run(pr, () => R.batchedUpdates(() => {
    G(true);
    if (!stop) for (let n = node; n && !stop; n = NOBUB.has(type) ? null : n.parent) { e.currentTarget = n.real || n; if (n.disabled && type === 'click') continue; const h = n.props?.[NAMES[type]]; if (h) h(e); if (n['on' + type]) n['on' + type](e); if (n.lis?.[type]) for (const f of [...n.lis[type]]) f(e); }
    e.currentTarget = pub; if (!stop) G(false);
  }));
  return !prevented;
}
const on = (t, f, o) => { (glob[t] = glob[t] || []).push({ f, cap: o === true || !!o?.capture, once: !!o?.once }); }, off = (t, f) => { glob[t] = (glob[t] || []).filter((l) => l.f !== f); };

let hoverN = null, press = null; const caps = new Map(), pts = new Map();
const chain = (a, k, v) => { for (let n = a; n; n = n.parent) n[k] = v; };
function setHover(n) { if (n === hoverN) return; const old = hoverN; hoverN = n; chain(old, 'hover', false); chain(n, 'hover', true); for (let k = old; k; k = k.parent) if (!k.hover && k.props?.onPointerLeave) fire('pointerleave', k); dirty(); glcv.style.cursor = n?.cs?.cursor && n.cs.cursor !== 'default' ? n.cs.cursor : ''; }
const scroller = (n, dx, dy) => { for (let k = n; k; k = k.parent) { if (!k.cs?.clip) continue; const [mx, my] = k.maxScroll(); if (Math.abs(dy) >= Math.abs(dx) ? my > 1 && /auto|scroll/.test(k.cs.oy) : mx > 1 && /auto|scroll/.test(k.cs.ox)) return k; } return null; };
const rangeSet = (n, x) => { const r = n.getBoundingClientRect(), a = n.attrs, lo = +(a.min ?? 0), hi = +(a.max ?? 100), st = +(a.step || 1), pad = view.coarse ? 12 : 9; let v = lo + Math.max(0, Math.min(1, (x - r.left - pad) / (r.width - pad * 2))) * (hi - lo); v = Math.max(lo, Math.min(hi, lo + Math.round((v - lo) / st) * st)); v = +v.toFixed(6); if (String(v) === String(a.value)) return; n.attrs.value = String(v); dirty(); uiSfx('tick'); fire('input', n); fire('change', n); };
function down(e) {
  if (e.pointerType !== 'touch') setHover(hit(e.clientX, e.clientY)); else setHoverless(e);
  const n = hit(e.clientX, e.clientY); pts.set(e.pointerId, n); if (SELF.keyFocus) { SELF.keyFocus = false; dirty(0); }
  for (const [k, g] of [...moving]) if (g.vx != null && k.contains(n)) { moving.delete(k); press = { stopClick: true }; }
  if (SELF.focus && SELF.focus !== n && !(n.closest('label')?.contains(SELF.focus))) setFocus(null);
  const isR = n.tag === 'input' && n.attrs.type === 'range' && !n.disabled;
  if (!press || !press.stopClick) press = null;
  press = { id: e.pointerId, n, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), v: [], scroll: null, moved: false, range: isR ? n : null, stopClick: press?.stopClick };
  chain(n, 'active', true); dirty(); fire('pointerdown', n, e); if (isR) rangeSet(n, e.clientX);
}
const setHoverless = () => { if (hoverN) setHover(null); };
function move(e) {
  const cp = caps.get(e.pointerId), p = press && press.id === e.pointerId ? press : null;
  if (!p && !cp && e.pointerType !== 'touch') setHover(hit(e.clientX, e.clientY));
  if (p) {
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) > 8) {
      p.moved = true;
      if (!cp && !p.range && e.pointerType === 'touch') { p.scroll = scroller(p.n, dx, dy); if (p.scroll) { p.lx = e.clientX; p.ly = e.clientY; chain(p.n, 'active', false); dirty(); fire('pointercancel', p.n, e); } }
      else if (!cp && p.range && Math.abs(dy) > Math.abs(dx) * 1.5) { p.scroll = scroller(p.n.parent, dx, dy); if (p.scroll) { p.range = null; p.lx = e.clientX; p.ly = e.clientY; } }
    }
    if (p.scroll) { const k = p.scroll, ox = e.clientX - p.lx, oy = e.clientY - p.ly, now = performance.now(); p.lx = e.clientX; p.ly = e.clientY; p.v.push([now, ox, oy]); while (p.v.length && now - p.v[0][0] > 90) p.v.shift(); const hor = Math.abs(e.clientX - p.x) > Math.abs(e.clientY - p.y); k.scrollTo(k.sx - (/auto|scroll/.test(k.cs.ox) ? ox : 0), k.sy - (/auto|scroll/.test(k.cs.oy) && !(hor && k.maxScroll()[0] > 1) ? oy : 0)); return; }
    if (p.range) { rangeSet(p.range, e.clientX); return; }
  }
  fire('pointermove', cp || (e.pointerType === 'touch' ? pts.get(e.pointerId) : null) || hoverN || hit(e.clientX, e.clientY), e);
}
function up(e) {
  const p = press && press.id === e.pointerId ? press : null, cp = caps.get(e.pointerId), at = hit(e.clientX, e.clientY); caps.delete(e.pointerId); pts.delete(e.pointerId);
  if (p) { press = null; chain(p.n, 'active', false); dirty(); if (p.scroll) { if (p.v.length > 1 && performance.now() - p.v.at(-1)[0] < 60) { const T = Math.max(16, p.v.at(-1)[0] - p.v[0][0]), sx = p.v.reduce((q, v) => q + v[1], 0) / T, sy = p.v.reduce((q, v) => q + v[2], 0) / T; moving.set(p.scroll, { vx: /auto|scroll/.test(p.scroll.cs.ox) ? -sx : 0, vy: /auto|scroll/.test(p.scroll.cs.oy) ? -sy : 0, t: performance.now() }); need(); } return; } }
  fire('pointerup', cp || (e.pointerType === 'touch' && p ? p.n : at), e);
  if (!p || p.stopClick || p.range || e.button > 0) return;
  let c = at; while (c && !c.contains(p.n)) c = c.parent; // 누른 곳과 뗀 곳을 함께 품은 칸
  if (c && !(p.moved && e.pointerType === 'touch' && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 14)) SELF.click(c, e);
}
SELF.capture = (n, id) => caps.set(id, n);
SELF.click = (n, src = {}) => {
  for (let k = n; k; k = k.parent) if (k.tag === 'button' && k.disabled) return;
  uiSfx(pressCue(n)); // 단추 소리 (명령처럼 따로 소리를 내는 단추는 그 소리만)
  if (!fire('click', n, src)) return;
  for (let k = n; k; k = k.parent) {
    if (k.tag === 'input' || k.tag === 'select') { if (k.disabled) return; const E = k.edit; useField(k); if (E && E === k.edit && E.hit && src?.clientX != null) { const i = E.hit(src.clientX - k.getBoundingClientRect().left); E.el.setSelectionRange?.(i, i); E.a = E.b = i; dirty(0); } return; } // 이미 쓰고 있는 칸을 누르면 그 자리로 커서
    if (k.tag === 'button') return;
    if (k.tag === 'label') { const f = k.querySelector('input, select'); if (f && !f.disabled) useField(f); return; }
    if (k.tag === 'summary' && k.parent?.tag === 'details') { k.parent.open = !k.parent.open; fire('toggle', k.parent); return; }
    if (k.tag === 'a' && k.attrs.href) { if (k.attrs.target === '_blank') Win.open(k.attrs.href, '_blank', 'noopener'); else Win.location.href = k.attrs.href; return; }
  }
};
function useField(n) {
  const t = n.attrs.type;
  if (n.tag === 'select') return pickList(n);
  if (t === 'checkbox' || t === 'radio') { const was = n.attrs.checked, v = t === 'radio' ? true : !was; n.attrs.checked = v; dirty(); fire('change', n); queueMicrotask(() => { if (n.props.checked !== undefined) { if (n.props.checked) n.attrs.checked = true; else delete n.attrs.checked; dirty(); } }); return; }
  if (t !== 'range') setFocus(n);
}
function pickList(n) { // 고르기 목록도 직접 그림
  const bg = new Node('div'); bg.className = 'modal-bg gl-pick'; const b = new Node('div'); b.className = 'modal'; bg.append(b);
  for (const o of n.querySelectorAll('option')) { const x = new Node('button'); x.className = 'gl-opt' + (String(o.attrs.value) === String(n.value) ? ' on' : ''); x.append(o.textContent); x.onclick = (e) => { e.stopPropagation(); bg.remove(); n.attrs.value = o.attrs.value; dirty(); fire('change', n); }; b.append(x); }
  bg.onclick = () => bg.remove(); SELF.body.append(bg);
}
// 글 입력만은 폰 자판을 부르려고 보이지 않는 진짜 입력칸을 잠깐 씀 (보이는 글자는 모두 WebGL)
export function setFocus(n) {
  const o = SELF.focus; if (o === n) return;
  if (o) { o.focused = false; if (o.edit) { const x = o.edit; o.edit = null; x.el.remove(); } SELF.focus = null; fire('blur', o); }
  if (n) {
    SELF.focus = n; n.focused = true;
    if (n.tag === 'input' && !/^(checkbox|radio|range)$/.test(n.attrs.type || '')) {
      const r = n.getBoundingClientRect(), el = D.createElement('input'); el.value = n.attrs.value ?? ''; if (n.attrs.maxLength) el.maxLength = n.attrs.maxLength; el.autocomplete = 'off'; el.autocapitalize = 'off'; el.spellcheck = false;
      el.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;opacity:0;font-size:16px;border:0;padding:0;z-index:3;pointer-events:none`;
      const sel = () => { if (n.edit) { n.edit.a = el.selectionStart ?? 0; n.edit.b = el.selectionEnd ?? 0; dirty(0); } };
      el.oninput = () => { n.attrs.value = el.value; sel(); dirty(); fire('input', n); fire('change', n); }; el.onkeydown = (e) => { fire('keydown', n, e); if (e.key === 'Enter' && n.attrs.type === 'search') setFocus(null); setTimeout(sel); }; el.onkeyup = el.onselect = sel; el.onblur = () => { if (SELF.focus === n) setFocus(null); };
      const all = n.attrs['data-all'] != null ? 0 : el.value.length; D.body.append(el); n.edit = { el, a: all, b: el.value.length }; el.focus({ preventScroll: true }); el.setSelectionRange?.(all, el.value.length); // data-all: 열 때 모두 골라 둠 (치면 바로 새 글로)
    }
    fire('focus', n);
  }
  dirty();
}
SELF.setFocus = setFocus;
function key(e) { // 자판: Tab으로 옮기고 Enter로 누름
  const typing = SELF.focus?.edit;
  if (e.key === 'Tab') { build(); const top = [...SELF.body.querySelectorAll('.modal-bg')].at(-1) || SELF.body, l = top.querySelectorAll('button, a, input, select, summary, [tabindex]').filter((n) => !n.disabled && n.getBoundingClientRect().width > 0); if (l.length) { const i = l.indexOf(SELF.focus); const n = l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]; SELF.keyFocus = true; setFocus(n); n.scrollIntoView({ block: 'nearest' }); } e.preventDefault(); return; }
  const f = SELF.focus;
  if (f && f.isConnected && !typing) { if (!fire('keydown', f, e)) return; if ((e.key === 'Enter' || (e.key === ' ' && SELF.keyFocus)) && /^(button|summary|a|select)$/.test(f.tag)) { e.preventDefault(); e.stopImmediatePropagation(); f.click(); return; } if (f.attrs.type === 'range' && /^Arrow/.test(e.key)) { const a = f.attrs, v = Math.max(+(a.min || 0), Math.min(+(a.max || 100), +a.value + (/Right|Up/.test(e.key) ? 1 : -1) * +(a.step || 1))); a.value = String(v); dirty(); fire('change', f); e.preventDefault(); return; } }
}

// ── 화면 코드가 쓰는 document·window (나무 쪽으로 이어 줌) ──
const UIEV = /^(pointer(down|move|up|cancel)|click|contextmenu|scroll)$/;
const lis = (real) => ({ add: (t, f, o) => (UIEV.test(t) ? on(t, f, o) : real.addEventListener(t, f, o)), del: (t, f, o) => (UIEV.test(t) ? off(t, f) : real.removeEventListener(t, f, o)) });
const dl = lis(D), wl = lis(Win);
export const document = { get body() { return SELF.body; }, get documentElement() { return SELF.root; }, querySelector: (s) => SELF.root.querySelector(s), querySelectorAll: (s) => SELF.root.querySelectorAll(s), createElement: (t) => (t === 'canvas' ? D.createElement(t) : new Node(t)), addEventListener: dl.add, removeEventListener: dl.del, get visibilityState() { return D.visibilityState; }, get hidden() { return D.hidden; } };
export const window = new Proxy(Win, { get: (w, k) => (k === 'addEventListener' ? wl.add : k === 'removeEventListener' ? wl.del : typeof w[k] === 'function' && !/^[A-Z]/.test(String(k)) ? w[k].bind(w) : w[k]), set: (w, k, v) => { w[k] = v; return true; } });
export const getComputedStyle = (n) => { ensure(); return { cursor: n.cs?.cursor, display: n.cs?.display }; };

// ── 시작 ──
function measure() {
  view.w = Win.innerWidth; view.h = Win.innerHeight; view.dpr = uiDpr(); const q = (s) => Win.matchMedia?.(s).matches; view.coarse = !!q('(pointer: coarse)'); view.hover = !q('(hover: none)'); view.reduce = !!q('(prefers-reduced-motion: reduce)');
  const p = D.createElement('div'); p.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; D.body.append(p); const c = Win.getComputedStyle(p); view.sat = parseFloat(c.paddingTop) || 0; view.sar = parseFloat(c.paddingRight) || 0; view.sab = parseFloat(c.paddingBottom) || 0; view.sal = parseFloat(c.paddingLeft) || 0; p.remove();
}
export let fontReady = Promise.resolve(); // 제목 글꼴이 준비됨 (시작 화면이 기다림)
export function start(app, css) {
  D.body.style.cssText = 'margin:0;overflow:hidden;background:#12141a;overscroll-behavior:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;position:fixed;inset:0';
  measure(); initSheet(css);
  const root = (SELF.root = new Node('html')), body = (SELF.body = new Node('body')), box = new Node('div'); box.id = 'root'; root.insert(body); body.insert(box);
  glcv = D.createElement('canvas'); glcv.id = 'game'; glcv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2;touch-action:none;display:block;outline:none'; D.body.append(glcv); SELF.mount = (e) => D.body.insertBefore(e, glcv);
  try { gpu = new Gpu(glcv); } catch (e) { // WebGL2가 없는 기기: 2D 캔버스에 안내만
    const c = D.createElement('canvas'), w = Win.innerWidth, h = Win.innerHeight, k = Win.devicePixelRatio || 1; c.width = w * k; c.height = h * k; c.style.cssText = `position:fixed;inset:0;width:${w}px;height:${h}px;z-index:3`; D.body.append(c);
    const x = c.getContext('2d'); x.scale(k, k); x.fillStyle = '#16120e'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; x.fillStyle = '#e8b75a'; x.font = '700 20px sans-serif'; x.fillText('이 기기에서는 실행할 수 없습니다', w / 2, h / 2 - 30);
    x.fillStyle = '#cbbfa8'; x.font = '15px sans-serif'; ['그래픽 기능(WebGL2)이 꺼져 있거나 없습니다.', '브라우저를 최신 버전으로 업데이트하거나', '다른 브라우저를 사용하세요.'].forEach((t, i) => x.fillText(t, w / 2, h / 2 + 4 + i * 24)); console.warn(e.message); return;
  }
  gpu.onRestore = () => dirty();
  const L = (t, f, o) => glcv.addEventListener(t, f, o); L('pointerdown', down); L('pointermove', move); L('pointerup', up); L('pointercancel', (e) => { const n = pts.get(e.pointerId) || SELF.root; pts.delete(e.pointerId); caps.delete(e.pointerId); if (press) chain(press.n, 'active', false); press = null; dirty(); fire('pointercancel', n, e); }); L('pointerleave', (e) => e.pointerType === 'mouse' && !press && setHover(null));
  L('pointerdown', (e) => { try { glcv.setPointerCapture(e.pointerId); } catch { /* */ } }); L('mousedown', (e) => { e.preventDefault(); Win.focus(); }); const refocus = () => { const x = SELF.focus?.edit?.el; if (x && D.activeElement !== x) x.focus({ preventScroll: true }); }; L('click', refocus); L('touchend', refocus); // 누름이 끝난 뒤 브라우저가 초점을 가져가지 않게 (아이폰은 이때 불러야 자판이 뜸)
  L('contextmenu', (e) => { e.preventDefault(); fire('contextmenu', hit(e.clientX, e.clientY), e); });
  L('wheel', (e) => { e.preventDefault(); const n = hit(e.clientX, e.clientY), k = scroller(n, e.deltaX, e.deltaY); if (k) { const u = e.deltaMode === 1 ? 30 : 1; k.scrollTo(k.sx + e.deltaX * u, k.sy + e.deltaY * u); } else fire('wheel', n, e); }, { passive: false });
  Win.addEventListener('keydown', key, true); const rs = () => { measure(); resheet(); need(); }; Win.addEventListener('resize', rs); onGfx(() => { if (view.dpr !== uiDpr()) rs(); else dirty(); }); Win.addEventListener('orientationchange', () => setTimeout(rs, 200));
  try { const ff = new FontFace('TW Title', `url(${titleFont})`); fontReady = ff.load().then(() => { D.fonts.add(ff); resetFonts(); gpu.clearGlyphs(); resheet(); }).catch(() => {}); } catch { /* 글꼴이 없어도 기본 글꼴로 */ }
  const r = R.createContainer(box, ConcurrentRoot, null, false, null, '', (e) => console.error(e), null); R.updateContainer(app, r, null, null);
  // 시험·점검용 창구
  Win.__ui = { q: (s) => SELF.root.querySelector(s), qa: (s) => SELF.root.querySelectorAll(s), hit, stat, root, gpu, view, build, body, prof: () => { const q = {}; for (const [k, f] of [['style', () => { SELF.dirtyStyle = true; }], ['layout', () => { SELF.dirtyLayout = true; SELF.pass++; }], ['build', () => {}], ['paint', () => paint(gpu)]]) { f(); const t = performance.now(); if (k === 'style' || k === 'layout') ensure(); else if (k === 'build') build(); else paint(gpu); q[k] = +(performance.now() - t).toFixed(1); } return { ...q, quads: gpu.total, calls: gpu.calls }; } };
}

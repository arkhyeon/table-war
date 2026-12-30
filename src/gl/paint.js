// 그리기 순서 짜기: 겹침(z-index)·잘림·움직임을 셈해 순서대로 붓(gpu.js)에 넘김. 누른 곳 찾기도 이 순서를 거꾸로 봄
import { iconTint } from './icons.js';
import { gfx } from '../gfx.js';
import { SELF, ensure, parseTransform, parseShadow } from './node.js';
import { view, color, len } from './css.js';
import { boxes } from './layout.js';
import { fontOf, fnt, gw, graphemes, fontStr } from './text.js';
import { drawFx, fxActive, shake, mapShake } from './fx.js';
import { drawHero } from './hero.js';
import { drawDuel, duelShut } from './duel.js';
import { drawHeroScene, heroShut } from './herofx.js';
import { onPortrait, portraitImage } from '../game/portrait.js';
import { artImage } from './art.js';

onPortrait(() => { SELF.dirtyPaint = true; SELF.onDirty(); });

export const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
const tr = (M, x, y) => [M[0], M[1], M[2], M[3], M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
const inv = (M, x, y) => { const d = M[0] * M[3] - M[1] * M[2] || 1e-9, a = x - M[4], b = y - M[5]; return [(a * M[3] - b * M[2]) / d, (b * M[0] - a * M[1]) / d]; };
const R = (v, b) => (typeof v === 'function' ? v(b) : typeof v === 'number' ? v : 0);
const ease = (E, t) => { if (E[0] === E[1] && E[2] === E[3]) return t; const f = (a, b, u) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3; let lo = 0, hi = 1; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (f(E[0], E[2], m) < t) lo = m; else hi = m; } return f(E[1], E[3], (lo + hi) / 2); };
export function tfMat(list, w, h) {
  let M = [1, 0, 0, 1, 0, 0]; if (!list) return M;
  for (const [f, a] of list) {
    if (f === 'translate') M = mul(M, [1, 0, 0, 1, R(a[0], w), R(a[1] ?? 0, h)]); else if (f === 'translateX') M = mul(M, [1, 0, 0, 1, R(a[0], w), 0]); else if (f === 'translateY') M = mul(M, [1, 0, 0, 1, 0, R(a[0], h)]);
    else if (f === 'scale') M = mul(M, [a[0], 0, 0, a[1] ?? a[0], 0, 0]); else if (f === 'scaleX') M = mul(M, [a[0], 0, 0, 1, 0, 0]); else if (f === 'scaleY') M = mul(M, [1, 0, 0, a[0], 0, 0]);
    else if (f === 'rotateY') M = mul(M, [Math.cos(a[0]), 0, 0, 1, 0, 0]); else if (f === 'rotate') { const c = Math.cos(a[0]), s = Math.sin(a[0]); M = mul(M, [c, s, -s, c, 0, 0]); }
  }
  return M;
}
const mixL = (a, b, t, w, h) => { if (a && b && a.length === b.length && a.every((x, i) => x[0] === b[i][0])) return tfMat(a.map((x, i) => [x[0], x[1].map((v, j) => { const base = /X$|translate$/.test(x[0]) && j === 0 ? w : h, p = /^(translate)/.test(x[0]) ? R(v, base) : v, q = /^(translate)/.test(x[0]) ? R(b[i][1][j] ?? 0, base) : b[i][1][j] ?? b[i][1][0]; return p + (q - p) * t; })]), w, h); const A = tfMat(a, w, h), B = tfMat(b, w, h); return A.map((x, i) => x + (B[i] - x) * t); };
const mix = (a, b, t) => a + (b - a) * t;
// ── 움직임(animation·transition) ──
SELF.animate = (n, old, cs) => { const a = cs.anim, b = old?.anim; if (!a) { n._an = null; return; } if (!b || !n._an || a.map((x) => x.name + x.dur + x.delay).join() !== b.map((x) => x.name + x.dur + x.delay).join()) n._an = a.map((x) => ({ ...x, t0: performance.now() })); };
SELF.transition = (n, old, cs) => {
  if (view.reduce || old.display === 'none' || !n.w) return; const now = performance.now();
  for (const t of cs.tran) { const all = t.prop === 'all', T = { t0: now, dur: t.dur, delay: t.delay, ease: t.ease }; n._tr = n._tr || {}; if ((all || t.prop === 'transform') && old.tf !== cs.tf) n._tr.tf = { ...T, from: old.tf }; if ((all || t.prop === 'opacity') && old.op !== cs.op) n._tr.op = { ...T, from: old.op }; if ((all || /^background/.test(t.prop)) && old.bg !== cs.bg) n._tr.bg = { ...T, from: old.bg }; }
};
const TF = new Map(); const tfOf = (s, fs) => { const k = s + fs; let r = TF.get(k); if (r === undefined) TF.set(k, (r = parseTransform(s, fs))); return r; };
function motion(n, now) { // 지금 순간의 {M, op, dx, dy, sh, bg}
  const c = n.cs; let op = c.op, M = c.tf ? tfMat(c.tf, n.w, n.h) : null, dx = 0, dy = 0, sh = c.sh, bg = c.bg, br = 0;
  const T = n._tr; if (T) { for (const k in T) { const q = T[k], t = (now - q.t0 - q.delay) / (q.dur || 1); if (t >= 1) { delete T[k]; continue; } SELF.moving = true; const u = t <= 0 ? 0 : ease(q.ease, t); if (k === 'tf') M = mixL(q.from, c.tf, u, n.w, n.h); else if (k === 'op') op = mix(q.from, op, u); else if (k === 'bg') bg = q.from.map((x, i) => mix(x, c.bg[i], u)); } }
  if (n._an) for (const a of n._an) {
    let t = (now - a.t0 - a.delay) / (a.dur || 1); if (a.inf && (view.reduce || !gfx().on.ui) && !/spin/.test(a.name)) continue;
    if (t < 0) { SELF.moving = true; if (!a.fwd) continue; t = 0; } if (a.inf) { t %= 1; SELF.moving = /spin/.test(a.name) ? true : SELF.moving || 'slow'; } else if (t >= 1) { if (!a.fwd) continue; t = 1; } else SELF.moving = true;
    const F = SELF.sheet.frames[a.name];
    for (const k of ['transform', 'opacity', 'box-shadow', 'left', 'right', 'top', 'bottom', 'filter']) {
      let p = null, q = null; for (const f of F) if (f.decl[k] != null) { if (f.at <= t) p = f; else if (!q) q = f; } if (!p && !q) continue;
      const own = k === 'transform' ? c.tf : k === 'opacity' ? c.op : null, pa = p ? p.at : 0, qa = q ? q.at : 1, u = ease(a.ease, Math.max(0, Math.min(1, (t - pa) / (qa - pa || 1))));
      if (k === 'transform') M = mixL(p ? tfOf(p.decl[k], c.fs) : own, q ? tfOf(q.decl[k], c.fs) : p && p.at === 1 ? tfOf(p.decl[k], c.fs) : own, u, n.w, n.h);
      else if (k === 'opacity') op = mix(p ? +p.decl[k] : own, q ? +q.decl[k] : p && p.at === 1 ? +p.decl[k] : own, u);
      else if (k === 'box-shadow') { const A = p ? parseShadow(p.decl[k])?.[0] : c.sh?.[0], B = q ? parseShadow(q.decl[k])?.[0] : c.sh?.[0]; if (A || B) { const a0 = A || { ...B, spread: 0, blur: 0, col: [...B.col.slice(0, 3), 0] }, b0 = B || { ...A, spread: 0, blur: 0, col: [...A.col.slice(0, 3), 0] }; sh = [{ x: mix(a0.x, b0.x, u), y: mix(a0.y, b0.y, u), blur: mix(a0.blur, b0.blur, u), spread: mix(a0.spread, b0.spread, u), col: a0.col.map((x, i) => mix(x, b0.col[i], u)) }]; } }
      else if (k === 'filter') { const g = (f) => +(/brightness\(([\d.]+)/.exec(f?.decl[k] || '')?.[1] || 1); br = mix(g(p), g(q || p), u); }
      else { const W = k === 'left' || k === 'right' ? n.pb?.w || 0 : n.pb?.h || 0, st = k === 'left' || k === 'right' ? R(c[k], W) : R(c[k], W), g = (f) => (f ? R(len(f.decl[k], c.fs), W) : st), v = mix(g(p), g(q), u) - st; if (k === 'left') dx += v; else if (k === 'right') dx -= v; else if (k === 'top') dy += v; else dy -= v; }
    }
  }
  return { M, op, dx, dy, sh, bg, br };
}
// ── 순서 짜기 ──
let disp = [], now = 0;
const cut = (A, B) => { if (!A) return B; if (!B) return A; const inA = B[0] >= A[0] - 0.01 && B[1] >= A[1] - 0.01 && B[2] <= A[2] + 0.01 && B[3] <= A[3] + 0.01; const x0 = Math.max(A[0], B[0]), y0 = Math.max(A[1], B[1]); return [x0, y0, Math.max(x0, Math.min(A[2], B[2])), Math.max(y0, Math.min(A[3], B[3])), inA ? B[4] : A[0] >= B[0] && A[2] <= B[2] && A[1] >= B[1] && A[3] <= B[3] ? A[4] : 0]; };
export const rectM = (M, x, y, w, h) => { const xs = [], ys = []; for (const [a, b] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { xs.push(M[0] * a + M[2] * b + M[4]); ys.push(M[1] * a + M[3] * b + M[5]); } return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
function visit(n, ctx, ent, al, gray) {
  const c = n.cs, pb = n.pb, abs = c.pos === 'absolute' || c.pos === 'fixed', P = pb ? (n.anon ? pb.Mi : pb.Mi) : [1, 0, 0, 1, 0, 0]; let clip = pb ? pb.Ci : null; if (c.pos === 'fixed') clip = null;
  const mo = motion(n, now); let x = n.x + mo.dx, y = n.y + mo.dy;
  if (c.pos === 'sticky') { let s = pb, ox = 0, oy = 0; while (s && !/auto|scroll/.test(s.cs.oy)) { ox += s.x; oy += s.y; s = s.pb; } if (s) { const top = y + oy - s.sy, H = s.h - s.cs.bw[0] - s.cs.bw[2]; if (typeof c.bottom !== 'string') { const lim = H - R(s.cs.p[2], 0) - R(c.bottom, H) - n.h - R(c.m[2], 0) + s.cs.bw[0], over = top - lim; if (over > 0) y -= Math.min(over, Math.max(0, y - R(pb.cs.p[0], 0))); } if (typeof c.top !== 'string') { const lim = R(s.cs.p[0], 0) + R(c.top, H) + s.cs.bw[0], un = lim - top; if (un > 0) y += Math.min(un, Math.max(0, (pb === s ? Math.max(pb.h, pb.chh || 0) : pb.h) - n.h - y)); } } }
  let M = tr(P, x, y); if (mo.M) { const a = n.w / 2, b = n.h / 2; M = tr(mul(tr(M, a, b), mo.M), -a, -b); }
  n.M = M; al *= mo.op; if (c.filter) gray = c.filter.bright > 1 ? c.filter.bright : c.filter.gray || gray; if (mo.br > 1) gray = mo.br;
  const zed = c.z != null && (c.pos !== 'static' || n.flexd), real = zed || c.op < 1 || mo.op < 1 || mo.M || c.pos === 'fixed' || c.pos === 'sticky', posd = c.pos !== 'static' || real;
  if (posd) { ent = { z: zed ? c.z : 0, ops: [], sub: null }; ctx.list.push(ent); if (real) ctx = ent.sub = { list: [] }; }
  ent.ops.push({ n, M, C: clip, al, gray, mo });
  const L = c.bw[3], Tt = c.bw[0]; let Mi = M, Ci = clip;
  if (c.clip) { const q = rectM(M, L, Tt, n.w - L - c.bw[1], n.h - Tt - c.bw[2]); q.push(c.round ? Math.max(0, R(c.br[0], n.w) - L) : 0); Ci = cut(clip, q); if (n.sx || n.sy) Mi = tr(M, -n.sx, -n.sy); }
  n.Mi = Mi; n.Ci = Ci;
  const B = boxes(n);
  if (B.kind === 'repl') return;
  const kid = (k) => visit(k, ctx, ent, al, gray);
  if (Ci && Ci[2] <= Ci[0] + 0.01) return;
  if (n.frags) { for (const f of n.frags) { if (f.k === 'box') kid(f.n); else { if (f.k === 'bg') { f.n.M = tr(Mi, f.n.x, f.n.y); f.n.Mi = f.n.M; f.n.Ci = Ci; } ent.ops.push({ n: f.k === 'bg' ? f.n : f.own || n, f, M: Mi, C: Ci, al: al * (f.own ? inlOp(f.own, n) : 1), gray }); } } }
  else if (B.kind === 'table') { const go = (l) => { for (const t of l) if (t.tag && !t.off && t.cs.display !== 'none' && t.pb) { if (t.tag === 'td' || t.tag === 'th') kid(t); else { t.M = t.Mi = tr(t.pb.Mi, t.x, t.y); t.Ci = Ci; ent.ops.push({ n: t, M: t.M, C: Ci, al, gray, mo: { sh: t.cs.sh, bg: t.cs.bg } }); go(t.children); } } }; go(n.children); }
  else for (const k of B.items) if (k.cs.pos !== 'absolute' && k.cs.pos !== 'fixed') { // 잘린 곳 밖은 건너뜀
    if (Ci && c.clip && !k.cs.tf && !k._an) { const q = Mi[5] + k.y * Mi[3]; if (Mi[1] === 0 && (q > Ci[3] + 60 || q + k.h * Mi[3] < Ci[1] - 60) && k.cs.pos !== 'sticky') { k.M = k.Mi = tr(Mi, k.x, k.y); k.Ci = Ci; continue; } }
    kid(k);
  }
  if (n.absKids) for (const k of n.absKids) if (k.cs.display !== 'none' && !k.off) kid(k);
  if (c.clip && (/auto|scroll/.test(c.oy) || /auto|scroll/.test(c.ox))) ent.ops.push({ n, bar: true, M, C: clip, al, gray });
}
const inlOp = (o, stop) => { let a = 1; for (let k = o; k && k !== stop; k = k.parent) a *= k.cs.op; return a; };
const flat = (e) => { if (!e.sub) { disp.push(...e.ops); return; } const l = e.sub.list.map((x, i) => [x, i]).sort((a, b) => a[0].z - b[0].z || a[1] - b[1]).map((x) => x[0]); disp.push(e.ops[0]); let i = 0; for (; i < l.length && l[i].z < 0; i++) flat(l[i]); for (let k = 1; k < e.ops.length; k++) disp.push(e.ops[k]); for (; i < l.length; i++) flat(l[i]); };
export function build() { ensure(); now = performance.now(); SELF.moving = false; disp = []; const e = { z: 0, ops: [], sub: { list: [] } }; SELF.root.cs && visit(SELF.root, e.sub, e, 1, 0); flat(e); SELF.stale = false; }
SELF.placed = () => { SELF.stale = true; };
SELF.rectOf = (n) => { if (SELF.stale || !n.M || SELF.dirtyPaint) build(); if (!n.M || !n.cs || n.cs.display === 'none' || !n.isConnected || n.off) return { left: 0, top: 0, right: 0, bottom: 0, x: 0, y: 0, width: 0, height: 0 }; for (let p = n.parent; p; p = p.parent) if (p.cs?.display === 'none' || p.off) return { left: 0, top: 0, right: 0, bottom: 0, x: 0, y: 0, width: 0, height: 0 }; const q = rectM(n.M, 0, 0, n.w, n.h); return { left: q[0], top: q[1], right: q[2], bottom: q[3], x: q[0], y: q[1], width: q[2] - q[0], height: q[3] - q[1] }; };
export function hit(x, y) {
  if (SELF.stale || SELF.dirtyStyle || SELF.dirtyLayout) build();
  for (let i = disp.length - 1; i >= 0; i--) { const d = disp[i]; if (d.bar || d.n.cs.pe === 'none' || d.n.cs.vis === 'hidden') continue; const C = d.C; if (C && (x < C[0] || x > C[2] || y < C[1] || y > C[3])) continue; const [a, b] = inv(d.M, x, y); if (d.f ? a >= d.f.x && a <= d.f.x + d.f.w && b >= d.f.y - (d.f.k === 'text' ? d.f.f.asc : 0) && b <= d.f.y + (d.f.k === 'text' ? d.f.f.desc : d.f.h) : a >= 0 && b >= 0 && a <= d.n.w && b <= d.n.h) { let n = d.n; while (n.anon || n.tag.startsWith('::')) n = n.parent; return n; } }
  return SELF.root;
}
// ── 붓질 ──
let G = null; const NOCOL = [0, 0, 0, 0], NOO = {};
function box(M, x, y, w, h, c, mo, C, al, gray, edge) {
  if (w <= 0 || h <= 0) return; const D = G.dpr;
  if (M[1] === 0 && M[2] === 0 && M[0] === 1) { const X0 = Math.round((M[4] + x) * D) / D, Y0 = Math.round((M[5] + y) * D) / D, X1 = Math.round((M[4] + x + w) * D) / D, Y1 = Math.round((M[5] + y + h) * D) / D; w = Math.max(1 / D, X1 - X0); h = Math.max(1 / D, Y1 - Y0); M = [1, 0, 0, 1, X0, Y0]; x = y = 0; }
  const r = c.round ? c.br.map((v) => R(v, Math.min(w, h))) : null; if (r) { const f = Math.min(1, w / (r[0] + r[1] || 1), w / (r[2] + r[3] || 1), h / (r[0] + r[3] || 1), h / (r[1] + r[2] || 1)); if (f < 1) for (let i = 0; i < 4; i++) r[i] *= f; }
  const sh = mo.sh, bg = mo.bg, bw = c.bw;
  if (sh) for (const s of sh) if (!s.inset && s.col[3]) G.add(M, x, y, w, h, 3, s.col, al, { uv: [s.blur, s.spread, s.x, s.y], r }, C, gray);
  const same = bw[0] === bw[1] && bw[1] === bw[2] && bw[2] === bw[3], sc = same && c.bc[0].join() === c.bc[1].join() && c.bc[1].join() === c.bc[2].join() && c.bc[2].join() === c.bc[3].join(), B = same && sc ? bw[0] : 0;
  const sk = c.skin; let done = false;
  if (sk) { const m = sk.startsWith('panel') ? 6 : sk === 'gold' || sk === 'gold-shine' ? 7 : sk === 'art' ? 14 : sk === 'seal' ? 15 : 8, live = !view.reduce && gfx().on.ui, glow = live && (sk === 'gold-shine' || sk === 'art' || sk === 'seal'); if (m === 7 || bg[3] > 0) { G.add(M, x, y, w, h, m, m === 7 ? [bg[0], bg[1], bg[2], 1] : bg, al, { r, bw: Math.max(1, bw[0] || 1), col2: B ? c.bc[0] : [120, 104, 78, 0.55], sf: sk === 'panel' || glow ? 1 : 0, uv: [(x + M[4]) * (sk === 'art' ? 0.07 : 0.001), 0, 0, 0] }, C, gray); done = true; if (glow) SELF.moving = SELF.moving || 'slow'; } }
  if (!done) {
    if (bg[3] > 0 || B) G.add(M, x, y, w, h, 0, bg, al, { r, bw: c.grads ? 0 : B, col2: B ? c.bc[0] : null, sf: c.dash ? 1 : 0 }, C, gray);
    if (c.grads && !c.bgt) for (let i = c.grads.length - 1; i >= 0; i--) { const g = c.grads[i]; G.add(M, x, y, w, h, g.kind === 'linear' ? 4 : 5, [255, 255, 255, 1], al, { r, bw: i === 0 ? B : 0, col2: B ? c.bc[0] : null, uv: g.kind === 'linear' ? [Math.sin(g.ang), -Math.cos(g.ang), G.rampOf(g), 0] : [g.at[0], g.at[1], G.rampOf(g), 0] }, C, gray); }
  }
  if (!B && (bw[0] || bw[1] || bw[2] || bw[3])) { const e = (i, a, b, p, q) => bw[i] && c.bc[i][3] && G.add(M, a, b, p, q, 0, c.bc[i], al, r && i === 3 ? { r: [Math.min(r[0], p * 2), 0, 0, Math.min(r[3], p * 2)] } : NOO, C, gray); e(0, x, y, w, bw[0]); e(2, x, y + h - bw[2], w, bw[2]); e(3, x, y, bw[3], h); e(1, x + w - bw[1], y, bw[1], h); }
  if (sh) for (const s of sh) if (s.inset && s.spread) G.add(M, x, y, w, h, 0, NOCOL, al, { r, bw: s.spread, col2: s.col }, C, gray);
}
const tint = (G0) => { const S = G0.g.stops, k = (i) => { const t = Math.max(0, Math.min(1, (G0.x + i) / G0.w)); let j = 0; while (j < S.length - 2 && t > S[j + 1][1]) j++; const u = (t - S[j][1]) / (S[j + 1][1] - S[j][1] || 1); return S[j][0].map((v, q) => v + (S[j + 1][0][q] - v) * u); }; return k; };
export function text(M, x, y, g, xs, f, col, al, C, gray, tsh, tn) {
  const D = G.dpr, plain = M[1] === 0 && M[2] === 0 && M[0] === 1, sc = plain ? D : D * Math.max(1, Math.min(3, Math.ceil(Math.hypot(M[0], M[1]) * 2 - 0.2) / 2));
  const put = (dx, dy, cc, a, mono) => {
    for (let i = 0; i < g.length; i++) {
      if (g[i] === ' ') continue; const e = G.gl1(f, g[i], sc); if (!e) return;
      let px = x + xs[i] + dx, py = y + dy; if (plain) { px = Math.round((M[4] + px) * D) / D - M[4]; py = Math.round((M[5] + py) * D) / D - M[5]; }
      G.add(M, px + e.ox / sc, py + e.oy / sc, e.w / sc, e.h / sc, 1, mono ? cc : tn ? tn(xs[i]) : e.ic ? iconTint(cc, e.hue) : cc, a, { uv: [e.u0, e.v0, e.u1, e.v1], tex: e.p, sf: e.color && !mono ? 1 : 0 }, C, gray);
    }
  };
  if (tsh) for (let i = tsh.length - 1; i >= 0; i--) { const s = tsh[i]; if (!s.blur) put(s.x, s.y, s.col, al, true); else for (let k = 0; k < g.length; k++) { const e = g[k] !== ' ' && G.soft(f, g[k], s.blur); if (e) G.add(M, x + xs[k] + s.x + e.ox, y + s.y + e.oy, e.w, e.h, 1, s.col, al, { uv: e.uv, tex: e.p }, C, gray); } }
  put(0, 0, col, al, false);
}
export const line = (M, s, x, y, fs, fw, col, al, o = {}) => { const f = fontOf(fs, fw, false, o.ff), g = graphemes(s), xs = []; let w = 0; for (const q of g) { xs.push(w); w += gw(f, q) + (o.sp || 0); } text(M, o.mid ? x - w / 2 : x, y, g, xs, f, col, al, o.C || null, 0, o.sh); return w; };
const imgs = new Map();
function img(src) { if (src.startsWith('face:')) return portraitImage(src); if (src.startsWith('art:')) return artImage(src); let e = imgs.get(src); if (!e) { e = { im: new Image(), ok: false }; e.im.onload = () => { e.ok = true; SELF.dirtyPaint = true; SELF.onDirty(); }; e.im.src = src; if (imgs.size > 600) imgs.clear(); imgs.set(src, e); } return e.ok ? e.im : null; }
function svg(x, w, h, n) {
  const vb = (n.attrs.viewBox || `0 0 ${n.w} ${n.h}`).split(/[\s,]+/).map(Number), st = n.attrs.preserveAspectRatio === 'none', kx = w / vb[2], ky = h / vb[3], k = Math.min(kx, ky);
  if (st) x.setTransform(kx, 0, 0, ky, -vb[0] * kx, -vb[1] * ky); else x.setTransform(k, 0, 0, k, (w - vb[2] * k) / 2 - vb[0] * k, (h - vb[3] * k) / 2 - vb[1] * k);
  const go = (e, inh) => {
    if (!e.tag || e.off || e.cs?.display === 'none') return; const a = e.attrs, c = e.cs || {}, g = (p, q, d) => { const v = e.styleObj?.[q] ?? c[p] ?? a[q] ?? inh[q] ?? d; return v; };
    const s = { fill: g('fill', 'fill', '#000'), stroke: g('stroke', 'stroke', 'none'), strokeWidth: a.strokeWidth ?? e.styleObj?.strokeWidth ?? inh.strokeWidth ?? 1, op: (inh.op ?? 1) * (a.opacity ?? c.op ?? 1), dash: a.strokeDasharray ?? inh.dash, ve: a.vectorEffect ?? inh.ve };
    if (e.tag === 'g' || e.tag === 'svg') { const m = e.tag === 'g' && /translate\(\s*([-\d.e]+)[\s,]+([-\d.e]+)/.exec(a.transform || ''), cp = e.tag === 'g' && /url\(#(.+?)\)/.exec(a.clipPath || ''); if (m || cp) x.save(); if (m) x.translate(+m[1], +m[2]); if (cp) { const q = n.querySelectorAll('#' + cp[1])[0]?.children[0]; if (q?.attrs?.d) x.clip(new Path2D(q.attrs.d)); } for (const q of e.children) go(q, e.tag === 'svg' ? { ...s, op: 1, fill: a.fill ?? '#000' } : s); if (m || cp) x.restore(); return; }
    if (e.tag === 'text') { // 글: 테두리를 먼저, 글자를 위에
      x.globalAlpha = s.op; x.font = fontStr(+a.fontSize || 12, +a.fontWeight || 400, false, a.fontFamily === 'title'); x.textAlign = a.textAnchor === 'middle' ? 'center' : 'left'; const tx = +a.x || 0, ty = (+a.y || 0) + (+a.dy || 0), T0 = e.textContent, q = (v) => { const z = color(v, c.color); return `rgba(${z[0]},${z[1]},${z[2]},${z[3]})`; };
      if (s.stroke !== 'none') { x.lineJoin = 'round'; x.setLineDash([]); x.strokeStyle = q(s.stroke); x.lineWidth = +s.strokeWidth; x.strokeText(T0, tx, ty); } x.fillStyle = q(s.fill); x.fillText(T0, tx, ty); return;
    }
    let p = null; const v = (q) => +a[q] || 0;
    if (e.tag === 'path') p = new Path2D(a.d); else { p = new Path2D(); if (e.tag === 'line') { p.moveTo(v('x1'), v('y1')); p.lineTo(v('x2'), v('y2')); } else if (e.tag === 'rect') p.rect(v('x'), v('y'), v('width'), v('height')); else if (e.tag === 'circle') p.arc(v('cx'), v('cy'), v('r'), 0, 7); else if (/^poly/.test(e.tag)) { String(a.points).trim().split(/\s+/).forEach((q, i) => { const [X, Y] = q.split(',').map(Number); if (i) p.lineTo(X, Y); else p.moveTo(X, Y); }); if (e.tag === 'polygon') p.closePath(); } else return; }
    x.globalAlpha = s.op; const css = (q) => { const z = color(q, c.color); return `rgba(${z[0]},${z[1]},${z[2]},${z[3]})`; };
    if (s.fill !== 'none') { x.fillStyle = css(s.fill); x.fill(p, a.fillRule === 'evenodd' ? 'evenodd' : 'nonzero'); }
    if (s.stroke !== 'none') { x.strokeStyle = css(s.stroke); x.lineJoin = a.strokeLinejoin || 'round'; const f = s.ve === 'non-scaling-stroke' ? G.dpr / (st ? Math.sqrt(kx * ky) : k) : 1; x.setLineDash(s.dash ? String(s.dash).split(/[\s,]+/).map((q) => +q * f) : []); if (st) { const T = x.getTransform(), P2 = new Path2D(); P2.addPath(p, T); x.setTransform(1, 0, 0, 1, 0, 0); x.lineWidth = parseFloat(s.strokeWidth) * G.dpr; x.setLineDash(s.dash ? String(s.dash).split(/[\s,]+/).map((q) => +q * G.dpr) : []); x.stroke(P2); x.setTransform(T); } else { x.lineWidth = parseFloat(s.strokeWidth) * f; x.stroke(p); } }
  };
  go(n, {});
}
function field(n, d) { // 입력칸·미끄럼막대·네모칸
  const a = n.attrs, c = n.cs, M = d.M, al = d.al, C = d.C, ty = n.tag === 'select' ? 'select' : a.type || 'text', pl = c.bw[3] + R(c.p[3], 0);
  if (ty === 'range') {
    const lo = +(a.min ?? 0), hi = +(a.max ?? 100), t = hi > lo ? Math.max(0, Math.min(1, (+a.value - lo) / (hi - lo))) : 1, r = view.coarse ? 12 : 9, y = n.h / 2, W = n.w - r * 2;
    const bar = (w, col, sk) => G.add(M, r, y - 4, w, 8, sk, col, al, { r: [4, 4, 4, 4], bw: 1, col2: [90, 76, 54, 1] }, C, 0); bar(W, [20, 22, 28, 1], 8); if (W * t > 8) bar(W * t, [224, 170, 80, 1], 7);
    G.add(M, r + W * t - r, y - r, r * 2, r * 2, 3, [0, 0, 0, 0.6], al, { uv: [6, 0, 0, 2], r: [r, r, r, r] }, C, 0); G.add(M, r + W * t - r, y - r, r * 2, r * 2, 7, [255, 255, 255, 1], al, { r: [r, r, r, r], bw: 1 }, C, 0); return;
  }
  if (ty === 'checkbox' || ty === 'radio') { const s = Math.min(n.w, n.h), q = ty === 'radio' ? s / 2 : 5; G.add(M, (n.w - s) / 2, (n.h - s) / 2, s, s, a.checked ? 7 : 8, [38, 42, 50, 1], al, { r: [q, q, q, q], bw: 1.5, col2: [150, 126, 84, 1] }, C, 0); if (a.checked) line(M, ty === 'radio' ? '●' : '✓', n.w / 2, n.h / 2 + s * 0.3, s * 0.8, 700, [50, 28, 8, 1], al, { mid: true, C }); return; }
  box(M, 0, 0, n.w, n.h, c, { bg: c.bg, sh: c.sh }, C, al, 0);
  const f = fontOf(c.fs, c.fw, false), by = n.h / 2 + (f.asc - f.desc) / 2; let s = a.value ?? '', col = c.color;
  if (ty === 'select') { const o = n.querySelectorAll('option').find((q) => String(q.attrs.value) === String(n.value)); s = o ? o.textContent : ''; line(M, '▾', n.w - 18, by, c.fs, 400, [214, 178, 104, 1], al, { C }); }
  s = String(s); if (!s && a.placeholder) { s = a.placeholder; col = [150, 146, 134, 1]; }
  const Q = rectM(M, pl, 0, n.w - pl * 2, n.h); Q.push(0); const CC = cut(C, Q); const E = n.edit; let off = 0;
  if (E) { const w = (t) => { let q = 0; for (const g of graphemes(t)) q += gw(f, g); return q; }, v = String(a.value ?? ''), x0 = w(v.slice(0, E.a)), x1 = w(v.slice(0, E.b)); off = Math.max(0, x1 - (n.w - pl * 2 - 4)); E.hit = (px) => { let q = pl - off, i = 0; for (const g of graphemes(v)) { const gx = gw(f, g); if (px < q + gx / 2) break; q += gx; i += g.length; } return i; }; if (E.a !== E.b) G.add(M, pl + x0 - off, by - f.asc, x1 - x0, f.asc + f.desc, 0, [224, 176, 79, 0.35], al, NOO, CC, 0); else if (Math.floor(now / 530) % 2 === 0) G.add(M, pl + x1 - off, by - f.asc, 1.5, f.asc + f.desc, 0, [255, 224, 150, 1], al, NOO, CC, 0); SELF.moving = SELF.moving || 'slow'; }
  line(M, s, pl - off, by, c.fs, c.fw, col, al, { C: CC });
}
export function paint(g) {
  G = g; build(); const t = now / 1000; g.begin(view.w, view.h, view.dpr, t % 1000); let hole = false;
  const [qx, qy] = shake(now);
  let from = 0; for (let i = disp.length - 1; i >= 0; i--) { const n = disp[i].n; const z = n.cs?.skin === 'duel' && n.attrs.scene; if (z && (z.kind ? heroShut : duelShut)(z, now)) { from = i; hole = true; break; } } // 일기토나 등장 장면이 화면을 다 덮으면 그 뒤는 그리지 않음
  for (let di = from; di < disp.length; di++) {
    const d = disp[di], n = d.n, c = n.cs; if (c.vis === 'hidden' || d.al < 0.004) continue; let { M, C } = d; if (qx || qy) M = tr(M, qx, qy); if (C && C[2] - C[0] < 0.01) continue;
    if (M[1] === 0 && !c.sh) { const y0 = M[5] + (d.f ? d.f.y - 60 : -20) * M[3], y1 = M[5] + (d.f ? d.f.y + (d.f.h || 0) + 60 : n.h + 20) * M[3]; if (y0 > (C ? C[3] : view.h) || y1 < (C ? C[1] : 0)) continue; }
    if (d.f) {
      const f = d.f;
      if (f.k === 'bg') { if (c.bg[3] || c.bw.some((x) => x) || c.grads || c.sh) box(M, f.x, f.y, f.w, f.h, c, { sh: c.sh, bg: c.bg }, C, d.al, d.gray); continue; }
      if (f.cs.vis === 'hidden') continue; text(M, f.x, f.y, f.g, f.xs, f.f, f.cs.color, d.al, C, d.gray, f.cs.tsh, f.cs.bgt ? tint({ g: f.cs.grads[0], x: f.x, w: n.w }) : null);
      if (f.cs.under || f.cs.strike) G.add(M, f.x, f.y + (f.cs.under ? 2 : -f.f.fs * 0.32), f.w, 1, 0, f.cs.color, d.al, NOO, C, 0); continue;
    }
    if (d.bar) { bars(n, M, C, d.al); continue; }
    if (n.tag === 'canvas') { const q = mapShake(now, n.w, n.h); place(n, M, q); g.hole(M, n.w, n.h, C); hole = true; drawFx(g, 'under', now, M, C, q && [q[0], q[1], q[2], M[4] + n.w / 2, M[5] + n.h / 2]); continue; }
    if (n.tag === 'img') { const s = n.attrs.src, im = s && img(s); box(M, 0, 0, n.w, n.h, c, d.mo, C, d.al, d.gray); if (im) { const k = view.dpr * Math.max(1, Math.min(2, Math.ceil(Math.hypot(M[0], M[1]) - 0.05))), W = n.w * k, H = n.h * k, e = g.image(`${s.length}:${s.slice(-160)}|${Math.round(W)}|${Math.round(H)}`, im, W, H, c.fit === 'cover'); if (e) g.add(M, 0, 0, n.w, n.h, 2, [255, 255, 255, 1], d.al, { uv: [e.u0, e.v0, e.u1, e.v1], r: c.round ? c.br.map((v) => Math.min(R(v, n.w), n.w / 2)) : null, bw: c.bw[0], col2: c.bc[0] }, C, d.gray); } continue; }
    if (n.tag === 'svg') { box(M, 0, 0, n.w, n.h, c, d.mo, C, d.al, d.gray); const key = 'svg' + (n.sid = n.sid || ++sid), o = g.imgs.get(key); if (o && n.svgP !== SELF.pass) o.stale = true; n.svgP = SELF.pass; const e = g.image(key, (x, w, h) => svg(x, w, h, n), n.w * view.dpr, n.h * view.dpr); if (e) g.add(M, 0, 0, n.w, n.h, 2, [255, 255, 255, 1], d.al, { uv: [e.u0, e.v0, e.u1, e.v1] }, C, d.gray); continue; }
    if (n.tag === 'input' || n.tag === 'select') { field(n, { ...d, M }); if (n.focused && !n.edit) ring(n, M, C, d.al); continue; }
    if (c.skin === 'hero') { const live = !view.reduce && gfx().on.ui; drawHero(g, M[4], M[5], n.w, n.h, c.bg, d.al, C, t, live); if (live) SELF.moving = SELF.moving || 'slow'; continue; }
    if (c.skin === 'duel') { if (n.attrs.scene) { (n.attrs.scene.kind ? drawHeroScene : drawDuel)(g, n.attrs.scene, view.w, view.h, d.al, now); SELF.moving = true; } continue; }
    if (c.bg[3] || d.mo.bg[3] || c.grads || d.mo.sh || c.bw[0] || c.bw[1] || c.bw[2] || c.bw[3] || c.skin) box(M, 0, 0, n.w, n.h, c, d.mo, C, d.al, d.gray);
    if (n.focused && SELF.keyFocus) ring(n, M, C, d.al);
  }
  if (!hole) for (const n of maps) n.style.display = 'none';
  drawFx(g, 'over', now, [1, 0, 0, 1, 0, 0], null); g.flush();
  if (g.full) { g.clearGlyphs(); return 'again'; } if (g.redo) return 'again';
  return fxActive() ? true : SELF.moving;
}
let sid = 0; const maps = new Set();
const ring = (n, M, C, al) => { const r = n.cs.br.map((v) => R(v, n.h) + 2); G.add(M, -2, -2, n.w + 4, n.h + 4, 0, NOCOL, al, { r, bw: 2, col2: [255, 214, 120, 1] }, C, 0); };
function bars(n, M, C, al) { const [mx, my] = n.maxScroll(), c = n.cs, a = al * (now - (n.scT || -1e9) < 900 ? 0.75 : 0.28); if (my > 1 && /auto|scroll/.test(c.oy)) { const H = n.h - 8, h = Math.max(24, (H * n.h) / n.chh); G.add(M, n.w - 5, 4 + ((H - h) * n.sy) / my, 3, h, 0, [224, 184, 110, 1], a, { r: [1.5, 1.5, 1.5, 1.5] }, C, 0); } if (mx > 1 && /auto|scroll/.test(c.ox) && n.h > 60) { const W = n.w - 8, w = Math.max(24, (W * n.w) / n.cw); G.add(M, 4 + ((W - w) * n.sx) / mx, n.h - 5, w, 3, 0, [224, 184, 110, 1], a, { r: [1.5, 1.5, 1.5, 1.5] }, C, 0); } }
// 지도 캔버스: 화면 그림 바로 아래에 두고 그 자리만 뚫어 보여 줌
function place(n, M, q) { const e = n.real; maps.add(e); const f = q ? `translate(${q[0].toFixed(2)}px,${q[1].toFixed(2)}px) scale(${q[2].toFixed(4)})` : '', k = `${M[4]}|${M[5]}|${n.w}|${n.h}`; if (e._k !== k || !e.isConnected) { e._k = k; e._f = ''; e.style.cssText = `position:fixed;left:${M[4]}px;top:${M[5]}px;width:${n.w}px;height:${n.h}px;z-index:0;background:${n.styleObj?.background || 'none'};touch-action:none`; if (!e.isConnected) SELF.mount(e); } else if (e.style.display === 'none') e.style.display = ''; if ((e._f || '') !== f) { e._f = f; e.style.transform = f; } }

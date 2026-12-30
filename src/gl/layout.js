// 배치: 블록·줄글·flex·grid·표·겹침 자리를 계산해 칸마다 x,y(부모 상자 기준)·w·h를 정함
import { SELF, Node } from './node.js';
import { view, splitTop, len } from './css.js';
import { fontOf, fnt, gw, graphemes, canBreak } from './text.js';
import { tidy } from './wrap.js';

const R = (v, b) => (typeof v === 'function' ? v(b) : v); // 길이 풀기
const N = (v, b) => { const r = R(v, b ?? 0); return typeof r === 'number' ? r : 0; };
const isPos = (c) => c.pos === 'absolute' || c.pos === 'fixed';
const BLOCK = /^(block|flex|grid|table|list-item)$/;
const blockish = (d) => (d === 'inline-flex' ? 'flex' : d === 'inline-grid' ? 'grid' : d === 'inline-block' || d === 'inline' || /^table-/.test(d) ? 'block' : d);
let abs = new Set(), rolled = new Set();
const hor = (c) => c.bw[1] + c.bw[3] + N(c.p[1]) + N(c.p[3]);
// 이름 없는 상자: 줄글 묶음
const anon = (par, kids) => { const a = new Node('#anon'); a.anon = true; a.parent = par; a.kids = kids; a.cs = par.cs._anon || (par.cs._anon = { ...base(par.cs) }); return a; };
const base = (c) => ({ ...c, display: 'block', pos: 'static', z: null, m: [0, 0, 0, 0], p: [0, 0, 0, 0], bw: [0, 0, 0, 0], br: [0, 0, 0, 0], round: false, wd: 'auto', ht: 'auto', minw: 'auto', minh: 'auto', maxw: 'none', maxh: 'none', bg: [0, 0, 0, 0], grads: null, sh: null, op: 1, tf: null, anim: null, tran: null, skin: null, clip: false, ox: 'visible', oy: 'visible', grow: 0, shrink: 1, basis: 'auto', as: 'auto', order: 0, eli: c.eli && c.display !== 'flex', clamp: 0, filter: null, _anon: null });
const REPL = new Set(['img', 'canvas', 'input', 'select', 'svg']);

// 상자 나누기: 이 칸 안을 어떤 방식으로 놓을지 (한 번 셈해 두고 모양이 바뀔 때까지 씀)
export function boxes(n) {
  if (n._box) return n._box;
  const d = n.anon ? 'block' : n.flexd || n.cs.display, src = n.kids || [n._before, ...n.children, n._after].filter((c) => c && !c.off && (!c.tag || c.cs?.display !== 'none'));
  let r;
  if (REPL.has(n.tag)) r = { kind: 'repl' };
  else if (/flex|grid/.test(d)) {
    const out = [], pos = []; let run = [];
    const flush = () => { if (run.some((t) => /\S/.test(t.text))) { const a = anon(n, run); out.push(a); } run = []; };
    for (const c of src) { if (!c.tag) { run.push(c); continue; } if (isPos(c.cs)) { pos.push(c); continue; } flush(); c.flexd = blockish(c.cs.display); out.push(c); }
    flush(); out.sort((a, b) => a.cs.order - b.cs.order);
    r = { kind: /flex/.test(d) ? 'flex' : 'grid', items: out, pos };
  } else if (d === 'table') r = { kind: 'table', items: src.filter((c) => c.tag), pos: [] };
  else {
    const isB = (c) => c.tag && !isPos(c.cs) && BLOCK.test(c.cs.display);
    if (src.some(isB)) {
      const out = []; let run = [];
      const flush = () => { if (run.some((t) => (t.tag ? true : /\S/.test(t.text)))) out.push(anon(n, run)); run = []; };
      for (const c of src) { if (isB(c)) { flush(); c.flexd = null; out.push(c); } else if (c.tag && isPos(c.cs) && !run.length) out.push(c); else run.push(c); }
      flush(); r = { kind: 'block', items: out };
    } else r = { kind: 'inline', items: src };
  }
  return (n._box = r);
}
// 줄글 조각 목록
function inlineItems(n) {
  const out = []; let last = ' ';
  const go = (list, cs, own) => {
    for (const c of list) {
      if (!c.tag) {
        const ws = cs.ws, pre = ws === 'pre-line' || ws === 'pre-wrap' || ws === 'pre', f = fnt(cs);
        for (let g of graphemes(c.text)) {
          if (g === '\n' && pre) { while (out.length && out.at(-1).sp && ws === 'pre-line') out.pop(); out.push({ t: 'br', cs, f }); last = ' '; continue; }
          if (/^\s$/.test(g) && g !== '\u00a0') { g = ' '; if (last === ' ' && ws !== 'pre-wrap' && ws !== 'pre') continue; }
          const tn = cs.num === 'tabular-nums' && /^\d$/.test(g) ? gw(f, '0') : 0; out.push({ t: 'g', g, tn: tn && (tn - gw(f, g)) / 2, w: (tn || gw(f, g)) + cs.sp, cs, f, own, sp: g === ' ', nw: ws === 'nowrap' || ws === 'pre' }); last = g;
        }
        continue;
      }
      if (c.off || c.cs.display === 'none') continue;
      if (c.tag === 'br') { out.push({ t: 'br', cs, f: fnt(cs) }); last = ' '; continue; }
      if (isPos(c.cs)) { out.push({ t: 'abs', n: c }); continue; }
      if (c.cs.display === 'inline' && !REPL.has(c.tag)) {
        const a = N(c.cs.m[3]) , b = N(c.cs.m[1]); c.flexd = null; c.inl = true;
        out.push({ t: 'open', n: c, w: a + c.cs.bw[3] + N(c.cs.p[3]), own: c }); go([c._before, ...c.children, c._after].filter((x) => x && !x.off), c.cs, c); out.push({ t: 'close', n: c, w: b + c.cs.bw[1] + N(c.cs.p[1]), own: c });
      } else { c.inl = false; c.flexd = blockish(c.cs.display); out.push({ t: 'box', n: c, cs, own }); last = 'x'; }
    }
  };
  go(n.kids || boxes(n).items, n.cs, null);
  return out;
}
const items = (n) => (n._ip === SELF.pass ? n._it : ((n._ip = SELF.pass), (n._it = inlineItems(n))));
// 두 조각 사이에서 줄을 바꿔도 되는가
const brk = (a, b) => {
  if (a.t === 'g' && b.t === 'g') { if ((a.nw && b.nw) || (a.sp && b.g === '·') || a.g === '\u00a0' || b.g === '\u00a0') return false; return canBreak(a.g, b.g, b.cs.wb); } // 가운뎃점으로 줄을 시작하지 않게
  if (b.t === 'g' && b.sp) return false;
  const nw = (x) => (x.t === 'g' ? x.nw : x.cs.ws === 'nowrap'); return !(nw(a) && nw(b));
};
const dot = (a, b) => a.t === 'g' && b.t === 'g' && a.g === '·' && !a.nw && !/[\s\d·]/.test(b.g); // 「야마토·헝가리·신성로마」는 가운뎃점 뒤에서도 나눔
// ── 스스로 바라는 너비 [가장 좁게, 가장 넓게] (바깥 여백 뺀 상자 너비) ──
function want(n) {
  if (n._wp === SELF.pass) return n._w2;
  const c = n.cs, B = boxes(n), e = hor(c); let mn = 0, mx = 0;
  if (B.kind === 'repl') { const [w] = natural(n); mn = mx = w; }
  else if (B.kind === 'inline') {
    let cur = 0, word = 0, prev = null, tail = 0;
    for (const it of items(n)) {
      if (it.t === 'abs') continue;
      if (it.t === 'br') { mx = Math.max(mx, cur - tail); mn = Math.max(mn, word); cur = word = tail = 0; prev = null; continue; }
      let w = it.w, wm = it.w;
      if (it.t === 'box') { const q = outerWant(it.n); wm = q[0]; w = q[1]; }
      const solid = it.t === 'g' || it.t === 'box';
      if (solid && prev && brk(prev, it)) { mn = Math.max(mn, word); word = 0; }
      cur += w; if (!(it.sp && !it.nw)) word += wm; tail = it.sp ? it.w : solid ? 0 : tail; if (solid) prev = it;
    }
    mx = Math.max(mx, cur - tail); mn = Math.max(mn, word); if (c.ws === 'nowrap' && !B.items.some((x) => x.tag)) mn = mx;
  } else if (B.kind === 'flex' && c.fd.startsWith('row')) {
    const g = N(c.cg) * Math.max(0, B.items.length - 1); let a = 0, b = 0, bigMin = 0;
    for (const k of B.items) { const q = outerWant(k, true); a += q[0]; b += q[1]; bigMin = Math.max(bigMin, q[0]); }
    mn = c.fwrap ? bigMin : a + g; mx = b + g;
  } else if (B.kind === 'grid' && c.cols) {
    const tr = tracks(c.cols, 0, B.items.length, N(c.cg)), g = N(c.cg) * (tr.length - 1), place = cells(B.items, tr.length);
    const m1 = tr.map(() => 0), m2 = tr.map(() => 0);
    for (const p of place) if (p.cs === 1) { const q = outerWant(p.n), t = tr[p.c]; m1[p.c] = Math.max(m1[p.c], t.min === 'auto' || t.min === 'max' ? q[t.min === 'max' ? 1 : 0] : t.min); m2[p.c] = Math.max(m2[p.c], t.fix ? t.min : q[1]); }
    mn = m1.reduce((a, b) => a + b, g); mx = m2.reduce((a, b) => a + b, g);
  } else if (B.kind === 'table') { const T = tableCols(n); mn = T.mn.reduce((a, b) => a + b, 0); mx = T.mx.reduce((a, b) => a + b, 0); }
  else for (const k of B.items) if (!isPos(k.cs)) { const q = outerWant(k); mn = Math.max(mn, q[0]); mx = Math.max(mx, q[1]); }
  mn += e; mx += e;
  const px = (v) => typeof v === 'number';
  if (px(c.wd) && B.kind !== 'repl') mn = mx = c.pseudo ? c.wd + e : Math.max(c.wd, e);
  if (px(c.maxw)) { mn = Math.min(mn, c.maxw); mx = Math.min(mx, c.maxw); }
  if (px(c.minw)) { mn = Math.max(mn, c.minw); mx = Math.max(mx, c.minw); }
  n._wp = SELF.pass; return (n._w2 = [mn, mx]);
}
const outerWant = (n, flex) => { const c = n.cs, q = want(n), m = N(c.m[1]) + N(c.m[3]); let [a, b] = q; if (flex) { if (typeof c.basis === 'number' && c.basis) { b = Math.max(a, c.basis); if (!c.shrink) a = c.basis; } else if (c.clip && c.shrink) a = typeof c.minw === 'number' ? c.minw : 0; else if (typeof c.minw === 'number' && c.minw === 0) a = 0; if (!c.shrink) a = b; } return [a + m, b + m]; };
function natural(n) { // 그림·입력칸의 제 크기 [너비, 높이] (안쪽 여백 뺀 내용)
  const a = n.attrs, c = n.cs, px = (v) => (typeof v === 'number' ? v : null), e = hor(c), ev = c.bw[0] + c.bw[2] + N(c.p[0]) + N(c.p[2]);
  if (n.tag === 'input' && !/^(checkbox|radio|range)$/.test(a.type || '')) return [px(c.wd) != null ? c.wd - e : c.fs * 11, c.lh];
  if (n.tag === 'select') { const f = fnt(c); let w = 0; for (const o of n.querySelectorAll('option')) { let q = 0; for (const g of graphemes(o.textContent)) q += gw(f, g); w = Math.max(w, q); } return [w + 20, c.lh]; }
  const w = px(c.wd) != null ? c.wd - e : +a.width || (n.tag === 'svg' ? 300 : 16), h = px(c.ht) != null ? c.ht - ev : +a.height || (n.tag === 'svg' ? 150 : 16);
  return [w, h];
}
// ── 배치 ── n을 놓음. aw: 놓일 자리 너비(바깥 여백 포함), o.w/o.h: 정해 준 상자 크기, o.ch: 부모 안쪽 높이(정해졌을 때만), o.fit: 내용만큼만
export function lay(n, aw, o = {}) {
  const c = n.cs, key = `${SELF.pass}|${aw}|${o.w}|${o.h}|${o.ch}|${o.fit ? 1 : 0}`;
  if (n._k === key) return; n._k = key;
  const B = boxes(n), ph = c.bw[3] + N(c.p[3], aw), pt = c.bw[0] + N(c.p[0], aw), e = ph + c.bw[1] + N(c.p[1], aw), ev = pt + c.bw[2] + N(c.p[2], aw);
  const ml = N(c.m[3], aw), mr = N(c.m[1], aw), add = c.pseudo ? e : 0, addv = c.pseudo ? ev : 0;
  // 너비
  let w = o.w;
  if (w == null) {
    const cw = R(c.wd, aw);
    if (typeof cw === 'number') w = cw + add;
    else if (cw === 'max-content') w = want(n)[1]; else if (cw === 'min-content') w = want(n)[0];
    else if (B.kind === 'repl') w = natural(n)[0] + e;
    else if (o.fit || cw === 'fit-content' || c.display === 'table') { const q = want(n); w = Math.min(Math.max(q[0], aw - ml - mr), q[1]); } else w = aw - ml - mr;
    const mx = R(c.maxw, aw), mn = R(c.minw, aw); if (typeof mx === 'number') w = Math.min(w, mx); if (typeof mn === 'number') w = Math.max(w, mn);
  }
  w = Math.max(w, B.kind === 'repl' ? 0 : e);
  // 높이 (정해진 경우)
  let h = o.h ?? null;
  const maxh = o.ch == null && typeof c.maxh === 'function' ? 'none' : R(c.maxh, o.ch), minh = o.ch == null && typeof c.minh === 'function' ? 'auto' : R(c.minh, o.ch);
  const cl = (v) => { if (typeof maxh === 'number') v = Math.min(v, maxh); if (typeof minh === 'number') v = Math.max(v, minh); return v; };
  if (h == null) { const q = typeof c.ht === 'function' ? (o.ch == null ? 'auto' : c.ht(o.ch)) : c.ht; if (typeof q === 'number') h = cl(q + addv); }
  const iw = Math.max(0, w - e), ih = h == null ? null : Math.max(0, h - ev);
  n.w = w; n.frags = null; n.base = null; n.absKids = null;
  let ch = 0, cwid = 0;
  if (B.kind === 'repl') { ch = h == null ? natural(n)[1] : ih; if (n.tag === 'img' || n.tag === 'canvas' || n.tag === 'svg') { if (h == null && typeof c.wd !== 'number' && c.wd !== 'auto' && n.attrs.width && n.attrs.height) ch = (iw * n.attrs.height) / n.attrs.width; } else n.base = pt + ch / 2 - c.lh / 2 + baseIn(c); if (/^(checkbox|radio|range)$/.test(n.attrs.type || '')) n.base = null; cwid = iw; }
  else if (B.kind === 'inline') [cwid, ch] = layInline(n, iw, ph, pt);
  else if (B.kind === 'block') [cwid, ch] = layBlock(n, B, iw, ih, ph, pt);
  else if (B.kind === 'flex') [cwid, ch] = layFlex(n, B, iw, ih, ph, pt, minh, maxh, ev);
  else if (B.kind === 'grid') [cwid, ch] = layGrid(n, B, iw, ih, ph, pt, minh, ev);
  else [cwid, ch] = layTable(n, B, iw, ph, pt);
  if (h == null) h = cl(ch + ev);
  // 단추: 높이가 남으면 글을 세로 가운데로
  if (n.tag === 'button' && (B.kind === 'inline' || B.kind === 'block') && h - ev > ch + 0.01) { const d = (h - ev - ch) / 2; if (n.frags) shiftFrags(n, 0, d); else for (const k of B.items) k.y += d; if (n.base != null) n.base += d; }
  n.h = h; n.cw = cwid + N(c.p[1], aw) + N(c.p[3], aw); n.chh = ch + N(c.p[0], aw) + N(c.p[2], aw); n.aw = aw;
  if (c.clip && (n.sx || n.sy)) rolled.add(n); // 굴린 만큼은 배치가 다 끝난 뒤에 맞춤: 한 번에 여러 번 재는데(먼저 제 키로, 다음에 줄여서) 도중에 맞추면 굴린 자리가 0으로 돌아갔음
}
const baseIn = (c) => { const f = fnt(c); return (c.lh - f.asc - f.desc) / 2 + f.asc; };
const shiftFrags = (n, dx, dy) => { const seen = new Set(); for (const f of n.frags) { if (f.k === 'box') { f.n.x += dx; f.n.y += dy; } else { f.x += dx; f.y += dy; if (f.k === 'bg' && !seen.has(f.n)) { seen.add(f.n); f.n.x += dx; f.n.y += dy; } } } };
const addAbs = (c, par, x, y) => { c.stx = x; c.sty = y; c.stp = par; (par.absKids = par.absKids || []).push(c); abs.add(c); };
function layBlock(n, B, iw, ih, px, py) {
  let y = 0, prev = null, wd = 0; const c = n.cs;
  const bfc = n.anon || c.clip || c.bw[0] || N(c.p[0]) || n.flexd || isPos(c) || c.display === 'inline-block' || n === SELF.root;
  const bfcB = n.anon || c.clip || c.bw[2] || N(c.p[2]) || n.flexd || isPos(c) || c.display === 'inline-block' || c.ht !== 'auto';
  n.mt = N(c.m[0], iw); n.mb = N(c.m[2], iw);
  for (const k of B.items) {
    const kc = k.cs;
    if (isPos(kc)) { addAbs(k, n, px, py + y + Math.max(0, prev || 0)); continue; }
    k.mt = N(kc.m[0], iw); k.mb = N(kc.m[2], iw);
    lay(k, iw, { ch: ih });
    let gap = k.mt;
    if (prev != null) gap = Math.max(prev, k.mt, 0) + Math.min(prev, k.mt, 0); else if (!bfc) { n.mt = Math.max(n.mt, k.mt); gap = 0; }
    y += gap;
    const free = iw - k.w, l = kc.m[3], r = kc.m[1]; let x = N(l, iw); if (l === 'auto' && r === 'auto') x = Math.max(0, free / 2); else if (l === 'auto') x = Math.max(0, free - N(r, iw));
    k.x = px + x; k.y = py + y; rel(k, iw, ih); k.pb = n; y += k.h; prev = k.mb; wd = Math.max(wd, x + k.w);
    if (n.base == null && k.base != null) n.base = k.y + k.base;
  }
  if (prev != null) { if (bfcB) y += Math.max(0, prev); else n.mb = Math.max(n.mb, prev); }
  return [wd, Math.max(0, y)];
}
const rel = (k, bw, bh) => { const c = k.cs; if (c.pos !== 'relative') return; const l = R(c.left, bw), r = R(c.right, bw), t = R(c.top, bh || 0), b = R(c.bottom, bh || 0); k.x += typeof l === 'number' ? l : typeof r === 'number' ? -r : 0; k.y += typeof t === 'number' ? t : typeof b === 'number' ? -b : 0; };
// ── 줄글 ──
function layInline(n, iw, px, py) {
  const c = n.cs, its = items(n), frags = (n.frags = []), noWrap = c.ws === 'nowrap' || c.ws === 'pre'; let y = 0, wid = 0;
  for (const it of its) if (it.t === 'box') { const k = it.n; lay(k, iw, { fit: true }); it.w = k.w + N(k.cs.m[1], iw) + N(k.cs.m[3], iw); }
  // 줄 나누기
  const lines = []; let line = [], w = 0, lastB = -1, wB = 0, prev = null;
  // 꽉 채워 나눈 문단을, 줄 수는 그대로 두고 보기 좋은 자리에서 다시 나눔 (wrap.js). p0 문단이 시작된 조각 · l0 줄 · cuts 나눌 수 있는 자리
  let p0 = 0, l0 = 0, cuts = [], rough = c.clamp > 0 || c.ws === 'pre-wrap' || c.eli; const fine = !rough && !noWrap;
  const push = (l, hard) => { lines.push({ l, hard }); };
  const neat = (e) => {
    const n = lines.length - l0; if (fine && !rough && n > 1) { const B = tidy(its, p0, e, cuts, iw, n, c.ta === 'center'); if (B) { lines.length = l0; [p0, ...B].forEach((s, i) => { const z = B[i] ?? e; let q = s; if (i) while (q < z && its[q].sp) q++; push(its.slice(q, z), i === n - 1); }); } }
    p0 = e + 1; l0 = lines.length; cuts = []; rough = false;
  };
  for (let i = 0; i < its.length; i++) {
    const it = its[i];
    if (it.t === 'br') { push(line, true); neat(i); line = []; w = 0; lastB = -1; prev = null; line.brk = it; continue; }
    if (it.t === 'abs') { line.push(it); continue; }
    const solid = it.t !== 'open' && it.t !== 'close';
    if (solid && prev && (brk(prev, it) || dot(prev, it))) { // 여는 표시는 다음 줄로 데려감
      let z = i; while (z > p0 && its[z - 1].t === 'open') z--; if (z > p0 && !it.sp) cuts.push(z);
      let k = line.length; while (k > 0 && line[k - 1].t === 'open') k--; lastB = k; wB = w; for (let q = k; q < line.length; q++) wB -= line[q].w || 0;
    }
    if (it.sp && !line.some((z) => z.t === 'g' || z.t === 'box') && lines.length && !lines.at(-1).hard && c.ws !== 'pre-wrap') { prev = it; continue; }
    line.push(it); w += it.w;
    if (solid) prev = it;
    if (!it.sp && w > iw + 0.01) {
      if (lastB > 0) { const rest = line.splice(lastB); push(line, false); line = rest; w -= wB; lastB = -1; }
      else if (it.t === 'g' && it.cs.wb === 'keep-all' && line.length > 1) { const q = line[line.length - 2]; if (q.t === 'g' && !q.nw && canBreak(q.g, it.g, 'normal')) { rough = true; push(line.splice(0, line.length - 1), false); w = it.w; } } // 줄보다 긴 낱말
    }
  }
  if (line.some((z) => z.t !== 'abs') || !lines.length || (lines.at(-1).hard && line.length)) { push(line, true); neat(its.length); } else for (const z of line) if (z.t === 'abs') addAbs(z.n, n, px, py);
  const f0 = fnt(c), st = c.lh, sAsc = (st - f0.asc - f0.desc) / 2 + f0.asc; // 줄 기둥
  const openAt = new Map(), boxesOf = new Map(); let carried = [];
  const nl = c.clamp ? Math.min(c.clamp, lines.length) : lines.length;
  if (its.length === 0) return [0, 0];
  for (let li = 0; li < nl; li++) {
    let L = lines[li].l;
    let end = L.length; while (end > 0 && ((L[end - 1].t === 'g' && L[end - 1].sp && c.ws !== 'pre-wrap') || L[end - 1].t === 'close' || L[end - 1].t === 'abs')) { if (L[end - 1].t === 'g') { L = L.filter((_, i) => i !== end - 1); } end--; }
    if (!lines[li].hard && end > 2 && L[end - 1].g === '·' && L[end - 2].sp) { const q = end; L = L.filter((_, i) => i !== q - 1 && i !== q - 2); } // 줄 끝에 덩그러니 남는 「 ·」는 그리지 않음
    let lw = 0; for (const it of L) if (it.t !== 'abs') lw += it.w;
    // 말줄임
    const cut = (c.eli && c.clip && lw > iw + 0.5) || (c.clamp && li === nl - 1 && lines.length > nl);
    if (cut) { const dw = gw(f0, '…'); let k = 0, a = 0; while (k < L.length && a + (L[k].w || 0) <= iw - dw + 0.01) { a += L[k].w || 0; k++; } if (k === 0 && L[0]?.t === 'open') k = 1; const keep = L.slice(0, k), ls = [...keep].reverse().find((z) => z.t === 'g') || { cs: c, f: f0 }; keep.push({ t: 'g', g: '…', w: gw(ls.f, '…'), cs: ls.cs, f: ls.f, own: ls.own }); for (const z of L.slice(k)) if (z.t === 'close') keep.push({ ...z, w: 0 }); else if (z.t === 'box') { z.n.x = -99999; z.n.y = 0; z.n.pb = n; } L = keep; lw = a + dw; }
    // 높이
    let up = sAsc, dn = st - sAsc;
    const ext = (it) => {
      const k = it.n, m = k.cs, H = k.h + N(m.m[0], iw) + N(m.m[2], iw), va = m.va; let top; // 기준선에서 위로
      if (va === 'middle') top = H / 2 + f0.fs * 0.26; else { const b = k.base != null && !m.clip ? k.base + N(m.m[0], iw) : k.tag === 'button' && k.base != null ? k.base + N(m.m[0], iw) : H; top = b + (typeof len(va, m.fs) === 'number' && va !== 'baseline' ? len(va, m.fs) : 0); }
      it.up = top; return [top, H - top];
    };
    const mid = new Map();
    for (const it of L) {
      if (it.t === 'box') { const [a, b] = ext(it); up = Math.max(up, a); dn = Math.max(dn, b); }
      else if (it.t === 'g' || it.t === 'open') { const s = it.t === 'g' ? it.cs : it.n.cs; if (mid.has(s)) { it.dy = mid.get(s); continue; } const f = fnt(s), a = (s.lh - f.asc - f.desc) / 2 + f.asc; let dy = 0; if (s.va !== 'baseline' && s !== c && it.own) { const q = len(s.va, s.fs); dy = typeof q === 'number' ? -q : s.va === 'middle' ? a - s.lh / 2 - f0.fs * 0.26 : 0; } mid.set(s, dy); it.dy = dy; up = Math.max(up, a - dy); dn = Math.max(dn, s.lh - a + dy); }
    }
    let x = c.ta === 'center' ? Math.max(0, (iw - lw) / 2) : c.ta === 'right' || c.ta === 'end' ? Math.max(0, iw - lw) : 0;
    const by = y + up; wid = Math.max(wid, x + lw);
    if (n.base == null) n.base = py + by;
    const begin = (k, x0, first) => { const s = k.cs, f = fnt(s), fr = { k: 'bg', n: k, x: px + x0, y: py + by - f.asc - N(s.p[0]) - s.bw[0], w: 0, h: f.asc + f.desc + N(s.p[0]) + N(s.p[2]) + s.bw[0] + s.bw[2], first, last: false }; frags.push(fr); openAt.set(k, fr); };
    const finish = (k, x1, last) => { const fr = openAt.get(k); if (!fr) return; fr.w = px + x1 - fr.x; fr.last = last; let u = boxesOf.get(k); if (!u) { boxesOf.set(k, (u = [fr.x, fr.y, fr.x + fr.w, fr.y + fr.h])); } else { u[0] = Math.min(u[0], fr.x); u[1] = Math.min(u[1], fr.y); u[2] = Math.max(u[2], fr.x + fr.w); u[3] = Math.max(u[3], fr.y + fr.h); } openAt.delete(k); };
    for (const k of carried) begin(k, x, false);
    let run = null;
    for (const it of L) {
      if (it.t === 'g') { if (!run || run.cs !== it.cs || run.own !== it.own) { run = { k: 'text', x: px + x, y: py + by + (it.dy || 0), cs: it.cs, f: it.f, g: [], xs: [], w: 0, own: it.own, txt: n }; frags.push(run); } run.g.push(it.g); run.xs.push(px + x - run.x + (it.tn || 0)); run.w = px + x + it.w - run.x; x += it.w; continue; }
      if (it.t === 'abs') { addAbs(it.n, n, px + x, py + y); continue; }
      run = null;
      if (it.t === 'open') { begin(it.n, x + N(it.n.cs.m[3]), true); carried.push(it.n); x += it.w; it.n.pb = n; }
      else if (it.t === 'close') { x += it.w; finish(it.n, x - N(it.n.cs.m[1]), true); carried = carried.filter((k) => k !== it.n); }
      else { const k = it.n, m = k.cs; k.x = px + x + N(m.m[3], iw); k.y = py + by - it.up + N(m.m[0], iw); rel(k, iw, 0); k.pb = n; frags.push({ k: 'box', n: k }); x += it.w; }
    }
    for (const k of carried) finish(k, x, false);
    y += up + dn;
  }
  for (const [k, u] of boxesOf) { k.x = u[0]; k.y = u[1]; k.w = u[2] - u[0]; k.h = u[3] - u[1]; k.pb = n; k.base = null; }
  return [wid, y];
}
// ── flex ──
function layFlex(n, B, iw, ih, px, py, minh, maxh, ev) {
  const c = n.cs, row = c.fd.startsWith('row'), rev = c.fd.endsWith('reverse'), its = B.items, mg = N(row ? c.cg : c.rg, iw), cgp = N(row ? c.rg : c.cg, iw);
  for (const k of B.pos) addAbs(k, n, px, py);
  if (!its.length) return [0, 0];
  const M = (k, i) => N(k.cs.m[i], iw), aut = (k, i) => k.cs.m[i] === 'auto';
  const mainM = (k) => (row ? M(k, 1) + M(k, 3) : M(k, 0) + M(k, 2)), crossM = (k) => (row ? M(k, 0) + M(k, 2) : M(k, 1) + M(k, 3));
  const al = (k) => { const a = k.cs.as === 'auto' ? c.ai : k.cs.as; return a === 'normal' ? 'stretch' : a; };
  const main = row ? iw : ih; // 큰 방향 길이 (세로는 정해지지 않았을 수 있음)
  const S = its.map((k) => {
    const kc = k.cs; let base, mn, mx;
    if (row) {
      const bs = R(kc.basis, iw), wd = R(kc.wd, iw), q = want(k), rp = boxes(k).kind === 'repl';
      const pad = hor(kc);
      base = typeof bs === 'number' ? Math.max(bs, pad) : typeof wd === 'number' ? wd + (kc.pseudo ? pad : 0) : rp ? natural(k)[0] + pad : q[1];
      const a = R(kc.minw, iw); mn = typeof a === 'number' ? a : kc.clip ? 0 : Math.min(typeof wd === 'number' ? wd : Infinity, q[0]); mn = Math.max(mn, pad);
      const b = R(kc.maxw, iw); mx = typeof b === 'number' ? b : Infinity; if (typeof b === 'number' && typeof a !== 'number') mn = Math.min(mn, b);
      k._cw = null;
    } else {
      const st = al(k) === 'stretch' && !aut(k, 1) && !aut(k, 3); k._cw = st || boxes(k).kind === 'repl' && false ? undefined : 'fit';
      lay(k, iw, { ch: ih, fit: k._cw === 'fit' });
      const bs = ih == null && typeof kc.basis === 'function' ? 'auto' : R(kc.basis, ih); const content = k.h;
      const pad = kc.bw[0] + kc.bw[2] + N(kc.p[0], iw) + N(kc.p[2], iw);
      base = typeof bs === 'number' ? Math.max(bs, pad) : content;
      const a = R(kc.minh, ih ?? 0), b = kc.maxh === 'none' || (typeof kc.maxh === 'function' && ih == null) ? null : R(kc.maxh, ih); mn = typeof a === 'number' ? a : kc.clip ? 0 : content; mx = typeof b === 'number' ? b : Infinity; mn = Math.max(mn, pad);
    }
    return { k, base, mn, mx: Math.max(mx, mn), hyp: Math.max(mn, Math.min(Math.max(mx, mn), base)), size: 0, m: mainM(k) };
  });
  // 줄 나누기
  const lines = []; let cur = [], a = 0;
  for (const s of S) { const o = s.hyp + s.m; if (c.fwrap && main != null && cur.length && a + mg + o > main + 0.01) { lines.push(cur); cur = []; a = 0; } a += (cur.length ? mg : 0) + o; cur.push(s); } lines.push(cur);
  // 세로인데 높이가 안 정해졌으면 최소·최대 높이에 맞춤
  let tot = main; if (tot == null) { const sum = Math.max(...lines.map((l) => l.reduce((q, s) => q + s.hyp + s.m, mg * (l.length - 1)))); tot = sum; if (typeof maxh === 'number') tot = Math.min(tot, maxh - ev); if (typeof minh === 'number') tot = Math.max(tot, minh - ev); }
  for (const l of lines) {
    const g = mg * (l.length - 1), sumH = l.reduce((q, s) => q + s.hyp + s.m, g), grow = sumH < tot;
    for (const s of l) { s.fz = false; s.size = s.hyp; if ((grow ? s.k.cs.grow : s.k.cs.shrink) === 0 || (grow ? s.base > s.hyp : s.base < s.hyp)) s.fz = true; }
    for (let it = 0; it < 12; it++) {
      const un = l.filter((s) => !s.fz); if (!un.length) break;
      let free = tot - g - l.reduce((q, s) => q + s.m + (s.fz ? s.size : s.base), 0);
      const fs = un.reduce((q, s) => q + (grow ? s.k.cs.grow : s.k.cs.shrink * s.base), 0); if (grow && fs < 1) free *= fs;
      if (grow ? free < 0 : free > 0) free = 0;
      let viol = 0; for (const s of un) { const t = s.base + (fs ? (free * (grow ? s.k.cs.grow : s.k.cs.shrink * s.base)) / fs : 0); s.tgt = Math.max(s.mn, Math.min(s.mx, t)); s.v = s.tgt - t; viol += s.v; }
      for (const s of un) { s.size = s.tgt; if (Math.abs(viol) < 1e-6 || (viol > 0 ? s.v > 0 : s.v < 0)) s.fz = true; }
    }
  }
  // 교차 방향
  let cy = 0, wid = 0; const crossT = row ? ih : iw;
  const LS = lines.map((l) => {
    let up = 0, dn = 0, mxs = 0;
    for (const s of l) {
      const k = s.k;
      if (row) lay(k, iw, { w: s.size, ch: ih }); else { lay(k, iw, { h: Math.abs(s.size - k.h) > 0.01 || boxes(k).kind !== 'inline' ? s.size : undefined, ch: ih, fit: k._cw === 'fit' }); }
      const cs = (row ? k.h : k.w) + crossM(k);
      if (row && al(k) === 'baseline') { const b = M(k, 0) + (k.base ?? k.h); up = Math.max(up, b); dn = Math.max(dn, cs - b); } else mxs = Math.max(mxs, cs);
    }
    return { l, up, size: Math.max(mxs, up + dn) };
  });
  if (LS.length === 1 && !c.fwrap) { if (crossT != null) LS[0].size = crossT; else if (row) { if (typeof minh === 'number') LS[0].size = Math.max(LS[0].size, minh - ev); if (typeof maxh === 'number') LS[0].size = Math.min(LS[0].size, maxh - ev); } }
  else if (crossT != null) { const fr = crossT - LS.reduce((q, l) => q + l.size, cgp * (LS.length - 1)); if (fr > 0 && c.ac === 'stretch') for (const l of LS) l.size += fr / LS.length; else if (fr > 0 && c.ac === 'center') cy = fr / 2; }
  else if (row && typeof minh === 'number') { const fr = minh - ev - LS.reduce((q, l) => q + l.size, cgp * (LS.length - 1)); if (fr > 0) for (const l of LS) l.size += fr / LS.length; }
  for (const L of LS) {
    const { l } = L, used = l.reduce((q, s) => q + s.size + s.m, mg * (l.length - 1)); let free = tot - used, pos = 0, sp = mg;
    const autos = l.reduce((q, s) => q + (row ? +aut(s.k, 1) + +aut(s.k, 3) : +aut(s.k, 0) + +aut(s.k, 2)), 0);
    if (!autos) { const f = free; switch (c.jc) { case 'center': pos = f / 2; break; case 'flex-end': case 'end': pos = f; break; case 'space-between': if (f > 0 && l.length > 1) sp += f / (l.length - 1); break; case 'space-around': if (f > 0) { pos = f / l.length / 2; sp += f / l.length; } break; case 'space-evenly': if (f > 0) { pos = f / (l.length + 1); sp += pos; } break; default: if (rev) pos = 0; } }
    const each = autos && free > 0 ? free / autos : 0;
    for (const s of rev ? [...l].reverse() : l) {
      const k = s.k, A = al(k), i0 = row ? 3 : 0, i1 = row ? 1 : 2, c0 = row ? 0 : 3, c1 = row ? 2 : 1;
      const cAuto = +aut(k, c0) + +aut(k, c1);
      if (A === 'stretch' && !cAuto && row && k.cs.ht === 'auto' && boxes(k).kind !== 'repl') { let t = L.size - crossM(k); const a1 = R(k.cs.maxh, ih ?? 0), b1 = R(k.cs.minh, ih ?? 0); if (typeof a1 === 'number') t = Math.min(t, a1); if (typeof b1 === 'number') t = Math.max(t, b1); if (Math.abs(t - k.h) > 0.01) lay(k, iw, { w: s.size, h: t, ch: ih }); }
      const cs = (row ? k.h : k.w) + crossM(k), fr = L.size - cs; let off = M(k, c0);
      if (cAuto) off += Math.max(0, aut(k, c0) ? (cAuto === 2 ? fr / 2 : fr) : 0); else if (A === 'center') off += fr / 2; else if (A === 'flex-end' || A === 'end') off += fr; else if (A === 'baseline' && row) off += L.up - (M(k, 0) + (k.base ?? k.h));
      pos += M(k, i0) + (aut(k, i0) ? each : 0);
      if (row) { k.x = px + pos; k.y = py + cy + off; } else { k.x = px + cy + off; k.y = py + pos; }
      rel(k, iw, ih); k.pb = n;
      if (n.base == null && k.base != null) n.base = k.y + k.base;
      pos += s.size + M(k, i1) + (aut(k, i1) ? each : 0); wid = Math.max(wid, row ? pos : cy + off + k.w); L.end = pos; pos += sp;
    }
    cy += L.size + cgp;
  }
  cy -= cgp;
  return row ? [wid, cy] : [Math.max(wid, 0), Math.max(main == null ? tot : 0, ...LS.map((l) => l.end))]; // 최대 높이에 눌려도 줄일 수 없는 것이 넘치면 넘친 만큼까지가 내용 높이 (그래야 굴릴 수 있음)
}
// ── grid ──
function tracks(src, avail, count, gap) {
  const one = (t) => { if (t === 'auto') return { min: 'auto', max: 'auto' }; if (t === 'max-content') return { min: 'max', max: 'max' }; if (t === 'min-content') return { min: 'auto', max: 'min' }; if (/fr$/.test(t)) return { min: 'auto', fr: parseFloat(t) }; const m = /^minmax\((.*)\)$/.exec(t); if (m) { const [a, b] = splitTop(m[1], ','), A = one(a), Z = one(b); return { min: A.min, max: Z.fr ? undefined : Z.max, fr: Z.fr, fix: A.fix && Z.fix }; } const v = N(len(t, 16), avail); return { min: v, max: v, fix: true }; };
  const out = [];
  for (const t of splitTop(src, ' ')) {
    const m = /^repeat\((.*)\)$/.exec(t);
    if (!m) { out.push(one(t)); continue; }
    const [k, ...rest] = splitTop(m[1], ','), inner = splitTop(rest.join(','), ' ');
    let c = +k; if (Number.isNaN(c)) { const w = inner.reduce((q, x) => q + (typeof one(x).min === 'number' ? one(x).min : 0), 0); c = Math.max(1, Math.floor((avail + gap + 0.01) / (w + gap))); if (k === 'auto-fit') c = Math.max(1, Math.min(c, count)); }
    for (let i = 0; i < c; i++) for (const x of inner) out.push(one(x));
  }
  return out;
}
function cells(its, nc) { // 칸 자리: 지정된 것 먼저, 나머지는 차례로
  const out = [], busy = new Set(); let r = 0, c = 0;
  const span = (v, n) => { if (!v) return null; const p = v.split('/').map((x) => x.trim()); if (p[0].startsWith('span')) return { s: +p[0].slice(5) }; const a = +p[0]; if (p[1]) return p[1].startsWith('span') ? { a: a - 1, s: +p[1].slice(5) } : { a: a - 1, s: (+p[1] < 0 ? n + 2 + +p[1] : +p[1]) - a }; return { a: a - 1, s: 1 }; };
  const free = (y, x, s) => { for (let i = 0; i < s; i++) if (busy.has(y * 100 + x + i)) return false; return true; };
  const fixed = (n) => /^\d/.test(n.cs.gr || ''), at = new Map();
  for (const n of [...its.filter(fixed), ...its.filter((n) => !fixed(n))]) {
    const gc = span(n.cs.gc, nc), gr = span(n.cs.gr, 0), s = Math.min(gc?.s || 1, nc);
    let y, x;
    if (gr && gr.a != null) { y = gr.a; x = gc?.a ?? 0; }
    else if (gc && gc.a != null) { if (gc.a < c) r++; while (!free(r, gc.a, s)) r++; y = r; x = gc.a; r = y; c = x + s; }
    else { while (c + s > nc || !free(r, c, s)) { c++; if (c + s > nc) { c = 0; r++; } } y = r; x = c; c += s; }
    for (let i = 0; i < s; i++) busy.add(y * 100 + x + i);
    at.set(n, { n, r: y, c: x, cs: s });
  }
  for (const n of its) out.push(at.get(n));
  return out;
}
function layGrid(n, B, iw, ih, px, py, minh, ev) {
  const c = n.cs, cg = N(c.cg, iw), rg = N(c.rg, iw), T = tracks(c.cols || 'auto', iw, B.items.length, cg), P = cells(B.items, T.length);
  for (const k of B.pos) addAbs(k, n, px, py);
  if (!P.length) return [0, 0];
  const mw = (k) => N(k.cs.m[1], iw) + N(k.cs.m[3], iw);
  const sz = T.map((t) => (typeof t.min === 'number' ? t.min : 0)), lim = T.map((t) => (typeof t.max === 'number' ? t.max : t.fr ? Infinity : 0));
  const minC = (k) => { const a = R(k.cs.minw, iw); return (typeof a === 'number' ? a : k.cs.clip ? 0 : want(k)[0]) + mw(k); };
  for (const p of P) if (p.cs === 1) { const t = T[p.c], q = want(p.n), m = mw(p.n); if (t.min === 'auto') sz[p.c] = Math.max(sz[p.c], minC(p.n)); else if (t.min === 'max') sz[p.c] = Math.max(sz[p.c], q[1] + m); if (!t.fr && typeof t.max !== 'number') lim[p.c] = Math.max(lim[p.c], t.max === 'min' ? q[0] + m : q[1] + m); }
  T.forEach((t, i) => { if (lim[i] < sz[i]) lim[i] = sz[i]; });
  const gaps = cg * (T.length - 1); let free = iw - gaps - sz.reduce((a, b) => a + b, 0);
  for (let g = 0; g < 8 && free > 0.01; g++) { const op = T.map((t, i) => i).filter((i) => !T[i].fr && lim[i] - sz[i] > 0.001); if (!op.length) break; const s = free / op.length; for (const i of op) { const d = Math.min(s, lim[i] - sz[i]); sz[i] += d; free -= d; } }
  const frs = T.map((t, i) => i).filter((i) => T[i].fr);
  if (frs.length) { let act = [...frs]; const fixed = () => T.reduce((q, t, i) => q + (act.includes(i) ? 0 : sz[i]), 0); for (let g = 0; g < 8; g++) { const sum = act.reduce((q, i) => q + T[i].fr, 0), u = Math.max(0, iw - gaps - fixed()) / Math.max(sum, 1), bad = act.filter((i) => sz[i] > u * T[i].fr + 0.001); if (!bad.length) { for (const i of act) sz[i] = u * T[i].fr; break; } act = act.filter((i) => !bad.includes(i)); if (!act.length) break; } }
  else if (free > 0 && c.jc === 'normal') { const au = T.map((t, i) => i).filter((i) => T[i].max === 'auto'); for (const i of au) sz[i] += free / au.length; }
  const X = []; let x = 0; for (const s of sz) { X.push(x); x += s + cg; }
  if (c.jc === 'center' && free > 0) for (let i = 0; i < X.length; i++) X[i] += free / 2;
  const nr = Math.max(...P.map((p) => p.r)) + 1, RT = c.rows ? tracks(c.rows, ih ?? 0, 0, rg) : [], rh = Array(nr).fill(0), al = (k) => (k.cs.as === 'auto' ? c.ai : k.cs.as), jl = (k) => (k.cs.js === 'auto' ? c.ji : k.cs.js);
  for (const p of P) { let w = cg * (p.cs - 1); for (let i = 0; i < p.cs; i++) w += sz[p.c + i]; p.w = w; const k = p.n, st = jl(k) === 'stretch'; lay(k, w, { fit: !st, ch: null }); const t = RT[p.r]; if (t && typeof t.min === 'number') rh[p.r] = Math.max(rh[p.r], t.min); if (!(t && (t.fix || (t.min === 0 && ih != null)))) rh[p.r] = Math.max(rh[p.r], k.h + N(k.cs.m[0], w) + N(k.cs.m[2], w)); }
  const H = ih ?? (typeof minh === 'number' ? minh - ev : null);
  if (H != null) { const fr = H - rh.reduce((a, b) => a + b, rg * (nr - 1)), fi = rh.map((_, i) => i).filter((i) => RT[i]?.fr); if (fi.length) { if (ih != null) { const t = fi.reduce((q, i) => q + rh[i], 0) + fr; for (const i of fi) rh[i] = Math.max(0, t / fi.length); } } else if (fr > 0) { const au = rh.map((_, i) => i).filter((i) => !RT[i]?.fix); for (const i of au) rh[i] += fr / au.length; } }
  const Y = []; let y = 0; for (const s of rh) { Y.push(y); y += s + rg; }
  for (const p of P) {
    const k = p.n, w = p.w, h = rh[p.r], mv = N(k.cs.m[0], w) + N(k.cs.m[2], w), A = al(k), J = jl(k);
    if (A === 'stretch' && k.cs.ht === 'auto' && boxes(k).kind !== 'repl') { if (Math.abs(h - mv - k.h) > 0.01) { let t = h - mv; const a = R(k.cs.maxh, h); if (typeof a === 'number') t = Math.min(t, a); lay(k, w, { h: t, fit: J !== 'stretch', ch: h }); } }
    else if (typeof k.cs.ht === 'function') lay(k, w, { ch: h, fit: J !== 'stretch' });
    const fx = w - k.w - mw(k), fy = h - k.h - mv, al2 = k.cs.m[3] === 'auto', ar = k.cs.m[1] === 'auto';
    k.x = px + X[p.c] + N(k.cs.m[3], w) + (al2 && ar ? fx / 2 : al2 ? fx : J === 'center' ? fx / 2 : J === 'end' ? fx : 0); k.y = py + Y[p.r] + N(k.cs.m[0], w) + (A === 'center' ? fy / 2 : A === 'end' || A === 'flex-end' ? fy : 0); rel(k, w, h); k.pb = n;
    if (n.base == null && k.base != null) n.base = k.y + k.base;
  }
  return [x - cg, y - rg];
}
// ── 표 ──
const rowsOf = (n) => { const out = [], go = (k, g) => { for (const c of k.children) if (c.tag && !c.off && c.cs.display !== 'none') { if (c.tag === 'tr') out.push({ tr: c, g, td: c.els().filter((t) => t.cs.display !== 'none') }); else go(c, c); } }; go(n, null); return out; };
function tableCols(n) { const rows = rowsOf(n), nc = Math.max(1, ...rows.map((r) => r.td.length)), mn = Array(nc).fill(0), mx = Array(nc).fill(0); for (const r of rows) r.td.forEach((t, i) => { t.flexd = 'block'; const q = want(t); mn[i] = Math.max(mn[i], q[0]); mx[i] = Math.max(mx[i], q[1]); }); return { rows, mn, mx }; }
function layTable(n, B, iw, px, py) {
  const { rows, mn, mx } = tableCols(n), sum = (a) => a.reduce((p, q) => p + q, 0), S = sum(mx), m = sum(mn);
  const w = S <= iw ? mx.map((x) => x + ((iw - S) * x) / (S || 1)) : mn.map((x, i) => x + (Math.max(0, iw - m) * (mx[i] - x)) / (S - m || 1)); let y = 0;
  const gs = new Map();
  for (const r of rows) {
    let h = 0; r.td.forEach((t, i) => { lay(t, w[i], { w: w[i] }); h = Math.max(h, t.h); }); let x = 0;
    r.td.forEach((t, i) => { const d = t.cs.va === 'middle' ? (h - t.h) / 2 : 0; if (d > 0.01) lay(t, w[i], { w: w[i], h }), t.frags && shiftFrags(t, 0, d); t.x = x; t.y = 0; t.h = h; t.pb = r.tr; x += w[i]; });
    r.tr.w = x; r.tr.h = h; r.tr.pb = r.g || n; if (r.g) { let g = gs.get(r.g); if (!g) { gs.set(r.g, (g = { y, h: 0 })); r.g.x = px; r.g.y = py + y; r.g.w = x; r.g.pb = n; } r.tr.x = 0; r.tr.y = y - g.y; g.h = y + h - g.y; r.g.h = g.h; } else { r.tr.x = px; r.tr.y = py + y; }
    y += h;
  }
  return [sum(w), y];
}
// ── 전체 ──
SELF.layout = () => {
  abs = new Set(); rolled = new Set(); const root = SELF.root; root.x = root.y = 0; root.pb = null;
  lay(root, view.w, { w: view.w, h: view.h, ch: view.h });
  for (const n of abs) {
    const c = n.cs; n.flexd = blockish(c.display); n._box = n._box && n._box.kind ? n._box : null;
    let cb = root; if (c.pos === 'absolute') { cb = n.parent; while (cb && cb !== root && cb.cs.pos === 'static' && !cb.cs.tf) cb = cb.parent; cb = cb || root; }
    const b = cb.cs.bw, W = cb.w - b[1] - b[3], H = cb.h - b[0] - b[2]; n.pb = cb;
    const l = R(c.left, W), r = R(c.right, W), t = R(c.top, H), bo = R(c.bottom, H), num = (v) => typeof v === 'number';
    const ml = N(c.m[3], W), mr = N(c.m[1], W), mt = N(c.m[0], W), mb = N(c.m[2], W), o = { ch: H };
    // 제자리(자리값이 없을 때): 흐름 속 위치를 담는 칸 기준으로 옮김
    let sx = n.stx, sy = n.sty; for (let p = n.stp; p && p !== cb; p = p.pb) { sx += p.x; sy += p.y; }
    const av = W - (num(l) ? l : 0) - (num(r) ? r : 0);
    if (num(l) && num(r) && c.wd === 'auto' && boxes(n).kind !== 'repl') o.w = undefined; else o.fit = true;
    if (num(t) && num(bo) && c.ht === 'auto' && boxes(n).kind !== 'repl') { let h = H - t - bo - mt - mb; const mx = R(c.maxh, H); if (num(mx)) h = Math.min(h, mx); o.h = Math.max(0, h); }
    lay(n, num(l) || num(r) ? av : Math.max(0, W - (cb === root ? 0 : 0)), o);
    let x = num(l) ? b[3] + l + ml : num(r) ? b[3] + W - r - n.w - mr : sx + ml, y = num(t) ? b[0] + t + mt : num(bo) ? b[0] + H - bo - n.h - mb : sy + mt;
    if (num(l) && num(r) && c.m[3] === 'auto' && c.m[1] === 'auto') x = b[3] + l + Math.max(0, (av - n.w) / 2);
    if (!num(l) && !num(r) && n.stp?.cs && /flex/.test(n.stp.cs.display)) { const q = n.stp; if (q.cs.jc === 'center') x = sx + (q.w - hor(q.cs) - n.w) / 2; if (q.cs.ai === 'center' && !num(t) && !num(bo)) y = sy + (q.h - n.h) / 2 - q.cs.bw[0] - N(q.cs.p[0]); }
    n.x = x; n.y = y;
  }
  for (const n of rolled) { const [mx, my] = n.maxScroll(); if (n.sx > mx) n.sx = mx; if (n.sy > my) n.sy = my; }
  SELF.placed?.();
};

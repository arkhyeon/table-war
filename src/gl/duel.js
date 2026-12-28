// 일기토: 말을 달려와 부딪히는 맞대결. 시각표(duelPlan)를 먼저 짜 두고 그 시각 하나로 모두 그림. 들판과 말은 duelfield.js, 여기는 시각표·이름표·글씨·도장
import { view, color } from './css.js';
import { line } from './paint.js';
import { fontOf, textW } from './text.js';
import { weaponOf } from './weapon.js';
import { bakeField, drawIntro, drawField, pt, STEP, FALL, STICK } from './duelfield.js';
import { gfx } from '../gfx.js';
import { pref } from '../prefs.js';

const ID = [1, 0, 0, 1, 0, 0], WHITE = [255, 255, 255, 1];
const cl = (t, a = 0, b = 1) => Math.max(a, Math.min(b, t)), out = (t) => 1 - (1 - cl(t)) ** 3, io = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const at = (x, y, r = 0, sx = 1, sy = sx) => { const c = Math.cos(r), s = Math.sin(r); return [c * sx, s * sx, -s * sy, c * sy, x, y]; };

// ── 시각표(ms): 갈라진 화면에서 두 장수가 달려옴 → 합마다 돌격해 부딪히고(작은 한 방, 되받아치는 큰 한 방) 튕겨 나감 → 마지막 돌격에 한쪽이 말에서 떨어짐 ──
// runs: 돌격 한 번씩 {a 출발, c 맞닿음, r0~r1 튕겨 나감, back 양쪽이 밀려난 거리, lead 덜 밀린 쪽, slow 마지막 돌격(느린 동작), ko}
export function duelPlan(d, pid) {
  const me = d.bn === pid && d.an !== pid ? 1 : 0, n = d.rounds.length, Q = !!d.quick, T1 = Q ? 0 : 1500, blows = [], marks = [], runs = [], warp = []; let t = T1;
  const many = n > 3 ? 0.88 : 1, i0 = Q ? n - 1 : 0;
  const freeze = (b) => warp.push([b.at, b.at + b.F, 0]);
  for (let i = i0; i < n; i++) {
    const a = d.rounds[i], b = i ? d.rounds[i - 1] : [100, 100], got = [Math.max(0, b[0] - a[0]), Math.max(0, b[1] - a[1])], last = i === n - 1, win = !last ? null : d.winner ? (d.winner === d.a ? 0 : 1) : -1;
    const v2 = last && win >= 0 ? 1 - win : got[1] >= got[0] ? 1 : 0, v1 = 1 - v2, both = last && win < 0; // v2: 나중에(크게) 맞는 쪽. 마지막 합은 진 쪽
    const one = (when, v, o) => { const w = { at: when, v, by: 1 - v, dmg: got[v], hp0: b[v], hp1: a[v], crit: got[v] >= 30, seed: i * 2 + (v === v2 ? 1 : 0) + 1, slow: 0, ...o }; blows.push(w); return w; };
    const last2 = (from) => { const D = 900, k0 = 0.46, k1 = 0.87, c = from + D; runs.push({ a: from, c, slow: true, k0, k1, ko: true }); warp.push([from + D * k0, from + D * k1, 0.3]); return c; };
    marks.push({ at: t, n: i + 1, got, last });
    if (both) { const c = last2(t); for (const v of [0, 1]) one(c, v, { W: 420, D: 100, F: 200, ko: true, slow: 300, twin: true }); warp.push([c, c + 200, 0]); t = c; continue; }
    const c = t + (i === i0 ? 640 : 430 * many), slow = !last && got[v2] >= 30 ? 260 : 0, b1 = one(c, v1, { W: 190, D: 90, F: got[v1] >= 30 ? 100 : 80 }); freeze(b1);
    if (last) { // 한 번 부딪혀 떨어졌다가, 마지막 돌격
      const r0 = c + b1.F + 40, r1 = r0 + 400; runs.push({ a: t, c, r0, r1, back: [200, 200], lead: 1 - v1, first: i === i0 }); const k = last2(r1); one(k, v2, { W: 430, D: 100, F: 200, ko: true, slow: 330 }); warp.push([k, k + 200, 0]); t = k; continue;
    }
    const b2 = one(c + b1.F + 210 + slow, v2, { W: 130 + slow, D: 85, F: slow ? 150 : 95, slow }); freeze(b2); if (slow) warp.push([b2.at - 60 - slow, b2.at - 60, 0.35]);
    const r0 = b2.at + b2.F, r1 = r0 + (430 + (slow ? 90 : 0)) * many, P = 150 + got[v2] * 1.5; runs.push({ a: t, c, r0, r1, back: v2 ? [146, P] : [P, 146], lead: 1 - v2, first: i === i0 }); t = r1;
  }
  return { d, me, T0: T1, T1, blows, marks, runs, warp, ko: t, show: t + (Q ? 1230 : 1290), total: t + (Q ? 2400 : 3050), quick: Q };
}

// 시각표에 맞춘 소리와 진동: [언제(ms), 소리, 크기·좌우, 진동 이름]
export function duelCues(P, won) {
  const o = [[0, 'swing'], [175, 'duel', null, 'hit']], KF = P.ko + P.blows.at(-1).F;
  for (const b of P.blows) {
    if (b.slow) o.push([b.at - b.D - b.slow * 0.75, 'glint']);
    o.push([b.at - b.D - 20, 'duelSwing'], [b.at, b.ko ? 'duelKo' : b.crit ? 'duelCrit' : 'duelHit', { g: b.ko || b.crit ? 1 : 0.75 + b.dmg / 100 }, b.ko ? 'ko' : b.crit ? 'crit' : b.dmg >= 18 ? 'hit' : 'tick']);
  }
  // 말발굽: 한 걸음(다그닥)마다. 달려들수록 커지고, 부딪히면 땅을 긁으며 밀려남
  const hoof = (a, b, g0, g1, z) => { for (let w = a; w < b - 90; w += STEP) { const g = g0 + (g1 - g0) * (w - a) / Math.max(1, b - a); o.push([w, 'hoof', { g, pan: -0.25 }, z]); if (w + STEP * 0.37 < b - 60) o.push([w + STEP * 0.37, 'hoof2', { g: g * 0.8, pan: 0.25 }]); } };
  if (P.T1) hoof(210, P.T1, 0.55, 0.9);
  for (const r of P.runs) { hoof(r.a, r.slow ? r.a + (r.c - r.a) * r.k0 + 60 : r.c, 0.65, 1.1, 'hoof'); if (r.r1) o.push([r.r0 + 60, 'skid']); }
  o.push([KF + FALL, 'duelFall', null, 'crit'], [KF + STICK, 'stick'], [P.show, won || (won === null && P.d.winner) ? 'duelWin' : 'duelLose', null, 'crit']);
  return o.sort((a, b) => a[0] - b[0]);
}

// ── 자리 ── u: 들판 한 칸(말 등 높이의 1/100)이 몇 px인가, cy: 말 등이 놓이는 화면 높이, zo·zi: 멀리·부딪힐 때 배율, hz: 땅끝까지(들판 칸), slope: 달려오는 길의 기울기
function layout(W, H) {
  const P = H > W * 1.05, sat = view.sat || 0, sab = view.sab || 0, sal = view.sal || 0, sar = view.sar || 0, L = { P };
  if (P) {
    L.u = Math.min(W * 0.0042, H * 0.0021); L.ui = Math.min(W * 0.0046, H * 0.0021); L.cy = H * 0.505; L.fy = -88; L.zo = 0.52; L.zi = 0.90; L.ze = 0.90; L.ex = 32; L.ew = 26; L.el = 112; L.ep = 62; L.hz = 104; L.slope = 0.30; L.ge = H * 0.645; L.pw = Math.min(W * 0.62, 330); L.plate = [[12 + sal, H - sab - 152], [W - L.pw - 12 - sar, sat + 12]]; L.msg = [W / 2, H - sab - 46]; L.txt = H * 0.755;
    L.pane = [{ x: W * 0.39, y: H * 0.945 - sab * 0.6 }, { x: W * 0.61, y: H * 0.478 }]; L.card = [{ x: W - 14 - sar, y: H * 0.5 + 56, r: 1 }, { x: 14 + sal, y: sat + 12, r: 0 }];
  } else {
    L.u = Math.min(H * 0.0036, W * 0.0026); L.ui = Math.min(W * 0.0022, H * 0.0044); L.cy = H * 0.60; L.fy = -88; L.zo = 0.62; L.zi = 0.87; L.ze = 0.78; L.ge = H * 0.665; L.ex = 30; L.ew = 20; L.el = 156; L.ep = 92; L.hz = 86; L.slope = 0.12; L.pw = Math.min(W * 0.34, 380); L.plate = [[14 + sal, sat + 10], [W - L.pw - 14 - sar, sat + 10]]; L.msg = [W / 2, H - sab - 34]; L.txt = H * 0.80;
    L.pane = [{ x: W * 0.255, y: H * 0.925 }, { x: W * 0.745, y: H * 0.925 }]; L.card = [{ x: 18 + sal, y: sat + 14, r: 0 }, { x: W - 18 - sar, y: sat + 14, r: 1 }];
  }
  const dx = P ? W : -W * 0.14, dy = P ? -H * 0.10 : H, l = Math.hypot(dx, dy); L.cut = { x: W / 2, y: H / 2, n: [dy / l, -dx / l] }; return L; // 가르는 선에 수직인 방향 (내 쪽 → 상대 쪽)
}
const OUT = (c, w = 2) => [[w, 0], [-w, 0], [0, w], [0, -w], [w * 0.7, w * 0.7], [-w * 0.7, w * 0.7], [w * 0.7, -w * 0.7], [-w * 0.7, -w * 0.7], [0, w * 2]].map(([x, y]) => ({ x, y, blur: 0, col: c }));
const DARK = OUT([24, 8, 4, 1]), DARK3 = OUT([24, 8, 4, 1], 3), THIN = OUT([10, 6, 4, 0.95], 1);
// 긴 글을 폭에 맞춰 낱말 단위로 나눔
const wrap = (s, fs, fw, w) => { const f = fontOf(fs, fw, false, false), o = []; let l = ''; for (const q of s.split(' ')) { const n = l ? `${l} ${q}` : q; if (l && textW(f, n) > w) { o.push(l); l = q; } else l = n; } if (l) o.push(l); return o; };

// 긴 이름은 두 줄로
const two = (s) => { const w = s.split(' ').filter(Boolean); if ([...s].length <= 5 || w.length < 2) return [s]; let o = null, m = 99; for (let i = 1; i < w.length; i++) { const p = [w.slice(0, i).join(' '), w.slice(i).join(' ')], l = Math.max(p[0].length, p[1].length); if (l < m) { m = l; o = p; } } return o; };
// S: { plan, who:[내 쪽(왼쪽 아래), 상대(오른쪽 위)] {name, sub, hex, gen, wp}, t0, id, msg:[합마다], end:[큰 글, 작은 글], won }
export function drawDuel(g, S, W, H, al, now) {
  const L = layout(W, H), PL = S.plan; if (!S.F || S.W !== W || S.H !== H || S.boot !== g.boot) { g.flush(); bakeField(g, S, L, view.dpr); S.W = W; S.H = H; S.boot = g.boot; if (S.t0 == null) { S.t0 = performance.now() + 16; S.onStart?.(); } }
  const t = Math.max(0, now - S.t0); if (t > PL.total) return; const RM = view.reduce, still = RM || !pref('shake', true), q = gfx().q, blows = PL.blows, slot = (side) => side ^ PL.me;
  const kt = t - PL.ko, KF = blows.at(-1).F, tie = !PL.d.winner, loser = tie ? -1 : slot(PL.d.winner === PL.d.a ? 1 : 0), winner = tie ? -1 : 1 - loser, intro = t < PL.T1, N = L.cut.n;
  const E = PL.total - 260, wipe = t > E ? (() => { const q0 = (x, y) => x * N[0] + y * N[1], c = [q0(0, 0), q0(W, 0), q0(0, H), q0(W, H)], a = Math.min(...c), b = Math.max(...c); return mix(a, b, io((t - E) / 260)); })() : null; // 끝: 선 하나가 화면을 쓸고 지나가며 지도로 돌아감
  if (wipe != null) g.half([N[0], N[1], wipe]);
  const X = { q, RM, still, blows, slot, kt, KF, tie, winner, loser }, V = intro ? drawIntro(g, S, L, W, H, t, al, X) : drawField(g, S, L, W, H, t, al, X), { shx, shy } = V, blk = V.blk ? 1 : 0;
  if (wipe != null) { g.half(null); const M = at(N[0] * wipe + (W / 2 - N[0] * (W / 2 * N[0] + H / 2 * N[1])), N[1] * wipe + (H / 2 - N[1] * (W / 2 * N[0] + H / 2 * N[1])), Math.atan2(N[0], -N[1])), l = (W + H) * 1.2; g.add(M, -l / 2, -16, l, 32, 12, [255, 176, 70, 1], al * 0.8, { col2: [0, 0, 0, 0.2], sf: 3 }, null, 0); g.add(M, -l / 2, -3, l, 6, 12, [255, 246, 220, 1], al, { col2: [0, 0, 0, 0.9], sf: 0.5 }, null, 0); al *= cl(1 - (t - E) / 170); }
  const hp = [0, 1].map((i) => { let v = 100, w = 100, h = 0, f0 = blows.filter((b) => slot(b.v) === i); if (f0.length) v = w = f0[0].hp0; for (const b of f0) { const u = t - b.at; if (u >= 0) { v = b.hp1; w = mix(b.hp0, b.hp1, io((u - b.F - 200) / 380)); h = u; } } return { v, w, h, f0 }; }), st = t - PL.show;
  // ── 소개: 이름 ──
  if (intro) for (const i of [1, 0]) {
    const c = L.card[i], u = t - 430 - (1 - i) * 90, e = out(u / 260), a = al * cl(u / 120) * cl((PL.T1 - 60 - t) / 140), w = S.who[i]; if (a <= 0) continue; const N2 = w.lines || (w.lines = two(w.name)), nfs = Math.min(L.P ? 46 : 38, N2.length > 1 ? 32 : 99, (W * (L.P ? 0.42 : 0.24)) / Math.max(2, ...N2.map((s) => [...s].length))), nm = fontOf(nfs, 700, false, true), sb = fontOf(13, 700, false, false), nw = Math.max(...N2.map((s) => textW(nm, s))), sw = textW(sb, w.sub), bw = Math.max(nw, sw) + 56, dx = (1 - e) * (c.r ? 1 : -1) * W * 0.4, x0 = c.r ? c.x - bw + 30 : c.x - 30, lh = nfs * 1.08, yb = c.y + nfs * 0.86 + lh * (N2.length - 1), cc = S.rgb?.[w.hex] || ((S.rgb = S.rgb || {})[w.hex] = color(w.hex));
    g.add(ID, x0 + dx, c.y - 6, bw, yb - c.y + nfs * 0.22 + 38, 13, [10, 6, 8, 1], 0.72 * a, { uv: [i * 9 + 3, 0, 0, 0] }, null, 0); g.add(ID, x0 + dx + 14, yb + nfs * 0.22, bw - 28, 3, 13, cc, a, { uv: [i * 5 + 2, 0, 0, 0] }, null, 0);
    N2.forEach((s, k) => line(ID, s, (c.r ? c.x - textW(nm, s) : c.x) + dx, c.y + nfs * 0.86 + lh * k, nfs, 700, [255, 246, 226, 1], a, { ff: true, sh: DARK })); line(ID, w.sub, (c.r ? c.x - sw : c.x) + dx, yb + nfs * 0.22 + 20, 13, 700, [240, 220, 178, 1], a, { sh: [{ x: 0, y: 1, blur: 0, col: [0, 0, 0, 1] }] });
  }
  // ── 숫자 ──
  if (!intro && kt < KF + 700 && !blk) for (const b of blows) { const u = t - b.at; if (u < 0 || u > 900 || b.dmg <= 0) continue; const v = slot(b.v), big = b.crit || b.ko, fs = Math.round(Math.min(78, 25 + b.dmg * 1.05) * (L.P ? 1 : 0.95)), z = RM ? 1 : u < 60 ? mix(0.6, 1.75, u / 60) : mix(1.75, 1, out((u - 60) / 130)), a = al * cl((900 - u) / 220), R = V.A?.[v], p = b.ko && u > b.F ? [W * (v ? (L.P ? 0.74 : 0.66) : L.P ? 0.26 : 0.34), H * (L.P ? 0.27 : 0.36)] : R ? pt(V.K, R.x - R.s * (big ? 6 : 22), R.y - 214 * R.sc) : [W / 2, H / 2], hw = fs * (0.62 + 0.72 * z), x = cl(p[0], hw, W - hw), y = Math.max(p[1], L.plate[1][1] + (L.P ? 118 : 112)) - out(u / 900) * (L.P ? 22 : 10); line(at(x, y, v ? -0.10 : 0.08, z), `−${b.dmg}`, 0, fs * 0.36, fs, 900, v ? (big ? [255, 214, 70, 1] : [255, 240, 200, 1]) : big ? [255, 84, 60, 1] : [255, 160, 140, 1], a, { mid: true, ff: false, sh: big ? DARK3 : DARK }); }
  // ── 큰 글씨: 일기토 · 회심의 일격 ──
  const brush = (s, y, u, dur, col, o = {}) => { if (u < 0 || u > dur) return; const n = [...s].length, fs = Math.min(o.fs || 56, W * 0.84 / (n * 1.02)), bw = Math.min(W * 1.1, fs * (n + 2.4)), bh = fs * 1.75, i = out(u / 150), k = cl((dur - u) / 170), z = RM ? 1 : mix(1.9, 1, out((u - 40) / 130)), r = o.r ?? -0.07; g.add(at(W / 2 + shx, y + shy, r, i, 1), -bw / 2, -bh / 2, bw, bh, 13, col, 0.94 * k * al, { uv: [o.sd || 7, 0, 0, 0] }, null, 0); if (u > 40) line(at(W / 2 + shx, y + shy, r, z), s, 0, fs * 0.35, fs, 700, [255, 244, 214, 1], cl((u - 40) / 60) * k * al, { mid: true, ff: true, sp: fs * 0.06, sh: [{ x: 0, y: 3, blur: 0, col: [40, 6, 2, 0.95] }, { x: 0, y: 0, blur: 16, col: [255, 150, 50, 1] }] }); };
  const my = H * (L.P ? 0.487 : 0.5); brush('일기토', PL.quick ? H * (L.P ? 0.30 : 0.36) : my, t - (PL.quick ? 60 : 250), PL.quick ? 520 : 900, [146, 24, 16, 1], { fs: 56, r: L.P ? -0.10 : -0.07 });
  // 회심의 일격: 때린 쪽에 붙임 (내가 때리면 아래, 상대가 때리면 위). 두 장수와 이름표를 가리지 않는 자리
  for (const b of blows) if (b.crit && !b.ko) brush('회심의 일격!', !L.P ? H * 0.84 : slot(b.by) ? Math.max(H * 0.185, L.plate[1][1] + 132) : Math.min(H * 0.75, L.plate[0][1] - 50), t - b.at - b.F * 0.6, 720, [120, 20, 12, 1], { fs: 46, sd: b.seed * 3 });
  // 몇 합째인지
  for (const m of PL.marks) { const u = t - m.at, end = (PL.marks[PL.marks.indexOf(m) + 1]?.at ?? PL.ko) - m.at; if (u < 0 || u > end) continue; const z = RM ? 1 : mix(1.5, 1, out(u / 160)), x = L.P ? 16 + (view.sal || 0) : W / 2, y = L.P ? L.plate[1][1] + 34 : (view.sat || 0) + 40, lb = m.last ? '마지막 합' : `제 ${m.n}합`, lw = 0; if (blk) continue; line(at(x + shx * 0.4, y + shy * 0.4, 0, z), lb, -lw, 0, L.P ? 20 : 24, 700, [255, 214, 120, 1], al * cl(u / 90) * cl((end - u) / 90), { ff: true, mid: !L.P, sh: THIN }); }
  // ── 이름표와 체력 ──
  const pk = blk || intro ? 0 : kt > KF + 240 ? cl(1 - (kt - KF - 240) / 200) : 1, tp = t - PL.T1; if (pk > 0) for (const i of [0, 1]) {
    const e = out((tp - 60 - i * 60) / 260), wq = S.who[i], left = i === 0, h0 = hp[i], hu = h0.h, jo = hu > 0 && hu < 320 && !RM ? Math.sin(hu * 0.09) * 6 * (1 - hu / 320) : 0, x0 = L.plate[i][0] + (left ? -1 : 1) * (1 - e) * L.pw * 1.2 + jo, y0 = L.plate[i][1] + jo * 0.4, w = L.pw, a = al * pk * e; if (e <= 0) continue;
    g.add(ID, x0 - 26, y0 - 8, w + 52, 92, 13, [8, 6, 8, 1], 0.62 * a, { uv: [i * 9 + 3, 0, 0, 0] }, null, 0);
    const nfs = Math.min(29, (w - 8) / Math.max(4, [...wq.name].length) * 0.98), tx = left ? x0 + 4 : x0 + w - 4, nm = fontOf(nfs, 700, false, true), nw = textW(nm, wq.name), sb = fontOf(12, 700, false, false), sw = textW(sb, wq.sub), sf = Math.min(12, 12 * (w - 8) / Math.max(1, sw));
    line(ID, wq.name, left ? tx : tx - nw, y0 + 27, nfs, 700, [255, 246, 226, 1], a, { ff: true, sh: THIN }); line(ID, wq.sub, left ? tx : tx - sw * sf / 12, y0 + 45, sf, 700, [236, 214, 170, 1], a, { sh: [{ x: 0, y: 1, blur: 0, col: [0, 0, 0, 1] }] });
    const bh = 15, by = y0 + 53, fill = out((tp - 160) / 380), hv = cl(h0.v / 100) * fill, hw = cl(h0.w / 100) * fill, sk = left ? -0.32 : 0.32, M = [1, 0, sk, 1, x0 + (left ? 8 : 0), by], bw = w - 12, col = h0.v > 50 ? [96, 206, 112, 1] : h0.v > 25 ? [244, 190, 60, 1] : [232, 74, 58, 1], X = (k) => (left ? 0 : bw * (1 - k)), r2 = [2, 2, 2, 2];
    g.add(M, -2, -2, bw + 4, bh + 4, 0, [16, 10, 8, 1], a, { r: r2, bw: 1.5, col2: [214, 172, 96, 1] }, null, 0); g.add(M, 0, 0, bw, bh, 0, [70, 16, 14, 1], a, { r: r2 }, null, 0);
    if (hw > hv) g.add(M, X(hw), 0, bw * hw, bh, 0, hu < 260 ? WHITE : [255, 226, 150, 1], a, { r: r2 }, null, 0);
    if (hv > 0) { g.add(M, X(hv), 0, bw * hv, bh, 0, col, a, { r: r2 }, null, hu > 0 && hu < 110 ? 1.8 : 0); g.add(M, X(hv), 1, bw * hv, bh * 0.42, 0, [255, 255, 255, 0.34], a, { r: r2 }, null, 0); g.add(M, X(hv), bh * 0.72, bw * hv, bh * 0.28, 0, [0, 0, 0, 0.22], a, { r: r2 }, null, 0); }
    const num = String(Math.round(h0.v * fill)); line(ID, num, left ? x0 + w - 8 - textW(fontOf(17, 900, false, false), num) : x0 + 8, y0 + 46, 17, 900, h0.v > 25 ? [255, 250, 236, 1] : [255, 140, 120, 1], a, { sh: THIN });
  }
  // ── 한마디 ──
  if (pk > 0) { const i = PL.marks.findLastIndex((m) => t >= m.at), m = PL.marks[i], b2 = blows.filter((b) => b.at >= m.at)[1] || blows.at(-1), s = S.msg[i], u = t - b2.at; if (s && u > 0 && (L.P || !b2.crit || b2.ko)) { const fs = Math.min(17, (W - 32) / Math.max(10, [...s].length * 0.92)); line(ID, s, L.msg[0], L.msg[1] + (1 - out(u / 160)) * 8, fs, 800, [255, 240, 214, 1], al * pk * cl(u / 120), { mid: true, sh: THIN }); } }
  // ── 승부 ──
  if (kt > KF + 420) {
    const u = kt - KF - 420, a = al * cl(u / 200), y = L.txt, dark = S.won === false; g.add(ID, -20, y - 46, W + 40, 128, 13, dark ? [18, 16, 26, 1] : [60, 14, 8, 1], 0.78 * a, { uv: [21, 0, 0, 0] }, null, 0);
    const fs = Math.min(36, (W - 40) / Math.max(5, [...S.end[0]].length)); line(ID, S.end[0], W / 2, y + 4 + (1 - out(u / 260)) * 14, fs, 700, dark ? [226, 214, 220, 1] : [255, 236, 190, 1], a, { mid: true, ff: true, sh: THIN });
    wrap(S.end[1], 15, 700, W - 44).slice(0, 3).forEach((s, i) => line(ID, s, W / 2, y + 32 + i * 21, 15, 700, [240, 222, 190, 1], a * cl((u - 160) / 200), { mid: true, sh: [{ x: 0, y: 1, blur: 0, col: [0, 0, 0, 1] }] }));
  }
  if (st > -90) { // 도장
    const u = st + 90, k = cl(u / 90), z = RM ? 1 : mix(3.2, 1, k * k), a = al * cl(u / 50), tx = tie ? '무' : S.won === false ? '패' : '승', sz = Math.min(96, W * 0.24, H * 0.24), X = L.P ? W * (tie ? 0.5 : 0.82) : W * (tie ? 0.5 : 0.80), Y = L.P ? H * (tie ? 0.30 : 0.27) : H * (tie ? 0.30 : 0.36), col = tie ? [92, 84, 78, 1] : S.won === false ? [52, 50, 74, 1] : [178, 30, 22, 1], M = at(X + shx, Y + shy, -0.16, z);
    if (u > 90 && u < 620 && !RM) { const w = (u - 90) / 530, q2 = sz * (0.9 + 1.0 * out(w)); g.add(at(X, Y, 0.3), -q2, -q2, q2 * 2, q2 * 2, 24, [120, 96, 76, 1], al * (1 - w) * 0.8, { bw: 0.34, col2: [230, 208, 170, 1], uv: [5, 0, 0, 0] }, null, 0); }
    g.add(M, -sz / 2 + 3, -sz / 2 + 5, sz, sz, 3, [0, 0, 0, 0.6], a, { uv: [10, 0, 0, 3], r: [8, 8, 8, 8] }, null, 0); g.add(M, -sz / 2, -sz / 2, sz, sz, 27, col, a, { col2: [255, 232, 205, 1], uv: [3.3, 0, 0, 0] }, null, 0); line(M, tx, 0, sz * 0.24, sz * 0.66, 700, [255, 238, 214, 1], a, { mid: true, ff: true });
  }
  if (t > 500) line(ID, kt > KF ? '화면을 누르면 닫힙니다' : '화면을 누르면 결과로', W / 2, H - (view.sab || 0) - 16, 11, 600, [255, 255, 255, 1], al * 0.45, { mid: true });
}
// 화면을 다 덮어 뒤가 안 보이는 동안 (paint.js가 뒤에 있는 것을 그리지 않게)
export const duelShut = (S, now) => S?.t0 != null && now - S.t0 > 230 && now - S.t0 < S.plan.total - 270;
export { weaponOf };

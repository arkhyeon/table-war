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
  const o = [[0, 'swing'], [230, 'duel', null, 'hit']], KF = P.ko + P.blows.at(-1).F;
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

// ── 자리 ── u: 들판 한 칸(말 등 높이의 1/100)이 몇 px인가, cy: 말 등이 놓이는 화면 높이, zo·zi: 멀리·부딪힐 때 배율, hz: 땅끝까지(들판 칸), slope: 달려오는 길의 기울기, top·bot: 위아래 검은 띠
function layout(W, H, k) {
  const P = H > W * 1.05, sat = (view.sat || 0) / k, sab = (view.sab || 0) / k, sal = (view.sal || 0) / k, sar = (view.sar || 0) / k, L = { P, fx: 24, sal, sar, sab };
  if (P) {
    L.top = sat + 86; L.bot = sab + 36; const M = (L.top + H - L.bot) / 2, h = H - L.top - L.bot;
    L.u = Math.min(W * 0.0042, h * 0.0029); L.ui = Math.min(W * 0.0086, H * 0.0043); L.cy = M + h * 0.05; L.fy = -88; L.zo = 0.62; L.zi = 1.04; L.ze = 0.95; L.ex = 34; L.ew = 24; L.el = 84; L.ep = 66; L.hz = 70; L.slope = 0.12; L.ge = M + h * 0.21;
    L.vx = W / 2; L.vy = sat + 10; L.pw = Math.min((W - 32 - sal - sar) / 2, 215); L.msg = [W / 2, H - L.bot - 22]; L.txt = H - L.bot - 62;
    L.pane = [{ x: W * 0.47, y: H * 0.775 - sab * 0.4 }, { x: W * 0.53, y: H * 0.27 + sat * 0.35 }]; L.card = [{ x: W - 20 - sar, y: H * 0.5 + 62, r: 1 }, { x: 20 + sal, y: sat + 40, r: 0 }];
  } else {
    L.top = sat + 50; L.bot = sab + 36; const M = (L.top + H - L.bot) / 2, h = H - L.top - L.bot;
    L.u = Math.min(h * 0.0047, W * 0.0026); L.ui = Math.min(W * 0.0036, H * 0.0084); L.cy = M + h * 0.045; L.fy = -88; L.zo = 0.74; L.zi = 1.0; L.ze = 0.86; L.ge = M + h * 0.36; L.ex = 30; L.ew = 20; L.el = 132; L.ep = 84; L.hz = 64; L.slope = 0.06;
    L.vx = (W + sal - sar) / 2; L.vy = sat + 7; L.pw = Math.min((W - 32 - sal - sar) / 2, 380); L.msg = [W / 2, H - sab - 13]; L.txt = H - L.bot - 44;
    L.pane = [{ x: W * 0.245, y: H * 0.56 }, { x: W * 0.755, y: H * 0.56 }]; L.card = [{ x: 24 + sal, y: H - sab - 58, r: 0 }, { x: W - 24 - sar, y: H - sab - 58, r: 1 }];
  }
  const dx = P ? W : -W * 0.14, dy = P ? -H * 0.10 : H, l = Math.hypot(dx, dy); L.cut = { x: W / 2, y: H / 2, n: [dy / l, -dx / l] }; return L; // 가르는 선에 수직인 방향 (내 쪽 → 상대 쪽)
}
// 글씨: 뼈빛 명조에 옅은 그늘만
const BONE = [238, 229, 210, 1], DIM = [176, 160, 132, 1], BLOOD = [206, 58, 40, 1], BRASS = [178, 146, 92, 1], NIGHT = [7, 5, 5, 1], SOFT = [{ x: 0, y: 1, blur: 2, col: [0, 0, 0, 0.9] }, { x: 0, y: 2, blur: 12, col: [0, 0, 0, 0.8] }], SOFT2 = [{ x: 0, y: 2, blur: 4, col: [0, 0, 0, 0.9] }, { x: 0, y: 3, blur: 22, col: [0, 0, 0, 0.85] }];
// 긴 글을 폭에 맞춰 낱말 단위로 나눔
const wrap = (s, fs, fw, w) => { const f = fontOf(fs, fw, false, false), o = []; let l = ''; for (const q of s.split(' ')) { const n = l ? `${l} ${q}` : q; if (l && textW(f, n) > w) { o.push(l); l = q; } else l = n; } if (l) o.push(l); return o; };
// 긴 이름은 두 줄로
const two = (s) => { const w = s.split(' ').filter(Boolean); if ([...s].length <= 5 || w.length < 2) return [s]; let o = null, m = 99; for (let i = 1; i < w.length; i++) { const p = [w.slice(0, i).join(' '), w.slice(i).join(' ')], l = Math.max(p[0].length, p[1].length); if (l < m) { m = l; o = p; } } return o; };
const box = (g, x, y, w, h, col, al) => g.add(ID, x, y, w, h, 0, col, al, {}, null, 0);
const SHUT = 240, OUT = 210; // 처음 어두워지는 데 · 끝에 어두워졌다가 지도로 밝아지는 데 걸리는 시간(ms)
// S: { plan, who:[내 쪽(왼쪽 아래), 상대(오른쪽 위)] {name, sub, hex, gen, wp}, t0, id, msg:[합마다], end:[큰 글, 작은 글], won }
export function drawDuel(g, S, W, H, al, now) { // 태블릿·PC처럼 큰 화면에서는 글씨까지 함께 키움
  const k = cl(H > W * 1.05 ? Math.min(W / 400, H / 790) : Math.min(W / 880, H / 420), 1, 1.9); if (k < 1.03) { scene(g, S, W, H, al, now, 1); return; }
  g.lens(W / k, H / k, view.dpr * k); scene(g, S, W / k, H / k, al, now, k); g.lens(W, H, view.dpr);
}
function scene(g, S, W, H, al, now, zoom) {
  const L = layout(W, H, zoom), PL = S.plan;
  if (!S.F || S.W !== W || S.H !== H || S.boot !== g.boot) { bakeField(g, S, L, view.dpr * zoom, gfx().q); S.W = W; S.H = H; S.boot = g.boot; S.ready = 0; if (S.tb == null) S.tb = now; }
  // 막이 내리는 동안 그림을 조금씩 굽고, 다 구워지면 막 뒤에서 한 번 그려 본 뒤(붓과 그림판이 처음 쓰일 때 멈칫하는 것을 숨김) 시작
  const u = now - S.tb; if (!S.ready && (u > 30 || S.t0 != null)) { g.flush(); if (S.bake(S.t0 != null ? 1e9 : u < SHUT ? 7 : u < 520 ? 12 : 22)) S.ready = 1; if (S.t0 == null) { title(g, S, W, H, al, u, 1); return; } }
  const warm = S.t0 == null && u >= SHUT && S.ready === 1; if (S.t0 == null && !warm) { if (S.ready === 2) { S.t0 = performance.now() + 16; S.onStart?.(); } else { title(g, S, W, H, al, u, 1); return; } }
  const t = warm ? PL.T1 + 500 : Math.max(0, now - S.t0); if (t > PL.total) { if (g.sheetKey) { g.flush(); g.sheet(null); } return; } const RM = view.reduce, still = RM || !pref('shake', true), q = gfx().q, blows = PL.blows, slot = (side) => side ^ PL.me;
  const E = t - (PL.total - OUT * 2); if (E > OUT) { box(g, 0, 0, W, H, NIGHT, al * cl(2 - E / OUT)); return; } // 끝: 어두워졌다가 지도로
  const kt = t - PL.ko, KF = blows.at(-1).F, tie = !PL.d.winner, loser = tie ? -1 : slot(PL.d.winner === PL.d.a ? 1 : 0), winner = tie ? -1 : 1 - loser, intro = t < PL.T1;
  if (intro && t < 280) { box(g, 0, 0, W, H, NIGHT, al); title(g, S, W, H, al, 9e3, 1 - t / 170); }
  const X0 = { q, RM, still, bk: g.dpr / Math.max([1.25, 1, 0.8][q], g.dpr / 2), blows, slot, kt, KF, tie, winner, loser }; if (warm) { S.ready = 2; if (PL.T1) drawIntro(g, S, L, W, H, 600, al, X0); drawField(g, S, L, W, H, t, al, X0); box(g, 0, 0, W, H, NIGHT, 1); title(g, S, W, H, al, u, 1); return; }
  const V = intro ? drawIntro(g, S, L, W, H, t, al, X0) : drawField(g, S, L, W, H, t, al, X0), { shx, shy } = V, blk = V.blk ? 1 : 0;
  const hp = [0, 1].map((i) => { let v = 100, w = 100, h = 0, d = 0; const f0 = blows.filter((b) => slot(b.v) === i); if (f0.length) v = w = f0[0].hp0; for (const b of f0) { const u = t - b.at; if (u >= 0) { v = b.hp1; w = mix(b.hp0, b.hp1, io((u - b.F - 240) / 420)); h = u; d = b.dmg; } } return { v, w, h, d }; }), st = t - PL.show;
  // ── 위아래 검은 띠 ──
  const bar = intro ? 0 : PL.quick ? 1 : out((t - PL.T1) / 320); if (bar > 0) { const a = L.top * bar, b = L.bot * bar; box(g, -4, -4, W + 8, a + 4, NIGHT, al); box(g, -4, H - b, W + 8, b + 4, NIGHT, al); box(g, 0, a - 0.5, W, 0.75, BRASS, al * 0.45); box(g, 0, H - b, W, 0.75, BRASS, al * 0.45); }
  // ── 소개: 이름 ──
  if (intro) for (const i of [1, 0]) {
    const c = L.card[i], u = t - 420 - (1 - i) * 130, e = out(u / 420), a = al * cl(u / 220) * cl((PL.T1 - 70 - t) / 160), w = S.who[i]; if (a <= 0) continue; const N2 = w.lines || (w.lines = two(w.name)), nfs = Math.min(L.P ? 42 : 36, N2.length > 1 ? 30 : 99, (W * (L.P ? 0.46 : 0.3)) / Math.max(2, ...N2.map((s) => [...s].length))), nm = fontOf(nfs, 700, false, true), sb = fontOf(12.5, 600, false, false), sp = N2[0].length < 4 ? nfs * 0.10 : 0, nw = Math.max(...N2.map((s) => textW(nm, s) + sp * ([...s].length - 1))), sw = textW(sb, w.sub), bw = Math.max(nw, sw), lh = nfs * 1.12, y0 = L.P ? c.y : c.y - lh * (N2.length - 1), x0 = c.r ? c.x - bw : c.x, dx = (1 - e) * (c.r ? 1 : -1) * 22;
    g.add(at(x0 + bw / 2 + dx, y0 + lh * (N2.length - 1) * 0.5 + 4), -bw * 0.9 - 40, -lh * N2.length * 0.8 - 34, bw * 1.8 + 80, lh * N2.length * 1.6 + 68, 9, [0, 0, 0, 1], 0.62 * a, { col2: [0, 0, 0, 1], sf: 1.2 }, null, 0); // 글씨 뒤 옅은 그늘
    N2.forEach((s, k) => line(ID, s, (c.r ? c.x - textW(nm, s) - sp * ([...s].length - 1) : c.x) + dx, y0 + lh * k, nfs, 700, BONE, a, { ff: true, sp, sh: SOFT2 })); const yb = y0 + lh * (N2.length - 1) + 12, cc = S.rgb?.[w.hex] || ((S.rgb = S.rgb || {})[w.hex] = color(w.hex)), lw = bw * io((u - 60) / 380); box(g, c.r ? c.x - lw + dx : c.x + dx, yb, lw, 1.5, [mix(cc[0], 178, 0.35), mix(cc[1], 146, 0.35), mix(cc[2], 92, 0.35), 1], a); line(ID, w.sub, (c.r ? c.x - sw : c.x) + dx, yb + 20, 12.5, 600, [214, 200, 172, 1], a, { sh: SOFT });
  }
  // ── 깎인 체력: 맞은 사람 위에 작게 떠올랐다 스러짐 ──
  if (!intro && kt < KF + 500 && !blk) for (const b of blows) { const u = t - b.at; if (u < 0 || u > 1000 || b.dmg <= 0 || blows.some((c) => c.crit && !c.ko && c.at > b.at && c.by === b.v && t > c.at)) continue; const v = slot(b.v), big = b.crit || b.ko, fs = Math.round(Math.min(46, 23 + b.dmg * 0.55)), z = RM ? 1 : mix(1.28, 1, out(u / 150)), a = al * cl(u / 50) * cl((1000 - u) / 420), R = V.A?.[v], p = b.ko && u > b.F ? [W * (v ? 0.72 : 0.28), (L.top + L.cy) / 2] : R ? pt(V.K, R.x - R.s * (L.P ? (big ? 8 : 16) : 62), R.y - (L.P ? 196 : 178) * R.sc) : [W / 2, H / 2], x = cl(p[0], fs * 1.5, W - fs * 1.5), y = Math.max(p[1], L.top + fs + 10) - out(u / 1000) * 16; line(at(x, y, 0, z), `−${b.dmg}`, 0, fs * 0.36, fs, 700, big ? [226, 76, 54, 1] : BONE, a, { mid: true, ff: true, sh: SOFT }); }
  // ── 회심의 일격: 때린 쪽 하늘에 세로로 쓴 글씨 ──
  for (const b of blows) if (b.crit && !b.ko) { const u = t - b.at - b.F * 0.5, dur = 940; if (u < 0 || u > dur) continue; const m = slot(b.by), fs = L.P ? 31 : 25, a = al * cl(u / 90) * cl((dur - u) / 260), x = m ? W - L.sar - (L.P ? 40 : 60) : L.sal + (L.P ? 40 : 60), y0 = L.top + (L.P ? 30 : 16), z = RM ? 1 : mix(1.10, 1, out(u / 320)); g.add(at(x, y0 + fs * 2.9, Math.PI / 2), -fs * 3.5, -fs * 0.86, fs * 7, fs * 1.72, 13, [10, 6, 6, 1], a * 0.66, { uv: [b.seed * 3 + 2, 0, 0, 0] }, null, 0); [...'회심의 일격'].forEach((c, k) => { if (c !== ' ') line(at(x, y0 + fs * (k * 1.04 - (k > 3 ? 0.55 : 0)) + fs * 0.6, 0, z), c, 0, fs * 0.36, fs, 700, k > 3 ? [226, 76, 54, 1] : BONE, a * cl((u - k * 26) / 90), { mid: true, ff: true, sh: SOFT }); }); }
  // ── 몇 합째인지 ──
  for (const m of PL.marks) { const u = t - m.at, end = Math.min(1500, (PL.marks[PL.marks.indexOf(m) + 1]?.at ?? PL.ko) - m.at); if (u < 0 || u > end || blk) continue; const lb = m.last ? '마지막 합' : `제 ${m.n}합`, a = al * cl(u / 200) * cl((end - u) / 240), fs = L.P ? 17 : 15, f = fontOf(fs, 700, false, true), w = textW(f, lb) + fs * 0.2 * ([...lb].length - 1), y = L.top + (L.P ? 32 : 24), l = 34 * out(u / 420); line(ID, lb, W / 2 + fs * 0.1, y, fs, 700, BONE, a, { mid: true, ff: true, sp: fs * 0.2, sh: SOFT }); for (const s of [-1, 1]) box(g, s < 0 ? W / 2 - w / 2 - 14 - l : W / 2 + w / 2 + 14, y - fs * 0.36, l, 1, BRASS, a * 0.9); }
  // ── 이름표와 체력: 위쪽 검은 띠에 둘을 나란히 (왼쪽 우리, 오른쪽 상대). 막대는 가운데에서 맞대어 어느 쪽이 긴지, 숫자는 바로 옆에 붙여 누가 앞서는지 한눈에 ──
  const pk = intro ? 0 : kt > KF + 300 ? cl(1 - (kt - KF - 300) / 260) : 1, tp = t - PL.T1; if (pk > 0) {
    const e = PL.quick ? 1 : out((tp - 160) / 320), a = al * pk * e, X = L.vx, Y = L.vy, hw = L.pw, fsN = L.P ? 27 : 23, ty = Y + (L.P ? 24 : 20), by = Y + (L.P ? 34 : 27), bh = L.P ? 11 : 8, G2 = 3, nf = fontOf(fsN, 700, false, true), room = hw - textW(nf, '100') - 30, gap = Math.round(hp[0].v) - Math.round(hp[1].v);
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, wq = S.who[i], h0 = hp[i], hu = h0.h, low = h0.v <= 25, num = String(Math.round(h0.v)), nw = textW(nf, num), nfs = Math.min(20, room / Math.max(3, [...wq.name].length) * 1.04), nm = fontOf(nfs, 700, false, true), mw = textW(nm, wq.name), hit = hu > 0 && hu < 320 && !RM ? 1 + 0.22 * (1 - hu / 320) : 1;
      line(ID, wq.name, i ? X + hw - mw : X - hw, ty - (L.P ? 1 : 0), nfs, 700, BONE, a, { ff: true });
      line(at(X + s * (13 + nw / 2), ty - fsN * 0.36, 0, hit), num, 0, fsN * 0.36, fsN, 700, low ? BLOOD : gap * -s < 0 ? [186, 172, 148, 1] : [250, 238, 212, 1], a, { mid: true, ff: true });
      const W1 = hw - G2, hv = cl(h0.v / 100) * W1, hg = cl(h0.w / 100) * W1, bx = (l) => (i ? X + G2 : X - G2 - l), cc = S.rgb?.[wq.hex] || ((S.rgb = S.rgb || {})[wq.hex] = color(wq.hex)), col = low ? [196, 48, 32, 1] : [mix(cc[0], 214, 0.5), mix(cc[1], 190, 0.5), mix(cc[2], 140, 0.5), 1];
      box(g, bx(W1), by, W1, bh, [46, 37, 32, 1], a); if (hg > hv) box(g, bx(hg), by, hg, bh, hu < 200 ? [250, 240, 224, 1] : [150, 40, 28, 1], a); if (hv > 0) { box(g, bx(hv), by, hv, bh, col, a); box(g, bx(hv), by, hv, 1.4, [255, 246, 222, 1], a * 0.42); }
      for (const k of [0.25, 0.5, 0.75]) box(g, X + s * (G2 + W1 * k), by, 1, bh, NIGHT, a * 0.55);
      const sw = textW(fontOf(11.5, 600, false, false), wq.sub), sr = L.P ? hw - 40 : room - mw - 10, sf = Math.min(11.5, 11.5 * sr / Math.max(1, sw)); if (sf > 6) line(ID, wq.sub, L.P ? (i ? X + hw - sw * sf / 11.5 : X - hw) : i ? X + hw - mw - 9 - sw * sf / 11.5 : X - hw + mw + 9, L.P ? by + bh + 16 : ty - 1, sf, 600, DIM, a, {});
    }
    g.add(at(X, ty - fsN * 0.36, Math.PI / 4), -3, -3, 6, 6, 0, BRASS, a, {}, null, 0); box(g, X - 0.75, by - 3, 1.5, bh + 6, BRASS, a);
    if (L.P) line(ID, Math.abs(gap) < 6 ? '팽팽' : gap > 0 ? '앞섬' : '밀림', X, by + bh + 16, 11.5, 700, Math.abs(gap) < 6 ? DIM : gap > 0 ? [168, 200, 132, 1] : [224, 104, 80, 1], a, { mid: true });
  }
  // ── 한마디: 영화 자막처럼 ──
  if (pk > 0 && !blk) { const i = PL.marks.findLastIndex((m) => t >= m.at), m = PL.marks[i], b2 = blows.filter((b) => b.at >= m.at)[1] || blows.at(-1), s = S.msg[i], u = t - b2.at - 60; if (s && u > 0) { const fs = Math.min(L.P ? 16 : 14, (W - 40) / Math.max(10, [...s].length * 0.92)); line(ID, s, L.msg[0], L.msg[1], fs, 600, BONE, al * pk * cl(u / 200), { mid: true, ff: true, sh: SOFT }); } }
  // ── 승부 ──
  if (kt > KF + 420) {
    const u = kt - KF - 560, a = al * cl(u / 380), y = L.txt, lost = S.won === false, tl = S.end[0], fs = Math.min(L.P ? 34 : 28, (W - 60) / Math.max(5, [...tl].length)), ls = wrap(S.end[1], 13.5, 600, Math.min(W - 48, 560)).slice(0, 3), y1 = y - (ls.length - 1) * (L.P ? 10 : 6);
    g.add(at(W / 2, y1 + 6), -W * 0.86, -86, W * 1.72, 172, 9, [0, 0, 0, 1], 0.78 * a, { col2: [0, 0, 0, 1], sf: 1 }, null, 0); if (a > 0) line(at(W / 2, y1, 0, RM ? 1 : mix(1.05, 1, out(u / 900))), tl, 0, 0, fs, 700, lost ? [198, 188, 182, 1] : [240, 226, 194, 1], a, { mid: true, ff: true, sp: fs * 0.06, sh: SOFT2 });
    ls.forEach((s, i) => line(ID, s, W / 2, y1 + 27 + i * 20, 13.5, 600, [212, 198, 172, 1], a * cl((u - 260) / 320), { mid: true, sh: SOFT }));
    const k = cl((st + 80) / 80), k2 = al * cl((st + 80) / 50); if (st > -80) { // 도장
      const tx = tie ? '무' : lost ? '패' : '승', sz = L.P ? 58 : 48, tw = textW(fontOf(fs, 700, false, true), tl) + fs * 0.06 * ([...tl].length - 1), X = L.P ? W / 2 : W / 2 - Math.max(tw, ...ls.map((s) => textW(fontOf(13.5, 600, false, false), s))) / 2 - sz * 0.85, Y = L.P ? y1 - fs - sz * 0.62 : y1 + 4, z = RM ? 1 : mix(1.9, 1, k * k), M = at(X, Y, -0.06, z), col = tie ? [84, 76, 68, 1] : lost ? [58, 54, 64, 1] : [150, 30, 22, 1]; g.add(M, -sz / 2, -sz / 2, sz, sz, 27, col, k2, { col2: [232, 206, 178, 1], uv: [3.3, 0, 0, 0] }, null, 0); line(M, tx, 0, sz * 0.24, sz * 0.64, 700, [238, 220, 194, 1], k2, { mid: true, ff: true });
    }
  }
  if (t > PL.T1 + 500) line(ID, kt > KF ? '화면을 누르면 닫힙니다' : '화면을 누르면 결과로', W / 2, H - L.sab - (L.P ? 12 : 13), 10.5, 600, DIM, al * (L.P ? 0.62 : 0) * bar, { mid: true });
  { const c = t - PL.T1, k = PL.T1 ? (c < 0 ? 1 + c / 120 : 1 - c / 260) : 1 - t / 240; if (k > 0) box(g, 0, 0, W, H, NIGHT, al * k); } // 장면이 바뀔 때 잠깐 어두워짐
  if (E > 0) box(g, 0, 0, W, H, NIGHT, al * cl(E / OUT));
}
// 막: 어두워지며 '일기토' 석 자. u: 막이 내리기 시작한 뒤 흐른 시간, k: 글씨 진하기
function title(g, S, W, H, al, u, k) {
  if (u < 9e3) box(g, 0, 0, W, H, NIGHT, al * io(u / SHUT)); const a = al * io((u - 120) / 260) * cl(k), fs = Math.min(54, W * 0.13), sp = fs * 0.34, y = H * 0.5; if (a <= 0) return;
  line(at(W / 2 + sp / 2, y, 0, 1 + Math.min(u, 2400) * 0.00002), '일기토', 0, fs * 0.36, fs, 700, BONE, a, { mid: true, ff: true, sp }); const l = W * 0.16 * io((u - 160) / 420); for (const s of [-1, 1]) box(g, W / 2 - l, y + s * fs * 0.92, l * 2, 1, BRASS, a * 0.8);
}
// 화면을 다 덮어 뒤가 안 보이는 동안 (paint.js가 뒤에 있는 것을 그리지 않게)
export const duelShut = (S, now) => S?.tb != null && now - S.tb > SHUT + 20 && (S.t0 == null || now - S.t0 < S.plan.total - OUT - 20);
export { weaponOf };

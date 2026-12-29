// 말 탄 장수: 말과 사람의 그림판(horseart·manart)을 뼈대에 붙여 구부리고(bend) 빛을 매겨 그림
// 단위: 말 등 높이가 100, 오른쪽을 보고, 땅이 y=0이며 위쪽이 음수. 다리·팔 각도는 아래가 0이고 앞이 +(도), 몸·목·머리·무기는 시계 방향이 +
import { horseParts, coatOf, knownHorse, COAT, N0, N1, RN, RH, BIT, hash } from './horseart.js';
import { manParts, armyPart, reedPart, NECK, NEAR_ARM, FAR_ARM, UP, LOW } from './manart.js';
import { reliefJobs, flatRelief } from './relief.js';
import { limb, drawLimb, drawCloth, flat, gridI, uvAt, VS8 } from './bend.js';
import { color } from './css.js';
import { faceOf } from '../game/portrait.js';

const D = Math.PI / 180;
const cl = (t, a = 0, b = 1) => Math.max(a, Math.min(b, t)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
export const at = (x, y, r = 0, sx = 1, sy = sx) => { const c = Math.cos(r), s = Math.sin(r); return [c * sx, s * sx, -s * sy, c * sy, x, y]; };
export const pt = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];

// ── 굽기: 조각을 한 장에 빈틈없이 놓음 ──
const SHEET = 2048, PAD = 9;
const shadow = { id: 'shadow', box: [-80, -14, 80, 14], q: 0.3, draw: (c) => { c.scale(1, 0.175); const g = c.createRadialGradient(0, 0, 0, 0, 0, 80); g.addColorStop(0, 'rgba(8,5,5,.62)'); g.addColorStop(0.55, 'rgba(8,5,5,.42)'); g.addColorStop(1, 'rgba(8,5,5,0)'); c.fillStyle = g; c.fillRect(-80, -80, 160, 160); } };
// who: [{gen, hex, wp, nat}], q: 한 단위에 몇 픽셀, gr: 풀빛. 자리부터 잡아 돌려주고 그림은 step(ms)을 여러 번 불러 조금씩 구움 (다 구우면 true)
export function riderSheet(g, key, who, q, gr = [110, 100, 66]) {
  const all = [], nm = who.map((w) => faceOf(w.gen).name), coat = nm.map(coatOf); if (coat[0] === coat[1]) { const k = /여포/.test(nm[0]) ? 1 : /여포/.test(nm[1]) || knownHorse(nm[0]) == null ? 0 : 1; coat[k] = { red: 'bay', bay: 'grey', chest: 'black', black: 'chest', white: 'grey', grey: 'bay', dun: 'black' }[coat[k]]; } // 두 말의 털빛이 같으면 한쪽을 바꿔 헷갈리지 않게
  who.forEach((w, i) => { const dye = color(w.hex).slice(0, 3), seed = hash(nm[i]); for (const p of [...horseParts(COAT[coat[i]], dye, seed % 97), ...manParts(w.gen, dye, w.wp), armyPart(dye, w.nat, seed % 89 + 1), ...(i ? [] : [shadow, reedPart(gr)])]) all.push({ ...p, who: i, s: q * (p.q || 1), pad: PAD }); });
  const pack = (k) => { let x = 0, y = 0, rh = 0; for (const p of [...all].sort((a, b) => (b.box[3] - b.box[1]) * b.s - (a.box[3] - a.box[1]) * a.s)) { p.w = Math.ceil((p.box[2] - p.box[0]) * p.s * k) + PAD * 2; p.h = Math.ceil((p.box[3] - p.box[1]) * p.s * k) + PAD * 2; if (x + p.w > SHEET) { x = 0; y += rh; rh = 0; } p.x = x; p.y = y; x += p.w; rh = Math.max(rh, p.h); } return y + rh; };
  let k = 1, H = pack(1); while (H > SHEET && k > 0.4) { k *= 0.96; H = pack(k); } H = Math.min(SHEET, Math.ceil(H / 8) * 8); for (const p of all) p.s *= k;
  const out = who.map(() => ({}));
  for (const p of all) { const s = p.s; out[p.who][p.id] = { uv: [(p.x + PAD) / SHEET, (p.y + PAD) / H, (p.x + PAD + (p.box[2] - p.box[0]) * s) / SHEET, (p.y + PAD + (p.box[3] - p.box[1]) * s) / H], b: p.box, wl: p.wl, long: p.long }; }
  for (const S of out) rig(S);
  const kb = 0.5, w0 = SHEET * kb, h0 = Math.ceil(H * kb), jobs = []; let c = null, B = null;
  jobs.push(() => { const cv = document.createElement('canvas'); cv.width = SHEET; cv.height = H; c = cv.getContext('2d', { willReadFrequently: true }); B = flatRelief(w0, h0); });
  for (const p of all) { jobs.push(() => { const s = p.s; c.save(); c.beginPath(); c.rect(p.x, p.y, p.w, p.h); c.clip(); c.translate(p.x + PAD - p.box[0] * s, p.y + PAD - p.box[1] * s); c.scale(s, s); c.lineJoin = c.lineCap = 'round'; try { p.draw(c, s); } catch (e) { console.error(p.id, e); } c.restore(); }); if (p.puff || p.relief) jobs.push(...reliefJobs(() => c.canvas, p, kb, () => B, w0, h0)); }
  jobs.push(() => g.sheet(key, c.canvas)); jobs.push(() => { g.bump(B, w0, h0); c.canvas.width = 0; c = B = null; });
  let n = 0; return { parts: out, H, step: (ms = 1e9) => { const t0 = performance.now(); while (n < jobs.length) { jobs[n++](); if (performance.now() - t0 >= ms) break; } return n >= jobs.length; }, done: () => n / jobs.length };
}

// ── 뼈대 붙이기 ──
// 다리 위쪽 끝은 몸에 붙은 채(기울기 p) 엉덩이·어깨 관절에서 둥글게 휨
const LF = [43, 21], LH = [27, 31, 25], joints = (x, y, A, L, up, foot, p = 0) => { const J = [[x + Math.sin(p) * up, y - Math.cos(p) * up], [x, y]]; for (let i = 0; i < L.length; i++) { x += Math.sin(A[i] * D) * L[i]; y += Math.cos(A[i] * D) * L[i]; J.push([x, y]); } const a = A[L.length] * D; J.push([x + Math.sin(a) * foot, y + Math.cos(a) * foot]); return J; };
const FT = 11, UPF = 15, UPH = 16, RF = joints(0, 0, [0, 0, 0], LF, UPF, FT), RHJ = joints(0, 0, [26, -32, 5, 0], LH, UPH, FT), ZF = [12, 6, 4], ZH = [13, 9, 6, 4];
function rig(S) {
  S.lf = limb(S.fore, RF, ZF, [[0, 15, 15], [0.42, 12, 13], [0.6, 8, 9], [1, 9.5, 8]], { rim: (t) => ss(0.16, 0.45, t), sh: () => 1 }); S.lh = limb(S.hind, RHJ, ZH, [[0, 23, 23], [0.26, 23, 25], [0.45, 16, 19], [0.62, 10, 15], [1, 11, 10]], { rim: (t) => ss(0.2, 0.5, t), sh: () => 1 });
  S.la = limb(S.arm, [[0, -6], [0, UP], [0, UP + LOW + 5]], [8], [[0, 8.6, 8.6], [1, 8, 8]], { rim: () => 1 }); S.lt = limb(S.torso, [[0, 10], [0, -9], [0, -47]], [7], [[0, 17, 17], [1, 17, 17]], { rim: () => 1 });
  // 몸통 그물: 목과 머리를 따라 도는 정도를 꼭짓점마다 정해 둠
  const s = S.body, [x0, y0, x1, y1] = s.b, nx = 20, ny = 13, n = (nx + 1) * (ny + 1), V = new Float32Array(n * VS8), W = new Float32Array(n * 5), I = []; let j = 0, k = 0;
  for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { const X = mix(x0, x1, x / nx), Y = mix(y0, y1, y / ny), [u, v] = uvAt(s, X, Y), t = ((X - 37) * 0.56 - (Y + 90) * 0.83) / 39; V[j + 2] = u; V[j + 3] = v; V[j + 4] = V[j + 5] = V[j + 6] = 1; j += VS8; W[k++] = X; W[k++] = Y; W[k++] = ss(-0.12, 0.5, t); W[k++] = ss(-5, 5, Y < -112 ? (X - 60) * 0.946 + (Y + 121) * 0.32 : X - 57.3); W[k++] = ss(-8, -46, X) * (1 - ss(-0.12, 0.2, t)); }
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const X = mix(x0, x1, x / nx), X2 = mix(x0, x1, (x + 1) / nx), Y = mix(y0, y1, y / ny), Y2 = mix(y0, y1, (y + 1) / ny); if ((X2 < 12 && Y2 < -110) || (X > 60 && Y > -84)) continue; const a = y * (nx + 1) + x, b = a + nx + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  S.bd = { V, W, n, I: new Uint16Array(I) };
}

// ── 자세 ──
const ring = (K, p) => { p -= Math.floor(p); let i = 0; while (i < K.length - 1 && K[i + 1][0] <= p) i++; const n = K.length, G = (j) => { const w = Math.floor(j / n); return [K[((j % n) + n) % n], w]; }, [a, wa] = G(i - 1), [b] = G(i), [c, wc] = G(i + 1), [d, wd] = G(i + 2), t = (p - b[0]) / (c[0] + wc - b[0]), t1 = b[0] - a[0] - wa, t2 = c[0] + wc - b[0], t3 = d[0] + wd - c[0] - wc; return b.slice(1).map((v, k) => { const B = v, C = c[k + 1], m1 = ((B - a[k + 1]) / t1 * t2 + (C - B)) / 2, m2 = ((C - B) + (d[k + 1] - C) / t3 * t2) / 2; return (2 * t ** 3 - 3 * t * t + 1) * B + (t ** 3 - 2 * t * t + t) * m1 + (-2 * t ** 3 + 3 * t * t) * C + (t ** 3 - t * t) * m2; }); };
const FORE = [[0, 60, 46, 34], [0.14, 40, 34, 10], [0.28, 8, 7, 0], [0.42, -24, -30, -34], [0.54, -28, -80, -92], [0.68, 8, -112, -124], [0.82, 50, -58, -70], [0.93, 66, 14, 0]];
const HIND = [[0, -10, -62, -46, -78], [0.14, 8, -80, -34, -74], [0.3, 46, -60, -4, -30], [0.46, 72, -18, 30, 24], [0.58, 66, -6, 36, 16], [0.72, 42, -26, 12, 0], [0.86, 14, -46, -20, -20]];
const S2 = (p) => Math.sin(p * Math.PI * 2);
// 달리기: p는 걸음(1이 한 번 내딛음)
export const gallop = (p, k = 1) => ({ y: -76 - 3 * k * S2(p + 0.2), p: 5.5 * k * S2(p - 0.03), nk: -40 + 7 * S2(p - 0.22), hd: 34 + 6 * S2(p - 0.3), cr: 6 * S2(p + 0.36), F: [ring(FORE, p), ring(FORE, p - 0.11)], H: [ring(HIND, p - 0.03), ring(HIND, p + 0.08)], tl: 176 + 8 * S2(p), wind: 1 });
export const stand = (t = 0) => ({ y: -76, p: 0, nk: -54 + 1.6 * Math.sin(t * 0.0021), hd: 52 + 2 * Math.sin(t * 0.0017), cr: 0, F: [[2, 0, 0], [-3, 2, 0]], H: [[26, -32, 5, 0], [30, -35, 4, 0]], tl: 112 + 5 * Math.sin(t * 0.0014), wind: 0.25 });
// 앞발 들기: t로 앞발을 허우적
export const rear = (t = 0) => ({ y: -92, p: -44, nk: -78, hd: 26 + 3 * Math.sin(t * 0.009), cr: -4, F: [[86 + 9 * Math.sin(t * 0.014), -22 + 16 * Math.sin(t * 0.014 + 1), -40], [58 + 9 * Math.sin(t * 0.014 + 2.4), -58 + 16 * Math.sin(t * 0.014 + 3.2), -70]], H: [[32, -34, 14, 0], [44, -30, 22, 0]], tl: 128, wind: 0.6 });
// 멈춰 버티기: 앞발을 뻗어 밀리지 않으려 함
export const brace = () => ({ y: -68, p: -13, nk: -66, hd: 34, cr: 5, F: [[34, 28, 10], [46, 34, 16]], H: [[58, -44, 30, 0], [48, -40, 22, 0]], tl: 150, wind: 0.6 });
export const blendPose = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const v = (x, y) => (Array.isArray(x) ? x.map((q, i) => v(q, y[i])) : mix(x, y, k)), o = {}; for (const i in a) o[i] = v(a[i], b[i]); return o; };

// 관절 자리 셈하기. 가장 낮은 발굽이 땅에 닿게 몸을 올리거나(파묻힘 막기), plant면 늘 땅에 붙임
export function solve(Q, plant) {
  const B = at(0, Q.y, Q.p * D), S = pt(B, 31, 4), cr = Q.cr * D, hx = -36 + 10, hy = -6 + 8, H = pt(B, -10 + hx * Math.cos(cr) - hy * Math.sin(cr), -8 + hx * Math.sin(cr) + hy * Math.cos(cr)); // 몸 그림의 가운데는 (0,-76)
  const F = Q.F.map((a, i) => joints(S[0] + (i ? 4 : 0), S[1] - (i ? 1 : 0), a, LF, UPF, FT, Q.p * D)), R = Q.H.map((a, i) => joints(H[0] + (i ? 4 : 0), H[1] - (i ? 1 : 0), a, LH, UPH, FT, Q.p * D + cr)); let low = -1e9; for (const J of [...F, ...R]) low = Math.max(low, J.at(-1)[1]);
  return { B, F, R, lift: plant ? low : Math.max(0, low), back: R[0].at(-1)[0] };
}

// ── 그리기 ── o: {al 비침, tint [r,g,b,정도], add [r,g,b,정도]}
const PT = Array.from({ length: 16 }, () => [0, 0, 0, 0, 0, 1, 0]);
// 바람에 물결치는 줄기: 시작 자리·방향·길이·너비 → 점들. dr 처짐(끝으로 갈수록 도는 각), am 물결 크기, ph 때
function flow(n, x, y, a, len, w0, w1, dr, am, k, ph, sh = 0.3) { const P = PT; for (let i = 0; i < n; i++) { const t = i / (n - 1), p = P[i], th = k * t - ph; p[0] = x; p[1] = y; const an = a + dr * t * t + am * (0.25 + 0.75 * t) * Math.sin(th); p[2] = an; p[3] = p[4] = w0 + (w1 - w0) * t; p[5] = 1 + sh * t * Math.cos(th); p[6] = am * t * Math.cos(th) * 0.9; x += Math.cos(an) * len / (n - 1); y += Math.sin(an) * len / (n - 1); } return P; }
const horseV = (S, Q) => { // 몸통 그물 구부리기 (몸 자리 → 몸 자리)
  const { V, W, n } = S.bd, dn = (Q.nk - Q.p - RN) * D, dh = (Q.hd - Q.p - RH) * D - dn, cr = (Q.cr || 0) * D, rot = (x, y, cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a), X = x - cx, Y = y - cy; return [cx + X * c - Y * s, cy + X * s + Y * c]; }, P1 = rot(N1[0], N1[1], N0[0], N0[1], dn); let j = 0, k = 0;
  for (let i = 0; i < n; i++, j += VS8, k += 5) { let x = W[k], y = W[k + 1]; if (W[k + 4]) [x, y] = rot(x, y, -10, -84, cr * W[k + 4]); if (W[k + 2]) { [x, y] = rot(x, y, N0[0], N0[1], dn * W[k + 2]); if (W[k + 3]) [x, y] = rot(x, y, P1[0], P1[1], dh * W[k + 3]); } V[j] = x; V[j + 1] = y; }
  return (x, y) => { const c = Math.cos(RH * D), s = Math.sin(RH * D), p = rot(N1[0] + x * c - y * s, N1[1] + x * s + y * c, N0[0], N0[1], dn); return rot(p[0], p[1], P1[0], P1[1], dh); }; // 머리 자리 → 몸 자리
};
export function drawHorse(g, M, S, Q, J, o, now) {
  const { al, tint, add } = o, L = at(0, -J.lift), ML = mul(M, L), BL = mul(mul(L, J.B), at(0, 76)), BM = mul(M, BL), w = Q.wind, ph = now * 0.0105, head = horseV(S, Q);
  drawLimb(g, ML, S.lh, J.R[1], al, tint, add, 0.5); drawLimb(g, ML, S.lf, J.F[1], al, tint, add, 0.5);
  { const P = flow(12, -51, -91, (Q.tl - Q.p) * D, 72, 5, 13, (1 - w) * 0.2 - 0.12, 0.16 + 0.30 * w, 4.6, ph * (0.5 + w * 0.8)); drawCloth(g, BM, S.tail, P, 12, 2, al, tint, add, 0.7); }
  g.mesh(BM, S.bd.V, S.bd.n, S.bd.I, al, tint, add);
  drawLimb(g, ML, S.lh, J.R[0], al, tint, add, 1); drawLimb(g, ML, S.lf, J.F[0], al, tint, add, 1);
  const dn = (Q.nk - Q.p - RN) * D; if (!o.lite) for (let i = 0; i < 13; i++) { const t = i / 12, P0 = i < 12 ? [mix(24, 61, t), -102.6 - 26.4 * Math.sin(t * 1.5)] : [66, -131], c = Math.cos(dn * ss(-0.1, 0.5, t + 0.1)), s = Math.sin(dn * ss(-0.1, 0.5, t + 0.1)), X = P0[0] - N0[0], Y = P0[1] - N0[1], a = Math.PI + 0.15 + (1 - w) * -1.15 - Q.p * D - 0.25 * t, P = flow(7, N0[0] + X * c - Y * s, N0[1] + X * s + Y * c + 1.5, a + 0.12 * Math.sin(i * 1.7), 19 + 5 * Math.sin(i * 2.3), 1.6, 5, -0.2 - (1 - w) * 0.4, 0.14 + 0.24 * w, 3.6, ph * (0.7 + w) + i * 1.1); drawCloth(g, BM, S.lock, P, 7, 1, al, tint, add, 0.8); }
  return { saddle: mul(BL, at(-2, -103)), bit: pt(BL, ...head(...BIT)) };
}

// 사람. R: {base 안장(자리·기울기), lean 윗몸 기울기, hd 고개, grip [x,y] 무기 쥔 손(가슴 기준), wa 무기 각, two 두 손으로 쥔 정도, cape 망토 날림, leg 다리 각, drop 무기 놓침}
const ik = (ax, ay, bx, by, l1, l2, s) => { const dx = bx - ax, dy = by - ay, d = Math.min(Math.hypot(dx, dy) || 0.01, l1 + l2 - 0.05), b = Math.atan2(dx, dy), a = Math.acos(cl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), a1 = b + s * a, ex = ax + Math.sin(a1) * l1, ey = ay + Math.cos(a1) * l1, l = Math.hypot(dx, dy) || 1; return [a1, Math.atan2(ax + dx / l * d - ex, ay + dy / l * d - ey), ex, ey]; };
export function drawMan(g, M, S, R, o, now, bit) {
  const { al, tint, add } = o, B = R.base, rs = Math.atan2(B[1], B[0]), hx = B[4], hy = B[5], lean = R.lean * D, ap = rs * 0.5 + lean * 0.4, W = [hx + Math.sin(ap) * 9, hy - Math.cos(ap) * 9], CF = mul(at(W[0], W[1], lean), at(0, 9)), LF2 = at(hx, hy, rs * 0.9 + (R.leg || 0) * D), long = S.wp.long, hold = long ? 0.40 : 0.13, len = S.wp.wl;
  const NS = pt(CF, ...NEAR_ARM), FS = pt(CF, ...FAR_ARM); let G = pt(CF, ...R.grip); { const d = Math.hypot(G[0] - NS[0], G[1] - NS[1]), m = UP + LOW - 0.6; if (d > m) G = [NS[0] + (G[0] - NS[0]) / d * m, NS[1] + (G[1] - NS[1]) / d * m]; } const wa = R.wa * D;
  const arm = (P, H, s, sh) => { const [a, b, ex, ey] = ik(P[0], P[1], H[0], H[1], UP, LOW, s); drawLimb(g, M, S.la, [[P[0] - Math.sin(a) * 6, P[1] - Math.cos(a) * 6], [ex, ey], [ex + Math.sin(b) * (LOW + 5), ey + Math.cos(b) * (LOW + 5)]], al, tint, add, sh); return a; };
  { const c = pt(CF, -7, -37), P = flow(14, c[0], c[1], Math.PI + (R.cape ?? 0.1), 88, 8, 24, 0.10, 0.34, 5.4, now * 0.0118, 0.42); drawCloth(g, M, S.cape, P, 14, 5, al, tint, add, 0.8); }
  const F0 = pt(LF2, 21, -13), G2 = [G[0] - Math.cos(wa) * len * 0.16, G[1] - Math.sin(wa) * len * 0.16], two = R.two || 0, F2 = [mix(F0[0], G2[0], two), mix(F0[1], G2[1], two)];
  if (R.legs) flat(g, mul(M, mul(LF2, at(4, 0, R.legs * D))), S.leg, al, 0.5, 0.5, tint, add);
  arm(FS, F2, -1, 0.55);
  if (bit && two < 0.5) { const P = PT, n = 8, a = bit, b = F2, sag = 7; for (let i = 0; i < n; i++) { const t = i / (n - 1), p = P[i]; p[0] = mix(a[0], b[0], t); p[1] = mix(a[1], b[1], t) + sag * 4 * t * (1 - t) * 0.6; p[2] = Math.atan2(b[1] - a[1] + sag * 2.4 * (1 - 2 * t), b[0] - a[0]); p[3] = p[4] = 1; p[5] = 1; p[6] = 0; } drawCloth(g, M, S.rein, P, n, 1, al, tint, add, 0.4); }
  { const c = pt(LF2, -9, 3), P = flow(8, c[0], c[1], Math.PI - 0.55 + (R.cape ?? 0.1) * 0.6, 40, 7, 12, -0.3, 0.26, 4.4, now * 0.0128 + 1, 0.36); drawCloth(g, M, S.hem, P, 8, 3, al, tint, add, 0.7); }
  drawLimb(g, M, S.lt, [[hx - Math.sin(ap) * 10, hy + Math.cos(ap) * 10], W, [W[0] + Math.sin(lean) * 38, W[1] - Math.cos(lean) * 38]], al, tint, add);
  flat(g, mul(M, LF2), S.leg, al, 1, 1, tint, add); flat(g, mul(M, LF2), S.skirt, al, 0.94, 0.6, tint, add);
  const HM = mul(CF, at(NECK[0], NECK[1], (R.hd || 0) * D)); if (S.plume) for (const i of [1, 0]) { const c = pt(HM, i ? 3 : -2, -23), P = flow(12, c[0], c[1], lean * 0.5 - 2.25 - i * 0.16 + (R.cape ?? 0.1), 66, 2.4, 2.6, -1.25, 0.10, 3.6, now * 0.008 + i, 0.2); drawCloth(g, M, S.plume, P, 12, 1, al, tint, add, 0.7); }
  flat(g, mul(M, HM), S.face, al, 1.5, 0.9, tint, add);
  if (!R.drop) { const w = S.wp.b, W2 = { uv: S.wp.uv, b: [-len * hold, w[1], len * (1 - hold), w[3]] }; if (Math.abs(R.bl || 0) > 5 && !o.lite) { const n = o.q ? 8 : 13; for (let k = n; k > 0; k--) flat(g, mul(M, at(G[0], G[1], wa - R.bl * D * k * 1.5 / n)), W2, al * 1.7 / n * (1 - k / (n * 1.115)), 1.05, 0, tint, add); } flat(g, mul(M, at(G[0], G[1], wa)), W2, al * (Math.abs(R.bl || 0) > 14 ? 0.8 : 1), 1.15, 1, tint, add); }
  const a = arm(NS, G, -1, 1); flat(g, mul(M, at(NS[0], NS[1], lean * 0.6 - a * 0.4)), S.pad, al, 1, 1, tint, add);
  const e = len * (1 - hold) * 0.86; return { tip: [G[0] + Math.cos(wa) * e, G[1] + Math.sin(wa) * e], grip: G, head: pt(HM, 0, -14) };
}

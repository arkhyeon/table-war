// 말 탄 장수: 말과 사람을 조각조각 구워 두고 자세(각도)만 바꿔 뼈대처럼 이어 그림
// 단위: 말 등 높이가 100, 오른쪽을 보고, 땅이 y=0이며 위쪽이 음수. 다리·팔 각도는 아래가 0이고 앞이 +(도), 몸·목·머리·무기는 시계 방향이 +
import { br, blob, lookOf, headCut, stockOf } from '../game/portrait.js';
import { drawWeapon, LONG } from './weapon.js';
import { color } from './css.js';

const INK = 'rgb(32,18,12)', ink = (a) => `rgba(28,15,9,${a})`, D = Math.PI / 180, NO = [0, 0, 0, 0], LW = 1.25;
const rgb = (h) => { if (h.length === 4) h = '#' + [...h.slice(1)].map((c) => c + c).join(''); const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const T = (v, k = 1, a = 1) => `rgba(${v.map((x) => Math.max(0, Math.min(255, Math.round(x * k)))).join(',')},${a})`, mx = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const cl = (t, a = 0, b = 1) => Math.max(a, Math.min(b, t)), mix = (a, b, t) => a + (b - a) * t;
export const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
export const at = (x, y, r = 0, sx = 1, sy = sx) => { const c = Math.cos(r), s = Math.sin(r); return [c * sx, s * sx, -s * sy, c * sy, x, y]; };
const pt = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
const hash = (s) => { let h = 11; for (const c of s) h = (Math.imul(h, 33) + c.charCodeAt(0)) >>> 0; return h; };

// ── 말 털빛: 이름난 말은 전해지는 대로 (적토마·절영·적로 …), 나머지는 이름마다 정해짐 ──
const COAT = {
  red: { c: [172, 54, 28], lo: [88, 20, 14], hi: [238, 122, 66], mane: [44, 10, 10], leg: [74, 22, 16] },
  bay: { c: [132, 78, 44], lo: [64, 34, 19], hi: [198, 138, 88], mane: [28, 18, 14], leg: [38, 25, 19] },
  chest: { c: [164, 98, 50], lo: [88, 46, 22], hi: [224, 164, 102], mane: [104, 56, 26], leg: [132, 76, 38], sock: 1 },
  black: { c: [66, 60, 66], lo: [26, 23, 29], hi: [134, 128, 142], mane: [20, 17, 22], leg: [34, 30, 35] },
  white: { c: [226, 220, 210], lo: [150, 142, 136], hi: [255, 252, 246], mane: [178, 170, 162], leg: [200, 192, 184] },
  grey: { c: [150, 150, 158], lo: [84, 84, 97], hi: [212, 213, 220], mane: [62, 62, 74], leg: [84, 84, 95], dapple: 1 },
  dun: { c: [204, 160, 98], lo: [122, 86, 45], hi: [246, 214, 156], mane: [54, 36, 24], leg: [78, 54, 36] },
};
const HORSE = { 여포: 'red', 관우: 'red', 조조: 'black', 유비: 'white', 조운: 'white', 장비: 'black', 마초: 'white', 공손찬: 'white', 장료: 'grey', 하후돈: 'bay', 손책: 'dun', 손견: 'dun', 전위: 'black', 허저: 'chest', 황충: 'dun', 태사자: 'grey', 감녕: 'bay', 서황: 'grey', 안량: 'dun', 문추: 'black', 이순신: 'white', 척준경: 'black', 테무친: 'dun', 칭기즈칸: 'dun', '잔 다르크': 'white' };
export const coatOf = (n) => { n = String(n || '').replace(/^비장 /, ''); return HORSE[n] || ['bay', 'chest', 'black', 'grey', 'dun', 'bay', 'white', 'chest'][hash(n) % 8]; };

const lg = (c, x0, y0, x1, y1, ...st) => { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [p, col] of st) g.addColorStop(p, col); return g; };
const goldOf = (c, x0, y0, x1, y1) => lg(c, x0, y0, x1, y1, [0, '#fff0bd'], [0.45, '#dba945'], [1, '#7d4f16']);
const P = (c, f, fill, lw = 1.1, col = INK) => { c.beginPath(); f(c); c.closePath(); c.fillStyle = fill; c.fill(); if (lw) { c.strokeStyle = col; c.lineWidth = lw; c.stroke(); } };
const tassel = (c, x, y, l = 9, col = [186, 36, 26], r = 0) => { for (let i = -2; i <= 2; i++) br(c, [[x, y], [x + i * 0.9 + r * 0.5, y + l * 0.6], [x + i * 1.5 + r, y + l]], 1.5, 0.7, T(col, 0.75 + (i + 2) * 0.13), 0.6); c.beginPath(); c.arc(x, y, 1.5, 0, 7); c.fillStyle = '#e8bd58'; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.6; c.stroke(); };

// ── 말 조각: 바탕(채움)과 테두리를 따로 구워, 테두리를 먼저 깔고 채움을 얹으면 이음매가 안 보임 ──
function horseParts(C, dye, seed) {
  const L = [], add = (id, box, path, paint, after) => {
    L.push({ id, box, draw: (c) => { c.save(); c.beginPath(); path(c); c.clip(); paint(c); c.restore(); after?.(c); } });
    L.push({ id: id + '_', box, draw: (c) => { c.beginPath(); path(c); c.fillStyle = c.strokeStyle = INK; c.lineWidth = LW * 2; c.fill(); c.stroke(); } });
  };
  const mid = mx(C.hi, C.c, 0.6), low = mx(C.c, C.lo, 0.55), white = [240, 234, 224], sock = C.sock || seed % 5 === 0;
  add('body', [-62, -107, 57, -44], (c) => { c.moveTo(30, -100); c.bezierCurveTo(22, -103, 14, -99, 4, -96.5); c.bezierCurveTo(-8, -94.5, -16, -96, -26, -99.5); c.bezierCurveTo(-38, -103, -48, -99, -53, -91); c.bezierCurveTo(-59, -83, -59, -72, -53, -64); c.bezierCurveTo(-47, -57, -36, -57, -27, -58); c.bezierCurveTo(-14, -53, 2, -48.5, 18, -48); c.bezierCurveTo(32, -48, 45, -54, 50, -66); c.bezierCurveTo(54, -75, 53, -87, 46, -95); c.bezierCurveTo(41, -101, 36, -101, 30, -100); }, (c) => {
    c.fillStyle = lg(c, 0, -102, 0, -47, [0, T(C.hi)], [0.2, T(mid)], [0.45, T(C.c)], [0.74, T(low)], [1, T(C.lo)]); c.fillRect(-64, -110, 124, 70);
    blob(c, -38, -92, 11, 4.5, T(C.hi, 1.08, 0.75), 5, -0.1); blob(c, 41, -84, 5, 10, T(C.hi, 1.05, 0.5), 5, -0.3); blob(c, 0, -80, 22, 5, T(C.hi, 1, 0.28), 6);
    blob(c, 20, -58, 7, 8, T(C.lo, 0.8, 0.55), 5); blob(c, -25, -66, 6, 10, T(C.lo, 0.85, 0.5), 5); blob(c, -52, -76, 4, 14, T(C.lo, 0.85, 0.45), 4);
    if (C.dapple) for (let i = 0; i < 34; i++) { const a = ((seed * 7 + i * 131) % 97) / 97, b = ((seed * 3 + i * 71) % 89) / 89; blob(c, -52 + a * 96, -98 + b * 38, 2.2 + b * 1.6, 1.8 + a, T(C.hi, 1.05, 0.34), 1.6); }
    br(c, [[25, -97], [35, -86], [34, -70], [26, -57]], 0.4, 1, ink(0.45), 0.8); br(c, [[-19, -57], [-25, -65], [-23, -78]], 1.1, 0.2, ink(0.45), 0.4); br(c, [[46, -88], [48, -76], [43, -64]], 0.3, 0.8, ink(0.35), 0.8);
  });
  // 목: +x가 머리 쪽, 갈기는 -y 쪽
  add('neck', [-24, -28, 54, 31], (c) => { c.moveTo(-17, -14); c.bezierCurveTo(-2, -23, 22, -22, 38, -13); c.bezierCurveTo(45, -9, 49, -4, 49, 1); c.bezierCurveTo(49, 7, 43, 10, 37, 9.5); c.bezierCurveTo(25, 9.5, 13, 17, 1, 25); c.bezierCurveTo(-8, 29, -19, 23, -21, 10); c.bezierCurveTo(-23, 0, -21, -11, -17, -14); }, (c) => {
    c.fillStyle = lg(c, 6, -22, 16, 24, [0, T(C.hi)], [0.24, T(mid)], [0.52, T(C.c)], [1, T(low)]); c.fillRect(-26, -30, 84, 64);
    blob(c, 18, -6, 17, 3.5, T(C.hi, 1.05, 0.4), 4, 0.1); blob(c, 40, 7, 8, 4, T(C.lo, 0.8, 0.55), 4); br(c, [[36, 8], [20, 6], [4, 14]], 0.9, 0.3, ink(0.35), 0.4);
  }, (c) => { // 갈기: 목등에서 뒤로 넘어옴
    const n = 46; for (let i = 0; i < n; i++) { const t = i / (n - 1), u = 1 - t, r = ((seed + i * 57) % 23) / 23, x = u * u * -14 + 2 * u * t * 16 + t * t * 44, y = u * u * -14.5 + 2 * u * t * -27 + t * t * -8.5; br(c, [[x + 2, y - 1.6], [x - 3 - r * 3, y + 2 + r * 2], [x - 9 - r * 5, y + 8 + r * 5]], 3, 0.6, T(C.mane, 0.8 + r * 0.9, 0.95), 0.5); }
    br(c, [[-15, -14.5], [4, -21.5], [24, -20.5], [42, -11]], 1.6, 1.2, T(C.mane, 0.7), 0.4);
  });
  const ear = (c, x, s = 1) => { c.moveTo(x - 3.4 * s, -7); c.bezierCurveTo(x - 5.6 * s, -13, x - 4.4 * s, -18, x - 1.4 * s, -22); c.bezierCurveTo(x + 2.6 * s, -18, x + 4.4 * s, -13, x + 3.6 * s, -7.5); c.closePath(); };
  add('head', [-12, -26, 51, 27], (c) => { ear(c, 1); c.moveTo(-3, -8); c.bezierCurveTo(4, -12, 12, -11.5, 18, -9.8); c.bezierCurveTo(26, -8, 33, -5.8, 39, -4.6); c.bezierCurveTo(45, -3.6, 48, 1, 47, 5.4); c.bezierCurveTo(46.4, 9.6, 43, 11.4, 38.5, 11); c.bezierCurveTo(34.5, 11.4, 30, 10.2, 26, 11.4); c.bezierCurveTo(20, 13.6, 16, 18, 8.5, 18); c.bezierCurveTo(0, 18, -6.5, 13, -7.5, 5); c.bezierCurveTo(-8.4, -1, -7, -5.5, -3, -8); c.closePath(); }, (c) => {
    c.fillStyle = lg(c, 14, -11, 20, 17, [0, T(C.hi)], [0.3, T(mid)], [0.6, T(C.c)], [1, T(low)]); c.fillRect(-14, -28, 68, 58);
    blob(c, 9, 7, 7, 6, T(C.hi, 1.02, 0.35), 4); blob(c, 41, 5, 6, 6, T(mx(C.lo, [40, 30, 30], 0.4), 0.9, 0.75), 4); blob(c, 26, 7, 8, 3, T(C.lo, 0.9, 0.5), 3);
    if (sock || C === COAT.white) br(c, [[8, -10], [22, -8.4], [40, -3]], 2.4, 3.4, T(white, 1, C === COAT.white ? 0.5 : 0.95), 0.4);
    P(c, (x) => { x.moveTo(-0.6, -9); x.quadraticCurveTo(-2.4, -14, -0.4, -18.6); x.quadraticCurveTo(2.6, -14, 2.4, -9); }, T(mx(C.lo, [90, 50, 44], 0.5)), 0);
    P(c, (x) => { x.moveTo(9.4, -1.2); x.quadraticCurveTo(13, -5.6, 18, -1.6); x.quadraticCurveTo(14, 1.6, 9.4, -1.2); }, '#1a0e0a', 0.7); c.beginPath(); c.arc(14.4, -2.6, 0.95, 0, 7); c.fillStyle = '#fff6e2'; c.fill(); br(c, [[7.6, -3.4], [12.6, -7], [19, -4]], 0.7, 1, ink(0.8), 0.6); // 눈
    br(c, [[42.6, -1.2], [44.2, 1], [42.8, 2.8]], 1.3, 1.6, ink(0.9), 0.7); br(c, [[46.4, 6.4], [41, 7.4], [35, 6.8]], 0.8, 0.5, ink(0.85), 0.5); br(c, [[15, 14], [18.5, 7], [16, 1.6]], 0.3, 0.8, ink(0.4), 0.6);
  }, (c) => { // 앞갈기와 굴레
    for (let i = 0; i < 9; i++) br(c, [[-2 + i * 0.5, -9], [4 + i * 1.2, -12 + i * 0.7], [11 + i * 1.1, -7.5 + i * 1.1]], 2, 0.5, T(C.mane, 0.8 + (i % 4) * 0.22), 0.6);
    const lea = '#7c1f16'; for (const [w, col] of [[3, INK], [1.9, lea]]) { br(c, [[-3, -9.4], [3.6, 2], [2, 17.4]], w, w, col, 0); br(c, [[30.5, -6.8], [31.4, 2], [30, 11]], w, w, col, 0); br(c, [[3.8, 3.2], [18, 4.4], [31, 2.4]], w, w, col, 0); br(c, [[31, 4.6], [37, 7.6]], w * 0.8, w * 0.8, col, 0); }
    for (const [x, y, r] of [[3.7, 3.2, 2.5], [31.2, 2.6, 2.1], [37.6, 7.6, 1.7]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = goldOf(c, x, y - r, x, y + r); c.fill(); c.strokeStyle = INK; c.lineWidth = 0.6; c.stroke(); }
  });
  // 다리: 앞다리 [위, 정강이, 발굽] 뒷다리 [넓적다리, 정강이, 발목 위, 발굽]. 모두 +y가 아래
  const legFill = (c, a, b, y0, y1) => { c.fillStyle = lg(c, a, 0, b, 0, [0, T(C.lo)], [0.4, T(mx(C.c, C.lo, 0.2))], [0.78, T(C.c)], [1, T(C.hi)]); c.fillRect(-30, -30, 60, 80); if (y1 > y0) { c.fillStyle = lg(c, 0, y0, 0, y1, [0, T(C.leg, 1, 0)], [1, T(C.leg, 1, 0.92)]); c.fillRect(-30, y0, 60, 60); } };
  add('f1', [-19, -22, 18, 49], (c) => { c.moveTo(-13, -12); c.bezierCurveTo(-16.5, 0, -13, 15, -7.4, 27); c.bezierCurveTo(-5.8, 32, -5.4, 38, -6, 42); c.bezierCurveTo(-6, 47.5, 6, 47.5, 6, 42); c.bezierCurveTo(5.6, 37, 7.2, 29, 9.6, 20); c.bezierCurveTo(13.6, 8, 15.4, -4, 11.4, -13); c.bezierCurveTo(4, -20, -7, -20, -13, -12); }, (c) => { legFill(c, -15, 14, 22, 46); blob(c, 5, 4, 4, 13, T(C.hi, 1.05, 0.42), 4, 0.1); br(c, [[-13.4, 2], [-11, 15], [-6.6, 27]], 0.3, 1.3, ink(0.55), 0.3); br(c, [[1, 12], [0.6, 24], [2, 34]], 0.3, 0.7, ink(0.3), 0.8); });
  add('f2', [-9, -10, 9, 28], (c) => { c.moveTo(-5.6, -3); c.bezierCurveTo(-6.2, 2, -4.5, 6, -4, 10); c.bezierCurveTo(-3.8, 14, -4.6, 17, -5.4, 20); c.bezierCurveTo(-5, 25, 4.4, 25, 5, 20); c.bezierCurveTo(4.5, 16, 3.8, 13, 4, 9); c.bezierCurveTo(4.2, 5, 6, 2, 5.6, -3); c.bezierCurveTo(4, -7, -4, -7, -5.6, -3); }, (c) => { legFill(c, -6, 6, 0, 0); c.fillStyle = T(C.leg, 1, 0.9); c.fillRect(-10, -12, 20, 44); blob(c, 2, 8, 1.4, 9, T(C.hi, 1, 0.4), 2); if (sock) { c.fillStyle = T(white, 0.96); c.fillRect(-10, 11, 20, 20); } });
  add('hf', [-8, -6, 13, 13], (c) => { c.moveTo(-4.4, -2); c.lineTo(-2.8, 3.6); c.lineTo(-5, 9.6); c.lineTo(9.4, 9.6); c.lineTo(6, 2.8); c.lineTo(4, -2); c.bezierCurveTo(2, -4.4, -2.4, -4.4, -4.4, -2); }, (c) => { c.fillStyle = T(sock ? white : C.leg, 0.95); c.fillRect(-10, -8, 26, 24); c.fillStyle = lg(c, -4, 0, 9, 0, [0, '#1c1411'], [0.6, '#4a3a31'], [1, '#7a6656']); c.beginPath(); c.moveTo(-3.4, 3.4); c.lineTo(6.6, 2.8); c.lineTo(11, 11); c.lineTo(-7, 11); c.fill(); });
  add('h1', [-26, -25, 24, 37], (c) => { c.moveTo(-17, -14); c.bezierCurveTo(-22.5, 0, -19, 16, -10, 27); c.bezierCurveTo(-5, 33.6, 6, 33.6, 10.4, 27); c.bezierCurveTo(17, 17, 20.6, 2, 15.6, -12); c.bezierCurveTo(8, -21, -9, -22, -17, -14); }, (c) => { legFill(c, -20, 18, 0, 0); blob(c, -2, -8, 9, 9, T(C.hi, 1.05, 0.38), 6); blob(c, -14, 14, 4, 10, T(C.lo, 0.85, 0.5), 4, -0.4); br(c, [[14, -8], [16, 6], [9.6, 25]], 0.2, 1.3, ink(0.55), 0.4); });
  add('h2', [-15, -13, 14, 40], (c) => { c.moveTo(-10, -4); c.bezierCurveTo(-11.4, 6, -8, 16, -6.6, 22); c.bezierCurveTo(-7, 26, -9.6, 28, -8.6, 32); c.bezierCurveTo(-6, 36.4, 5, 37, 6, 33); c.bezierCurveTo(5.4, 27, 5.8, 21, 7.6, 14); c.bezierCurveTo(10.4, 6, 11.4, 0, 9.4, -5); c.bezierCurveTo(5, -10.6, -6, -10.6, -10, -4); }, (c) => { legFill(c, -10, 10, 12, 38); br(c, [[-3, 4], [-3.6, 18], [-6, 29]], 0.3, 0.9, ink(0.4), 0.5); });
  add('h3', [-10, -11, 10, 33], (c) => { c.moveTo(-6.4, -3); c.bezierCurveTo(-7, 3, -5, 8, -4.5, 13); c.bezierCurveTo(-4.2, 18, -5, 21, -5.8, 24); c.bezierCurveTo(-5, 29, 4.6, 29, 5.4, 24); c.bezierCurveTo(5, 19, 4.2, 15, 4.4, 10); c.bezierCurveTo(4.6, 5, 6.2, 1, 5.8, -3); c.bezierCurveTo(4, -7.4, -4.6, -7.4, -6.4, -3); }, (c) => { legFill(c, -6, 6, 0, 0); c.fillStyle = T(C.leg, 1, 0.9); c.fillRect(-12, -13, 24, 50); blob(c, 2.4, 9, 1.4, 10, T(C.hi, 1, 0.36), 2); if (sock) { c.fillStyle = T(white, 0.96); c.fillRect(-12, 14, 24, 22); } });
  // 꼬리·갈기 다발: +x로 흐름 (그릴 때 물결치게)
  const hair = (len, w) => (c) => { c.moveTo(-2, -2.4); c.bezierCurveTo(len * 0.25, -w * 0.9, len * 0.6, -w * 1.1, len, -w * 0.25); c.bezierCurveTo(len * 0.86, -w * 0.05, len * 0.9, w * 0.25, len * 0.95, w * 0.62); c.bezierCurveTo(len * 0.6, w * 1.05, len * 0.25, w * 0.75, -2, 2.6); };
  const strands = (len, w, n) => (c) => { c.fillStyle = T(C.mane, 0.95); c.fillRect(-4, -w * 2, len + 8, w * 4); for (let i = 0; i < n; i++) { const r = ((seed + i * 37) % 29) / 29 * 2 - 1, q = ((seed + i * 53) % 31) / 31; br(c, [[-1, r * 1.8], [len * 0.35, r * w * 0.75], [len * (0.72 + q * 0.3), r * w * (0.7 + q * 0.3)]], 1.3, 0.4, T(mx(C.mane, C.hi, 0.12 + q * 0.3), 0.8 + q * 0.7, 0.85), 0.8); } };
  add('tail', [-5, -18, 68, 18], hair(63, 14), strands(63, 14, 34)); add('lock', [-4, -9, 32, 9], hair(28, 6.4), strands(28, 6.4, 12));
  // 안장·말다래·가슴걸이
  L.push({ id: 'tack', box: [-58, -116, 58, -45], draw: (c) => {
    const lea = '#7c1f16'; for (const [w, col] of [[3.6, INK], [2.3, lea]]) { br(c, [[14, -92], [32, -80], [51.5, -72]], w, w, col, 0); br(c, [[-16, -94], [-34, -88], [-55, -88]], w, w, col, 0); br(c, [[3, -60], [5, -47.5]], w, w, col, 0); }
    for (const [x, y] of [[24, -85.5], [34, -79.5], [44, -75]]) tassel(c, x, y, 10); for (const [x, y] of [[-27, -90.6], [-37, -87.6], [-47, -87.8]]) tassel(c, x, y, 9);
    P(c, (x) => { x.moveTo(-20, -97); x.quadraticCurveTo(0, -92, 18, -98); x.lineTo(23, -66); x.quadraticCurveTo(23, -54, 10, -53); x.lineTo(-14, -53); x.quadraticCurveTo(-26, -54, -25, -66); }, lg(c, 0, -98, 0, -52, [0, T(dye, 1.18)], [0.5, T(dye, 0.92)], [1, T(dye, 0.55)]), 1.4);
    for (const [w, col] of [[2.4, '#8a5a1c'], [1.5, '#f0cd74']]) { c.beginPath(); c.moveTo(20.4, -84); c.lineTo(20.2, -66); c.quadraticCurveTo(20, -56.6, 9.4, -56); c.lineTo(-13.4, -56); c.quadraticCurveTo(-22.6, -56.6, -22, -66); c.lineTo(-20.4, -84); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
    for (const s of [-13, 11]) { c.beginPath(); for (let i = 0; i < 26; i++) { const a = i * 0.42, r = 0.5 + i * 0.13; c.lineTo(s + Math.cos(a) * r, -63 + Math.sin(a) * r); } c.strokeStyle = 'rgba(244,212,128,.85)'; c.lineWidth = 0.8; c.stroke(); }
    P(c, (x) => { x.moveTo(-18, -96); x.bezierCurveTo(-23, -108, -15, -112, -10.6, -104); x.bezierCurveTo(-5, -98.4, 7, -98.4, 11.6, -104); x.bezierCurveTo(14, -114, 22.4, -112, 18.6, -98); x.quadraticCurveTo(0, -90.6, -18, -96); }, lg(c, 0, -112, 0, -92, [0, '#a8663a'], [0.5, '#6d3418'], [1, '#33150a']), 1.2);
    br(c, [[-18.6, -99], [-19, -107], [-13.6, -108.4]], 1.6, 1.6, '#e9bd5c', 0); br(c, [[12.4, -106], [16.6, -111], [19, -103]], 1.6, 1.6, '#e9bd5c', 0);
  } });
  return L;
}

// ── 사람 조각 ──
function manParts(g, dye, wp) {
  const L = [], add = (id, box, draw) => L.push({ id, box, draw }), K = lookOf(g), st = stockOf(g) || 'east', plate = st === 'euro', soft = st === 'africa' || st === 'americas', skin = rgb(K.skin), h = hash(g.name || '');
  const base = plate ? [150, 154, 164] : [[132, 110, 74], [104, 108, 120], [120, 72, 48], [92, 98, 88]][h % 4], hem = T(dye, 0.95);
  const rows = (c, x0, x1, y0, y1, w = 5.4, hh = 5) => { let k = 0; for (let y = y0; y < y1; y += hh * 0.82, k++) for (let x = x0 - (k % 2) * w * 0.5; x < x1; x += w) { const l = 1.45 - ((x - x0) / (x1 - x0)) * 0.55 - ((y - y0) / (y1 - y0)) * 0.25; c.beginPath(); c.moveTo(x + 0.3, y); c.lineTo(x + w - 0.3, y); c.lineTo(x + w - 0.3, y + hh * 0.7); c.quadraticCurveTo(x + w / 2, y + hh * 1.25, x + 0.3, y + hh * 0.7); c.closePath(); c.fillStyle = T(base, l); c.fill(); c.strokeStyle = ink(0.75); c.lineWidth = 0.55; c.stroke(); c.beginPath(); c.moveTo(x + 0.8, y + 0.6); c.lineTo(x + w - 0.8, y + 0.6); c.strokeStyle = 'rgba(255,240,205,.35)'; c.lineWidth = 0.5; c.stroke(); } };
  const steel = (c, x0, y0, x1, y1) => lg(c, x0, y0, x1, y1, [0, T(base, 1.6)], [0.35, T(base, 1.15)], [0.7, T(base, 0.8)], [1, T(base, 0.45)]);
  // 몸통: 엉덩이가 (0,0), 목이 (1,-37)
  add('torso', [-25, -48, 25, 12], (c) => {
    const body = (x) => { x.moveTo(-14, 6); x.bezierCurveTo(-13, -6, -19.4, -18, -18.4, -31); x.bezierCurveTo(-17, -39, -8, -41.6, 1, -41.6); x.bezierCurveTo(11, -41.6, 18, -38, 18.8, -30); x.bezierCurveTo(19, -18, 14, -7, 14.6, 6); x.quadraticCurveTo(0, 10.6, -14, 6); };
    P(c, body, steel(c, -14, -36, 14, 2), 0); c.save(); c.beginPath(); body(c); c.closePath(); c.clip();
    if (plate) { c.fillStyle = lg(c, -16, 0, 17, 0, [0, T(dye, 1.15)], [0.5, T(dye, 0.95)], [1, T(dye, 0.5)]); c.fillRect(-20, -34, 40, 46); br(c, [[1.6, -36], [2.4, -18], [1.4, 8]], 5, 5, T([238, 226, 196]), 0); br(c, [[-18, -23], [2, -21.5], [19, -23]], 5, 5, T([238, 226, 196]), 0); }
    else if (soft) { c.fillStyle = lg(c, -16, 0, 17, 0, [0, T(skin, 1.12)], [0.6, T(skin, 0.86)], [1, T(skin, 0.5)]); c.fillRect(-20, -44, 40, 56); br(c, [[-15, -36], [0, -20], [13, -4]], 7, 8, T(dye, 1), 0); br(c, [[-13, -38], [1, -23], [15, -7]], 1, 1, '#e9bd5c', 0); }
    else rows(c, -20, 20, -42, 8);
    blob(c, 13, -16, 6, 20, 'rgba(18,8,4,.42)', 5); blob(c, -10, -30, 5, 9, 'rgba(255,246,216,.2)', 4); c.restore();
    if (!soft && !plate) { for (const [x, y, r] of [[4.4, -26, 7.4]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = goldOf(c, x - 4, y - r, x + 4, y + r); c.fill(); c.strokeStyle = INK; c.lineWidth = 0.9; c.stroke(); c.beginPath(); c.arc(x, y, r - 2.1, 0, 7); c.fillStyle = lg(c, x - 4, y - 5, x + 4, y + 5, [0, '#fdfaf0'], [0.4, '#c4cbd4'], [1, '#5d6672']); c.fill(); c.strokeStyle = ink(0.8); c.lineWidth = 0.6; c.stroke(); } }
    c.beginPath(); body(c); c.closePath(); c.strokeStyle = INK; c.lineWidth = LW * 1.2; c.stroke();
    P(c, (x) => { x.moveTo(-14.4, -7.6); x.quadraticCurveTo(0, -3, 14.8, -7.6); x.lineTo(15, -1); x.quadraticCurveTo(0, 4, -14, -1); }, lg(c, 0, -8, 0, 3, [0, T(dye, 1.3)], [1, T(dye, 0.6)]), 0.9); // 허리띠
    P(c, (x) => x.arc(5, -2.6, 4.2, 0, 7), goldOf(c, 1, -7, 9, 2), 0.8); c.beginPath(); c.arc(5, -2.6, 1.7, 0, 7); c.fillStyle = '#8f2a20'; c.fill();
    P(c, (x) => { x.moveTo(-15, -36); x.quadraticCurveTo(-13, -46, 1, -46); x.quadraticCurveTo(15, -46, 16, -36); x.quadraticCurveTo(9, -29.6, 2, -30.6); x.quadraticCurveTo(-8, -29.6, -15, -36); }, lg(c, -10, -46, 10, -30, [0, T(dye, 1.32)], [0.5, T(dye, 1)], [1, T(dye, 0.55)]), 1.1); // 목도리(망토 매듭)
    br(c, [[-12, -38], [0, -33.4], [13.6, -38]], 0.5, 0.7, ink(0.5), 0.8); br(c, [[-8, -43], [2, -38.6], [11, -43]], 0.4, 0.5, ink(0.4), 0.8);
  });
  // 다리: 엉덩이가 (0,0). 앞으로 굽혀 등자를 디딤
  add('leg', [-15, -11, 32, 50], (c) => {
    P(c, (x) => { x.moveTo(11, 14); x.bezierCurveTo(9, 22, 6, 30, 6.6, 37); x.lineTo(5.4, 43); x.quadraticCurveTo(14, 46.4, 24, 44.6); x.quadraticCurveTo(28.6, 42, 24, 38.6); x.quadraticCurveTo(18, 37.4, 16.4, 34.6); x.bezierCurveTo(19, 28, 23.6, 21, 23.6, 13); }, lg(c, 6, 0, 24, 0, [0, '#18100d'], [0.55, '#3d2a20'], [1, '#6e5140']), LW);
    br(c, [[11.6, 20], [16, 22], [21.6, 19.6]], 1.6, 1.6, '#d9a743', 0); br(c, [[5.6, 42.6], [15, 45.6], [25, 44.2]], 1.4, 1.4, '#1a100c', 0);
    P(c, (x) => { x.moveTo(-9, -6); x.bezierCurveTo(2, -11, 13, -6, 20, 2); x.bezierCurveTo(27, 8, 27, 15, 22, 18.6); x.bezierCurveTo(16, 21, 10, 19, 3, 15); x.bezierCurveTo(-4, 13, -10, 8, -11, 2); x.quadraticCurveTo(-11.4, -4, -9, -6); }, hem, LW);
    c.save(); c.beginPath(); c.moveTo(-9, -7); c.bezierCurveTo(2, -12, 13, -6, 18.6, 0); c.bezierCurveTo(21, 5, 18, 12, 12, 14.6); c.bezierCurveTo(4, 14, -6, 10, -11, 4); c.closePath(); c.clip(); if (soft) { c.fillStyle = T(dye, 0.8); c.fillRect(-14, -14, 40, 36); } else { c.translate(2, 1); c.rotate(0.42); rows(c, -18, 24, -15, 16, 5.2, 5.2); } c.restore();
    c.beginPath(); c.moveTo(18.6, 0); c.bezierCurveTo(21, 5, 18, 12, 12, 14.6); c.bezierCurveTo(4, 14, -6, 10, -11, 4); c.strokeStyle = '#e4b653'; c.lineWidth = 1.5; c.stroke(); c.strokeStyle = ink(0.8); c.lineWidth = 0.5; c.stroke();
    P(c, (x) => x.ellipse(21.4, 12.4, 5, 6.2, -0.5, 0, 7), goldOf(c, 17, 6, 26, 19), 0.9); c.beginPath(); c.arc(21.2, 12, 2, 0, 7); c.fillStyle = '#7a4a14'; c.fill();
    c.beginPath(); c.moveTo(13, 47.4); c.quadraticCurveTo(15.4, 38.4, 21.6, 47); c.strokeStyle = '#d9a743'; c.lineWidth = 1.5; c.stroke();
  });
  add('arm1', [-9, -8, 9, 24], (c) => { P(c, (x) => { x.moveTo(-6, -2); x.bezierCurveTo(-7, 6, -6, 13, -5, 18); x.quadraticCurveTo(0, 22, 5, 18); x.bezierCurveTo(6.4, 12, 7, 5, 6, -2); x.quadraticCurveTo(0, -7, -6, -2); }, soft ? lg(c, -6, 0, 6, 0, [0, T(skin, 0.6)], [0.6, T(skin, 1)], [1, T(skin, 1.12)]) : lg(c, -6, 0, 6, 0, [0, T(dye, 0.5)], [0.6, T(dye, 0.9)], [1, T(dye, 1.25)]), LW); br(c, [[-4, 6], [0, 8], [5, 5]], 0.4, 0.4, ink(0.5), 1); br(c, [[-4.4, 13], [0, 15], [5, 12]], 0.4, 0.4, ink(0.5), 1); });
  add('arm2', [-9, -7, 9, 26], (c) => { // 팔목 갑옷과 쥔 주먹
    P(c, (x) => { x.moveTo(-5, -1); x.bezierCurveTo(-5.6, 5, -4.4, 10, -3.6, 14); x.lineTo(3.8, 14); x.bezierCurveTo(5, 9, 5.8, 4, 5, -1); x.quadraticCurveTo(0, -5, -5, -1); }, soft ? T(skin, 0.95) : steel(c, -5, 0, 5, 3), LW); if (!soft) { br(c, [[-4.6, 2], [0, 3.4], [5, 2]], 1.1, 1.1, '#e0b04c', 0); br(c, [[-3.8, 11.8], [0, 12.8], [4, 11.8]], 1.3, 1.3, '#e0b04c', 0); }
    P(c, (x) => { x.moveTo(-4.6, 15); x.quadraticCurveTo(-6, 20, -2.6, 22.6); x.quadraticCurveTo(3, 24, 5, 20); x.quadraticCurveTo(6, 15.6, 3.6, 13.6); x.quadraticCurveTo(-2, 12, -4.6, 15); }, lg(c, -5, 14, 5, 22, [0, T(skin, 1.12)], [1, T(skin, 0.68)]), 1); for (const x of [-2, 0.6, 3]) br(c, [[x, 18], [x + 0.2, 21.8]], 0.5, 0.4, ink(0.6), 0);
  });
  add('pad', [-15, -12, 15, 17], (c) => { // 어깨 갑옷: 세 겹
    for (const [y, w, hh] of [[6, 11.4, 8], [1.6, 11, 8], [-3.4, 10, 8.6]]) { P(c, (x) => { x.moveTo(-w, y); x.quadraticCurveTo(-w - 0.6, y - hh, 0, y - hh); x.quadraticCurveTo(w + 0.6, y - hh, w, y); x.quadraticCurveTo(w * 0.8, y + hh * 0.9, 0, y + hh); x.quadraticCurveTo(-w * 0.8, y + hh * 0.9, -w, y); }, soft ? lg(c, -10, y - 6, 10, y + 6, [0, T(dye, 1.3)], [1, T(dye, 0.5)]) : steel(c, -9, y - 6, 9, y + 7), 1); br(c, [[-w * 0.94, y + 1.4], [0, y + hh * 0.9], [w * 0.94, y + 1.4]], 1.3, 1.3, '#e4b653', 0); }
    c.beginPath(); c.arc(0, -5.4, 2.6, 0, 7); c.fillStyle = goldOf(c, -2, -8, 2, -3); c.fill(); c.strokeStyle = INK; c.lineWidth = 0.7; c.stroke();
  });
  // 망토: +x로 흐름
  add('cape', [-5, -31, 90, 31], (c) => {
    const f = (x) => { x.moveTo(-1, -9); x.bezierCurveTo(22, -13, 50, -23, 82, -26); x.lineTo(86.6, -15); x.lineTo(81.6, -4); x.lineTo(87.6, 7); x.lineTo(80.6, 16); x.lineTo(83, 26); x.bezierCurveTo(52, 23, 22, 15, -1, 9); };
    P(c, f, lg(c, 0, 0, 86, 0, [0, T(dye, 0.72)], [0.3, T(dye, 1.12)], [0.75, T(dye, 0.98)], [1, T(dye, 0.8)]), LW * 1.2); c.save(); c.beginPath(); f(c); c.closePath(); c.clip();
    for (const [a, b, k] of [[-5, -17, 0.45], [-1, -5, 0.35], [3, 8, 0.45], [6.4, 18, 0.35]]) { br(c, [[2, a], [40, (a + b) * 0.55], [88, b]], 0.6, 2.6, `rgba(14,4,4,${k})`, 0.6); br(c, [[4, a - 1.6], [42, (a + b) * 0.55 - 2.4], [88, b - 3.4]], 0.3, 1.5, T(mx(dye, [255, 240, 220], 0.4), 1.1, 0.42), 0.6); }
    for (const [w, col] of [[3, '#8a5a1c'], [1.8, '#f0cd74']]) { c.beginPath(); c.moveTo(78, -30); c.lineTo(82, -15); c.lineTo(77, -4); c.lineTo(83, 7); c.lineTo(76, 16); c.lineTo(78.6, 30); c.strokeStyle = col; c.lineWidth = w; c.stroke(); } c.restore();
  });
  // 머리: 초상을 비스듬히 돌려 붙임. 목 자리(초상 120,160)가 (0,0)
  const hs = 0.4, W = 248 * hs; add('face', [-124 * hs - 2, -150 * hs - 2, 124 * hs + 2, 98 * hs + 2], (c, q) => {
    const px = Math.round(W * q), I = headCut(g, px), S = document.createElement('canvas'); S.width = S.height = px; const s = S.getContext('2d'); s.drawImage(I, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = INK; s.fillRect(0, 0, px, px);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; c.drawImage(S, -124 * hs + Math.cos(a) * LW * 1.1, -150 * hs + Math.sin(a) * LW * 1.1, W, W); } c.drawImage(I, -124 * hs, -150 * hs, W, W); S.width = I.width = 0;
  });
  const long = LONG.has(wp), wl = long ? 186 : 122; L.push({ id: 'wp', box: [0, -wl * 0.1, wl, wl * 0.1], wl, long, draw: (c) => { c.translate(0, -wl * 0.1); drawWeapon(c, wl, wl * 0.2, wp, T(dye, 1.1)); } });
  return L;
}
const shadow = { id: 'shadow', box: [-80, -14, 80, 14], q: 0.35, draw: (c) => { c.scale(1, 0.175); const g = c.createRadialGradient(0, 0, 0, 0, 0, 80); g.addColorStop(0, 'rgba(12,8,8,.62)'); g.addColorStop(0.55, 'rgba(12,8,8,.42)'); g.addColorStop(1, 'rgba(12,8,8,0)'); c.fillStyle = g; c.fillRect(-80, -80, 160, 160); } };
// 풀포기(눈밭·모래에서는 마른 풀)와 돌
const tuftPart = (gr) => ({ id: 'tuft', box: [-15, -17, 15, 3], q: 0.9, draw: (c) => { c.beginPath(); c.ellipse(0, 1, 12, 2, 0, 0, 7); c.fillStyle = 'rgba(12,10,6,.35)'; c.fill(); for (let i = 0; i < 15; i++) { const r = ((i * 37) % 17) / 17, x = -10 + i * 1.4, l = 7 + r * 8, d = (x * 0.35) + (r - 0.5) * 4; br(c, [[x * 0.6, 1.5], [x * 0.8 + d * 0.3, -l * 0.55], [x + d, -l]], 1.7, 0.3, T(gr, 0.62 + (i % 4) * 0.24), 0.5); } } });
// 멀리 늘어선 군사들: 창과 깃발 (한 나라에 한 줄, 가로로 이어 붙임)
const armyPart = (dye, name, seed) => ({ id: 'army', box: [0, -58, 236, 6], q: 0.62, draw: (c) => {
  let r = seed * 7919 + 13; const R = () => (r = (r * 48271) % 2147483647) / 2147483647, dark = mx(dye, [26, 16, 14], 0.78);
  for (const [n, y, k, sh] of [[34, -2, 0.82, 1.5], [26, 5, 1.05, 1]]) for (let i = 0; i < n; i++) {
    const x = (i + 0.5 + (R() - 0.5) * 0.5) * 236 / n, z = k * (0.92 + R() * 0.16), col = T(dark, sh * (0.8 + R() * 0.4)); if (x < 6 || x > 230) continue;
    c.strokeStyle = col; c.lineWidth = 0.9; c.beginPath(); c.moveTo(x + 3 * z, y - 2); c.lineTo(x + 3 * z + R() * 1.6, y - (27 + R() * 6) * z); c.stroke(); c.fillStyle = col; c.beginPath(); c.moveTo(x + 3 * z - 1.1, y - 28 * z); c.lineTo(x + 3 * z + 1.4, y - 34 * z); c.lineTo(x + 3 * z + 2.6, y - 28 * z); c.fill();
    c.beginPath(); c.arc(x, y - 15 * z, 3.3 * z, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 1, y - 17.6 * z); c.lineTo(x, y - 21.6 * z); c.lineTo(x + 1, y - 17.6 * z); c.fill(); c.beginPath(); c.ellipse(x, y - 5 * z, 5.4 * z, 8.4 * z, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,220,160,.35)'; c.lineWidth = 0.6; c.beginPath(); c.arc(x, y - 15 * z, 3 * z, -2.6, -0.8); c.stroke();
  }
  for (const [x, z] of [[34, 1], [112, 0.84], [186, 1.06]]) { // 깃발
    c.strokeStyle = '#1d110b'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, 4); c.lineTo(x, -56 * z); c.stroke(); P(c, (q) => { q.moveTo(x, -55 * z); q.quadraticCurveTo(x + 9, -58 * z, x + 21 * z, -53 * z); q.quadraticCurveTo(x + 19 * z, -44 * z, x + 21.6 * z, -33 * z); q.quadraticCurveTo(x + 10, -36 * z, x, -32 * z); }, lg(c, x, 0, x + 22, 0, [0, T(dye, 0.75)], [0.4, T(dye, 1.15)], [1, T(dye, 0.8)]), 0.9);
    c.font = `800 ${Math.round(13 * z)}px "Noto Serif KR", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = dye[0] * 0.3 + dye[1] * 0.59 + dye[2] * 0.11 > 150 ? '#1d110b' : '#fff3d6'; c.fillText([...(name || '?')][0], x + 10.6 * z, -44 * z);
  }
} });

// ── 굽기: 조각을 한 장에 빈틈없이 놓음 ──
const SHEET = 2048;
export function riderSheet(g, key, who, q, gr = [110, 130, 60]) { // who: [{gen, hex, wp, nat}], q: 한 단위에 몇 픽셀
  const all = [], coat = who.map((w) => coatOf(w.gen.name)); if (coat[0] === coat[1]) { const k = /여포/.test(who[0].gen.name) ? 1 : /여포/.test(who[1].gen.name) || HORSE[who[0].gen.name] == null ? 0 : 1; coat[k] = { red: 'bay', bay: 'grey', chest: 'black', black: 'chest', white: 'grey', grey: 'bay', dun: 'black' }[coat[k]]; } // 두 말의 털빛이 같으면 한쪽을 바꿔 헷갈리지 않게
  who.forEach((w, i) => { const dye = color(w.hex).slice(0, 3), seed = hash(w.gen.name); for (const p of [...horseParts(COAT[coat[i]], dye, seed % 97), ...manParts(w.gen, dye, w.wp), armyPart(dye, w.nat, seed % 89 + 1), ...(i ? [] : [shadow, tuftPart(gr)])]) all.push({ ...p, who: i, s: q * (p.q || 1) }); });
  const pack = (k) => { let x = 0, y = 0, rh = 0; for (const p of [...all].sort((a, b) => (b.box[3] - b.box[1]) * b.s - (a.box[3] - a.box[1]) * a.s)) { p.w = Math.ceil((p.box[2] - p.box[0]) * p.s * k) + 4; p.h = Math.ceil((p.box[3] - p.box[1]) * p.s * k) + 4; if (x + p.w > SHEET) { x = 0; y += rh; rh = 0; } p.x = x; p.y = y; x += p.w; rh = Math.max(rh, p.h); } return y + rh; };
  let k = 1, H = pack(1); while (H > SHEET && k > 0.4) { k *= 0.94; H = pack(k); } H = Math.min(SHEET, Math.ceil(H / 4) * 4);
  const out = who.map(() => ({}));
  for (const p of all) { const s = p.s * k; out[p.who][p.id] = { uv: [(p.x + 2) / SHEET, (p.y + 2) / H, (p.x + 2 + (p.box[2] - p.box[0]) * s) / SHEET, (p.y + 2 + (p.box[3] - p.box[1]) * s) / H], b: p.box, wl: p.wl, long: p.long }; }
  g.sheet(key, SHEET, H, (c) => { for (const p of all) { const s = p.s * k; c.save(); c.beginPath(); c.rect(p.x, p.y, p.w, p.h); c.clip(); c.translate(p.x + 2 - p.box[0] * s, p.y + 2 - p.box[1] * s); c.scale(s, s); c.lineJoin = c.lineCap = 'round'; try { p.draw(c, s); } catch (e) { console.error(p.id, e); } c.restore(); } });
  return out;
}

// ── 자세 ──
const ring = (K, p) => { p -= Math.floor(p); let i = 0; while (i < K.length - 1 && K[i + 1][0] <= p) i++; const n = K.length, G = (j) => { const w = Math.floor(j / n); return [K[((j % n) + n) % n], w]; }, [a, wa] = G(i - 1), [b] = G(i), [c, wc] = G(i + 1), [d, wd] = G(i + 2), t = (p - b[0]) / (c[0] + wc - b[0]), t1 = b[0] - a[0] - wa, t2 = c[0] + wc - b[0], t3 = d[0] + wd - c[0] - wc; return b.slice(1).map((v, k) => { const B = v, C = c[k + 1], m1 = ((B - a[k + 1]) / t1 * t2 + (C - B)) / 2, m2 = ((C - B) + (d[k + 1] - C) / t3 * t2) / 2; return (2 * t ** 3 - 3 * t * t + 1) * B + (t ** 3 - 2 * t * t + t) * m1 + (-2 * t ** 3 + 3 * t * t) * C + (t ** 3 - t * t) * m2; }); };
const FORE = [[0, 60, 46, 34], [0.14, 40, 34, 10], [0.28, 8, 7, 0], [0.42, -24, -30, -34], [0.54, -28, -80, -92], [0.68, 8, -112, -124], [0.82, 50, -58, -70], [0.93, 66, 14, 0]];
const HIND = [[0, -10, -62, -46, -78], [0.14, 8, -80, -34, -74], [0.3, 46, -60, -4, -30], [0.46, 72, -18, 30, 24], [0.58, 66, -6, 36, 16], [0.72, 42, -26, 12, 0], [0.86, 14, -46, -20, -20]];
const S2 = (p) => Math.sin(p * Math.PI * 2);
// 달리기: p는 걸음(1이 한 번 내딛음)
export const gallop = (p, k = 1) => ({ y: -76 - 3 * k * S2(p + 0.2), p: 5.5 * k * S2(p - 0.03), nk: -38 + 7 * S2(p - 0.22), hd: 30 + 6 * S2(p - 0.3), F: [ring(FORE, p), ring(FORE, p - 0.11)], H: [ring(HIND, p - 0.03), ring(HIND, p + 0.08)], tl: 176 + 8 * S2(p), wind: 1 });
export const stand = (t = 0) => ({ y: -76, p: 0, nk: -52 + 1.6 * Math.sin(t * 0.0021), hd: 44 + 2 * Math.sin(t * 0.0017), F: [[2, 0, 0], [-3, 2, 0]], H: [[26, -32, 5, 0], [30, -35, 4, 0]], tl: 112 + 5 * Math.sin(t * 0.0014), wind: 0.25 });
// 앞발 들기: t로 앞발을 허우적
export const rear = (t = 0) => ({ y: -92, p: -44, nk: -74, hd: 24 + 3 * Math.sin(t * 0.009), F: [[86 + 9 * Math.sin(t * 0.014), -22 + 16 * Math.sin(t * 0.014 + 1), -40], [58 + 9 * Math.sin(t * 0.014 + 2.4), -58 + 16 * Math.sin(t * 0.014 + 3.2), -70]], H: [[32, -34, 14, 0], [44, -30, 22, 0]], tl: 128, wind: 0.6 });
// 멈춰 버티기: 앞발을 뻗어 밀리지 않으려 함
export const brace = () => ({ y: -68, p: -13, nk: -62, hd: 20, F: [[34, 28, 10], [46, 34, 16]], H: [[58, -44, 30, 0], [48, -40, 22, 0]], tl: 150, wind: 0.6 });
export const blendPose = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const v = (x, y) => (Array.isArray(x) ? x.map((q, i) => v(q, y[i])) : mix(x, y, k)), o = {}; for (const i in a) o[i] = v(a[i], b[i]); return o; };

// 관절 자리 셈하기. 가장 낮은 발굽이 땅에 닿게 몸을 올리거나(파묻힘 막기), plant면 늘 땅에 붙임
const LF = [43, 21], LH = [27, 31, 25], chain = (x, y, A, L) => { const J = [[x, y]]; for (let i = 0; i < L.length; i++) { x += Math.sin(A[i] * D) * L[i]; y += Math.cos(A[i] * D) * L[i]; J.push([x, y]); } return J; };
export function solve(Q, plant) {
  const B = at(0, Q.y, Q.p * D), S = pt(B, 31, 4), H = pt(B, -36, -6); // 몸 그림의 가운데는 (0,-76)
  const F = Q.F.map((a, i) => chain(S[0] + (i ? 3 : 0), S[1], a, LF)), R = Q.H.map((a, i) => chain(H[0] + (i ? 3 : 0), H[1], a, LH)); let low = -1e9;
  for (const [J, A] of [...F.map((j, i) => [j[2], Q.F[i][2]]), ...R.map((j, i) => [j[3], Q.H[i][3]])]) low = Math.max(low, J[1] + 9.6 * Math.cos(A * D) + 7 * Math.abs(Math.sin(A * D)));
  return { B, F, R, lift: plant ? low : Math.max(0, low), back: R[0][3][0] };
}

// ── 그리기 ──
const add = (g, M, s, o, tint, x = 0) => { const b = s.b; g.add(M, b[0], b[1], b[2] - b[0], b[3] - b[1], 23, o.col || tint?.c || [255, 255, 255, 1], o.al, { uv: s.uv, bw: o.f ? o.f : tint ? tint.k : 0, col2: o.add || NO }, null, o.gray || x); };
const wave = (g, M, s, o, tint, amp, k, ph, droop, fold) => { const b = s.b, E = 1 + amp + Math.abs(droop), h = b[3] - b[1], y = (b[1] + b[3]) / 2; g.add(M, b[0], y - h / 2 * E, b[2] - b[0], h * E, 31, o.col || tint?.c || [255, 255, 255, 1], o.al, { uv: s.uv, r: [amp, k, ph, droop], bw: o.f ? o.f : tint ? tint.k : 0, tex: E, sf: fold, col2: o.add || NO }, null, o.gray || 0); };
const FAR = { c: [22, 12, 12, 1], k: 0.42 };
const ik = (ax, ay, bx, by, l1, l2, s) => { const dx = bx - ax, dy = by - ay, d = Math.min(Math.hypot(dx, dy) || 0.01, l1 + l2 - 0.05), b = Math.atan2(dx, dy), a = Math.acos(cl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), a1 = b + s * a, ex = ax + Math.sin(a1) * l1, ey = ay + Math.cos(a1) * l1; return [a1, Math.atan2(ax + dx / (Math.hypot(dx, dy) || 1) * d - ex, ay + dy / (Math.hypot(dx, dy) || 1) * d - ey), ex, ey]; };

// 말 한 마리 (사람은 그 위에 drawMan). o: {al, f 물들임, col, add, gray}
export function drawHorse(g, M, S, Q, J, o, now) {
  const L = (s, A, seg, tint, out) => { const n = seg.length; for (let i = n - 1; i >= 0; i--) { const [x, y] = s[i]; add(g, mul(M, at(x, y - J.lift, -A[i] * D)), S[seg[i] + (out ? '_' : '')], o, tint); } };
  const fs = ['f1', 'f2', 'hf'], hs = ['h1', 'h2', 'h3', 'hf'], ph = now * 0.012, w = Q.wind, B = mul(M, mul(at(0, -J.lift), J.B)), BM = mul(B, at(0, 76));
  for (const out of [1, 0]) { L(J.F[1], Q.F[1], fs, FAR, out); L(J.R[1], Q.H[1], hs, FAR, out); }
  const TM = mul(B, at(-52, -15, (Q.tl - Q.p) * D)), tw = (n) => wave(g, TM, S[n], o, null, 0.26 * (0.35 + w), 4.6, ph * (0.5 + w * 0.8), 0, 0);
  const nk = Q.nk * D;
  const NL = pt(mul(at(0, -J.lift), J.B), 35, -9), NN = mul(M, at(NL[0], NL[1], nk)), HL = [NL[0] + Math.cos(nk) * 43 - Math.sin(nk) * -2, NL[1] + Math.sin(nk) * 43 + Math.cos(nk) * -2], HM = mul(M, at(HL[0], HL[1], Q.hd * D));
  tw('tail_'); add(g, BM, S.body_, o); add(g, NN, S.neck_, o); add(g, HM, S.head_, o);
  for (const [s, A, id] of [[J.F[0], Q.F[0], 'f1_'], [J.R[0], Q.H[0], 'h1_']]) add(g, mul(M, at(s[0][0], s[0][1] - J.lift, -A[0] * D)), S[id], o);
  for (let i = 0; i < 5; i++) { const t = 0.12 + i * 0.2, x = -12 + t * 52, y = -14 - Math.sin(t * 2.6) * 6.5, z = 0.62 + 0.1 * Math.sin(i * 2.1), LM = mul(NN, at(x + 3, y + 3, Math.PI + 0.35 - nk * 0.5 * w - (1 - w) * 0.9, z)); for (const n of ['lock_', 'lock']) wave(g, LM, S[n], o, null, 0.42 * (0.3 + w), 3.4, ph * (0.6 + w) + i * 1.3, 0.25, 0); }
  tw('tail'); add(g, BM, S.body, o); add(g, NN, S.neck, o); add(g, HM, S.head, o);
  for (const [s, A, seg] of [[J.F[0], Q.F[0], fs], [J.R[0], Q.H[0], hs]]) { for (let i = seg.length - 1; i > 0; i--) add(g, mul(M, at(s[i][0], s[i][1] - J.lift, -A[i] * D)), S[seg[i] + '_'], o); for (let i = seg.length - 1; i >= 0; i--) add(g, mul(M, at(s[i][0], s[i][1] - J.lift, -A[i] * D)), S[seg[i]], o); }
  add(g, BM, S.tack, o);
  return { saddle: mul(mul(at(0, -J.lift), J.B), at(-1, -24)), bit: [HL[0] + Math.cos(Q.hd * D) * 37 - Math.sin(Q.hd * D) * 7.6, HL[1] + Math.sin(Q.hd * D) * 37 + Math.cos(Q.hd * D) * 7.6] };
}
// 사람. R: {lean 몸 기울기, hd 고개, grip [x,y] 무기 쥔 손(몸 기준), wa 무기 각, two 두 손으로 쥔 정도, cape 망토 날림, x,y 안장 자리}
const seg = (g, M, a, b, w, col, o) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); g.add(mul(M, at(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]))), -w * 0.3, -w / 2, l + w * 0.6, w, 23, o.f ? o.col || col : col, o.al, { uv: [0, 0, 0, 0], bw: 2 }, null, 0); };
export function drawMan(g, M, S, R, o, now, bit) {
  const T0 = at(R.x, R.y, R.lean * D), B = mul(M, T0), long = S.wp.long, hold = long ? 0.42 : 0.115, len = S.wp.wl; let G = R.grip;
  const NS = [-10, -32], FS = [11, -32], rch = 30.5, d = Math.hypot(G[0] - NS[0], G[1] - NS[1]); if (d > rch) G = [NS[0] + (G[0] - NS[0]) / d * rch, NS[1] + (G[1] - NS[1]) / d * rch];
  const wa = R.wa * D - R.lean * D, G2 = [G[0] - Math.cos(wa) * len * 0.17, G[1] - Math.sin(wa) * len * 0.17], inv = (p) => { const c = Math.cos(-R.lean * D), s = Math.sin(-R.lean * D), x = p[0] - R.x, y = p[1] - R.y; return [x * c - y * s, x * s + y * c]; };
  const arm = (P0, H, s, tint) => { const [a, b, ex, ey] = ik(P0[0], P0[1], H[0], H[1], 16.5, 18, s); add(g, mul(B, at(P0[0], P0[1], -a)), S.arm1, o, tint); return () => add(g, mul(B, at(ex, ey, -b)), S.arm2, o, tint); };
  wave(g, mul(B, at(-7, -36, Math.PI - R.lean * D + (R.cape ?? 0.1))), S.cape, o, null, 0.30, 5.2, now * 0.0125, 0.12, 0.9);
  // 먼 손: 고삐를 쥐거나 무기 자루를 받침
  const rein = [19, -13], F2 = [mix(rein[0], G2[0], R.two || 0), mix(rein[1], G2[1], R.two || 0)]; if (R.legs) add(g, mul(B, at(4, 0, R.legs * D)), S.leg, o, FAR);
  arm(FS, F2, -1, FAR)(); if (bit && (R.two || 0) < 0.5) { const b = inv(bit), h = [F2[0] + 2, F2[1] + 2]; for (const [w, col] of [[2.1, [30, 16, 10, 1]], [1.1, [150, 44, 30, 1]]]) { const m = [(b[0] + h[0]) / 2, (b[1] + h[1]) / 2 + 5]; seg(g, B, b, m, w, col, o); seg(g, B, m, h, w, col, o); } }
  add(g, B, S.torso, o); add(g, mul(B, at(-1, 1, (R.leg ?? -R.lean) * D)), S.leg, o);
  const HM = mul(B, at(1.5, -37, (R.hd || 0) * D)); add(g, HM, S.face, o);
  const fin = arm(NS, G, -1); if (!R.drop) add(g, mul(B, at(G[0], G[1], wa)), { ...S.wp, b: [-len * hold, S.wp.b[1], len * (1 - hold), S.wp.b[3]] }, o); fin(); add(g, mul(B, at(NS[0], NS[1] + 1, -0.1)), S.pad, o);
  const tip = pt(T0, G[0] + Math.cos(wa) * len * (1 - hold) * 0.86, G[1] + Math.sin(wa) * len * (1 - hold) * 0.86); return { tip, grip: pt(T0, G[0], G[1]), head: pt(T0, 1.5, -58) };
}

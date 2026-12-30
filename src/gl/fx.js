// 연출: 불꽃·빛줄기·충격파·흙먼지·날아가는 화살·피해 숫자·붓글씨 띠. 지도 위('under') 또는 모든 화면 위('over')에 WebGL로 그림
import { SELF } from './node.js';
import { view } from './css.js';
import { line } from './paint.js';
import { gfx } from '../gfx.js';
import { pref } from '../prefs.js';

const list = [], nums = []; let jolt = { t0: -1e9, dur: 1, amp: 0 };
const calm = () => view.reduce || !pref('shake', true); // 움직임 줄이기 · 설정 「화면 흔들림」 끔
export const fxActive = () => list.length > 0 || nums.length > 0 || quakes.length > 0 || performance.now() - jolt.t0 < jolt.dur;
export const shakeScreen = (amp = 7, dur = 420) => { if (calm()) return; jolt = { t0: performance.now(), dur, amp }; SELF.onDirty?.(); };
export const shake = (now) => { const t = (now - jolt.t0) / jolt.dur; if (t < 0 || t >= 1) return [0, 0]; const a = jolt.amp * (1 - t) ** 2; return [Math.sin(now * 0.09) * a, Math.cos(now * 0.113) * a * 0.7]; };
// ── 지도만 흔듦 (단추와 글은 그대로): 부딪힌 쪽으로 툭 밀렸다가 잦아들고, zoom만큼 확 당겨졌다 돌아옴 ──
const quakes = []; let MT = null; // MT: 지금 그리는 동안의 지도 어긋남 [x, y, 배율, 가운데 x, 가운데 y]
export const shakeMap = (amp = 4, dur = 260, { wait = 0, zoom = 0, dir = [0, 1] } = {}) => { if (calm()) return; quakes.push({ t0: performance.now() + wait, dur, amp, zoom, dir, s: Math.random() * 6 }); if (quakes.length > 8) quakes.shift(); SELF.onDirty?.(); };
export const mapShake = (now, w, h) => {
  let x = 0, y = 0, z = 0;
  for (let i = quakes.length - 1; i >= 0; i--) { const q = quakes[i], u = now - q.t0, t = u / q.dur; if (t >= 1) { quakes.splice(i, 1); continue; } if (t < 0) continue; const a = q.amp * (1 - t) ** 2, c = Math.cos(u * 0.098); x += (q.dir[0] * c + Math.sin(u * 0.131 + q.s) * 0.45) * a; y += (q.dir[1] * c + Math.sin(u * 0.117 + q.s * 2) * 0.45) * a; z += q.zoom * (1 - t) ** 3; }
  if (!x && !y && !z) return null; const m = Math.hypot(x, y); if (m > 11) { x *= 11 / m; y *= 11 / m; }
  return [x, y, 1 + Math.min(0.06, z) + (2.2 * Math.max(Math.abs(x) / w, Math.abs(y) / h))]; // 밀려도 가장자리가 비지 않게 그만큼 키움
};
const push = (e) => { e.t0 = performance.now() + (e.wait || 0); list.push(e); if (list.length > 60) list.shift(); SELF.dirtyPaint = true; SELF.onDirty?.(); return e; };
export const clearFx = () => { list.length = 0; nums.length = 0; quakes.length = 0; };
const ID = [1, 0, 0, 1, 0, 0], NO = [0, 0, 0, 0], SOLID = [0, 0, 0, 1], WHITE = [255, 255, 255, 1], R2 = [2, 2, 2, 2];
const out = (t) => 1 - (1 - t) ** 3, clamp = (t, a = 0, b = 1) => Math.max(a, Math.min(b, t)), rnd = Math.random, turn = (x, y, a, k = 1) => { const c = Math.cos(a) * k, s = Math.sin(a) * k; return [c, s, -s, c, x, y]; };
export function drawFx(g, layer, now, M, C, mt = null) {
  for (let i = list.length - 1; i >= 0; i--) { const e = list[i], t = (now - e.t0) / e.dur; if (t >= 1) { list.splice(i, 1); continue; } }
  MT = mt; for (const e of list) if (e.layer === layer && now >= e.t0) e.draw(g, (now - e.t0) / e.dur, now - e.t0, C);
  if (layer === 'under') drawNums(now, C); MT = null;
}
const at = (p) => { const q = typeof p === 'function' ? p() : p; if (!q || !MT) return q; const [ox, oy, z, cx, cy] = MT; return [cx + (q[0] - cx) * z + ox, cy + (q[1] - cy) * z + oy, (q[2] ?? 1) * z]; };
// 흙먼지·연기 덩이 하나 (저: 부드러운 얼룩으로)
const puff = (g, x, y, r, a, dark, light, seed, fade, C) => { if (a <= 0.01) return; if (gfx().q > 1) g.add(ID, x - r, y - r, r * 2, r * 2, 9, dark, a * 0.6, { col2: SOLID, sf: 1.4 }, C, 0); else g.add(ID, x - r, y - r, r * 2, r * 2, 22, dark, a, { col2: light, uv: [seed, fade, 0, 0] }, C, 0); };
const SOOT = [[48, 40, 36, 1], [136, 114, 96, 1]], DUST = [[104, 82, 56, 1], [214, 190, 148, 1]], STONE = [[92, 82, 72, 1], [226, 214, 194, 1]], SNOWD = [[150, 164, 186, 1], [244, 248, 255, 1]], ARROW = [[62, 40, 22, 1], [206, 208, 212, 1], [255, 206, 112, 1]];
// 튀는 불티 하나: 빠를 때는 길게, 느려지면 점으로
const spark = (g, x, y, vx, vy, z, a, c, C) => { const v = Math.hypot(vx, vy), L = clamp(v * 0.036, z, 30), M = turn(x, y, Math.atan2(vy, vx)); g.add(M, -L * 1.25, -z * 1.5, L * 1.9, z * 3, 9, c, a * 0.7, { col2: NO }, C, 0); g.add(M, -L * 0.8, -z * 0.5, L * 1.1, z, 9, [255, 246, 220, 1], a, { col2: NO, sf: 0.7 }, C, 0); };
// 불티·흙먼지: p=[x,y] 또는 그때그때 자리를 돌려주는 함수(지도를 끌어도 따라감)
export function burst(p, { n = 34, col = [255, 176, 70, 1], col2 = [255, 90, 40, 1], speed = 150, size = 7, dur = 1100, grav = 160, layer = 'under', smoke = 0, wait = 0 } = {}) {
  if (view.reduce) n = Math.min(n, 6); else if (gfx().q > 1) n = Math.ceil(n * 0.6);
  const ps = Array.from({ length: n }, () => { const a = rnd() * Math.PI * 2, v = speed * 2.4 * (0.25 + rnd()); return { x: Math.cos(a) * v, y: Math.sin(a) * v * 0.8 - speed * 0.7, s: size * (0.16 + rnd() * 0.22), l: 0.45 + rnd() * 0.55, c: rnd() }; });
  const sm = Array.from({ length: smoke }, () => ({ x: (rnd() - 0.5) * 66, y: -16 - rnd() * 52, s: 20 + rnd() * 26, k: rnd() * 9 }));
  push({ layer, dur, wait, draw: (g, t, ms, C) => {
    const [x, y, k = 1] = at(p) || []; if (x == null) return; const s = ms / 1000, e = Math.exp(-s * 3.4), dr = (1 - e) / 3.4 + 0.03;
    for (const q of sm) puff(g, x + q.x * k * out(t), y + q.y * k * out(t), q.s * k * (0.5 + 0.8 * out(t)), (1 - t) * 0.72, SOOT[0], SOOT[1], q.k, t * 0.8, C);
    for (const q of ps) { const a = clamp((1 - t / q.l) * 1.8); if (a <= 0) continue; spark(g, x + q.x * dr * k, y + (q.y * dr + grav * s * s * 0.5) * k, q.x * e * k, (q.y * e + grav * s) * k, q.s * k * 1.3, a, q.c < 0.5 ? col : col2, C); }
  } });
}
export const ringFx = (p, { r = 120, col = [255, 210, 120, 1], dur = 700, layer = 'under', wait = 0, w = 0.16 } = {}) => push({ layer, dur, wait, draw: (g, t, ms, C) => { const [x, y, k = 1] = at(p) || []; if (x == null) return; const q = r * out(t) * k; g.add(ID, x - q, y - q * 0.7, q * 2, q * 1.4, 10, col, (1 - t) * 0.9, { bw: w * (1 - t * 0.6), col2: NO }, C, 0); } });
// ── 부딪힌 자리: 충격 별이 잠깐 멈췄다가(hold) 불티·흙먼지·돌조각이 맞은 쪽으로 터짐 ──
// dir 때린 쪽→맞은 쪽 · pow 세기 0~1 · stone 돌조각(성벽) · cut 베인 자국 · small 남의 싸움이나 잔 싸움
export function impact(p, { dir = [0, -1], pow = 0.4, col = [255, 186, 84, 1], stone = 0, hold = 60, wait = 0, cut = false, small = false, snow = false } = {}) {
  const q = gfx().q, R = view.reduce, ang = Math.atan2(dir[1], dir[0]), few = (q > 1 ? 0.5 : 1) * (R ? 0.4 : 1), D = stone ? STONE : snow ? SNOWD : DUST, sd = rnd() * 40, seedN = 9 + ((rnd() * 5) | 0);
  const sp = Array.from({ length: Math.round((small ? 5 : 10 + 22 * pow) * few * (stone ? 0.6 : 1)) }, () => { const a = ang + (rnd() - 0.5) * 2.5, v = (190 + 300 * pow) * (0.3 + rnd()); return { x: Math.cos(a) * v, y: Math.sin(a) * v * 0.85 - 70 * rnd(), z: 1.1 + rnd() * 1.5 + pow * 0.6, l: 0.2 + rnd() * (0.22 + 0.3 * pow), c: rnd() }; });
  const du = Array.from({ length: Math.round((small ? 2 : 3 + 3 * pow + (stone ? 2 : 0)) * (q > 1 ? 0.6 : 1)) }, () => { const a = rnd() * 6.28; return { x: Math.cos(a) * (12 + 26 * rnd()) * (0.8 + pow) + dir[0] * 10, y: Math.sin(a) * 7 - (stone ? 18 : 6) * rnd() + 5, r: 8 + rnd() * 8 + 9 * pow + (stone ? 4 : 0), s: rnd() * 9, l: 0.4 + rnd() * 0.36 }; });
  const rk = Array.from({ length: stone ? Math.round((small ? 3 : 5 + 9 * pow) * few) : 0 }, () => ({ x: (rnd() - 0.5) * 230 + dir[0] * 40, y: -110 - rnd() * 170 * (0.6 + pow), z: 1.8 + rnd() ** 2 * 4.4 + pow * 1.5, w: (rnd() - 0.5) * 24, u: rnd() * 90, l: 0.6 + rnd() * 0.3 }));
  push({ layer: 'under', dur: 1000, wait, draw: (g, t, ms, C) => {
    const [x, y, k = 1] = at(p) || []; if (x == null) return; const w = ms - hold, s = Math.max(0, w) / 1000;
    if (w > -16) for (const d of du) { const e = out(clamp(s / d.l)); puff(g, x + d.x * e * k, y + d.y * e * k, d.r * (0.55 + 0.95 * e) * k, clamp((1 - s / d.l) * 1.4) * (stone ? 0.72 : 0.66), D[0], D[1], d.s, clamp(s / d.l) * 0.85, C); }
    const h = w < 0 ? 1 : clamp(1 - w / 80); if (h > 0) { const z = (small ? 26 : 38 + 62 * pow) * k * (0.82 + 0.18 * clamp(ms / 34) + (w > 0 ? w / 95 * 0.4 : 0)); g.add(ID, x - z, y - z, z * 2, z * 2, 9, col, h * h * 0.42, { col2: NO, sf: 1.9 }, C, 0); if (q < 2) g.add(turn(x, y, sd), -z / 2, -z / 2, z, z, 20, col, h, { col2: [0, 0, 0, 0.85], uv: [sd, seedN, 0.2, 0] }, C, 0); }
    if (cut && ms < hold + 210) { const L = (70 + 80 * pow) * k, th = (5 + 4 * pow) * k, hd = clamp(ms / 40) * 1.05, tl = w < 20 ? 0 : clamp((w - 20) / 170) * 1.05; g.add(turn(x, y, ang + 1.72), -L / 2, -th, L, th * 2, 18, col, 1, { col2: WHITE, uv: [hd, tl, sd, 2], sf: 0.36 }, C, 0); }
    if (!small && pow > 0.36 && w > 0 && w < 300) { const e = w / 300, r = (16 + (40 + 52 * pow) * out(e)) * k; if (q < 2) g.add(ID, x - r, y + 4 * k - r * 0.6, r * 2, r * 1.2, 24, D[0], (1 - e) * 0.85, { bw: 0.4, col2: D[1], uv: [sd, 0, 0, 0] }, C, 0); if (w < 150 && (cut || pow > 0.6)) { const e2 = w / 150, r2 = (14 + (44 + 50 * pow) * out(e2)) * k; g.add(ID, x - r2, y - r2 * 0.72, r2 * 2, r2 * 1.44, 10, [255, 240, 214, 1], (1 - e2) * 0.7, { bw: 0.07, col2: NO }, C, 0); } }
    const e = Math.exp(-s * 4.6), dr = (1 - e) / 4.6; if (w > 0) for (const d of sp) { const a = clamp((1 - s / d.l) * 1.7); if (a > 0) spark(g, x + d.x * dr * k, y + (d.y * dr + 230 * s * s) * k, d.x * e * k, (d.y * e + 460 * s) * k, d.z * k, a, d.c < 0.6 ? [255, 206, 120, 1] : col, C); }
    if (w > 0) for (const d of rk) { const a = clamp((d.l - s) * 6); if (a > 0) { const z = d.z * k; g.add(turn(x + d.x * s * k, y + (d.y * s + 330 * s * s) * k, d.w * s), -z, -z, z * 2, z * 2, 29, STONE[0], a, { col2: STONE[1], uv: [d.u, d.w * s, 0, 0], r: R2 }, C, 0); } }
  } });
}
// 성이 떨어지거나 부대가 무너지는 큰 한 방: 땅을 때리는 먼지 고리 + 솟는 연기 + 파편
export function slam(p, { col = [255, 206, 120, 1], r = 120, wait = 0, smoke = 6, rocks = 14, soot = true } = {}) {
  const q = gfx().q; if (q > 1) { smoke = Math.ceil(smoke / 2); rocks = Math.ceil(rocks / 2); }
  impact(p, { pow: 1, col, stone: rocks ? 1 : 0, hold: 80, wait, dir: [0, -1] }); const D = soot ? SOOT : DUST;
  const sm = Array.from({ length: smoke }, (_, i) => ({ a: (i / smoke) * 6.28 + rnd(), d: 26 + rnd() * 34, r: 22 + rnd() * 18, s: rnd() * 9, u: 30 + rnd() * 50 })), sd = rnd() * 30;
  push({ layer: 'under', dur: 1500, wait: wait + 70, draw: (g, t, ms, C) => {
    const [x, y, k = 1] = at(p) || []; if (x == null) return; const e = out(clamp(ms / 620)), z = r * (0.25 + 0.85 * e) * k;
    if (ms < 640 && q < 2) g.add(ID, x - z, y - z * 0.62, z * 2, z * 1.24, 24, DUST[0], (1 - ms / 640) * 0.9, { bw: 0.36, col2: DUST[1], uv: [sd, 0, 0, 0] }, C, 0);
    if (ms < 300) { const e2 = ms / 300, z2 = r * 1.3 * out(e2) * k; g.add(ID, x - z2, y - z2 * 0.68, z2 * 2, z2 * 1.36, 10, col, (1 - e2) * 0.9, { bw: 0.08, col2: NO }, C, 0); }
    for (const d of sm) { const j = 0.45 + 0.55 * e; puff(g, x + Math.cos(d.a) * d.d * j * k, y + (Math.sin(d.a) * d.d * 0.45 * j - d.u * out(t)) * k, d.r * (0.5 + 1.0 * out(t)) * k, clamp(ms / 150) * (1 - t) * (soot ? 0.8 : 0.62), D[0], D[1], d.s, t * 0.9, C); }
  } });
}
// 날아가는 것들: arrow 화살 · stone 투석기 돌 · fire 불화살. 포물선으로 날아 wait+fly에 꽂힘
export function volley(p0, p1, { n = 8, kind = 'arrow', wait = 0, fly = 240, arc = 62, spread = 20, gap = 90 } = {}) {
  if (gfx().q > 1) n = Math.ceil(n / 2); const S = Array.from({ length: n }, (_, i) => ({ d: n > 1 ? (i / (n - 1)) * gap : 0, a: [(rnd() - 0.5) * spread, (rnd() - 0.5) * spread * 0.6], b: [(rnd() - 0.5) * spread * 1.3, (rnd() - 0.5) * spread * 0.8], h: 0.8 + rnd() * 0.4, s: rnd() * 9, u: [rnd(), rnd(), rnd(), 0] }));
  push({ layer: 'under', dur: fly + gap + 420, wait, draw: (g, t, ms, C) => {
    const A = at(p0), B = at(p1); if (!A || !B) return; const k = B[2] || 1, z = clamp(Math.hypot(B[0] - A[0], B[1] - A[1]) / (90 * k), 0.45, 1.5);
    for (const q of S) {
      const u = (ms - q.d) / fly; if (u < 0) continue; const pos = (v) => [A[0] + q.a[0] * k + (B[0] + q.b[0] * k - A[0] - q.a[0] * k) * v, A[1] + q.a[1] * k + (B[1] + q.b[1] * k - A[1] - q.a[1] * k) * v - Math.sin(Math.PI * v) * arc * z * q.h * k], v = Math.min(1, u), [x, y] = pos(v), [x2, y2] = pos(Math.max(0, v - 0.05)), an = Math.atan2(y - y2, x - x2), al = u <= 1 ? 1 : clamp(1 - (u - 1) * fly / 300);
      if (kind === 'stone') { if (u > 1) continue; for (let i = 3; i > 0; i--) { const [tx, ty] = pos(Math.max(0, v - i * 0.07)); puff(g, tx, ty, (6 + i * 1.5) * k, 0.32 / i, STONE[0], STONE[1], q.s + i, 0.3, C); } const r = 6.5 * k; g.add(turn(x, y, u * 9), -r, -r, r * 2, r * 2, 29, STONE[0], 1, { col2: STONE[1], uv: [q.s, u * 9, 0, 0], r: [r, r, r, r] }, C, 0); continue; }
      const M = turn(x, y, an); if (al <= 0) continue; if (kind === 'fire' && u <= 1) g.add(ID, x - 9 * k, y - 9 * k, 18 * k, 18 * k, 9, [255, 140, 50, 1], 0.9, { col2: NO }, C, 0);
      const m = Math.max(0.75, k), len = 20 * m, tr = u < 1 ? 26 * m : 0; g.add(M, -len - tr, -3 * m, len + tr, 6 * m, 28, ARROW[0], al, { col2: kind === 'fire' ? ARROW[2] : ARROW[1], uv: [tr / (len + tr), 1.3 * m, 0.6 * m, 0] }, C, 0);
    }
  } });
}
// ── 피해 숫자와 전법 이름: 부딪히는 순간 크게 찍혔다가 제 크기로 줄고, 잠시 뒤 떠오르며 사라짐 ──
const OUT = (w, c = [22, 10, 6, 1]) => [[w, 0], [-w, 0], [0, w], [0, -w], [w * 0.7, w * 0.7], [-w * 0.7, w * 0.7], [w * 0.7, -w * 0.7], [-w * 0.7, -w * 0.7], [0, w * 1.9]].map(([x, y]) => ({ x, y, blur: 0, col: c }));
const O1 = OUT(1.3), O2 = OUT(2), O3 = OUT(2.8);
export const popText = (p, s, { col = WHITE, fs = 16, wait = 0, life = 1100, rise = 26, ff = false, tilt = 0, dy = 0, dx = 0, lead = 0 } = {}) => { nums.push({ p, s, col, fs, t0: performance.now() + wait, life, rise, ff, tilt, dy, dx, lead, w: [...s].reduce((a, c) => a + (c > '\u1100' ? 1 : c === ' ' ? 0.35 : 0.62), 0) * fs }); if (nums.length > 26) nums.shift(); SELF.dirtyPaint = true; SELF.onDirty?.(); };
function drawNums(now, C) {
  const put = []; for (let i = nums.length - 1; i >= 0; i--) if (now - nums[i].t0 > nums[i].life) nums.splice(i, 1);
  for (const e of nums) {
    const u = now - e.t0; if (u < 0) continue; const q = at(e.p); if (!q) continue; const k = q[2] || 1, z = view.reduce ? 1 : u < 45 ? 0.7 + (u / 45) * 1.0 : 1.7 - 0.7 * out(clamp((u - 45) / 120)), h = u / e.life, x = q[0] + e.dx * k, y0 = q[1] + e.dy * k - out(h) * e.rise;
    if (x < -40 || x > view.w + 40 || y0 < -20 || y0 > view.h + 20) continue;
    e.up = e.up || 0; for (let j = 0; j < 4; j++) { const o = put.find((b) => Math.abs(b.x - x) < (b.w + e.w) / 2 + 2 && Math.abs(b.y - (y0 - e.up)) < (b.fs + e.fs) * 0.49 - 0.5); if (!o) break; e.up = y0 - o.y + (o.fs + e.fs) * 0.49; } // 먼저 뜬 글자와 겹치지 않게 위로
    const y = y0 - e.up; put.push({ x, y, w: e.w, fs: e.fs }); line(turn(x, y, e.tilt, z), e.s, 0, e.fs * 0.36, e.fs, e.ff ? 700 : 900, e.col, h > 0.72 ? (1 - h) / 0.28 : 1, { mid: true, ff: e.ff, sh: e.fs > 27 ? O3 : e.fs > 17 ? O2 : O1, C });
  }
}
export const flash = (col = [255, 240, 210, 1], dur = 350, a = 0.5, layer = 'over', wait = 0) => push({ layer, dur, wait, draw: (g, t, ms, C) => g.add(ID, 0, 0, view.w, view.h, 0, col, (1 - t) ** 2 * a * (calm() ? 0.3 : 1), {}, C, 0) });
// 기둥처럼 솟는 빛
export const beam = (p, { col = [255, 214, 130, 1], dur = 1200, w = 46, h = 260, layer = 'under', wait = 0 } = {}) => push({ layer, dur, wait, draw: (g, t, ms, C) => { const [x, y, k = 1] = at(p) || []; if (x == null) return; const a = Math.sin(Math.PI * clamp(t)) * 0.8, H = h * k * out(clamp(t * 2)), W = w * k; g.add([0, -1, 1, 0, x, y], 0, -W, H * 2, W * 2, 12, col, a, { col2: NO, sf: 2 }, C, 0); } });
// 벼락: 위에서 내리꽂히는 꺾인 빛줄기 (두 번 번쩍임)
export const bolt = (p, { col = [205, 220, 255, 1], h = 300, dur = 620, layer = 'under', wait = 0 } = {}) => {
  const N = 9, xs = Array.from({ length: N + 1 }, (_, i) => (i === N ? 0 : (Math.random() - 0.5) * 46 + (N - i) * 3)), br = 3 + ((Math.random() * 3) | 0), bx = (Math.random() < 0.5 ? -1 : 1) * (34 + Math.random() * 30);
  push({ layer, dur, wait, draw: (g, t, ms, C) => {
    const [x, y, k = 1] = at(p) || []; if (x == null) return; const a = (t < 0.18 ? 1 : t < 0.28 ? 0.25 : t < 0.42 ? 0.9 : (1 - t) / 0.58) * (view.reduce ? 0.5 : 1);
    const seg = (x0, y0, x1, y1, w, al) => { const L = Math.hypot(x1 - x0, y1 - y0), c = (x1 - x0) / L, s = (y1 - y0) / L, M = [c, s, -s, c, x0, y0]; g.add(M, -w, -w * 4, L + w * 2, w * 8, 9, col, al * 0.35, { col2: NO }, C, 0); g.add(M, -w / 2, -w / 2, L + w, w, 0, [250, 252, 255, 1], al, { r: [w / 2, w / 2, w / 2, w / 2] }, C, 0); };
    const P = xs.map((q, i) => [x + q * k, y - h * k * (1 - i / N)]);
    for (let i = 0; i < N; i++) seg(...P[i], ...P[i + 1], (2.2 + i * 0.14) * k, a);
    seg(...P[br], P[br][0] + bx * 0.5 * k, P[br][1] + h * 0.1 * k, 1.5 * k, a * 0.8); seg(P[br][0] + bx * 0.5 * k, P[br][1] + h * 0.1 * k, P[br][0] + bx * k, P[br][1] + h * 0.24 * k, 1.1 * k, a * 0.6);
  } });
};
// 꽂히는 깃발
export const flag = (p, col, { dur = 1900, layer = 'under', wait = 0 } = {}) => push({ layer, dur, wait, draw: (g, t, ms, C) => { const [x, y, k = 1] = at(p) || []; if (x == null) return; const d = clamp(ms / 200), y0 = y - 110 * (1 - d * d) * k, a = t > 0.8 ? (1 - t) / 0.2 : 1, H = 58 * k; if (ms > 200 && ms < 620 && gfx().q < 2) { const e = (ms - 200) / 420, r = (14 + 34 * out(e)) * k; g.add(ID, x - r, y - r * 0.5, r * 2, r, 24, DUST[0], (1 - e) * 0.9, { bw: 0.42, col2: DUST[1], uv: [4, 0, 0, 0] }, C, 0); } g.add(ID, x - 1.6 * k, y0 - H, 3.2 * k, H, 0, [92, 62, 34, 1], a, { r: [2, 2, 2, 2] }, C, 0); const N = 9; for (let i = 0; i < N; i++) { const w = Math.sin(ms * 0.012 - i * 0.65) * (i * 0.42) * k; g.add(ID, x + (1.5 + i * 3.8) * k, y0 - H + 2 * k + w, 4.2 * k, 23 * k, 0, col.map((v, j) => (j < 3 ? Math.min(255, v * (0.86 + 0.2 * Math.sin(ms * 0.012 - i * 0.65 + 1))) : v)), a, {}, C, 0); } g.add(ID, x - 4 * k, y0 - H - 6 * k, 8 * k, 8 * k, 9, [255, 220, 120, 1], a, { col2: SOLID, sf: 0.4 }, C, 0); } });
// 가운데 창이 떠 있으면 그 윗변 (띠가 창 글을 가리지 않게 위로 비켜 섬)
let cardAt = [0, null];
const cardTop = () => { const now = performance.now(); if (now - cardAt[0] > 150) { const q = SELF.root?.querySelector('.h14-over .card')?.getBoundingClientRect(); cardAt = [now, q && q.height > 120 ? q.top : null]; } return cardAt[1]; };
// 붓으로 그은 띠 위 큰 글씨
export function title(s, sub, { col = [150, 26, 18, 1], txt = [255, 240, 205, 1], dur = 2100, y = 0.34, wait = 0, rays = false, glow = [255, 170, 60, 1], dodge = false } = {}) {
  const sd = Math.random() * 50;
  for (let i = list.length - 1; i >= 0; i--) if (list[i].ttl) { if (wait) wait = Math.max(wait, list[i].t0 + list[i].dur - performance.now()); else wait = Math.max(0, list[i].t0 + list[i].dur - performance.now()); break; }
  const e = push({ layer: 'over', dur, wait, draw: (g, t, ms) => {
    const W = view.w, cx = W / 2, i = out(clamp(ms / 260)), o = clamp((dur - ms) / 320), n = [...s].length, fs = Math.min(64, (W * 0.8) / Math.max(4, n * 0.95)), bw = Math.min(W * 1.06, Math.max(320, fs * n * 1.5)), h = fs * (sub ? 2.5 : 1.9), up = dodge ? cardTop() : null, cy = up === null ? view.h * y : Math.max(h * 0.5 + 6, Math.min(view.h * y, up - h * 0.5 - 8));
    if (rays && !view.reduce) g.add(ID, cx - W * 0.7, cy - W * 0.7, W * 1.4, W * 1.4, 11, glow, 0.35 * o * i, { sf: 7, uv: [ms * 0.0004, 0, 0, 0] }, null, 0);
    g.add(ID, cx - bw / 2, cy - h * 0.9, bw, h * 1.8, 9, [0, 0, 0, 1], 0.5 * o, { col2: SOLID, sf: 1 }, null, 0);
    g.add([i, 0, 0, 1, cx, cy], -bw / 2, -h / 2, bw, h, 13, col, 0.94 * o, { uv: [sd, 0, 0, 0] }, null, 0);
    const p = clamp((ms - 120) / 220), z = view.reduce ? 1 : 1 + (1 - out(p)) * 1.1, ty = cy + fs * (sub ? 0.16 : 0.34);
    if (p > 0) line([z, 0, 0, z, cx, ty], s, 0, 0, fs, 700, txt, p * o, { mid: true, ff: true, sp: fs * 0.08, sh: [{ x: 0, y: 3, blur: 0, col: [40, 6, 2, 0.9] }, { x: 0, y: 0, blur: 22, col: glow }] });
    if (sub) line(ID, sub, cx, cy + fs * 0.8 + 6, Math.min(17, (W * 0.86) / Math.max(8, [...sub].length * 0.92)), 700, [255, 226, 176, 1], clamp((ms - 380) / 200) * o, { mid: true, sh: [{ x: 0, y: 1, blur: 0, col: [0, 0, 0, 0.9] }] });
  } });
  e.ttl = true; return e.t0 - performance.now();
}
// 화면 가장자리 붉은 기운 (성을 잃었을 때)
export const edge = (col = [220, 40, 26, 1], dur = 900, wait = 0) => push({ layer: 'over', dur, wait, draw: (g, t) => { const a = (1 - t) * 0.6, W = view.w, H = view.h; g.add(ID, 0, -H * 0.12, W, H * 0.24, 12, col, a, { col2: NO, sf: 1.5 }, null, 0); g.add(ID, 0, H * 0.88, W, H * 0.24, 12, col, a, { col2: NO, sf: 1.5 }, null, 0); } });

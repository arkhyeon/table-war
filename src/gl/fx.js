// 연출: 불꽃·빛줄기·충격파·붓글씨 띠. 지도 위('under') 또는 모든 화면 위('over')에 WebGL로 그림
import { SELF } from './node.js';
import { view } from './css.js';
import { line } from './paint.js';

const list = []; let jolt = { t0: -1e9, dur: 1, amp: 0 };
export const fxActive = () => list.length > 0 || performance.now() - jolt.t0 < jolt.dur;
export const shakeScreen = (amp = 7, dur = 420) => { if (view.reduce) return; jolt = { t0: performance.now(), dur, amp }; SELF.onDirty?.(); };
export const shake = (now) => { const t = (now - jolt.t0) / jolt.dur; if (t < 0 || t >= 1) return [0, 0]; const a = jolt.amp * (1 - t) ** 2; return [Math.sin(now * 0.09) * a, Math.cos(now * 0.113) * a * 0.7]; };
const push = (e) => { e.t0 = performance.now() + (e.wait || 0); list.push(e); if (list.length > 40) list.shift(); SELF.dirtyPaint = true; SELF.onDirty?.(); return e; };
export const clearFx = () => { list.length = 0; };
const ID = [1, 0, 0, 1, 0, 0], NO = [0, 0, 0, 0], SOLID = [0, 0, 0, 1];
const out = (t) => 1 - (1 - t) ** 3, clamp = (t) => Math.max(0, Math.min(1, t));
export function drawFx(g, layer, now, M, C) {
  for (let i = list.length - 1; i >= 0; i--) { const e = list[i], t = (now - e.t0) / e.dur; if (t >= 1) { list.splice(i, 1); continue; } }
  for (const e of list) if (e.layer === layer && now >= e.t0) e.draw(g, (now - e.t0) / e.dur, now - e.t0, C);
}
const at = (p) => (typeof p === 'function' ? p() : p);
// 불티·흙먼지: p=[x,y] 또는 그때그때 자리를 돌려주는 함수(지도를 끌어도 따라감)
export function burst(p, { n = 34, col = [255, 176, 70, 1], col2 = [255, 90, 40, 1], speed = 150, size = 7, dur = 1100, grav = 160, layer = 'under', smoke = 0, wait = 0 } = {}) {
  if (view.reduce) n = Math.min(n, 6);
  const ps = Array.from({ length: n }, () => { const a = Math.random() * Math.PI * 2, v = speed * (0.25 + Math.random()); return { x: Math.cos(a) * v, y: Math.sin(a) * v * 0.8 - speed * 0.5, s: size * (0.4 + Math.random()), l: 0.5 + Math.random() * 0.5, c: Math.random() }; });
  const sm = Array.from({ length: smoke }, () => ({ x: (Math.random() - 0.5) * 60, y: -20 - Math.random() * 50, s: 26 + Math.random() * 34 }));
  push({ layer, dur, wait, draw: (g, t, ms, C) => {
    const [x, y, k = 1] = at(p) || []; if (x == null) return; const s = ms / 1000;
    for (const q of sm) g.add(ID, x + q.x * k * out(t) - q.s * k, y + q.y * k * out(t) - q.s * k, q.s * 2 * k, q.s * 2 * k, 9, [66, 56, 48, 1], (1 - t) * 0.55, { col2: SOLID, sf: 1.4 }, C, 0);
    for (const q of ps) { const a = clamp(1 - t / q.l); if (!a) continue; const c = q.c < 0.5 ? col : col2, z = q.s * (0.5 + a * 0.5) * k, X = x + q.x * s * k * (1 - t * 0.4), Y = y + (q.y * s + grav * s * s * 0.5) * k; g.add(ID, X - z * 2, Y - z * 2, z * 4, z * 4, 9, c, a * 0.5, { col2: NO }, C, 0); g.add(ID, X - z / 2, Y - z / 2, z, z, 9, [255, 240, 205, 1], a, { col2: NO, sf: 0.7 }, C, 0); }
  } });
}
export const ringFx = (p, { r = 120, col = [255, 210, 120, 1], dur = 700, layer = 'under', wait = 0, w = 0.16 } = {}) => push({ layer, dur, wait, draw: (g, t, ms, C) => { const [x, y, k = 1] = at(p) || []; if (x == null) return; const q = r * out(t) * k; g.add(ID, x - q, y - q * 0.7, q * 2, q * 1.4, 10, col, (1 - t) * 0.9, { bw: w * (1 - t * 0.6), col2: NO }, C, 0); } });
export const flash = (col = [255, 240, 210, 1], dur = 350, a = 0.5, layer = 'over') => push({ layer, dur, draw: (g, t, ms, C) => g.add(ID, 0, 0, view.w, view.h, 0, col, (1 - t) ** 2 * a * (view.reduce ? 0.3 : 1), {}, C, 0) });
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
export const flag = (p, col, { dur = 1900, layer = 'under', wait = 0 } = {}) => push({ layer, dur, wait, draw: (g, t, ms, C) => { const [x, y, k = 1] = at(p) || []; if (x == null) return; const d = clamp(ms / 260), y0 = y - 90 * (1 - d * d) * k, a = t > 0.8 ? (1 - t) / 0.2 : 1, H = 58 * k; g.add(ID, x - 1.6 * k, y0 - H, 3.2 * k, H, 0, [92, 62, 34, 1], a, { r: [2, 2, 2, 2] }, C, 0); const N = 9; for (let i = 0; i < N; i++) { const w = Math.sin(ms * 0.012 - i * 0.65) * (i * 0.42) * k; g.add(ID, x + (1.5 + i * 3.8) * k, y0 - H + 2 * k + w, 4.2 * k, 23 * k, 0, col.map((v, j) => (j < 3 ? Math.min(255, v * (0.86 + 0.2 * Math.sin(ms * 0.012 - i * 0.65 + 1))) : v)), a, {}, C, 0); } g.add(ID, x - 4 * k, y0 - H - 6 * k, 8 * k, 8 * k, 9, [255, 220, 120, 1], a, { col2: SOLID, sf: 0.4 }, C, 0); } });
// 붓으로 그은 띠 위 큰 글씨
export function title(s, sub, { col = [150, 26, 18, 1], txt = [255, 240, 205, 1], dur = 2100, y = 0.34, wait = 0, rays = false, glow = [255, 170, 60, 1] } = {}) {
  const sd = Math.random() * 50;
  for (let i = list.length - 1; i >= 0; i--) if (list[i].ttl) { if (wait) wait = Math.max(wait, list[i].t0 + list[i].dur - performance.now()); else wait = Math.max(0, list[i].t0 + list[i].dur - performance.now()); break; }
  const e = push({ layer: 'over', dur, wait, draw: (g, t, ms) => {
    const W = view.w, cx = W / 2, cy = view.h * y, i = out(clamp(ms / 260)), o = clamp((dur - ms) / 320), n = [...s].length, fs = Math.min(64, (W * 0.8) / Math.max(4, n * 0.95)), bw = Math.min(W * 1.06, Math.max(320, fs * n * 1.5)), h = fs * (sub ? 2.5 : 1.9);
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
export const edge = (col = [220, 40, 26, 1], dur = 900) => push({ layer: 'over', dur, draw: (g, t) => { const a = (1 - t) * 0.6, W = view.w, H = view.h; g.add(ID, 0, -H * 0.12, W, H * 0.24, 12, col, a, { col2: NO, sf: 1.5 }, null, 0); g.add(ID, 0, H * 0.88, W, H * 0.24, 12, col, a, { col2: NO, sf: 1.5 }, null, 0); } });

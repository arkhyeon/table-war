// ───────── 작은 3D 모형을 비스듬히 내려다본 그림을 그리는 도구 (성·관문·야전 시설) ─────────
// 산·숲과 같은 쪽(왼쪽 위)에서 빛을 받고 오른쪽 아래로 그림자를 떨어뜨림
// 좌표: x 오른쪽 · y 앞쪽(보는 사람 쪽) · z 위. 한 그림은 160×160, 땅의 가운데는 (80, 92)
export const U = 160, OY = 92, CY = 0.58, CZ = 0.84, YAW = 0.62, STONE = 15, TILE = 16, PLAIN = 19, SOIL = 20; // SOIL: 땅과 같은 얼룩 (바위·흙벽·풀 언덕)
const cs = Math.cos(YAW), sn = Math.sin(YAW), L = [-0.7, 0.14, 0.7];
export const C = { wall: [206, 192, 164], dark: [168, 154, 130], plaster: [236, 226, 204], red: [158, 58, 42], tile: [84, 100, 120], gold: [214, 162, 48], wood: [134, 92, 52], earth: [176, 156, 118], thatch: [172, 140, 84], cloth: [232, 222, 198] };
export let SN = 0, ZK = 1, LOW = false; // 지금 그리는 그림에 쌓인 눈 (0~1): 하늘을 보는 면일수록 하얗게
const SNOWY = [0, 0.34, 0.56, 0.74], WHITE = [240, 245, 252];
export const rot = (x, y) => [x * cs - y * sn, x * sn + y * cs];
export const P = (p) => [U / 2 + p[0] * ZK, OY + (p[1] * CY - p[2] * CZ) * ZK];
export const zoomed = (k, fn, low = false) => { ZK = k; LOW = low; try { fn(); } finally { ZK = 1; LOW = false; } }; // 그림 전체를 k배로. low = 멀리서 볼 때(둥근 것을 성글게)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
// 하늘을 보는 면일수록 하얗게 (가파른 지붕은 눈이 미끄러져 제 색이 남음)
const iced = (col, up) => { if (!SN || up <= 0.24) return col; const u = Math.min(1, (up - 0.24) * 1.45) * SN; return col.map((v, j) => v + (WHITE[j] - v) * u); };
// 빛: n = 면이 바라보는 쪽(길이 1), m = 곱할 어두움
const lit = (col, n, m) => { const k = 0.62 + 0.52 * (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]), hi = Math.max(0, k - 0.85) * 1.1, lo = Math.max(0, 0.85 - k) * 0.95; return col.map((v, j) => Math.max(0, Math.min(255, (v + ([255, 244, 214][j] - v) * hi) * (1 - lo) * m + [30, 34, 60][j] * lo * 0.6))).concat(1); };
// 면 하나 (꼭짓점 넷, 바깥에서 볼 때 한 방향): 밝기는 산과 같이 볕은 따뜻하게·그늘은 차갑게. ao = 꼭짓점마다 곱할 어두움
export function face(g, q, col, mode = PLAIN, uv = null, ao = null, two = false) {
  const a = sub(q[1], q[0]), b = sub(q[2], q[0]); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let l = Math.hypot(...n); if (l < 1e-6) { const c = sub(q[3], q[0]); n = [b[1] * c[2] - b[2] * c[1], b[2] * c[0] - b[0] * c[2], b[0] * c[1] - b[1] * c[0]]; l = Math.hypot(...n) || 1; }
  const see = n[1] * CZ + n[2] * CY; if (see <= 0) { if (!two) return; n = n.map((v) => -v); }
  n = n.map((v) => v / l); col = iced(col, n[2]); const cc = q.map((_, i) => lit(col, n, ao ? ao[i] : 1));
  const p = q.map(P), t = uv || [[0, 0], [0, 0], [0, 0], [0, 0]]; g.room(6, 1);
  const s = mode === SOIL ? 1 : 0; for (const i of [0, 1, 2, 0, 2, 3]) g.v(p[i][0], p[i][1], t[i][0], t[i][1], cc[i], 1, mode, s * p[i][0] / 6, s * p[i][1] / 4.6);
}
// 상자: 가운데 (x, y), 반너비 a(제 x축)·b(제 y축), 바닥 z, 높이 h. 성의 각도(YAW)로 돌려 세움
export function box(g, x, y, z, a, b, h, col, mode = PLAIN, brick = 5, top = null, taper = 0, ang = 0) {
  const ca = Math.cos(ang), sa = Math.sin(ang), at = (i, j, a, b) => rot(x + i * a * ca - j * b * sa, y + i * a * sa + j * b * ca), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]], lo = c.map(([i, j]) => [...at(i, j, a, b), z]), hi = c.map(([i, j]) => [...at(i, j, a - taper, b - taper), z + h]), W = [2 * a, 2 * b, 2 * a, 2 * b], g0 = z < 1 ? 0.7 : 0.86;
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, w = W[i] / brick, v = h / (brick * 0.55); face(g, [lo[i], lo[j], hi[j], hi[i]], col, mode, [[0, v], [w, v], [w, 0], [0, 0]], [g0, g0, 1, 1]); }
  if (top !== 0) face(g, hi, top || col.map((v) => v * 0.98));
}
// 기와지붕: 처마는 납작하게 퍼지고 귀는 들리며, 위로 갈수록 가파름. 용마루 길이 r(제 x축)
export function roof(g, x, y, z, a, b, h, col, r = 0, trim = null, mode = TILE, ridge = null) {
  const ring = (s, zz, lift) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [...rot(x + i * (r + (a - r) * s), y + j * b * s), zz + lift]), R = [ring(1, z, h * 0.12), ring(0.58, z + h * 0.34, 0), ring(0.06, z + h, 0)];
  // 처마 아래 그늘
  const e = ring(0.97, z - h * 0.06, h * 0.1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face(g, [e[i], e[j], R[0][j], R[0][i]], trim || [70, 50, 40]); }
  const N = Math.max(3, Math.round(a / 1.7)), M = Math.max(3, Math.round(b / 1.7));
  for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, n = i % 2 ? M : N, s0 = k ? 0.58 : 1, s1 = k ? 0.06 : 0.58, mid = (s) => (n * (1 - s)) / 2; face(g, [R[k][i], R[k][j], R[k + 1][j], R[k + 1][i]], col, mode, [[mid(s0), k ? 2 : 4], [n - mid(s0), k ? 2 : 4], [n - mid(s1), k ? 0 : 2], [mid(s1), k ? 0 : 2]], k ? [0.94, 0.94, 1.06, 1.06] : [0.82, 0.82, 0.94, 0.94]); }
  if (r > 0) box(g, x, y, z + h * 0.94, r + 0.8, ridge ? 1 : 0.7, h * 0.14, ridge || col.map((v) => Math.min(255, v * 1.12 + 14)));
}
// 전각: 흰 벽 + 붉은 기둥 + 지붕을 층수만큼
export function hall(g, x, y, z, a, b, h, col, floors = 1, trim = null) {
  let zz = z; for (let f = 0; f < floors; f++) {
    const s = 1 - f * 0.24, A = a * s, B = b * s, wh = h * (f ? 0.62 : 0.78); box(g, x, y, zz, A * 0.78, B * 0.78, wh, C.plaster);
    for (const t of [-0.76, -0.26, 0.26, 0.76]) { box(g, x + t * A, y + B * 0.79, zz, 0.7, 0.35, wh, C.red); box(g, x + A * 0.79, y + t * B, zz, 0.35, 0.7, wh, C.red); }
    roof(g, x, y, zz + wh, A * 1.16, B * 1.16, h * (f === floors - 1 ? 0.85 : 0.6), col, Math.max(0, A - B * 0.7), trim); zz += wh + h * (f === floors - 1 ? 0.85 : 0.34);
  } return zz;
}
// 깃발: 천이 물결치고 접힌 곳이 어두움 (늘 보는 사람 쪽을 봄)
export function flag(g, x, y, z, h, col) {
  const [X, Y] = rot(x, y), b = P([X, Y, z]), t = P([X, Y, z + h]), w = h * 0.78 * ZK, H = h * 0.44 * ZK, n = 5; g.room(6, 1); const q = (x0, y0, x1, y1, c) => { g.v(x0, y0, 0, 0, c, 1, PLAIN, 0, 0); g.v(x1, y0, 0, 0, c, 1, PLAIN, 0, 0); g.v(x1, y1, 0, 0, c, 1, PLAIN, 0, 0); g.v(x0, y0, 0, 0, c, 1, PLAIN, 0, 0); g.v(x1, y1, 0, 0, c, 1, PLAIN, 0, 0); g.v(x0, y1, 0, 0, c, 1, PLAIN, 0, 0); };
  q(b[0] - 0.6, t[1] - 1.4, b[0] + 0.6, b[1], [72, 50, 32, 1]);
  const at = (i) => { const u = i / n, s = Math.sin(u * 5.2) * (0.3 + u), m = 0.92 + Math.cos(u * 5.2) * 0.26; return [b[0] + 0.5 + u * w, t[1] + s * H * 0.14, H * (1 - u * 0.12), col.map((v) => Math.min(255, v * m + (m > 1 ? 18 : 0))).concat(1)]; };
  g.room(n * 6, 1); for (let i = 0; i < n; i++) { const A = at(i), B = at(i + 1); g.v(A[0], A[1], 0, 0, A[3], 1, PLAIN, 0, 0); g.v(B[0], B[1], 0, 0, B[3], 1, PLAIN, 0, 0); g.v(B[0], B[1] + B[2], 0, 0, B[3], 1, PLAIN, 0, 0); g.v(A[0], A[1], 0, 0, A[3], 1, PLAIN, 0, 0); g.v(B[0], B[1] + B[2], 0, 0, B[3], 1, PLAIN, 0, 0); g.v(A[0], A[1] + A[2], 0, 0, A[3], 1, PLAIN, 0, 0); }
}
// 땅에 떨어지는 그림자: [x, y, 반너비, 반깊이, 높이] 상자 또는 [[꼭짓점들], 높이] 여러모꼴들의 그림자를 한 겹으로 (겹쳐도 더 짙어지지 않게)
// over = 이미 칠한 바닥 위에 드리울 때 (하나씩만)
export function shadows(g, list, al = 0.36, over = false) {
  (over ? (f) => f() : (f) => g.union(f))(() => { for (const e of list) {
    const poly = Array.isArray(e[0]), [x, y, a, b] = e, h = (poly ? e[1] : e[4]) * ZK, c = (poly ? e[0].map((p) => rot(...p)) : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => rot(x + i * a, y + j * b))).map((p) => [p[0] * ZK, p[1] * ZK]), pts = []; const k = Math.min(1, Math.max(0.1, (U / 2 - 1.5 - Math.max(...c.map((p) => p[0]))) / (h * 0.72))); for (const [X, Y] of c) { pts.push([U / 2 + X, OY + Y * CY], [U / 2 + X + h * 0.72 * k, OY + Y * CY + h * 0.2 * k]); }
    pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]); const cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]), half = (l) => { const s = []; for (const p of l) { while (s.length > 1 && cr(s.at(-2), s.at(-1), p) <= 0) s.pop(); s.push(p); } s.pop(); return s; }, hull = [...half(pts), ...half([...pts].reverse())];
    g.fillStyle = `rgba(22,22,40,${al})`; g.beginPath(); hull.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill();
  } });
}
// 뒤에서 앞으로 그림
export const play = (list) => list.map(([x, y, f, bias = 0]) => [rot(x, y)[1] + bias, f]).sort((a, b) => a[0] - b[0]).forEach((e) => e[1]());

export function wall(g, out, x0, y0, x1, y1, h, t, n) { // 성벽 한 줄을 토막 내서 (앞뒤 순서가 맞게) — 위에 여장(톱니)
  const hz = y0 === y1; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, l = Math.hypot(x1 - x0, y1 - y0) / n / 2; out.push([x, y, () => {
    box(g, x, y, 0, hz ? l + 0.05 : t, hz ? t : l + 0.05, h, C.wall, STONE, 5.2, [186, 172, 144]);
    for (const s of [-0.5, 0.5]) for (const e of [-1, 1]) box(g, hz ? x + s * l : x + e * (t - 0.7), hz ? y + e * (t - 0.7) : y + s * l, h, hz ? l * 0.3 : 0.8, hz ? 0.8 : l * 0.3, 2.6, C.wall);
  }]); }
}
export function gate(g, x, y, a, b, h, col, big, trim) { // 앞벽(제 +y쪽)의 성문과 문루
  box(g, x, y, 0, a, b, h, C.wall, STONE, 5.2); const f = y + b + 0.12, w = a * 0.42, H = h * 0.68, pt = [[-1, 0], [1, 0], [1, 0.6], [0.72, 0.87], [0, 1], [-0.72, 0.87], [-1, 0.6]].map(([i, k]) => P([...rot(x + i * w, f), k * H]));
  g.fillStyle = '#2b1c12'; g.beginPath(); pt.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill();
  for (const s of [-0.86, -0.5, 0.5, 0.86]) box(g, x + s * a, y + b - 0.8, h, a * 0.1, 0.8, 2.4, C.wall);
  hall(g, x, y, h, a * 0.95, b * 1.15, big ? 11 : 9.5, col, big ? 2 : 1, trim);
}
// ── 다른 지역 성에 쓰는 도구 ──
export const ngon = (x, y, r, n, a0 = 0, ry = r) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * 6.28319; return [x + Math.cos(a) * r, y + Math.sin(a) * ry]; });
export const square = (A, B = A) => [[-A, -B], [A, -B], [A, B], [-A, B]];
// 여러모꼴 판·대: 가운데에서 보이는 모양이면 별 모양도 됨. k = 위쪽이 좁아지는 비율
export function slab(g, pts, z, h, col, mode = PLAIN, brick = 5, k = 1, top = null, tmode = PLAIN) {
  const n = pts.length, mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n, hi = pts.map(([x, y]) => [mx + (x - mx) * k, my + (y - my) * k]), g0 = z < 1 ? 0.7 : 0.86; let u = 0;
  const E = pts.map((p, i) => { const q = pts[(i + 1) % n], w = Math.hypot(q[0] - p[0], q[1] - p[1]) / brick, e = [i, u, u + w]; u += w; return e; }).sort((a, b) => rot(...pts[a[0]])[1] - rot(...pts[b[0]])[1]);
  if (h > 0.3) for (const [i, u0, u1] of E) { const j = (i + 1) % n, v = h / (brick * 0.55); face(g, [[...rot(...pts[i]), z], [...rot(...pts[j]), z], [...rot(...hi[j]), z + h], [...rot(...hi[i]), z + h]], col, mode, [[u0, v], [u1, v], [u1, 0], [u0, 0]], [g0, g0, 1, 1]); }
  const c = [...rot(mx, my), z + h], T = top || col.map((v) => v * 0.98), uv = ([x, y]) => [x / 10 + 9, y / 10 + 9]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; face(g, [c, [...rot(...hi[i]), z + h], [...rot(...hi[j]), z + h], [...rot(...hi[j]), z + h]], T, tmode, [uv([mx, my]), uv(hi[i]), uv(hi[j]), uv(hi[j])]); }
}
// 고리(해자·길): 바깥 여러모꼴과 안쪽 여러모꼴 사이
export function band(g, out, inn, z, col, mode = PLAIN) { out.forEach((p, i) => { const j = (i + 1) % out.length; face(g, [[...rot(...p), z], [...rot(...out[j]), z], [...rot(...inn[j]), z], [...rot(...inn[i]), z]], col, mode, [p, out[j], inn[j], inn[i]].map(([x, y]) => [x / 9, y / 9])); }); }
// 돌림꼴(둥근 탑·돔·원뿔·천막): 옆선 prof = [[반지름, 높이], …] 아래에서 위로. 빛이 둥글게 흐름
export function turn(g, x, y, z, prof, col, n = 14, mode = PLAIN, rep = n, vb = 4) {
  if (LOW) n = Math.max(6, Math.round(n * 0.6));
  const [X, Y] = rot(x, y), m = prof.length - 1, A = Array.from({ length: n + 1 }, (_, i) => { const a = ((i + 0.5) / n) * 6.28319; return [Math.cos(a), Math.sin(a)]; }), H = Math.PI / n, ca = Math.cos(H), sa = Math.sin(H);
  const nm = (q) => { const a = prof[Math.max(0, q - 1)], b = prof[Math.min(m, q + 1)], R = b[0] - a[0], Z = b[1] - a[1], s = Math.hypot(R, Z) || 1; return [Z / s, -R / s]; };
  for (let k = 0; k < m; k++) { const [r0, z0] = prof[k], [r1, z1] = prof[k + 1], dr = r1 - r0, dz = z1 - z0, l = Math.hypot(dr, dz) || 1, N0 = nm(k), N1 = nm(k + 1), g0 = z + z0 < 1 ? 0.72 : 1;
    for (let i = 0; i < n; i++) { const [c0, s0] = A[i], [c1, s1] = A[i + 1]; if ((s0 * ca + c0 * sa) * (dz / l) * CZ + (-dr / l) * CY <= 0) continue; // 한가운데가 돌아앉은 면
      const u0 = (i / n) * rep + 40, u1 = ((i + 1) / n) * rep + 40, v0 = 40 - z0 / vb, v1 = 40 - z1 / vb, P4 = [[c0, s0, r0, z0, N0, u0, v0, g0], [c1, s1, r0, z0, N0, u1, v0, g0], [c1, s1, r1, z1, N1, u1, v1, 1], [c0, s0, r1, z1, N1, u0, v1, 1]].map(([c, s, R, Z, N, u, v, ao]) => [P([X + c * R, Y + s * R, z + Z]), lit(iced(col, N[1]), [c * N[0], s * N[0], N[1]], ao), u, v]);
      g.room(6, 1); for (const t of [0, 1, 2, 0, 2, 3]) { const [p, c, u, v] = P4[t]; g.v(p[0], p[1], u, v, c, 1, mode, mode === SOIL ? p[0] / 6 : 0, mode === SOIL ? p[1] / 4.6 : 0); } }
  }
}
// 기둥·둥근 탑 (top === 0 이면 윗면 없음)
export const cyl = (g, x, y, z, r, h, col, mode = PLAIN, r1 = r, top = null, n = 14) => { turn(g, x, y, z, [[r, 0], [r1, h]], col, n, mode, Math.max(4, Math.round((r * 6.28) / 5)), 2.8); if (top !== 0) turn(g, x, y, z + h, [[r1, 0], [0, 0.01]], top || col, n); };
export const cone = (g, x, y, z, r, h, col, mode = TILE, n = 14) => turn(g, x, y, z, [[r, 0], [r * 0.52, h * 0.44], [0.01, h]], col, n, mode, Math.max(8, Math.round(r * 2.2)), 3);
const DOME = [[1, 0], [0.97, 0.26], [0.87, 0.5], [0.7, 0.72], [0.45, 0.9], [0.2, 0.98], [0, 1]], LITTLE = [[1, 0], [0.9, 0.44], [0.6, 0.8], [0, 1]], ONION = [[0.66, 0], [0.92, 0.16], [1, 0.38], [0.9, 0.62], [0.62, 0.84], [0.3, 1.06], [0.1, 1.3], [0, 1.6]];
export const dome = (g, x, y, z, r, col, k = 1, n = 16) => turn(g, x, y, z, (LOW || r < 4.5 ? LITTLE : DOME).map(([a, b]) => [a * r, b * r * k]), col, n);
export const onion = (g, x, y, z, r, col, k = 1, n = 16) => turn(g, x, y, z, ONION.map(([a, b]) => [a * r, b * r * k]), col, n);
// 박공지붕: 용마루가 제 x축으로 누움(ang로 돌림). end = 옆 세모벽 색, sag = 용마루 끝이 들리는 정도
export function gable(g, x, y, z, a, b, h, col, end = null, mode = TILE, ang = 0, sag = 0) {
  const ca = Math.cos(ang), sa = Math.sin(ang), at = (u, v, zz) => [...rot(x + u * ca - v * sa, y + u * sa + v * ca), zz], N = Math.max(3, Math.round(a / 1.6)), uv = [[0, 3], [N, 3], [N, 0], [0, 0]], up = z + h + sag;
  if (end) { const e = a * 0.9; face(g, [at(e, -b * 0.86, z), at(e, b * 0.86, z), at(e, 0, z + h * 0.92), at(e, 0, z + h * 0.92)], end); face(g, [at(-e, b * 0.86, z), at(-e, -b * 0.86, z), at(-e, 0, z + h * 0.92), at(-e, 0, z + h * 0.92)], end); }
  if (sag) { const M = [at(0, 0, z + h), at(0, 0, z + h)]; for (const s of [-1, 1]) for (const v of [-1, 1]) { const q = [at(0, v * b, z), at(s * a, v * b, z), at(s * a * 1.08, 0, up), M[0]]; face(g, s * v > 0 ? [q[1], q[0], q[3], q[2]] : q, col, mode, s * v > 0 ? [uv[1], uv[0], uv[3], uv[2]] : uv, [0.84, 0.84, 1.05, 1.05]); } return; }
  for (const v of [-1, 1]) face(g, [at(-v * -a, v * b, z), at(-v * a, v * b, z), at(-v * a, 0, up), at(v * a, 0, up)], col, mode, uv, [0.84, 0.84, 1.05, 1.05]);
}
// 보이는 두 벽(앞·오른쪽)에 창을 나란히
export function panes(g, x, y, z, a, b, h, nu, nv, col, w = 0.9, hh = 1.6, taper = 0) {
  for (let q = 0; q < nv; q++) { const zz = z + ((q + 0.55) / nv) * h, k = taper * ((zz - z) / h); for (let i = 0; i < nu; i++) { const u = ((i + 0.5) / nu) * 2 - 1;
    face(g, [[u * (a - k) + w, b - k + 0.15], [u * (a - k) - w, b - k + 0.15]].map(([X, Y]) => [...rot(x + X, y + Y), zz]).concat([[u * (a - k) - w, b - k + 0.15], [u * (a - k) + w, b - k + 0.15]].map(([X, Y]) => [...rot(x + X, y + Y), zz + hh])), col);
    face(g, [[a - k + 0.15, u * (b - k) - w], [a - k + 0.15, u * (b - k) + w]].map(([X, Y]) => [...rot(x + X, y + Y), zz]).concat([[a - k + 0.15, u * (b - k) + w], [a - k + 0.15, u * (b - k) - w]].map(([X, Y]) => [...rot(x + X, y + Y), zz + hh])), col); } }
}
// 앞벽(제 +y쪽)의 둥근 문·벽감: 뾰족하게 하려면 pt
export function arch(g, x, y, z, w, h, col, pt = 0) { const q = [[-1, 0], [1, 0], [1, 0.6], [pt ? 0.62 : 0.74, 0.86], [0, 1], [pt ? -0.62 : -0.74, 0.86], [-1, 0.6]].map(([i, k]) => P([...rot(x + i * w, y), z + k * h])); g.fillStyle = `rgb(${col.map(Math.round)})`; g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); }
// 여러모꼴 성벽: 변마다 토막 내어 앞뒤 순서를 맞춤. merl(x, y, z, 토막 반길이, 각도) = 여장 모양, skip = 비워 둘 곳
export function rampart(g, out, pts, h, t, col, o = {}) {
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(len / (o.step || 13))), ang = Math.atan2(q[1] - p[1], q[0] - p[0]), l = len / n / 2; if (o.skip?.(i)) return;
    for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u; out.push([x, y, () => { box(g, x, y, o.z || 0, l + 0.35, t, h, col, o.mode ?? STONE, o.brick || 5.2, o.top || col.map((v) => v * 0.92), o.taper || 0, ang); o.merl?.(x, y, (o.z || 0) + h, l, ang, k + i * 31); }]); } });
}
// 눈 쌓인 정도를 정하고 그림
export const snowed = (lv, fn) => { SN = SNOWY[lv] || 0; try { fn(); } finally { SN = 0; } };

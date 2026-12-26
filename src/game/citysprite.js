// ───────── 성·관문·야전 시설: 작은 3D 모형을 비스듬히 내려다본 그림 ─────────
// 산·숲과 같은 쪽(왼쪽 위)에서 빛을 받고 오른쪽 아래로 그림자를 떨어뜨림. 나라 색은 깃발과 지붕 끝에.
// 좌표: x 오른쪽 · y 앞쪽(보는 사람 쪽) · z 위. 한 그림은 160×160, 땅의 가운데는 (80, 92)
const U = 160, OY = 92, CY = 0.58, CZ = 0.84, YAW = 0.62, cs = Math.cos(YAW), sn = Math.sin(YAW);
const L = [-0.7, 0.14, 0.7], STONE = 15, TILE = 16, PLAIN = 19;
const C = { wall: [206, 192, 164], dark: [168, 154, 130], plaster: [236, 226, 204], red: [158, 58, 42], tile: [84, 100, 120], gold: [214, 162, 48], wood: [134, 92, 52], earth: [176, 156, 118], thatch: [172, 140, 84], cloth: [232, 222, 198] };
let SN = 0; // 지금 그리는 그림에 쌓인 눈 (0~1): 하늘을 보는 면일수록 하얗게
const SNOWY = [0, 0.4, 0.68, 0.88], WHITE = [240, 245, 252];
const rot = (x, y) => [x * cs - y * sn, x * sn + y * cs];
const P = (p) => [U / 2 + p[0], OY + p[1] * CY - p[2] * CZ];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
// 면 하나 (꼭짓점 넷, 바깥에서 볼 때 한 방향): 밝기는 산과 같이 볕은 따뜻하게·그늘은 차갑게. ao = 꼭짓점마다 곱할 어두움
function face(g, q, col, mode = PLAIN, uv = null, ao = null, two = false) {
  const a = sub(q[1], q[0]), b = sub(q[2], q[0]); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let l = Math.hypot(...n); if (l < 1e-6) { const c = sub(q[3], q[0]); n = [b[1] * c[2] - b[2] * c[1], b[2] * c[0] - b[0] * c[2], b[0] * c[1] - b[1] * c[0]]; l = Math.hypot(...n) || 1; }
  const see = n[1] * CZ + n[2] * CY; if (see <= 0) { if (!two) return; n = n.map((v) => -v); }
  if (SN && n[2] / l > 0.2) { const u = Math.min(1, (n[2] / l - 0.2) * 1.9) * SN; col = col.map((v, j) => v + (WHITE[j] - v) * u); }
  const d = (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / l, k = 0.62 + 0.52 * d, hi = Math.max(0, k - 0.85) * 1.1, lo = Math.max(0, 0.85 - k) * 0.95;
  const cc = q.map((_, i) => { const m = ao ? ao[i] : 1; return col.map((v, j) => Math.max(0, Math.min(255, (v + ([255, 244, 214][j] - v) * hi) * (1 - lo) * m + [30, 34, 60][j] * lo * 0.6))).concat(1); });
  const p = q.map(P), t = uv || [[0, 0], [0, 0], [0, 0], [0, 0]]; g.room(6, 1);
  for (const i of [0, 1, 2, 0, 2, 3]) g.v(p[i][0], p[i][1], t[i][0], t[i][1], cc[i], 1, mode, 0, 0);
}
// 상자: 가운데 (x, y), 반너비 a(제 x축)·b(제 y축), 바닥 z, 높이 h. 성의 각도(YAW)로 돌려 세움
function box(g, x, y, z, a, b, h, col, mode = PLAIN, brick = 5, top = null, taper = 0) {
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]], lo = c.map(([i, j]) => [...rot(x + i * a, y + j * b), z]), hi = c.map(([i, j]) => [...rot(x + i * (a - taper), y + j * (b - taper)), z + h]), W = [2 * a, 2 * b, 2 * a, 2 * b], g0 = z < 1 ? 0.7 : 0.86;
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, w = W[i] / brick, v = h / (brick * 0.55); face(g, [lo[i], lo[j], hi[j], hi[i]], col, mode, [[0, v], [w, v], [w, 0], [0, 0]], [g0, g0, 1, 1]); }
  face(g, hi, top || col.map((v) => v * 0.98));
}
// 기와지붕: 처마는 납작하게 퍼지고 귀는 들리며, 위로 갈수록 가파름. 용마루 길이 r(제 x축)
function roof(g, x, y, z, a, b, h, col, r = 0, trim = null, mode = TILE) {
  const ring = (s, zz, lift) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [...rot(x + i * (r + (a - r) * s), y + j * b * s), zz + lift]), R = [ring(1, z, h * 0.12), ring(0.58, z + h * 0.34, 0), ring(0.06, z + h, 0)];
  // 처마 아래 그늘
  const e = ring(0.97, z - h * 0.06, h * 0.1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face(g, [e[i], e[j], R[0][j], R[0][i]], trim || [70, 50, 40]); }
  const N = Math.max(3, Math.round(a / 1.7)), M = Math.max(3, Math.round(b / 1.7));
  for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, n = i % 2 ? M : N, s0 = k ? 0.58 : 1, s1 = k ? 0.06 : 0.58, mid = (s) => (n * (1 - s)) / 2; face(g, [R[k][i], R[k][j], R[k + 1][j], R[k + 1][i]], col, mode, [[mid(s0), k ? 2 : 4], [n - mid(s0), k ? 2 : 4], [n - mid(s1), k ? 0 : 2], [mid(s1), k ? 0 : 2]], k ? [0.94, 0.94, 1.06, 1.06] : [0.82, 0.82, 0.94, 0.94]); }
  if (r > 0) box(g, x, y, z + h * 0.94, r + 0.8, 0.7, h * 0.14, col.map((v) => Math.min(255, v * 1.12 + 14)));
}
// 전각: 흰 벽 + 붉은 기둥 + 지붕을 층수만큼
function hall(g, x, y, z, a, b, h, col, floors = 1, trim = null) {
  let zz = z; for (let f = 0; f < floors; f++) {
    const s = 1 - f * 0.24, A = a * s, B = b * s, wh = h * (f ? 0.62 : 0.78); box(g, x, y, zz, A * 0.78, B * 0.78, wh, C.plaster);
    for (const t of [-0.76, -0.26, 0.26, 0.76]) { box(g, x + t * A, y + B * 0.79, zz, 0.7, 0.35, wh, C.red); box(g, x + A * 0.79, y + t * B, zz, 0.35, 0.7, wh, C.red); }
    roof(g, x, y, zz + wh, A * 1.16, B * 1.16, h * (f === floors - 1 ? 0.85 : 0.6), col, Math.max(0, A - B * 0.7), trim); zz += wh + h * (f === floors - 1 ? 0.85 : 0.34);
  } return zz;
}
// 깃발: 천이 물결치고 접힌 곳이 어두움 (늘 보는 사람 쪽을 봄)
function flag(g, x, y, z, h, col) {
  const [X, Y] = rot(x, y), b = P([X, Y, z]), t = P([X, Y, z + h]), w = h * 0.78, H = h * 0.44, n = 5; g.room(6, 1); const q = (x0, y0, x1, y1, c) => { g.v(x0, y0, 0, 0, c, 1, PLAIN, 0, 0); g.v(x1, y0, 0, 0, c, 1, PLAIN, 0, 0); g.v(x1, y1, 0, 0, c, 1, PLAIN, 0, 0); g.v(x0, y0, 0, 0, c, 1, PLAIN, 0, 0); g.v(x1, y1, 0, 0, c, 1, PLAIN, 0, 0); g.v(x0, y1, 0, 0, c, 1, PLAIN, 0, 0); };
  q(b[0] - 0.6, t[1] - 1.4, b[0] + 0.6, b[1], [72, 50, 32, 1]);
  const at = (i) => { const u = i / n, s = Math.sin(u * 5.2) * (0.3 + u), m = 0.92 + Math.cos(u * 5.2) * 0.26; return [b[0] + 0.5 + u * w, t[1] + s * H * 0.14, H * (1 - u * 0.12), col.map((v) => Math.min(255, v * m + (m > 1 ? 18 : 0))).concat(1)]; };
  g.room(n * 6, 1); for (let i = 0; i < n; i++) { const A = at(i), B = at(i + 1); g.v(A[0], A[1], 0, 0, A[3], 1, PLAIN, 0, 0); g.v(B[0], B[1], 0, 0, B[3], 1, PLAIN, 0, 0); g.v(B[0], B[1] + B[2], 0, 0, B[3], 1, PLAIN, 0, 0); g.v(A[0], A[1], 0, 0, A[3], 1, PLAIN, 0, 0); g.v(B[0], B[1] + B[2], 0, 0, B[3], 1, PLAIN, 0, 0); g.v(A[0], A[1] + A[2], 0, 0, A[3], 1, PLAIN, 0, 0); }
}
// 땅에 떨어지는 그림자: [x, y, 반너비, 반깊이, 높이] 상자들의 그림자를 한 겹으로 (겹쳐도 더 짙어지지 않게)
function shadows(g, list, al = 0.36) {
  g.union(() => { for (const [x, y, a, b, h] of list) {
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => rot(x + i * a, y + j * b)), pts = []; for (const [X, Y] of c) { pts.push([U / 2 + X, OY + Y * CY], [U / 2 + X + h * 0.72, OY + Y * CY + h * 0.2]); }
    pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]); const cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]), half = (l) => { const s = []; for (const p of l) { while (s.length > 1 && cr(s.at(-2), s.at(-1), p) <= 0) s.pop(); s.push(p); } s.pop(); return s; }, hull = [...half(pts), ...half([...pts].reverse())];
    g.fillStyle = `rgba(22,22,40,${al})`; g.beginPath(); hull.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill();
  } });
}
// 뒤에서 앞으로 그림
const play = (list) => list.map(([x, y, f, bias = 0]) => [rot(x, y)[1] + bias, f]).sort((a, b) => a[0] - b[0]).forEach((e) => e[1]());

function wall(g, out, x0, y0, x1, y1, h, t, n) { // 성벽 한 줄을 토막 내서 (앞뒤 순서가 맞게) — 위에 여장(톱니)
  const hz = y0 === y1; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, l = Math.hypot(x1 - x0, y1 - y0) / n / 2; out.push([x, y, () => {
    box(g, x, y, 0, hz ? l + 0.05 : t, hz ? t : l + 0.05, h, C.wall, STONE, 5.2, [186, 172, 144]);
    for (const s of [-0.5, 0.5]) for (const e of [-1, 1]) box(g, hz ? x + s * l : x + e * (t - 0.7), hz ? y + e * (t - 0.7) : y + s * l, h, hz ? l * 0.3 : 0.8, hz ? 0.8 : l * 0.3, 2.6, C.wall);
  }]); }
}
function gate(g, x, y, a, b, h, col, big, trim) { // 앞벽(제 +y쪽)의 성문과 문루
  box(g, x, y, 0, a, b, h, C.wall, STONE, 5.2); const f = y + b + 0.12, w = a * 0.42, H = h * 0.68, pt = [[-1, 0], [1, 0], [1, 0.6], [0.72, 0.87], [0, 1], [-0.72, 0.87], [-1, 0.6]].map(([i, k]) => P([...rot(x + i * w, f), k * H]));
  g.fillStyle = '#2b1c12'; g.beginPath(); pt.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill();
  for (const s of [-0.86, -0.5, 0.5, 0.86]) box(g, x + s * a, y + b - 0.8, h, a * 0.1, 0.8, 2.4, C.wall);
  hall(g, x, y, h, a * 0.95, b * 1.15, big ? 11 : 9.5, col, big ? 2 : 1, trim);
}

function city(g, col, capital) {
  const A = capital ? 47 : 42, h = capital ? 14 : 12, t = 3, rc = capital ? C.gold : C.tile, trim = col.map((v) => v * 0.8), o = [], tw = capital ? 8 : 7;
  shadows(g, [[0, 0, A + t, A + t, h + 2], ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [i * A, j * A, tw, tw, h + 16]), [0, A, 12, 6, h + 20]]);
  // 안뜰: 다져진 흙, 성벽 그늘 쪽은 어둡게
  face(g, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [...rot(i * A, j * A), 0.2]), C.earth, STONE, [[0, 0], [9, 0], [9, 9], [0, 9]], [0.72, 0.98, 0.98, 0.72]);
  face(g, [[-4, 0], [4, 0], [4, A], [-4, A]].map(([i, j]) => [...rot(i, j), 0.3]), [206, 190, 156]);
  wall(g, o, -A, -A, A, -A, h, t, 7); wall(g, o, -A, -A, -A, A, h, t, 7); wall(g, o, A, -A, A, A, h, t, 7); wall(g, o, -A, A, A, A, h, t, 7);
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) o.push([i * A, j * A, () => { box(g, i * A, j * A, 0, tw, tw, h + 5, C.wall, STONE, 5.2, null, 0.8); box(g, i * A, j * A, h + 5, tw * 0.68, tw * 0.68, 5, C.plaster); roof(g, i * A, j * A, h + 10, tw * 1.16, tw * 1.16, 8.5, C.tile, 0, trim); flag(g, i * A, j * A, h + 18, 15, col); }, 3]);
  o.push([0, A, () => gate(g, 0, A, 12, 6, h + 1.5, rc, capital, trim), 5]);
  // 집들과 본전
  for (const [x, y, a, b, k] of [[-27, -24, 9, 6, 8], [25, -27, 8, 6, 8], [-28, 4, 7, 8, 7.5], [28, 2, 7, 9, 7.5], [-22, 25, 8, 5.5, 7], [23, 25, 8, 5.5, 7]]) o.push([x, y, () => hall(g, x, y, 0, a, b, k, C.tile)]);
  o.push([0, -6, () => { box(g, 0, -6, 0, capital ? 18 : 15, capital ? 14 : 12, 3, C.dark, STONE, 5); const top = hall(g, 0, -6, 3, capital ? 16 : 13, capital ? 12 : 10, capital ? 15 : 13, rc, capital ? 3 : 2, trim); if (capital) flag(g, 0, -6, top - 1, 17, col); }]);
  play(o); flag(g, -14, A + 5, h, 17, col); flag(g, 14, A + 5, h, 17, col);
}
// 멀리서 볼 때: 작아도 알아보게 성벽은 낮추고 망루·본전·깃발을 크게
function cityFar(g, col, capital) {
  const A = capital ? 46 : 42, h = 13, o = [], rc = capital ? [232, 178, 54] : [92, 112, 138], trim = col; shadows(g, [[0, 0, A + 5, A + 5, h + 6], [0, 0, 24, 20, 44]], 0.44);
  face(g, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [...rot(i * A, j * A), 0.2]), [188, 168, 128], PLAIN, null, [0.8, 1, 1, 0.8]);
  const w = [226, 212, 184]; for (const [x, y, a, b] of [[0, -A, A, 5], [-A, 0, 5, A], [A, 0, 5, A], [0, A, A, 5]]) o.push([x, y, () => box(g, x, y, 0, a, b, h, w), y === A || x === A ? 0 : -20]);
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) o.push([i * A, j * A, () => { box(g, i * A, j * A, 0, 10, 10, h + 8, w); roof(g, i * A, j * A, h + 8, 14, 14, 15, [92, 112, 138], 0, trim, PLAIN); }, 6]);
  o.push([0, 0, () => { box(g, 0, 0, 0, 24, 19, 14, C.plaster); roof(g, 0, 0, 14, 32, 26, 14, rc, 8, trim, PLAIN); box(g, 0, 0, 24, 15, 12, 13, C.plaster); roof(g, 0, 0, 36, 24, 20, 20, rc, 6, trim, PLAIN); }]); play(o);
  if (capital) flag(g, 0, 0, 52, 34, col); else flag(g, -A, A, h + 16, 34, col); flag(g, A, A, h + 16, 34, col);
}
function pass(g, col) { // 관문: 길목을 가로막는 두꺼운 성벽 + 두 층 문루
  const h = 19, o = [], X = 54, trim = col.map((v) => v * 0.8); shadows(g, [[0, 0, X, 6, h], [0, 0, 17, 9, h + 24], [-X, 0, 8, 8, h + 12], [X, 0, 8, 8, h + 12]]);
  wall(g, o, -X, 0, X, 0, h, 5, 9); for (const i of [-1, 1]) o.push([i * X, 0, () => { box(g, i * X, 0, 0, 8, 8, h + 5, C.wall, STONE, 5.2, null, 1); box(g, i * X, 0, h + 5, 5.5, 5.5, 5, C.plaster); roof(g, i * X, 0, h + 10, 9.4, 9.4, 9, C.tile, 0, trim); flag(g, i * X, 0, h + 18, 18, col); }, 3]);
  o.push([0, 0, () => gate(g, 0, 0, 17, 9, h + 2, C.tile, true, trim), 6]); play(o);
}
// ── 야전 시설 ──
const tent = (g, x, y, a, b, h, col) => { const r = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [...rot(x + i * a, y + j * b), 0]), t0 = [...rot(x - a, y), h], t1 = [...rot(x + a, y), h]; face(g, [r[0], r[1], t1, t0], col, PLAIN, null, [0.8, 0.8, 1, 1]); face(g, [r[1], r[2], t1, t1], col, PLAIN, null, [0.7, 0.7, 0.9, 0.9]); face(g, [r[3], r[0], t0, t0], col, PLAIN, null, [0.8, 0.8, 1, 1]); face(g, [r[2], r[3], t0, t1], col, PLAIN, null, [0.8, 0.8, 1, 1]); };
const stake = (g, x, y, r, h) => { box(g, x, y, 0, r, r, h, C.wood); roof(g, x, y, h, r, r, r * 2.6, [196, 156, 104], 0, C.wood, PLAIN); };
function camp(g, col) {
  const o = [], R = 46; shadows(g, [[0, 0, R, R, 12], [-14, -12, 17, 13, 24], [17, 13, 14, 11, 20]]);
  face(g, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [...rot(i * R, j * R), 0.2]), C.earth, STONE, [[0, 0], [7, 0], [7, 7], [0, 7]], [0.76, 1, 1, 0.76]);
  for (let i = 0; i <= 10; i++) { const t = -R + (i / 10) * 2 * R; for (const [x, y] of [[t, -R], [-R, t], [R, t], [t, R]]) if (!(y === R && Math.abs(t) < 12)) o.push([x, y, () => stake(g, x, y, 3, 13)]); }
  o.push([-14, -12, () => tent(g, -14, -12, 17, 13, 24, C.cloth)], [17, 13, () => tent(g, 17, 13, 14, 11, 19, [214, 196, 164])], [22, -22, () => tent(g, 22, -22, 12, 10, 17, C.cloth)]); play(o); flag(g, -14, -12, 20, 40, col);
}
function tower(g, col) {
  shadows(g, [[0, 0, 20, 20, 8], [0, 0, 15, 15, 74]]); box(g, 0, 0, 0, 22, 22, 7, C.dark, STONE, 7);
  const o = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) o.push([i, j, () => box(g, i * 13, j * 13, 7, 2.4, 2.4, 44, C.wood)]); play(o);
  for (const z of [20, 36]) { box(g, 0, 13, z, 15, 1.3, 2.6, C.wood); box(g, 13, 0, z, 1.3, 15, 2.6, C.wood); }
  box(g, 0, 0, 50, 20, 20, 3, C.wood); box(g, 0, 0, 53, 18, 18, 9, [160, 114, 66]); box(g, 0, 0, 62, 12, 12, 8, [74, 54, 38]); roof(g, 0, 0, 70, 24, 24, 20, C.tile, 0, col.map((v) => v * 0.8)); flag(g, 0, 0, 88, 34, col);
}
function fence(g, col) { // 목책: 뾰족한 말뚝 울타리와 비스듬한 가시나무
  shadows(g, [[0, 0, 62, 5, 26]]); const o = []; for (let i = -8; i <= 8; i++) o.push([i * 7.4, 0, () => stake(g, i * 7.4, 0, 3.4, 26 + (i % 3) * 1.4)]); play(o); box(g, 0, 4.4, 8, 62, 1.2, 3, C.wood); box(g, 0, 4.4, 18, 62, 1.2, 3, C.wood); flag(g, 48, 0, 26, 36, col);
}
function trap(g, col) { // 함정: 파 놓은 구덩이 속 말뚝, 위를 반쯤 덮은 나뭇가지
  const ring = (r, z, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, k = r * (1 + 0.05 * Math.sin(i * 2.7)), p = P([Math.cos(a) * k, Math.sin(a) * k, z]); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.closePath(); g.fill(); };
  ring(47, 0, 'rgba(60,44,26,0.35)'); ring(43, 0, SN ? '#cfd3d8' : '#a98d5e'); ring(35, 0, '#6b5232'); ring(32, -1, '#2a1c10'); ring(27, -3, '#160e08');
  const o = []; for (const [x, y, h] of [[-15, -8, 15], [0, -13, 17], [15, -7, 15], [-10, 7, 16], [6, 4, 18], [18, 9, 14], [-1, 17, 15]]) o.push([x, y, () => stake(g, x, y, 2.6, h)]); play(o);
  for (const [y, a, x] of [[-20, 24, -4], [-3, 34, -6], [20, 25, -7]]) box(g, x, y, 13, a, 1, 1.6, [120, 92, 52]); for (const [x, b, y] of [[-24, 22, -3], [-9, 32, -2]]) box(g, x, y, 15, 1, b, 1.5, [104, 78, 44]);
  for (const [x, y, r] of [[-22, -14, 9], [-15, 6, 10], [-25, 14, 8], [-4, -19, 8]]) { const p = P([...rot(x, y), 17]); g.fillStyle = SN ? '#dfe6ea' : 'rgba(92,122,52,0.95)'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, k = r * (i % 2 ? 1 : 0.62), X = p[0] + Math.cos(a) * k, Y = p[1] + Math.sin(a) * k * 0.6; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); } g.closePath(); g.fill(); }
  flag(g, 30, 26, 0, 30, col);
}
const DRAW = { pass, camp, tower, fence, trap };
// 지도 붓(WebGL)으로 바로 그림: 크기마다 한 번만 그려 두고 다시 씀. (x, y)는 그림의 왼쪽 위
const snowed = (lv, fn) => { SN = SNOWY[lv] || 0; fn(); SN = 0; };
export const drawCastle = (g, kind, capital, col, x, y, w, snow = 0) => { const far = kind !== 'pass' && w * g.m[0] < 118; return g.drawSprite(`${kind === 'pass' ? 'p' : capital ? 'k' : 'c'}${far ? 'f' : ''}${snow || ''}${col}`, U, (c) => snowed(snow, () => { const k = c.rgba(col).slice(0, 3); if (kind === 'pass') pass(c, k); else (far ? cityFar : city)(c, k, capital); }), x, y, w); };
export const drawFort = (g, kind, col, x, y, w, snow = 0) => g.drawSprite(`f${kind}${snow || ''}${col}`, U, (c) => snowed(snow, () => (DRAW[kind] || fence)(c, c.rgba(col).slice(0, 3))), x, y, w);
export const GROUND = OY / U; // 그림에서 땅 가운데의 높이 비율

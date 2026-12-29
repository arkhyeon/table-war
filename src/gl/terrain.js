// 지형·영토 그리기 (WebGL): 바다·해안·들·숲·구릉·산·강과 나라 색을 삼각형으로 바로 그려 텍스처에 담아 둠
// 이웃 칸끼리 꼭짓점 색을 섞어 바다 깊이와 땅 색이 육각 조각처럼 끊기지 않고 번지게 함
import { TERRAIN } from '../game/rules.js';
import { corner } from '../game/hex.js';
import { getScenario } from '../game/scenarios.js';

const hash = (i, k = 0) => { let x = (i * 374761393 + k * 668265263) | 0; x = (x ^ (x >>> 13)) * 1274126177; x ^= x >>> 16; return ((x >>> 0) % 10000) / 10000; };
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const SEA_NEAR = [98, 164, 188], SEA_FAR = [26, 64, 100], FOAM = [176, 214, 222], SQ = Math.sqrt(3);
const HT = [0, 0, 0.6, 1.3, 0.1, 0.2, 2.4, 3.2]; // 지형 높이 (빛·그림자)
export const seaColor = 'rgb(26,64,100)';

// 바다 깊이(1 얕음 ~ 10 깊음): 가장 가까운 땅까지의 진짜 거리에 완만한 얼룩을 곱함 (칸 수로 세면 등고선이 육각으로 꺾여 빛줄기처럼 보였음). 둥글지 않은 지도는 끝으로 갈수록 깊게
// q: 땅에서 가까운 차례로 늘어놓은 칸, dep: 땅에서 몇 칸(255 = 아주 멂)
function seaDepth(grid, q, dep) {
  const { N, nb, size: sz } = grid, hw = sz * SQ, P = grid.wrap ? grid.period : 0, src = new Int32Array(N).fill(-1), D = new Float32Array(N).fill(99), X = new Float32Array(N), Y = new Float32Array(N);
  for (let i = 0; i < N; i++) { const [x, y] = grid.center(i); X[i] = x; Y[i] = y; if (!dep[i]) { src[i] = i; D[i] = 0; } }
  const relax = (x) => { if (dep[x]) for (const j of nb[x]) { const o = src[j]; if (o < 0 || o === src[x]) continue; let dx = Math.abs(X[x] - X[o]); if (P) dx = Math.min(dx, P - dx); const d = Math.hypot(dx, Y[x] - Y[o]) / hw; if (d < D[x]) { D[x] = d; src[x] = o; } } };
  for (const x of q) relax(x); for (let k = q.length - 1; k >= 0; k--) relax(q[k]); // 가까운 땅을 이웃에게 물려줌
  const gy = hw * 7, nx = P ? Math.max(1, Math.round(P / gy)) : 0, gx = P ? P / nx : gy, lat = (a, b) => hash((P ? ((a % nx) + nx) % nx : a + 512) * 4099 + b + 512, 7), ease = (t) => t * t * (3 - 2 * t);
  const noise = (x, y) => { const a = Math.floor(x / gx), b = Math.floor(y / gy), s = ease(x / gx - a), t = ease(y / gy - b); return (lat(a, b) * (1 - s) + lat(a + 1, b) * s) * (1 - t) + (lat(a, b + 1) * (1 - s) + lat(a + 1, b + 1) * s) * t; };
  const A = new Float32Array(N), out = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    if (!dep[i]) continue; const n = noise(X[i], Y[i]); let d = Math.min(10, 1 + Math.max(0, D[i] - 1) * (0.72 + 0.56 * n));
    if (!P) d += (10 - d) * ease(Math.max(0, Math.min(1, 1 - (Math.min(X[i], grid.W - X[i], Y[i], grid.H - Y[i]) / hw - 1) / (4 + 4 * n))));
    A[i] = d;
  }
  for (let i = 0; i < N; i++) if (dep[i]) { let a = A[i] * 2, c = 2; for (const j of nb[i]) if (dep[j]) { a += A[j]; c++; } out[i] = a / c; } // 한 번 고르게
  for (let i = 0; i < N; i++) if (dep[i] && out[i] > 9.98 && nb[i].every((j) => dep[j] && out[j] > 9.98)) dep[i] = 255; // 둘레까지 다 깊으면 바탕색 그대로라 그릴 것 없음
  return out;
}
// 지도마다 한 번만 셈: 바다 깊이, 칸 색(빛·그림자 포함), 꼭짓점을 나눠 갖는 이웃, 바다까지 이은 강
const infos = new WeakMap();
function info(grid, world) {
  let F = infos.get(grid); if (F) return F;
  const { N, terrain: T, size: sz, nb } = grid;
  const dep = new Uint8Array(N).fill(255), q = [];
  for (let i = 0; i < N; i++) if (T[i] !== 0) { dep[i] = 0; q.push(i); }
  for (let k = 0; k < q.length; k++) { const x = q[k]; if (dep[x] >= 17) continue; for (const j of nb[x]) if (dep[j] === 255 && T[j] === 0) { dep[j] = dep[x] + 1; q.push(j); } }
  const deep = seaDepth(grid, q, dep);
  const h0 = new Float32Array(N), h1 = new Float32Array(N), col = new Uint8ClampedArray(N * 3);
  for (let i = 0; i < N; i++) h0[i] = T[i] ? HT[T[i]] ?? 0 : -0.3;
  for (let i = 0; i < N; i++) { let a = h0[i] * 2, c = 2; for (const j of nb[i]) { a += h0[j]; c++; } h1[i] = a / c; }
  const pal = Object.fromEntries(Object.entries(TERRAIN).map(([k, v]) => [k, hex(v.color)]));
  for (let i = 0; i < N; i++) {
    let c;
    if (!T[i]) { const f = Math.pow(Math.max(0, deep[i] - 1) / 9, 0.7); c = SEA_NEAR.map((a, k) => a + (SEA_FAR[k] - a) * f); }
    else {
      const n = 1; c = (pal[T[i]] || [214, 223, 166]).map((v) => v * n);
      const [x0, y0] = grid.center(i); let l = 0; // 북서쪽에서 빛이 비침
      for (const j of nb[i]) { const [x1, y1] = grid.center(j), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1; if (L < sz * 3) l += ((h1[j] - h1[i]) * (dx + dy)) / L; }
      l *= 0.7; if (Math.abs(l) >= 0.05) { const a = l > 0 ? Math.min(0.24, l * 0.17) : Math.min(0.3, -l * 0.19), to = l > 0 ? [255, 248, 225] : [20, 25, 40]; c = c.map((v, k) => v * (1 - a) + to[k] * a); }
    }
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
  }
  // 꼭짓점 d를 같이 쓰는 두 이웃의 번호 차이 (짝수 줄·홀수 줄)
  const pair = [0, 1].map((odd) => { const r = Math.min(grid.rows - 2, 2 + odd), i = r * grid.cols + 3, [cx, cy] = grid.center(i); return Array.from({ length: 6 }, (_, d) => { const [px, py] = corner(cx, cy, sz, d); return nb[i].filter((j) => { const [x, y] = grid.center(j); return Math.hypot(x - px, y - py) < sz * 1.2; }).map((j) => j - i); }); });
  F = { dep, col, pair, rivers: rivers(grid, world), full: null, bb: getScenario(world.scenarioId)?.bbox };
  infos.set(grid, F); return F;
}
// 강: 부드러운 곡선으로 풀고, 바다 코앞에서 끊긴 끝은 가까운 바다까지 이음
function rivers(grid, world) {
  const { size: sz, cols, rows } = grid, hw = sz * SQ, R = 5;
  const reach = (p, from) => { // p에서 다섯 칸 안의 바다 가운데, 흘러가던 쪽에 있는 가장 가까운 곳
    const r0 = Math.round((p[1] - sz) / (1.5 * sz)), c0 = Math.round(p[0] / hw), dx = p[0] - from[0], dy = p[1] - from[1], L = Math.hypot(dx, dy) || 1; let b = null, bd = R * hw;
    for (let r = Math.max(0, r0 - R); r <= Math.min(rows - 1, r0 + R); r++) for (let c = Math.max(0, c0 - R); c <= Math.min(cols - 1, c0 + R); c++) { const i = r * cols + c; if (grid.terrain[i]) continue; const [x, y] = grid.center(i), d = Math.hypot(x - p[0], y - p[1]); if (d < hw * 0.8) return []; const turn = ((x - p[0]) * dx + (y - p[1]) * dy) / (d * L); if (turn < 0.2) continue; const w = d * (2.4 - turn * 1.4); if (w < bd) { bd = w; b = [x, y]; } }
    return b ? [b] : null; // null = 뭍에서 시작하거나 끝남
  };
  const all = (world.rivers || []).filter((r) => r.pts?.length > 1);
  const meet = (p, own) => { let b = null, bd = 5 * hw; for (const { pts } of all) { if (pts === own) continue; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], ux = bx - ax, uy = by - ay, t = Math.max(0, Math.min(1, ((p[0] - ax) * ux + (p[1] - ay) * uy) / (ux * ux + uy * uy || 1))), x = ax + ux * t, y = ay + uy * t, d = Math.hypot(x - p[0], y - p[1]); if (d < bd) { bd = d; b = [x, y]; } } } return b ? (bd < sz * 0.3 ? [] : [b]) : null; }; // 하류 끝이 다른 강과 만나는 자리
  return all.map(({ pts }) => {
    const n = pts.length, a = reach(pts[0], pts[1]), z = reach(pts[n - 1], pts[n - 2]) || meet(pts[n - 1], pts), ca = n > 3 && a?.length ? 1 : 0, cz = n > 3 && z?.length ? 1 : 0, P = [...(a || []), ...pts.slice(ca, n - cz), ...(z || [])], o = [P[0][0], P[0][1]];
    let x = P[0][0], y = P[0][1];
    for (let k = 1; k < P.length - 1; k++) { const mx = (P[k][0] + P[k + 1][0]) / 2, my = (P[k][1] + P[k + 1][1]) / 2, S = Math.max(2, Math.min(80, Math.ceil(Math.hypot(mx - x, my - y) / (sz * 0.45)))); for (let i = 1; i <= S; i++) { const t = i / S, u = 1 - t; o.push(u * u * x + 2 * u * t * P[k][0] + t * t * mx, u * u * y + 2 * u * t * P[k][1] + t * t * my); } x = mx; y = my; }
    { const [ex, ey] = P.at(-1), S = Math.max(1, Math.ceil(Math.hypot(ex - x, ey - y) / (sz * 0.45))); for (let i = 1; i <= S; i++) o.push(x + ((ex - x) * i) / S, y + ((ey - y) * i) / S); }
    // 자로 그은 듯하지 않게 굽이치게: 길이를 따라 옆으로 흔듦 (두 끝은 그대로)
    { const q = o.slice(), n2 = q.length / 2, ph = (pts[0][0] * 0.7 + pts[0][1]) % 6.28; let d = 0; const D = [0]; for (let k = 1; k < n2; k++) D.push((d += Math.hypot(q[k * 2] - q[k * 2 - 2], q[k * 2 + 1] - q[k * 2 - 1])));
      for (let k = 1; k < n2 - 1; k++) { const tx = q[k * 2 + 2] - q[k * 2 - 2], ty = q[k * 2 + 3] - q[k * 2 - 1], l = Math.hypot(tx, ty) || 1, t = D[k] / sz, w = sz * Math.min(1, t / 4, (d / sz - t) / 4) * (0.42 * Math.sin(t * 0.55 + ph) + 0.24 * Math.sin(t * 1.27 + ph * 2)); o[k * 2] -= (ty / l) * w; o[k * 2 + 1] += (tx / l) * w; } }
    // 뭍에서 시작하거나 끝나는 쪽은 가늘게: 점마다 굵기 비율 (실개천이 점점 넓어짐)
    const m = o.length / 2, W = new Array(m).fill(1), thin = (at) => { let d = 0; for (let k = 0; k < m && d < sz * 9; k++) { const u = at(k), v = at(Math.min(k + 1, m - 1)); W[u] = Math.min(W[u], 0.22 + (0.78 * d) / (sz * 9)); d += Math.hypot(o[u * 2] - o[v * 2], o[u * 2 + 1] - o[v * 2 + 1]); } };
    if (!a) thin((k) => k); if (!z) thin((k) => m - 1 - k); o.w = W; o.ends = [[0, 1], [o.length - 2, o.length - 1]].map(([k, l]) => [o[k], o[l]]); return o;
  });
}
function strokeRivers(g, F, r, m, widths) {
  g.lineCap = 'round'; g.setLineDash([]);
  g.beginPath();
  for (const p of F.rivers) { let cur = null; for (let i = 2; i < p.length; i += 2) { const see = Math.max(p[i - 2], p[i]) > r.x - m && Math.min(p[i - 2], p[i]) < r.x + r.w + m && Math.max(p[i - 1], p[i + 1]) > r.y - m && Math.min(p[i - 1], p[i + 1]) < r.y + r.h + m; if (!see) { cur = null; continue; } if (!cur) g.path.push((cur = { p: [p[i - 2], p[i - 1]], z: false, w: [p.w[i / 2 - 1]] })); cur.p.push(p[i], p[i + 1]); cur.w.push(p.w[i / 2]); } }
  for (const [w, c] of widths) { g.lineWidth = w; g.strokeStyle = c; g.stroke(); }
}
// 사각형 둘레 m 안의 칸: [번호, x, y] (둥근 세계 지도는 이음매 너머 칸도)
function cellsIn(grid, r, m) {
  const out = [], hw = grid.size * SQ, sz = grid.size, r0 = Math.max(0, Math.floor((r.y - m - sz) / (1.5 * sz))), r1 = Math.min(grid.rows - 1, Math.ceil((r.y + r.h + m) / (1.5 * sz)));
  for (const ox of grid.wrap ? [0, -grid.period, grid.period] : [0]) {
    const c0 = Math.max(0, Math.floor((r.x - m - ox) / hw) - 1), c1 = Math.min(grid.cols - 1, Math.ceil((r.x + r.w + m - ox) / hw) + 1);
    for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) { const i = y * grid.cols + x, [cx, cy] = grid.center(i), X = cx + ox; if (X > r.x - m && X < r.x + r.w + m && cy > r.y - m && cy < r.y + r.h + m) out.push([i, X, cy]); }
  }
  return out;
}
const DIR = new Map(), dirs = (sz) => { let d = DIR.get(sz); if (!d) DIR.set(sz, (d = Array.from({ length: 6 }, (_, k) => corner(0, 0, sz, k)))); return d; };
const flat = (g, x, y, sz, k, c, al = 1) => { const D = dirs(sz); g.room(12); for (let d = 1; d < 5; d++) { g.v(x + D[0][0] * k, y + D[0][1] * k, 0, 0, c, al, 0, 0, 0); g.v(x + D[d][0] * k, y + D[d][1] * k, 0, 0, c, al, 0, 0, 0); g.v(x + D[d + 1][0] * k, y + D[d + 1][1] * k, 0, 0, c, al, 0, 0, 0); } };
// 칸 하나: 가운데 색에서 여섯 꼭짓점 색으로 번짐
const soft = (g, x, y, sz, k, c, cs) => { const D = dirs(sz); g.room(18); for (let d = 0; d < 6; d++) { const e = (d + 1) % 6; g.v(x, y, 0, 0, c, 1, 0, 0, 0); g.v(x + D[d][0] * k, y + D[d][1] * k, 0, 0, cs[d], 1, 0, 0, 0); g.v(x + D[e][0] * k, y + D[e][1] * k, 0, 0, cs[e], 1, 0, 0, 0); } };
// 들판 한 칸: soft와 같되 셰이더가 이어지는 얼룩과 기복을 입힘
const field = (g, grid, [i, x, y], c, cs) => { const sz = grid.size, D = dirs(sz), [ox, oy] = grid.center(i), k = 1.02; g.room(18, 1); for (let d = 0; d < 6; d++) { const e = (d + 1) % 6; g.v(x, y, 0, 0, c, 1, 20, ox / sz, oy / sz); for (const q of [d, e]) g.v(x + D[q][0] * k, y + D[q][1] * k, 0, 0, cs[q], 1, 20, (ox + D[q][0] * k) / sz, (oy + D[q][1] * k) / sz); } };
// 칸 묶음을 테두리가 스르르 옅어지게 칠함: 꼭짓점의 진하기 = 그 꼭짓점을 같이 쓰는 칸 중 묶음에 든 비율
function wash(g, grid, F, cells, has, c, al = 1) { const D = dirs(grid.size); for (const [i, x, y] of cells) { if (!has(i)) continue; const a = []; around(grid, F, i, (d, P) => { let n = 1; for (const e of P) if (has(i + e)) n++; a[d] = P.length ? Math.max(0, (n / (P.length + 1)) * 1.5 - 0.5) : 1; }); g.room(18); for (let d = 0; d < 6; d++) { const e = (d + 1) % 6; g.v(x, y, 0, 0, c, al, 0, 0, 0); g.v(x + D[d][0], y + D[d][1], 0, 0, c, al * a[d], 0, 0, 0); g.v(x + D[e][0], y + D[e][1], 0, 0, c, al * a[e], 0, 0, 0); } } }
// 화면에서 고른 땅 표시 (관할 땅, 도시 자리)
export function washTiles(g, grid, world, tiles, c, al) { const set = new Set(tiles); wash(g, grid, info(grid, world), tiles.map((t) => [t, ...grid.center(t)]), (i) => set.has(i), c, al); }
// 칸 눈금: 명령을 내릴 때만, 가운데(from)에서 멀수록 옅게
export function gridLines(g, grid, from, R, see, px) {
  const D = dirs(grid.size), ring = [[from]], seen = new Set([from]); for (let r = 1; r <= R; r++) { const l = []; for (const i of ring[r - 1]) for (const j of grid.nb[i]) if (!seen.has(j)) { seen.add(j); l.push(j); } ring.push(l); }
  const fx = grid.center(from)[0]; g.lineCap = 'butt'; g.lineWidth = Math.max(grid.size * 0.05, px);
  for (let q = 0; q < 5; q++) { g.beginPath(); for (let r = Math.ceil((q * (R + 1)) / 5); r < ((q + 1) * (R + 1)) / 5; r++) for (const i of ring[r]) { let [x, y] = grid.center(i); if (grid.wrap) x += Math.round((fx - x) / grid.period) * grid.period; if (!see(x, y)) continue; g.moveTo(x + D[0][0], y + D[0][1]); for (let d = 1; d < 4; d++) g.lineTo(x + D[d][0], y + D[d][1]); } g.strokeStyle = `rgba(30,24,16,${0.34 * (1 - q / 5)})`; g.stroke(); }
}
// 화면에 보이는 칸 눈금 전부 (「칸 눈금 항상 보기」)
export function gridAll(g, grid, see, px) {
  const D = dirs(grid.size); g.lineCap = 'butt'; g.lineWidth = Math.max(grid.size * 0.05, px); g.beginPath();
  for (let i = 0; i < grid.N; i++) { if (!grid.passable(i) && !grid.water[i]) continue; const [x, y] = grid.center(i); if (!see(x, y)) continue; g.moveTo(x + D[0][0], y + D[0][1]); for (let d = 1; d < 4; d++) g.lineTo(x + D[d][0], y + D[d][1]); }
  g.strokeStyle = 'rgba(30,24,16,0.26)'; g.stroke();
}
// 묶음의 둘레를 부드러운 줄로 (며칠 안에 닿는 땅, 망루가 쏘는 땅). ok(i, j): 이 두 칸 사이의 둘레를 그을지
export function outline(grid, set, ok) {
  const all = new Set(set), O = new Uint8Array(grid.N); for (const i of set) { O[i] = 1; for (const j of grid.nb[i]) all.add(j); }
  return border({ ...grid, passable: () => true }, [...all].map((i) => [i, ...grid.center(i)]), O, ok).map((c) => c.p);
}
const around = (grid, F, i, fn) => { const c = i % grid.cols, r = (i / grid.cols) | 0, edge = c === 0 || c === grid.cols - 1 || r === 0 || r === grid.rows - 1; for (let d = 0; d < 6; d++) fn(d, edge ? [] : F.pair[r & 1][d]); };

const coastal = (grid, F, i) => { let c = F.coast; if (!c) { c = F.coast = new Uint8Array(grid.N); for (let k = 0; k < grid.N; k++) if (grid.nb[k].some((j) => !grid.terrain[j] !== !grid.terrain[k])) c[k] = 1; } return c[i] === 1; };
// 물가 칸: 가운데(뭍 1·바다 0)에서 꼭짓점(같이 쓰는 칸들의 평균)으로 이어지는 값을 셰이더에 넘김
function shoreFans(g, grid, F, cells, mode, water) {
  const T = grid.terrain, C = F.col, sz = grid.size, D = dirs(sz), avg = (l) => { let a = 0, b = 0, c = 0, n = 0; for (const j of l) if (T[j]) { a += C[j * 3]; b += C[j * 3 + 1]; c += C[j * 3 + 2]; n++; } return n ? [a / n, b / n, c / n, 1] : null; };
  for (const [i, x, y] of cells) {
    const me = T[i] ? [C[i * 3], C[i * 3 + 1], C[i * 3 + 2], 1] : avg(grid.nb[i]), val = [], cs = [], r = grid.size, X = (i2) => i2 / r, [ox, oy] = grid.center(i);
    around(grid, F, i, (d, P) => { const l = [i, ...P.map((e) => i + e)]; val[d] = l.filter((j) => T[j]).length / l.length; cs[d] = avg(l) || me; });
    let mid = me; if (water) { const w = water(i); mid = w[0]; for (let d = 0; d < 6; d++) cs[d] = w[1][d]; }
    if (grid.nb[i].length === 6 && grid.nb[i].every((j) => !T[j] === !!T[i])) { // 한 칸짜리 호수·섬: 육각 대신 둥글고 조금씩 다른 모양
      const n = 24, at = (k) => { k %= n; const d = (k / 4) | 0, f = (k % 4) / 4, e = (d + 1) % 6, a = Math.atan2(D[d][1], D[d][0]) + (f * Math.PI) / 3, R = sz * (0.6 + 0.09 * Math.sin(a * 2 + hash(i, 121) * 6.3) + 0.05 * Math.sin(a * 3 + hash(i, 122) * 6.3)); return [D[d][0] + (D[e][0] - D[d][0]) * f, D[d][1] + (D[e][1] - D[d][1]) * f, val[d], cs[d].map((v, q) => v + (cs[e][q] - v) * f), Math.cos(a) * R, Math.sin(a) * R * 0.86]; };
      const put = (dx, dy, u, c) => g.v(x + dx, y + dy, u, 0, c, 1, mode, X(ox + dx), X(oy + dy));
      g.room(n * 9, 1); for (let k = 0; k < n; k++) { const A = at(k), B = at(k + 1); put(0, 0, T[i] ? 1 : 0, mid); put(A[4], A[5], 0.5, A[3]); put(B[4], B[5], 0.5, B[3]); put(A[4], A[5], 0.5, A[3]); put(A[0], A[1], A[2], A[3]); put(B[0], B[1], B[2], B[3]); put(A[4], A[5], 0.5, A[3]); put(B[0], B[1], B[2], B[3]); put(B[4], B[5], 0.5, B[3]); }
      continue;
    }
    g.room(18, 1); for (let d = 0; d < 6; d++) { const e = (d + 1) % 6; g.v(x, y, T[i] ? 1 : 0, 0, mid, 1, mode, X(ox), X(oy)); for (const k of [d, e]) g.v(x + D[k][0], y + D[k][1], val[k], 0, cs[k], 1, mode, X(ox + D[k][0]), X(oy + D[k][1])); }
  }
}
// 산·구릉: 높이를 꼭짓점에서 이어 붙이고 능선과 빛·그림자는 셰이더가 냄
const UP = [0, 0, 0, 0.42, 0, 0, 0.8, 1];
function reliefFans(g, grid, F, cells) {
  const T = grid.terrain, C = F.col, sz = grid.size, D = dirs(sz);
  for (const [i, x, y] of cells) {
    if (!T[i] || !(UP[T[i]] || grid.nb[i].some((j) => UP[T[j]]))) continue; const val = [], c = [C[i * 3], C[i * 3 + 1], C[i * 3 + 2], 1], [ox, oy] = grid.center(i);
    around(grid, F, i, (d, P) => { let a = UP[T[i]], sea = false; for (const e of P) { a += UP[T[i + e]]; if (!T[i + e]) sea = true; } val[d] = sea ? 0 : a / (P.length + 1); });
    g.room(18, 1); for (let d = 0; d < 6; d++) { const e = (d + 1) % 6; g.v(x, y, UP[T[i]], 0, c, 1, 12, ox / sz, oy / sz); for (const k of [d, e]) g.v(x + D[k][0], y + D[k][1], val[k], 0, c, 1, 12, (ox + D[k][0]) / sz, (oy + D[k][1]) / sz); }
  }
}

// 아주 잘게 나뉜 세계판의 전체 그림: 바탕색만 점마다 바로 씀 (칸 43만 개를 삼각형으로 보내면 오래 걸림)
function rasterBase(grid, F, sc, W, H) {
  const img = new ImageData(W, H), dd = img.data, R = grid.size;
  for (let i = 0; i < grid.N; i++) {
    const [cx, cy] = grid.center(i), a = F.col[i * 3], b = F.col[i * 3 + 1], c = F.col[i * 3 + 2];
    for (const ox of grid.wrap ? [0, grid.period, -grid.period] : [0]) {
      const X = cx + ox; if (X + R * 2 < 0 || (X - R * 2) * sc > W) continue;
      for (let py = Math.max(0, Math.floor((cy - R) * sc)), pb = Math.min(H - 1, Math.ceil((cy + R) * sc)); py <= pb; py++) {
        const dy = Math.abs((py + 0.5) / sc - cy); if (dy > R) continue;
        const half = (dy <= R / 2 ? (R * SQ) / 2 : (R - dy) * SQ) + 0.6 / sc;
        for (let px = Math.max(0, Math.ceil((X - half) * sc - 0.5)), pe = Math.min(W - 1, Math.floor((X + half) * sc - 0.5)), o = (py * W + px) * 4; px <= pe; px++, o += 4) { dd[o] = a; dd[o + 1] = b; dd[o + 2] = c; dd[o + 3] = 255; }
      }
    }
  }
  return img;
}

// ── 지형 한 조각 ──
function paint(g, grid, F, r, sc, base) {
  const sz = grid.size, T = grid.terrain, px = sz * sc, cells = cellsIn(grid, r, sz * 3), C = F.col, rgb = (i) => [C[i * 3], C[i * 3 + 1], C[i * 3 + 2], 1];
  g.globalAlpha = 1; g.lineCap = 'butt'; let sea = null;
  if (base) g.layer(base, 0, 0, base.width / sc, base.height / sc);
  else {
    g.fillStyle = seaColor; g.fillRect(r.x, r.y, r.w, r.h);
    const mix = (i, land) => { // 꼭짓점 색 = 그 꼭짓점을 같이 쓰는 칸들의 평균 (바다는 뭍에 닿으면 거품 색으로)
      const cs = new Array(6); around(grid, F, i, (d, P) => { let a = C[i * 3], b = C[i * 3 + 1], c = C[i * 3 + 2], n = 1, shore = false; for (const e of P) { const j = i + e; if (!T[j] === land) { shore = true; continue; } a += C[j * 3]; b += C[j * 3 + 1]; c += C[j * 3 + 2]; n++; } cs[d] = [a / n, b / n, c / n, 1]; if (shore && !land) cs[d] = cs[d].map((v, k) => (k > 2 ? 1 : v * 0.45 + FOAM[k] * 0.55)); }); return cs; };
    for (const [, x, y] of cells.filter(([i]) => T[i] && coastal(grid, F, i))) flat(g, x, y, sz, 1.02, [...FOAM.map((v, k) => v * 0.55 + SEA_NEAR[k] * 0.45), 1]);
    for (const [i, x, y] of cells) if (!T[i] && F.dep[i] !== 255) soft(g, x, y, sz, 1.02, rgb(i), mix(i, false));
    { const w = [...FOAM.map((v, k) => v * 0.55 + SEA_NEAR[k] * 0.45), 1], six = Array(6).fill(w); sea = (i) => (T[i] ? [w, six] : [rgb(i), mix(i, false)]); }
    // 물결 무늬
    g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = sz * 0.07; g.beginPath();
    if (px > 5) for (const [i, cx, cy] of cells) { if (T[i] || hash(i, 1) > 0.16) continue; const x = cx + (hash(i, 2) - 0.5) * sz, y = cy + (hash(i, 3) - 0.5) * sz; for (const s of [-0.25, 0.25]) { g.moveTo(x + s * sz - sz * 0.24, y - sz * 0.08); g.quadraticCurveTo(x + s * sz, y - sz * 0.4, x + s * sz + sz * 0.24, y - sz * 0.08); } }
    g.stroke();
    // 세계 지도 북쪽 끝: 얼어붙은 바다
    if (F.bb && F.bb[2] - F.bb[0] >= 359) for (const [i, x, y] of cells) {
      if (T[i] || grid.ice[i]) continue; if (hash(i, 83) < 0.45 && grid.nb[i].some((j) => grid.ice[j])) { const R = sz * (0.4 + hash(i, 85) * 0.35), X = x + (hash(i, 86) - 0.5) * sz * 0.5, Y = y + (hash(i, 87) - 0.5) * sz * 0.5, n = 8, at = (k) => { const a = (k / n) * 6.2832, q = R * (0.7 + hash(i, 100 + (k % n)) * 0.45); return [X + Math.cos(a) * q * 1.25, Y + Math.sin(a) * q * 0.8]; }, c = [226, 238, 244, 0.4 + hash(i, 84) * 0.3]; g.room(n * 3); for (let k = 0; k < n; k++) { const A = at(k), B = at(k + 1); g.v(X, Y, 0, 0, c, 1, 0, 0, 0); g.v(A[0], A[1], 0, 0, c, 1, 0, 0, 0); g.v(B[0], B[1], 0, 0, c, 1, 0, 0, 0); } }
    }
    if (F.bb && F.bb[2] - F.bb[0] >= 359) wash(g, grid, F, cells, (i) => !T[i] && !!grid.ice[i], [230, 238, 242, 1]);
    // 땅, 그리고 물가: 칸 모양이 아니라 칸 사이 값과 잔굴곡으로 해안선을 냄
    const mid = (i) => { let a = C[i * 3] * 3, b = C[i * 3 + 1] * 3, c = C[i * 3 + 2] * 3, n = 3; for (const j of grid.nb[i]) if (T[j]) { a += C[j * 3]; b += C[j * 3 + 1]; c += C[j * 3 + 2]; n++; } return [a / n, b / n, c / n, 1]; }; // 가운데 색도 둘레와 섞어 칸이 도드라지지 않게
    const mixed = []; for (const c of cells) if (coastal(grid, F, c[0])) mixed.push(c); else if (T[c[0]]) field(g, grid, c, mid(c[0]), mix(c[0], true));
    shoreFans(g, grid, F, mixed, 13);
    // 풀·모래·눈 무늬
    if (px > 14) {
      const mark = (color, w, fn) => { g.strokeStyle = color; g.lineWidth = sz * w; g.beginPath(); fn(); g.stroke(); };
      mark('rgba(95,125,55,0.5)', 0.06, () => { for (const [i, cx, cy] of cells) if (T[i] === 1) for (let k = 0; k < 3; k++) { if (hash(i, 10 + k) > 0.6) continue; const x = cx + (hash(i, 20 + k) - 0.5) * sz * 1.3, y = cy + (hash(i, 30 + k) - 0.5) * sz * 1.2; for (const [a, b, h] of [[-0.1, -0.05, 0.18], [0, 0.02, 0.22], [0.1, 0.08, 0.16]]) { g.moveTo(x + a * sz, y); g.lineTo(x + b * sz, y - h * sz); } } });
      mark('rgba(170,130,60,0.5)', 0.08, () => { for (const [i, cx, cy] of cells) if (T[i] === 4) for (let k = 0; k < 2; k++) { const x = cx + (hash(i, 40 + k) - 0.5) * sz, y = cy + (hash(i, 50 + k) - 0.5) * sz; g.moveTo(x - sz * 0.32, y); g.quadraticCurveTo(x, y - sz * 0.28, x + sz * 0.32, y); } });
      mark('rgba(140,165,180,0.5)', 0.07, () => { for (const [i, cx, cy] of cells) if (T[i] === 5) for (let k = 0; k < 2; k++) { if (hash(i, 90 + k) > 0.55) continue; const x = cx + (hash(i, 92 + k) - 0.5) * sz * 1.2, y = cy + (hash(i, 94 + k) - 0.5) * sz; g.moveTo(x - sz * 0.28, y); g.quadraticCurveTo(x, y - sz * 0.24, x + sz * 0.28, y); } });
      for (const [i, cx, cy] of cells) if (T[i] === 5) for (let k = 0; k < 4; k++) flat(g, cx + (hash(i, 60 + k) - 0.5) * sz * 1.4, cy + (hash(i, 70 + k) - 0.5) * sz * 1.4, sz, 0.08, [255, 255, 255, 0.85]);
    }
  }
  reliefFans(g, grid, F, cells);
  strokeRivers(g, F, r, sz * 2, [[sz * 0.84, 'rgba(60,52,34,0.16)'], [sz * 0.66, 'rgba(226,214,170,0.9)'], [sz * 0.5, '#9fd0dc'], [sz * 0.42, '#5fa9c8'], [sz * 0.24, '#4a90b6']]);
  // 강 자리 표시 (눈 오면 얼고 비 오면 불어나게 — 땅 셰이더가 읽음). 나무는 이 뒤에 그려 저절로 지워짐
  g.mark(() => strokeRivers(g, F, r, sz * 2, [[sz * 0.84, 'rgba(0,0,0,0.78)'], [sz * 0.66, 'rgba(0,0,0,0.5)'], [sz * 0.5, 'rgba(0,0,0,0.22)'], [sz * 0.42, 'rgba(0,0,0,0.02)']]));
  // 강어귀: 바다로 나간 강줄기 끝을 물로 덮어 바다에 스며들게
  if (sea) { const near = cells.filter(([i, x, y]) => (!T[i] || coastal(grid, F, i)) && F.rivers.some((p) => p.ends.some(([ex, ey]) => Math.abs(ex - x) < sz * 4 && Math.abs(ey - y) < sz * 4))); for (const [i, x, y] of near) if (!T[i] && !coastal(grid, F, i)) soft(g, x, y, sz, 1.02, ...sea(i)); shoreFans(g, grid, F, near.filter(([i]) => coastal(grid, F, i)), 14, sea); }
  // ── 숲: 위에서부터 차례로 (앞의 나무가 뒤를 가림) ──
  const trees = []; for (const [i, cx, cy] of cells) if (T[i] === 2) {
    const north = cy / grid.H < 0.35 || grid.nb[i].some((n) => T[n] >= 6), n = px > 3.5 ? 7 : 4; // 북쪽이나 산 옆은 침엽수, 남쪽은 활엽수 많게
    for (let k = 0; k < n; k++) trees.push([cx + (hash(i, 11 + k) - 0.5) * sz * 1.7, cy + (hash(i, 21 + k) - 0.35) * sz * 1.25, sz * (0.62 + hash(i, 31 + k) * 0.34), hash(i, 41 + k) < (north ? 0.78 : 0.22), hash(i, 51 + k)]);
  }
  trees.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  // 숲 바닥 그늘과 나무 그림자: 산과 같은 쪽(왼쪽 위)에서 빛이 와서 오른쪽 아래로
  for (const [x, y, h] of trees) g.glow(x + h * 0.22, y + h * 0.02, h * 0.62, [24, 38, 34, 0.34]);
  const card = (x0, y0, x1, y1, u0, v0, c, mode, a, b) => { g.room(6, 1); for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) g.v(p ? x1 : x0, q ? y1 : y0, p ? 1 : u0, q ? 1 : v0, c, 1, mode, a, b); };
  const LEAF = [[92, 128, 58, 1], [78, 116, 56, 1], [112, 138, 62, 1], [70, 108, 62, 1]], PINE = [[52, 92, 62, 1], [60, 100, 60, 1], [46, 84, 64, 1]];
  for (const [x, y, h, pine, q] of trees) { const a = Math.floor(q * 97) + 0.3, b = Math.floor(q * 977) % 89; if (pine) card(x - h * 0.4, y - h * 1.24, x + h * 0.4, y + h * 0.06, -1, 0, PINE[Math.floor(q * 3)], 18, a, b); else card(x - h * 0.56, y - h * 1.0, x + h * 0.56, y + h * 0.08, -1, -1, LEAF[Math.floor(q * 4)], 17, a, b); }
  if (grid.outside) wash(g, grid, F, cells, (i) => !!grid.outside[i], [110, 110, 120, 0.55]); // 무대 밖
}
// 지형 텍스처: rect가 없으면 지도 전체
export function bakeTerrain(g, grid, world, sc, rect) {
  const F = info(grid, world), r = rect || { x: 0, y: 0, w: Math.max(grid.W, grid.wrap ? grid.period + grid.size * 2 : 0), h: grid.H };
  const L = g.sheet(Math.ceil(r.w * sc), Math.ceil(r.h * sc)), base = !rect && grid.size * sc < 3.5 ? rasterBase(grid, F, sc, L.width, L.height) : null;
  g.bake(L, sc, r.x, r.y, (q) => paint(g, grid, F, q, sc, base)); if (base) g.forget(base); return L;
}

// 부대가 남의 땅을 지나가며 밟은 한두 줄짜리 땅은 나라 땅으로 그리지 않음 (지도에 색 관이 뻗은 것처럼 보였음): 그 관할 주인의 색 위에 밟힌 길만 옅게.
// 일곱 칸 뭉치가 될 만큼 넓게 차지했을 때만 그 나라 땅으로 보임. 셈(수입·보급)은 그대로 s.owner로 함
export function landView(grid, s) {
  const O = s.owner, V = O.slice(), full = (c, o) => O[c] === o && grid.nb[c].every((x) => O[x] === o || !grid.passable(x)), trail = new Set();
  for (let t = 0; t < grid.N; t++) {
    const o = O[t], D = o >= 0 && grid.passable(t) ? s.castles[s.district[t]] : null; if (!D || D.owner === o || D.tile === t) continue;
    if (full(t, o) || grid.nb[t].some((c) => full(c, o))) continue; V[t] = D.owner ?? -1; trail.add(t);
  }
  return { nations: s.nations, castles: s.castles, district: s.district, owner: V, trail };
}
// ── 영토: 나라 색은 안쪽은 옅게(지형이 보이게), 경계로 갈수록 짙게. 강 위는 비워 둠 ──
const TINT = [0, 0.2, 0.15, 0.17, 0.2, 0.22, 0.13, 0.1];
function paintOwn(g, grid, F, s, colorOf, r) {
  const sz = grid.size, O = s.owner, cells = cellsIn(grid, r, sz * 5), D = dirs(sz), cc = new Map(), rgb = (o) => { let c = cc.get(o); if (!c) cc.set(o, (c = g.rgba(colorOf(s, o)))); return c; };
  g.globalAlpha = 1; g.setLineDash([]);
  for (const [i, x, y] of cells) {
    if (!grid.passable(i)) { // 뭍이 물 칸으로 조금 넘어온 자리: 이웃 땅의 색을 이어 칠함 (물 쪽은 아래에서 지움)
      if (!grid.terrain[i] && coastal(grid, F, i)) { const j = grid.nb[i].find((n) => grid.passable(n)); if (j !== undefined) flat(g, x, y, sz, 1, [...rgb(O[j]).slice(0, 3), TINT[grid.terrain[j]] ?? 0.2]); } continue; }
    const c = rgb(O[i]), base = TINT[grid.terrain[i]] ?? 0.2, a = new Array(6);
    around(grid, F, i, (d, P) => { let t = base; for (const e of P) if (grid.passable(i + e) && O[i + e] !== O[i]) t = 0.42; a[d] = t; });
    g.room(18); for (let d = 0; d < 6; d++) { const e = (d + 1) % 6; g.v(x, y, 0, 0, c, base, 0, 0, 0); g.v(x + D[d][0], y + D[d][1], 0, 0, c, a[d], 0, 0, 0); g.v(x + D[e][0], y + D[e][1], 0, 0, c, a[e], 0, 0, 0); }
  }
  if (s.trail?.size) for (const [i, x, y] of cells) if (s.trail.has(i)) { g.glow(x, y, sz * 1.75, [84, 58, 34, 0.3]); g.glow(x, y, sz * 0.8, [226, 198, 146, 0.16]); } // 밟힌 길: 흙먼지가 인 듯 번지게
  g.erase(() => { strokeRivers(g, F, r, sz * 2, [[sz * 0.6, '#fff']]); shoreFans(g, grid, F, cells.filter(([i]) => coastal(grid, F, i)), 14); });
  // 관할 경계: 국경과 같은 부드러운 줄로, 옅은 점선
  g.lineCap = 'butt'; g.beginPath(); for (const c of border(grid, cells, s.district, (i, j) => O[i] === O[j])) g.path.push({ p: c.p, z: false }); g.strokeStyle = 'rgba(255,255,255,0.42)'; g.lineWidth = sz * 0.09; g.setLineDash([sz * 0.3, sz * 0.25]); g.stroke(); g.setLineDash([]);
  // 국경: 칸 모서리를 줄로 이어 모난 곳을 둥글린 뒤, 두 나라 색 띠를 양쪽에 붙임
  const chains = border(grid, cells, O); g.lineCap = 'round';
  const side = (c, w, get) => { for (const o of new Set(chains.map(get))) { g.beginPath(); for (const ch of chains) if (get(ch) === o) g.path.push({ p: shift(ch.p, c), z: ch.z }); g.strokeStyle = colorOf(s, o); g.lineWidth = w; g.stroke(); } };
  g.globalAlpha = 0.4; side(sz * 0.3, sz * 0.36, (c) => c.l); side(-sz * 0.3, sz * 0.36, (c) => c.r); g.globalAlpha = 0.95; side(sz * 0.15, sz * 0.21, (c) => c.l); side(-sz * 0.15, sz * 0.21, (c) => c.r); g.globalAlpha = 1;
  g.beginPath(); for (const c of chains) g.path.push({ p: c.p, z: c.z }); g.strokeStyle = 'rgba(34,24,18,0.9)'; g.lineWidth = sz * 0.13; g.stroke();
}
// 줄을 옆으로 d만큼 옮김 (+ = 가는 쪽의 오른편)
function shift(p, d) { const n = p.length / 2, o = new Array(p.length); for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), x = p[b * 2] - p[a * 2], y = p[b * 2 + 1] - p[a * 2 + 1], l = Math.hypot(x, y) || 1; o[i * 2] = p[i * 2] - (y / l) * d; o[i * 2 + 1] = p[i * 2 + 1] + (x / l) * d; } return o; }
// 주인이 다른 두 칸 사이 모서리를 모아 줄로 이음: { p 점들, l·r 양쪽 나라, z 고리 }
function border(grid, cells, O, ok) {
  const D = dirs(grid.size), at = new Map(), segs = [], key = (x, y) => `${Math.round((x / grid.size) * 8)},${Math.round((y / grid.size) * 8)}`;
  for (const [i, x, y] of cells) { if (!grid.passable(i)) continue; for (const j of grid.nb[i]) { if (j < i || !grid.passable(j) || O[i] === O[j] || (ok && !ok(i, j))) continue;
    let [jx, jy] = grid.center(j); if (grid.wrap) jx += Math.round((x - jx) / grid.period) * grid.period; const ux = jx - x, uy = jy - y; let d = 0, best = -1e9; for (let k = 0; k < 6; k++) { const e = (k + 1) % 6, v = (D[k][0] + D[e][0]) * ux + (D[k][1] + D[e][1]) * uy; if (v > best) { best = v; d = k; } }
    const e = (d + 1) % 6, A = [x + D[d][0], y + D[d][1]], B = [x + D[e][0], y + D[e][1]], s = { A, B, a: key(...A), b: key(...B), l: O[i], r: O[j], used: false }; segs.push(s); for (const k of [s.a, s.b]) { if (!at.has(k)) at.set(k, []); at.get(k).push(s); } } }
  const out = [];
  const walk = (s, from) => { // from 쪽 끝에서 시작해 갈림길까지
    const p = from === s.a ? [s.A, s.B] : [s.B, s.A], l = from === s.a ? s.l : s.r, r = from === s.a ? s.r : s.l; let k = from === s.a ? s.b : s.a; s.used = true;
    for (;;) { const L = at.get(k); if (k === from) return { p, l, r, z: true }; if (L.length !== 2) break; const n = L[0].used ? L[1] : L[0]; if (n.used) break; n.used = true; if (n.a === k) { p.push(n.B); k = n.b; } else { p.push(n.A); k = n.a; } }
    return { p, l, r, z: false };
  };
  const round = (c) => { let q = c.p; const n0 = q.length;
    // 육각 톱니를 펴서 자연스러운 줄로 (갈림길은 제자리)
    for (let t = 0; t < 2 && n0 > (c.z ? 12 : 3); t++) { const m = c.z ? n0 - 1 : n0; q = q.map((p, i) => { if (!c.z && (!i || i === n0 - 1)) return p; const a = q[(i - 1 + m) % m], b = q[(i + 1) % m]; return [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4]; }); if (c.z) q[n0 - 1] = q[0]; }
    for (let t = 0; t < 2; t++) { const o = [q[0]], n = q.length; for (let i = 0; i < n - 1; i++) { const [ax, ay] = q[i], [bx, by] = q[i + 1]; if (i || c.z) o.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25]); if (i < n - 2 || c.z) o.push([ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]); } if (c.z) { o.shift(); o.push(o[0]); } else o.push(q[n - 1]); q = o; } out.push({ p: q.flat(), l: c.l, r: c.r, z: false }); };
  for (const s of segs) if (!s.used) { if (at.get(s.a).length !== 2) round(walk(s, s.a)); else if (at.get(s.b).length !== 2) round(walk(s, s.b)); }
  for (const s of segs) if (!s.used) round(walk(s, s.a)); return out;
}
// old가 있으면 그 자리에 다시 그림. rects를 주면 그 네모들만
export function bakeOwners(g, grid, world, s, colorOf, sc, rect, old, rects) {
  const F = info(grid, world), r = rect || { x: 0, y: 0, w: Math.max(grid.W, grid.wrap ? grid.period + grid.size * 2 : 0), h: grid.H };
  const L = old || g.sheet(Math.ceil(r.w * sc), Math.ceil(r.h * sc));
  g.bake(L, sc, r.x, r.y, (q) => paintOwn(g, grid, F, s, colorOf, q), rects); return L;
}

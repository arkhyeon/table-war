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

// 지도마다 한 번만 셈: 바다 깊이, 칸 색(빛·그림자 포함), 꼭짓점을 나눠 갖는 이웃, 바다까지 이은 강
const infos = new WeakMap();
function info(grid, world) {
  let F = infos.get(grid); if (F) return F;
  const { N, terrain: T, size: sz, nb } = grid;
  const dep = new Uint8Array(N).fill(255), q = [];
  for (let i = 0; i < N; i++) if (T[i] !== 0) { dep[i] = 0; q.push(i); }
  for (let k = 0; k < q.length; k++) { const x = q[k]; if (dep[x] >= 10) continue; for (const j of nb[x]) if (dep[j] === 255 && T[j] === 0) { dep[j] = dep[x] + 1; q.push(j); } }
  const h0 = new Float32Array(N), h1 = new Float32Array(N), col = new Uint8ClampedArray(N * 3);
  for (let i = 0; i < N; i++) h0[i] = T[i] ? HT[T[i]] ?? 0 : -0.3;
  for (let i = 0; i < N; i++) { let a = h0[i] * 2, c = 2; for (const j of nb[i]) { a += h0[j]; c++; } h1[i] = a / c; }
  const pal = Object.fromEntries(Object.entries(TERRAIN).map(([k, v]) => [k, hex(v.color)]));
  for (let i = 0; i < N; i++) {
    let c;
    if (!T[i]) { const f = Math.pow((Math.min(10, dep[i]) - 1) / 9, 0.7), n = 0.985 + hash(i, 5) * 0.03; c = SEA_NEAR.map((a, k) => (a + (SEA_FAR[k] - a) * f) * n); }
    else {
      const n = 0.95 + hash(i, 4) * 0.09; c = (pal[T[i]] || [214, 223, 166]).map((v) => v * n);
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
    for (let k = 1; k < P.length - 1; k++) { const mx = (P[k][0] + P[k + 1][0]) / 2, my = (P[k][1] + P[k + 1][1]) / 2, S = Math.max(2, Math.min(24, Math.ceil(Math.hypot(mx - x, my - y) / (sz * 0.7)))); for (let i = 1; i <= S; i++) { const t = i / S, u = 1 - t; o.push(u * u * x + 2 * u * t * P[k][0] + t * t * mx, u * u * y + 2 * u * t * P[k][1] + t * t * my); } x = mx; y = my; }
    o.push(P.at(-1)[0], P.at(-1)[1]); 
    // 가는 끝: 여덟 칸 길이까지 토막마다 굵기를 달리함
    const tip = (get) => { const l = []; let d = 0, k = 0; while (k + 2 < o.length / 2 && d < sz * 9) { const A = get(k), B = get(k + 1); l.push([0.22 + 0.78 * Math.min(1, d / (sz * 9)), [...A, ...B]]); d += Math.hypot(A[0] - B[0], A[1] - B[1]); k++; } return l; };
    const H = a ? [] : tip((k) => [o[k * 2], o[k * 2 + 1]]), E = z ? [] : tip((k) => [o[o.length - 2 - k * 2], o[o.length - 1 - k * 2]]), big = H.length + E.length >= o.length / 2 - 1;
    o.h = big ? 0 : H.length; o.e = big ? 0 : E.length; o.tips = big ? [] : [...H, ...E]; return o;
  });
}
function strokeRivers(g, F, r, m, widths) {
  g.lineCap = 'round'; g.setLineDash([]);
  g.beginPath();
  for (const p of F.rivers) { let on = false; for (let i = 2 + p.h * 2; i < p.length - p.e * 2; i += 2) { const see = Math.max(p[i - 2], p[i]) > r.x - m && Math.min(p[i - 2], p[i]) < r.x + r.w + m && Math.max(p[i - 1], p[i + 1]) > r.y - m && Math.min(p[i - 1], p[i + 1]) < r.y + r.h + m; if (see) { if (!on) g.moveTo(p[i - 2], p[i - 1]); g.lineTo(p[i], p[i + 1]); } on = see; } }
  const main = g.path, tips = F.rivers.flatMap((p) => p.tips).filter(([, q]) => Math.abs(q[0] - r.x - r.w / 2) < r.w / 2 + m + 60 && Math.abs(q[1] - r.y - r.h / 2) < r.h / 2 + m + 60); // 뭍에서 시작하는 끝은 가늘게: 실개천이 점점 넓어짐
  for (const [w, c] of widths) { g.path = main; g.lineWidth = w; g.strokeStyle = c; g.stroke(); for (const [k, seg] of tips) { g.path = [{ p: seg, z: false }]; g.lineWidth = w * k; g.stroke(); } }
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
const around = (grid, F, i, fn) => { const c = i % grid.cols, r = (i / grid.cols) | 0, edge = c === 0 || c === grid.cols - 1 || r === 0 || r === grid.rows - 1; for (let d = 0; d < 6; d++) fn(d, edge ? [] : F.pair[r & 1][d]); };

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
  g.globalAlpha = 1; g.lineCap = 'butt';
  if (base) g.layer(base, 0, 0, base.width / sc, base.height / sc);
  else {
    g.fillStyle = seaColor; g.fillRect(r.x, r.y, r.w, r.h);
    const mix = (i, land) => { // 꼭짓점 색 = 그 꼭짓점을 같이 쓰는 칸들의 평균 (바다는 뭍에 닿으면 거품 색으로)
      const cs = new Array(6); around(grid, F, i, (d, P) => { let a = C[i * 3], b = C[i * 3 + 1], c = C[i * 3 + 2], n = 1, shore = false; for (const e of P) { const j = i + e; if (!T[j] === land) { shore = true; continue; } a += C[j * 3]; b += C[j * 3 + 1]; c += C[j * 3 + 2]; n++; } cs[d] = [a / n, b / n, c / n, 1]; if (shore && !land) cs[d] = cs[d].map((v, k) => (k > 2 ? 1 : v * 0.45 + FOAM[k] * 0.55)); }); return cs; };
    for (const [i, x, y] of cells) if (!T[i] && F.dep[i] !== 255) soft(g, x, y, sz, 1.02, rgb(i), mix(i, false));
    // 물결 무늬
    g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = sz * 0.07; g.beginPath();
    if (px > 5) for (const [i, cx, cy] of cells) { if (T[i] || hash(i, 1) > 0.16) continue; const x = cx + (hash(i, 2) - 0.5) * sz, y = cy + (hash(i, 3) - 0.5) * sz; for (const s of [-0.25, 0.25]) { g.moveTo(x + s * sz - sz * 0.24, y - sz * 0.08); g.quadraticCurveTo(x + s * sz, y - sz * 0.4, x + s * sz + sz * 0.24, y - sz * 0.08); } }
    g.stroke();
    // 세계 지도 북쪽 끝: 얼어붙은 바다
    if (F.bb && F.bb[2] - F.bb[0] >= 359) for (const [i, x, y] of cells) {
      if (T[i]) continue; const ice = grid.ice[i], edge = ice && grid.nb[i].some((j) => !grid.ice[j]), floe = !ice && hash(i, 83) < 0.45 && grid.nb[i].some((j) => grid.ice[j]);
      if (ice) flat(g, x, y, sz, 1.03, [230, 238, 242, edge ? 0.8 : 1]); else if (floe) flat(g, x, y, sz, 0.6 + hash(i, 85) * 0.3, [226, 238, 244, 0.35 + hash(i, 84) * 0.3]);
    }
    // 해안: 잔물결 띠 → 모래톱 → 땅
    const shore = cells.filter(([i]) => T[i] && grid.nb[i].some((j) => !T[j]));
    for (const [, x, y] of shore) flat(g, x, y, sz, 1.24, [196, 226, 230, 1]);
    for (const [i, x, y] of shore) flat(g, x, y, sz, 1.13, T[i] === 5 ? [207, 217, 222, 1] : [232, 217, 168, 1]);
    for (const [i, x, y] of cells) if (T[i]) soft(g, x, y, sz, 1.02, rgb(i), mix(i, true));
    // 풀·모래·눈 무늬
    if (px > 5) {
      const mark = (color, w, fn) => { g.strokeStyle = color; g.lineWidth = sz * w; g.beginPath(); fn(); g.stroke(); };
      mark('rgba(95,125,55,0.5)', 0.06, () => { for (const [i, cx, cy] of cells) if (T[i] === 1) for (let k = 0; k < 3; k++) { if (hash(i, 10 + k) > 0.6) continue; const x = cx + (hash(i, 20 + k) - 0.5) * sz * 1.3, y = cy + (hash(i, 30 + k) - 0.5) * sz * 1.2; for (const [a, b, h] of [[-0.1, -0.05, 0.18], [0, 0.02, 0.22], [0.1, 0.08, 0.16]]) { g.moveTo(x + a * sz, y); g.lineTo(x + b * sz, y - h * sz); } } });
      mark('rgba(170,130,60,0.5)', 0.08, () => { for (const [i, cx, cy] of cells) if (T[i] === 4) for (let k = 0; k < 2; k++) { const x = cx + (hash(i, 40 + k) - 0.5) * sz, y = cy + (hash(i, 50 + k) - 0.5) * sz; g.moveTo(x - sz * 0.32, y); g.quadraticCurveTo(x, y - sz * 0.28, x + sz * 0.32, y); } });
      mark('rgba(140,165,180,0.5)', 0.07, () => { for (const [i, cx, cy] of cells) if (T[i] === 5) for (let k = 0; k < 2; k++) { if (hash(i, 90 + k) > 0.55) continue; const x = cx + (hash(i, 92 + k) - 0.5) * sz * 1.2, y = cy + (hash(i, 94 + k) - 0.5) * sz; g.moveTo(x - sz * 0.28, y); g.quadraticCurveTo(x, y - sz * 0.24, x + sz * 0.28, y); } });
      for (const [i, cx, cy] of cells) if (T[i] === 5) for (let k = 0; k < 4; k++) flat(g, cx + (hash(i, 60 + k) - 0.5) * sz * 1.4, cy + (hash(i, 70 + k) - 0.5) * sz * 1.4, sz, 0.08, [255, 255, 255, 0.85]);
    }
    // 칸 테두리 (아주 옅게)
    if (px > 5) { const D = dirs(sz); g.strokeStyle = 'rgba(0,0,0,0.09)'; g.lineWidth = sz * 0.05; g.beginPath(); for (const [i, x, y] of cells) if (grid.passable(i)) { g.moveTo(x + D[0][0], y + D[0][1]); for (let d = 1; d < 4; d++) g.lineTo(x + D[d][0], y + D[d][1]); } g.stroke(); }
  }
  strokeRivers(g, F, r, sz * 2, [[sz * 0.6, '#2b5f86'], [sz * 0.42, '#4d9acb'], [sz * 0.13, 'rgba(205,238,255,0.65)']]);
  // ── 산·구릉·숲: 위에서부터 차례로 (앞의 것이 뒤를 가림). 빛은 북서쪽 — 밝은 면은 따뜻하게, 그림자 면은 차갑게 ──
  const fine = px > 7, some = px > 3.5;
  const blob = (x, y, w, h, a) => { g.beginPath(); g.ellipse(x + w * 0.12, y + h * 0.15, w, h, 0, 0, 7); g.fillStyle = `rgba(30,25,20,${a})`; g.fill(); };
  const lin = (x0, y0, x1, y1, ...cs) => { const q = g.createLinearGradient(x0, y0, x1, y1); cs.forEach((c, k) => q.addColorStop(k / (cs.length - 1), c)); return q; };
  const peak = (x, y, w, h, snow, seed) => {
    const ax = x + (hash(seed, 1) - 0.5) * w * 0.4, ay = y - h, sx = x + w * (0.05 + hash(seed, 2) * 0.18), tone = Math.floor(hash(seed, 3) * 3);
    if (some) blob(x, y, w * 1.05, h * 0.12, 0.25);
    g.beginPath(); g.moveTo(sx, y); g.lineTo(x - w, y); g.quadraticCurveTo(x - w * 0.55, y - h * 0.45, ax, ay);
    g.fillStyle = snow ? lin(x - w, ay, sx, y, '#dcd6ca', '#a59a8a') : lin(x - w, ay, sx, y, ['#dcc598', '#d3bb90', '#cfc09c'][tone], ['#b29468', '#a98d64', '#a3946f'][tone]); g.fill();
    g.beginPath(); g.moveTo(sx, y); g.lineTo(ax, ay); g.quadraticCurveTo(x + w * 0.6, y - h * 0.4, x + w, y);
    g.fillStyle = snow ? lin(ax, ay, x + w, y, '#7d7887', '#575466') : lin(ax, ay, x + w, y, ['#86694c', '#7d6650', '#776a55'][tone], '#5a4738'); g.fill();
    if (fine) { g.strokeStyle = 'rgba(40,28,20,0.32)'; g.lineWidth = sz * 0.04; g.beginPath(); for (let k = 0; k < 3; k++) { const f = 0.3 + k * 0.2, qx = ax + (x + w - ax) * f * 0.6, qy = ay + (y - ay) * f; g.moveTo(qx, qy); g.lineTo(qx + w * 0.18, qy + h * 0.16); } g.stroke(); }
    if (snow || h > sz * 1.5) {
      const s = h * (snow ? 0.42 : 0.24), e = w * 0.72 * (s / h);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax - e, ay + s); g.lineTo(ax - w * 0.12, ay + s * 0.72); g.lineTo(ax + w * 0.05, ay + s * 0.95); g.fillStyle = '#f7f9fb'; g.fill();
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + w * 0.05, ay + s * 0.95); g.lineTo(ax + w * 0.2, ay + s * 0.7); g.lineTo(ax + e, ay + s); g.fillStyle = '#c9d3e0'; g.fill();
    }
    if (some) { g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.55, y - h * 0.45, ax, ay); g.quadraticCurveTo(x + w * 0.6, y - h * 0.4, x + w, y); g.strokeStyle = 'rgba(45,32,22,0.62)'; g.lineWidth = sz * 0.06; g.stroke(); }
  };
  const mound = (x, y, w, h, seed) => {
    if (some) blob(x, y, w * 0.95, h * 0.18, 0.2);
    const arc = () => { g.beginPath(); g.moveTo(x - w, y); g.bezierCurveTo(x - w * 0.6, y - h * 1.05, x + w * 0.5, y - h * 1.05, x + w, y); };
    arc(); g.fillStyle = lin(x - w, y - h, x + w * 0.6, y, '#e2cd9b', '#c2a46e', '#98794f'); g.fill();
    if (some) { arc(); g.strokeStyle = 'rgba(70,50,28,0.5)'; g.lineWidth = sz * 0.05; g.stroke(); }
    if (fine) { g.strokeStyle = 'rgba(90,120,50,0.6)'; g.lineWidth = sz * 0.035; g.beginPath(); for (let k = 0; k < 2; k++) { const gx = x - w * 0.3 + hash(seed, 40 + k) * w * 0.6, gy = y - h * (0.35 + hash(seed, 50 + k) * 0.3); g.moveTo(gx - sz * 0.05, gy); g.lineTo(gx - sz * 0.02, gy - sz * 0.12); g.moveTo(gx + sz * 0.04, gy); g.lineTo(gx + sz * 0.05, gy - sz * 0.1); } g.stroke(); }
  };
  const pine = (x, y, h) => {
    if (some) { blob(x, y, h * 0.32, h * 0.09, 0.22); g.fillStyle = '#5a4026'; g.fillRect(x - h * 0.05, y - h * 0.18, h * 0.1, h * 0.2); }
    for (const [yy, ww] of some ? [[0.18, 0.4], [0.45, 0.31], [0.7, 0.22]] : [[0.1, 0.42]]) { const t = y - h * (yy + (some ? 0.42 : 1)); g.fillStyle = '#2a5a35'; g.beginPath(); g.moveTo(x - h * ww, y - h * yy); g.lineTo(x, t); g.lineTo(x + h * ww, y - h * yy); g.fill(); g.fillStyle = '#4f8f4a'; g.beginPath(); g.moveTo(x - h * ww, y - h * yy); g.lineTo(x, t); g.lineTo(x - h * ww * 0.1, y - h * yy); g.fill(); }
  };
  const leafy = (x, y, h, seed) => {
    const c0 = y - h * 0.55, base = ['#3f7a3a', '#4a8540', '#56893b', '#3c7246'][Math.floor(hash(seed, 1) * 4)];
    if (!some) { g.beginPath(); g.ellipse(x, c0, h * 0.42, h * 0.42, 0, 0, 7); g.fillStyle = base; g.fill(); return; }
    blob(x, y, h * 0.42, h * 0.11, 0.24); g.fillStyle = '#5d4128'; g.fillRect(x - h * 0.05, y - h * 0.3, h * 0.1, h * 0.32);
    g.fillStyle = base; for (const [dx, dy, q] of [[-0.18, 0.05, 0.27], [0.18, 0.06, 0.26], [0, -0.12, 0.32]]) { g.beginPath(); g.arc(x + dx * h, c0 + dy * h, q * h, 0, 7); g.fill(); }
    g.glow(x - h * 0.1, c0 - h * 0.13, h * 0.3, [210, 240, 150, 0.55]);
    if (fine) { g.beginPath(); g.arc(x + h * 0.1, c0 + h * 0.08, h * 0.3, 0.1, 2.2); g.strokeStyle = 'rgba(20,45,20,0.35)'; g.lineWidth = sz * 0.04; g.stroke(); }
  };
  for (const [i, cx, cy] of cells.filter(([i]) => T[i] === 2 || T[i] === 3 || T[i] >= 6).sort((a, b) => a[2] - b[2] || a[0] - b[0])) {
    const t = T[i], j = (k) => (hash(i, k) - 0.5) * sz;
    if (t === 7) peak(cx + j(1) * 0.3, cy + sz * 0.55, sz * 1.15, sz * (1.75 + hash(i, 2) * 0.8), true, i);
    else if (t === 6 && hash(i, 9) < 0.42) peak(cx + j(3) * 0.4, cy + sz * 0.55, sz * (1.15 + hash(i, 8) * 0.3), sz * (1.5 + hash(i, 4) * 0.75), false, i * 3 + 1); // 큰 봉우리 하나 (똑같은 톱니처럼 보이지 않게)
    else if (t === 6) { peak(cx - sz * 0.35 + j(3) * 0.3, cy + sz * 0.3, sz * 0.78, sz * (0.95 + hash(i, 4) * 0.75), false, i * 3 + 1); peak(cx + sz * 0.35 + j(5) * 0.3, cy + sz * 0.6, sz * 0.82, sz * (1 + hash(i, 6) * 0.75), false, i * 3 + 2); }
    else if (t === 3) { mound(cx - sz * 0.3 + j(7) * 0.2, cy + sz * 0.2, sz * 0.55, sz * 0.45, i * 2); mound(cx + sz * 0.3 + j(8) * 0.2, cy + sz * 0.5, sz * 0.6, sz * 0.5, i * 2 + 1); }
    else { // 북쪽이나 산 옆은 침엽수, 남쪽은 활엽수 많게
      const north = cy / grid.H < 0.35 || grid.nb[i].some((n) => T[n] >= 6), pts = [];
      for (let k = 0; k < (some ? 5 : 3); k++) pts.push([cx + (hash(i, 11 + k) - 0.5) * sz * 1.4, cy + (hash(i, 21 + k) - 0.3) * sz * 0.95, sz * (0.7 + hash(i, 31 + k) * 0.32), hash(i, 41 + k)]);
      for (const [x, y, h, q] of pts.sort((a, b) => a[1] - b[1])) if (q < (north ? 0.75 : 0.25)) pine(x, y, h); else leafy(x, y, h, i * 7 + Math.round(q * 100));
    }
  }
  if (grid.outside) for (const [i, x, y] of cells) if (grid.outside[i]) flat(g, x, y, sz, 1, [110, 110, 120, 0.55]); // 무대 밖
}
// 지형 텍스처: rect가 없으면 지도 전체
export function bakeTerrain(g, grid, world, sc, rect) {
  const F = info(grid, world), r = rect || { x: 0, y: 0, w: Math.max(grid.W, grid.wrap ? grid.period + grid.size * 2 : 0), h: grid.H };
  const L = g.sheet(Math.ceil(r.w * sc), Math.ceil(r.h * sc)), base = !rect && grid.size * sc < 3.5 ? rasterBase(grid, F, sc, L.width, L.height) : null;
  g.bake(L, sc, r.x, r.y, (q) => paint(g, grid, F, q, sc, base)); if (base) g.forget(base); return L;
}

// ── 영토: 나라 색은 안쪽은 옅게(지형이 보이게), 경계로 갈수록 짙게. 강 위는 비워 둠 ──
const TINT = [0, 0.2, 0.15, 0.17, 0.2, 0.22, 0.13, 0.1];
function paintOwn(g, grid, F, s, colorOf, r) {
  const sz = grid.size, O = s.owner, cells = cellsIn(grid, r, sz * 3), D = dirs(sz), cc = new Map(), rgb = (o) => { let c = cc.get(o); if (!c) cc.set(o, (c = g.rgba(colorOf(s, o)))); return c; };
  g.globalAlpha = 1; g.setLineDash([]);
  for (const [i, x, y] of cells) {
    if (!grid.passable(i)) continue; const c = rgb(O[i]), base = TINT[grid.terrain[i]] ?? 0.2, a = new Array(6);
    around(grid, F, i, (d, P) => { let t = base; for (const e of P) if (grid.passable(i + e) && O[i + e] !== O[i]) t = 0.42; a[d] = t; });
    g.room(18); for (let d = 0; d < 6; d++) { const e = (d + 1) % 6; g.v(x, y, 0, 0, c, base, 0, 0, 0); g.v(x + D[d][0], y + D[d][1], 0, 0, c, a[d], 0, 0, 0); g.v(x + D[e][0], y + D[e][1], 0, 0, c, a[e], 0, 0, 0); }
  }
  g.erase(() => strokeRivers(g, F, r, sz * 2, [[sz * 0.6, '#fff']]));
  const near = (a, b) => (grid.wrap ? a + Math.round((b - a) / grid.period) * grid.period : a);
  const line = (x, y, j, k, h) => { let [jx, jy] = grid.center(j); jx = near(jx, x); const mx = x + (jx - x) * k, my = y + (jy - y) * k, dx = jy - y, dy = x - jx, L = Math.hypot(dx, dy) || 1; g.moveTo(mx - (dx / L) * h, my - (dy / L) * h); g.lineTo(mx + (dx / L) * h, my + (dy / L) * h); };
  const dist = [], edge = new Map();
  for (const [i, x, y] of cells) if (grid.passable(i)) for (const j of grid.nb[i]) if (grid.passable(j)) { if (O[j] !== O[i]) { if (!edge.has(O[i])) edge.set(O[i], []); edge.get(O[i]).push([x, y, j]); } else if (i < j && s.district[j] !== s.district[i]) dist.push([x, y, j]); }
  g.lineCap = 'butt'; g.beginPath(); for (const [x, y, j] of dist) line(x, y, j, 0.5, sz * 0.58); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = sz * 0.1; g.setLineDash([sz * 0.3, sz * 0.25]); g.stroke(); g.setLineDash([]);
  g.lineCap = 'round';
  for (const [o, l] of edge) { g.beginPath(); for (const [x, y, j] of l) line(x, y, j, 0.39, sz * 0.47); g.strokeStyle = colorOf(s, o); g.lineWidth = sz * 0.22; g.stroke(); }
  g.beginPath(); for (const l of edge.values()) for (const [x, y, j] of l) line(x, y, j, 0.5, sz * 0.56); g.strokeStyle = 'rgb(30,21,15)'; g.lineWidth = sz * 0.2; g.stroke();
}
// old가 있으면 그 자리에 다시 그림. rects를 주면 그 네모들만
export function bakeOwners(g, grid, world, s, colorOf, sc, rect, old, rects) {
  const F = info(grid, world), r = rect || { x: 0, y: 0, w: Math.max(grid.W, grid.wrap ? grid.period + grid.size * 2 : 0), h: grid.H };
  const L = old || g.sheet(Math.ceil(r.w * sc), Math.ceil(r.h * sc));
  g.bake(L, sc, r.x, r.y, (q) => paintOwn(g, grid, F, s, colorOf, q), rects); return L;
}

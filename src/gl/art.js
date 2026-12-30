// ───────── 화면에 놓는 물건 그림: <img src="art:이름|인자…"> ─────────
// 주사위·보물 상자·빛살·카드 뒷면처럼 창 안에 놓이는 것을 코드로 그려 둠. 한 번 그린 것은 이름표로 기억 (gl/paint.js의 img가 받아 감)
const done = new Map(), CAP = 340, makers = {}, TAU = Math.PI * 2;
export const addArt = (name, w, h, draw) => { makers[name] = { w, h, draw }; };
export function artImage(src) {
  let cv = done.get(src); if (cv) { done.delete(src); done.set(src, cv); return cv; }
  const [name, ...a] = src.slice(4).split('|'), m = makers[name]; if (!m) return null;
  const im = m.draw.length < 3 ? m.draw(...a) : null; if (m.draw.length < 3 && !im) return null; // 다른 데서 구운 그림이 아직 없으면 다음에
  if (im) cv = im; else { cv = document.createElement('canvas'); cv.width = m.w; cv.height = m.h; const c = cv.getContext('2d'); c.lineJoin = c.lineCap = 'round'; m.draw(c, m.w, m.h, ...a); }
  done.set(src, cv); if (done.size > CAP) done.delete(done.keys().next().value); return cv;
}

// ── 작은 3D: 돌린 상자의 보이는 면만 평행 투영으로 그림 (평행 투영이라 면마다 찌그러뜨린 화폭에 그대로 그리면 맞음) ──
const mul = (A, B) => A.map((r) => B[0].map((_, j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), ap = (M, v) => M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }, ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; }, rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
const turn = (x, y, z, a) => { const l = Math.hypot(x, y, z), c = Math.cos(a), s = Math.sin(a), t = 1 - c; x /= l; y /= l; z /= l; return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]]; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), rgb = (v, a = 1) => `rgba(${v.map((x) => Math.max(0, Math.min(255, Math.round(x)))).join(',')},${a})`;

// ── 주사위 ── 눈 v가 위로 오게 놓인 상아 주사위. k = 구르는 장면(0 멈춤 ~ DIE_N 막 던짐), ax = 구르는 방향
export const DIE_N = 11;
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
// 면: 바깥 방향 n, 그 면의 가로·세로 축, 눈 (마주 보는 두 면의 합은 7)
const SIDES = [[[0, 0, 1], [1, 0, 0], [0, 1, 0], 1], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], 6], [[1, 0, 0], [0, 0, -1], [0, 1, 0], 2], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 5], [[0, -1, 0], [1, 0, 0], [0, 0, 1], 3], [[0, 1, 0], [1, 0, 0], [0, 0, -1], 4]];
const FACE_TO = { 1: rz(0), 6: ry(Math.PI), 2: ry(-Math.PI / 2), 5: ry(Math.PI / 2), 3: rx(-Math.PI / 2), 4: rx(Math.PI / 2) }; // 그 눈이 보는 사람 쪽(z+)으로 오게
const AXES = [[1, 0.35, 0.2], [0.5, -1, 0.3], [-0.8, 0.7, -0.4], [0.2, 1, 0.55]], LIT = [-0.42, -0.62, 0.66];
addArt('die', 112, 112, (c, W, H, v, k = '0', ax = '0', star = '') => {
  const t = +k / DIE_N, A = AXES[+ax % AXES.length], M = mul(turn(...A, (t * t * 7.5 + t * 2.2)), mul(rx(0.52), mul(ry(-0.42), FACE_TO[v]))), S = 30, O = [W / 2, H / 2 - 2], p2 = (q) => [O[0] + q[0] * S, O[1] + q[1] * S];
  const gold = star === '1', base = gold ? [246, 206, 112] : [240, 230, 208], deep = gold ? [150, 92, 22] : [142, 118, 86];
  // 바닥 그림자
  const g0 = c.createRadialGradient(0, 0, 4, 0, 0, 44); g0.addColorStop(0, `rgba(0,0,0,${0.55 - t * 0.3})`); g0.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.translate(W / 2 + 3, H - 17 + t * 4); c.scale(1.05, 0.3); c.fillStyle = g0; c.beginPath(); c.arc(0, 0, 44, 0, TAU); c.fill(); c.restore();
  // 둥근 모서리: 겉 테두리를 굵고 둥근 붓으로 먼저
  const V = [[-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]].map((q) => ap(M, q.map((x) => x * 0.8))).map(p2).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (L) => { const s = []; for (const q of L) { while (s.length > 1 && cr(s.at(-2), s.at(-1), q) <= 0) s.pop(); s.push(q); } return s.slice(0, -1); }, hull = [...half(V), ...half([...V].reverse())];
  c.beginPath(); hull.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); const eg = c.createLinearGradient(20, 16, W - 20, H - 16); eg.addColorStop(0, rgb(mix(base, [255, 255, 255], 0.75))); eg.addColorStop(0.5, rgb(mix(base, deep, 0.3))); eg.addColorStop(1, rgb(mix(base, deep, 0.9)));
  c.lineWidth = S * 0.42; c.strokeStyle = eg; c.stroke(); c.fillStyle = eg; c.fill();
  for (const [n, u, w, num] of SIDES) {
    const N = ap(M, n); if (N[2] <= 0.02) continue; const U = ap(M, u), Q = ap(M, w), at = p2(N.map((x) => x * 0.985)), l = Math.max(0, N[0] * LIT[0] + N[1] * LIT[1] + N[2] * LIT[2]), b = 0.42 + 0.62 * l;
    c.save(); c.transform(U[0] * S, U[1] * S, Q[0] * S, Q[1] * S, at[0], at[1]); const g = c.createLinearGradient(-1, -1, 1, 1); g.addColorStop(0, rgb(mix(deep, mix(base, [255, 255, 255], 0.4), Math.min(1, b * 1.12)))); g.addColorStop(1, rgb(mix(deep, base, Math.min(1, b * 0.92)))); c.fillStyle = g; c.beginPath(); c.roundRect(-0.9, -0.9, 1.8, 1.8, 0.3); c.fill();
    for (const [x, y] of PIPS[num]) {
      const X = x * 0.47, Y = y * (num === 6 ? 0.52 : 0.47), r = num === 1 ? 0.3 : 0.17, red = num === 1 || num === 4, pc = red ? [172, 34, 24] : [38, 26, 24];
      c.fillStyle = rgb(mix(deep, [255, 255, 255], 0.55), 0.75); c.beginPath(); c.arc(X + 0.035, Y + 0.045, r, 0, TAU); c.fill(); const pg = c.createRadialGradient(X + r * 0.3, Y + r * 0.4, r * 0.1, X, Y, r); pg.addColorStop(0, rgb(mix(pc, [255, 255, 255], 0.16 * b))); pg.addColorStop(0.75, rgb(pc.map((q) => q * 0.92))); pg.addColorStop(1, rgb(pc.map((q) => q * 0.6))); c.fillStyle = pg; c.beginPath(); c.arc(X, Y, r, 0, TAU); c.fill();
    }
    c.restore();
  }
  // 윗면의 물기
  c.globalCompositeOperation = 'source-atop'; const sh = c.createRadialGradient(W * 0.36, H * 0.26, 2, W * 0.36, H * 0.26, 40); sh.addColorStop(0, 'rgba(255,255,255,.34)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sh; c.fillRect(0, 0, W, H * 0.8);
});

// ── 보물 상자 ── 옻칠한 나무에 금띠. o = 뚜껑이 열린 정도(0~6), glow = 새어 나오는 빛(1 흰 빛 · 2 푸른 빛 · 3 금빛)
export const CHEST_N = 6, GLOW = { 0: [255, 236, 190], 1: [255, 236, 190], 2: [120, 190, 255], 3: [200, 156, 255], 4: [255, 128, 92] }; // 2 파랑 · 3 보라 · 4 빨강 (능력치 빛깔과 같은 차례)
addArt('chest', 420, 380, (c, W, H, o = '0', glow = '0') => {
  const open = (+o / CHEST_N) * 1.95, P0 = rx(-0.46), K = 116, OX = W / 2, OY = 232, pt = (q) => { const r = ap(P0, q), d = 5.4 / (5.4 - r[2]); return [OX + r[0] * K * d, OY + r[1] * K * d, r[2]]; };
  const a = 1.18, b = 0.72, h = 0.78, R = b, quads = [], L = [-0.36, -0.3, 0.88], add = (P, col, o2 = {}) => quads.push({ P, col, ...o2 });
  const wood = [116, 42, 30], woodD = [74, 24, 20], gold = [226, 172, 66];
  // 몸통 (y는 아래가 +, z는 보는 쪽이 +)
  const box = (x0, x1, y0, y1, z0, z1, col, o2) => { add([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], col, { n: [0, 0, 1], ...o2 }); add([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], col, { n: [1, 0, 0], ...o2 }); add([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], col, { n: [-1, 0, 0], ...o2 }); if (o2?.top) add([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], col, { n: [0, -1, 0], ...o2 }); };
  const G = GLOW[+glow] || GLOW[0], lift = +glow ? 1 : 0.35;
  // 안쪽 (열렸을 때): 안벽과 빛
  if (+o) { add([[-a, 0, -b], [a, 0, -b], [a, h, -b], [-a, h, -b]], woodD, { n: [0, 0, 1], bias: -3, inn: 1 }); add([[-a, 0.1, -b], [a, 0.1, -b], [a, 0.1, b], [-a, 0.1, b]], [120, 66, 20], { n: [0, -1, 0], bias: -2.5, coins: 1 }); }
  for (let i = 0; i < 4; i++) add([[-a, (i * h) / 4, b], [a, (i * h) / 4, b], [a, ((i + 1) * h) / 4, b], [-a, ((i + 1) * h) / 4, b]], mix(wood, woodD, i * 0.16 + (i % 2) * 0.1), { n: [0, 0, 1], grain: i + 1 });
  add([[a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]], woodD, { n: [1, 0, 0] }); add([[-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]], woodD, { n: [-1, 0, 0] });
  for (const x of [-0.98, 0, 0.98]) box(x - 0.13, x + 0.13, 0, h, -b, b + 0.03, gold, { bias: 0.5, rivet: x ? [[x, 0.14, b + 0.04], [x, h - 0.14, b + 0.04]] : null });
  box(-a - 0.04, a + 0.04, h - 0.12, h + 0.02, -b, b + 0.05, gold, { bias: 0.6 }); box(-a - 0.03, a + 0.03, -0.005, 0.11, -b, b + 0.045, gold, { bias: 0.6, top: 0 });
  // 뚜껑: 뒤쪽 모서리를 축으로 젖혀짐
  const piv = (q) => { const y = q[1], z = q[2] + b, cs = Math.cos(open), sn = Math.sin(open); return [q[0], y * cs - z * sn, y * sn + z * cs - b]; }, nn = (q) => { const cs = Math.cos(open), sn = Math.sin(open); return [q[0], q[1] * cs - q[2] * sn, q[1] * sn + q[2] * cs]; };
  const N = 9, arc = (i, r) => { const t = (i / N) * Math.PI; return [-Math.sin(t) * r * 0.8, Math.cos(t) * r]; };
  for (let i = 0; i < N; i++) {
    const strip = (x0, x1, r, col, o2 = {}) => { const [y0, z0] = arc(i, r), [y1, z1] = arc(i + 1, r), t = ((i + 0.5) / N) * Math.PI; add([[x0, y1, z1], [x1, y1, z1], [x1, y0, z0], [x0, y0, z0]].map(piv), col, { n: nn([0, -Math.sin(t), Math.cos(t)]), ...o2 }); };
    strip(-a, a, R, mix(wood, woodD, (i % 2) * 0.22), { grain: i + 6 }); for (const x of [-0.98, 0, 0.98]) strip(x - 0.13, x + 0.13, R + 0.035, gold, { bias: 0.35 }); for (const x of [-a - 0.03, a - 0.07]) strip(x, x + 0.1, R + 0.045, gold, { bias: 0.4 });
    if (+o) { const [y0, z0] = arc(i, R - 0.06), [y1, z1] = arc(i + 1, R - 0.06), t = ((i + 0.5) / N) * Math.PI; add([[-a, y0, z0], [a, y0, z0], [a, y1, z1], [-a, y1, z1]].map(piv), mix(woodD, G, 0.25 * lift), { n: nn([0, Math.sin(t), -Math.cos(t)]), bias: -0.3 }); }
  }
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const [y0, z0] = arc(i, R), [y1, z1] = arc(i + 1, R), P = [[s * a, 0, 0], [s * a, y0, z0], [s * a, y1, z1], [s * a, 0, 0]]; add(P.map(piv), woodD, { n: nn([s, 0, 0]) }); }
  if (!+o) { box(-0.2, 0.2, -0.16, 0.24, b, b + 0.1, gold, { bias: 1.2, top: 1 }); add([[-0.045, 0.0, b + 0.11], [0.045, 0.0, b + 0.11], [0.06, 0.15, b + 0.11], [-0.06, 0.15, b + 0.11]], [40, 20, 12], { n: [0, 0, 1], bias: 1.6 }); }
  // 바닥 그림자와 빛 번짐
  const g0 = c.createRadialGradient(0, 0, 10, 0, 0, 200); g0.addColorStop(0, 'rgba(0,0,0,.7)'); g0.addColorStop(0.6, 'rgba(0,0,0,.4)'); g0.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.translate(W / 2, H - 40); c.scale(1, 0.18); c.fillStyle = g0; c.fillRect(-200, -200, 400, 400); c.restore();
  const Q = quads.map((q) => { const p = q.P.map(pt), nr = ap(P0, q.n), see = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]); return { ...q, p, nr, see, z: p.reduce((s, v) => s + v[2], 0) / 4 + (q.bias || 0) }; }).filter((q) => q.nr[2] > 0.02).sort((x, y) => x.z - y.z);
  for (const q of Q) {
    const l = Math.max(0, q.nr[0] * L[0] + q.nr[1] * L[1] + q.nr[2] * L[2]), shine = q.col === gold ? Math.max(0, l - 0.62) * 1.7 : Math.max(0, l - 0.75) * 0.7, col = mix(q.col.map((v) => v * (0.36 + 0.86 * l)), [255, 248, 220], shine);
    c.beginPath(); q.p.forEach((v, i) => (i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1]))); c.closePath(); c.fillStyle = rgb(col); c.fill(); c.strokeStyle = q.col === gold ? rgb(mix(col, [70, 36, 8], 0.55)) : rgb(col); c.lineWidth = q.col === gold ? 1.1 : 0.8; c.stroke();
    if (q.grain) { c.save(); c.clip(); c.strokeStyle = 'rgba(30,8,4,.5)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(q.p[3][0], q.p[3][1]); c.lineTo(q.p[2][0], q.p[2][1]); c.stroke(); c.lineWidth = 0.8; c.strokeStyle = 'rgba(255,190,140,.13)'; for (let i = 0; i < 5; i++) { const t = (((q.grain * 37 + i * 53) % 97) / 97), s = ((q.grain * 61 + i * 29) % 83) / 83, y = q.p[0][1] + (q.p[3][1] - q.p[0][1]) * t, x = q.p[0][0] + (q.p[1][0] - q.p[0][0]) * s; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 34, y + 2, x + 76, y); c.stroke(); } c.restore(); }
    // 속에 쌓인 금화: 뒤에서 앞으로 겹쳐 놓음
    if (q.coins) { let s = 17; const r = () => ((s = (s * 48271) % 2147483647) / 2147483647); for (let k = 0; k < 96; k++) { const z = -b + 0.08 + ((k + r()) / 96) * (b * 2 - 0.16), x = (r() * 2 - 1) * (a - 0.13), hump = 0.17 * (1 - (x / a) ** 2) * (1 - (z / b) ** 2) + 0.02, [X, Y] = pt([x, 0.1 - hump * (0.7 + r() * 0.8), z]), w = 11 + r() * 3, cg = c.createLinearGradient(X - w, Y - 5, X + w, Y + 6); cg.addColorStop(0, '#fff0b4'); cg.addColorStop(0.5, '#e6ad3c'); cg.addColorStop(1, '#8c5514'); c.fillStyle = '#6b3d0c'; c.beginPath(); c.ellipse(X, Y + 2.4, w, w * 0.46, 0, 0, TAU); c.fill(); c.fillStyle = cg; c.beginPath(); c.ellipse(X, Y, w, w * 0.46, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(110,62,10,.65)'; c.lineWidth = 0.9; c.beginPath(); c.ellipse(X, Y, w * 0.68, w * 0.3, 0, 0, TAU); c.stroke(); } }
    for (const v of q.rivet && q.n[2] === 1 ? q.rivet : []) { const [x, y] = pt(v), g = c.createRadialGradient(x - 2, y - 2, 0.5, x, y, 6); g.addColorStop(0, '#fff3c4'); g.addColorStop(0.5, '#d9a43e'); g.addColorStop(1, '#6d430f'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 5.4, 0, TAU); c.fill(); }
  }
  if (+o) { const y = pt([0, 0, 0])[1], g = c.createRadialGradient(OX, y, 6, OX, y, 190); g.addColorStop(0, rgb(mix(G, [255, 255, 255], 0.5), 0.6 * lift)); g.addColorStop(0.35, rgb(G, 0.34 * lift)); g.addColorStop(1, rgb(G, 0)); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.moveTo(OX - 128, y + 14); c.lineTo(OX - 205, 0); c.lineTo(OX + 205, 0); c.lineTo(OX + 128, y + 14); c.closePath(); c.fill(); }
});

// ── 빛살 ── 가운데서 퍼지는 빛 (돌리고 깜박이는 것은 스타일이)
addArt('rays', 640, 640, (c, W, H, k = '3') => {
  const G = GLOW[+k] || GLOW[1], R = W / 2; c.translate(R, R); c.globalCompositeOperation = 'lighter'; const N = 18;
  for (let i = 0; i < N; i++) { const a = (i / N) * TAU, w = (i % 3 === 0 ? 0.13 : i % 3 === 1 ? 0.075 : 0.045), len = R * (i % 3 === 0 ? 1 : i % 2 ? 0.86 : 0.72), g = c.createRadialGradient(0, 0, 20, 0, 0, len); g.addColorStop(0, rgb(mix(G, [255, 255, 255], 0.5), 0.7)); g.addColorStop(0.45, rgb(G, 0.28)); g.addColorStop(1, rgb(G, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - w) * len, Math.sin(a - w) * len); c.lineTo(Math.cos(a + w) * len, Math.sin(a + w) * len); c.closePath(); c.fill(); }
  const g = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.62); g.addColorStop(0, rgb(mix(G, [255, 255, 255], 0.7), 0.85)); g.addColorStop(0.3, rgb(G, 0.42)); g.addColorStop(1, rgb(G, 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 0.62, 0, TAU); c.fill();
});
// 반짝이는 별 하나
addArt('spark', 72, 72, (c, W, H, k = '1') => {
  const G = GLOW[+k] || GLOW[1], R = W / 2; c.translate(R, R); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.6); g.addColorStop(0, rgb(mix(G, [255, 255, 255], 0.7), 0.9)); g.addColorStop(1, rgb(G, 0)); c.fillStyle = g; c.fillRect(-R, -R, W, H);
  c.fillStyle = rgb(mix(G, [255, 255, 255], 0.8)); for (const [L, w] of [[R * 0.96, 2.6], [R * 0.5, 2]]) { c.beginPath(); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + (L < R * 0.9 ? Math.PI / 4 : 0), b = a + Math.PI / 4; c.lineTo(Math.cos(a) * L, Math.sin(a) * L); c.lineTo(Math.cos(b) * w, Math.sin(b) * w); } c.closePath(); c.fill(); }
});
// ── 카드 뒷면 ── 검은 옻칠에 금 무늬. k: 속에 든 것이 얼마나 귀한가(테두리 빛)
addArt('back', 240, 454, (c, W, H, k = '0') => {
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#5a1f1a'); g.addColorStop(0.5, '#36100f'); g.addColorStop(1, '#220a0b'); c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, W, H, 18); c.fill(); c.save(); c.clip();
  c.strokeStyle = 'rgba(226,172,66,.16)'; c.lineWidth = 2; for (let y = -10; y < H + 30; y += 26) for (let x = ((y / 26) & 1) * 22 - 22; x < W + 30; x += 44) for (const r of [22, 15, 8]) { c.beginPath(); c.arc(x, y + 14, r, Math.PI, TAU); c.stroke(); } // 물결 비늘
  c.restore(); const gg = c.createLinearGradient(0, 0, W, H); gg.addColorStop(0, '#ffe9ad'); gg.addColorStop(0.4, '#c58c34'); gg.addColorStop(0.6, '#f4cf7c'); gg.addColorStop(1, '#8a5a1c'); c.strokeStyle = gg; c.lineWidth = 7; c.beginPath(); c.roundRect(9, 9, W - 18, H - 18, 12); c.stroke(); c.lineWidth = 2; c.beginPath(); c.roundRect(19, 19, W - 38, H - 38, 7); c.stroke();
  for (const [x, y, sx, sy] of [[19, 19, 1, 1], [W - 19, 19, -1, 1], [19, H - 19, 1, -1], [W - 19, H - 19, -1, -1]]) { c.save(); c.translate(x, y); c.scale(sx, sy); c.lineWidth = 3; c.beginPath(); c.moveTo(4, 34); c.lineTo(4, 4); c.lineTo(34, 4); c.moveTo(12, 24); c.lineTo(12, 12); c.lineTo(24, 12); c.stroke(); c.restore(); }
  c.translate(W / 2, H / 2); const G = GLOW[+k] || GLOW[0]; if (+k > 1) { const q = c.createRadialGradient(0, 0, 10, 0, 0, 110); q.addColorStop(0, rgb(G, 0.6)); q.addColorStop(1, rgb(G, 0)); c.fillStyle = q; c.fillRect(-W / 2, -H / 2, W, H); }
  c.fillStyle = '#2a0c0c'; c.beginPath(); c.arc(0, 0, 58, 0, TAU); c.fill(); c.lineWidth = 5; c.strokeStyle = gg; c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 47, 0, TAU); c.stroke();
  // 가운데: 엇갈린 창 둘과 별
  c.strokeStyle = gg; c.lineWidth = 5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-25 * s, 27); c.lineTo(23 * s, -23); c.stroke(); c.save(); c.translate(25 * s, -26); c.rotate(s * Math.PI / 4); c.fillStyle = '#ffe3a0'; c.beginPath(); c.moveTo(0, -17); c.lineTo(6, 0); c.lineTo(0, 6); c.lineTo(-6, 0); c.closePath(); c.fill(); c.restore(); }
});
// 꽝: 빈 땅에 뒹구는 마른 잎
addArt('blank', 240, 190, (c, W, H) => {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3b3a3c'); g.addColorStop(1, '#232224'); c.fillStyle = g; c.fillRect(0, 0, W, H); const q = c.createRadialGradient(W / 2, H * 0.72, 8, W / 2, H * 0.72, 130); q.addColorStop(0, 'rgba(150,140,126,.34)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(0, 0, W, H);
  const leaf = (x, y, r, a, col) => { c.save(); c.translate(x, y); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(3, 9, r * 0.9, r * 0.22, 0, 0, TAU); c.fill(); c.rotate(a); const lg = c.createLinearGradient(-r, 0, r, 0); lg.addColorStop(0, col[0]); lg.addColorStop(1, col[1]); c.fillStyle = lg; c.beginPath(); c.moveTo(-r, 0); c.bezierCurveTo(-r * 0.4, -r * 0.62, r * 0.5, -r * 0.5, r, 0); c.bezierCurveTo(r * 0.4, r * 0.34, -r * 0.4, r * 0.5, -r, 0); c.fill(); c.strokeStyle = 'rgba(30,20,12,.55)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-r * 1.25, 3); c.lineTo(r * 0.92, 0); for (let i = -2; i < 3; i++) { c.moveTo(i * r * 0.28, 1); c.lineTo(i * r * 0.28 + r * 0.22, -r * 0.24); c.moveTo(i * r * 0.28, 1); c.lineTo(i * r * 0.28 + r * 0.22, r * 0.2); } c.stroke(); c.restore(); };
  leaf(W * 0.38, H * 0.6, 40, -0.5, ['#7c5a34', '#b08850']); leaf(W * 0.67, H * 0.7, 30, 0.35, ['#5e4a34', '#8d7350']); leaf(W * 0.56, H * 0.36, 22, 0.9, ['#8a5a30', '#a77a44']);
});
// 아직 못 얻은 장수: 투구 쓴 그림자 (k: 가장 높은 능력의 빛깔)
addArt('shade', 132, 132, (c, W, H, k = '0') => {
  const g = c.createRadialGradient(W / 2, H * 0.42, 6, W / 2, H / 2, W * 0.7); g.addColorStop(0, '#2c2621'); g.addColorStop(1, '#14110e'); c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, W, H, 14); c.fill(); c.save(); c.clip();
  c.fillStyle = '#0b0907'; c.beginPath(); c.moveTo(8, H + 4); c.quadraticCurveTo(14, H * 0.76, W * 0.36, H * 0.71); c.lineTo(W * 0.64, H * 0.71); c.quadraticCurveTo(W - 14, H * 0.76, W - 8, H + 4); c.fill();
  c.beginPath(); c.ellipse(W / 2, H * 0.47, W * 0.185, H * 0.225, 0, 0, TAU); c.fill(); c.fillRect(W * 0.42, H * 0.6, W * 0.16, H * 0.14);
  c.beginPath(); c.moveTo(W * 0.27, H * 0.46); c.quadraticCurveTo(W * 0.29, H * 0.2, W / 2, H * 0.17); c.quadraticCurveTo(W * 0.71, H * 0.2, W * 0.73, H * 0.46); c.quadraticCurveTo(W / 2, H * 0.36, W * 0.27, H * 0.46); c.fill(); c.beginPath(); c.moveTo(W * 0.475, H * 0.2); c.lineTo(W / 2, H * 0.05); c.lineTo(W * 0.525, H * 0.2); c.fill();
  c.restore(); c.strokeStyle = ['#4a4238', '#6b604f', '#41617f', '#69558a', '#8a4438'][+k] || '#4a4238'; c.lineWidth = 5; c.beginPath(); c.roundRect(2.5, 2.5, W - 5, H - 5, 12); c.stroke();
});

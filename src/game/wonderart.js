// ───────── 기연 그림: 한 칸에 서 있는 세계유산·유명 건축물 ─────────
// 성과 같은 붓(boxart.js)으로 그림. 지도에는 작게, 찾았을 때 뜨는 카드와 유람첩에는 크게 — 같은 그림을 크기만 달리해 씀
// 좌표: x 오른쪽 · y 앞쪽 · z 위 (모두 비스듬히 돌려 세움). 앞(+y)과 오른쪽(+x) 벽이 보임
import { U, OY, STONE, TILE, PLAIN, SOIL, SN, P, rot, face, box, roof, shadows, play, ngon, square, slab, band, turn, cyl, cone, dome, gable, panes, arch, snowed, zoomed } from './boxart.js';

// g 붓 · F 멀리서 볼 때(잔 것은 빼고 굵게) · Q 뒤에서 앞으로 그릴 것들
let g, F, Q;
const PI = Math.PI, DARK = [40, 30, 26], GOLD = [230, 178, 60], WHITE = [240, 235, 224], WATER = [74, 128, 152], GRASS = [136, 156, 88], SAND = [224, 198, 146];
const B = (x, y, z, a, b, h, c, m = PLAIN, br = 5, tp = 0, an = 0, top = null) => box(g, x, y, z, a, b, h, c, m, br, top, tp, an), S = (x, y, z, a, b, h, c, br = 5, tp = 0, an = 0, top = null) => box(g, x, y, z, a, b, h, c, STONE, br, top, tp, an);
const put = (x, y, f, bias = 0) => Q.push([x, y, f, bias]), far = (a, b) => (F ? b : a), tone = (c, k) => c.map((v) => Math.min(255, v * k)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const go = () => { play(Q); Q = []; }, C8 = (x, y, z, r, h, c, r1 = r, top = null, n = 9) => cyl(g, x, y, z, r, h, c, PLAIN, r1, top, n), four = (A, f, D = A) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j]) => f(i * A, j * D, i, j));
const rnd = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
// 둘레가 흐려지는 땅 (지도의 땅과 이어지게). 그림자를 먼저 그리고 그 밑에 깖
const soil = (rx, ry, c, sd = 0, al = 0.96, dy = 0) => {
  const n = 40, col = SN ? mix(c, [236, 241, 249], SN) : c, w = (i) => { const a = (i / n) * PI * 2; return 1 + 0.07 * Math.sin(a * 3 + sd) + 0.05 * Math.sin(a * 5 + sd * 2.3) + 0.03 * Math.sin(a * 9 + sd * 4); };
  const at = (i, k) => { const a = (i / n) * PI * 2, q = w(i % n) * k; return [U / 2 + Math.cos(a) * rx * q, OY + dy + Math.sin(a) * ry * q]; }, V = (p, a) => g.v(p[0], p[1], 0, 0, [...col, a], 1, 20, p[0] / 6 + sd, p[1] / 4.4);
  g.room(n * 9, 1); for (let i = 0; i < n; i++) { const o = [U / 2, OY + dy], a0 = at(i, 0.74), a1 = at(i + 1, 0.74), b0 = at(i, 1), b1 = at(i + 1, 1); V(o, al); V(a0, al); V(a1, al); V(a0, al); V(b0, 0); V(b1, 0); V(a0, al); V(b1, 0); V(a1, al); }
};
let PAD = []; const pad = (...a) => { PAD.push(a); }, cast = (list, al) => { shadows(g, list, al); for (const p of PAD) g.below(() => soil(...p)); PAD = []; };
const dim = (list, al = 0.3) => shadows(g, list, al, true); // 칠해 둔 바닥 위에 드리운 그늘
// 서 있는 벽(제 ang 방향으로 누운)의 문·창·아치. (x, y)는 벽 겉면의 가운데, 보는 사람 쪽을 볼 때만
const hole = (x, y, z, w, h, ang, c, pt = 1) => {
  const ca = Math.cos(ang), sa = Math.sin(ang), q = (pt ? [[-1, 0], [1, 0], [1, 0.62], [0.74, 0.86], [0, 1], [-0.74, 0.86], [-1, 0.62]] : [[-1, 0], [1, 0], [1, 1], [-1, 1]]).map(([i, k]) => P([...rot(x + i * w * ca, y + i * w * sa), z + k * h]));
  g.fillStyle = `rgb(${c.map(Math.round)})`; g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill();
};
// 앞벽(+y)에 붙는 네모 판
const pane = (x0, x1, z0, z1, y, c, ao = null) => face(g, [[x1, z0], [x0, z0], [x0, z1], [x1, z1]].map(([x, z]) => [...rot(x, y), z]), c, PLAIN, null, ao);
// 박공(세모) 판
const tri = (x, w, z, h, y, c) => face(g, [[x + w, z], [x - w, z], [x, z + h], [x, z + h]].map(([X, Z]) => [...rot(X, y), Z]), c);
// ── 나무와 사람 ──
const bush = (x, y, r, c = [94, 128, 66], z = 0) => { B(x, y, z, 0.7, 0.7, r, [96, 72, 48]); turn(g, x, y, z + r * 0.6, [[0.3, 0], [0.82, 0.25], [1, 0.75], [0.82, 1.3], [0.4, 1.62], [0, 1.7]].map(([a, b]) => [a * r, b * r]), c, far(9, 6)); };
const cypress = (x, y, h, z = 0, c = [58, 92, 60]) => turn(g, x, y, z, [[0.4, 0], [h * 0.17, h * 0.2], [h * 0.14, h * 0.55], [0.01, h]], c, far(8, 6));
const pine = (x, y, h, c = [62, 96, 66]) => { B(x, y, 0, 0.8, 0.8, h * 0.4, [104, 76, 50]); for (const [k, s] of [[0.22, 1], [0.44, 0.78], [0.66, 0.52]]) turn(g, x, y, h * k, [[h * 0.3 * s, 0], [h * 0.2 * s, h * 0.12], [0.01, h * 0.34]], tone(c, 0.9 + k * 0.3), far(9, 6)); };
const palm = (x, y, h, z = 0) => { B(x, y, z, 0.75, 0.75, h, [142, 112, 74], PLAIN, 5, 0.3); const n = far(9, 6); for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, q = (r, w, k) => [...rot(x + Math.cos(a) * r - Math.sin(a) * w, y + Math.sin(a) * r + Math.cos(a) * w), z + h + k], c = tone([86, 134, 62], 0.84 + (i % 3) * 0.14); face(g, [q(0, -0.3, 1), q(0, 0.3, 1), q(h * 0.34, 1.4, 0.8), q(h * 0.34, -1.4, 0.8)], c, PLAIN, null, null, true); face(g, [q(h * 0.34, -1.4, 0.8), q(h * 0.34, 1.4, 0.8), q(h * 0.6, 0.2, -h * 0.17), q(h * 0.6, -0.2, -h * 0.17)], tone(c, 0.9), PLAIN, null, null, true); } };
const man = (x, y, c, z = 0, k = 1) => { B(x, y, z, 0.7 * k, 0.55 * k, 2.6 * k, c, PLAIN, 5, 0.15 * k); B(x, y, z + 2.6 * k, 0.42 * k, 0.42 * k, 0.95 * k, [196, 150, 112]); };
// 바위산: 둘레가 들쭉날쭉하고 면마다 빛깔이 조금씩 다름. cols = [아래쪽, 위쪽] 빛깔
const PEAK = [[1, 0], [0.84, 0.13], [0.69, 0.32], [0.54, 0.52], [0.39, 0.72], [0.24, 0.88], [0.1, 0.97], [0.01, 1]], KNOLL = [[1, 0], [0.92, 0.16], [0.76, 0.42], [0.55, 0.68], [0.33, 0.87], [0.14, 0.97], [0.01, 1]];
const crag = (x, y, r, h, sd, cols, prof = PEAK, jag = 0.3, ry = 1) => {
  const n = far(15, 9), m = prof.length - 1, [X, Y] = rot(x, y), at = (i, k) => { const u = i % n, a = (u / n) * PI * 2 + sd, q = prof[k][0] * r * (1 + (rnd(u, k + sd * 7) - 0.5) * jag * (k === m ? 0 : 1)); return [X + Math.cos(a) * q, Y + Math.sin(a) * q * ry, prof[k][1] * h * (1 + (k && k < m ? (rnd(u, k * 3 + sd) - 0.5) * 0.1 : 0))]; };
  for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) face(g, [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], tone(mix(cols[0], cols[1], Math.max(0, Math.min(1, (k / m) * 1.1 + (rnd(i, k * 5 + sd) - 0.5) * 0.7))), 0.9 + rnd(i, k + sd) * 0.2), SOIL);
};
// 깎아지른 절벽: 높이가 저마다 다른 바위 기둥들을 붙여 세우고 켜켜이 띠를 넣음
const cliff = (x, y, a, b, h, sd, c, n = 6) => { for (let i = 0; i < n; i++) { const w = a / n, X = x - a + w * (2 * i + 1), hh = h * (0.84 + rnd(i, sd) * 0.16), d = b * (0.82 + rnd(i, sd + 1) * 0.18), m = far(5, 3); put(X, y, () => { for (let k = 0; k < m; k++) B(X, y - (k / m) * 1.6 + (rnd(i, sd + 4) - 0.5) * 2, (k * hh) / m, w * (1.12 - k * 0.012), d * (1 - k * 0.035), hh / m + 0.05, tone(c, 0.8 + rnd(k, sd * 3) * 0.2 + (rnd(i, k + sd) - 0.5) * 0.1), SOIL, 5, 0.25); }, -3); } };
const mound = (x, y, r, h, c, n = 18) => turn(g, x, y, 0, [[1, 0], [0.93, 0.2], [0.76, 0.52], [0.5, 0.82], [0.24, 0.96], [0, 1]].map(([a, b]) => [a * r, b * h]), c, n);
// 원뿔 지붕·탑 봉오리
const bud = (x, y, z, r, c, tip = null) => { const n = far(r > 7 ? 7 : 6, 4), pf = (u) => Math.cos(u * 1.36) ** 0.8, h = (r * 2.6) / n, L = []; for (let i = 0; i < n; i++) { const a = r * pf(i / n), b = r * pf((i + 0.86) / n); L.push([a * 1.1, i * h], [a * 1.1, (i + 0.26) * h], [a * 0.94, (i + 0.32) * h], [b * 0.96, (i + 0.96) * h]); } L.push([0.01, n * h]); turn(g, x, y, z, L, c, r > 7 ? 14 : 11); cone(g, x, y, z + n * h - 0.6, r * 0.15, r * 0.55, tip || tone(c, 0.9), PLAIN, 6); };
// 두 빛깔이 감기는 양파 지붕: tw = 한 층마다 옆으로 밀리는 칸 (0이면 세로줄)
const ONION = [[0.6, 0], [0.9, 0.14], [1, 0.36], [0.94, 0.58], [0.74, 0.8], [0.46, 1], [0.2, 1.2], [0.07, 1.42], [0.01, 1.62]];
const swirl = (x, y, z, r, cols, tw = 1, n = 16, k = 1) => {
  const [X, Y] = rot(x, y), m = ONION.length - 1; for (let q = 0; q < m; q++) for (let i = 0; i < n; i++) { const p = (j, L) => { const a = (j / n) * PI * 2; return [X + Math.cos(a) * L[0] * r, Y + Math.sin(a) * L[0] * r, z + L[1] * r * k]; }; face(g, [p(i, ONION[q]), p(i + 1, ONION[q]), p(i + 1, ONION[q + 1]), p(i, ONION[q + 1])], cols[(i + q * tw) % cols.length]); }
  B(x, y, z + r * 1.5 * k, 0.32, 0.32, r * 0.7, GOLD); if (!F) B(x, y, z + r * 1.5 * k + r * 0.42, r * 0.2, 0.3, 0.5, GOLD);
};
const step = (x, y, z, a, b, h, n, c, k, top = 1.05) => { for (let i = 0; i < n; i++) { const s = 1 - (i / n) * k; S(x, y, z + (i * h) / n, a * s, b * s, h / n, i % 2 ? tone(c, 0.95) : c, 5, 0.5, 0, tone(c, top)); } };
// 앞(+y)으로 내려오는 계단: 폭 w, 꼭대기 (y1, z1) → 바닥 (y0, 0)
const stair = (x, w, y0, y1, z0, z1, c, n = 14) => { n = far(n, 7); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, q = (X, t) => [...rot(X, y0 + (y1 - y0) * t), z0 + (z1 - z0) * t]; face(g, [q(x + w, a), q(x - w, a), q(x - w, b), q(x + w, b)], tone(c, i % 2 ? 0.86 : 1.08)); } };
const stairX = (y, w, x0, x1, z0, z1, c, n = 14) => { n = far(n, 7); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, q = (Y, t) => [...rot(x0 + (x1 - x0) * t, Y), z0 + (z1 - z0) * t]; face(g, [q(y - w, a), q(y + w, a), q(y + w, b), q(y - w, b)], tone(c, i % 2 ? 0.8 : 1)); } };
const oval = (rx, ry, n = 28, x = 0, y = 0) => ngon(x, y, rx, n, 0, ry);

const ART = {
  // 기자의 피라미드: 셋과 스핑크스
  pyramid() {
    pad(78, 47, SAND, 1); const c = [230, 200, 142]; cast([[square(36).map(([x, y]) => [x - 7, y - 10]), 40], [square(20).map(([x, y]) => [x + 39, y + 8]), 25]], 0.34);
    const pyr = (x, y, a, h, n, cap) => { n = far(n, 7); for (let i = 0; i < n; i++) { const s = 1 - i / n, top = cap && i / n >= 0.74; S(x, y, (i * h) / n, a * s, a * s, h / n, top ? [246, 236, 208] : tone(c, 0.95 + (i % 2) * 0.05 + rnd(i, a) * 0.05), 4.4, top ? a / n : (a / n) * 0.62); } };
    pyr(-7, -14, 36, 50, 18, 0); pyr(38, 9, 20, 28, 13, 1);
    // 스핑크스 (앞을 봄)
    const x = -21, y = 42, k = 1.5, s = [218, 184, 126], b = (dx, dy, z, a, d, h, q, tp = 0, m = PLAIN) => B(x + dx * k, y + dy * k, z * k, a * k, d * k, h * k, q, m, 5, tp * k); dim([[x, y - 4, 7, 16, 6]], 0.22); b(0, -5, 0, 4, 9, 5, s, 0.8, SOIL); b(0, -11, 0, 4.8, 4, 6, s, 1.4, SOIL); for (const i of [-1, 1]) b(i * 2.6, 7.4, 0, 1.1, 5, 1.8, tone(s, 1.06)); b(0, 3, 4.6, 3.7, 1.9, 5.2, tone(s, 0.84), 0.7); b(0, 3.9, 5.2, 2.4, 1.9, 5.2, tone(s, 1.12), 0.2);
    if (!F) { for (const i of [-1, 1]) hole(x + i * 1.6, y + 9, 13.4, 0.7, 1, 0, DARK, 0); hole(x, y + 9, 10.6, 1.3, 0.7, 0, [120, 84, 56], 0); for (const i of [-1, 1]) for (let j = 0; j < 4; j++) B(x + i * 4.7, y + 7, 7.6 + j * 1.9, 0.7, 0.4, 0.8, tone(s, 1.1)); }
    for (const [X, Y, h] of [[15, 47, 14], [21, 43, 18], [27, 48, 13]]) put(X, Y, () => palm(X, Y, h)); go();
  },
  // 스톤헨지: 둘러선 큰 돌과 안쪽의 삼석
  henge() {
    pad(74, 45, [142, 164, 90], 2); const c = [184, 180, 168], n = far(16, 12), R = 45, gone = new Set(F ? [2] : [1, 3, 11]), stand = (i) => !gone.has(i % n);
    const list = [], sp = (i) => [Math.cos((i / n) * PI * 2) * R, Math.sin((i / n) * PI * 2) * R]; for (let i = 0; i < n; i++) if (stand(i)) { const [x, y] = sp(i); list.push([x, y, 3, 3, 17]); } const T = [-2.72, -1.98, -1.22, -0.46, PI * 0.93]; for (const a of T) list.push([Math.cos(a) * 22, Math.sin(a) * 22, 6, 4, 25]); cast(list, 0.3);
    band(g, oval(38, 38, 24), oval(17, 17, 24), 0.15, [158, 172, 104], SOIL);
    const rock = (x, y, w, t, h, an, k) => B(x, y, 0, w, t, h, tone(c, 0.9 + rnd(k, 3) * 0.16), SOIL, 9, 0.55, an, tone([172, 172, 142], 1.04)), lin = (x, y, z, w, t, h, an, b) => put(x, y, () => B(x, y, z, w, t, h, tone(c, 1.06), SOIL, 9, 0.25, an, tone([190, 188, 162], 1.05)), b);
    for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, [x, y] = sp(i); if (!stand(i)) { put(x, y, () => B(x, y, 0, 7, 2.6, 3, tone(c, 0.92), SOIL, 9, 0.6, a + 0.7)); continue; } put(x, y, () => rock(x, y, 3.4, 2.4, 17, a + PI / 2, i)); if (stand(i + 1) && !(i / n > 0.22 && i / n < 0.44)) { const b = a + PI / n; lin(Math.cos(b) * R * 0.985, Math.sin(b) * R * 0.985, 17, (R * PI) / n + 1, 2.5, 3.6, b + PI / 2, 0.8); } }
    for (const [k, a] of T.entries()) { const x = Math.cos(a) * 22, y = Math.sin(a) * 22, tx = -Math.sin(a), ty = Math.cos(a), h = 23 + (k === 1 || k === 2 ? 4 : 0); for (const e of [-1, 1]) put(x + tx * e * 4.6, y + ty * e * 4.6, () => rock(x + tx * e * 4.6, y + ty * e * 4.6, 2.9, 2.7, h, a + PI / 2, k * 7 + e)); lin(x, y, h, 8.2, 3, 4.2, a + PI / 2, 1.6); }
    put(3, 10, () => B(3, 10, 0, 7, 2.5, 2.4, tone(c, 0.98), SOIL, 9, 0.4, 0.3)); go();
  },
  // 콜로세움: 네 층 바깥벽이 앞 오른쪽에서 무너져 안쪽이 보임
  colosseum() {
    pad(76, 47, [204, 190, 154], 3); const rx = 50, ry = 41, n = far(40, 24), c = [226, 204, 166], H = 8.4;
    cast([[oval(rx, ry, 26), 26]], 0.36); slab(g, oval(rx * 0.99, ry * 0.99, 30), 0, 0.3, [176, 156, 120]);
    slab(g, oval(23, 17, 26), 0.3, 0.3, [214, 184, 134]); if (!F) for (let i = -3; i <= 3; i++) { const w = 21 * Math.sqrt(Math.max(0, 1 - (i / 4.4) ** 2)); B(0, i * 4, 0.6, w, 0.7, 1.4, [168, 142, 104]); }
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry, an = Math.atan2(ry * Math.cos(a), -rx * Math.sin(a)), l = (Math.hypot(rx * Math.sin(a), ry * Math.cos(a)) * PI) / n + 0.35, phi = (((a + 0.62) / PI) * 180) % 360, nl = Math.hypot(ry * Math.cos(a), rx * Math.sin(a)), ox = (ry * Math.cos(a)) / nl, oy = (rx * Math.sin(a)) / nl;
      const st = phi > 104 && phi < 318 ? 4 : phi > 92 && phi < 330 ? 3 : 2; // 층수
      put(x, y, () => {
        for (let f = 0; f < st; f++) { const z = f * H, h = f === 3 ? H * 0.86 : H; B(x, y, z, l, 2.7, h, tone(c, 0.93 + rnd(i, f) * 0.09), STONE, 6, 0, an); B(x, y, z + h - 1, l, 3.2, 1, tone(c, 1.08), PLAIN, 5, 0, an); if (rot(ox, oy)[1] > 0.08) { const X = x + ox * 2.85, Y = y + oy * 2.85; if (f < 3) hole(X, Y, z + 0.9, l * 0.62, H * 0.72, an, [92, 64, 46]); else if (i % 2) hole(X, Y, z + 2.4, l * 0.26, 2.2, an, [96, 70, 52], 0); } }
        if (st === 2 && !F) B(x + ox * 0.6, y + oy * 0.6, 2 * H, l * 0.6, 1.6, 0.9 + rnd(i, 9) * 2.2, tone(c, 0.96), STONE, 4, 0, an);
      });
      for (const [k, z] of far([[0.88, 21], [0.77, 15.5], [0.66, 10.5], [0.56, 6]], [[0.84, 18], [0.64, 9]])) { const X = Math.cos(a) * rx * k, Y = Math.sin(a) * ry * k, zz = st === 2 ? Math.min(z, 13) * (0.86 + rnd(i, k * 10) * 0.14) : z; put(X, Y, () => B(X, Y, 0, l * k * 1.02, far(2.9, 4.6), zz, tone([198, 172, 134], 0.86 + rnd(i, k * 7) * 0.16), STONE, 5, 0, an, tone([212, 188, 150], 0.96))); }
    } go();
  },
  // 파르테논: 바위 언덕 위 기둥 둘러친 신전
  parthenon() {
    pad(74, 45, [172, 164, 112], 4); const c = [238, 226, 200], rock = [184, 168, 138], R = Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * PI * 2; return [Math.cos(a) * (43 + rnd(i) * 7), Math.sin(a) * (48 + rnd(i, 2) * 6)]; });
    cast([[R, 12]], 0.34); slab(g, R, 0, 6, tone(rock, 0.92), STONE, 9, 0.93, tone(rock, 1.04)); slab(g, R.map(([x, y]) => [x * 0.86, y * 0.88]), 6, 5, rock, STONE, 9, 0.95, [206, 192, 158]); dim([[0, -2, 24, 36, 24]], 0.2);
    for (let i = 0; i < 3; i++) B(0, -2, 11 + i * 1.3, 25 - i * 1.3, 38 - i * 1.3, 1.3, tone(c, 0.94 + i * 0.03)); const z = 14.9, h = 15.5, a = 20.6, b = 33.6; B(0, -2, z, 13.4, 25, h, tone(c, 0.84), STONE, 6); arch(g, 0, 23.2, z, 4, h * 0.82, DARK);
    const nx = far(8, 6), ny = far(13, 9), col = []; for (let i = 0; i < nx; i++) for (const s of [-1, 1]) col.push([((i / (nx - 1)) * 2 - 1) * a, s * b - 2]); for (let i = 1; i < ny - 1; i++) for (const s of [-1, 1]) col.push([s * a, ((i / (ny - 1)) * 2 - 1) * b - 2]);
    for (const [X, Y] of col) put(X, Y, () => { C8(X, Y, z, far(1.5, 1.9), h, c, far(1.18, 1.6), 0); if (!F) B(X, Y, z + h - 1, 1.75, 1.75, 1, tone(c, 1.03)); }); go();
    B(0, -2, z + h, a + 1.9, b + 1.9, 2.2, tone(c, 0.97)); if (!F) for (let i = 0; i < 15; i++) { B(((i / 14) * 2 - 1) * a, b - 0.05, z + h + 0.5, 0.42, 0.3, 1.5, tone(c, 0.72)); }
    B(0, -2, z + h + 2.2, a + 2.4, b + 2.4, 1.2, c); gable(g, 0, -2, z + h + 3.4, b + 2.6, a + 2.6, 10, [214, 190, 158], tone(c, 1.02), TILE, PI / 2); tri(0, a + 1.8, z + h + 3.5, 8.8, b + 0.6, tone(c, 0.9)); if (!F) for (const [X, H] of [[-10, 3], [-5.4, 5], [0, 6.6], [5.4, 5], [10, 3]]) B(X, b + 1, z + h + 3.6, 1, 0.5, H, tone(c, 1.06), PLAIN, 5, 0.3);
    for (const [X, Y] of [[-33, 34], [-37, 12]]) bush(X, Y, 4.2, [112, 132, 82], 6); if (!F) for (const [X, Y, r] of [[31, 32, 2], [34, 25, 1.7], [28, 38, 1.8]]) C8(X, Y, 11, r, 2.6, tone(c, 0.95));
  },
  // 앙코르와트: 해자와 다섯 봉오리 탑
  angkor() {
    pad(78, 48, [126, 146, 80], 5); const c = [192, 176, 146], W = [78, 132, 140]; band(g, square(54), square(43), 0.2, W); if (!F) band(g, square(54.6), square(53.4), 0.4, [168, 152, 122]);
     cast([[0, -4, 34, 34, 12], [0, -4, 18, 18, 46]], 0.34); slab(g, square(43), 0.1, 0.2, [150, 158, 98]); face(g, [[-4.4, 27], [4.4, 27], [4.4, 57], [-4.4, 57]].map((p) => [...rot(...p), 0.8]), [212, 198, 166]);
    const gal = (A, z, h, r) => { for (const [x, y, a, b, an] of [[0, -A, A, 2.6, 0], [-A, 0, A, 2.6, PI / 2], [A, 0, A, 2.6, PI / 2], [0, A, A, 2.6, 0]]) put(x, y - 4, () => { B(x, y - 4, z, a, b, h, tone(c, 0.96), STONE, 5, 0, an); gable(g, x, y - 4, z + h, a + 0.6, b + 1, 2.6, tone(c, 0.86), tone(c, 0.9), TILE, an); if (!F && (x === A || y === A)) for (let i = 0; i < 11; i++) { const u = ((i + 0.5) / 11) * 2 - 1; if (y === A) { if (Math.abs(u * A) > 4) hole(u * A, y - 4 + 2.7, z + 0.9, 1.1, h * 0.66, 0, DARK, 0); } else hole(x + 2.7, u * A - 4, z + 0.9, 1.1, h * 0.66, -PI / 2, DARK, 0); } }, x === A || y === A ? 9 : -9); four(A, (x, y) => put(x, y - 4, () => { B(x, y - 4, z, 3.6, 3.6, h + 2, c, STONE, 5); bud(x, y - 4, z + h + 2, r, tone(c, 1.02)); }, 4)); };
    gal(33, 0.3, 5, 3.4); go(); B(0, -4, 0.3, 23, 23, 6, c, STONE, 5, 1, 0, tone(c, 1.04)); gal(20, 6, 4, 3); go(); step(0, -4, 6, 15, 15, 12, 3, c, 0.36);
    stair(0, 3.4, 17, 9, 6, 18, tone(c, 1.05)); put(0, -4, () => { B(0, -4, 18, 5.6, 5.6, 7, c, STONE, 5); bud(0, -4, 25, 8, tone(c, 1.07)); }); four(10.4, (x, y) => put(x, y - 4, () => { B(x, y - 4, 17, 3.7, 3.7, 5, c, STONE, 5); bud(x, y - 4, 22, 5.6, tone(c, 1.02)); })); go();
    put(0, 29, () => { B(0, 29, 0.3, 5, 4, 7, c, STONE, 5); hole(0, 33.1, 0.4, 2, 5, 0, DARK); bud(0, 29, 7.3, 4, tone(c, 1.02)); }); for (const [x, y, h] of [[-17, 39, 12], [17, 39, 13], [-39, 18, 12], [39, 22, 12], [-38, -14, 11]]) put(x, y, () => palm(x, y, h)); go();
  },
  // 마추픽추: 깎아지른 봉우리 앞 계단밭과 돌집
  machu() {
    pad(77, 47, [112, 140, 78], 6); const gr = [124, 156, 78], st = [184, 176, 158], P1 = [[92, 124, 70], [138, 138, 116]]; cast([[-8, -28, 24, 16, 66], [0, 10, 46, 28, 20]], 0.32);
    crag(-40, -20, 27, 44, 2, P1); crag(30, -38, 28, 48, 3, P1); crag(-5, -36, 33, 78, 1, P1, [[1, 0], [0.84, 0.13], [0.7, 0.32], [0.57, 0.52], [0.44, 0.7], [0.3, 0.86], [0.15, 0.96], [0.01, 1]], 0.26);
    // 계단밭: 층마다 돌담 앞면과 풀밭
    const n = far(8, 5), H = 26; for (let i = 0; i < n; i++) { const u = i / (n - 1), a = 51 - u * 15, y0 = 46 - u * 35; slab(g, [[-a, -16], [a, -16], [a * 0.98, y0 - 6], [a * 0.6, y0], [-a * 0.6, y0 + 1], [-a * 0.98, y0 - 8]], (i * H) / n, H / n, st, STONE, 4, 1, tone(gr, 0.92 + (i % 2) * 0.14), SOIL); }
    const hut = (x, y, a, b, h, thatch) => put(x, y, () => { S(x, y, H, a, b, h, st, 3.4, 0.3); if (thatch) gable(g, x, y, H + h, a * 1.14, b * 1.28, b * 1.2, [186, 152, 90], tone(st, 0.95), STONE); else { for (const s of [-1, 1]) face(g, [[s * a, -b], [s * a, b], [s * a, 0], [s * a, 0]].map(([X, Y], i) => [...rot(x + X, y + Y), H + h + (i > 1 ? b * 0.95 : 0)]), tone(st, s > 0 ? 1 : 0.8), PLAIN, null, null, true); } if (!F) for (const u of [-0.5, 0.5]) hole(x + u * a, y + b + 0.1, H, 0.8, h * 0.66, 0, DARK, 0); });
    for (const [x, y, a, b, h, t] of far([[-28, -9, 6.4, 4.2, 5.4, 1], [-13, -10, 5.8, 3.8, 5.4, 0], [1, -11, 5.8, 3.8, 5.4, 1], [15, -10, 5.4, 3.6, 5.4, 0], [28, -8, 5.8, 3.8, 5.4, 1], [-25, 4, 5.2, 3.4, 4.6, 0], [-11, 4, 5.4, 3.4, 4.8, 1], [14, 4, 5.8, 3.6, 4.8, 1], [27, 5, 4.6, 3.2, 4.4, 0]], [[-24, -6, 8, 5, 7, 1], [-5, -7, 7, 5, 7, 0], [14, -6, 8, 5, 7, 1]])) hut(x, y, a, b, h, t); go();
    stair(2, 2.2, 46.4, 11.4, 0.5, H, [198, 190, 170], 20);
    if (!F) { const llama = (x, y, z, c) => { const k = 1.3; B(x, y, z + 1.8 * k, 2.3 * k, 1 * k, 1.9 * k, c); for (const i of [-1, 1]) for (const j of [-1, 1]) B(x + i * 1.7 * k, y + j * 0.6 * k, z, 0.35 * k, 0.35 * k, 1.9 * k, c); B(x + 2.1 * k, y, z + 3 * k, 0.6 * k, 0.6 * k, 3.2 * k, c); B(x + 2.6 * k, y, z + 5.8 * k, 1.1 * k, 0.6 * k, 0.9 * k, c); }; llama(-22, 27, 9.8, [244, 236, 220]); llama(-32, 31, 6.5, [170, 120, 80]); }
    for (const [x, y, r, a] of [[-46, 26, 17, 0.55], [46, 20, 18, 0.5], [-20, 52, 15, 0.36], [26, 50, 16, 0.4], [-42, -14, 14, 0.42], [40, -24, 15, 0.46]]) { const p = P([...rot(x, y), 4]); for (const [dx, k] of [[-0.55, 0.75], [0.2, 1], [0.8, 0.65]]) g.glow(p[0] + dx * r, p[1], r * k, [246, 249, 252, a]); }
  },
  // 치첸이트사: 아홉 층 계단 피라미드와 네 계단
  chichen() {
    pad(76, 47, [150, 168, 92], 7); const c = [214, 206, 184], n = 9, A = 41, k = 0.68, H = 33; cast([[0, 0, A, A, H * 0.6], [0, 0, 16, 16, H + 12]], 0.36);
    for (let i = 0; i < n; i++) { const s = A * (1 - (i / n) * k), z = (i * H) / n; S(0, 0, z, s, s, H / n, tone(c, i % 2 ? 0.94 : 1), 4.4, 1, 0, tone(c, 1.06)); if (!F) { for (let j = 0; j < 8; j++) { const u = ((j + 0.5) / 8) * 2 - 1; if (Math.abs(u * s) > 9) { hole(u * s, s - 0.35, z + 0.9, s * 0.07, 1.7, 0, tone(c, 0.72), 0); hole(s - 0.35, u * s, z + 0.9, s * 0.07, 1.7, -PI / 2, tone(c, 0.62), 0); } } } }
    const top = A * (1 - k * (8 / 9)); stair(0, 6.4, A + 5, top - 1, 0, H, c, 22); stairX(0, 6.4, A + 5, top - 1, 0, H, c, 22);
    for (const s of [-1, 1]) { const q = (X, t, z = 0) => [...rot(X, A + 6 + (top - 1 - A - 6) * t), H * t + z]; for (const [a, b] of [[7.2 * s - 0.9, 7.2 * s + 0.9]]) { face(g, [q(b, 0, 1.4), q(a, 0, 1.4), q(a, 1, 1.4), q(b, 1, 1.4)], tone(c, 1.1)); } B(7.2 * s, A + 7, 0, 1.6, 2.4, 2.6, tone(c, 1.02)); }
    B(0, 0, H, 11.4, 11.4, 1.6, tone(c, 1.04)); S(0, 0, H + 1.6, 9, 9, 8, c, 4.4); B(0, 0, H + 9.6, 9.7, 9.7, 1.4, tone(c, 1.08)); B(0, 0, H + 11, 8.6, 8.6, 1.4, c); hole(0, 9.1, H + 1.7, 2.2, 5.8, 0, DARK, 0); hole(9.1, 0, H + 1.7, 1.8, 5.6, -PI / 2, DARK, 0); if (!F) for (const x of [-4.4, 4.4]) hole(x, 9.1, H + 1.7, 0.9, 5.8, 0, tone(c, 0.72), 0);
    for (const [x, y, r] of [[-50, 14, 5], [-48, -8, 4.4], [48, 32, 4.6]]) bush(x, y, r);
  },
  // 페트라: 붉은 바위를 파낸 보물 창고
  petra() {
    pad(77, 45, [228, 180, 138], 8); const c = [214, 128, 96], L = [246, 178, 140], D = [128, 64, 50]; cast([[0, -14, 50, 22, 60]], 0.36);
    cliff(-40, -18, 15, 22, 68, 1, c, 4); cliff(39, -20, 15, 22, 62, 2, c, 4); cliff(0, -26, 31, 13, 78, 3, c, 7); go();
    // 바위를 파낸 앞면 (y = Y)
    const Y = -6, hw = 24; pane(-hw - 1, hw + 1, 0, 76, Y - 4, tone(c, 0.72), [0.7, 0.7, 1.1, 1.1]); for (const s of [-1, 1]) B(s * (hw + 1.8), Y - 1, 0, 2.6, 6, 76, tone(c, s < 0 ? 0.96 : 0.86), SOIL, 5, 0.5); B(0, Y + 1, 0, hw, 4.6, 2.6, tone(L, 0.9)); pane(-21.6, 21.6, 2.6, 32, Y - 2.6, tone(c, 0.92)); hole(0, Y - 2.4, 2.6, 4, 19, 0, DARK, 0); for (const x of [-12.8, 12.8]) hole(x, Y - 2.4, 2.6, 2.2, 11, 0, D, 0);
    const col = (x, z, h, r = 1.8) => { C8(x, Y + 0.6, z, r, h, L, r * 0.88, 0, 9); B(x, Y + 0.6, z + h - 1.9, r * 1.3, r * 1.3, 1.9, tone(L, 1.05)); }; for (const x of [-20.4, -12.6, -6, 6, 12.6, 20.4]) col(x, 2.6, 26.4);
    B(0, Y, 29, 24.2, 3.2, 3, L); pane(-23.4, 23.4, 32, 41, Y - 0.6, tone(c, 0.98)); tri(0, 14.8, 32, 7.6, Y + 2.4, tone(L, 1.04)); tri(0, 11.4, 32.8, 5.2, Y + 2.6, tone(c, 0.9)); B(0, Y, 40.4, 24.6, 3.4, 1.9, L);
    for (const s of [-1, 1]) { pane(s * 16.6 - 6, s * 16.6 + 6, 42.3, 60, Y - 1.4, tone(c, 0.86)); if (!F) hole(s * 16.6, Y - 1.2, 43, 2.6, 10, 0, D, 0); for (const x of [12, 21.2]) col(s * x, 42.3, 15.6, 1.5); B(s * 16.6, Y, 57.8, 6.9, 2.9, 2.2, L); face(g, [[s * 23.6, 60], [s * 9.8, 60], [s * 9.8, 66.8], [s * 9.8, 66.8]].map(([x, z]) => [...rot(x, Y + 2.6), z]), tone(L, 1.03), PLAIN, null, null, true); }
    C8(0, Y, 42.3, 5.4, 16, tone(c, 0.92), 5.4, 0, 14); if (!F) hole(0, Y + 5.5, 43.4, 2, 10, 0, D, 0); for (const a of [0.2, 1.0, 2.14, 2.94]) C8(Math.cos(a) * 6.5, Y + Math.sin(a) * 6.5, 42.3, 1.2, 15.8, L, 1.05, 0, 8); C8(0, Y, 58, 8.2, 2.2, L, 8.2, null, 16); turn(g, 0, Y, 60.2, [[8.2, 0], [5.6, 4], [2.6, 7.2], [1.4, 9.4]], tone(L, 0.98), 16); turn(g, 0, Y, 69.6, [[1.4, 0], [3, 2], [2.6, 4], [1.1, 5.2], [1.6, 6], [0.01, 7.6]], tone(L, 1.05), 11);
    crag(-45, 14, 15, 26, 5, [c, tone(c, 0.86)], KNOLL); crag(46, 12, 15, 22, 6, [c, tone(c, 0.86)], KNOLL); if (!F) { man(-8, 24, [70, 92, 140], 0, 1.4); man(-4, 26, [230, 218, 194], 0, 1.4); // 낙타
      const x = 11, y = 28, q = [200, 154, 100], b = (dx, dz, a, d, h, cc = q, tp = 0) => B(x + dx * 1.25, y, dz * 1.25, a * 1.25, d * 1.25, h * 1.25, cc, PLAIN, 5, tp); for (const i of [-2.2, 2.2]) for (const j of [-1, 1]) B(x + i, y + j, 0, 0.45, 0.45, 4.2, q); b(0, 3.2, 2.9, 1.3, 2.2, q, 0.3); b(-0.2, 5.2, 1.3, 1, 1.5, tone(q, 0.95), 0.6); b(3.2, 4, 0.6, 0.6, 3.6); b(4, 7, 1.3, 0.7, 1.1); b(-0.2, 5.6, 1.5, 1.4, 0.7, [176, 48, 44]); }
  },
  // 모아이: 돌 단 위에 늘어선 거인 석상
  moai() {
    pad(77, 46, [146, 166, 92], 9); const c = [150, 140, 126], ahu = [136, 128, 116], X = [-45, -22.5, 0, 22.5, 45]; cast([[0, -4, 57, 11, 6], ...X.map((x) => [x, -4, 6, 5, 40])], 0.34); B(0, -4, 0, 57, 11, 3.4, ahu, STONE, 6, 0.8, 0, tone(ahu, 1.14)); B(0, 10, 0, 55, 4, 1.4, tone(ahu, 0.94), STONE, 5, 0.6, 0, tone(ahu, 1.12)); if (!F) for (let i = 0; i < 24; i++) B(-52 + i * 4.5, 17 + rnd(i) * 10, 0, 0.9 + rnd(i, 1), 0.8 + rnd(i, 2), 0.7 + rnd(i, 4) * 0.8, tone(ahu, 0.9 + rnd(i, 5) * 0.3));
    const moai = (x, y, k, hat, sd) => { const q = tone(c, 0.94 + rnd(sd) * 0.16), z = 3.4, b = (dx, dy, dz, a, d, h, cc = q, tp = 0) => B(x + dx * k, y + dy * k, z + dz * k, a * k, d * k, h * k, cc, SOIL, 7, tp * k); b(0, 0, 0, 5.2, 3.6, 12.6, q, 0.7); for (const s of [-1, 1]) b(s * 5, 0.5, 1.4, 0.9, 1.7, 9.6, tone(q, 0.95)); if (!F) b(0, 3.6, 0.8, 3.4, 0.6, 1.6, tone(q, 1.05));
      b(0, 0.3, 12.4, 3, 2.6, 2, tone(q, 0.8)); b(0, 0.5, 14, 3.9, 3, 13.4, q, 0.35); b(0, 2.6, 14.8, 2.9, 1.6, 3.4, tone(q, 1.08), 0.3); // 턱
      for (const s of [-1, 1]) { pane(x + s * 2 * k - 1.35 * k, x + s * 2 * k + 1.35 * k, z + 21 * k, z + 24.2 * k, y + 3.4 * k, [58, 50, 46]); if (!F) pane(x + s * 1.9 * k - 0.75 * k, x + s * 1.9 * k + 0.75 * k, z + 21.6 * k, z + 23 * k, y + 3.46 * k, [240, 232, 214]); if (!F) pane(x + s * 1.9 * k - 0.3 * k, x + s * 1.9 * k + 0.3 * k, z + 21.8 * k, z + 23 * k, y + 3.5 * k, [40, 32, 28]); b(s * 4.1, -0.1, 15.6, 0.5, 1, 8.6, tone(q, 0.9)); }
      b(0, 3.7, 24, 4.1, 1.3, 1.8, tone(q, 1.1)); b(0, 4.1, 18.4, 1.05, 1.6, 5.8, tone(q, 1.14), 0.2); pane(x - 1.9 * k, x + 1.9 * k, z + 16.4 * k, z + 17.2 * k, y + 4.3 * k, tone(q, 0.56)); // 이마·코·입
      if (hat) { const r = [176, 84, 62]; C8(x, y + 0.4 * k, z + 27 * k, 4.6 * k, 5.4 * k, r, 4.3 * k, tone(r, 1.1), 14); C8(x, y + 0.4 * k, z + 32.4 * k, 2 * k, 1.7 * k, tone(r, 0.92), 1.8 * k, null, 9); } };
    for (const [i, [x, k, hat]] of [[-45, 1.2, 0], [-22.5, 1.36, 1], [0, 1.44, 1], [22.5, 1.3, 0], [45, 1.38, 1]].entries()) put(x, -4, () => moai(x, -4, k, hat, i)); go();
  },
  // 경주 첨성대: 병 모양 돌탑과 옛 무덤
  star() {
    pad(74, 45, [150, 172, 92], 10); const c = [212, 204, 184]; cast([[36, -30, 20, 14, 14], [-36, -20, 16, 12, 10], [0, 0, 16, 16, 70]], 0.32);
    mound(34, -34, 25, 20, [140, 166, 86]); mound(-37, -20, 20, 14, [146, 172, 90]); for (const [x, y, h] of [[-26, -42, 20], [-14, -46, 17], [48, -4, 17], [-50, 4, 15]]) put(x, y, () => pine(x, y, h)); go();
    B(0, 0, 0, 20, 20, 2.4, tone(c, 0.92), STONE, 8); B(0, 0, 2.4, 17.4, 17.4, 2.4, tone(c, 0.98), STONE, 8); const n = far(27, 9), H = 56, prof = (u) => 15.6 - 6.4 * Math.min(1, u * 1.28) ** 1.35 + (u > 0.8 ? (u - 0.8) * 1.4 : 0), L = []; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; L.push([prof(a) + 0.22, a * H], [prof(a) + 0.22, (a + (b - a) * 0.78) * H], [prof(a) - 0.35, (a + (b - a) * 0.86) * H]); } L.push([prof(1), H]); turn(g, 0, 0, 4.8, L, c, 22, STONE, 13, 60);
    { const z = 4.8 + H * 0.44, y = prof(0.47) + 0.5; hole(-2, y - 0.3, z, 3, 6.6, 0.08, tone(c, 1.12), 0); hole(-2, y, z + 0.7, 2.3, 5.2, 0.08, DARK, 0); }
    C8(0, 0, 4.8 + H, prof(1), 0.6, tone(c, 0.7), prof(1), [96, 86, 74], 18); const z = 5.2 + H; for (const [k, zz] of [[0, z], [1, z + 2.6]]) for (const s of [-1, 1]) { if (k) B(s * 6.8, 0, zz, 1.4, 9.8, 2.6, tone(c, 1.05)); else B(0, s * 6.8, zz, 9.8, 1.4, 2.6, tone(c, 1.02)); }
    B(0, 6.8, z, 9.8, 1.4, 2.6, tone(c, 1.02)); B(6.8, 0, z + 2.6, 1.4, 9.8, 2.6, tone(c, 1.05)); if (!F) { man(-19, 28, [196, 66, 72], 0, 1.25); man(-15, 29, [70, 110, 150], 0, 1.25); man(24, 26, [236, 226, 200], 0, 1.25); } for (const [x, y] of [[34, 22], [-33, 20]]) bush(x, y, 3.6, [226, 150, 178]);
  },
  // 만리장성: 산등성이를 타는 성벽과 돈대
  wall() {
    pad(77, 46, [120, 142, 80], 11); const c = [204, 190, 160], G1 = [[104, 134, 70], [136, 156, 92]];
    const run = (A, B1, n) => { for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = A[0] + (B1[0] - A[0]) * u, y = A[1] + (B1[1] - A[1]) * u, z = A[2] + (B1[2] - A[2]) * u, an = Math.atan2(B1[1] - A[1], B1[0] - A[0]), l = Math.hypot(B1[0] - A[0], B1[1] - A[1]) / n / 2 + 0.3; B(x, y, z - 9, l, 3.8, 15, c, STONE, 4.4, 0, an, [220, 208, 180]); if (!F) for (const e of [-1, 1]) for (const s of [-0.5, 0.5]) { const ca = Math.cos(an), sa = Math.sin(an); B(x + s * l * ca - e * 3.2 * sa, y + s * l * sa + e * 3.2 * ca, z + 6, l * 0.28, 0.6, 1.9, tone(c, 1.05), PLAIN, 5, 0, an); } } };
    const keep = (x, y, z, k = 1) => { S(x, y, z - 8, 7.4 * k, 7.4 * k, 21 * k, c, 4.4, 0.7); if (!F) for (const i of [-1, 0, 1]) { hole(x + i * 3.9 * k, y + 7.2 * k, z + 5 * k, 1.1 * k, 3.6 * k, 0, DARK); hole(x + 7.2 * k, y + i * 3.9 * k, z + 5 * k, 1.1 * k, 3.6 * k, -PI / 2, DARK); } B(x, y, z + 13 * k, 8 * k, 8 * k, 1.4, tone(c, 1.06)); for (const i of [-1, 0, 1]) for (const e of [-1, 1]) { B(x + i * 5.8 * k, y + e * 7 * k, z + 13 * k + 1.4, 1.3, 0.7, 2.2, c); B(x + e * 7 * k, y + i * 5.8 * k, z + 13 * k + 1.4, 0.7, 1.3, 2.2, c); } B(x, y, z + 14 * k, 4 * k, 3.6 * k, 5 * k, [190, 104, 76]); roof(g, x, y, z + 19 * k, 6.2 * k, 5.6 * k, 5 * k, [98, 104, 112], 2); };
    cast([[-32, -30, 26, 16, 34], [10, -8, 28, 18, 26], [20, 26, 28, 18, 16]], 0.3);
    crag(12, -46, 34, 38, 2, G1, KNOLL, 0.2); crag(-38, -32, 34, 49, 1, G1, KNOLL, 0.2); keep(-36, -30, 48, 0.95); run([-30, -25, 47], [-8, -8, 28], 6); crag(-2, -4, 31, 26, 3, G1, KNOLL, 0.16); run([-10, -10, 29], [2, -1, 25], 3); keep(6, 0, 25, 1); run([14, 2, 24], [36, -4, 15], 6); crag(32, 10, 28, 15, 4, G1, KNOLL, 0.16); run([34, -3, 15], [40, 12, 14], 4); crag(-18, 28, 32, 17, 5, G1, KNOLL, 0.16); run([39, 13, 14], [18, 31, 11], 6); keep(14, 34, 11, 1.05);
    run([6, 35, 11], [-34, 34, 13], far(9, 6)); keep(-41, 33, 14, 0.95); for (const [x, y, h] of [[-30, 49, 12], [-22, 53, 14], [-12, 50, 11], [-4, 52, 13], [36, 36, 13], [43, 30, 11], [29, 41, 10]]) put(x, y, () => pine(x, y, h)); go();
  },
  // 병마용: 흙 속에 줄지어 선 병사들
  terra() {
    pad(76, 46, [198, 168, 124], 12); const e = [186, 150, 108], c = [204, 158, 120]; cast([[0, 0, 47, 40, 7]], 0.3);
    band(g, square(50, 43), square(44, 37), 6.4, tone(e, 1.08)); for (const [x, y, a, b] of [[0, -40, 50, 3], [-47, 0, 3, 43]]) B(x, y, 0, a, b, 6.4, e, STONE, 7); slab(g, square(44, 37), 0.1, 0.1, [142, 110, 80]); face(g, [[44, -37], [-44, -37], [-44, -37], [44, -37]].map(([x, y], i) => [...rot(x, y), i > 1 ? 6.4 : 0]), tone(e, 0.72)); face(g, [[-44, -37], [-44, 37], [-44, 37], [-44, -37]].map(([x, y], i) => [...rot(x, y), i > 1 ? 6.4 : 0]), tone(e, 0.6));
    const sol = (x, y, z, k, sd, arm = 0) => { const q = tone(arm ? [206, 160, 122] : c, (arm ? 1 : 0.9) + rnd(sd) * (arm ? 0.08 : 0.26)); if (F) { B(x, y, z, 1.7 * k, 1.3 * k, 6.4 * k, q, PLAIN, 5, 0.4 * k); B(x, y, z + 6.4 * k, 1 * k, 1 * k, 2.6 * k, tone(q, 1.12)); return; } for (const s of [-1, 1]) B(x + s * 0.7 * k, y, z, 0.55 * k, 0.6 * k, 2.4 * k, tone(q, 0.74)); B(x, y, z + 2.2 * k, 1.6 * k, 1.15 * k, 2.3 * k, tone(q, 0.92), PLAIN, 5, -0.12 * k); B(x, y, z + 4.2 * k, 1.5 * k, 1 * k, 2.9 * k, q, PLAIN, 5, 0.2 * k); for (const s of [-1, 1]) B(x + s * 1.75 * k, y + 0.2 * k, z + 3.6 * k, 0.45 * k, 0.6 * k, 3.2 * k, tone(q, 0.9)); B(x, y + 0.1 * k, z + 7.1 * k, 0.85 * k, 0.85 * k, 1.9 * k, tone(q, 1.14), PLAIN, 5, 0.08 * k); B(x + 0.3 * k, y - 0.2 * k, z + 9 * k, 0.5 * k, 0.5 * k, 0.8 * k, tone(q, 0.66));
      if (arm) { for (let i = 0; i < 3; i++) B(x, y + 1.05 * k, z + (3 + i * 1.2) * k, 1.25 * k, 0.12 * k, 0.85 * k, tone(q, i % 2 ? 0.78 : 1.04)); hole(x - 0.35 * k, y + 1 * k, z + 8 * k, 0.14 * k, 0.24 * k, 0, DARK, 0); hole(x + 0.35 * k, y + 1 * k, z + 8 * k, 0.14 * k, 0.24 * k, 0, DARK, 0); B(x, y + 1 * k, z + 7.45 * k, 0.4 * k, 0.06 * k, 0.16 * k, tone(q, 0.6)); } };
    for (const x of [-14.6, 14.6]) put(x, -2, () => B(x, -2, 0, 2.6, 35, 6, e, STONE, 7, 0.4, 0, tone(e, 1.06)), 1); const nx = far(4, 3), ny = far(7, 4); for (let L = 0; L < 3; L++) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = (L - 1) * 29.4 + ((i + 0.5) / nx - 0.5) * 24, y = -33 + (j + 0.5) * (56 / ny); put(x, y, () => sol(x, y, 0.2, far(1.12, 1.5), L * 31 + i * 7 + j * 13)); } go();
    for (const [x, y, a, b] of [[47, 0, 3, 43], [0, 40, 50, 3]]) B(x, y, 0, a, b, 6.4, e, STONE, 7, 0, 0, tone(e, 1.08)); // 앞 둑 위에 선 큰 장수 셋
    for (const [i, x] of [-24, 0, 24].entries()) sol(x, 42, 6.4, i === 1 ? 3.7 : 3.1, i + 90, 1);
  },
  // 알렉산드리아의 등대: 세 층 흰 탑과 꼭대기 불
  pharos() {
    pad(74, 46, [206, 190, 152], 13); const c = [240, 230, 206], W = [66, 132, 160]; PAD = []; soil(74, 46, W, 2.2, 0.96, 3);
    const R = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * PI * 2; return [Math.cos(a) * (41 + rnd(i, 5) * 8), Math.sin(a) * (39 + rnd(i, 6) * 8)]; }); slab(g, R.map(([x, y]) => [x * 1.07, y * 1.07]), 0.2, 0.4, [222, 238, 240]); slab(g, R, 0.4, 3.4, [168, 152, 122], STONE, 8, 0.95, [214, 196, 156]); dim([[0, 0, 27, 27, 9]], 0.26);
    S(0, 0, 3.8, 27, 27, 7, tone(c, 0.93), 6, 0.6, 0, tone(c, 0.98)); if (!F) for (let i = -3; i <= 3; i++) for (const e of [1]) { B(i * 7.4, e * 25.6, 10.8, 2, 0.9, 2, tone(c, 1.02)); B(e * 25.6, i * 7.4, 10.8, 0.9, 2, 2, tone(c, 1.02)); } hole(0, 27, 3.8, 3, 5.6, 0, DARK); four(22.4, (x, y) => { B(x, y, 10.8, 3.6, 3.6, 4.6, c, STONE, 5); roof(g, x, y, 15.4, 4.8, 4.8, 3.6, [186, 108, 78]); });
    dim([[0, 0, 12.6, 12.6, 20]], 0.2); S(0, 0, 10.8, 12.6, 12.6, 38, c, 5.4, 2.4); if (!F) for (let f = 0; f < 5; f++) for (const u of [-0.5, 0.5]) { const k = 12.6 - (2.4 * (f * 7 + 4)) / 38; hole(u * k, k + 0.1, 14 + f * 7, 0.9, 2.6, 0, [92, 80, 70]); hole(k + 0.1, u * k, 14 + f * 7, 0.9, 2.6, -PI / 2, [78, 68, 62]); } B(0, 0, 48.8, 11.6, 11.6, 1.8, tone(c, 1.06)); four(10, (x, y) => B(x, y, 50.6, 0.9, 0.9, 3, GOLD, PLAIN, 5, 0.3));
    turn(g, 0, 0, 50.6, [[8, 0], [7.2, 18]], tone(c, 0.98), 8, STONE, 9, 2.8); cyl(g, 0, 0, 68.6, 8.2, 1.4, tone(c, 1.06), PLAIN, 8.2, null, 8); cyl(g, 0, 0, 70, 4.9, 8.4, c, STONE, 4.6, 0, 14); cyl(g, 0, 0, 78.4, 5.6, 1.2, tone(c, 1.05), PLAIN, 5.6, null, 14);
    for (const a of [0.3, 1.35, 2.4, 3.45, 4.5, 5.55]) C8(Math.cos(a) * 4, Math.sin(a) * 4, 79.6, 0.55, 5.4, c, 0.5, 0, 6); const p = P([0, 0, 83]); g.glow(p[0], p[1], 21, [255, 196, 92, 0.5]); g.glow(p[0], p[1], 8, [255, 236, 170, 0.95]); cone(g, 0, 0, 85, 5.4, 4.6, [206, 150, 74], PLAIN, 14); B(0, 0, 89, 0.7, 0.7, 5, GOLD);
    if (!F) { const boat = (x, y, k) => { const q = (i, j, z) => [...rot(x + i * k, y + j * k), z]; face(g, [q(-4, 1.3, 1.8), q(4, 1.3, 1.8), q(3, 0.5, 0), q(-3, 0.5, 0)].reverse(), [122, 82, 50], PLAIN, null, null, true); B(x, y, 1.4, 3.6 * k, 1.1 * k, 0.6, [150, 106, 66]); B(x, y, 1.8, 0.25, 0.25, 8 * k, [110, 78, 50]); face(g, [q(0.3, 0, 3), q(4, 0, 3.4), q(0.3, 0, 9 * k), q(0.3, 0, 9 * k)], [244, 236, 216], PLAIN, null, null, true); }; boat(-36, 42, 1.15); boat(46, 16, 0.95); }
  },
  // 바빌론의 공중정원: 층층 아치 위의 숲과 폭포
  garden() {
    pad(75, 46, [198, 178, 124], 14); const c = [222, 182, 128], n = 4; cast([[0, 0, 44, 36, 20], [0, -8, 22, 18, 52]], 0.34); const lv = (i) => [45 - i * 10.4, 37 - i * 8.8, i * 12.4, -i * 3.4];
    for (let i = 0; i < n; i++) {
      const [a, b, z, oy] = lv(i), h = 12.4; S(0, oy, z, a, b, h, tone(c, 0.97 + i * 0.02), 5, 0.5); B(0, oy, z + h - 1.6, a + 0.5, b + 0.5, 1.6, tone(c, 1.08), PLAIN, 5, 0, 0, [120, 146, 74]);
      const m = far(9 - i * 2, 5 - i), m2 = far(7 - i, 4); for (let j = 0; j < m; j++) { const u = (((j + 0.5) / m) * 2 - 1) * a; if (Math.abs(u) > (i ? 4 : 5)) hole(u, oy + b + 0.05, z + 0.4, (a / m) * 0.62, h * 0.68, 0, [94, 62, 46]); } for (let j = 0; j < m2; j++) hole(a + 0.05, oy + (((j + 0.5) / m2) * 2 - 1) * b, z + 0.4, (b / m2) * 0.62, h * 0.68, -PI / 2, [84, 56, 44]);
      if (i === n - 1) break; const K = far(9 - i, 5 - i), up = z + h; for (let j = 0; j < K; j++) { const u = (((j + 0.5) / K) * 2 - 1) * (a - 3); if (Math.abs(u) < 5) continue; const y = oy + b - 3.6, r = 2.5 + rnd(j, i) * 1.5; put(u, y, () => bush(u, y, far(r, r * 1.3), tone([88, 138, 62], 0.86 + rnd(j, i + 4) * 0.4), up)); } for (let j = 0; j < K - 1; j++) { const v = oy + (((j + 0.5) / (K - 1)) * 2 - 1) * (b - 4), x = a - 3.4, r = 2.4 + rnd(j, i + 9) * 1.4; put(x, v, () => (j % 3 === 1 && !F ? palm(x, v, 9, up) : bush(x, v, far(r, r * 1.3), tone([82, 130, 60], 0.86 + rnd(j, i + 7) * 0.4), up))); } go();
      if (!F) for (let j = 0; j < 14; j++) { const u = (((j + 0.5) / 14) * 2 - 1) * a; if (Math.abs(u) > 5) { const l = 1.6 + rnd(j, i + 2) * 3.4; pane(u - 0.9, u + 0.9, up - l, up, oy + b + 0.7, tone([96, 146, 66], 0.8 + rnd(j, 3) * 0.4)); } }
    }
    { const [, , z, oy] = lv(3), up = z + 12.4; for (const [x, y, k] of [[-8, -6, 11], [8, -5, 12], [0, -11, 13]]) put(x, oy + y, () => palm(x, oy + y, k, up)); for (const [x, y] of [[-9, 5], [9, 5], [-3, 1]]) put(x, oy + y, () => bush(x, oy + y, 3.2, [98, 150, 66], up)); go(); }
    // 폭포: 층마다 앞 가운데로
    for (let i = n - 1; i >= 0; i--) { const [, b, z, oy] = lv(i), y = oy + b + 0.9; pane(-2.6, 2.6, z, z + 12.2, y, [150, 206, 226], [1.12, 1.12, 0.94, 0.94]); if (!F) for (const x of [-1.5, 0.2, 1.7]) pane(x - 0.3, x + 0.3, z + 0.4, z + 11.6, y + 0.1, [226, 244, 250]); if (i) { const y1 = lv(i - 1)[3] + lv(i - 1)[1]; face(g, [[2.6, y], [-2.6, y], [-2.6, y1 + 0.9], [2.6, y1 + 0.9]].map((p) => [...rot(...p), z + 0.25]).reverse(), [140, 200, 222], PLAIN, null, null, true); } }
    slab(g, oval(10, 5, 16, 0, 41), 0.2, 0.3, [126, 188, 212]); for (const [x, y, h] of [[-38, 42, 13], [-44, 38, 10], [36, 42, 12]]) palm(x, y, h);
  },
  // 피사의 사탑: 기울어진 여덟 층 흰 탑
  pisa() {
    pad(74, 45, [134, 170, 84], 15); const c = [246, 240, 226], k = 0.105, N = 7, H = 9.4, R = 13.4, at = (z) => [z * k * 1.25, z * k * 0.12]; cast([[0, 0, 16, 16, 60]], 0.34);
    for (const [x, y, h] of [[-44, -14, 17], [-36, -22, 19], [44, -30, 18], [50, -20, 15]]) put(x, y, () => cypress(x, y, h)); go(); if (!F) { band(g, oval(27, 27, 26), oval(23, 23, 26), 0.2, [214, 204, 178]); face(g, [[-4, 25], [4, 25], [4, 54], [-4, 54]].map((p) => [...rot(...p), 0.2]), [214, 204, 178]); }
    cyl(g, 0, 0, 0, R + 2.6, 1.6, tone(c, 0.9), STONE, R + 2.4, null, 24);
    const tier = (z, r, h, n, cols) => { const [x, y] = at(z), [x1, y1] = at(z + h); cyl(g, x, y, z, r * 0.84, h, tone(c, 0.64), PLAIN, r * 0.84, 0, 20); for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 - 0.62, X = Math.cos(a), Y = Math.sin(a); if (rot(X, Y)[1] < -0.35) continue; cols.push([x + X * r, y + Y * r, z, h]); } cols.sort((p, q) => rot(p[0], p[1])[1] - rot(q[0], q[1])[1]).forEach(([X, Y, Z, hh]) => { C8(X, Y, Z, far(0.72, 1), hh * 0.8, c, far(0.62, 0.9), 0, 6); }); cyl(g, x1, y1, z + h * 0.78, r * 1.0, h * 0.1, tone(c, 0.92), PLAIN, r * 1.06, null, 24); cyl(g, x1, y1, z + h * 0.88, r * 1.08, h * 0.12, tone(c, 1.03), PLAIN, r * 1.08, null, 24); };
    cyl(g, 0.4, 0, 1.6, R, 11, tone(c, 0.95), STONE, R, 0, 24); for (let i = 0; i < 15; i++) { const a = (i / 15) * PI * 2 - 0.62; if (rot(Math.cos(a), Math.sin(a))[1] > 0.05) { hole(Math.cos(a) * (R + 0.2) + 0.6, Math.sin(a) * (R + 0.2), 2.4, 1.5, 8, a + PI / 2, tone(c, 0.72)); if (!F) hole(Math.cos(a) * (R + 0.3) + 0.6, Math.sin(a) * (R + 0.3), 2.4, 1, 6.8, a + PI / 2, tone(c, 0.86)); } } { const [x, y] = at(12); cyl(g, x, y, 12, R * 1.08, 1.4, tone(c, 1.03), PLAIN, R * 1.08, null, 24); }
    for (let f = 0; f < N - 1; f++) tier(13.4 + f * H, R, H, far(18, 12), []); const z = 13.4 + (N - 1) * H; { const [x, y] = at(z); cyl(g, x, y, z, R * 0.72, 8.4, tone(c, 0.98), STONE, R * 0.72, 0, 20); for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2 - 0.4; if (rot(Math.cos(a), Math.sin(a))[1] > 0.05) hole(x + 0.4 + Math.cos(a) * (R * 0.73), y + Math.sin(a) * (R * 0.73), z + 1, 1.3, 5.6, a + PI / 2, [86, 72, 66]); } cyl(g, x + 0.9, y, z + 8.4, R * 0.78, 1.2, tone(c, 1.04), PLAIN, R * 0.78, tone(c, 0.9), 20); if (!F) { const p = [x + 1, y]; B(p[0], p[1], z + 9.6, 0.3, 0.3, 9, [120, 90, 60]); face(g, [[0, 9], [6, 8.6], [6, 5.4], [0, 5.6]].map(([u, v]) => [...rot(p[0] + u, p[1]), z + 9.6 + v]), [196, 44, 40], PLAIN, null, null, true); } }
    if (!F) { man(-17, 27, [60, 96, 160], 0, 1.2); man(-13, 29, [214, 80, 60], 0, 1.2); man(20, 24, [240, 220, 120], 0, 1.2); } for (const [x, y] of [[-30, 24], [34, 18]]) bush(x, y, 3.8);
  },
  // 아부심벨: 절벽에 앉은 네 거상
  simbel() {
    pad(77, 46, SAND, 16); const c = [224, 174, 114]; cast([[0, -12, 50, 18, 46]], 0.36);
    cliff(-42, -24, 15, 16, 58, 1, c, 4); cliff(42, -26, 14, 16, 52, 2, c, 4); cliff(0, -30, 38, 14, 74, 3, c, 9); go();
    const Y = -5; face(g, [[41, 0], [-41, 0], [-37, 58], [37, 58]].map(([x, z]) => [...rot(x, Y - (z / 58) * 3), z]), tone(c, 1.02), SOIL, null, [0.84, 0.84, 1.06, 1.06]); B(0, Y - 2, 53, 38, 2.2, 4, tone(c, 1.1)); if (!F) for (let i = 0; i < 18; i++) B(-34 + i * 4, Y - 0.6, 57, 1, 0.9, 3, tone(c, 0.98), PLAIN, 5, 0.3); B(0, 3, 0, 43, 9, 3, tone(c, 0.98), SOIL, 7); hole(0, Y + 0.1, 3, 3.6, 17, 0, DARK, 0); B(0, Y, 20, 4.8, 0.8, 1.6, tone(c, 1.12)); if (!F) { hole(0, Y + 0.2, 24, 2.2, 9, 0, tone(c, 0.7), 0); B(0, Y + 0.3, 24, 1, 0.5, 7, tone(c, 1.08)); }
    const king = (x, broke) => { const b = (dx, dy, dz, a, d, h, q = c, tp = 0) => B(x + dx, Y + dy, 3 + dz, a, d, h, q, SOIL, 5, tp); dim([[x, Y + 5, 7.4, 5, broke ? 16 : 34]], 0.2); b(0, 3.6, 0, 7.6, 3.4, 15, tone(c, 0.9)); for (const s of [-1, 1]) { b(s * 3.2, 8.4, 0, 2.4, 2, 14, tone(c, 1.06)); b(s * 3.2, 10.8, 0, 2.4, 1.6, 1.8, c); b(s * 3.2, 6.6, 13.2, 2.7, 4, 3.8, tone(c, 1.12)); } if (!F) b(0, 8.6, 0, 0.8, 1, 9, tone(c, 0.72)); if (broke) { b(0, 2.8, 15, 5.8, 2.6, 5, tone(c, 0.96), 1.4); return; }
      b(0, 3, 15, 5.6, 2.8, 15, tone(c, 1.04), 0.4); for (const s of [-1, 1]) { b(s * 6.4, 3.4, 16, 1.4, 1.7, 12.6, tone(c, 0.96)); b(s * 5.4, 6.4, 15.8, 1.2, 3.2, 1.8, tone(c, 1.08)); } b(0, 2.6, 28.6, 5.6, 2.2, 10.4, tone(c, 0.82), 1.1); b(0, 4.1, 29.4, 3.3, 2.6, 8.6, tone(c, 1.14), 0.2); if (!F) { for (const s of [-1, 1]) hole(x + s * 1.4, Y + 6.8, 37.4, 0.8, 0.8, 0, DARK, 0); hole(x, Y + 6.8, 34.4, 1.1, 0.55, 0, tone(c, 0.6), 0); b(0, 6.6, 26.6, 0.9, 0.8, 3, tone(c, 0.92)); for (const s of [-1, 1]) for (let j = 0; j < 3; j++) b(s * 4.4, 4.7, 30 + j * 2.6, 0.9, 0.3, 1.1, tone(c, 1.1)); } C8(x, Y + 3.4, 3 + 38.6, 3.7, 4.8, tone(c, 1.04), 4.2, null, 11); C8(x, Y + 3.4, 3 + 43.4, 2.7, 5.4, tone(c, 1.1), 1.3, null, 11); };
    king(-30, 0); king(-13.4, 1); king(13.4, 0); king(30, 0); if (!F) { B(-14, 15, 0, 4.4, 3, 3.6, tone(c, 0.98), SOIL, 6, 0.8, 0.4); B(-6, 19, 0, 2.4, 2, 2.4, c, SOIL, 6, 0.4, 0.9); man(6, 26, WHITE, 0, 1.4); man(10.5, 25, [120, 60, 60], 0, 1.4); } for (const [x, y, h] of [[-46, 25, 15], [-39, 30, 12], [46, 24, 14]]) put(x, y, () => palm(x, y, h)); go();
  },
  // 타지마할: 흰 대리석 무덤과 긴 물길
  taj() {
    pad(76, 46, [138, 164, 88], 17); const w = [246, 243, 236], s = [206, 206, 212]; cast([[0, -12, 34, 30, 8], [0, -12, 18, 18, 48]], 0.32);
    face(g, [[-3.6, 22], [3.6, 22], [3.6, 62], [-3.6, 62]].map((p) => [...rot(...p), 0.3]), [96, 164, 190]); for (const e of [-1, 1]) face(g, [[-2, 22], [2, 22], [2, 62], [-2, 62]].map(([x, y]) => [...rot(x + e * 5.6, y), 0.25]), [226, 216, 194]);
    B(0, -12, 0, 37, 33, 2.4, [206, 142, 112], STONE, 6); B(0, -12, 2.4, 33, 30, 5, w, PLAIN, 5, 0.5, 0, [236, 232, 224]); if (!F) for (let i = -5; i <= 5; i++) { hole(i * 5.6, 18.1, 3, 1.8, 3.4, 0, s); hole(33.1, -12 + i * 5, 3, 1.6, 3.4, -PI / 2, tone(s, 0.92)); }
    const min = (x, y) => { cyl(g, x, y, 7.4, 2.4, 38, w, STONE, 1.7, 0, 12); for (const z of [19, 31, 43]) cyl(g, x, y, z, 2.5, 0.8, tone(w, 0.93), PLAIN, 2.7, null, 12); cyl(g, x, y, 45.4, 1.5, 3, s, PLAIN, 1.5, 0, 10); dome(g, x, y, 48.2, 2.5, w, 1.15, 10); B(x, y, 50.8, 0.3, 0.3, 2.4, GOLD); };
    const Z = 7.4, body = () => { slab(g, [[-14, -20], [14, -20], [20, -14], [20, 14], [14, 20], [-14, 20], [-20, 14], [-20, -14]].map(([x, y]) => [x, y - 12]), Z, 21, w, PLAIN); // 큰 아치와 작은 아치
      const iw = (x, y, an) => { const X = Math.cos(an), Y = Math.sin(an), nx = -Y, ny = X; hole(x, y, Z, 6.6, 18.4, an, tone(w, 1.03), 0); hole(x + nx * 0.1, y + ny * 0.1, Z, 4.9, 16.4, an, [146, 146, 160]); hole(x + nx * 0.15, y + ny * 0.15, Z, 2, 6.4, an, [70, 66, 78]); for (const e of [-1, 1]) for (const f of [0, 1]) { hole(x + e * 10.2 * X, y + e * 10.2 * Y, Z + 1 + f * 9.6, 2.2, 7.6, an, [162, 162, 176]); } };
      iw(0, 8.1, 0); { const x = 20.1, y = -12; hole(x, y, Z, 6.6, 18.4, PI / 2, tone(w, 0.9), 0); hole(x, y, Z, 4.9, 16.4, PI / 2, [130, 130, 146]); hole(x, y, Z, 2, 6.4, PI / 2, [62, 58, 70]); for (const e of [-1, 1]) for (const f of [0, 1]) hole(x, y + e * 10.2, Z + 1 + f * 9.6, 2.2, 7.6, PI / 2, [142, 142, 158]); } for (const f of [0, 1]) hole(17.1, 5.1, Z + 1 + f * 9.6, 2, 7.6, -PI / 4, [150, 150, 166]);
      B(0, 8, Z + 21, 7, 0.8, 2.6, w); B(20, -12, Z + 21, 0.8, 7, 2.6, tone(w, 0.97)); four(11.6, (x, y) => { cyl(g, x, y - 12, Z + 21, 3.4, 4.4, s, PLAIN, 3.4, 0, 8); dome(g, x, y - 12, Z + 25, 4.1, w, 1.02, 12); B(x, y - 12, Z + 29, 0.3, 0.3, 2.2, GOLD); });
      cyl(g, 0, -12, Z + 21, 9.6, 7.4, tone(w, 0.97), PLAIN, 9.6, 0, 22); cyl(g, 0, -12, Z + 27.6, 10, 1, s, PLAIN, 10, null, 22); turn(g, 0, -12, Z + 28.4, [[9.7, 0], [11.3, 4], [11.6, 7.6], [10.4, 12], [7.4, 16.6], [3.4, 20], [1, 22], [0.01, 23]], w, 22); B(0, -12, Z + 50.4, 0.6, 0.6, 5.4, GOLD); };
    min(-29, -38); min(29, -38); body(); min(-29, 14); min(29, 14); for (let i = 0; i < 5; i++) for (const e of [-1, 1]) put(e * 10.4, 27 + i * 7.4, () => cypress(e * 10.4, 27 + i * 7.4, 9, 0, [62, 112, 66])); go(); for (const [x, y] of [[-42, 22], [42, 26]]) bush(x, y, 5);
  },
  // 트로이의 목마: 성문 앞에 놓인 거대한 나무 말
  troy() {
    pad(76, 45, [204, 182, 132], 18); const w = [172, 118, 68], D = tone(w, 0.66), st = [206, 186, 148]; cast([[0, -34, 54, 7, 30], [0, 12, 26, 9, 48]], 0.36);
    // 뒤에 선 트로이 성벽
    for (const x of [-49, 49]) put(x, -34, () => { S(x, -34, 0, 9, 9, 34, st, 5, 1.4); for (const i of [-1, 0, 1]) for (const e of [-1, 1]) { B(x + i * 6, -34 + e * 7, 34, 1.6, 0.8, 2.8, st); B(x + e * 7, -34 + i * 6, 34, 0.8, 1.6, 2.8, st); } }); S(0, -36, 0, 50, 5, 24, st, 5, 0.8); if (!F) for (let i = -8; i <= 8; i++) B(i * 5.4, -31.6, 24, 1.5, 0.8, 2.8, tone(st, 1.04)); S(0, -34, 0, 13, 8, 33, tone(st, 1.03), 5, 1); hole(0, -25.9, 0, 6.6, 21, 0, DARK); for (const i of [-1, -0.33, 0.33, 1]) B(i * 10.6, -27, 33, 1.7, 0.9, 2.8, st); go();
    // 바퀴 달린 받침
    const wheel = (x, y, r) => { const q = (a, k, dy) => [...rot(x + Math.cos(a) * r * k, y + dy), r + Math.sin(a) * r * k]; const n = 14; for (let i = 0; i < n; i++) { const a = -(i / n) * PI * 2, b = -((i + 1) / n) * PI * 2; face(g, [q(a, 1, -1), q(b, 1, -1), q(b, 1, 1), q(a, 1, 1)], tone(D, 0.8), PLAIN, null, null, true); face(g, [q(a, 0, 1), q(a, 1, 1), q(b, 1, 1), q(b, 1, 1)], i % 2 ? w : tone(w, 0.84), PLAIN, null, null, true); } };
    for (const x of [-19, 19]) wheel(x, 2, 5.4); B(0, 12, 6, 28, 9.6, 3, w, STONE, 9, 0, 0, tone(w, 1.08)); for (const x of [-19, 19]) wheel(x, 22.6, 5.4);
    // 말: 옆모습 (머리는 오른쪽). 널빤지 이음매를 가로줄로
    const y = 12, bx = (x, z, a, b, h, c = w, tp = 0) => { B(x, y, z, a, b, h, c, STONE, 9, tp); }; for (const j of [-1, 1]) for (const [x, tilt] of [[-15, -1], [13, 1]]) for (let i = 0; i < 3; i++) B(x + tilt * (2 - i) * 0.7, y + j * 5, 9 + i * 7, 2.9 + i * 0.7, 2.2 + i * 0.35, 7, tone(j < 0 ? D : w, 0.94 + i * 0.05), PLAIN, 5, -0.3); for (const j of [-1, 1]) for (const x of [-16.4, 14.4]) B(x, y + j * 5, 9, 3.6, 2.8, 2.4, D);
    bx(-1, 29, 20, 7.6, 4, tone(w, 0.86), -1); bx(-1, 33, 21, 8.6, 8, w); bx(-1, 41, 20.6, 8.2, 3.6, tone(w, 1.05), 2); bx(-17, 41, 5.4, 7, 4.4, tone(w, 1.05), 1.8); if (!F) { for (const z of [33, 36, 39]) pane(-21.5, 19.5, z, z + 0.35, y + 8.75, D); for (let i = 0; i < 6; i++) B(-18 + i * 7, y + 8.5, 33.4, 0.35, 0.3, 7.4, D); hole(-1, y + 8.8, 33.6, 4, 6, 0, [74, 46, 28], 0); }
    for (let i = 0; i < 7; i++) { const u = i / 6, a = 7.2 - u * 2.8; B(15 + u * 10.5, y, 39 + i * 4, a, 6 - u * 1.9, 4.3, tone(w, 0.94 + (i % 2) * 0.08)); if (i > 0) B(15 + u * 10.5 - a - 0.9, y, 40 + i * 4, 1.4, 1.5, 4.4, [96, 58, 32]); }
    { const hx = 26.5, hz = 63; for (let i = 0; i < 5; i++) B(hx + i * 3.5, y, hz + 3 - i * 3.1, 3.3 - i * 0.12, 3.9 - i * 0.42, 7.4 - i * 0.5, tone(w, 1.02 + (i % 2) * 0.05)); for (const j of [-1, 1]) B(hx - 2.4, y + j * 2.4, hz + 10, 1.1, 0.9, 4.2, tone(w, 0.9), PLAIN, 5, 0.5); hole(hx + 2.6, y + 3.9, hz + 4.4, 0.95, 1.8, 0, [30, 20, 14], 0); if (!F) { hole(hx + 13.6, y + 2.3, hz - 7, 0.6, 0.9, 0, DARK, 0); pane(hx + 9, hx + 15.4, hz - 9.4, hz - 8.9, y + 2.5, D); B(hx + 7, y, hz - 4.4, 0.5, 3.6, 7.8, [188, 44, 36]); } }
    for (let i = 0; i < 6; i++) B(-22.6 - i * 0.9, y, 43 - i * 3.6, 1.6, 1.6, 4, [96, 58, 32]);
    if (!F) { const lad = (x, y0) => { for (const s of [-1, 1]) face(g, [[x + s * 1.5 + 0.35, y0 + 9, 0], [x + s * 1.5 - 0.35, y0 + 9, 0], [x + s * 1.5 - 0.35, y0, 34], [x + s * 1.5 + 0.35, y0, 34]].map(([a, b, z]) => [...rot(a, b), z]), [146, 104, 62], PLAIN, null, null, true); for (let i = 1; i < 10; i++) B(x, y0 + 9 - i * 0.9, i * 3.4, 1.6, 0.25, 0.5, [160, 116, 70]); }; lad(-1, 21); for (const [x, Y, c] of [[-14, 34, [176, 52, 44]], [-9, 37, [196, 152, 70]], [10, 35, [176, 52, 44]], [15, 32, [196, 152, 70]], [32, 27, [176, 52, 44]]]) man(x, Y, c, 0, 1.35); }
  },
  // 성 바실리 대성당: 알록달록 양파 지붕
  basil() {
    pad(74, 45, [178, 168, 152], 19); const br = [186, 80, 62], w = [240, 232, 214], gr = [74, 132, 92]; cast([[0, 0, 32, 32, 12], [0, 0, 16, 16, 66]], 0.34);
    S(0, 0, 0, 35, 35, 3, [206, 196, 176], 6); S(0, 0, 3, 32, 32, 9, br, 4); if (!F) for (let i = 0; i < 7; i++) { const u = ((i + 0.5) / 7) * 2 - 1; for (const [x, y, an] of [[u * 31, 32.1, 0], [32.1, u * 31, -PI / 2]]) { hole(x, y, 3.2, 3, 7.4, an, w); hole(x, y, 3.2, 2.1, 6.2, an, [88, 48, 42]); } } B(0, 0, 11.6, 32.8, 32.8, 1.4, w); roof(g, 0, 0, 13, 33, 33, 4, gr, 0, w); // 앞 계단 두 곳
    B(-13, 36, 0, 4.4, 5, 5, br, STONE, 4); gable(g, -13, 36, 9, 5.6, 5, 5, gr, w, TILE, PI / 2);
    const tow = (x, y, r, h, cols, tw, k = 1) => { const z = 10; cyl(g, x, y, z, r * 1.12, h * 0.52, br, STONE, r * 1.12, 0, 8); if (!F) for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + PI / 8; if (rot(Math.cos(a), Math.sin(a))[1] > 0.1) { hole(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12, z + h * 0.14, r * 0.24, h * 0.3, a + PI / 2, w); hole(x + Math.cos(a) * r * 1.13, y + Math.sin(a) * r * 1.13, z + h * 0.14, r * 0.14, h * 0.25, a + PI / 2, DARK); } } cyl(g, x, y, z + h * 0.5, r * 1.24, h * 0.06, w, PLAIN, r * 1.24, null, 8); turn(g, x, y, z + h * 0.56, [[r * 1.16, 0], [r * 0.86, h * 0.12]], gr, 8); cyl(g, x, y, z + h * 0.64, r * 0.74, h * 0.36, w, PLAIN, r * 0.74, 0, 12); if (!F) for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + 0.2; if (rot(Math.cos(a), Math.sin(a))[1] > 0.1) hole(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, z + h * 0.7, r * 0.12, h * 0.2, a + PI / 2, br); } cyl(g, x, y, z + h * 0.98, r * 0.86, 0.9, br, PLAIN, r * 0.86, null, 12); swirl(x, y, z + h, r * far(1.06, 1.18), cols, tw, far(16, 10), k); };
    const Rr = [206, 58, 50], G = [62, 138, 88], Bl = [64, 108, 176], Y = [236, 186, 62], W = [246, 242, 230]; const T = [[0, -24, 7, 28, [Bl, W], 0], [-24, 0, 7, 27, [G, Y], 1], [24, 0, 7, 28, [Rr, W], 1], [0, 24, 7.4, 26, [Y, G], 0], [-18, -18, 5.4, 22, [Rr, Y], 1], [18, -18, 5.4, 22, [G, W], 0], [-18, 18, 5.6, 19, [Bl, Bl, W], 1], [18, 18, 5.6, 20, [Rr, G], 1]];
    for (const [x, y, r, h, cl, tw] of T) put(x, y, () => tow(x, y, r, h, cl, tw)); put(0, 0, () => { cyl(g, 0, 0, 10, 10.6, 26, br, STONE, 10, 0, 8); cyl(g, 0, 0, 36, 11, 1.6, w, PLAIN, 11, null, 8); for (let q = 0; q < 2; q++) if (!F) for (let i = 0; i < 8; i++) { const a = ((i + q * 0.5) / 8) * PI * 2 + PI / 8, r = 10 - q * 1.6; if (rot(Math.cos(a), Math.sin(a))[1] > 0) { hole(Math.cos(a) * r, Math.sin(a) * r, 37.6 + q * 3, 3.4 - q * 0.6, 4.4, a + PI / 2, w); hole(Math.cos(a) * r, Math.sin(a) * r, 37.8 + q * 3, 2.4 - q * 0.6, 3.2, a + PI / 2, br); } } turn(g, 0, 0, 37.6, [[9.6, 0], [2.4, 27]], [198, 92, 70], 8, STONE, 16, 2.6); if (!F) for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2, c0 = Math.cos(a), s0 = Math.sin(a); if (rot(c0, s0)[1] > -0.1) face(g, [[9.8, 0, -0.3], [9.8, 0, 0.3], [2.6, 27, 0.3], [2.6, 27, -0.3]].map(([r, z, e]) => [...rot(c0 * r - s0 * e, s0 * r + c0 * e), 37.6 + z]), w, PLAIN, null, null, true); } cyl(g, 0, 0, 64.6, 2.6, 5, w, PLAIN, 2.4, 0, 10); swirl(0, 0, 69.6, 4.2, [GOLD, tone(GOLD, 0.9)], 0, 12); }, 1); go();
    if (!F) { man(-26, 45, [70, 60, 60], 0, 1.2); man(8, 47, [160, 50, 50], 0, 1.2); man(12, 46, [60, 90, 130], 0, 1.2); }
  },
  // 젠네 대사원: 나무 말뚝이 박힌 거대한 흙 건물
  djenne() {
    pad(76, 45, [224, 190, 138], 20); const c = [214, 162, 108], wd = [104, 70, 44]; cast([[0, -4, 44, 28, 18], [0, 22, 38, 5, 36]], 0.36); B(0, -2, 0, 47, 34, 3, tone(c, 0.94), SOIL, 8, 0.6, 0, tone(c, 1.06));
    B(0, -8, 3, 38, 24, 15, c, SOIL, 9, 0.6, 0, tone(c, 0.94)); if (!F) for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) B(-30 + i * 12, -26 + j * 10, 18, 1, 1, 0.8, tone(c, 0.76)); // 오른쪽 옆벽의 버팀기둥
    const spike = (x, y, z, w, d, h) => { B(x, y, z, w, d, h, tone(c, 1.06), SOIL, 9, w * 0.2); cone(g, x, y, z + h, w * 0.86, w * 2.3, tone(c, 1.06), PLAIN, 9); }; const toron = (x, y, z, dx, dy) => { if (!F) B(x + dx * 1.1, y + dy * 1.1, z, dx ? 1.3 : 0.28, dy ? 1.3 : 0.28, 0.5, wd); };
    for (let i = 0; i < 6; i++) { const y = -28 + i * 8; spike(38.4, y, 3, 1.8, 1.6, 15); for (const z of [8, 13]) toron(38, y + 4, z, 1, 0); }
    // 앞벽: 탑 셋과 그 사이 기둥들
    const Y = 18; B(0, Y, 3, 39, 3.4, 23, tone(c, 0.98), SOIL, 9, 0.4); for (let i = 0; i < 14; i++) { const x = -37 + (i * 74) / 13; if ([-24, 0, 24].some((t) => Math.abs(t - x) < 6.4)) continue; spike(x, Y + 3.6, 3, 1.5, 1.7, 24); } for (const x of [-38.4, 38.4]) spike(x, Y, 3, 2.6, 4, 25);
    for (const [t, H] of [[-24, 31], [24, 31], [0, 37]]) { B(t, Y + 2, 3, 6.4, 5.4, H, tone(c, 1.04), SOIL, 9, 1); for (const s of [-1, 0, 1]) { if (!F) B(t + s * 5, Y + 6.8, 3, 1.1, 1.4, H - 4, tone(c, 1.14), SOIL, 9, 0.3); } for (const [i, j, k] of [[-1, -1, 0.8], [1, -1, 0.8], [-1, 1, 0.8], [1, 1, 0.8]]) cone(g, t + i * 4.2, Y + 2 + j * 3.4, 3 + H, 1.6, 4.4 * k, tone(c, 1.08), PLAIN, 8); cone(g, t, Y + 2, 3 + H, 4, 10, tone(c, 1.06), PLAIN, 10); turn(g, t, Y + 2, 12.4 + H, [[0.9, 0], [1.4, 1], [0.9, 2.2], [0, 2.8]], [248, 244, 232], 8);
      if (!F) for (let z = 10; z < H - 1; z += 5.6) for (const s of [-1, 1]) { toron(t + s * 2.6, Y + 7, 3 + z, 0, 1); } if (!F) for (let z = 10; z < H - 1; z += 5.6) toron(t + 6, Y + 2, 3 + z, 1, 0); }
    if (!F) for (let i = 0; i < 12; i++) { const x = -34 + i * 6.2; if (![-24, 0, 24].some((t) => Math.abs(t - x) < 6)) toron(x, Y + 3.4, 17, 0, 1); } hole(-12, Y + 3.5, 3, 1.8, 7, 0, DARK, 0); hole(12, Y + 3.5, 3, 1.8, 7, 0, DARK, 0);
    stair(-12, 4, 36, 32, 0, 3, tone(c, 1), 5); if (!F) for (const [x, y, k] of [[-20, 42, [60, 110, 170]], [-15, 44, [236, 226, 200]], [2, 43, [220, 120, 50]], [16, 41, [240, 236, 224]], [21, 43, [90, 150, 90]]]) man(x, y, k, 0, 1.25); for (const [x, y, h] of [[-46, 32, 13], [46, 30, 12]]) palm(x, y, h);
  },
  // 노트르담: 두 종탑과 장미창, 뾰족한 첨탑, 버팀벽
  notre() {
    pad(74, 46, [186, 180, 158], 21); const c = [222, 212, 188], ld = [104, 116, 128], D = [70, 60, 58]; cast([[0, -10, 17, 40, 34], [0, 26, 18, 8, 50]], 0.34);
    // 몸채: 옆 회랑 → 높은 본당 → 납 지붕
    S(0, -10, 0, 18, 34, 13, c, 5); B(0, -10, 13, 18.4, 34.4, 1, tone(c, 1.06)); S(0, -10, 14, 9.4, 32, 16, c, 5); gable(g, 0, -10, 30, 34, 10.6, 11, ld, c, TILE, PI / 2); put(0, -48, () => { turn(g, 0, -44, 0, [[17, 0], [17, 13], [15.6, 14]], c, 14, STONE, 14, 2.8); turn(g, 0, -42, 14, [[9.4, 0], [9.4, 16], [0.01, 27]], c, 12); });
    // 가로 날개와 첨탑
    S(3, -14, 0, 18, 7.4, 30, c, 5); gable(g, 3, -14, 30, 19, 8.2, 10.4, ld, c, TILE, 0); if (!F) { hole(21.1, -14, 15, 4.4, 9.4, -PI / 2, D); hole(21.1, -14, 15.8, 3.4, 7.4, -PI / 2, [96, 116, 168]); hole(21.1, -14, 1, 2.2, 8, -PI / 2, D); } turn(g, 0, -14, 39, [[2.4, 0], [2.2, 6], [2.8, 6.4], [0.3, 29], [0.01, 31]], tone(ld, 0.96), 8); if (!F) B(0, -14, 69, 0.3, 0.3, 3.4, GOLD);
    if (!F) for (let i = 0; i < 6; i++) { const y = -36 + i * 8 + (i > 2 ? 9 : 0); if (y > 14) break; S(19.4, y, 0, 2.4, 1, 18, tone(c, 1.02), 5, 0.3); cone(g, 20, y, 18, 1.3, 5, tone(c, 1.04), PLAIN, 6); face(g, [[18.6, 17, -0.7], [18.6, 17, 0.7], [9.6, 26, 0.7], [9.6, 26, -0.7]].map(([x, z, e]) => [...rot(x, y + e), z]), tone(c, 1.06), PLAIN, null, null, true); hole(18.1, y + 4, 2, 1.7, 9, -PI / 2, D); hole(9.5, y + 4, 17, 1.4, 10, -PI / 2, [84, 92, 128]); }
    // 앞면: 세 문 → 왕들의 회랑 → 장미창 → 종탑 둘
    const Y = 28; S(0, Y, 0, 19.6, 6.4, 35, c, 5); for (const x of [-13, 0, 13]) { hole(x, Y + 6.5, 0, 4.4, 12, 0, tone(c, 0.76)); hole(x, Y + 6.55, 0, 3.2, 9.6, 0, D); } B(0, Y, 13, 20.2, 7, 1, tone(c, 1.08)); if (!F) for (let i = 0; i < 17; i++) hole(-17.6 + i * 2.2, Y + 6.5, 14.4, 0.7, 2.8, 0, D); B(0, Y, 17.6, 20.2, 7, 1, tone(c, 1.08));
    { const q = (r, k) => { const n = 22; g.fillStyle = `rgb(${k})`; g.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, p = P([...rot(Math.cos(a) * r, Y + 6.6), 25.6 + Math.sin(a) * r]); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.closePath(); g.fill(); }; q(5.6, '238,228,204'); q(4.7, '78,70,104'); if (!F) { for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, r = 3.3, k = ['186,64,74', '78,110,186', '214,164,72'][i % 3]; const n = 8; g.fillStyle = `rgb(${k})`; g.beginPath(); for (let j = 0; j < n; j++) { const b = (j / n) * PI * 2, p = P([...rot(Math.cos(a) * r + Math.cos(b) * 0.72, Y + 6.65), 25.6 + Math.sin(a) * r + Math.sin(b) * 0.72]); if (j) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.closePath(); g.fill(); } q(1.2, '236,206,120'); } } for (const x of [-13, 13]) { for (const e of [-1, 1]) hole(x + e * 2.3, Y + 6.5, 20, 1.7, 9.6, 0, D); }
    B(0, Y, 34, 20.4, 7.2, 1.4, tone(c, 1.08)); if (!F) for (let i = 0; i < 13; i++) B(-18 + i * 3, Y + 6.6, 35.4, 0.4, 0.4, 3.6, tone(c, 1.04)); for (const x of [-12.8, 12.8]) { S(x, Y, 35.4, 6.8, 6.4, 20, c, 5); for (const e of [-1, 1]) { hole(x + e * 2.9, Y + 6.5, 38, 1.8, 14, 0, D); hole(x + 6.9, Y + e * 2.7, 38, 1.7, 14, -PI / 2, D); } B(x, Y, 55.4, 7.5, 7.1, 1.5, tone(c, 1.08)); if (!F) for (const i of [-1, 0, 1]) for (const e of [-1, 1]) { B(x + i * 5.6, Y + e * 6.4, 56.9, 0.7, 0.5, 1.6, c); B(x + e * 6.8, Y + i * 5, 56.9, 0.5, 0.7, 1.6, c); } }
    if (!F) { man(-8, 46, [60, 70, 110], 0, 1.2); man(-4, 48, [150, 60, 60], 0, 1.2); man(14, 45, [90, 80, 60], 0, 1.2); } for (const [x, y] of [[36, 24], [34, 36]]) bush(x, y, 4.6);
  },
};
// 그림마다 조금씩 키우거나 줄여 한 칸에 꽉 차게
const SIZE = { pyramid: 1.08, henge: 1.12, colosseum: 1.06, parthenon: 1.1, angkor: 1, machu: 1, chichen: 1.1, petra: 1, moai: 1.12, star: 1.14, wall: 1.02, terra: 1.06, pharos: 1.02, garden: 1.08, pisa: 1.08, simbel: 1, taj: 1.12, troy: 1.1, basil: 1.12, djenne: 1.08, notre: 1.16 };
export const WONDER_ART = Object.keys(ART);
// 그림엽서의 땅 빛깔 (가까운 땅, 먼 언덕)
const LAND = { sand: [[222, 190, 134], [196, 164, 118]], green: [[142, 162, 92], [112, 138, 92]], red: [[224, 168, 126], [190, 122, 96]], gray: [[178, 168, 148], [140, 146, 140]], sea: [[74, 142, 170], [122, 154, 160]], wild: [[118, 142, 82], [88, 118, 84]] };
const OF = { pyramid: 'sand', garden: 'sand', simbel: 'sand', troy: 'sand', djenne: 'sand', terra: 'sand', petra: 'red', basil: 'gray', notre: 'gray', colosseum: 'gray', pharos: 'sea', machu: 'wild', wall: 'wild', angkor: 'wild', chichen: 'wild' };
export const wonderLand = (k) => LAND[OF[k] || 'green'];
// 크기에 맞춰 크게(자세히)·작게(굵게)
const paint = (gg, k, small) => { g = gg; F = !!small; Q = []; (ART[k] || ART.henge)(); };
export const paintWonder = (gg, k, small = false, snow = 0) => snowed(snow, () => zoomed(SIZE[k] || 1, () => paint(gg, k, small), small));
// 지도에: (x, y)는 그림의 왼쪽 위, w 그림 너비
export const drawWonder = (gg, k, x, y, w, snow = 0) => { const small = w * gg.m[0] < 104; return gg.drawSprite(`w${k}${small ? 'f' : ''}${snow || ''}`, U, (c) => paintWonder(c, k, small, snow), x, y, w); };

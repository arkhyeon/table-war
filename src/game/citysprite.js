// ───────── 성·관문·야전 시설 그림: 중국식 성과 야전 시설은 여기, 다른 지역 성은 citystyle.js ─────────
import { U, OY, STONE, TILE, PLAIN, C, SN, rot, P, face, box, roof, hall, flag, shadows, play, wall, gate, snowed } from './boxart.js';
import { styledCity, styledPass } from './citystyle.js';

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
// st = 지역 모양 (citystyle.js, 없으면 중국식)
export const drawCastle = (g, kind, capital, col, x, y, w, snow = 0, st = '') => { const P1 = kind === 'pass', far = !P1 && w * g.m[0] < 118; if (st === 'cn') st = ''; return g.drawSprite(`${P1 ? 'p' : capital ? 'k' : 'c'}${far ? 'f' : ''}${snow || ''}${st}${col}`, U, (c) => snowed(snow, () => { const k = c.rgba(col).slice(0, 3); if (st) (P1 ? styledPass(c, st, k) : styledCity(c, st, k, capital, far)); else if (P1) pass(c, k); else (far ? cityFar : city)(c, k, capital); }), x, y, w); };
export const drawFort = (g, kind, col, x, y, w, snow = 0) => g.drawSprite(`f${kind}${snow || ''}${col}`, U, (c) => snowed(snow, () => (DRAW[kind] || fence)(c, c.rgba(col).slice(0, 3))), x, y, w);
export const GROUND = OY / U; // 그림에서 땅 가운데의 높이 비율

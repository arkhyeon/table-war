// ───────── 성·관문 그림: 중국식 성은 여기, 다른 지역 성은 citystyle.js ─────────
import { U, OY, STONE, PLAIN, C, rot, face, box, roof, hall, flag, shadows, play, wall, gate, snowed } from './boxart.js';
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
// 지도 붓(WebGL)으로 바로 그림: 크기마다 한 번만 그려 두고 다시 씀. (x, y)는 그림의 왼쪽 위
// st = 지역 모양 (citystyle.js, 없으면 중국식)
export const drawCastle = (g, kind, capital, col, x, y, w, snow = 0, st = '') => { const P1 = kind === 'pass', far = !P1 && w * g.m[0] < 118; if (st === 'cn') st = ''; return g.drawSprite(`${P1 ? 'p' : capital ? 'k' : 'c'}${far ? 'f' : ''}${snow || ''}${st}${col}`, U, (c) => snowed(snow, () => { const k = c.rgba(col).slice(0, 3); if (st) (P1 ? styledPass(c, st, k) : styledCity(c, st, k, capital, far)); else if (P1) pass(c, k); else (far ? cityFar : city)(c, k, capital); }), x, y, w); };
export const GROUND = OY / U; // 그림에서 땅 가운데의 높이 비율
export const castlePic = (g, st, rgb) => (st && st !== 'cn' ? styledCity(g, st, rgb, true, false) : city(g, rgb, true)); // 도읍 한 채만 (꾸미기 창의 미리보기)

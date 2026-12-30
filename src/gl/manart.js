// 장수 그림: 몸통 갑옷·갑옷 치마·다리·팔·어깨받이·망토·머리(초상)·무기. 키 약 124(말 등 높이 100), 머리는 몸의 7분의 1
// 엉덩이가 (0,0), 앞(+x)을 비스듬히 봄. 바탕색만 칠하고 명암은 높낮이와 빛이 맡음
import { br, blob, lookOf, headCut, stockOf, faceOf } from '../game/portrait.js';
import { drawWeapon, LONG } from './weapon.js';
import { T, mx, rng, lg, path, line, Hc, hash } from './horseart.js';

const INK = (a) => `rgba(14,9,7,${a})`, rgb = (h) => { if (h.length === 4) h = '#' + [...h.slice(1)].map((c) => c + c).join(''); const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const fill = (c, P, col) => { c.beginPath(); path(c, P); c.fillStyle = col; c.fill(); }, clip = (c, P, f) => { c.save(); c.beginPath(); path(c, P); c.clip(); f(); c.restore(); };
// 이름난 장수의 갑옷 빛 (나머지는 이름마다 정해짐)
const IRON = { 조운: [156, 158, 164], 마초: [150, 146, 140], 여포: [118, 92, 58], 관우: [92, 88, 72], 장비: [62, 62, 68], 전위: [66, 62, 60], 조조: [70, 66, 74], 황충: [128, 104, 62], 이순신: [88, 92, 104] }, IRONS = [[104, 94, 78], [96, 100, 110], [98, 66, 52], [82, 86, 84], [116, 98, 66]];
export const HEADK = 0.185, NECK = [2.4, -43.6], NEAR_ARM = [-3.4, -33.6], FAR_ARM = [7.5, -34], UP = 19.5, LOW = 20.5; // 초상 한 칸의 크기 · 목 · 두 어깨 · 위팔·아래팔(주먹까지) 길이

export function manParts(g, dye, wp) {
  const L = [], K = lookOf(g), st = stockOf(g) || 'east', nm = String(faceOf(g).name || '').replace(/^비장 /, ''), h = hash(nm), R = rng(h % 9973), coat = st === 'modern', plate = st === 'euro' || coat, bare = st === 'africa' || st === 'americas' || st === 'sea' || st === 'egypt', skin = rgb(K.skin), iron = coat ? rgb(K.cloth || '#24386e') : plate ? [150, 152, 158] : IRON[nm] || IRONS[h % 5];
  const robe = mx(dye, [44, 32, 28], 0.36), dark = mx(dye, [22, 16, 16], 0.66), trim = [146, 112, 62], lea = [62, 40, 29];
  // 찰갑: 좁고 긴 쇳조각을 줄 맞춰 엮고, 위 줄이 아래 줄을 덮음
  const scales = (c, x0, x1, y0, y1, w, hh, rel) => { const N = Math.ceil((y1 - y0) / hh); for (let r = N; r >= 0; r--) { const y = y0 + r * hh; if (!rel) { c.fillStyle = INK(0.5); c.fillRect(x0, y + hh * 0.9, x1 - x0, hh * 0.5); } for (let x = x0, k = 0; x < x1; x += w, k++) { const v = R(), P = () => { c.beginPath(); c.moveTo(x + 0.1, y - 0.3); c.lineTo(x + w - 0.1, y - 0.3); c.lineTo(x + w - 0.1, y + hh * 0.96); c.quadraticCurveTo(x + w * 0.5, y + hh * 1.26, x + 0.1, y + hh * 0.96); c.closePath(); }; P(); if (rel) { c.fillStyle = lg(c, x, 0, x + w, 0, [0, Hc(-0.5, 0.8)], [0.35, Hc(0.7, 0.8)], [0.8, Hc(0.6, 0.8)], [1, Hc(-0.6, 0.8)]); c.fill(); } else { c.fillStyle = T(iron, 0.80 + v * 0.30); c.fill(); c.strokeStyle = INK(0.55); c.lineWidth = 0.24; c.stroke(); } } if (!rel) { c.fillStyle = T(mx(lea, dye, 0.55), 0.95, 0.9); c.fillRect(x0, y + hh * 0.10, x1 - x0, hh * 0.13); c.fillStyle = INK(0.35); for (let x = x0; x < x1; x += w) c.fillRect(x - 0.16, y + hh * 0.06, 0.32, hh * 0.2); } else { c.fillStyle = Hc(0.9, 0.1); c.fillRect(x0, y + hh * 0.08, x1 - x0, hh * 0.17); } } };
  const cloth = (c, n, f, base, a = 0.3) => { for (let i = 0; i < n; i++) { const [p, q, r2, w] = f(R(), R()), k = R(); br(c, [p, q, r2], w, w * 0.3, k > 0.5 ? T(base, 1.35, a) : T(base, 0.55, a), 0.8); } };

  // ── 몸통 ──
  const TORSO = [[-10.6, 9], [-10.8, 0], [-10.2, -9], [-12, -18], [-13.4, -27], [-12.4, -34], [-8.4, -39], [-4, -42], [5.4, -42], [9.6, -39], [13, -33.4], [14, -26], [12.8, -17], [10.6, -9], [11, 0], [11.4, 9]];
  L.push({ id: 'torso', box: [-18, -48, 18, 11], puff: 8, gloss: bare ? 0.2 : plate ? 0.8 : 0.45, deep: 1, draw: (c) => {
    clip(c, TORSO, () => {
      c.fillStyle = bare ? T(skin, 0.86) : T(iron, 0.9); c.fillRect(-20, -48, 40, 62);
      if (plate) { c.fillStyle = T(robe); c.fillRect(-20, -34, 40, 48); cloth(c, 40, (a, b) => [[-14 + a * 28, -34], [-13 + a * 26, -16], [-15 + a * 30, 8], 1.6], robe); br(c, [[1.6, -36], [2.4, -18], [1.4, 8]], 3.4, 3.4, T([196, 186, 160]), 0); br(c, [[-18, -24], [2, -22.6], [19, -24]], 3.4, 3.4, T([196, 186, 160]), 0); }
      else if (bare) { br(c, [[-13, -38], [0, -20], [12, -2]], 6, 7, T(robe), 0); cloth(c, 20, (a) => [[-13 + a * 5, -38], [a * 5, -20], [12 + a * 4, -2], 0.8], robe); }
      else scales(c, -16, 17, -35, 9, 2, 4.6);
      blob(c, -3, -2, 14, 5, INK(0.4), 4); blob(c, 2, -37, 12, 4, INK(0.55), 3); blob(c, -12, -20, 3, 16, INK(0.35), 4);
    });
    if (!bare && !plate) { // 가슴의 둥근 쇠판(명광개)과 가죽끈
      line(c, [[-7, -38], [-2, -27], [-9, -12]], 1.9, INK(0.5)); line(c, [[-7, -38], [-2, -27], [-9, -12]], 1.3, T(lea, 1.2)); line(c, [[-12, -20], [-3, -18.4], [12.6, -20.4]], 1.7, INK(0.45)); line(c, [[-12, -20], [-3, -18.4], [12.6, -20.4]], 1.2, T(lea, 1.2));
      for (const [x, y, a, b] of [[4.4, -27, 5.4, 6.6], [12.6, -27, 1.6, 5.6]]) { c.beginPath(); c.ellipse(x, y, a + 0.9, b + 0.9, 0, 0, 7); c.fillStyle = T(trim, 0.72); c.fill(); c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fillStyle = T(mx(iron, [190, 190, 196], 0.45)); c.fill(); c.beginPath(); c.ellipse(x, y, a * 0.32, b * 0.32, 0, 0, 7); c.fillStyle = T(trim, 0.9); c.fill(); }
    }
    fill(c, [[-11, -8.6], [0, -5.6], [11, -9], [11.2, -3.4], [0, 0], [-11.2, -3]], T(dark, 1.15)); line(c, [[-11, -8.4], [0, -5.4], [11, -8.8]], 0.5, T(trim, 0.8)); line(c, [[-11.2, -3.2], [0, -0.2], [11.2, -3.6]], 0.5, T(trim, 0.8)); c.beginPath(); c.ellipse(5.6, -4.8, 3, 3.3, 0, 0, 7); c.fillStyle = T(trim, 1.05); c.fill(); c.beginPath(); c.ellipse(5.6, -4.8, 1.4, 1.6, 0, 0, 7); c.fillStyle = T(trim, 0.5); c.fill(); // 허리띠
    { const S = [[-10, -36.4], [-7.4, -43.6], [1, -45], [8.6, -43], [11.4, -36.6], [5, -33.4], [-3, -33.2]]; fill(c, S, T(robe, 1)); clip(c, S, () => { cloth(c, 34, (a, b) => [[-10 + a * 4, -44 + b * 10], [1, -40 + b * 9], [11 - a * 3, -44 + b * 9], 1.1], robe, 0.4); blob(c, 1, -44, 9, 2.6, INK(0.65), 2); }); } // 목에 두른 천
  }, relief: (c) => {
    if (!bare && !plate) scales(c, -16, 17, -35, 9, 2, 4.6, true); else if (plate) for (let i = 0; i < 7; i++) line(c, [[-13 + i * 4.4, -33], [-12 + i * 4, -14], [-14 + i * 4.8, 9]], 1.6, Hc(i % 2 ? 0.8 : -0.8, 0.05, 0.5));
    if (!bare && !plate) { line(c, [[-7, -38], [-2, -27], [-9, -12]], 1.5, Hc(1, 0.3)); line(c, [[-12, -20], [-3, -18.4], [12.6, -20.4]], 1.4, Hc(1, 0.3)); for (const [x, y, a, b] of [[4.4, -27, 5.4, 6.6], [12.6, -27, 1.6, 5.6]]) { const G = c.createRadialGradient(x, y, 0, x, y, b); G.addColorStop(0, Hc(1, 1)); G.addColorStop(0.75, Hc(0.7, 1)); G.addColorStop(1, Hc(0, 1)); c.beginPath(); c.ellipse(x, y, a + 0.9, b + 0.9, 0, 0, 7); c.fillStyle = Hc(0.9, 0.8); c.fill(); c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fillStyle = G; c.fill(); } }
    c.beginPath(); path(c, [[-11, -8.6], [0, -5.6], [11, -9], [11.2, -3.4], [0, 0], [-11.2, -3]]); c.fillStyle = Hc(0.9, 0.2); c.fill(); c.beginPath(); c.ellipse(5.6, -4.8, 3, 3.3, 0, 0, 7); c.fillStyle = Hc(1, 0.95); c.fill();
    c.beginPath(); path(c, [[-10, -36.4], [-7.4, -43.6], [1, -45], [8.6, -43], [11.4, -36.6], [5, -33.4], [-3, -33.2]]); c.fillStyle = Hc(0.8, 0.03); c.fill(); for (let i = 0; i < 5; i++) line(c, [[-10, -42 + i * 1.8], [1, -39.6 + i * 1.7], [11, -42.4 + i * 1.8]], 0.9, Hc(i % 2 ? 1 : -0.4, 0.03, 0.7));
  }, bumps: [[7, -28, 6, 7, 0, 1], [-6, -28, 7, 9, 0, 0.8]] });

  // ── 갑옷 치마: 허벅지를 덮음 ──
  const SK = [[-11.6, -4], [0, -1.6], [10.6, -4.2], [19, 1.6], [26, 8.4], [27.4, 13], [26.4, 24, 1], [17, 27.4], [6, 28.8], [-5, 28], [-13.4, 25, 1], [-13.4, 12]];
  L.push({ id: 'skirt', box: [-18, -7, 31, 34], puff: 6.5, gloss: bare ? 0.1 : 0.5, draw: (c) => {
    fill(c, [[-13.4, 10], [0, 20], [22, 17], [25, 27, 1], [12, 31.4], [0, 33], [-14.4, 30, 1], [-15, 20]], T(robe, 0.86)); cloth(c, 30, (a, b) => [[-13 + a * 36, 18], [-12 + a * 35, 25], [-14 + a * 38, 32], 1], robe, 0.4);
    clip(c, SK, () => { if (bare || plate) { c.fillStyle = T(robe, 0.95); c.fillRect(-20, -8, 52, 40); cloth(c, 44, (a, b) => [[-8 + a * 20, -4], [-10 + a * 32, 12], [-14 + a * 42, 28], 1.4], robe, 0.4); } else { c.save(); c.translate(-2, -2); c.rotate(0.17); scales(c, -18, 34, -8, 34, 2.2, 5); c.restore(); } blob(c, 4, 0, 14, 4, INK(0.5), 4); blob(c, -12, 12, 4, 14, INK(0.35), 4); });
    line(c, SK.slice(3, 11), 1.7, INK(0.55)); line(c, SK.slice(3, 11), 1.1, T(mx(lea, trim, 0.3), 1.15)); line(c, [[2, -1.6], [7, 12], [7.6, 28.4]], 1.7, INK(0.7)); line(c, [[2.9, -1.6], [8, 12], [8.6, 28.4]], 0.7, T(mx(lea, trim, 0.3), 1.1));
  }, relief: (c) => { if (!bare && !plate) clip(c, SK, () => { c.save(); c.translate(-2, -2); c.rotate(0.17); scales(c, -18, 34, -8, 34, 2.2, 5, true); c.restore(); }); else for (let i = 0; i < 8; i++) line(c, [[-8 + i * 2.6, -4], [-10 + i * 4.4, 12], [-14 + i * 5.6, 28]], 1.8, Hc(i % 2 ? 0.9 : -0.9, 0.05, 0.5)); line(c, SK.slice(3, 11), 1.1, Hc(1, 0.3)); line(c, [[2, -1.6], [7, 12], [7.6, 28.4]], 1.4, Hc(-1, 0.2)); }, bumps: [[12, 6, 13, 7, 0.62, 3.4], [-9, 20, 5, 9, 0, -1.6]] });

  // ── 정강이와 장화, 등자 ──
  L.push({ id: 'leg', box: [1, 8, 34, 52], puff: 4.6, gloss: 0.35, draw: (c) => {
    const B = [[16, 10], [26.6, 11], [26.2, 20], [22.6, 29], [19.4, 37], [20.6, 41], [27.4, 43.2], [30.8, 45.8], [29, 48.4], [18, 48.4], [11.6, 47.6], [10.6, 42], [11.6, 35], [13, 24]]; fill(c, B, T([46, 36, 32])); clip(c, B, () => { cloth(c, 26, (a, b) => [[14 + a * 12, 14 + b * 24], [13 + a * 11, 22 + b * 22], [12 + a * 10, 28 + b * 18], 0.9], [46, 36, 32], 0.4); c.fillStyle = INK(0.7); c.fillRect(6, 47.2, 28, 4); });
    if (!bare) { const G = [[17, 13], [26, 13.6], [25.6, 20], [22.2, 29], [19.4, 36], [14.6, 34.6], [15.6, 24]]; fill(c, G, T(iron, 0.95)); line(c, [[21.8, 14], [20.6, 24], [17.4, 35]], 0.5, INK(0.5)); for (const y of [18, 25, 31.4]) line(c, [[14.4 - (y - 31) * 0.12, y], [24.4 - (y - 18) * 0.36, y + 0.9]], 0.8, T(lea, 1)); c.beginPath(); c.ellipse(23, 13.4, 4.2, 4.6, -0.4, 0, 7); c.fillStyle = T(iron, 1.05); c.fill(); c.beginPath(); c.ellipse(23.4, 13, 2, 2.2, -0.4, 0, 7); c.fillStyle = T(trim, 0.9); c.fill(); }
    line(c, [[16.4, 50.4], [15.4, 42], [19, 35.6], [22.8, 42], [22.6, 50.4]], 0.9, T(trim, 0.7)); line(c, [[14.6, 49.6], [24.6, 49.6]], 1.5, T(trim, 0.6));
  }, relief: (c) => { if (!bare) { c.beginPath(); path(c, [[17, 13], [26, 13.6], [25.6, 20], [22.2, 29], [19.4, 36], [14.6, 34.6], [15.6, 24]]); c.fillStyle = Hc(0.8, 0.85); c.fill(); line(c, [[21.8, 14], [20.6, 24], [17.4, 35]], 0.9, Hc(1, 1)); c.beginPath(); c.ellipse(23, 13.4, 4.2, 4.6, -0.4, 0, 7); c.fillStyle = Hc(1, 0.95); c.fill(); } line(c, [[12, 42], [18, 43], [24, 44]], 1, Hc(-1, 0.3, 0.7)); }, bumps: [[24, 45, 5, 2.4, 0.2, 0.8]] });

  // ── 팔: 어깨 (0,0), 팔꿈치 19.5, 주먹 40. 곧게 그림 ──
  const ARM = [[-3, -5.4], [3.4, -5.4], [6.2, 0], [6.3, 8], [5.6, 15], [5, 20], [4.8, 26], [3.6, 34], [3.3, 36.6], [4.1, 39], [3.6, 43], [0.4, 44.6], [-3, 43.4], [-3.9, 40], [-3.1, 36.6], [-3.5, 32], [-5, 25], [-5.4, 19], [-6.2, 12], [-6.4, 2]];
  L.push({ id: 'arm', box: [-9, -8, 9, 46], puff: 4.4, gloss: 0.2, draw: (c) => {
    clip(c, ARM, () => { c.fillStyle = bare ? T(skin, 0.9) : T(robe, 1); c.fillRect(-9, -8, 18, 30); if (!bare) cloth(c, 34, (a, b) => [[-7 + a * 14, -4 + b * 16], [-6 + a * 12, 2 + b * 16], [-7 + a * 14, 6 + b * 16], 1.1], robe, 0.4); c.fillStyle = bare ? T(skin, 0.9) : T(plate ? iron : lea, plate ? 1 : 1.15); c.fillRect(-9, 19.6, 18, 17.4); if (!bare) { for (const y of [21, 24.6, 28.2, 31.8, 35]) line(c, [[-6, y], [0, y + 0.8], [6, y]], 0.5, INK(0.6)); br(c, [[1.4, 20.6], [1.6, 28], [1, 36]], 2.6, 1.8, T(iron, 1), 0.2); } line(c, [[-6, 19.8], [0, 20.8], [6, 19.8]], 0.9, T(trim, 0.8)); line(c, [[-5, 36], [0, 36.8], [5, 36]], 0.8, T(trim, 0.7));
      c.fillStyle = T(mx(skin, [120, 84, 60], 0.2), 0.92); c.fillRect(-6, 37, 12, 10); for (const x of [-2, -0.2, 1.6]) line(c, [[x, 40.4], [x + 0.2, 44]], 0.4, INK(0.6)); line(c, [[-4, 40.2], [4, 39.8]], 0.35, INK(0.35)); });
  }, relief: (c) => { if (!bare) for (const [y, x] of [[4, 1], [8.4, -1], [12.6, 1], [16.4, 0]]) line(c, [[-6, y], [x, y + 2], [6, y - 0.6]], 1.3, Hc(1, 0.05, 0.6)); if (!bare) { c.fillStyle = Hc(0.7, 0.35); c.fillRect(-5, 20.4, 10, 15.6); br(c, [[1.4, 20.6], [1.6, 28], [1, 36]], 2.4, 1.6, Hc(1, 0.9), 0.2); } for (const x of [-2.9, -1.1, 0.7, 2.5]) line(c, [[x, 40.4], [x, 43.6]], 1, Hc(1, 0.1, 0.8)); }, bumps: [[1.4, 7, 3.4, 6, 0, 0.7], [0.4, 26, 3, 5, 0, 0.6]] });

  // ── 어깨받이 ──
  L.push({ id: 'pad', box: [-11, -10, 11, 18], puff: 4, gloss: bare ? 0.1 : 0.7, draw: (c) => {
    const col = bare ? robe : iron; for (const [y, w, hh] of [[11, 7.6, 5], [6.6, 8.4, 5.4], [2, 8.6, 5.6], [-2.6, 7.4, 5.6]]) { const P = [[-w, y - hh * 0.4], [-w * 0.6, y - hh], [w * 0.6, y - hh], [w, y - hh * 0.4], [w * 0.92, y + hh * 0.5], [0, y + hh], [-w * 0.92, y + hh * 0.5]]; fill(c, P, INK(0.55)); fill(c, P.map(([x, v]) => [x * 0.97, v - 0.4]), T(col, 0.95 + (2 - y) * 0.012)); line(c, [[-w * 0.9, y + hh * 0.38], [0, y + hh * 0.86], [w * 0.9, y + hh * 0.38]], 0.7, T(trim, 0.85)); if (!bare) for (let i = -3; i <= 3; i++) { c.beginPath(); c.arc(i * w * 0.25, y + hh * (0.52 - i * i * 0.03), 0.42, 0, 7); c.fillStyle = T(trim, 1.1); c.fill(); } }
    c.beginPath(); c.ellipse(0, -4.4, 2.6, 2.4, 0, 0, 7); c.fillStyle = T(trim, 1); c.fill();
  }, relief: (c) => { for (const [y, w, hh] of [[11, 7.6, 5], [6.6, 8.4, 5.4], [2, 8.6, 5.6], [-2.6, 7.4, 5.6]]) { c.beginPath(); path(c, [[-w, y - hh * 0.4], [-w * 0.6, y - hh], [w * 0.6, y - hh], [w, y - hh * 0.4], [w * 0.92, y + hh * 0.5], [0, y + hh], [-w * 0.92, y + hh * 0.5]]); c.fillStyle = lg(c, 0, y - hh, 0, y + hh, [0, Hc(-0.6, 0.6)], [0.7, Hc(0.8, 0.8)], [1, Hc(1, 0.8)]); c.fill(); } c.beginPath(); c.ellipse(0, -4.4, 2.6, 2.4, 0, 0, 7); c.fillStyle = Hc(1, 1); c.fill(); }, deep: 1.3 });

  // ── 망토와 전포 자락: +x로 흐름. 끝은 해지고 찢김 ──
  const drape = (len, w, n) => { const E = []; for (let i = 0; i <= n; i++) { const t = i / n; E.push([len - 1.5 - R() * 2.6 - (R() > 0.80 ? 3 + R() * 6 : 0), -w + t * w * 2]); } return { path: (c) => { c.moveTo(0, -w); c.lineTo(len - 3, -w); for (const [x, y] of E) c.lineTo(x, y); c.lineTo(0, w); c.closePath(); }, folds: Array.from({ length: Math.round(w * 0.42) }, (_, i) => { const t = (i + 0.5) / Math.round(w * 0.42) * 2 - 1; return [t * w * 0.92, (R() - 0.5) * w * 0.3, (R() - 0.5) * w * 0.35]; }) }; };
  for (const [id, len, w, col] of [['cape', 92, 25, robe], ['hem', 46, 13, robe]]) { const S = drape(len, w, id === 'cape' ? 22 : 11); L.push({ id, box: [-1, -w - 1, len + 1, w + 1], puff: 3, soft: 0.9, deep: 1.5, gloss: 0.06, draw: (c) => {
    c.save(); c.beginPath(); S.path(c); c.clip(); c.fillStyle = lg(c, 0, 0, len, 0, [0, T(col, 0.72)], [0.4, T(col, 1)], [1, T(col, 0.86)]); c.fillRect(-2, -w - 2, len + 4, w * 2 + 4); for (const [y, a, b] of S.folds) { br(c, [[0, y], [len * 0.5, y + a], [len, y + b]], 1.4, 3.4, T(col, 0.5, 0.4), 0.6); br(c, [[0, y - 2], [len * 0.5, y + a - 2.6], [len, y + b - 3]], 0.6, 1.8, T(mx(col, [255, 240, 220], 0.16), 1.3, 0.3), 0.6); } cloth(c, 60, (a, b) => { const y = -w + b * 2 * w, x = a * len * 0.7; return [[x, y], [x + 10, y + R() - 0.5], [x + 22, y + R() * 2 - 1], 0.6]; }, col, 0.22);
    line(c, [[0, -w + 1.6], [len, -w + 1.6]], 0.8, T(trim, 0.62, 0.9)); line(c, [[0, w - 1.6], [len, w - 1.6]], 0.8, T(trim, 0.62, 0.9)); blob(c, 0, 0, 9, w, INK(0.5), 6); blob(c, len, 4, 12, w, T([70, 50, 36], 1, 0.45), 6); c.restore();
  }, relief: (c) => { for (const [y, a, b] of S.folds) { line(c, [[0, y], [len * 0.5, y + a], [len, y + b]], w * 0.14, Hc(1, 0.05, 0.9)); line(c, [[0, y + w * 0.17], [len * 0.5, y + a + w * 0.17], [len, y + b + w * 0.17]], w * 0.10, Hc(-1, 0.05, 0.9)); } } }); }

  // ── 머리: 초상을 비스듬히 돌린 것. 목 자리(초상 120,160)가 (0,0) ──
  const W = 248 * HEADK; L.push({ id: 'face', q: 2, box: [-124 * HEADK, -150 * HEADK, 124 * HEADK, 98 * HEADK], puff: 7, soft: 0.8, gloss: 0.12, draw: (c, q) => { const n = Math.round(W * q), I = headCut(g, n), x = I.getContext('2d'), D = x.getImageData(0, 0, n, n), d = D.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; d[i] = l + (d[i] - l) * 0.74 + 2; d[i + 1] = l + (d[i + 1] - l) * 0.74; d[i + 2] = l + (d[i + 2] - l) * 0.74; } x.putImageData(D, 0, 0); c.drawImage(I, -124 * HEADK, -150 * HEADK, W, W); I.width = 0; } });
  if (K.hat === 'pheasant') L.push({ id: 'plume', box: [-1, -3, 78, 3], puff: 1, gloss: 0.3, draw: (c) => { for (let i = 0; i < 150; i++) { const x = 3 + i * 0.49, w = 2.4 * Math.sin(Math.PI * Math.min(1, 0.12 + i / 170)) ** 0.7, k = (Math.floor(i / 6) % 2 ? 0.62 : 1.15) * (0.85 + R() * 0.3); for (const s of [-1, 1]) br(c, [[x, 0], [x + 1.6, s * w * 0.6], [x + 3.6, s * w]], 0.55, 0.12, T([150, 98, 48], k, 0.9), 0.5); } br(c, [[0, 0], [38, 0], [76, 0]], 0.9, 0.25, T([92, 56, 30]), 0); } });
  // ── 무기 ──
  const long = LONG.has(wp), wl = long ? 200 : 92, wh = wl * (long ? 0.066 : 0.1); L.push({ id: 'wp', q: 1.1, box: [0, -wh, wl, wh], wl, long, puff: 1.4, gloss: 0.85, soft: 0.8, draw: (c) => { c.translate(0, -wh); drawWeapon(c, wl, wh * 2, wp, T(robe, 1.1)); } });
  // 고삐
  L.push({ id: 'rein', q: 1, box: [0, -1, 24, 1], gloss: 0.2, draw: (c) => { c.fillStyle = T(lea, 1.1); c.fillRect(0, -0.62, 24, 1.24); } });
  return L;
}
// 멀리 늘어선 군사들: 안개 속 창과 깃발 (한 나라에 한 줄, 가로로 이어 붙임)
export const armyPart = (dye, name, seed) => ({ id: 'army', q: 0.5, box: [0, -72, 300, 8], draw: (c) => {
  const R = rng(seed * 7 + 3), dk = mx(dye, [30, 24, 24], 0.72);
  for (const [n, y, k, a] of [[52, -7, 0.72, 0.62], [44, -2, 0.86, 0.8], [34, 5, 1, 1]]) for (let i = 0; i < n; i++) {
    const x = (i + 0.5 + (R() - 0.5) * 0.8) * 300 / n, z = k * (0.9 + R() * 0.2), col = T(dk, 0.7 + R() * 0.5, a), hr = R() < 0.16; if (x < 5 || x > 295) continue; const y0 = y - (hr ? 10 * z : 0);
    c.strokeStyle = col; c.lineWidth = 0.55; c.beginPath(); c.moveTo(x + 2.4 * z, y0); c.lineTo(x + 2.4 * z + (R() - 0.5) * 4, y0 - (31 + R() * 9) * z); c.stroke(); c.fillStyle = col;
    c.beginPath(); c.ellipse(x, y0 - 18.6 * z, 1.7 * z, 2.1 * z, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 1.9 * z, y0 - 19 * z); c.lineTo(x, y0 - 22.6 * z); c.lineTo(x + 1.9 * z, y0 - 19 * z); c.fill(); c.beginPath(); c.moveTo(x - 3.4 * z, y0 - 14.6 * z); c.quadraticCurveTo(x, y0 - 18 * z, x + 3.4 * z, y0 - 14.6 * z); c.lineTo(x + 3 * z, y0 + 6); c.lineTo(x - 3 * z, y0 + 6); c.fill();
    if (hr) { c.beginPath(); c.ellipse(x + 1, y0 - 1, 8 * z, 5 * z, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x + 5 * z, y0 - 2); c.lineTo(x + 10 * z, y0 - 12 * z); c.lineTo(x + 14 * z, y0 - 9 * z); c.lineTo(x + 9 * z, y0 + 3); c.fill(); }
  }
  for (const [x, z] of [[38, 1], [96, 0.8], [158, 1.06], [214, 0.86], [268, 0.96]]) { // 깃발
    c.strokeStyle = T(dk, 0.7); c.lineWidth = 1; c.beginPath(); c.moveTo(x, 4); c.lineTo(x, -68 * z); c.stroke(); const P = [[x, -66 * z, 1], [x + 8 * z, -67.6 * z], [x + 17 * z, -65 * z, 1], [x + 15.6 * z, -52 * z], [x + 17.4 * z, -38 * z, 1], [x + 8 * z, -40.4 * z], [x, -38 * z, 1]]; fill(c, P, T(mx(dye, [52, 40, 36], 0.42), 1));
    c.font = `800 ${Math.round(12 * z)}px "Noto Serif KR", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(236,222,196,.85)'; c.fillText([...(name || '?')][0], x + 8.4 * z, -52 * z);
  }
} });
// 마른 풀 한 포기: 바람에 눕는 가는 잎
export const reedPart = (gr) => ({ id: 'reed', q: 0.9, box: [-22, -46, 34, 3], draw: (c) => {
  const R = rng(41); for (let i = 0; i < 92; i++) { const x = (R() + R() - 1) * 15, l = (0.30 + 0.70 * R()) * 42 * (1 - Math.abs(x) / 24), d = 2 + R() * 13 + x * 0.25, k = 0.42 + R() * 0.85; br(c, [[x, 2.6 - x * x * 0.018 - R() * 1.6], [x + d * 0.22, -l * 0.55], [x + d, -l]], 0.62 + R() * 0.4, 0.07, T(mx(gr, [150, 120, 78], R() * 0.5), k), 0.35); }
  for (let i = 0; i < 7; i++) { const x = (R() - 0.5) * 12, l = 34 + R() * 10, d = 6 + R() * 10; br(c, [[x, 0], [x + d * 0.3, -l * 0.6], [x + d, -l]], 0.4, 0.2, T(gr, 0.9), 0); for (let j = 0; j < 46; j++) { const v = j / 45, u = 0.74 + v * 0.28, z = (0.7 + 2.3 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1))) * (0.7 + R() * 0.5), sd = R() < 0.35 ? -0.5 : 1, X = x + d * u * u, Y = -l * u; br(c, [[X, Y], [X + z * 0.42 * sd, Y - z * 0.5], [X + z * 0.95 * sd, Y - z * 0.72]], 0.34, 0.07, T(mx(gr, [186, 154, 104], 0.4 + R() * 0.3), 0.62 + R() * 0.6, 0.62), 0.3); } } // 이삭
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = lg(c, 0, -5, 0, 2.4, [0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,1)']); c.fillRect(-22, -5, 56, 9); c.globalCompositeOperation = 'source-over'; // 밑동은 땅에 스며듦
} });

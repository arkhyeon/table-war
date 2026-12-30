// ───────── 기연 그림엽서: <img src="art:site|이름|크기"> ─────────
// 지도에 그리는 것과 같은 붓으로 크게 그린 다음, 하늘과 먼 언덕을 깔아 한 장으로 만듦. 그리는 일은 지도 화면의 그래픽 칩을 빌려 하고, 지도가 없는 화면(첫 화면의 유람첩)에서는 잠깐 하나 만들어 씀
import { addArt } from './art.js';
import { MapGL } from './mapgl.js';
import { U } from '../game/boxart.js';
import { paintWonder, wonderLand } from '../game/wonderart.js';
import { castlePic } from '../game/citysprite.js';

let live = null, own = null, timer = 0;
export const lendGL = (g) => { live = g; };
export const returnGL = (g) => { if (live === g) live = null; };
function baker() {
  if (live && !live.lost && !live.gl.isContextLost()) return live;
  if (!own || own.lost || own.gl.isContextLost()) { const cv = document.createElement('canvas'); cv.width = cv.height = 16; own = new MapGL(cv); }
  clearTimeout(timer); timer = setTimeout(() => { own?.end(); own = null; }, 5000); return own; // 다 쓰면 돌려줌
}
const rgb = (c, a = 1) => `rgba(${c.map((v) => Math.round(v)).join(',')},${a})`, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// 크기: l 큰 엽서(창) · s 작은 엽서(목록) · 끝에 0이 붙으면 아직 못 찾은 곳 (먹으로 덮은 그림자)
const SIZE = { l: [760, 400, 470], s: [300, 200, 226] };
addArt('site', 0, 0, (k, z = 'l') => {
  const dark = z.endsWith('0'), [W, H, q] = SIZE[z[0]] || SIZE.l, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), [near, hill] = wonderLand(k), sea = near[2] > near[0], hz = H * 0.56;
  if (dark) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b2620'); g.addColorStop(1, '#1a1612'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  else {
    let g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#5f8fb6'); g.addColorStop(0.6, '#a9c6d2'); g.addColorStop(1, '#f2e4c4'); c.fillStyle = g; c.fillRect(0, 0, W, hz + 2);
    g = c.createRadialGradient(W * 0.2, H * 0.2, 2, W * 0.2, H * 0.2, H * 0.62); g.addColorStop(0, 'rgba(255,248,222,.85)'); g.addColorStop(0.16, 'rgba(255,240,196,.42)'); g.addColorStop(1, 'rgba(255,236,190,0)'); c.fillStyle = g; c.fillRect(0, 0, W, hz);
    // 구름 몇 점
    let r = [...k].reduce((a, x) => a * 31 + x.charCodeAt(0), 7) % 997; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 4; i++) { const x = rnd() * W, y = H * (0.07 + rnd() * 0.2), w = H * (0.16 + rnd() * 0.2); for (let j = 0; j < 7; j++) { const X = x + (rnd() - 0.5) * w * 1.7, Y = y + (rnd() - 0.5) * w * 0.16, R = w * (0.16 + rnd() * 0.2), G = c.createRadialGradient(X, Y, 0, X, Y, R); G.addColorStop(0, 'rgba(255,255,255,.34)'); G.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = G; c.fillRect(X - R, Y - R, R * 2, R * 2); } }
    // 먼 언덕 두 겹
    for (const [lay, amp, tone] of [[0, 0.13, 0.55], [1, 0.075, 0.22]]) { c.fillStyle = rgb(mix(hill, [206, 214, 214], tone)); c.beginPath(); c.moveTo(0, hz + 2); const a = rnd() * 9, b = rnd() * 9; for (let x = 0; x <= W; x += 6) c.lineTo(x, hz - H * amp * (0.42 + 0.34 * Math.sin((x / W) * 7 + a) + 0.24 * Math.sin((x / W) * 15 + b))); c.lineTo(W, hz + 2); c.fill(); }
    g = c.createLinearGradient(0, hz, 0, H); g.addColorStop(0, rgb(mix(near, [226, 224, 206], sea ? 0.3 : 0.34))); g.addColorStop(0.35, rgb(near)); g.addColorStop(1, rgb(mix(near, [40, 34, 26], 0.42))); c.fillStyle = g; c.fillRect(0, hz, W, H - hz);
  }
  const im = baker().shot(U, (g) => paintWonder(g, k), Math.min(600, Math.round(q * 1.25))), x = (W - q) / 2, y = H * 0.71 - q * 0.575; c.imageSmoothingQuality = 'high';
  if (dark) { const t = document.createElement('canvas'); t.width = im.width; t.height = im.height; const d = t.getContext('2d'); d.drawImage(im, 0, 0); d.globalCompositeOperation = 'source-in'; d.fillStyle = '#4a4034'; d.fillRect(0, 0, t.width, t.height); c.globalAlpha = 0.8; c.drawImage(t, x, y, q, q); c.globalAlpha = 1; } else c.drawImage(im, x, y, q, q);
  const v = c.createRadialGradient(W / 2, H * 0.52, H * 0.5, W / 2, H * 0.52, W * 0.66); v.addColorStop(0, 'rgba(24,14,4,0)'); v.addColorStop(1, 'rgba(24,14,4,.55)'); c.fillStyle = v; c.fillRect(0, 0, W, H); return cv;
});
// 성 모양 미리보기 (꾸미기 창): <img src="art:castle|모양|깃발 색">
addArt('castle', 0, 0, (st, col) => baker().shot(U, (g) => castlePic(g, st, g.rgba(col).slice(0, 3)), 256));

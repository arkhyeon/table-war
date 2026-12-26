// 땅 상태 그림: 지도 위 쌓인 눈·젖음·계절을 작은 그림 한 장(160×100)에 담아 땅 셰이더에 넘김
import { zoneMix, monthOf } from '../game/hex14extra.js';

const W = 160, H = 100, smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// 계절 비중 [봄, 여름, 가을, 겨울]: 한 달씩 겹치며 넘어감 (4월·7월·10월·1월 가운데가 한창)
const seasons = (m) => [3.5, 6.5, 9.5, 0.5].map((c) => { let d = Math.abs(m - c); d = Math.min(d, 12 - d); return 1 - smooth(1, 2, d); });
// 지도마다 한 번: 점마다 걸친 구역 넷과 비중, 위도
const bases = new WeakMap();
function base(grid) {
  let B = bases.get(grid); if (B) return B; const z = new Uint8Array(W * H * 4), w = new Float32Array(W * H * 4), d = new Uint8Array(W * H * 4), pw = grid.wrap ? grid.period : grid.W;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, q = zoneMix(grid, ((x + 0.5) / W) * pw, ((y + 0.5) / H) * grid.H); for (let k = 0; k < 4; k++) { z[o + k] = q.z[k]; w[o + k] = q.w[k]; } d[o] = q.cold * 255; d[o + 2] = smooth(16, 27, Math.abs(q.lat)) * 255; d[o + 3] = q.lat < 0 ? 255 : 0; }
  B = { z, w, cold: d.filter((_, i) => i % 4 === 0), d, k: [1 / pw, 1 / grid.H, 0, 0] }; bases.set(grid, B); return B;
}
// day: 이번 순에서 지난 날수(소수까지) — 날이 흐르는 동안 눈이 조금씩 쌓이고 녹음
export function groundMap(s, grid, day, old) {
  const G = s.gnd, t = Math.round(Math.max(0, Math.min(10, day)) * 5) / 50, key = `${s.turn}|${t}`; if (old && old.key === key && old.g === G) return old;
  const B = base(grid), M = old || { d: B.d.slice(), w: W, h: H, ver: 0, k: B.k, wrap: !!grid.wrap }, v = (a, b) => a.map((x, i) => x + (b[i] - x) * t);
  if (G) { const sn = v(G.sn0, G.sn), wt = v(G.wt0, G.wt), { z, w, cold } = B, d = M.d; for (let i = 0, o = 0; i < W * H; i++, o += 4) { let a = 0, b = 0; for (let k = 0; k < 4; k++) { const q = w[o + k]; if (q) { a += sn[z[o + k]] * q; b += wt[z[o + k]] * q; } } d[o] = (a * cold[i]) / 100; d[o + 1] = b * 2.55; } }
  const m = (((s.turn - 1 + t) / 3) % 12 + 12) % 12; M.sn = seasons(m); M.ss = seasons((m + 6) % 12); M.key = key; M.g = G; M.ver++; return M;
}
export const seasonName = (s, lat = 40) => ['봄', '여름', '가을', '겨울'][Math.floor((((lat < 0 ? monthOf(s) + 6 : monthOf(s)) + 10) % 12) / 3)];

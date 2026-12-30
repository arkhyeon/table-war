// ───────── 수호성: 도읍에서 가장 가까운 성 셋(관문 빼고). 그 가운데 도읍과 주인이 같은 성마다 도읍이 받는 공성 피해 −25% ─────────
// 성을 건너뛰고 도읍만 치는 것을 막는 규칙. 자리는 지도가 정하므로 판 내내 바뀌지 않음 — 둘레 성부터 빼앗으면 도읍이 약해지고, 내 도읍도 둘레 성을 쥐고 있으면 든든함
// 실제 싸움(hex14.js) · 승산 셈(hex14odds.js) · 컴퓨터의 표적 고르기(hex14ai.js)가 모두 이 파일을 씀
export const RING_N = 3, RING_CUT = 0.25, RING_R = 14;
const memo = new WeakMap(); // 지도마다 한 번만 셈
export function ringIds(s, grid, c) {
  let m = memo.get(grid); if (!m) memo.set(grid, (m = new Map()));
  const e = m.get(c.id); if (e && e.n === s.castles.length && e.t === c.tile) return e.ids;
  const R = RING_R * (grid.k || 1), ids = s.castles.filter((x) => x.id !== c.id && x.kind !== 'pass').map((x) => [grid.dist(x.tile, c.tile), x.id]).filter(([d]) => d <= R).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, RING_N).map(([, id]) => id);
  m.set(c.id, { n: s.castles.length, t: c.tile, ids }); return ids;
}
// 도읍 c를 지금 지키고 있는 수호성들
export const ringHeld = (s, grid, c) => (c.capital && c.kind !== 'pass' && c.owner !== null && c.owner >= 0 ? ringIds(s, grid, c).filter((id) => s.castles[id].owner === c.owner) : []);
// 도읍이 받는 피해에 곱하는 값 (셋 다 있으면 0.25)
export const ringCut = (s, grid, c) => (c.capital ? 1 - RING_CUT * ringHeld(s, grid, c).length : 1);
// 이 성이 수호성인 도읍: own이면 같은 세력의 도읍만
export const ringOf = (s, grid, c) => (c.kind === 'pass' ? [] : s.castles.filter((x) => x.capital && x.id !== c.id && x.owner !== null && x.owner >= 0 && grid.dist(x.tile, c.tile) <= RING_R * (grid.k || 1) && ringIds(s, grid, x).includes(c.id)));

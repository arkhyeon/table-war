// ───────── 시작 화면: 이 나라로 하면 얼마나 어려운가 ─────────
// 삼국지 200년을 가상 플레이어로 나라마다 60순씩 여러 판 돌린 결과에 맞춘 어림: 내 힘(성·병력·장수) ÷ 가까운 이웃 가운데 가장 센 나라의 힘
import { buildGrid } from './hex14.js';

export const RANKS = [
  { name: '쉬움', color: '#7fcf83' },
  { name: '보통', color: '#e3c26a' },
  { name: '어려움', color: '#ee9355' },
  { name: '매우 어려움', color: '#ee6a5c' },
];

// 나라의 힘: 성 병력(만) + 성마다 1.5 + 이름난 장수(통솔·무력 평균 80 이상)마다 1
function mightOf(s) {
  const m = s.nations.map(() => 0);
  for (const c of s.castles) if (c.owner !== null && c.owner >= 0) m[c.owner] += c.troops / 1e4 + (c.kind === 'pass' ? 0 : 1.5);
  for (const g of Object.values(s.generals)) if (g.status === 'active' && g.nation !== null && g.nation >= 0 && (g.war + g.lead) / 2 >= 80) m[g.nation] += 1;
  return m;
}

// { 나라 번호: { level: 0~3, ratio } }
export function rankNations(s, world) {
  const grid = buildGrid(world), m = mightOf(s), n = s.nations.length, R = 9 * (grid.k || 1);
  const own = s.nations.map(() => []);
  for (const c of s.castles) if (c.owner !== null && c.owner >= 0 && c.kind !== 'pass') own[c.owner].push(c);
  const out = {};
  for (let a = 0; a < n; a++) {
    if (!own[a].length) continue;
    let top = 0;
    for (let b = 0; b < n; b++) {
      if (b === a || !own[b].length || m[b] <= top) continue;
      if (own[a].some((x) => own[b].some((y) => grid.dist(x.tile, y.tile) <= R))) top = m[b];
    }
    const ratio = m[a] / Math.max(top, 1);
    let lv = ratio >= 0.75 ? 0 : ratio >= 0.5 ? 1 : ratio >= 0.2 ? 2 : 3;
    if (own[a].length <= 2) lv = Math.max(lv, 1); // 성이 한두 곳이면 한 번 지면 끝이라 쉬움은 아님
    out[a] = { level: lv, ratio };
  }
  return out;
}

// ───────── 세계 정복의 규칙: 도읍이 떨어지면 그 나라가 무너짐 ─────────
// 나라가 쉰 곳을 넘어 성을 하나하나 다 빼앗기엔 너무 김 → 도읍을 빼앗으면 남은 성이 따라 항복하고 장수 여럿이 빼앗은 쪽으로 넘어감
// 컴퓨터 나라끼리도 같아서 판이 길어질수록 이웃을 삼킨 강국이 생김. 우리 도읍이 떨어질 때는 그렇지 않음 (도읍을 옮길 뿐)
// 작은 나라(남은 성 4곳까지)는 통째로, 큰 나라는 떨어진 도읍에서 가까운 절반. 남은 절반은 새 도읍을 세우고 버티므로 다시 도읍을 쳐야 함
import { log, nearestCastle, districtTiles } from './hex14.js';
import { rescue } from './hex14fate.js';
import { makeRng } from './rng.js';

export const FALL_ALL = 4, FALL_SHARE = 0.5, FALL_JOIN = 0.6;
// 도읍이 떨어지면 따라 항복할 성들 (at: 도읍)
export function fallsWith(s, grid, nid, at) {
  const L = s.castles.filter((c) => c.owner === nid && c !== at && c.kind !== 'pass').map((c) => [grid.dist(c.tile, at.tile), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  return L.length <= FALL_ALL ? L : L.slice(0, Math.max(FALL_ALL, Math.ceil(L.length * FALL_SHARE)));
}

export function collapse(s, grid, nid, at, by) {
  const n = s.nations[nid], L = fallsWith(s, grid, nid, at), me = by === s.playerId; if (!L.length || nid === s.playerId) return;
  const rng = makeRng(`fall:${s.seed}:${s.turn}:${nid}`), all = !s.castles.some((c) => c.owner === nid && c.kind !== 'pass' && !L.includes(c)), took = new Set(L.map((c) => c.id)), D = districtTiles(s), joined = [];
  if (all) for (const c of s.castles) if (c.owner === nid && c.kind === 'pass') { c.owner = by; s.owner[c.tile] = by; }
  for (const c of L) {
    c.owner = by; c.capital = false; c.bandit = null; c.troops = Math.max(1500, Math.round(c.troops * 0.5)); delete c.hurt;
    for (const t of D[c.id]) if (s.owner[t] === nid) s.owner[t] = by; s.owner[c.tile] = by; rescue(s, c, by);
    if (me) s.fx.push({ type: 'capture', tile: c.tile, text: `${c.name} 항복` });
  }
  for (const g of Object.values(s.generals)) {
    if (g.nation !== nid || g.status !== 'active' || g.unit != null || !took.has(g.castle)) continue; // 들판에 나간 부대는 그대로
    if (!g.ruler && rng() < FALL_JOIN) { Object.assign(g, { nation: by, meritAt: g.merit || 0, unit: null }); joined.push(g); continue; }
    const home = all ? null : nearestCastle(s, grid, s.castles[g.castle].tile, nid); if (home) g.castle = home.id; else Object.assign(g, { status: 'free', nation: null, unit: null });
  }
  for (const u of s.units) if (u.nation === by && u.order?.kind === 'castle' && took.has(u.order.id) && !u.path.length) u.order = null;
  const nm = (A, k) => A.slice(0, k).map((x) => x.name).join('·') + (A.length > k ? ` 등 ${A.length}` : ''), text = `도읍 ${at.name}이(가) 함락되자 ${nm(L, 4)}${L.length > 4 ? '곳' : ''}이(가) 함께 항복했습니다.${joined.length ? ` ${nm(joined, 3)}${joined.length > 3 ? '명' : ''}이(가) ${me ? '우리' : s.nations[by].name} 휘하에 합류했습니다.` : ''}${all ? '' : ` ${n.name}은(는) 남은 성으로 퇴각해 새 도읍을 세웁니다.`}`;
  log(s, `🏳️ ${n.name}: ${text}`, 'capture', [by, nid]);
  if (me) (s.eventsQ ||= []).push({ title: all ? `🏳️ ${n.name} 멸망` : `🏳️ ${n.name}의 절반이 항복`, text, faces: joined.slice(0, 5).map((g) => g.name), nations: [by], tile: at.tile });
}

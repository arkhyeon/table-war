// ───────── 안개 자동 정찰 ─────────
// 켜 둔 부대(u.scout: 1 살피는 중 · 2 돌아오는 중)는 못 본 땅 가운데 가깝고 넓게 트인 쪽으로 스스로 감. 센 적이 보이면 피해 달아나고, 더 볼 곳이 없으면 가까운 내 성으로 돌아옴
import { log, order, sortie, fogOn, sightOf, enemy, nearestCastle, gensOf, moveCost } from './hex14.js';
import { siteOpen } from './hex14sites.js';

export const SCOUT_TROOPS = 1000, SCOUT_LIGHT = 3000, SCOUT_SPEED = 1.5; // 3천 이하 정찰대는 가벼워 1.5배 빠름
export const canScout = (s) => fogOn(s) && s.opts?.rememberExplored !== false && !!s.seen;
const scary = (s, grid, u) => { const v = sightOf(s, grid); return s.units.filter((x) => v[x.tile] && enemy(s, u.nation, x.nation) && !x.routed && x.troops > u.troops * 0.5).map((x) => x.tile); };
// 다음에 볼 곳(look)과 거기까지 적을 피해 가는 길. 볼 곳이 없으면 가까운 내 성(home), 그것도 막혔으면 적에게서 먼 자리(flee). 아는 땅만 걸어 나가며(바다는 얕은 물만) 둘레 두 칸에 못 본 칸이 많고 가까운 자리를 고름
export function scoutAim(s, grid, u, back = false, R = 4) {
  if (!s.seen) return null; const seen = s.seen, foes = scary(s, grid, u), shut = new Set(), home = s.castles.filter((c) => c.owner === u.nation).map((c) => c.tile);
  for (const c of s.castles) if (c.owner !== u.nation) { shut.add(c.tile); if (c.owner !== null && enemy(s, u.nation, c.owner)) for (const j of grid.nb[c.tile]) shut.add(j); }
  const others = s.units.filter((x) => x !== u && x.id !== u.id && x.nation === u.nation && x.scout && x.order?.kind === 'tile').map((x) => x.order.id);
  const lure = new Set((s.sites || []).filter((x) => u.nation === s.playerId && siteOpen(s, x) && !others.includes(x.tile)).map((x) => x.tile)), top = lure.size ? 34 : 19; // 눈에 띈 기연이 있으면 웬만하면 거기부터 들름
  const near = new Map(), n1 = (t) => { let v = near.get(t); if (v === undefined) { v = seen[t] ? 0 : 1; for (const j of grid.nb[t]) if (!seen[j]) v++; near.set(t, v); } return v; }, dark = (t) => { let v = n1(t); for (const j of grid.nb[t]) v += n1(j); return v / 2.6; }; // 대략 둘레 두 칸의 못 본 칸 수
  const G = new Map([[u.tile, 0]]), from = new Map(), done = new Set(), B = [[u.tile]]; let best = null, bv = 0, hm = null, fl = null, fv = -1e9; const inn = new Set(home);
  for (let b = 0; b < B.length && b < 110; b++) for (const t of B[b] || []) { // 반 칸 단위 양동이로 가까운 칸부터
    if (done.has(t)) continue; const d = G.get(t); if (best !== null && top / (d + 5) < bv) { b = 1e9; break; } done.add(t); // 더 멀리 나가 봐야 이보다 나을 수 없음
    if (inn.has(t) && t !== u.tile && hm === null) { hm = t; if (back) break; }
    if (foes.length && t !== u.tile && d <= 9) { const v = Math.min(9, ...foes.map((f) => grid.dist(f, t))) - d * 0.15; if (v > fv) { fv = v; fl = t; } }
    if (t !== u.tile && !back && lure.has(t)) { const v = 34 / (d + 5); if (v > bv) { bv = v; best = t; } }
    if (t !== u.tile && !back) { const g = dark(t); if (g >= 2) { const h = home.length ? Math.min(...home.map((c) => grid.dist(c, t))) : 0, v = (g / (d + h * 0.5 + 5)) * (others.some((o) => grid.dist(o, t) < 9) ? 0.35 : 1); if (v > bv) { bv = v; best = t; } } }
    if (!seen[t]) continue; // 못 본 칸 너머는 짐작하지 않음
    for (const j of grid.nb[t]) {
      if (done.has(j) || !(grid.passable(j) || grid.water[j]) || shut.has(j) || foes.some((f) => { const x = grid.dist(f, j); return x <= R && x <= grid.dist(f, t); })) continue;
      const g = d + moveCost(grid, t, j, s, u); if (g < (G.get(j) ?? 1e9)) { G.set(j, g); from.set(j, t); const i = Math.max(b, Math.round(g * 2)); (B[i] ||= []).push(j); }
    }
  }
  const kind = best !== null ? 'look' : hm !== null ? 'home' : fl !== null ? 'flee' : null, to = best ?? hm ?? fl; if (!kind) return foes.length && R > 1 ? scoutAim(s, grid, u, back, R - 1) : null; // 둘러싸였으면 틈을 좁게 잡아 빠져나감
  const path = []; for (let t = to; t !== u.tile; t = from.get(t)) path.unshift(t); return { t: to, path, kind };
}
const go = (s, grid, u, back = u.scout === 2) => {
  const a = scoutAim(s, grid, u, back); if (!a) return null; const c = a.kind === 'home' && s.castles.find((x) => x.tile === a.t);
  if (!order(s, grid, u, c ? 'castle' : 'tile', c ? c.id : a.t).ok) return null; u.path = a.path; u.scout = back || a.kind === 'home' ? 2 : 1; return { ...a, c };
};
// 하루에 한 번: 가던 곳이 아직 어두우면 계속 가고, 다 보였거나 막혔거나 앞에 적이 있으면 새로 고름
export function scoutDay(s, grid) {
  for (const u of s.units) {
    if (!u.scout) continue; if (!canScout(s) || u.routed || u.dead) { delete u.scout; continue; }
    const at = u.path.length ? u.path[u.path.length - 1] : null, foes = scary(s, grid, u), was = u.scout;
    if (at !== null && (was === 2 || [at, ...grid.nb[at]].some((j) => !s.seen[j])) && !(u.stuck > 1) && !foes.some((f) => grid.dist(f, u.tile) <= 5)) continue;
    const a = go(s, grid, u); if (a?.kind === 'home' && was !== 2 && !foes.length) log(s, `🧭 ${gensOf(s, u.gens)[0]?.name || ''} 정찰대가 정찰을 마치고 ${a.c.name}(으)로 귀환합니다.`, 'info', [u.nation]);
    if (a) { if (a.kind !== 'look' && foes.length && was !== 2) u.scout = 1; continue; } // 적 때문에 물러나는 것이면 나중에 다시 살피러 감
    const h = nearestCastle(s, grid, u.tile, u.nation); if (h && order(s, grid, u, 'castle', h.id).ok) u.scout = 2; else delete u.scout;
  }
}
export function startScout(s, grid, u) {
  if (!canScout(s)) return { ok: false, msg: '지도가 모두 공개되어 정찰할 곳이 없습니다.' };
  if (scoutAim(s, grid, u)?.kind !== 'look') return { ok: false, msg: '도달할 수 있는 곳은 모두 정찰했습니다.' };
  u.queue = []; go(s, grid, u, false);
  return { ok: true, msg: `🧭 ${gensOf(s, u.gens)[0]?.name} 부대가 안개 속을 정찰합니다. 강한 적은 피하고, 정찰을 마치면 귀환합니다` };
}
// 싸움에 가장 덜 아쉬운 장수부터: 무력·통솔·지력 가운데 가장 높은 것이 낮은 사람
const use = (g) => Math.max(g.war, g.lead, g.intel) + (g.war + g.lead + g.intel) / 100;
// 그 성에서 정찰 보낼 장수: 맡은 일 없고 싸움에 가장 덜 아쉬운 사람부터 (임금은 맨 나중)
export function scoutFrom(s, c) {
  const busy = new Set(Object.values(c.jobs || {})), w = (x) => (x.ruler ? 1e4 : 0) + (busy.has(x.id) ? 1e3 : 0) + use(x);
  return Object.values(s.generals).filter((g) => g.castle === c.id && g.nation === c.owner && g.status === 'active' && g.unit == null).sort((a, b) => w(a) - w(b))[0] || null;
}
// 정찰 보내기 추천: 장수가 셋 이상이고 넉넉한 성에서, 맡은 일 없고 싸움에 가장 덜 아쉬운 장수 하나
export function scoutPick(s, grid) {
  if (!canScout(s) || s.units.some((u) => u.nation === s.playerId && u.scout)) return null; let best = null;
  for (const c of s.castles) {
    if (c.owner !== s.playerId || c.founding || c.troops < 5000 || s.units.some((u) => enemy(s, s.playerId, u.nation) && grid.dist(u.tile, c.tile) <= 4)) continue;
    const busy = new Set(Object.values(c.jobs || {})), gs = Object.values(s.generals).filter((g) => g.castle === c.id && g.nation === s.playerId && g.status === 'active' && g.unit == null); if (gs.length < 3) continue;
    const g = gs.filter((x) => !x.ruler && !busy.has(x.id)).sort((a, b) => use(a) - use(b))[0]; if (g && (!best || gs.length > best.n)) best = { c, g, n: gs.length };
  }
  return best && scoutAim(s, grid, { id: -1, nation: s.playerId, gens: [best.g.id], tile: best.c.tile, troops: SCOUT_TROOPS })?.kind === 'look' ? best : null;
}
export function sendScout(s, grid, cid, gid) {
  if (!canScout(s)) return { ok: false, msg: '지도가 모두 공개되어 정찰할 곳이 없습니다.' };
  if (scoutAim(s, grid, { id: -1, nation: s.playerId, gens: [gid], tile: s.castles[cid].tile, troops: SCOUT_TROOPS })?.kind !== 'look') return { ok: false, msg: '도달할 수 있는 곳은 모두 정찰했습니다.' }; // 나가 놓고 갈 곳이 없으면 헛걸음
  const r = sortie(s, grid, cid, [gid], SCOUT_TROOPS); if (!r.ok) return r;
  const q = startScout(s, grid, r.unit); return q.ok ? { ...q, unit: r.unit } : q;
}

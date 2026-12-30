// ───────── 연속 진격과 총공격: 나라가 커진 뒤 부대마다 똑같은 명령을 되풀이하지 않게 ─────────
// 연속 진격(u.march): 성을 빼앗으면 지킬 병사를 남기고, 승산이 「유리」한 다음 성으로 스스로 나아감. 지치거나 칠 곳이 없으면 가까운 성으로 돌아옴. 손수 내린 명령이 먼저
import { log, order, orderNew, sortie, gensOf, nearestCastle, idleUnits, enemy, fogOn, troopsHidden, sightOf, absDay, buildSiege, siegeCost, besieged, summonGeneral, sendFront, commandCap, findPath } from './hex14.js';
import { unitStrike, strikeFrom, roomyKeep, holdBack, bestGens, knownGuard, siegeOdds, wouldBe, party } from './hex14odds.js';
import { pathDays } from './hex14reach.js';
import { stages, roads, finalLeft } from './hex14final.js';
import { might } from './hex14extra.js';
import { ringHeld } from './hex14ring.js';
import { fmtTroops } from './format.js';

const nameOf = (s, u) => gensOf(s, u.gens)[0]?.name || '';
export function setMarch(s, id, on = true) {
  const u = s.units.find((x) => x.id === id); if (!u) return { ok: false, msg: '부대가 없습니다.' };
  if (on) { u.march = 1; delete u.scout; } else delete u.march;
  return { ok: true, msg: on ? `🔁 ${nameOf(s, u)} 부대가 연속 진격을 시작합니다` : `${nameOf(s, u)} 부대가 대기합니다` };
}
const WAIT = 4; // 칠 곳이 없을 때 사기를 채우며 기다려 보는 날
// 스스로 고른 목표(u.aim = [성, 그때의 주인, 그때의 수비])를 그새 다른 나라가 차지했거나 수비가 크게 늘어 「무리」가 됐으면 그 성. 손수 내린 명령과 결전의 성은 그대로 둠
// (직접 해 보니, 치러 가던 성을 거란 5만 대군이 먼저 차지했는데도 그대로 달려들어 부대를 잃고 뜻밖의 나라와 싸움까지 났음)
const goal = (s, u, c) => { u.aim = [c.id, c.owner, Math.round(c.troops)]; };
function lostAim(s, grid, u) {
  const a = u.aim, o = u.order; if (!a || u.routed || u.queue?.length || o?.kind !== 'castle' || o.id !== a[0] || s.final?.cap === o.id) return null;
  const c = s.castles[o.id]; if (!c || c.owner === u.nation) return null; 
  const eng = engines(s), od = siegeOdds(s, grid, party(s, grid, u, c).map((x) => (x.eng || (x.march && eng) ? { ...x, siege: true } : x)), c); if (!od) return null; // 나갈 때처럼 함께 가는 부대와 성 앞에서 만들 공성병기까지 셈
  if (od.g === 'no' || (c.owner !== a[1] && od.g === 'hard')) return c;
  a[1] = c.owner; return null;
}
const engines = (s, n = 1) => s.nations[s.playerId].gold >= siegeCost(s, s.playerId) * n + 10000; // 공성병기 n대를 만들고도 금 1만이 남나
// 하루에 한 번: 할 일을 마친 부대에 다음 일을 줌
export function marchDay(s, grid) {
  if (s.spectator || !s.units.some((u) => u.march || u.eng || u.aim)) return;
  const pid = s.playerId;
  // 성벽이 남은 성 앞에 닿으면 공성병기를 스스로 만듦 (u.eng: 총공격으로 나간 부대)
  for (const u of s.units) {
    if (!(u.march || u.eng) || u.nation !== pid || u.dead || u.routed || u.siege || u.order?.kind !== 'castle') continue;
    const c = s.castles[u.order.id]; if (c.owner !== pid && enemy(s, pid, c.owner) && c.dur > 300 && grid.dist(u.tile, c.tile) <= 1 && (u.eng === 2 ? s.nations[pid].gold >= siegeCost(s, pid, u.gens) : engines(s)) && buildSiege(s, u.id).ok && u.eng === 2) delete u.eng; // 2: 출진 창에서 「공성병기로 치기」를 고른 부대 (한 번만)
  }
  const idle = new Set(idleUnits(s, grid, pid, true)), now = absDay(s), wait = [];
  const busy = new Map(); for (const u of s.units) if (u.nation === pid && !u.dead && u.order?.kind === 'castle' && s.castles[u.order.id]?.owner !== pid) busy.set(u.order.id, (busy.get(u.order.id) || 0) + u.troops); // 이미 넉넉히 치러 간 성은 다른 부대가 안 감
  for (const u of s.units) {
    if (!(u.march || u.aim) || u.dead) continue; if (u.nation !== pid) { delete u.march; delete u.aim; continue; }
    const L = lostAim(s, grid, u);
    if (L) { u.order = null; u.path = []; const [, was, had = 0] = u.aim, by = L.owner !== was && L.owner !== null ? s.nations[L.owner]?.name : ''; delete u.aim; log(s, `🔁 ${by ? `${by}이(가) ${L.name}을(를) 먼저 점령해` : L.troops > had * 1.25 ? `${L.name}의 수비가 크게 늘어` : `${L.name} 공략 승산이 없어져`} ${nameOf(s, u)} 부대가 공격을 중단했습니다.`, 'info', [pid]); }
    if (!u.march) continue;
    if (u.routed || (!L && !idle.has(u))) { u.march = 1; continue; }
    const tired = u.troops < (u.max || u.troops) * 0.3 || u.troops < 3000, q = tired ? null : unitStrike(s, grid, u, null, (c) => (busy.get(c.id) || 0) > c.troops * 2, engines(s));
    if (q && order(s, grid, u, q.kind, q.x.id).ok) { u.march = 1; if (q.kind === 'castle') goal(s, u, q.x); if (q.kind === 'castle') busy.set(q.x.id, (busy.get(q.x.id) || 0) + u.troops); continue; }
    if (u.march === 1) u.march = now + WAIT;
    if (!tired && now < u.march) { wait.push(u); continue; }
    const h = nearestCastle(s, grid, u.tile, pid); delete u.march; if (h) order(s, grid, u, 'castle', h.id);
    log(s, `🔁 ${nameOf(s, u)} 부대가 ${tired ? '피로 누적으로' : '승산 있는 성이 없어'} 진격을 중단하고 ${h ? `${h.name}(으)로 귀환합니다` : '대기합니다'}.`, 'info', [pid]);
  }
  // 혼자 칠 곳이 없는 진격 부대끼리 힘을 합침: 둘에서 넷이 함께 치면 「유리」한 가까운 성
  if (wait.length >= 2) {
    const k = grid.k || 1, w = wait[0], fin = s.final?.stage === 'war' ? s.final.cap : -1, T = s.castles.filter((c) => c.owner !== pid && enemy(s, pid, c.owner) && !busy.has(c.id) && grid.dist(c.tile, w.tile) <= 9 * k && knownGuard(s, grid, c, pid)).sort((a, b) => (b.id === fin) - (a.id === fin) || grid.dist(a.tile, w.tile) - grid.dist(b.tile, w.tile)).slice(0, 4);
    for (const c of T) {
      const g = wait.map((u) => [Math.round(grid.dist(u.tile, c.tile) / k), u]).filter(([d]) => d <= 9).sort((a, b) => a[0] - b[0]).slice(0, 4); if (g.length < 2) continue; const eng = engines(s, g.length);
      const od = siegeOdds(s, grid, g.map(([d, u]) => ({ ...u, siege: u.siege || eng, from: d - g[0][0] })), c)?.g; if (od !== 'good' && !(c.id === fin && od === 'fair')) continue;
      for (const [, u] of g) if (order(s, grid, u, 'castle', c.id).ok) { u.march = 1; goal(s, u, c); } break;
    }
  }
}

// ── 후방의 쉬는 맹장을 장수가 모자란 전선 성으로 (그 성의 남는 병력을 이끌고 감). 임금과, 성마다 한 명씩은 남김 ──
export function planGens(s, grid, max = 8) {
  const pid = s.playerId, k = grid.k || 1, mine = s.castles.filter((c) => c.owner === pid && !c.founding), foes = s.castles.filter((c) => c.owner !== null && c.owner >= 0 && c.owner !== pid && enemy(s, pid, c.owner)); if (!foes.length) return [];
  const near = new Map(mine.map((c) => [c.id, Math.min(...foes.map((x) => grid.dist(x.tile, c.tile)))])), at = new Map(mine.map((c) => [c.id, []])), S = stages(s, grid); // S: 결전지 (있으면 그리로만)
  for (const g of Object.values(s.generals)) if (g.nation === pid && g.status === 'active' && g.unit == null) at.get(g.castle)?.push(g);
  const front = (S.length ? S : mine.filter((c) => near.get(c.id) <= 6 * k && c.kind !== 'pass' && !besieged(s, grid, c))).map((c) => ({ c, n: at.get(c.id).length + s.units.filter((u) => u.nation === pid && u.transfer && u.order?.kind === 'castle' && u.order.id === c.id).length })).filter((x) => x.n < 3).sort((a, b) => a.n - b.n || b.c.troops - a.c.troops);
  const rear = mine.filter((c) => (S.length ? !S.includes(c) && !besieged(s, grid, c) : near.get(c.id) > 6 * k) && c.troops >= 3000 && !s.units.some((u) => enemy(s, pid, u.nation) && grid.dist(u.tile, c.tile) <= (S.length ? 3 : 6) * k)).flatMap((c) => at.get(c.id).slice().sort((a, b) => might([b]) - might([a])).slice(0, S.length && near.get(c.id) > 6 * k ? undefined : -1).filter((g) => !g.ruler && might([g]) >= 0.85).map((g) => ({ g, c })));
  // 병력이 적은데 장수만 몰린 전선 성에서도, 병력은 많은데 이끌 장수가 없는 성으로 나눔 (병사 5백만 데리고 감)
  const spareF = S.length ? [] : mine.filter((c) => near.get(c.id) <= 6 * k && !rear.some((x) => x.c === c) && !besieged(s, grid, c)).flatMap((c) => at.get(c.id).slice().sort((a, b) => might([b]) - might([a])).slice(0, c.troops < 12000 ? -1 : -2).filter((g) => !g.ruler && might([g]) >= 0.85).map((g) => ({ g, c, few: true })));
  const out = [], used = new Map(); // used: 그 성에서 이미 떼어 준 병력
  for (let pass = 0; pass < 3 && out.length < max; pass++) for (const F of front) {
    if (F.n !== pass || out.length >= max) continue;
    const pick = (L) => L.map((x) => [grid.dist(x.c.tile, F.c.tile) - might([x.g]) * 18, x]).filter(([, x]) => x.c !== F.c && grid.dist(x.c.tile, F.c.tile) <= 40 * k).sort((a, b) => a[0] - b[0])[0]?.[1], r = pick(rear) || (pass === 0 && F.c.troops >= 15000 ? pick(spareF) : null); if (!r) continue;
    if (r.few) { spareF.splice(spareF.indexOf(r), 1); F.n++; out.push({ g: r.g.id, from: r.c.id, to: F.c.id, amt: 1000 }); continue; }
    const spare = r.c.troops - (used.get(r.c.id) || 0) - Math.max(r.c.capital ? 5000 : 2000, S.length ? roomyKeep(s, grid, r.c) : 0), amt = Math.max(1000, Math.min(20000, Math.floor(spare / 1000) * 1000));
    rear.splice(rear.indexOf(r), 1); used.set(r.c.id, (used.get(r.c.id) || 0) + amt); F.n++; out.push({ g: r.g.id, from: r.c.id, to: F.c.id, amt });
  }
  return out;
}
export function sendFrontAll(s, grid) {
  let n = 0, sum = 0, back = 0; const S = stages(s, grid);
  // 결전 때는 들판에서 쉬는 부대도 결전지로 (칠 만한 곳이 바로 곁에 있으면 그대로 둠)
  if (S.length) for (const u of idleUnits(s, grid, s.playerId)) { if (unitStrike(s, grid, u)) continue; const to = S.map((c) => [grid.dist(c.tile, u.tile), c]).sort((a, b) => a[0] - b[0])[0]; if (to[0] <= 30 * (grid.k || 1) && orderNew(s, grid, u, 'castle', to[1].id).ok) back++; }
   const at = new Set(); for (const m of planGens(s, grid)) { const r = summonGeneral(s, grid, m.g, m.to, m.amt); if (r.ok) { n++; sum += m.amt; at.add(s.castles[m.to].name); } }
  const t = sendFront(s, grid, s.playerId), a = n ? `🎖️ 장수 ${n}명이 병사 ${fmtTroops(sum)}을 이끌고 ${[...at].slice(0, 3).join('·')}${at.size > 3 ? ` 등 ${at.size}곳` : ''}(으)로 출발했습니다` : '';
  return n || t.ok || back ? { ok: true, msg: [a, t.ok ? t.msg : '', back ? `⚑ 대기 부대 ${back}개도 집결` : ''].filter(Boolean).join(' · ') } : t;
}

// 총공격이 갈 수 있는 거리(날): 큰 나라는 성 사이가 멀고 겨울엔 눈길이 느려, 스무 날 넘는 길도 나섬
const reach = (s) => (s.castles.filter((c) => c.owner === s.playerId).length >= 12 ? 24 : 15);
// ── 합동 공격: 한 부대로는 버거운 성을 가까운 성들에서 함께 (닿는 날이 엿새 안쪽으로 비슷한 부대만). 「유리」해질 때까지 한 부대씩 더해 봄 ──
function joint(s, grid, c, from, maxN, eng, fin = false) { // fin: 결전의 성 — 기한 안에만 닿으면 멀리서도, 「해볼 만」이면 침 (끝이 나니까). 기한이 두 달 안이면 「힘겨움」이라도
  const pid = s.playerId, k = grid.k || 1, L = [], left = fin ? finalLeft(s) : 0; let best = null;
  for (const m of (fin ? roads(s, grid, from, c, maxN + 4).filter(([d]) => d < Infinity) : from.map((x) => [grid.dist(x.tile, c.tile), x]).filter(([d]) => d <= 14 * k).sort((a, b) => a[0] - b[0])).slice(0, maxN + 2).map(([, x]) => x)) {
    const gs = bestGens(s, m, 3); if (!gs.length) continue; const n = Math.floor(Math.min(commandCap(s, gs), m.troops - Math.max(2000, fin ? holdBack(s, grid, m) : roomyKeep(s, grid, m))) / 1000) * 1000; if (n < 4000) continue; // 본진을 에워싸면 그 안의 대군은 나오지 못하니, 둘레를 도는 적만 막을 만큼 남김
    const path = findPath(s, grid, m.tile, c.tile, pid, !!m.port); if (!path) continue; const u = { ...wouldBe(s, m, gs, n), id: -1 - L.length, siege: eng(L.length + 1) }, days = pathDays(s, grid, u, path);
    if (days > (fin ? Math.min(60, left - 8) : reach(s)) || (L.length && Math.abs(days - L[0].days) > (fin ? 12 : 6))) continue; L.push({ from: m.id, gs, kind: 'castle', id: c.id, n, days, u, eng: u.siege });
    if (L.length < 2 && !fin) continue; const first = Math.min(...L.map((x) => x.days)), od = siegeOdds(s, grid, L.slice().sort((a, b) => a.days - b.days).map((x) => ({ ...x.u, from: x.days - first })), c);
    const out = () => L.map(({ u: _, ...x }) => ({ ...x, od, grp: c.id }));
    if (fin && (!od || od.days === null || first + od.days > left)) { if (L.length >= maxN) return best; continue; } // 기한 안에 못 빼앗음
    if (od?.g === 'good') return out(); if (fin && (od.g === 'fair' || left <= 60)) best = out();
    if (L.length >= maxN) return best;
  }
  return best;
}

// 부대를 이끌 장수가 있는 내 성들
export const staffed = (s, pid) => new Set(Object.values(s.generals).filter((g) => g.nation === pid && g.status === 'active' && g.unit == null).map((g) => g.castle));

// 적이 성에 붙어 있거나, 5칸 안의 적이 수비병의 절반을 넘으면 비우고 나갈 수 없음
const pressed = (s, grid, m, see = () => true) => { let sum = 0; for (const u of s.units) { if (!enemy(s, m.owner, u.nation) || u.routed || !see(u.tile)) continue; const d = grid.dist(u.tile, m.tile); if (d <= 1) return true; if (d <= 5) sum += u.troops; } return sum > m.troops * 0.5; };
// 총공격할 곳이 없을 때 까닭: 전선(적 성 12칸 안)의 내 성을 하나씩 봄
export function assaultWhy(s, grid) {
  const pid = s.playerId, k = grid.k || 1, lead = staffed(s, pid), sight = fogOn(s) || troopsHidden(s) ? sightOf(s, grid) : null, foes = s.castles.filter((c) => c.owner !== pid && enemy(s, pid, c.owner)), R = { front: 0, few: [], gen: [], foe: [], weak: [] };
  for (const m of s.castles) {
    if (m.owner !== pid || m.kind === 'pass' || !foes.some((c) => grid.dist(c.tile, m.tile) <= 12 * k)) continue; R.front++;
    (pressed(s, grid, m, (t) => !sight || !!sight[t]) ? R.foe : m.troops < 5000 ? R.few : !lead.has(m.id) ? R.gen : R.weak).push(m.name);
  }
  return R;
}

// ── 총공격: 쉬는 부대와 전선의 성마다 「유리」하게 칠 만한 적 성을 하나씩 짝지음 (같은 성에는 한 부대). 성을 지킬 병력은 넉넉히 남김 ──
export function assaultPlan(s, grid, max = 16) {
  const pid = s.playerId, k = grid.k || 1, sight = fogOn(s) || troopsHidden(s) ? sightOf(s, grid) : null, see = (t) => !sight || !!sight[t], out = [];
  const busy = new Set(s.units.filter((u) => u.nation === pid && u.order?.kind === 'castle').map((u) => u.order.id));
  let eng = 0; // 공성병기를 만들어야 「유리」한 부대 수 (금이 되는 만큼만)
  for (const u of idleUnits(s, grid, pid)) {
    const skip = (c) => busy.has(c.id), a = unitStrike(s, grid, u, null, skip), q = a || (engines(s, eng + 1) ? unitStrike(s, grid, u, null, skip, true) : null); if (!q) continue;
    if (!a) eng++; if (q.kind === 'castle') busy.add(q.x.id); out.push({ u: u.id, gs: u.gens, kind: q.kind, id: q.x.id, n: u.troops, days: q.days, od: q.od, eng: !a });
  }
  const foes = s.castles.filter((c) => c.owner !== pid && enemy(s, pid, c.owner) && !busy.has(c.id) && knownGuard(s, grid, c, pid));
  const lead = staffed(s, pid), from = s.castles.filter((m) => m.owner === pid && m.troops >= 5000 && lead.has(m.id)).map((m) => [m, Math.min(99, ...foes.map((c) => grid.dist(c.tile, m.tile)))]).filter(([m, d]) => d <= 12 * k && !pressed(s, grid, m, see)).sort((a, b) => Math.max(6 * k, a[1]) - Math.max(6 * k, b[1]) || b[0].troops - a[0].troops).slice(0, max); // 전선(6칸 안)부터, 그 안에서는 병력이 많은 성부터
  const used = new Set(), team = (c, n, L = null) => { const g = joint(s, grid, c, (L || from.map(([m]) => m)).filter((m) => !used.has(m.id)), n, (q) => c.dur > 300 && engines(s, eng + q), !!L); if (!g) return; busy.add(c.id); for (const r of g) { used.add(r.from); if (r.eng) eng++; out.push(r); } };
  const F = s.final?.stage === 'war' ? s.castles[s.final.cap] : null, S = F ? stages(s, grid) : []; if (F && foes.includes(F)) { const L = s.castles.filter((m) => m.owner === pid && m.troops >= 8000 && lead.has(m.id) && !besieged(s, grid, m)); team(F, 8, L); if (!busy.has(F.id)) for (const id of ringHeld(s, grid, F)) if (foes.includes(s.castles[id])) team(s.castles[id], 5, L); } // 결전이면 맹주의 도읍부터, 아직 버거우면 그 수호성부터
  for (const [m] of from) {
    if (used.has(m.id)) continue;
    const gs = bestGens(s, m, 3); if (!gs.length) continue; const keep = Math.max(2000, roomyKeep(s, grid, m)); let best = null;
    const toF = (x) => (F ? grid.dist(x.tile, F.tile) / k : 0); // 결전 때는 적의 도읍으로 가는 길목부터
    const hold = S.includes(m) && foes.includes(F); // 결전지에 모은 병력은 본진 쪽으로 나아가는 성만 침 (엉뚱한 데 흩어지지 않게)
    for (const c of foes.filter((x) => !busy.has(x.id) && (!hold || toF(x) < toF(m))).map((x) => [x, grid.dist(x.tile, m.tile)]).filter(([, d]) => d <= 14 * k).sort((a, b) => a[1] - b[1] + (toF(a[0]) - toF(b[0])) * k * 0.7).slice(0, F ? 5 : 3).map(([x]) => x)) {
      let x = strikeFrom(s, grid, m, 'castle', c.id, keep), e = false; if ((!x || x.od.g !== 'good' || x.od.days > 9) && c.dur > 300 && engines(s, eng + 1)) { const y = strikeFrom(s, grid, m, 'castle', c.id, keep, false, true); if (y?.od.g === 'good') { x = y; e = true; } }
      if (!x || x.od.g !== 'good' || x.days > reach(s)) continue;
      const v = x.days + x.od.days * 0.5 + x.od.loss / 1500 + toF(c) * 1.4; if (!best || v < best.v) best = { from: m.id, gs, kind: 'castle', id: c.id, n: x.n, days: x.days, od: x.od, v, eng: e };
    }
    if (best) { busy.add(best.id); used.add(m.id); if (best.eng) eng++; out.push(best); }
  }
  // 남은 성끼리 힘을 모음
  const rest = from.filter(([m]) => !used.has(m.id)); if (rest.length >= 2) for (const c of foes.filter((x) => !busy.has(x.id)).map((x) => [x, Math.min(...rest.map(([m]) => grid.dist(m.tile, x.tile)))]).filter(([, d]) => d <= 10 * k).sort((a, b) => a[1] - b[1]).slice(0, 5).map(([x]) => x)) if (from.filter(([m]) => !used.has(m.id)).length >= 2) team(c, 3);
  return out.sort((a, b) => a.days - b.days);
}
// 한 성의 병력으로는 모자랄 때: 두세 성이 힘을 모으면 「유리」해지는 적 성 하나의 편성 (할 일 목록이 권함). 옥새 쟁탈·패왕 타도에서는 이겨야 하는 성부터 봄
export function teamTip(s, grid) {
  const pid = s.playerId, k = grid.k || 1, sight = fogOn(s) || troopsHidden(s) ? sightOf(s, grid) : null, lead = staffed(s, pid), mark = ['seal', 'giant'].includes(s.rogue?.field) ? s.rogue.mark : -1, guard = mark >= 0 ? ringHeld(s, grid, s.castles[mark]) : [];
  const from = s.castles.filter((m) => m.owner === pid && m.troops >= 6000 && lead.has(m.id) && !pressed(s, grid, m, (t) => !sight || !!sight[t])); if (from.length < 2) return null;
  const busy = new Set(s.units.filter((u) => u.nation === pid && u.order?.kind === 'castle').map((u) => u.order.id)), far = (c) => from.map((m) => grid.dist(m.tile, c.tile)).sort((a, b) => a - b)[1]; // 두 번째로 가까운 내 성까지: 둘은 모여야 하니까
  const foes = s.castles.filter((c) => c.owner !== pid && enemy(s, pid, c.owner) && !busy.has(c.id)).map((c) => [c, c.id === mark ? 0 : far(c) * (guard.includes(c.id) ? 0.5 : 1)]).filter(([c, d]) => d <= 10 * k && knownGuard(s, grid, c, pid)).sort((a, b) => a[1] - b[1]).slice(0, 5);
  for (const [c] of foes) { const g = joint(s, grid, c, from, 3, (q) => c.dur > 300 && engines(s, q)); if (g) return g; }
  return null;
}
export function assaultGo(s, grid, rows, march = true) {
  let n = 0, sum = 0, one = '';
  for (const r of rows) {
    let u = r.u !== undefined ? s.units.find((x) => x.id === r.u) : null;
    if (!u) { const T = r.kind === 'castle' ? s.castles[r.id] : null, q = T && sortie(s, grid, r.from, r.gs, r.n, false, T.tile); if (!q?.ok) continue; u = q.unit; }
    if (!orderNew(s, grid, u, r.kind, r.id).ok) continue;
    if (r.kind === 'castle') goal(s, u, s.castles[r.id]); if (march) u.march = 1; if (r.eng) u.eng = 1; n++; sum += u.troops; one = `${nameOf(s, u)} 부대 ${fmtTroops(u.troops)}이 ${r.kind === 'castle' ? s.castles[r.id].name : '적 부대'}(으)로 진격합니다!`;
  }
  return n ? { ok: true, msg: n === 1 ? `🔥 ${one}` : `🔥 ${n}부대 ${fmtTroops(sum)}이 일제히 진격합니다!` } : { ok: false, msg: '출진할 수 있는 부대가 없습니다.' };
}

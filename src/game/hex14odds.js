// 싸우기 전에 어림하기: 성을 치면 어떻게 될지(승산·며칠·잃을 병사), 포위된 성이 며칠 버틸지, 들판 싸움이 어떨지.
// 실제 싸움(hex14.js stepDay)과 같은 식을 운(±10%·일기토) 없이, 전법과 계략은 하루 평균으로 쳐서 하루씩 돌려 봄. 판은 바꾸지 않음
import { unitStats, gensOf, fogOn, troopsHidden, sightOf, enemy, commandCap, findPath, cardHit, mazeOn, MAZE, siegeCost, dragOf, DEF14, ARROW, farFrom, FAR_LOSS } from './hex14.js';
import { weatherAt, groundAt, fireMult, tacMean, tacRate, seeRate, plotPow, ace, lineUp, PLOT, DIG } from './hex14extra.js';
import { isOutlaw } from './hex14outlaw.js';
import { pathDays } from './hex14reach.js';
import { t14, castleGens, castleStats } from './hex14traits.js';
import { rm } from './hex14mod.js';
import { stand } from './hex14final.js';
import { ringCut } from './hex14ring.js';
import { bl, lv, topOf } from './hex14build.js';
import { ROLES, jobGen } from './hex14gov.js';
import { hasPolicy } from './hex14policy.js';
import { fallsWith } from './hex14world.js';
import { T } from './rules.js';

export const GRADES = {
  good: { t: '유리', c: '#9be88c', bg: 'rgba(22,74,34,0.94)' },
  fair: { t: '해볼 만', c: '#ffe066', bg: 'rgba(84,62,8,0.94)' },
  hard: { t: '힘겨움', c: '#ffb46b', bg: 'rgba(104,48,8,0.94)' },
  no: { t: '무리', c: '#ffc2b4', bg: 'rgba(110,20,14,0.94)' },
};
const afloat = (s, grid, u) => (grid.sea[u.tile] ? (t14(gensOf(s, u.gens), '수군') ? 1 + t14(gensOf(s, u.gens), '수군') : u.ships || hasPolicy(s, u.nation, 'navy') ? 1 : 0.75) + 0.15 * Math.max(0, (+u.ships || 1) - 1) : 1);

// 못 본 지 두 턴이 넘은 남의 성은 그새 병사가 늘었을 수 있어, 턴마다 600명(4천까지) 더 있다고 봄 (AI끼리 다섯 판에서 넷 가운데 셋은 이 안에 듦). 빈 성(중립)은 늘지 않음
export const grown = (c, age) => (c.owner === null || age < 2 ? 0 : Math.min(4000, age * 600));
// 내가 아는 그 성의 수비: 보이면 그대로, 안 보이면 마지막으로 본 병력(오래됐으면 조금 보태서)과 성벽(그 뒤 턴마다 한 할씩 고쳤다고 침), 본 적 없으면 null
export function knownGuard(s, grid, c, pid = s.playerId) {
  if (c.owner === pid || !(fogOn(s) || troopsHidden(s)) || sightOf(s, grid)[c.tile]) return { troops: c.troops, dur: c.dur, sure: true };
  const it = s.intel?.[c.id];
  if (!it) return null; const age = s.turn - it[1];
  const dur = it[2] === undefined ? c.maxDur * (c.owner === null ? 0.4 : 1) : c.owner === null ? it[2] : Math.min(c.maxDur, it[2] + c.maxDur * 0.1 * age); // 예전 저장에는 성벽 기록이 없음 → 성하다고 침
  return { troops: it[0] + grown(c, age), dur, sure: false, turn: it[1] };
}
// 성 하나를 부대 여럿이 함께 칠 때: 하루씩 깎아 봄 → 빼앗는 데 걸리는 날(못 뺏으면 null)과 잃는 병사
export function siegeSim(s, grid, us, c, K, max = 45) {
  // 성을 지키는 장수의 능력: 통솔 = 수비병 · 무력 = 화살 · 지력 = 계략 막기와 야습 (못 본 성은 장수가 없다고 침)
  const ring = ringCut(s, grid, c); // 도읍: 수호성이 버티는 동안 피해가 줄어듦
  const cg = K.sure ? castleGens(s, c) : [], cs = castleStats(cg), sage = ace(cg, 'intel'), guardT = (1 + t14(cg, '수성') + rm(s, c.owner, 'guard') + (topOf(c, 'wall') ? 0.25 : 0) + (hasPolicy(s, c.owner, 'fortify') ? 0.1 : 0) + stand(s, c)) * cs.def / ring, iron = (1 + t14(cg, '철벽')) / ring, bow = 1 + t14(cg, '궁술') + 0.1 * bl(c, 'wall'), under = rm(s, c.owner, 'under');
  const every = (p) => (p > 0 ? 1 / (2 + 1 / Math.min(1, p)) : 0), f0 = fireMult(s, grid, c.tile); // 하루 평균 몇 번 (한 번 쓰면 사흘을 쉼)
  const wet = weatherAt(s, grid, c.tile) === 'rain', lost = mazeOn(s, us[0], c.tile) ? MAZE : 1, L = us.map((u) => { const gs = gensOf(s, u.gens), st = unitStats(s, u), g = ace(gs, 'intel'), veil = rm(s, u.nation, 'veil'), hot = rm(s, u.nation, 'fire'), see = veil || !sage ? 0 : seeRate(sage.intel, g?.intel || 0), p = tacRate(g?.intel || 0) * (1 + rm(s, u.nation, 'tac')), pow = plotPow(st.wit, cs.wit);
    return { n: u.troops, a: (st.atk / 100) * afloat(s, grid, u) * lost, w: (st.ram / 100) * afloat(s, grid, u) * lost * (u.siege ? (wet ? 3.5 : 5) : 1) * (1 + t14(gs, '공성') + rm(s, u.nation, 'wall')), k: (1 - t14(gs, '노련')) * cs.atk * (110 / st.def), from: u.from || 0,
      dig: ring * every(p) * (1 - see) * DIG * pow * c.maxDur, burn: ring * every(p * (hot ? 1.5 : 1)) * (1 - see) * PLOT * 1.6 * pow * (hot ? Math.max(1, f0) * (1 + hot) : f0), raid: sage ? every(tacRate(sage.intel) * (1 + rm(s, c.owner, 'tac'))) * (1 - seeRate(g?.intel || 0, sage.intel)) * PLOT * 1.6 * plotPow(cs.wit, st.wit) : 0 }; });
  const start = L.reduce((a, x) => a + x.n, 0); let T0 = K.troops, dur = K.dur, day = 0, wallDay = dur > 0 ? null : 0;
  while (day < max && T0 > 0) {
    day++; if (K.far) for (const x of L) if (x.n > 0) x.n *= 1 - K.far; if (day % 10 === 5) { if (K.fix) dur = Math.min(c.maxDur, Math.max(0, dur) + K.fix); if (K.grow) T0 += K.grow; } // 턴이 바뀔 때마다 성벽을 고치고 병사를 새로 뽑음
    const on = L.filter((x) => x.n > 300 && x.from < day), sum = on.reduce((a, x) => a + x.n, 0); if (!sum) { if (L.some((x) => x.n > 300)) continue; break; }
    for (const x of on) {
      const walled = dur > 0; dur -= (x.n * 0.004 * x.w) / iron + (walled ? x.dig : 0); if (dur <= 0 && wallDay === null) wallDay = day;
      T0 -= (x.n * 0.012 * x.a * (walled ? 0.35 : 1.8)) / guardT + (walled ? 0 : x.burn * Math.sqrt(x.n * T0)); if (T0 <= 0) break;
      x.n -= T0 * ARROW * (walled ? 1.4 : 1) * (bow + (T0 < sum ? under : 0)) * x.k * (x.n / sum);
    }
    if (T0 > 0) { const big = on.reduce((m, x) => (x.n > m.n ? x : m)); if (big.raid && big.n > 0) big.n -= big.raid * Math.sqrt(T0 * big.n); }
  }
  const left = L.reduce((a, x) => a + Math.max(0, x.n), 0);
  return { days: T0 <= 0 ? day : null, wallDay, left, loss: start - left, start, guard: Math.max(0, T0) };
}
// 나라가 지키는 성은 치는 동안에도 턴마다 성벽을 고치고 병사를 채움. 천 명쯤으로 치면 실제로 걸린 날과 가장 가까움 (이것을 빼면 실제의 4분의 3쯤으로 짧게 나왔음). 빈 성은 그대로
const mended = (s, c, K) => (!K || c.owner === null || isOutlaw(s, c.owner) ? K : { ...K, fix: c.maxDur * (hasPolicy(s, c.owner, 'fortify') ? 0.1 : 0.05), grow: 1000 });
// 그 성이 우리 땅에서 너무 멀면(보급 한계) 치는 동안에도 날마다 병사를 잃음
const afar = (s, grid, c, nation, K) => K && { ...K, far: !s.final && farFrom(s, grid, nation, c.tile) > 0 ? FAR_LOSS : 0 };
// 그 성을 치는 동안 옆의 적 성에서 우리를 덮치러 나올 만한 곳 (컴퓨터 나라가 정하는 셈 hex14ai.js 2)와 같이: 네 칸 안의 성은 우리 부대보다 두 배 넘게 세면 나옴). 아는 성만 셈.
// 재 보니 이렇게 센 이웃을 두고 친 싸움은 열셋 가운데 둘만 이겼음. left: 싸우는 동안 남는 몫(끝날 무렵이 가장 약함) · need: 이만큼 데려가면 안 나옴
export function ambush(s, grid, us, c, left = 1) {
  const pid = us[0].nation, lo = Math.min(...us.map((u) => u.troops)) * left, F = ['easy', 'r1', 'r2'].includes(s.opts?.difficulty) ? (us.some((u) => u.siege) ? 0.9 : 1.3) : 2.2; let hit = null, need = 0;
  for (const d of s.castles) {
    if (d === c || d.owner === null || d.owner === pid || isOutlaw(s, d.owner) || grid.dist(d.tile, c.tile) > 4 * (grid.k || 1) + 1 || !enemy(s, pid, d.owner)) continue;
    const K = knownGuard(s, grid, d, pid); if (!K || K.troops < lo * F + 2000 || (K.sure && !castleGens(s, d).length)) continue;
    need = Math.max(need, (K.troops - 2000) / F / left); if (!hit || K.troops > hit.n) hit = { id: d.id, n: K.troops };
  }
  return hit && { ...hit, need: Math.ceil(need / 1000) * 1000 };
}
const gradeOf = (r) => (r.days === null ? 'no' : r.left >= r.start * 0.7 && r.days <= 16 ? 'good' : r.left >= r.start * 0.45 && r.days <= 26 ? 'fair' : 'hard');
// 승산: 부대(들)로 이 성을 치면. 둘레의 적 부대가 구하러 올 수 있으면 near에 병력을 담아 줌
export function siegeOdds(s, grid, us, c) {
  const K = us.length ? afar(s, grid, c, us[0].nation, mended(s, c, knownGuard(s, grid, c))) : null; if (!K) return null;
  const r = siegeSim(s, grid, us, c, K), hit = r.days === null || s.final?.cap === c.id ? null : ambush(s, grid, us, c, r.left / Math.max(1, r.start)), sight = fogOn(s) ? sightOf(s, grid) : null;
  if (r.days !== null) r.days = Math.max(1, r.days - (us[0].from || 0)); // 내가 닿은 날부터
  const near = c.owner === null ? 0 : s.units.filter((u) => u.nation === c.owner && !u.routed && (!sight || sight[u.tile]) && grid.dist(u.tile, c.tile) <= 3 * (grid.k || 1)).reduce((a, u) => a + u.troops, 0);
  let g = gradeOf(r); if (near > r.start * 0.6 && g !== 'no') g = g === 'good' ? 'fair' : 'hard'; // 구하러 올 적이 가까우면 한 단계 낮춤
  if (hit && g !== 'no') g = 'hard'; // 옆의 센 적이 덮치러 나오면 성은 이겨도 부대를 잃음
  const n1 = g === 'good' ? 0 : needTroops(s, grid, us[0], c, K, us.slice(1)); return { ...r, g, near, hit, far: !!K.far, sure: K.sure, turn: K.turn, need: n1 && hit ? Math.max(n1, hit.need) : n1 };
}
// 컴퓨터가 치러 가기 전에 따져 보는 승산: 그 성의 진짜 수비로 며칠에 빼앗고 몇 할이 남는지 (keep). 사람에게 보여 줄 등급·필요 병력은 셈하지 않아 가벼움
export function raidOdds(s, grid, us, c) {
  const K = afar(s, grid, c, us[0].nation, mended(s, c, { troops: c.troops, dur: c.dur, sure: true })), r = siegeSim(s, grid, us, c, K, 30);
  return { days: r.days, keep: r.days === null ? 0 : r.left / Math.max(1, r.start) };
}
// 이 장수(들)로 「유리」해지려면 병사가 얼마나 (천 단위, 10만까지 — 그래도 안 되면 null)
export function needTroops(s, grid, u, c, K = afar(s, grid, c, u.nation, mended(s, c, knownGuard(s, grid, c))), pals = []) {
  if (!K) return null; const ok = (n) => gradeOf(siegeSim(s, grid, [{ ...u, troops: n }, ...pals], c, K)) === 'good';
  let a = 1, b = 100; if (!ok(b * 1000)) return null;
  while (a < b) { const m = (a + b) >> 1; if (ok(m * 1000)) b = m; else a = m + 1; }
  return a * 1000;
}
// 성에서 이 장수들과 병력으로 나간다고 치면 (아직 나가지 않은 부대)
export const wouldBe = (s, c, gens, troops) => ({ nation: c.owner, gens, troops, max: troops, morale: 80, tile: c.tile, ships: lv(c, 'shipyard') || undefined, atkB: (hasPolicy(s, c.owner, 'military') ? 1.08 : 1) * (topOf(c, 'barracks') ? 1.08 : 1), navy: !!c.port, fresh: true });
// 데리고 나갈 만한 장수 k명: 맡은 내정이 없는 장수를 먼저 (농업·상업 담당이 말없이 빠지지 않게), 그 안에서 무력·통솔·지력이 서로 채워지게
export const bestGens = (s, c, k) => { const jobs = new Set(Object.keys(ROLES).map((r) => jobGen(s, c, r)?.id)); const L = Object.values(s.generals).filter((g) => g.castle === c.id && g.nation === c.owner && g.status === 'active' && g.unit == null), a = lineUp(L.filter((g) => !jobs.has(g.id))).slice(0, k); return [...a, ...lineUp(L.filter((g) => jobs.has(g.id)), a)].slice(0, k).map((g) => g.id); };
// 포위된 성이 며칠 버틸지 (지금 붙어서 치는 적만, 30일 넘으면 null)
export function holdDays(s, grid, c, foes) {
  const near = (u) => s.units.some((x) => x.nation === c.owner && !x.dead && grid.dist(x.tile, u.tile) <= 6); // 도적 떼는 곁에 우리 부대가 있으면 성을 놓아두고 그쪽으로 덤빔
  const us = foes.filter((u) => u.order?.kind === 'castle' && u.order.id === c.id && grid.dist(u.tile, c.tile) <= 1 && !(isOutlaw(s, u.nation) && near(u)));
  if (!us.length) return null; return siegeSim(s, grid, us, c, { troops: c.troops, dur: c.dur, sure: true }, 30).days;
}
// 들판 싸움: 붙어서 끝까지 싸운다고 치면. pals: 같은 적을 함께 치는 우리 부대 (from: 며칠 늦게 붙는지) — 둘째부터 협공 +30%씩, 적은 하루에 하나만 침
export function fieldOdds(s, grid, u, t, pals = []) {
  const one = (x, y) => {
    const a = unitStats(s, x), d = unitStats(s, y), g = gensOf(s, x.gens), yg = gensOf(s, y.gens), tr = grid.terrain[y.tile];
    const tb = (big) => (1 + (tr === T.PLAINS || tr === T.DESERT || tr === T.TUNDRA ? t14(g, '기마') : 0) + (tr === T.MOUNTAIN || tr === T.HILLS ? t14(g, '산악') : 0) + (big ? t14(g, '추격') : t14(g, '돌격') + rm(s, x.nation, 'under')) + (tr === T.DESERT || tr === T.TUNDRA || groundAt(s, grid, y.tile).snow >= 0.5 ? t14(g, '풍토') : 0) + (tr === T.FOREST || tr === T.HILLS ? t14(g, '화공') : 0) + (weatherAt(s, grid, y.tile) !== 'clear' ? t14(g, '천기') : 0) + cardHit(s, grid, x, y)) * (mazeOn(s, x, x.tile) ? MAZE : 1) / (1 - t14(g, '위압')) / (1 + t14(yg, '매복'));
    return { k: ((x.siege ? 1 - 0.2 * dragOf(s, x) : 1) * 0.03 * (a.atk / d.def) * afloat(s, grid, x) * (x.atkB || 1) * (y.siege ? 1 + 0.35 * dragOf(s, y) : 1)) / (DEF14[tr] || 1) / afloat(s, grid, y), tb, tac: tacMean(s, grid, x, y, a, d), back: 0.012 * (d.atk / a.def) * (1 - t14(g, '노련')) / (1 + t14(g, '매복')), calm: 1 - t14(yg, '고무') };
  };
  const U = [u, ...pals].map((x) => ({ u: x, A: one(x, t), B: one(t, x), n: x.troops, m: x.morale, from: x.from || 0 })), start = U.reduce((q, x) => q + x.n, 0); let b = t.troops, mb = t.outlaw ? 100 : t.morale, day = 0;
  const down = (n, m, x) => n <= 300 || (m <= 5 && !x.outlaw && !(x.nation === s.playerId && n >= (x.max || x.troops) * 0.5));
  while (day < 60 && !down(b, mb, t)) {
    const live = U.filter((x) => !down(x.n, x.m, x.u)), on = live.filter((x) => x.from <= day); if (!live.length) break; day++; if (!on.length) continue;
    const b0 = b, hit = on[0], n0 = hit.n, pin = 1 + 0.3 * (on.length - 1), x = on.reduce((q, v) => q + v.n * v.A.k * v.A.tb(v.n > b0) * (0.6 + v.m / 250) * v.A.tac.strike + v.A.tac.plot * Math.sqrt(v.n * b0), 0) * pin * hit.B.tac.hold, y = (b0 * hit.B.k * hit.B.tb(b0 > n0) * (0.6 + mb / 250) * hit.B.tac.strike + hit.B.tac.plot * Math.sqrt(n0 * b0)) * hit.A.tac.hold;
    b -= x + n0 * hit.B.back; mb -= ((x / Math.max(1, b0)) * 60 + on.reduce((q, v) => q + v.A.tac.scare, 0)) * hit.A.calm + (on.length > 1 ? 5 : 0) - 1; if (t.outlaw) mb = 100;
    for (const v of on) v.n -= (v === hit ? y : 0) + (b0 * v.A.back) / on.length;
    hit.m -= ((y / Math.max(1, n0)) * 60 + hit.B.tac.scare) * hit.B.calm - 1;
  }
  const lose = U.every((x) => down(x.n, x.m, x.u)), win = down(b, mb, t) && !lose, a = U.reduce((q, x) => q + Math.max(0, x.n), 0), left = a / Math.max(1, start);
  return { days: win ? Math.max(1, day - (u.from || 0)) : null, left: a, loss: start - a, start, g: win ? (left > 0.75 ? 'good' : left > 0.55 ? 'fair' : 'hard') : lose ? 'no' : 'hard' };
}
// 같은 적 부대를 치러 가거나 곁에 붙어 있는 내 부대까지 셈한 들판 승산
export function foeOdds(s, grid, u, t) {
  const far = (x) => Math.max(1, Math.round(grid.dist(x.tile, t.tile) / (grid.k || 1))), L = [u, ...s.units.filter((x) => x.id !== u.id && x.nation === u.nation && !x.routed && !x.scout && x.troops > 300 && (x.order?.kind === 'unit' ? x.order.id === t.id && far(x) <= far(u) + 6 : grid.dist(x.tile, t.tile) <= 1 && x.order?.kind !== 'castle')).slice(0, 5)], first = Math.min(...L.map(far));
  const [me, ...pals] = L.map((x) => ({ ...x, from: far(x) - first })), od = fieldOdds(s, grid, me, t, pals); return od && { ...od, pals: pals.length };
}
// 이 부대와, 같은 성을 치고 있거나 치러 가는 내 부대들 (열흘 넘게 늦게 닿을 부대는 뺌). from: 맨 먼저 닿는 부대보다 며칠 늦게 붙는지
export function party(s, grid, u, c) {
  const far = (x) => Math.max(1, Math.round(grid.dist(x.tile, c.tile) / (grid.k || 1)));
  const L = [u, ...s.units.filter((x) => x.id !== u.id && x.nation === u.nation && !x.routed && !x.scout && x.order?.kind === 'castle' && x.order.id === c.id && far(x) <= far(u) + 10)], first = Math.min(...L.map(far));
  return L.map((x) => ({ ...x, from: far(x) - first }));
}
// 지도 꼬리표·안내에 쓰는 승산: 고른 부대와, 같은 목표로 가는 내 부대를 함께 셈
export function oddsFor(s, grid, u, kind, id) {
  if (kind === 'unit') { const t = s.units.find((x) => x.id === id); return t ? foeOdds(s, grid, u, t) : null; }
  const c = s.castles[id]; if (!c || !enemy(s, u.nation, c.owner)) return null;
  const eng = c.dur > 300 && s.nations[u.nation].gold >= siegeCost(s, u.nation, u.gens); // 공성병기를 만들기로 하고 나간 부대: 출진 창과 같은 셈으로 (지도에 나가자마자 승산이 낮아 보이던 것)
  const us = party(s, grid, u, c).map((x) => (x.eng && eng ? { ...x, siege: true } : x)), r = siegeOdds(s, grid, us, c); return r && { ...r, pals: us.length - 1 };
}
// 명령을 기다리는 부대가 지금 치면 「유리」한 것: 닷새 안에 닿는 적 부대(내 성에 붙은 적 먼저)나 여드레 안의 적 성. only: 이 부대들 가운데서만
export function unitStrike(s, grid, u, only = null, skip = null, eng = false) { // skip: 빼고 볼 성 · eng: 성 앞에서 공성병기를 만든다고 침
  const sight = fogOn(s) ? sightOf(s, grid) : null, k = grid.k || 1, pid = u.nation, out = [];
  const L = s.units.filter((x) => (only ? only.includes(x.id) : enemy(s, pid, x.nation)) && !x.routed && (!sight || sight[x.tile])).map((x) => ({ kind: 'unit', x }));
  if (!only) for (const x of s.castles) if (x.owner !== pid && enemy(s, pid, x.owner) && !skip?.(x)) L.push({ kind: 'castle', x });
  for (const q of L.map((q) => ({ ...q, n: grid.dist(q.x.tile, u.tile) })).filter((q) => q.n <= 7 * k).sort((a, b) => a.n - b.n).slice(0, 6)) {
    const od = oddsFor(s, grid, eng && q.kind === 'castle' ? { ...u, siege: true } : u, q.kind, q.x.id); if (od?.g !== 'good') continue;
    const path = findPath(s, grid, u.tile, q.x.tile, pid, u.navy), days = path && pathDays(s, grid, u, path); if (!path || days > (q.kind === 'unit' ? 5 : 8)) continue;
    const save = q.kind === 'unit' && s.castles.some((c) => c.owner === pid && grid.dist(c.tile, q.x.tile) <= 1); out.push({ ...q, od, days, v: days - (save ? 6 : 0) + (q.kind === 'castle' ? 2 : 0) });
  }
  return out.sort((a, b) => a.v - b.v)[0] || null;
}
// 치러 갈 적이 바로 이 성을 치는 중(치러 오는 중)이면: 나가 싸우는 동안 성이 버틸 만큼 — 나라 군대는 옆에서 맞아도 성을 끝까지 침 (도적 떼는 나온 부대부터 덤비니 괜찮음). 다 남아도 못 버틸 성이면 0 (나가 싸우는 수밖에)
function holdVs(s, grid, m, t) {
  if (!t || isOutlaw(s, t.nation) || t.order?.kind !== 'castle' || t.order.id !== m.id) return 0;
  const days = grid.dist(t.tile, m.tile) <= 1 ? 12 : 6, ok = (g) => siegeSim(s, grid, [{ ...t, from: 0 }], m, { troops: g * 500, dur: m.dur, sure: false }, days).days === null;
  let a = 1, b = Math.ceil(m.troops / 500); if (!ok(b)) return 0;
  while (a < b) { const q = (a + b) >> 1; if (ok(q)) b = q; else a = q + 1; }
  return a * 500;
}
// 나갈 때 성에 남길 병력: 둘레를 도는 다른 적 부대(지금 치러 갈 부대는 뺌) — 3칸 안은 절반, 8칸 안은 3분의 1 — 나간 사이 성이 떨어지지 않게
export function holdBack(s, grid, m, skip = null) {
  const sight = fogOn(s) ? sightOf(s, grid) : null, k = grid.k || 1;
  return Math.max(500, skip === null ? 0 : holdVs(s, grid, m, s.units.find((u) => u.id === skip)), Math.round(s.units.reduce((a, u) => {
    if (u.id === skip || u.routed || !enemy(s, m.owner, u.nation) || (sight && !sight[u.tile])) return a;
    const d = grid.dist(u.tile, m.tile); return a + (d <= 3 * k ? u.troops / 2 : d <= 8 * k ? u.troops / 3 : 0);
  }, 0)));
}
// 넉넉히 남긴다면: 그만큼에 더해 병력의 1/5, 8칸 안 보이는 적 성이 세면 그 3할 (절반까지만)
export function roomyKeep(s, grid, m, skip = null) {
  const sight = fogOn(s) || troopsHidden(s) ? sightOf(s, grid) : null;
  const big = Math.max(0, ...s.castles.filter((c) => c.owner !== m.owner && c.owner !== null && enemy(s, m.owner, c.owner) && (!sight || sight[c.tile]) && grid.dist(c.tile, m.tile) <= 8 * (grid.k || 1)).map((c) => c.troops));
  return Math.max(holdBack(s, grid, m, skip), 1000, Math.min(m.troops * 0.5, Math.max(m.troops * 0.2, big * 0.3)));
}
// 성 m에서 장수 셋까지·병력 n으로 나가 목표(적 성·부대)를 치면. keep: 성에 남길 병력 (안 주면 넉넉히 남겨 보고, 그걸로 「유리」하지 않으면 빠듯하게 — 병력의 절반까지는 보냄). roomy: 넉넉히 남기는 쪽만 (급하지 않은데 성을 비우고 나가라고 하지 않게)
export const RANK = { good: 3, fair: 2, hard: 1, no: 0 };
export function strikeFrom(s, grid, m, kind, id, keep = null, roomy = false, eng = false) {
  if (keep === null) {
    const skip = kind === 'unit' ? id : null, x = strikeFrom(s, grid, m, kind, id, roomyKeep(s, grid, m, skip)); if (roomy || x?.od.g === 'good') return x;
    const y = strikeFrom(s, grid, m, kind, id, Math.max(500, Math.min(m.troops * 0.5, holdBack(s, grid, m, skip)))); return !x || (y && RANK[y.od.g] > RANK[x.od.g]) ? y : x;
  }
  const T = kind === 'castle' ? s.castles[id] : s.units.find((x) => x.id === id), gs = bestGens(s, m, 3); if (!T || !gs.length) return null;
  const n = Math.floor(Math.min(commandCap(s, gs), m.troops - keep) / 1000) * 1000; if (n < 1000) return null;
  const path = findPath(s, grid, m.tile, T.tile, m.owner, !!m.port); if (!path) return null;
  const u = { ...wouldBe(s, m, gs, n), id: -1 }, od = kind === 'castle' ? siegeOdds(s, grid, party(s, grid, eng ? { ...u, siege: true } : u, T), T) : foeOdds(s, grid, u, T);
  return od && { m, n, od, days: pathDays(s, grid, u, path) };
}
// 이 목표를 치러 가기 가장 나은 내 성 (가까운 성 다섯 가운데 셋까지 견줌). 갈 만한 성이 없으면 null
export function bestStrike(s, grid, kind, id, pid = s.playerId, roomy = false) {
  const T = kind === 'castle' ? s.castles[id] : s.units.find((x) => x.id === id); if (!T || (kind === 'castle' ? !knownGuard(s, grid, T, pid) : fogOn(s) && !sightOf(s, grid)[T.tile])) return null;
  const src = s.castles.filter((m) => m.owner === pid && m.troops >= 3000).map((m) => [m, grid.dist(m.tile, T.tile)]).filter(([, d]) => d <= 26 * (grid.k || 1)).sort((a, b) => a[1] - b[1]).slice(0, 5), out = [];
  for (const [m] of src) { const x = strikeFrom(s, grid, m, kind, id, null, roomy); if (x) out.push(x); if (out.length >= 3) break; }
  return out.sort((a, b) => RANK[b.od.g] - RANK[a.od.g] || a.days - b.days)[0] || null;
}
// 칠 만한 성 추천: 장수가 쉬고 있고 둘레에 적이 없는 성에서, 지킬 병력은 남기고 나가도 승산이 좋은 가까운 적 성 하나
export function strikeTip(s, grid, pid = s.playerId, loose = true) { // loose: 「유리」한 곳이 없으면 병력의 절반 넘게 남는 「해볼 만」한 곳이라도 권함 (유리한 곳만 권하면 할 일이 없는 턴이 이어져 판이 멈춤)
  const sight = fogOn(s) || troopsHidden(s) ? sightOf(s, grid) : null, see = (t) => !sight || !!sight[t], k = grid.k || 1; let best = null;
  // 옥새 쟁탈·패왕 타도: 이기려면 빼앗아야 하는 그 성을 먼저 권함
  const mark = s.rogue && (s.rogue.field === 'seal' || s.rogue.field === 'giant') ? s.rogue.mark : -1;
  const busy = new Set(s.units.filter((u) => u.nation === pid && u.order?.kind === 'castle').map((u) => u.order.id));
  const foes = s.castles.filter((c) => c.owner !== pid && enemy(s, pid, c.owner) && !busy.has(c.id) && knownGuard(s, grid, c, pid));
  const from = s.castles.filter((m) => m.owner === pid && m.troops >= 5000 && !s.units.some((u) => enemy(s, pid, u.nation) && see(u.tile) && grid.dist(u.tile, m.tile) <= 6)).sort((a, b) => b.troops - a.troops).slice(0, 4);
  for (const m of from) {
    const keep = Math.max(2000, roomyKeep(s, grid, m));
    const near = foes.map((x) => [x, grid.dist(x.tile, m.tile)]).filter(([, d]) => d <= 18 * k).sort((a, b) => a[1] - b[1]), fall = (c) => (s.rogue?.world && c.capital && c.owner !== null ? fallsWith(s, grid, c.owner, c).length : 0); // fall: 세계 정복에서는 도읍을 빼앗으면 딸려 오는 성
    for (const c of near.filter(([x], i) => i < 3 || fall(x) || x.id === mark).slice(0, 6).map(([x]) => x)) {
      const x = strikeFrom(s, grid, m, 'castle', c.id, keep), good = x?.od.g === 'good'; if (!x || x.days > 20 || (!good && !(loose && x.od.g === 'fair' && x.od.left >= x.od.start * 0.5))) continue;
      const v = 40 - x.days - x.od.days * 0.5 - x.od.loss / 1500 + fall(c) * 5 + (c.id === mark ? 40 : 0) - (good ? 0 : 200); if (!best || v > best.v) best = { ...x, c, v, fall: fall(c), mark: c.id === mark };
    }
  }
  return best;
}

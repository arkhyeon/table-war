import { inLeague } from './hex14league.js';
import { DIFFICULTY } from './rules.js';
// ───────── 육각 전장 모드: 내정(농업·상업·징병 담당관), 병량·수확, 관할 땅 넓히기, 외교, 인재 ─────────
import { makeRng } from './rng.js';
import { rm } from './hex14mod.js';
import { initTraits } from './traits.js';
import { T14, MAP14, t14, castleGens, nationT } from './hex14traits.js';

// 특성이 없는 장수(새로 나온 장수 등)에게 능력에 맞는 특성을 붙임
export function ensureTraits(s) {
  for (const g of Object.values(s.generals)) {
    if (g.status === 'gone') continue;
    if (!(g.traits || []).length) g.traits = initTraits(g, makeRng(`trait:${s.seed}:${g.id}`), { random: !s.opts?.histStats }).traits;
    // 이 모드에 없는 특성은 비슷한 것으로 (겹치면 높은 등급 하나만)
    const m = new Map();
    for (const [t, tier] of g.traits) { const k = T14[t] ? t : MAP14[t]; if (k && T14[k] && !(m.get(k) >= tier)) m.set(k, tier); }
    g.traits = [...m.entries()];
  }
}
import { fmtTroops, fmtGold } from './format.js';
import { POOLS, randomStats, fairTarget, gradeScore } from './generals.js';
import { EXTRA, FREE_NAMES, RULERS, homesOf, fitsNation } from './hex14roster.js';
import { log, districtTiles, landShare, enemy } from './hex14.js';
import { hasPolicy, policyKeep } from './hex14policy.js';
import { bl, topOf, foodMake, marketGold } from './hex14build.js';
import { initPeople, peopleTurn } from './hex14people.js';
import { makeVassal, vassalTurn, answerLord } from './hex14vassal.js';
import { shut } from './hex14final.js';
import { escape } from './hex14band.js';

export const ROLES = { farm: '농업', trade: '상업', draft: '징병' };
const FOOD_PER = 0.03; // 병사 1명이 한 순(10일)에 먹는 병량 (예전 0.02의 1.5배 — 0.02였을 땐 병량이 늘 170순 치씩 남았음)
export const SALARY = 200; // 장수 녹봉 (금/순)
export const SORTIE_COST = 0.5; // 출진: 병사 1명당 금
export const HARVEST_MONTH = 7; // 8월(가을) 상순에 수확

// ── 처음 설정 ──
export function initGov(s, rng) {
  ensureTraits(s);
  for (const c of s.castles) {
    const pass = c.kind === 'pass';
    c.pop0 = c.pop; // 처음 인구: 금 수입 기준 (징병으로 인구가 줄면 수입도 줄어 듦)
    c.devMax = pass ? 0 : Math.round(c.pop * 10);
    c.farm = pass ? 0 : Math.round(c.pop * (4 + rng() * 2));
    c.trade = pass ? 0 : Math.round(c.pop * (4 + rng() * 2));
    c.jobs = { farm: null, trade: null, draft: null };
    c.auto = true;
  }
  for (const n of s.nations) {
    const troops = s.castles.filter((c) => c.owner === n.id).reduce((a, c) => a + c.troops, 0);
    n.gold = Math.min(n.gold, 30000 + 8000 * s.castles.filter((c) => c.owner === n.id).length);
    n.food = Math.round(troops * FOOD_PER * 40 + 30000);
  }
  s.rel = {};
  s.pacts = [];
  s.inbox = [];
  // 역사 인물은 원래 능력치로 (기존 게임의 무작위 능력치 설정을 따르지 않음)
  const known = new Map(Object.values(POOLS).concat(Object.values(EXTRA), [Object.values(RULERS)]).flat().map((d) => [d.name, d]));
  for (const g of Object.values(s.generals)) { const d = known.get(g.name); if (d) Object.assign(g, { war: d.war, lead: d.lead, intel: d.intel, pol: d.pol }); }
  // 재야 명단 인물이 처음부터 어느 나라에 들어가 있으면 재야로 돌림 (연도는 따지지 않음: 랜덤·가상 판도 있으니 되도록 많이)
  for (const g of Object.values(s.generals)) if (FREE_NAMES.has(g.name) && !g.ruler) Object.assign(g, { status: 'free', nation: null });
  const used = new Set(Object.values(s.generals).map((g) => g.name));
  // 각 나라 출신 장수를 모두 불러 도시마다 나눠 둠. 같은 명단을 여러 나라가 쓰면(예: 일본 다이묘들) 도시 수에 맞춰 고르게 나눔
  const byPool = new Map();
  for (const n of s.nations) {
    if (!n.alive || !n.pools?.length || n.pools[0] === 'tk_free') continue;
    const mine = s.castles.filter((c) => c.owner === n.id && c.kind !== 'pass').sort((a, b) => b.troops - a.troops);
    if (!mine.length) continue;
    if (!byPool.has(n.pools[0])) byPool.set(n.pools[0], []);
    // 시작 장수 상한: 도시 수×3+1명(최소 4명). 작은 나라가 녹봉에 짓눌리지 않게, 남는 인물은 나중에 재야로
    const have = Object.values(s.generals).filter((g) => g.nation === n.id && g.status === 'active').length;
    byPool.get(n.pools[0]).push({ n, mine, k: 0, got: 0, room: Math.max(0, Math.max(4, mine.length * 3 + 1) - have) });
  }
  for (const [pool, members] of byPool) {
    const list = [...(POOLS[pool] || []), ...(EXTRA[pool] || [])].filter((d) => !used.has(d.name));
    for (const d of list) {
      // 도시 하나당 받은 장수가 가장 적은 나라에게 (자리가 남은 나라만)
      const room = members.filter((x) => x.got < x.room), open = room.filter((x) => fitsNation(s, d.name, x.n.id));
      if (!room.length) break; if (!open.length) continue;
      const m = open.reduce((a, b) => (b.got / b.mine.length < a.got / a.mine.length ? b : a));
      used.add(d.name);
      const id = `x_${m.n.id}_${m.k}`;
      const st = statsFor(s, d, m.n.id, rng);
      s.generals[id] = { id, pool: d.pool, name: d.name, war: st.war, lead: st.lead, intel: st.intel, pol: st.pol, trait: d.trait, traits: [], nation: m.n.id, castle: m.mine[m.k % m.mine.length].id, unit: null, status: 'active' };
      m.k += 1;
      m.got += 1;
    }
  }
  // 재야 장수: 각 나라 출신 인재 몇 명을 아무 도시에나
  const pool = [...new Set(s.nations.flatMap((n) => n.pools || []))].flatMap((k) => [...(POOLS[k] || []), ...(EXTRA[k] || [])]).concat(POOLS.tk_free || [], EXTRA.tk_free || []).filter((x) => !used.has(x.name) && !homesOf(s, x.name).length);
  const cities = s.castles.filter((c) => c.kind !== 'pass');
  for (let i = 0; i < Math.min(pool.length, Math.round(cities.length / 3)); i++) {
    const d = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    addFree(s, d, rng.pick(cities), `f0_${i}`, rng);
  }
  for (const c of s.castles) if (c.owner !== null) autoJobs(s, c);
  initPeople(s, rng);
}

// 「역사 능력치 사용」을 껐을 때: 이 모드가 더하는 장수도 능력치를 무작위로 (나라마다 총합은 공평하게)
function statsFor(s, d, nid, rng) {
  if (s.opts?.histStats) return d;
  const mine = Object.values(s.generals).filter((g) => g.nation === nid && g.status === 'active').map((g) => Math.round(gradeScore(g)));
  return randomStats(d, fairTarget(mine, rng), rng);
}

function addFree(s, d, c, id, rng) {
  if (rng) d = statsFor(s, d, null, rng);
  s.generals[id] = { id, pool: d.pool, name: d.name, war: d.war, lead: d.lead, intel: d.intel, pol: d.pol, trait: d.trait, traits: [], nation: null, castle: c.id, unit: null, status: 'free' };
}

// ── 외교 ──
const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const relOf = (s, a, b) => s.rel?.[key(a, b)] ?? 30;
export const addRel = (s, a, b, d) => { if (a === b || a === null || b === null || a < 0 || b < 0) return; s.rel[key(a, b)] = Math.max(0, Math.min(100, relOf(s, a, b) + d)); };
// 약조 찾기: 아주 자주 불려서(적인지 따질 때마다) 나라 쌍 → 약조 목록을 기억해 둠. 약조 배열이 바뀌거나 늘면 다시 만듦
const pactIdx = new WeakMap();
let lastPs = null, lastIx = null;
export const pactOf = (s, a, b) => {
  const ps = s.pacts;
  if (!ps || !ps.length) return null;
  let ix = ps === lastPs ? lastIx : pactIdx.get(ps); // 바로 앞에 본 약조 배열이면 찾지 않고 씀
  if (!ix || ix.len !== ps.length) { const m = new Map(); for (const p of ps) { const k = p.a < p.b ? p.a * 4096 + p.b : p.b * 4096 + p.a; if (!m.has(k)) m.set(k, []); m.get(k).push(p); } ix = { len: ps.length, m }; pactIdx.set(ps, ix); }
  lastPs = ps; lastIx = ix;
  const l = ix.m.get(a < b ? a * 4096 + b : b * 4096 + a);
  if (!l) return null;
  for (const p of l) if (((p.a === a && p.b === b) || (p.a === b && p.b === a)) && p.until > s.turn) return p;
  return null;
};
export const PACT = { ally: '동맹', truce: '정전', vassal: '속국', guard: '공동 방어' };

export const powerOf = (s, nid) => s.castles.filter((c) => c.owner === nid).reduce((a, c) => a + c.troops, 0) + s.units.filter((u) => u.nation === nid).reduce((a, u) => a + u.troops, 0)
  + (s.convoys || []).reduce((a, v) => a + (v.nation === nid ? v.troops : 0), 0); // 수송 중인 병력도 셈 (병량도 먹음)

// 사신: 정치가 가장 높은 장수(부대에 나가 있지 않은)가 맡음 — 제안 성공률과 친선 효과가 달라짐
export function envoyOf(s, nid) {
  const g = Object.values(s.generals).filter((x) => x.nation === nid && x.status === 'active' && !x.unit).sort((x, y) => y.pol - x.pol)[0];
  const pol = g ? g.pol : 40;
  return { g: g || null, pol, bonus: Math.max(-0.05, Math.min(0.2, (pol - 60) / 200)) + nationT(s, nid, '외교'), mult: 0.7 + pol / 150 };
}
// 한 순 금 수입 (도시 세금 합)
export const incomeOf = (s, nid) => s.castles.reduce((a, c) => a + (c.owner === nid ? goldOf(s, c) : 0), 0);
// 친선 금액: 주는 나라와 받는 나라 수입(2순 치)의 기하평균 — 내가 커질수록, 상대가 클수록 같은 우호에 돈이 더 듦
// 친선: 금 1만·3만 두 가지. 1만에 우호 +10 (크든 작든 같음, 사신 정치만큼 더)
export const giftSizes = () => [10000, 30000];
export const giftGain = (s, a, b, amt) => Math.min(30, Math.max(1, Math.round((amt / 10000) * 10 * envoyOf(s, a).mult)));
// 약소국 결속·대국 영토 관리 감점은 없앰 (크든 작든 같은 규칙)

// 받아들일 확률 (b가 a의 제안을)
// 패권국: 전체 도시의 30%를 넘고 2등보다 1.5배 넘게 큰 나라 (다른 나라들이 견제함)
export function hegemonOf(s) {
  const cc = (id) => s.castles.filter((c) => c.owner === id && c.kind !== 'pass').length;
  const total = s.castles.filter((c) => c.kind !== 'pass').length || 1;
  const ranked = s.nations.filter((n) => n.alive && !n.horde).map((n) => [n.id, cc(n.id)]).sort((x, y) => y[1] - x[1]);
  if (!ranked.length || ranked[0][1] < total * 0.3 || (ranked[1] && ranked[0][1] < ranked[1][1] * 1.5)) return null;
  // 대세가 기운 나라(45% 이상)나 300순이 지난 판은 견제하지 않음 — 견제만 하다 끝없이 균형이 이어지지 않게
  if (ranked[0][1] >= total * 0.45 || s.turn > 300) return null;
  return ranked[0][0];
}
// 대세: 전체 도시의 45%를 넘은 나라 (작은 나라들이 속국으로 잘 들어감)
export function dominantOf(s) {
  const total = s.castles.filter((c) => c.kind !== 'pass').length || 1;
  const ranked = s.nations.filter((n) => n.alive && !n.horde).map((n) => [n.id, s.castles.filter((c) => c.owner === n.id && c.kind !== 'pass').length]).sort((x, y) => y[1] - x[1]);
  return ranked.length && ranked[0][1] >= total * 0.45 ? ranked[0][0] : null;
}
// 난세 도전: 우리가 맺을 수 있는 동맹·정전·공동 방어는 둘까지 (모두와 화친해 48순을 가만히 보내지 않게) — 유세객 카드면 하나 더
export const pactMax = (s) => 2 + rm(s, s.playerId, 'pact');
export const pactFull = (s) => !!s.rogue && (s.pacts || []).filter((p) => p.type !== 'vassal' && !p.edict && p.until > s.turn && (p.a === s.playerId || p.b === s.playerId)).length >= pactMax(s);
// 카드 「천자의 조서」로 맺은 정전은 우리가 먼저 치면 그 나라만 풀림
export function liftEdict(s, nid) {
  const p = nid === null || nid === undefined || nid < 0 ? null : pactOf(s, s.playerId, nid); if (!p?.edict) return;
  s.pacts = s.pacts.filter((q) => q !== p); log(s, `📜 조서를 거두고 ${s.nations[nid].name}을(를) 칩니다.`, 'diplo', [s.playerId, nid]);
}
export function acceptChance(s, a, b, type) {
  if (shut(s, a, b)) return 0; // 천하 결전 중인 나라는 사신을 받지 않음
  const rel = relOf(s, a, b);
  const env = envoyOf(s, a).bonus + rm(s, a, 'dip');
  const pa = powerOf(s, a), pb = powerOf(s, b);
  if (type === 'ally') {
    // 가장 강한 나라를 함께 두려워하면 잘 받아줌
    const top = s.nations.filter((n) => n.alive).sort((x, y) => powerOf(s, y.id) - powerOf(s, x.id))[0];
    const heg = hegemonOf(s);
    const fear = heg !== null && heg !== a && heg !== b ? 0.35 : top && top.id !== a && top.id !== b ? 0.2 : -0.1;
    return Math.max(0, Math.min(0.95, (rel - 35) / 60 + fear + env));
  }
  if (type === 'guard') {
    // 공동 방어: 둘 다 두려워할 센 이웃(b의 1.5배 넘는, 약조 없는 나라)이 있으면 잘 받아 줌
    const fear = s.nations.some((n) => n.alive && !n.outlaw && !n.horde && n.id !== a && n.id !== b && powerOf(s, n.id) > pb * 1.5 && !pactOf(s, b, n.id));
    return Math.max(0, Math.min(0.9, (rel - 25) / 60 + (fear ? 0.35 : 0) + env));
  }
  // 정전: 약한 쪽이 더 바람. 지키는 전략(수성·사방 방어·내실)인 나라는 노리는 상대가 아니면 잘 받아 줌
  const nb = s.nations[b];
  const calm = ['hold', 'center', 'build'].includes(nb?.strat) && nb.focus !== a ? 0.25 : 0;
  // 패권국이 청하는 정전은 잘 받아 주지 않음 (그 나라 속국은 예외)
  const heg = hegemonOf(s);
  const hegPenalty = heg === a && !(s.pacts || []).some((p) => p.type === 'vassal' && p.a === a && p.b === b) ? 0.2 : 0;
  return Math.max(0, Math.min(0.95, (rel - 25) / 70 + (pa > pb ? 0.2 : -0.1) + calm + env - hegPenalty - (isMe(s, a) ? (inLeague(s, b) ? 0.25 : 0) + (pressing(s, b, a) ? 0.1 : 0) : 0)));
}

// 플레이어가 청하는 약조의 값: 순 수입에 맞춰, 상대가 셀수록·우리 성을 치고 있거나 연합 중이면 더 비쌈. 받아들일 때만 냄 (컴퓨터끼리는 예전대로 값 없음)
const isMe = (s, a) => a === s.playerId && !s.spectator;
export const pressing = (s, b, a) => s.units.some((u) => u.nation === b && u.order?.kind === 'castle' && s.castles[u.order.id]?.owner === a);
export function pactCost(s, a, b, type, renew = false) {
  if (!isMe(s, a)) return 0;
  const ratio = Math.max(0.5, Math.min(2, powerOf(s, b) / Math.max(1, powerOf(s, a))));
  const k = 0.6 * ratio * (type === 'ally' ? 1.5 : type === 'guard' ? 0.5 : 1) * (renew ? 0.5 : (pressing(s, b, a) ? 1.5 : 1) * (inLeague(s, b) ? 1.5 : 1));
  return Math.max(2000, Math.round((incomeOf(s, a) * k * (1 - rm(s, a, 'dipCut'))) / 1000) * 1000);
}

export function gift(s, a, b, amt) {
  const n = s.nations[a];
  if (n.gold < amt) return { ok: false, msg: '금이 모자랍니다.' };
  const up = giftGain(s, a, b, amt);
  n.gold -= amt;
  s.nations[b].gold += amt;
  addRel(s, a, b, up);
  log(s, `🎁 ${n.name}이(가) ${s.nations[b].name}에 금 ${fmtGold(amt)}을(를) 보내 친선했습니다.`, 'diplo', [a, b]);
  return { ok: true, msg: `친선: ${s.nations[b].name} 우호 +${up}` };
}

// 약조 연장: 6순 이하로 남았을 때 같은 약조를 더 이어 감 (새로 맺는 것보다 조금 쉬움)
export const RENEW_WINDOW = 6;
export const renewChance = (s, a, b) => { const p = pactOf(s, a, b); return p && p.type !== 'vassal' ? Math.min(0.95, acceptChance(s, a, b, p.type) + 0.15) : 0; };
export function renewPact(s, a, b, rng = Math.random) {
  const p = pactOf(s, a, b);
  if (!p || p.type === 'vassal') return { ok: false, msg: '연장할 약조가 없습니다.' };
  if (p.until - s.turn > RENEW_WINDOW) return { ok: false, msg: `아직 ${p.until - s.turn}순 남았습니다 (${RENEW_WINDOW}순 이하일 때 연장).` };
  const n = s.nations[a];
  if (n.lastAsk?.[b] === s.turn) return { ok: false, msg: '이번 순에 이미 사신을 보냈습니다.' };
  const cost = pactCost(s, a, b, p.type, true);
  if (n.gold < cost) return { ok: false, msg: `예물 금 ${fmtGold(cost)}이 모자랍니다.` };
  n.lastAsk = { ...(n.lastAsk || {}), [b]: s.turn };
  if (rng() < renewChance(s, a, b)) {
    n.gold -= cost; s.nations[b].gold += cost;
    p.until += p.type === 'truce' ? 18 : 36;
    log(s, `🔁 ${s.nations[a].name}과(와) ${s.nations[b].name}이(가) ${PACT[p.type]}을(를) 연장했습니다 (${p.until - s.turn}순 남음).`, 'diplo', [a, b]);
    return { ok: true, msg: `${PACT[p.type]} 연장! (${p.until - s.turn}순 남음)` };
  }
  addRel(s, a, b, -3);
  return { ok: true, msg: `${s.nations[b].name}이(가) 연장을 거절했습니다.` };
}
export function propose(s, a, b, type, rng = Math.random) {
  if (s.final?.boss && shut(s, a, b)) return { ok: false, msg: a === s.playerId ? '천하를 걸고 싸우는 중이라 사신을 받지 않습니다.' : '' };
  if (pactOf(s, a, b)) return { ok: false, msg: '이미 맺은 약조가 있습니다.' };
  if (s.noPact > s.turn) return { ok: false, msg: `천하가 어지러워 ${s.noPact - s.turn}순 동안 약조를 맺을 수 없습니다.` }; // 고비 「천하 대란」
  if ((a === s.playerId || b === s.playerId) && pactFull(s)) return { ok: false, msg: `난세 도전에서는 약조를 ${pactMax(s)}곳까지만 맺을 수 있습니다.` };
  const n = s.nations[a];
  if (n.lastAsk?.[b] === s.turn) return { ok: false, msg: '이번 순에 이미 사신을 보냈습니다.' };
  const cost = pactCost(s, a, b, type);
  if (n.gold < cost) return { ok: false, msg: `예물 금 ${fmtGold(cost)}이 모자랍니다.` };
  n.lastAsk = { ...(n.lastAsk || {}), [b]: s.turn };
  if (b === s.playerId && !s.spectator) {
    if (inLeague(s, a)) return { ok: false, msg: '' }; // 우리를 노리는 연합은 먼저 화친을 청하지 않음
    // 플레이어에게는 나라마다 석 달에 한 번, 한 번에 한 통만
    // 모든 나라 합쳐서도 3순에 한 통까지 (나라가 많은 세계 지도에서 사신 창이 쏟아지지 않게)
    if (s.inbox.length || s.turn - (n.askedPlayer ?? -99) < 9 || s.turn - (s.envoyAt ?? -99) < 3) return { ok: false, msg: '' };
    n.askedPlayer = s.turn;
    s.envoyAt = s.turn;
    s.inbox.push({ from: a, type });
    return { ok: true, msg: '제안을 보냈습니다.' };
  }
  const yes = rng() < acceptChance(s, a, b, type);
  if (yes) { n.gold -= cost; s.nations[b].gold += cost; makePact(s, a, b, type); }
  else { addRel(s, a, b, -3); log(s, `✉️ ${s.nations[b].name}이(가) ${n.name}의 ${PACT[type]} 제안을 거절했습니다.`, 'diplo', [a, b]); }
  return { ok: true, accepted: yes, msg: yes ? `${s.nations[b].name}과(와) ${PACT[type]}을(를) 맺었습니다!` : `${s.nations[b].name}이(가) 거절했습니다.` };
}

export function makePact(s, a, b, type) {
  s.pacts = s.pacts.filter((p) => !((p.a === a && p.b === b) || (p.a === b && p.b === a)));
  s.pacts.push({ a, b, type, until: s.turn + (type === 'truce' ? 18 : 36) });
  addRel(s, a, b, 10);
  // 서로의 부대가 상대를 노리던 명령은 풀어 줌
  for (const u of s.units) {
    if (u.nation !== a && u.nation !== b) continue;
    const o = u.order;
    const other = u.nation === a ? b : a;
    if ((o?.kind === 'castle' && s.castles[o.id]?.owner === other) || (o?.kind === 'unit' && s.units.find((x) => x.id === o.id)?.nation === other)) { u.order = null; u.path = []; }
  }
  log(s, `🤝 ${s.nations[a].name}과(와) ${s.nations[b].name}이(가) ${PACT[type]}을(를) 맺었습니다 (${type === 'truce' ? '반년' : '1년'}).`, 'diplo', [a, b]);
}

export function answerInbox(s, i, yes) {
  const p = s.inbox[i];
  if (!p) return;
  s.inbox.splice(i, 1);
  if (p.type === 'ransom') {
    const g = s.generals[p.gid], me = s.nations[s.playerId];
    if (!yes || !g || g.status !== 'prisoner') { addRel(s, p.from, s.playerId, -3); return; }
    if (me.gold < p.price) { log(s, `금이 모자라 ${g.name}의 몸값 ${fmtGold(p.price)}을(를) 낼 수 없습니다.`, 'bad', [s.playerId]); return; }
    me.gold -= p.price; s.nations[p.from].gold += p.price;
    const home = s.castles.find((c) => c.owner === s.playerId);
    Object.assign(g, { status: 'active', castle: home?.id ?? null, held: 0, captor: null });
    log(s, `💰 몸값 금 ${fmtGold(p.price)}을(를) 내고 ${g.name}을(를) 데려왔습니다.`, 'diplo', [s.playerId, p.from]);
    return;
  }
  if (p.type.startsWith('lord_')) { answerLord(s, p, yes); return; }
  if (!yes) { addRel(s, p.from, s.playerId, p.type === 'vassal_demand' ? -10 : -5); return; }
  if (p.type === 'vassal_offer') makeVassal(s, s.playerId, p.from);
  else if (p.type === 'vassal_demand') makeVassal(s, p.from, s.playerId);
  else makePact(s, p.from, s.playerId, p.type);
}

// ── 시장: 금으로 병량을 사고팔기 ──
export const MARKET = { buy: 1.5, sell: 0.5 }; // 금 1 → 병량 1.5, 병량 1 → 금 0.5
export function trade(s, nid, kind, amt) {
  const n = s.nations[nid];
  if (kind === 'buy') {
    if (n.gold < amt) return { ok: false, msg: '금이 모자랍니다.' };
    n.gold -= amt; n.food += Math.round(amt * MARKET.buy);
    return { ok: true, msg: `병량 +${fmtTroops(Math.round(amt * MARKET.buy))} (금 -${fmtGold(amt)})` };
  }
  if (n.food < amt) return { ok: false, msg: '병량이 모자랍니다.' };
  n.food -= amt; n.gold += Math.round(amt * MARKET.sell);
  return { ok: true, msg: `금 +${fmtGold(Math.round(amt * MARKET.sell))} (병량 -${fmtTroops(amt)})` };
}

// ── 인재 ──
// 군주였던 사람은 남의 신하가 되지 않음
export const isRuler = (g) => !!(g.ruler || g.exRuler);
export function recruitChance(s, g, nid, cityId) {
  if (isRuler(g)) return 0;
  const pol = Math.max(0, ...Object.values(s.generals).filter((x) => x.nation === nid && x.status === 'active' && (cityId === undefined || x.castle === cityId)).map((x) => x.pol));
  if (s.nations[g.nation]?.outlaw || g.boss) return 0; // 도적 두목은 등용 불가
  const jin = nationT(s, nid, '인덕');
  if (g.status === 'prisoner') return rm(s, nid, 'pris') + Math.max(0.05, Math.min(0.35 + jin, 0.08 + jin + (pol - 50) / 250 + (!s.nations[g.nation]?.alive ? 0.08 : 0)));
  return Math.max(0.1, Math.min(0.9, 0.3 + jin + rm(s, nid, 'free') + (pol - 50) / 100 + (hasPolicy(s, nid, 'talent') ? 0.15 : 0)));
}

export function recruit(s, gid, nid, rng = Math.random) {
  const g = s.generals[gid];
  if (!g) return { ok: false, msg: '없는 장수입니다.' };
  if (g.tried === s.turn) return { ok: false, msg: '이번 순에는 이미 설득했습니다.' };
  if (isRuler(g)) return { ok: false, msg: `${g.name}은(는) 한 나라의 군주였던 사람이라 신하가 되지 않습니다.` };
  const city = g.status === 'free' ? s.castles[g.castle] : s.castles[g.heldAt]?.owner === nid ? s.castles[g.heldAt] : s.castles.find((c) => c.owner === nid); // 포로는 갇힌 성(잡힌 곳 가까운 성)에서 일함
  if (!city || (g.status === 'free' && city.owner !== nid)) return { ok: false, msg: '내 도시에 있는 재야만 등용할 수 있습니다.' };
  g.tried = s.turn;
  if (rng() >= recruitChance(s, g, nid, g.status === 'free' ? city.id : undefined)) return { ok: true, msg: `${g.name}이(가) 거절했습니다.` };
  const at = city;
  if (g.status === 'prisoner' && s.nations[g.nation]?.alive) addRel(s, nid, g.nation, -5);
  if (g.status === 'prisoner') at.troops += rm(s, nid, 'bring'); // 카드 「항장 우대」
  Object.assign(g, { nation: nid, status: 'active', castle: at.id, held: 0, captor: null });
  log(s, `⭐ ${g.name}(무${g.war}/통${g.lead}/지${g.intel}/정${g.pol})이(가) ${s.nations[nid].name}에 들어왔습니다.`, 'info', [nid]);
  return { ok: true, msg: `${g.name} 등용 성공!` };
}

// 플레이어: 순이 끝날 때 내 성의 재야와 내 포로에게 저절로 등용을 권함 (그 순에 직접 권한 사람은 빼고)
function autoRecruit(s) {
  const pid = s.playerId;
  if (s.spectator || !s.nations[pid]?.alive) return;
  const rng = makeRng(`arec:${s.seed}:${s.turn}`);
  for (const g of Object.values(s.generals)) {
    if (g.tried === s.turn || isRuler(g) || !((g.status === 'free' && s.castles[g.castle]?.owner === pid) || (g.status === 'prisoner' && g.captor === pid))) continue;
    if (recruitChance(s, g, pid, g.status === 'free' ? g.castle : undefined) >= 0.01) recruit(s, g.id, pid, rng);
  }
}

// ── 몸값 흥정: 포로의 가치(능력치 합, 군주는 3배)보다 싸게 부를수록 잘 받아 줌. 돈이 모자라면 못 냄 ──
export const ransomValue = (g) => Math.round(((g.war + g.lead + g.intel + g.pol) * 150 * (isRuler(g) ? 3 : 1)) / 1000) * 1000;
export function ransomChance(s, g, price) {
  const payer = s.nations[g.nation];
  if (!payer?.alive || price > payer.gold) return 0;
  const r = price / Math.max(1, ransomValue(g));
  return Math.max(0.03, Math.min(0.95, 1.2 - r * 0.7));
}
// 내가(또는 by가) 잡은 포로를 돌려주는 대가로 몸값을 부름
export function offerRansom(s, by, gid, price, rng = Math.random) {
  const g = s.generals[gid];
  if (!g || g.status !== 'prisoner' || g.captor !== by) return { ok: false, msg: '내 포로가 아닙니다.' };
  if (g.ransomAsked === s.turn) return { ok: false, msg: '이번 순에 이미 몸값을 불렀습니다.' };
  const payer = s.nations[g.nation];
  if (!payer?.alive) return { ok: false, msg: '돌려보낼 나라가 없습니다.' };
  g.ransomAsked = s.turn;
  if (rng() < ransomChance(s, g, price)) {
    payer.gold -= price; s.nations[by].gold += price;
    const home = s.castles.find((c) => c.owner === g.nation);
    Object.assign(g, { status: 'active', castle: home?.id ?? null, held: 0, captor: null });
    log(s, `💰 ${payer.name}이(가) 금 ${fmtGold(price)}을(를) 내고 ${g.name}을(를) 데려갔습니다.`, 'diplo', [by, g.nation]);
    return { ok: true, msg: `몸값 금 ${fmtGold(price)}을(를) 받고 ${g.name}을(를) 돌려보냈습니다.` };
  }
  addRel(s, by, g.nation, -3);
  return { ok: true, msg: `${payer.name}이(가) 금 ${fmtGold(price)}은(는) 너무 비싸다며 거절했습니다.` };
}
// 컴퓨터가 잡은 플레이어 장수: 가끔 몸값을 요구하는 사신 (가치의 0.8~1.2배)
function ransomDemands(s, rng) {
  const me = s.spectator ? null : s.playerId;
  if (me === null || s.inbox.length || s.turn - (s.envoyAt ?? -99) < 3) return;
  const g = Object.values(s.generals).find((x) => x.status === 'prisoner' && x.nation === me && x.captor !== me && x.captor !== null && s.nations[x.captor]?.alive && (x.held || 0) >= 1 && rng() < 0.35);
  if (!g) return;
  const price = Math.round((ransomValue(g) * (0.8 + rng() * 0.4)) / 1000) * 1000;
  s.inbox.push({ from: g.captor, type: 'ransom', gid: g.id, price });
  s.envoyAt = s.turn;
}
export function release(s, gid, by = s.playerId) {
  const g = s.generals[gid];
  const home = s.nations[g.nation]?.alive ? s.castles.find((c) => c.owner === g.nation) : null;
  // 군주(였던 사람)는 신하가 되지 않음: 나라가 살아 있으면 몸값을 받고 돌려보내고, 망했으면 은거
  let extra = '';
  if (home && isRuler(g)) {
    const pay = Math.min(30000, Math.round(s.nations[g.nation].gold * 0.3));
    s.nations[g.nation].gold -= pay;
    if (s.nations[by]) s.nations[by].gold += pay;
    extra = pay > 0 ? ` 몸값 금 ${fmtGold(pay)}을(를) 받았습니다.` : '';
  }
  if (home) { Object.assign(g, { status: 'active', castle: home.id, held: 0, captor: null }); addRel(s, by, g.nation, 8); }
  else if (isRuler(g)) { Object.assign(g, { status: 'gone', castle: null, captor: null }); return { ok: true, msg: `${g.name}은(는) 풀려나 은거했습니다.` }; }
  else Object.assign(g, { status: 'free', nation: null, castle: s.castles.find((c) => c.owner === by && c.kind !== 'pass')?.id ?? s.castles.find((c) => c.kind !== 'pass').id, captor: null });
  return { ok: true, msg: `${g.name}을(를) 풀어 주었습니다.${extra}` };
}

export function execute(s, gid) {
  const g = s.generals[gid];
  g.status = 'gone';
  if (s.nations[g.nation]?.alive) addRel(s, s.playerId, g.nation, -25);
  log(s, `🗡️ ${g.name}이(가) 처단되었습니다.`, 'info', [s.playerId]);
  return { ok: true, msg: `${g.name} 처단` };
}

// ── 담당관: 자동이면 성에 있는 장수 중 정치 높은 순으로 농업·상업, 통솔 높은 장수를 징병에 ──
// 무관: 무력 75 이상이거나 무력이 정치보다 10 넘게 높은 장수 — 싸움에 나가야 하니 내정 담당은 문관이 먼저 맡음
export const isWarrior = (g) => !!g && !g.ruler && (g.war >= 75 || g.war > g.pol + 10);
export function autoJobs(s, c) {
  const gs = Object.values(s.generals).filter((g) => g.castle === c.id && g.status === 'active' && g.nation === c.owner);
  c.jobs = { farm: null, trade: null, draft: null };
  if (c.kind === 'pass') return;
  // 문관(군주 포함) 먼저, 문관이 없을 때만 무관 — 무관 중에서는 무력이 낮은 사람부터
  const civ = gs.filter((g) => !isWarrior(g)), mil = gs.filter((g) => isWarrior(g)).sort((a, b) => a.war - b.war);
  const left = [...civ, ...mil];
  // 문관이 남았으면 그중 그 일에 맞는 사람, 무관만 남았으면 무력이 가장 낮은 무관 (센 무관은 출진용으로 비워 둠. 담당이어도 출진은 할 수 있음)
  const pick = (key) => { if (!left.length) return null; const civL = left.filter((g) => !isWarrior(g)); const g = civL.length ? civL.sort((a, b) => b[key] - a[key])[0] : left.slice().sort((a, b) => a.war - b.war)[0]; left.splice(left.indexOf(g), 1); return g.id; };
  c.jobs.farm = pick('pol');
  c.jobs.trade = pick('pol');
  c.jobs.draft = pick('lead');
}

export const jobGen = (s, c, role) => {
  const g = s.generals[c.jobs?.[role]];
  return g && g.castle === c.id && g.status === 'active' && g.nation === c.owner ? g : null;
};

// 금 수입: 상업 × 관할 땅 비율, 병량 수확: 농업 × 관할 땅 비율 (가을에 한 해 몫)
// 금 수입: 도시 기본 세금 1,200(인구와 상관없이, 작은 나라도 움직일 수 있게) + 상업×5 × 관할 땅 비율
// 넓은 영토 관리: 도시 15개를 넘으면 1개마다 수입·수확·자원병 −1.2% (최대 −45%) — 큰 나라가 끝없이 불어나지 않게
export const sprawlOf = () => 1;
// 특성: 머무는 장수의 정치·교역, 나라의 상업
const traitGold = (s, c) => { const g = castleGens(s, c); return 1 + t14(g, '정치') + (c.port ? t14(g, '교역') : 0) + nationT(s, c.owner, '상업'); };
// 특성: 머무는 장수의 모병·인덕 (자원병 명/순)
const traitDraft = (s, c) => { const g = castleGens(s, c); return t14(g, '모병') + Math.round(t14(g, '인덕') * 300); }; // 인덕: 사람이 모여듦 (등급마다 +15·30·51명/순)
// 인구와 금: 처음 인구 그대로면 100%, 징병으로 인구가 바닥나면 절반 (사이는 비례) — 처음보다 늘면 그대로 100%
export const popGold = (c) => { const ref = c.pop0 || (c.popMax ? c.popMax / 1.2 : c.pop) || 1; return 0.5 + 0.5 * Math.max(0, Math.min(1, (c.pop || 0) / ref)); };
export const goldOf = (s, c) => (c.kind === 'pass' || c.owner === null ? 0 : Math.round((1 + rm(s, c.owner, 'gold')) * traitGold(s, c) * (1200 + c.trade * 5 * (0.4 + 0.6 * landShare(s, c))) * (hasPolicy(s, c.owner, 'commerce') ? 1.2 : 1) * (1 + 0.2 * bl(c, 'market')) * popGold(c) * (1 + (jobGen(s, c, 'trade')?.pol || 0) * 0.005) * (c.founding ? 0.3 : 1) + marketGold(c))); // 상업 담당: 맡고 있는 동안 금 +정치×0.5%
export const harvestOf = (s, c) => (c.kind === 'pass' || c.owner === null ? 0 : Math.round((1 + (jobGen(s, c, 'farm') ? t14([jobGen(s, c, 'farm')], '농정') + jobGen(s, c, 'farm').pol * 0.005 : 0)) * c.farm * 48 * (0.4 + 0.6 * landShare(s, c)) * (hasPolicy(s, c.owner, 'farming') ? 1.5 : 1) * (1 + 0.5 * bl(c, 'farmland')) * sprawlOf(s, c.owner) * (c.founding ? 0.3 : 1)));
export const foodUse = (s, nid) => Math.round(powerOf(s, nid) * FOOD_PER * (hasPolicy(s, nid, 'farming') ? 0.5 : 1) * (1 + rm(s, nid, 'eat')));
// 순마다 모이는 자원병: 인구·땅·징병 담당·특성·카드 (성에 인구×250명까지) + 병영
export const volOf = (s, c, d = jobGen(s, c, 'draft')) => (c.kind === 'pass' || c.owner === null ? 0 : (c.troops < c.pop * 250 ? Math.round((c.pop * 15 * (0.5 + 0.5 * landShare(s, c)) + (d ? d.lead * 3 + t14([d], '징병') : 0) + traitDraft(s, c) + rm(s, c.owner, 'vol')) * (hasPolicy(s, c.owner, 'conscript') ? 1.15 : 1) * sprawlOf(s, c.owner)) : 0) + Math.round(130 * bl(c, 'barracks')));
// 순마다 둔전에서 들어오는 병량, 소모에서 뺀 순 변화(+면 쌓임)
export const foodIn = (s, nid) => s.castles.reduce((a, c) => a + (c.owner === nid ? foodMake(s, c) : 0), 0);
export const foodNet = (s, nid) => foodIn(s, nid) - foodUse(s, nid);
export const isHarvest = (s) => (s.turn - 1) % 36 === HARVEST_MONTH * 3;

// ── 한 턴 마무리의 내정 ──
export function govTurn(s, grid) {
  ensureTraits(s);
  const rng = makeRng(`gov:${s.seed}:${s.turn}`);
  const harvest = isHarvest(s);
  for (const n of s.nations) {
    if (!n.alive) continue;
    let gold = 0, food = 0;
    for (const c of s.castles) {
      if (c.owner !== n.id) continue;
      autoJobs(s, c); // 담당은 늘 알아서: 머무는 장수 중 알맞은 사람
      const f = jobGen(s, c, 'farm'), t = jobGen(s, c, 'trade'), d = jobGen(s, c, 'draft');
      const edu = 1;
      if (f) c.farm = Math.min(c.devMax, c.farm + Math.round((3 + f.pol / 6) * edu));
      if (t) c.trade = Math.min(c.devMax, c.trade + Math.round((3 + t.pol / 6) * edu));
      gold += goldOf(s, c);
      if (harvest) food += harvestOf(s, c);
      food += foodMake(s, c); // 둔전
      // 자원병: 인구에 비례, 징병 담당관이 있으면 통솔만큼 더 (인구의 25%까지 성에 참)
      if (c.kind !== 'pass') c.troops += volOf(s, c); // 병영은 성이 차 있어도 꾸준히
      // 성벽 보수, 인구 회복
      c.dur = Math.min(c.maxDur, c.dur + c.maxDur * ((hasPolicy(s, c.owner, 'fortify') ? 0.1 : 0.05) + t14(castleGens(s, c), '축성') + rm(s, c.owner, 'fix')));
      c.popMax = c.popMax || c.pop * 1.2;
      // 인구 회복: 순마다 1%+100명, 농업 담당이 있으면 정치÷40 천 명 더 (정치 80 → +2천)
      if (c.pop < c.popMax) c.pop = Math.round(Math.min(c.popMax, c.pop + (c.pop * 0.01 + 0.1 + (f && c.kind !== 'pass' ? f.pol / 40 : 0)) * (1 + (topOf(c, 'clinic') ? 1 : 0) + (hasPolicy(s, c.owner, 'relief') ? 1 : 0))) * 10) / 10; // 의성(의원 3단계)·구휼: 두 배로
    }
    // 장수 녹봉: 1명당 금 150
    const gens = Object.values(s.generals).filter((g) => g.nation === n.id && g.status === 'active').length;
    // 난이도: 컴퓨터 나라의 금·병량 수입 보정 (쉬움 −15%, 어려움 +20%)
    if ((n.id !== s.playerId || s.spectator) && !n.outlaw) { const tx = DIFFICULTY[s.opts?.difficulty]?.tax || 0; gold *= 1 + tx; food *= 1 + tx; }
    else if (!n.outlaw) { const me = DIFFICULTY[s.opts?.difficulty]?.me; if (me) { gold = gold * (1 + me.tax) + me.aid; food = food * (1 + me.tax) + me.aid; } } // 쉬움: 플레이어를 직접 도움
    n.gold = Math.round(n.gold + gold - gens * SALARY * (hasPolicy(s, n.id, 'talent') ? 0.6 : 1) - policyKeep(s, n.id) - rm(s, n.id, 'pay'));
    n.food = Math.round(n.food + food - foodUse(s, n.id));
    if (harvest && n.id === s.playerId) log(s, `🌾 가을 수확! 병량 +${fmtTroops(food)}`, 'info', [n.id]);
    if (n.gold < 0) n.gold = 0;
    {
      const capG = 100000 + s.castles.filter((c) => c.owner === n.id && c.kind !== 'pass').length * 10000;
      if (n.gold > capG) { const loss = Math.round((n.gold - capG) * 0.05); n.gold -= loss; if (n.id === s.playerId && loss >= 5000 && s.turn % 6 === 0) log(s, `💸 국고가 넘쳐(${fmtGold(capG)} 넘음) 금 ${fmtGold(loss)}이 새어 나갔습니다. 징병·용병·시설에 쓰세요.`, 'info', [n.id]); }
    }
    if (n.food < 0) {
      // 병량이 떨어지면 병사가 흩어지고 사기가 꺾임
      for (const c of s.castles) if (c.owner === n.id) c.troops = Math.round(c.troops * 0.93);
      for (const u of s.units) if (u.nation === n.id) { u.troops = Math.round(u.troops * 0.93); u.morale = Math.max(0, u.morale - 10); }
      if (n.id === s.playerId) log(s, '🍚 병량이 바닥나 병사들이 흩어지고 있습니다!', 'bad', [n.id]);
      n.food = 0;
    }
  }
  spreadLand(s, grid);
  peopleTurn(s);
  autoRecruit(s);
  diplomacyTurn(s, rng, grid);
  ransomDemands(s, rng);
  vassalTurn(s, grid, rng);
  people(s, rng);
}

// 관할 땅 넓히기: 도시마다 내 땅과 맞닿은 관할 칸을 한 턴에 몇 칸씩 (적 부대 옆은 안 됨)
function spreadLand(s, grid) {
  const near = new Map(); // 칸 → 그 칸이나 옆에 부대가 있는 나라들
  for (const u of s.units) for (const t of [u.tile, ...grid.nb[u.tile]]) { if (!near.has(t)) near.set(t, new Set()); near.get(t).add(u.nation); }
  const by = (t, o) => !!near.get(t)?.has(o);
  const dt = districtTiles(s);
  for (const c of s.castles) {
    if (c.owner === null || c.kind === 'pass') continue;
    let n = 4 + Math.round((s.generals[c.jobs?.farm]?.pol || 40) / 20);
    for (const t of dt[c.id]) {
      if (n <= 0) break;
      // 빈 땅부터 넓힘 (내 땅과 맞닿은 칸, 부대가 옆에 있으면 안 됨)
      if (s.owner[t] !== -1 || near.has(t)) continue;
      if (!grid.nb[t].some((x) => s.owner[x] === c.owner)) continue;
      s.owner[t] = c.owner ?? -1;
      n -= 1;
    }
    // 내 관할 안의 남의 땅: 그 나라 부대가 그 칸·옆에 없으면 순마다 2칸씩 되찾음 (남이 칠하고 간 땅이 몇 년씩 그대로 남지 않게)
    // 단, 그 땅 주인의 부대가 이 성 10칸 안에 있으면(공성·원정 중) 되찾지 않음 — 싸우는 중에 보급로가 끊기지 않게
    let back = 2;
    const busy = new Set(s.units.filter((u) => u.nation !== c.owner && (grid.dist(u.tile, c.tile) <= 10 * (grid.k || 1) || (u.order?.kind === 'castle' && u.order.id === c.id))).map((u) => u.nation));
    // 부대가 지나가며 남긴 한 줄짜리 땅(여섯 이웃 가운데 넷 이상이 우리 땅)은 한 번에 되찾음 — 지도에 애벌레 같은 줄이 몇 순씩 남지 않게. 동맹·정전국 줄은 그쪽 부대가 가까이 있어도 (보급은 우리 땅으로도 이어짐). 사방이 우리 땅인 외딴 칸은 언제나
    for (let k = 0; k < 2; k++) for (const t of dt[c.id]) {
      const o = s.owner[t]; if (o < 0 || o === c.owner || by(t, o)) continue;
      const n4 = grid.nb[t].filter((x) => s.owner[x] === c.owner).length; if (n4 < 4 || (n4 < grid.nb[t].length && busy.has(o) && enemy(s, c.owner, o)) || s.castles.some((x) => x.tile === t)) continue;
      s.owner[t] = c.owner;
    }
    for (const t of dt[c.id]) {
      if (back <= 0) break;
      const o = s.owner[t];
      if (o < 0 || o === c.owner || busy.has(o) || by(t, o) || s.castles.some((x) => x.tile === t)) continue;
      if (!grid.nb[t].some((x) => s.owner[x] === c.owner)) continue;
      s.owner[t] = c.owner;
      back -= 1;
    }
  }
  // 외딴 한 칸(둘레에 제 땅도, 제 부대·시설·성도 없음)은 둘러싼 나라 땅이 됨 — 국경선에 싸여 구슬처럼 보이지 않게
  const hold = new Set([...s.castles, ...(s.forts || [])].map((x) => x.tile));
  for (let t = 0; t < grid.N; t++) {
    const o = s.owner[t]; if (o < 0 || hold.has(t) || by(t, o) || grid.nb[t].some((x) => s.owner[x] === o)) continue;
    const n = {}; let m = -1; for (const x of grid.nb[t]) { const q = s.owner[x]; if (q >= 0) { n[q] = (n[q] || 0) + 1; if (n[q] > (n[m] || 2)) m = q; } }
    if (m >= 0) s.owner[t] = m;
  }
  fadeTrails(s, grid, dt);
}
// 주인 없는 성 둘레에 부대가 지나가며 칠한 땅: 순이 바뀌면 걷힘 (지나간 자국이 지도에 줄줄이 남지 않게).
// 다만 그 나라 부대·시설이 딛고 있으면, 제 땅에서 거기까지 이어지는 가장 짧은 한 줄(보급로)은 남김
export function fadeTrails(s, grid, dt = districtTiles(s)) {
  const free = new Uint8Array(grid.N), seen = new Uint8Array(grid.N), at = {};
  for (const c of s.castles) if (c.owner === null) for (const t of dt[c.id] || []) free[t] = 1;
  for (const u of s.units) (at[u.nation] ||= []).push(u.tile, ...(u.scout ? [] : u.path.slice(0, 2)));
  for (const f of s.forts || []) if (!f.left) (at[f.owner] ||= []).push(f.tile);
  for (let i = 0; i < grid.N; i++) {
    const o = s.owner[i]; if (!free[i] || o < 0 || seen[i]) continue;
    const comp = [i], S = new Set(comp); seen[i] = 1; // 이어진 한 덩어리
    for (let k = 0; k < comp.length; k++) for (const x of grid.nb[comp[k]]) if (free[x] && !seen[x] && s.owner[x] === o) { seen[x] = 1; S.add(x); comp.push(x); }
    const on = (at[o] || []).map((t) => (S.has(t) ? t : grid.nb[t].find((x) => S.has(x)))).filter((t) => t !== undefined), keep = new Set();
    if (on.length) {
      const from = new Map(), q = comp.filter((t) => grid.nb[t].some((x) => s.owner[x] === o && !S.has(x))); for (const t of q) from.set(t, -1); // 제 땅과 맞닿은 칸에서 거슬러 감
      for (let k = 0; k < q.length; k++) for (const x of grid.nb[q[k]]) if (S.has(x) && !from.has(x)) { from.set(x, q[k]); q.push(x); }
      if (on.some((t) => !from.has(t))) continue; // 바다·동맹 땅으로 보급받는 덩어리는 그대로 둠
      for (const t of on) for (let x = t; x !== -1 && !keep.has(x); x = from.get(x)) keep.add(x);
    }
    for (const t of comp) if (!keep.has(t)) s.owner[t] = -1;
  }
}

// 외교: 약조가 끝나면 알림, 우호는 조금씩 30으로, 컴퓨터끼리 동맹·정전
// 국경이 맞닿은 나라: 두 나라 성 사이가 12칸 안 (멀리 떨어진 나라끼리는 약조를 맺지 않음)
export function bordering(s, grid, a, b) {
  if (!grid) return true;
  const ca = s.castles.filter((c) => c.owner === a), cb = s.castles.filter((c) => c.owner === b);
  return ca.some((x) => cb.some((y) => grid.dist(x.tile, y.tile) <= 12 * (grid.k || 1)));
}
// 같은 적: 두 나라 모두 맞닿아 있으며 둘 다 약조가 없는 제3국
const commonFoe = (s, grid, a, b) => s.nations.some((m) => m.alive && m.id !== a && m.id !== b && !pactOf(s, a, m.id) && !pactOf(s, b, m.id) && bordering(s, grid, a, m.id) && bordering(s, grid, b, m.id));
function diplomacyTurn(s, rng, grid) {
  const me = s.spectator ? null : s.playerId;
  const other = (p) => (p.a === me ? p.b : p.a);
  s.eventsQ = s.eventsQ || [];
  for (const p of s.pacts) {
    if (p.type === 'vassal') continue;
    // 플레이어 약조: 끝나기 3순 전부터 할 일 목록과 소식 카드로, 끝날 때는 창으로 알림
    if (p.until === s.turn + 1) {
      log(s, `📜 ${s.nations[p.a].name}과(와) ${s.nations[p.b].name}의 ${PACT[p.type]}이(가) 끝납니다.`, 'diplo', [p.a, p.b]);
      if (me !== null && (p.a === me || p.b === me)) s.eventsQ.push({ title: `${PACT[p.type]} 종료`, text: `${s.nations[other(p)].name}과(와)의 ${PACT[p.type]}이(가) 끝났습니다. 이제 서로 칠 수 있습니다!`, nations: [other(p)] });
    }
  }
  s.pacts = s.pacts.filter((p) => (p.type === 'vassal' || p.until > s.turn + 1) && s.nations[p.a].alive && s.nations[p.b].alive);
  for (const k of Object.keys(s.rel)) s.rel[k] += s.rel[k] > 30 ? -0.5 : 0.5;
  const alive = s.nations.filter((n) => n.alive && !n.horde);
  const ranked = alive.slice().sort((a, b) => powerOf(s, b.id) - powerOf(s, a.id));
  for (const n of alive) {
    if ((n.id === s.playerId && !s.spectator) || rng() > 0.08) continue;
    const top = ranked[0];
    // 가장 강한 나라를 견제할 동맹, 또는 밀리는 상대와 정전
    if (top && top.id !== n.id) {
      // 견제 동맹은 1등과 맞닿은 나라끼리, 서로 맞닿았거나 같은 적이 있을 때만
      const cand = alive.filter((m) => m.id !== n.id && m.id !== top.id && !pactOf(s, n.id, m.id) && bordering(s, grid, n.id, top.id) && bordering(s, grid, m.id, top.id) && (bordering(s, grid, n.id, m.id) || commonFoe(s, grid, n.id, m.id)));
      const m = cand.length ? rng.pick(cand) : null;
      if (m) propose(s, n.id, m.id, 'ally', rng);
    }
    if (n.gold > 80000 && rng() < 0.3) { const m = rng.pick(alive.filter((x) => x.id !== n.id && bordering(s, grid, n.id, x.id))); const amt = 10000; if (m && n.gold > amt * 4) gift(s, n.id, m.id, amt); }
    const foe = ranked.find((m) => m.id !== n.id && !pactOf(s, n.id, m.id) && powerOf(s, m.id) > powerOf(s, n.id) * 1.8 && bordering(s, grid, n.id, m.id)); // 맞닿은 강국과만 정전
    if (foe && rng() < 0.4) propose(s, n.id, foe.id, 'truce', rng);
  }
  // 약한 나라는 훨씬 센 플레이어에게 먼저 조공(금)을 바치고 약조를 청함
  if (me !== null && s.nations[me]?.alive) {
    const pp = powerOf(s, me);
    for (const n of alive) {
      if (n.id === me || s.final?.ids?.includes(n.id) || pactOf(s, n.id, me) || powerOf(s, n.id) * 2 > pp || rng() > 0.05 || !bordering(s, grid, n.id, me)) continue; // 맞닿은 약소국만
      const pay = Math.min(20000, Math.round(n.gold * 0.15 / 1000) * 1000);
      if (pay >= 2000) {
        n.gold -= pay; s.nations[me].gold += pay; addRel(s, n.id, me, 6);
        log(s, `🎁 ${n.name}이(가) 우리에게 금 ${fmtGold(pay)}을(를) 바쳤습니다.`, 'diplo', [n.id, me]);
      }
      propose(s, n.id, me, rng() < 0.5 ? 'truce' : 'ally', rng);
    }
  }
}

// 인재: 재야가 가끔 나타남, 컴퓨터는 자기 도시 재야를 등용, 포로는 등용하거나 몇 턴 뒤 돌려보냄
function people(s, rng) {
  // 재야로 떠돌던 옛 군주는 은거
  for (const g of Object.values(s.generals)) if (g.status === 'free' && isRuler(g)) { g.status = 'gone'; g.castle = null; }
  const used = new Set(Object.values(s.generals).map((g) => g.name));
  const cities = s.castles.filter((c) => c.kind !== 'pass');
  // 인재 우대를 펼친 나라에는 소문을 듣고 재야가 찾아옴
  const seek = s.nations.filter((n) => n.alive && !n.horde && hasPolicy(s, n.id, 'talent') && rng() < 0.12).map((n) => cities.filter((c) => c.owner === n.id)).filter((l) => l.length);
  for (const near of [...(rng() < 0.25 ? [cities] : []), ...seek]) {
    const pool = [...new Set(s.nations.flatMap((n) => n.pools || []))].flatMap((k) => [...(POOLS[k] || []), ...(EXTRA[k] || [])]).concat(POOLS.tk_free || [], EXTRA.tk_free || []).filter((x) => !used.has(x.name) && !homesOf(s, x.name).length);
    if (pool.length) {
      const c = rng.pick(near), who = rng.pick(pool); used.add(who.name);
      addFree(s, who, c, `f${s.turn}_${Math.floor(rng() * 1e6)}`, rng.shuffle ? rng : undefined);
    }
  }
  for (const n of s.nations) {
    if (!n.alive || n.horde) continue;
    const ai = n.id !== s.playerId || s.spectator;
    const mine = cities.filter((c) => c.owner === n.id);
    const gens = Object.values(s.generals).filter((g) => g.nation === n.id && g.status === 'active');
    if (ai) for (const g of Object.values(s.generals)) if (g.status === 'free' && s.castles[g.castle]?.owner === n.id && rng() < 0.4) recruit(s, g.id, n.id, rng);
    // 장수가 너무 모자라면 지방 무관이 나섬
    if (gens.length < Math.ceil(mine.length / 3) + 1 && rng() < 0.3 && mine.length) {
      const at = rng.pick(mine), id = `h${s.turn}_${n.id}_${Math.floor(rng() * 1e6)}`;
      s.generals[id] = { id, pool: n.pools?.[0], name: `${at.name} 교위`, war: rng.int(45, 70), lead: rng.int(45, 70), intel: rng.int(35, 65), pol: rng.int(35, 65), traits: [], nation: n.id, castle: at.id, unit: null, status: 'active' };
      if (!ai) log(s, `⭐ ${at.name} 교위가 벼슬길에 나섰습니다.`, 'info', [n.id]);
    }
  }
  for (const g of Object.values(s.generals)) {
    if (g.status !== 'prisoner') continue;
    g.held = (g.held || 0) + 1;
    const cap = s.nations[g.captor];
    if (!cap?.alive) { release(s, g.id, g.captor); continue; }
    if (g.captor === s.playerId && !s.spectator) continue; // 내 포로는 내가 처리
    if (g.band) { escape(s, g); continue; } // 내 장수단은 남의 사람이 되지 않음
    if (rng() < 0.3) { recruit(s, g.id, cap.id, () => 0); continue; }
    if (g.held >= 6) {
      const home = s.nations[g.nation]?.alive ? s.castles.find((c) => c.owner === g.nation) : null;
      if (home) Object.assign(g, { status: 'active', castle: home.id, held: 0, captor: null });
      else Object.assign(g, { status: 'free', nation: null, castle: rng.pick(cities).id, captor: null });
    }
  }
}

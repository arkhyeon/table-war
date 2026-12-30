// ───────── 육각 전장 모드: 속국·항복 권유·세력 흡수 ─────────
// 속국: 종주국과 서로 칠 수 없고, 턴마다 금 수입의 15%를 바치며, 종주국이 싸우는 나라를 함께 침
// 항복 권유: 아주 약한 나라(또는 오래된 속국)를 통째로 흡수 — 도시·장수·부대가 넘어옴
import { heirCard } from './hex14rogue.js';
import { fixJosa } from './josa.js';
import { fmtGold } from './format.js';
import { log, enemy } from './hex14.js';
import { powerOf, pactOf, relOf, addRel, incomeOf, PACT, dominantOf, bordering } from './hex14gov.js';
import { answerLord, lordText, lordAngry } from './hex14guard.js';
import { shut } from './hex14final.js';
import { vassalShut } from './hex14field.js';

const cities = (s, nid) => s.castles.filter((c) => c.owner === nid && c.kind !== 'pass').length;
export const lordOf = (s, nid) => (s.pacts || []).find((p) => p.type === 'vassal' && p.b === nid)?.a ?? null;
export const vassalsOf = (s, nid) => (s.pacts || []).filter((p) => p.type === 'vassal' && p.a === nid).map((p) => p.b);
const ratio = (s, a, b) => powerOf(s, b) / Math.max(1, powerOf(s, a)); // b가 a에 비해 얼마나 센가

// 가까운 나라: 내 성이나 내 속국의 성에서 12칸 안 (지구 반대편 나라가 속국이 되지는 않게)
export const nearRealm = (s, grid, a, b) => !grid || [a, ...vassalsOf(s, a)].some((x) => x !== b && bordering(s, grid, x, b));
export const VASSAL_WAIT = 36, SURR_REST = 6;
// 항복 권유를 다시 할 수 있을 때까지 남은 턴
export const surrWait = (s, a, b) => Math.max(0, (s.nations[a].surrNo?.[b] ?? -99) + SURR_REST - s.turn);

export function makeVassal(s, lord, vas) {
  s.pacts = s.pacts.filter((p) => !((p.a === lord && p.b === vas) || (p.a === vas && p.b === lord)));
  s.pacts.push({ a: lord, b: vas, type: 'vassal', until: 1e9, since: s.turn });
  addRel(s, lord, vas, 10);
  // 서로 노리던 명령은 풀어 줌
  for (const u of s.units) {
    if (u.nation !== lord && u.nation !== vas) continue;
    const other = u.nation === lord ? vas : lord, o = u.order;
    if ((o?.kind === 'castle' && s.castles[o.id]?.owner === other) || (o?.kind === 'unit' && s.units.find((x) => x.id === o.id)?.nation === other)) { u.order = null; u.path = []; u.queue = []; }
  }
  log(s, `👑 ${s.nations[vas].name}이(가) ${s.nations[lord].name}의 속국이 되었습니다.`, 'diplo', [lord, vas]);
}

// 경계: 요 여섯 턴 사이에 속국을 얻었으면 다른 나라들이 경계해 다음 요구가 잘 안 통함 (큰 나라가 첫 턴에 말 몇 마디로 천하를 다 얻지 않게)
export const WARY = 6;
export const fresh = (s, a) => (s.pacts || []).filter((p) => p.type === 'vassal' && p.a === a && s.turn - p.since < WARY);
// a가 b에게 속국이 되라고 요구할 때 받아들일 확률
export function vassalChance(s, a, b, grid = null) {
  if (shut(s, a, b)) return 0; // 천하 결전 중인 나라는 말로 꺾이지 않음
  if (!nearRealm(s, grid, a, b)) return 0;
  if (pactOf(s, a, b)?.type === 'vassal' || lordOf(s, b) !== null) return 0;
  const r = ratio(s, a, b);
  if (r > 0.5) return 0;
  const tide = dominantOf(s) === a ? 0.25 : 0; // 대세가 기운 나라의 요구는 잘 받아들임
  return Math.max(0, Math.min(0.9, (0.5 - r) * 1.6 + (relOf(s, a, b) - 40) / 100 + tide)) * 0.4 ** fresh(s, a).length;
}
// a가 b(더 센 나라)에게 속국으로 받아 달라고 청할 때
export function protectChance(s, a, b) {
  if (lordOf(s, a) !== null || (s.final?.boss && shut(s, a, b)) || vassalShut(s, b, a)) return 0;
  const r = ratio(s, a, b);
  if (r < 2) return 0;
  return Math.max(0.1, Math.min(0.95, 0.5 + (relOf(s, a, b) - 30) / 100));
}
// a가 b에게 항복(흡수)을 권할 때: 도시 3곳 이하에 아주 약하거나, 1년(36턴) 넘은 속국 — 큰 나라일수록 버팀
export function surrenderChance(s, a, b, grid = null) {
  if (shut(s, a, b)) return 0; // 천하 결전 중인 나라는 말로 꺾이지 않음
  if (!nearRealm(s, grid, a, b)) return 0;
  const r = ratio(s, a, b), rel = relOf(s, a, b);
  const vas = (s.pacts || []).find((p) => p.type === 'vassal' && p.a === a && p.b === b);
  if (vas) return s.turn - vas.since < VASSAL_WAIT ? 0 : Math.max(0.02, Math.min(0.7, 0.3 + (rel - 50) / 80 + (0.3 - r) - Math.max(0, cities(s, b) - 3) * 0.04));
  if (cities(s, b) > 3 || r > 0.2) return 0;
  return Math.max(0.03, Math.min(0.6, 0.12 + (0.2 - r) * 2 + (rel - 50) / 120));
}

export function absorb(s, a, b) {
  const nb = s.nations[b];
  for (const c of s.castles) if (c.owner === b) { c.owner = a; c.bandit = null; c.capital = false; }
  for (let t = 0; t < s.owner.length; t++) if (s.owner[t] === b) s.owner[t] = a;
  for (const g of Object.values(s.generals)) {
    if (g.nation !== b || (g.status !== 'active' && g.status !== 'prisoner')) continue;
    if (g.status === 'active') { g.nation = a; g.meritAt = g.merit || 0; if (g.ruler) g.ruler = undefined; } // meritAt: 우리 편이 되기 전의 공 (으뜸 공신을 셀 때 뺌)
  }
  for (const u of s.units) if (u.nation === b) { u.nation = a; u.order = null; u.path = []; u.queue = []; }
  s.pacts = s.pacts.filter((p) => p.a !== b && p.b !== b);
  nb.alive = false;
  log(s, `🏳️ ${nb.name}이(가) ${s.nations[a].name}에 항복해 흡수되었습니다!`, 'capture', [a, b]);
  heirCard(s, b, a);
}

// 플레이어(또는 누구든) 행동 — 플레이어에게 오는 것은 사신 창으로
export function demandVassal(s, a, b, rng = Math.random, grid = null) {
  const n = s.nations[a], why = vassalShut(s, a, b);
  if (why) return { ok: false, msg: why };
  if (n.lastAsk?.[b] === s.turn) return { ok: false, msg: '이번 턴에 이미 사신을 보냈습니다.' };
  n.lastAsk = { ...(n.lastAsk || {}), [b]: s.turn };
  if (b === s.playerId && !s.spectator) { if (!s.inbox.length && s.turn - (s.envoyAt ?? -99) >= 3) { s.inbox.push({ from: a, type: 'vassal_demand' }); s.envoyAt = s.turn; } return { ok: true, msg: '' }; }
  if (rng() < vassalChance(s, a, b, grid)) { makeVassal(s, a, b); return { ok: true, msg: `${s.nations[b].name}이(가) 속국이 되었습니다!` }; }
  addRel(s, a, b, -8);
  return { ok: true, msg: `${s.nations[b].name}이(가) 속국 요구를 거절했습니다. (우호 −8)` };
}
export function askProtection(s, a, b, rng = Math.random) {
  const n = s.nations[a], why = vassalShut(s, b, a);
  if (why) return { ok: false, msg: why };
  if (n.lastAsk?.[b] === s.turn) return { ok: false, msg: '이번 턴에 이미 사신을 보냈습니다.' };
  n.lastAsk = { ...(n.lastAsk || {}), [b]: s.turn };
  if (b === s.playerId && !s.spectator) { if (!s.inbox.length && s.turn - (s.envoyAt ?? -99) >= 3) { s.inbox.push({ from: a, type: 'vassal_offer' }); s.envoyAt = s.turn; } return { ok: true, msg: '' }; }
  if (rng() < protectChance(s, a, b)) { makeVassal(s, b, a); return { ok: true, msg: `${s.nations[b].name}의 속국이 되었습니다. 상호 불가침 · 매 턴 금 수입의 15% 조공.` }; }
  return { ok: true, msg: `${s.nations[b].name}이(가) 거절했습니다.` };
}
export function urgeSurrender(s, a, b, rng = Math.random, grid = null) {
  const n = s.nations[a];
  if (surrWait(s, a, b)) return { ok: false, msg: `재시도 대기 중: ${surrWait(s, a, b)}턴 뒤 다시 권유할 수 있습니다.` };
  if (n.lastAsk?.[b] === s.turn) return { ok: false, msg: '이번 턴에 이미 사신을 보냈습니다.' };
  n.lastAsk = { ...(n.lastAsk || {}), [b]: s.turn };
  if (rng() < surrenderChance(s, a, b, grid)) { absorb(s, a, b); return { ok: true, msg: `${s.nations[b].name}이(가) 항복했습니다! 모든 도시와 장수를 획득했습니다.` }; }
  addRel(s, a, b, -10);
  n.surrNo = { ...(n.surrNo || {}), [b]: s.turn };
  return { ok: true, msg: `${s.nations[b].name}이(가) 항복을 거절했습니다. (우호 −10)` };
}
export function declareIndependence(s, vas) {
  const lord = lordOf(s, vas);
  if (lord === null) return { ok: false, msg: '속국이 아닙니다.' };
  s.pacts = s.pacts.filter((p) => !(p.type === 'vassal' && p.b === vas));
  addRel(s, vas, lord, -30);
  if (vas === s.playerId && !s.spectator) lordAngry(s, lord); // 종주국은 가만있지 않음
  log(s, `⚔️ ${s.nations[vas].name}이(가) ${s.nations[lord].name}에게서 독립을 선언했습니다!`, 'diplo', [vas, lord]);
  return { ok: true, msg: `독립! ${s.nations[lord].name}과(와)의 우호가 크게 하락했습니다.` };
}

// 종주국이 지금 가장 많이 싸우는 나라
function lordEnemy(s, lord) {
  const m = new Map();
  for (const u of s.units) {
    const o = u.order?.kind === 'castle' ? s.castles[u.order.id]?.owner : null;
    if (u.nation === lord && o !== null && o !== undefined && o !== lord) m.set(o, (m.get(o) || 0) + u.troops);
    if (o === lord && u.nation !== lord) m.set(u.nation, (m.get(u.nation) || 0) + u.troops);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

// 턴마다: 조공, 속국이 종주국 전쟁을 돕기, 끼인 약소국은 속국을 청함, 오래된 속국은 흡수되기도
export function vassalTurn(s, grid, rng) {
  for (const p of (s.pacts || []).filter((x) => x.type === 'vassal')) {
    const lord = s.nations[p.a], vas = s.nations[p.b];
    if (!lord?.alive || !vas?.alive) continue;
    // 컴퓨터 속국이 종주국보다 1.2배 넘게 세지면 독립 (종주국보다 커진 속국이 계속 조공하지 않게)
    if ((p.b !== s.playerId || s.spectator) && powerOf(s, p.b) > powerOf(s, p.a) * 1.2 && cities(s, p.b) > cities(s, p.a)) { declareIndependence(s, p.b); continue; }
    const pay = Math.round(incomeOf(s, p.b) * (p.rate || 0.15));
    if (pay > 0 && vas.gold >= pay) { vas.gold -= pay; lord.gold += pay; }
    // 컴퓨터 속국은 종주국의 적을 함께 침
    if (p.b !== s.playerId || s.spectator) {
      const foe = lordEnemy(s, p.a);
      if (foe !== null && foe !== p.b && enemy(s, p.b, foe)) { vas.strat = 'ride'; vas.focus = foe; vas.stratAt = s.turn; }
    }
    // 컴퓨터끼리: 1년 넘은 속국은 가끔 흡수
    const ai = (id) => id !== s.playerId || s.spectator;
    if (ai(p.a) && ai(p.b) && s.turn - p.since >= 36 && relOf(s, p.a, p.b) >= 55 && rng() < 0.03) absorb(s, p.a, p.b);
  }
  // 컴퓨터 강국: 가끔 아주 약한 이웃에게 속국을 요구하거나 항복을 권함
  for (const n of s.nations) {
    if (!n.alive || n.horde || (n.id === s.playerId && !s.spectator) || rng() > 0.03) continue;
    const mine = s.castles.filter((c) => c.owner === n.id);
    const weak = [...new Set(s.castles.filter((c) => c.owner !== null && c.owner !== n.id && s.nations[c.owner]?.alive && !s.nations[c.owner].horde && mine.some((m) => grid.dist(m.tile, c.tile) <= 10 * grid.k)).map((c) => c.owner))]
      .filter((x) => lordOf(s, x) === null && !vassalsOf(s, x).length && powerOf(s, x) < powerOf(s, n.id) * 0.25);
    if (!weak.length) continue;
    const t = weak[Math.floor(rng() * weak.length)];
    if (t !== s.playerId && surrenderChance(s, n.id, t) > 0.2) urgeSurrender(s, n.id, t, rng);
    else demandVassal(s, n.id, t, rng);
  }
  // 강한 이웃 사이에 끼인 컴퓨터 약소국: 가장 센 이웃에게 속국을 청함
  for (const n of s.nations) {
    if (!n.alive || n.horde || (n.id === s.playerId && !s.spectator) || lordOf(s, n.id) !== null || vassalsOf(s, n.id).length) continue;
    const mine = s.castles.filter((c) => c.owner === n.id);
    if (!mine.length || mine.length > 3) continue;
    // 적 부대가 우리 성 앞까지 왔으면 훨씬 자주 (멸망 직전에 강국에 기댐) — 도시 2곳 이하는 처음부터 서둘러 기댐 (통일 시험: 2성 나라가 16턴 만에 멸망)
    const pressed = s.units.some((u) => u.nation !== n.id && enemy(s, n.id, u.nation) && mine.some((m) => grid.dist(m.tile, u.tile) <= 4 * grid.k));
    const tiny = mine.length <= 2;
    if (rng() > (tiny ? (pressed ? 0.5 : 0.25) : pressed ? 0.2 : 0.05)) continue;
    const near = new Set();
    for (const c of s.castles) if (c.owner !== null && c.owner !== n.id && s.nations[c.owner]?.alive && mine.some((m) => grid.dist(m.tile, c.tile) <= 10 * grid.k)) near.add(c.owner);
    const strong = [...near].filter((x) => powerOf(s, x) > powerOf(s, n.id) * (tiny ? 2 : 2.5)).sort((a, b) => powerOf(s, b) - powerOf(s, a));
    if (strong.length >= 1 && (tiny || strong.length >= 2 || pressed || rng() < 0.4)) askProtection(s, n.id, strong[0], rng);
  }
}

export const vassalInboxText = (s, p) => fixJosa(p.type.startsWith('lord_') ? lordText(s, p) : p.type === 'vassal_offer' ? `우리의 속국이 되기를 청합니다. 수락 시 상호 불가침, 매 턴 금 수입의 15%를 조공으로 받고 우리 전쟁에 참전합니다.` : p.type === 'vassal_demand' ? `우리에게 속국이 되라고 요구합니다. 수락 시 상호 불가침이지만 매 턴 금 수입의 15%(현재 약 ${fmtGold(Math.round(incomeOf(s, s.playerId) * 0.15))})를 조공으로 바칩니다.` : null);
export { PACT, answerLord };

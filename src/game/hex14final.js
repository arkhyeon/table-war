// ───────── 천하 결전: 대세가 기운 뒤의 긴 뒷정리 대신, 온 천하가 한꺼번에 맞서는 마지막 싸움 (통일 모드) ─────────
// 18순부터, 우리(속국 포함)가 도시 절반(힘이 크게 앞서면 셋 가운데 하나)을 넘기고 힘도 나머지 모두를 합친 것보다 세지면, 남은 나라가 맹주 아래 뭉침 (한 해가 지나면 도시 넷 가운데 하나로 홀로 앞서도 옴 → LEAD)
//   · 맹주의 도읍(멀면 전선 가까운 본진)을 빼앗으면 남은 나라가 모두 항복해 천하통일
//   · 우리와 약조(정전·동맹·공동 방어)를 맺은 나라는 결전에 끼지 않고 지켜봄 — 외교를 해 둔 보람. 다만 우리와 힘을 견줄 만한 큰 나라는 약조를 깨고 나섬
//   · 기한까지 못 빼앗으면 연합은 흩어지고 겁먹은 작은 나라들이 속국이 됨. 우리 도시가 3할 아래로 줄어도 끝
// 우리가 아직 작을 때는 거꾸로 이웃들과 함께 가장 센 나라를 침 → hex14boss.js (s.final.boss)
// s.final = { stage: 'call' 모이는 중 · 'war' 싸우는 중, head: 맹주, cap: 맹주의 도읍, ids: 뭉친 나라들, at: 시작 순, until: 끝 순 }
import { log, order, findPath, moveCost, besieged, sendTroops } from './hex14.js';
import { powerOf, pactOf, makePact } from './hex14gov.js';
import { lordOf, vassalsOf, makeVassal } from './hex14vassal.js';
import { bossAsk, bossTurn, bossWon } from './hex14boss.js';
import { fmtTroops } from './format.js';
import { uniNeed } from './hex14rogue.js';
import { fieldShut } from './hex14field.js';

export const FINAL_CALL = 2, FINAL_LEN = 18, FINAL_REST = 12;
const FROM = 18, BIG = 0.55; // FROM: 이 순부터 올 수 있음 · BIG: 우리 힘의 이만큼을 넘는 나라는 약조가 있어도 맞섬
const cities = (s) => s.castles.filter((c) => c.kind !== 'pass');
export const own = (s, id) => s.castles.filter((c) => c.owner === id && c.kind !== 'pass').length;
export const inFinal = (s, nid) => s.final?.stage === 'war' && !s.final.boss && s.final.ids.includes(nid); // 우리를 노리는 연합에 든 나라
export const bloc = (s) => [s.playerId, ...vassalsOf(s, s.playerId)];
export const blocPower = (s, ids) => ids.reduce((a, id) => a + powerOf(s, id), 0);
const others = (s) => { const b = bloc(s); return s.nations.filter((n) => n.alive && !n.horde && !n.outlaw && !b.includes(n.id) && own(s, n.id)); };
const friend = (s, id) => !!pactOf(s, s.playerId, id) && powerOf(s, id) < powerOf(s, s.playerId) * BIG;
// 결전 때문에 우리 사신을 받지 않는 나라 (모이는 동안에는 큰 나라만)
export const shut = (s, a, b) => {
  if (fieldShut(s, a, b)) return true; // 옥새를 지닌 나라·패왕
  const f = s.final; if (!f) return false;
  if (f.boss) { const us = (x) => x === s.playerId || f.allies.includes(x); return (us(a) && f.ids.includes(b)) || (us(b) && f.ids.includes(a)); } // 토벌 연합: 칠 나라와는 아무도 약조를 맺지 않음
  return a === s.playerId && f.ids.includes(b) && (f.stage === 'war' || powerOf(s, b) >= powerOf(s, a) * BIG);
};
export const cut = (s, a, b) => { const p = pactOf(s, a, b); if (!p || p.type === 'vassal') return false; s.pacts = s.pacts.filter((q) => q !== p); return true; };
const unpact = (s, id) => cut(s, s.playerId, id);
// 연합이 우리 힘의 얼마만큼은 되어야 하나: 우리가 많이 앞섰을수록, 연합에 든 나라가 적을수록 작게 (뒷정리가 길어지지 않게)
function match(s) {
  const all = cities(s).length, mine = bloc(s).reduce((a, id) => a + own(s, id), 0), foes = s.final.ids.reduce((a, id) => a + own(s, id), 0);
  return Math.max(0.3, Math.min(0.75, 0.75 - (mine / all - 0.5) * 1.6)) * (0.4 + 0.6 * Math.min(1, foes / Math.max(1, all - mine)));
}
export const tell = (s, title, text, extra = {}, kind = 'event') => { log(s, `${title}: ${text}`, kind, [s.playerId, ...(s.final?.ids || [])]); (s.eventsQ ||= []).push({ title, text, nations: [s.playerId], ...extra }); };
export const king = (s, id) => Object.values(s.generals).find((g) => g.nation === id && g.ruler && g.status === 'active')?.name;
const capOf = (s, id) => s.castles.find((c) => c.owner === id && c.capital) || s.castles.filter((c) => c.owner === id && c.kind !== 'pass').sort((a, b) => b.troops - a.troops)[0];
export const names = (s, ids, n = 4) => ids.slice(0, n).map((id) => s.nations[id].name).join('·') + (ids.length > n ? ` 등 ${ids.length}나라` : '');

// 빼앗을 곳: 맹주의 도읍. 우리 땅에서 8칸보다 멀면 연합군이 모인 전선 가까운 본진(2~8칸 안의 그 나라 성 가운데 사람이 가장 많은 곳) — 찾아가기만 하다 끝나지 않게
const FAR = 8;
// 걸어가는 길의 길이 (들판 칸으로 셈: 산을 돌거나 강을 건너면 김). 길이 없으면 Infinity
function road(s, grid, m, c) { const p = findPath(s, grid, m.tile, c.tile, s.playerId, !!m.port); if (!p) return Infinity; let v = 0, at = m.tile; for (const t of p) { v += moveCost(grid, at, t); at = t; } return v * 0.85; }
// 그 성까지 걸어서 가까운 우리 성들 [길이, 성] — 지도에서 가까워도 험산에 막혀 멀리 돌아가는 성은 뒤로
export const roads = (s, grid, my, c, n = 5) => my.map((m) => [grid.dist(m.tile, c.tile), m]).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, m]) => [road(s, grid, m, c), m]).sort((a, b) => a[0] - b[0]);
// 결전지: 빼앗을 성까지 걸어서 가까운 우리 성 넷 (포위된 성은 빼고, 가장 가까운 곳보다 한참 먼 성도 뺌) — 「결전지로 모으기」와 총공격이 씀
export function stages(s, grid) {
  const f = s.final, c = f && s.castles[f.cap]; if (!c || !f.ids.includes(c.owner)) return [];
  const L = roads(s, grid, s.castles.filter((m) => m.owner === s.playerId && m.kind !== 'pass' && !m.founding && !besieged(s, grid, m)), c, 10).filter(([d]) => d < Infinity);
  return L.filter(([d]) => d <= L[0][0] * 1.6 + 6 * (grid.k || 1)).slice(0, 4).map(([, m]) => m);
}
export const finalLeft = (s) => (s.final ? (s.final.until - s.turn) * 10 - (s.day || 0) : 0); // 결전이 끝날 때까지 남은 날
export function goalOfHead(s, grid, id, far = FAR) {
  const my = s.castles.filter((c) => c.owner === s.playerId), k = grid.k || 1, cap = capOf(s, id); if (!cap || !my.length) return null;
  const air = (c) => Math.min(...my.map((m) => grid.dist(m.tile, c.tile))), d = air(cap) <= far * k * 1.5 ? roads(s, grid, my, cap)[0][0] : Infinity; if (d <= far * k) return { c: cap, d, ok: true, hq: false };
  for (const c of s.castles.filter((c) => c.owner === id && c !== cap && c.kind !== 'pass').map((c) => [c, air(c)]).filter(([, a]) => a >= 2 * k && a <= FAR * k * 1.3).sort((x, y) => y[0].pop - x[0].pop).slice(0, 5).map(([c]) => c)) { const r = roads(s, grid, my, c, 4)[0][0]; if (r <= FAR * k * 1.35) return { c, d: r, ok: true, hq: true }; }
  const far2 = d < Infinity ? d : roads(s, grid, my, cap, 3)[0][0]; return { c: cap, d: far2 < Infinity ? far2 : air(cap), ok: far2 < Infinity, hq: false };
}
// 맹주: 가장 센 나라의 6할을 넘는 나라 가운데 우리 군대가 걸어갈 수 있는 가장 가까운 곳
function pickHead(s, grid, ids) {
  const top = Math.max(...ids.map((id) => powerOf(s, id)));
  return ids.map((id) => { const g = goalOfHead(s, grid, id), p = powerOf(s, id); return g && { id, c: g.c, hq: g.hq, p, v: g.d + (g.ok ? 0 : 1000) + (p >= top * 0.6 ? 0 : 500) }; }).filter(Boolean).sort((a, b) => a.v - b.v || b.p - a.p)[0] || null;
}
// 약조로 서로 묶고 모두 우리를 노리게 함. 우리와 약조가 끝난 나라도 연합에 듦
function bind(s) {
  const f = s.final; for (const n of others(s)) if (!f.ids.includes(n.id) && !friend(s, n.id)) f.ids.push(n.id);
  for (const id of f.ids) unpact(s, id);
  for (const a of f.ids) {
    for (const b of f.ids) { if (a >= b) continue; const p = pactOf(s, a, b); if (!p) makePact(s, a, b, 'truce'); else if (p.type !== 'vassal') p.until = Math.max(p.until, s.turn + 4); }
    const n = s.nations[a]; n.strat = 'coalition'; n.focus = s.playerId; n.stratAt = s.turn; n.stratCities = own(s, a);
  }
}
// 맹주의 도읍: 성벽을 고치고 병사를 모아 우리 힘의 k배는 지키게 (여러 부대가 힘을 모아야 떨어짐)
function fortify(s, k) {
  const c = s.castles[s.final.cap], want = Math.round(Math.max(20000, Math.min(120000, powerOf(s, s.playerId) * k)) / 1000) * 1000, n = Math.max(0, want - c.troops);
  c.troops += n; c.dur = c.maxDur; s.final.hold = Math.round(want * 0.7); return n;
}
export const capHold = (s, c) => (s.final?.cap === c.id && s.final.stage === 'war' && c.owner !== s.playerId ? s.final.hold || 0 : 0); // 맹주는 도읍을 비우고 나가지 않음
// ── 결전의 성 (토벌 연합·맞수 결전에서도 같이 씀) ──
// 배수의 진: 그 성의 수비는 조금 더 버팀
export const stand = (s, c) => (capHold(s, c) ? 0.2 : 0);
// 성을 지키는 장수: 쉬는 장수 가운데 가장 잘 지킬 사람을 불러 세움 (싸우러 나가지 않음 → hex14ai fighters)
const holder = (g) => g.lead + g.war * 0.4 + g.intel * 0.4 + (g.traits || []).reduce((a, [t, l]) => a + ({ 수성: 40, 철벽: 30, 궁술: 20 }[t] || 0) * l, 0);
export function setLord(s) {
  const f = s.final, c = f && s.castles[f.cap]; if (!c || !f.ids.includes(c.owner)) return null; const now = s.generals[f.lord];
  if (now?.status === 'active' && now.castle === c.id && now.nation === c.owner && now.unit == null) return now;
  const g = Object.values(s.generals).filter((x) => x.nation === c.owner && x.status === 'active' && x.unit == null && x.castle != null).sort((a, b) => holder(b) - holder(a))[0];
  f.lord = g ? g.id : null; if (g) g.castle = c.id; return g || null;
}
// 결전의 성에 병사가 끝없이 쌓여 뚫을 수 없게 되지 않게: 넘치는 병사는 가까운 제 나라 성으로 나가 들판에서 싸움
export function spill(s, grid) {
  const f = s.final, c = s.castles[f.cap], most = (f.hold || 0) * 2.6; if (!f.ids.includes(c.owner) || !most || c.troops <= most + 5000 || besieged(s, grid, c)) return;
  let left = c.troops - most; const G = new Set(Object.values(s.generals).filter((g) => g.nation === c.owner && g.status === 'active' && g.unit == null).map((g) => g.castle));
  for (const q of s.castles.filter((q) => q.owner === c.owner && q !== c && q.kind !== 'pass').map((q) => [grid.dist(q.tile, c.tile) * (G.has(q.id) ? 1 : 2), q]).sort((a, b) => a[0] - b[0]).slice(0, 6).map(([, q]) => q)) { if (left < 2000) break; const was = c.troops; if (sendTroops(s, grid, c.id, q.id, left).ok) left -= was - c.troops; }
}
// 구원군: 우리 군대가 그 성을 에워싸면, 들판에 있던 부대 하나가 싸움을 버리고 돌아와 성에 듦 (세 순에 한 번, 수비의 절반보다 작은 부대부터)
export function relief(s, grid) {
  const f = s.final, c = s.castles[f.cap], B = bloc(s), k = grid.k || 1; if (!f.ids.includes(c.owner) || s.turn < (f.helpAt || 0)) return;
  if (!s.units.some((u) => B.includes(u.nation) && !u.routed && (grid.dist(u.tile, c.tile) <= 1 || (u.order?.kind === 'castle' && u.order.id === c.id && grid.dist(u.tile, c.tile) <= 4 * k)))) return;
  const L = s.units.filter((u) => u.nation === c.owner && !u.dead && !u.routed && !u.transfer && u.troops >= 5000).map((u) => [grid.dist(u.tile, c.tile), u]).filter(([d]) => d > 1 && d <= 16 * k).sort((a, b) => a[0] - b[0] + (a[1].troops > c.troops * 0.5 ? 8 * k : 0) - (b[1].troops > c.troops * 0.5 ? 8 * k : 0));
  for (const [, u] of L.slice(0, 4)) {
    if (!order(s, grid, u, 'castle', c.id).ok) continue; u.queue = []; u.help = s.turn; f.helpAt = s.turn + 3; const g = s.generals[u.gens[0]];
    tell(s, '⚠️ 구원군', `${s.nations[c.owner].name}의 ${g ? `${g.name} 부대` : '부대'} ${fmtTroops(u.troops)}이 ${c.name}을(를) 구하러 돌아섰습니다. 성에 들기 전에 길을 막거나, 그 전에 성을 빼앗으세요.`, { faces: g ? [g.name] : [], tile: u.tile }, 'bad'); return;
  }
}
// 의용군: 연합이 우리 힘의 k배는 되게, 우리와 가까운 성부터 나눠 채움 (한 번에 우리 힘의 4할, 연합이 가진 병력의 6할까지만)
function rally(s, grid, k) {
  const f = s.final, B = bloc(s), L = s.castles.filter((c) => f.ids.includes(c.owner) && c.kind !== 'pass'), my = s.castles.filter((c) => B.includes(c.owner)); if (!L.length || !my.length) return 0;
  const mine = powerOf(s, s.playerId), foe = blocPower(s, f.ids), need = Math.min(mine * 0.4, foe * 0.6, mine * k - foe); if (need < 2000) return 0;
  const near = L.map((c) => [Math.min(...my.map((q) => grid.dist(q.tile, c.tile))), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c).slice(0, Math.max(4, Math.round(L.length * 0.4)));
  for (const c of near) c.troops += Math.round(need / near.length);
  return Math.round(need);
}

// 우리 쪽 힘: 우리 병력에 속국 병력의 절반 (속국은 제 땅을 지키느라 다 나서지 않음)
const might = (s) => powerOf(s, s.playerId) + 0.5 * blocPower(s, vassalsOf(s, s.playerId));
// 대세가 기울었나: 도시 절반(또는 셋 가운데 하나)을 쥐고 힘도 나머지 모두를 합친 것보다 셈. 도시만 많고 병력이 밀리면 아직 아님
// 홀로 앞섬(독주): 한 해가 지나 우리 힘이 둘째 나라의 1.7배를 넘고 (속국 빼고) 우리 도시만으로 넷 가운데 하나를 쥐면, 절반이 되기를 기다리지 않고 온 천하가 겁을 먹고 뭉침 (다 이긴 판의 뒷정리가 길어지지 않게)
export const LEAD = { turn: 36, city: 0.25, times: 1.7, rest: 0.6 };
// 지금 대세: 도시 수, 우리 힘, 나머지를 합친 힘 대비, 둘째 나라 (「이기는 길」 창도 같은 셈을 보여 줌)
export function finalState(s) {
  const all = cities(s).length, n = bloc(s).reduce((a, id) => a + own(s, id), 0), rest = others(s), m = might(s); if (!rest.length || all < 8) return null;
  const top = rest.map((q) => [powerOf(s, q.id), q]).sort((a, b) => b[0] - a[0])[0];
  return { all, n, solo: own(s, s.playerId), r: m / Math.max(1, blocPower(s, rest.map((q) => q.id))), times: m / Math.max(1, top[0]), next: top[1] };
}
export function finalReady(s) {
  const f = finalState(s); if (!f) return false; const { all, n, solo, r, times } = f;
  if (s.rogue) return n >= s.rogue.goal && r >= uniNeed(s) && !(s.rogue.cur && !s.rogue.cur.calm); // 난세 마지막 단계 (고비를 치르는 동안에는 기다림)
  return (n >= all * 0.5 && r >= 1.05) || (n >= all * 0.36 && r >= 1.2) || (s.turn >= LEAD.turn && solo >= all * LEAD.city && times >= LEAD.times && r >= LEAD.rest);
}

export function finalTurn(s, grid) {
  if (s.final?.boss && lordOf(s, s.playerId) !== null) { s.bossRest = s.turn + 18; s.final = null; tell(s, '🕊️ 연합이 흩어짐', '맹주인 우리가 남의 속국이 되자, 함께하던 나라들이 저마다 갈라졌습니다.'); return; }
  if ((s.rogue && !s.rogue.unify) || s.spectator || s.tutGame || s.over || (s.keepPlaying && !s.keepPlaying.boss) || s.opts?.finalWar === false || !s.nations[s.playerId]?.alive || lordOf(s, s.playerId) !== null) { s.final = null; return; }
  const f = s.final, me = s.nations[s.playerId];
  if (f?.boss) return bossTurn(s, grid);
  if (!f) {
    if (s.turn < FROM || s.turn < (s.finalRest || 0) || !finalReady(s)) return s.rogue ? undefined : bossAsk(s, grid);
    const rest = others(s), pals = rest.filter((n) => friend(s, n.id)), foes = rest.filter((n) => !pals.includes(n)); if (!foes.length) return;
    const free = foes.filter((n) => lordOf(s, n.id) === null), H = pickHead(s, grid, (free.length ? free : foes).map((n) => n.id)); if (!H) return; const head = s.nations[H.id], cap = H.c;
    s.league = null; s.final = { stage: 'call', head: head.id, cap: cap.id, hq: H.hq, n0: bloc(s).reduce((a, id) => a + own(s, id), 0), ids: foes.map((n) => n.id), at: s.turn + FINAL_CALL, until: s.turn + FINAL_CALL + FINAL_LEN };
    const broke = foes.filter((n) => unpact(s, n.id)).map((n) => n.id);
    tell(s, '⚔️ 천하 결전', `대세가 ${me.name}(으)로 기울자 ${foes.length > 1 ? `남은 나라들이 ${head.name}을(를) 맹주로 받들고 뭉칩니다` : `${head.name}이(가) 마지막으로 맞섭니다`}.${broke.length ? ` ${names(s, broke)}은(는) 우리와 맺은 약조를 깼습니다.` : ''} ${FINAL_CALL}순 뒤 한꺼번에 쳐들어옵니다. ${H.hq ? '연합군이 모이는 본진' : '맹주의 도읍'} ${cap.name}을(를) 빼앗으면 모두 항복해 천하통일입니다.${pals.length ? ` ${names(s, pals.map((n) => n.id))}은(는) 약조를 지켜 끼지 않습니다.` : ''}`, { faces: [king(s, head.id)].filter(Boolean), tile: cap.tile, big: '천하 결전' });
    return;
  }
  f.ids = f.ids.filter((id) => s.nations[id].alive && own(s, id) && !bloc(s).includes(id) && !friend(s, id));
  const cap = s.castles[f.cap], mineN = bloc(s).reduce((a, id) => a + own(s, id), 0);
  if (f.stage === 'war' && (bloc(s).includes(cap.owner) || !f.ids.length)) return finalWon(s);
  if (!f.ids.length) { s.final = null; return; }
  if (!f.ids.includes(f.head)) { // 맹주가 사라짐(모이는 동안이거나 남에게): 다음 센 나라가 맹주
    const H = pickHead(s, grid, f.ids), c = H.c; f.head = H.id; f.cap = c.id; f.hq = H.hq; if (f.stage === 'war') fortify(s, 0.1);
    tell(s, '⚔️ 새 맹주', `${s.nations[f.head].name}이(가) 연합의 새 맹주가 되었습니다. 이제 ${c.name}을(를) 빼앗으면 끝납니다.`, { tile: c.tile });
  } else if (cap.owner !== f.head) { const g = goalOfHead(s, grid, f.head); f.cap = g.c.id; f.hq = g.hq; if (f.stage === 'war') fortify(s, 0.1); tell(s, g.hq ? '⚔️ 맹주의 새 본진' : '⚔️ 맹주의 새 도읍', `맹주 ${s.nations[f.head].name}이(가) ${g.c.name}(으)로 물러났습니다.`, { tile: g.c.tile }); }
  if (mineN < Math.min(cities(s).length * 0.3, (f.n0 || Infinity) * 0.65)) {
    const nm = s.nations[f.head].name; s.finalRest = s.turn + FINAL_REST; s.final = null;
    tell(s, '🕊️ 결전이 끝남', `우리 땅이 크게 줄자 ${nm}을(를) 따르던 나라들이 저마다 갈라졌습니다. 힘을 되찾으면 다시 결전이 옵니다.`); return;
  }
  if (f.stage === 'call') {
    if (s.turn < f.at) return;
    f.stage = 'war'; bind(s); const k = match(s), n = fortify(s, 0.2 * k) + rally(s, grid, k), g = setLord(s);
    tell(s, '🔥 결전의 날', `${names(s, f.ids)}이(가) ${f.ids.length > 1 ? '일제히' : '마지막'} 깃발을 올렸습니다.${n ? ` 의용군 ${fmtTroops(n)}이 도읍과 전선에 모였습니다.` : ''}${g ? ` ${s.castles[f.cap].name}은(는) ${g.name}이(가) 지킵니다.` : ''} ${FINAL_LEN}순 안에 ${s.castles[f.cap].name}을(를) 빼앗으세요!`, { faces: [king(s, f.head)].filter(Boolean), tile: s.castles[f.cap].tile, big: '결전의 날' }, 'bad');
    return;
  }
  bind(s); setLord(s); spill(s, grid); if (s.turn < f.until) relief(s, grid);
  // 여섯 순마다 다시 모병: 결전이 싱겁게 끝나지 않게
  if ((s.turn - f.at) % 6 === 0 && s.turn < f.until) { const n = rally(s, grid, match(s) * 0.65); if (n) log(s, `🔥 연합이 의용군 ${fmtTroops(n)}을 더 모았습니다.`, 'bad', [s.playerId]); }
  if (s.turn >= f.until) {
    const small = f.ids.filter((id) => id !== f.head && lordOf(s, id) === null && powerOf(s, id) < powerOf(s, s.playerId) * 0.12); for (const id of small) makeVassal(s, s.playerId, id);
    s.finalRest = s.turn + FINAL_REST; s.final = null;
    tell(s, '🏳️ 연합이 흩어짐', `반년을 버틴 끝에 연합이 지쳐 갈라졌습니다.${small.length ? ` ${names(s, small)}이(가) 우리에게 항복해 속국이 되었습니다.` : ''} ${FINAL_REST}순 뒤 다시 뭉칠 수 있습니다.`);
  }
}
// 맹주의 도읍이 떨어짐: 남은 나라가 모두(지켜보던 나라까지) 항복해 천하통일
function finalWon(s) {
  const hq = s.final?.hq, L = others(s).map((n) => n.id).filter((id) => lordOf(s, id) === null); s.final = null; s.finalWon = s.turn;
  for (const id of L) { s.pacts = (s.pacts || []).filter((p) => !(p.type !== 'vassal' && ((p.a === s.playerId && p.b === id) || (p.a === id && p.b === s.playerId)))); makeVassal(s, s.playerId, id); }
  log(s, `👑 맹주의 ${hq ? '본진' : '도읍'}이 떨어지자 ${L.length ? `${names(s, L)}이(가) 무릎을 꿇었습니다` : '더는 맞설 나라가 없습니다'}. 천하통일!`, 'capture', [s.playerId]);
  s.over = { winner: s.playerId, final: true };
}
// 날마다: 맹주의 도읍을 빼앗은 날 바로 끝남
export function finalDay(s) {
  const f = s.final; if (!f || f.stage !== 'war' || s.over) return;
  const c = s.castles[f.cap]; if (!bloc(s).includes(c.owner)) return;
  if (f.boss) { s.fx.push({ type: 'boss', tile: c.tile, text: `${s.nations[f.head].name}의 ${f.hq ? '본진' : '도읍'} 함락`, sub: '천하가 우리에게 무릎을 꿇습니다' }); return bossWon(s); }
  s.fx.push({ type: 'boss', tile: c.tile, text: `맹주의 ${f.hq ? '본진' : '도읍'} 함락`, sub: '남은 나라가 모두 항복합니다' }); finalWon(s);
}

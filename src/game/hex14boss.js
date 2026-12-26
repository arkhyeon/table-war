// ───────── 토벌 연합: 우리가 아직 크지 않을 때 오는 천하 결전 (통일 모드) ─────────
// 30순부터, 천하에서 가장 센 나라가 힘의 4분의 1쯤을 쥐면(순이 지날수록 문턱이 낮아짐) 이웃들이 우리를 맹주로 받들어 함께 치자고 함 — 사건 카드라 거절해도 됨
//   · 받아들이면: 이웃들과 정전, 그 나라와 전쟁, 원군. 18순 안에 그 나라의 도읍(멀면 전선 가까운 본진)을 우리가 빼앗으면 천하의 주인
//   · 힘이 비슷한 맞수면 연합 없이 둘이서 천하를 걸고 겨룸
//   · 못 빼앗으면 연합만 흩어지고 판은 이어짐. 반년 뒤 다시 기회가 옴
// s.final = { boss: true, stage, head: 칠 나라, cap: 빼앗을 성, hq: 본진인가, ids: 그 나라와 속국, allies: 함께 싸우는 나라들, at, until, n0: 시작할 때 우리 도시, took: 그동안 빼앗은 그 나라 성 }
import { log, roomOf, besieged } from './hex14.js';
import { powerOf, pactOf, makePact, relOf, addRel, bordering } from './hex14gov.js';
import { lordOf, vassalsOf, absorb } from './hex14vassal.js';
import { FINAL_CALL, FINAL_LEN, bloc, blocPower, goalOfHead, roads, setLord, spill, relief, king, names, own, tell, cut } from './hex14final.js';
import { fmtTroops } from './format.js';

export const BOSS_FROM = 30, BOSS_REST = 12, BOSS_LOST = 18;
const REACH = 11; // 이보다 먼 성은 반년 안에 빼앗기 어려움
export const EVEN = 0.85, DUO = 0.5; // EVEN: 힘이 이만큼은 되면 맞수 · DUO: 도와줄 이웃이 하나도 없으면(천하가 둘로 갈림) 이만큼만 돼도 둘이서 겨룸
export const WEAK = 0.15; // 힘이 이만큼도 안 되면 아무도 맹주로 받들지 않음
const cityAll = (s) => s.castles.filter((c) => c.kind !== 'pass').length;
export const bossNeed = (s) => Math.max(5, Math.min(10, Math.round(cityAll(s) * 0.04))); // 맹주로 불리려면 있어야 할 도시 수
export const ripe = (turn) => Math.max(0.15, 0.32 - 0.006 * Math.max(0, turn - 24)); // 가장 센 나라가 쥔 힘의 몫: 30순 28%, 42순 21%, 52순부터 15%
const ownN = (s) => bloc(s).reduce((a, id) => a + own(s, id), 0);
const side = (s, id) => [id, ...vassalsOf(s, id)];
// 우리 말고 홀로 선 나라들을 힘(속국까지) 순으로
export function rivals(s) {
  const L = s.nations.filter((n) => n.alive && !n.horde && !n.outlaw && n.id !== s.playerId && lordOf(s, n.id) === null && own(s, n.id)).map((n) => ({ id: n.id, p: blocPower(s, side(s, n.id)) })).sort((a, b) => b.p - a.p);
  const mine = blocPower(s, bloc(s)); return { L, mine, all: mine + L.reduce((a, x) => a + x.p, 0) };
}
// 원군: 저마다 힘의 3~7%(우호가 높을수록 많이), 한 나라에 3만까지. 모두 합쳐 우리 힘의 절반(적어도 2만)까지
export function aidOf(s, allies, k = 1) {
  const L = allies.map((id) => [id, Math.min(30000, powerOf(s, id) * (0.03 + 0.04 * (relOf(s, s.playerId, id) / 100))) * k]), sum = L.reduce((a, [, v]) => a + v, 0), f = Math.min(1, Math.max(20000, powerOf(s, s.playerId) * 0.5) / Math.max(1, sum));
  return L.map(([id, v]) => [id, Math.floor((v * f) / 500) * 500]).filter(([, v]) => v >= 1000);
}
const sumOf = (L) => L.reduce((a, [, v]) => a + v, 0);
// 그 나라를 함께 칠 만한 이웃들
export const palsFor = (s, grid, id, L) => L.filter((n) => n.id !== id && relOf(s, s.playerId, n.id) >= 10 && !(pactOf(s, id, n.id) && relOf(s, id, n.id) >= 60) && (bordering(s, grid, n.id, id) || bordering(s, grid, n.id, s.playerId))).map((n) => n.id);
// 지금 칠 만한 나라 (없으면 null)
export function bossPick(s, grid) {
  if (ownN(s) < bossNeed(s)) return null;
  const { L, mine, all } = rivals(s); if (!L.length || L[0].p < all * ripe(s.turn) || mine < L[0].p * WEAK) return null;
  for (const x of L) {
    if (x.p < L[0].p * 0.7 || x.p < mine * 0.6) break; // 우리보다 한참 작은 나라를 「천하의 맞수」라 하지 않음
    const g = goalOfHead(s, grid, x.id, REACH); if (!g?.ok || g.d > REACH * (grid.k || 1)) continue;
    let even = mine >= x.p * EVEN; const allies = even ? [] : palsFor(s, grid, x.id, L);
    if (!even && !allies.length) { if (mine < x.p * DUO) continue; even = true; }
    return { boss: x.id, cap: g.c.id, hq: g.hq, even, allies, share: Math.round((x.p / all) * 100), aid: sumOf(aidOf(s, allies)) };
  }
  return null;
}
// 순마다: 때가 되면 사건 카드로 물음
export function bossAsk(s, grid) {
  if (s.keepPlaying || s.turn < BOSS_FROM || s.turn < (s.bossRest || 0) || s.affair) return;
  const x = bossPick(s, grid); if (!x) return;
  s.affair = { id: 'boss', turn: s.turn, x: { W: 1000, few: 1, ...x } }; s.affairAt = s.turn; s.bossRest = s.turn + BOSS_REST;
}
export function bossStart(s, grid, x) {
  s.league = null;
  s.final = { boss: true, stage: 'call', even: !!x.even, head: x.boss, cap: x.cap, hq: !!x.hq, ids: side(s, x.boss), allies: x.allies.slice(), at: s.turn + FINAL_CALL, until: s.turn + FINAL_CALL + FINAL_LEN, n0: ownN(s), took: 0 };
  bind(s, grid);
  const B = s.nations[x.boss], c = s.castles[x.cap];
  tell(s, x.even ? `⚔️ ${B.name}과(와)의 결전` : `⚔️ ${B.name} 토벌 연합`, `${x.even ? `우리와 ${B.name}이(가) 천하를 걸고 겨룹니다. 다른 나라들은 숨죽이고 지켜봅니다.` : `${names(s, s.final.allies)}이(가) 우리를 맹주로 받들고 싸움을 멈췄습니다.`} ${FINAL_CALL}순 뒤 ${x.even ? '싸움이 시작됩니다' : '원군이 오고 함께 쳐들어갑니다'}. 그때부터 ${FINAL_LEN}순 안에 ${x.hq ? '적의 본진' : '적의 도읍'} ${c.name}을(를) 우리가 빼앗으면 천하의 주인이 됩니다.`, { faces: [king(s, x.boss)].filter(Boolean), tile: c.tile, big: x.even ? '천하 결전' : `${B.name} 토벌`, bigSub: x.even ? `${B.name}과(와) 천하를 걸고` : '우리가 맹주입니다' });
  return x.even ? '' : `${names(s, s.final.allies)}과(와) 정전을 맺었습니다.`;
}
// 약조를 이어 가고(우리·함께 싸우는 나라끼리), 칠 나라와 맺은 약조는 끊음
function bind(s, grid) {
  const f = s.final, P = s.playerId;
  f.ids = side(s, f.head).filter((id) => s.nations[id].alive && own(s, id));
  f.allies = f.allies.filter((id) => s.nations[id].alive && own(s, id) && lordOf(s, id) === null && !f.ids.includes(id) && (!f.bound || pactOf(s, P, id))); // 우리가 먼저 약조를 깬 나라는 빠짐
  const L = [P, ...f.allies];
  for (const a of L) for (const b of L) { if (a >= b) continue; const p = pactOf(s, a, b); if (!p) makePact(s, a, b, 'truce'); else if (p.type !== 'vassal') p.until = Math.max(p.until, s.turn + 4); }
  for (const a of [...bloc(s), ...f.allies]) for (const b of f.ids) cut(s, a, b);
  f.bound = 1; s.inbox = (s.inbox || []).filter((x) => !f.ids.includes(x.from) || x.type === 'ransom');
  if (f.stage !== 'war') return;
  f.front = f.allies.filter((id) => bordering(s, grid, id, f.head));
  for (const id of f.front) { const n = s.nations[id]; n.strat = 'coalition'; n.focus = f.head; n.stratAt = s.turn; n.stratCities = own(s, id); }
  if (f.even) { const n = s.nations[f.head]; n.strat = 'coalition'; n.focus = P; n.stratAt = s.turn; n.stratCities = own(s, n.id); }
  for (const u of s.units) if (u.nation !== P && u.order?.kind === 'castle' && u.order.id === f.cap && s.castles[f.cap].owner !== u.nation) { u.order = null; u.path = []; } // 그 성은 맹주의 몫
}
// 컴퓨터 나라가 꼭 노려야 할 나라 (토벌 연합이면 칠 나라, 맞수 결전이면 우리)
export const bossFocus = (s, nid) => { const f = s.final; if (!f?.boss || f.stage !== 'war') return null; return f.front?.includes(nid) ? f.head : f.even && nid === f.head ? s.playerId : null; };
export const bossGoal = (s, nid, cid) => !!s.final?.boss && s.final.stage === 'war' && s.final.cap === cid && nid !== s.playerId; // 다른 나라는 맹주가 칠 성을 건드리지 않음
// 도읍 수비: 우리 힘의 k배와 그 나라 힘의 1/20 가운데 큰 쪽(2만~12만)까지, 그 나라의 우리와 먼 성부터 병사를 불러 모음
function fortify(s, grid, k) {
  const f = s.final, c = s.castles[f.cap], my = s.castles.filter((q) => q.owner === s.playerId), want = Math.round(Math.max(20000, Math.min(120000, Math.max(blocPower(s, bloc(s)) * k, powerOf(s, f.head) * 0.05))) / 1000) * 1000; let need = want - c.troops;
  const from = s.castles.filter((q) => q.owner === f.head && q !== c && q.troops > 4000).map((q) => [Math.min(...my.map((m) => grid.dist(m.tile, q.tile))), q]).sort((a, b) => b[0] - a[0]).map(([, q]) => q);
  for (const q of from) { if (need <= 0) break; const v = Math.min(need, Math.round((q.troops - 2000) * 0.5)); q.troops -= v; c.troops += v; need -= v; }
  if (need > 0) c.troops += Math.round(need * 0.5); // 모자라면 의용군
  c.dur = c.maxDur; f.hold = Math.round(want * 0.7);
}
// 원군이 우리 전선 성에 닿음 (보낸 나라의 큰 성에서 빠짐)
function sendAid(s, grid, k) {
  const f = s.final, goal = s.castles[f.cap], L = aidOf(s, f.allies, k); let sum = 0;
  const to = s.castles.filter((c) => c.owner === s.playerId && c.kind !== 'pass' && !c.founding && !besieged(s, grid, c)).sort((a, b) => grid.dist(a.tile, goal.tile) - grid.dist(b.tile, goal.tile)).slice(0, 8); if (!to.length) return null;
  to.splice(0, to.length, ...roads(s, grid, to, goal, 8).slice(0, 4).map(([, c]) => c)); // 걸어서 가까운 성부터
  for (const [id, v] of L) { let left = v; for (const c of s.castles.filter((q) => q.owner === id && q.troops > 4000).sort((a, b) => b.troops - a.troops)) { if (left <= 0) break; const x = Math.min(left, c.troops - 3000); c.troops -= x; left -= x; } sum += v - left; }
  const at = []; let left = sum; for (const [i, c] of to.entries()) { if (left <= 0) break; const x = i === to.length - 1 ? left : Math.min(left, Math.max(0, roomOf(c, s))); if (x < 500) continue; c.troops += x; left -= x; at.push(c.name); }
  return sum ? { sum, at, from: L.map(([id]) => id) } : null;
}
const quit = (s, title, text, rest = BOSS_LOST) => { const pals = s.final.allies; s.bossRest = s.turn + rest; s.final = null; for (const id of pals) addRel(s, s.playerId, id, -3); tell(s, title, `${text} 맺은 정전은 몇 순 뒤 끝납니다.`); };

export function bossTurn(s, grid) {
  const f = s.final, P = s.playerId, B = s.nations[f.head], cap = s.castles[f.cap];
  if (f.stage === 'war' && bloc(s).includes(cap.owner)) return bossWon(s);
  if (!B.alive || !own(s, f.head) || lordOf(s, f.head) !== null) { // 우리 말고 다른 나라가 무너뜨림: 우리가 그 땅을 셋 넘게 빼앗았으면 우리 공
    if (f.took >= 3) return bossWon(s);
    return quit(s, `🕊️ ${B.name}이(가) 무너짐`, `맹주인 우리가 나서기도 전에 ${B.name}이(가) 무너졌습니다. 연합은 흩어지고, 천하의 주인은 아직 가려지지 않았습니다.`);
  }
  if (cap.owner !== f.head) { const g = goalOfHead(s, grid, f.head, REACH); f.cap = g.c.id; f.hq = g.hq; if (f.stage === 'war') fortify(s, grid, 0.15); tell(s, g.hq ? '⚔️ 적의 새 본진' : '⚔️ 적의 새 도읍', `${B.name}이(가) ${g.c.name}(으)로 물러났습니다. 이제 그곳을 빼앗으면 끝납니다.`, { tile: g.c.tile }); }
  if (ownN(s) < Math.max(2, f.n0 * 0.5)) return quit(s, '🕊️ 연합이 흩어짐', '맹주인 우리 땅이 크게 줄자 함께하던 나라들이 저마다 갈라졌습니다.');
  bind(s, grid);
  if (!f.even && !f.allies.length) return quit(s, '🕊️ 연합이 흩어짐', '함께 싸울 나라가 남지 않았습니다.');
  if (f.stage === 'call') {
    if (s.turn < f.at) return;
    f.stage = 'war'; bind(s, grid); const a = sendAid(s, grid, 1); fortify(s, grid, f.even ? 0.3 : 0.22); const g = setLord(s);
    tell(s, '🔥 결전의 날', `${a ? `${names(s, a.from)}이(가) 보낸 원군 ${fmtTroops(a.sum)}이 ${a.at.join('·')}에 닿았습니다. ` : ''}${f.even ? `${B.name}이(가) 온 힘을 다해 쳐들어옵니다.` : `온 연합이 ${B.name}을(를) 향해 깃발을 올렸습니다.`}${g ? ` ${s.castles[f.cap].name}은(는) ${g.name}이(가) 지킵니다.` : ''} ${FINAL_LEN}순 안에 ${s.castles[f.cap].name}을(를) 빼앗으세요!`, { faces: [king(s, f.head)].filter(Boolean), tile: s.castles[f.cap].tile, big: '결전의 날', bigSub: `${B.name}과(와) 천하를 걸고` }, 'bad');
    return;
  }
  setLord(s); spill(s, grid); if (s.turn < f.until) relief(s, grid);
  // 여섯 순마다: 그 사이 우리가 성을 빼앗았으면 원군이 더 옴
  if ((s.turn - f.at) % 6 === 0 && s.turn < f.until && f.allies.length) {
    const a = f.took > (f.tookAt || 0) ? sendAid(s, grid, 0.6) : null; f.tookAt = f.took;
    if (a) tell(s, '🤝 원군 도착', `우리가 앞장서 싸우는 것을 보고 ${names(s, a.from)}이(가) 원군 ${fmtTroops(a.sum)}을 더 보냈습니다. (${a.at.join('·')})`, { tile: s.castles.find((c) => c.owner === P && c.name === a.at[0])?.tile });
    else log(s, '🤝 우리가 아직 적의 성을 빼앗지 못하자, 함께하는 나라들이 원군을 미룹니다.', 'info', [P]);
  }
  if (s.turn >= f.until) quit(s, '🏳️ 연합이 흩어짐', `반년이 지나도록 ${s.castles[f.cap].name}을(를) 빼앗지 못해 ${f.allies.length ? '연합이 흩어졌습니다' : '두 나라가 지쳐 물러섰습니다'}. 반년쯤 지나면 다시 기회가 옵니다.`);
}
// 그 나라의 도읍이 우리 손에: 나라째 항복해 천하의 주인이 됨 (더 이어서 남은 나라까지 통일할 수도 있음)
export function bossWon(s) {
  const f = s.final, B = s.nations[f.head]; s.final = null; s.bossWon = s.turn;
  for (const id of f.ids) if (s.nations[id]?.alive) { s.pacts = s.pacts.filter((p) => !(p.a === id || p.b === id)); absorb(s, s.playerId, id); }
  log(s, `👑 ${B.name}이(가) 무릎을 꿇었습니다. 온 천하가 우리를 우러러봅니다!`, 'capture', [s.playerId]);
  s.over = { winner: s.playerId, final: true, boss: B.name, even: !!f.even };
}

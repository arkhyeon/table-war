// ───────── 천하 결전: 대세가 기운 뒤의 긴 뒷정리 대신, 온 천하가 한꺼번에 맞서는 마지막 싸움 (통일 모드) ─────────
// 우리(속국 포함)가 도시 절반을 넘기거나 힘이 나머지 모두를 합친 것보다 세지면, 남은 나라가 맹주 아래 뭉침
//   · 맹주의 도읍을 빼앗으면 남은 나라가 모두 항복해 천하통일
//   · 우리와 약조(정전·동맹·공동 방어)를 맺은 나라는 결전에 끼지 않고 지켜봄 — 외교를 해 둔 보람
//   · 기한까지 못 빼앗으면 연합은 흩어지고 겁먹은 작은 나라들이 속국이 됨. 우리 도시가 3할 아래로 줄어도 끝
// s.final = { stage: 'call' 모이는 중 · 'war' 싸우는 중, head: 맹주, cap: 맹주의 도읍, ids: 뭉친 나라들, at: 시작 순, until: 끝 순 }
import { log, findPath } from './hex14.js';
import { powerOf, pactOf, makePact } from './hex14gov.js';
import { lordOf, vassalsOf, makeVassal } from './hex14vassal.js';
import { fmtTroops } from './format.js';

export const FINAL_CALL = 2, FINAL_LEN = 18, FINAL_REST = 12;
const cities = (s) => s.castles.filter((c) => c.kind !== 'pass');
const own = (s, id) => s.castles.filter((c) => c.owner === id && c.kind !== 'pass').length;
export const inFinal = (s, nid) => s.final?.stage === 'war' && s.final.ids.includes(nid);
export const bloc = (s) => [s.playerId, ...vassalsOf(s, s.playerId)];
export const blocPower = (s, ids) => ids.reduce((a, id) => a + powerOf(s, id), 0);
const others = (s) => { const b = bloc(s); return s.nations.filter((n) => n.alive && !n.horde && !n.outlaw && !b.includes(n.id) && own(s, n.id)); };
const friend = (s, id) => !!pactOf(s, s.playerId, id);
const tell = (s, title, text, extra = {}, kind = 'event') => { log(s, `${title}: ${text}`, kind, [s.playerId, ...(s.final?.ids || [])]); (s.eventsQ ||= []).push({ title, text, nations: [s.playerId], ...extra }); };
const king = (s, id) => Object.values(s.generals).find((g) => g.nation === id && g.ruler && g.status === 'active')?.name;
const capOf = (s, id) => s.castles.find((c) => c.owner === id && c.capital) || s.castles.filter((c) => c.owner === id && c.kind !== 'pass').sort((a, b) => b.troops - a.troops)[0];
const names = (s, ids, n = 4) => ids.slice(0, n).map((id) => s.nations[id].name).join('·') + (ids.length > n ? ` 등 ${ids.length}나라` : '');

// 맹주: 가장 센 나라의 6할을 넘는 나라 가운데 우리 군대가 걸어갈 수 있는 가장 가까운 도읍 (먼 구석이나 섬 나라가 맹주면 찾아가기만 하다 끝나므로)
function pickHead(s, grid, ids) {
  const my = s.castles.filter((c) => c.owner === s.playerId), top = Math.max(...ids.map((id) => powerOf(s, id)));
  const L = ids.map((id) => [id, capOf(s, id), powerOf(s, id)]).filter(([, c]) => c).map(([id, c, p]) => { const near = my.map((m) => [grid.dist(m.tile, c.tile), m]).sort((a, b) => a[0] - b[0]).slice(0, 2), go = near.some(([, m]) => findPath(s, grid, m.tile, c.tile, s.playerId, false)); return { id, c, p, v: (near[0]?.[0] ?? 999) + (go ? 0 : 1000) + (p >= top * 0.6 ? 0 : 500) }; });
  return L.sort((a, b) => a.v - b.v || b.p - a.p)[0] || null;
}
// 약조로 서로 묶고 모두 우리를 노리게 함. 우리와 약조가 끝난 나라도 연합에 듦
function bind(s) {
  const f = s.final; for (const n of others(s)) if (!f.ids.includes(n.id) && !friend(s, n.id)) f.ids.push(n.id);
  for (const a of f.ids) {
    for (const b of f.ids) { if (a >= b) continue; const p = pactOf(s, a, b); if (!p) makePact(s, a, b, 'truce'); else if (p.type !== 'vassal') p.until = Math.max(p.until, s.turn + 4); }
    const n = s.nations[a]; n.strat = 'coalition'; n.focus = s.playerId; n.stratAt = s.turn; n.stratCities = own(s, a);
  }
}
// 맹주의 도읍: 성벽을 고치고 병사를 모아 우리 힘의 k배는 지키게 (여러 부대가 힘을 모아야 떨어짐)
function fortify(s, k) {
  const c = s.castles[s.final.cap], want = Math.round(Math.max(20000, Math.min(120000, powerOf(s, s.playerId) * k)) / 1000) * 1000, n = Math.max(0, want - c.troops);
  c.troops += n; c.dur = c.maxDur; return n;
}
// 의용군: 연합이 우리 힘의 k배는 되게, 우리와 가까운 성부터 나눠 채움
function rally(s, grid, k) {
  const f = s.final, B = bloc(s), L = s.castles.filter((c) => f.ids.includes(c.owner) && c.kind !== 'pass'), my = s.castles.filter((c) => B.includes(c.owner)); if (!L.length || !my.length) return 0;
  const mine = powerOf(s, s.playerId), need = Math.min(mine * 0.5, mine * k - blocPower(s, f.ids)); if (need < 2000) return 0;
  const near = L.map((c) => [Math.min(...my.map((q) => grid.dist(q.tile, c.tile))), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c).slice(0, Math.max(4, Math.round(L.length * 0.4)));
  for (const c of near) c.troops += Math.round(need / near.length);
  return Math.round(need);
}

// 대세가 기울었나: 도시 절반, 또는 도시 셋 가운데 하나를 넘기고 힘이 나머지 모두보다 1할 넘게 셈
export function finalReady(s) {
  const all = cities(s).length, b = bloc(s), n = b.reduce((a, id) => a + own(s, id), 0), rest = others(s); if (!rest.length || all < 8) return false;
  return n >= all * 0.5 || (n >= all * 0.36 && blocPower(s, b) > blocPower(s, rest.map((q) => q.id)) * 1.15);
}

export function finalTurn(s, grid) {
  if (s.rogue || s.spectator || s.tutGame || s.over || s.keepPlaying || s.opts?.finalWar === false || !s.nations[s.playerId]?.alive || lordOf(s, s.playerId) !== null) { s.final = null; return; }
  const f = s.final, me = s.nations[s.playerId];
  if (!f) {
    if (s.turn < 12 || s.turn < (s.finalRest || 0) || !finalReady(s)) return;
    const rest = others(s), pals = rest.filter((n) => friend(s, n.id)), foes = rest.filter((n) => !pals.includes(n)); if (!foes.length) return;
    const free = foes.filter((n) => lordOf(s, n.id) === null), H = pickHead(s, grid, (free.length ? free : foes).map((n) => n.id)); if (!H) return; const head = s.nations[H.id], cap = H.c;
    s.league = null; s.final = { stage: 'call', head: head.id, cap: cap.id, ids: foes.map((n) => n.id), at: s.turn + FINAL_CALL, until: s.turn + FINAL_CALL + FINAL_LEN };
    tell(s, '⚔️ 천하 결전', `대세가 ${me.name}(으)로 기울자 남은 나라들이 ${head.name}을(를) 맹주로 받들고 뭉칩니다. ${FINAL_CALL}순 뒤 한꺼번에 쳐들어옵니다. 맹주의 도읍 ${cap.name}을(를) 빼앗으면 모두 항복해 천하통일입니다.${pals.length ? ` ${names(s, pals.map((n) => n.id))}은(는) 약조를 지켜 끼지 않습니다.` : ''}`, { faces: [king(s, head.id)].filter(Boolean), tile: cap.tile, big: '천하 결전' });
    return;
  }
  f.ids = f.ids.filter((id) => s.nations[id].alive && own(s, id) && !bloc(s).includes(id) && !friend(s, id));
  const cap = s.castles[f.cap], mineN = bloc(s).reduce((a, id) => a + own(s, id), 0);
  if (f.stage === 'war' && (bloc(s).includes(cap.owner) || !f.ids.length)) return finalWon(s);
  if (!f.ids.length) { s.final = null; return; }
  if (!f.ids.includes(f.head)) { // 맹주가 사라짐(모이는 동안이거나 남에게): 다음 센 나라가 맹주
    const H = pickHead(s, grid, f.ids), c = H.c; f.head = H.id; f.cap = c.id; if (f.stage === 'war') fortify(s, 0.1);
    tell(s, '⚔️ 새 맹주', `${s.nations[f.head].name}이(가) 연합의 새 맹주가 되었습니다. 이제 ${c.name}을(를) 빼앗으면 끝납니다.`, { tile: c.tile });
  } else if (cap.owner !== f.head) { const c = capOf(s, f.head); f.cap = c.id; if (f.stage === 'war') fortify(s, 0.1); tell(s, '⚔️ 맹주의 새 도읍', `맹주 ${s.nations[f.head].name}이(가) ${c.name}(으)로 물러났습니다.`, { tile: c.tile }); }
  if (mineN < cities(s).length * 0.3) {
    const nm = s.nations[f.head].name; s.finalRest = s.turn + FINAL_REST; s.final = null;
    tell(s, '🕊️ 결전이 끝남', `우리 땅이 크게 줄자 ${nm}을(를) 따르던 나라들이 저마다 갈라졌습니다. 힘을 되찾으면 다시 결전이 옵니다.`); return;
  }
  if (f.stage === 'call') {
    if (s.turn < f.at) return;
    f.stage = 'war'; bind(s); const n = fortify(s, 0.15) + rally(s, grid, 0.75);
    tell(s, '🔥 결전의 날', `${names(s, f.ids)}이(가) 일제히 깃발을 올렸습니다.${n ? ` 의용군 ${fmtTroops(n)}이 도읍과 전선에 모였습니다.` : ''} ${FINAL_LEN}순 안에 ${s.castles[f.cap].name}을(를) 빼앗으세요!`, { faces: [king(s, f.head)].filter(Boolean), tile: s.castles[f.cap].tile, big: '결전의 날' }, 'bad');
    return;
  }
  bind(s);
  // 여섯 순마다 다시 모병: 결전이 싱겁게 끝나지 않게
  if ((s.turn - f.at) % 6 === 0 && s.turn < f.until) { const n = rally(s, grid, 0.5); if (n) log(s, `🔥 연합이 의용군 ${fmtTroops(n)}을 더 모았습니다.`, 'bad', [s.playerId]); }
  if (s.turn >= f.until) {
    const small = f.ids.filter((id) => id !== f.head && lordOf(s, id) === null && powerOf(s, id) < powerOf(s, s.playerId) * 0.12); for (const id of small) makeVassal(s, s.playerId, id);
    s.finalRest = s.turn + FINAL_REST; s.final = null;
    tell(s, '🏳️ 연합이 흩어짐', `반년을 버틴 끝에 연합이 지쳐 갈라졌습니다.${small.length ? ` ${names(s, small)}이(가) 우리에게 항복해 속국이 되었습니다.` : ''} ${FINAL_REST}순 뒤 다시 뭉칠 수 있습니다.`);
  }
}
// 맹주의 도읍이 떨어짐: 남은 나라가 모두(지켜보던 나라까지) 항복해 천하통일
function finalWon(s) {
  const L = others(s).map((n) => n.id).filter((id) => lordOf(s, id) === null); s.final = null; s.finalWon = s.turn;
  for (const id of L) { s.pacts = (s.pacts || []).filter((p) => !(p.type !== 'vassal' && ((p.a === s.playerId && p.b === id) || (p.a === id && p.b === s.playerId)))); makeVassal(s, s.playerId, id); }
  log(s, `👑 맹주의 도읍이 떨어지자 ${L.length ? `${names(s, L)}이(가) 무릎을 꿇었습니다` : '더는 맞설 나라가 없습니다'}. 천하통일!`, 'capture', [s.playerId]);
  s.over = { winner: s.playerId, final: true };
}
// 날마다: 맹주의 도읍을 빼앗은 날 바로 끝남
export function finalDay(s) {
  const f = s.final; if (!f || f.stage !== 'war' || s.over) return;
  const c = s.castles[f.cap]; if (!bloc(s).includes(c.owner)) return;
  s.fx.push({ type: 'boss', tile: c.tile, text: '맹주의 도읍 함락', sub: '남은 나라가 모두 항복합니다' }); finalWon(s);
}

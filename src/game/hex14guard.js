// ───────── 육각 전장 모드: 공동 방어(약한 나라끼리) · 종주국의 압박 ─────────
// 공동 방어: 서로 칠 수 없고, 한쪽 성이 공격받으면 다른 쪽이 그 나라와 함께 싸움. 1등 힘의 60%를 넘는 나라와 속국은 못 맺고, 한 나라가 둘까지
// 플레이어도 의무가 있음: 6순 안에 그 나라를 치러 나가지 않으면 깨지고 우호가 크게 떨어짐 (그 나라와 약조 중이면 의무 없음)
import { fixJosa } from './josa.js';
import { fmtTroops } from './format.js';
import { log, enemy, sortie, order, commandCap, districtTiles, sendTroops } from './hex14.js';
import { powerOf, pactOf, addRel, bordering } from './hex14gov.js';
import { lineUp } from './hex14extra.js';
import { lordOf, vassalsOf } from './hex14vassal.js';

const cities = (s, nid) => s.castles.filter((c) => c.owner === nid && c.kind !== 'pass').length;
export const guardsOf = (s, nid) => (s.pacts || []).filter((p) => p.type === 'guard' && p.until > s.turn && (p.a === nid || p.b === nid)).map((p) => (p.a === nid ? p.b : p.a));
export const GUARD_MAX = 2, DUTY = 6;
const topPower = (s) => Math.max(1, ...s.nations.filter((n) => n.alive && !n.outlaw && !n.horde).map((n) => powerOf(s, n.id)));
// 이 나라가 공동 방어를 맺을 수 있는 처지인가 (못 맺는 까닭 또는 null)
export function guardBar(s, nid, top = topPower(s)) {
  if (lordOf(s, nid) !== null || vassalsOf(s, nid).length) return '속국 관계가 있는 나라는 맺을 수 없습니다.';
  if (powerOf(s, nid) > top * 0.6) return '가장 센 나라 힘의 60%를 넘는 나라는 맺을 수 없습니다.';
  if (guardsOf(s, nid).length >= GUARD_MAX) return `공동 방어는 한 나라가 ${GUARD_MAX}곳까지입니다.`;
  return null;
}
export const guardOk = (s, grid, a, b) => { const top = topPower(s); return !pactOf(s, a, b) && !s.nations[b]?.outlaw && !s.nations[b]?.horde && !guardBar(s, a, top) && !guardBar(s, b, top) && bordering(s, grid, a, b); };

const attackers = (s, nid) => {
  const m = new Map();
  for (const u of s.units) {
    if (u.routed || u.dead || s.nations[u.nation]?.outlaw || !enemy(s, nid, u.nation) || u.order?.kind !== 'castle' || s.castles[u.order.id]?.owner !== nid) continue;
    const e = m.get(u.nation) || { sum: 0, units: [] }; e.sum += u.troops; e.units.push(u); m.set(u.nation, e);
  }
  return [...m].filter(([, e]) => e.sum >= 4000).sort((x, y) => y[1].sum - x[1].sum);
};
// 구원군: 공격받는 성에서 가까운 성에서 공격 부대를 치러 나감
function relief(s, grid, helper, foeUnits) {
  const k = grid.k || 1;
  for (const f of foeUnits.slice().sort((a, b) => a.troops - b.troops)) {
    const from = s.castles.filter((c) => c.owner === helper && c.troops >= 9000 && grid.dist(c.tile, f.tile) <= 14 * k).sort((a, b) => grid.dist(a.tile, f.tile) - grid.dist(b.tile, f.tile)).slice(0, 4);
    for (const c of from) {
      const gs = Object.values(s.generals).filter((g) => g.castle === c.id && g.nation === helper && g.status === 'active' && g.unit == null); // 하나는 성에 남김
      const ids = lineUp(gs).slice(0, Math.min(2, Math.max(1, gs.length - 1))).map((g) => g.id);
      const amt = Math.min(commandCap(s, ids), c.troops * 0.55);
      if (!ids.length || amt < f.troops * 0.5) continue;
      const r = sortie(s, grid, c.id, ids, amt);
      if (r.ok && order(s, grid, r.unit, 'unit', f.id).ok) return c;
    }
  }
  return null;
}

export function guardTurn(s, grid) {
  const me = s.spectator ? null : s.playerId, ev = (title, text, nations) => (s.eventsQ = s.eventsQ || []).push({ title, text: fixJosa(text), nations });
  for (const p of (s.pacts || []).filter((x) => x.type === 'guard' && x.until > s.turn)) {
    for (const [v, h] of [[p.a, p.b], [p.b, p.a]]) { // v 공격받는 쪽, h 돕는 쪽
      if (!s.nations[v]?.alive || !s.nations[h]?.alive) continue;
      const list = attackers(s, v);
      if (h === me) { duty(s, p, v, list, ev); continue; }
      const hit = list.find(([x]) => { const q = pactOf(s, h, x); return x !== h && (!q || q.type === 'truce'); });
      if (!hit) continue;
      const [foe, e] = hit, q = pactOf(s, h, foe);
      if (q) { s.pacts = s.pacts.filter((x) => x !== q); addRel(s, h, foe, -10); log(s, `🛡️ ${s.nations[h].name}이(가) 공동 방어를 지키려 ${s.nations[foe].name}과(와)의 정전을 깼습니다.`, 'diplo', [h, foe, v]); }
      const n = s.nations[h];
      n.strat = 'ride'; n.focus = foe; n.stratAt = s.turn;
      if (s.turn - (p.helpAt ?? -99) < 3) continue;
      const from = relief(s, grid, h, e.units);
      if (!from) continue;
      p.helpAt = s.turn;
      log(s, `🛡️ ${s.nations[h].name}의 구원군이 ${s.nations[v].name}을(를) 도우러 ${from.name}에서 떠났습니다.`, 'diplo', [h, v, foe]);
      if (v === me) ev('구원군 출발', `공동 방어에 따라 ${s.nations[h].name}이(가) ${from.name}에서 군사를 보내 ${s.nations[foe].name}군을 칩니다.`, [h, foe]);
    }
  }
}
// 플레이어의 의무
function duty(s, p, v, list, ev) {
  const me = s.playerId;
  const d = p.duty;
  if (d) {
    const fought = s.units.some((u) => u.nation === me && ((u.order?.kind === 'castle' && s.castles[u.order.id]?.owner === d.foe) || (u.order?.kind === 'unit' && s.units.find((x) => x.id === u.order.id)?.nation === d.foe)));
    if (fought) { p.duty = null; p.dutyRest = s.turn + 12; addRel(s, me, v, 10); log(s, `🛡️ ${s.nations[v].name}을(를) 돕는 약속을 지켰습니다. (우호 +10)`, 'diplo', [me, v]); return; }
    if (!s.nations[d.foe]?.alive || !enemy(s, me, d.foe) || !list.some(([x]) => x === d.foe)) { p.duty = null; return; } // 공격이 멎음
    if (s.turn > d.by) { s.pacts = s.pacts.filter((x) => x !== p); addRel(s, me, v, -25); ev('공동 방어 파기', `${s.nations[v].name}이(가) 도움을 받지 못했다며 약속을 깼습니다. (우호 −25)`, [v]); }
    return;
  }
  if (s.turn < (p.dutyRest || 0)) return;
  const hit = list.find(([x]) => x !== me && enemy(s, me, x));
  if (!hit) return;
  p.duty = { foe: hit[0], by: s.turn + DUTY };
  ev('공동 방어 요청', `${s.nations[v].name}이(가) ${s.nations[hit[0]].name}의 공격을 받고 있습니다. ${DUTY}순 안에 ${s.nations[hit[0]].name}의 성이나 부대를 치러 나가면 약속을 지킨 것이 됩니다. 돕지 않으면 약조가 깨지고 우호가 25 떨어집니다.`, [v, hit[0]]);
}

// ── 종주국의 압박: 속국인 플레이어가 종주국 힘의 60%를 넘으면 조공을 올리라거나 성을 내놓으라 함. 거절하면 전쟁 ──
// (종주국보다 1.3배 넘게 세지면 감히 요구하지 못함)
export const TRIBUTE = 0.15, TRIBUTE_HIGH = 0.3;
const cedeOf = (s, grid, lord) => {
  const theirs = s.castles.filter((c) => c.owner === lord), me = s.playerId;
  const seat = Object.values(s.generals).find((g) => g.nation === me && g.ruler)?.castle;
  return s.castles.filter((c) => c.owner === me && c.kind !== 'pass' && !c.founding && c.id !== seat && !c.capital).map((c) => [c, Math.min(...theirs.map((x) => grid.dist(x.tile, c.tile)))]).sort((a, b) => a[1] - b[1])[0]?.[0] || null;
};
// 속국 관계가 깨지면 종주국이 18순 동안 우리를 먼저 노림
export function lordAngry(s, lord) { const n = s.nations[lord]; s.lordWar = { lord, until: s.turn + 18 }; n.strat = 'blitz'; n.focus = s.playerId; n.stratAt = s.turn; }
// 종주국도 눈이 있음: 속국인 우리가 그 성 옆에 대군을 세워 두면 수비를 늘리고 물리라고 함. 다음 순에도 그대로면 관계를 끝내고 싸움
// (대군을 옆에 세워 놓고 독립하자마자 성을 거저 얻던 것을 막음)
function lordWatch(s, grid, p) {
  const me = s.playerId, k = grid.k || 1, L = p.a, hot = [], ev = (title, text, tile) => (s.eventsQ = s.eventsQ || []).push({ title, text: fixJosa(text), nations: [L], tile });
  for (const c of s.castles) {
    if (c.owner !== L || s.units.some((u) => u.nation !== me && enemy(s, L, u.nation) && grid.dist(u.tile, c.tile) <= 5 * k)) continue; // 적을 함께 막는 중이면 봐줌
    const sum = s.units.filter((u) => u.nation === me && !u.path.length && !u.transfer && !u.scout && grid.dist(u.tile, c.tile) <= 3 * k).reduce((a, u) => a + u.troops, 0);
    if (sum >= Math.max(5000, c.troops * 0.5)) hot.push([c, sum]);
  }
  if (!hot.length) { p.wary = 0; return false; }
  const [c, sum] = hot.sort((a, b) => b[1] - a[1])[0], name = s.nations[L].name;
  if (p.wary && s.turn > p.wary) {
    s.pacts = s.pacts.filter((x) => x !== p); addRel(s, me, L, -30); lordAngry(s, L);
    log(s, `⚔️ ${name}이(가) ${c.name} 옆의 우리 군사를 두고 볼 수 없다며 속국 관계를 끝냈습니다!`, 'diplo', [me, L]);
    ev('종주국과 전쟁', `${name}이(가) ${c.name} 옆의 우리 군사를 반역으로 보고 속국 관계를 끝냈습니다. 이제 서로 칠 수 있습니다.`, c.tile); return true;
  }
  if (p.wary) return false;
  p.wary = s.turn; let want = sum * 1.3 - c.troops, sent = 0;
  for (const d of s.castles.filter((x) => x.owner === L && x !== c && x.troops >= 7000).sort((a, b) => grid.dist(a.tile, c.tile) - grid.dist(b.tile, c.tile)).slice(0, 3)) { if (want < 1000 || grid.dist(d.tile, c.tile) > 20 * k) break; const q = Math.min(want, d.troops * 0.5); if (sendTroops(s, grid, d.id, c.id, q).ok) { want -= q; sent += q; } }
  log(s, `👁 ${name}이(가) ${c.name} 옆의 우리 군사를 의심합니다.`, 'diplo', [me, L]);
  ev('종주국의 경고', `${name}이(가) ${c.name} 옆에 선 우리 군사(${fmtTroops(sum)})를 의심합니다.${sent ? ` ${c.name}에 구원병을 보냈습니다.` : ''} 다음 순까지 세 칸 밖으로 물리지 않으면 속국 관계를 끝내겠다고 합니다.`, c.tile); return false;
}
export function lordTurn(s, grid) {
  if (s.spectator || s.over) return;
  const me = s.playerId, w = s.lordWar;
  if (w) {
    const n = s.nations[w.lord];
    if (s.turn > w.until || !n?.alive || pactOf(s, me, w.lord)) s.lordWar = null;
    else { n.strat = 'blitz'; n.focus = me; }
  }
  const p = (s.pacts || []).find((x) => x.type === 'vassal' && x.b === me);
  if (p && lordWatch(s, grid, p)) return;
  if (!p || s.inbox?.length || s.turn - (p.since ?? 0) < 9 || s.turn < (p.nextAsk || 0) || cities(s, me) < 4) return;
  const r = powerOf(s, me) / Math.max(1, powerOf(s, p.a));
  if (r < 0.6 || r > 1.3) return;
  const c = (p.rate || TRIBUTE) >= TRIBUTE_HIGH ? cedeOf(s, grid, p.a) : null;
  if ((p.rate || TRIBUTE) >= TRIBUTE_HIGH && !c) return;
  p.nextAsk = s.turn + 12;
  const home = c && s.castles.filter((x) => x.owner === me && x !== c && x.kind !== 'pass').sort((a, b) => grid.dist(a.tile, c.tile) - grid.dist(b.tile, c.tile))[0];
  (s.inbox = s.inbox || []).push(c ? { from: p.a, type: 'lord_cede', castle: c.id, home: home.id } : { from: p.a, type: 'lord_tribute' });
}
// 답: 받아들이면 18순 잠잠, 거절하면 종주국과 전쟁
export function answerLord(s, q, yes) {
  const me = s.playerId, p = s.pacts.find((x) => x.type === 'vassal' && x.a === q.from && x.b === me);
  if (!p) return;
  const lord = s.nations[q.from];
  if (!yes) {
    s.pacts = s.pacts.filter((x) => x !== p);
    addRel(s, me, q.from, -30);
    lordAngry(s, q.from);
    log(s, `⚔️ ${lord.name}의 요구를 거절했습니다. 속국 관계가 끝나고 전쟁이 시작됩니다!`, 'diplo', [me, q.from]);
    return;
  }
  p.nextAsk = s.turn + 18;
  if (q.type === 'lord_tribute') { p.rate = TRIBUTE_HIGH; log(s, `💰 ${lord.name}에 바치는 조공을 금 수입의 30%로 올렸습니다.`, 'diplo', [me, q.from]); return; }
  const c = s.castles[q.castle];
  if (!c || c.owner !== me || cities(s, me) < 2) return;
  c.owner = q.from; // 장수와 병력은 가까운 내 성으로 물러남 (수비 2천만 남김)
  const home = s.castles[q.home]?.owner === me ? s.castles[q.home] : s.castles.find((x) => x.owner === me && x !== c);
  for (const g of Object.values(s.generals)) if (g.castle === c.id && g.nation === me && g.status === 'active') g.castle = home.id;
  const left = Math.min(2000, c.troops); home.troops += c.troops - left; c.troops = left;
  c.jobs = {}; c.bandit = null;
  for (const t of districtTiles(s)[c.id] || []) if (s.owner[t] === me) s.owner[t] = q.from;
  s.owner[c.tile] = q.from;
  for (const u of s.units) if (u.nation === me && u.order?.kind === 'castle' && u.order.id === c.id) { u.order = null; u.path = []; }
  addRel(s, me, q.from, 10);
  log(s, `🏯 ${c.name}을(를) ${lord.name}에 내주었습니다. 장수와 군사는 ${home.name}(으)로 물러났습니다.`, 'diplo', [me, q.from]);
}
export const lordText = (s, p) => (p.type === 'lord_tribute' ? '「그대의 힘이 너무 커졌으니 충성을 보이라」며 조공을 금 수입의 30%로 올리라고 합니다. 거절하면 속국 관계가 끝나고 전쟁이 납니다.'
  : p.type === 'lord_cede' ? `「그대의 힘이 너무 커졌다」며 ${s.castles[p.castle]?.name}을(를) 내놓으라고 합니다. 장수와 군사는 가까운 내 성으로 물러납니다. 거절하면 속국 관계가 끝나고 전쟁이 납니다.` : null);

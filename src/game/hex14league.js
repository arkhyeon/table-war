// ───────── 앞서가는 플레이어를 견제하는 연합 ─────────
// 힘이 2등의 1.6배를 넘고 도시도 제법 많아지면(전체의 9%), 맞닿은 나라 2~3곳이 서로 싸움을 멈추고 함께 플레이어를 노림
//   · 빠져나가게 하는 길: 한 나라씩 정전(값이 더 듦)·우호 60 이상, 또는 힘을 꺾음
//   · 길어야 24턴이고 풀린 뒤엔 반년 쉼. 도시 45%를 넘으면(대세) 더 모이지 않음 — 끝없이 균형만 이어지지 않게
// 컴퓨터끼리의 균형(통일 시험)은 그대로 두려고 플레이어에게만 씀
import { log } from './hex14.js';
import { powerOf, pactOf, makePact, relOf, addRel, bordering } from './hex14gov.js';

const LOYAL = 60, LAST = 24, REST = 18;
export const inLeague = (s, nid) => !!s.league?.members.includes(nid) || (s.final?.stage === 'war' && !s.final.boss && s.final.ids.includes(nid)); // 천하 결전(hex14final)도 연합

export function leagueTurn(s, grid) {
  const me = s.playerId, my = s.nations[me];
  if (s.spectator || s.tutGame || s.over || !my?.alive || s.final) { s.league = null; return; } // 천하 결전 중에는 온 천하가 이미 뭉침
  const cities = s.castles.filter((c) => c.kind !== 'pass'), cnt = (id) => cities.filter((c) => c.owner === id).length;
  const vassal = (id) => (s.pacts || []).some((p) => p.type === 'vassal' && ((p.a === me && p.b === id) || (p.b === me && p.a === id)));
  const rest = s.nations.filter((n) => n.alive && !n.horde && !n.outlaw && n.id !== me && !vassal(n.id));
  const pw = new Map(rest.map((n) => [n.id, powerOf(s, n.id)]));
  const mine = powerOf(s, me), second = Math.max(1, ...pw.values());
  const share = cnt(me) / Math.max(1, cities.length);
  const willing = (n) => !pactOf(s, me, n.id) && relOf(s, me, n.id) < LOYAL;
  const names = (ids) => ids.map((id) => s.nations[id].name).join('·');
  const tell = (title, text, ids) => { log(s, `📜 ${title}: ${text}`, 'event', [me, ...ids]); (s.eventsQ = s.eventsQ || []).push({ title, text, nations: ids }); };
  const L = s.league;
  if (L) {
    const left = L.members.filter((id) => !rest.some((n) => n.id === id && willing(n)));
    L.members = L.members.filter((id) => !left.includes(id));
    const why = L.members.length < 2 ? '남은 세력이 부족해' : share >= 0.45 ? '대세가 기울어' : mine < second * 1.25 ? '우리 세력이 약해지자' : s.turn - L.since >= LAST ? '여덟 달이 지나 결속이 풀려' : null;
    if (why) {
      s.league = null; s.leagueRest = s.turn + REST;
      tell('연합 해산', `${why} 우리를 견제하던 연합이 해산했습니다.`, L.members);
    } else {
      if (left.length) tell('연합 이탈', `${names(left)}이(가) 연합에서 빠졌습니다. 남은 세력: ${names(L.members)}`, left);
      bind(s, L.members);
    }
    return;
  }
  if (s.turn < 18 || s.turn < (s.leagueRest || 0) || share >= 0.45 || cnt(me) < Math.max(6, cities.length * 0.09) || mine < second * 1.6) return;
  const m = rest.filter((n) => willing(n) && cnt(n.id) >= 2 && bordering(s, grid, me, n.id)).sort((a, b) => pw.get(b.id) - pw.get(a.id)).slice(0, 3).map((n) => n.id);
  if (m.length < 2) return;
  s.league = { members: m, since: s.turn };
  for (const id of m) addRel(s, id, me, -10);
  s.inbox = (s.inbox || []).filter((x) => !(m.includes(x.from) && (x.type === 'truce' || x.type === 'ally'))); // 방금 보낸 화친 사신은 거둠
  bind(s, m);
  tell(`반${my.name} 연합`, `우리 세력이 커지자 ${names(m)}이(가) 연합을 결성했습니다. 서로 휴전하고 우리를 공격합니다. 각 세력과 정전을 체결하거나 우호를 ${LOYAL}까지 올리면 연합에서 빠집니다.`, m);
}

// 연합끼리는 싸우지 않고(정전을 이어 줌) 플레이어를 노림
function bind(s, ids) {
  for (const a of ids) {
    for (const b of ids) {
      if (a >= b) continue;
      const p = pactOf(s, a, b);
      if (!p) makePact(s, a, b, 'truce'); else if (p.type !== 'vassal') p.until = Math.max(p.until, s.turn + 6);
    }
    const n = s.nations[a];
    n.strat = 'coalition'; n.focus = s.playerId;
  }
}

// ───────── 싸움터: 난세의 판마다 이기는 길이 다름 ─────────
// 단계마다 싸움터가 다섯 곳. 어디서든 한 번 이기면 다음 단계가 열리고, 다섯 곳을 다 이기면 덤 (5·10단계는 천하통일 한 판뿐)
//   land  군웅할거  마흔여덟 순이 끝날 때 성 r.goal곳 (예전부터 있던 판 — s.rogue.field가 없으면 이것)
//   seal  옥새 쟁탈  대륙 한가운데 성(r.mark)에 옥새. 나라마다 지닌 순을 셈(r.hold) → 우리 r.need순·남 r.foeNeed순을 먼저 채운 나라가 이김. 쥔 나라로는 네 순마다 원정이 옴(sealMarch)
//   giant 패왕 타도  처음부터 큰 나라(r.giant)가 하나 있고 순마다 더 커짐. 그 도읍(r.mark)을 우리 손으로 빼앗으면 그 자리에서 이김
//   keep  배수진    우리 도읍(r.mark)으로 여섯 순마다 적이 몰려옴(고비 「wave」). 끝까지 도읍을 지키면 이김, 빼앗기면 그 자리에서 짐
//   three 천하삼분  빈 성 없이 세 나라가 온 성을 나눠 갖고 시작. 끝날 때 성 r.goal곳
import { log, sortie, order, findPath, commandCap } from './hex14.js';
import { powerOf, pactOf } from './hex14gov.js';
import { lineUp } from './hex14extra.js';
import { fmtTroops } from './format.js';
import { hire } from './hex14hire.js';
import { makeRng } from './rng.js';
import { fixJosa } from './josa.js';
import { cityN, runEnd, crisisPow, tell, raid, RUN } from './hex14rogue.js';

export const FIELD_IDS = ['land', 'seal', 'giant', 'keep', 'three'];
export const FIELDS = {
  land: { icon: '🎯', name: '군웅할거', color: '#3a7a38', say: '가장 넓은 땅을 차지하라', desc: () => '여섯 나라가 빈 성을 다투며 커 가요. 가까운 빈 성부터 빠르게 넓혀 두는 것이 좋아요.' },
  seal: { icon: '💮', name: '옥새 쟁탈', color: '#9c2f22', say: '옥새를 지켜 내라', desc: () => '대륙 한가운데 성에 옥새가 있어요. 온 나라가 그 성으로 몰려들고, 지닌 나라는 모두의 표적이 돼요. 빼앗겨도 지닌 순은 남으니, 다시 찾아와 이어서 채울 수 있어요.' },
  giant: { icon: '🐉', name: '패왕 타도', color: '#6b3b8f', say: '패왕의 도읍을 빼앗아라', desc: () => '처음부터 커다란 나라가 하나 있고, 둘수록 더 커져요. 이웃과 손잡고 틈을 보다가 도읍을 단숨에 찔러야 해요.' },
  keep: { icon: '🛡️', name: '배수진', color: '#2b62a0', say: '도읍을 지켜 내라', desc: () => '여섯 순마다 점점 큰 무리가 우리 도읍으로 몰려와요. 도읍이 떨어지면 그 자리에서 끝나요. 물리칠 때마다 좋은 카드를 받아요.' },
  three: { icon: '⚖️', name: '천하삼분', color: '#8a6a1c', say: '셋 가운데 으뜸이 되어라', desc: () => '빈 성이 없어요. 세 나라가 천하를 똑같이 나눠 갖고 시작해, 첫 순부터 큰 싸움이 벌어져요.' },
};
export const fieldOf = (s) => (s.rogue && !s.rogue.unify ? s.rogue.field || 'land' : null); // 천하통일 판·세계 정복·보통 판은 없음
export const byCities = (s) => { const f = fieldOf(s); return f === 'land' || f === 'three'; }; // 끝날 때의 성 수로 이기는 판

// 단계(1~9)마다의 세기 — 자동으로 여러 판씩 돌려, 같은 단계의 군웅할거와 이기는 비율이 비슷하게 맞춤 (0단계·5단계 자리는 비움)
const L = {
  seal: [0, 7, 12, 14, 18, 0, 23, 24, 25, 26], // 우리가 채울 순
  sfoe: [0, 23, 18, 15, 14, 0, 13, 13, 12, 12], // 다른 나라가 채울 순
  march: [0, 5, 6, 9, 13, 0, 20, 23, 26, 29], // 옥새 원정 한 부대 (천, 쥔 순이 차오를수록 두 배까지)
  giant: [0, 1, 2, 3, 4, 0, 4, 5, 5, 5], // 패왕이 더 갖는 성
  gmen: [0, 1, 1.1, 1.4, 1.6, 0, 1.9, 2, 2.1, 2.2], // 패왕의 첫 병력
  ghold: [0, 8, 11, 24, 26, 0, 47, 50, 50, 50], // 패왕이 도읍에 늘 남기는 병력 (천, 끝날 때는 1.4배)
  ggrow: [0, 0.4, 0.6, 1.3, 1.6, 0, 2.5, 2.5, 2.8, 2.8], // 패왕의 도읍에 순마다 모여드는 병력 (천)
  keep: [0, 0.65, 0.82, 1, 1.08, 0, 1.1, 1.11, 1.06, 1.07], // 물결의 크기
  three: [0, 0.42, 0.5, 0.53, 0.57, 0, 0.59, 0.56, 0.55, 0.58], // 목표 성 (온 성 가운데)
};
export const FIELD_LV = L;
export const sealNeed = (lv) => L.seal[lv];
export const threeGoal = (n, lv) => Math.round(n * L.three[lv]);

const cities = (s, id) => s.castles.filter((c) => c.owner === id && c.kind !== 'pass');
const seat = (s, id) => s.castles.find((c) => c.owner === id && c.capital) || cities(s, id)[0];
const real = (n) => n.alive && !n.horde && !n.outlaw;
const others = (s) => s.nations.filter((n) => real(n) && n.id !== s.playerId && cityN(s, n.id));
// 성과 그 둘레 빈 땅을 나라에 줌 (판을 차릴 때만)
function give(s, c, id, troops) {
  c.owner = id; c.capital = false; c.bandit = null; c.troops = troops; c.dur = c.maxDur;
  for (let i = 0; i < s.owner.length; i++) if (s.district[i] === c.id && s.owner[i] < 0) s.owner[i] = id;
  s.owner[c.tile] = id;
}

// 천하삼분: 빈 성을 가까운 나라에 한 곳씩, 세 나라가 똑같이 나눠 가질 때까지
export function carve(s, grid) {
  const N = s.nations.filter(real), all = s.castles.filter((c) => c.kind !== 'pass'), most = Math.ceil(all.length / N.length);
  for (let free = all.filter((c) => c.owner === null); free.length; free = free.filter((c) => c.owner === null)) {
    let best = null; const few = Math.min(...N.map((n) => cities(s, n.id).length));
    for (const n of N) { const my = cities(s, n.id); if (my.length >= most || my.length > few + 1) continue; for (const c of free) { const d = Math.min(...my.map((m) => grid.dist(m.tile, c.tile))); if (!best || d < best.d) best = { d, c, n }; } }
    if (!best) break; give(s, best.c, best.n.id, Math.round((4500 + best.c.pop * 45) / 100) * 100);
  }
  for (const c of s.castles) if (c.kind === 'pass' && c.owner === null) { const o = all.map((x) => [grid.dist(x.tile, c.tile), x.owner]).sort((a, b) => a[0] - b[0])[0]?.[1]; if (o !== null && o !== undefined) give(s, c, o, 3000); }
}

// 옥새가 있는 성: 우리와 가까운 나라들에게서 고루 먼 빈 성 (우리한테 너무 가깝거나 너무 멀지 않게)
function sealAt(s, grid) {
  const k = grid.k || 1, me = seat(s, s.playerId), foes = others(s).map((n) => seat(s, n.id));
  const L0 = s.castles.filter((c) => c.kind !== 'pass' && c.owner === null && c !== me), pool = L0.length ? L0 : s.castles.filter((c) => c.kind !== 'pass' && !c.capital && c.owner !== s.playerId);
  return pool.map((c) => {
    const d = grid.dist(me.tile, c.tile) / k, near = foes.map((f) => grid.dist(f.tile, c.tile) / k).sort((a, b) => a - b).slice(0, 3), mean = near.reduce((a, b) => a + b, 0) / Math.max(1, near.length);
    return [Math.abs(d - mean) + mean * 0.4 + Math.max(0, 6 - d) * 4 + Math.max(0, d - 16) * 2, c];
  }).sort((a, b) => a[0] - b[0])[0]?.[1];
}

// 판을 차림 (setupRogue에서 장수단이 들어온 뒤)
export function fieldSetup(s, grid, rng) {
  const r = s.rogue, lv = r.lv, k = grid.k || 1, pid = s.playerId, f = r.field;
  if (f === 'seal') {
    const c = sealAt(s, grid); if (!c) { delete r.field; return; }
    r.mark = c.id; r.need = sealNeed(lv); r.foeNeed = L.sfoe[lv]; r.hold = {}; c.dur = c.maxDur; c.troops = 22000 + 1500 * lv; // 처음엔 아무도 혼자서는 못 넘게
  }
  if (f === 'giant') {
    const me = seat(s, pid), far = (n) => grid.dist(me.tile, seat(s, n.id).tile) / k, all = others(s).sort((a, b) => powerOf(s, b.id) - powerOf(s, a.id)), near = all.filter((n) => far(n) >= 8 && far(n) <= 24), n = near[0] || all[0]; if (!n) { delete r.field; return; }
    r.giant = n.id; const at = seat(s, n.id); r.mark = at.id;
    for (const c of s.castles.filter((x) => x.owner === null && x.kind !== 'pass').sort((a, b) => grid.dist(a.tile, at.tile) - grid.dist(b.tile, at.tile)).slice(0, L.giant[lv])) give(s, c, n.id, Math.max(c.troops, 7000));
    for (const c of s.castles) if (c.owner === n.id) c.troops = Math.round((c.troops * L.gmen[lv]) / 100) * 100;
    at.troops = Math.max(at.troops, giantHold(s)); n.gold += 40000;
    for (let i = 0; i < 2 + Math.floor(lv / 3); i++) hire(s, n.id, at, rng, { mil: true, lo: 82, span: 10, free: 0 });
  }
  if (f === 'keep') {
    const c = seat(s, pid); r.mark = c.id; r.every = 6; r.plan = [...Array(Math.floor((RUN - 1) / 6) - 1).fill('wave'), 'last']; c.dur = c.maxDur;
  }
  if (f === 'three') {
    r.goal = threeGoal(s.castles.filter((c) => c.kind !== 'pass').length, lv);
    // 넓은 나라를 지킬 장수: 성 셋에 한 명쯤 되게 (우리는 장수단만)
    for (const n of others(s)) { const my = cities(s, n.id), have = Object.values(s.generals).filter((g) => g.nation === n.id && g.status === 'active').length; for (let i = have; i < Math.ceil(my.length * 0.6); i++) hire(s, n.id, my[i % my.length], rng, { free: 0 }); }
  }
}
export const giantHold = (s) => Math.round(L.ghold[s.rogue.lv] * (1 + (0.4 * Math.min(s.turn, RUN)) / RUN)) * 1000;
// 컴퓨터 나라가 탐내는 성 (옥새가 있는 성) · 비우지 않는 성
export const prizeOf = (s, nid) => (s.rogue?.field === 'seal' && s.castles[s.rogue.mark].owner !== nid ? s.rogue.mark : null);
export const fieldKeep = (s, c) => (s.rogue?.field === 'seal' && c.id === s.rogue.mark ? 8000 + 800 * Math.min(20, s.turn) : s.rogue?.field === 'giant' && c.id === s.rogue.mark && c.owner === s.rogue.giant ? giantHold(s) : 0);
// 옥새를 지닌 나라 (빈 성이거나 도적이 휩쓴 뒤면 없음)
export const sealer = (s) => { const o = s.rogue?.field === 'seal' ? s.castles[s.rogue.mark].owner : null; return o !== null && o >= 0 && s.nations[o] && real(s.nations[o]) ? o : null; };
// 옥새를 지닌 나라는 모두의 표적: 이웃이 이 나라를 노림. 오래 지닐수록 마음이 굳고, 넉 순 안에 끝날 듯하면 너나없이 달려듦
export const needOf = (s, id) => (id === s.playerId ? s.rogue.need : s.rogue.foeNeed || s.rogue.need), sealLeft = (s, id) => needOf(s, id) - (s.rogue.hold[id] || 0); // 채울 순은 우리와 남이 다름 (단계가 높을수록 우리가 길고 남이 짧음)
export const sealRush = (s) => { const o = sealer(s); return o === null ? 0 : sealLeft(s, o) <= 4 ? 1 : 0.35 + (0.5 * (s.rogue.hold[o] || 0)) / needOf(s, o); };
// 약조를 맺을 수 없는 사이: 옥새를 지닌 나라 · 패왕
export function fieldShut(s, a, b) {
  const r = s.rogue; if (!r?.field) return ''; const o = r.field === 'giant' ? r.giant : sealer(s);
  return o !== null && o !== undefined && (a === o || b === o) ? (r.field === 'giant' ? '패왕과는 약조를 맺을 수 없습니다.' : '옥새를 지닌 나라와는 약조를 맺을 수 없습니다.') : '';
}
// 속국도 마찬가지: 우리와 그 나라 사이에는 없고, 그 나라가 남의 밑으로 들어가지도 않음 (다른 작은 나라가 그 밑으로 들어가는 것은 됨)
export const vassalShut = (s, lord, vas) => (vas === s.playerId || fieldShut(s, vas, vas) ? fieldShut(s, lord, vas) : '');

// ── 옥새 원정 ── 옥새를 쥔 지 세 순이 지나면, 그 뒤로 네 순마다 가까운 나라가 의병까지 모아 옥새의 성을 치러 감 (6단계부터는 두 나라가 함께)
const MARCH = 3, GAP = 4;
export const marchIn = (s) => { const r = s.rogue; if (sealer(s) === null || r.since === undefined) return null; const a = s.turn - r.since; return a <= MARCH ? MARCH - a : (GAP - ((a - MARCH) % GAP)) % GAP; }; // 다음 원정까지 남은 순
function sealMarch(s, grid) {
  const r = s.rogue, o = sealer(s), c = s.castles[r.mark]; if (o === null || marchIn(s) !== 0) return;
  const size = Math.round(L.march[r.lv] * (1 + Math.min(1, (r.hold[o] || 0) / needOf(s, o)))) * 1000, out = [];
  const idle = (x) => Object.values(s.generals).filter((g) => g.nation === x.owner && g.castle === x.id && g.status === 'active' && !g.unit);
  const from = others(s).filter((n) => n.id !== o && !pactOf(s, n.id, o)).map((n) => cities(s, n.id).map((x) => [grid.dist(x.tile, c.tile), x, idle(x)]).filter((q) => q[2].length).sort((a, b) => a[0] - b[0])[0]).filter(Boolean).sort((a, b) => a[0] - b[0]);
  for (const [, x, gs] of from) {
    if (out.length >= (r.lv >= 6 ? 2 : 1)) break;
    if (!findPath(s, grid, x.tile, c.tile, x.owner)) continue;
    const gids = lineUp(gs).slice(0, 3).map((g) => g.id), n = Math.min(size, Math.floor(commandCap(s, gids) / 1000) * 1000); x.troops += n;
    const q = sortie(s, grid, x.id, gids, n, false, c.tile); if (!q.ok) { x.troops -= n; continue; }
    if (order(s, grid, q.unit, 'castle', c.id).ok) { q.unit.vow = 1; out.push([x.owner, q.unit]); } else order(s, grid, q.unit, 'castle', x.id); // vow: 수비가 많아도 물러서지 않음
  }
  if (!out.length) return;
  const who = out.map(([id]) => s.nations[id].name).join('·'), sum = fmtTroops(out.reduce((a, [, u]) => a + u.troops, 0));
  if (o === s.playerId) tell(s, '🚩 옥새를 노린 원정', `${who}이(가) ${out.length > 1 ? '모두 ' : ''}${sum}을 이끌고 ${c.name}(으)로 옵니다. 옥새를 쥐고 있는 동안 네 순마다 옵니다.`, { unit: out[0][1].id, tile: c.tile, faces: out.map(([, u]) => s.generals[u.gens[0]].name) });
  else log(s, fixJosa(`🚩 ${who}이(가) ${s.nations[o].name}의 옥새를 빼앗으러 ${sum}을 이끌고 나섰습니다.`), 'info', [s.playerId]);
}

// ── 배수진: 도읍으로 몰려오는 무리 ── 뒤로 갈수록 크고 여럿 (빠르기·싸우는 버릇이 저마다 다름)
const HORDES = [
  { band: '흑산적', name: '장연', pool: 'tk', war: 78, lead: 80, intel: 60, traits: [['산악', 2], ['신속', 1]] },
  { band: '백파적', name: '곽태', pool: 'tk', war: 76, lead: 74, intel: 45, traits: [['돌격', 1]] },
  { band: '산월', name: '비잔', pool: 'tk', war: 80, lead: 76, intel: 50, traits: [['산악', 2], ['매복', 2]] },
  { band: '강족', name: '북궁백옥', pool: 'tk', war: 84, lead: 80, intel: 45, traits: [['기마', 2], ['돌격', 1]] },
  { band: '오환', name: '답돈', pool: 'tk', war: 86, lead: 84, intel: 50, traits: [['기마', 3], ['추격', 2]] },
  { band: '남만', name: '맹획', pool: 'tk', war: 90, lead: 84, intel: 40, traits: [['맹장', 2], ['위압', 2]] },
];
export const waveSize = (lv, i) => Math.round(((9000 + 6500 * i) * crisisPow(lv) * L.keep[lv]) / 1000) * 1000; // i번째(0부터) 물결에 오는 병력
export function waveOf(s, i = s.rogue.ci) {
  const h = [...makeRng(`horde:${s.seed}`).shuffle(HORDES.slice(0, 4)), ...HORDES.slice(4)][Math.min(5, i)], n = i < 2 ? 1 : i < 5 ? 2 : 3; // 앞의 넷은 판마다 차례가 다르고, 오환과 남만은 늘 맨 끝에
  const all = waveSize(s.rogue.lv, i);
  return { ...h, n, all, each: Math.max(3000, Math.round(all / n / 500) * 500) };
}
export function startWave(s, grid, rng, mark) {
  const w = waveOf(s), at = s.castles[s.rogue.mark]; let n = 0, sum = 0;
  for (let i = 0; i < w.n; i++) { const u = raid(s, grid, rng, at, w.each, { name: i ? `${w.band} 부장` : w.name, war: w.war - i * 6, lead: w.lead - i * 6, intel: w.intel, traits: w.traits }); if (u) { n++; sum += u.troops; u.band = w.band; mark(u, at); } }
  return n ? `${w.name}의 ${w.band} ${n > 1 ? `${n}무리, 모두 ` : ''}${sum.toLocaleString()}명이 ${at.name}(으)로 몰려옵니다! 도읍이 떨어지면 끝입니다.` : `${w.band}이(가) 길을 찾지 못하고 흩어졌습니다.`;
}

// 지금 형편: 위 띠·정보 창·결과 화면이 같이 씀. have/need 채운 몫 · foe 가장 앞선 다른 나라 [번호, 몫]
export function aim(s) {
  const r = s.rogue, f = fieldOf(s), n = cityN(s), pid = s.playerId; if (!f) return null;
  if (f === 'seal') { const foe = Object.entries(r.hold).filter(([id]) => +id !== pid).map(([id, v]) => [+id, v]).sort((a, b) => b[1] - a[1])[0] || null, have = r.hold[pid] || 0; return { f, have, need: r.need, foe, ok: have >= r.need, owner: s.castles[r.mark].owner }; }
  if (f === 'giant') return { f, have: 0, need: 1, ok: false, owner: r.giant, n: cityN(s, r.giant) };
  if (f === 'keep') return { f, have: r.clear, need: r.plan.length, ok: true };
  return { f, have: n, need: r.goal, ok: n >= r.goal };
}
// 첫 장면·저장 목록·카드 창에 쓰는 한 줄 목표
export function aimText(s) {
  const r = s.rogue, f = fieldOf(s), c = r.mark !== undefined ? s.castles[r.mark] : null;
  if (f === 'seal') return `${c.name}의 옥새를 ${r.need}순 동안 지니기`;
  if (f === 'giant') return fixJosa(`${s.nations[r.giant].name}의 도읍 ${c.name}을(를) 빼앗기`);
  if (f === 'keep') return fixJosa(`${runEnd(s)}순까지 도읍 ${c.name}을(를) 지키기`);
  return `${runEnd(s)}순 뒤 성 ${r.goal}곳`;
}
// 「…하면 승리」 꼴
export const winText = (s) => `${byCities(s) ? `${aimText(s)}이면` : aimText(s).replace(/빼앗기$/, '빼앗으면').replace(/기$/, '면')} 승리`;
// 결과 화면의 한 줄
export function endText(s, won) {
  const r = s.rogue, o = s.over, a = aim(s), f = a.f;
  if (f === 'seal') return fixJosa(won ? '옥새를 끝까지 지켜 내 천하의 주인이 되었습니다!' : o.to ? `${o.to}이(가) 옥새를 ${a.foe?.[1] || r.need}순 지녀 천하를 얻었습니다.` : `옥새를 ${a.have}순밖에 지니지 못한 채 때가 다했습니다.`);
  if (f === 'giant') return fixJosa(won ? `패왕 ${o.who || s.nations[r.giant].name}의 도읍을 무너뜨렸습니다!` : `패왕 ${o.who || s.nations[r.giant].name}이(가) 끝내 무너지지 않았습니다.`);
  if (f === 'keep') return won ? '몰려오는 적을 모두 막아 냈습니다!' : `몰려오는 적을 ${a.have}번 넘겼습니다.`;
  return won ? '셋으로 나뉜 천하에서 으뜸이 되었습니다!' : '셋 가운데 으뜸이 되지는 못했습니다.';
}
// 고르는 화면의 목표 한 줄
export const goalLine = (f, lv, goal) => ({ seal: [`옥새 ${sealNeed(lv)}순`, '모두 합쳐 이만큼 지니면 승리'], giant: ['패왕의 도읍', '우리 손으로 빼앗으면 바로 승리'], keep: ['우리 도읍', '끝까지 지키면 승리'] }[f] || [`성 ${goal}곳`, '마지막 순의 목표']);

const win = (s, x = {}) => { s.over = { winner: s.playerId, held: false, final: true, field: fieldOf(s), ...x }; };
const end = (s, x) => { s.over = { winner: null, held: true, final: true, field: fieldOf(s), ...x }; };

// 날마다: 패왕의 도읍이 떨어졌나 · 우리 도읍이 떨어졌나
export function fieldDay(s) {
  const r = s.rogue, f = r?.field, pid = s.playerId; if (!f || s.over || r.mark === undefined) return;
  const c = s.castles[r.mark];
  if (f === 'seal') { // 옥새의 주인이 바뀜: 맺고 있던 약조가 모두 깨짐
    const o = sealer(s), had = r.by; if (o === (r.by ?? null)) return; r.by = o; r.since = s.turn; if (o === null) return;
    const cut = (s.pacts || []).filter((q) => (q.type === 'vassal' ? q.b === o : q.until > s.turn && (q.a === o || q.b === o))); // 속국이 옥새를 쥐면 홀로 섬
    s.pacts = (s.pacts || []).filter((q) => !cut.includes(q));
    const left = sealLeft(s, o), my = o === pid;
    if (had === pid) { tell(s, '💮 옥새를 빼앗김', `${s.nations[o].name}이(가) ${c.name}의 옥새를 가져갔습니다. 우리가 지닌 ${r.hold[pid] || 0}순은 그대로 남으니 되찾으면 이어서 셉니다. 그 나라가 ${left}순을 더 지니면 집니다.`, { tile: c.tile }); return; }
    tell(s, my ? '💮 옥새를 얻음' : '💮 옥새의 주인', my ? `${c.name}의 옥새가 우리 손에 들어왔습니다. ${left}순을 더 지니면 승리입니다.${cut.length ? ` 맺고 있던 약조 ${cut.length}개는 깨졌습니다.` : ''} 이웃들이 앞다투어 노릴 테니 단단히 지키세요.` : `${s.nations[o].name}이(가) ${c.name}의 옥새를 손에 넣었습니다. ${left}순을 더 지니면 천하가 그 나라에 넘어갑니다.`, { tile: c.tile }, my ? 'info' : 'bad'); return;
  }
  if (f === 'keep' && c.owner !== pid) { log(s, `💔 도읍 ${c.name}이(가) 떨어졌습니다.`, 'bad', [pid]); s.over = { winner: null, lost: true, final: true, field: f }; return; }
  if (f === 'giant' && c.owner !== r.giant) {
    if (c.owner === pid) { win(s, { who: s.nations[r.giant].name }); return; }
    // 다른 나라가 먼저 빼앗음: 패왕이 살아 있으면 도읍을 옮기고, 무너졌으면 무너뜨린 나라가 새 패왕
    const old = r.giant, g = s.nations[old], alive = g.alive && cityN(s, old) > 0; if (!alive) { const next = c.owner !== null && c.owner >= 0 && real(s.nations[c.owner]) ? c.owner : others(s).sort((a, b) => powerOf(s, b.id) - powerOf(s, a.id))[0]?.id; if (next === undefined) { win(s); return; } r.giant = next; }
    const at = seat(s, r.giant); r.mark = at.id; s.seen && (s.seen[at.tile] = 1);
    tell(s, alive ? '🐉 패왕이 도읍을 옮김' : '🐉 새 패왕', alive ? `${g.name}이(가) 도읍 ${c.name}을(를) 잃고 ${at.name}(으)로 옮겼습니다. 이제 ${at.name}을(를) 빼앗으면 승리입니다.` : `${s.nations[r.giant].name}이(가) ${g.name}을(를) 무너뜨리고 새 패왕이 되었습니다. 이제 ${at.name}을(를) 빼앗으면 승리입니다.`, { tile: at.tile }, 'info');
  }
}
// 순이 바뀔 때. 이 판의 끝을 여기서 정했으면 true
export function fieldTurn(s, grid) {
  const r = s.rogue, f = fieldOf(s), pid = s.playerId, last = runEnd(s), left = last - s.turn + 1;
  if (f === 'seal') {
    const c = s.castles[r.mark], o = sealer(s), name = (id) => s.nations[id].name; if (o !== null) r.hold[o] = (r.hold[o] || 0) + 1;
    const a = aim(s);
    if (a.ok) { win(s); return true; }
    if (a.foe && a.foe[1] >= r.foeNeed) { end(s, { to: name(a.foe[0]) }); return true; }
    if (left <= 0) { end(s, {}); return true; }
    if (o !== null && o !== pid && sealLeft(s, o) <= 3) tell(s, `⚠️ 옥새 ${sealLeft(s, o)}순 남음`, `${name(o)}이(가) 옥새를 ${r.hold[o]}순째 지니고 있습니다. ${sealLeft(s, o)}순 안에 ${c.name}을(를) 빼앗지 못하면 집니다.`, { tile: c.tile }, 'bad');
    else if (o === pid && r.need - a.have === 3) tell(s, '💮 옥새 3순 남음', `옥새를 ${a.have}순째 지니고 있습니다. 세 순만 더 지키면 승리입니다!`, { tile: c.tile }, 'info');
    else if (left === 6) tell(s, '⏳ 여섯 순 남음', `옥새를 ${a.have}순 지녔습니다. ${r.need - a.have > 6 ? '이제는 다 채울 수 없습니다. 장수단의 공적이라도 더 쌓아 두세요.' : `남은 여섯 순 안에 ${r.need - a.have}순을 더 채워야 승리합니다.`}`, { tile: c.tile }, 'bad');
    sealMarch(s, grid); return true;
  }
  if (f === 'giant') {
    if (left <= 0) { end(s, { who: s.nations[r.giant].name }); return true; }
    s.castles[r.mark].troops += Math.round(L.ggrow[r.lv] * 1000); // 둘수록 커짐
    if (left === 12 || left === 6 || left === 3 || left === 1) tell(s, left === 1 ? '⌛ 마지막 순' : `⏳ ${left}순 남음`, `${left > 1 ? `${left}순` : '이번 순'} 안에 ${s.nations[r.giant].name}의 도읍 ${s.castles[r.mark].name}을(를) 빼앗아야 승리합니다.`, { tile: s.castles[r.mark].tile }, 'bad');
    return true;
  }
  if (f === 'keep') { if (left <= 0) win(s); else if (left === 1) tell(s, '⌛ 마지막 순', '이번 순만 도읍을 지키면 승리합니다!', {}, 'info'); return true; }
  return false;
}

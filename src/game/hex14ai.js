// ───────── 육각 전장 모드: 컴퓨터 나라 (전략 고르기·출진·공성·요격·귀환) ─────────
import { prizeOf, fieldKeep, sealer, sealRush } from './hex14field.js';
import { inLeague } from './hex14league.js';
import { bossFocus, bossGoal } from './hex14boss.js';
import { envy } from './hex14rogue.js';
import { guardOk, guardsOf } from './hex14guard.js';
import { foodUse, HARVEST_MONTH, powerOf, trade, pactOf, propose, renewPact, hegemonOf, bordering, pressing } from './hex14gov.js';
import { aiBuild } from './hex14build.js';
import { aiPolicy } from './hex14policy.js';
import { lordOf } from './hex14vassal.js';
import { DIFFICULTY } from './rules.js';
import { castleGens, castleStats } from './hex14traits.js';
import { lineUp, might } from './hex14extra.js';
import { makeRng } from './rng.js';
import { fmtTroops } from './format.js';
import { raidOdds, wouldBe, party } from './hex14odds.js';
import { ringCut, ringHeld, ringIds } from './hex14ring.js';
import { sortie, order, nearestCastle, commandCap, gensOf, draft14, draftMax14, enemy, buildSiege, SIEGE_COST, sendTroops, summonGeneral, roomOf, draftCost, findPath, absDay, besieged, canMerge, mergeUnits, orderDone, log } from './hex14.js';

// 직접 여러 판 해 보며 익힌 요령 — 옛 방식 나라와 새 방식 나라를 같은 판에 섞어 겨뤄 보고, 이긴 것만 남김 (쉬움 난이도에서는 안 씀)
//   · 공성병기부터: 성벽이 있으면 수비병 피해가 1/5이라, 성 앞에선 병기 값을 남겨 두고 먼저 만듦
//   · 병력 흐름: 자원병은 성이 덜 찼을 때만 들어오니, 찬 성의 병력을 싸울 곳 앞 거점으로 계속 보냄
//   · 함께 닿기: 합동 공격은 먼 부대부터 떠나 같은 무렵 성 앞에 모임
//   · 한 나라에 집중: 노리는 나라가 있으면 새 전선을 열지 않음
//   · 합류: 같은 성으로 가는 부대끼리 만나면 하나로 합쳐 서로 다른 장수를 섞음 — 장수가 성 하나에 한 명꼴이라 따로 떠나게 되는데,
//     미리 한곳에 모으면 오가는 동안 놀아서 손해였고, 가는 길에 합치게 하니 겨루기 32판에서 성을 평균 8곳 더 얻음
//   · 성 안에서 버티기: 크게 앞설 때만 들판으로 나감 · 장수 셋씩 큰 부대로 · 출진할 땐 덜 남기고
const smart = (s, nid) => !['easy', 'r1', 'r2'].includes(s.opts?.difficulty) && !s.aiOld?.includes(nid); // aiOld: 겨루기 시험용 (게임에선 안 씀)

const tip = (s, nid, k) => !s.aiPrev?.includes(nid) && (!s.aiTips || s.aiTips.includes(k));

export const GRACE = 9;
// 플레이어 숨 돌릴 틈: 보통 9턴
export const graceOf = (s) => DIFFICULTY[s.opts?.difficulty]?.me?.grace || GRACE; // 쉬움은 18턴, 그 밖엔 나라 크기와 상관없이 같음
// 그동안 플레이어는 치지 않음. 다만 우리가 먼저 등을 돌린 종주국은 봐주지 않음
const spared = (s, nid, o) => o === s.playerId && !s.spectator && s.turn <= graceOf(s) && s.lordWar?.lord !== nid;

// ── 전략: 나라마다 형편에 맞게 고르고 1년(36턴)·큰 변화마다 다시 고름 ──
// reserve: 성에 남길 몫 · bold: 얼마나 센 성까지 노리나 · units: 동시에 내보낼 부대 수 배율
export const STRATS = {
  expand: { name: '확장', reserve: 0.35, bold: 1.1, units: 1.2, desc: '가까운 약한 성부터 넓혀 감' },
  blitz: { name: '속공', reserve: 0.2, bold: 1.35, units: 1.6, desc: '한 세력을 정해 병력을 몰아 빠르게 침' },
  build: { name: '내실', reserve: 0.5, bold: 0.85, units: 0.7, desc: '시장·농장·징병으로 힘을 키운 뒤 확실한 곳만 침' },
  coalition: { name: '반패권', reserve: 0.3, bold: 1.2, units: 1.3, desc: '가장 큰 세력을 다른 세력들과 함께 침' },
  hold: { name: '수성', reserve: 0.45, bold: 1.0, units: 1.0, desc: '1등을 지킴: 한쪽만 치고 나머지와는 정전' },
  ride: { name: '편승', reserve: 0.3, bold: 1.15, units: 1.3, desc: '강한 이웃과 동맹하고 약한 이웃을 공격' },
  center: { name: '사방 방어', reserve: 0.5, bold: 0.95, units: 0.9, desc: '사방이 적: 이웃과 정전하고 가장 약한 하나만 침' },
};

// 이웃 나라: 내 성에서 가까운 성을 가진 나라들 (가까운 순)
// 맞닿은 성: 그 성에서 가장 가까운 남의 성(그 나라 것 말고)이 우리 성이거나 거의 같은 거리 — 다른 나라 땅 너머가 아님
// 성마다 다른 성들을 가까운 순으로 한 번만 정렬해 둠 (성 자리는 안 움직임, 새 도시가 생기면 다시)
const nearCache = new WeakMap();
function nearList(s, grid) {
  let L = nearCache.get(grid);
  if (L && L.n === s.castles.length) return L;
  const cs = s.castles, n = cs.length, ids = [], ds = [];
  for (let i = 0; i < n; i++) {
    const arr = [];
    for (let j = 0; j < n; j++) if (j !== i) arr.push([j, grid.dist(cs[i].tile, cs[j].tile)]);
    arr.sort((a, b) => a[1] - b[1]);
    ids.push(Int16Array.from(arr, (x) => x[0])); ds.push(Int16Array.from(arr, (x) => x[1]));
  }
  L = { n, ids, ds };
  nearCache.set(grid, L);
  return L;
}
// 미리 데워 두기: 처음 지도를 그리는 동안(로딩 화면) 성 거리 목록을 만들어 둠 (첫 턴에 멈칫하지 않게)
export const warmAI = (s, grid) => { nearList(s, grid); };
// 그 성에서 r칸 안 적 성 가운데 가장 센 수비병 (가까운 순 목록을 따라가다 r을 넘으면 멈춤)
function foeCastleNear(s, grid, nid, c, r) {
  const L = nearList(s, grid), ids = L.ids[c.id], ds = L.ds[c.id];
  let m = 0;
  for (let k = 0; k < ids.length && ds[k] <= r; k++) { const x = s.castles[ids[k]]; if (x.owner !== null && x.owner >= 0 && x.owner !== nid && enemy(s, nid, x.owner)) m = Math.max(m, x.troops); }
  return m;
}
// 그 성에서 r칸 안에 있는 이 나라들(ids)의 성 가운데 가장 센 수비병
function heldNear(s, grid, c, r, who) {
  const L = nearList(s, grid), ids = L.ids[c.id], ds = L.ds[c.id]; let m = 0; if (!ids) return 0;
  for (let k = 0; k < ids.length && ds[k] <= r; k++) { const x = s.castles[ids[k]]; if (who.has(x.owner)) m = Math.max(m, x.troops); }
  return m;
}
// 그 성에서 r칸 안에 칠 수 있는 성(적 나라·빈 성)이 있나 — 전선 성 가리기
function foeWithin(s, grid, nid, c, r) {
  const L = nearList(s, grid), ids = L.ids[c.id], ds = L.ds[c.id];
  for (let k = 0; k < ids.length && ds[k] <= r; k++) { const x = s.castles[ids[k]]; if (x.kind !== 'pass' && (x.owner === null || (x.owner >= 0 && x.owner !== nid && enemy(s, nid, x.owner) && !s.nations[x.owner]?.outlaw))) return true; }
  return false;
}
export function frontier(s, grid, nid, c) {
  // 가까운 순으로 보다가 우리 성을 만나면 끝 (예전엔 부를 때마다 모든 성을 훑었음)
  const L = nearList(s, grid), ids = L.ids[c.id], ds = L.ds[c.id], lim = 2 * grid.k;
  if (!ids) return frontierSlow(s, grid, nid, c);
  let otherD = Infinity;
  for (let k = 0; k < ids.length; k++) {
    const x = s.castles[ids[k]], d = ds[k];
    if (d > otherD + lim) return Infinity;
    if (x.owner === c.owner) continue;
    if (x.owner === nid) return d;
    if (otherD === Infinity && x.owner !== null && x.owner >= 0 && s.nations[x.owner]?.alive) otherD = d;
  }
  return Infinity;
}
export function frontierSlow(s, grid, nid, c) {
  let mineD = Infinity, otherD = Infinity;
  for (const x of s.castles) {
    if (x === c || x.owner === c.owner) continue;
    const d = grid.dist(x.tile, c.tile);
    if (x.owner === nid) mineD = Math.min(mineD, d);
    else if (x.owner !== null && x.owner >= 0 && s.nations[x.owner]?.alive) otherD = Math.min(otherD, d);
  }
  return mineD <= otherD + 2 * grid.k ? mineD : Infinity;
}
// 하루 안에서는 같은 답이라 한 번만 계산 (세계 지도는 성이 많아 무거움)
const nbCache = new WeakMap();
function neighbors(s, grid, nid) {
  const key = `${s.turn}:${s.day}`;
  let m = nbCache.get(s);
  if (!m || m.key !== key) nbCache.set(s, (m = { key, v: new Map() }));
  if (!m.v.has(nid)) m.v.set(nid, neighbors0(s, grid, nid));
  return m.v.get(nid);
}
function neighbors0(s, grid, nid) {
  const d = new Map();
  // 우리 성에서 14칸 안의 남의 성만 후보 (국경 판정은 우리 성까지 거리가 14칸 넘으면 어차피 안 됨) — 성 번호 순서는 그대로
  const L = nearList(s, grid), lim = 14 * grid.k, cand = new Set();
  for (const m of s.castles) if (m.owner === nid) { const ids = L.ids[m.id], ds = L.ds[m.id]; if (!ids) { for (const c of s.castles) cand.add(c.id); break; } for (let k = 0; k < ids.length && ds[k] <= lim; k++) cand.add(ids[k]); }
  for (const c of [...cand].sort((a, b) => a - b).map((i) => s.castles[i])) {
    if (c.owner === null || c.owner === nid || !s.nations[c.owner]?.alive) continue;
    const m = frontier(s, grid, nid, c);
    if (m <= 14 * grid.k && (!d.has(c.owner) || m < d.get(c.owner))) d.set(c.owner, m);
  }
  return [...d.entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id);
}
// 나라별 도시 수: 자주 불려서 같은 상태·같은 날이면 한 번만 셈 (성 주인이 바뀌면 다시)
let cityMemo = null;
const citiesOf = (s, nid) => {
  const key = `${s.turn}:${s.day}:${s.castles.length}`; // 컴퓨터가 생각하는 동안엔 성 주인이 안 바뀜 (함락은 하루 진행 중에만)
  if (!cityMemo || cityMemo.s !== s || cityMemo.key !== key) { const m = new Map(); for (const c of s.castles) if (c.kind !== 'pass' && c.owner !== null) m.set(c.owner, (m.get(c.owner) || 0) + 1); cityMemo = { s, key, m }; }
  return cityMemo.m.get(nid) || 0;
};

export function chooseStrategy(s, grid, nid) {
  const n = s.nations[nid];
  const rng = makeRng(`strat:${s.seed}:${nid}:${Math.floor(s.turn / 36)}:${n.stratN || 0}`);
  const alive = s.nations.filter((m) => m.alive && !m.horde);
  const total = s.castles.filter((c) => c.kind !== 'pass').length || 1;
  const cnt0 = new Map(alive.map((m) => [m.id, [citiesOf(s, m.id), powerOf(s, m.id)]])); // 정렬 비교마다 다시 세지 않게
  const ranked = alive.slice().sort((a, b) => cnt0.get(b.id)[0] - cnt0.get(a.id)[0] || cnt0.get(b.id)[1] - cnt0.get(a.id)[1]);
  const top = ranked[0], mineN = citiesOf(s, nid);
  const nb = neighbors(s, grid, nid);
  const topShare = citiesOf(s, top.id) / total;
  // 노릴 나라: 이미 둘 넘게 노리는 나라는 피함 (모두가 한 나라만 물어뜯지 않게)
  const hunted = (x) => s.nations.filter((m) => m.alive && m.id !== nid && m.focus === x).length;
  const free = nb.filter((x) => hunted(x) < 3 && !pactOf(s, nid, x) && !spared(s, nid, x));
  const pool = free.length ? free : nb.filter((x) => !pactOf(s, nid, x)).length ? nb.filter((x) => !pactOf(s, nid, x)) : nb;
  // 얻어맞고 있는 나라는 더 약해 보임: 다른 나라 부대가 그 나라 성을 치고 있으면 같이 침 (사람이라면 그 틈을 노림)
  const press = (x) => s.units.reduce((a, u) => a + (u.nation !== nid && u.nation !== x && u.order?.kind === 'castle' && s.castles[u.order.id]?.owner === x ? u.troops : 0), 0);
  const soft = (x) => (powerOf(s, x) + guardsOf(s, x).reduce((a, g) => a + powerOf(s, g) * 0.6, 0)) / (1 + press(x) / Math.max(1, powerOf(s, x)));
  const weakest = pool.slice().sort((a, b) => soft(a) - soft(b))[0];
  // 맞수: 힘이 비슷한 이웃 (먹잇감 대신 고르기도 함)
  const mp = powerOf(s, nid);
  const rival = pool.slice().sort((a, b) => Math.abs(Math.log(powerOf(s, a) / mp)) - Math.abs(Math.log(powerOf(s, b) / mp)))[0];
  const prey = () => (rng() < 0.55 ? weakest : rival) ?? null;
  let k, focus = null;
  // 후반 결전: 1등이 넓게 앞서면 남은 이웃 중 가장 센 맞수(속국 아닌 나라)를 정면으로 노림 — 잔존 세력만 두드리며 교착되지 않게
  const bigRival = pool.filter((x) => lordOf(s, x) === null).sort((a, b) => citiesOf(s, b) - citiesOf(s, a))[0];
  // 끝판 결전: 1등인데 오래(24턴) 도시가 늘지 않으면, 이웃 큰 나라(도시 3곳 이상) 가운데 가장 약한 하나에 전력을 모음 (통일 시험: 비슷한 셋이 수백 턴 교착)
  const bigWeak = pool.filter((x) => lordOf(s, x) === null && citiesOf(s, x) >= 3).sort((a, b) => powerOf(s, a) - powerOf(s, b))[0];
  if (top.id === nid && topShare >= 0.2 && s.turn - (n.stallSince ?? s.turn) >= 24 && bigWeak !== undefined) {
    k = 'blitz';
    focus = bigWeak;
  } else if (top.id === nid && topShare >= 0.35 && bigRival !== undefined && citiesOf(s, bigRival) >= 3) {
    k = 'blitz';
    focus = bigRival;
  } else if (top.id === nid && topShare >= 0.22) {
    k = 'hold';
    // 수성: 이웃 하나만 침
    focus = prey();
  } else if ((topShare >= 0.28 || (topShare >= 0.2 && ranked[1] && powerOf(s, top.id) > powerOf(s, ranked[1].id) * 1.5)) && nb.includes(top.id) && rng() < 0.75) {
    k = 'coalition'; focus = top.id;
  } else if (nb.length >= 3 && rng() < 0.6) {
    k = 'center'; focus = prey();
  } else if (mineN <= 3) {
    // 작은 나라: 힘을 키우거나(내실), 큰 이웃에 붙어 약한 이웃을 먹거나(편승), 빈틈을 노려 몰아침(속공)
    const r = rng();
    k = r < 0.35 ? 'build' : r < 0.7 ? 'ride' : 'blitz';
    focus = k === 'build' ? null : prey();
  } else {
    const r = rng();
    k = r < 0.4 ? 'expand' : r < 0.7 ? 'blitz' : 'build';
    focus = k === 'blitz' ? prey() : null;
  }
  n.strat = k;
  n.focus = focus;
  n.stratAt = s.turn;
  n.stratN = (n.stratN || 0) + 1;
  return k;
}

// 싸움터에 보낼 장수: 무력·통솔 위주로 고르고, 성에는 정치 가장 높은 장수 한 명을 남겨 내정을 맡김
// 성별 장수 목록: 컴퓨터 한 나라가 생각할 때마다 한 번만 만듦 (성마다 장수 전체를 훑지 않게). 꺼낼 때 지금 상태로 다시 걸러 냄
let genIdx = null;
const indexGenerals = (s) => { if (genIdx && genIdx.s === s && genIdx.k === `${s.turn}:${s.day}`) return; const m = new Map(); for (const g of Object.values(s.generals)) if (g.castle !== null && g.castle !== undefined) { if (!m.has(g.castle)) m.set(g.castle, []); m.get(g.castle).push(g); } genIdx = { s, m, k: `${s.turn}:${s.day}` }; };
// 물량: 성마다 쌓아 둔 병력이 얼마나 많나 (0~1) — 성당 평균 1.5만 아래면 0, 4.5만 넘으면 최대. 많을수록 과감하게 갖다 박음
// 큰 병력은 싸우라고 있는 것: 쌓아 두고 노려보기만 하던 대국 교착(통일 시험)을 유지비 대신 「싸움」으로 풂
let stockMemo = null;
export function stockOf(s, nid) {
  const k = `${s.turn}:${s.day}`;
  if (!stockMemo || stockMemo.s !== s || stockMemo.k !== k) stockMemo = { s, k, m: new Map() };
  if (stockMemo.m.has(nid)) return stockMemo.m.get(nid);
  let tr = 0, n = 0;
  for (const c of s.castles) if (c.owner === nid && c.kind !== 'pass') { tr += c.troops; n++; }
  const v = n ? Math.max(0, Math.min(1, (tr / n - 15000) / 30000)) : 0;
  stockMemo.m.set(nid, v);
  return v;
}
// 장수 능력까지 친 부대의 힘 (세 능력이 모두 70인 장수 하나 = 1): 약한 장수뿐이면 함부로 덤비지 않고, 능력이 고루 갖춰지면 더 큰 성도 노림
const grip = (gs) => Math.max(0.65, Math.min(1.4, might(gs)));
// 성을 지키는 장수의 통솔까지 친 수비 (장수가 없는 성 = 병사 수 그대로)
const firm = (s, c) => { const L = genIdx && genIdx.s === s ? (genIdx.m.get(c.id) || []).filter((g) => g.castle === c.id && g.status === 'active' && g.nation === c.owner) : castleGens(s, c); return L.length ? castleStats(L).def / castleStats([]).def : 1; };
export function fighters(s, c) {
  const pool = genIdx && genIdx.s === s ? genIdx.m.get(c.id) || [] : Object.values(s.generals);
  const gs = pool.filter((g) => g.castle === c.id && g.status === 'active' && g.id !== s.final?.lord); // 결전의 성을 맡은 장수는 나가지 않음
  if (gs.length <= 1) return gs;
  // 도읍은 비우지 않음: 군주(없으면 통솔이 가장 높은 장수)가 남아 지킴 — 장수가 없는 성은 수비병이 아무리 많아도 하루아침에 녹음
  if (c.capital && !s.final) { const guard = gs.find((g) => g.ruler) || gs.slice().sort((a, b) => b.lead - a.lead)[0]; return lineUp(gs.filter((g) => g !== guard)); }
  const keeper = gs.slice().sort((a, b) => b.pol - a.pol)[0];
  return lineUp(gs.filter((g) => g !== keeper || g.war + g.lead >= 170)); // 무력·통솔·지력이 서로 채워지게 앞에서부터
}

// 합류: 같은 성을 치러 가는 우리 부대끼리 맞붙으면 하나로 (합친 힘이 따로일 때보다 셀 때만)
function rally(s, grid, nid) {
  const mine = s.units.filter((u) => u.nation === nid && !u.dead && !u.transfer && !u.scout && u.gens.length < 3 && u.order?.kind === 'castle' && enemy(s, nid, s.castles[u.order.id]?.owner));
  if (mine.length < 2) return;
  const at = new Map(mine.map((u) => [u.tile, u])), pw = (u) => might(gensOf(s, u.gens)) * u.troops;
  for (const u of mine) {
    if (u.dead || u.gens.length > 2) continue;
    for (const t of grid.nb[u.tile]) {
      const o = at.get(t);
      if (!o || o.dead || o.order.id !== u.order.id || o.troops > u.troops || !canMerge(s, grid, u, o) || might(lineUp(gensOf(s, [...u.gens, ...o.gens]))) * (u.troops + o.troops) < (pw(u) + pw(o)) * 1.03) continue;
      if (mergeUnits(s, grid, u, o).ok) { at.delete(t); break; }
    }
  }
}

// 성 주변 위협: 6칸 안 적 부대 병력 합
// 같은 날 같은 성은 같은 답 (컴퓨터가 생각하는 동안엔 부대가 움직이지 않음) → 기억해 둠
let threatMemo = null;
function threatNear(s, grid, c) {
  const k = `${s.turn}:${s.day}:${s.units.length}`;
  if (!threatMemo || threatMemo.s !== s || threatMemo.k !== k) threatMemo = { s, k, m: new Map() };
  const key = c.id * 64 + (c.owner + 1);
  const hit = threatMemo.m.get(key);
  if (hit !== undefined) return hit;
  const v = threatNear0(s, grid, c);
  threatMemo.m.set(key, v);
  return v;
}
function threatNear0(s, grid, c) {
  let t = 0;
  for (const u of s.units) if (enemy(s, c.owner, u.nation) && grid.dist(u.tile, c.tile) <= 6 * grid.k) t += u.troops;
  return t;
}

// 전략에 맞는 외교: 수성·사방 방어는 노리지 않는 이웃과 정전, 반패권은 다른 나라와 동맹
function strategyDiplomacy(s, grid, nid, rng) {
  const n = s.nations[nid], hold = (x) => !tip(s, nid, 'truce') || !pressing(s, nid, x) || powerOf(s, x) > powerOf(s, nid) * 1.6; // 치러 가는 중인 나라에 정전을 청해 부대를 되돌리지 않음 (크게 밀릴 때만)
  // 약조 연장: 끝나기 3턴 전, 노리는 나라가 아니고 우리만큼 센 상대면 연장을 청함 (만료되자마자 대국과 전면전이 나지 않게)
  for (const p of (s.pacts || []).filter((x) => x.type !== 'vassal' && (x.a === nid || x.b === nid) && x.until - s.turn <= 3 && x.until > s.turn)) {
    const o = p.a === nid ? p.b : p.a;
    if (o === n.focus || o === s.playerId && !s.spectator || p.renewAsked === s.turn || o === hegemonOf(s)) continue;
    if (powerOf(s, o) < powerOf(s, nid) * 0.8) continue;
    // 크게 앞선 1등(도시 35% 이상)은 연장하지 않음 — 정전을 이어 가기만 하다 칠 상대가 없어지면 맞수에게 뒤집힘 (직접 플레이에서 확인)
    if (citiesOf(s, nid) >= s.castles.filter((c) => c.kind !== 'pass').length * 0.35) continue;
    p.renewAsked = s.turn;
    renewPact(s, nid, o, rng);
  }
  const alive = s.nations.filter((m) => m.alive && !m.horde);
  const avgC = alive.reduce((a, m) => a + citiesOf(s, m.id), 0) / Math.max(1, alive.length);
  const small = citiesOf(s, nid) <= 3 && citiesOf(s, nid) < avgC * 0.75;
  // 약소국 외교: 날마다가 아니라 턴마다 — ① 우리보다 1.5배 넘게 센 이웃(노리는 나라 말고)과는 정전 ② 같은 강국과 싸우는 이웃과는 동맹
  //   (약소국은 맞서 싸워 버티지 못함: 빈 땅·약한 나라·남이 싸우는 틈을 노리고, 동맹·정전으로 등 뒤를 막음)
  if (small || powerOf(s, nid) < Math.max(0, ...neighbors(s, grid, nid).map((x) => powerOf(s, x))) * 0.4) {
    const nbS = neighbors(s, grid, nid), mp = powerOf(s, nid);
    const big = nbS.filter((x) => x !== n.focus && hold(x) && !pactOf(s, nid, x) && !s.nations[x]?.outlaw && powerOf(s, x) > mp * 1.5).sort((a, b) => powerOf(s, b) - powerOf(s, a))[0];
    if (big !== undefined && (big !== s.playerId || s.spectator || rng() < 0.3)) propose(s, nid, big, 'truce', rng);
    const bully = nbS.filter((x) => !pactOf(s, nid, x) && powerOf(s, x) > mp * 2).sort((a, b) => powerOf(s, b) - powerOf(s, a))[0];
    if (bully !== undefined) {
      const mate = nbS.filter((x) => x !== bully && hold(x) && !pactOf(s, nid, x) && !s.nations[x]?.outlaw && enemy(s, x, bully) && bordering(s, grid, x, bully) && (x !== s.playerId || s.spectator || rng() < 0.3)).sort((a, b) => powerOf(s, b) - powerOf(s, a))[0];
      if (mate !== undefined && rng() < 0.5) propose(s, nid, mate, guardOk(s, grid, nid, mate) ? 'guard' : 'ally', rng); // 약한 나라끼리는 공동 방어를 먼저
    }
  }
  // 한 전선에 힘을 모음: 노리는 나라 말고도 약조 없는 이웃이 남으면, 그중 가장 센 나라와 정전 (등 뒤를 막고 반대편을 뚫음, 패권국은 빼고)
  {
    const nb0 = neighbors(s, grid, nid), heg = hegemonOf(s);
    const open = nb0.filter((x) => x !== n.focus && x !== heg && hold(x) && !pactOf(s, nid, x) && !s.nations[x]?.outlaw);
    if (open.length && nb0.filter((x) => !pactOf(s, nid, x)).length >= 2 && rng() < 0.35) {
      const m = open.sort((a, b) => powerOf(s, b) - powerOf(s, a))[0];
      if (m !== s.playerId || s.spectator || rng() < 0.3) propose(s, nid, m, 'truce', rng);
    }
  }
  if (rng() > (small ? 0.25 : 0.1)) return; // 외교는 가끔 — 싸워서 넓히는 게 먼저
  const nb = neighbors(s, grid, nid);
  if (n.strat === 'hold' || n.strat === 'center' || n.strat === 'build' || (small && nb.some((x) => x !== n.focus && powerOf(s, x) > powerOf(s, nid) * 1.5 && !pactOf(s, nid, x)))) {
    const m = nb.filter((x) => x !== n.focus && hold(x) && !pactOf(s, nid, x)).sort((a, b) => powerOf(s, b) - powerOf(s, a))[0];
    if (m !== undefined && (m !== s.playerId || s.spectator || rng() < 0.3)) propose(s, nid, m, 'truce', rng); // 플레이어에게는 덜 자주 (사신 창이 쏟아지지 않게)
  } else if (n.strat === 'ride') {
    // 가장 강한 이웃(노리는 나라 말고)에게 동맹을 청함
    const m = nb.filter((x) => x !== n.focus && hold(x) && !pactOf(s, nid, x)).sort((a, b) => powerOf(s, b) - powerOf(s, a))[0];
    if (m !== undefined) propose(s, nid, m, 'ally', rng);
  } else if (n.strat === 'coalition' && n.focus !== null) {
    const cand = s.nations.filter((m) => m.alive && !m.horde && m.id !== nid && m.id !== n.focus && !pactOf(s, nid, m.id) && enemy(s, m.id, n.focus) && hold(m.id) && bordering(s, grid, m.id, n.focus)); // 같은 적과 맞닿은 나라만
    if (cand.length) propose(s, nid, rng.pick(cand).id, 'ally', rng);
  }
}

// scope가 있으면 군단: 그 도시들과 그 군단 부대만 움직임 (플레이어가 맡긴 군단)
// daily=true: 하루마다 군사 판단만 (부대 명령·요격·출진). 내정·외교·집결 수송은 턴 첫날에만
export function aiTurn14(s, grid, nid, scope = null, daily = false) {
  const n = s.nations[nid];
  if (!n.alive) return;
  indexGenerals(s);
  // 전략은 군단(플레이어 나라)이 아닐 때만 고름: 1년마다, 또는 도시 수가 크게 바뀌면
  if (!daily && !scope && s.turn % 6 === 0) {
    const heg = hegemonOf(s);
    // 한꺼번에 몰려오지 않게: 확인할 때마다 절반만, 이미 두 나라와 싸우는 나라는 끼지 않음
    const busyWars = new Set(s.units.filter((u) => u.nation === nid && u.order?.kind === 'castle').map((u) => s.castles[u.order.id]?.owner).filter((o) => o !== null && o !== undefined && o >= 0 && o !== nid && o !== heg)).size;
    if (heg !== null && heg !== nid && n.focus !== heg && lordOf(s, nid) !== heg && busyWars < 2 && makeRng(`heg:${s.seed}:${s.turn}:${nid}`)() < 0.5 && neighbors(s, grid, nid).includes(heg)) { n.strat = 'coalition'; n.focus = heg; n.stratAt = s.turn; n.stratCities = citiesOf(s, nid); }
    // 난세 3단계부터: 우리가 커질수록 이웃이 우리를 먼저 노림
    else if (s.rogue && nid !== s.playerId && n.focus !== s.playerId && busyWars < 2 && !pactOf(s, nid, s.playerId) && lordOf(s, nid) !== s.playerId && makeRng(`envy:${s.seed}:${s.turn}:${nid}`)() < envy(s) && neighbors(s, grid, nid).includes(s.playerId)) { n.strat = 'coalition'; n.focus = s.playerId; n.stratAt = s.turn; n.stratCities = citiesOf(s, nid); }
  }
  // 옥새 쟁탈: 옥새를 지닌 나라는 이웃들의 표적 (세 턴마다 마음을 굳히고, 막판에는 턴마다)
  const rush = !daily && !scope && s.rogue?.field === 'seal' ? sealRush(s) : 0, holder = rush && (rush === 1 || s.turn % 3 === 0) ? sealer(s) : null;
  if (holder !== null && holder !== nid && n.focus !== holder && !pactOf(s, nid, holder) && lordOf(s, nid) !== holder && makeRng(`seal:${s.seed}:${s.turn}:${nid}`)() < rush && neighbors(s, grid, nid).includes(holder)) { n.strat = 'coalition'; n.focus = holder; n.stratAt = s.turn; n.stratCities = citiesOf(s, nid); }
  const leaderStall = !scope && s.turn - (n.stallSince ?? s.turn) >= 24 && n.strat !== 'blitz' && s.turn - (n.stratAt || 0) >= 12; // 정체한 1등은 결전을 고를 수 있게 다시 생각
  if (!scope && (!n.strat || leaderStall || s.turn - (n.stratAt || 0) >= 36 || Math.abs(citiesOf(s, nid) - (n.stratCities ?? 0)) >= 3)) {
    chooseStrategy(s, grid, nid);
    const aimed = bossFocus(s, nid) ?? (inLeague(s, nid) ? s.playerId : null); if (aimed !== null) { n.strat = 'coalition'; n.focus = aimed; }
    n.stratCities = citiesOf(s, nid);
  }
  const P = STRATS[(!scope && n.strat) || 'expand'];
  const agg = scope ? 0 : stockOf(s, nid); // 쌓인 병력이 많을수록 과감 (남길 몫↓·덜 이길 만해도 침·물러서지 않음·합동 공격 여러 번)
  // 교착: 도시 수가 늘지 않은 지 오래되면 조금씩 과감해짐 (12턴 뒤부터, 최대 20%)
  if (!scope) { const cc = citiesOf(s, nid); if (n.lastCities === undefined || cc > n.lastCities) n.stallSince = s.turn; n.lastCities = cc; }
  const rng = makeRng(`ai:${s.seed}:${s.turn}:${nid}`);
  const inScope = (c) => !scope || scope.cities.has(c.id);
  // 지킴이 병력: 도읍은 나라 힘의 6%(6천~3만, 도읍이 떨어지면 나라가 무너지는 세계 정복에서는 두 배), 큰 속국이나 곧 약조가 끝날 나라의 센 성이 곁에 있으면 그 3할 — 등을 보이고 나갔다가 빈 성을 내주지 않게
  const pow0 = !scope && smart(s, nid) ? powerOf(s, nid) : 0, sly = new Set(pow0 ? (s.pacts || []).filter((p) => (p.a === nid || p.b === nid) && (p.type === 'vassal' ? p.a === nid && powerOf(s, p.b) >= pow0 * 0.25 : p.until - s.turn <= 4)).map((p) => (p.a === nid ? p.b : p.a)) : []);
  const seat0 = pow0 && tip(s, nid, 'ring') ? s.castles.find((c) => c.owner === nid && c.capital) : null, ring0 = new Set(seat0 ? ringHeld(s, grid, seat0) : []); // 도읍의 수호성도 도읍의 절반쯤은 남겨 둠
  const keepOf = (c) => Math.max(scope ? 0 : fieldKeep(s, c), pow0 ? Math.max(ring0.has(c.id) ? Math.min(12000, Math.max(3000, pow0 * 0.025)) : 0, c.capital ? Math.min(30000, Math.max(6000, pow0 * 0.06)) * (s.rogue?.world ? 2 : 1) : 0, sly.size ? Math.min(c.troops * 0.5, heldNear(s, grid, c, 7 * grid.k, sly) * 0.3) : 0) : 0);
  const mine = s.castles.filter((c) => c.owner === nid && inScope(c));
  if (!scope && smart(s, nid)) rally(s, grid, nid);
  const myUnits = s.units.filter((u) => u.nation === nid && (scope ? u.corps === scope.corps : !u.corps || n.id !== s.playerId || s.spectator));
  const mark = (u) => { if (scope) u.corps = scope.corps; return u; };
  const nUnits = () => s.units.filter((u) => u.nation === nid && (scope ? u.corps === scope.corps : true)).length;
  const focus = scope ? null : n.focus;
  // 지금 싸우는 나라: 우리가 치러 가는 나라 + 우리 성을 노리고 다가온 나라 — 두 나라 넘게 전쟁을 벌이지 않음
  const wars = new Set();
  const ownCs = s.castles.filter((c) => c.owner === nid); // 우리 성만 (예전엔 부대마다 모든 성을 훑었음)
  for (const u of s.units) {
    if (u.nation === nid && u.order?.kind === 'castle') { const o = s.castles[u.order.id]?.owner; if (o !== null && o !== undefined && o !== nid) wars.add(o); }
    if (u.nation !== nid && !wars.has(u.nation) && enemy(s, nid, u.nation) && ownCs.some((c) => grid.dist(c.tile, u.tile) <= 5 * grid.k)) wars.add(u.nation);
  }
  // 군단: 남의 나라를 먹으러 가지 않고, 맡은 성을 지키고 빼앗긴 맡은 성만 되찾음
  const lost = scope ? new Set([...(scope.all || [])].filter((id) => s.castles[id] && s.castles[id].owner !== nid && enemy(s, nid, s.castles[id].owner))) : null;
  // 칠 만한가: 실제 싸움과 같은 식으로 미리 돌려 봐서, 빼앗을 수 있고 병사도 제법 남을 때만 (교착이 길거나 병력이 넘치면 덜 남아도 감)
  const thrift = 0.32 * (1 - stallOf(s, n)) * (1 - 0.5 * agg), engine = n.gold >= SIEGE_COST;
  const worth = (us, x, k = 1) => { const r = raidOdds(s, grid, us.map((u) => (u.siege || (engine && x.dur > 300 && u.troops >= 4000) ? { ...u, siege: true } : u)), x); return r.days !== null && r.keep >= (x.id === prizeOf(s, nid) ? 0.1 : thrift) * k; };
  const tgt = (from, troops) => pickTarget(s, grid, nid, from, troops, P, focus, wars, lost, agg);
  // 군단 탈환 준비: 빼앗긴 성에서 가장 가까운 맡은 성으로, 다른 맡은 성의 남는 병력을 모음
  if (scope && lost.size && mine.length > 1) {
    const L = s.castles[[...lost][0]];
    const stage = mine.slice().sort((a, b) => grid.dist(a.tile, L.tile) - grid.dist(b.tile, L.tile))[0];
    for (const c of mine) {
      if (c === stage || threatNear(s, grid, c) > 0 || (s.convoys || []).some((v) => v.from === c.id)) continue;
      const extra = Math.floor((c.troops - Math.max(3000, c.troops * 0.4)) / 1000) * 1000;
      if (extra >= 2000) sendTroops(s, grid, c.id, stage.id, extra);
    }
  }
  // 0) 도읍이 위태로우면 밖에 나간 부대가 돌아와 성에 들어감 (둘러싸기 전부터: 도읍을 노리고 여덟 칸 안에 든 적이 수비의 절반을 넘으면, 넉넉해질 때까지만)
  if (!scope && !s.final) saveSeat(s, grid, nid, ownCs, myUnits);
  // 1) 이미 나간 부대: 약해지면 귀환, 목표가 없어지면 새 목표, 성벽 두꺼운 성 앞이면 공성병기
  for (const u of myUnits) {
    if (u.routed) continue; // 패주 중인 부대는 그대로 물러나게 둠
    if (u.help && s.turn - u.help <= 3 && u.order?.kind === 'castle' && u.order.id === s.final?.cap) continue; // 도읍을 구하러 가는 부대
    const home = nearestCastle(s, grid, u.tile, nid);
    if ((u.troops < u.max * 0.3 || u.morale < 25) && home) { order(s, grid, u, 'castle', home.id); continue; }
    // 할 일을 마친 부대(치던 부대를 물리쳤거나, 노리던 성이 약조국 것이 됨)와 엿새 넘게 길이 막힌 부대: 바로 다음 성으로, 갈 데가 없으면 성으로 돌아가 쉼 — 벌판에 서 있지 않게
    if (!scope && (orderDone(s, u) || (u.stuck || 0) > 5)) {
      const t = tgt(u.tile, u.troops * grip(gensOf(s, u.gens))); delete u.stuck; delete u.harass;
      if (!(t && order(s, grid, u, 'castle', t.id).ok) && home) order(s, grid, u, 'castle', home.id);
      continue;
    }
    // 가망 없는 공성은 포기: 그 성으로 가는 우리 부대를 다 합쳐도 수비가 훨씬 세거나, 잔병(1.5천 미만)뿐이면 다른 목표·귀환
    if (u.order?.kind === 'castle' && enemy(s, nid, s.castles[u.order.id].owner)) {
      const c = s.castles[u.order.id];
      const ours = s.units.filter((x) => x.nation === nid && x.order?.kind === 'castle' && x.order.id === c.id).reduce((a, x) => a + x.troops, 0);
      if (u.troops < 1500) { // 한번 나섰으면 잔병이 될 때까지 밀어붙임 (수비가 늘었다고 내빼지 않음)
        const t = u.troops >= 1500 ? tgt(u.tile, u.troops * grip(gensOf(s, u.gens))) : null;
        if (t && t.id !== c.id) order(s, grid, u, 'castle', t.id);
        else if (home) order(s, grid, u, 'castle', home.id);
        continue;
      }
    }
    // 훨씬 센 적 부대가 우리 부대를 노리고 다가오면(공성 중이 아니면) 들판에서 지지 않게 가까운 우리 성으로 물러남
    const besieging = u.order?.kind === 'castle' && grid.dist(u.tile, s.castles[u.order.id].tile) <= 1;
    if (!besieging && home) {
      const hunter = s.units.find((x) => enemy(s, nid, x.nation) && x.order?.kind === 'unit' && x.order.id === u.id && x.troops > u.troops * 1.6 && grid.dist(x.tile, u.tile) <= 4 * grid.k);
      if (hunter && grid.dist(home.tile, u.tile) < grid.dist(hunter.tile, u.tile) * 2.5) { order(s, grid, u, 'castle', home.id); continue; }
    }
    // 가는 길에 목표 성 수비가 크게 불어나면(원군·수송) 무리하지 않고 다른 목표로 (성 앞에서 이미 포위 중이면 끝까지)
    if (!besieging && home && u.order?.kind === 'castle' && enemy(s, nid, s.castles[u.order.id].owner) && !u.harass && !u.vow) {
      const c = s.castles[u.order.id];
      const guard = c.troops / ringCut(s, grid, c) + s.units.filter((x) => x.nation === c.owner && grid.dist(x.tile, c.tile) <= 3 * grid.k).reduce((a, x) => a + x.troops, 0);
      const ours = s.units.filter((x) => x.nation === nid && x.order?.kind === 'castle' && x.order.id === c.id).reduce((a, x) => a + x.troops, 0);
      if (agg < 0.5 && guard * (c.dur > c.maxDur * 0.3 ? 1.5 : 1) > ours * 2.2) { // 병력이 넘치면 수비가 불어나도 밀어붙임
        const t = tgt(u.tile, u.troops * grip(gensOf(s, u.gens)));
        if (t && t.id !== c.id) { order(s, grid, u, 'castle', t.id); continue; }
        if (grid.dist(u.tile, c.tile) > 3 * grid.k) { order(s, grid, u, 'castle', home.id); continue; }
      }
    }
    if (!scope && tip(s, nid, 'late') && home && u.order?.kind === 'castle' && enemy(s, nid, s.castles[u.order.id].owner) && !u.harass && !u.vow && !u.expedition && (s.day + u.id) % 2 === 0 && grid.dist(u.tile, s.castles[u.order.id].tile) <= 4 * grid.k) {
      const c = s.castles[u.order.id], near = party(s, grid, u, c);
      if (!worth(near, c, besieging ? 0 : 0.4)) {
        const t = rankTargets(s, grid, nid, u.tile, u.troops * grip(gensOf(s, u.gens)), P, focus, wars, lost, agg).find((x) => x !== c && worth(party(s, grid, u, x), x));
        order(s, grid, u, 'castle', (t || home).id); continue;
      }
    }
    if (u.order?.kind === 'castle' && !u.siege) {
      const c = s.castles[u.order.id];
      if (c && enemy(s, nid, c.owner) && (smart(s, nid) ? c.dur > 300 && n.gold >= SIEGE_COST && u.troops >= 4000 : c.dur > 800 && n.gold > SIEGE_COST * 1.5) && grid.dist(u.tile, c.tile) <= 1) buildSiege(s, u.id);
    }
  }
  // 1.5) 합동 공격의 가까운 부대: 먼 부대가 거의 닿을 때 맞춰 출발
  if (!scope && n.ops?.length) {
    const now = absDay(s), due = n.ops.filter((o) => o.at <= now);
    n.ops = n.ops.filter((o) => o.at > now);
    for (const o of due) {
      const c = s.castles[o.from], x = s.castles[o.to];
      if (!c || !x || c.owner !== nid || !enemy(s, nid, x.owner)) continue;
      const gids = o.gids.filter((g) => s.generals[g]?.castle === c.id && s.generals[g].status === 'active');
      const amt = Math.floor(Math.min(o.troops, c.troops - Math.max(2500, threatNear(s, grid, c) * 0.9, keepOf(c))) / 1000) * 1000;
      if (!gids.length || amt < 4000) continue;
      const r = sortie(s, grid, c.id, gids, Math.min(amt, commandCap(s, gids)));
      if (r.ok) order(s, grid, mark(r.unit), 'castle', x.id);
    }
  }
  // 2) 성에 다가온 적 부대를 요격 (공성병기 낀 부대는 들판에서 약하니 더 적극적으로)
  for (const c of mine) {
    const foe = s.units.filter((u) => enemy(s, nid, u.nation) && grid.dist(u.tile, c.tile) <= 4 * grid.k).sort((a, b) => a.troops * (a.siege ? 0.7 : 1) - b.troops * (b.siege ? 0.7 : 1))[0];
    if (!foe) continue;
    const gs = fighters(s, c);
    if (!gs.length || c.troops < foe.troops * (smart(s, nid) && !scope ? 2.2 : foe.siege ? 0.9 : 1.3) + 2000) continue; // 요령: 성 안에서 맞는 편이 훨씬 유리하니 크게 앞설 때만 나감
    // 온 적을 이길 만큼만 내보냄 (예전엔 1천짜리 정찰대만 지나가도 2천만 남기고 다 나가서 성이 비었음)
    const amt = Math.floor(Math.min(commandCap(s, [gs[0].id]), Math.max(3000, foe.troops * 2.5), c.troops - Math.max(2000, keepOf(c), (threatNear(s, grid, c) - foe.troops) * 0.6)) / 100) * 100;
    if (amt < Math.max(1000, foe.troops * 1.4)) continue;
    const r = sortie(s, grid, c.id, [gs[0].id], amt);
    if (r.ok) order(s, grid, mark(r.unit), 'unit', foe.id);
  }
  // 2.05) 도적 토벌: 우리 성 8칸 안을 휘젓는 도적 무리는 넉넉한 성에서 장수 여럿(최대 3)으로 나가 없앰 (도적은 사기가 없어 물러나지 않으니 확실히 이길 만큼만)
  for (const ob of s.units.filter((u) => u.outlaw && !u.dead)) {
    if (s.units.some((u) => u.nation === nid && u.order?.kind === 'unit' && u.order.id === ob.id)) continue; // 이미 치러 감
    const near = mine.filter((c) => grid.dist(c.tile, ob.tile) <= 8 * grid.k).sort((a, b) => grid.dist(a.tile, ob.tile) - grid.dist(b.tile, ob.tile));
    for (const c of near) {
      const gs = fighters(s, c).slice(0, 3); if (!gs.length) continue;
      const keep = Math.max(2000, Math.round(c.troops * 0.3), keepOf(c));
      const amt = Math.min(commandCap(s, gs.map((g) => g.id)), c.troops - keep);
      if (amt < ob.troops * 1.3) continue;
      const r = sortie(s, grid, c.id, gs.map((g) => g.id), amt);
      if (r.ok) { order(s, grid, mark(r.unit), 'unit', ob.id); break; }
    }
  }
  // 2.1) 증원: 적 부대가 우리 성을 노리고 오는데 수비가 모자라면, 포위되기 전에 가까운 안전한 성에서 병력을 미리 보냄
  for (const c of mine) {
    const coming = s.units.filter((u) => enemy(s, nid, u.nation) && u.order?.kind === 'castle' && u.order.id === c.id && grid.dist(u.tile, c.tile) <= 8 * grid.k).reduce((a, u) => a + u.troops, 0);
    if (!coming) continue;
    const inbound = (s.convoys || []).filter((v) => v.to === c.id).reduce((a, v) => a + v.troops, 0);
    const lack = coming * 0.7 - (c.troops + inbound) * (c.dur > c.maxDur * 0.3 ? 1.5 : 1);
    if (lack <= 0 || s.units.some((u) => enemy(s, nid, u.nation) && grid.dist(u.tile, c.tile) <= 1)) continue;
    let need = Math.ceil(lack / 1000) * 1000;
    const donors = mine.filter((d) => d !== c && threatNear(s, grid, d) === 0 && grid.dist(d.tile, c.tile) <= (c.capital ? 16 : 10) * grid.k).sort((a, b) => grid.dist(a.tile, c.tile) - grid.dist(b.tile, c.tile));
    for (const d of donors) {
      if (need < 1000) break;
      const give = Math.floor(Math.min(need, d.troops - Math.max(4000, d.troops * (c.capital ? 0.3 : 0.55), keepOf(d))) / 1000) * 1000;
      if (give >= 1000 && sendTroops(s, grid, d.id, c.id, give).ok) need -= give;
    }
  }
  // 2.2) 구원: 포위된 성(적 부대가 바로 옆)은 수송대가 못 들어가니, 가까운 우리 성 중 병력 많은 곳에서 장수가 부대를 이끌고 포위군을 침
  for (const c of mine) {
    const sieger = s.units.filter((u) => enemy(s, nid, u.nation) && grid.dist(u.tile, c.tile) <= 1).sort((a, b) => b.troops - a.troops)[0];
    if (!sieger || s.units.some((u) => u.nation === nid && u.order?.kind === 'unit' && u.order.id === sieger.id)) continue;
    const from = mine.filter((d) => d !== c && threatNear(s, grid, d) === 0 && grid.dist(d.tile, c.tile) <= 14 * grid.k && Object.values(s.generals).some((g) => g.castle === d.id && g.status === 'active')).sort((a, b) => b.troops - a.troops)[0];
    if (!from) continue;
    const gs = fighters(s, from).slice(0, 3).map((g) => g.id);
    const amt = Math.floor(Math.min(commandCap(s, gs), from.troops - Math.max(3000, keepOf(from))) / 1000) * 1000;
    if (amt < sieger.troops * 1.2) continue;
    const r = sortie(s, grid, from.id, gs, amt);
    if (r.ok) order(s, grid, mark(r.unit), 'unit', sieger.id);
  }
  // 2.4) 병력 흐름: 자원병은 성 병력이 인구의 25%보다 적을 때만 공짜로 들어옴 → 꽉 찬 성의 병력을 노리는 나라 앞 거점으로 계속 흘려보냄
  if (!daily && !scope && smart(s, nid) && mine.length >= 3) {
    const aim = focus ?? neighbors(s, grid, nid).filter((x) => !pactOf(s, nid, x)).sort((a, b) => powerOf(s, a) - powerOf(s, b))[0] ?? null;
    const fc = aim === null ? [] : s.castles.filter((x) => x.owner === aim);
    const hasGen = (c) => (genIdx.m.get(c.id) || []).some((g) => g.status === 'active' && g.castle === c.id);
    const stages = fc.length ? mine.filter((c) => c.kind !== 'pass' && hasGen(c)).map((c) => [c, Math.min(...fc.map((x) => grid.dist(x.tile, c.tile)))]).sort((a, b) => a[1] - b[1]).slice(0, mine.length >= 12 ? 3 : mine.length >= 6 ? 2 : 1).map(([c]) => c) : [];
    if (stages.length) for (const c of mine) {
      if (c.kind === 'pass' || stages.includes(c) || threatNear(s, grid, c) > 0 || (s.convoys || []).some((v) => v.from === c.id)) continue;
      const cap = c.pop * 250;
      if (c.troops < cap * 0.75) continue;
      const keep = Math.max(2500, cap * 0.35, foeCastleNear(s, grid, nid, c, 7 * grid.k) * 0.35, keepOf(c));
      const amt = Math.floor((c.troops - keep) / 1000) * 1000;
      const to = stages.filter((x) => roomOf(x, s) >= 3000 && grid.dist(x.tile, c.tile) <= 22 * grid.k).sort((a, b) => grid.dist(a.tile, c.tile) - grid.dist(b.tile, c.tile))[0];
      if (to && amt >= 2000) sendTroops(s, grid, c.id, to.id, Math.min(amt, Math.floor(roomOf(to, s) / 1000) * 1000));
    }
  }
  // 2.5) 집결: 노리는 나라의 성에 가장 가까운 우리 성(장수 있음)으로, 위협 없는 다른 성의 남는 병력을 보냄
  // 노릴 나라가 없는 전략(확장·내실)도 병력을 흩어 두지 않게: 가장 약한 맞닿은 이웃 쪽으로 모음
  const stageFocus = focus ?? neighbors(s, grid, nid).filter((x) => !pactOf(s, nid, x)).sort((a, b) => powerOf(s, a) - powerOf(s, b))[0] ?? null;
  if (!daily && !scope && stageFocus !== null && stageFocus !== undefined && s.nations[stageFocus]?.alive) {
    const fc = s.castles.filter((x) => x.owner === stageFocus);
    const hasGen = (c) => Object.values(s.generals).some((g) => g.castle === c.id && g.status === 'active');
    const stage = mine.filter(hasGen).map((c) => [c, Math.min(...fc.map((x) => grid.dist(x.tile, c.tile)))]).sort((a, b) => a[1] - b[1])[0]?.[0];
    if (stage && fc.length) for (const c of mine) {
      if (c === stage || threatNear(s, grid, c) > 0 || (s.convoys || []).some((v) => v.from === c.id)) continue;
      const foeNear = s.castles.filter((x) => x.owner !== null && x.owner >= 0 && x.owner !== nid && enemy(s, nid, x.owner) && grid.dist(x.tile, c.tile) <= 8 * grid.k).reduce((a, x) => Math.max(a, x.troops), 0);
      // 병력이 넘치면(물량) 뒤쪽 성에 쌓아 두지 않고 더 멀리서도 앞으로 보냄
      const extra = Math.floor((c.troops - Math.max(4000, c.troops * P.reserve * (1 - 0.5 * agg), foeNear * 0.6, keepOf(c))) / 1000) * 1000;
      if (extra >= 3000 && grid.dist(c.tile, stage.tile) <= (18 + 20 * agg) * grid.k) sendTroops(s, grid, c.id, stage.id, extra);
    }
  }
  // 2.6) 전선 보급: 싸움터에서 먼 뒤쪽 성에 쌓인 병력을 가장 가까운 전선 성(장수 있고 자리 있는 곳)으로 계속 보냄
  //      병력이 늘어나는 건 괜찮음 — 뒤에 쌓아 두지 않고 앞으로 보내, 전선 성이 그걸 들고 나가 계속 싸우게 (한 턴에 12곳까지)
  if (!daily && !scope && mine.length >= 2) {
    const isFront = (c) => threatNear(s, grid, c) > 0 || foeWithin(s, grid, nid, c, 10 * grid.k);
    const hasGen = (c) => (genIdx.m.get(c.id) || []).some((g) => g.status === 'active' && g.castle === c.id);
    const front = mine.filter((c) => c.kind !== 'pass' && isFront(c) && hasGen(c));
    if (front.length) {
      const room = new Map(front.map((f) => [f.id, roomOf(f, s) - (s.convoys || []).filter((v) => v.to === f.id).reduce((a, v) => a + v.troops, 0)]));
      const rear = mine.filter((c) => !isFront(c) && !(s.convoys || []).some((v) => v.from === c.id))
        .map((c) => [c, Math.floor((c.troops - Math.max(3000, c.troops * 0.15, keepOf(c))) / 1000) * 1000]).filter(([, x]) => x >= 3000)
        .sort((a, b) => b[1] - a[1]).slice(0, 12);
      for (const [c, extra] of rear) {
        const to = front.filter((f) => room.get(f.id) >= 3000).sort((a, b) => grid.dist(a.tile, c.tile) - grid.dist(b.tile, c.tile))[0];
        if (!to) break;
        const r = sendTroops(s, grid, c.id, to.id, Math.min(extra, room.get(to.id)));
        if (r.ok) room.set(to.id, room.get(to.id) - Math.min(extra, room.get(to.id)));
      }
    }
  }
  // 3) 출진: 남는 병력이 있는 성에서 노릴 성으로 (전략에 따라 남길 몫·대담함이 다름)
  const maxUnits = Math.max(3, Math.ceil(mine.length * 1.6 * P.units * (1 + agg)));
  for (const c of mine.sort((a, b) => b.troops - a.troops)) {
    if (nUnits() >= maxUnits) break;
    if (!scope && n.ops?.some((o) => o.from === c.id)) continue;
    const foeCastle = foeCastleNear(s, grid, nid, c, 8 * grid.k);
    const reserve = Math.max(2500, c.troops * P.reserve * (smart(s, nid) ? 0.45 : 0.8) * (1 - 0.5 * agg), foeCastle * 0.3 * (1 - 0.5 * agg), keepOf(c)) + threatNear(s, grid, c) * 0.7;
    const spare = c.troops - reserve;
    if (spare < 4000) continue;
    const gs = fighters(s, c);
    if (!gs.length) continue;
    // 속공은 장수를 셋까지 몰아 넣고, 나머지는 둘 (군단은 무력 높은 장수부터)
    if (scope) gs.sort((a, b) => b.war - a.war);
    const gids = gs.slice(0, Math.min(n.strat === 'blitz' || smart(s, nid) ? 3 : 2, gs.length)).map((g) => g.id);
    const troops = Math.min(commandCap(s, gids), spare);
    const t = scope || !tip(s, nid, 'odds') ? tgt(c.tile, troops * grip(gensOf(s, gids))) : rankTargets(s, grid, nid, c.tile, troops * grip(gensOf(s, gids)), P, focus, wars, lost, agg, tip(s, nid, 'ease') ? 0.7 : 1).find((x) => worth(party(s, grid, { ...wouldBe(s, c, gids, troops), id: -1 }, x), x));
    if (!t) continue;
    // 성벽이 두꺼운 성을 칠 때는 금이 넉넉하면 공성병기를 끌고 감 (속공은 더 쉽게)
    const r = sortie(s, grid, c.id, gids, troops); // 공성병기는 끌고 가지 않고 성 앞에서 만듦 (느려지지 않게)
    if (r.ok) order(s, grid, mark(r.unit), 'castle', t.id);
  }
  // 3.5) 합동 공격: 성 하나의 병력으론 모자라도, 가까운 여러 성의 남는 병력을 합쳐 넉넉하면 같은 날 함께 출진해 한 성을 침
  //      (수비 3만 성은 부대 하나로는 못 치니, 혼자 기준을 넘어야 출발하던 방식으론 대국끼리 영영 교착됨)
  if (!scope && nUnits() < maxUnits) {
    const held = new Set((n.ops || []).map((o) => o.from)); // 곧 떠날 성은 다른 데 쓰지 않음
    const ready = [];
    for (const c of mine) {
      // 적 부대가 근처에 있어도(국경 성은 늘 그럼) 그 위협만큼 남기고 나머지는 보탬 — 예전엔 위협이 조금만 있어도 빠져 국경 대국끼리 영영 합동 공격을 못 했음 (통일 시험: 3강 교착)
      if (held.has(c.id)) continue;
      const th = threatNear(s, grid, c);
      const gs = fighters(s, c);
      if (!gs.length) continue;
      const foeCastle = foeCastleNear(s, grid, nid, c, 8 * grid.k);
      const spare = Math.floor((c.troops - Math.max(2500, c.troops * P.reserve * 0.8 * (1 - 0.5 * agg), foeCastle * 0.4 * (1 - 0.5 * agg), th * 1.2, keepOf(c))) / 1000) * 1000;
      const gids = gs.slice(0, Math.min(3, gs.length)).map((g) => g.id);
      const troops = Math.min(commandCap(s, gids), spare);
      if (troops >= 5000) ready.push({ c, gids, troops, eff: troops * grip(gensOf(s, gids)) });
    }
    if (ready.length >= 2) {
      const stall = stallOf(s, n), prize = prizeOf(s, nid);
      const need = 1.2 * (1 - stall) * (1 - 0.3 * agg);
      let ops = 1 + Math.round(2 * agg); // 병력이 넘치면 한 턴에 여러 곳을 동시에 침
      // 빈 성(중립)도 합동으로 침 — 수비가 센 빈 성은 작은 나라 부대 하나로는 못 넘어 지역사에서 빈 성이 수백 턴 남았음
      const cands = s.castles.filter((x) => x.kind !== 'pass' && (x.owner === null || (x.owner >= 0 && x.owner !== nid && enemy(s, nid, x.owner))) && frontier(s, grid, nid, x) <= 12 * grid.k)
        .filter((x) => x.id === prize || (!spared(s, nid, x.owner) && !bossGoal(s, nid, x.id) && (wars.size < 3 || wars.has(x.owner) || x.owner === focus)))
        .sort((a, b) => (b.id === prize) - (a.id === prize) || (b.owner === focus) - (a.owner === focus) || a.troops - b.troops);
      for (const x of cands.slice(0, 4 + Math.round(4 * agg))) {
        if (ops <= 0 || ready.length < 2) break;
        const guard = ((x.troops * firm(s, x)) / ringCut(s, grid, x) + (x.owner === null ? 0 : s.units.filter((u) => u.nation === x.owner && grid.dist(u.tile, x.tile) <= 3 * grid.k).reduce((a, u) => a + u.troops, 0))) * (x.dur > x.maxDur * 0.3 ? 1.5 : 1);
        // 가까운 성 넷까지 힘을 모음 (셋으론 장수 많은 대국 거점 성을 못 넘었음)
        const near = ready.filter((r) => grid.dist(r.c.tile, x.tile) <= (14 + 4 * agg) * grid.k).sort((a, b) => grid.dist(a.c.tile, x.tile) - grid.dist(b.c.tile, x.tile)).slice(0, 4 + Math.round(2 * agg));
        const ours = s.units.filter((u) => u.nation === nid && u.order?.kind === 'castle' && u.order.id === x.id).reduce((a, u) => a + u.troops, 0);
        if (near.length < 2) continue;
        if (!tip(s, nid, 'joint') ? near.reduce((a, r) => a + r.eff, 0) + ours < guard * need * (x.id === prize ? 0.85 : 1) : !worth([...near.map((r) => ({ ...wouldBe(s, r.c, r.gids, r.troops), id: -1 - r.c.id, from: 0 })), ...s.units.filter((u) => u.nation === nid && !u.routed && u.order?.kind === 'castle' && u.order.id === x.id).map((u) => ({ ...u, from: 0 }))], x, 1.1)) continue;
        const dOf = (r) => grid.dist(r.c.tile, x.tile), far = Math.max(...near.map(dOf));
        for (const r of near) {
          const wait = smart(s, nid) ? Math.min(12, Math.floor(((far - dOf(r)) / grid.k) * 1.3)) : 0;
          if (wait < 2) continue;
          (n.ops = n.ops || []).push({ at: absDay(s) + wait, from: r.c.id, gids: r.gids, troops: r.troops, to: x.id });
          ready.splice(ready.indexOf(r), 1);
        }
        for (const r of near.filter((r) => ready.includes(r))) { const o = sortie(s, grid, r.c.id, r.gids, r.troops); if (o.ok) order(s, grid, mark(o.unit), 'castle', x.id); ready.splice(ready.indexOf(r), 1); }
        ops--;
      }
    }
  }
  // 3.6) 갉아먹기: 노리는 나라보다 1.8배 넘게 세면, 한 번에 못 빼앗더라도 그 나라 국경 성 두 곳을 동시에 포위해 수비병을 깎음
  //      (병력을 쌓아 두기만 하지 않고 압박 — 공성병기는 성 앞에서 만들고, 병력이 30% 아래로 떨어지면 돌아옴)
  //      병력이 넘치면(물량) 힘이 비슷해도 하고, 동시에 더 많은 곳을 갉아먹음
  if (!scope && focus !== null && focus !== undefined && s.nations[focus]?.alive && powerOf(s, nid) >= powerOf(s, focus) * (1.8 - 0.8 * agg) && nUnits() < maxUnits * 1.5) {
    const targets = s.castles.filter((x) => x.owner === focus && !bossGoal(s, nid, x.id) && frontier(s, grid, nid, x) <= 12 * grid.k && !s.units.some((u) => u.nation === nid && u.order?.kind === 'castle' && u.order.id === x.id)).sort((a, b) => a.troops - b.troops).slice(0, 2 + Math.round(2 * agg));
    for (const x of targets) {
      const from = mine.filter((c) => threatNear(s, grid, c) === 0 && fighters(s, c).length && grid.dist(c.tile, x.tile) <= 12 * grid.k).sort((a, b) => b.troops - a.troops)[0];
      if (!from) continue;
      const gids = fighters(s, from).slice(0, 2).map((g) => g.id);
      const amt = Math.floor(Math.min(commandCap(s, gids), from.troops - Math.max(3000, from.troops * 0.3, keepOf(from))) / 1000) * 1000;
      if (amt < Math.max(6000, x.troops * 0.8)) continue;
      const r = sortie(s, grid, from.id, gids, amt);
      if (r.ok) { r.unit.harass = true; order(s, grid, mark(r.unit), 'castle', x.id); }
    }
  }
  if (daily) return;
  // 3.7) 바다 건너 원정: 다른 땅덩이(대륙·섬)에 빈 성이나 약한 나라 성이 있으면 항구에서 배를 띄워 침 (예전엔 바다 건너는 아무도 안 가서 세계판은 아메리카가 끝까지 남아 통일이 안 됐음)
  if (!scope) overseas(s, grid, nid, n, mine, mark);
  // 4) 시장: 병량이 3년 치 넘게 쌓이고 금이 모자라면 팔고, 금이 넘치는데 병량이 모자라면 삼
  if (!scope) {
    const use = Math.max(1000, foodUse(s, nid));
    const toHarvest = (((HARVEST_MONTH * 3 - (s.turn - 1)) % 36) + 36) % 36 || 36; // 다음 가을 수확까지 남은 턴
    if (n.food > use * 108 && n.gold < 60000) trade(s, nid, 'sell', Math.round((n.food - use * 72) / 1000) * 1000);
    else if (n.food < use * (toHarvest + 3) && n.gold > 30000) trade(s, nid, 'buy', Math.round(Math.min((n.gold - 20000) / 2, ((use * (toHarvest + 6) - n.food) / 1.5)) / 1000) * 1000); // 수확까지 모자라면 금으로 사 둠
  }
  // 5) 시설 먼저(시장·성벽), 남는 금은 팍팍 징병: 녹봉 몇 턴 치만 남기고 장수 있는 성(위협받는 곳 먼저)에 뽑아 둠 — 출진 비용이 없으니 쌓아 둘 까닭이 없음
  //    인구가 너무 줄어든 성(20 아래)은 위협받을 때만 뽑음 (인구가 곧 자원병·금 수입)
  const gensN = Object.values(s.generals).filter((g) => g.nation === nid && g.status === 'active').length;
  // 요령: 성을 치러 가는 부대 수만큼 공성병기 값을 남겨 둠 (성벽이 있으면 수비병 피해가 1/5 — 병사 5백 명 값보다 훨씬 이득)
  const engines = !scope && smart(s, nid) ? s.units.filter((u) => u.nation === nid && !u.siege && !u.transfer && u.troops >= 4000 && u.order?.kind === 'castle' && enemy(s, nid, s.castles[u.order.id].owner)).length : 0;
  const floor = scope ? 200000 : Math.max(8000, gensN * 600) + engines * SIEGE_COST;
  // 남는 금의 몫: 싸우는 중이면 85%, 아니면 65%를 징병에, 나머지로 시장·성벽
  const share = wars.size || mine.some((c) => threatNear(s, grid, c) > 0) ? 0.85 : n.strat === 'build' ? 0.45 : 0.65;
  // 징병은 다음 수확까지(+4턴) 먹일 병량이 있을 때만 — 뽑은 병사도 먹어야 함
  const toH = (((HARVEST_MONTH * 3 - (s.turn - 1)) % 36) + 36) % 36 || 36;
  if (n.gold > floor && n.food > foodUse(s, nid) * (toH + 4) * 1.15) {
    const budget = (n.gold - floor) * (scope ? 1 : share);
    const hub = mine.filter((c) => c.kind !== 'pass' && Object.values(s.generals).some((g) => g.castle === c.id && g.status === 'active') && (c.pop >= 20 || threatNear(s, grid, c) > 0)).sort((a, b) => threatNear(s, grid, b) - threatNear(s, grid, a));
    const k = Math.max(1, Math.min(6, hub.length));
    for (const c of hub.slice(0, 6)) { const per = Math.floor(budget / draftCost(c, s) / k / 100) * 100; const m = Math.min(draftMax14(s, c), per, Math.max(0, Math.floor((c.pop - (c.pop0 || c.pop) * (threatNear(s, grid, c) > 0 ? 0.2 : 0.4)) * 1000 / 100) * 100)); if (m >= 500) draft14(s, c.id, m); } // 위협받는 성은 인구 20%까지, 아니면 40%까지만
    // 그래도 금이 넉넉하면(예비의 3배 넘게) 장수 없는 후방 성에서도 뽑아 둠 — 쌓아 두지 않고 병사로 바꿈 (병력 받기로 앞으로 보냄)
    if (n.gold > floor * 3) { const rest = mine.filter((c) => c.kind !== 'pass' && !hub.slice(0, 6).includes(c) && draftMax14(s, c) >= 1000 && c.pop > (c.pop0 || c.pop) * 0.6).sort((a, b) => b.pop - a.pop); for (const c of rest) { if (n.gold < floor * 2) break; draft14(s, c.id, Math.min(draftMax14(s, c), Math.floor((c.pop - (c.pop0 || c.pop) * 0.6) * 1000 / 1000) * 1000, Math.floor((n.gold - floor * 2) / draftCost(c, s) / 1000) * 1000)); } }
  }
  if (!scope && !daily) aiBuild(s, grid, nid, (c) => threatNear(s, grid, c), floor, 2);
  // 수송: 장수 없는 후방 성의 남는 병력을 가까운 장수 있는 성으로 보냄 (12칸 이내)
  // 포위된 성(적 부대가 바로 옆)에는 순간 이동으로 병력을 넣지 않음 — 원군은 부대·수송으로만
  const hubs = mine.filter((c) => Object.values(s.generals).some((g) => g.castle === c.id && g.status === 'active') && !besieged(s, grid, c));
  for (const c of mine) {
    if (hubs.includes(c) || threatNear(s, grid, c) > 0) continue;
    const extra = c.troops - Math.max(1500, keepOf(c)); // 장수가 모두 싸우러 나간 도읍도 비우지 않음
    if (extra < 1000) continue;
    const to = hubs.map((h) => [h, grid.dist(h.tile, c.tile)]).filter(([, d]) => d <= 12 * grid.k).sort((a, b) => a[1] - b[1])[0];
    if (!to) continue;
    const mv = Math.min(extra, roomOf(to[0], s));
    if (mv < 1000) continue;
    c.troops -= mv;
    to[0].troops += Math.round(mv * 0.95);
  }
  // 시설·외교 (군단이 아닐 때만)
  if (!scope) {
    const threat = (c) => threatNear(s, grid, c);
    aiPolicy(s, nid, mine.some((c) => threat(c) > 0), n.food < foodUse(s, nid) * 12);
    strategyDiplomacy(s, grid, nid, rng);
  }
  // 6) 장수 재배치: 장수 없는 성에 남는 장수를 보냄 (입성 명령 대신 즉시 이동: 같은 나라 성끼리)
  // 장수도 플레이어처럼 걸어서 감 (병력 1천을 데리고) — 턴마다 2명까지, 국경 성부터
  // 성별 장수 목록을 한 번만 만듦 (예전엔 빈 성마다·성마다 장수 전체를 다시 훑어, 성 250개 대국은 한 턴에 12초 걸렸음)
  let byCastle = null;
  const index = () => { byCastle = new Map(); for (const g of Object.values(s.generals)) if (g.status === 'active' && g.castle !== null && g.castle !== undefined) { if (!byCastle.has(g.castle)) byCastle.set(g.castle, []); byCastle.get(g.castle).push(g); } };
  index();
  const gsAt = (c) => byCastle.get(c.id) || [];
  const goingTo = new Set(s.units.filter((u) => u.nation === nid && u.order?.kind === 'castle').map((u) => u.order.id));
  const empty = mine.filter((c) => c.kind !== 'pass' && !gsAt(c).length && !goingTo.has(c.id)).sort((a, b) => !!b.capital - !!a.capital || threatNear(s, grid, b) - threatNear(s, grid, a)); // 장수 없는 도읍부터
  let sent = 0;
  for (const c of empty) {
    if (sent >= 2) break;
    const donor = mine.filter((d) => gsAt(d).length >= (c.capital ? 1 : 3) && d.troops > (c.capital ? 2000 : 4000)).sort((a, b) => grid.dist(a.tile, c.tile) - grid.dist(b.tile, c.tile))[0];
    if (!donor) break;
    const g = gsAt(donor).slice().sort((a, b) => a.lead - b.lead)[0];
    if (summonGeneral(s, grid, g.id, c.id, 1000).ok) { sent++; index(); }
  }
}

// 도읍을 구하러 돌아감: 가까운 부대부터 (제 싸움이 끝나 가는 부대는 두고 감)
const SAVE_IN = 8, SAVE_OUT = 18;
export function saveSeat(s, grid, nid, ownCs, units) {
  const seat = ownCs.find((c) => c.capital); if (!seat || ownCs.length < 2 && !units.length) return; const k = grid.k || 1;
  const foes = s.units.filter((u) => enemy(s, nid, u.nation) && !u.routed && !u.dead && u.order?.kind === 'castle' && u.order.id === seat.id && grid.dist(u.tile, seat.tile) <= SAVE_IN * k), sum = foes.reduce((a, u) => a + u.troops, 0);
  if (sum < Math.max(3000, seat.troops * 0.5)) return;
  let have = seat.troops + units.filter((u) => u.order?.kind === 'castle' && u.order.id === seat.id).reduce((a, u) => a + u.troops, 0); const back = [];
  for (const [d, u] of units.filter((u) => !u.routed && !u.dead && !u.transfer && !u.help && !u.vow && !u.expedition && u.troops >= 2000 && !(u.order?.kind === 'castle' && u.order.id === seat.id)).map((u) => [grid.dist(u.tile, seat.tile), u]).sort((a, b) => a[0] - b[0])) {
    if (have >= sum * 1.6 || d > SAVE_OUT * k) break; const c = u.order?.kind === 'castle' ? s.castles[u.order.id] : null;
    if (c && c.owner !== nid && grid.dist(u.tile, c.tile) <= 1 && c.troops < u.troops * 0.3) continue; // 거의 빼앗은 성은 마저 뺏음
    if (!order(s, grid, u, 'castle', seat.id).ok) continue; u.queue = []; have += u.troops; back.push(u);
  }
  if (back.length && !s.spectator && foes.some((u) => u.nation === s.playerId)) log(s, `🛡️ ${s.nations[nid].name}의 ${gensOf(s, back[0].gens)[0]?.name}${back.length > 1 ? ` 등 ${back.length}부대가` : '이(가)'} 도읍 수비를 위해 회군합니다. (${fmtTroops(back.reduce((a, u) => a + u.troops, 0))})`, 'battle', [nid, s.playerId]);
}

// 땅덩이 번호: 땅으로 이어진 칸끼리 같은 번호 (바다 건너인지 가림) — 지도마다 한 번
const compCache = new WeakMap();
function landComp(grid) {
  let comp = compCache.get(grid);
  if (comp) return comp;
  comp = new Int32Array(grid.N).fill(-1);
  let k = 0;
  for (let i = 0; i < grid.N; i++) {
    if (comp[i] >= 0 || !grid.passable(i)) continue;
    const q = [i]; comp[i] = k;
    while (q.length) { const t = q.pop(); for (const x of grid.nb[t]) if (comp[x] < 0 && grid.passable(x)) { comp[x] = k; q.push(x); } }
    k++;
  }
  compCache.set(grid, comp);
  return comp;
}
// 바다 건너 원정: 3턴에 한 번, 도시 4곳 넘는 나라가 항구 여러 곳(최대 4)의 병력을 모아 한 성을 침
//   센 나라(가장 센 나라의 60% 이상)는 우리만큼 센 나라도, 그 밖엔 우리 힘 70% 아래 나라·빈 성만 노림
//   (예전엔 항구 하나·약한 나라만 노려서, 다른 대륙에 큰 나라가 있으면 끝까지 아무도 못 건드려 세계판 3강 교착)
function overseas(s, grid, nid, n, mine, mark) {
  if ((s.turn + nid) % 3 || mine.length < 4) return;
  const going = s.units.filter((u) => u.nation === nid && u.expedition && !u.dead).length;
  const myP = powerOf(s, nid);
  const strong = myP >= Math.max(...s.nations.filter((m) => m.alive && !m.horde && !m.outlaw).map((m) => powerOf(s, m.id))) * 0.6;
  if (going >= (strong ? 8 : 3)) return;
  const comp = landComp(grid);
  const home = new Set(mine.map((c) => comp[c.tile]));
  const ports = mine.filter((c) => c.port && fighters(s, c).length && threatNear(s, grid, c) === 0)
    .map((p) => { const gids = fighters(s, p).slice(0, 3).map((g) => g.id); return { p, gids, spare: Math.floor(Math.min(commandCap(s, gids), p.troops - Math.max(4000, p.troops * 0.35)) / 1000) * 1000 }; })
    .filter((x) => x.spare >= 5000);
  if (!ports.length) return;
  const R = 70 * grid.k, lim = strong ? 1.0 : 0.7;
  const pw = new Map(); const pOf = (x) => { if (!pw.has(x)) pw.set(x, powerOf(s, x)); return pw.get(x); };
  const cands = s.castles.filter((x) => x.kind !== 'pass' && !home.has(comp[x.tile]) && (x.owner === null || (x.owner >= 0 && x.owner !== nid && enemy(s, nid, x.owner) && !s.nations[x.owner]?.outlaw && pOf(x.owner) < myP * lim))
    && !spared(s, nid, x.owner) && !bossGoal(s, nid, x.id) && !s.units.some((u) => u.nation === nid && u.order?.kind === 'castle' && u.order.id === x.id));
  if (!cands.length) return;
  // 가까운 항구 넷까지 모아 수비의 1.5배(성벽)×1.3배를 넘으면 출항
  let best = null;
  for (const x of cands) {
    const near = ports.map((q) => [q, grid.dist(q.p.tile, x.tile)]).filter(([, d]) => d <= R).sort((a, b) => a[1] - b[1]).slice(0, 4);
    if (!near.length) continue;
    const sum = near.reduce((a, [q]) => a + q.spare, 0);
    const guard = (x.troops / ringCut(s, grid, x)) * (x.dur > x.maxDur * 0.3 ? 1.5 : 1) * 1.3;
    if (sum < guard) continue;
    // 꼭 필요한 만큼의 항구만 (가까운 순)
    const use = []; let acc = 0; for (const [q] of near) { if (acc >= guard) break; use.push(q); acc += q.spare; }
    const v = near[0][1] / grid.k + x.troops / 2000 - (x.owner === null ? 4 : 0);
    if (!best || v < best.v) best = { x, use, v };
  }
  if (!best || !findPath(s, grid, best.use[0].p.tile, best.x.tile, nid, true)) return;
  for (const q of best.use) {
    const r = sortie(s, grid, q.p.id, q.gids, q.spare);
    if (!r.ok) continue;
    if (order(s, grid, mark(r.unit), 'castle', best.x.id).ok) r.unit.expedition = true;
    else order(s, grid, r.unit, 'castle', q.p.id); // 길이 없으면 바로 돌아옴
  }
}
// 교착: 도시가 늘지 않은 지 8턴 뒤부터 조금씩 과감해짐 (40턴에 걸쳐 최대 45%) — 예전(12턴 뒤·60턴·35%)엔 대국끼리 수백 턴 교착
const stallOf = (s, n) => Math.max(0, Math.min(0.45, (s.turn - (n.stallSince ?? s.turn) - 8) / 40));
// 노릴 성: 가까우면서(25칸 이내) 수비가 내 병력보다 약한 남의 성
// 전략: 노리는 나라(focus)의 성은 우선, 수성·사방 방어는 노리지 않는 나라는 건드리지 않음,
// 다른 나라와 싸우느라 부대가 밖에 나가 있는 나라는 빈틈으로 봄
// 성 둘레(3칸) 그 성 주인 부대 병력: 하루 안에서 부대가 늘지 않으면 같은 답이라 기억해 둠
// (예전엔 노릴 성을 고를 때마다 성마다 모든 부대를 훑어, 성 수백 개짜리 대국은 한 턴에 10초 넘게 걸렸음)
let guardMemo = null;
function unitGuard(s, grid, c) {
  const k = `${s.turn}:${s.day}:${s.units.length}`;
  if (!guardMemo || guardMemo.s !== s || guardMemo.k !== k) guardMemo = { s, k, m: new Map() };
  let v = guardMemo.m.get(c.id);
  if (v === undefined) { v = 0; for (const u of s.units) if (u.nation === c.owner && grid.dist(u.tile, c.tile) <= 3 * grid.k) v += u.troops; guardMemo.m.set(c.id, v); }
  return v;
}
const pickTarget = (...a) => rankTargets(...a)[0] ?? null;
function rankTargets(s, grid, nid, from, troops, P = STRATS.expand, focus = null, wars = null, only = null, agg = 0, ease = 1) {
  const n = s.nations[nid], prize = prizeOf(s, nid); // prize: 옥새가 있는 성은 누구든 먼저 노림
  const L = [], near3 = new Set(), foe3 = new Set(); if (tip(s, nid, 'ring')) for (const c of s.castles) if (c.capital && c.owner !== null && c.owner >= 0) (c.owner === nid ? ringIds(s, grid, c) : ringHeld(s, grid, c)).forEach((id) => (c.owner === nid ? near3 : foe3).add(id));
  const busy = new Map(); // 나라 → 밖에 나가 있는 병력
  const oursM = new Map(); // 성 → 그 성으로 가는 우리 부대 병력
  for (const u of s.units) {
    busy.set(u.nation, (busy.get(u.nation) || 0) + u.troops);
    if (u.nation === nid && u.order?.kind === 'castle') oursM.set(u.order.id, (oursM.get(u.order.id) || 0) + u.troops);
  }
  const pw = new Map(); const powerC = (x) => { let v = pw.get(x); if (v === undefined) { v = powerOf(s, x); for (const g of x === nid ? [] : guardsOf(s, x)) v += powerOf(s, g) * 0.6; /* 공동 방어: 함께 달려올 세력까지 셈 */ pw.set(x, v); } return v; };
  for (const c of s.castles) {
    if (!enemy(s, nid, c.owner)) continue;
    if (only && !only.has(c.id)) continue; // 군단은 맡은 성 되찾기만
    if (bossGoal(s, nid, c.id)) continue;
    // 처음 석 달(9턴)은 플레이어 도시를 먼저 노리지 않음 (작은 나라도 숨 돌릴 틈)
    const hot = c.id === prize;
    if (!hot && spared(s, nid, c.owner)) continue;
    const neutral = c.owner === null || c.owner === -1;
    if (!hot && !neutral && focus !== null && focus !== undefined && c.owner !== focus && (n.strat === 'hold' || n.strat === 'center')) continue;
    if (!hot && !neutral && smart(s, nid) && focus !== null && focus !== undefined && c.owner !== focus && !(wars && wars.has(c.owner)) && s.nations[focus]?.alive) continue; // 요령: 새 전선을 열지 않고 한 나라에 집중
    // 이미 두 나라와 싸우는 중이면 새 나라에는 싸움을 걸지 않음 (빈 땅·싸우던 상대만)
    if (!hot && !neutral && wars && wars.size >= 3 && !wars.has(c.owner) && c.owner !== focus) continue;
    const d = grid.dist(c.tile, from);
    if (d > (hot ? 28 : 20) * grid.k) continue;
    if (!hot && !neutral && frontier(s, grid, nid, c) === Infinity) continue; // 남의 나라 땅 너머 성은 노리지 않음
    const guard = (c.troops * firm(s, c)) / ringCut(s, grid, c) + unitGuard(s, grid, c);
    // 이미 그 성으로 가는 우리 부대와 힘을 합침
    const ours = oursM.get(c.id) || 0;
    const stall = stallOf(s, n); // 교착이 길수록 과감해짐
    const need = (hot ? 0.8 : n.strat === 'blitz' ? 0.85 : n.strat === 'expand' || n.strat === 'ride' || n.strat === 'coalition' ? 0.95 : 1.05) * (1 - stall) * (1 - 0.3 * agg); // 적당히 이길 만하면 친다 (병력이 넘치면 더 과감)
    if (guard * (c.dur > c.maxDur * 0.3 ? 1.5 : 1) * need * ease > (troops + ours) * P.bold) continue; // 수비보다 넉넉히 모였을 때만
    // 약한 나라는 센 나라를 함부로 건드리지 않음: 우리보다 1.5배 넘게 센 나라는 그 나라 병력이 딴 데 나가 싸우는 틈(30% 넘게 밖에)일 때만
    if (!hot && !neutral && powerC(c.owner) > powerC(nid) * 1.5 && (busy.get(c.owner) || 0) < powerC(c.owner) * 0.3 && c.owner !== focus) continue;
    let v = d * 1.5 / grid.k + guard / 2000 + (neutral ? -6 : 0); // 빈 땅(중립 성)을 먼저
    if (!neutral && c.owner === focus) v -= 8;
    if (hot) v -= 14;
    if (c.kind === 'pass') v += 3; // 관문은 성보다 덜 중요
    if (near3.has(c.id)) v -= 5; else if (foe3.has(c.id)) v -= 2; // 우리 도읍의 수호성 자리를 먼저 · 그다음은 적 도읍의 수호성
    if (!neutral && (busy.get(c.owner) || 0) > powerC(c.owner) * 0.4) v -= 3;
    L.push([v, c]);
  }
  return L.sort((a, b) => a[0] - b[0]).slice(0, 4).map(([, c]) => c);
}

export { gensOf };

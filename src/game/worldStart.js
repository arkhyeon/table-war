// ───────── 세계 정복: 세계 지도에서 성 하나를 골라, 내 장수단만으로 온 세계를 하나로 ─────────
// 난세 도전의 천하통일 판(hex14rogue.js)을 세계 지도로 옮긴 것 → s.rogue.world = true. 순 제한은 없고, 나라가 많고 빈 땅이 거의 없음
// 1) worldGame: 판을 차리고 성을 고르는 화면으로 (s.picking = { lv, fog }) → 2) settleAt: 고른 성을 내 도읍으로 바꾸고 시작
import { generateWorld } from './mapgen.js';
import { getScenario } from './scenarios.js';
import { createGame, colorFor } from './setup.js';
import { createHex14, fixCapitals, nearestCastle, log } from './hex14.js';
import { FOOD_PER, addRel, powerOf } from './hex14gov.js';
import { setupRogue } from './hex14rogue.js';
import { scouted } from './rogueStart.js';
import { placeSites } from './hex14sites.js';
import { makeRng } from './rng.js';
import { DIFFICULTY } from './rules.js';

// 시대: [이름, 그때의 이름난 나라들]
export const WORLD_ERAS = {
  world1200: ['1200년', '몽골·금·남송·고려·키예프 루스·아이유브'],
  'threekingdoms200@world': ['200년', '조조·원소·손권에 로마·쿠샨까지'],
  world_bc220: ['기원전 220년', '진·흉노·로마·카르타고·마우리아'],
  world1000: ['1000년', '고려·송·요·비잔틴·가즈니·촐라'],
  world1500: ['1500년', '조선·명·오스만·아즈텍·잉카'],
  world1800: ['1800년', '청·프랑스·영국·러시아·미국'],
};
// 난이도: 이름은 rules.js의 DIFFICULTY(컴퓨터 나라의 수입·병력)와 같음. lv는 고비의 세기·이웃의 경계심·점수·상자 (hex14rogue.js), troops는 내 첫 병력, big은 클수록 빈 성이 큰 나라에 몰림 (많아야 most곳)
export const WORLD_DIFF = {
  easy: { name: '쉬움', lv: 2, troops: 40000, big: 1, most: 9, desc: '나라들이 고만고만하고 서툴러요. 18순 동안 우리를 먼저 치지 않아요' },
  normal: { name: '보통', lv: 4, troops: 30000, big: 1.7, most: 14, desc: '큰 나라가 성을 많이 쥐고 있고, 부대를 합쳐 영리하게 싸워요' },
  hard: { name: '어려움', lv: 7, troops: 25000, big: 2.2, most: 20, desc: '강대국이 저마다 넓은 땅을 차지했고 수입·병력도 20% 많아요. 커지는 우리를 앞다투어 노려요' },
};

// 외딴 땅: 그 시대 판에 나라가 없는 곳이면 그 땅 사람들의 나라를 세움. [이름, 서, 남, 동, 북, 이름 명단]
const LANDS = [
  ['알래스카', -180, 52, -128, 72, 'americas'], ['허드슨', -128, 50, -62, 72, 'americas'], ['오대호', -95, 38, -60, 50, 'americas'], ['대평원', -118, 28, -95, 50, 'americas'], ['캘리포니아', -128, 22, -112, 50, 'americas'],
  ['카리브', -88, 8, -58, 27, 'americas'], ['아마존', -75, -14, -48, 8, 'americas'], ['브라질', -50, -30, -33, 2, 'americas'], ['팜파스', -66, -42, -48, -18, 'americas'], ['파타고니아', -78, -56, -62, -34, 'americas'],
  ['시베리아', 75, 54, 112, 76, 'steppe'], ['야쿠티아', 112, 54, 148, 76, 'steppe'], ['캄차카', 148, 50, 192, 72, 'steppe'], ['우랄', 50, 54, 75, 72, 'steppe'], ['아무르', 120, 44, 148, 56, 'jurchen'],
  ['필리핀', 116, 4, 128, 20, 'southeast_asian'], ['보르네오', 108, -4, 119, 7, 'southeast_asian'], ['향료 제도', 117, -11, 131, 4, 'southeast_asian'], ['파푸아', 130, -11, 156, 0, 'southeast_asian'],
  ['오스트레일리아', 112, -44, 154, -10, 'southeast_asian'], ['뉴질랜드', 165, -48, 180, -33, 'southeast_asian'],
  ['콩고', 10, -8, 31, 7, 'west_african'], ['앙골라', 10, -20, 25, -5, 'west_african'], ['남아프리카', 14, -36, 34, -19, 'east_african'], ['마다가스카르', 43, -26, 51, -11, 'east_african'], ['소말리아', 40, -3, 52, 13, 'east_african'],
  ['사하라', -18, 15, 16, 31, 'north_african'], ['기니', -18, 3, 12, 14, 'west_african'], ['티베트', 78, 27, 100, 37, 'tibet'],
];
const FULL = 0.9; // 빈 성을 나눠 준 뒤 주인 있는 성의 몫 (나머지는 드문드문 남는 빈 성)

// 빈 땅 채우기 (createHex14가 성을 다 세운 뒤, 장수를 나누기 전에 부름)
const fill = (seed, { big, most }, tr = 1) => ({ base, castles, owner, shape, grid, world }) => {
  const rng = makeRng(`fill:${seed}`), K = grid.k || 1, cities = castles.filter((c) => c.kind !== 'pass'), D = (a, b) => grid.dist(a.tile, b.tile), open = () => cities.filter((c) => c.owner === null);
  const held = new Map(); for (const c of cities) if (c.owner !== null) { if (!held.has(c.owner)) held.set(c.owner, []); held.get(c.owner).push(c); }
  const give = (c, id) => { c.owner = id; c.bandit = null; c.troops = Math.round(((5000 + c.pop * 90 + rng() * 4000) * tr) / 100) * 100; if (!held.has(id)) held.set(id, []); held.get(id).push(c); };
  const ll = (c) => { const [x, y] = grid.center(c.tile), q = world.geo.toLL(x, y); return [((((q[0] + 180) % 360) + 360) % 360) - 180, q[1]]; };
  // 외딴 땅의 나라들: 가까이에 아무 나라도 없는 빈 성이 둘 넘게 모인 곳
  for (const [name, w, s0, e, n, pool] of LANDS) {
    const all = cities.filter((c) => c.owner !== null), L = open().filter((c) => { const [x, y] = ll(c); return (e > 180 ? x >= w || x <= e - 360 : x >= w && x <= e) && y >= s0 && y <= n && all.every((o) => D(c, o) > 7 * K); }); if (L.length < 2) continue;
    const seat = L.map((c) => [L.reduce((a, o) => a + D(c, o), 0) - c.pop * K, c]).sort((a, b) => a[0] - b[0])[0][1], id = base.nations.length, gid = `ruler_${id}`;
    base.nations.push({ id, name, color: colorFor(id), alive: true, isPlayer: false, gold: base.nations[0].gold, horde: false, pools: [pool], ruler: gid });
    base.generals[gid] = { id: gid, name: `${name} 대족장`, pool, nation: id, region: seat.region, status: 'active', war: 66 + Math.floor(rng() * 20), lead: 66 + Math.floor(rng() * 20), intel: 55 + Math.floor(rng() * 22), pol: 55 + Math.floor(rng() * 22), traits: [] };
    for (const c of L.sort((a, b) => D(a, seat) - D(b, seat)).slice(0, 3)) give(c, id); seat.capital = true;
  }
  // 남은 빈 성: 처음 크기에 견줘 가장 적게 자란 나라부터, 제 성에서 가장 가까운 빈 성을 하나씩. big이 클수록 큰 나라가 더 가져감
  const w0 = new Map([...held].map(([id, L]) => [id, L.length ** big + 1])), want = Math.round(cities.length * FULL), stuck = new Set();
  for (let have = cities.length - open().length; have < want;) {
    const id = [...held.keys()].filter((q) => !stuck.has(q) && held.get(q).length < most).sort((a, b) => held.get(a).length / w0.get(a) - held.get(b).length / w0.get(b) || a - b)[0]; if (id === undefined) break;
    let best = null, d = 15 * K; for (const c of open()) for (const o of held.get(id)) { const v = D(c, o); if (v < d) { d = v; best = c; } }
    if (best) { give(best, id); have++; } else stuck.add(id);
  }
  // 땅과 관문: 새로 나눠 가진 성 둘레가 그 나라 땅이 됨
  for (const c of castles) if (c.kind === 'pass' && c.owner === null) { const o = cities.filter((x) => x.owner !== null).sort((a, b) => D(a, c) - D(b, c))[0]; if (o && D(o, c) <= 8 * K) { c.owner = o.owner; c.troops = Math.max(c.troops, 3000); } }
  for (let i = 0; i < grid.N; i++) if (owner[i] < 0 && shape[i] >= 0) { const c = castles[shape[i]]; if (c.owner !== null && grid.dist(i, c.tile) <= 8 * K) owner[i] = c.owner; }
};

const optsOf = (diff) => ({ detail: 'coarse', difficulty: diff, revealMap: true, revealTroops: true, rememberExplored: true, histStats: true, spectator: true });
// 성을 고르기 전의 판: 내 나라는 맨 끝에 자리만 있고 성이 없음
export function worldGame({ id = 'world1200', seed, diff = 'normal', fog = true, name = '나의 나라' }) {
  const scn = getScenario(id), opts = optsOf(diff), world = generateWorld(scn, seed, opts.detail), s = createHex14(world, createGame(world, scn, seed, 0, opts), fill(seed, WORLD_DIFF[diff] || WORLD_DIFF.normal, DIFFICULTY[diff]?.troops)), pid = s.nations.length;
  s.nations.push({ id: pid, name, color: '#f2c230', alive: false, isPlayer: false, gold: 0, food: 0, horde: false, pools: [] });
  s.playerId = pid; s.spectator = true; s.picking = { diff, fog };
  return { world, scn, s };
}

// 그 성에서 시작하면 얼마나 힘들까: 둘레 나라들의 힘을 가까운 만큼 더함. 온 지도의 성들과 견줘 0(쉬움)~3(아주 어려움)
const around = (s, grid, c) => { const R = 12 * (grid.k || 1), m = new Map(); for (const q of s.castles) if (q !== c && q.owner !== null) { const d = grid.dist(q.tile, c.tile); if (d <= R) m.set(q.owner, Math.min(m.get(q.owner) ?? 1e9, d)); } return [...m].map(([id, d]) => ({ id, d, pow: powerOf(s, id) })).sort((a, b) => a.d - b.d); };
export const HARDNESS = [['쉬움', '#5fae5b'], ['보통', '#d9b34a'], ['어려움', '#e08a3c'], ['아주 어려움', '#d9543f']];
export function seatInfo(s, grid) {
  const R = 12 * (grid.k || 1), all = new Map();
  for (const c of s.castles) if (c.kind !== 'pass') { const L = around(s, grid, c); all.set(c.id, { foes: L, heat: L.reduce((a, x) => a + x.pow * (1.15 - x.d / R), 0) / (0.6 + c.pop / 120) }); }
  const V = [...all.values()].map((x) => x.heat).sort((a, b) => a - b), at = (k) => V[Math.floor(V.length * k)];
  for (const x of all.values()) x.hard = x.heat < at(0.3) ? 0 : x.heat < at(0.65) ? 1 : x.heat < at(0.88) ? 2 : 3;
  return all;
}

// 고른 성이 내 도읍이 됨. band: 내 장수단, pool: 풀린 카드
export function settleAt(s, grid, cid, { band, pool, geo }) {
  const c = s.castles[cid], pid = s.playerId, me = s.nations[pid], old = c?.owner, P = s.picking; if (!P || !c || c.kind === 'pass') return { ok: false, msg: '관문에서는 시작할 수 없어요.' };
  const seat = seatInfo(s, grid).get(cid)?.hard, V = WORLD_DIFF[P.diff] || WORLD_DIFF.normal, K = grid.k || 1, was = old === null ? null : s.nations[old];
  for (let t = 0; t < s.owner.length; t++) if (s.district[t] === cid && (s.owner[t] >= 0 ? s.owner[t] === old : grid.passable(t) && grid.dist(t, c.tile) <= 8 * K)) s.owner[t] = pid;
  s.owner[c.tile] = pid; c.owner = pid; c.capital = true; c.bandit = null; c.pop = Math.max(c.pop, 60); c.dur = c.maxDur; c.troops = V.troops;
  Object.assign(c, { pop0: c.pop, devMax: Math.round(c.pop * 10), farm: Math.max(c.farm || 0, c.pop * 5), trade: Math.max(c.trade || 0, c.pop * 5) });
  // 그 성에 있던 장수는 제 나라의 가까운 성으로. 성을 모두 잃은 나라는 사라지고 그 장수들은 이 고을의 인재로 남음
  const next = was && nearestCastle(s, grid, c.tile, old);
  for (const g of Object.values(s.generals)) if (was && g.nation === old && g.status === 'active' && (!next || g.castle === cid)) { if (next) g.castle = next.id; else Object.assign(g, g.ruler ? { status: 'gone', nation: null, castle: null } : { status: 'free', nation: null, castle: cid }); }
  if (was && !next) was.alive = false; else if (was) addRel(s, pid, old, -25);
  Object.assign(me, { alive: true, isPlayer: true, color: tint(s, grid, c), gold: 60000, food: Math.round(V.troops * FOOD_PER * 40 + 40000), pools: [...new Set([...(was?.pools || []), ...around(s, grid, c).flatMap((x) => s.nations[x.id].pools || [])])].slice(0, 3) });
  // 업적용: 섬에서 시작했는지
  const seen = new Set([c.tile]), q = [c.tile]; let land = 0; for (let i = 0; i < grid.N; i++) if (grid.passable(i)) land++; for (let i = 0; i < q.length; i++) for (const j of grid.nb[q[i]]) if (!seen.has(j) && grid.passable(j)) { seen.add(j); q.push(j); }
  s.start = { startRank: s.nations.filter((n) => n.alive).length - 1, startCount: s.nations.filter((n) => n.alive).length, startIsland: seen.size < land * 0.15, seat }; s.playerStart = 1;
  delete s.picking; delete s.spectator; s.opts = { ...s.opts, spectator: undefined, revealMap: !P.fog, revealTroops: !P.fog };
  fixCapitals(s, true); setupRogue(s, { lv: V.lv, pool, band, grid, world: true }); placeSites(s, grid, { geo, year: getScenario(s.scenarioId)?.startYear ?? 1200 }); if (P.fog) scouted(s, grid);
  log(s, `🌍 ${c.name}에서 세계 정복을 시작합니다.${was ? (next ? ` ${was.name}이(가) 성을 빼앗기고 이를 갈고 있습니다.` : ` 이 땅에 있던 ${was.name}은(는) 무너지고 장수들은 재야로 흩어졌습니다.`) : ''}`, 'info', [pid]);
  return { ok: true, msg: '' };
}
// 내 나라 색: 둘레 나라들과 가장 헷갈리지 않는 것
const MINE = ['#f2c230', '#e23b3b', '#2f7fe0', '#19a974', '#b04ad8', '#f07f1b'];
const rgbOf = (c) => { if (c[0] === '#') return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); const [h, S, l] = c.match(/[\d.]+/g).map(Number), f = (n) => { const k = (n + h / 30) % 12, a = (S / 100) * Math.min(l / 100, 1 - l / 100); return 255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };
const tint = (s, grid, c) => { const near = around(s, grid, c).slice(0, 7).map((x) => rgbOf(s.nations[x.id].color)); return MINE.map((m) => { const a = rgbOf(m); return [Math.min(999, ...near.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]))), m]; }).sort((x, y) => y[0] - x[0])[0][1]; };

// ───────── 육각 전장 모드: 육각형 칸 위에서 부대가 움직이며 땅을 칠하고, 성을 빼앗는 전쟁 ─────────
// 지도는 기존 세계(world)의 촘촘한 격자를 굵은 육각 칸으로 다시 뽑아 씀 (칸 = 약 2.5천 개)
// 한 턴 = 10일. 모든 부대가 하루씩 동시에 움직이고(통제 구역·칠하기), 붙어 있으면 싸우고(협공), 성을 공격함
import { guardTurn, lordTurn } from './hex14guard.js';
import { leagueTurn } from './hex14league.js';
import { SQRT3, cellCenter, pixelToCell, hexDistance, neighborIndex, neighborIndexWrap, hexDistanceWrap } from './hex.js';
import { T, DIFFICULTY } from './rules.js';
import { makeRng } from './rng.js';
import { fmtTroops, fmtGold } from './format.js';
import { fixJosa } from './josa.js';
import { getScenario } from './scenarios.js';
import { settle } from './cityplace.js';
import { MAP_DETAIL } from './mapgen.js';
import { PLACES, TOWNS, placeExists, placeName } from './places.js';
import { tkCities, tkPlaces } from './tkcities.js';
import { initGov, govTurn, pactOf, addRel, goldOf, ensureTraits, liftEdict, powerOf, foodUse, foodIn } from './hex14gov.js';
import { buildTurn, lv, bl, topOf, setPerks, buildAll } from './hex14build.js';
import { hasPolicy } from './hex14policy.js';
import { outlawTurn, outlawDay, outlawSack, outlawGrow } from './hex14outlaw.js';
import { meritCredit, meritCreditCastle, meritTurn, mapTraitWeights } from './hex14merit.js';
import { randomTraits } from './histtraits.js';
import { t14, castleGens, castleStats } from './hex14traits.js';
import { rm } from './hex14mod.js';
import { rogueTurn, rogueDay, cardDay, fixRogue, runEnd, heirCard } from './hex14rogue.js';
import { ringCut } from './hex14ring.js';
import { collapse } from './hex14world.js';
import { bandDay, fixBand } from './hex14band.js';
import { siteDay } from './hex14sites.js';
import { affairTurn } from './hex14affairs.js';
import { marchDay } from './hex14march.js';
import { roomyKeep } from './hex14odds.js';
import { finalTurn, finalDay, capHold, stages, stand } from './hex14final.js';
import { fixItems, initItems, itemsDay, lootCapital, bossItem, bonded, initBonds, BOND } from './hex14items.js';
import { scoutDay, SCOUT_LIGHT, SCOUT_SPEED } from './hex14scout.js';

// 칸 배열(주인·관할)은 Int16Array로 둠: 일반 배열은 structuredClone을 거치면 다시 복사할 때 몇 배 느려짐 (하루마다 상태를 복사하므로)
// 저장(JSON)할 땐 보통 배열로 쓰고, 불러올 땐 다시 Int16Array로
if (!Int16Array.prototype.toJSON) Object.defineProperty(Int16Array.prototype, 'toJSON', { value() { return Array.from(this); }, configurable: true });
export function normalizeHex14(s, grid = null) {
  if (s?.mode !== 'hex14') return s;
  if (s.owner && !(s.owner instanceof Int16Array)) s.owner = Int16Array.from(s.owner, (v) => (v === null || v === undefined ? -1 : v));
  if (s.district && !(s.district instanceof Int16Array)) s.district = Int16Array.from(s.district, (v) => (v === null || v === undefined ? -1 : v));
  if (grid && s.district && s.castles && !s.trimD) { s.district = Int16Array.from(trimDistricts(grid, s.district, s.castles)); s.trimD = 1; } // 예전 저장: 길쭉이 뻗은 관할을 한 번 다듬음
  if (s.seen && !(s.seen instanceof Uint8Array)) s.seen = Uint8Array.from(s.seen);
  if (s.generals) fixItems(s);
  fixRogue(s); fixBand(s);
  if (s.inbox) { s.inbox = s.inbox.filter((x) => x.type !== 'ransom'); dropEnvoys(s); } // 몸값 사신은 없어짐 (인재 창에서 냄)
  // 야전 시설은 없어짐: 지어 둔 것과 그리로 가던 명령을 지움
  delete s.forts; delete s.nextFort;
  for (const n of s.nations || []) delete n.draftPlan;
  for (const u of s.units || []) {
    if (u.queue) u.queue = u.queue.filter((o) => o.kind !== 'fort');
    if (u.order?.kind === 'fort') { u.order = null; u.path = []; }
  }
  // 이름이 바뀐 특성: 「사막」 → 「풍토」
  if (s.traitW && s.traitW.사막 !== undefined) { s.traitW.풍토 = Math.max(0.35, s.traitW.사막); delete s.traitW.사막; }
  for (const o of s.traitOffers || []) for (const x of o.opts || []) if (x[0] === '사막') x[0] = '풍토';
  if (s.generals) ensureTraits(s);
  if (s.castles && s.nations) fixCapitals(s, true);
  return s;
}
if (!Uint8Array.prototype.toJSON) Object.defineProperty(Uint8Array.prototype, 'toJSON', { value() { return Array.from(this); }, configurable: true });

// ── 시야(안개): 「지도 전체 공개」를 끄면 내 성 둘레 5칸·내 부대 둘레 4칸만 보임. 「탐색 지역 기억」이면 한 번 본 땅은 s.seen에 남음 ──
export const fogOn = (s) => !s.spectator && s.opts?.revealMap === false;
export const troopsHidden = (s) => !s.spectator && s.opts?.revealTroops === false;
let sightMemo = null;
export function sightOf(s, grid) {
  const key = `${s.turn}:${s.day}:${s.units.length}:${s.castles.reduce((a, c) => a + (c.owner === s.playerId ? c.id + 1 : 0), 0)}`;
  if (sightMemo && sightMemo.s === s && sightMemo.key === key) return sightMemo.v;
  const pid = s.playerId, v = new Uint8Array(grid.N), dist = new Int16Array(grid.N).fill(-1), q = [];
  const allies = new Set([pid, ...(s.pacts || []).filter((p) => (p.type === 'ally' || p.type === 'guard') && (p.a === pid || p.b === pid) && p.until > s.turn).map((p) => (p.a === pid ? p.b : p.a))]);
  const R = (base) => Math.max(2, Math.round(base * (grid.k || 1))), far = rm(s, pid, 'sight');
  const push = (t, r) => { if (t < 0 || t >= grid.N) return; if (dist[t] < r) { dist[t] = r; q.push(t); } };
  for (const c of s.castles) if (allies.has(c.owner)) push(c.tile, R(5) + far + Math.round(2 * bl(c, 'station'))); // 역참: 더 멀리 내다봄
  for (const u of s.units) if (allies.has(u.nation)) push(u.tile, R(4) + far);
  // 남은 거리가 큰 것부터 퍼뜨림 (거리 단위 BFS)
  q.sort((a, b) => dist[b] - dist[a]);
  for (let i = 0; i < q.length; i++) { const t = q[i]; v[t] = 1; const r = dist[t] - 1; if (r < 0) continue; for (const j of grid.nb[t]) if (dist[j] < r) { dist[j] = r; q.push(j); } }
  sightMemo = { s, key, v };
  return v;
}
// 포로가 갇힌 성: 잡힌 자리에서 가장 가까운 잡은 나라의 성 (그 성을 잃으면 다시 가장 가까운 성으로) — 등용하면 그 성에서 일함
export function heldAtNearest(s, grid) {
  for (const g of Object.values(s.generals)) {
    if (g.status !== 'prisoner' || g.captor === null || g.captor === undefined) continue;
    if (g.heldAt !== null && g.heldAt !== undefined && s.castles[g.heldAt]?.owner === g.captor) continue;
    const at = g.capTile ?? (g.heldAt != null ? s.castles[g.heldAt]?.tile : null);
    const c = at !== null && at !== undefined ? nearestCastle(s, grid, at, g.captor) : s.castles.find((x) => x.owner === g.captor);
    g.heldAt = c ? c.id : null;
  }
}
export function updateSeen(s, grid) {
  if (!fogOn(s) || s.opts?.rememberExplored === false) return;
  if (!(s.seen instanceof Uint8Array) || s.seen.length !== grid.N) s.seen = new Uint8Array(grid.N);
  const v = sightOf(s, grid);
  for (let i = 0; i < grid.N; i++) if (v[i]) s.seen[i] = 1;
  // 마지막으로 본 성 [병력, 턴, 성벽, 주인]. 내 성도 적어 두어, 빼앗기면 그날 들어온 적 병력으로 새로 적음 (예전엔 우리가 빼앗기 전 옛 병력이 「~285」처럼 남아 있었음)
  s.intel = s.intel || {};
  for (const c of s.castles) if (v[c.tile] || (s.intel[c.id]?.[3] === s.playerId && c.owner !== s.playerId)) s.intel[c.id] = [Math.round(c.troops), s.turn, Math.round(c.dur), c.owner];
  s.met = [...metNations(s, grid)];
}
// 안개를 켠 판에서 만난 나라들 (성이나 부대를 봤거나, 약조를 맺었거나, 사신이 왔거나, 고비에 우리를 노리는 나라). 안개가 없으면 null = 모두 앎
export function metNations(s, grid) {
  if (!fogOn(s)) return null;
  const v = sightOf(s, grid), pid = s.playerId, m = new Set([...(s.met || []), pid]);
  for (const c of s.castles) if (c.owner !== null && c.owner >= 0 && (v[c.tile] || s.seen?.[c.tile])) m.add(c.owner);
  for (const u of s.units) if (v[u.tile]) m.add(u.nation);
  for (const p of s.pacts || []) if (p.until > s.turn && (p.a === pid || p.b === pid)) m.add(p.a === pid ? p.b : p.a);
  for (const p of s.inbox || []) m.add(p.from);
  for (const id of [...(s.rogue?.cur?.foes || []), ...(s.league?.members || [])]) m.add(id);
  return m;
}
import { fall, rescue } from './hex14fate.js';
import { rollWeather, groundAt, weatherAt, FROZEN, fireMult, tacticOf, siegePlot, TAC_ICON, ace, tacRate, seeRate, plotPow, plotDmg, GUARD, DIG, maybeDuel, answerDuel, duelCase, eventsTurn, lineUp } from './hex14extra.js';

export const DAYS = 10;
// 지형별 이동 비용(이동력 1 = 하루에 평지 1칸)과 수비 보정
const COST = { [T.PLAINS]: 1, [T.DESERT]: 1.3, [T.TUNDRA]: 1.3, [T.FOREST]: 1.6, [T.HILLS]: 1.6, [T.MOUNTAIN]: 2.5 };
export const ARROW = 0.0135; // 성에서 하루에 쏘아 쓰러뜨리는 몫 (수비병 한 명당). 치는 쪽의 통솔이 높으면 덜 맞음
export const DEF14 = { [T.PLAINS]: 1, [T.DESERT]: 1, [T.TUNDRA]: 1, [T.FOREST]: 1.15, [T.HILLS]: 1.25, [T.MOUNTAIN]: 1.35 };
export const TERRAIN_NAME = { [T.PLAINS]: '평지', [T.DESERT]: '사막', [T.TUNDRA]: '동토', [T.FOREST]: '숲', [T.HILLS]: '구릉', [T.MOUNTAIN]: '산지' };

// 칸 하나의 '게임 거리' (지역사는 km, 세계 지도는 기본 30을 칸이 촘촘해진 만큼 나눔) — 지명 찾는 거리·이동 빠르기에 씀
const kmOf = (scn) => scn?.kmPerHex || 30 / (scn?.worldScale || 1);
// 세계 지도 북극 얼음 경계: 이 줄보다 위는 땅이든 바다든 모두 얼음 (들쭉날쭉한 한 줄 경계 — 땅·얼음이 얼룩덜룩 섞이지 않게)
// 둥근 지도에서 이음매가 맞게, 물결 주기를 열 수(cols)로 나누어떨어지게 맞춤
export const iceRow = (c, k = 1, cols = 0) => {
  // 바다 얼음 경계: 큰 물결 + 작은 물결 여러 겹 (위도 약 81~67도 사이를 들쭉날쭉하게)
  const w = (f) => (cols ? (2 * Math.PI * Math.max(1, Math.round((f * cols) / k / (2 * Math.PI)))) / cols : f / k);
  const n = Math.sin(c * w(0.045) + 0.4) * 2.6 + Math.sin(c * w(0.13) + 1.3) * 1.8 + Math.sin(c * w(0.31) + 0.7) * 1.1 + Math.sin(c * w(0.71) + 2.1) * 0.6 + Math.sin(c * w(1.37) + 0.2) * 0.35;
  return k * (8 + n);
};
// 땅 위 얼음(만년설로 덮여 못 감): 바다 얼음보다 훨씬 위쪽만
export const landIceRow = (c, k = 1, cols = 0) => Math.max(1.5 * k, iceRow(c, k, cols) * 0.35);
// ── 칸 지도 (저장하지 않고 world에서 매번 만듦) ──
// 같은 지도로 여러 번 부르면(게임 만들 때 · 화면 띄울 때) 한 번만 만듦
const gridCache = new WeakMap();
export function buildGrid(world) {
  if (gridCache.has(world)) return gridCache.get(world);
  const g = buildGrid0(world);
  gridCache.set(world, g);
  return g;
}
function buildGrid0(world) {
  const size = world.unit * 0.6; // 칸 크기 (기존 지역 지도보다 촘촘하게)
  // 세계 지도(경도 360도)는 동서가 이어진 둥근 지도: 열을 감고, 한 바퀴 폭(period)이 지도 폭을 넘지 않게 열 수를 내림
  const bb0 = getScenario(world.scenarioId)?.bbox;
  const wrapX = !!bb0 && bb0[2] - bb0[0] >= 359;
  const cols = wrapX ? Math.floor(world.W / (size * SQRT3)) : Math.ceil(world.W / (size * SQRT3)), rows = Math.ceil((world.H - size) / (1.5 * size)) + 1;
  const N = cols * rows;
  const terrain = new Uint8Array(N), region = new Int16Array(N).fill(-1), river = new Uint8Array(N), outside = new Uint8Array(N), ice = new Uint8Array(N); // ice: 북극 얼음(배도 못 감)
  for (let i = 0; i < N; i++) {
    const [x, y] = cellCenter(size, cols, i);
    const f = pixelToCell(world.size, world.cols, world.rows, x, y);
    if (f < 0) continue;
    terrain[i] = world.terrain[f];
    river[i] = world.river[f] ? 1 : 0;
    if (world.outside?.[f]) { outside[i] = 1; continue; } // 외지: 땅이지만 지나갈 수 없음
    const r = world.region[f];
    if (r >= 0 && !world.regions[r].sea && terrain[i] !== T.SEA && terrain[i] !== T.PEAK) region[i] = r;
  }
  // 실제 해안선으로 칸마다 땅·바다를 다시 판정 (굵은 지역 격자에서 옮겨 오며 해안이 한 칸씩 어긋나지 않게)
  if (world.isLand) {
    const isL = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      const [x, y] = cellCenter(size, cols, i);
      let n = world.isLand(x, y) ? 1 : 0;
      for (let d = 0; d < 6; d++) { const a = (Math.PI / 3) * d + Math.PI / 6; if (world.isLand(x + Math.cos(a) * size * 0.55, y + Math.sin(a) * size * 0.55)) n++; }
      isL[i] = n >= 4 ? 1 : 0;
    }
    const nbs = (i) => { const o = []; for (let d = 0; d < 6; d++) { const j = neighborIndex(cols, rows, i, d); if (j >= 0) o.push(j); } return o; };
    // 바다로 옮겨졌지만 실제로는 땅인 칸: 옆 땅 칸의 지형·지역을 이어받음
    for (let pass = 0; pass < 3; pass++) {
      const fix = [];
      for (let i = 0; i < N; i++) if (isL[i] && terrain[i] === T.SEA) { const j = nbs(i).find((x) => terrain[x] !== T.SEA); if (j !== undefined) fix.push([i, j]); }
      for (const [i, j] of fix) { terrain[i] = terrain[j] === T.PEAK ? T.MOUNTAIN : terrain[j]; region[i] = region[j]; outside[i] = outside[j]; }
      if (!fix.length) break;
    }
    // 땅으로 옮겨졌지만 실제로는 바다인 칸: 바다로
    for (let i = 0; i < N; i++) if (!isL[i] && terrain[i] !== T.SEA) { terrain[i] = T.SEA; region[i] = -1; outside[i] = 0; river[i] = 0; }
  }
  // 세계 지도: 북극·날짜변경선에서 땅이 일직선으로 잘려 보이지 않게 가장자리를 들쭉날쭉한 바다로
  const bb = getScenario(world.scenarioId)?.bbox;
  if (bb && bb[2] - bb[0] >= 359) {
    const ws = getScenario(world.scenarioId)?.worldScale || 1;
    for (let i = 0; i < N; i++) {
      const c = i % cols, r = Math.floor(i / cols);
      const lim = iceRow(c, ws, wrapX ? cols : 0);
      if (r < landIceRow(c, ws, wrapX ? cols : 0) || (r < lim && terrain[i] === T.SEA)) { terrain[i] = T.SEA; river[i] = 0; region[i] = -1; outside[i] = 0; ice[i] = 1; }
    }
  }
  const nb = [];
  for (let i = 0; i < N; i++) {
    const list = [];
    for (let d = 0; d < 6; d++) { const j = wrapX ? neighborIndexWrap(cols, rows, i, d) : neighborIndex(cols, rows, i, d); if (j >= 0) list.push(j); }
    nb.push(list);
  }
  const center = (i) => cellCenter(size, cols, i);
  const passable = (i) => region[i] >= 0;
  // 지역마다 성 칸: 지역 중심에 가장 가까운 그 지역의 칸
  const castleTile = new Int32Array(world.regions.length).fill(-1);
  const best = new Float64Array(world.regions.length).fill(Infinity);
  for (let i = 0; i < N; i++) {
    const r = region[i];
    if (r < 0) continue;
    const [x, y] = center(i);
    const d = (x - world.regions[r].cx) ** 2 + (y - world.regions[r].cy) ** 2;
    if (d < best[r]) { best[r] = d; castleTile[r] = i; }
  }
  // 뱃길: 뭍에서 3칸 안의 바다 (수군이 다닐 수 있음)
  const water = new Uint8Array(N);
  {
    const dist = new Int8Array(N).fill(-1), q = [];
    for (let i = 0; i < N; i++) if (terrain[i] !== T.SEA) { dist[i] = 0; q.push(i); }
    for (let k = 0; k < q.length; k++) {
      const t = q[k];
      if (dist[t] >= 3) continue;
      for (const nx of nb[t]) if (dist[nx] < 0 && terrain[nx] === T.SEA) { dist[nx] = dist[t] + 1; water[nx] = 1; q.push(nx); }
    }
  }
  // 바다 전체 (깊은 바다 포함): 항구에서 나온 부대만 깊은 바다를 건넘, 얕은 바다(water)는 누구나
  const sea = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (terrain[i] === T.SEA && !ice[i]) sea[i] = 1;
  for (let i = 0; i < N; i++) if (ice[i]) water[i] = 0;
  const tilesOf = world.regions.map(() => []);
  for (let i = 0; i < N; i++) if (region[i] >= 0) tilesOf[region[i]].push(i);
  // 위도: 실제 지도면 지도 좌표에서, 무작위 지도면 위(북위 60)~아래(남위 10)로 셈 — 지역 날씨용
  const latAt = world.geo ? (x, y) => world.geo.toLL(x, y)[1] : (x, y) => 60 - (y / world.H) * 70;
  // 이웃 칸을 한 줄짜리 숫자 배열로도 둠 (칸마다 6칸, 없으면 -1): 날마다 지도 전체를 훑는 계산에서 작은 배열 수십만 개를 도는 것보다 빠름
  const nbf = new Int32Array(N * 6).fill(-1);
  for (let i = 0; i < N; i++) { const l = nb[i]; for (let d = 0; d < l.length && d < 6; d++) nbf[i * 6 + d] = l[d]; }
  return { nbf, latAt, size, cols, rows, N, terrain, region, river, outside, ice, nb, center, passable, castleTile, tilesOf, water, sea, W: world.W, H: world.H, wrap: wrapX, period: cols * size * SQRT3, dist: wrapX ? (a, b) => hexDistanceWrap(cols, a, b) : (a, b) => hexDistance(cols, a, b), k: (world.unit / size) * (getScenario(world.scenarioId)?.worldScale || 1) }; // k: 거리 기준(칸) — 세계 지도는 칸이 촘촘해진 만큼 늘림
}

// 성이 많아 덜어 낼 때 남기는 옛 중국의 큰 고을
const OLD_CHINA = new Set(['낙양', '장안', '업', '허창', '성도', '건업', '양양', '계', '남피', '하비', '수춘', '오', '강릉', '완', '진류', '북해', '복양', '여남']);
// 이름을 붙일 때 가까운 후보 중 먼저 고르는 큰 고을 (작은 지명에 밀리지 않게)
const MAJOR = new Set(['삿포로', '하코다테', '센다이', '에도', '교토', '오사카', '하카타', '한양', '평양', '개성', '경주', '북경', '남경', '서안', '낙양', '성도', '광주', '항주', '심양', '상트페테르부르크', '모스크바', '런던', '파리', '로마', '이스탄불', '카이로', '바그다드', '델리']);
// 성 수 맞추기: 판마다 들쭉날쭉하지 않게(예전: 삼국지 233·광개토 263곳인데 전국칠웅 89·임진왜란 99곳) 땅 넓이로 [적어도, 많아도]를 정함
// 지역사는 130~170곳, 세계 지도는 330~345곳 — 「지역 크기」를 바꾸면 모든 판이 같은 비율로 늘고 줄어듦. 일본처럼 칸이 적은 무대는 성끼리 너무 붙지 않는 만큼만
const CITY_K = { coarse: 0.65, normal: 1, fine: 1.4, ultra: 1.8 };
const isRogue = (base) => String(base.opts?.difficulty || '')[0] === 'r'; // 난세 도전은 따로 맞춘 균형이 있어 그대로 둠
function cityGoal(world, grid, base) {
  if (!world.geo || isRogue(base)) return [0, Infinity];
  let n = 0;
  for (let i = 0; i < grid.N; i++) if (grid.passable(i)) n++;
  const g = MAP_DETAIL[world.detail]?.grid || 1, k = CITY_K[world.detail] || 1;
  n /= g * g;
  if (world.geo.whole) return [Math.round(330 * k), Math.round(345 * k)];
  return [Math.round(Math.min(n / 22, Math.max(130, Math.min(160, n / 85))) * k), Math.round(Math.min(n / 20, 170) * k)];
}
// 도시 자리 고르기: 삼국지면 후한 때의 군·현(tkcities.js), 아니면 지역 4곳당 도시 1곳(큰 지역·실제 지명·수도 우선, 서로 떨어지게)
function pickCities(world, grid, base, tileOwner = null) {
  const [cityLo, cityHi] = cityGoal(world, grid, base);
  // 성 이름과 빈 곳을 메울 자리: 삼국지 판은 그 시대 고을만 (세계판은 그 무대 밖에서 보통 사전을 씀)
  const tk = /^threekingdoms/.test(base.scenarioId) && !!world.geo, whole = !!world.geo?.whole, y0 = getScenario(base.scenarioId)?.startYear;
  const afar = (p) => p.lon < 88 || p.lon > 131.5 || p.lat < 11 || p.lat > 52 || (p.lon > 128.9 && p.lat < 34.7);
  const dict = !tk ? [...PLACES, ...TOWNS] : [...tkPlaces(y0), ...(whole ? [...PLACES, ...TOWNS].filter(afar) : [])];
  const near = (t0) => {
    if (t0 >= 0 && grid.passable(t0)) return t0;
    let best = -1, bd = Infinity;
    const [x0, y0] = t0 >= 0 ? grid.center(t0) : [0, 0];
    for (let i = 0; i < grid.N; i++) if (grid.passable(i)) { const [x, y] = grid.center(i); const d = (x - x0) ** 2 + (y - y0) ** 2; if (d < bd) { bd = d; best = i; } }
    return bd < (grid.size * 4) ** 2 ? best : -1;
  };
  const out = [];
  const far = (t, m) => out.every((c) => grid.dist(c.tile, t) >= m);
  // 얼음땅: 그린란드 빙상·캐나다 북쪽(북위 63도 위)·북위 71도 위는 사람이 거의 살지 않았으므로 주인 없는 성을 두지 않음 (나라 땅이면 그대로)
  const frozen = (t) => {
    if (!world.geo || t < 0) return false;
    const [lon, lat] = world.geo.toLL(...grid.center(t));
    const glW = lat < 70 ? -57.5 : lat < 75 ? -62 : lat < 78 ? -68 : -73;
    return (lon > glW && lon < -10 && lat > 59.5) || lat > 71 || (lat > 63 && lon > -141 && lon < -60);
  };
  // 그린란드 남서쪽 노르드인 정착지: 있던 시대 판에서만 성으로
  {
    const yr = getScenario(base.scenarioId)?.startYear;
    // 브라타흘리드(동부 정착지)는 985~1450년 무렵, 서부 정착지는 1000~1350년 무렵까지
    if (world.geo) for (const [name, lon, lat, y0, y1] of [['브라타흘리드', -45.5, 61.15, 985, 1450], ['서부 정착지', -51.0, 64.3, 1000, 1350]]) {
      if (!(yr >= y0 && yr <= y1)) continue;
      const [x, y] = world.geo.toPx(lon, lat);
      if (x < 0 || y < 0 || x > world.W || y > world.H) continue;
      const t = near(pixelToCell(grid.size, grid.cols, grid.rows, x, y));
      if (t >= 0 && far(t, 2)) out.push({ name, tile: t, kind: 'city', pop: 20, norse: true });
    }
  }
  const ownAt = (t) => (tileOwner ? tileOwner(t) : base.regions[grid.region[t]]?.owner ?? -1);
  const latK = (t) => (world.geo?.whole ? Math.max(0.3, Math.min(1.15, Math.cos((grid.latAt(...grid.center(t)) * Math.PI) / 180) / Math.cos((35 * Math.PI) / 180))) : 1); // 세계 지도는 북쪽 칸일수록 실제로 좁음
  // 빈 땅 메우기: 성 사이 보통 간격보다 훨씬 먼 곳(나라 땅이든 빈 땅이든)에 성을 더 둠 — 어느 지역은 성이 빽빽하고 어느 곳은 텅 비지 않게
  let fillPts = null;
  const snapMajor = (onlyFrom = 0) => {
    // 큰 고을(삿포로·한양 등) 자리 가까이에 성이 있으면 성을 그 자리로 옮김 (섬 끝자락 같은 엉뚱한 곳에 서지 않게)
    if (world.geo) for (const p of PLACES) {
      if (!MAJOR.has(p.name)) continue;
      const [x, y] = world.geo.toPx(p.lon, p.lat);
      if (x < 0 || y < 0 || x > world.W || y > world.H) continue;
      const pt = pixelToCell(grid.size, grid.cols, grid.rows, x, y);
      if (pt < 0 || !grid.passable(pt) || out.some((c) => c.tile === pt)) continue;
      const near = out.slice(onlyFrom).filter((c) => c.capitalOf === undefined).map((c) => [c, grid.dist(c.tile, pt)]).sort((a, b) => a[1] - b[1])[0];
      if (near && near[1] <= 6 && out.every((c) => c === near[0] || grid.dist(c.tile, pt) >= 3)) near[0].tile = pt;
    }
  };
  const fillGaps = (mult, minGap = 0, limit = Infinity) => {
    if (out.length < 3 || out.length >= limit) return;
    const nn = out.map((c) => { let m = Infinity; for (const d of out) if (d !== c) m = Math.min(m, grid.dist(c.tile, d.tile)); return m; }).sort((a, b) => a - b);
    const gapN = Math.max(4, minGap, nn[Math.floor(nn.length / 2)] * mult);
    // 땅 덩어리 크기 (아주 작은 섬에는 안 둠)
    const comp = new Int32Array(grid.N).fill(-1), csize = [];
    for (let i = 0; i < grid.N; i++) { if (comp[i] >= 0 || !grid.passable(i)) continue; const q = [i]; comp[i] = csize.length; for (let k = 0; k < q.length; k++) for (const j of grid.nb[q[k]]) if (comp[j] < 0 && grid.passable(j)) { comp[j] = csize.length; q.push(j); } csize.push(q.length); }
    // 실제 거리 보정: 세계 지도는 위도가 높을수록 칸이 실제보다 작음(지도가 옆으로 늘어남) → 칸 수로 같은 간격이면 북쪽에 성이 몇 배 빽빽해짐
    // 칸 하나의 실제 길이 ∝ cos(위도). 주인 없는 땅(나라 땅 아님)은 조금 더 듬성듬성
    const whole = !!world.geo?.whole;
    const kOf = new Float32Array(grid.N).fill(1);
    if (whole || cityHi < Infinity) for (let i = 0; i < grid.N; i++) if (grid.passable(i)) kOf[i] = latK(i) * (ownAt(i) < 0 ? (whole ? 0.62 : 0.8) : 1);
    const frozenT = new Uint8Array(grid.N); if (world.geo) for (let i = 0; i < grid.N; i++) if (grid.passable(i) && frozen(i) && (base.regions[grid.region[i]]?.owner ?? -1) < 0) frozenT[i] = 1;
    const dist = new Float32Array(grid.N).fill(Infinity);
    const spread = (src) => { const q = [src]; dist[src] = 0; for (let k = 0; k < q.length; k++) { const x = q[k], dx = dist[x] + kOf[x]; if (dx > gapN * 1.5) continue; for (const j of grid.nb[x]) if (grid.passable(j) && dx < dist[j]) { dist[j] = dx; q.push(j); } } };
    for (const c of out) spread(c.tile);
    // 지도·무대 가장자리 쏠림 막기: 가장 먼 빈 곳을 고르면 가장자리(그 너머엔 아무것도 없음)가 늘 가장 멀어 성이 테두리를 따라 한 줄로 늘어섬
    // → 지도 끝 줄·외지와 맞닿은 칸에서 가까울수록 감점(가장자리에서 간격의 절반), 칸마다 고정된 작은 흔들림을 더해 일렬로 서지 않게 (바닷가는 그대로)
    const edgeD = new Float32Array(grid.N).fill(Infinity);
    {
      const q = [];
      for (let i = 0; i < grid.N; i++) {
        if (!grid.passable(i)) continue;
        const r = (i / grid.cols) | 0, c = i % grid.cols;
        const border = r <= 1 || r >= grid.rows - 2 || (!grid.wrap && (c <= 1 || c >= grid.cols - 2)) || grid.nb[i].some((j) => grid.outside?.[j]);
        if (border) { edgeD[i] = 0; q.push(i); }
      }
      for (let k = 0; k < q.length; k++) { const x = q[k], dx = edgeD[x] + 1; if (dx > gapN) continue; for (const j of grid.nb[x]) if (grid.passable(j) && dx < edgeD[j]) { edgeD[j] = dx; q.push(j); } }
    }
    const edgePen = (i) => Math.max(0, gapN * 0.5 - edgeD[i]);
    const jit = (i) => -((((i * 2654435761) >>> 0) % 1000) / 1000) * gapN * 0.3; // 0 ~ −0.3칸: 순서만 흔들고 성 수는 늘리지 않음
    for (let it = 0; it < 400 && out.length < limit; it++) {
      let bt = -1, bd = gapN * 0.9; // 흔들림(평균 −0.15칸)만큼 기준을 낮춰 성 수는 예전과 비슷하게
      for (let i = 0; i < grid.N; i++) {
        if (!grid.passable(i) || grid.terrain[i] === T.PEAK || frozenT[i]) continue;
        // 산지도 성이 없으면 세움 (실제로도 산간 요새·고을이 있었음) — 다만 같은 거리면 평지를 먼저
        const d0 = dist[i] === Infinity ? (csize[comp[i]] >= gapN * gapN * 0.2 ? gapN * 1.5 : 0) : dist[i];
        const d = (grid.terrain[i] === T.MOUNTAIN ? d0 - 0.6 : d0) - (d0 === Infinity ? 0 : edgePen(i) - jit(i));
        if (d > bd) { bd = d; bt = i; }
      }
      if (bt < 0) break;
      // 빈 곳 가까이에 실제 고을 자리가 있으면 그 자리에 세움 (예: 홋카이도 빈 곳 → 삿포로)
      let nm = null;
      if (world.geo) {
        if (!fillPts) fillPts = dict.filter((p) => placeExists(p, getScenario(base.scenarioId)?.startYear ?? 1) && !p.area).map((p) => { const [x, y] = world.geo.toPx(p.lon, p.lat); return { t: x >= 0 && y >= 0 && x <= world.W && y <= world.H ? pixelToCell(grid.size, grid.cols, grid.rows, x, y) : -1, major: MAJOR.has(p.name), name: p.name }; }).filter((p) => p.t >= 0 && grid.passable(p.t) && grid.terrain[p.t] !== T.PEAK);
        let st = -1, sd = Math.max(2, gapN * 0.45);
        for (const { t: pt, major, name } of fillPts) { const d = grid.dist(pt, bt) - (major ? 3 : 0); if (d < sd && dist[pt] >= gapN * 0.5 && !frozenT[pt] && !out.some((c) => c.tile === pt || (cityHi < Infinity && c.name === name))) { sd = d; st = pt; nm = name; } }
        if (st >= 0) bt = st;
      }
      out.push(nm && cityHi < Infinity ? { name: nm, tile: bt, kind: 'city', fill: true, real: true } : { name: base.regions[grid.region[bt]]?.name || '', tile: bt, kind: 'city', fill: true });
      spread(bt);
    }
  };
  // 나라마다 몇 곳씩 둘지: 빈 성은 넷에 하나꼴을 넘으면 더 늘리지 않고, 나라 성은 나라끼리의 비율을 그대로 두고 늘리거나 줄임 (땅이 넓거나 빽빽한 나라만 달라지지 않게)
  const ownOf = (c) => c.capitalOf ?? ownAt(c.tile);
  const quota = (T) => {
    const have = new Map(); for (const c of out) { const o = ownOf(c); have.set(o, (have.get(o) || 0) + 1); }
    const neu = have.get(-1) || 0, mine = out.length - neu, room = Math.round(T * 0.25), n0 = T < out.length ? Math.min(neu, Math.max(room, Math.round((neu * T) / out.length))) : Math.max(neu, room), k = (T - n0) / Math.max(1, mine);
    const want = new Map([...have].map(([o, n]) => [o, o < 0 ? n0 : Math.max(Math.min(n, 2), Math.round(n * k))])); if (!neu) want.set(-1, n0);
    return { have, want };
  };
  // 성이 많으면: 서로 가장 붙어 있는 성부터 덜어 냄 (수도·큰 고을은 두고, 메우느라 세운 성·방위 이름을 먼저)
  const thinTo = (T) => {
    if (out.length <= T) return;
    const { have, want } = quota(T), own = new Map(out.map((c) => [c, ownOf(c)])), nn = new Map();
    const seek = (c) => { let m = Infinity; for (const d of out) if (d !== c) { const x = grid.dist(c.tile, d.tile); if (x < m) m = x; } nn.set(c, m * latK(c.tile)); };
    out.forEach(seek);
    const worth = (c) => (MAJOR.has(c.name) || OLD_CHINA.has(c.name) ? 6 : tk ? Math.min(6, (c.pop - 30) / 6) : 0) - (c.fill ? 1 : 0) - (/ (동|남동|남|남서|서|북서|북|북동)부$/.test(c.name) ? 1 : 0);
    while (out.length > T) {
      let best = null, bs = Infinity;
      for (const c of out) { const o = own.get(c); if (c.capitalOf !== undefined || c.norse || have.get(o) <= want.get(o)) continue; const s = nn.get(c) + worth(c); if (s < bs) { bs = s; best = c; } }
      if (!best) break;
      out.splice(out.indexOf(best), 1); have.set(own.get(best), have.get(own.get(best)) - 1); nn.delete(best);
      for (const c of out) if (nn.get(c) >= grid.dist(c.tile, best.tile) * latK(c.tile) - 1e-6) seek(c);
    }
  };
  // 성이 적으면: 아직 안 쓴 실제 고을 자리 가운데 다른 성과 가장 먼 곳부터, 고을이 없으면 그 나라의 빈 땅, 그래도 모자라면 아무 빈 땅
  const topUp = (T) => {
    if (out.length >= T || !world.geo) return;
    const year = getScenario(base.scenarioId)?.startYear ?? 1, used = new Set(out.map((c) => c.name)), { have, want } = quota(T);
    let land = 0; for (let i = 0; i < grid.N; i++) if (grid.passable(i)) land++;
    const minD = Math.max(3, Math.sqrt(land / T) * 0.55), left = (o) => (want.get(o) || 0) - (have.get(o) || 0);
    const cand = dict.filter((p) => !p.area && placeExists(p, year) && !used.has(placeName(p, year))).map((p) => { const [x, y] = world.geo.toPx(p.lon, p.lat); return { name: placeName(p, year), t: x >= 0 && y >= 0 && x <= world.W && y <= world.H ? pixelToCell(grid.size, grid.cols, grid.rows, x, y) : -1 }; })
      .filter((p) => p.t >= 0 && grid.passable(p.t) && grid.terrain[p.t] !== T.PEAK).map((p) => ({ ...p, o: ownAt(p.t), k: latK(p.t), d: Infinity })).filter((p) => p.o >= 0 || !frozen(p.t));
    for (const p of cand) for (const c of out) p.d = Math.min(p.d, grid.dist(p.t, c.tile));
    const put = (c, o) => { out.push({ kind: 'city', fill: true, ...c }); have.set(o, (have.get(o) || 0) + 1); for (const p of cand) p.d = Math.min(p.d, grid.dist(p.t, c.tile)); };
    while (out.length < T) {
      let best = null, bs = 0;
      for (const p of cand) if (p.d >= minD && p.d * p.k > bs && left(p.o) > 0) { bs = p.d * p.k; best = p; }
      if (!best) break;
      put({ name: best.name, tile: best.t, real: true }, best.o);
    }
    const lands = new Map(); for (let i = 0; i < grid.N; i++) { if (!grid.passable(i) || grid.terrain[i] === T.MOUNTAIN || grid.terrain[i] === T.PEAK) continue; const o = ownAt(i); if (o >= 0 && left(o) > 0) { if (!lands.has(o)) lands.set(o, []); lands.get(o).push(i); } }
    for (const [o, tiles] of lands) while (left(o) > 0 && out.length < T) {
      let bt = -1, bd = minD - 0.01;
      for (let k = 0; k < tiles.length; k += 2) { const i = tiles[k]; let m = Infinity; for (const c of out) { const d = grid.dist(c.tile, i); if (d < m) m = d; if (m <= bd) break; } if (m > bd) { bd = m; bt = i; } }
      if (bt < 0) break;
      put({ name: base.regions[grid.region[bt]]?.name || '', tile: bt }, o);
    }
    for (let g = Math.sqrt(land / T) * 1.3; out.length < T && g >= minD; g *= 0.88) fillGaps(0, g, T);
  };
  if (tk) {
    const sn = getScenario(base.scenarioId)?.nations || [], idOf = (nm) => base.nations.findIndex((n, i) => n.alive && sn[i]?.name === nm);
    // 도읍부터 놓음 (칸이 성긴 세계판에서 이웃 고을에 밀려 사라지지 않게)
    const caps = new Map(sn.filter((n) => !n.filler).map((n, i) => [n.capital, i])), list = tkCities(y0).sort((a, b) => (caps.get(a.name) ?? 99) - (caps.get(b.name) ?? 99));
    for (const c of list) {
      const [x, y] = world.geo.toPx(c.lon, c.lat);
      if (x < 0 || y < 0 || x > world.W || y > world.H) continue;
      let t = near(pixelToCell(grid.size, grid.cols, grid.rows, x, y));
      if (t < 0) continue;
      // 국경의 성은 그때 주인이던 나라 땅으로(4칸 안), 옆 성과 3칸보다 가까우면 살짝 비켜서(2칸 안) — 성 그림이 겹쳐 가려지지 않게
      const gap = whole ? 2 : 3, o = c.of ? idOf(c.of) : -1, ok = (i) => (o < 0 || ownAt(i) === o) && far(i, gap), must = caps.has(c.name) || (o >= 0 && ownAt(t) !== o);
      if (!ok(t) && (must || !whole)) {
        let b = -1, bd = must ? 5 : 3;
        for (let i = 0; i < grid.N; i++) if (grid.passable(i) && grid.terrain[i] !== T.PEAK) { const d = grid.dist(i, t); if (d < bd && ok(i)) { bd = d; b = i; } }
        if (b >= 0) t = b;
      }
      if (far(t, gap)) out.push({ name: c.name, tile: t, kind: 'city', pop: c.pop });
    }
  }
  // 삼국지: 시나리오에 적힌 수도 이름의 도시가 그 나라 수도
  if (/^threekingdoms/.test(base.scenarioId)) {
    const sn = getScenario(base.scenarioId)?.nations || [];
    base.nations.forEach((n, i) => { if (!n.alive) return; const c = out.find((x) => x.name === sn[i]?.capital && x.capitalOf === undefined); if (c) c.capitalOf = n.id; });
  }
  // 나라 수도는 꼭 도시로
  for (const n of base.nations) {
    if (!n.alive || out.some((c) => c.capitalOf === n.id)) continue;
    const t = grid.castleTile[n.capital];
    if (t < 0) continue;
    if (out.some((c) => grid.region[c.tile] === n.capital)) continue;
    if (!far(t, tk ? 2 : 3)) { const c = out.filter((c) => c.kind === 'city').sort((a, b) => grid.dist(a.tile, t) - grid.dist(b.tile, t))[0]; if (c) { c.capitalOf = n.id; continue; } }
    out.push({ name: base.regions[n.capital].name, tile: t, kind: 'city', capitalOf: n.id });
  }
  // 삼국지: 정해진 도시 사이 빈 곳(한반도·북방·남방 등)을 메우고, 가까운 실제 지명 + 방위로 이름을 붙임
  if (tk) {
    thinTo(Math.round((cityLo + cityHi) * 0.35)); // 작은 지도: 목록이 성을 거의 다 차지하면 중원만 빽빽하고 바깥은 텅 빔 → 서로 붙은 고을부터 덜고 바깥 몫을 남김
    const before = out.length;
    // 세계판: 중원 도시 간격으로 온 세상을 메우면 성이 너무 많아짐 → 땅 넓이로 최소 간격을 정함 (다른 세계판과 비슷한 성 수)
    fillGaps(1.45, whole ? Math.sqrt(grid.terrain.reduce((a, t, i) => a + (grid.passable(i) ? 1 : 0), 0) / 420) : 0, Math.round((cityLo + cityHi) / 2));
    topUp(cityLo);
    const pts = dict.filter((p) => placeExists(p, y0 ?? 200) && !p.area).map((p) => { const [x, y] = world.geo.toPx(p.lon, p.lat); return { name: p.name, t: pixelToCell(grid.size, grid.cols, grid.rows, x, y) }; }).filter((p) => p.t >= 0);
    const used = new Set(out.map((c) => c.name));
    const D8 = ['동부', '남동부', '남부', '남서부', '서부', '북서부', '북부', '북동부'];
    for (const c of out.slice(before)) {
      if (c.real) { c.pop = 30; used.add(c.name); continue; }
      let nm = null;
      const near = pts.slice().sort((a, b) => grid.dist(a.t, c.tile) - grid.dist(b.t, c.tile)).slice(0, 12);
      // 1) 아직 안 쓴 실제 지명이 가까이(약 5칸 안) 있으면 그 이름 그대로
      for (const p of near) { if (grid.dist(p.t, c.tile) <= 5 && !used.has(p.name)) { nm = p.name; break; } }
      // 2) 없으면 가장 가까운 지명 + 방위
      if (!nm) for (const p of near) {
        const d = grid.dist(p.t, c.tile);
        let cand = p.name;
        if (d > 2) { const [x0, y0] = grid.center(p.t), [x1, y1] = grid.center(c.tile); cand = `${p.name} ${D8[((Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) % 8) + 8) % 8]}`; }
        if (!used.has(cand)) { nm = cand; break; }
      }
      // 가까운 지명+방위가 다 쓰였으면: 더 먼 지명까지 보고, 그래도 없으면 '외곽·변방·벌판…'을 붙임 (번호는 붙이지 않음)
      if (!nm) for (const p of pts.slice().sort((a, b) => grid.dist(a.t, c.tile) - grid.dist(b.t, c.tile)).slice(8, 30)) { const [x0, y0] = grid.center(p.t), [x1, y1] = grid.center(c.tile); const cand = `${p.name} ${D8[((Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) % 8) + 8) % 8]}`; if (!used.has(cand)) { nm = cand; break; } }
      if (!nm) { const b0 = (c.name || '변경').replace(/ (동|남동|남|남서|서|북서|북|북동)부$/, ''); nm = ['외곽', '변방', '벌판', '오지', '나루', '고개', '들', '언덕'].map((x) => `${b0} ${x}`).find((x) => !used.has(x)) || `${b0} 변경`; }
      c.name = nm;
      c.pop = 30;
      used.add(c.name);
    }
  }
  // 그 밖(삼국지가 아닌 판): 나라마다 자기 땅 지역 4곳당 1곳(최소 2곳), 남은 빈 땅도 4곳당 1곳 — 큰 지역부터, 서로 떨어지게
  if (!/^threekingdoms/.test(base.scenarioId) || !world.geo) {
    const land = world.regions.filter((r) => !r.sea && grid.castleTile[r.id] >= 0);
    // 칸이 촘촘한 좁은 무대(한반도·일본 등, 한 칸 20km 이하)와 랜덤 대륙은 성을 더 많이 둠 (난세 도전의 작은 대륙은 그대로)
    const per = kmOf(getScenario(base.scenarioId)) <= 20 ? 2.5 : world.geo || isRogue(base) ? 4 : 3;
    const gap = Math.max(3, Math.round(Math.sqrt(grid.region.filter((r) => r >= 0).length / Math.max(1, land.length / (world.geo ? 4 : per))) * 0.75));
    const groups = new Map();
    for (const r of land) { const o = base.regions[r.id].owner ?? -1; if (!groups.has(o)) groups.set(o, []); groups.get(o).push(r); }
    // 넓이 기준도 함께: 변방의 큰 나라(지역 하나하나가 넓음)도 땅 넓이만큼 성을 가짐 (중원만 성이 빽빽하지 않게)
    const tilesOfRegs = (regs) => regs.reduce((a, r) => a + (grid.tilesOf[r.id]?.length || 0), 0);
    const ownedGroups = [...groups].filter(([o]) => o !== -1);
    const allTiles = ownedGroups.reduce((a, [, regs]) => a + tilesOfRegs(regs), 0);
    const allWant = ownedGroups.reduce((a, [, regs]) => a + Math.max(2, Math.round(regs.length / per)), 0);
    const tpc = allTiles / Math.max(1, allWant); // 성 하나당 평균 칸 수
    for (const [o, regs] of groups) {
      const byArea = Math.round((tilesOfRegs(regs) / tpc) ** 0.8 * 1.2); // 아주 넓은 나라(시베리아 등)는 덜 늘림
      const want = o === -1 ? Math.round((regs.length / per) * (cityHi === Infinity ? 1 : world.geo.whole ? 0.55 : 0.75)) : Math.max(per === 3 ? 3 : 2, Math.round(regs.length / per), byArea); // 주인 없는 땅은 나라 땅보다 듬성듬성
      let have = out.filter((c) => (base.regions[grid.region[c.tile]]?.owner ?? -1) === o).length;
      const order = regs.slice().sort((a, b) => (base.regions[b.id].pop || 0) - (base.regions[a.id].pop || 0));
      for (const g of [gap, Math.max(2, Math.round(gap / 2)), 2]) for (const r of order) {
        if (have >= Math.min(want, regs.length)) break;
        const t = grid.castleTile[r.id];
        if (out.some((c) => c.tile === t) || !far(t, g) || (o === -1 && frozen(t))) continue;
        out.push({ name: base.regions[r.id].name, tile: t, kind: 'city' });
        have += 1;
      }
      // 지역이 넓어 성이 모자라면: 그 나라 땅에서 다른 성과 가장 먼 칸에 성을 더 둠 (넓은 땅이 텅 비지 않게)
      if (o !== -1 && have < want) {
        const cand = regs.flatMap((r) => grid.tilesOf[r.id] || []).filter((i) => grid.terrain[i] !== T.MOUNTAIN && grid.terrain[i] !== T.PEAK);
        while (have < want && cand.length) {
          let bt = -1, bd = -1;
          for (let k = 0; k < cand.length; k += 3) { const i = cand[k]; let m = Infinity; for (const c of out) { const d = grid.dist(c.tile, i); if (d < m) m = d; if (m <= bd) break; } if (m > bd) { bd = m; bt = i; } }
          if (bt < 0 || bd < Math.max(3, gap * 0.8)) break;
          out.push({ name: base.regions[grid.region[bt]].name, tile: bt, kind: 'city' });
          have += 1;
        }
      }
    }
    // 역사 강역(칸 단위) 기준으로 다시: 나라마다 그 땅 넓이만큼 성이 있게 (지역 단위로는 작게 잡히는 나라 보충)
    if (tileOwner) {
      const ownT = new Map();
      for (let i = 0; i < grid.N; i++) { if (!grid.passable(i) || grid.terrain[i] === T.MOUNTAIN || grid.terrain[i] === T.PEAK) continue; const o = tileOwner(i); if (o < 0) continue; if (!ownT.has(o)) ownT.set(o, []); ownT.get(o).push(i); }
      for (const [o, tiles] of ownT) {
        const want = Math.max(2, Math.round((tiles.length / tpc) ** 0.8 * 1.1));
        let have = out.filter((c) => tileOwner(c.tile) === o).length;
        while (have < want) {
          let bt = -1, bd = -1;
          for (let k = 0; k < tiles.length; k += 2) { const i = tiles[k]; let m = Infinity; for (const c of out) { const d = grid.dist(c.tile, i); if (d < m) m = d; if (m <= bd) break; } if (m > bd) { bd = m; bt = i; } }
          if (bt < 0 || bd < Math.max(3, Math.min(gap * 0.6, Math.sqrt(tiles.length) * 0.6))) break;
          out.push({ name: base.regions[grid.region[bt]].name, tile: bt, kind: 'city' });
          have += 1;
        }
      }
    }
    // 성 이름: 지역 이름('○○ 남서부' 같은 방위 이름 포함) 대신, 성 자리에서 가까운 그 시대의 실제 지명을 씀
    if (world.geo) {
      const year = getScenario(base.scenarioId)?.startYear ?? 1;
      const used = new Set(out.filter((c) => c.capitalOf !== undefined).map((c) => c.name));
      const pts = [...PLACES, ...TOWNS].filter((p) => placeExists(p, year) && !p.area).map((p) => { const [x, y] = world.geo.toPx(p.lon, p.lat); return { name: placeName(p, year), t: pixelToCell(grid.size, grid.cols, grid.rows, x, y), ok: x >= 0 && y >= 0 && x <= world.W && y <= world.H }; }).filter((p) => p.ok && p.t >= 0);
      // 찾는 거리는 km로: 가까운 곳 100km, 나라 성은 170km·빈 땅 성은 130km까지 (더 멀면 엉뚱한 고을 이름이 붙음)
      const km = kmOf(getScenario(base.scenarioId));
      const R = Math.max(2, Math.round(100 / km)), Rown = Math.max(R, Math.round(170 / km)), Rfree = Math.max(R, Math.round(130 / km));
      // 수도 자리에 있는 지명은 수도가 이미 그곳이므로 다른 성에 붙이지 않음 (완산주 옆에 '전주'가 또 생기지 않게)
      const caps = out.filter((c) => c.capitalOf !== undefined);
      const free = pts.filter((p) => !caps.some((c) => grid.dist(c.tile, p.t) <= 1));
      const pairs = [];
      for (const c of out) {
        if (c.capitalOf !== undefined || c.norse) continue;
        const own = (base.regions[grid.region[c.tile]]?.owner ?? null) !== null;
        for (const p of free) { const d = grid.dist(c.tile, p.t); if (d <= (own ? Rown : Rfree)) pairs.push([d + (d > R ? 100 : 0) - (MAJOR.has(p.name) ? 2.5 : 0), c, p.name]); }
      }
      pairs.sort((a, b) => a[0] - b[0]);
      const done = new Set();
      for (const [, c, nm] of pairs) { if (done.has(c) || used.has(nm)) continue; c.name = nm; done.add(c); used.add(nm); }
      // 실제 지명을 못 찾은 성: 주인 없는 황무지(초원·동토 등)면 성을 두지 않고, 나라 땅이면 지역 이름 그대로
      for (let k = out.length - 1; k >= 0; k--) {
        const c = out[k];
        if (done.has(c) || c.capitalOf !== undefined || c.norse) continue; // 노르드 정착지는 이름 그대로
        if ((base.regions[grid.region[c.tile]]?.owner ?? null) === null && !c.fill && !/^threekingdoms/.test(base.scenarioId)) out.splice(k, 1);
      }
      // 이름 없는 빈 땅 성을 뺀 다음에 빈 곳 메우기 (먼저 메우면 나중에 빠진 자리가 다시 텅 빔) — 새 성은 가까운 실제 지명으로
      const nBefore = out.length;
      fillGaps(world.geo.whole ? 1.45 : 1.3, 0, cityHi);
      snapMajor(Math.min(nBefore, out.length));
      thinTo(cityHi); topUp(cityLo);
      for (const c of out) if (c.real) { used.add(c.name); done.add(c); }
      for (const c of out.filter((x) => x.fill && !x.real)) {
        let best = null, bd = Infinity;
        for (const p of free) { if (used.has(p.name)) continue; const d = grid.dist(c.tile, p.t) - (MAJOR.has(p.name) ? 2.5 : 0); if (d <= Rfree * 1.5 && d < bd) { bd = d; best = p; } }
        if (best) { c.name = best.name; used.add(best.name); done.add(c); }
      }
      // 지명 사전에 없는 지어낸 지역 이름(예: '국벌')이 남은 성은 가장 가까운 실제 지명 + 방위로
      // 남겨도 되는 이름: 그 시대에 있던 실제 고을·부족 이름 (강·초원 같은 넓은 땅 이름이나 후대 이름은 바꿈)
      const known = new Set(pts.map((p) => p.name));
      const DIRS8 = ['동부', '남동부', '남부', '남서부', '서부', '북서부', '북부', '북동부'];
      for (const c of out) {
        if (done.has(c) || c.capitalOf !== undefined || c.norse) continue; // 노르드 정착지는 이름 그대로
        const baseNm = c.name.replace(/ (동|남동|남|남서|서|북서|북|북동)부$/, '');
        if (known.has(baseNm)) continue;
        let best = null, bd = Infinity;
        for (const p of pts) { const d = grid.dist(c.tile, p.t); if (d < bd) { bd = d; best = p; } }
        if (!best) continue;
        const [x0, y0] = grid.center(best.t), [x1, y1] = grid.center(c.tile);
        const k = ((Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) % 8) + 8) % 8; // 화면 좌표: y가 아래로
        c.name = `${best.name} ${DIRS8[k]}`;
      }
      // 같은 이름이 둘이면(지역 이름이 다른 성의 지명과 겹침) 뒤의 것은 '외곽'을 붙여 구별
      const seen = new Set();
      // 겹치면: 가까운 실제 지명들 + 방위('○○ 북부')로 먼저 찾아보고, 그래도 겹치면 '외곽'
      const dirName = (c, p) => { const [x0, y0] = grid.center(p.t), [x1, y1] = grid.center(c.tile); const k = ((Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) % 8) + 8) % 8; return `${p.name} ${DIRS8[k]}`; };
      for (const c of out) {
        if (seen.has(c.name)) {
          let nm = null;
          for (const p of pts.slice().sort((a, b) => grid.dist(a.t, c.tile) - grid.dist(b.t, c.tile)).slice(0, 6)) { const d = grid.dist(p.t, c.tile); const cand = d <= 1 ? p.name : dirName(c, p); if (!seen.has(cand)) { nm = cand; break; } }
          if (!nm) { let k = 2; nm = `${c.name} 외곽`; while (seen.has(nm)) nm = `${c.name} 외곽${k++}`; }
          c.name = nm;
        }
        seen.add(c.name);
      }
    }
  }
  return out;
}

// 관할 구역: 도시마다 가장 가까운(길 기준) 칸들
// landOwner(칸)가 있으면: 먼저 성마다 '같은 주인의 땅'으로만 넓히고(나라 땅은 그 나라 성이 맡음), 남은 칸을 가까운 성이 맡음
function districts(grid, cities, landOwner = null) {
  const own = new Array(grid.N).fill(-1);
  const q = [];
  cities.forEach((c, i) => { if (c.kind !== 'city' || c.founding) return; own[c.tile] = i; q.push(c.tile); });
  const spread = (ok) => {
    for (let k = 0; k < q.length; k++) {
      const t = q[k];
      for (const nx of grid.nb[t]) {
        if (!grid.passable(nx) || own[nx] >= 0 || (ok && !ok(nx, own[t]))) continue;
        own[nx] = own[t];
        q.push(nx);
      }
    }
  };
  if (landOwner) {
    spread((nx, ci) => landOwner(nx) === (cities[ci].owner ?? -1));
    // 둘째 단계: 아직 아무도 안 맡은 칸을 이미 맡은 칸들에서 다시 넓힘
    q.length = 0;
    for (let i = 0; i < grid.N; i++) if (own[i] >= 0) q.push(i);
  }
  spread(null);
  return own;
}
// 관할 다듬기: 세 칸 너비가 안 되게 길쭉이 뻗은 땅은 곁의 성이 맡음 (지도에 색 관이 뻗은 것처럼 보이지 않게). 다듬으면 너무 작아지는 관할은 그대로 둠
export function trimDistricts(grid, own, cities) {
  const keep = new Uint8Array(grid.N), size = new Map(), left = new Map(), add = (m, k) => m.set(k, (m.get(k) || 0) + 1), hold = (t) => { keep[t] = 1; for (const x of grid.nb[t]) if (own[x] === own[t]) keep[x] = 1; };
  cities.forEach((c, i) => { if (own[c.tile] === i) hold(c.tile); });
  for (let t = 0; t < grid.N; t++) if (own[t] >= 0 && grid.nb[t].every((x) => own[x] === own[t] || !grid.passable(x))) hold(t);
  for (let t = 0; t < grid.N; t++) if (own[t] >= 0) { add(size, own[t]); if (keep[t]) add(left, own[t]); }
  const next = Array.from(own), q = []; for (let t = 0; t < grid.N; t++) if (own[t] >= 0) { if (keep[t] || (left.get(own[t]) || 0) < size.get(own[t]) * 0.6) q.push(t); else next[t] = -1; }
  for (let k = 0; k < q.length; k++) for (const x of grid.nb[q[k]]) if (own[x] >= 0 && next[x] < 0) { next[x] = next[q[k]]; q.push(x); }
  for (let t = 0; t < grid.N; t++) if (own[t] >= 0 && next[t] < 0) next[t] = own[t];
  // 잘록한 목이 잘려 두 덩이로 나뉜 관할은 처음 모양으로 되돌림
  for (let n = 0; n < 3; n++) { let cut = false; const seen = new Uint8Array(grid.N); cities.forEach((c, i) => { if (own[c.tile] !== i || next[c.tile] !== i) return; const r = [c.tile]; seen[c.tile] = 1; for (let k = 0; k < r.length; k++) for (const x of grid.nb[r[k]]) if (next[x] === i && !seen[x]) { seen[x] = 1; r.push(x); } });
    const bad = new Set(); for (let t = 0; t < grid.N; t++) if (next[t] >= 0 && !seen[t]) bad.add(next[t]); for (let t = 0; t < grid.N; t++) if (bad.has(own[t]) && next[t] !== own[t]) { next[t] = own[t]; cut = true; } if (!cut) break; }
  return next;
}

// 새 도시가 생기면 관할 구역을 다시 나눔
export function redistrict(s, grid) {
  s.district = Int16Array.from(trimDistricts(grid, districts(grid, s.castles, (i) => s.owner?.[i] ?? -1), s.castles));
}

// ── 새 판: 기존 게임 설정(나라·장수·지역 병력)을 칸 지도와 도시로 옮김 ──
export function createHex14(world, base, fill = null) { // fill: 성을 다 세운 뒤 빈 땅의 주인을 정하는 곳 (세계 정복 → worldStart.js)
  const grid = buildGrid(world);
  const regOwner0 = (t) => { const o = base.regions[grid.region[t]]?.owner; return o === null || o === undefined ? -1 : o; };
  // 역사 강역(상자)이 있는 판: 칸 하나하나를 그 칸 경위도가 든 가장 작은 상자의 나라로 — 지역(큰 덩어리) 단위보다 국경이 실제에 가깝게
  const scnN = getScenario(base.scenarioId)?.nations || [];
  const boxes = [];
  // 세계 지도만 (지역사는 지역 단위 경계가 더 자연스러움 — 칸 단위로 하면 상자 모양 국경이 됨)
  if (world.geo?.whole) base.nations.forEach((n, i) => { if (n.alive) for (const b of scnN[i]?.area || []) boxes.push([b, (b[2] - b[0]) * (b[3] - b[1]), i]); });
  const tileOwn = new Int16Array(grid.N).fill(-2);
  // 강역 상자를 경위도 10도 칸에 나눠 담음 (칸마다 상자 전체를 훑지 않게, 순서는 그대로라 결과 같음)
  const boxBins = new Map();
  boxes.forEach(([[w, s0, e, nn]], bi) => { for (let x = Math.floor(w / 10); x <= Math.floor(e / 10); x++) for (let y = Math.floor(s0 / 10); y <= Math.floor(nn / 10); y++) { const k = x * 1000 + y; if (!boxBins.has(k)) boxBins.set(k, []); boxBins.get(k).push(bi); } });
  const regOwner = (t) => {
    if (!boxes.length || !world.geo) return regOwner0(t);
    if (tileOwn[t] !== -2) return tileOwn[t];
    const [lon0, lat0] = world.geo.toLL(...grid.center(t));
    // 국경이 상자 모서리처럼 일직선이 되지 않게 살짝 흔들어서 판정
    const jw = world.geo.whole ? 1 : 0.25; // 지역사(칸이 잘음)는 조금만
    const lon = lon0 + (Math.sin(lat0 * 1.3 + lon0 * 0.4) * 0.7 + Math.sin(lat0 * 3.1 - lon0 * 2.2) * 0.35) * jw;
    const lat = lat0 + (Math.sin(lon0 * 1.1 - lat0 * 0.7) * 0.5 + Math.sin(lon0 * 2.9 + lat0 * 1.9) * 0.25) * jw;
    let best = -1, ba = Infinity;
    for (const bi of boxBins.get(Math.floor(lon / 10) * 1000 + Math.floor(lat / 10)) || []) { const [[w, s0, e, nn], a, i] = boxes[bi]; if (a < ba && lon >= w && lon <= e && lat >= s0 && lat <= nn) { ba = a; best = i; } }
    // 상자 밖이면 지역 주인 (단, 그 지역 주인이 강역 상자를 가진 나라면 상자 밖 땅은 중립)
    if (best < 0) { const r = regOwner0(t); best = r >= 0 && (scnN[r]?.area?.length) ? -1 : r; }
    return (tileOwn[t] = best);
  };
  const picks = pickCities(world, grid, base, boxes.length && world.geo ? regOwner : null);
  const capTaken = new Set(picks.filter((x) => x.capitalOf !== undefined).map((x) => x.capitalOf));
  const castles = picks.map((p, id) => {
    // 수도는 나라마다 하나만 (같은 지역에 성이 여럿이어도 ♛가 여러 개 붙지 않게)
    let capOf = p.capitalOf ?? -1;
    if (capOf < 0 && !picks.some((x) => x.capitalOf !== undefined && base.nations[x.capitalOf]?.capital === grid.region[p.tile])) capOf = base.nations.findIndex((n) => n.alive && n.capital === grid.region[p.tile] && !capTaken.has(n.id));
    if (capOf >= 0) capTaken.add(capOf);
    const owner = capOf >= 0 ? capOf : regOwner(p.tile);
    const pass = p.kind === 'pass';
    return { id, tile: p.tile, region: grid.region[p.tile], name: p.name, kind: p.kind, owner: owner === -1 ? null : owner, troops: 0, dur: pass ? 6000 : 3000, maxDur: pass ? 6000 : 3000, pop: 0, capital: capOf >= 0, bandit: null };
  });
  // 관할 구역: 나라 땅(역사 강역)은 그 나라 성이 먼저 맡음
  const hasCastle = new Set(castles.map((c) => c.owner).filter((o) => o !== null));
  const landOwner0 = (i) => { const o = regOwner(i); return hasCastle.has(o) ? o : -1; };
  // 저물어 가는 큰 나라(시나리오의 wane: { 나라: 남길 성 수 }): 수도에서 먼 성은 통제를 잃은 빈 성으로 — 시작부터 천하를 거의 다 쥐어 판이 바로 끝나지 않게
  const lost = new Set(), wane = getScenario(base.scenarioId)?.wane;
  let landOwner = landOwner0;
  if (wane) {
    const d0 = districts(grid, castles, landOwner0);
    for (const [nm, keep] of Object.entries(wane)) {
      const nid = scnN.findIndex((n) => n.name === nm), mine = castles.filter((c) => c.owner === nid && c.kind !== 'pass'), cap = mine.find((c) => c.capital);
      if (!cap) continue;
      for (const c of mine.sort((a, b) => grid.dist(a.tile, cap.tile) - grid.dist(b.tile, cap.tile)).slice(keep)) { lost.add(c.id); c.owner = null; }
    }
    landOwner = (i) => (lost.has(castles[d0[i]]?.id) ? -1 : landOwner0(i));
  }
  const district = districts(grid, castles, landOwner);
  // 지역의 병력·인구를 그 지역 성 칸이 속한 도시로 모음
  world.regions.forEach((wr, r) => {
    const t = grid.castleTile[r];
    if (wr.sea || t < 0) return;
    const c = castles[district[t]];
    if (!c) return;
    const reg = base.regions[r];
    c.pop += reg.pop || 0;
    if ((reg.owner ?? null) === c.owner) c.troops += reg.troops || 0;
    if (reg.bandit && c.owner === null) c.bandit = reg.bandit;
  });
  for (const c of castles) {
    if (c.kind === 'pass') { c.troops = Math.max(c.troops, 3000); c.pop = 0; }
    else {
      c.pop = picks[c.id].pop ?? Math.round(Math.min(130, 25 + c.pop * 0.35));
      if (c.capital) c.pop += 15;
      if (c.owner === null) c.troops = Math.round(Math.min(45000, Math.max(c.troops, 18000 + c.pop * 180)) / 100) * 100; // 빈 성(중립): 인구에 따라 1.8만~4.5만
      else c.troops = Math.max(c.troops, c.capital ? 8000 : 3000); // 지역 병력이 다른 성으로 모여 빈 성이 되지 않게
    }
  }
  // 삼국지: 넓은 변방 성에만 병력이 몰리고 낙양·건업 같은 요지가 텅 비지 않게, 나라 병력의 절반은 인구에 따라 나눔
  if (/^threekingdoms/.test(base.scenarioId)) for (const n of base.nations) {
    const mine = castles.filter((c) => c.owner === n.id && c.kind !== 'pass'), all = mine.reduce((a, c) => a + c.troops, 0), men = mine.reduce((a, c) => a + c.pop, 0);
    for (const c of mine) c.troops = Math.max(c.capital ? 8000 : 3000, Math.round((c.troops + (all * c.pop) / men) / 200) * 100);
  }
  // 땅: 그 칸이 속한 도시의 주인 (시작할 때 관할 구역이 통째로 그 나라 땅)
  const owner = new Int16Array(grid.N).fill(-1); // 칸 주인(-1 = 없음). 숫자 배열이라 날마다 상태를 복사할 때 빠름
  // 단, 그 칸의 지역이 실제로 그 나라 땅(역사 강역)일 때만 — 성이 드문 빈 땅(사막·초원)까지 통째로 칠해지지 않게. 나머지는 시간이 지나며 넓어짐
  for (let i = 0; i < grid.N; i++) if (grid.passable(i)) owner[i] = landOwner(i);
  const shape = trimDistricts(grid, district, castles); for (let i = 0; i < grid.N; i++) if (shape[i] !== district[i] && owner[i] >= 0) owner[i] = castles[shape[i]].owner ?? -1; // 다듬은 칸은 새로 맡은 성의 나라 땅
  for (const c of castles) owner[c.tile] = c.owner === null ? -1 : c.owner;
  // 항구: 바닷길이 3칸 안에 닿는 도시
  // 둘레 n칸 안에 조건에 맞는 칸이 있나 (지도 전체를 훑지 않고 이웃을 따라 n겹만 봄)
  const within = (t0, n, ok) => { let ring = [t0]; const seen = new Set(ring); if (ok(t0)) return 0; for (let d = 1; d <= n; d++) { const nx = []; for (const t of ring) for (const j of grid.nb[t]) if (!seen.has(j)) { seen.add(j); if (ok(j)) return d; nx.push(j); } ring = nx; } return Infinity; };
  for (const c of castles) c.port = c.kind !== 'pass' && within(c.tile, 3, (t) => grid.water[t]) <= 3;
  // 항구가 하나도 없는 땅덩어리(큰 섬 등)는 바다에 가장 가까운 성을 항구로 — 배로 오갈 수 없는 고립된 성이 생기지 않게
  {
    const comp = new Int32Array(grid.N).fill(-1); let nc = 0;
    for (const c of castles) { if (comp[c.tile] >= 0) continue; const q = [c.tile]; comp[c.tile] = nc; for (let k = 0; k < q.length; k++) for (const j of grid.nb[q[k]]) if (comp[j] < 0 && grid.passable(j)) { comp[j] = nc; q.push(j); } nc++; }
    for (let k = 0; k < nc; k++) {
      const cs = castles.filter((c) => comp[c.tile] === k && c.kind !== 'pass');
      if (!cs.length || cs.some((c) => c.port)) continue;
      const coast = (c) => within(c.tile, 12, (t) => grid.water[t]); // 12칸 안에 바다가 있어야 항구로 쓰므로 그만큼만
      const best = cs.map((c) => [c, coast(c)]).sort((a, b) => a[1] - b[1])[0];
      if (best && best[1] < 12) best[0].port = true;
    }
  }
  // 난이도: 컴퓨터 나라 성의 처음 병력 보정 (쉬움 ×0.85, 어려움 ×1.2) — 중립 성은 그대로
  const dTroops = DIFFICULTY[base.opts?.difficulty]?.troops || 1;
  if (dTroops !== 1) for (const c of castles) if (c.owner !== null && (c.owner !== base.playerId || base.spectator)) c.troops = Math.round((c.troops * dTroops) / 100) * 100;
  const meTroops = !base.spectator && DIFFICULTY[base.opts?.difficulty]?.me?.troops;
  if (meTroops) for (const c of castles) if (c.owner === base.playerId) c.troops = Math.round((c.troops * meTroops) / 100) * 100;
  fill?.({ base, castles, owner, shape, grid, world });
  const generals = {};
  for (const g of Object.values(base.generals)) {
    if (g.status !== 'active' || g.nation === null || g.nation === undefined) continue;
    const t = grid.castleTile[g.region] ?? -1;
    const mine = castles.filter((x) => x.owner === g.nation);
    if (!mine.length) continue;
    const c = t >= 0 ? mine.reduce((a, b) => (grid.dist(b.tile, t) < grid.dist(a.tile, t) ? b : a)) : mine[0];
    generals[g.id] = { id: g.id, pool: !g.pool || g.pool === 'ruler' || g.pool.startsWith('tk') ? base.nations[g.nation]?.pools?.[0] || g.pool : g.pool, name: g.name, war: g.war, lead: g.lead, intel: g.intel, pol: g.pol, traits: g.traits || [], nation: g.nation, castle: c.id, unit: null, status: 'active', ruler: base.nations[g.nation]?.ruler === g.id || undefined };
  }
  settle(world, grid, castles, base.nations); // 지어낸 지도: 성마다 어느 사람들의 성인지 (모양을 고를 때 씀)
  const nations = base.nations.map((n) => ({ id: n.id, name: n.name, color: n.color, alive: n.alive && castles.some((c) => c.owner === n.id), isPlayer: n.isPlayer, gold: n.gold, horde: !!n.horde, pools: n.pools || [] }));
  const st = {
    mode: 'hex14', version: 14, mapV: world.mapV, scenarioId: base.scenarioId, seed: base.seed, opts: base.opts, playerId: base.playerId, spectator: base.spectator,
    startYear: getScenario(base.scenarioId)?.startYear ?? 200, turn: 1, day: 0, nations, generals, castles, owner, district: Int16Array.from(shape), trimD: 1, units: [], nextUnit: 1, log: [], fx: [], rs: base.rs || 1, over: null,
  };
  initGov(st, makeRng(`gov0:${base.seed}`)); ensureTraits(st);
  st.traitW = mapTraitWeights(st, grid); // 공적 특성 후보를 지도에 맞게 (사막·동토가 없는 지도엔 「풍토」가 덜 나옴)
  // 「역사 능력치」를 껐을 때: 처음 특성도 지도에 맞춰 다시 뽑음 (지도에 안 맞는 특성을 들고 시작하지 않게)
  if (!st.opts?.histStats) for (const g of Object.values(st.generals)) if (!g.boss && g.status !== 'gone') g.traits = randomTraits(makeRng(`trait14:${base.seed}:${g.id}`), st.traitW);
  rollWeather(st, grid);
  // 촘촘한 지역 지도(칸이 30km보다 작음)는 부대가 칸 단위로 더 빨리 움직여 실제 하루 거리를 맞춤
  st.kmScale = Math.min(2, 30 / kmOf(getScenario(base.scenarioId)));
  st.start = base.stats || null; // 업적용: 시작 국력 순위·섬 출발
  st.playerStart = castles.filter((c) => c.owner === base.playerId && c.kind !== 'pass').length; // 작은 나라로 시작하면 숨 돌릴 틈이 김
  fixCapitals(st, true); setPerks(st, grid); initItems(st); initBonds(st);
  return st;
}

// 도시 관할 칸 목록 (state.district에서 만들어 둠)
const distCache = new WeakMap();
export function districtTiles(s) {
  let m = distCache.get(s.district);
  if (!m) {
    m = s.castles.map(() => []);
    s.district.forEach((c, t) => { if (c >= 0) m[c].push(t); });
    distCache.set(s.district, m);
  }
  return m;
}

// ── 도우미 ──
export const unitAt = (s) => {
  const m = new Map();
  for (const u of s.units) m.set(u.tile, u);
  return m;
};
const castleAt = (s) => {
  const m = new Map();
  for (const c of s.castles) m.set(c.tile, c);
  return m;
};
// 적인가: 다른 나라이면서 동맹·정전이 아님 (주인 없는 성은 모두의 적)
export const enemy = (s, a, b) => a !== b && (a === null || b === null || a === -1 || b === -1 || a === undefined || b === undefined || !pactOf(s, a, b));
export const log = (s, text, kind = 'info', nations = []) => {
  s.logN = (s.logN || 0) + 1;
  s.log.unshift({ n: s.logN, turn: s.turn, day: s.day, text: fixJosa(text), kind, nations });
  if (s.log.length > 200) s.log.length = 200;
};
export const gensOf = (s, ids) => ids.map((id) => s.generals[id]).filter(Boolean);
const leader = (s, u) => gensOf(s, u.gens)[0] || { name: '?' }; // 부대의 이름과 얼굴: 맨 앞 장수
export const headFirst = (s, ids) => { const k = ids.findIndex((id) => s.generals[id]?.ruler); return k > 0 ? [ids[k], ...ids.filter((_, i) => i !== k)] : ids; }; // 군주가 함께 나가면 늘 군주의 부대
const has = (g, t) => t14([g], t) > 0;
// 의술: 잃은 병사 가운데 이만큼은 다쳤을 뿐이라 쉬면 돌아옴
// 의원: 우리 성의 의원에서 10칸 안이면 단계마다 10%가 다쳤다 돌아옴 (가장 좋은 의원 하나)
const clinicAt = (s, grid, u) => { let b = 0; for (const c of s.castles) if (c.bld?.clinic && c.owner === u.nation && grid.dist(c.tile, u.tile) <= 10 * (grid.k || 1)) b = Math.max(b, bl(c, 'clinic')); return b * 0.1; };
function wound(s, grid, u, loss) { if (!(loss > 0) || u.outlaw) return; const v = t14(gensOf(s, u.gens), '의술') + rm(s, u.nation, 'heal') + clinicAt(s, grid, u); if (v) u.wounded = (u.wounded || 0) + loss * v; }
const has14 = (s, u, t) => gensOf(s, u.gens).some((g) => has(g, t));
// 부대의 힘: 공격 = 무력 · 성벽 깎기와 방어 = 통솔 · 계략 = 지력 (저마다 부대에서 가장 높은 장수의 것)
export const unitStats = (s, u) => {
  const gs = gensOf(s, u.gens);
  const best = (k) => (gs.length ? Math.max(...gs.map((g) => g[k])) : 30); // 대장을 잃은 부대는 약함
  // 부장 보좌: 부장 하나마다 공격·방어 +8% (둘까지). 같은 장수를 겹치기보다 서로 다른 능력이 채워질 때 훨씬 세짐
  const aid = 1 + 0.08 * Math.min(2, Math.max(0, gs.length - 1));
  // 특성: 명장·맹장 공격↑, 책략 계략↑, 보좌는 부장일 때만
  const aide = gs.length > 1 ? t14(gs, '보좌') : 0;
  const ta = 1 + aide + t14(gs, '명장') + t14(gs, '맹장') + t14(gs, '고무') / 3 + rm(s, u.nation, 'atk'), td = Math.max(0.3, 1 + aide + rm(s, u.nation, 'def')); // 고무: 북돋운 병사가 더 세게 침
  const team = (gs.length > 1 && bonded(gs) ? 1 + BOND : 1) * (gs.length >= 3 ? 1 + rm(s, u.nation, 'trio') : 1); // 의형제 · 카드 「삼군」
  const hit = aid * ta * team * (gs.length === 1 ? 1 + rm(s, u.nation, 'solo') : 1);
  return { atk: (40 + best('war')) * hit, ram: (40 + best('lead')) * hit, def: (40 + best('lead')) * aid * td * team, wit: (40 + best('intel')) * (1 + t14(gs, '책략')) };
};
// 장수 부르기: 다른 내 성의 장수가 병력을 이끌고 이 성으로 행군해 옴
export function summonGeneral(s, grid, gid, toCid, troops) {
  const g = s.generals[gid], to = s.castles[toCid];
  if (!g || g.status !== 'active' || g.castle === null || g.castle === undefined || g.castle === toCid) return { ok: false, msg: '소환할 수 없는 장수입니다.' };
  if (to.owner !== g.nation) return { ok: false, msg: '내 성으로만 소환할 수 있습니다.' };
  const r = sortie(s, grid, g.castle, [gid], Math.max(1000, troops));
  if (!r.ok) return r;
  r.unit.transfer = true; // 장수 옮기기: 싸우러 가는 부대가 아님 (지도에서 다르게 보이고, 위험한 길은 돌아감)
  const o = order(s, grid, r.unit, 'castle', toCid);
  if (!o.ok) { s.castles[r.unit.home].troops += r.unit.troops; s.units = s.units.filter((x) => x !== r.unit); g.castle = r.unit.home; g.unit = null; return { ok: false, msg: '해당 성까지 이동 경로가 없습니다.' }; }
  return { ok: true, unit: r.unit, msg: `${g.name}이(가) ${fmtTroops(r.unit.troops)}을(를) 이끌고 ${to.name}(으)로 출발` };
}
// 부대 나누기: 장수 하나를 떼어 병력을 머릿수만큼 나눠 옆 칸에 세움
// 들판 어디서든 공성병기를 만듦 (금 5천, 바로) — 성을 함락하면 부서짐
export function buildSiege(s, uid) {
  const u = s.units.find((x) => x.id === uid);
  if (!u) return { ok: false, msg: '부대가 없습니다.' };
  if (u.siege) return { ok: false, msg: '이미 공성병기를 보유 중입니다.' };
  const cost = siegeCost(s, u.nation, u.gens);
  if (s.nations[u.nation].gold < cost) return { ok: false, msg: `금 부족 (${fmtGold(cost)} 필요)` };
  s.nations[u.nation].gold -= cost;
  u.siege = true;
  return { ok: true, msg: '⚙️ 공성병기 제작 완료 (성벽 피해 5배 · 이동 속도 감소 · 야전에 약함 · 함락 시 소모)' };
}
// 모두 나누기: 장수마다 한 부대씩, 병력은 똑같이
export function splitAll(s, grid, uid) {
  const u = s.units.find((x) => x.id === uid);
  if (!u || u.gens.length < 2) return { ok: false, msg: '장수가 2명 이상인 부대만 분리할 수 있습니다.' };
  const n0 = u.gens.length;
  let made = 0;
  // 남은 장수 수로 나누면 매번 똑같은 몫이 떨어져 나감
  for (const gid of u.gens.slice(1)) {
    if (!splitUnit(s, grid, uid, gid).ok) break;
    made++;
  }
  return made ? { ok: true, msg: `부대를 ${made + 1}개로 분리했습니다${made + 1 < n0 ? ' (인접한 빈칸이 부족해 일부만)' : ''}` } : { ok: false, msg: '인접한 빈칸이 없습니다.' };
}
export function splitUnit(s, grid, uid, gid) {
  const u = s.units.find((x) => x.id === uid);
  if (!u || u.gens.length < 2 || !u.gens.includes(gid)) return { ok: false, msg: '장수가 2명 이상인 부대만 분리할 수 있습니다.' };
  const occ = unitAt(s);
  const spot = grid.nb[u.tile].find((t) => (grid.passable(t) || (grid.sea[t] && grid.sea[u.tile])) && !occ.has(t) && !s.castles.some((c) => c.tile === t));
  if (spot === undefined) return { ok: false, msg: '인접한 빈칸이 없습니다.' };
  const part = Math.round(u.troops / u.gens.length);
  u.troops -= part;
  u.max = Math.max(u.troops, Math.round(u.max * (1 - 1 / u.gens.length)));
  u.gens = u.gens.filter((x) => x !== gid);
  const v = { ...u, id: s.nextUnit++, gens: [gid], troops: part, max: part, tile: spot, path: [], order: null, mp: 0, wait: 0, cds: undefined, siege: undefined, guard: 0 };
  s.generals[gid].unit = v.id;
  s.units.push(v);
  return { ok: true, unit: v, msg: `${s.generals[gid].name} 부대 ${fmtTroops(part)} 갈라짐` };
}
// 지휘 한도: 가장 통솔 높은 장수 5천+통솔×500 (통솔 70이면 4만), 부장은 절반씩 — 큰 군대는 통솔 높은 장수라야 이끎
// 부대 합치기: 맞붙은 우리 부대 둘을 하나로 (장수 셋까지, 지휘 한도 안에서). u의 명령을 이어 감
export const canMerge = (s, grid, u, o) => !!u && !!o && u !== o && !u.dead && !o.dead && u.nation === o.nation && !u.routed && !o.routed && !u.outlaw && !o.outlaw
  && grid.nb[u.tile].includes(o.tile) && u.gens.length + o.gens.length <= 3 && u.troops + o.troops <= commandCap(s, [...u.gens, ...o.gens]);
export function mergeUnits(s, grid, u, o) {
  if (!canMerge(s, grid, u, o)) return { ok: false, msg: '인접한 부대끼리만 합류 가능 (장수 3명·지휘 한도 이내)' };
  const n = u.troops + o.troops, gs = lineUp(gensOf(s, [...u.gens, ...o.gens])), cds = { ...o.cds, ...u.cds };
  Object.assign(u, { morale: (u.morale * u.troops + o.morale * o.troops) / n, troops: n, max: (u.max || 0) + (o.max || 0), gens: headFirst(s, gs.map((g) => g.id)), mp: Math.min(u.mp, o.mp), siege: u.siege || o.siege, navy: u.navy || o.navy, ships: Math.max(+u.ships || 0, +o.ships || 0) || undefined });
  for (const k in cds) cds[k] = Math.max(u.cds?.[k] || 0, o.cds?.[k] || 0);
  if (Object.keys(cds).length) u.cds = cds;
  if (o.wounded) u.wounded = (u.wounded || 0) + o.wounded;
  for (const g of gs) g.unit = u.id;
  o.dead = true; s.units = s.units.filter((x) => x !== o);
  for (const x of s.units) if (x.order?.kind === 'unit' && x.order.id === o.id) x.order = { ...x.order, id: u.id };
  return { ok: true, unit: u, msg: `${gs.map((g) => g.name).join('·')} — 부대 합류 완료 (${fmtTroops(n)})` };
}
export const commandCap = (s, gids) => {
  const gs = gensOf(s, gids);
  const caps = gs.map((g) => 5000 + g.lead * 500).sort((a, b) => b - a);
  const mil = gs[0] && hasPolicy(s, gs[0].nation, 'military') ? 1.2 : 1; // 군비 확장: 지휘 한도 +20%
  return caps.length ? Math.round((caps[0] + caps.slice(1).reduce((a, c) => a + c * 0.5, 0)) * (mil + rm(s, gs[0].nation, 'cap'))) : 0;
};
export const speedOf = (s, u) => (gensOf(s, u.gens).some((g) => has(g, '기마')) ? 1.0 : 0.75) * (1 + t14(gensOf(s, u.gens), '신속')) * (1 + rm(s, u.nation, 'speed') + (hasPolicy(s, u.nation, 'post') ? 0.08 : 0)) * (u.siege ? 1 - 0.25 * dragOf(s, u) : 1) * (u.routed ? 1.2 : 1) * (u.dash > s.turn * DAYS + s.day ? 1.25 : 1) * (u.rush > s.turn * DAYS + s.day ? 2 : 1) * (u.gens.length === 1 && rm(s, u.nation, 'solo') ? 1.15 : 1) * ((u.scout || u.siteBack) && u.troops <= SCOUT_LIGHT ? SCOUT_SPEED : 1) * (s.kmScale || 1); // 하루에 평지 0.75칸 (기마 1칸), 공성병기를 끌면 느림
// 칸 하나를 지나는 데 드는 이동력. 날씨는 화면에 보이는 대로: 눈이 쌓인 만큼 최대 +45%, 젖은 만큼 최대 +18%, 불어난 강은 건너기 더 힘들고 꽁꽁 언 강은 그냥 건넘
export const moveCost = (grid, from, to, s, u) => {
  if (grid.sea?.[to]) return u && (u.ships >= 3 || hasPolicy(s, u.nation, 'navy')) ? 1 / 1.25 : 1; // 바다는 평지만큼 (큰 선단·수군 육성은 빠름)
  const g = s ? groundAt(s, grid, to) : null, m = u && s.rogue && u.nation === s.playerId ? s.rogue.m : null, lost = u && mazeOn(s, u, to) ? 1.6 : 1; // 팔진도: 우리 땅에서 헤매는 적
  if (m?.glide) return m.sky || !g ? 1 : 1 + 0.45 * g.snow + 0.18 * g.wet; // 카드 「축지법」: 산·숲·강을 평지처럼
  const tr = grid.terrain[to], cross = grid.river[to] && !grid.river[from] && !(g && g.snow >= FROZEN) ? (g && g.wet >= 0.5 ? 1.6 : 0.8) : 0;
  const gs = u ? gensOf(s, u.gens) : null, wild = m?.sky ? 0 : u ? 1 - t14(gs, '풍토') / 2.5 : 1;
  let c = (COST[tr] || 1.2) + (u && cross ? cross * (1 - Math.min(1, t14(gs, '도하'))) : cross);
  if (u && grid.river[to] && gs.some((x) => has(x, '수군'))) c *= 0.6; // 수군 장수는 강을 따라 빠름
  if (u && (tr === T.MOUNTAIN || tr === T.HILLS)) c *= 1 - t14(gs, '산악') / 2;
  if (u && (tr === T.DESERT || tr === T.TUNDRA)) c *= wild;
  if (u && s.district) { const D = s.castles[s.district[to]]; if (D && D.owner === u.nation && D.bld?.station) c /= 1 + 0.25 * bl(D, 'station'); } // 역참 있는 우리 도시 땅은 빠름
  return (g ? c * (1 + (0.45 * g.snow + 0.18 * g.wet) * wild) : c) * lost; // 풍토: 눈밭·진흙에도 덜 느려짐
};
// 길을 고를 때의 값 (카드 「축지법」이면 어디든 평지 값)
export const wayCost = (s, nation, grid, from, to) => (s.rogue && nation === s.playerId && s.rogue.m?.glide ? 1 : moveCost(grid, from, to));
// 카드 덕에 이 상대에게 더 주는 피해 (더하는 값): 추격령·매복·천문
export const cardHit = (s, grid, u, t) => { const m = s.rogue && (u.nation === s.playerId ? s.rogue.m : s.rogue.foe?.[u.nation]?.m); if (!m) return 0; const tr = grid.terrain[t.tile]; return (m.field || 0) + (m.chase && (t.routed || t.morale < 60) ? m.chase : 0) + (m.wood && (s.owner[t.tile] === u.nation || tr === T.FOREST || tr === T.HILLS || tr === T.MOUNTAIN) ? m.wood : 0) + (m.sky && (weatherAt(s, grid, t.tile) === 'rain' || weatherAt(s, grid, t.tile) === 'snow') ? m.sky : 0); };
// 카드 「팔진도」: 우리 도시 땅에 들어온 적은 헤매며 약해짐
export const MAZE = 0.75; // 헤매는 적이 주는 피해
export const mazeOn = (s, u, tile) => !!(s.rogue?.m?.maze && !s.spectator && u.nation !== s.playerId && s.castles[s.district?.[tile]]?.owner === s.playerId && enemy(s, u.nation, s.playerId));
// 땅, 얕은 바다(뭍에서 3칸)는 누구나 · 깊은 바다는 항구에서 나온 부대만
const canGo = (grid, t, navy) => grid.passable(t) || grid.water[t] || (navy && grid.sea[t]);
export const dateOf = (s, startYear = 200) => {
  // 한 턴 = 10일: 상순·중순·하순
  const t = s.turn - 1, m = Math.floor(t / 3) % 12, y = startYear + Math.floor(t / 36);
  return `${y}년 ${m + 1}월 ${['상순', '중순', '하순'][t % 3]}`;
};

// 작은 우선순위 큐
function heap() {
  const k = [], v = [];
  return {
    size: () => k.length,
    push(key, val) {
      let i = k.length;
      k.push(key); v.push(val);
      while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= k[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; }
    },
    pop() {
      const top = v[0], lk = k.pop(), lv = v.pop();
      if (k.length) {
        k[0] = lk; v[0] = lv;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < k.length && k[l] < k[m]) m = l;
          if (r < k.length && k[r] < k[m]) m = r;
          if (m === i) break;
          [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m;
        }
      }
      return top;
    },
  };
}

// 길찾기 (A*): 지나갈 수 없는 칸·다른 부대가 있는 칸은 피함 (목표 칸은 허용)
// 길찾기용 작업 공간: 칸 수만큼의 숫자 배열을 지도마다 한 번 만들어 두고 다시 씀 (부를 때마다 Map을 만들지 않게)
const pathWork = new WeakMap();
// safe: 장수 옮기기처럼 싸우러 가는 게 아닌 부대 — 적 부대 둘레 2칸과 적 땅은 비싼 길로 쳐서 돌아감
const dangerMap = (s, grid, nation) => {
  const d = new Uint8Array(grid.N);
  for (const u of s.units) {
    if (!enemy(s, nation, u.nation)) continue;
    d[u.tile] = 1; for (const a of grid.nb[u.tile]) { d[a] = 1; for (const b of grid.nb[a]) d[b] = 1; }
  }
  return d;
};
// jam: 우리 부대에 막혔을 때 돌아갈 길 찾기 — 1 멈춰 선 우리 부대 칸을, 2 움직이는 부대까지 모두 비싼 길로 침
export function findPath(s, grid, from, to, nation, navy = false, safe = false, jam = 0) {
  if (from === to) return [];
  let W = pathWork.get(grid);
  if (!W) { W = { g: new Float64Array(grid.N), prev: new Int32Array(grid.N), mark: new Int32Array(grid.N), shut: new Int32Array(grid.N), gen: 0 }; pathWork.set(grid, W); }
  const gen = ++W.gen, gS = W.g, prev = W.prev, mark = W.mark, shut = W.shut;
  const occ = unitAt(s);
  const danger = safe ? dangerMap(s, grid, nation) : null;
  // 성 자리 → 성 (성 자리는 안 움직임, 주인은 그때그때 봄)
  const cas = castleTiles(s, grid);
  const open = heap();
  open.push(0, from);
  gS[from] = 0; mark[from] = gen; prev[from] = -1;
  let it = 0, found = false;
  while (open.size() && it++ < 40000) {
    const cur = open.pop();
    if (cur === to) { found = true; break; }
    if (shut[cur] === gen) continue;
    shut[cur] = gen;
    const gc = gS[cur];
    for (const nx of grid.nb[cur]) {
      if (!canGo(grid, nx, navy)) continue;
      const u = occ.get(nx);
      if (nx !== to) {
        if (u && u.nation !== nation) continue;
        const ci = cas[nx];
        if (ci >= 0 && s.castles[ci].owner !== nation) continue; // 남의 성은 지나갈 수 없음 (공격 목표일 때만 들어감)
      }
      // 빠른 길로 가되, 목표 바로 옆(싸울 자리)은 땅을 고름 — 물 위에서 싸우면 약하므로 상륙해서 침
      const board = grid.sea[nx] && nx !== to && grid.dist(nx, to) === 1 ? 4 : grid.sea[nx] !== grid.sea[cur] ? 0.5 : 0;
      const ng = gc + wayCost(s, nation, grid, cur, nx) + board + (u ? (jam && (jam > 1 || !u.path.length) ? 9 : 2) : 0) + (danger ? (danger[nx] ? 8 : 0) + (s.owner[nx] >= 0 && s.owner[nx] !== nation && enemy(s, nation, s.owner[nx]) ? 2 : 0) : 0);
      if (mark[nx] !== gen || ng < gS[nx]) {
        mark[nx] = gen; gS[nx] = ng; prev[nx] = cur;
        open.push(ng + grid.dist(nx, to), nx);
      }
    }
  }
  if (!found && mark[to] !== gen) return null;
  const path = [to];
  while (path[path.length - 1] !== from) path.push(prev[path[path.length - 1]]);
  path.pop();
  return path.reverse();
}
const castleTileCache = new WeakMap();
function castleTiles(s, grid) {
  let c = castleTileCache.get(grid);
  if (!c || c.n !== s.castles.length) { const a = new Int32Array(grid.N).fill(-1); s.castles.forEach((x, i) => { a[x.tile] = i; }); c = { n: s.castles.length, a }; castleTileCache.set(grid, c); }
  return c.a;
}

// ── 출진: 성에서 장수와 병력을 뽑아 부대를 만듦 ──
export const SIEGE_COST = 5000; // 공성병기(충차·투석기) 동반 비용
export const siegeCost = (s, nid, gens = null) => Math.round((SIEGE_COST * (1 - rm(s, nid, 'siegeCut')) * (1 - (gens?.length ? t14(gensOf(s, gens), '공병') : 0))) / 100) * 100; // 공병: 싸게 만듦
export const dragOf = (s, u) => 1 - t14(gensOf(s, u.gens), '공병'); // 공병이 있으면 공성병기를 끌어도 덜 느려지고 덜 약해짐
// 출진 비용: 병사 1명당 0.5금(군비 확장 정책이면 절반) + 공성병기
export const sortieCost = () => 0; // 출진 비용 없음
// 금으로 감당할 수 있는 출진 병력
export const sortieAfford = () => 1e9;
export function sortie(s, grid, castleId, gids, troops, siege = false, toward = null) {
  const c = s.castles[castleId]; gids = headFirst(s, gids);
  const gs = gids.map((id) => s.generals[id]);
  if (!gs.length || gs.some((g) => !g || g.castle !== castleId || g.nation !== c.owner)) return { ok: false, msg: '성에 주둔 중인 장수를 선택하세요.' };
  const cap = commandCap(s, gids);
  troops = Math.floor(Math.min(troops, cap, c.troops - Math.max(500, capHold(s, c))) / 1000) * 1000; // 병력은 천 단위
  if (troops < 1000) return { ok: false, msg: '병력 부족 (성에 최소 500 주둔 필요)' };

  // 성 옆 빈 칸에 나감
  const occ = unitAt(s);
  let spot = grid.nb[c.tile].find((t) => grid.passable(t) && !occ.has(t) && !s.castles.some((x) => x.tile === t));
  // 둘레가 모두 물인 섬 성(항구): 배를 띄워 물 위로 나감 (예전엔 나갈 자리가 없어 섬 성의 병력이 영영 갇혔음 — 통일 시험에서 32만이 섬에 묶임)
  if (spot === undefined && c.port) spot = grid.nb[c.tile].find((t) => (grid.water[t] || grid.sea[t]) && !occ.has(t));
  // 갈 곳을 정하고 나가면 그쪽 문 앞에 섬 (반대쪽으로 나와 성을 돌아가지 않게)
  if (toward !== null) { const p = findPath(s, grid, c.tile, toward, c.owner, !!c.port)?.[0]; if (p !== undefined && p !== toward && !occ.has(p) && !s.castles.some((x) => x.tile === p)) spot = p; }
  if (spot === undefined) return { ok: false, msg: '성 주변에 출진할 공간이 없습니다.' };
  c.troops -= troops;
  const u = { id: s.nextUnit++, nation: c.owner, gens: gids, troops, max: troops, morale: Math.min(100, 80 + rm(s, c.owner, 'morale')), tile: spot, path: [], order: null, mp: 0, home: castleId, wait: 0, navy: !!c.port, ships: lv(c, 'shipyard') || undefined, atkB: (hasPolicy(s, c.owner, 'military') ? 1.08 : 1) * (topOf(c, 'barracks') ? 1.08 : 1), dash: topOf(c, 'station') ? s.turn * DAYS + s.day + 10 : undefined, rush: rm(s, c.owner, 'dash') ? s.turn * DAYS + s.day + rm(s, c.owner, 'dash') : undefined, siege: siege || undefined };
  for (const g of gs) { g.castle = null; g.unit = u.id; }
  s.units.push(u);
  return { ok: true, unit: u, msg: `${gs[0].name} 부대 ${fmtTroops(troops)} 출진` };
}

// 명령: tile(이동) · unit(공격) · castle(공성/입성)
export function order(s, grid, u, kind, id) {
  const tgtTile = kind === 'tile' ? id : kind === 'unit' ? s.units.find((x) => x.id === id)?.tile : s.castles[id]?.tile;
  if (tgtTile === undefined || tgtTile === null) return { ok: false, msg: '목표가 없습니다.' };
  const path = findPath(s, grid, u.tile, tgtTile, u.nation, u.navy, !!u.transfer);
  if (!path) return { ok: false, msg: '이동 경로가 없습니다.' };
  if (s.rogue && u.nation === s.playerId && (kind === 'castle' || kind === 'unit')) liftEdict(s, kind === 'castle' ? s.castles[id].owner : s.units.find((x) => x.id === id).nation);
  u.order = { kind, id };
  u.path = path;
  u.wait = 0;
  return { ok: true };
}
// 새 명령은 대기 중인 경유지를 지움
export function orderNew(s, grid, u, kind, id) {
  u.queue = []; delete u.scout; delete u.siteBack; // 손수 명령하면 자동 정찰·기연 다녀오기는 끝
  return order(s, grid, u, kind, id);
}

// 수송: 장수 없이 병력만 내 다른 성으로 (길 길이만큼 걸려 도착, 도착지를 잃으면 가까운 내 성으로)
export const absDay = (s) => s.turn * DAYS + s.day;
// 성 수용 한도: 한 성에 무한정 쌓이지 않게 (넘는 병력은 턴마다 15%씩 흩어짐 — 남는 병력은 부대로 내보내야 함)
// 수용 병력 = 성 자체 수용 + 그 성 장수 중 출진 병력을 가장 많이 데리고 나갈 수 있는 3명의 출진 병력
export const genRoom = (s, c) => (s ? Object.values(s.generals).filter((g) => g.castle === c.id && g.status === 'active').map((g) => 8000 + g.lead * 800).sort((a, b) => b - a).slice(0, 3).reduce((a, x) => a + x, 0) : 0);
export const capOf = (c, s) => (c.kind === 'pass' ? 30000 : Math.max(40000, Math.round((c.pop || 0) * 600)) + lv(c, 'wall') * 10000) + genRoom(s, c);
export const roomOf = (c, s) => Math.max(0, capOf(c, s) - c.troops);
// 지도·소식에 쓰는 편 이름: 이름난 떼(여포군·황건적)는 그 이름, 도적이 받든 깃발이 있으면 그 나라, 아니면 부대의 나라
export const sideName = (s, u) => u.band || s.nations[u.banner ?? u.nation]?.name || '적';
const whose = (s, u) => (u.band ? '' : `${s.nations[u.nation]?.name}의 `); // 기록 앞머리: 「야마토의 ○○ 부대」, 이름난 떼는 장수 이름만
// 포위: 적 부대가 성 바로 옆에 있음
export const besieged = (s, grid, c) => { // 성에 바짝 붙은 적이 수비병의 1할은 되어야 포위 (정찰대나 몇백 명 떼가 큰 성의 수송을 막지 못하게)
  let n = 0; for (const u of s.units) if (!u.scout && enemy(s, c.owner, u.nation) && grid.dist(u.tile, c.tile) <= 1) n += u.troops;
  return n > 0 && n >= c.troops * 0.1;
};
export const convoyDays = (len) => Math.max(1, Math.ceil(len / 1.5));
export function sendTroops(s, grid, fromId, toId, troops) {
  const a = s.castles[fromId], b = s.castles[toId];
  if (!a || !b || a.owner !== b.owner || a === b) return { ok: false, msg: '내 다른 성으로만 수송할 수 있습니다.' };
  if (besieged(s, grid, b)) return { ok: false, msg: `${b.name}은(는) 포위 중이라 수송할 수 없습니다. 장수를 출진시켜 지원하세요.` };
  const inbound = (s.convoys || []).filter((v) => v.to === b.id).reduce((x, v) => x + v.troops, 0);
  troops = Math.floor(Math.min(troops, a.troops - Math.max(500, capHold(s, a)), roomOf(b, s) - inbound) / 1000) * 1000;
  if (troops < 1000) return { ok: false, msg: roomOf(b, s) - inbound < 1000 ? `${b.name}은(는) 수용 한도(${fmtTroops(capOf(b, s))})에 도달했습니다.` : '보낼 병력 부족 (성에 최소 500 주둔 필요)' };
  const path = findPath(s, grid, a.tile, b.tile, a.owner, !!a.port);
  if (!path) return { ok: false, msg: '해당 성까지 이동 경로가 없습니다.' };
  const days = Math.max(1, Math.ceil(convoyDays(path.length) / (lv(a, 'station') || hasPolicy(s, a.owner, 'post') ? 2 : 1))); // 수송대: 내 땅 길로 하루 1.5칸 (부대 0.75칸보다 빠름)
  a.troops -= troops;
  s.convoys = [...(s.convoys || []), { from: a.id, to: b.id, nation: a.owner, troops, start: absDay(s), arrive: absDay(s) + days }];
  return { ok: true, msg: `🚚 ${a.name} → ${b.name} 병력 ${fmtTroops(troops)} 수송 (${days}일 뒤 도착)` };
}
// 후방 병력을 전선으로: 적 성과 먼 성의 남는 병력을 가까운 전선 성으로 한꺼번에 (버튼을 누를 때만)
// 전선 = 약조 없는 나라의 성이 6칸 안인 내 성. 장수 있는 성부터 채우고, 후방 성에는 2천(도읍 5천)씩 남김
// 네 턴 안에 약조가 끝날 나라 (그 곁의 성은 전선처럼 지킴)
const soonFoe = (s, pid, o) => o !== null && o >= 0 && o !== pid && (s.pacts || []).some((p) => p.type !== 'vassal' && ((p.a === pid && p.b === o) || (p.b === pid && p.a === o)) && p.until > s.turn && p.until - s.turn <= 4);
export function planFront(s, grid, pid) {
  const k = grid.k || 1, mine = s.castles.filter((c) => c.owner === pid && !c.founding), S = pid === s.playerId ? stages(s, grid) : [];
  // 결전 때: 적의 본진 가까운 성 넷으로 모음. 다른 성에는 지킬 만큼만 남김 (흩어진 병력으로는 본진을 못 뚫음)
  if (S.length) {
    const out = [], room = new Map(S.map((c) => [c.id, roomOf(c, s) - (s.convoys || []).filter((v) => v.to === c.id).reduce((a, v) => a + v.troops, 0)]));
    for (const c of mine.map((c) => [Math.min(...S.map((x) => grid.dist(x.tile, c.tile))), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c)) {
      if (S.includes(c) || c.kind === 'pass' || besieged(s, grid, c)) continue;
      let left = Math.floor((c.troops - Math.max(c.capital ? 5000 : 2000, roomyKeep(s, grid, c))) / 1000) * 1000;
      for (const to of S.slice().sort((a, b) => grid.dist(a.tile, c.tile) - grid.dist(b.tile, c.tile))) {
        const amt = Math.min(left, Math.floor(room.get(to.id) / 1000) * 1000); if (left < 3000 || amt < 2000) continue;
        out.push({ from: c.id, to: to.id, amt }); room.set(to.id, room.get(to.id) - amt); left -= amt;
      }
    }
    return out;
  }
  const foes = s.castles.filter((c) => c.owner !== null && c.owner >= 0 && c.owner !== pid && enemy(s, pid, c.owner)), edge = s.castles.filter((c) => soonFoe(s, pid, c.owner)); // edge: 곧 약조가 끝날 나라의 성
  const near = new Map(mine.map((c) => [c.id, Math.min(999, ...foes.map((x) => grid.dist(x.tile, c.tile)))])), eyed = new Set(edge.length ? mine.filter((c) => edge.some((x) => grid.dist(x.tile, c.tile) <= 6 * k)).map((c) => c.id) : []);
  const lead = new Set(Object.values(s.generals).filter((g) => g.nation === pid && g.status === 'active' && (g.unit === null || g.unit === undefined)).map((g) => g.castle));
  const front = mine.filter((c) => near.get(c.id) <= 6 * k && c.kind !== 'pass' && lead.has(c.id) && !besieged(s, grid, c));
  if (!front.length) return [];
  const room = new Map(front.map((c) => [c.id, roomOf(c, s) - (s.convoys || []).filter((v) => v.to === c.id).reduce((a, v) => a + v.troops, 0)]));
  const out = [];
  for (const c of mine) {
    if (near.get(c.id) <= 6 * k || eyed.has(c.id) || c.kind === 'pass' || besieged(s, grid, c)) continue;
    if (s.units.some((u) => enemy(s, pid, u.nation) && grid.dist(u.tile, c.tile) <= 6 * k)) continue; // 적 부대가 가까운 성은 그대로 지킴
    let left = Math.floor((c.troops - (c.capital ? 5000 : 2000)) / 1000) * 1000;
    if (left < 2000) continue;
    for (const to of front.slice().sort((a, b) => grid.dist(a.tile, c.tile) - grid.dist(b.tile, c.tile)).slice(0, 3)) {
      const amt = Math.min(left, Math.floor(room.get(to.id) / 1000) * 1000);
      if (amt < 2000) continue;
      out.push({ from: c.id, to: to.id, amt }); room.set(to.id, room.get(to.id) - amt); left -= amt;
      if (left < 2000) break;
    }
  }
  return out;
}
export function sendFront(s, grid, pid) {
  let n = 0, sum = 0; const to = new Set();
  for (const m of planFront(s, grid, pid)) if (sendTroops(s, grid, m.from, m.to, m.amt).ok) { n++; sum += m.amt; to.add(m.to); }
  return n ? { ok: true, msg: `🚚 ${s.final && stages(s, grid).length ? '병력' : '후방 병력'} ${fmtTroops(sum)}이 ${[...to].slice(0, 3).map((id) => s.castles[id].name).join('·')}${to.size > 3 ? ` 등 ${to.size}곳` : ''}(으)로 출발했습니다` } : { ok: false, msg: '이동할 후방 병력이 없습니다.' };
}
// 쉬는 부대: 들판에서 명령을 기다리는 부대 (공성·추격 중이거나 군단 부대는 빼고)
export const idleUnits = (s, grid, pid, march = false) => s.units.filter((u) => { // march: 스스로 나아가는 부대(연속 진격)도 셈
  if (u.nation !== pid || u.corps || u.scout || (u.march && !march) || u.routed || u.path.length || u.queue?.length || u.order?.kind === 'unit') return false;
  const c = u.order?.kind === 'castle' ? s.castles[u.order.id] : null;
  return !(c && c.owner !== pid && grid.dist(u.tile, c.tile) <= 1);
});
// 쉬는 부대를 성으로: 병력이 들어갈 자리가 있는 가까운 내 성으로 (없으면 그냥 가장 가까운 성)
export function sendHome(s, grid, pid, ids) {
  const mine = s.castles.filter((c) => c.owner === pid), room = new Map(mine.map((c) => [c.id, roomOf(c, s)]));
  let n = 0;
  for (const u of ids ? s.units.filter((x) => x.nation === pid && !x.corps && ids.includes(x.id)) : idleUnits(s, grid, pid)) { // ids: 고른 부대만 (싸우는 중이어도 물러남)
    const near = mine.slice().sort((a, b) => grid.dist(a.tile, u.tile) - grid.dist(b.tile, u.tile));
    for (const c of [...near.filter((x) => room.get(x.id) >= u.troops), near[0]]) {
      if (!c || !orderNew(s, grid, u, 'castle', c.id).ok) continue;
      room.set(c.id, room.get(c.id) - u.troops); n++; break;
    }
  }
  return n ? { ok: true, msg: `🏠 부대 ${n}개가 가까운 성으로 귀환합니다` } : { ok: false, msg: '귀환할 성이 없습니다.' };
}
function convoysDay(s, grid) {
  if (!s.convoys?.length) return;
  const now = absDay(s);
  s.convoys = s.convoys.filter((v) => {
    if (v.arrive > now) return true;
    let to = s.castles[v.to];
    if (to.owner !== v.nation) to = nearestCastle(s, grid, to.tile, v.nation);
    // 도착할 성이 포위당했으면 들어가지 못하고 가까운 다른 내 성으로
    if (to && besieged(s, grid, to)) { const alt = s.castles.filter((c) => c.owner === v.nation && c !== to && !besieged(s, grid, c)).sort((a, b) => grid.dist(a.tile, to.tile) - grid.dist(b.tile, to.tile))[0]; if (v.nation === s.playerId) log(s, `🚚 ${to.name}이(가) 포위당해 수송대가 ${alt ? alt.name + '(으)로 돌아갔습니다' : '흩어졌습니다'}.`, 'bad', [v.nation]); to = alt || null; }
    if (to) { to.troops += v.troops; if (v.nation === s.playerId) log(s, `🚚 병력 ${fmtTroops(v.troops)}이(가) ${to.name}에 도착했습니다.`, 'info', [v.nation]); }
    return false;
  });
}

// 연속 명령: 지금 명령을 마치면(도착·함락·격파) 다음 경유지로
export function orderDone(s, u) {
  const o = u.order;
  if (!o) return true;
  if (o.kind === 'tile') return u.tile === o.id || !u.path.length;
  if (o.kind === 'unit') return !s.units.some((x) => x.id === o.id && !x.dead);
  if (o.kind === 'castle') { const c = s.castles[o.id]; return !c || (c.owner === u.nation && !u.path.length) || (c.owner !== u.nation && !enemy(s, u.nation, c.owner)); } // 남이 먼저 빼앗아 동맹국 성이 되면 다음으로
  return false;
}
function advanceQueues(s, grid) {
  for (const u of s.units) {
    if (u.dead || !u.queue?.length || !orderDone(s, u)) continue;
    while (u.queue.length) {
      const next = u.queue.shift();
      if (order(s, grid, u, next.kind, next.id).ok) break;
    }
  }
}
// 치러 가던 성을 동맹·정전국이 먼저 차지하면 내 부대의 명령을 풀고 알림 (안 풀면 남의 성 앞에 「공성 중」으로 하염없이 서 있음). 컴퓨터 부대는 저희가 알아서 새 명령을 냄
function dropMoot(s) {
  if (s.spectator) return;
  for (const u of s.units) {
    if (u.nation !== s.playerId || u.corps || u.dead || u.order?.kind !== 'castle') continue;
    const c = s.castles[u.order.id]; if (!c || c.owner === null || c.owner === u.nation || enemy(s, u.nation, c.owner)) continue;
    u.order = null; u.path = []; delete u.sieging; u.moot = c.id;
    log(s, `🤝 ${s.nations[c.owner].name}이(가) ${c.name}을(를) 먼저 점령해 ${gensOf(s, u.gens)[0]?.name || ''} 부대가 정지했습니다.`, 'info', [u.nation]);
  }
}
// 명령 더하기: 지금 명령 뒤에 이어서 할 일
export function queueOrder(s, grid, u, kind, id) {
  if (!u.order || orderDone(s, u)) return order(s, grid, u, kind, id);
  u.queue = [...(u.queue || []), { kind, id }].slice(0, 8);
  return { ok: true, msg: `경유지 추가 (${u.queue.length}개 대기)` };
}

// 앞을 막고 선 우리 부대와 자리를 바꿔도 되나: 할 일 없이 쉬는 부대면 하루 기다린 뒤에.
// 컴퓨터 나라는 같은 성을 치는 작은 부대가 앞자리를 차지하고 있으면 큰 부대가 앞으로 나감 (6만 대군이 뒤에서 열 턴 넘게 서 있던 일)
function swapOk(s, grid, u, b, occ) {
  if (b.routed || b.stun > 0 || !(grid.passable(u.tile) || grid.water[u.tile] || (b.navy && grid.sea[u.tile])) || !(u.stuck > 0)) return false;
  const c = b.order?.kind === 'castle' ? s.castles[b.order.id] : null, sieging = c && c.owner !== b.nation && grid.dist(b.tile, c.tile) <= 1;
  if (grid.nb[b.tile].some((t) => { const o = occ.get(t); return o && enemy(s, b.nation, o.nation); })) return false; // 싸우는 중
  if (!b.path.length && !sieging) return true;
  return !!sieging && u.stuck > 1 && u.order?.kind === 'castle' && u.order.id === c.id && !b.siege && u.troops > b.troops * 1.5 && (s.spectator || u.nation !== s.playerId || !!u.corps);
}

// 좁은 길목에서 약조국 부대에 막혔을 때: 이틀 기다린 뒤 서로 비켜 지나감 (싸우거나 성을 에워싼 부대·플레이어의 부대는 밀어내지 않음)
function passPal(s, grid, u, b, occ) {
  if (b.nation === s.playerId && !s.spectator) return false;
  if (b.routed || b.stun > 0 || !(u.stuck > 1) || !(grid.passable(u.tile) || (b.navy && (grid.water[u.tile] || grid.sea[u.tile])))) return false;
  const c = b.order?.kind === 'castle' ? s.castles[b.order.id] : null; if (c && c.owner !== b.nation && grid.dist(b.tile, c.tile) <= 1) return false;
  return !grid.nb[b.tile].some((t) => { const o = occ.get(t); return o && enemy(s, b.nation, o.nation); });
}

// ── 하루 진행 ──
// 땅따먹기 마무리: 어떤 나라 땅이 그 나라 성·부대와 이어지지 않고 떨어져 나가 3턴(30일) 지나면, 둘러싼 나라 땅이 됨
export function encloseLand(s, grid) {
  const N = grid.N, own = s.owner;
  const reach = new Uint8Array(N), q = new Int32Array(N);
  let n = 0;
  for (const c of s.castles) if (c.owner !== null && c.owner >= 0 && own[c.tile] === c.owner && !reach[c.tile]) { reach[c.tile] = 1; q[n++] = c.tile; }
  const F = grid.nbf;
  for (let k = 0; k < n; k++) { const t = q[k], o = own[t]; for (let e = t * 6, e1 = e + 6; e < e1; e++) { const j = F[e]; if (j >= 0 && !reach[j] && own[j] === o) { reach[j] = 1; q[n++] = j; } } }
  const seen = new Uint8Array(N), next = {};
  for (let i = 0; i < N; i++) {
    const o = own[i];
    if (o < 0 || reach[i] || seen[i] || !grid.passable(i)) continue;
    // 떨어져 나간 한 덩어리
    const comp = [i]; seen[i] = 1;
    const around = new Map();
    for (let k = 0; k < comp.length; k++) for (const j of grid.nb[comp[k]]) {
      if (own[j] === o && !reach[j] && !seen[j] && grid.passable(j)) { seen[j] = 1; comp.push(j); }
      else if (own[j] !== o && own[j] >= 0) around.set(own[j], (around.get(own[j]) || 0) + 1);
    }
    let best = -1, bc = 0;
    for (const [x, v] of around) if (v > bc && s.nations[x]?.alive) { bc = v; best = x; }
    const small = comp.length <= SPECK; // 부대가 지나가며 남긴 한두 칸짜리 얼룩
    if (best < 0 && !small) continue;
    // 그 나라 부대(장수)가 그 땅 안이나 바로 옆에 있으면 아직 이어진 것으로 봄
    const set = new Set(comp);
    if (s.units.some((u) => u.nation === o && (set.has(u.tile) || grid.nb[u.tile].some((j) => set.has(j))))) continue;
    // 3턴(30일) 동안 계속 떨어져 있으면 둘러싼 나라 땅이 됨
    const age = Math.max(0, ...comp.map((x) => s.orphan?.[x] || 0)) + 1;
    if (age >= (small ? SPECK_DAYS : ORPHAN_DAYS)) { for (const x of comp) if (!s.castles.some((c) => c.tile === x)) own[x] = best; }
    else for (const x of comp) next[x] = age;
  }
  s.orphan = next;
}
export const ORPHAN_DAYS = 30;
const SPECK = 4, SPECK_DAYS = 4; // 네 칸 이하 얼룩은 나흘 만에 (지도에 점·아령 모양으로 오래 남던 것)

export function stepDay(s, grid) {
  if (s.duelAsk) answerDuel(s); // 대답 없이 날을 넘기면 알아서 정함
  outlawDay(s, grid, makeRng(`outlawd:${s.seed}:${s.turn}:${s.day}`));
  s.day += 1;
  encloseLand(s, grid);
  scoutDay(s, grid);
  marchDay(s, grid);
  s.fx = [];
  s.duels = [];
  dropLeaderless(s, grid);
  const rng = makeRng(`hex:${s.seed}:${s.turn}:${s.day}`);
  const cas = castleAt(s);
  // 1) 이동 (느린 부대부터 섞어서): 하루 이동력만큼, 적 부대 옆 칸에 들어서면 멈춤(통제 구역)
  for (const u of rng.shuffle(s.units.slice())) {
    if (u.dead) continue;
    // 목표가 움직인 부대면 길을 다시 찾음
    if (u.order?.kind === 'unit') {
      const t = s.units.find((x) => x.id === u.order.id && !x.dead);
      if (!t) { u.order = null; u.path = []; }
      else if (!u.path.length || u.path[u.path.length - 1] !== t.tile) { const p = findPath(s, grid, u.tile, t.tile, u.nation, u.navy); u.path = p || []; }
    }
    if (u.stun > 0) { u.stun -= 1; continue; } // 일갈에 발이 묶임
    { const c = !u.path.length && !u.queue?.length && u.order?.kind === 'castle' ? s.castles[u.order.id] : null; if (c && c.tile === u.tile && c.owner === u.nation) { enter(s, u, c); continue; } } // 이미 그 성 위에 서 있으면 바로 들어감 (예전엔 성 위에 선 채 끝까지 못 들어갔음)
    u.mp = Math.min(3, u.mp + speedOf(s, u));
    const occ = unitAt(s), t0 = u.tile;
    let jam = null, turned = false, wall = false; // jam: 길을 막은 우리 부대, turned: 오늘 이미 돌아갈 길을 찾아봄
    while (u.path.length) {
      const nx = u.path[0];
      // 공격 목표(적 부대·적 성)는 옆 칸까지만 감
      const enemyU = occ.get(nx);
      const c = cas.get(nx);
      const pal = enemyU && enemyU.nation !== u.nation && !enemy(s, u.nation, enemyU.nation) && u.path.length > 1 && (!c || c.owner === u.nation) ? enemyU : null; // 길을 막고 선 약조국 부대
      if (c && c.owner !== u.nation && u.path.length > 1 && !turned) { turned = true; const q = findPath(s, grid, u.tile, u.path[u.path.length - 1], u.nation, u.navy, !!u.transfer); if (q?.length && q[0] !== nx) { u.path = q; continue; } wall = true; } // 가던 길의 성이 그새 남의 것이 됨: 돌아감
      if ((enemyU && enemyU.nation !== u.nation && !pal) || (c && c.owner !== u.nation)) break;
      if (pal) {
        jam = pal; if (!turned) { turned = true; const q = findPath(s, grid, u.tile, u.path[u.path.length - 1], u.nation, u.navy, !!u.transfer); if (q?.length && q[0] !== nx && !occ.has(q[0])) { u.path = q; continue; } }
        if (!passPal(s, grid, u, pal, occ)) break;
      }
      const home = c && c.owner === u.nation && u.order?.kind === 'castle' && u.order.id === c.id; // 들어갈 내 성이면 그 위에 우리 부대가 있어도 들어감
      const mate = enemyU && !home ? enemyU : null;
      if (mate && !pal) {
        if (u.path.length === 1 && u.order?.kind === 'tile' && !mate.path.length) { u.path = []; break; } // 갈 자리에 우리 부대가 서 있으면 그 옆에서 멈춤
        jam = mate;
        const meet = mate.path[0] === u.tile && !(mate.stun > 0); // 마주 오면 서로 비켜 지나감
        if (!meet) {
          if (!turned) { turned = true; const q = findPath(s, grid, u.tile, u.path[u.path.length - 1], u.nation, u.navy, !!u.transfer, (u.stuck || 0) > 2 ? 2 : 1); if (q?.length && q[0] !== nx && !occ.has(q[0])) { u.path = q; continue; } }
          if (!swapOk(s, grid, u, mate, occ)) break;
        }
      }
      const cost = moveCost(grid, u.tile, nx, s, u);
      // 이동력이 가득(3) 찼으면 아무리 험한 칸(눈 덮인 산 등)도 한 칸은 감
      if (u.mp < cost && u.mp < 3) { if (mate) jam = null; break; }
      if (mate) { // 자리 바꾸기
        mate.tile = u.tile; occ.set(u.tile, mate);
        if (mate.path[0] === u.tile) { mate.path.shift(); mate.mp = Math.max(0, mate.mp - cost); }
        else if (mate.order && mate.path.length) order(s, grid, mate, mate.order.kind, mate.order.id);
        else if (mate.order?.kind === 'castle' && s.castles[mate.order.id]?.owner !== mate.nation) order(s, grid, mate, 'castle', mate.order.id); // 앞자리를 내준 공성 부대는 다른 자리를 찾음
      } else occ.delete(u.tile);
      u.mp = Math.max(0, u.mp - cost);
      u.tile = nx;
      occ.set(nx, u);
      u.path.shift();
      // 칠하기: 적·빈 땅을 지나가면 내 땅이 됨 (성 칸·동맹/정전국 땅 제외)
      if (!c && !u.outlaw && !u.scout && grid.passable(nx) && s.owner[nx] !== u.nation && enemy(s, u.nation, s.owner[nx])) s.owner[nx] = u.nation; // 도적과 정찰대는 땅을 칠하지 않음
      // 내 성에 들어가면 입성 (병력·장수가 성으로) — 경유지면 지나가기만 함
      if (c && c.owner === u.nation && u.order?.kind === 'castle' && u.order.id === c.id) { if (u.queue?.length) { u.order = null; u.path = []; break; } enter(s, u, c); break; }
      // 통제 구역: 적 부대 옆에 서면 그날은 더 못 감
      const slip = rm(s, u.nation, 'slip'); // 풍 갈래 넉 장: 적 부대 곁을 스쳐 지나감
      if (!slip && grid.nb[nx].some((t) => { const o = occ.get(t); return o && enemy(s, u.nation, o.nation); })) { u.mp = 0; break; }
    }
    if ((jam || wall) && u.tile === t0 && u.path.length) { u.stuck = (u.stuck || 0) + 1; if (jam) u.jam = jam.id; else delete u.jam; } else if (u.stuck) { delete u.stuck; delete u.jam; } // 며칠째 막혀 있나 (알림·할 일에 씀)
  }
  s.units = s.units.filter((u) => !u.dead);
  // 2) 전투: 옆에 붙은 적을 침 (명령한 목표 우선), 여러 부대가 한 부대를 치면 협공
  const occ = unitAt(s);
  const hits = new Map(); // 대상 → [{공격자, 피해}]
  const sieges = [];
  for (const u of s.units) {
    if (u.routed || u.troops <= 0) continue; // 패주 중인 부대는 싸우지 않고 물러남 (병력이 바닥난 부대도)
    const adj = grid.nb[u.tile];
    let tgt = null;
    if (u.order?.kind === 'unit') { const t = s.units.find((x) => x.id === u.order.id); if (t && adj.includes(t.tile) && enemy(s, u.nation, t.nation)) tgt = t; }
    if (!tgt && u.order?.kind === 'castle') { const c = s.castles[u.order.id]; if (c && enemy(s, u.nation, c.owner) && adj.includes(c.tile)) { sieges.push([u, c]); continue; } }
    if (!tgt) for (const t of adj) { const o = occ.get(t); if (o && enemy(s, u.nation, o.nation)) { tgt = o; break; } }
    if (!tgt) continue;
    const a = unitStats(s, u), d = unitStats(s, tgt);
    // 물 위에서는 수군 장수가 없으면 약함
    const sea = (x) => (grid.sea[x.tile] ? (has14(s, x, '수군') ? 1 + t14(gensOf(s, x.gens), '수군') + 0.15 * Math.max(0, (+x.ships || 1) - 1) : x.ships || hasPolicy(s, x.nation, 'navy') ? 1 + 0.15 * Math.max(0, (+x.ships || 1) - 1) : 0.75) : 1);
    const ug = gensOf(s, u.gens), tr = grid.terrain[tgt.tile];
    // 지형·상황 특성: 기마(평원·사막·동토), 산악(산·구릉), 돌격(병력 열세), 위압(적 방어↓), 화공(맑은 날 숲·구릉)
    const tg = gensOf(s, tgt.gens);
    const tb = (1 + (tr === T.PLAINS || tr === T.DESERT || tr === T.TUNDRA ? t14(ug, '기마') : 0) + (tr === T.MOUNTAIN || tr === T.HILLS ? t14(ug, '산악') : 0)
      + (u.troops < tgt.troops ? t14(ug, '돌격') + rm(s, u.nation, 'under') : u.troops > tgt.troops ? t14(ug, '추격') : 0) /* 돌격: 열세일 때 · 추격: 우세할 때 몰아붙임 */ + (tr === T.DESERT || tr === T.TUNDRA || groundAt(s, grid, tgt.tile).snow >= 0.5 ? t14(ug, '풍토') : 0) + (tr === T.FOREST || tr === T.HILLS ? t14(ug, '화공') : 0)
      + (grid.river[tgt.tile] ? t14(ug, '도하') / 2 : 0) + (weatherAt(s, grid, tgt.tile) !== 'clear' ? t14(ug, '천기') : 0) + cardHit(s, grid, u, tgt)) * (mazeOn(s, u, u.tile) ? MAZE : 1) / (1 - t14(ug, '위압')) / (1 + t14(tg, '매복'));
    let dmg = tb * (u.siege ? 1 - 0.2 * dragOf(s, u) : 1) * u.troops * 0.03 * (a.atk / d.def) * (0.6 + u.morale / 250) / (DEF14[grid.terrain[tgt.tile]] || 1) * rng.range(0.9, 1.1) * sea(u) / sea(tgt) * (u.atkB || 1);
    // 일기토
    maybeDuel(s, u, tgt, rng);
    // 전법: 고유 전법(이름난 장수) 또는 능력 70 이상의 돌격(무력)·방원진(통솔)·계략(지력). 능력마다 따로 사흘을 쉼
    let tac = tacticOf(s, u, rng, grid, tgt), plot = 0; const veil = rm(s, u.nation, 'veil'); // 림 갈래 넉 장: 간파당하지 않음
    // 간파: 받는 쪽에 지력 높은 장수가 있으면 돌격과 계략을 꿰뚫어 막기도 함 (지력 차이만큼)
    if (tac) {
      const sage = ace(tg, 'intel');
      if (!veil && tac.k !== 'lead' && sage && rng() < seeRate(sage.intel, ace(ug, 'intel').intel)) {
        (u.cds ||= {})[tac.k] = 2;
        s.fx.push({ type: 'tactic', tile: tgt.tile, to: u.tile, text: `${sage.name} 간파!`, nation: tgt.nation });
        if (u.nation === s.playerId || tgt.nation === s.playerId) log(s, `🧠 ${sage.name}이(가) ${tac.g.name}의 「${tac.name}」을(를) 간파했습니다!`, 'battle', [u.nation, tgt.nation]);
        tac = null;
      }
    }
    if (tac) {
      (u.cds ||= {})[tac.k] = tac.unique ? 4 : 3;
      const hot = rm(s, u.nation, 'fire'), fire = tac.kind === 'fire' ? (hot ? Math.max(1, fireMult(s, grid, tgt.tile)) * (1 + hot) : fireMult(s, grid, tgt.tile)) * (1 + t14([tac.g], '화공') / 2) : 1; // 화공대: 비가 와도 타고 더 셈
      const pow = tac.k === 'intel' ? plotPow(a.wit, d.wit) : 1; // 계략은 서로의 지력으로 겨룸
      if (tac.kind === 'guard') u.guard = tac.unique ? 3 : 2; // 이틀(고유 전법은 사흘) 동안 받는 피해 −40%
      else if (tac.k === 'war') dmg *= tac.mult;
      else if (tac.k === 'intel') { plot = plotDmg(u.troops, tgt.troops, tac.mult * (tac.kind === 'scare' ? 0.5 : 1), pow) * fire * rng.range(0.9, 1.1); dmg += plot; } // 겁주는 계략은 피해보다 사기
      if (tac.kind === 'cheer') for (const o of s.units) if (o.nation === u.nation && grid.dist(o.tile, u.tile) <= 2) o.morale = Math.min(100, o.morale + 15); // 독려: 둘레 우리 부대의 사기를 북돋움
      tgt.morale -= tac.morale * pow * (veil ? 2 : 1) * (1 - t14(tg, '고무'));
      s.fx.push({ type: 'tactic', tile: u.tile, to: tgt.tile, text: `${tac.g.name} 「${tac.name}」`, nation: u.nation, unique: !!tac.unique, kind: tac.kind });
      if (tac.kind === 'fire') for (const t of grid.nb[tgt.tile]) { const o = occ.get(t); if (o && o !== tgt && enemy(s, u.nation, o.nation)) { const x = plot * 0.4; o.troops -= x; s.fx.push({ type: 'hit', tile: t, amt: Math.round(x) }); } }
      if (tac.kind === 'shout') for (const o of s.units) if (enemy(s, u.nation, o.nation) && grid.dist(o.tile, u.tile) <= 2) { o.morale -= tac.morale * (1 - t14(gensOf(s, o.gens), '고무')); o.stun = 1; }
      if (u.nation === s.playerId || tgt.nation === s.playerId) log(s, `${TAC_ICON[tac.kind] || '🔥'} ${tac.g.name}의 「${tac.name}」!${tac.kind === 'guard' ? ' 방어 태세를 갖췄습니다' : tac.kind === 'cheer' ? ' 주변 부대의 사기가 올랐습니다' : ` ${leader(s, tgt).name} 부대 ${fmtTroops(Math.round(dmg))} 피해`}`, 'battle', [u.nation, tgt.nation]);
    }
    s.fx.push({ type: 'clash', a: u.tile, b: tgt.tile });
    if (!hits.has(tgt)) hits.set(tgt, []);
    // 전투 기록 (내 부대가 낀 싸움만): 결과 보고서에서 피해와 그 까닭(능력·특성·사기·지형·협공·전법)을 보여 줌
    const rec = !s.spectator && (u.nation === s.playerId || tgt.nation === s.playerId) ? { turn: s.turn, day: s.day, a: u.id, an: u.nation, al: leader(s, u)?.name, d: tgt.id, dn: tgt.nation, dl: leader(s, tgt)?.name, terr: tr, ratio: a.atk / d.def, trait: tb, morale: 0.6 + u.morale / 250, tdef: DEF14[tr] || 1, tac: tac ? tac.name : null, tk: tac?.k, plot: Math.round(plot), dmg: 0, back: 0, pincer: 1 } : null;
    if (rec) { (s.btl ||= []).push(rec); if (s.btl.length > 120) s.btl.splice(0, s.btl.length - 120); }
    hits.get(tgt).push({ u, dmg, rec });
  }
  for (const [t, list] of hits) {
    // 협공: 다른 방향에서 함께 치면 한 부대당 +30%
    const pincer = 1 + 0.3 * (new Set(list.map((x) => x.u.tile)).size - 1);
    // 공성병기를 끼고 있는 부대는 들판 싸움에 취약 (기습당하면 +35% 피해)
    const total = list.reduce((a, x) => a + x.dmg, 0) * pincer * (t.guard > 0 ? 1 - GUARD : 1) * (t.siege ? 1 + 0.35 * dragOf(s, t) : 1) * (t.routed ? 1.3 : 1);
    t.troops -= total;
    t.morale -= ((total / Math.max(1, t.troops + total)) * 60 + (pincer > 1 ? 5 : 0)) * (1 - t14(gensOf(s, t.gens), '고무'));
    wound(s, grid, t, total);
    s.fx.push({ type: 'hit', tile: t.tile, amt: Math.round(total), pincer: pincer > 1 });
    // 반격: 맞은 부대가 때린 부대들에게 되갚음 (협공당하면 나눠짐)
    const dt = unitStats(s, t);
    const mul = total / Math.max(1e-9, list.reduce((a, x) => a + x.dmg, 0));
    for (const { u, dmg, rec } of list) {
      const back = (Math.max(0, t.troops) * 0.012 * (dt.atk / unitStats(s, u).def)) / list.length * (1 - t14(gensOf(s, u.gens), '노련')) / (1 + t14(gensOf(s, u.gens), '매복'));
      if (rec) { rec.dmg = Math.round(dmg * mul); rec.back = Math.round(back); rec.pincer = pincer; rec.extra = mul / pincer; }
      u.troops -= back;
      u.morale -= (back / Math.max(1, u.troops)) * 30 * (1 - t14(gensOf(s, u.gens), '고무'));
      wound(s, grid, u, back);
      meritCredit(s, u, dmg * mul); meritCredit(s, t, back); // 공적: 쓰러뜨린 적 병사 수
      s.fx.push({ type: 'hit', tile: u.tile, amt: Math.round(back) });
    }
    if (pincer > 1) s.fx.push({ type: 'tactic', tile: t.tile, text: '협공!', nation: list[0].u.nation });
    if (pincer > 1 && rng() < 0.3) log(s, `⚔️ ${leader(s, list[0].u).name} 등 ${list.length}부대가 ${leader(s, t).name} 부대를 협공!`, 'battle', [list[0].u.nation, t.nation]);
  }
  for (const u of s.units) { if (u.cds) { let on = 0; for (const k in u.cds) if (u.cds[k] > 0 && --u.cds[k] > 0) on = 1; if (!on) delete u.cds; } if (u.guard > 0) u.guard -= 1; }
  dropLeaderless(s, grid);
  // 3) 공성: 성 수비대와 내구를 깎고, 수비대가 반격
  // 여러 부대가 한 성을 치면 성의 반격(화살)은 나눠 맞음 (들판 싸움의 반격처럼) — 병력 비율대로
  const siegeSum = new Map();
  for (const [u, c] of sieges) if (u.troops > 0) siegeSum.set(c, (siegeSum.get(c) || 0) + u.troops);
  for (const [u, c] of sieges) {
    if (!enemy(s, u.nation, c.owner) || u.dead || u.troops <= 0) continue; // 그날 들판 싸움에서 병력이 바닥난 부대는 공성 못 함 (음수 병력이 성을 되살리던 문제)
    const a = unitStats(s, u);
    // 성벽이 남아 있으면 수비병 피해가 크게 줄고 반격이 셈. 성벽부터 깎아야 함
    const walled = c.dur > 0;
    // 물 위에서 치면 약함 (수군 장수·조선소·수군 육성이 있으면 괜찮음)
    const sea = grid.sea[u.tile] ? (has14(s, u, '수군') ? 1 + t14(gensOf(s, u.gens), '수군') + 0.15 * Math.max(0, (+u.ships || 1) - 1) : u.ships || hasPolicy(s, u.nation, 'navy') ? 1 + 0.15 * Math.max(0, (+u.ships || 1) - 1) : 0.75) : 1;
    const hard = sea * (mazeOn(s, u, u.tile) ? MAZE : 1); a.atk *= hard; a.ram *= hard;
    // 공성병기: 성벽을 5배로 깎음 (평원 싸움에선 짐이라 −10%)
    const ug = gensOf(s, u.gens);
    // 성을 지키는 장수의 특성: 수성·궁술 방어↑, 철벽 피해↓, 축성 성벽↑ / 공격 쪽 공성은 성벽을 더 깎음
    const cg = castleGens(s, c), cs = castleStats(cg); // 성을 지키는 장수의 능력: 무력 = 화살 · 통솔 = 수비병 · 지력 = 계략 막기
    const guardT = 1 + t14(cg, '수성') + rm(s, c.owner, 'guard') + (topOf(c, 'wall') ? 0.25 : 0) + (hasPolicy(s, c.owner, 'fortify') ? 0.1 : 0) + stand(s, c);
    const ring = ringCut(s, grid, c); // 도읍: 수호성이 버티는 동안 피해가 줄어듦
    // 성벽은 통솔(병사들을 부려 무너뜨림), 수비병은 무력(칼로 쓰러뜨림)
    const wall = ring * u.troops * 0.004 * (a.ram / 100) * (u.siege ? (weatherAt(s, grid, c.tile) === 'rain' ? 3.5 : 5) : 1) * (1 + t14(ug, '공성') + rm(s, u.nation, 'wall')) / (1 + t14(cg, '철벽'));
    c.dur = Math.max(0, c.dur - wall);
    let kill = ring * u.troops * 0.012 * (a.atk / 100) * (walled ? 0.35 : 1.8) * rng.range(0.9, 1.1) / guardT / cs.def;
    // 공성 계략: 땅굴로 성벽을 무너뜨리거나 성안에 불을 지름. 성안에 지력 높은 장수가 있으면 간파하기도 함
    const pl = siegePlot(s, u, rng, grid, c); let dug = 0, burn = 0;
    if (pl) {
      const sage = ace(cg, 'intel'), pow = plotPow(a.wit, cs.wit), mine = u.nation === s.playerId || c.owner === s.playerId;
      if (!rm(s, u.nation, 'veil') && sage && rng() < seeRate(sage.intel, pl.g.intel)) { (u.cds ||= {}).intel = 2; s.fx.push({ type: 'tactic', tile: c.tile, text: `${sage.name} 간파!`, nation: c.owner }); if (mine) log(s, `🧠 ${c.name}의 ${sage.name}이(가) ${pl.g.name}의 「${pl.name}」을(를) 간파했습니다!`, 'battle', [u.nation, c.owner]); }
      else {
        (u.cds ||= {}).intel = 3; const hot = rm(s, u.nation, 'fire'), f = fireMult(s, grid, c.tile);
        if (pl.wall) { dug = Math.min(c.dur, ring * c.maxDur * DIG * pl.wall * pow); c.dur -= dug; } else kill += burn = ring * plotDmg(u.troops, c.troops, pl.mult, pow) * (hot ? Math.max(1, f) * (1 + hot) : f) * (1 + t14([pl.g], '화공') / 2);
        s.fx.push({ type: 'tactic', tile: u.tile, to: c.tile, text: `${pl.g.name} 「${pl.name}」`, nation: u.nation, unique: !!pl.unique, kind: pl.kind });
        if (mine) log(s, `${TAC_ICON[pl.kind] || '🔥'} ${pl.g.name}의 「${pl.name}」! ${c.name} ${pl.wall ? `성벽 −${Math.max(1, Math.round((dug / c.maxDur) * 100))}%` : `수비병 ${fmtTroops(Math.round(burn))} 피해`}`, 'battle', [u.nation, c.owner]);
      }
    }
    c.troops -= kill;
    (c.hurt ||= {})[u.nation] = (c.hurt[u.nation] || 0) + kill + wall + dug; // 깎은 몫
    meritCredit(s, u, kill);
    const sback = Math.max(0, c.troops) * ARROW * (walled ? 1.4 : 1) * cs.atk * (110 / a.def) * (1 + t14(cg, '궁술') + 0.1 * bl(c, 'wall') + (c.troops < siegeSum.get(c) ? rm(s, c.owner, 'under') : 0)) * (1 - t14(ug, '노련')) * (u.troops / Math.max(1, siegeSum.get(c) || u.troops)); // under: 카드 「결사대」
    u.troops -= sback;
    wound(s, grid, u, sback);
    meritCreditCastle(cg, sback);
    if (!s.spectator && (u.nation === s.playerId || c.owner === s.playerId)) { (s.btl ||= []).push({ turn: s.turn, day: s.day, siege: true, a: u.id, an: u.nation, al: leader(s, u)?.name, c: c.id, dn: c.owner, cn: c.name, walled, wall: Math.round(wall + dug), dmg: Math.round(kill), back: Math.round(sback), ratio: a.atk / 100, ram: a.ram / 100, guard: guardT, hold: cs.def, ring, dug: Math.round((dug / c.maxDur) * 100), burn: Math.round(burn), plot: dug || burn ? pl.name : null, engine: !!u.siege }); if (s.btl.length > 120) s.btl.splice(0, s.btl.length - 120); }
    u.morale -= walled ? 0.5 : 0;
    s.fx.push({ type: 'clash', a: u.tile, b: c.tile }, { type: 'hit', tile: c.tile, amt: Math.round(kill), wall: walled, chip: Math.round(wall + dug) });
    if (c.troops <= 0) capture(s, grid, c, taker(s, sieges, c, u));
  }
  // 야습: 성안에 지력 높은 장수가 있으면 밤에 가장 큰 적 진영을 덮침 (둘레를 친 쪽에 지력 높은 장수가 있으면 간파)
  for (const c of siegeSum.keys()) {
    if (c.owner === null || c.owner < 0 || c.troops < 500 || (c.raid || 0) > absDay(s)) continue; const cg = castleGens(s, c), g = ace(cg, 'intel');
    if (!g || rng() >= tacRate(g.intel) * (1 + rm(s, c.owner, 'tac'))) continue;
    const u = sieges.filter(([x, k]) => k === c && !x.dead && x.troops > 0 && enemy(s, x.nation, c.owner)).map(([x]) => x).sort((a, b) => b.troops - a.troops)[0]; if (!u) continue;
    const ug = gensOf(s, u.gens), sage = ace(ug, 'intel'), mine = u.nation === s.playerId || c.owner === s.playerId; c.raid = absDay(s) + 3;
    if (!rm(s, c.owner, 'veil') && sage && rng() < seeRate(sage.intel, g.intel)) { s.fx.push({ type: 'tactic', tile: u.tile, text: `${sage.name} 간파!`, nation: u.nation }); if (mine) log(s, `🧠 ${sage.name}이(가) ${c.name}의 「야습」을 간파했습니다!`, 'battle', [u.nation, c.owner]); continue; }
    const pow = plotPow(castleStats(cg).wit, unitStats(s, u).wit), x = Math.min(u.troops * 0.2, plotDmg(c.troops, u.troops, 1.6, pow) * rng.range(0.9, 1.1)), wx = weatherAt(s, grid, u.tile);
    u.troops -= x; u.morale -= 3 * pow * (1 - t14(ug, '고무')); wound(s, grid, u, x); g.merit = (g.merit || 0) + Math.round(x);
    s.fx.push({ type: 'tactic', tile: u.tile, text: `${g.name} 「야습」`, nation: c.owner, kind: wx === 'rain' || wx === 'snow' ? 'atk' : 'fire' }, { type: 'hit', tile: u.tile, amt: Math.round(x) });
    const day = mine && (s.btl || []).find((r) => r.siege && r.a === u.id && r.c === c.id && r.turn === s.turn && r.day === s.day); if (day) { day.raid = Math.round(x); day.back += day.raid; }
    if (mine) log(s, `🌙 ${c.name}의 ${g.name}의 「야습」! ${leader(s, u).name} 부대 ${fmtTroops(Math.round(x))} 피해`, 'battle', [u.nation, c.owner]);
  }
  // 물러간 나라의 깎은 몫은 날마다 옅어짐
  for (const c of s.castles) if (c.hurt) {
    for (const n of Object.keys(c.hurt)) if (!sieges.some(([u, x]) => x === c && u.nation === +n)) { c.hurt[n] *= 0.85; if (c.hurt[n] < 30) delete c.hurt[n]; }
    if (!Object.keys(c.hurt).length) delete c.hurt;
  }
  // 4) 보급: 내 성과 내 땅으로 이어져 있지 않으면 병력·사기가 줄어듦
  const supplied = {}, tooFar = farCheck(s, grid);
  const SC = supplyComps(s, grid); // 땅 덩어리 나누기는 하루 한 번만 (나라마다 지도 전체를 훑지 않게)
  for (const u of s.units) {
    if (u.outlaw) { u.cut = false; continue; } // 도적은 보급이 없어도 버팀
    if (tooFar(u)) { u.troops *= 1 - FAR_LOSS; u.morale -= 2; u.cut = 2; continue; } // 내 성에서 너무 먼 남의 땅: 보급이 아예 닿지 않아 빠르게 줄어듦
    if (!supplied[u.nation]) supplied[u.nation] = supplyMap(s, grid, u.nation, SC);
    if (!u.scout && !grid.sea[u.tile] && !supplied[u.nation].has(u.tile) && !storeNear(s, grid, u)) { u.troops *= 0.995; u.morale -= 1; u.cut = true; continue; } // 보급이 끊기면 병력·사기가 천천히 줄어듦
    u.cut = false;
    // 눈밭 야영: 깊은 눈이 쌓인 남의 땅에서는 날마다 병력 0.25%·사기 1이 깎임 (내 땅, 풍토에 익은 장수는 괜찮음)
    delete u.cold;
    if (!u.scout && !grid.sea[u.tile] && s.owner[u.tile] !== u.nation && groundAt(s, grid, u.tile).snow >= 0.55 && !t14(gensOf(s, u.gens), '풍토')) { u.troops *= 0.9975; u.morale -= 1; u.cold = true; continue; }
    // 사기 회복: 보급되면 +1, 싸우지 않고 내 땅에서 쉬면 +3
    const rest = !hits.has(u) && ![...hits.values()].some((l) => l.some((x) => x.u === u)) && !sieges.some(([x]) => x === u);
    u.morale = Math.min(100, u.morale + (rest && s.owner[u.tile] === u.nation ? 3 : 1) + (rest ? Math.round(t14(gensOf(s, u.gens), '고무') * 6) : 0) + rm(s, u.nation, 'drum'));
    // 의술: 쉬는 날 다친 병사가 조금씩 돌아옴 (하루에 남은 부상병의 1/4, 적어도 50명)
    if (rest && u.wounded > 0) { const h = Math.min(u.wounded, Math.max(50, u.wounded * 0.25), Math.max(0, (u.max || u.troops) - u.troops)); u.troops += h; u.wounded = Math.max(0, u.wounded - Math.max(h, 50)); }
  }
  // 5) 무너진 부대: 병력이 바닥나거나 사기가 꺾이면 장수는 가까운 성으로 퇴각(일부는 사로잡힘)
  for (const u of s.units) {
    // 내 부대: 사기가 바닥나도 병력이 절반 넘게 남았으면 버티며 싸움 (사기가 낮으면 피해는 덜 줌) — 갉아먹는 싸움이 되게
    // 컴퓨터 부대는 예전대로 (물러날지는 컴퓨터 판단에 맡김)
    const holdOn = u.nation === s.playerId && !s.spectator && u.troops >= (u.max || u.troops) * 0.5;
    if (u.troops > 300 && (u.morale > 5 || holdOn || u.outlaw)) continue; // 도적은 사기로 무너지지 않음
    const home = nearestCastle(s, grid, u.tile, u.nation);
    // 병력이 남았으면 패주: 그 자리에서 가까운 내 성으로 걸어서 물러남 (싸우지 않고, 쫓기면 잡힘)
    if (u.troops > 1000 && home && !u.routed) {
      u.routed = true; u.morale = 15; u.autoRet = false; u.queue = [];
      if (order(s, grid, u, 'castle', home.id).ok) {
        s.fx.push({ type: 'flee', tile: u.tile, id: u.id, nation: u.nation });
        log(s, `🏳️ ${whose(s, u)}${gensOf(s, u.gens)[0]?.name} 부대가 패주해 ${home.name}(으)로 퇴각합니다.`, 'battle', [u.nation]);
        // 도적에게 패주하면 버리고 간 병사 일부가 도적에 들어감
        const ob = s.units.filter((x) => x.outlaw && !x.dead && grid.dist(x.tile, u.tile) <= 2).sort((a, b) => grid.dist(a.tile, u.tile) - grid.dist(b.tile, u.tile))[0];
        if (ob) outlawGrow(s, ob, Math.round((u.max || u.troops) * 0.15), 10, 1, `${s.nations[u.nation]?.name} 부대를 패주시키고`, [u.nation]);
        continue;
      }
    }
    if (u.routed && u.troops > 300) continue; // 패주 중에는 사기가 낮아도 계속 물러남
    u.dead = true;
    const foe = s.units.filter((x) => x !== u && !x.dead && enemy(s, u.nation, x.nation)).sort((a, b) => grid.dist(a.tile, u.tile) - grid.dist(b.tile, u.tile))[0];
    const near = foe && grid.dist(foe.tile, u.tile) <= 2;
    s.fx.push({ type: 'rout', tile: u.tile, id: u.id, nation: u.nation, foe: near ? foe.tile : null }); // 화면에서 튕겨 나가며 흩어지는 모습
    for (const g of gensOf(s, u.gens)) {
      if (s.nations[u.nation]?.outlaw) { g.status = 'gone'; g.unit = null; continue; } // 도적 두목은 사로잡지 않음 (그냥 죽음)
      const bandit = !!(near && s.nations[foe.nation]?.outlaw), by = near && !bandit ? foe.nation : null; // 돌아옴 · 포로 · 심한 부상 (hex14fate.js)
      if ((u.scout || u.siteBack) && home) { Object.assign(g, { unit: null, castle: home.id }); log(s, `🧭 정찰대가 전멸했지만 ${g.name}은(는) ${home.name}(으)로 귀환했습니다.`, 'info', [u.nation]); continue; } // 정찰 나간 장수는 잡히지 않음
      const r = fall(s, g, { kind: 'rout', foe: by, bandit, home, tile: u.tile, rng, more: by === null ? 0 : t14(gensOf(s, foe.gens), '추격') + rm(s, by, 'catch') });
      if (r === 'prisoner') log(s, `⛓️ ${g.name}이(가) ${s.nations[by]?.name}에 사로잡혔습니다.`, 'battle', [u.nation, by]);
      else if (r === 'free') g.castle = nearestCastle(s, grid, u.tile, foe?.nation ?? -2)?.id ?? 0;
    }
    if (u.outlaw && near && (u.max || 0) >= 14000 && !s.nations[foe.nation]?.outlaw && s.items && !String(u.gens[0]).startsWith('boss_') && rng() < 0.35) bossItem(s, foe.nation, null, `${u.outlaw} 두목`, rng); // 큰 도적 떼가 지니던 보물
    if (near && s.nations[foe.nation]?.outlaw) { s.outlawStats = s.outlawStats || { rise: 0, smash: 0, kill: 0 }; s.outlawStats.kill = (s.outlawStats.kill || 0) + 1; outlawGrow(s, foe, Math.round((u.max || u.troops) * 0.3), 15, 2, `${s.nations[u.nation]?.name} 부대를 쳐부수고`, [u.nation]); } // 쓰러뜨린 부대의 흩어진 병사 일부가 도적에 합류
    log(s, `💥 ${whose(s, u)}${gensOf(s, u.gens)[0]?.name} 부대가 전멸했습니다.`, 'battle', [u.nation]);
  }
  s.units = s.units.filter((u) => !u.dead);
  if (s.duelAsk && !duelCase(s)) s.duelAsk = null; // 일기토를 청해 온 날 그 부대가 무너졌으면 묻지 않음
  dropEnvoys(s);
  for (const u of s.units) delete u.moot;
  cardDay(s, grid); itemsDay(s);
  advanceQueues(s, grid);
  dropMoot(s);
  convoysDay(s, grid);
  for (const u of s.units) { u.troops = Math.round(u.troops); u.morale = u.outlaw ? 100 : Math.max(0, Math.min(100, u.morale)); } // 도적은 사기가 없음 (꺾이지 않고 끝까지 싸움)
  for (const d of s.duels) if (d.winner && (d.winner === d.a ? d.an : d.bn) === s.playerId) tallyUp(s, 'duel');
  heldAtNearest(s, grid);
  updateSeen(s, grid);
  for (const c of s.castles) c.troops = Math.max(0, Math.round(c.troops));
  rogueDay(s); bandDay(s); siteDay(s, grid);
  finalDay(s);
}

// 대장이 없어진 부대(일기토에서 사로잡힘·죽음)는 흩어져 남은 병사가 가까운 성으로
function dropLeaderless(s, grid) {
  for (const u of s.units) {
    u.gens = u.gens.filter((id) => s.generals[id]?.status === 'active' && s.generals[id].unit === u.id);
    if (u.gens.length) continue;
    u.dead = true; s.fx?.push({ type: 'rout', tile: u.tile, id: u.id, nation: u.nation, foe: null }); // 장수를 잃은 병사들은 흩어짐
  }
  s.units = s.units.filter((u) => !u.dead);
}

// 보급이 닿는 거리: 가장 가까운 내 성에서 열두 칸(k 단위). 그보다 먼 남의 땅에서는 날마다 병력 1.5%·사기 2를 잃음
// — 사이의 성을 다 건너뛰고 적 도읍만 들이받는 것을 막음 (징검다리로 성을 하나 빼앗으면 거기서부터 다시 열두 칸)
// 바다 건너 원정대·옥새 원정대(제 군량을 싣고 감)와 천하 결전의 군사는 괜찮음
export const SUPPLY_R = 12, FAR_LOSS = 0.015;
export const farFrom = (s, grid, nation, tile, L = s.castles.filter((c) => c.owner === nation)) => { if (!L.length || s.owner[tile] === nation) return 0; let d = Infinity; for (const c of L) { const q = grid.dist(c.tile, tile); if (q < d) d = q; } return Math.max(0, d - SUPPLY_R * (grid.k || 1)); };
function farCheck(s, grid) {
  if (s.final) return () => false; const mine = new Map(); for (const c of s.castles) if (c.owner !== null && c.owner >= 0) { if (!mine.has(c.owner)) mine.set(c.owner, []); mine.get(c.owner).push(c); }
  return (u) => !u.scout && !u.expedition && !u.vow && !grid.sea[u.tile] && farFrom(s, grid, u.nation, u.tile, mine.get(u.nation) || []) > 0 && !storeNear(s, grid, u);
}
// 큰 창고(둔전 3단계): 둘레 8칸 우리 부대는 보급이 안 끊김
const storeNear = (s, grid, u) => s.castles.some((c) => c.owner === u.nation && topOf(c, 'farmland') && grid.dist(c.tile, u.tile) <= 8 * (grid.k || 1));
function enter(s, u, c) {
  u.routed = false;
  c.troops += u.troops;
  for (const g of gensOf(s, u.gens)) { g.unit = null; g.castle = c.id; }
  u.dead = true;
}

export function nearestCastle(s, grid, tile, nation) {
  let best = null, bd = Infinity;
  for (const c of s.castles) if (c.owner === nation) { const d = grid.dist(c.tile, tile); if (d < bd) { bd = d; best = c; } }
  return best;
}

// 보급망: 내 성에서 내 땅(칸)으로 이어진 칸들 (+그 옆 한 칸)
// 보급용 땅 덩어리: 같은 주인끼리 이어진 땅을 한 덩어리로, 얕은 바다(부대가 없는 칸)도 덩어리로 묶고, 덩어리끼리 맞닿은 관계를 셈
export function supplyComps(s, grid) {
  const N = grid.N, comp = new Int32Array(N).fill(-1), cls = [], F = grid.nbf;
  const unitOn = new Map(); for (const u of s.units) { if (!unitOn.has(u.tile)) unitOn.set(u.tile, []); unitOn.get(u.tile).push(u.nation); }
  // -2 = 바다, -3 = 부대가 선 바다 칸(그 칸 하나만, 적 부대가 있으면 그 나라는 못 지나감), -9 = 못 지나감
  const clsOf = (i) => (grid.water[i] ? (unitOn.has(i) ? -3 : -2) : s.owner[i] >= 0 ? s.owner[i] : -9);
  const q = new Int32Array(N), onTile = [];
  for (let i = 0; i < N; i++) {
    if (comp[i] >= 0) continue;
    const c = clsOf(i); if (c === -9) continue;
    const id = cls.length; cls.push(c);
    if (c === -3) { comp[i] = id; onTile[id] = unitOn.get(i); continue; }
    let n = 0; q[n++] = i; comp[i] = id;
    for (let k = 0; k < n; k++) for (let e = q[k] * 6, e1 = e + 6; e < e1; e++) { const j = F[e]; if (j >= 0 && comp[j] < 0 && clsOf(j) === c) { comp[j] = id; q[n++] = j; } }
  }
  const adj = cls.map(() => new Set());
  for (let i = 0; i < N; i++) { const a = comp[i]; if (a < 0) continue; for (let e = i * 6, e1 = e + 6; e < e1; e++) { const j = F[e]; if (j < 0) continue; const b = comp[j]; if (b >= 0 && b !== a) adj[a].add(b); } }
  return { comp, cls, onTile, adj: adj.map((x) => [...x]) };
}
export function supplyMap(s, grid, nation, SC = null) {
  if (SC) {
    // 덩어리 단위로 훑음: 내 성이 있는 덩어리에서 시작해 내 땅·동맹/정전국 땅·(항구가 있으면) 바다로 이어진 덩어리
    const { comp, cls, adj, onTile } = SC;
    const port = s.castles.some((c) => c.owner === nation && c.port);
    const okOwner = s.nations.map((m) => m.id === nation || !enemy(s, nation, m.id));
    const ok = (k) => (cls[k] === -2 ? port : cls[k] === -3 ? port && !onTile[k].some((x) => enemy(s, nation, x)) : cls[k] === nation || (cls[k] >= 0 && okOwner[cls[k]]));
    const reach = new Uint8Array(cls.length), q = [];
    const seed = (t) => { const k = comp[t]; if (k >= 0 && !reach[k]) { reach[k] = 1; q.push(k); } };
    for (const c of s.castles) if (c.owner === nation) seed(c.tile);
    for (let i = 0; i < q.length; i++) for (const b of adj[q[i]]) if (!reach[b] && ok(b)) { reach[b] = 1; q.push(b); }
    const on = (t) => comp[t] >= 0 && reach[comp[t]] === 1;
    return { has: (t) => on(t) || grid.nb[t].some(on) };
  }
  return supplyMapExact(s, grid, nation);
}
export function supplyMapExact(s, grid, nation) {
  // 칸이 많은 세계 지도에서도 빠르게: 방문 표시는 숫자 배열, 나라끼리 적대 여부는 미리 한 번만
  const seen = new Uint8Array(grid.N), q = new Int32Array(grid.N);
  let n = 0;
  const push = (t) => { if (!seen[t]) { seen[t] = 1; q[n++] = t; } };
  for (const c of s.castles) if (c.owner === nation) push(c.tile);
  // 항구가 있으면 얕은 바다(뭍에서 3칸)로도 보급선이 이어짐 (바다 건너 섬 공략)
  const port = s.castles.some((c) => c.owner === nation && c.port);
  const foeAt = new Set(s.units.filter((u) => enemy(s, nation, u.nation)).map((u) => u.tile)); // 적 부대가 선 칸 (한 번만 모음)
  // 내 땅과 동맹·정전국 땅으로 이어지면 보급됨
  const okOwner = s.nations.map((m) => m.id === nation || !enemy(s, nation, m.id));
  for (let k = 0; k < n; k++) for (const nx of grid.nb[q[k]]) {
    if (seen[nx]) continue;
    if (port && grid.water[nx] && !foeAt.has(nx)) { seen[nx] = 1; q[n++] = nx; continue; }
    const o = s.owner[nx];
    if (o !== nation && (o < 0 || !okOwner[o])) continue;
    seen[nx] = 1; q[n++] = nx;
  }
  // 보급선 바로 옆 한 칸까지는 보급됨
  return { has: (t) => !!seen[t] || grid.nb[t].some((x) => seen[x]) };
}

// 여러 나라가 함께 친 성은 마지막 한 대가 아니라 가장 많이 깎은 나라가 차지함 (몇 턴을 공들인 성을 막판에 온 부대가 가로채지 않게)
function taker(s, sieges, c, last) {
  const part = (u) => c.hurt?.[u.nation] || 0;
  return sieges.filter(([u, x]) => x === c && !u.dead && u.troops > 0 && enemy(s, u.nation, c.owner)).map(([u]) => u).sort((a, b) => part(b) - part(a) || (b === last) - (a === last) || b.troops - a.troops)[0] || last;
}
// 도읍(♛)은 나라마다 하나: 빼앗긴 도읍은 보통 성이 되고, 도읍을 잃은 나라는 남은 성 가운데 사람이 가장 많은 곳으로 옮김
export function fixCapitals(s, quiet) {
  for (const c of s.castles) if (c.capital && !(s.nations[c.owner]?.alive && !s.nations[c.owner].horde)) c.capital = false;
  for (const n of s.nations) {
    if (!n.alive || n.horde) continue;
    const my = s.castles.filter((c) => c.owner === n.id && c.kind !== 'pass'), caps = my.filter((c) => c.capital); if (caps.length === 1 || !my.length) continue;
    const took = (c) => (s.log || []).some((l) => l.kind === 'capture' && l.nations?.[0] === n.id && l.text.includes(`${c.name}(`)); // 예전 저장: 뺏은 도읍에도 ♛가 남아 있었음
    const seat = caps.find((c) => !took(c)) || caps[0] || my.filter((c) => !c.founding).sort((a, b) => b.pop - a.pop || b.troops - a.troops)[0]; if (!seat) continue;
    for (const c of caps) c.capital = false;
    seat.capital = true;
    if (!caps.length && !quiet) log(s, `♛ ${n.name}이(가) 도읍을 ${seat.name}(으)로 옮겼습니다.`, 'capture', [n.id]);
  }
}
// 성 함락: 그 지역 땅이 통째로 넘어감, 공격 부대는 성에 들어감
// 결산·업적에 쓰는 셈: cap 함락한 성 · duel 이긴 일기토 · low 가장 적었던 성 수(10턴 뒤부터)
const tallyUp = (s, k) => { s.tally = s.tally || {}; s.tally[k] = (s.tally[k] || 0) + 1; };
function capture(s, grid, c, u) {
  if (s.nations[u.nation]?.outlaw) { checkFall(s, grid, outlawSack(s, grid, c, u)); return; } // 도적은 성을 차지하지 않음 — 중립 성이 됨
  const old = c.owner, wasCap = c.capital;
  c.owner = u.nation;
  c.capital = false;
  c.dur = Math.max(c.dur, c.maxDur * 0.3);
  c.troops = 0;
  c.bandit = null;
  delete c.hurt;
  const oldO = old === null ? -1 : old;
  const tiles = c.kind === 'pass' ? [c.tile, ...grid.nb[c.tile]] : districtTiles(s)[c.id];
  for (const t of tiles) if (s.owner[t] === oldO || s.owner[t] === -1) s.owner[t] = u.nation;
  s.owner[c.tile] = u.nation;
  if (s.final?.boss && u.nation === s.playerId && s.final.ids.includes(old)) s.final.took++; // 토벌 연합: 맹주가 앞장서 빼앗은 성
  if (u.nation === s.playerId) tallyUp(s, 'cap');
  s.nations[u.nation].gold += rm(s, u.nation, 'loot'); u.troops += rm(s, u.nation, 'absorb'); if (rm(s, u.nation, 'zeal')) { u.morale = 100; u.troops += rm(s, u.nation, 'zeal'); u.rush = s.turn * DAYS + s.day + 5; } // 카드 (적도 같음)
  s.fx.push({ type: 'capture', tile: c.tile, text: `${c.name} 함락` });
  for (const x of s.units) if (x.siege && x.nation === u.nation && grid.dist(x.tile, c.tile) <= 1) x.siege = undefined; // 공성병기는 함락하면 부서짐
  addRel(s, u.nation, old, -15);
  rescue(s, c, u.nation); // 여기 갇혀 있던 우리 장수는 풀려남
  // 성에 있던 장수: 절반은 가까운 자기 성으로, 나머지는 포로가 되거나 크게 다침 (돌아갈 성이 없으면 모두 포로)
  const rng = makeRng(`cap:${s.seed}:${s.turn}:${s.day}:${c.id}`);
  for (const g of Object.values(s.generals)) {
    if (g.castle !== c.id || g.nation !== old || g.status !== 'active') continue;
    const home = old === null || old === -1 ? null : nearestCastle(s, grid, c.tile, old);
    if (fall(s, g, { kind: 'city', foe: u.nation, home, at: c.id, rng }) === 'prisoner') log(s, `⛓️ ${g.name}이(가) ${s.nations[u.nation]?.name}에 사로잡혔습니다.`, 'battle', [old, u.nation]);
  }
  log(s, `🏯 ${s.nations[u.nation].name}의 ${gensOf(s, u.gens)[0]?.name}이(가) ${c.name}${old !== null && old !== -1 ? `(${s.nations[old].name})` : ''}을(를) 함락했습니다!`, 'capture', [u.nation, old]);
  if (wasCap && old !== null && old >= 0) lootCapital(s, old, u.nation, c); // 도읍의 보물
  if (wasCap && s.rogue?.world && old !== null && old >= 0 && !s.final) collapse(s, grid, old, c, u.nation); // 세계 정복: 도읍이 떨어지면 나라가 무너짐
  if (old !== null && old >= 0 && !s.castles.some((x) => x.owner === old)) s.nations[old].slain = u.nation; // 무너뜨린 나라 (보물이 그리로 감)
  fixCapitals(s);
  // 이어서 갈 곳(경유지)이 남은 부대는 수비병만 조금 남기고 계속 진군
  if ((u.queue?.length || (u.march && u.nation === s.playerId)) && u.troops > 3000) { // 연속 진격도 같음 (hex14march)
    const keep = Math.max(1000, Math.round(u.troops * 0.2 / 1000) * 1000);
    u.troops -= keep;
    c.troops += keep;
    u.order = null;
    u.path = [];
  } else enter(s, u, c);
  checkFall(s, grid, old);
}

// 군주가 사로잡히거나 죽으면 통솔+정치가 가장 높은 장수가 잇고 사기가 꺾임. 이을 사람이 없으면 나라가 무너져 도시는 주인 없는 땅이 됨
export function checkRulers(s) {
  for (const n of s.nations) {
    if (!n.alive || n.horde) continue;
    const gens = Object.values(s.generals).filter((g) => g.nation === n.id);
    // 사로잡혔던 옛 군주가 돌아오면 자리를 되찾음 (여럿이면 가장 먼저 잃은 군주). exOf가 없는 옛 저장은 나라 이름과 같은 사람만
    const back = gens.filter((g) => g.exRuler && g.status === 'active' && (g.exOf === undefined ? g.name === n.name : g.exOf === n.id)).sort((a, c) => (a.exAt || 0) - (c.exAt || 0))[0];
    if (back) {
      const sub = gens.find((g) => g.ruler);
      for (const g of gens) { g.ruler = g === back; if (g === back || g.exOf === n.id) { g.exRuler = false; g.exOf = undefined; } }
      const text = `${back.name}이(가) 군주로 복귀했습니다.${sub ? ` ${sub.name}은(는) 자리에서 물러났습니다.` : ''}`;
      log(s, `👑 ${n.name}: ${text}`, 'capture', [n.id]);
      if (n.id === s.playerId && !s.spectator) (s.eventsQ = s.eventsQ || []).push({ title: '군주의 귀환', text, faces: [back.name, sub?.name].filter(Boolean), nations: [n.id] });
      continue;
    }
    const ruler = gens.find((g) => g.ruler && g.status === 'active');
    if (ruler) continue;
    if (!gens.some((g) => g.ruler)) { // 처음부터 군주 표시가 없던 나라: 가장 나은 장수를 군주로
      const b = gens.filter((g) => g.status === 'active').sort((a, c) => c.lead + c.pol - (a.lead + a.pol))[0];
      if (b) b.ruler = true;
      continue;
    }
    const old = gens.find((g) => g.ruler);
    if (s.band && n.id === s.playerId && old.status === 'prisoner' && !gens.some((g) => g.status === 'active')) continue; // 내 장수단이 모두 사로잡혀도 곧 빠져나오니 나라가 바로 무너지지는 않음
    old.ruler = false;
    old.exRuler = true;
    old.exOf = n.id; old.exAt = s.logN || 0;
    const kin = (g) => (g.pool === n.pools?.[0] || String(g.id).startsWith(`x_${n.id}_`) ? 60 + (g.name[0] === old.name[0] && g.name !== '조운' ? 60 : 0) : 0); // 같은 집안 > 제 나라 사람 > 나중에 들어온 장수 (조운은 조조와 성씨가 다름)
    const heir = gens.filter((g) => g.status === 'active').sort((a, c) => c.lead + c.pol + kin(c) - (a.lead + a.pol + kin(a)))[0];
    const why = old.status === 'prisoner' ? '사로잡혔' : old.status === 'hurt' ? '중상을 입었' : '세상을 떠났';
    if (heir) {
      heir.ruler = true;
      for (const u of s.units) if (u.nation === n.id) u.morale = Math.max(0, u.morale - 15);
      log(s, `👑 ${n.name}의 군주 ${old.name}이(가) ${why}습니다. ${heir.name}이(가) 후계자가 되었습니다.`, 'capture', [n.id]);
      s.eventsQ = s.eventsQ || [];
      if (n.id === s.playerId || old.captor === s.playerId) s.eventsQ.push({ title: `${n.name}의 군주 교체`, text: `${old.name}이(가) ${why}습니다. ${heir.name}이(가) 후계자가 되었지만 사기가 떨어졌습니다.`, faces: [old.name, heir.name], nations: [n.id] });
    } else {
      // 이을 사람이 없음: 나라가 무너짐
      for (const c of s.castles) if (c.owner === n.id) { c.owner = null; c.troops = Math.round(c.troops * 0.5); c.capital = false; }
      for (let i = 0; i < s.owner.length; i++) if (s.owner[i] === n.id) s.owner[i] = -1;
      for (const u of s.units) if (u.nation === n.id) u.dead = true;
      s.units = s.units.filter((u) => !u.dead);
      n.alive = false;
      log(s, `☠️ ${n.name}의 군주 ${old.name}이(가) ${why}고 후계자가 없어 세력이 멸망했습니다.`, 'capture', [n.id]);
    }
  }
}

// 사신을 보내 놓고 그 턴에 망한 나라의 사신은 돌려보냄 (병력도 성도 없는 나라가 속국이 되겠다고 청했음)
function dropEnvoys(s) { if (s.inbox?.length) s.inbox = s.inbox.filter((x) => s.nations[x.from]?.alive); }

function checkFall(s, grid, nid) {
  if (nid === null || nid === -1 || nid === undefined) return;
  const n = s.nations[nid];
  if (!n.alive || n.outlaw || s.castles.some((c) => c.owner === nid)) return;
  n.alive = false;
  for (const u of s.units) if (u.nation === nid) u.dead = true;
  // 들판에 남은 장수는 흩어져 재야로 (예전엔 사라져서 판이 길어질수록 장수가 말랐음)
  for (const g of Object.values(s.generals)) if (g.nation === nid && g.status === 'active') {
    const at = s.units.find((u) => u.id === g.unit)?.tile ?? s.castles[g.castle]?.tile ?? 0, near = s.castles.filter((c) => c.kind !== 'pass').reduce((a, c) => (!a || grid.dist(c.tile, at) < grid.dist(a.tile, at) ? c : a), null);
    Object.assign(g, { status: 'free', nation: null, unit: null, castle: near?.id ?? 0 });
  }
  log(s, `☠️ ${n.name}이(가) 멸망했습니다.`, 'capture', [nid]);
  heirCard(s, nid, n.slain);
}

// 성 하나의 한 턴 금 수입
export const castleIncome = (s, grid, c) => goldOf(s, c);
export const landShare = (s, c) => { const tiles = districtTiles(s)[c.id]; return tiles.length ? tiles.filter((t) => s.owner[t] === c.owner).length / tiles.length : 1; };

// 플레이어 부대의 공성 기록: 몇 턴째인지, 성(성벽+수비)이 줄고 있는지 — 막힌 공성을 알려 주려고
function siegeTurn(s, grid) {
  for (const u of s.units) {
    if (typeof u.siege === 'object') delete u.siege; // 예전 판 저장: 공성 기록이 공성병기 표시와 섞였던 것 정리
    if (u.nation !== s.playerId) continue;
    const c = u.order?.kind === 'castle' ? s.castles[u.order.id] : null;
    if (!c || c.owner === u.nation || u.routed || grid.dist(u.tile, c.tile) > 1) { delete u.sieging; continue; }
    if (u.sieging?.id !== c.id) u.sieging = { id: c.id, n: 0, h: [] };
    u.sieging.n++;
    u.sieging.h = [...u.sieging.h, Math.round(c.dur + c.troops)].slice(-4);
  }
}
// 결산 그래프: 턴마다 내 성과 (나 말고) 가장 큰 나라의 성 수
function recordTurn(s) {
  const n = new Map(); for (const c of s.castles) if (c.kind !== 'pass' && c.owner !== null && c.owner >= 0) n.set(c.owner, (n.get(c.owner) || 0) + 1);
  const my = n.get(s.playerId) || 0;
  (s.hist = s.hist || []).push([my, Math.max(0, ...[...n].filter(([k]) => k !== s.playerId).map(([, v]) => v))]);
  if (s.turn > 10) { s.tally = s.tally || {}; s.tally.low = Math.min(s.tally.low ?? 999, my); }
}
// 3턴 전보다 15%도 못 줄였으면 막힌 것
export const siegeStuck = (u) => !!u.sieging && u.sieging.n >= 4 && u.sieging.h[u.sieging.h.length - 1] > u.sieging.h[0] * 0.85;

// ── 턴 마무리: 수입·징병(자원병)·포로·승리 판정 ──
export function endTurn14(s, grid) {
  if (s.duelAsk) answerDuel(s);
  govTurn(s, grid);
  meritTurn(s);
  outlawTurn(s, grid, makeRng(`outlaw:${s.seed}:${s.turn}`));
  for (const c of s.castles) { const over = c.troops - capOf(c, s); if (over > 0 && !capHold(s, c)) { c.troops -= Math.round(over * 0.15); if (c.owner === s.playerId && over > 5000) log(s, `🏚️ ${c.name}의 병력이 수용 한도(${fmtTroops(capOf(c, s))})를 넘어 ${fmtTroops(Math.round(over * 0.15))} 이탈. 초과 병력은 출진시키세요.`, 'info', [c.owner]); } }
  checkRulers(s);
  if (!s.items) { initItems(s); initBonds(s); } // 보물이 생기기 전의 저장
  setPerks(s, grid);
  buildTurn(s, grid, redistrict);
  if (s.autoBuild && !s.spectator && s.nations[s.playerId]?.alive) { const r = buildAll(s, grid, s.playerId, 12000, 3, (c) => s.units.reduce((a, u) => a + (enemy(s, c.owner, u.nation) && grid.dist(u.tile, c.tile) <= 6 * (grid.k || 1) ? u.troops : 0), 0)); if (r.ok) log(s, r.msg, 'info', [s.playerId]); } // 시설 알아서 짓기
  s.duelDone = null;
  s.turn += 1;
  s.day = 0;
  rollWeather(s, grid);
  eventsTurn(s, grid);
  finalTurn(s, grid);
  leagueTurn(s, grid);
  guardTurn(s, grid);
  lordTurn(s, grid);
  siegeTurn(s, grid);
  fixCapitals(s);
  rogueTurn(s, grid);
  affairTurn(s, grid);
  recordTurn(s);
  if (!s.spectator) checkFall(s, grid, s.playerId); // 성이 하나도 없으면 여기서라도 끝냄 (0성으로 계속 이어지지 않게)
  dropEnvoys(s);
  const alive = s.nations.filter((n) => n.alive && !n.horde);
  const cities = s.castles.filter((c) => c.kind !== 'pass');
  // 속국의 도시는 종주국 몫으로 셈 (속국만 남으면 천하통일)
  const lordOfN = (id) => (s.pacts || []).find((p) => p.type === 'vassal' && p.b === id)?.a ?? id;
  const top = alive.filter((n) => lordOfN(n.id) === n.id).map((n) => [n, cities.filter((c) => c.owner !== null && lordOfN(c.owner) === n.id).length]).sort((a, b) => b[1] - a[1])[0];
  // 80%를 차지하면 통일 — 「계속 진행」을 고르면 남은 나라가 하나만 남을 때까지 이어 감
  if (s.over) return;
  if (alive.length === 1) s.over = { winner: alive[0].id, final: true };
  else if ((!s.keepPlaying || s.keepPlaying.boss) && top && top[1] >= cities.length * 0.8) s.over = { winner: top[0].id };
  else if (!s.nations[s.playerId].alive && !s.spectator) s.over = { winner: null, lost: true };
}

// 징병: 성에서 금으로 병사를 뽑음 (1명당 10금). 인구가 바닥날 때까지(1천은 남김) 얼마든지 — 뽑은 만큼 인구가 줄고, 인구가 줄면 금 수입도 줄어 듦(바닥나면 절반)
export const draftCost = (c, s) => (s && hasPolicy(s, c.owner, 'conscript') ? 9 : 10) * (1 + (s ? rm(s, c.owner, 'draft') : 0));
export const draftLeft14 = (s, c) => Math.max(0, Math.floor(((c.pop || 0) - 1) * 1000 / 1000) * 1000);
export const draftMax14 = (s, c) => Math.max(0, Math.min(Math.floor(s.nations[c.owner].gold / draftCost(c, s) / 1000) * 1000, draftLeft14(s, c)));
// 징병 창에 처음 놓이는 수와 할 일이 권하는 수: 금의 절반까지, 성에 들어갈 자리만큼 (예전엔 늘 최대라 한 번 누르면 금이 바닥났음)
export const draftSoft = (s, c) => Math.max(0, Math.floor(Math.min(draftMax14(s, c), roomOf(c, s), Math.max(1000, (s.nations[c.owner].gold * 0.5) / draftCost(c, s))) / 1000) * 1000);
// 전선 징병: 적과 가까운 성 여덟 곳까지 한꺼번에 (장수가 있는 성 먼저, 결전 때는 결전지 먼저). 금 3할(많아도 5만)·인구 4할은 남기고, 늘어난 입으로도 수확 때까지 병량을 댈 만큼만
export function draftFrontPlan(s, grid) {
  const pid = s.playerId, n = s.nations[pid], k = grid.k || 1; let gold = n.gold - Math.min(50000, n.gold * 0.3); if (gold < 15000) return [];
  const foes = s.castles.filter((c) => c.owner !== null && c.owner >= 0 && c.owner !== pid && enemy(s, pid, c.owner)); if (!foes.length) return [];
  const S = stages(s, grid), lead = new Set(Object.values(s.generals).filter((g) => g.nation === pid && g.status === 'active' && g.unit == null).map((g) => g.castle));
  const L = s.castles.filter((c) => c.owner === pid && c.kind !== 'pass' && !c.founding && !besieged(s, grid, c)).map((c) => [S.includes(c) ? -99 : Math.min(...foes.map((x) => grid.dist(x.tile, c.tile))) + (lead.has(c.id) ? 0 : 8 * k), c]).sort((a, b) => a[0] - b[0]).filter(([d], i) => !i || d <= 14 * k).slice(0, 8);
  const now = powerOf(s, pid), use = foodUse(s, pid), wait = Math.min((((21 - (s.turn - 1)) % 36) + 36) % 36 || 36, s.rogue ? Math.max(1, runEnd(s) + 1 - s.turn) : 36); let men = use > 0 ? Math.max(0, ((n.food + n.gold * 0.3) / (wait + 1) + foodIn(s, pid)) / (use / Math.max(1, now)) - now) : 1e9; const out = [];
  for (const [, c] of L) {
    const amt = Math.floor(Math.min(gold / draftCost(c, s), men, draftLeft14(s, c), (c.pop - (c.pop0 || c.pop) * 0.4) * 1000, roomOf(c, s)) / 1000) * 1000; if (amt < 1000) continue;
    out.push({ c, amt }); gold -= amt * draftCost(c, s); men -= amt;
  }
  return out;
}
export function draftFront(s, grid) {
  let sum = 0, gold = 0, n = 0; for (const { c, amt } of draftFrontPlan(s, grid)) if (draft14(s, c.id, amt).ok) { n++; sum += amt; gold += amt * draftCost(c, s); }
  return n ? { ok: true, msg: `💂 전선 ${n}개 성에서 ${fmtTroops(sum)} 징병 (금 -${fmtGold(gold)})` } : { ok: false, msg: '지금은 징병할 수 없습니다.' };
}
export function draft14(s, castleId, amt) {
  const c = s.castles[castleId];
  const n = s.nations[c.owner];
  amt = Math.min(Math.floor(amt / 100) * 100, draftMax14(s, c));
  if (amt < 100) return { ok: false, msg: '징병할 수 없습니다.' };
  n.gold -= amt * draftCost(c, s);
  c.troops += amt;
  c.pop = Math.max(1, Math.round((c.pop - amt / 1000) * 10) / 10);
  return { ok: true, msg: `${c.name}에서 ${fmtTroops(amt)} 징병 (금 -${fmtGold(amt * draftCost(c, s))})` };
}

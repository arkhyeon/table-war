// ───────── 기연: 난세 땅에 숨은 세계유산과 이름난 건축물 ─────────
// 판마다 21곳 가운데 여덟 곳이 빈 땅에 놓임. 내 부대가 그 칸이나 바로 옆에 닿으면 저절로 찾은 것이 되어 저마다 다른 힘을 줌 (먼저 찾는 다툼은 없음: 컴퓨터는 모름)
// s.sites = [{ k 이름, tile 자리, by 찾은 순(없으면 아직), seen 눈에 띈 적 있음 }]
import { T } from './rules.js';
import { makeRng } from './rng.js';
import { log, order, sortie, findPath, fogOn, gensOf, nearestCastle, enemy } from './hex14.js';
import { pathDays } from './hex14reach.js';
import { freshItem, giveItem, itemName, itemText } from './hex14items.js';
import { scoutFrom, SCOUT_TROOPS } from './hex14scout.js';
import { wouldBe } from './hex14odds.js';
import { refresh, offer, defect, nextCrisis } from './hex14rogue.js';
import { pixelToCell } from './hex.js';

export const SITE_N = 8, FAR = new Set(['troy', 'chichen', 'star']); // FAR: 도읍 바로 곁에는 놓지 않음 (첫 순부터 너무 큰 힘)
const mine = (s) => s.castles.filter((c) => c.owner === s.playerId), towns = (s) => mine(s).filter((c) => c.kind !== 'pass');
const home = (s) => mine(s).find((c) => c.capital) || mine(s).sort((a, b) => b.troops - a.troops)[0];
const NAME = { war: '무력', lead: '통솔', intel: '지력', pol: '정치' };
// 장수단의 능력치를 올림: 장수단은 판이 끝나도 남고(g.gift), 장수단 없이 하는 판이면 그 판의 우리 장수 모두
function teach(s, k) {
  const band = s.band?.ids, L = Object.values(s.generals).filter((g) => (band ? band.includes(g.id) : g.nation === s.playerId && g.status === 'active')), v = band ? 1 : 2;
  for (const g of L) { if (g[k] >= 100) continue; g[k] = Math.min(100, g[k] + v); if (band) { g.gift ||= {}; g.gift[k] = (g.gift[k] || 0) + v; } }
  return band ? `${L.map((g) => g.name).join('·')}의 ${NAME[k]}이(가) 1 올랐습니다. 이 판이 끝나도 남습니다.` : `우리 장수 모두 ${NAME[k]}이(가) ${v} 올랐습니다.`;
}
const lesson = (k) => ({ gift: `장수단 ${NAME[k]} +1 (계속 남음)`, run: (s) => teach(s, k) });

// name 이름 · at 어디·언제 · say 한 줄 이야기 · on 어울리는 땅 · gift 주는 것(지도에서 누르면 보임) · m 판 끝까지 이어지는 힘 · run 찾은 순간 한 번 (얻은 것을 글로 돌려줌)
export const SITES = {
  pyramid: { name: '피라미드', at: '이집트 · 기원전 2560년 무렵', say: '돌 230만 개를 쌓아 올린 왕의 무덤. 스핑크스가 그 앞을 지킵니다.', on: [T.DESERT], gift: '보물 한 점',
    run: (s, rng) => { const k = freshItem(s, rng), g = k && giveItem(s, s.playerId, k); if (!k) { s.nations[s.playerId].gold += 40000; return '금 4만을 찾아냈습니다.'; } return { text: `묻혀 있던 보물 「${itemName(s, k)}」을(를) 찾아냈습니다 — ${itemText(k)}${g ? ` (${g.name}이(가) 지님)` : ''}.`, item: k }; } },
  henge: { name: '스톤헨지', at: '영국 · 기원전 3000~2000년', say: '하짓날 아침이면 돌기둥 사이로 해가 떠오릅니다. 누가 왜 세웠는지는 아직도 수수께끼입니다.', on: [T.PLAINS], gift: '천명 카드 한 장 더', run: (s) => { offer(s, '스톤헨지'); return '하늘의 뜻을 읽어 천명 카드를 한 장 더 고릅니다.'; } },
  colosseum: { name: '콜로세움', at: '로마 · 서기 80년', say: '5만 명이 둘러앉아 검투사의 싸움을 지켜보던 경기장입니다.', on: [T.PLAINS, T.HILLS], ...lesson('war') },
  parthenon: { name: '파르테논 신전', at: '아테네 · 기원전 447~432년', say: '지혜의 여신 아테나에게 바친 신전. 이 언덕 아래에서 소크라테스가 묻고 다녔습니다.', on: [T.HILLS, T.PLAINS], ...lesson('intel') },
  angkor: { name: '앙코르와트', at: '캄보디아 · 12세기', say: '너른 해자로 둘러싼, 세계에서 가장 큰 사원입니다. 밀림 속에서 다섯 탑이 솟습니다.', on: [T.FOREST, T.PLAINS], gift: '모든 성에 병사 3천', run: (s) => { const L = mine(s); for (const c of L) c.troops += 3000; return `순례자들이 창을 들고 따라나서, 성 ${L.length}곳에 병사 3천씩 모였습니다.`; } },
  machu: { name: '마추픽추', at: '페루 · 15세기', say: '해발 2,430m 산마루에 숨은 잉카의 도시. 층층이 쌓은 밭에서 옥수수를 길렀습니다.', on: [T.MOUNTAIN, T.HILLS], gift: '병량 소모 −25%', m: { eat: -0.25 } },
  chichen: { name: '치첸이트사', at: '멕시코 · 9~12세기', say: '네 면의 계단 91개씩에 꼭대기 단을 더하면 365. 피라미드 하나가 달력입니다.', on: [T.FOREST, T.PLAINS], gift: '다음 고비를 싸우지 않고 넘김', run: (s) => { const n = nextCrisis(s); if (!n || n.id === 'last' || s.final) { s.nations[s.playerId].gold += 50000; return '피해 갈 고비가 남지 않아 금 5만을 대신 얻었습니다.'; } (s.rogue.skip ||= []).push(n.i); return `달력이 앞날을 알려 주어, 다가오던 고비 「${n.name}」을(를) 싸우지 않고 넘기게 되었습니다.`; } },
  petra: { name: '페트라', at: '요르단 · 1세기', say: '붉은 바위 절벽을 통째로 파내 지은 도시. 향료를 실은 낙타가 쉬어 가던 곳입니다.', on: [T.DESERT, T.HILLS], gift: '금 수입 +12%', m: { gold: 0.12 } },
  moai: { name: '모아이', at: '이스터섬 · 1250~1500년', say: '섬사람들이 세운 거대한 돌사람이 900기쯤. 바다를 등지고 마을을 지켜봅니다.', on: [T.PLAINS], sea: true, gift: '성 수비병 피해 −10%', m: { guard: 0.11 } },
  star: { name: '첨성대', at: '신라 경주 · 7세기', say: '선덕여왕 때 돌을 27단 쌓아 만든, 지금까지 남은 동양에서 가장 오래된 천문대입니다.', on: [T.PLAINS], gift: '안개를 걷고 온 지도를 봄', run: (s, rng, grid) => { if (s.seen && fogOn(s)) { s.seen.fill(1); for (const c of s.castles) if (c.owner !== s.playerId) s.intel[c.id] = [Math.round(c.troops), s.turn, Math.round(c.dur), c.owner]; for (const x of s.sites) x.seen = true; return '별을 보고 길을 헤아려 온 땅의 생김새와 성의 자리를 모두 알게 되었습니다.'; } s.rogue.reroll += 2; return '이미 온 땅이 보이는 판이라, 천명 카드를 다시 뽑을 기회를 두 번 얻었습니다.'; } },
  wall: { name: '만리장성', at: '중국 · 기원전 3세기~17세기', say: '여러 왕조가 2천 년에 걸쳐 쌓고 이은 성벽. 모두 합치면 2만 km가 넘습니다.', on: [T.HILLS, T.MOUNTAIN], gift: '모든 성의 성벽 +40%, 말끔히 고침', run: (s) => { const L = mine(s); for (const c of L) { c.maxDur = Math.round(c.maxDur * 1.4); c.dur = c.maxDur; } return `성 ${L.length}곳의 성벽이 더 높고 단단해졌습니다.`; } },
  terra: { name: '병마용', at: '중국 시안 · 기원전 210년 무렵', say: '진시황의 무덤을 지키는 흙 병사 8천. 1974년 우물을 파던 농부가 찾아냈습니다.', on: [T.PLAINS, T.DESERT], gift: '도읍에 병사 1만', run: (s) => { const c = home(s); if (c) c.troops += 10000; return `잠들어 있던 병사 1만이 깨어나 ${c?.name || '도읍'}에 줄지어 섰습니다.`; } },
  pharos: { name: '알렉산드리아 등대', at: '이집트 · 기원전 280년 무렵', say: '100m 높이에서 밤바다를 비추던 등대. 14세기까지 이어진 지진에 무너졌습니다.', on: [T.PLAINS, T.DESERT], sea: true, gift: '시야 +2칸, 이동 속도 +8%', m: { sight: 2, speed: 0.08 } },
  garden: { name: '공중정원', at: '바빌론 · 전설', say: '고향의 산을 그리워하는 왕비에게 왕이 지어 주었다는 정원. 아직 그 터를 찾지 못했습니다.', on: [T.DESERT, T.PLAINS], gift: '모든 도시의 인구 +10%', run: (s) => { const L = towns(s); for (const c of L) { c.pop = Math.round(c.pop * 11) / 10; c.popMax = Math.max(c.popMax || 0, c.pop); } return `살기 좋다는 소문이 퍼져 도시 ${L.length}곳의 인구가 늘었습니다.`; } },
  pisa: { name: '피사의 사탑', at: '이탈리아 · 1173~1372년', say: '무른 땅 탓에 짓는 동안 기울기 시작했지만, 8백 년 넘게 쓰러지지 않았습니다.', on: [T.PLAINS], gift: '다른 기연 하나의 힘을 무작위로', run: (s, rng, grid) => { const L = Object.keys(SITES).filter((k) => k !== 'pisa' && !s.sites.some((x) => x.k === k)), k = L[Math.floor(rng() * L.length)], r = grant(s, k, rng, grid), o = typeof r === 'object' ? r : { text: r }; s.sites.find((x) => x.k === 'pisa').as = k; return { ...o, text: `기우뚱한 운이 「${SITES[k].name}」 쪽으로 기울었습니다. ${o.text}` }; } },
  simbel: { name: '아부심벨 신전', at: '이집트 · 기원전 13세기', say: '람세스 2세가 제 모습 넷을 20m 높이로 바위에 새겼습니다. 댐에 잠길 뻔해 통째로 옮겼습니다.', on: [T.DESERT, T.HILLS], ...lesson('lead') },
  taj: { name: '타지마할', at: '인도 아그라 · 1632~1653년', say: '황제 샤자한이 먼저 떠난 아내를 그리며 하얀 대리석으로 지은 무덤입니다.', on: [T.PLAINS], gift: '외교 수락 +20%p', m: { dip: 0.2 } },
  troy: { name: '트로이의 목마', at: '트로이 · 전설', say: '십 년을 버틴 성이 선물로 받은 목마 하나에 무너졌습니다.', on: [T.PLAINS, T.DESERT], gift: '가장 가까운 적의 성 하나가 성문을 엶', run: (s, rng, grid) => { s.rogue.got = null; defect(s, grid); const t = s.rogue.got; s.rogue.got = null; return `목마에 숨은 병사들이 밤중에 내려왔습니다. ${t}.`; } },
  basil: { name: '성 바실리 대성당', at: '모스크바 · 1555~1561년', say: '저마다 다른 빛깔의 양파 지붕. 이반 4세가 싸움에 이긴 것을 기려 지었습니다.', on: [T.TUNDRA, T.PLAINS], gift: '부대 사기가 날마다 +3', m: { drum: 3 } },
  djenne: { name: '젠네 대사원', at: '말리 · 지금 건물은 1907년', say: '세계에서 가장 큰 흙 건물. 해마다 온 마을이 모여 새 진흙을 바릅니다.', on: [T.DESERT, T.PLAINS], ...lesson('pol') },
  notre: { name: '노트르담 대성당', at: '파리 · 1163~1345년', say: '180년 넘게 걸려 지은 성당. 2019년 큰불을 겪고 다섯 해 만에 다시 문을 열었습니다.', on: [T.PLAINS], gift: '싸워 잃은 병사의 30%가 돌아옴', m: { heal: 0.3 } },
};
const grant = (s, k, rng, grid) => { const S = SITES[k]; if (S.m) refresh(s); return S.run ? S.run(s, rng, grid) : `이제부터 ${S.gift}. 이 판이 끝날 때까지 이어집니다.`; };
// 찾은 기연 가운데 판 끝까지 이어지는 힘 (피사의 사탑은 옮겨 받은 힘으로)
export const siteMods = (s) => (s.sites || []).filter((x) => x.by).map((x) => SITES[x.as || x.k]?.m).filter(Boolean);
export const siteOpen = (s, x) => !x.by && siteKnown(s, x); // 눈에 띄었고 아직 닿지 않은 곳
export const siteKnown = (s, x) => !!x.by || !fogOn(s) || !!s.seen?.[x.tile]; // 안개 속이면 아직 무엇인지 모름

// 놓기: 걸어서 닿고 성에서 네 칸 넘게 떨어진 땅 (그림이 성과 겹치지 않게). 둘은 우리 도읍 가까이, 나머지는 서로 멀찍이. 자리마다 땅에 어울리는 것을 고름
// 세계 정복: 실제 지도이니 진짜 그 자리에. [경도, 위도, 세운 해] — 그 시대에 서 있던 것만 (이스터섬은 지도에 없어 모아이는 빠짐)
const REAL = {
  pyramid: [31.13, 29.98, -2560], henge: [-1.83, 51.18, -2500], colosseum: [12.49, 41.89, 80], parthenon: [23.73, 37.97, -432], angkor: [103.87, 13.41, 1150], machu: [-72.54, -13.16, 1450], chichen: [-88.57, 20.68, 900], petra: [35.44, 30.33, 50],
  star: [129.22, 35.83, 640], wall: [116.02, 40.36, -220], terra: [109.28, 34.38, -220], pharos: [29.89, 31.21, -280], garden: [44.42, 32.54, -600], pisa: [10.4, 43.72, 1173], simbel: [31.63, 22.34, -1250], taj: [78.04, 27.17, 1653],
  troy: [26.24, 39.96, -1200], basil: [37.62, 55.75, 1561], djenne: [-4.55, 13.91, 1200], notre: [2.35, 48.85, 1163],
};
function realSites(s, grid, geo, year) {
  const out = [], off = (t) => Math.min(...s.castles.map((c) => grid.dist(c.tile, t)));
  for (const [k, [lon, lat, y]] of Object.entries(REAL)) {
    if (y > year) continue; const t0 = pixelToCell(grid.size, grid.cols, grid.rows, ...geo.toPx(lon, lat)); let best = -1, bs = 1e9, from = -1, fd = 9;
    // 진짜 자리에서 가장 가까운 땅부터 걸어서 닿는 곳만 (첨성대가 바다 건너에 놓이지 않게), 그 가운데 성 그림과 겹치지 않는 칸
    for (let t = 0; t < grid.N; t++) { const d = grid.dist(t, t0); if (d < fd && grid.passable(t)) { fd = d; from = t; } }
    if (from < 0) continue; const step = new Map([[from, 0]]), q = [from];
    for (const t of q) {
      const n = step.get(t); if (n < 14) for (const j of grid.nb[t]) if (!step.has(j) && grid.passable(j)) { step.set(j, n + 1); q.push(j); }
      const d = grid.dist(t, t0); if (d >= bs || grid.river[t] || grid.nb[t].length !== 6) continue;
      const o = off(t), v = d + Math.max(0, 4 - o) * 2.2 + Math.max(0, 5 - Math.min(9, ...out.map((x) => grid.dist(x.tile, t)))) * 2; if (o > 1 && v < bs) { bs = v; best = t; }
    }
    if (best >= 0) out.push({ k, tile: best, by: 0 });
  }
  return out;
}
export function placeSites(s, grid, real = null) {
  if (real?.geo) { s.sites = realSites(s, grid, real.geo, real.year); return s; }
  const rng = makeRng(`sites:${s.seed}`), cap = home(s), K = grid.k || 1, d = new Int32Array(grid.N).fill(-1), q = [cap.tile]; d[cap.tile] = 0;
  for (let i = 0; i < q.length; i++) for (const j of grid.nb[q[i]]) if (d[j] < 0 && grid.passable(j)) { d[j] = d[q[i]] + 1; q.push(j); }
  const row = (t) => Math.floor(t / grid.cols), off = (t) => Math.min(...s.castles.map((c) => grid.dist(c.tile, t)));
  const land = rng.shuffle(q.filter((t) => row(t) > 2 && row(t) < grid.rows - 3 && (grid.wrap || (t % grid.cols > 2 && t % grid.cols < grid.cols - 3)) && !grid.river[t] && grid.nb[t].length === 6 && off(t) >= 4));
  const out = [], left = new Set(Object.keys(SITES)), shore = (t) => grid.nb[t].some((j) => grid.water[j]), apart = (t, r) => out.every((x) => grid.dist(x.tile, t) >= r);
  const fit = (t, near) => { const L = rng.shuffle([...left].filter((k) => !near || !FAR.has(k))), sea = shore(t); return L.find((k) => SITES[k].sea && sea) || L.find((k) => !SITES[k].sea && SITES[k].on[0] === grid.terrain[t]) || L.find((k) => !SITES[k].sea && SITES[k].on.includes(grid.terrain[t])); };
  const put = (ok, r, near) => { for (const t of land) { if (!ok(d[t]) || !apart(t, r)) continue; const k = fit(t, near); if (k) { left.delete(k); out.push({ k, tile: t, by: 0 }); return true; } } return false; };
  for (const [a, b] of [[4, 8], [7, 13]]) put((x) => x >= a * K * 0.75 && x <= b * K * 0.75, 6 * K * 0.6, true) || put((x) => x >= 3 && x <= 14 * K, 5, true);
  for (const [n, far] of [[6, 30 * K], [SITE_N, 1e9]]) for (let r = 13 * K; out.length < n && r > 4; r -= 2) while (out.length < n && put((x) => x > 9 * K && x <= far, r)); // 넷은 걸어서 두세 순 안에 닿는 곳, 나머지는 어디든
  s.sites = out; return s;
}

// 날마다: 처음 눈에 띈 곳을 알리고, 부대가 닿은 곳은 그 자리에서 힘을 얻음
export function siteDay(s, grid) {
  if (!s.sites || s.over || !s.nations[s.playerId].alive) return; const pid = s.playerId;
  for (const x of s.sites) {
    if (!x.seen && siteKnown(s, x)) { x.seen = true; if (fogOn(s) && !x.by) { log(s, `✨ 기연 「${SITES[x.k].name}」을(를) 찾았습니다 — 부대가 닿으면 ${SITES[x.k].gift}.`, 'info', [pid]); s.fx.push({ type: 'site', tile: x.tile, text: SITES[x.k].name }); } }
    if (x.by) continue; const u = s.units.find((v) => v.nation === pid && !v.dead && !v.routed && (v.tile === x.tile || grid.nb[x.tile].includes(v.tile))); if (!u) continue;
    x.by = s.turn; x.seen = true; const S = SITES[x.k], r = grant(s, x.k, makeRng(`site:${s.seed}:${x.k}`), grid), o = typeof r === 'object' ? r : { text: r }, who = gensOf(s, u.gens)[0]?.name || '부대';
    log(s, `✨ ${who}이(가) 기연 「${S.name}」에 닿았습니다 — ${o.text}`, 'info', [pid]);
    s.fx.push({ type: 'site', tile: x.tile, text: S.name, got: true }); (s.eventsQ ||= []).push({ title: `✨ ${S.name}`, text: o.text, say: S.say, at: S.at, nations: [pid], site: x.k, item: o.item, tile: x.tile });
    if (u.siteBack && !u.queue?.length) u.order = null;
  }
  // 기연만 보러 나온 부대는 볼일이 끝나면 떠나온 성으로 돌아감 (빼앗겼으면 가까운 성)
  for (const u of s.units) { if (!u.siteBack || u.nation !== pid || u.order || u.dead || u.routed) continue; const h = s.castles[u.siteBack - 1], c = h?.owner === pid ? h : nearestCastle(s, grid, u.tile, pid); if (!c || !order(s, grid, u, 'castle', c.id).ok) delete u.siteBack; }
}

// 「부대 보내기」: 들에 있고 할 일 없는(또는 살피러 다니는) 부대나, 성에서 싸움에 덜 아쉬운 장수 하나에 병사 1천 — 걸어서 빨리 닿는 쪽
export function sitePlan(s, grid, x) {
  const pid = s.playerId; let best = null; const see = (o) => { if (o.days < (best?.days ?? 1e9)) best = o; };
  const days = (u) => { const path = findPath(s, grid, u.tile, x.tile, pid, !!u.navy); return path?.length ? [pathDays(s, grid, { path, mp: 0, ...u }, path), path] : []; };
  for (const u of s.units) if (u.nation === pid && !u.dead && !u.routed && !u.transfer && !u.march && (!u.order || u.scout) && !s.units.some((e) => enemy(s, pid, e.nation) && grid.dist(e.tile, u.tile) <= 2)) { const [n, path] = days(u); if (n) see({ u, path, days: n, name: gensOf(s, u.gens)[0]?.name }); }
  for (const c of mine(s).sort((a, b) => grid.dist(a.tile, x.tile) - grid.dist(b.tile, x.tile)).slice(0, 4)) { const g = scoutFrom(s, c); if (!g || c.founding || c.troops < SCOUT_TROOPS + 1000) continue; const [n, path] = days({ ...wouldBe(s, c, [g.id], SCOUT_TROOPS), id: -1, siteBack: 1 }); if (n) see({ c, g, path, days: n, name: g.name }); }
  return best;
}
// 못 보내는 까닭 (기연 카드에 보임)
export function siteWhy(s, grid, x) {
  const L = mine(s).filter((c) => !c.founding).sort((a, b) => grid.dist(a.tile, x.tile) - grid.dist(b.tile, x.tile)).slice(0, 4);
  if (!L.some((c) => findPath(s, grid, c.tile, x.tile, s.playerId, !!c.port)?.length)) return '걸어갈 길이 없어요';
  const G = L.filter((c) => scoutFrom(s, c)); if (!G.length) return '가까운 성에 보낼 장수가 없어요';
  return G.some((c) => c.troops >= SCOUT_TROOPS + 1000) ? '지금은 보낼 수 없어요' : '가까운 성에 병사가 모자라요';
}
export function sendToSite(s, grid, k) {
  const x = s.sites?.find((q) => q.k === k), P = x && !x.by && sitePlan(s, grid, x); if (!P) return { ok: false, msg: '지금은 보낼 부대나 걸어갈 길이 없습니다.' };
  let u = P.u, back = 0; if (!u) { const r = sortie(s, grid, P.c.id, [P.g.id], SCOUT_TROOPS, false, x.tile); if (!r.ok) return r; u = r.unit; back = P.c.id + 1; }
  delete u.scout; u.queue = []; const o = order(s, grid, u, 'tile', x.tile); if (!o.ok) return o; if (back) u.siteBack = back; if (P.path[0] === u.tile) u.path = P.path.slice(1); // 카드에 보인 바로 그 길로 (날수가 달라지지 않게)
  return { ok: true, unit: u, msg: `✨ ${P.name} 부대가 ${siteKnown(s, x) ? `「${SITES[k].name}」` : '수상한 빛'}을(를) 찾아 떠납니다 (${pathDays(s, grid, u) || P.days}일쯤)` };
}

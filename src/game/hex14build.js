import { t14, castleGens } from './hex14traits.js';
import { rm } from './hex14mod.js';
import { T } from './rules.js';
import { makeRng } from './rng.js';
// ───────── 육각 전장 모드: 도시 시설 건설 ─────────
import { fmtGold } from './format.js';
import { log, enemy } from './hex14.js';
import { hasPolicy } from './hex14policy.js';
import { goldOf, foodUse } from './hex14gov.js';

// 도시 시설: 도시마다 세 칸(도읍 네 칸)뿐이라, 한 가지를 3단계까지 올려 그 도시의 특기로 만들지 골고루 섞을지 고름.
// 값: 병사 1명 = 금 10으로 쳐서 한 단계가 12순쯤이면 본전. 한 순 이득 — 시장 760(보통 도시) · 둔전 930 · 병영 1,300 · 서원 장수 4명이면 공적 3천
// fx(l): l = 단계(특산이 맞으면 1.5배), top: 3단계에 덤으로 붙는 것
const pc = (v) => `${Math.round(v)}%`;
export const BUILDINGS = {
  market: { name: '시장', icon: '🏪', cost: 10000, desc: '금 수입', fx: (l) => `금 +${pc(20 * l)}, 순마다 +${Math.round(300 * l)}`, top: '큰 장 — 순마다 금 1,000 더' },
  farmland: { name: '둔전', icon: '🌾', cost: 7500, desc: '병량', fx: (l) => `순마다 병량 +${Math.round(1200 * l)}, 가을 수확 +${pc(50 * l)}`, top: '큰 창고 — 둘레 8칸 우리 부대는 보급이 안 끊김' },
  barracks: { name: '병영', icon: '🥁', cost: 11000, desc: '자원병', fx: (l) => `순마다 자원병 +${Math.round(130 * l)}명`, top: '정예병 — 여기서 나간 부대 공격 +8%' },
  wall: { name: '성벽', icon: '🧱', cost: 10000, desc: '지키기', fx: (l) => `성벽 +${pc(40 * l)}, 성의 반격 +${pc(10 * l)}`, top: '철옹성 — 지키는 병사 피해 −20%' },
  station: { name: '역참', icon: '🐎', cost: 5000, desc: '이동·시야', fx: (l) => `이 도시 땅에서 우리 부대 이동 +${pc(25 * l)}, 시야 +${Math.round(2 * l)}칸, 보내는 수송대 2배 빠름`, top: '파발 — 여기서 나간 부대 열흘 동안 이동 +25%' },
  academy: { name: '서원', icon: '📚', cost: 8000, desc: '장수 키우기', fx: (l) => `머무는 장수마다 공적 +${Math.round(800 * l)}/순`, top: '태학 — 정책 칸 하나 더 (나라에 하나만)' },
  clinic: { name: '의원', icon: '🏥', cost: 8000, desc: '치료', fx: (l) => `둘레 10칸 싸움에서 잃은 병사의 ${pc(10 * l)}가 돌아옴`, top: '의성 — 역병이 없고 인구가 두 배로 늘어남' },
  shipyard: { name: '조선소', icon: '⛵', cost: 9000, desc: '물길', fx: (l) => `여기서 나간 부대는 물 위에서 안 약해짐${l > 1 ? ` (공격 +${pc(15 * (l - 1))})` : ''}, 순마다 금 +${Math.round(300 * l)}`, top: '큰 선단 — 물 위 이동 +30%', port: true },
};
export const BMAX = 3, BTURNS = 2;
for (const b of Object.values(BUILDINGS)) { b.max = BMAX; b.turns = BTURNS; }
// 도시의 특산: 땅 생김새에서 정해짐. 같은 시설을 지으면 효과가 1.5배 — 어느 성을 노리고 무엇을 지을지가 달라짐
export const PERKS = { market: '교역의 길목', farmland: '기름진 들', barracks: '무쇠 산지', wall: '험한 터', station: '말 목장', academy: '선비 고을', clinic: '약초 골', shipyard: '뱃길 목' };
export function setPerks(s, grid) {
  for (const c of s.castles) {
    if (c.perk !== undefined || c.founding) continue;
    if (c.kind === 'pass') { c.perk = null; continue; }
    const n = {}; let all = 0, riv = 0; const seen = new Set([c.tile]); let ring = [c.tile];
    for (let r = 0; r < 3; r++) { const nx = []; for (const t of ring) for (const x of grid.nb[t]) if (!seen.has(x)) { seen.add(x); nx.push(x); } ring = nx; }
    for (const t of seen) { if (grid.sea?.[t]) continue; all++; n[grid.terrain[t]] = (n[grid.terrain[t]] || 0) + 1; if (grid.river?.[t]) riv++; }
    const sh = (...k) => k.reduce((a, x) => a + (n[x] || 0), 0) / Math.max(1, all);
    const W = { market: 0.22 + (c.capital ? 0.25 : 0) + (c.port ? 0.1 : 0), farmland: sh(T.PLAINS) * (0.4 + Math.min(0.5, riv / 12)), barracks: sh(T.HILLS, T.MOUNTAIN) * 0.7 + 0.05, wall: sh(T.MOUNTAIN) * 0.7 + 0.06, station: sh(T.DESERT, T.TUNDRA) * 0.9 + sh(T.PLAINS) * 0.25, academy: 0.2, clinic: sh(T.FOREST) * 0.7 + 0.08, shipyard: c.port ? 0.35 : 0 };
    const rng = makeRng(`perk:${s.seed}:${c.id}`); let x = rng() * Object.values(W).reduce((a, b) => a + b, 0); c.perk = 'market'; for (const k in W) { x -= W[k]; if (x <= 0) { c.perk = k; break; } }
  }
}
const FOUND_TURNS = 9; // 옛 저장에서 짓고 있던 새 도시는 끝까지 지어 줌

export const lv = (c, k) => c.bld?.[k] || 0;
export const bl = (c, k) => { const l = c?.bld?.[k] || 0; return l && c.perk === k ? l * 1.5 : l; }; // 효과를 셈할 때 쓰는 단계 (특산이 맞으면 1.5배)
export const topOf = (c, k) => (c?.bld?.[k] || 0) >= BMAX;
export const foodMake = (s, c) => (c.kind === 'pass' || c.owner === null || c.founding ? 0 : Math.round(1200 * bl(c, 'farmland'))); // 둔전: 순마다 들어오는 병량
export const marketGold = (c) => 300 * (bl(c, 'market') + bl(c, 'shipyard')) + (topOf(c, 'market') ? 1000 : 0);
export const slotsOf = (c) => (c.kind === 'pass' ? 2 : c.founding ? 0 : c.capital ? 4 : 3);
export const usedSlots = (c) => Object.values(c.bld || {}).reduce((a, b) => a + b, 0) + (c.build ? 1 : 0);

// 단계가 오를수록 비쌈 (1배 → 1.3배 → 1.6배). 축성 장려 정책이면 30% 싸게
export const buildCost = (s, c, k) => Math.round((BUILDINGS[k].cost * (1 + 0.3 * Math.min(2, lv(c, k))) * (1 + rm(s, c.owner, 'build')) * (hasPolicy(s, c.owner, 'fortify') ? 0.7 : 1) * (1 - t14(castleGens(s, c), '건축'))) / 100) * 100;

export function canBuild(s, c, k) {
  if (s.units.some((u) => u.nation !== c.owner && u.nation !== null && s.nations[u.nation] && (u.order?.kind === 'castle' && u.order.id === c.id) && u.path.length <= 1)) return '공격받고 있어 지을 수 없습니다.';
  const b = BUILDINGS[k];
  if (!b) return '없는 시설입니다.';
  if (c.founding) return '아직 공사 중인 도시입니다.';
  if (c.kind === 'pass' && k !== 'wall' && k !== 'clinic') return '관문에는 성벽과 의원만 지을 수 있습니다.';
  if (b.port && !c.port) return '항구에만 지을 수 있습니다.';
  if (c.build) return `이미 ${BUILDINGS[c.build.type].name}을(를) 짓는 중입니다.`;
  if (lv(c, k) >= b.max) return '더 올릴 수 없습니다.';
  if (usedSlots(c) >= slotsOf(c)) return `지을 자리가 다 찼습니다 (${slotsOf(c)}칸).`;
  if (s.nations[c.owner].gold < buildCost(s, c, k)) return `금이 모자랍니다 (${fmtGold(buildCost(s, c, k))}).`;
  return null;
}

export function startBuild(s, cid, k) {
  const c = s.castles[cid];
  const why = canBuild(s, c, k);
  if (why) return { ok: false, msg: why };
  s.nations[c.owner].gold -= buildCost(s, c, k);
  const left = hasPolicy(s, c.owner, 'fortify') || rm(s, c.owner, 'haste') ? 1 : BTURNS;
  c.build = { type: k, left };
  return { ok: true, msg: `${c.name}: ${BUILDINGS[k].name} 공사 시작 (${left}순)` };
}

export function cancelBuild(s, cid) {
  const c = s.castles[cid];
  if (!c.build) return { ok: false, msg: '짓는 것이 없습니다.' };
  const back = Math.round(buildCost(s, c, c.build.type) * 0.5);
  s.nations[c.owner].gold += back;
  c.build = null;
  return { ok: true, msg: `공사를 멈췄습니다 (금 ${fmtGold(back)} 돌려받음).` };
}

// 헐기: 자리를 비워 다른 것을 지으려고 한 단계 내림 (값의 30%를 돌려받음)
export function razeOne(s, cid, k) {
  const c = s.castles[cid]; if (!lv(c, k)) return { ok: false, msg: '헐 것이 없습니다.' };
  if (k === 'wall') { const cut = wallAdd(c); c.maxDur -= cut; c.dur = Math.min(c.dur, c.maxDur); }
  c.bld = { ...c.bld, [k]: lv(c, k) - 1 }; if (!c.bld[k]) delete c.bld[k];
  const back = Math.round(BUILDINGS[k].cost * 0.3); s.nations[c.owner].gold += back;
  return { ok: true, msg: `${c.name}의 ${BUILDINGS[k].name}을(를) 한 단계 헐었습니다 (금 ${fmtGold(back)} 돌려받음).` };
}
const raise = (c, k) => { c.bld = { ...(c.bld || {}), [k]: lv(c, k) + 1 }; if (k === 'wall') { const add = wallAdd(c); c.maxDur += add; c.dur += add; } };
// 카드 「장인 길드」: 도시마다 지금 가장 이로운 시설이 바로 한 단계 섬 (자리가 다 찬 도시와 관문은 빼고)
export const raiseAll = (s, grid, nid) => { const L = buildPlan(s, grid, nid).filter((p) => p.c.kind !== 'pass'); for (const p of L) raise(p.c, p.k); return L; };
const wallAdd = (c) => Math.round((c.kind === 'pass' ? 6000 : 3000) * 0.4 * (c.perk === 'wall' ? 1.5 : 1));

// 한 턴마다: 공사 진행 (옛 저장의 새 도시가 완공되면 관할 다시 나눔)
export function buildTurn(s, grid, redistrict) {
  let regrid = false;
  for (const c of s.castles) {
    if (c.owner === null) continue;
    if (c.founding) {
      c.founding -= 1;
      c.dur = Math.min(c.maxDur, c.dur + c.maxDur / FOUND_TURNS);
      if (c.founding <= 0) {
        delete c.founding;
        Object.assign(c, { pop: 20, devMax: 500, dur: c.maxDur });
        regrid = true;
        log(s, `🏯 ${c.name}이(가) 완공되었습니다!`, 'capture', [c.owner]);
      }
      continue;
    }
    if (!c.build) continue;
    c.build.left -= 1;
    if (c.build.left > 0) continue;
    const k = c.build.type;
    c.build = null;
    raise(c, k);
    log(s, `${BUILDINGS[k].icon} ${c.name}의 ${BUILDINGS[k].name}이(가) 완공되었습니다 (${lv(c, k)}단계${topOf(c, k) ? ` · ${BUILDINGS[k].top.split(' — ')[0]}` : ''}).`, 'info', [c.owner]);
  }
  if (regrid) redistrict(s, grid);
}

// 무엇을 지으면 좋을까: 도시마다 시설의 한 순 이득(금으로 침)을 어림해 값으로 나눔. 추천 단추·자동 짓기·컴퓨터가 모두 이것을 씀
export function buildPlan(s, grid, nid, threat = () => 0) {
  const n = s.nations[nid], K = grid.k || 1, mine = s.castles.filter((c) => c.owner === nid && !c.founding), foes = s.castles.filter((c) => c.owner !== nid && c.owner !== null && enemy(s, nid, c.owner)), out = [];
  if (!mine.length) return out;
  const eat = foodUse(s, nid); let make = mine.reduce((a, c) => a + foodMake(s, c) + (c.build?.type === 'farmland' ? 1200 : 0), 0); const need = () => (n.food < (eat - make) * 14 ? 1.8 : make > eat * 0.7 ? 0.35 : 0.8); let hungry = need();
  const stay = new Map(); for (const g of Object.values(s.generals)) if (g.nation === nid && g.status === 'active' && g.castle != null) stay.set(g.castle, (stay.get(g.castle) || 0) + 1);
  const school = mine.some((c) => lv(c, 'academy') > 0 || c.build?.type === 'academy'), war = s.units.some((u) => u.nation === nid && !u.transfer) ? 1.15 : 1;
  const pick = (c) => {
    const near = foes.length ? Math.min(...foes.map((f) => grid.dist(f.tile, c.tile))) / K : 99, th = threat(c), front = th > 0 ? 1 : near <= 8 ? 0.8 : near <= 14 ? 0.35 : 0.05, g = stay.get(c.id) || 0, cap = c.capital ? 1 : 0;
    const V = c.kind === 'pass' ? { wall: 700 + 1100 * front, clinic: 1100 * front } : {
      market: goldOf(s, c) * 0.17 + 300, farmland: 900 * hungry, barracks: 1150 * war,
      wall: 1350 * front * (cap ? 1.2 : 1), clinic: 1050 * front, station: (260 + 260 * cap + 200 * front) * (mine.length >= 3 ? 1 : 0.4),
      academy: 190 * Math.min(6, g) * (school && !lv(c, 'academy') ? 0.6 : 1) + (cap && !school && mine.length >= 4 ? 500 : 0), shipyard: c.port ? 330 + (foes.some((f) => f.port && grid.dist(f.tile, c.tile) <= 14 * K) ? 350 : 0) : 0 };
    let best = null;
    for (const k in V) { if (!V[k] || lv(c, k) >= BMAX || (BUILDINGS[k].port && !c.port)) continue; const cost = buildCost(s, c, k), v = (V[k] * (c.perk === k ? 1.5 : 1) * (lv(c, k) === 2 ? 1.5 : lv(c, k) === 1 ? 1.2 : 1)) / cost; if (!best || v > best.v) best = { c, k, v, cost }; }
    return best;
  };
  // 이득이 큰 곳부터 하나씩: 둔전을 고르면 그만큼 병량이 는 것으로 치고 남은 도시를 다시 봄 (배고프다고 온 나라에 둔전만 짓지 않게)
  let L = mine.filter((c) => !c.build && usedSlots(c) < slotsOf(c)).map(pick).filter(Boolean).sort((a, b) => b.v - a.v);
  while (L.length) {
    const p = L.shift(); out.push(p); if (p.k !== 'farmland') continue;
    make += 1200 * (p.c.perk === 'farmland' ? 1.5 : 1); const h = need(); if (h !== hungry) { hungry = h; L = L.map((q) => pick(q.c)).filter(Boolean).sort((a, b) => b.v - a.v); }
  }
  return out;
}
// 추천대로 한꺼번에: 금을 reserve만큼 남기고 이득이 큰 곳부터
export function buildAll(s, grid, nid, reserve = 10000, maxN = 99, threat) {
  let k = 0, sum = 0; const names = [];
  for (const p of buildPlan(s, grid, nid, threat)) { if (k >= maxN) break; if (s.nations[nid].gold < p.cost + reserve || canBuild(s, p.c, p.k)) continue; startBuild(s, p.c.id, p.k); k++; sum += p.cost; names.push(`${p.c.name} ${BUILDINGS[p.k].name}`); }
  return { ok: k > 0, n: k, sum, msg: k ? `🏗️ ${names.slice(0, 3).join(', ')}${k > 3 ? ` 등 ${k}곳` : ''} 공사 시작 (금 ${fmtGold(sum)})` : '지금 지을 곳이 없습니다 (금이 모자라거나 자리가 다 참).' };
}
// 컴퓨터: 여윳돈(reserve)을 남기고 순마다 maxN곳까지
export function aiBuild(s, grid, nid, threat, reserve = 10000, maxN = 2) { buildAll(s, grid, nid, reserve, maxN, threat); }

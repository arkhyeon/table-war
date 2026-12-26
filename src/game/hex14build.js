import { t14, castleGens } from './hex14traits.js';
import { rm } from './hex14mod.js';
import { T } from './rules.js';
import { makeRng } from './rng.js';
// ───────── 삼국지14식 모드: 도시 시설 건설과 새 도시 세우기(축성) ─────────
import { fmtGold, fmtTroops } from './format.js';
import { log, enemy, findPath } from './hex14.js';
import { hasPolicy } from './hex14policy.js';
import { goldOf, foodUse } from './hex14gov.js';
import { weatherAt } from './hex14extra.js';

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
export const FOUND_COST = 50000, FOUND_TURNS = 9;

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
const wallAdd = (c) => Math.round((c.kind === 'pass' ? 6000 : 3000) * 0.4 * (c.perk === 'wall' ? 1.5 : 1));

// 새 도시 자리: 내 땅, 지나갈 수 있는 칸, 다른 성과 6칸 이상 떨어짐
export const FOUND_GAP = 6; // 성끼리 겹쳐 보이지 않게 띄엄띄엄
export function foundCheck(s, grid, tile, nid) {
  if (tile < 0 || !grid.passable(tile)) return '도시를 세울 수 없는 땅입니다.';
  if (s.owner[tile] !== nid) return '내 땅에만 세울 수 있습니다.';
  const near = s.castles.find((c) => grid.dist(c.tile, tile) < FOUND_GAP);
  if (near) return `${near.name}과(와) 너무 가깝습니다 (${FOUND_GAP}칸 이상 떨어져야 함).`;
  if (s.units.some((u) => u.tile === tile)) return '부대가 서 있는 곳입니다.';
  if (s.nations[nid].gold < FOUND_COST) return `금이 모자랍니다 (${fmtGold(FOUND_COST)}).`;
  return null;
}

// 세울 수 있는 칸 모두 (금은 따지지 않음)
export function foundSpots(s, grid, nid) {
  const out = [];
  for (let t = 0; t < grid.N; t++) {
    if (!grid.passable(t) || s.owner[t] !== nid) continue;
    if (s.castles.some((c) => grid.dist(c.tile, t) < FOUND_GAP)) continue;
    out.push(t);
  }
  return out;
}

export function foundCity(s, grid, tile, nid, name) {
  const why = foundCheck(s, grid, tile, nid);
  if (why) return { ok: false, msg: why };
  s.nations[nid].gold -= FOUND_COST;
  const id = s.castles.length;
  const used = new Set(s.castles.map((c) => c.name));
  let nm = name || `${s.castles.reduce((a, c) => (grid.dist(c.tile, tile) < grid.dist(a.tile, tile) ? c : a)).name} 신성`;
  for (let k = 2; used.has(nm); k++) nm = `${name || '신성'} ${k}`;
  s.castles.push({ id, tile, region: grid.region[tile], name: nm, kind: 'city', owner: nid, troops: 500, dur: 300, maxDur: 1500, pop: 5, capital: false, bandit: null, port: grid.water.some((w, t) => w && grid.dist(t, tile) <= 3), devMax: 300, farm: 50, trade: 50, jobs: { farm: null, trade: null, draft: null }, auto: true, founding: FOUND_TURNS, bld: {} });
  log(s, `🏗️ ${s.nations[nid].name}이(가) ${nm}을(를) 세우기 시작했습니다 (${FOUND_TURNS}순).`, 'info', [nid]);
  return { ok: true, msg: `${nm} 축성 시작! ${FOUND_TURNS}순 뒤 완공됩니다.` };
}

// 한 턴마다: 공사 진행, 새 도시 완공 시 관할 다시 나눔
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
    c.bld = { ...(c.bld || {}), [k]: lv(c, k) + 1 };
    c.build = null;
    if (k === 'wall') { const add = wallAdd(c); c.maxDur += add; c.dur += add; }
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

// ───────── 야전 시설: 진지·망루·목책·함정 ─────────
// 진지: 둘레 2칸 우리 부대의 보급·쉼터, 안에 들면 덜 다침 · 망루: 2칸 안 적을 매일 쏨 · 목책: 길막이 · 함정: 적에게 안 보이고 처음 밟은 부대가 크게 다침
export const FORTS = {
  camp: { name: '진지', icon: '⛺', cost: 6000, days: 4, hp: 2500, desc: '둘레 2칸 우리 부대는 보급이 안 끊기고 추위를 안 타며 사기 +2/일. 안에 들면 피해 −30%' },
  tower: { name: '망루', icon: '🗼', cost: 6000, days: 4, hp: 1000, desc: '2칸 안 가장 가까운 적 부대를 매일 화살로 공격, 5칸까지 내다봄 (비 오면 절반)' },
  palisade: { name: '목책', icon: '🚧', cost: 1500, days: 0, hp: 2000, desc: '바로 세움. 적이 못 지나가고, 옆에 온 적은 그날 멈춤' },
  trap: { name: '함정', icon: '🕳️', cost: 4000, days: 2, hp: 1, desc: '적에게 안 보임. 처음 밟은 적은 병력 12%·사기 15를 잃고 하루 멈춤. 지력 높은 적장은 꿰뚫어 봄' },
};
export const CAMP_R = 2;
export const campNear = (s, grid, tile, nid, r = CAMP_R) => (s.forts || []).some((f) => f.kind === 'camp' && f.owner === nid && !f.left && grid.dist(f.tile, tile) <= r);
// 함정은 놓은 나라와, 들킨 나라에게만 보임
export const fortSeen = (s, f, nid) => f.kind !== 'trap' || f.owner === nid || !!f.seen?.[nid];
// 함정을 밟음: 지력 70부터 꿰뚫어 볼 수 있음(지력 80이면 44%, 95면 78%). 돌려주는 값: 걸렸나
export function springTrap(s, grid, u, f, rng) {
  f.dead = true; s.forts = s.forts.filter((x) => x !== f);
  const sage = u.gens.map((id) => s.generals[id]).filter(Boolean).reduce((m, g) => (g.intel > (m?.intel ?? 0) ? g : m), null), who = s.generals[u.gens[0]]?.name || u.outlaw || '적', own = s.nations[f.owner]?.name;
  if (sage && sage.intel >= 70 && rng() < Math.min(0.85, (sage.intel - 60) / 45)) { s.fx.push({ type: 'tactic', tile: u.tile, to: u.tile, text: `${sage.name} 함정 간파!`, nation: u.nation }); log(s, `🧠 ${sage.name}이(가) ${own}의 함정을 꿰뚫어 보고 걷어 냈습니다.`, 'battle', [u.nation, f.owner]); return false; }
  const loss = Math.round(Math.min(2500, u.troops * 0.12) * (f.k || 1)); u.troops -= loss; u.morale = Math.max(6, u.morale - 15); u.stun = 1;
  s.fx.push({ type: 'hit', tile: u.tile, amt: loss }, { type: 'tactic', tile: u.tile, to: u.tile, text: '함정!', nation: f.owner, trap: true });
  log(s, `🕳️ ${who} 부대가 ${own}의 함정에 빠져 ${fmtTroops(loss)}을(를) 잃고 발이 묶였습니다!`, 'battle', [u.nation, f.owner]);
  return true;
}
export const fortAt = (s, tile) => (s.forts || []).find((f) => f.tile === tile) || null;

// 시설 수 제한: 한 도시 관할 안에 나라마다 4개(망루·함정은 2개씩)까지
export function fortLimit(s, tile, nid, kind) {
  const d = s.district?.[tile];
  const mine = (s.forts || []).filter((f) => f.owner === nid && s.district?.[f.tile] === d);
  if (mine.length >= 4) return '한 도시 땅에는 시설을 4개까지만 지을 수 있습니다.';
  if (kind === 'tower' && mine.filter((f) => f.kind === 'tower').length >= 2) return '한 도시 땅에는 망루를 2개까지만 지을 수 있습니다.';
  if (kind === 'trap' && mine.filter((f) => f.kind === 'trap').length >= 2) return '한 도시 땅에는 함정을 2개까지만 팔 수 있습니다.';
  return null;
}
// 성 수비대가 짓는 시설: 내 성에서 4칸 안의 내 땅
export function castleFortCheck(s, grid, c, tile, kind) {
  const f = FORTS[kind];
  if (!f || tile < 0) return '지을 수 없는 곳입니다.';
  if (!grid.passable(tile) && !(kind === 'palisade' && grid.sea?.[tile])) return '지을 수 없는 곳입니다.';
  if (grid.dist(c.tile, tile) > 4) return `${c.name}에서 4칸 안에만 지을 수 있습니다.`;
  if (s.district?.[tile] !== c.id) return `${c.name}의 관할 땅에만 지을 수 있습니다.`;
  if (s.units.some((u) => enemy(s, c.owner, u.nation) && grid.dist(u.tile, c.tile) <= 2)) return `${c.name}은(는) 공격받고 있어 지을 수 없습니다.`;
  if (grid.passable(tile) && s.owner[tile] !== c.owner) return '내 땅에만 지을 수 있습니다.';
  if (s.castles.some((x) => grid.dist(x.tile, tile) <= 1)) return '성 바로 옆에는 지을 수 없습니다.';
  if (fortAt(s, tile) || s.units.some((u) => u.tile === tile)) return '이미 무언가 있는 칸입니다.';
  if (s.nations[c.owner].gold < f.cost) return `금이 모자랍니다 (${fmtGold(f.cost)}).`;
  return fortLimit(s, tile, c.owner, kind);
}
export function fortCheck(s, grid, u, kind) {
  const f = FORTS[kind];
  if (!f) return '없는 시설입니다.';
  if (u.path?.length && kind !== 'palisade') return '멈춰 있는 부대만 지을 수 있습니다.';
  if (grid.sea?.[u.tile] && kind !== 'palisade') return '물 위에는 목책만 세울 수 있습니다.';
  if (s.castles.some((c) => c.tile === u.tile)) return '성 칸에는 지을 수 없습니다.';
  if (fortAt(s, u.tile)) return '이미 시설이 있는 칸입니다.';
  if (s.castles.some((c) => grid.dist(c.tile, u.tile) <= 1)) return '성 바로 옆에는 지을 수 없습니다.';
  if (s.nations[u.nation].gold < f.cost) return `금이 모자랍니다 (${fmtGold(f.cost)}).`;
  return fortLimit(s, u.tile, u.nation, kind);
}

// 부대(u)가 지금 선 칸에 공사 시작. 부대가 그 칸을 떠나면 공사가 멈춤 (builder가 null이면 성 수비대가 지음)
export function startFort(s, grid, u, kind, tile = u?.tile, nid = u?.nation) {
  if (u) { const why = fortCheck(s, grid, u, kind); if (why) return { ok: false, msg: why }; }
  const f = FORTS[kind], eng = u ? t14(u.gens.map((id) => s.generals[id]), '공병') : 0, days = f.days ? Math.max(1, Math.round(f.days * (1 - eng))) : 0; // 공병: 빨리 짓고 함정이 더 셈
  s.nations[nid].gold -= f.cost;
  s.nextFort = (s.nextFort || 0) + 1;
  s.forts = [...(s.forts || []), { id: s.nextFort, kind, tile, owner: nid, hp: f.hp, maxHp: f.hp, left: days, builder: u && days ? u.id : null, ...(eng && kind === 'trap' ? { k: 1 + eng } : {}) }];
  return { ok: true, msg: days ? `${f.icon} ${f.name} 공사 시작 (${days}일${u ? ', 부대가 그 자리에 있어야 함' : ''})` : `${f.icon} ${f.name}을(를) 세웠습니다` };
}

// 하루마다: 공사 진행, 망루 화살, 부서진 시설 정리
export function fortsDay(s, grid) {
  if (!s.forts?.length) return;
  for (const f of s.forts) {
    if (f.left > 0) {
      if (f.builder !== null) {
        const u = s.units.find((x) => x.id === f.builder);
        if (!u || u.tile !== f.tile) { f.dead = true; continue; } // 부대가 떠나면 공사 취소
        if (u.path.length) continue;
      }
      f.left -= 1;
      if (f.left <= 0) { f.left = 0; f.builder = null; log(s, `${FORTS[f.kind].icon} ${s.nations[f.owner]?.name}의 ${FORTS[f.kind].name}이(가) 완공되었습니다.`, 'info', [f.owner]); }
      continue;
    }
    if (f.kind === 'tower') {
      // 2칸 안에서 가장 가까운 적 부대 하나만 쏨 (여러 부대를 한꺼번에 녹이지 않게)
      const u = s.units.filter((x) => enemy(s, f.owner, x.nation) && grid.dist(x.tile, f.tile) <= 2).sort((a, b) => grid.dist(a.tile, f.tile) - grid.dist(b.tile, f.tile))[0];
      if (u) {
        const dmg = Math.round((100 + u.troops * 0.005) * (weatherAt(s, grid, f.tile) === 'rain' ? 0.5 : 1)); // 비에 시위가 늘어짐
        u.troops -= dmg;
        u.morale -= 3; // 화살 비: 쉬어도 사기가 오르지 않음
        s.fx.push({ type: 'hit', tile: u.tile, amt: dmg }, { type: 'arrow', a: f.tile, b: u.tile });
      }
    }
  }
  // 지력 80이 넘는 장수가 낀 부대는 두 칸 안의 적 함정을 알아봄 → 지도에 드러나고 길도 돌아감
  for (const f of s.forts) if (f.kind === 'trap' && !f.left) for (const u of s.units) if (!f.seen?.[u.nation] && enemy(s, f.owner, u.nation) && grid.dist(u.tile, f.tile) <= 2 && u.gens.some((id) => s.generals[id]?.intel >= 80)) { (f.seen ||= {})[u.nation] = 1; log(s, `🧠 ${s.generals[u.gens.find((id) => s.generals[id]?.intel >= 80)].name}이(가) 앞길의 함정을 알아봤습니다.`, 'battle', [u.nation]); }
  for (const f of s.forts) if (f.hp <= 0 && !f.dead) { f.dead = true; log(s, `💥 ${s.nations[f.owner]?.name}의 ${FORTS[f.kind].name}이(가) 부서졌습니다.`, 'battle', [f.owner]); }
  s.forts = s.forts.filter((f) => !f.dead);
}

// 컴퓨터: 다가오는 적이 버거운 성에 망루, 적이 올 만한 길목에 함정, 오래 끄는 원정에는 진지
export function aiForts(s, grid, nid, threat) {
  const n = s.nations[nid];
  if (n.gold < 25000) return;
  const rng = makeRng(`fort:${s.seed}:${s.turn}:${nid}`), free = (t, kind) => grid.passable(t) && s.owner[t] === nid && !fortAt(s, t) && !s.units.some((u) => u.tile === t) && !s.castles.some((x) => grid.dist(x.tile, t) <= 1) && !fortLimit(s, t, nid, kind);
  const mine = s.castles.filter((x) => x.owner === nid);
  // 망루: 다가온 적이 수비의 60%를 넘는 성, 그 성 3칸 안에 우리 망루가 아직 없을 때
  const c = mine.filter((x) => threat(x) > x.troops * 0.6 && !(s.forts || []).some((f) => f.owner === nid && f.kind === 'tower' && grid.dist(f.tile, x.tile) <= 3)).sort((a, b) => threat(b) - threat(a))[0];
  const nearFoe = (x) => s.units.filter((u) => enemy(s, nid, u.nation) && !u.routed && !u.scout).sort((a, b) => grid.dist(a.tile, x.tile) - grid.dist(b.tile, x.tile))[0];
  if (c) {
    const foe = nearFoe(c); let best = null, bd = Infinity; const seen = new Set([c.tile]); let ring = [c.tile];
    for (let r = 1; r <= 3 && foe; r++) { const next = []; for (const t of ring) for (const nx of grid.nb[t]) if (!seen.has(nx) && grid.passable(nx)) { seen.add(nx); next.push(nx); if (r >= 2 && free(nx, 'tower')) { const d = grid.dist(nx, foe.tile); if (d < bd) { bd = d; best = nx; } } } ring = next; }
    if (best !== null) startFort(s, grid, null, 'tower', best, nid);
  }
  // 함정: 국경 성으로 오는 길(적이 고를 만한 가장 가까운 길) 위, 성에서 2~4칸. 성마다 하나, 순마다 한 곳
  if (n.gold < 30000 || rng() > 0.45) return;
  for (const x of rng.shuffle(mine.filter((q) => threat(q) > 0 && !(s.forts || []).some((f) => f.owner === nid && f.kind === 'trap' && grid.dist(f.tile, q.tile) <= 5))).slice(0, 2)) {
    const foe = nearFoe(x), d = foe ? grid.dist(foe.tile, x.tile) : 99; if (d < 5 || d > 14 * (grid.k || 1)) continue;
    const path = findPath(s, grid, foe.tile, x.tile, foe.nation), t = path?.slice(0, -2).reverse().find((q) => { const e = grid.dist(q, x.tile); return e >= 2 && e <= 4 && free(q, 'trap'); });
    if (t !== undefined && t !== null) { startFort(s, grid, null, 'trap', t, nid); return; }
  }
}

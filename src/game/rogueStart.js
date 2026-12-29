// 난세 도전 시작: 작은 가상 대륙을 뽑아 고를 만한 약소국 셋을 추림
import { generateWorld } from './mapgen.js';
import { getScenario } from './scenarios.js';
import { createGame } from './setup.js';
import { createHex14, buildGrid, updateSeen } from './hex14.js';
import { powerOf } from './hex14gov.js';
import { setupRogue, goalOf } from './hex14rogue.js';
import { lineUp } from './hex14extra.js';

export const ROGUE_DETAIL = 'coarse', ROGUE_NATIONS = 6;
export const FOG_GOAL = 2; // 안개 판은 목표 성이 2곳 적음 (자동으로 60판씩 돌려 보니 이만큼 줄여야 모두 공개와 승률이 비슷함)
const optsOf = (lv, fog) => ({ nationCount: ROGUE_NATIONS, detail: ROGUE_DETAIL, difficulty: `r${lv}`, revealMap: !fog, revealTroops: !fog, rememberExplored: true, showBattles: true, showArmy: true, histStats: false });

// 걸어서 닿는 성이 넉넉하고 이웃 나라가 있는 나라만 (외딴 섬에서 48순을 보내지 않게)
export function rogueChoices(seed0, lv) {
  const scn = getScenario('random');
  for (let k = 0; k < 12; k++) {
    const seed = k ? `${seed0}${k}` : seed0;
    const world = generateWorld(scn, seed, ROGUE_DETAIL), base = createGame(world, scn, seed, 0, optsOf(lv)), h = createHex14(world, base), grid = buildGrid(world);
    const comp = new Int32Array(grid.N).fill(-1);
    for (const c of h.castles) { if (comp[c.tile] >= 0) continue; const q = [c.tile]; comp[c.tile] = c.id; for (let i = 0; i < q.length; i++) for (const j of grid.nb[q[i]]) if (comp[j] < 0 && grid.passable(j)) { comp[j] = c.id; q.push(j); } }
    const cities = h.castles.filter((c) => c.kind !== 'pass');
    const list = h.nations.filter((n) => n.alive).map((n) => {
      const my = cities.filter((c) => c.owner === n.id), land = cities.filter((c) => comp[c.tile] === comp[my[0]?.tile]);
      const all = Object.values(h.generals).filter((g) => g.nation === n.id && g.status === 'active'), king = all.filter((g) => g.ruler), gens = [...king, ...lineUp(all.filter((g) => !g.ruler), king)]; // 군주와, 군주에게 모자란 능력을 채워 주는 장수부터
      return { id: n.id, name: n.name, color: n.color, castles: my.length, land: land.length, foes: new Set(land.map((c) => c.owner).filter((o) => o !== null && o !== n.id)).size, power: powerOf(h, n.id), gens: gens.map((g) => ({ id: g.id, name: g.name, pool: g.pool, war: g.war, lead: g.lead, intel: g.intel, pol: g.pol, ruler: g.ruler, traits: g.traits })) };
    }).filter((x) => x.castles && x.land >= 14 && x.foes >= 2).sort((a, b) => a.power - b.power).slice(0, 3);
    if (list.length >= 3) return { seed, scn, world, list, cities: cities.length, goal: goalOf(cities.length, lv) };
  }
  return null;
}

// 안개 판의 첫 순: 가까운 남의 성 셋까지의 땅은 미리 살펴 둔 것으로 (처음부터 어디로 갈지 고를 수 있게)
function scouted(s, grid) {
  updateSeen(s, grid);
  const my = s.castles.filter((c) => c.owner === s.playerId).map((c) => c.tile), far = (t) => Math.min(...my.map((m) => grid.dist(m, t)));
  const near = s.castles.filter((c) => c.owner !== s.playerId && c.kind !== 'pass').map((c) => far(c.tile)).sort((a, b) => a - b).slice(0, 3), R = Math.min(near[near.length - 1] ?? 0, 13 * grid.k) + 2;
  for (let i = 0; i < grid.N; i++) if (!s.seen[i] && far(i) <= R) s.seen[i] = 1;
  for (const c of s.castles) if (c.owner !== s.playerId && s.seen[c.tile]) s.intel[c.id] = [Math.round(c.troops), s.turn, Math.round(c.dur)];
  updateSeen(s, grid); // 살펴 둔 땅의 주인은 이미 아는 나라
}

export function startRogue({ seed, scn, world }, pid, { lv, origin, pool, fog = false }) {
  const s = setupRogue(createHex14(world, createGame(world, scn, seed, pid, optsOf(lv, fog))), { lv, origin, pool });
  if (fog) { s.rogue.goal = Math.max(3, s.rogue.goal - FOG_GOAL); scouted(s, buildGrid(world)); }
  return s;
}

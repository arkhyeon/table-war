// 난세 도전 시작: 작은 가상 대륙을 뽑아 고를 만한 약소국 셋을 추림
import { generateWorld } from './mapgen.js';
import { getScenario } from './scenarios.js';
import { createGame } from './setup.js';
import { createHex14, buildGrid } from './hex14.js';
import { powerOf } from './hex14gov.js';
import { setupRogue, goalOf } from './hex14rogue.js';

export const ROGUE_DETAIL = 'coarse', ROGUE_NATIONS = 6;
const optsOf = (lv) => ({ nationCount: ROGUE_NATIONS, detail: ROGUE_DETAIL, difficulty: `r${lv}`, revealMap: true, revealTroops: true, rememberExplored: true, showBattles: true, showArmy: true, histStats: false });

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
      const gens = Object.values(h.generals).filter((g) => g.nation === n.id && g.status === 'active').sort((a, b) => b.ruler - a.ruler || b.war + b.lead - a.war - a.lead);
      return { id: n.id, name: n.name, color: n.color, castles: my.length, land: land.length, foes: new Set(land.map((c) => c.owner).filter((o) => o !== null && o !== n.id)).size, power: powerOf(h, n.id), gens: gens.map((g) => ({ id: g.id, name: g.name, pool: g.pool, war: g.war, lead: g.lead, intel: g.intel, pol: g.pol, ruler: g.ruler, traits: g.traits })) };
    }).filter((x) => x.castles && x.land >= 14 && x.foes >= 2).sort((a, b) => a.power - b.power).slice(0, 3);
    if (list.length >= 3) return { seed, scn, world, list, cities: cities.length, goal: goalOf(cities.length, lv) };
  }
  return null;
}

export function startRogue({ seed, scn, world }, pid, { lv, origin, pool }) {
  return setupRogue(createHex14(world, createGame(world, scn, seed, pid, optsOf(lv))), { lv, origin, pool });
}

// 거리 읽기: 부대가 며칠 만에 어디까지 닿는지, 목표까지 몇 칸·며칠인지. stepDay의 하루 이동 규칙을 그대로 따라 셈 (판은 바꾸지 않음)
import { speedOf, moveCost, wayCost, unitAt, findPath, enemy } from './hex14.js';
import { rm } from './hex14mod.js';
import { fortAt } from './hex14build.js';

export const BANDS = [3, 6, 10]; // 며칠 안에 닿는 땅을 나눠 보여 줄 날수 (10일 = 한 순)
export const TOWER_R = 2; // 망루가 쏘는 거리

const begin = (s, u) => { const sp = Math.max(0.05, speedOf(s, u)); return { sp, d: 1 + Math.max(0, u.stun || 0), mp: Math.min(3, (u.mp || 0) + sp) }; };
// 한 칸 가기: 이동력이 모자라면 날을 보냄 (가득 3이면 아무리 험해도 한 칸은 감)
const walk = (at, cost, sp) => { let { d, mp } = at; while (mp < cost && mp < 3) { d++; mp = Math.min(3, mp + sp); } return { d, mp: Math.max(0, mp - cost) }; };
// 적 부대나 적 목책 옆에 서면 그날은 더 못 감
function stopper(s, grid, u, see) {
  const occ = unitAt(s), walls = new Set((s.forts || []).filter((f) => f.kind === 'palisade' && !f.left && enemy(s, u.nation, f.owner)).map((f) => f.tile));
  const slip = rm(s, u.nation, 'slip');
  return (t) => grid.nb[t].some((j) => { const o = occ.get(j); return walls.has(j) || (!slip && o && o !== u && enemy(s, u.nation, o.nation) && see(j)); });
}
// 정해진 길을 다 가는 데 걸리는 날. 적 성·부대·시설이 목표면 바로 옆 칸까지 (거기서 싸움)
export function pathDays(s, grid, u, path = u.path) {
  if (!path.length) return 0;
  if (u.fresh && path.length > 1 && !unitAt(s).has(path[0])) return pathDays(s, grid, { ...u, fresh: false, tile: path[0] }, path.slice(1)); // 아직 성 안: 가는 쪽 문 앞에서 떠남 (sortie의 toward와 같게)
  const S = begin(s, u), stop = stopper(s, grid, u, () => true), last = path[path.length - 1], occ = unitAt(s).get(last), c = s.castles.find((x) => x.tile === last), f = fortAt(s, last);
  const foe = (occ && occ.nation !== u.nation) || (c && c.owner !== u.nation) || (f && f.owner !== u.nation && f.kind !== 'trap'), hit = foe ? path.findIndex((t) => grid.dist(t, last) <= 1) : -1, n = !foe ? path.length : grid.dist(u.tile, last) <= 1 ? 0 : hit + 1;
  let at = S, cur = u.tile;
  for (let i = 0; i < n; i++) { at = walk(at, moveCost(grid, cur, path[i], s, u), S.sp); cur = path[i]; if (stop(cur)) at.mp = 0; }
  return at.d;
}
// 며칠 안에 닿는 칸들: 칸 → 날. 길은 findPath와 같은 값으로 골라 「이동」을 눌렀을 때와 날이 맞음. see: 보는 이가 아는 칸인지 (안개 속 적은 셈에 넣지 않음)
export function reach(s, grid, u, max = BANDS[BANDS.length - 1], see = () => true) {
  const S = begin(s, u), stop = stopper(s, grid, u, see), occ = unitAt(s), cas = new Map(s.castles.map((c) => [c.tile, c])), out = new Map(), best = new Map([[u.tile, { g: 0, d: S.d, mp: S.mp }]]), open = [u.tile];
  while (open.length) {
    let k = 0; for (let i = 1; i < open.length; i++) if (best.get(open[i]).g < best.get(open[k]).g) k = i;
    const cur = open[k]; open[k] = open[open.length - 1]; open.pop(); if (out.has(cur)) continue;
    const A = best.get(cur); out.set(cur, A.d);
    for (const nx of grid.nb[cur]) {
      if (out.has(nx) || !(grid.passable(nx) || grid.water[nx] || (u.navy && grid.sea[nx]))) continue;
      const o = occ.get(nx), c = cas.get(nx), f = fortAt(s, nx);
      if ((o && o.nation !== u.nation && see(nx)) || (c && c.owner !== u.nation) || (f && f.owner !== u.nation && f.kind !== 'trap')) continue;
      const g = A.g + wayCost(s, u.nation, grid, cur, nx) + (grid.sea[nx] !== grid.sea[cur] ? 0.5 : 0) + (o ? 2 : 0), B = best.get(nx); if (B && B.g <= g) continue;
      const at = walk(A, moveCost(grid, cur, nx, s, u), S.sp); if (at.d > max) continue; if (stop(nx)) at.mp = 0;
      best.set(nx, { g, ...at }); open.push(nx);
    }
  }
  return out;
}
// 가까운 적 부대·성까지의 거리표. see(t): 지금 보이는 칸, known(t): 알고 있는 성인지
export function foeDistances(s, grid, u, { R = 9, max = 6, see = () => true, known = () => true } = {}) {
  const l = [];
  for (const x of s.units) if (x !== u && enemy(s, u.nation, x.nation) && see(x.tile)) l.push({ kind: 'unit', id: x.id, tile: x.tile });
  for (const c of s.castles) if (c.owner !== u.nation && enemy(s, u.nation, c.owner) && known(c.tile)) l.push({ kind: 'castle', id: c.id, tile: c.tile });
  for (const x of l) { x.n = grid.dist(u.tile, x.tile); x.aim = u.order?.kind === x.kind && u.order.id === x.id; }
  const near = l.filter((x) => x.aim || x.n <= R).sort((a, b) => b.aim - a.aim || a.n - b.n).slice(0, max);
  for (const x of near) { const p = x.aim && u.path.length ? u.path : findPath(s, grid, u.tile, x.tile, u.nation, u.navy); x.days = p ? pathDays(s, grid, u, p) : null; }
  return near;
}

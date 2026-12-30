// 천명 카드를 고를 때 「지금 판에서는」 얼마나 되는지 한 줄 (카드 고르는 화면에만 씀, 규칙에는 영향 없음)
import { commandCap, draftCost } from './hex14.js';
import { fmtTroops } from './format.js';
import { goldOf, foodUse, pactMax, powerOf } from './hex14gov.js';
import { hasPolicy, policySlots } from './hex14policy.js';
import { rm } from './hex14mod.js';
import { BUILDINGS, buildPlan } from './hex14build.js';
import { chestGold, cityN, nearStrong, topRivals, defectAt, edictWith } from './hex14rogue.js';

const N = (v) => (Math.abs(v) >= 10000 ? fmtTroops(v) : Math.round(v / 10) * 10).toLocaleString();
const names = (l) => l.slice(0, 3).map((n) => n.name).join('·') + (l.length > 3 ? ` 등 ${l.length}곳` : '');
const HINT = {
  iron: (s) => step(s, 0.25), scout: (s) => step(s, 0.1), shield: (s) => step(s, -0.05),
  people: (s, me) => `병사 모두 +${N(5000 * me.castles.length)}명`,
  militia: (s) => `턴마다 +${N(350 * cityN(s))}명`,
  merchant: (s, me) => `턴마다 금 +${N(me.gold(0.4))}`,
  granary: (s, me) => `턴마다 금 +${N(me.gold(0.3))}, 병량 ${N(foodUse(s, s.playerId) * 0.5 / Math.max(0.3, 1 + rm(s, s.playerId, 'eat')))} 아낌`,
  levy: (s, me) => { const c = me.castles[0]; if (!c) return null; const a = draftCost(c, s) * 1e4; return `병사 1만에 금 ${N(a)} → ${N(a * (1 + Math.max(-0.5, rm(s, s.playerId, 'draft') - 0.45)) / (1 + rm(s, s.playerId, 'draft')))}`; },
  chest: (s) => `지금 금 ${N(chestGold(s))}`,
  horde: (s, me) => { const l = me.gens.slice().sort((a, b) => b.lead - a.lead).slice(0, 3).map((g) => g.id), k = (hasPolicy(s, s.playerId, 'military') ? 1.2 : 1) + rm(s, s.playerId, 'cap'), v = l.length ? commandCap(s, l) : 0; return v ? `장수 3명 부대 ${fmtTroops(v)} → ${fmtTroops(v * (k + 0.5) / k)}` : null; },
  last: (s) => on(s, cityN(s) <= 5), empire: (s) => on(s, cityN(s) >= 7),
  tigers: (s) => { const l = topRivals(s); return l.length > 1 ? `${l[0].name} ↔ ${l[1].name}` : null; },
  snake: (s, me, grid) => { const t = nearStrong(s, grid); return t ? `${t.name} 병력 ${fmtTroops(powerOf(s, t.id))}` : null; },
  craft: (s, me, grid) => { const L = buildPlan(s, grid, s.playerId).filter((p) => p.c.kind !== 'pass'); return L.length ? L.slice(0, 2).map((p) => `${p.c.name} ${BUILDINGS[p.k].name}`).join('·') + (L.length > 2 ? ` 등 ${L.length}곳` : '') : null; },
  defect: (s, me, grid) => { const c = defectAt(s, grid); return c ? `${s.nations[c.owner].name}의 ${c.name}` : '대상이 없어 금 +6만'; },
  truce: (s, me, grid) => { const l = edictWith(s, grid); return l.length ? names(l) : null; },
  envoy: (s) => `조약 ${pactMax(s)}곳 → ${pactMax(s) + 1}곳`,
  law: (s) => `정책 ${policySlots(s, s.playerId)}칸 → ${policySlots(s, s.playerId) + 2}칸`,
  mercy: (s, me) => { const k = Object.values(s.generals).filter((g) => (g.status === 'prisoner' && g.captor === s.playerId) || (g.status === 'free' && s.castles[g.castle]?.owner === s.playerId)).length; return k ? `지금 포로·재야 ${k}명` : null; },
  drill: (s, me) => `우리 장수 ${me.gens.length}명`,
  trio: (s, me) => (me.gens.length < 3 ? '장수 3명 필요' : `우리 장수 ${me.gens.length}명`),
  duel: (s, me) => { const v = Math.max(0, ...me.gens.map((g) => g.war)); return v < 75 ? '무력 75 이상 장수 필요' : `최고 무력 ${v}`; },
};
const step = (s, d) => { const b = 7.5 * (s.kmScale || 1), k = 1 + rm(s, s.playerId, 'speed') + (hasPolicy(s, s.playerId, 'post') ? 0.08 : 0); const f = Math.round(b * k) === Math.round(b * (k + d)) ? (x) => x.toFixed(1) : Math.round; return `평지에서 턴당 ${f(b * k)}칸 → ${f(b * (k + d))}칸`; };
const on = (s, ok) => `보유 성 ${cityN(s)}곳 — ${ok ? '즉시 적용' : '조건 미달'}`;

export function cardHint(s, grid, id) {
  const f = HINT[id]; if (!f) return null; const pid = s.playerId;
  const me = { castles: s.castles.filter((c) => c.owner === pid), gens: Object.values(s.generals).filter((g) => g.nation === pid && g.status === 'active') };
  me.gold = (d) => me.castles.reduce((a, c) => a + goldOf(s, c), 0) * d / Math.max(0.2, 1 + rm(s, pid, 'gold'));
  try { return f(s, me, grid) || null; } catch { return null; }
}

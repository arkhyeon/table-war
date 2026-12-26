// ───────── 삼국지14식 모드: 정책 — 나라 전체에 거는 제도 (도시가 많을수록 칸이 늘어남) ─────────
import { fmtGold } from './format.js';
import { log } from './hex14.js';
import { rm } from './hex14mod.js';
import { goldOf, foodUse, volOf, MARKET } from './hex14gov.js';
import { usedSlots, slotsOf } from './hex14build.js';

export const POLICIES = {
  commerce: { name: '상업 장려', icon: '🏪', desc: '금 수입 +20%' },
  conscript: { name: '징병령', icon: '🥁', desc: '자원병 +15%, 징병 1명당 9금' },
  military: { name: '군비 확장', icon: '⚔️', desc: '부대 공격 +8%, 지휘 한도(데려갈 병력) +20%' },
  farming: { name: '군량 비축', icon: '🌾', desc: '병량 소모 절반, 가을 수확 1.5배' },
  fortify: { name: '축성 장려', icon: '🧱', desc: '시설 값 −30%, 한 순 만에 완공, 성벽 수리 2배, 지키는 병사 피해 −9%' },
  talent: { name: '인재 우대', icon: '🎓', desc: '등용 확률 +15%, 재야가 더 자주 나타남, 장수 공적 +30%, 녹봉 −40%' },
  post: { name: '파발 정비', icon: '🐎', desc: '모든 부대 이동 +8%, 수송대 2배 빠름' },
  relief: { name: '구휼', icon: '🍚', desc: '인구 회복 두 배, 변방 반란이 안 일어남' },
  navy: { name: '수군 육성', icon: '⛵', desc: '모든 부대가 물 위에서 약해지지 않고, 바다에서 25% 빠름' },
};
export const POLICY_COST = 20000; // 처음 펼칠 때
export const POLICY_UPKEEP = 1000; // 순마다 하나당
export const policyCost = (s, nid) => (rm(s, nid, 'law') ? 0 : POLICY_COST); // 카드 「변법」이면 공짜
export const policyKeep = (s, nid) => (rm(s, nid, 'law') ? 0 : (s.nations[nid].policies || []).length * POLICY_UPKEEP);

export const hasPolicy = (s, nid, k) => nid !== null && nid !== undefined && nid >= 0 && !!s.nations[nid]?.policies?.includes(k);
export const policySlots = (s, nid) => { let n = 0, school = 0; for (const c of s.castles) if (c.owner === nid && c.kind !== 'pass') { n++; if ((c.bld?.academy || 0) >= 3) school = 1; } return Math.min(4, 1 + Math.floor(n / 8)) + school + rm(s, nid, 'slot'); }; // 태학(서원 3단계)이 있으면 한 칸 더

export function adoptPolicy(s, nid, k) {
  const n = s.nations[nid];
  n.policies = n.policies || [];
  if (n.policies.includes(k)) return { ok: false, msg: '이미 펼친 정책입니다.' };
  if (n.policies.length >= policySlots(s, nid)) return { ok: false, msg: `정책 칸이 다 찼습니다 (${policySlots(s, nid)}칸, 도시 8곳마다 1칸 더).` };
  const cost = policyCost(s, nid);
  if (n.gold < cost) return { ok: false, msg: `금이 모자랍니다 (${fmtGold(cost)}).` };
  n.gold -= cost;
  n.policies = [...n.policies, k];
  log(s, `${POLICIES[k].icon} ${n.name}이(가) 「${POLICIES[k].name}」 정책을 펼쳤습니다.`, 'info', [nid]);
  return { ok: true, msg: `「${POLICIES[k].name}」 시행!` };
}

export function dropPolicy(s, nid, k) {
  const n = s.nations[nid];
  n.policies = (n.policies || []).filter((x) => x !== k);
  return { ok: true, msg: `「${POLICIES[k].name}」을(를) 거두었습니다.` };
}

// 추천: 정책마다 한 순에 얼마나 이득인지(금으로 어림) — 유지비를 넘는 것만, 큰 것부터 [{ k, v }]
export function policyTips(s, nid) {
  const mine = s.castles.filter((c) => c.owner === nid && c.kind !== 'pass'), gold = mine.reduce((a, c) => a + goldOf(s, c), 0), vol = mine.reduce((a, c) => a + volOf(s, c), 0), use = foodUse(s, nid), n = s.nations[nid];
  const all = mine.reduce((a, c) => a + c.troops, 0), out = s.units.filter((u) => u.nation === nid).reduce((a, u) => a + u.troops, 0), field = Math.max(out, (all + out) * 0.3) / 1000, room = mine.reduce((a, c) => a + Math.max(0, slotsOf(c) - usedSlots(c)), 0), gens = Object.values(s.generals).filter((g) => g.nation === nid && g.status === 'active').length;
  const V = {
    commerce: gold * 0.2, conscript: vol * 1.5 + gold * 0.05, military: field * 55, farming: ((use * 0.5) / MARKET.buy) * (n.food < use * 14 ? 1.5 : n.food > use * 40 ? 0.3 : 0.8),
    fortify: Math.min(room, mine.length) * 450, talent: gens * 120, post: field * 20, relief: mine.length * 60, navy: mine.filter((c) => c.port).length * 60,
  };
  return Object.entries(V).filter(([k, v]) => !hasPolicy(s, nid, k) && v > (rm(s, nid, 'law') ? 0 : POLICY_UPKEEP * 1.4)).map(([k, v]) => ({ k, v })).sort((a, b) => b.v - a.v);
}

// 컴퓨터: 칸이 비고 금이 있으면 처지에 맞는 정책
export function aiPolicy(s, nid, atWar, hungry) {
  const n = s.nations[nid];
  if ((n.policies || []).length >= policySlots(s, nid) || n.gold < POLICY_COST * 2) return;
  const pref = hungry ? ['farming', 'commerce', 'conscript', 'military'] : atWar ? ['conscript', 'military', 'commerce', 'fortify', 'post', 'farming', 'relief'] : ['commerce', 'conscript', 'fortify', 'talent', 'military', 'relief', 'farming'];
  for (const k of pref) if (!hasPolicy(s, nid, k)) { adoptPolicy(s, nid, k); return; }
}

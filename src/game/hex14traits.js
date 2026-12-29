// ───────── 육각 전장 모드: 장수 특성 (금 기준으로 맞춘 값) ─────────
// 기준: 병사 1명 = 금 10. 등급마다 한 순(10일)에 버는 값이 같도록 맞춤
//   브론즈(Ⅰ) ≈ 금 200/순 (장수 녹봉 하나) · 실버(Ⅱ) ≈ 400 · 골드(Ⅲ) ≈ 700
// 관전 200일 측정(삼국지 200년)으로 잡은 노출도:
//   · 앞에 나간 장수는 날의 16%를 싸움, 평균 5.3천 병력, 하루 약 150명을 쓰러뜨림 → 순당 240명 = 금 2,400 → 공격 1% ≈ 금 24
//   · 받는 피해(반격)도 비슷 → 방어 1% ≈ 금 24
//   · 싸움터 지형: 평원·사막·동토 78%, 산·구릉 18%, 숲·구릉 10%, 사막 6%, 병력 열세 48%
//   · 공성: 앞에 나간 장수가 날의 10%를 성 앞에서 보냄, 하루 반격 손실 약 67명
//   · 성 지키기: 성이 포위되는 날 11%, 하루 수비병 손실 약 38명(성벽이 있을 때), 잃으면 성 하나(순 2,300금+땅)를 통째로 잃으니 ×2
//   · 내정: 성 하나 금 수입 약 2,300/순, 나라 금 수입 약 1.3만/순, 징병 담당 자원병 약 900명/순
import { ITEMS } from './itemdata.js';
export const TIER_GOLD = [0, 200, 400, 700];
export const TIER_NAME = ['', '브론즈', '실버', '골드'];

const p = (v) => `${Math.round(v * 100)}%`;
// 값: 등급 Ⅰ·Ⅱ·Ⅲ
export const T14 = {
  // ── 무관: 들판 싸움 ──
  명장: { cat: 'mil', val: [0.06, 0.12, 0.2], desc: (v) => `공격 +${p(v)}` },
  맹장: { cat: 'mil', val: [0.05, 0.1, 0.17], desc: (v) => `공격 +${p(v)}, 일기토 위력 +${Math.round(v * 60)}` },
  책략: { cat: 'mil', val: [0.1, 0.2, 0.33], desc: (v) => `계략의 힘 +${p(v)}, 적의 계략에도 그만큼 덜 당함` },
  위압: { cat: 'mil', val: [0.09, 0.19, 0.3], desc: (v) => `적 방어 −${p(v)}` },
  매복: { cat: 'mil', val: [0.085, 0.17, 0.29], desc: (v) => `방어 +${p(v)}` },
  기마: { cat: 'mil', val: [0.07, 0.2, 0.36], desc: (v) => `이동 빠름(평지 하루 1칸), 평원·사막·동토 공격 +${p(v)}` },
  산악: { cat: 'mil', val: [0.35, 0.65, 1.1], desc: (v) => `산·구릉 공격 +${p(v)}, 산·구릉 지나는 시간 −${p(v / 2)}` },
  돌격: { cat: 'mil', val: [0.2, 0.4, 0.66], desc: (v) => `적보다 병력이 적을 때 공격 +${p(v)}` },
  풍토: { cat: 'mil', val: [0.4, 0.7, 1.0], desc: (v) => `사막·동토·눈밭 공격 +${p(v)}, 사막·눈·진창에서 덜 느려짐(−${p(v / 2.5)}), 추위에 병사를 잃지 않음` },
  화공: { cat: 'mil', val: [0.33, 0.65, 1.05], desc: (v) => `숲·구릉 공격 +${p(v)}, 화계 위력 +${p(v / 2)}` },
  수군: { cat: 'mil', val: [0.15, 0.3, 0.5], desc: (v) => `물 위 공격 +${p(v)}(없으면 −25%), 강 따라 이동 빠름` },
  도하: { cat: 'mil', val: [0.3, 0.6, 1.0], desc: (v) => `강 건너기 부담 −${p(v)}, 강 칸 공격 +${p(v / 2)}` },
  신속: { cat: 'mil', val: [0.08, 0.16, 0.28], desc: (v) => `이동 속도 +${p(v)}` },
  무쌍: { cat: 'mil', val: [10, 20, 35], desc: (v) => `일기토 위력 +${v}, 일기토에서 사로잡히지 않음` },
  노련: { cat: 'mil', val: [0.15, 0.3, 0.48], desc: (v) => `반격 피해 −${p(v)}` },
  추격: { cat: 'mil', val: [0.17, 0.35, 0.58], desc: (v) => `적보다 병력이 많을 때 공격 +${p(v)}, 적 부대를 무너뜨릴 때 적장 포로율 +${p(v)}p` },
  고무: { cat: 'mil', val: [0.15, 0.3, 0.5], desc: (v) => `공격 +${p(v / 3)}, 사기 깎임 −${p(v)}, 쉬는 날 사기 회복 +${Math.round(v * 6)}/일` },
  천기: { cat: 'mil', val: [0.2, 0.42, 0.72], desc: (v) => `비·눈·바람 부는 곳 공격 +${p(v)}` }, // 맑지 않은 날이 열에 넷쯤
  보좌: { cat: 'mil', val: [0.06, 0.12, 0.2], desc: (v) => `부장으로 함께 가면 그 부대 공격·방어 +${p(v)}` },
  공병: { cat: 'mil', val: [0.3, 0.5, 0.75], desc: (v) => `야전 시설 짓는 날 −${p(v)}, 놓은 함정 피해 +${p(v)}, 적 시설을 부수는 힘 +${p(v * 2)}` },
  // ── 무관: 성 ──
  공성: { cat: 'mil', val: [0.6, 1.2, 2.0], desc: (v) => `성벽 피해 +${p(v)}` },
  수성: { cat: 'mil', val: [0.15, 0.3, 0.5], desc: (v) => `지키는 성 수비병 피해 −${p(v / (1 + v))}` },
  궁술: { cat: 'mil', val: [0.25, 0.5, 0.9], desc: (v) => `지키는 성 반격 +${p(v)}` },
  철벽: { cat: 'mil', val: [0.3, 0.6, 0.9], desc: (v) => `지키는 성 성벽 피해 −${p(v / (1 + v))}` },
  // ── 문관 ──
  의술: { cat: 'civ', val: [0.08, 0.16, 0.28], desc: (v) => `부대가 싸워 잃은 병사의 ${p(v)}가 다쳤다 돌아옴 (쉬는 날 조금씩)` },
  정치: { cat: 'civ', val: [0.09, 0.17, 0.3], desc: (v) => `머무는 성 금 수입 +${p(v)}` },
  상업: { cat: 'civ', val: [0.015, 0.03, 0.055], desc: (v) => `나라 전체 금 수입 +${p(v)} (나라에서 가장 높은 장수 하나)` },
  교역: { cat: 'civ', val: [0.1, 0.2, 0.33], desc: (v) => `머무는 성이 항구면 금 수입 +${p(v)}` },
  농정: { cat: 'civ', val: [0.25, 0.5, 0.85], desc: (v) => `농업 담당 성 수확 +${p(v)}` },
  징병: { cat: 'civ', val: [20, 40, 70], desc: (v) => `징병 담당 성 자원병 +${v}명/순` },
  모병: { cat: 'civ', val: [20, 40, 70], desc: (v) => `머무는 성 자원병 +${v}명/순` },
  인덕: { cat: 'civ', val: [0.05, 0.1, 0.17], desc: (v) => `포로·재야 등용 +${p(v)}p, 머무는 성 자원병 +${Math.round(v * 300)}명/순` },
  외교: { cat: 'civ', val: [0.05, 0.1, 0.15], desc: (v) => `외교 수락 +${p(v)}p (나라에서 가장 높은 장수 하나)` },
  축성: { cat: 'civ', val: [0.05, 0.1, 0.15], desc: (v) => `머무는 성 성벽 회복 +${p(v)}p/순 (기본 5%)` },
  건축: { cat: 'civ', val: [0.15, 0.3, 0.45], desc: (v) => `머무는 성 건물 짓는 값 −${p(v)}` },
};
export const MIL14 = Object.keys(T14).filter((k) => T14[k].cat === 'mil');
export const CIV14 = Object.keys(T14).filter((k) => T14[k].cat === 'civ');
// 이 모드에 없는 특성은 비슷한 것으로 바꿈
export const MAP14 = { 사막: '풍토', 첩보: '인덕', 설중: '풍토', 우전: '도하', 보급: '노련', 항해: '수군', 상륙: '수군', 해안방어: '수성', 치안: '인덕', 인사: '인덕',  학문: '정치', 병참: '상업', 치수: '농정', 설득: '인덕', 명망: '외교' };

export const tval = (id, tier) => T14[id]?.val[Math.max(1, Math.min(3, tier)) - 1] ?? 0;
export const tdesc = (id, tier) => (T14[id] ? T14[id].desc(tval(id, tier)) : '');
export const tlabel = ([id, tier]) => `${id}${['', 'Ⅰ', 'Ⅱ', 'Ⅲ'][tier] || ''}`;
// 장수 무리에서 그 특성의 가장 높은 값 (없으면 0)
export function t14(gens, id) {
  let bt = 0;
  for (const g of gens) { if (!g) continue; for (const [t, tier] of g.traits || []) if (t === id && tier > bt) bt = tier; if (g.item) for (const [t, tier] of ITEMS[g.item]?.tr || []) if (t === id && tier > bt) bt = tier; } // 지닌 보물의 특성도
  return bt ? tval(id, bt) : 0;
}
// 성에 머무는 (부대에 없는) 그 나라 장수들
export const castleGens = (s, c) => Object.values(s.generals).filter((g) => g.castle === c.id && g.status === 'active' && g.nation === c.owner && (g.unit === null || g.unit === undefined));
// 성을 지키는 힘 (능력 70 = 1): 무력 = 성에서 쏘는 화살 · 통솔 = 수비병이 버티는 힘 · 지력 = 계략을 막는 힘. 장수가 없거나 약해도 성을 맡은 관리가 무력·통솔 60, 지력 50은 해 줌
export const GARRISON = { war: 60, lead: 60, intel: 50 };
export const castleStats = (gs) => { const v = (k) => gs.reduce((m, g) => Math.max(m, g[k] || 0), GARRISON[k]); return { atk: (40 + v('war')) / 110, def: (40 + v('lead')) / 110, wit: (40 + v('intel')) * (1 + t14(gs, '책략')) }; };
// 나라 전체에서 가장 높은 값
export const nationT = (s, nid, id) => t14(Object.values(s.generals).filter((g) => g.nation === nid && g.status === 'active'), id);

// 나라에 붙은 효과값
//   · 내 나라: 난세 도전의 카드(m)·지금 닥친 고비(cm), 사건으로 잠깐 얻은 것(s.bm), 장수단의 인연(s.bond.m)
//   · 다른 나라: 난세 도전에서 저마다 고른 천명 카드(s.rogue.foe[나라].m)
export const rm = (s, nid, k) => (nid !== s.playerId ? s.rogue?.foe?.[nid]?.m?.[k] || 0 : (s.bm?.[k] || 0) + (s.bond?.m?.[k] || 0) + (s.rogue ? (s.rogue.m?.[k] || 0) + (s.rogue.cm?.[k] || 0) : 0));
// 장수의 능력치를 올림: 보통 장수는 100까지. 내 장수단은 별이 오르며 100을 넘으므로 120까지 (이미 넘은 것을 깎지 않게)
// 장수단 사람은 카드·사건으로 오른 몫을 따로 적어 둠(~run) — 그 판에서만 쓰이고, 자라는 셈과 장수단에는 섞이지 않게. keep: 기연처럼 영구히 남는 것
export const lift = (g, k, v, keep = false) => { const was = g[k] || 0; g[k] = Math.max(was, Math.min(g.band ? 120 : 100, was + v)); const up = g[k] - was; if (g.band && !keep && up > 0) { const r = ((g.gear ||= {})['~run'] ||= {}); r[k] = (r[k] || 0) + up; } return up; };

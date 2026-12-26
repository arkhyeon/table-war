// 플레이어 나라에 붙은 효과값: 난세 도전의 카드(m)·지금 닥친 고비(cm), 사건으로 잠깐 얻은 것(s.bm)
export const rm = (s, nid, k) => (nid !== s.playerId ? 0 : (s.bm?.[k] || 0) + (s.rogue ? (s.rogue.m?.[k] || 0) + (s.rogue.cm?.[k] || 0) : 0));

// 난세 도전: 고른 카드·지금 닥친 고비의 효과값을 읽음 (플레이어 나라만, 다른 모드에서는 늘 0)
export const rm = (s, nid, k) => (s.rogue && nid === s.playerId ? (s.rogue.m?.[k] || 0) + (s.rogue.cm?.[k] || 0) : 0);

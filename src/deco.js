// 꾸미기: 깃발 색 · 깃발 문양 · 성 모양 (모두 무료, 이 기기에 저장). 힘에는 아무 영향이 없음
import { pref } from './prefs.js';

export const FLAGS = [['', '세력 색'], ['hsl(4, 70%, 46%)', '주홍'], ['hsl(26, 80%, 48%)', '주황'], ['hsl(44, 82%, 46%)', '황금'], ['hsl(84, 52%, 40%)', '연두'], ['hsl(142, 52%, 36%)', '초록'], ['hsl(176, 58%, 36%)', '청록'], ['hsl(202, 70%, 46%)', '하늘'], ['hsl(222, 64%, 46%)', '파랑'], ['hsl(256, 50%, 48%)', '남보라'], ['hsl(286, 48%, 44%)', '보라'], ['hsl(330, 62%, 48%)', '분홍'], ['hsl(220, 14%, 24%)', '먹색'], ['hsl(38, 26%, 74%)', '백색']];
export const MARKS = ['', '⚔', '🛡', '👑', '🔱', '🐯', '🦅', '🐴', '☀', '🌙', '⭐', '⚡', '⛰', '🌲', '🎋', '💮', '⚓', '🏹', '🪖', '☠'];
export const CASTLES = [['', '지역별'], ['cn', '중원'], ['kr', '한국'], ['jp', '일본'], ['st', '초원'], ['tb', '티베트'], ['se', '동남아'], ['nm', '남만'], ['in', '인도'], ['is', '이슬람'], ['ot', '오스만'], ['by', '비잔틴'], ['ro', '로마'], ['eg', '이집트'], ['md', '지중해'], ['eu', '서유럽'], ['bf', '별 요새'], ['ru', '러시아'], ['no', '북유럽'], ['af', '아프리카'], ['am', '중남미']];
const known = (L, v) => (L.some((x) => (Array.isArray(x) ? x[0] : x) === v) ? v : '');
export const flagCol = () => known(FLAGS, pref('flagCol', '')), flagMark = () => known(MARKS, pref('flagMark', '')), castleSty = () => known(CASTLES, pref('castleSty', ''));

const hsl = (c) => (/hsl\((\d+), ?(\d+)%, ?(\d+)%\)/.exec(c) || []).slice(1).map(Number);
const near = (a, b) => { const [h, s, l] = hsl(a), [H, S, L] = hsl(b); if (h === undefined || H === undefined) return false; const d = Math.abs(h - H) % 360; return Math.min(d, 360 - d) < 16 && Math.abs(s - S) < 30 && Math.abs(l - L) < 18; };
// 내 나라에 고른 색을 입힘. 비슷한 색을 쓰던 나라는 내가 쓰던 색으로 바꿔 헷갈리지 않게 (판을 열 때마다 앞서 입힌 것을 벗기고 다시 입힘)
export function dress(s) {
  const me = s?.nations?.[s.playerId], c = flagCol(); if (!me || s.spectator || s.tutGame || s.picking) return s;
  if (s.dress) { const t = s.nations[s.dress.twin]; me.color = s.dress.was; if (t) t.color = s.dress.old; delete s.dress; }
  if (!c || me.color === c) return s;
  const was = me.color, twin = s.nations.find((n) => n !== me && near(n.color, c)); s.dress = { was, twin: twin ? twin.id : -1, old: twin?.color }; if (twin) twin.color = was; me.color = c; return s;
}

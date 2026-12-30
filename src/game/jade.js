// ───────── 옥(玉): 판 밖에서 쓰는 재화 — 벌이와 값만 (지갑은 src/purse.js, 창은 components/Jade.jsx) ─────────
// 게임을 해서만 모음 (지금은 사고팔지 않음). 판 안의 힘(병사·금·카드)은 옥으로 살 수 없고, 장수단을 넓히고 키우거나 기다림과 허탕을 더는 데 씀
//   버는 곳: 판이 끝날 때 · 난세 단계를 처음 이김 · 새 싸움터를 이김 · 업적 · 오늘의 첫 판 · 상자의 꽝 · 도감 열 사람마다 · 떠나보낼 때
//   쓰는 곳: 장수 모집 · 승급 · 특성 연마 · 중상 치료 · 꽝만 다시 뽑기 · 상자 한 번 더 · 지난 판에서 만난 사람 영입
import { STATS, starOf, worth } from './band.js';

export const TODAY = '오늘의 첫 게임'; // 이 줄이 결과에 있으면 오늘 몫을 받은 것으로 적음 (Hex14.jsx)
export const JADE = { heal: 1, redraw: 10, again: 30, blank: 1, stage: 20, field: 10, all: 30, medal: 10, today: 5, hello: 100, gift: 100, draw: 10, draw10: 100, star: [0, 40, 70, 110, 160], roll: 5, book: 10, bye: 3 }; // heal: 1분마다 · blank: 꽝 한 장마다 받음 · hello: 처음 받는 것 (10+1회 한 번 몫) · gift: 카드팩이 새로 나온 날 이미 하던 사람에게 · draw: 모집 한 번(10+1회) · star[지금 별]: 옥으로 승급 (뛰어난 사람일수록 비쌈: starCost) · roll: 특성 연마 한 번 · book: 도감 열 사람마다 받음 · bye: 떠나보낼 때 별 하나마다 받음
export const healCost = (ms) => (ms > 0 ? Math.max(1, Math.ceil(ms / 60000)) * JADE.heal : 0);
export const starCost = (m) => { const top = Math.max(...STATS.map((k) => m[k] || 0)); return Math.round((JADE.star[starOf(m)] * (top >= 90 ? 2.5 : top >= 80 ? 1.5 : 1)) / 5) * 5; };
export const askPrice = (m) => Math.max(15, Math.round((20 * 2 ** ((worth(m) - 140) / 20)) / 5) * 5); // 모셔 오는 값: 뛰어날수록 비쌈 (상자에서 나올 확률이 절반이 될 때마다 두 배)

// 판이 끝났을 때 버는 옥: [[까닭, 몫]…]. w 이김 · first 이 단계를 처음 이김 · medals 새 업적 수 · today 오늘 처음 끝낸 판
export function earnings(s, { w, first = false, medals = 0, today = false, field = null, all = false }) { // field: 처음 이긴 싸움터 이름 · all: 이 단계의 싸움터를 다 이김
  const rows = [], add = (k, v) => { if (v > 0) rows.push([k, v]); }, t = s.turn, rg = s.rogue;
  if (t > 6) { // 시작하자마자 그만둔 판은 셈하지 않음
    if (rg?.world) add(w ? '세계 통일' : '전투 보상', w ? 40 : Math.min(12, Math.floor(t / 12)));
    else if (rg) add(w ? '승리' : s.over?.held ? '생존' : '전투 보상', w ? 8 + rg.lv : s.over?.held ? 4 + Math.floor(rg.lv / 2) : Math.min(3, Math.floor(t / 12)));
    else add(w ? '승리' : '전투 보상', w ? Math.min(25, 8 + Math.floor(t / 8)) : Math.min(8, Math.floor(t / 15)));
    if (today) add(TODAY, JADE.today);
  }
  if (first) add(`${rg.lv}단계 첫 승리`, JADE.stage); else if (field) add(`새 전장 「${field}」`, JADE.field);
  if (all) add(`${rg.lv}단계 전장 전부 정복`, JADE.all);
  add(`업적 ${medals}개`, medals * JADE.medal);
  return rows;
}

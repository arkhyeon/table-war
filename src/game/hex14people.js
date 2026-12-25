// ───────── 삼국지14식 모드: 나이·수명 ─────────
import { makeRng } from './rng.js';
import { log } from './hex14.js';

export function initPeople(s, rng) {
  for (const g of Object.values(s.generals)) if (g.age === undefined) g.age = Math.round(22 + rng() * 33);
}

// 해가 바뀌면 나이 +1, 60세 무렵부터 병사할 수 있음
export function peopleTurn(s) {
  const rng = makeRng(`ppl2:${s.seed}:${s.turn}`);
  const newYear = (s.turn - 1) % 36 === 0 && s.turn > 1;
  for (const g of Object.values(s.generals)) {
    if (g.age === undefined) g.age = 30;
    if (!newYear || g.status === 'gone') continue;
    g.age += 1;
    if (g.age >= 58 && rng() < (g.age - 55) * 0.03) {
      g.status = 'gone';
      g.castle = null;
      if (g.nation !== null && g.nation !== undefined && s.nations[g.nation]) log(s, `🕯️ ${s.nations[g.nation].name}의 ${g.name}이(가) ${g.age}세로 세상을 떠났습니다.`, 'info', [g.nation]);
    }
  }
}

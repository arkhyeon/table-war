// 일기토 장면: 그림은 gl/duel.js가 화면 전체에 WebGL로 그리고, 여기서는 시각표에 맞춰 소리·진동·글을 붙임
import { useEffect, useMemo } from 'react';
import { createPortal, document } from '../gl/host.js';
import { duelPlan, weaponOf } from '../gl/duel.js';
import { fixJosa } from '../game/josa.js';
import { sfx, holdSfx } from '../audio.js';
import { buzz, BUZZ } from '../haptics.js';

export const duelMs = (d, pid) => duelPlan(d, pid).total + 140; // 장면이 끝나기까지 (그림 굽는 틈 조금 더)
let count = 0;
export default function DuelView({ d, game, pid, onSkip }) {
  const S = useMemo(() => {
    const plan = duelPlan(d, pid), find = (n) => Object.values(game.generals).find((x) => x.name === n) || { name: n, war: 80, intel: 50, traits: [] };
    const who = [plan.me, 1 - plan.me].map((i) => { // 왼쪽 아래가 내 장수
      const name = i ? d.b : d.a, nat = game.nations[i ? d.bn : d.an], g = find(name), tr = (g.traits || []).filter(([t]) => t === '맹장' || t === '무쌍').map(([t, l]) => ` · ${t}${t === '맹장' ? 'ⅠⅡⅢ'[l - 1] || '' : ''}`).join('');
      return { name, sub: `${nat?.name || ''} · 무력 ${g.war}${tr}`, hex: nat?.color || '#c8b48a', gen: g, wp: weaponOf(g) };
    });
    const mine = d.an === pid || d.bn === pid, won = !d.winner || !mine ? null : (d.winner === d.a ? d.an : d.bn) === pid;
    const msg = d.rounds.map((a, i) => { const b = i ? d.rounds[i - 1] : [100, 100], x = b[0] - a[0], y = b[1] - a[1], lead = x > y ? d.b : d.a; return fixJosa(Math.max(x, y) >= 30 ? `회심의 일격! ${lead}의 큰 한 방!` : x === y ? '팽팽하게 맞섭니다!' : `${lead}이(가) 몰아붙입니다!`); });
    return { id: ++count, plan, who, won, msg, end: d.winner ? [`${d.winner}의 승리!`, fixJosa((d.fate || '').trim())] : ['무승부', '둘 다 말에서 떨어져 물러났습니다'], t0: null };
  }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const P = S.plan, ev = [[0, () => sfx('swing')], [175, () => { sfx('duel'); buzz(BUZZ.hit); }]];
    for (const b of P.blows) {
      if (b.slow) ev.push([b.at - b.D - b.slow * 0.75, () => sfx('glint')]);
      ev.push([b.at - b.D - 20, () => sfx('duelSwing')], [b.at, () => { sfx(b.ko ? 'duelKo' : b.crit ? 'duelCrit' : 'duelHit', { g: b.ko || b.crit ? 1 : 0.75 + b.dmg / 100 }); buzz(b.ko ? BUZZ.ko : b.crit ? BUZZ.crit : b.dmg >= 18 ? BUZZ.hit : BUZZ.tick); }]);
    }
    ev.push([P.show, () => { sfx(S.won || (S.won === null && P.d.winner) ? 'duelWin' : 'duelLose'); buzz(BUZZ.crit); }]);
    let ids = []; const play = () => { ids.forEach(clearTimeout); const t = performance.now() - S.t0; ids = ev.filter((e) => e[0] >= t).map(([w, f]) => setTimeout(f, w - t)); };
    S.play = play; S.onStart = play; holdSfx(P.total / 1000); if (S.t0 != null) play();
    return () => { ids.forEach(clearTimeout); S.onStart = null; };
  }, [S]);
  const tap = () => { // 한 번 누르면 승부로, 다시 누르면 닫힘
    const now = performance.now(), t = S.t0 == null ? 0 : now - S.t0, to = S.plan.show - 130;
    if (t < to) { S.t0 = now - to; S.jumped = now; S.play?.(); onSkip(S.plan.total - to + 120); } else if (!S.jumped || now - S.jumped > 350) onSkip(0);
  };
  return createPortal(<div className="duel" scene={S} onClick={tap} title="누르면 결과로" />, document.body);
}

// 일기토 장면(말을 달려와 부딪힘): 그림은 gl/duel.js가 화면 전체에 WebGL로 그리고, 여기서는 시각표에 맞춰 소리·진동·글을 붙임
import { useEffect, useMemo } from 'react';
import { createPortal, document } from '../gl/host.js';
import { duelPlan, duelCues, weaponOf } from '../gl/duel.js';
import { seasonName } from '../gl/ground.js';
import { groundAt, weatherAt } from '../game/hex14extra.js';
import { T } from '../game/rules.js';
import { fixJosa } from '../game/josa.js';
import { sfx, holdSfx } from '../audio.js';
import { buzz, BUZZ } from '../haptics.js';

export const duelMs = (d, pid) => duelPlan(d, pid).total + 3000; // 장면이 끝나기까지 (막이 내린 동안 그림을 준비하는 틈까지 넉넉히. 시작하면 그때부터 다시 셈)
let count = 0;
// 싸우는 곳의 땅 생김새·철·날씨·쌓인 눈 → 들판 빛깔
const placeOf = (s, grid, tile) => {
  if (!grid || !(tile >= 0)) return { season: seasonName(s), seed: s.turn };
  const g = groundAt(s, grid, tile), lat = grid.latAt ? grid.latAt(...grid.center(tile)) : 40, land = { [T.DESERT]: 'desert', [T.TUNDRA]: 'tundra', [T.FOREST]: 'forest', [T.HILLS]: 'hills', [T.MOUNTAIN]: 'mountain' }[grid.terrain[tile]] || 'plain';
  return { land: grid.sea?.[tile] ? 'sea' : land, season: seasonName(s, lat), wx: weatherAt(s, grid, tile), snow: g.snow, wet: g.wet, seed: tile };
};
export default function DuelView({ d, game, grid, pid, onSkip }) {
  const S = useMemo(() => {
    const plan = duelPlan(d, pid), find = (n) => Object.values(game.generals).find((x) => x.name === n) || { name: n, war: 80, intel: 50, traits: [] };
    const who = [plan.me, 1 - plan.me].map((i) => { // 왼쪽이 내 장수
      const name = i ? d.b : d.a, nat = game.nations[i ? d.bn : d.an], g = find(name), tr = (g.traits || []).filter(([t]) => t === '맹장' || t === '무쌍').map(([t, l]) => ` · ${t}${t === '맹장' ? 'ⅠⅡⅢ'[l - 1] || '' : ''}`).join('');
      return { name, sub: `${nat?.name || ''} · 무력 ${(i ? d.bw : d.aw) ?? g.war}${tr}`, hex: nat?.color || '#c8b48a', nat: nat?.name, gen: g, wp: weaponOf(g) };
    });
    const mine = d.an === pid || d.bn === pid, won = !d.winner || !mine ? null : (d.winner === d.a ? d.an : d.bn) === pid;
    const msg = d.rounds.map((a, i) => { const b = i ? d.rounds[i - 1] : [100, 100], x = b[0] - a[0], y = b[1] - a[1], lead = x > y ? d.b : d.a; if (i === d.rounds.length - 1) return d.winner ? `${d.winner}의 마지막 일격!` : '둘 다 말에서 떨어집니다!'; return fixJosa(Math.max(x, y) >= 30 ? `회심의 일격! ${lead}의 큰 한 방!` : x === y ? '팽팽하게 맞섭니다!' : `${lead}이(가) 몰아붙입니다!`); });
    return { id: ++count, plan, who, won, msg, place: placeOf(game, grid, d.tile), end: d.winner ? [`${d.winner}의 승리!`, fixJosa((d.fate || '').trim())] : ['무승부', '둘 다 말에서 떨어져 물러났습니다'], t0: null };
  }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const P = S.plan, ev = duelCues(P, S.won).map(([w, k, o, z]) => [w, () => { sfx(k, o || undefined); if (z) buzz(BUZZ[z]); }]);
    let ids = []; const play = () => { ids.forEach(clearTimeout); const t = performance.now() - S.t0; ids = ev.filter((e) => e[0] >= t).map(([w, f]) => setTimeout(f, w - t)); };
    S.play = play; S.onStart = () => { holdSfx(P.total / 1000); if (S.want) { jump(); return; } play(); onSkip(P.total + 140); }; holdSfx(P.total / 1000 + 1); if (S.t0 != null) play(); else sfx('duelOpen');
    return () => { ids.forEach(clearTimeout); S.onStart = null; };
  }, [S]);
  const to = S.plan.show - 130, jump = () => { const now = performance.now(); S.t0 = now - to; S.jumped = now; S.play?.(); onSkip(S.plan.total - to + 120); };
  const tap = () => { // 한 번 누르면 승부로, 다시 누르면 닫힘 (아직 막이 내려 있으면 준비되는 대로 승부로)
    if (S.t0 == null) { S.want = true; return; } const now = performance.now(); if (now - S.t0 < to) jump(); else if (!S.jumped || now - S.jumped > 350) onSkip(0);
  };
  return createPortal(<div className="duel" scene={S} onClick={tap} title="누르면 결과로" />, document.body);
}

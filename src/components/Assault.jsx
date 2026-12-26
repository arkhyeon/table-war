import { useEffect, useState } from 'react';
import CModal from './CModal.jsx';
import { assaultPlan, assaultGo, staffed } from '../game/hex14march.js';
import { GRADES } from '../game/hex14odds.js';
import { gensOf, siegeCost, enemy } from '../game/hex14.js';
import { fmtTroops, fmtGold } from '../game/format.js';

// 적 성 가까이(12칸 안)에 장수와 병력 5천이 함께 있는 내 성이 있나
function frontLed(s, grid) {
  const pid = s.playerId, lead = staffed(s, pid), foes = s.castles.filter((c) => c.owner !== null && c.owner !== pid && enemy(s, pid, c.owner)), k = grid.k || 1;
  return s.castles.some((m) => m.owner === pid && m.troops >= 5000 && lead.has(m.id) && foes.some((c) => grid.dist(c.tile, m.tile) <= 12 * k));
}
// 총공격: 이길 만한 적 성마다 한 부대씩 짝지어 보여 주고, 한 번에 내보냄 (빼고 싶은 줄은 눌러서 끔)
export default function Assault({ open, onClose, onGo, game, grid, act }) {
  const [rows, setRows] = useState(null), [off, setOff] = useState([]), [march, setMarch] = useState(true);
  useEffect(() => { // 창부터 띄우고 셈함 (큰 나라는 살필 성이 많음)
    setRows(null); setOff([]); if (!open) return undefined;
    const t = setTimeout(() => setRows(assaultPlan(game, grid)), 60); return () => clearTimeout(t);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const bare = rows?.length === 0 && !frontLed(game, grid); // 장수가 없어서 못 치는 것인가
  const on = (rows || []).filter((_, i) => !off.includes(i)), sum = on.reduce((a, r) => a + r.n, 0), eng = on.filter((r) => r.eng).length;
  const foot = (
    <div className="so-foot">
      <label className="as-march"><input type="checkbox" checked={march} onChange={(e) => setMarch(e.target.checked)} /><span><b>🔁 연속 진격</b><small>빼앗으면 지킬 병사를 남기고 다음 성으로 계속 나아가요</small></span></label>
      {eng > 0 && <div className="so-line"><span>⚙️ {eng}부대는 성 앞에서 공성병기를 만들어요 · 금 {fmtGold(eng * siegeCost(game, game.playerId))}</span></div>}
      <div className="so-btns"><button className="primary sortie-go" disabled={!on.length} onClick={() => { const r = act((s) => assaultGo(s, grid, on, march)); if (r?.ok) onGo(); }}>{on.length ? `🔥 ${on.length}부대 ${fmtTroops(sum)} 모두 출진` : '🔥 모두 출진'}</button></div>
    </div>
  );
  return (
    <CModal open title="🔥 총공격" onClose={onClose} foot={foot}>
      <div className="muted as-tip">이길 만한 적 성마다 부대를 짝지었어요. 버거운 성은 여럿이 함께 칩니다. 성을 지킬 병력은 남겨 둡니다.</div>
      {!rows && <div className="as-wait"><span className="spinner" />칠 만한 성을 살피는 중…</div>}
      {rows?.length === 0 && <div className="as-wait">{bare ? '전선 성에 부대를 이끌 장수가 없어요. 세력 창의 「후방에서 전선으로」로 장수부터 보내 보세요.' : '지금은 넉넉히 이길 만한 성이 없어요. 전선 성에 병력을 더 모아 보세요.'}</div>}
      {rows?.map((r, i) => {
        const T = r.kind === 'castle' ? game.castles[r.id] : null, foe = T ? null : game.units.find((u) => u.id === r.id), g = GRADES[r.od.g], use = !off.includes(i), pals = r.grp === undefined ? [i] : rows.map((x, j) => (x.grp === r.grp ? j : -1)).filter((j) => j >= 0); // 합동 공격은 함께 켜고 끔
        return (
          <label key={i} className={'pick-row as-row' + (use ? ' on' : '')}>
            <input type="checkbox" checked={use} onChange={() => setOff(use ? [...off, ...pals] : off.filter((x) => !pals.includes(x)))} />
            <span className="as-tx"><b>{r.u !== undefined ? '⚑ 들판' : game.castles[r.from].name} → {T ? T.name : `${gensOf(game, foe?.gens || [])[0]?.name || '적'} 부대`}{r.eng ? ' ⚙️' : ''}{pals.length > 1 && <i className="tag">합동</i>}</b><small>{gensOf(game, r.gs).map((x) => x.name).join('·')} {fmtTroops(r.n)}{T ? ` · ${T.owner === null ? '빈 성' : game.nations[T.owner]?.name || ''}` : ''}</small></span>
            <span className="as-od"><b style={{ color: g.c }}>{g.t}</b><small>{r.days <= 1 ? '바로 앞' : `${r.days}일 거리`}{r.od.days ? ` · ${r.od.days}일 공성`.replace('공성', T ? '공성' : '싸움') : ''}</small></span>
          </label>
        );
      })}
    </CModal>
  );
}

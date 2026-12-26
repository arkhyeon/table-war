import { useEffect, useState } from 'react';
import CModal from './CModal.jsx';
import { assaultPlan, assaultGo, assaultWhy } from '../game/hex14march.js';
import { GRADES } from '../game/hex14odds.js';
import { gensOf, siegeCost } from '../game/hex14.js';
import { fmtTroops, fmtGold } from '../game/format.js';

// 총공격: 이길 만한 적 성마다 한 부대씩 짝지어 보여 주고, 한 번에 내보냄 (빼고 싶은 줄은 눌러서 끔)
export default function Assault({ open, onClose, onGo, game, grid, act }) {
  const [rows, setRows] = useState(null), [off, setOff] = useState([]), [march, setMarch] = useState(true);
  useEffect(() => { // 창부터 띄우고 셈함 (큰 나라는 살필 성이 많음)
    setRows(null); setOff([]); if (!open) return undefined;
    const t = setTimeout(() => setRows(assaultPlan(game, grid)), 60); return () => clearTimeout(t);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const why = rows?.length === 0 ? assaultWhy(game, grid) : null, some = (L) => `${L.slice(0, 3).join('·')}${L.length > 3 ? ` 등 ${L.length}곳` : ''}`; // 왜 칠 곳이 없는지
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
      {why && <div className="as-wait">{why.front ? '지금은 성을 지킬 병력을 남기고도 이길 만한 곳이 없어요.' : '가까이에 칠 수 있는 적 성이 없어요.'}</div>}
      {why && why.front > 0 && <div className="as-why">
        {why.gen.length > 0 && <span>🎖️ <b>장수 없음</b> {some(why.gen)}<small>세력 창 「후방에서 전선으로」로 장수를 보내세요</small></span>}
        {why.foe.length > 0 && <span>⚠️ <b>적이 코앞</b> {some(why.foe)}<small>둘레의 적부터 물리치면 나갈 수 있어요</small></span>}
        {why.few.length > 0 && <span>💂 <b>병력 5천 아래</b> {some(why.few)}<small>징병하거나 후방에서 병력을 보내세요</small></span>}
        {why.weak.length > 0 && <span>🏯 <b>상대가 더 셈</b> {some(why.weak)}<small>병력을 더 모으거나, 성을 덜 남기고 직접 출진해 보세요</small></span>}
      </div>}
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

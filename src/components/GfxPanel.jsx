import { useEffect, useState } from 'react';
import { pref, setPref } from '../prefs.js';
import { gfx, onGfx, setLevel, setEffect, setAll, setGrid, LEVELS, LEVEL_DESC, EFFECTS } from '../gfx.js';

export const useGfx = () => { const [g, set] = useState(gfx); useEffect(() => onGfx(set), []); return g; };
// 그래픽 설정: 단계 넷과 움직임 켜고 끄기 (시작 화면·게임 메뉴에서 같이 씀)
export default function GfxPanel() {
  const g = useGfx(), all = EFFECTS.every(([k]) => !g.on[k]), [shake, setShake] = useState(() => pref('shake', true));
  return (
    <div className="gfx">
      <div className="seg" role="group" aria-label="그래픽 단계">{LEVELS.map(([k, n]) => <button key={k} className={g.mode === k ? 'on' : ''} aria-pressed={g.mode === k} onClick={() => setLevel(k)}>{n}</button>)}</div>
      <div className="muted gfx-desc">{LEVEL_DESC[g.mode]}{g.mode === 'auto' ? ` (지금: ${['고', '중', '저'][g.q]})` : ''}</div>
      <div className="gfx-head"><b>지도</b></div>
      <label className="gfx-row"><input type="checkbox" checked={g.grid} onChange={(e) => setGrid(e.target.checked)} /><span><b>격자 항상 표시</b><small className="muted">끄면 부대 선택·배치 중에만 표시</small></span></label>
      <div className="gfx-head"><b>타격</b></div>
      <label className="gfx-row"><input type="checkbox" checked={shake} onChange={(e) => { setPref('shake', e.target.checked); setShake(e.target.checked); }} /><span><b>화면 흔들림·섬광</b><small className="muted">전투와 일기토의 충격 연출. 어지러우면 끄세요</small></span></label>
      <div className="gfx-head"><b>움직임</b><button className="sm" onClick={() => setAll(all)}>{all ? '모두 켜기' : '모두 끄기'}</button></div>
      {EFFECTS.map(([k, n, d]) => (
        <label key={k} className="gfx-row"><input type="checkbox" checked={g.on[k]} onChange={(e) => setEffect(k, e.target.checked)} /><span><b>{n}</b><small className="muted">{d}</small></span></label>
      ))}
      <div className="muted gfx-desc">움직임을 끌수록 배터리 소모와 발열이 줄어듭니다. 단계를 다시 선택하면 기본값으로 돌아갑니다.</div>
    </div>
  );
}

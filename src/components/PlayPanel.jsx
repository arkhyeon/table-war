import { useState } from 'react';
import { pref, setPref } from '../prefs.js';
import { buzz, canVibrate } from '../haptics.js';

// 진행 설정: 묻기 · 장면 · 움직임 · 진동 (이 기기에 저장. 시작 화면과 게임 메뉴에서 같이 씀)
const ROWS = [
  ['duelAsk', '일기토 승낙 여부 확인', '끄면 승산에 따라 자동으로 결정'],
  ['scenes', '일기토·전법 연출', '끄면 결과만 표시'],
  ['moveAnim', '부대 이동 연출', '끄면 부대가 즉시 이동해 진행이 빨라집니다'],
  ['vibe', '진동', '전투, 성 점령·상실, 적의 공격'],
];
export default function PlayPanel() {
  const [v, set] = useState(() => Object.fromEntries(ROWS.map(([k]) => [k, pref(k, true)])));
  return (
    <div className="gfx">
      {ROWS.filter(([k]) => k !== 'vibe' || canVibrate()).map(([k, n, d]) => (
        <label key={k} className="gfx-row"><input type="checkbox" checked={v[k]} onChange={(e) => { const x = e.target.checked; setPref(k, x); set({ ...v, [k]: x }); if (k === 'vibe' && x) buzz(60); }} /><span><b>{n}</b><small className="muted">{d}</small></span></label>
      ))}
    </div>
  );
}

import { useState } from 'react';
import { pref, setPref } from '../prefs.js';
import { buzz, canVibrate } from '../haptics.js';

// 진행 설정: 묻기 · 장면 · 움직임 · 진동 (이 기기에 저장. 시작 화면과 게임 메뉴에서 같이 씀)
const ROWS = [
  ['duelAsk', '일기토를 받을지 물어보기', '끄면 승산을 보고 알아서 받거나 꾀로 피해요'],
  ['scenes', '일기토·전법 장면', '끄면 결과만 알려 줘요'],
  ['moveAnim', '부대 움직임', '끄면 부대가 바로 옮겨 가서 하루가 금방 지나가요'],
  ['vibe', '진동', '내 부대가 부딪힐 때, 성을 얻거나 잃을 때, 적이 내 성을 노릴 때'],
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

import { useState } from 'react';
import GfxPanel from './GfxPanel.jsx';
import SoundPanel from './SoundPanel.jsx';
import PlayPanel from './PlayPanel.jsx';

// 설정 창: 소리·그래픽·진행을 한곳에 (시작 화면·게임 메뉴에서 같이 씀)
export default function SettingsPanel({ tab = 'snd' }) {
  const [t, setT] = useState(tab);
  return (
    <div className="gfx">
      <div className="seg set-tabs" role="tablist">{[['snd', '🎵 소리'], ['gfx', '🗺️ 그래픽'], ['play', '⚔️ 진행']].map(([k, n]) => <button key={k} role="tab" aria-selected={t === k} className={t === k ? 'on' : ''} data-snd="page" onClick={() => setT(k)}>{n}</button>)}</div>
      {t === 'snd' ? <SoundPanel /> : t === 'gfx' ? <GfxPanel /> : <PlayPanel />}
    </div>
  );
}

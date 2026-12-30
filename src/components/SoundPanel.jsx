import { useEffect, useState } from 'react';
import { audioOpt, setAudio, onAudio, sfx } from '../audio.js';
import Slider from './Slider.jsx';

export const useAudio = () => { const [a, set] = useState(audioOpt()); useEffect(() => onAudio(set), []); return a; };
const ROWS = [
  ['bgm', 'vm', '🎵', '배경음악', '평온·긴장·전투 상황에 따라 곡이 바뀌고, 세력마다 악기가 다릅니다'],
  ['sfx', 'vs', '🔔', '효과음', '버튼 · 명령 · 북과 나팔 · 무기 소리'],
  ['amb', 'va', '🌊', '자연 소리', '비 · 바람 · 파도 · 새소리 (화면 속 땅과 날씨에 맞춤)'],
];
// 소리 설정: 셋을 따로 켜고 끄고 크기를 맞춤 (시작 화면·게임 메뉴에서 같이 씀)
export default function SoundPanel() {
  const a = useAudio();
  return (
    <div className="gfx snd">
      {ROWS.map(([k, v, ic, n, d]) => (
        <div key={k} className="snd-row">
          <div className="snd-top"><b>{ic} {n}</b><span className="muted">{a[k] ? a[v] : '꺼짐'}</span><button className={'sm' + (a[k] ? ' on' : '')} aria-pressed={a[k]} onClick={() => setAudio(k, !a[k])}>{a[k] ? '켬' : '끔'}</button></div>
          <Slider min={0} max={100} step={5} value={a[k] ? a[v] : 0} onChange={(x) => setAudio(v, x)} />
          <small className="muted">{d}</small>
        </div>
      ))}
      <div className="row"><button data-snd="" onClick={() => sfx('capture')}>🔔 미리 듣기</button></div>
      <div className="muted gfx-desc">다른 앱으로 전환하면 소리도 멈춥니다. 아이폰은 무음 스위치를 켜 두면 게임 소리도 나지 않습니다.</div>
    </div>
  );
}

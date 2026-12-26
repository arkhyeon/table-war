import { useEffect, useState } from 'react';
import { audioOpt, setAudio, onAudio, sfx } from '../audio.js';
import Slider from './Slider.jsx';

export const useAudio = () => { const [a, set] = useState(audioOpt()); useEffect(() => onAudio(set), []); return a; };
const ROWS = [
  ['bgm', 'vm', '🎵', '배경음악', '평온할 때 · 적이 다가올 때 · 싸울 때 곡이 저절로 바뀌고, 고른 나라에 따라 악기도 달라요'],
  ['sfx', 'vs', '🔔', '효과음', '단추 · 명령 · 북과 나팔 · 칼 부딪는 소리'],
  ['amb', 'va', '🌊', '자연 소리', '비 · 바람 · 파도 · 새소리 (보고 있는 땅과 날씨를 따라가요)'],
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
      <div className="row"><button data-snd="" onClick={() => sfx('capture')}>🔔 들어 보기</button></div>
      <div className="muted gfx-desc">다른 앱으로 넘어가면 소리도 함께 멈춰요. 아이폰은 옆면의 무음 스위치를 켜 두면 게임 소리도 나지 않아요.</div>
    </div>
  );
}

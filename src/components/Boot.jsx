// ── 시작 화면 ── 켤 때 한 번: 저장·글꼴·초상을 준비하며 막대가 차고, 다 되면 「화면을 눌러 시작」 (이 손길로 아이폰의 소리도 켜짐)
import { useEffect, useRef, useState } from 'react';
import { fontReady } from '../gl/host.js';
import { loadBand } from '../storage.js';
import { outMen } from '../game/band.js';
import { people } from '../game/recruit.js';
import { portraitURL } from '../game/portrait.js';
import { TIPS } from '../tips.js';
import { versionText } from '../version.js';
import { sfx, unlockAudio } from '../audio.js';
import { Bar } from './Loading.jsx';

let open = false; // 이번에 켠 뒤로 이미 지나왔는지 (판을 마치고 돌아올 때는 다시 나오지 않음)
export const booted = () => open, skipBoot = () => { open = true; };
const tick = (ms) => new Promise((r) => setTimeout(r, ms)), late = (p, ms) => Promise.race([p, tick(ms)]);
const STEPS = [
  ['저장 기록을 읽는 중', () => { loadBand(); }],
  ['글꼴을 준비하는 중', () => late(fontReady, 4000)],
  ['장수 명부를 펼치는 중', () => { people(); }],
  ['초상을 그리는 중', async () => { for (const m of loadBand()?.men?.length ? outMen(loadBand()) : []) { portraitURL(m); await tick(0); } }],
];
export default function Boot({ onDone }) {
  const [p, setP] = useState(0.06), [text, setText] = useState(STEPS[0][0]), [ready, setReady] = useState(false), [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]), live = useRef(true);
  useEffect(() => {
    live.current = true;
    (async () => { for (const [i, [t, f]] of STEPS.entries()) { if (!live.current) return; setText(t); await tick(90); try { await f(); } catch (e) { console.error(e); } if (!live.current) return; setP((i + 1) / STEPS.length); await tick(110); } await tick(180); if (live.current) setReady(true); })();
    return () => { live.current = false; };
  }, []);
  const go = () => { if (!ready) return; unlockAudio(); sfx('open'); open = true; onDone(); };
  return (
    <div className="boot" onClick={go} role="button" aria-label="시작">
      <div className="boot-low">{ready ? <b className="boot-go">화면을 눌러 시작</b> : <><Bar p={p} text={text} /><p className="ld-tip"><b>TIP</b> {tip}</p></>}<small className="home-ver">{versionText}</small></div>
    </div>);
}

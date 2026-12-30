// ── 꾸미기 ── 깃발 색 · 깃발 문양 · 성 모양 (무료)
import { useState } from 'react';
import { FLAGS, MARKS, CASTLES, flagCol, flagMark, castleSty } from '../deco.js';
import { setPref } from '../prefs.js';
import { sfx } from '../audio.js';
import { loadBand } from '../storage.js';
import { meOf } from '../game/band.js';

export default function Deco() {
  const [, redo] = useState(0), set = (k, v) => { setPref(k, v); sfx('ok'); redo((n) => n + 1); }, col = flagCol(), mark = flagMark(), sty = castleSty(), show = col || 'hsl(4, 70%, 46%)', letter = meOf(loadBand())?.name[0] || '나';
  return (
    <>
      <div className="de-top"><img src={`art:castle|${sty || 'cn'}|${show}`} alt="" width={170} height={170} /><div className="de-flag"><i style={{ background: show }}>{mark || letter}</i><u /></div></div>
      <small className="muted bd-hint">모두 무료입니다. 내 성과 부대에 즉시 적용되며, 능력치에는 영향이 없습니다.</small>
      <h4 className="ms-h">깃발 색</h4>
      <div className="de-cols">{FLAGS.map(([c, n]) => <button key={n} className={col === c ? 'on' : ''} aria-label={n} onClick={() => set('flagCol', c)}>{c ? <i style={{ background: c }} /> : <i className="auto">자동</i>}<small>{n}</small></button>)}</div>
      <h4 className="ms-h">깃발 문양</h4>
      <div className="de-marks">{MARKS.map((m) => <button key={m || 'x'} className={mark === m ? 'on' : ''} aria-label={m ? '문양' : '글자'} onClick={() => set('flagMark', m)}>{m || '글자'}</button>)}</div>
      <h4 className="ms-h">성 모양</h4>
      <div className="de-castles">{CASTLES.map(([k, n]) => <button key={k || 'x'} className={sty === k ? 'on' : ''} onClick={() => set('castleSty', k)}>{k ? <img src={`art:castle|${k}|${show}`} alt="" width={74} height={74} /> : <i>자동</i>}<small>{n}</small></button>)}</div>
    </>);
}

// ── 장수 모집 ── 갈래를 고르고 옥으로 뽑음. 얻은 사람은 카드로 하나씩 뒤집어 보여 주고, 이미 있는 사람이면 별이 오름
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, document } from '../gl/host.js';
import { view } from '../gl/css.js';
import { portraitURL } from '../game/portrait.js';
import { STATS, KINDS, kindOf } from '../game/band.js';
import { REGIONS, DRAW, drawMen, oddsOf, leftSure, inBook } from '../game/recruit.js';
import { JADE } from '../game/jade.js';
import { freeDraw, takeFree, payBook } from '../purse.js';
import { pref, setPref } from '../prefs.js';
import { sfx } from '../audio.js';
import { Val, tier, RIM } from './Num.jsx';
import { Sheet, Trait, lab } from './Band.jsx';
import { Pay } from './Jade.jsx';

const FAN = { tk: ['조운', '제갈량', '관우', '여포', '조조'], east: ['을지문덕', '이순신', '한신', '오다 노부나가', '이세적'], far: ['살라흐 앗딘', '티무르', '칭기즈 칸', '한니발 바르카', '아소카'], euro: ['리처드 1세', '율리우스 카이사르', '알렉산드로스', '이사벨 1세', '엘 시드'] };
const pct = (v) => (v >= 0.1 ? Math.round(v * 100) : (v * 100).toFixed(v >= 0.01 ? 1 : 2)) + '%';

export function Recruit({ band, act, onMan }) {
  const [reg, setReg] = useState(() => (REGIONS.some(([k]) => k === pref('drawReg', 'tk')) ? pref('drawReg', 'tk') : 'tk')), [show, setShow] = useState(null), [list, setList] = useState(false), [free, setFree] = useState(freeDraw);
  const O = useMemo(() => oddsOf(band, reg), [band, reg]), name = REGIONS.find(([k]) => k === reg)[1], hi = O.filter((q) => q.p.hi).length, part = (a, b) => O.reduce((s, q) => s + (q.p.top >= a && q.p.top < b ? q.odds : 0), 0), fan = FAN[reg].map((n) => O.find((q) => q.p.name === n)?.p).filter(Boolean), left = leftSure(band);
  const go = (n, gratis) => { if (gratis) { takeFree(); setFree(false); } const had = inBook(band), R = act((b) => drawMen(b, reg, n, Math.random)); if (!R?.length) return; const fresh = new Set(); for (const r of R) { r.fresh = !had.has(r.p.name) && !fresh.has(r.p.name); if (r.fresh) fresh.add(r.p.name); } setShow({ R, n, id: Date.now(), book: payBook(had.size, had.size + fresh.size) }); };
  return (
    <>
      <div className="bh-regs">{REGIONS.map(([k, n]) => <button key={k} className={reg === k ? 'on' : ''} onClick={() => { setReg(k); setPref('drawReg', k); }}>{n}</button>)}</div>
      <div className="dr-ban" key={reg}><div className="dr-fan">{fan.map((p, i) => <img key={p.name} src={portraitURL(p.man, RIM[4])} alt={p.name} width={i === 2 ? 104 : i === 1 || i === 3 ? 84 : 68} height={i === 2 ? 104 : i === 1 || i === 3 ? 84 : 68} />)}</div><h3>{name} 모집</h3><small>장수 {O.length}명 · 능력 90대 {hi}명</small></div>
      <div className="dr-sure"><span><b>{left}회</b> 안에 능력 90대 확정</span><i><em style={{ width: `${((DRAW.sure - left) / DRAW.sure) * 100}%` }} /></i></div>
      <div className="dr-btns">{free ? <button className="primary" onClick={() => go(1, true)}><span>무료 모집</span><b>오늘 1회</b></button> : <Pay kind="draw" cost={JADE.draw} why="장수 모집" label="1회 모집" onPaid={() => go(1)} />}<Pay kind="draw" cost={JADE.draw10} why="장수 모집 10회" label="10회 모집" cls="ten" onPaid={() => go(10)} /></div>
      <div className="dr-odds"><span><b className="v4">90대</b>{pct(part(90, 200))}</span><span><b className="v3">80대</b>{pct(part(80, 90))}</span><span><b className="v2">70대</b>{pct(part(70, 80))}</span>{part(0, 70) > 0.001 && <span><b className="v1">60대</b>{pct(part(0, 70))}</span>}<button className="sm" onClick={() => setList(true)}>확률표</button></div>
      <ul className="dr-tips"><li>보유 장수를 다시 모집하면 <b>★이 올라</b> 능력치와 사병이 늘어납니다.</li><li>함께하는 장수는 {DRAW.again}배 잘 나옵니다.</li><li>무료 모집은 하루에 한 번입니다.</li></ul>
      {list && <Sheet title={`${name} 확률표`} cls="dr-list" onClose={() => setList(false)}><small className="muted">숫자는 처음 합류했을 때의 가장 높은 능력입니다. {DRAW.sure}회 안에 90대가 나오지 않으면 다음 1회는 90대 확정입니다.</small><div className="dr-rows">{O.map((q) => <span key={q.p.name}><Val v={q.p.top} /><small>{q.p.name}</small><small>{pct(q.odds)}</small></span>)}</div></Sheet>}
      {show && <DrawShow key={show.id} {...show} onClose={() => setShow(null)} onMan={onMan} more={<Pay kind="draw" cost={show.n > 1 ? JADE.draw10 : JADE.draw} why={show.n > 1 ? '장수 모집 10회' : '장수 모집'} label={show.n > 1 ? '10회 더' : '1회 더'} onPaid={() => go(show.n)} />} />}
    </>);
}

// 뽑은 카드 뒤집기: 하나씩 저절로 뒤집히고(누르면 한꺼번에), 90대는 잠깐 뜸을 들였다가
function DrawShow({ R, n, book, onClose, onMan, more }) {
  const [face, setFace] = useState(() => R.map(() => 0)), tm = useRef([]), wait = (ms, f) => tm.current.push(setTimeout(f, ms)), done = face.every((f) => f === 2), one = R.length === 1;
  const flip = (i) => { sfx('flip'); setFace((F) => F.map((v, k) => (k === i ? 1 : v))); wait(130, () => { setFace((F) => F.map((v, k) => (k === i ? 2 : v))); sfx(R[i].hi ? 'card' : R[i].up ? 'shine' : 'pick'); }); };
  useEffect(() => { if (view.reduce) { setFace(R.map(() => 2)); return undefined; } let t = one ? 520 : 460; R.forEach((r, i) => { if (r.hi) t += 380; wait(t, () => flip(i)); t += r.hi ? 430 : 210; }); return () => tm.current.forEach(clearTimeout); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const skip = () => { if (done) return; tm.current.forEach(clearTimeout); setFace(R.map(() => 2)); sfx(R.some((r, i) => r.hi && face[i] < 2) ? 'card' : 'flip'); };
  const [, turn] = useState(0); useEffect(() => { const f = () => turn((v) => v + 1); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  const W = window.innerWidth, H = window.innerHeight, wide = !one && W > H && H < 620, bw = wide ? 640 : 372, bh = one ? 520 : wide ? 400 : 580, fit = Math.min(1, (W - 12) / bw, (H - 20) / bh);
  return createPortal(
    <div className="modal-bg ch-bg dr-bg" role="dialog" aria-modal="true" aria-label="모집 결과" onClick={skip}>
      <div className={'dr-fit' + (one ? ' one' : '') + (wide ? ' wide' : '')} style={{ width: bw, ...(fit < 1 ? { transform: `scale(${Math.round(fit * 1000) / 1000})` } : {}) }}>
        <div className="dr-cards">{R.map((r, i) => { const f = face[i], g = Math.max(1, tier(r.p.top)), m = r.p.man, T = STATS.reduce((a, k) => (m[k] > m[a] ? k : a), 'war'); return (
          <button key={i} className={`dr-card f${f}` + (f === 2 ? ` r${g}` : r.hi ? ' hot' : '')} style={{ animationDelay: `${i * 0.03}s` }} onClick={(e) => { e.stopPropagation(); if (done && !one) onMan(r.k); else skip(); }}>
            {f === 2 && r.hi && <img src="art:rays|4" alt="" className="dr-halo" width={one ? 420 : 170} height={one ? 420 : 170} />}
            {f < 2 ? <img src={`art:back|${r.hi ? 4 : 0}`} alt="" className="dr-back" width={one ? 190 : 84} height={one ? 340 : 124} /> : <span className="dr-front"><img src={portraitURL(m, RIM[g])} alt="" width={one ? 150 : 72} height={one ? 150 : 72} /><b className={m.name.length > (one ? 9 : 5) ? 'lo' : ''}>{m.name}</b>
              {one ? <><small className="hl">{KINDS[kindOf(m)][0]}</small><span className="ch-st">{STATS.map((s) => <i key={s}>{lab[s]}<Val v={m[s]} /></i>)}</span><span className="ch-tr">{m.tr.map((t) => <Trait key={t[0]} t={t} />)}</span></> : <small>{lab[T]} <Val v={m[T]} /></small>}
              {r.up ? <em className="up">★{r.up} 승급</em> : r.fresh ? <em>NEW</em> : null}</span>}
          </button>); })}</div>
        <div className="dr-low">{done ? <><small className="ch-tip">{book ? `도감을 채워 💠 옥 ${book}개를 받았습니다` : one ? '' : '카드를 누르면 장수 정보가 열립니다'}</small><div className="ch-btns" onClick={(e) => e.stopPropagation()}>{more}<button className="primary" onClick={onClose}>확인</button></div></> : <small className="ch-tip">화면을 누르면 한 번에 공개</small>}</div>
      </div>
    </div>, document.body);
}

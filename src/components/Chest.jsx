import { useEffect, useRef, useState } from 'react';
import { createPortal, document } from '../gl/host.js';
import { view } from '../gl/css.js';
import { CHEST_N } from '../gl/art.js';
import { portraitURL } from '../game/portrait.js';
import { ITEMS } from '../game/itemdata.js';
import { itemText } from '../game/hex14items.js';
import { fixJosa } from '../game/josa.js';
import { STATS, KINDS, kindOf, gradeOf, itemGrade, openChest, luckyChest, redraw, blanks, closeChest } from '../game/band.js';
import { saveBand } from '../storage.js';
import { sfx } from '../audio.js';
import { Trait, lab } from './Band.jsx';

const RANK = ['', '보통', '귀한', '전설'], gradeCard = (q) => (q.t === 'man' ? gradeOf(q.m) : q.t === 'item' ? itemGrade(q.k) : 0), copy = (b) => JSON.parse(JSON.stringify(b));
const pct = (v) => `${Math.round(v * 100)}%`;

// 카드 앞면: 장수 · 보물 · 꽝
function Front({ q }) {
  if (q.t === 'none') return <><img src="art:blank" alt="" className="ch-pic" width={104} height={82} /><b className="ch-no">꽝</b><small>마른 잎뿐…</small></>;
  const g = gradeCard(q); if (q.t === 'item') { const I = ITEMS[q.k]; return <><u className={`r${g}`}>{RANK[g]}</u><span className="ch-it">{I.icon}</span><b>{I.name}</b><small className="ch-ef">{itemText(q.k)}</small><small>알맞은 장수가 지님</small></>; }
  return <><u className={`r${g}`}>{RANK[g]}</u><img src={portraitURL(q.m, g > 2 ? '#ffcf5a' : g > 1 ? '#8fc0f5' : '#a8977a')} alt="" className={'ch-pic' + (q.m.name.length > 6 ? ' lo' : '')} width={88} height={88} /><b className={q.m.name.length > 6 ? 'lo' : ''}>{q.m.name}</b><small className="hl">{KINDS[kindOf(q.m)][0]}</small><span className="ch-st">{STATS.map((s) => <i key={s}>{lab[s][0]}<b>{q.m[s]}</b></i>)}</span><span className="ch-tr">{q.m.tr.slice(0, 2).map((t) => <Trait key={t[0]} t={[t[0], Math.min(2, t[1])]} />)}</span></>;
}

// ── 판이 끝난 뒤 여는 상자: 덜컹이며 번쩍 → 카드 석 장 → 하나씩 뒤집기 ──
export default function Chest({ band, setBand, onClose }) {
  const c = band.chest, [step, setStep] = useState(c?.cards ? 9 : 0), [lid, setLid] = useState(c?.cards ? CHEST_N : 0), [face, setFace] = useState(() => (c?.cards ? [2, 2, 2] : [0, 0, 0])); // step 0 닫힘 · 1~3 번쩍 · 4 터짐 · 5 카드가 나옴 · 9 다 보임
  const [luck] = useState(() => (c && !c.cards ? luckyChest(band) : '')); // 여는 순간 결과가 band에 적히므로, 닫혀 있을 때의 말을 붙들어 둠 (글로 결과가 새지 않게)
  const tm = useRef([]), at = useRef(null), now = useRef(band); now.current = band;
  const wait = (ms, f) => tm.current.push(setTimeout(f, ms)), stop = () => { tm.current.forEach(clearTimeout); tm.current = []; };
  useEffect(() => stop, []);
  // 화면이 작으면 통째로 줄이고, 가로로 눕히면 상자와 카드를 나란히
  const [, turn] = useState(0); useEffect(() => { const f = () => turn((v) => v + 1); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  const W = window.innerWidth, H = window.innerHeight, wide = W > H && H < 620, fit = Math.round(Math.min(1, wide ? Math.min((W - 24) / 662, (H - 28) / 348) : Math.min((W - 8) / 372, (H - 24) / 684)) * 1000) / 1000;
  if (!c) return null;
  const best = c.cards ? Math.max(1, ...c.cards.map(gradeCard)) : 1, done = face.every((f) => f === 2), none = done && blanks(c) === 3;
  const burst = () => { stop(); setStep(4); sfx('burst'); for (let i = 1; i <= CHEST_N; i++) wait(i * 42, () => setLid(i)); wait(380, () => { setStep(5); sfx('flip'); }); wait(1000, () => setStep(9)); };
  const open = () => {
    if (step || c.cards) { if (step > 0 && step < 4) burst(); return; } // 덜컹이는 동안 누르면 바로 열림
    const b = copy(band); openChest(b, Math.random); saveBand(b); setBand(b); // 누르는 순간 정해지고 바로 적어 둠 (끄고 다시 켜도 그대로)
    if (view.reduce) { burst(); return; }
    setStep(1); sfx('rattle'); wait(600, () => { setStep(2); sfx('rattle'); }); wait(1200, () => { setStep(3); sfx('rattle'); }); wait(1480, () => sfx('rattle')); wait(1900, burst);
  };
  const flip = (i) => { if (step < 9 || face[i]) return; const g = gradeCard(now.current.chest.cards[i]); setFace((f) => f.map((v, k) => (k === i ? 1 : v))); sfx('flip'); wait(130, () => { setFace((f) => f.map((v, k) => (k === i ? 2 : v))); sfx(g > 1 ? 'card' : g ? 'shine' : 'dud'); }); };
  const all = () => [0, 1, 2].filter((i) => !face[i]).forEach((i, k) => wait(k * 420, () => flip(i)));
  const again = () => { const b = copy(band); if (!redraw(b, Math.random)) return; saveBand(b); setBand(b); setFace(b.chest.cards.map((q) => (q.re ? 0 : 2))); sfx('burst'); };
  const take = () => { const b = copy(band); closeChest(b); saveBand(b); setBand(b); sfx('ok'); onClose(b); };
  const got = done ? c.cards.filter((q) => q.t !== 'none') : [], rest = got.filter((q) => q.t === 'man' && !q.out), pn = 1 - c.p[0] - c.p[1];
  return createPortal(
    <div className={`modal-bg ch-bg s${step}`} role="dialog" aria-modal="true" aria-label="보물 상자" ref={at} onClick={() => step > 0 && step < 4 && burst()}>
      <div className={'ch-fit' + (wide ? ' wide' : '')} style={fit < 1 ? { transform: `scale(${fit})` } : undefined}>
      <div className="ch-top"><h2>보물 상자</h2><span>{step < 4 ? `${c.at || `난세 ${c.lv}단계`}에서 만난 사람 ${c.men.length}명${c.items.length ? ` · 보물 ${c.items.length}개` : ''}` : done ? (got.length ? '얻은 것은 장수단에 담았어요' : '이번에는 허탕이에요') : '카드를 눌러 뒤집으세요'}</span></div>
      <div className="ch-mid">{step < 4 && <div className="ch-who">{c.men.map((m) => { const g = gradeOf(m); return <span key={m.name} className={`r${g}`}><img src={portraitURL(m, g > 2 ? '#ffcf5a' : g > 1 ? '#8fc0f5' : '#a8977a')} alt="" width={50} height={50} /><small>{m.name}</small></span>; })}{c.items.slice(0, Math.max(0, 6 - c.men.length)).map((x) => <span key={x.k} className={`r${itemGrade(x.k)}`}><i>{ITEMS[x.k].icon}</i><small>{ITEMS[x.k].name}</small></span>)}</div>}{step >= 5 && <div className="ch-cards">{c.cards.map((q, i) => { const g = gradeCard(q), f = face[i]; return (
        <button key={i} className={`ch-card f${f}` + (f === 2 ? ` r${g}` : '') + (step < 9 ? ' in' : '')} style={step < 9 ? { animationDelay: `${i * 0.11}s` } : undefined} onClick={(e) => { e.stopPropagation(); flip(i); }} aria-label={f === 2 ? undefined : `${i + 1}번째 카드 뒤집기`}>
          {f === 2 && g > 1 && <img src={`art:rays|${g}`} alt="" className="ch-halo" width={220} height={220} />}
          {f === 2 ? <span className="ch-front"><Front q={q} /></span> : <img src="art:back|0" alt="" className="ch-back" width={112} height={212} />}
        </button>); })}</div>}</div>
      <div className="ch-box" onClick={(e) => { e.stopPropagation(); open(); }}>
        {step > 0 && <img key={step < 4 ? step : 4} src={`art:rays|${step < 3 ? 1 : best}`} alt="" className={`ch-rays p${Math.min(4, step)}`} width={420} height={420} />}
        <img src={`art:chest|${lid}|${lid ? best : 0}`} alt="보물 상자" className={'ch-img' + (step > 0 && step < 4 ? ` sh${step}` : '')} key={`c${step < 4 ? step : 4}`} width={270} height={244} />
      </div>
      <div className="ch-low">{step < 4 ? <>
        <div className="ch-odds"><small>카드 한 장마다</small><span>장수 <b>{pct(c.p[0])}</b></span><span>보물 <b>{pct(c.p[1])}</b></span><span>꽝 <b>{pct(pn)}</b></span></div>
        <small className="ch-tip">{luck === 'dry' ? '지난번에 허탕을 쳐서, 이번에는 한 장이 꼭 나와요' : luck === 'first' ? '처음 여는 상자라, 한 장은 꽝이 아니에요' : '뛰어난 사람일수록 드물게 나와요'}</small>
        <div className="ch-btns"><button className="primary" disabled={step > 0} onClick={(e) => { e.stopPropagation(); open(); }}>상자 열기</button></div>
      </> : done ? <>
        <small className="ch-tip">{none ? '다음 상자에는 꽝이 아닌 카드가 꼭 있어요' : rest.length ? fixJosa(`${rest.map((q) => q.m.name).join('·')}은(는) 자리가 없어 쉬고 있어요 — 「꾸리기」에서 바꿀 수 있어요`) : got.some((q) => q.t === 'man') ? '다음 판부터 함께 싸워요' : got.length ? '다음 판부터 지니고 나가요' : ''}</small>
        <div className="ch-btns">{c.re > 0 && blanks(c) > 0 && <button onClick={again}>🎲 꽝만 다시 뽑기</button>}<button className="primary" onClick={take}>{got.length ? '받기 ▶' : '닫기 ▶'}</button></div>
      </> : <div className="ch-btns">{step >= 9 && <button onClick={all}>모두 뒤집기</button>}</div>}</div>
      </div>
      {step === 4 && <i className="ch-white" />}
    </div>, document.body);
}

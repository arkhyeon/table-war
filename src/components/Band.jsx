// 장수단 만들기(첫 실행) · 얼굴과 이름 고르기 · 장수단 화면들이 함께 쓰는 작은 조각. 편성·성장은 BandHall.jsx, 모집은 Recruit.jsx
import { useEffect, useRef, useState } from 'react';
import { createPortal, document } from '../gl/host.js';
import { view } from '../gl/css.js';
import { DIE_N } from '../gl/art.js';
import { POOLS } from '../game/generals.js';
import { portraitURL, stockOf, woman } from '../game/portrait.js';
import { tlabel } from '../game/hex14traits.js';
import { STATS, KINDS, START_MEN, BAND_STEPS, rollMan, kindOf, newName, newBand, addMan, restLeft, nextStep } from '../game/band.js';
import { saveBand } from '../storage.js';
import { sfx } from '../audio.js';
import { Val } from './Num.jsx';

const rnd = Math.random, any = (L) => L[Math.floor(rnd() * L.length)];

// ── 얼굴 목록: 게임에 나오는 장수들의 초상 (이름난 여성이 적어 이름 없는 여성 얼굴을 더함) ──
const GROUPS = [['all', '모두'], ['east', '동아시아'], ['euro', '서양'], ['mid', '중동·인도'], ['steppe', '초원'], ['south', '남쪽'], ['woman', '여성']];
const GOF = { east: 'east', viet: 'east', euro: 'euro', modern: 'euro', egypt: 'mid', sea: 'south', mideast: 'mid', india: 'mid', steppe: 'steppe', africa: 'south', americas: 'south' };
let faces = null;
function faceList() {
  if (faces) return faces; const seen = new Set(), L = [], put = (n, p, w, i, label) => { if (seen.has(n)) return; seen.add(n); const st = stockOf({ name: n, pool: p }); L.push({ n, p, w, i, st, fem: woman(n), g: woman(n) ? 'woman' : GOF[st], label }); };
  const keys = Object.keys(POOLS).sort((a, b) => b.startsWith('tk') - a.startsWith('tk')); for (const k of keys) for (const d of POOLS[k]) if (!/자매/.test(d.name)) put(d.name, d.pool || k, d.war, d.intel, d.name);
  ['china', 'korea', 'japan', 'tk_wu', 'german', 'frank', 'slavic', 'english', 'persia', 'arab', 'india', 'steppe', 'tibet', 'west_african', 'americas'].forEach((p, a) => { for (let i = 0; i < (a < 5 ? 3 : 2); i++) put(`여왕 ${p}${i}`, p, i % 2 ? 78 : 40, i % 2 ? 40 : 78, ''); });
  return (faces = L);
}
const pickFace = (not = []) => { const L = faceList().filter((f) => !not.includes(f.n)), W = L.filter((f) => f.g === 'woman'); const f = rnd() < 0.3 ? any(W) : any(L.filter((q) => q.g !== 'woman')); return { n: f.n, p: f.p, w: f.w, i: f.i }; };
const nameFor = (face, not) => newName(rnd, stockOf({ name: face.n, pool: face.p }), woman(face.n), not);

export const Sheet = ({ title, onClose, children, cls = '' }) => createPortal(
  <div className="modal-bg bd-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}><div className={'modal bd-sheet ' + cls}><div className="modal-head"><b>{title}</b><button className="icon" aria-label="닫기" onClick={onClose}>✕</button></div>{children}</div></div>, document.body);

// 얼굴 고르기: 갈래를 고르고 밀어서 봄. 누르면 바로 그 얼굴로
export function FacePick({ now, onPick, onClose, col = '#c8a45c' }) {
  const [g, setG] = useState('all'), L = faceList().filter((f) => g === 'all' || f.g === g);
  return (
    <Sheet title="얼굴 변경" cls="bd-faces" onClose={onClose}>
      <div className="bd-chips">{GROUPS.map(([k, n]) => <button key={k} className={'sm' + (g === k ? ' primary' : '')} onClick={() => setG(k)}>{n}</button>)}</div>
      <button className="bd-rand" onClick={() => onPick(any(L))}>🎲 무작위 선택</button>
      <div className="bd-grid" key={g}>{L.map((f) => <button key={f.n} className={'bd-f' + (now?.n === f.n ? ' on' : '')} aria-label={f.label || '이름 없는 얼굴'} onClick={() => onPick(f)}><img src={portraitURL({ name: f.n, pool: f.p, war: f.w, intel: f.i }, col)} alt="" width={62} height={62} /><small>{f.label || '무명'}</small></button>)}</div>
    </Sheet>);
}
// 이름 짓기
export function NamePick({ man, not, onSave, onClose }) {
  const [t, setT] = useState(man.name), s = t.trim().slice(0, 8), dup = not.includes(s);
  return (
    <Sheet title="이름 변경" cls="bd-name" onClose={onClose}>
      <input autoFocus data-all="" value={t} maxLength={8} aria-label="이름" onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && s && !dup) onSave(s); }} />
      <small className="muted">{dup ? '장수단에 같은 이름이 있습니다' : '최대 여덟 글자'}</small>
      <div className="bd-btns"><button onClick={() => setT(nameFor(man.face, [...not, t]))}>🎲 무작위</button><button className="primary" disabled={!s || dup} onClick={() => onSave(s)}>확인</button></div>
    </Sheet>);
}

export const Trait = ({ t }) => <span className={`trait t${t[1]}`}>{tlabel(t)}</span>;
export const lab = { war: '무력', lead: '통솔', intel: '지력', pol: '정치' };
const stop = (i, j) => 520 + i * 210 + j * 130, END = (n) => stop(n - 1, 3) + 300; // 주사위가 멈추는 때

// ── 장수단 만들기: 나와 동료 둘. 얼굴·이름을 정한 뒤 주사위는 단 한 번. 굴리는 순간 결과가 저장됨 (끄고 다시 켜도 그대로) ──
export function BandMake({ onDone, onClose, back = '← 처음으로', done = '결성 완료 ▶' }) {
  const [men, setMen] = useState(() => { const L = []; for (let i = 0; i < START_MEN; i++) { const face = pickFace(L.map((m) => m.face.n)); L.push({ me: i === 0 || undefined, face, name: nameFor(face, L.map((m) => m.name)) }); } return L; });
  const [made, setMade] = useState(null), [t, setT] = useState(0), [pick, setPick] = useState(null), raf = useRef(0); // made: 다 굴린 장수단 · t: 굴린 지 얼마나 됐나
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const roll = () => {
    if (made) return; let R; for (let n = 0; n < 60; n++) { R = men.map((m, i) => rollMan(rnd, i === 0)); if (new Set(R.map(kindOf)).size === START_MEN) break; } // 셋은 저마다 다른 재주로
    const L = men.map((m, i) => ({ ...R[i], ...m, named: undefined })), b = newBand(); for (const { dice, star, named, ...m } of L) addMan(b, m); saveBand(b);
    setMen(L); setMade(b); sfx('dice'); if (view.reduce) { setT(1e6); return; }
    const t0 = performance.now(), go = () => { const d = performance.now() - t0; setT(d); if (d < END(START_MEN)) raf.current = requestAnimationFrame(go); else { setT(1e6); sfx(L.some((m) => m.star) ? 'shine' : 'ok'); } }; raf.current = requestAnimationFrame(go);
  };
  const edit = (i, o) => setMen((L) => L.map((m, k) => (k === i ? { ...m, ...o } : m))), over = t >= 1e6;
  return (
    <div className="rogue-setup bd-make">
      <div className="row setup-top"><h2>장수단 결성</h2>{onClose && !made && <button onClick={onClose}>{back}</button>}</div>
      <p className="bd-say">{over ? '운명이 정해졌습니다. 모든 모드에서 이들이 함께합니다.' : '얼굴과 이름을 정하고 주사위를 굴리세요. 기회는 단 한 번입니다.'}</p>
      {men.map((m, i) => {
        const done = !!made && t > stop(i, 3) + 120;
        return (
          <div key={i} className={'bd-card' + (done && m.star ? ' star' : '')}>
            <button className="bd-face" disabled={!!made} onClick={() => setPick({ i, k: 'face' })} aria-label="얼굴 변경"><img src={portraitURL(m, i ? '#c8a45c' : '#ffcf5a')} alt="" width={94} height={94} />{!made && <small>얼굴 변경</small>}</button>
            <div className="bd-in">
              <div className="bd-top"><button disabled={!!made} className={'bd-nm' + (m.name.length + (m.me ? 1 : 0) > 5 ? ' long' : '')} onClick={() => setPick({ i, k: 'name' })}><b>{m.me ? '♛ ' : ''}{m.name}</b>{!made && <i>✏️</i>}</button></div>
              <div className="bd-line">{done ? <><b className="hl">{KINDS[kindOf(m)][0]}</b><Trait t={m.tr[0]} />{m.star && <em>✨ 타고난 재능</em>}</> : <span className="muted">{m.me ? '군주' : '동료'}</span>}</div>
              <div className="bd-dice">{STATS.map((s, j) => {
                if (!made) return <span key={s} className="idle"><i>?</i><small>{lab[s]}</small></span>;
                const e = stop(i, j), p = Math.min(1, t / e), q = 1 - (1 - p) ** 2, f = Math.round((1 - q) * DIE_N), y = p < 1 ? -Math.abs(Math.sin(p * 9.4)) * (1 - p) * 16 : 0;
                return <span key={s} className={(m.dice[j] === 6 && p >= 1 ? 'six' : '') + (p >= 1 ? ' pop' : '')}><img src={`art:die|${m.dice[j]}|${f}|${(i + j) % 4}|${m.star && p >= 1 ? 1 : ''}`} alt={p < 1 ? '구르는 주사위' : `주사위 ${m.dice[j]}`} width={46} height={46} style={y ? { transform: `translateY(${y.toFixed(1)}px)` } : undefined} /><small>{lab[s]}</small>{p < 1 ? <b>··</b> : <Val v={m[s]} />}</span>;
              })}</div>
            </div>
          </div>);
      })}
      <div className="bd-btns bd-foot">{made ? <button className="primary" disabled={!over} onClick={() => { sfx('join'); onDone(made); }}>{over ? done : '주사위가 구르는 중…'}</button> : <button className="primary bd-roll" onClick={roll}>🎲 운명의 주사위 <small>단 한 번</small></button>}</div>
      <small className="muted bd-hint">{over ? '새 장수는 「모집」이나 게임 종료 후 보물 상자에서 얻습니다. 이름과 얼굴은 언제든 변경할 수 있습니다.' : '능력치 총합은 세 장수가 비슷하며, 주사위는 각자의 재능을 결정합니다.'}</small>
      <small className="muted bd-hint val-key">능력치 <b className="v2">70+</b><b className="v3">80+</b><b className="v4">90+</b></small>
      {pick?.k === 'face' && <FacePick now={men[pick.i].face} onClose={() => setPick(null)} onPick={(f) => { const face = { n: f.n, p: f.p, w: f.w, i: f.i }, m = men[pick.i]; edit(pick.i, { face, ...(m.named ? {} : { name: nameFor(face, men.filter((q) => q !== m).map((q) => q.name)) }) }); setPick(null); }} />}
      {pick?.k === 'name' && <NamePick man={men[pick.i]} not={men.filter((_, k) => k !== pick.i).map((q) => q.name)} onClose={() => setPick(null)} onSave={(name) => { edit(pick.i, { name, named: true }); setPick(null); }} />}
    </div>);
}

// 쉬는 사람이 있으면 1초마다 다시 그림. 남은 시간은 4:07 꼴로
export function useRest(band) { const [, tick] = useState(0), on = band?.men.some((m) => restLeft(m) > 0); useEffect(() => { if (!on) return; const id = setInterval(() => tick((v) => v + 1), 1000); return () => clearInterval(id); }, [on]); return on; }
export const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// 다음 레벨까지 얼마나 왔나
export const Grow = ({ m }) => { const to = nextStep(m), lo = m.lv ? BAND_STEPS[m.lv - 1] : 0; return <span className="bd-grow" aria-label="다음 레벨까지"><i style={{ width: `${to ? Math.max(3, Math.min(100, (((m.merit || 0) - lo) / (to - lo)) * 100)) : 100}%` }} /></span>; };

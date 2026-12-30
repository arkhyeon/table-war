import { useEffect, useRef, useState } from 'react';
import { createPortal, document } from '../gl/host.js';
import { view } from '../gl/css.js';
import { DIE_N } from '../gl/art.js';
import { POOLS } from '../game/generals.js';
import { portraitURL, stockOf, woman } from '../game/portrait.js';
import { tlabel, tdesc } from '../game/hex14traits.js';
import { ITEMS } from '../game/itemdata.js';
import { itemText } from '../game/hex14items.js';
import { fixJosa } from '../game/josa.js';
import { STATS, KINDS, START_MEN, BAND_OUT, BAND_STEPS, rollMan, kindOf, newName, newBand, addMan, nextStep, menOf, outMen, toggleOut, letGo, restLeft, healNow } from '../game/band.js';
import { saveBand } from '../storage.js';
import { fmtTroops } from '../game/format.js';
import { uiConfirm } from '../dialog.js';
import { sfx } from '../audio.js';
import { Val } from './Num.jsx';
import { JadePill, JadeSheet, HealAll, Pay } from './Jade.jsx';
import { healCost } from '../game/jade.js';
import { hello } from '../purse.js';
import { toast } from '../toast.js';

const rnd = Math.random, any = (L) => L[Math.floor(rnd() * L.length)];

// ── 얼굴 목록: 게임에 나오는 장수들의 초상 (이름난 여성이 적어 이름 없는 여성 얼굴을 더함) ──
const GROUPS = [['all', '모두'], ['east', '동아시아'], ['euro', '서양'], ['mid', '중동·인도'], ['steppe', '초원'], ['south', '남쪽'], ['woman', '여성']];
const GOF = { east: 'east', euro: 'euro', mideast: 'mid', india: 'mid', steppe: 'steppe', africa: 'south', americas: 'south' };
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
    <Sheet title="얼굴 고르기" cls="bd-faces" onClose={onClose}>
      <div className="bd-chips">{GROUPS.map(([k, n]) => <button key={k} className={'sm' + (g === k ? ' primary' : '')} onClick={() => setG(k)}>{n}</button>)}</div>
      <button className="bd-rand" onClick={() => onPick(any(L))}>🎲 {g === 'all' ? '' : `${GROUPS.find(([k]) => k === g)[1]}에서 `}무작위로</button>
      <div className="bd-grid" key={g}>{L.map((f) => <button key={f.n} className={'bd-f' + (now?.n === f.n ? ' on' : '')} aria-label={f.label || '이름 없는 얼굴'} onClick={() => onPick(f)}><img src={portraitURL({ name: f.n, pool: f.p, war: f.w, intel: f.i }, col)} alt="" width={62} height={62} /><small>{f.label || '무명'}</small></button>)}</div>
    </Sheet>);
}
// 이름 짓기
export function NamePick({ man, not, onSave, onClose }) {
  const [t, setT] = useState(man.name), s = t.trim().slice(0, 8), dup = not.includes(s);
  return (
    <Sheet title="이름 짓기" cls="bd-name" onClose={onClose}>
      <input autoFocus data-all="" value={t} maxLength={8} aria-label="이름" onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && s && !dup) onSave(s); }} />
      <small className="muted">{dup ? '장수단에 같은 이름이 있어요' : '여덟 글자까지. 싸움터와 기록에 이 이름으로 나와요'}</small>
      <div className="bd-btns"><button onClick={() => setT(nameFor(man.face, [...not, t]))}>🎲 다른 이름</button><button className="primary" disabled={!s || dup} onClick={() => onSave(s)}>이 이름으로</button></div>
    </Sheet>);
}

const Trait = ({ t }) => <span className={`trait t${t[1]}`}>{tlabel(t)}</span>;
const lab = { war: '무력', lead: '통솔', intel: '지력', pol: '정치' };
const stop = (i, j) => 460 + i * 170 + j * 120, END = (n) => stop(n - 1, 3) + 260; // 주사위가 멈추는 때

// ── 만들기: 나와 동료 둘. 얼굴·이름을 고르고 능력치는 주사위로 ──
export function BandMake({ top, onDone, onClose, back = '← 처음으로', done = '이 셋으로 시작 ▶' }) {
  const fresh = (i, old, not = []) => { const face = old?.face || pickFace(not.map((m) => m.face.n)); return { ...rollMan(rnd, i === 0), me: i === 0 || undefined, face, name: old?.name || nameFor(face, not.map((m) => m.name)), named: old?.named }; };
  const [men, setMen] = useState(() => { let L; for (let n = 0; n < 40; n++) { L = []; for (let i = 0; i < START_MEN; i++) L.push(fresh(i, null, L)); if (new Set(L.map(kindOf)).size === START_MEN) break; } return L; }); // 첫 셋은 저마다 다른 재주로
  const [run, setRun] = useState(null), [t, setT] = useState(1e6), [pick, setPick] = useState(null), raf = useRef(0), heard = useRef(0); // run: 굴리는 사람들 · t: 굴린 지 얼마나 됐나
  const roll = (who, keep) => { // keep: 이미 정해진 눈을 굴려 보이기만
    if (!keep) setMen((L) => L.map((m, i) => (who.includes(i) ? fresh(i, m) : m))); setRun(who); setT(0); sfx('dice'); heard.current = 0; cancelAnimationFrame(raf.current); if (view.reduce) { setT(1e6); return; }
    const t0 = performance.now(), go = () => { const d = performance.now() - t0; setT(d); if (d < END(who.length)) raf.current = requestAnimationFrame(go); else setT(1e6); }; raf.current = requestAnimationFrame(go);
  };
  useEffect(() => { const q = setTimeout(() => roll([0, 1, 2], true), 260); return () => { clearTimeout(q); cancelAnimationFrame(raf.current); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const busy = t < 1e6, stars = run && !busy && run.some((i) => men[i].star);
  useEffect(() => { if (busy || !run) return; if (stars) sfx('shine'); else sfx('ok'); }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps
  const edit = (i, o) => setMen((L) => L.map((m, k) => (k === i ? { ...m, ...o } : m)));
  const go = () => { const b = newBand(); for (const { dice, star, named, ...m } of men) addMan(b, m); saveBand(b); sfx('join'); onDone(b); };
  return (
    <div className="rogue-setup bd-make">
      <div className="row setup-top"><h2>내 장수단</h2><button onClick={onClose}>{back}</button></div>
      {top}
      <p className="bd-say">어느 나라를 고르든 이 셋이 함께 갑니다. 판이 끝나도 자란 만큼 그대로 남아요.</p>
      {men.map((m, i) => {
        const at = busy && run?.includes(i) ? run.indexOf(i) : -1, on = at >= 0, k = kindOf(m), done = !on || t > stop(at, 3) + 120;
        return (
          <div key={i} className={'bd-card' + (done && m.star ? ' star' : '')}>
            <button className="bd-face" onClick={() => setPick({ i, k: 'face' })} aria-label="얼굴 고르기"><img src={portraitURL(m, i ? '#c8a45c' : '#ffcf5a')} alt="" width={94} height={94} /><small>얼굴 고르기</small></button>
            <div className="bd-in">
              <div className="bd-top"><button className={'bd-nm' + (m.name.length + (m.me ? 1 : 0) > 5 ? ' long' : '')} onClick={() => setPick({ i, k: 'name' })}><b>{m.me ? '♛ ' : ''}{m.name}</b><i>✏️</i></button><button className="sm" disabled={busy} onClick={() => roll([i])}>🎲 다시</button></div>
              <div className="bd-line">{done ? <><b className="hl">{KINDS[k][0]}</b><Trait t={m.tr[0]} />{m.star && <em>✨ 타고난 재능</em>}</> : <span className="muted">{m.me ? '나 — 군주' : `동료 ${i}`}</span>}</div>
              <div className="bd-dice">{STATS.map((s, j) => {
                const e = on ? stop(at, j) : 0, p = on ? Math.min(1, t / e) : 1, q = 1 - (1 - p) ** 2, f = Math.round((1 - q) * DIE_N), y = p < 1 ? -Math.abs(Math.sin(p * 9.4)) * (1 - p) * 16 : 0;
                return <span key={s} className={(m.dice[j] === 6 && p >= 1 ? 'six' : '') + (on && p >= 1 ? ' pop' : '')}><img src={`art:die|${m.dice[j]}|${f}|${(i + j) % 4}|${m.star ? 1 : ''}`} alt={`주사위 ${m.dice[j]}`} width={46} height={46} style={y ? { transform: `translateY(${y.toFixed(1)}px)` } : undefined} /><small>{lab[s]}</small>{p < 1 ? <b>··</b> : <Val v={m[s]} />}</span>;
              })}</div>
            </div>
          </div>);
      })}
      <div className="bd-btns bd-foot"><button disabled={busy} onClick={() => roll([0, 1, 2])}>🎲 셋 다 굴리기</button><button className="primary" disabled={busy} onClick={go}>{done}</button></div>
      <small className="muted bd-hint">주사위는 몇 번이든 굴려도 돼요. 눈의 합은 거의 같으니, 어디가 뛰어난 사람을 데려갈지 고르는 거예요. 셋이 저마다 다르면 서로 모자란 데를 채워 줍니다.</small>
      <small className="muted bd-hint val-key">숫자 빛깔 <b className="v2">70부터</b><b className="v3">80부터</b><b className="v4">90부터</b></small>
      {pick?.k === 'face' && <FacePick now={men[pick.i].face} onClose={() => setPick(null)} onPick={(f) => { const face = { n: f.n, p: f.p, w: f.w, i: f.i }, m = men[pick.i]; edit(pick.i, { face, ...(m.named ? {} : { name: nameFor(face, men.filter((q) => q !== m).map((q) => q.name)) }) }); setPick(null); }} />}
      {pick?.k === 'name' && <NamePick man={men[pick.i]} not={men.filter((_, k) => k !== pick.i).map((q) => q.name)} onClose={() => setPick(null)} onSave={(name) => { edit(pick.i, { name, named: true }); setPick(null); }} />}
    </div>);
}

// 다음 단계까지 얼마나 왔나
const Grow = ({ m }) => { const to = nextStep(m), lo = m.lv ? BAND_STEPS[m.lv - 1] : 0; return <span className="bd-grow" aria-label="자란 정도"><i style={{ width: `${to ? Math.max(3, Math.min(100, (((m.merit || 0) - lo) / (to - lo)) * 100)) : 100}%` }} /></span>; };
const best = (m) => STATS.reduce((a, k) => (m[k] > m[a] ? k : a), 'war');

// 쉬는 사람이 있으면 1초마다 다시 그림. 남은 시간은 4:07 꼴로
export function useRest(band) { const [, tick] = useState(0), on = band?.men.some((m) => restLeft(m) > 0); useEffect(() => { if (!on) return; const id = setInterval(() => tick((v) => v + 1), 1000); return () => clearInterval(id); }, [on]); return on; }
export const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ── 고르기 화면의 장수단 칸 ── slim: 새 게임 옵션 안에 넣을 때 (제목 없이)
export function BandPanel({ band, setBand, onReset, slim = false }) {
  const [open, setOpen] = useState(false), [jade, setJade] = useState(false), L = outMen(band), hurt = band.men.filter((m) => restLeft(m) > 0), rest = band.men.length - L.length - hurt.length; useRest(band);
  useEffect(() => { const n = hello(); if (n) toast(`💠 옥 ${n}개를 받았어요 — 지금까지 깬 단계와 업적만큼. 옥 단추를 눌러 쓸 수 있어요`, 7000); }, []); // 옥이 처음 생긴 날 한 번
  return (
    <>
      <div className="row bd-head">{!slim && <h4>내 장수단</h4>}<small className="muted">{slim ? `${L.length}명이 함께 감` : band.runs ? `${band.runs}판을 함께함` : '첫 싸움을 기다림'}</small><JadePill onClick={() => setJade(true)} /><button className="sm" onClick={() => setOpen(true)}>꾸리기{rest > 0 ? ` · 쉬는 ${rest}명` : ''}</button></div>
      <button className="bd-out" onClick={() => setOpen(true)} aria-label="장수단 자세히">
        {L.map((m) => <span key={m.k}><img src={portraitURL(m, m.me ? '#ffcf5a' : '#c8a45c')} alt="" width={64} height={64} /><b>{m.me ? '♛' : ''}{m.name}</b><small>{lab[best(m)]} <Val v={m[best(m)]} /></small><Grow m={m} /></span>)}
        {hurt.map((m) => <span key={m.k} className="hurt"><img src={portraitURL(m, '#6d655a')} alt="" width={64} height={64} /><b>{m.me ? '♛' : ''}{m.name}</b><small>🩹 {mmss(restLeft(m))}</small></span>)}
      </button>
      {hurt.length > 0 && <div className="bd-heal"><small className="muted bd-hint">{L.length ? '크게 다친 사람은 다 나을 때까지 함께 가지 못해요.' : '모두 크게 다쳐 쉬고 있어요. 한 사람이라도 나으면 떠날 수 있어요.'}</small><HealAll band={band} setBand={setBand} /></div>}
      {band.items.length > 0 && <div className="bd-its">{band.items.map((k) => <span key={k} data-tip={`${ITEMS[k].name} — ${itemText(k)}`}>{ITEMS[k].icon}<small>{ITEMS[k].name}</small></span>)}</div>}
      {open && <BandSheet band={band} setBand={setBand} onClose={() => setOpen(false)} onReset={onReset} />}
      {jade && <JadeSheet band={band} setBand={setBand} onClose={() => setJade(false)} />}
    </>);
}

// 장수단 꾸리기: 누가 갈지, 이름·얼굴 바꾸기, 떠나보내기
export function BandSheet({ band, setBand, onClose, onReset }) {
  useRest(band);
  const [sel, setSel] = useState(null), [pick, setPick] = useState(null), out = outMen(band), full = out.length >= BAND_OUT;
  const act = (f) => { const b = JSON.parse(JSON.stringify(band)); if (f(b) === false) { sfx('no'); return; } saveBand(b); setBand(b); };
  const L = [...band.men].sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0) || out.some((m) => m.k === b.k) - out.some((m) => m.k === a.k));
  const bye = async (m) => { if (await uiConfirm(fixJosa(`${m.name}을(를) 떠나보낼까요? 돌아오지 않습니다.`), { ok: '떠나보내기' })) { act((b) => letGo(b, m.k)); setSel(null); } };
  const again = async () => { if (await uiConfirm('장수단을 모두 흩어 버리고 처음부터 새로 만들까요?\n지금까지 키운 장수와 보물이 모두 사라집니다.', { ok: '새로 만들기' })) { onClose(); onReset(); } };
  return (
    <Sheet title={`내 장수단 · ${out.length}/${BAND_OUT}명 출전`} cls="bd-list" onClose={onClose}>
      {L.map((m) => {
        const on = out.some((q) => q.k === m.k), to = nextStep(m), op = sel === m.k, ill = restLeft(m);
        return (
          <div key={m.k} className={'bd-man' + (on ? ' on' : '')}>
            <button className="bd-mrow" onClick={() => setSel(op ? null : m.k)}>
              <img src={portraitURL(m, on ? '#ffcf5a' : '#7d7466')} alt="" width={58} height={58} />
              <span className="bd-mt"><span><b>{m.me ? '♛ ' : ''}{m.name}</b><small className="hl">{KINDS[kindOf(m)][0]}</small>{m.lv > 0 && <small className="bd-lv">{m.lv}단</small>}</span>
                <span className="bd-st">{STATS.map((s) => <i key={s}>{lab[s][0]}<Val v={m[s]} /></i>)}</span>
                <span className="bd-tr">{m.tr.map((t) => <Trait key={t[0]} t={t} />)}</span><Grow m={m} /></span>
            </button>
            {ill > 0 ? <Pay kind="heal" cost={healCost(ill)} why="바로 낫기" cls="bd-go ill" label={`🩹 ${mmss(ill)}`} onPaid={() => { act((b) => { healNow(b, m.k); }); sfx('shine'); }} /> : m.me ? <span className="bd-go">항상<br />출전</span> : <button className={'bd-go' + (on ? ' primary' : '')} disabled={!on && full} onClick={() => act((b) => toggleOut(b, m.k))}>{on ? '출전' : full ? '자리\n없음' : '쉼'}</button>}
            {op && <div className="bd-more"><small>{to ? `공적 ${fmtTroops(m.merit || 0)} — ${fmtTroops(to)}이면 능력치가 오르고 특성을 익혀요` : `공적 ${fmtTroops(m.merit || 0)} — 끝까지 자랐어요`}{` · 사병 ${fmtTroops(menOf(m))}과 함께 옴`}{m.from ? ` · ${m.from}에서 만남` : ''}{m.runs ? ` · ${m.runs}판 (${m.wins || 0}승)` : ''}</small>{m.tr.map((t) => <small key={t[0]}><b>{tlabel(t)}</b> {tdesc(...t)}</small>)}
              <div className="bd-btns"><button className="sm" onClick={() => setPick({ k: 'name', m })}>✏️ 이름</button><button className="sm" onClick={() => setPick({ k: 'face', m })}>🙂 얼굴</button>{!m.me && <button className="sm" disabled={band.men.length <= START_MEN} onClick={() => bye(m)}>떠나보내기</button>}</div></div>}
          </div>);
      })}
      <small className="muted bd-hint">새 장수는 판이 끝날 때 여는 상자에서 나오거나, 옥으로 모셔 와요. 그 판에서 사로잡았거나 함께한 사람들이에요.{band.men.length > BAND_OUT ? ' 한 판에 여섯까지 갈 수 있어요.' : ''}</small>
      <button className="sm bd-reset" onClick={again}>처음부터 새로 만들기</button>
      {pick?.k === 'face' && <FacePick now={pick.m.face} onClose={() => setPick(null)} onPick={(f) => { act((b) => { b.men.find((q) => q.k === pick.m.k).face = { n: f.n, p: f.p, w: f.w, i: f.i }; }); setPick(null); }} />}
      {pick?.k === 'name' && <NamePick man={pick.m} not={band.men.filter((q) => q.k !== pick.m.k).map((q) => q.name)} onClose={() => setPick(null)} onSave={(name) => { act((b) => { b.men.find((q) => q.k === pick.m.k).name = name; }); setPick(null); }} />}
    </Sheet>);
}
export { Grow, Trait, lab };

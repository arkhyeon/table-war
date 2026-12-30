// ───────── 장수단 화면: 편성(여섯 칸과 대기 장수) · 모집 · 도감 · 꾸미기 ─────────
import { useEffect, useState } from 'react';
import { createPortal, document } from '../gl/host.js';
import { portraitURL } from '../game/portrait.js';
import { tlabel, tdesc } from '../game/hex14traits.js';
import { ITEMS } from '../game/itemdata.js';
import { itemText } from '../game/hex14items.js';
import { fixJosa } from '../game/josa.js';
import { fmtTroops } from '../game/format.js';
import { STATS, KINDS, BAND_OUT, BAND_STEPS, START_MEN, kindOf, nextStep, menOf, outMen, toggleOut, letGo, restLeft, healNow, starOf, starGain, starUp, worth, whoOf } from '../game/band.js';
import { SLOTS, ownTraits, traitCost, traitList, setTrait, raiseTrait, REGIONS, people, inBook } from '../game/recruit.js';
import { JADE, healCost } from '../game/jade.js';
import { saveBand } from '../storage.js';
import { earn, hello, freeDraw } from '../purse.js';
import { uiConfirm } from '../dialog.js';
import { toast } from '../toast.js';
import { sfx } from '../audio.js';
import { Val, tier, RIM, Stars } from './Num.jsx';
import { Sheet, FacePick, NamePick, Trait, lab, mmss, useRest } from './Band.jsx';
import { JadePill, JadeSheet, HealAll, Pay } from './Jade.jsx';
import { Recruit } from './Recruit.jsx';
import Deco from './Deco.jsx';

const topOf = (m) => STATS.reduce((a, k) => (m[k] > m[a] ? k : a), 'war'), rim = (m) => RIM[tier(m[topOf(m)])];
export const lvOf = (m) => (m.lv || 0) + 1;

const TABS = [['team', '편성'], ['draw', '모집'], ['book', '도감'], ['deco', '꾸미기']];
export default function BandHall({ band, setBand, onClose, tab: first = 'team' }) {
  const [tab, setTab] = useState(first), [sel, setSel] = useState(null), [jade, setJade] = useState(false), man = band.men.find((m) => m.k === sel); useRest(band);
  const act = (f) => { const b = JSON.parse(JSON.stringify(band)), r = f(b); if (r === false) { sfx('no'); return false; } saveBand(b); setBand(b); return r; };
  return createPortal(
    <div className="bh" role="dialog" aria-modal="true" aria-label="장수단">
      <div className="bh-top"><h2>장수단</h2><JadePill onClick={() => setJade(true)} /><button className="icon" aria-label="닫기" onClick={onClose}>✕</button></div>
      <div className="bh-tabs" role="tablist">{TABS.map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}</div>
      <div className="bh-body" key={tab}>
        {tab === 'team' && <Team band={band} setBand={setBand} act={act} onMan={setSel} goDraw={() => setTab('draw')} />}
        {tab === 'draw' && <Recruit band={band} act={act} onMan={setSel} />}
        {tab === 'book' && <Book band={band} onMan={setSel} />}
        {tab === 'deco' && <Deco />}
      </div>
      {man && <ManSheet band={band} m={man} act={act} onClose={() => setSel(null)} />}
      {jade && <JadeSheet band={band} setBand={setBand} onClose={() => setJade(false)} />}
    </div>, document.body);
}

// ── 편성 ── 여섯 칸 + 대기 장수
// 알아서 짜기: 네 능력마다 가장 뛰어난 사람을 하나씩 넣고, 남은 자리는 두루 뛰어난 순서로
export function autoTeam(b) {
  const L = b.men.filter((m) => !restLeft(m)), me = L.find((m) => m.me), S = new Set(me ? [me.k] : []), val = (m) => worth(m) + (m.lv || 0) * 3 + starOf(m) * 2;
  for (const s of STATS) { if (S.size >= BAND_OUT) break; const q = L.reduce((a, m) => (m[s] > (a?.[s] || 0) || (m[s] === a?.[s] && S.has(m.k)) ? m : a), null); if (q) S.add(q.k); }
  for (const m of [...L].sort((a, z) => val(z) - val(a))) { if (S.size >= BAND_OUT) break; S.add(m.k); }
  b.out = [...S]; return true;
}
function Team({ band, setBand, act, onMan, goDraw }) {
  const [put, setPut] = useState(false), L = outMen(band), on = new Set(L.map((m) => m.k)), rest = band.men.filter((m) => !on.has(m.k)).sort((a, z) => worth(z) - worth(a)), hurt = rest.some((m) => restLeft(m) > 0), free = rest.filter((m) => !restLeft(m));
  return (
    <>
      <div className="bh-line"><b>편성 {L.length}<small>/{BAND_OUT}</small></b><span className="muted">사병 {fmtTroops(L.reduce((a, m) => a + menOf(m), 0))}</span><button className="sm" onClick={() => { act(autoTeam); sfx('ok'); }}>자동 편성</button></div>
      <div className="bh-slots">
        {L.map((m) => { const t = topOf(m), g = tier(m[t]); return <button key={m.k} className={`bh-slot r${g}`} onClick={() => onMan(m.k)}><img src={portraitURL(m, rim(m))} alt="" width={88} height={88} /><em>Lv.{lvOf(m)}</em><b>{m.me ? '♛' : ''}{m.name}</b><Stars n={starOf(m)} /><small>{lab[t]} <Val v={m[t]} /></small></button>; })}
        {Array.from({ length: BAND_OUT - L.length }, (_, i) => <button key={`e${i}`} className="bh-slot none" onClick={() => (free.length ? setPut(true) : goDraw())}><i>＋</i><small>{free.length ? '출전 장수 선택' : '장수 모집'}</small></button>)}
      </div>
      <div className="bh-best">{STATS.map((s) => { const v = Math.max(0, ...L.map((m) => m[s])); return <span key={s}><small>{lab[s]}</small><Val v={v} /></span>; })}</div>
      {hurt && <div className="bd-heal"><small className="muted bd-hint">중상 장수는 회복할 때까지 출전할 수 없습니다.</small><HealAll band={band} setBand={setBand} /></div>}
      {band.items.length > 0 && <details className="bh-its"><summary><b>보물 {band.items.length}</b><span>{band.items.slice(0, 7).map((k) => ITEMS[k].icon).join(' ')}{band.items.length > 7 ? ' …' : ''}</span></summary><div className="bd-its">{band.items.map((k) => <span key={k} data-tip={`${ITEMS[k].name} — ${itemText(k)}`}>{ITEMS[k].icon}<small>{ITEMS[k].name}</small></span>)}</div></details>}
      <div className="bh-line"><b>대기 <small>{rest.length}명</small></b></div>
      {rest.length ? <div className="bh-bench">{rest.map((m) => <Mini key={m.k} m={m} onClick={() => onMan(m.k)} />)}</div> : <p className="muted bh-none">모집하거나 게임 종료 후 보물 상자에서 새 장수를 얻습니다.</p>}
      {put && <Choose title="출전 장수 선택" list={free} onClose={() => setPut(false)} onPick={(m) => { act((b) => toggleOut(b, m.k)); setPut(false); sfx('ok'); }} />}
    </>);
}
// 작은 초상: 얼굴 · 이름 · 가장 높은 능력
export function Mini({ m, onClick, tag }) { const t = topOf(m), ill = restLeft(m); return <button className={`bh-mini r${tier(m[t])}` + (ill ? ' ill' : '')} onClick={onClick}><img src={portraitURL(m, ill ? '#6d655a' : rim(m))} alt="" width={62} height={62} /><em>Lv.{lvOf(m)}</em><b>{m.me ? '♛' : ''}{m.name}</b>{ill ? <small className="hot">🩹 {mmss(ill)}</small> : tag || <small>{lab[t].slice(0, 2)} <Val v={m[t]} /></small>}{starOf(m) > 1 && <Stars n={starOf(m)} cls="s" />}</button>; }
const Choose = ({ title, list, onPick, onClose }) => <Sheet title={title} cls="bh-choose" onClose={onClose}><div className="bh-bench">{list.map((m) => <Mini key={m.k} m={m} onClick={() => onPick(m)} />)}</div></Sheet>;

// ── 장수 한 사람 ──
export function ManSheet({ band, m, act, onClose }) {
  const [pick, setPick] = useState(null), [swap, setSwap] = useState(false), out = outMen(band), on = out.some((q) => q.k === m.k), ill = restLeft(m), to = nextStep(m), lo = m.lv ? BAND_STEPS[m.lv - 1] : 0, st = starOf(m), gain = starGain(m), from = whoOf(m) !== m.name ? whoOf(m) : '';
  const team = () => { if (!on && out.length >= BAND_OUT) { setSwap(true); return; } if (act((b) => toggleOut(b, m.k)) !== false) sfx('ok'); };
  const bye = async () => { const n = JADE.bye * st; if (await uiConfirm(fixJosa(`${m.name}을(를) 방출하시겠습니까?\n장수단에서 사라지고, 옥 ${n}개를 받습니다.`), { ok: '방출' })) { if (act((b) => letGo(b, m.k)) === false) return; earn([['방출', n]]); onClose(); } };
  return (
    <Sheet title="장수 정보" cls="ms" onClose={onClose}>
      <div className="ms-head"><img src={portraitURL(m, rim(m))} alt="" width={112} height={112} />
        <div className="ms-id"><div className="ms-nm"><b>{m.me ? '♛ ' : ''}{m.name}</b><button className="sm" aria-label="이름 변경" onClick={() => setPick('name')}>✏️</button><button className="sm" aria-label="얼굴 변경" onClick={() => setPick('face')}>🙂</button></div>
          <span><b className="hl">{KINDS[kindOf(m)][0]}</b><Stars n={st} /></span>
          <span className="ms-lv"><b>Lv.{lvOf(m)}</b><i className="bd-grow"><i style={{ width: `${to ? Math.max(3, Math.min(100, (((m.merit || 0) - lo) / (to - lo)) * 100)) : 100}%` }} /></i></span>
          <small className="muted">{to ? `다음 레벨까지 공적 ${fmtTroops(to - (m.merit || 0))}` : '최고 레벨'}</small></div></div>
      <div className="ms-st">{STATS.map((s) => <span key={s}><small>{lab[s]}</small><i><em style={{ width: `${m[s]}%` }} className={`t${tier(m[s])}`} />{gain && gain[s] > 0 && <u style={{ left: `${m[s]}%`, width: `${gain[s]}%` }} />}</i><Val v={m[s]} /></span>)}</div>
      <div className="ms-up"><span><b>승급{gain ? <> <Stars n={st + 1} /></> : ''}</b><small>{gain ? `능력치 +${STATS.reduce((a, s) => a + gain[s], 0)} · 사병 +250` : '최대 등급'}</small></span>{gain && <Pay kind="star" cost={JADE.star[st]} why={`${m.name} 승급`} label="승급" ask={fixJosa(`${m.name}을(를) ★${st + 1}로 승급하시겠습니까?`)} onPaid={() => { act((b) => starUp(b.men.find((x) => x.k === m.k))); sfx('shine'); toast(fixJosa(`${m.name} ★${st + 1} 승급!`)); }} />}</div>
      {gain && !m.me && <small className="muted bd-hint">같은 장수를 다시 획득하면 무료로 승급합니다.</small>}
      <h4 className="ms-h">특성</h4>
      <div className="ms-tr">{Array.from({ length: SLOTS }, (_, i) => { const t = m.tr[i], own = t && ownTraits(m).includes(t[0]); return t ? <div key={i} className="ms-slot"><button className="ms-t" onClick={() => setPick({ slot: i })}><span><Trait t={t} />{own && <em>고유</em>}</span><small>{tdesc(...t)}</small></button>{t[1] < 3 ? <Pay kind="trait" cost={traitCost(m, t[0], t[1] + 1)} why={`${t[0]} 강화`} label="강화" ask={fixJosa(`「${tlabel(t)}」을(를) 「${tlabel([t[0], t[1] + 1])}」(으)로 강화하시겠습니까?\n${tdesc(t[0], t[1] + 1)}`)} onPaid={() => { act((b) => raiseTrait(b, m.k, i)); sfx('shine'); }} /> : <span className="ms-max">최고</span>}</div> : <button key={i} className="ms-slot none" onClick={() => setPick({ slot: i })}><i>＋</i>{i === m.tr.length ? '특성 습득' : '빈칸'}</button>; })}</div>
      <small className="muted bd-hint">레벨이 오르면 능력치가 상승하고 특성을 습득하거나 강화합니다. 특성을 누르면 교체할 수 있습니다.</small>
      <small className="muted ms-log">사병 {fmtTroops(menOf(m))}{m.runs ? ` · ${m.runs}전 ${m.wins || 0}승` : ''}{m.from ? ` · ${m.from === '모집' ? '모집으로 합류' : `${m.from}에서 합류`}` : ''}{from ? ` · 본명 ${from}` : ''}</small>
      <div className="bd-btns ms-foot">{ill > 0 ? <Pay kind="heal" cost={healCost(ill)} why="즉시 치료" label={`🩹 ${mmss(ill)} 치료`} onPaid={() => { act((b) => { healNow(b, m.k); }); sfx('shine'); }} /> : m.me ? <span className="ms-me">♛ 군주는 항상 출전</span> : <button className={on ? '' : 'primary'} onClick={team}>{on ? '대기로 변경' : '출전'}</button>}{!m.me && <button disabled={band.men.length <= START_MEN} onClick={bye}>방출</button>}</div>
      {swap && <Choose title={fixJosa(`${m.name}와(과) 교대할 장수`)} list={out.filter((q) => !q.me)} onClose={() => setSwap(false)} onPick={(q) => { act((b) => { toggleOut(b, q.k); return toggleOut(b, m.k); }); setSwap(false); sfx('ok'); }} />}
      {pick === 'face' && <FacePick now={m.face} onClose={() => setPick(null)} onPick={(f) => { act((b) => { b.men.find((q) => q.k === m.k).face = { n: f.n, p: f.p, w: f.w, i: f.i }; }); setPick(null); }} />}
      {pick === 'name' && <NamePick man={m} not={band.men.filter((q) => q.k !== m.k).map((q) => q.name)} onClose={() => setPick(null)} onSave={(name) => { act((b) => { const q = b.men.find((x) => x.k === m.k); if (q.from) q.who = whoOf(q); q.name = name; }); setPick(null); }} />}
      {pick?.slot !== undefined && <TraitPick m={m} slot={pick.slot} onClose={() => setPick(null)} onBuy={(id) => { act((b) => setTrait(b, m.k, pick.slot, id)); setPick(null); sfx('shine'); toast(fixJosa(`${m.name}이(가) 「${id}Ⅰ」을(를) 익혔습니다`)); }} />}
    </Sheet>);
}
// 특성 고르기: 고유(반값) → 잘 어울리는 순서. 고른 뒤 아래 단추로 익힘
function TraitPick({ m, slot, onClose, onBuy }) {
  const [id, setId] = useState(null), [L] = useState(() => traitList(m)), old = m.tr[slot], good = new Set(L.filter((q) => !q.own).slice(0, 3).map((q) => q.t)); // good: 가장 잘 어울리는 셋
  return (
    <Sheet title={old ? `「${tlabel(old)}」 교체` : '특성 습득'} cls="tp" onClose={onClose}>
      <div className="tp-list">{L.map(({ t, own }) => <button key={t} className={'tp-row' + (id === t ? ' sel' : '')} aria-pressed={id === t} onClick={() => setId(t)}><span><b>{t}</b>{own ? <em>고유 · 반값</em> : good.has(t) ? <em className="fit">추천</em> : null}<small>{tdesc(t, 1)}</small></span><b className="tp-c">💠 {traitCost(m, t, 1)}</b></button>)}</div>
      <div className="bd-btns"><button onClick={onClose}>취소</button>{id ? <Pay kind="trait" cost={traitCost(m, id, 1)} why={`${id} 습득`} label={old ? '교체' : '습득'} cls="tp-go" ask={old ? fixJosa(`「${tlabel(old)}」을(를) 잊고 「${id}Ⅰ」을(를) 습득하시겠습니까?`) : undefined} onPaid={() => onBuy(id)} /> : <button className="primary" disabled>특성 선택</button>}</div>
    </Sheet>);
}

// ── 도감 ── 갈래마다 얻어 본 장수는 얼굴이, 아직 못 얻은 장수는 그림자가
function Book({ band, onMan }) {
  const [reg, setReg] = useState('tk'), has = inBook(band), L = people().filter((p) => p.reg === reg).sort((a, z) => has.has(z.name) - has.has(a.name) || z.top - a.top), got = L.filter((p) => has.has(p.name)).length, left = 10 - (has.size % 10);
  return (
    <>
      <div className="bh-line"><b>{has.size}<small>/{people().length}명</small></b><span className="muted">{left}명 추가 수집 시 💠 {JADE.book}</span></div>
      <div className="bh-regs">{REGIONS.map(([k, n]) => <button key={k} className={reg === k ? 'on' : ''} onClick={() => setReg(k)}>{n}</button>)}</div>
      <div className="bh-line sub"><small className="muted">{REGIONS.find(([k]) => k === reg)[1]} {got}/{L.length}</small></div>
      <div className="bh-book" key={reg}>{L.map((p) => { const own = has.has(p.name), m = own && band.men.find((q) => whoOf(q) === p.name); return <button key={p.name} className={'bk' + (own ? ' got' : '')} disabled={!m} onClick={() => m && onMan(m.k)}><img src={own ? portraitURL(p.man, RIM[tier(p.top)]) : `art:shade|${tier(p.top)}`} alt="" width={58} height={58} /><small>{p.name}</small>{m && <Stars n={starOf(m)} cls="s" />}</button>; })}</div>
    </>);
}

// ── 모드 고르기 화면에 놓는 장수단 칸 ── 누르면 장수단 화면이 열림
export function BandPanel({ band, setBand, slim = false }) {
  const [open, setOpen] = useState(''), [jade, setJade] = useState(false), L = outMen(band), hurt = band.men.filter((m) => restLeft(m) > 0); useRest(band);
  useHello();
  return (
    <>
      <div className="row bd-head">{!slim && <h4>내 장수단</h4>}<small className="muted">편성 {L.length}/{BAND_OUT}</small><JadePill onClick={() => setJade(true)} /><button className="sm" onClick={() => setOpen('team')}>편성</button></div>
      <button className="bd-out" onClick={() => setOpen('team')} aria-label="장수단 열기">
        {L.map((m) => <span key={m.k}><img src={portraitURL(m, rim(m))} alt="" width={64} height={64} /><b>{m.me ? '♛' : ''}{m.name}</b><small>{lab[topOf(m)]} <Val v={m[topOf(m)]} /></small><Stars n={starOf(m)} cls="s" /></span>)}
        {hurt.map((m) => <span key={m.k} className="hurt"><img src={portraitURL(m, '#6d655a')} alt="" width={64} height={64} /><b>{m.me ? '♛' : ''}{m.name}</b><small>🩹 {mmss(restLeft(m))}</small></span>)}
      </button>
      {hurt.length > 0 && <div className="bd-heal"><small className="muted bd-hint">{L.length ? '중상 장수는 회복할 때까지 출전할 수 없습니다.' : '모든 장수가 중상입니다. 한 명이라도 회복하면 출전할 수 있습니다.'}</small><HealAll band={band} setBand={setBand} /></div>}
      {open && <BandHall band={band} setBand={setBand} tab={open} onClose={() => setOpen('')} />}
      {jade && <JadeSheet band={band} setBand={setBand} onClose={() => setJade(false)} />}
    </>);
}
export function useHello() { useEffect(() => { const n = hello(); if (n) toast(`💠 옥 ${n}개를 받았습니다 — 장수단에서 장수를 모집하세요`, 6000); }, []); } // 옥이 처음 생긴 날 한 번
// 첫 화면의 큰 단추: 여섯 장수의 얼굴 · 할 일(무료 모집·안 연 상자)
export function BandButton({ band, onOpen }) {
  const L = outMen(band), free = freeDraw(); useRest(band);
  return <button className="home-btn home-band" onClick={() => onOpen(free ? 'draw' : 'team')}><span className="hb-top"><b>내 장수단</b><small>편성 {L.length}/{BAND_OUT} · 전 모드 공용</small>{free && <u>무료 모집</u>}</span><span className="hb-men">{Array.from({ length: BAND_OUT }, (_, i) => (L[i] ? <img key={L[i].k} src={portraitURL(L[i], rim(L[i]))} alt={L[i].name} width={46} height={46} /> : <i key={`e${i}`}>＋</i>))}</span></button>;
}

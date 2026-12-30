// ── 장수 모집 ── 카드팩(전체 · 시대별 · 나라별)을 고르고 옥으로 뽑음. 뽑은 결과를 보여 주는 것은 PullShow.jsx, 규칙은 game/recruit.js
import { useMemo, useState } from 'react';
import { portraitURL } from '../game/portrait.js';
import { lookOfPack, PACK_FACE } from '../gl/herofx.js';
import { DRAW, RATE, drawMen, oddsOf, leftSure, firstTen, inBook, packMen, personOf, wantOf, setWant } from '../game/recruit.js';
import { PACKS, LANDS, packOf, shortName } from '../game/packs.js';
import { cutOf } from '../game/herocut.js';
import { STATS } from '../game/band.js';
import { JADE } from '../game/jade.js';
import { freeDraw, takeFree, payBook } from '../purse.js';
import { pref, setPref } from '../prefs.js';
import { sfx } from '../audio.js';
import { Val, RIM } from './Num.jsx';
import { Sheet } from './Band.jsx';
import { Pay } from './Jade.jsx';
import PullShow from './PullShow.jsx';

const pct = (v) => (v >= 0.1 ? Math.round(v * 100) : (v * 100).toFixed(v >= 0.01 ? 1 : v >= 0.001 ? 2 : 3)) + '%';
export const aliasOf = (p) => cutOf(p.name, STATS.indexOf(STATS.reduce((a, k) => (p.full[k] > p.full[a] ? k : a), 'war'))).alias;
const lastPack = () => { const k = pref('drawReg', 'all'); return k === 'tk' ? 'T' : PACKS.some((p) => p.id === k) ? k : 'all'; };

// 카드팩 겉장: 문양과 얼굴 하나, 아래에 이름
export function PackCover({ id, w = 104, sub, on, onClick }) {
  const h = Math.round((w * 368) / 260), p = packOf(id), who = personOf(lookOfPack(id)[2]), d = Math.round(w * PACK_FACE.d), In = onClick ? 'button' : 'span';
  return <In className={'pk' + (on ? ' on' : '')} style={{ width: w, height: h }} onClick={onClick} aria-label={onClick ? `${p.name} 카드팩` : undefined}><img src={`art:pack|${id}`} alt="" width={w} height={h} /><img className="pk-f" src={portraitURL(who.man, '#ffe3a0')} alt="" width={d} height={d} style={{ left: Math.round(w * PACK_FACE.x - d / 2), top: Math.round(h * PACK_FACE.y - d / 2) }} /><span className="pk-t" style={{ fontSize: Math.min(w * 0.145, (w * 0.86) / [...p.name].length) }}>{p.name}</span>{sub && <small>{sub}</small>}</In>;
}

export function Recruit({ band, act, onMan }) {
  const [id, setId] = useState(lastPack), [show, setShow] = useState(null), [open, setOpen] = useState(''), [free, setFree] = useState(freeDraw);
  const p = packOf(id), L = packMen(id), has = useMemo(() => inBook(band), [band]), hi = useMemo(() => L.filter((q) => q.hi).sort((a, z) => z.top - a.top), [L]), got = L.filter((q) => has.has(q.name)).length, want = wantOf(band, id), left = leftSure(band), first = firstTen(band);
  const choose = (k) => { setId(k); setPref('drawReg', k); setOpen(''); sfx('flip'); };
  const go = (n, gratis) => { if (gratis) { takeFree(); setFree(false); } const R = act((b) => drawMen(b, id, n, Math.random)); if (!R?.length) return; const fresh = new Set(); for (const r of R) { r.fresh = !has.has(r.p.name) && !fresh.has(r.p.name); if (r.fresh) fresh.add(r.p.name); } setShow({ R, n, id, key: Date.now(), book: payBook(has.size, has.size + fresh.size) }); };
  const ten = `10+${DRAW.bonus}회`;
  return (
    <>
      <div className="pk-tabs"><button className={id === 'all' ? 'on' : ''} onClick={() => choose('all')}>전체</button><button className={p.kind === 'era' ? 'on' : ''} onClick={() => setOpen('era')}>시대별 ▾</button><button className={p.kind === 'nat' ? 'on' : ''} onClick={() => setOpen('nat')}>나라별 ▾</button></div>
      <div className="dr-2"><div className="dr-ban" key={id}>
        <PackCover id={id} w={126} onClick={() => setOpen(p.kind === 'era' ? 'era' : p.kind === 'nat' ? 'nat' : 'era')} />
        <div className="dr-inf"><h3>{p.name}</h3><small>장수 {L.length.toLocaleString()}명 · 보유 {got}명</small>
          <div className="dr-tops">{hi.slice(0, 4).map((q) => <span key={q.name}><img src={portraitURL(q.man, RIM[4])} alt="" width={44} height={44} /><small>{shortName(q.name)}</small></span>)}</div>
          <button className="sm" onClick={() => setOpen('odds')}>90대 장수 {hi.length}명 · 확률표</button></div>
      </div><div className="dr-do">
      <button className={'dr-want' + (want ? ' on' : '')} onClick={() => setOpen('want')}><img src={want ? portraitURL(want.man, RIM[4]) : 'art:shade|4'} alt="" width={46} height={46} /><span><b>{want ? `집중 모집 · ${want.name}` : '집중 모집 장수 선택'}</b><small>{want ? '90대 장수 등장 시 50% 확률로 이 장수' : '90대 장수 등장 시 50% 확률로 선택한 장수'}</small></span><i>{want ? '변경' : '선택'}</i></button>
      <div className="dr-sure"><span>{first ? <><b>첫 {ten}</b> · 능력 90대 {want ? `「${want.name}」 ` : ''}확정</> : <><b>{left}회</b> 안에 능력 90대 확정</>}</span><i><em style={{ width: `${((DRAW.sure - left) / DRAW.sure) * 100}%` }} /></i><small className="muted">{DRAW.sure - left} / {DRAW.sure} · 모든 카드팩 공통</small></div>
      <div className="dr-btns">{free ? <button className="primary" onClick={() => go(1, true)}><span>무료 모집</span><b>오늘 1회</b></button> : <Pay kind="draw" cost={JADE.draw} why="장수 모집" label="1회 모집" onPaid={() => go(1)} />}<Pay kind="draw" cost={JADE.draw10} why={`장수 모집 ${ten}`} label={`${ten} 모집`} cls="ten" onPaid={() => go(10)} /></div>
      <div className="dr-odds"><span><b className="v4">90대</b>{pct(RATE[2])}</span><span><b className="v3">80대</b>{pct(RATE[1])}</span><span><b className="v2">79 이하</b>{pct(RATE[0])}</span></div>
      <ul className="dr-tips"><li>{ten} 모집에는 능력 80대 이상이 <b>1명 이상</b> 나옵니다.</li><li>보유 장수를 다시 모집하면 <b>★이 오르고</b> 능력치 한도가 99를 넘어 늘어납니다.</li><li>무료 모집은 하루에 한 번입니다.</li></ul></div></div>
      {(open === 'era' || open === 'nat') && <PackPick kind={open} now={id} has={has} onPick={choose} onClose={() => setOpen('')} />}
      {open === 'odds' && <Odds band={band} id={id} onClose={() => setOpen('')} />}
      {open === 'want' && <Want list={hi} now={want} has={has} onClose={() => setOpen('')} onPick={(q) => { act((b) => setWant(b, id, q?.name)); setOpen(''); sfx('ok'); }} />}
      {show && <PullShow {...show} band={band} onClose={() => setShow(null)} onMan={onMan} more={<Pay kind="draw" cost={show.n > 1 ? JADE.draw10 : JADE.draw} why={show.n > 1 ? `장수 모집 ${ten}` : '장수 모집'} label={show.n > 1 ? `${ten} 더` : '1회 더'} onPaid={() => go(show.n)} />} />}
    </>);
}
// 카드팩 고르기: 시대별 또는 나라별
function PackPick({ kind, now, has, onPick, onClose }) {
  const w = window.innerWidth < 375 ? 92 : 102, one = (k) => { const L = packMen(k); return <PackCover key={k} id={k} w={w} on={k === now} sub={`${L.filter((q) => has.has(q.name)).length} / ${L.length}명`} onClick={() => onPick(k)} />; };
  return <Sheet title={kind === 'era' ? '시대별 카드팩' : '나라별 카드팩'} cls="pk-pick" onClose={onClose}>{kind === 'era' ? <div className="pk-grid">{PACKS.filter((p) => p.kind === 'era').map((p) => one(p.id))}</div> : LANDS.map(([land, L]) => <div key={land}><h4 className="pk-h">{land}</h4><div className="pk-grid">{L.map(one)}</div></div>)}</Sheet>;
}
// 집중 모집: 이 팩의 90대 가운데 한 사람
function Want({ list, now, has, onPick, onClose }) {
  const L = useMemo(() => [...list].sort((a, z) => z.top - a.top || (a.name < z.name ? -1 : 1)), [list]);
  return <Sheet title="집중 모집 장수 선택" cls="bh-choose" onClose={onClose}><small className="muted bd-hint">능력 90대 장수가 나올 때 {Math.round(DRAW.want * 100)}% 확률로 선택한 장수가 나옵니다. {DRAW.sure}회째 확정 모집은 항상 선택한 장수입니다. 언제든 바꿀 수 있습니다.</small>{now && <button className="bd-rand" onClick={() => onPick(null)}>선택 해제</button>}<div className="wt-grid">{L.map((q) => <button key={q.name} className={'wt' + (now === q ? ' on' : '')} onClick={() => onPick(q)}><img src={portraitURL(q.man, RIM[4])} alt="" width={58} height={58} /><b>{shortName(q.name, 5)}</b><small>{has.has(q.name) ? '보유' : <Val v={q.top} />}</small></button>)}</div></Sheet>;
}
// 확률표: 같은 급 안에서는 모두 같은 확률이므로 급마다 한 사람 몫을 적고 이름을 늘어놓음
function Odds({ band, id, onClose }) {
  const O = useMemo(() => oddsOf(band, id), [band, id]), want = wantOf(band, id), G = [2, 1, 0].map((g) => O.filter((q) => q.p.g === g)), one = (L) => L.find((q) => q.p !== want)?.odds || 0;
  return <Sheet title={`${packOf(id).name} 확률표`} cls="dr-list" onClose={onClose}><small className="muted">처음 합류했을 때의 가장 높은 능력으로 나눕니다. 같은 등급의 장수는 확률이 같고, 이미 보유한 장수도 같은 확률로 나옵니다. {DRAW.sure}회 안에 90대가 나오지 않으면 다음 1회는 90대 확정입니다. ★5 장수는 나오지 않습니다.</small>
    {want && <div className="od-w"><img src={portraitURL(want.man, RIM[4])} alt="" width={40} height={40} /><span><b>{want.name}</b><small>집중 모집</small></span><b className="v4">{pct(O.find((q) => q.p === want).odds)}</b></div>}
    {G.map((L, k) => L.length > 0 && <div key={k} className="od-g"><div><b className={`v${4 - k}`}>{['90대', '80대', '79 이하'][k]}</b><span>{pct(L.reduce((a, q) => a + q.odds, 0))}</span><small>{L.length}명 · 1명당 {pct(one(L))}</small></div><p>{L.filter((q) => q.p !== want).map((q) => q.p.name).sort((a, b) => (a < b ? -1 : 1)).join(' · ')}</p></div>)}</Sheet>;
}

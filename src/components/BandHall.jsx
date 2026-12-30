// ───────── 장수단 화면: 편성(여섯 칸 · 인연 · 보물 · 대기 장수) · 모집 · 도감 · 꾸미기 ─────────
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, document } from '../gl/host.js';
import { view } from '../gl/css.js';
import { portraitURL } from '../game/portrait.js';
import { tlabel, tdesc } from '../game/hex14traits.js';
import { ITEMS, SLOT3 } from '../game/itemdata.js';
import { itemText } from '../game/hex14items.js';
import { fixJosa } from '../game/josa.js';
import { fmtTroops } from '../game/format.js';
import { STATS, KINDS, BAND_OUT, BAND_STEPS, START_MEN, BOOK_MEN, kindOf, nextStep, menOf, outMen, toggleOut, letGo, restLeft, healNow, starOf, starGain, starUp, capOf, worth, whoOf, gearIn, gearAdd, wearer, equip, unequip, autoGear, itemGrade } from '../game/band.js';
import { SLOTS, GRADES, ROLL_SURE, rollTrait, endRoll, rollOdds, rollLeft, ownTraits, people, personOf, packMen, inBook, bookOfPack, bookReady, claimBook, BOOK_STEPS } from '../game/recruit.js';
import { bondsOf, bondText, FX, TIES, allBonds, tieAdd, natOf, erasOf } from '../game/bonds.js';
import { PACKS, LANDS, NATS, ERAS, packOf, shortName } from '../game/packs.js';
import { cutOf } from '../game/herocut.js';
import { JADE, healCost, starCost } from '../game/jade.js';
import { saveBand } from '../storage.js';
import { earn, hello, freeDraw } from '../purse.js';
import { uiConfirm } from '../dialog.js';
import { toast } from '../toast.js';
import { sfx } from '../audio.js';
import { buzz, BUZZ } from '../haptics.js';
import { Val, Lit, heat, tier, RIM, Stars } from './Num.jsx';
import { Sheet, FacePick, NamePick, Trait, lab, mmss, useRest } from './Band.jsx';
import { JadePill, JadeSheet, HealAll, Pay } from './Jade.jsx';
import { Recruit, PackCover, aliasOf } from './Recruit.jsx';
import { Scene, cutScene } from './PullShow.jsx';
import Deco from './Deco.jsx';

const topOf = (m) => STATS.reduce((a, k) => (m[k] > m[a] ? k : a), 'war'), rim = (m) => RIM[tier(m[topOf(m)])], copy = (b) => JSON.parse(JSON.stringify(b)), sum = (L) => L.reduce((a, v) => a + v, 0);
export const lvOf = (m) => (m.lv || 0) + 1;
const nick = (m, n) => (m.who || personOf(m.name) ? shortName(m.name, n) : m.name); // 좁은 칸의 이름: 역사 인물만 줄이고, 직접 지은 이름은 그대로

const TABS = [['team', '편성'], ['draw', '모집'], ['book', '도감'], ['deco', '꾸미기']];
export default function BandHall({ band, setBand, onClose, tab: first = 'team' }) {
  const [tab, setTab] = useState(first), [sel, setSel] = useState(null), [jade, setJade] = useState(false), [cut, setCut] = useState(null), man = band.men.find((m) => m.k === sel), gift = useMemo(() => bookReady(band), [band]); useRest(band);
  const act = (f) => { const b = copy(band), r = f(b); if (r === false) { sfx('no'); return false; } saveBand(b); setBand(b); return r; };
  useEffect(() => { window.__hero = (name, o = {}) => setCut(cutScene({ p: personOf(name), up: o.up || 0, fresh: !o.up }, null)); }, []); // 시험용
  return createPortal(
    <div className="bh" role="dialog" aria-modal="true" aria-label="장수단">
      <div className="bh-top"><h2>장수단</h2><JadePill onClick={() => setJade(true)} /><button className="icon" aria-label="닫기" onClick={onClose}>✕</button></div>
      <div className="bh-tabs" role="tablist">{TABS.map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}{k === 'book' && gift > 0 && <u>{gift}</u>}</button>)}</div>
      <div className="bh-body" key={tab}>
        {tab === 'team' && <Team band={band} setBand={setBand} act={act} onMan={setSel} goDraw={() => setTab('draw')} />}
        {tab === 'draw' && <Recruit band={band} act={act} onMan={setSel} />}
        {tab === 'book' && <Book band={band} act={act} onMan={setSel} />}
        {tab === 'deco' && <Deco />}
      </div>
      {man && <ManSheet key={man.k} band={band} m={man} act={act} onClose={() => setSel(null)} onCut={() => setCut(cutScene({ p: personOf(whoOf(man)), up: 0, fresh: false, star: starOf(man) }, man))} />}
      {cut && <Scene S={cut} onDone={() => setCut(null)} />}
      {jade && <JadeSheet band={band} setBand={setBand} onClose={() => setJade(false)} />}
    </div>, document.body);
}

// ── 편성 ── 여섯 칸 + 인연 + 보물 + 대기 장수
// 알아서 짜기: 네 능력마다 가장 뛰어난 사람을 하나씩 넣고, 남은 자리는 두루 뛰어난 순서로. 그다음 한 자리씩 바꿔 보며 인연까지 셈해 더 나으면 바꿈
const teamVal = (L) => { const B = bondsOf(L), best = sum(STATS.map((s) => Math.max(0, ...L.map((m) => m[s] || 0)))); return best * 1.2 + sum(L.map((m) => worth(m) * 0.35 + (m.lv || 0) * 2 + starOf(m))) + sum([...B.nat, ...B.era].map((q) => q.at * q.at * 5)) + sum(B.tie.filter((t) => t.on).map((t) => t.add * t.men.length * 1.6)); };
export function autoTeam(b) {
  const L = b.men.filter((m) => !restLeft(m)), me = L.find((m) => m.me), S = new Set(me ? [me.k] : []), val = (m) => worth(m) + (m.lv || 0) * 3 + starOf(m) * 2;
  for (const s of STATS) { if (S.size >= BAND_OUT) break; const q = L.reduce((a, m) => (m[s] > (a?.[s] || 0) || (m[s] === a?.[s] && S.has(m.k)) ? m : a), null); if (q) S.add(q.k); }
  const rank = [...L].sort((a, z) => val(z) - val(a)); for (const m of rank) { if (S.size >= BAND_OUT) break; S.add(m.k); }
  let T = L.filter((m) => S.has(m.k)), best = teamVal(T); const C = rank.slice(0, 40); // 바꿔 넣어 볼 사람은 뛰어난 순서로 마흔까지
  for (let turn = 0; turn < 3; turn++) { let to = null; for (const c of C) if (!T.includes(c)) for (const o of T) { if (o.me) continue; const N = T.map((m) => (m === o ? c : m)), v = teamVal(N); if (v > best + 0.5) { best = v; to = N; } } if (!to) break; T = to; }
  b.out = T.map((m) => m.k); return true;
}
const SORT = [['worth', '능력순'], ['new', '최근순'], ['nat', '나라순'], ['star', '★순']];
function Team({ band, setBand, act, onMan, goDraw }) {
  const [put, setPut] = useState(false), [bond, setBond] = useState(false), [bag, setBag] = useState(false), [by, setBy] = useState('worth'), [cut, setCut] = useState(null); // cut: 방출하려고 고른 번호들
  const L = outMen(band), on = new Set(L.map((m) => m.k)), hurt = band.men.some((m) => restLeft(m) > 0), B = useMemo(() => bondsOf(L), [band]), NI = Object.keys(NATS); // eslint-disable-line react-hooks/exhaustive-deps
  const rest = band.men.filter((m) => !on.has(m.k)).sort((a, z) => (by === 'new' ? z.k - a.k : by === 'nat' ? NI.indexOf(natOf(a)) - NI.indexOf(natOf(z)) || worth(z) - worth(a) : by === 'star' ? starOf(z) - starOf(a) || worth(z) - worth(a) : worth(z) - worth(a))), free = rest.filter((m) => !restLeft(m)), low = rest.filter((m) => !m.me && m[topOf(m)] < 80 && starOf(m) === 1 && !m.lv);
  const worn = sum(L.map((m) => SLOT3.filter(([s]) => gearIn(band, m, s)).length)), pay = cut ? sum(band.men.filter((m) => cut.has(m.k)).map((m) => JADE.bye * starOf(m))) : 0, most = band.men.length - START_MEN;
  const pick = (m) => { if (!cut) { onMan(m.k); return; } if (m.me) return; const S = new Set(cut); if (S.has(m.k)) S.delete(m.k); else if (S.size < most) S.add(m.k); setCut(S); sfx('tick'); };
  const bye = async () => { const S = [...cut]; if (!(await uiConfirm(`장수 ${S.length}명을 방출하시겠습니까?\n장수단에서 사라지고, 옥 ${pay}개를 받습니다. 도감에는 남습니다.`, { ok: '방출' }))) return; act((b) => { for (const k of S) letGo(b, k); return true; }); earn([[`방출 ${S.length}명`, pay]]); setCut(null); sfx('ok'); };
  return (
    <>
      <div className="bh-line"><b>편성 {L.length}<small>/{BAND_OUT}</small></b><span className="muted">사병 {fmtTroops(sum(L.map((m) => menOf(m, band))))}</span><button className="sm" onClick={() => { act(autoTeam); sfx('ok'); }}>자동 편성</button></div>
      <div className="bh-slots">
        {L.map((m) => { const t = topOf(m), g = tier(m[t]); return <button key={m.k} className={`bh-slot r${g}`} onClick={() => onMan(m.k)}><img src={portraitURL(m, rim(m))} alt="" width={88} height={88} /><em>Lv.{lvOf(m)}</em><b>{m.me ? '♛' : ''}{nick(m, 7)}</b><Stars n={starOf(m)} /><small>{lab[t]} <Val v={m[t]} /></small><span className="bh-gear">{SLOT3.map(([s]) => { const k = gearIn(band, m, s); return <i key={s} className={k ? 'on' : ''}>{k ? ITEMS[k].icon : ''}</i>; })}</span></button>; })}
        {Array.from({ length: BAND_OUT - L.length }, (_, i) => <button key={`e${i}`} className="bh-slot none" onClick={() => (free.length ? setPut(true) : goDraw())}><i>＋</i><small>{free.length ? '출전 장수 선택' : '장수 모집'}</small></button>)}
      </div>
      <div className="bh-best">{STATS.map((s) => { const v = Math.max(0, ...L.map((m) => m[s] + (gearAdd(band, m)[s] || 0))); return <span key={s}><small>{lab[s]}</small><Val v={v} /></span>; })}</div>
      <div className="bh-line"><b>인연</b><span className="muted">{B.nat.concat(B.era).filter((q) => q.at).length + B.tie.filter((t) => t.on).length}개 발동</span><button className="sm" onClick={() => setBond(true)}>인연 목록</button></div>
      <Bonds B={B} />
      {hurt && <div className="bd-heal"><small className="muted bd-hint">중상 장수는 회복할 때까지 출전할 수 없습니다.</small><HealAll band={band} setBand={setBand} /></div>}
      <div className="bh-line"><b>보물 <small>{band.items.length}개</small></b><span className="muted">{band.items.length ? `장착 ${worn}/${L.length * SLOT3.length}` : ''}</span>{band.items.length > 0 && <><button className="sm" onClick={() => setBag(true)}>목록</button><button className="sm" onClick={() => { if (act(autoGear) !== false) { sfx('ok'); toast('보물을 자동으로 장착했습니다'); } }}>자동 장착</button></>}</div>
      {!band.items.length && <small className="muted bd-hint">보물은 보물 상자와 도감 보상에서 획득하며, 장수마다 3개까지 장착합니다.</small>}
      <div className="bh-line"><b>대기 <small>{rest.length}명</small></b><span className="muted" />{rest.length > 1 && !cut && <button className="sm" onClick={() => { const i = SORT.findIndex(([k]) => k === by); setBy(SORT[(i + 1) % SORT.length][0]); }}>{SORT.find(([k]) => k === by)[1]} ▾</button>}{most > 0 && rest.length > 0 && <button className="sm" onClick={() => setCut(cut ? null : new Set())}>{cut ? '취소' : '정리'}</button>}</div>
      {cut && <div className="bh-cut"><small className="muted">방출할 장수를 선택하세요. 옥을 받고, 도감에는 남습니다.</small><div className="bd-btns"><button disabled={!low.length} onClick={() => setCut(new Set(low.slice(0, most).map((m) => m.k)))}>79 이하 모두</button><button className="primary" disabled={!cut.size} onClick={bye}>{cut.size ? `${cut.size}명 방출 · 💠 +${pay}` : '방출'}</button></div></div>}
      {rest.length ? <div className="bh-bench">{rest.map((m) => <Mini key={m.k} m={m} on={cut?.has(m.k)} onClick={() => pick(m)} tag={by === 'nat' && !cut ? <small>{NATS[natOf(m)].split('·')[0]}</small> : null} />)}</div> : <p className="muted bh-none">모집하거나 게임 종료 후 보물 상자에서 새 장수를 얻습니다.</p>}
      {put && <Choose title="출전 장수 선택" list={free} team={L} onClose={() => setPut(false)} onPick={(m) => { act((b) => toggleOut(b, m.k)); setPut(false); sfx('ok'); }} />}
      {bond && <BondSheet band={band} B={B} onClose={() => setBond(false)} />}
      {bag && <Bag band={band} act={act} onClose={() => setBag(false)} />}
    </>);
}
// 작은 초상: 얼굴 · 이름 · 가장 높은 능력
export function Mini({ m, onClick, tag, on }) { const t = topOf(m), ill = restLeft(m); return <button className={`bh-mini r${tier(m[t])}` + (ill ? ' ill' : '') + (on ? ' sel' : '')} onClick={onClick}><img src={portraitURL(m, ill ? '#6d655a' : rim(m))} alt="" width={62} height={62} /><em>Lv.{lvOf(m)}</em><b>{m.me ? '♛' : ''}{nick(m, 5)}</b>{ill ? <small className="hot">🩹 {mmss(ill)}</small> : tag || <small>{lab[t].slice(0, 2)} <Val v={m[t]} /></small>}{starOf(m) > 1 && <Stars n={starOf(m)} cls="s" />}</button>; }
// 장수 고르기. team: 지금 편성 — 넣으면 새로 켜지는 인연이 있으면 표시
function Choose({ title, list, team, onPick, onClose }) {
  const hot = useMemo(() => { const n = (B) => sum(B.nat.concat(B.era).map((q) => q.at)) + sum(B.tie.filter((t) => t.on).map((t) => t.men.length)), was = team ? n(bondsOf(team)) : 0; return new Set(team ? list.filter((m) => n(bondsOf([...team, m])) > was).map((m) => m.k) : []); }, [list, team]);
  return <Sheet title={title} cls="bh-choose" onClose={onClose}><div className="bh-bench">{[...list].sort((a, z) => hot.has(z.k) - hot.has(a.k)).map((m) => <Mini key={m.k} m={m} onClick={() => onPick(m)} tag={hot.has(m.k) ? <small className="bd-link">인연 발동</small> : null} />)}</div></Sheet>;
}

// ── 인연 ── 켜진 것은 환하게, 한 사람만 더 있으면 되는 것은 흐리게
function Bonds({ B }) {
  const on = [...B.tie.filter((t) => t.on).map((t) => ({ k: t.name, n: `${t.men.length}/${t.all.length}`, t: `${t.men.length}명 능력치 +${t.add}`, tie: 1 })), ...[...B.nat, ...B.era].filter((q) => q.at).map((q) => ({ k: q.name, n: q.next ? `${q.n}/${q.next}` : `${q.n}명`, t: bondText(q), max: !q.next }))], near = B.tie.filter((t) => !t.on && t.need - t.men.length === 1).slice(0, 3);
  if (!on.length && !near.length) return <small className="muted bd-hint">같은 나라나 같은 시대의 장수 2명 이상, 역사 속에 함께한 장수들을 편성하면 인연 효과가 발동합니다.</small>;
  return <div className="bn">{on.map((q) => <span key={q.k + q.n} className={'bn-c' + (q.tie ? ' tie' : '') + (q.max ? ' max' : '')}><b>{q.k} <small>{q.n}</small></b><i>{q.t}</i></span>)}{near.map((t) => <span key={t.name} className="bn-c off"><b>{t.name} <small>{t.men.length}/{t.need}</small></b><i>1명 더 필요</i></span>)}</div>;
}
function BondSheet({ band, B, onClose }) {
  const [tab, setTab] = useState('tie'), A = useMemo(allBonds, []), own = useMemo(() => new Set(band.men.map(whoOf)), [band]), out = new Set(outMen(band).map(whoOf)), now = Object.fromEntries([...B.nat, ...B.era].map((q) => [q.id, q.n]));
  const T = useMemo(() => TIES.map((t) => ({ ...t, has: t.men.filter((n) => own.has(n)).length })).sort((a, b) => b.has / b.need - a.has / a.need || b.has - a.has), [own]);
  return (
    <Sheet title="인연 목록" cls="bn-sheet" onClose={onClose}>
      <div className="pk-tabs">{[['tie', '특별한 인연'], ['nat', '나라'], ['era', '시대']].map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}</div>
      {tab === 'tie' ? <><small className="muted bd-hint">함께 편성하면 해당 장수들의 네 능력이 모두 오릅니다. 2명 +{tieAdd(2)} · 3명 +{tieAdd(3)} · 4명 이상 +{tieAdd(4)}</small>{T.map((t) => { const on = t.men.filter((n) => out.has(n)).length >= t.need; return <div key={t.name} className={'bn-row' + (on ? ' on' : '')}><b>{t.name}<small>{t.need < t.men.length ? `${t.need}명 이상` : `${t.men.length}명 모두`}</small></b><p>{t.men.map((n, i) => <span key={n}>{i ? ' · ' : ''}<span className={out.has(n) ? 'out' : own.has(n) ? 'own' : ''}>{n}</span></span>)}</p></div>; })}</>
        : <><small className="muted bd-hint">{tab === 'nat' ? '같은 나라 장수 2·4·6명' : '같은 시대 장수 2·3·5명'}을 편성하면 세력 전체에 적용됩니다. 노란색은 현재 발동 중인 단계입니다.</small>{A[tab].map((q) => { const n = now[q.id] || 0; return <div key={q.id} className={'bn-row' + (n >= q.AT[0] ? ' on' : '')}><b>{q.name}<small>{n ? `편성 ${n}명` : ''}</small></b><span className="bn-3">{q.AT.map((a, i) => <i key={a} className={n >= a && !(n >= q.AT[i + 1]) ? 'on' : ''}><small>{a}명</small>{FX[q.fx](q.V[i])}</i>)}</span></div>; })}</>}
    </Sheet>);
}

// ── 보물 ── 가진 보물을 칸마다 늘어놓음 (누가 장착했는지까지)
const GearRow = ({ k, who, on, onClick }) => { const g = heat(itemGrade(k)), In = onClick ? 'button' : 'div'; return <In className={'gr-row' + (on ? ' on' : '')} onClick={onClick}><i className={`r${g || 1}`}>{ITEMS[k].icon}</i><span><b>{ITEMS[k].name}</b><small><Lit t={itemText(k)} k={g > 1 ? g : 0} /></small></span>{who && <em>{who}</em>}</In>; };
const byGrade = (a, z) => itemGrade(z) - itemGrade(a);
function Bag({ band, act, onClose }) { return <Sheet title={`보물 ${band.items.length}개`} cls="gr" onClose={onClose}>{SLOT3.map(([s, n]) => { const L = band.items.filter((k) => ITEMS[k]?.slot === s).sort(byGrade); return L.length > 0 && <div key={s} className="gr-g"><h4>{n} <small>{L.length}</small></h4>{L.map((k) => <GearRow key={k} k={k} who={wearer(band, k)?.name} />)}</div>; })}<button onClick={() => { act((b) => { for (const m of b.men) delete m.its; return true; }); sfx('ok'); }}>모두 해제</button></Sheet>; }
function GearPick({ band, m, slot, act, onClose }) {
  const L = band.items.filter((k) => ITEMS[k]?.slot === slot).sort(byGrade), now = gearIn(band, m, slot), name = SLOT3.find(([s]) => s === slot)[1];
  return <Sheet title={`${name} 장착`} cls="gr" onClose={onClose}>{now && <button onClick={() => { act((b) => unequip(b, now)); sfx('ok'); onClose(); }}>「{ITEMS[now].name}」 해제</button>}{L.length ? L.map((k) => { const w = wearer(band, k); return <GearRow key={k} k={k} on={k === now} who={k === now ? '장착 중' : w?.name} onClick={() => { if (k !== now) { act((b) => equip(b, m.k, k)); sfx('stamp'); } onClose(); }} />; }) : <p className="muted bh-none">보유한 {name}이(가) 없습니다. 보물은 보물 상자와 도감 보상에서 획득합니다.</p>}</Sheet>;
}

// ── 장수 한 사람 ──
export function ManSheet({ band, m, act, onClose, onCut }) {
  const [pick, setPick] = useState(null), [swap, setSwap] = useState(false), [roll, setRoll] = useState(() => (band.roll?.k === m.k ? { ...band.roll, kind: 'pick', still: true } : null)), out = outMen(band), on = out.some((q) => q.k === m.k), ill = restLeft(m), to = nextStep(m), lo = m.lv ? BAND_STEPS[m.lv - 1] : 0, st = starOf(m), gain = starGain(m), p = personOf(whoOf(m)), from = whoOf(m) !== m.name ? whoOf(m) : '', add = gearAdd(band, m), C = p?.hi ? cutOf(p.name) : null, cost = starCost(m), ties = p ? TIES.filter((t) => t.men.includes(p.name)) : [], own = new Set(band.men.map(whoOf)), team = new Set(out.map(whoOf));
  const team1 = () => { if (!on && out.length >= BAND_OUT) { setSwap(true); return; } if (act((b) => toggleOut(b, m.k)) !== false) sfx('ok'); };
  const bye = async () => { const n = JADE.bye * st; if (await uiConfirm(fixJosa(`${m.name}을(를) 방출하시겠습니까?\n장수단에서 사라지고, 옥 ${n}개를 받습니다. 장착한 보물은 돌려받습니다.`), { ok: '방출' })) { if (act((b) => letGo(b, m.k)) === false) return; earn([['방출', n]]); onClose(); } };
  const train = (slot, gratis) => { const r = act((b) => { const q = b.men.find((x) => x.k === m.k); if (gratis) { if (!(q.free > 0)) return false; q.free -= 1; } return rollTrait(b, m.k, slot, Math.random); }); if (r) setRoll({ ...r, old: m.tr[slot], id: Date.now() }); };
  const Train = ({ slot, label = '연마' }) => (m.free > 0 ? <button className="pay free" onClick={() => train(slot, true)}><span>{label}</span><b>무료 {m.free}</b></button> : <Pay kind="roll" cost={JADE.roll} why="특성 연마" label={label} onPaid={() => train(slot)} />);
  return (
    <Sheet title="장수 정보" cls="ms" onClose={onClose}>
      <div className="ms-head">{C ? <button className="ms-pic" onClick={onCut} aria-label="등장 장면 다시 보기"><img src={`art:mark|${C.motif}|${C.tone}`} alt="" width={132} height={132} /><img src={portraitURL(m, rim(m))} alt="" width={62} height={62} className="in" /></button> : <img src={portraitURL(m, rim(m))} alt="" width={112} height={112} />}
        <div className="ms-id"><div className="ms-nm"><b>{m.me ? '♛ ' : ''}{m.name}</b><button className="sm" aria-label="이름 변경" onClick={() => setPick('name')}>✏️</button><button className="sm" aria-label="얼굴 변경" onClick={() => setPick('face')}>🙂</button></div>
          <span><b className="hl">{KINDS[kindOf(m)][0]}</b><Stars n={st} /></span>
          <small className="muted">{[NATS[natOf(m)], ...[...erasOf(m)].map((e) => ERAS[e])].join(' · ')}</small>
          <span className="ms-lv"><b>Lv.{lvOf(m)}</b><i className="bd-grow"><i style={{ width: `${to ? Math.max(3, Math.min(100, (((m.merit || 0) - lo) / (to - lo)) * 100)) : 100}%` }} /></i></span>
          <small className="muted">{to ? `다음 레벨까지 공적 ${fmtTroops(to - (m.merit || 0))}` : '최고 레벨'}</small></div></div>
      {C && <button className="ms-al" onClick={onCut}>「{aliasOf(p)}」 <small>등장 장면 ▶</small></button>}
      <div className="ms-st">{STATS.map((s) => <span key={s}><small>{lab[s]}</small><i><em style={{ width: `${Math.min(100, m[s] / 1.14)}%` }} className={`t${tier(m[s])}`} />{gain && gain[s] > 0 && <u style={{ left: `${m[s] / 1.14}%`, width: `${gain[s] / 1.14}%` }} />}</i><Val v={m[s]} />{add[s] > 0 && <sup>+{add[s]}</sup>}</span>)}</div>
      <div className="ms-up"><span><b>승급{gain ? <> <Stars n={st + 1} /></> : ''}</b><small>{gain ? `능력치 +${sum(STATS.map((s) => gain[s]))} · 사병 +250 · 한도 ${capOf(m, st + 1)}` : `최대 등급 · 능력치 한도 ${capOf(m)}`}</small></span>{gain && <Pay kind="star" cost={cost} why={`${m.name} 승급`} label="승급" ask={fixJosa(`${m.name}을(를) ★${st + 1}로 승급하시겠습니까?\n능력치 한도가 ${capOf(m, st + 1)}(으)로 늘어납니다.`)} onPaid={() => { act((b) => starUp(b.men.find((x) => x.k === m.k))); sfx('great'); buzz(BUZZ.crit); toast(fixJosa(`${m.name} ★${st + 1} 승급!`)); }} />}</div>
      {gain && !m.me && <small className="muted bd-hint">같은 장수를 다시 획득하면 무료로 승급합니다. ★2부터 능력치가 99를 넘을 수 있습니다.</small>}
      <div className="bh-line ms-l"><h4 className="ms-h">특성</h4><span className="muted">{rollLeft(band)}회 안에 Ⅲ 확정</span><button className="sm" onClick={() => setPick({ odds: 0 })}>확률표</button></div>
      <div className="ms-tr">{Array.from({ length: SLOTS }, (_, i) => { const t = m.tr[i], his = t && ownTraits(m).includes(t[0]), can = i <= m.tr.length; return <div key={i} className="ms-slot">{t ? <span className="ms-t"><span><Trait t={t} />{his && <em>고유</em>}</span><small>{tdesc(...t)}</small></span> : <span className="ms-t none"><small>{can ? '빈칸 · 연마하면 특성 습득' : '빈칸'}</small></span>}{can && <Train slot={i} />}</div>; })}</div>
      <small className="muted bd-hint">연마하면 무작위 특성이 나옵니다. 이미 있는 칸은 결과를 보고 교체할지 정합니다. 레벨이 오를 때마다 무료 연마 1회를 받습니다.</small>
      <h4 className="ms-h">보물</h4>
      <div className="ms-gear">{SLOT3.map(([s, n]) => { const k = gearIn(band, m, s); return <button key={s} className={k ? '' : 'none'} onClick={() => setPick({ gear: s })}><i>{k ? ITEMS[k].icon : '＋'}</i><b>{k ? ITEMS[k].name : n}</b><small>{k ? itemText(k) : '비어 있음'}</small></button>; })}</div>
      {ties.length > 0 && <><h4 className="ms-h">인연</h4><div className="ms-ties">{ties.map((t) => <span key={t.name} className={t.men.filter((n) => team.has(n)).length >= t.need ? 'on' : ''}><b>{t.name}</b><small>{t.men.map((n, i) => <span key={n}>{i ? ' · ' : ''}<span className={team.has(n) ? 'out' : own.has(n) ? 'own' : ''}>{n}</span></span>)}{t.need < t.men.length ? ` (${t.need}명 이상)` : ''}</small></span>)}</div></>}
      <small className="muted ms-log">사병 {fmtTroops(menOf(m, band))}{m.runs ? ` · ${m.runs}전 ${m.wins || 0}승` : ''}{m.from ? ` · ${m.from === '모집' ? '모집으로 합류' : `${m.from}에서 합류`}` : ''}{from ? ` · 본명 ${from}` : ''}</small>
      <div className="bd-btns ms-foot">{ill > 0 ? <Pay kind="heal" cost={healCost(ill)} why="즉시 치료" label={`🩹 ${mmss(ill)} 치료`} onPaid={() => { act((b) => { healNow(b, m.k); }); sfx('shine'); }} /> : m.me ? <span className="ms-me">♛ 군주는 항상 출전</span> : <button className={on ? '' : 'primary'} onClick={team1}>{on ? '대기로 변경' : '출전'}</button>}{!m.me && <button disabled={band.men.length <= START_MEN} onClick={bye}>방출</button>}</div>
      {swap && <Choose title={fixJosa(`${m.name}와(과) 교대할 장수`)} list={out.filter((q) => !q.me)} onClose={() => setSwap(false)} onPick={(q) => { act((b) => { toggleOut(b, q.k); return toggleOut(b, m.k); }); setSwap(false); sfx('ok'); }} />}
      {pick === 'face' && <FacePick now={m.face} onClose={() => setPick(null)} onPick={(f) => { act((b) => { b.men.find((q) => q.k === m.k).face = { n: f.n, p: f.p, w: f.w, i: f.i }; }); setPick(null); }} />}
      {pick === 'name' && <NamePick man={m} not={band.men.filter((q) => q.k !== m.k).map((q) => q.name)} onClose={() => setPick(null)} onSave={(name) => { act((b) => { const q = b.men.find((x) => x.k === m.k); if (q.from) q.who = whoOf(q); q.name = name; }); setPick(null); }} />}
      {pick?.gear && <GearPick band={band} m={m} slot={pick.gear} act={act} onClose={() => setPick(null)} />}
      {pick?.odds !== undefined && <RollOdds m={m} onClose={() => setPick(null)} />}
      {roll && <RollShow key={roll.id || 0} r={roll} m={m} left={rollLeft(band)} again={<Train slot={roll.slot} label={roll.kind === 'pick' ? '다시 연마' : '한 번 더'} />} onEnd={(yes) => { if (roll.kind === 'pick') { act((b) => endRoll(b, yes)); if (yes) { sfx('stamp'); toast(`${m.name} · 「${tlabel([roll.t, roll.g])}」 습득`); } else sfx('ok'); } setRoll(null); }} />}
    </Sheet>);
}
// 연마 결과: 특성 이름이 빠르게 돌다가 멈춤 → 습득 · 강화 · 교체할지 고르기
function RollShow({ r, m, left, again, onEnd }) {
  const names = useMemo(() => { const L = rollOdds(m, r.slot).map((q) => q.t); return Array.from({ length: 12 }, (_, i) => L[(i * 7 + r.t.length * 3) % L.length]); }, []), [n, setN] = useState(r.still || view.reduce ? 12 : 0), done = n >= 12, old = r.kind === 'pick' ? m.tr[r.slot] : null, own = ownTraits(m).includes(r.t); // eslint-disable-line react-hooks/exhaustive-deps
  const at = useRef(null); useEffect(() => { if (done) { if (!r.still) { sfx(r.g === 3 ? 'great' : r.g === 2 ? 'shine' : 'pick'); buzz(r.g === 3 ? BUZZ.crit : BUZZ.tick); } return undefined; } at.current = setTimeout(() => { setN((v) => v + 1); sfx('num'); }, 34 + n * n * 0.75); return () => clearTimeout(at.current); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <div className="modal-bg bd-bg rl-bg" onClick={() => !done && setN(12)}>
      <div className={'modal rl' + (done ? ` done g${r.g}` : '')} role="dialog" aria-label="특성 연마 결과">
        <b className="rl-h">{!done ? '연마 중…' : r.kind === 'new' ? '특성 습득' : r.kind === 'up' ? '같은 특성 · 강화' : '새 특성'}</b>
        <div className="rl-new">{done && r.g > 1 && <img src={`art:rays|${r.g === 3 ? 4 : 2}`} alt="" className="dr-halo" width={260} height={260} />}<span className={`trait big t${done ? r.g : 1}`}>{done ? tlabel([r.t, r.g]) : names[n]}</span>{done && <small>{own ? <em>고유 특성 · </em> : null}{tdesc(r.t, r.g)}</small>}</div>
        {done && old && <div className="rl-old"><small>현재 특성</small><span><Trait t={old} /><small>{tdesc(...old)}</small></span></div>}
        {done && <><div className="bd-btns">{old ? <><button className={r.g < old[1] ? 'primary' : ''} onClick={() => onEnd(false)}>유지</button><button className={r.g > old[1] ? 'primary' : ''} onClick={() => onEnd(true)}>교체</button></> : <button className="primary" onClick={() => onEnd(true)}>확인</button>}</div><div className="rl-more">{again}<small className="muted">{left}회 안에 Ⅲ 확정</small></div></>}
      </div>
    </div>, document.body);
}
function RollOdds({ m, onClose }) {
  const [slot, setSlot] = useState(0), L = rollOdds(m, slot), n = Math.min(SLOTS, m.tr.length + 1);
  return <Sheet title="특성 연마 확률표" cls="dr-list" onClose={onClose}><small className="muted">등급은 Ⅰ {Math.round(GRADES[0] * 100)}% · Ⅱ {Math.round(GRADES[1] * 100)}% · Ⅲ {Math.round(GRADES[2] * 100)}%이며, {ROLL_SURE}회 안에 Ⅲ이 확정됩니다. 능력에 어울리는 특성일수록 잘 나오고, 고유 특성은 5배 잘 나옵니다. 현재 칸과 같은 특성이 나오면 한 등급 강화됩니다.</small>{n > 1 && <div className="pk-tabs">{Array.from({ length: n }, (_, i) => <button key={i} className={slot === i ? 'on' : ''} onClick={() => setSlot(i)}>{m.tr[i] ? tlabel(m.tr[i]) : '빈칸'}</button>)}</div>}<div className="dr-rows">{L.map((q) => <span key={q.t}><small>{q.t}</small><small>{q.own ? '고유' : ''}</small><small>{(q.odds * 100).toFixed(1)}%</small></span>)}</div></Sheet>;
}

// ── 도감 ── 카드팩마다 모은 만큼 보상. 팩을 누르면 얼굴이 (아직 못 얻은 장수는 그림자가)
function Book({ band, act, onMan }) {
  const [open, setOpen] = useState(''), [kind, setKind] = useState('era'), has = useMemo(() => inBook(band), [band]), all = people().length, left = 10 - (has.size % 10), ready = bookReady(band), ids = PACKS.filter((p) => p.id !== 'all').map((p) => p.id), lv = band.bk || 0;
  const claim = () => { const r = act((b) => claimBook(b, ids, Math.random)); if (!r) return; if (r.jade) earn([['도감 보상', r.jade]]); sfx('burst'); buzz(BUZZ.gain); toast(`🎁 ${[r.jade ? `옥 ${r.jade}개` : '', ...r.items.map((k) => `보물 「${ITEMS[k].name}」`), `도감 레벨 +${r.lv}`].filter(Boolean).join(' · ')} 획득`, 6000); };
  const row = (id) => { const q = bookOfPack(band, id, has), pc = q.n / q.all; return <button key={id} className={'bk-row' + (q.ready ? ' ready' : '')} onClick={() => setOpen(id)}><PackCover id={id} w={52} /><span className="bk-in"><span><b>{packOf(id).name}</b><small>{q.n} / {q.all}</small></span><i className="bk-bar"><em style={{ width: `${pc * 100}%` }} />{BOOK_STEPS.map((s, i) => <u key={i} className={q.took > i ? 'got' : q.done > i ? 'can' : ''} style={{ left: `${s.at * 100}%` }} />)}</i><span className="bk-gift">{BOOK_STEPS.map((s, i) => <small key={i} className={q.took > i ? 'got' : q.done > i ? 'can' : ''}>{q.need[i]}명 {s.item ? '🎁 보물' : `💠 ${s.jade}`}{q.took > i ? ' ✓' : ''}</small>)}</span></span></button>; };
  return (
    <>
      <div className="bk-top"><span><b>{has.size}<small> / {all.toLocaleString()}명</small></b><small className="muted">{left}명 더 모으면 💠 {JADE.book}</small></span><span><b>도감 Lv.{lv}</b><small className="muted">모든 장수 사병 +{fmtTroops(lv * BOOK_MEN)}</small></span></div>
      <button className={ready ? 'primary bk-all' : 'bk-all'} disabled={!ready} onClick={claim}>{ready ? `보상 ${ready}개 모두 받기` : '받을 보상 없음'}</button>
      <small className="muted bd-hint">카드팩마다 30% · 60% · 100%를 모으면 보상을 받고 도감 레벨이 오릅니다. 레벨 하나마다 모든 장수의 사병이 {BOOK_MEN}명 늘어납니다.</small>
      <div className="pk-tabs two">{[['era', '시대별'], ['nat', '나라별']].map(([k, n]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{n}</button>)}</div>
      <div className="bk-list" key={kind}>{kind === 'era' ? PACKS.filter((p) => p.kind === 'era').map((p) => row(p.id)) : LANDS.map(([land, L]) => <div key={land} className="bk-land"><h4 className="pk-h">{land}</h4>{L.map(row)}</div>)}</div>
      {open && <BookFaces band={band} id={open} has={has} onMan={onMan} onClose={() => setOpen('')} />}
    </>);
}
function BookFaces({ band, id, has, onMan, onClose }) {
  const L = useMemo(() => [...packMen(id)].sort((a, z) => has.has(z.name) - has.has(a.name) || z.top - a.top), [id, has]), q = bookOfPack(band, id, has);
  return <Sheet title={`${packOf(id).name} ${q.n}/${q.all}`} cls="bh-choose" onClose={onClose}><div className="bh-book">{L.map((p) => { const own = has.has(p.name), m = own && band.men.find((x) => whoOf(x) === p.name); return <button key={p.name} className={'bk' + (own ? ' got' : '')} disabled={!m} onClick={() => m && onMan(m.k)}><img src={own ? portraitURL(p.man, RIM[tier(p.top)]) : `art:shade|${Math.min(4, tier(p.top))}`} alt="" width={58} height={58} /><small>{shortName(p.name, 5)}</small>{m && <Stars n={starOf(m)} cls="s" />}</button>; })}</div></Sheet>;
}

// ── 모드 고르기 화면에 놓는 장수단 칸 ── 누르면 장수단 화면이 열림
export function BandPanel({ band, setBand, slim = false }) {
  const [open, setOpen] = useState(''), [jade, setJade] = useState(false), L = outMen(band), hurt = band.men.filter((m) => restLeft(m) > 0), B = useMemo(() => bondsOf(L), [band]); useRest(band); // eslint-disable-line react-hooks/exhaustive-deps
  useHello();
  return (
    <>
      <div className="row bd-head">{!slim && <h4>내 장수단</h4>}<small className="muted">편성 {L.length}/{BAND_OUT}</small><JadePill onClick={() => setJade(true)} /><button className="sm" onClick={() => setOpen('team')}>편성</button></div>
      <button className="bd-out" onClick={() => setOpen('team')} aria-label="장수단 열기">
        {L.map((m) => <span key={m.k}><img src={portraitURL(m, rim(m))} alt="" width={64} height={64} /><b>{m.me ? '♛' : ''}{nick(m, 5)}</b><small>{lab[topOf(m)]} <Val v={m[topOf(m)]} /></small><Stars n={starOf(m)} cls="s" /></span>)}
        {hurt.map((m) => <span key={m.k} className="hurt"><img src={portraitURL(m, '#6d655a')} alt="" width={64} height={64} /><b>{m.me ? '♛' : ''}{nick(m, 5)}</b><small>🩹 {mmss(restLeft(m))}</small></span>)}
      </button>
      {(B.tie.some((t) => t.on) || [...B.nat, ...B.era].some((q) => q.at)) && <div className="bd-bonds"><Bonds B={{ ...B, tie: B.tie.filter((t) => t.on) }} /></div>}
      {hurt.length > 0 && <div className="bd-heal"><small className="muted bd-hint">{L.length ? '중상 장수는 회복할 때까지 출전할 수 없습니다.' : '모든 장수가 중상입니다. 한 명이라도 회복하면 출전할 수 있습니다.'}</small><HealAll band={band} setBand={setBand} /></div>}
      {open && <BandHall band={band} setBand={setBand} tab={open} onClose={() => setOpen('')} />}
      {jade && <JadeSheet band={band} setBand={setBand} onClose={() => setJade(false)} />}
    </>);
}
export function useHello() { useEffect(() => { const q = hello(); if (q) toast(`💠 ${q[0]} · 옥 ${q[1]}개를 받았습니다 — 장수단에서 모집하세요`, 6000); }, []); } // 선물로 받은 옥을 한 번 알림
// 첫 화면의 큰 단추: 여섯 장수의 얼굴 · 할 일(무료 모집·받을 도감 보상)
export function BandButton({ band, onOpen }) {
  const L = outMen(band), free = freeDraw(), gift = useMemo(() => bookReady(band), [band]); useRest(band);
  return <button className="home-btn home-band" onClick={() => onOpen(free ? 'draw' : gift ? 'book' : 'team')}><span className="hb-top"><b>내 장수단</b><small>편성 {L.length}/{BAND_OUT} · 전 모드 공용</small>{free ? <u>무료 모집</u> : gift > 0 ? <u>도감 보상</u> : null}</span><span className="hb-men">{Array.from({ length: BAND_OUT }, (_, i) => (L[i] ? <img key={L[i].k} src={portraitURL(L[i], rim(L[i]))} alt={L[i].name} width={46} height={46} /> : <i key={`e${i}`}>＋</i>))}</span></button>;
}

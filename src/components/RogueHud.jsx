import { useEffect, useMemo, useRef, useState } from 'react';
import { document, window, createPortal } from '../gl/host.js';
import { fogOn, sightOf } from '../game/hex14.js';
import { fmtTroops } from '../game/format.js';
import { finalState } from '../game/hex14final.js';
import { CARDS, TRIALS, CRISES, ORIGINS, SCHOOLS, RUN, LAST_LEN, uniNeed, CARD_EVERY, cityN, nextCrisis, schoolN, runEnd, earlyOk, earlyBonus, foeEvery, foeCards } from '../game/hex14rogue.js';
import { cardHint } from '../game/cardHint.js';
import { Lit, heat } from './Num.jsx';
import { UNLOCKS } from '../game/achievements.js';
import { SITES, siteKnown } from '../game/hex14sites.js';
import { FIELDS, aim, winText, byCities, marchIn } from '../game/hex14field.js';
import { powerOf } from '../game/hex14gov.js';

// 카드 갈래(풍·림·화·산)마다 다른 빛깔 (그림 자리 바탕)
export const CardIcon = ({ c, bg }) => <span className={'cd-ic' + (c.rare > 1 && !bg ? ` r${c.rare}` : '')} style={{ background: bg || SCHOOLS[c.sch]?.color || '#7d6036' }}>{c.icon}</span>;
export const CardKind = ({ c }) => <small className="cd-k">{SCHOOLS[c.sch]?.name}</small>;
// 갈래마다 몇 장 모았는지: 두 칸이 한 묶음, 묶음이 찰 때마다(두 장·넉 장·여섯 장) 덤
export const SchoolBar = ({ r }) => <div className="sc-bar">{Object.entries(SCHOOLS).map(([k, S]) => { const n = schoolN(r, k); return <span key={k} className={n ? '' : 'off'}><b style={{ background: S.color }}>{S.name}</b><span className="pips">{[1, 2, 3, 4, 5, 6].map((i) => <i key={i} className={i > n ? '' : i + (i % 2) <= n ? 'on set' : 'on'} />)}</span></span>; })}</div>;
const SchoolList = ({ r }) => <div className="sc-list">{Object.entries(SCHOOLS).map(([k, S]) => { const n = schoolN(r, k); return <div key={k}><b style={{ background: S.color }}>{S.name}</b><span><b>{S.say} <small>{n}장</small></b>{S.sets.map(([q, nm, ds]) => <small key={q} className={n >= q ? 'on' : ''}>{n >= q ? '✨ ' : ''}{q}장 「{nm}」 {ds}</small>)}</span></div>; })}</div>;
// 명성 막대: 다음에 풀리는 카드·출신까지 얼마나 왔는지 (a → b 만큼 늘었으면 그 몫을 밝게)
export function Fame({ a, b = a }) {
  const next = UNLOCKS.find((u) => u.fame > b), lo = Math.max(0, ...UNLOCKS.filter((u) => u.fame <= a).map((u) => u.fame)), hi = next?.fame || b || 1, W = (v) => Math.max(0, Math.min(100, ((v - lo) / Math.max(1, hi - lo)) * 100));
  return <div className="res-fame"><div><span>✨ 명성 <b>{b}</b>{b > a && <em> +{b - a}</em>}</span><small>{next ? `${next.kind} 「${next.name}」까지 ${next.fame - b} 남음` : '모두 해금'}</small></div><div className="rf-bar"><i style={{ width: `${W(a)}%` }} />{b > a && <u style={{ left: `${W(a)}%`, width: `${Math.max(2, W(b) - W(a))}%` }} />}</div></div>;
}

// 적 세력이 뽑은 천명 카드: 센 순서로. 누르면 효과가 펼쳐짐. 멸망시키면 한 장을 이어받음
function FoeCards({ game }) {
  const [on, setOn] = useState(null), r = game.rogue, met = fogOn(game) ? new Set(game.met || []) : null, [first, gap] = foeEvery(r.lv);
  const L = game.nations.filter((n) => n.alive && n.id !== game.playerId && (!met || met.has(n.id)) && foeCards(game, n.id).length).sort((a, b) => powerOf(game, b.id) - powerOf(game, a.id));
  return <><div className="rg-h">적의 카드 <small className="muted">{first}턴부터 {gap}턴마다 1장 · 멸망시키면 1장 획득</small></div>
    {L.length ? <div className="foe-l">{L.map((n) => { const C = foeCards(game, n.id), sets = Object.entries(SCHOOLS).flatMap(([k, S]) => S.sets.filter(([q]) => schoolN({ cards: Object.fromEntries(C) }, k) >= q).map((x) => [S, x])); return <button key={n.id} className={on === n.id ? 'on' : ''} aria-expanded={on === n.id} onClick={() => setOn(on === n.id ? null : n.id)}>
      <span className="foe-t"><i style={{ background: n.color }} /><b>{n.name}</b><span className="foe-i">{C.flatMap(([id, k]) => Array.from({ length: k }, (_, j) => <em key={id + j} style={{ background: SCHOOLS[CARDS[id].sch].color }}>{CARDS[id].icon}</em>))}</span></span>
      {on === n.id && <span className="foe-d">{C.map(([id, k]) => <small key={id}><b>{CARDS[id].name}{k > 1 ? ` ×${k}` : ''}</b> {CARDS[id].desc}</small>)}{sets.map(([S, [q, nm, ds]]) => <small key={S.name + q} className="set"><b>✨ {S.name} {q}장 「{nm}」</b> {ds}</small>)}</span>}
    </button>; })}</div> : <div className="muted" style={{ fontSize: 13 }}>{game.turn < first ? `아직 카드를 뽑은 세력이 없습니다 (${first}턴부터)` : '확인된 카드가 없습니다'}</div>}</>;
}

// 난세 도전 상태 줄: 지난 턴 · 목표 · 다음 고비. 누르면 자세히
export function RogueHud({ game, grid, Modal, open, setOpen, onCards, onFocus, onEarly }) {
  const end = runEnd(game), [ask, setAsk] = useState(false); // ask: 「결전 앞당기기」를 한 번 누름
  useEffect(() => { if (!open) setAsk(false); }, [open]);
  const r = game.rogue, n = cityN(game), nx = nextCrisis(game), cur = r.cur && CRISES[r.cur.id];
  const uni = r.unify, F = open && uni ? finalState(game) : null, need = uni ? Math.round(uniNeed(game) * 100) : 0, have = F ? Math.round(F.r * 100) : 0; // 천하통일 판: 결전이 오기까지
  const W = r.world; // 세계 정복: 턴 제한이 없음
  const A = aim(game), fd = A && FIELDS[A.f], city = !A || byCities(game), spot = game.castles[r.mark], foe = A?.f === 'seal' && A.owner !== null && A.owner !== game.playerId ? game.nations[A.owner] : null, days = (id) => r.hold?.[id] || 0; // A: 싸움터마다의 형편 · foe: 옥새를 지닌 남의 나라
  const near = nx && nx.in <= 3, raids = game.units.filter((u) => u.hunt === game.playerId), sight = open && fogOn(game) ? sightOf(game, grid) : null;
  return (
    <>
      <div className="rg-hud">
        <button className="rg-pill" onClick={() => setOpen(true)} aria-label={`${W ? '세계 정복' : '난세 도전'} 상태 자세히`}>
          {W ? <span>⏳<b>{game.turn}</b>턴</span> : <span>⏳<b>{Math.min(end, game.turn)}</b>/{end}</span>}
          {city ? <span className={n >= r.goal ? 'ok' : ''}>🏯<b>{n}</b>/{r.goal}</span>
            : A.f === 'seal' ? <span className={foe ? 'bad' : A.owner !== null ? 'ok' : ''}>{fd.icon}{foe ? '적 ' : ''}<b>{foe ? days(foe.id) : A.have}</b>/{foe ? r.foeNeed : A.need}</span>
              : A.f === 'giant' ? <span>{fd.icon}<b>{spot.name}</b></span> : <span className="ok">{fd.icon}<b>{A.have}</b>/{A.need}</span>}
          {game.final ? null : cur && !r.cur.calm ? <span className="bad">{cur.icon} {r.cur.until - game.turn}턴 남음</span> : nx ? <span className={near ? 'bad' : ''}>{nx.icon} {nx.in}턴 뒤</span> : null}
        </button>
        {r.offers.length > 0 && <button className="rg-pill rg-card" onClick={onCards}>🃏 카드 선택{r.offers.length > 1 ? ` ${r.offers.length}` : ''}</button>}
      </div>
      <Modal open={open} title={W ? `🌍 세계 정복 · ${game.turn}턴` : `${fd && A.f !== 'land' ? `${fd.icon} ${fd.name}` : '🎲 난세'} ${r.lv}단계 · ${Math.min(end, game.turn)}/${end}턴`} onClose={() => setOpen(false)}>
        {uni ? <div className="rg-uni"><b>{W ? '🌍 세계를 통일하면 승리' : `👑 ${end}턴 안에 천하통일 시 승리`}</b>
          <span className={n >= r.goal ? 'ok' : ''}><i>{n >= r.goal ? '✓' : '1'}</i>성 {r.goal}곳 점령 <small>지금 {n}곳</small></span>
          <span className={have >= need ? 'ok' : ''}><i>{have >= need ? '✓' : '2'}</i>병력이 남은 세력 총합의 {need}% <small>지금 {have}%</small></span>
          <span className={game.final ? 'ok' : ''}><i>3</i>천하 결전에서 맹주의 도읍 함락{game.final ? <small>진행 중!</small> : null}</span>{W && <small className="rg-tip">🏳️ 도읍(♛)을 점령하면 그 세력의 남은 성과 장수가 모두 항복합니다. 도읍을 지키는 수호성(🛡)부터 함락하세요.</small>}</div>
          : !city ? <div className="rg-aim"><b>{fd.icon} {winText(game)}</b>
            {A.f === 'seal' && <><div className="ra-hold">{[game.playerId, ...Object.keys(r.hold).map(Number).filter((id) => id !== game.playerId)].map((id) => [id, days(id)]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, v]) => <span key={id} className={id === game.playerId ? 'me' : ''}><i style={{ background: game.nations[id].color }} /><small>{id === game.playerId ? '우리' : game.nations[id].name}{A.owner === id ? ' · 보유 중' : ''}</small><u><s style={{ width: `${Math.min(100, (v / (id === game.playerId ? A.need : r.foeNeed)) * 100)}%`, background: game.nations[id].color }} /></u><b>{v}/{id === game.playerId ? A.need : r.foeNeed}턴</b></span>)}</div>{A.owner !== null && marchIn(game) !== null && <small className={A.owner === game.playerId ? 'hot' : ''}>🚩 {marchIn(game) ? `${marchIn(game)}턴 뒤` : '이번 턴'} {A.owner === game.playerId ? '옥새 원정대 습격 — 병력을 모으세요' : `다른 세력이 ${game.nations[A.owner].name}의 옥새를 공격합니다`}</small>}<small>다른 세력이 {r.foeNeed}턴을 먼저 채우거나 {end}턴이 지나면 패배. 보유 턴은 빼앗겨도 유지. 옥새를 얻으면 기존 조약이 모두 깨지고 4턴마다 원정대가 습격합니다.</small></>}
            {A.f === 'giant' && <small>지금 패왕은 {game.nations[A.owner].name} — 성 {A.n}곳. 매 턴 병력 증가. 다른 세력이 먼저 도읍을 점령하면 도읍을 옮깁니다. 패왕과는 조약 체결 불가.</small>}
            {A.f === 'keep' && <small>도읍이 함락되면 즉시 패배. 방어 {A.have}/{A.need}회.</small>}
            <button className="sm" onClick={() => { setOpen(false); onFocus(spot.tile); }}>📍 {spot.name} 보기</button></div>
          : <div className="rg-line">🏯 {end}턴 종료 시 성 <b>{r.goal}곳</b> 보유하면 승리 <span className={n >= r.goal ? 'ok' : 'muted'}>(지금 {n}곳)</span></div>}
        {earlyOk(game) && <div className="rg-early"><span><b>⏳ 결전 앞당기기</b><small>목표 달성 — 마지막 고비를 바로 시작할 수 있습니다. {LAST_LEN}턴만 버티면 승리하고, 점수를 {earlyBonus(game.turn + LAST_LEN)}점 추가 획득. 대신 남은 카드와 고비는 건너뜁니다.</small></span><button className={ask ? 'primary' : ''} onClick={() => { if (!ask) return setAsk(true); setOpen(false); onEarly(); return undefined; }}>{ask ? '시작하시겠습니까? ▶' : '결전 시작'}</button></div>}
        {cur && <div className={'rg-cr' + (r.cur.calm ? '' : ' now')}><b>{cur.icon} 지금: {cur.name}</b><small>{r.cur.calm ? '적이 나타나지 않았습니다. 이번 턴이 끝나면 극복한 것으로 처리합니다' : `${r.cur.until - game.turn}턴 남음 · ${r.cur.id === 'last' ? city ? `종료 시 성 ${r.goal}곳이면 승리` : A.f === 'keep' ? '끝까지 도읍을 지키면 승리' : '이번이 마지막 고비' : '성을 잃지 않고 넘기면 카드 +1장'}`}</small></div>}
        {raids.length > 0 && <div className="rg-raids">{raids.map((u) => sight && !sight[u.tile] ? <button key={u.id} className="sm" onClick={() => { setOpen(false); const c = game.castles[u.order?.id]; if (u.order?.kind === 'castle' && c) onFocus(c.tile); }}>🌫️ {game.generals[u.gens[0]]?.name} — 안개 속{u.order?.kind === 'castle' && game.castles[u.order.id] ? `, 노리는 성: ${game.castles[u.order.id].name}` : ''}</button> : <button key={u.id} className="sm" onClick={() => { setOpen(false); onFocus(u.tile); }}>📍 {game.generals[u.gens[0]]?.name} {fmtTroops(u.troops)}</button>)}</div>}
        {nx && <div className={'rg-cr' + (near ? ' now' : '')}><b>{nx.icon} {nx.in}턴 뒤: {nx.name}</b><small>{nx.desc(game)}</small></div>}
        {r.lv >= TRIALS[0].lv && !W && <><div className="rg-h">난제 <small className="muted">이 단계에 적용되는 불리한 규칙</small></div><div className="rs-info hard">{TRIALS.filter((t) => t.lv <= r.lv).map((t) => <span key={t.id}><i>{t.icon}</i><b>{t.name}</b><small>{t.desc}</small></span>)}</div></>}
        {game.bond?.on?.length > 0 && <><div className="rg-h">🤝 인연 <small className="muted">{game.bond.on.length}개 발동</small></div><div className="rs-info">{game.bond.on.map(([n, t]) => <span key={n}><i>🤝</i><b>{n}</b><small>{t}</small></span>)}</div></>}
        <div className="rg-h">내 카드 <small className="muted">다음 카드까지 {CARD_EVERY - ((game.turn - 1) % CARD_EVERY)}턴</small></div>
        <div className="rg-mine">
          <div className="cd-row"><CardIcon c={ORIGINS[r.origin]} /><span><b>{ORIGINS[r.origin].name}<small className="cd-k">출신</small></b><small>{ORIGINS[r.origin].desc}</small></span></div>
          {Object.entries(r.cards).map(([id, k]) => { const c = CARDS[id], off = c.when && !c.when(game); return <div key={id} className={'cd-row' + (off ? ' off' : '')}><CardIcon c={c} /><span><b>{c.name}{k > 1 ? ` ×${k}` : ''}<CardKind c={c} /></b><small>{k > 1 && c.m ? '1장당 ' : ''}<Lit t={c.desc} k={heat(c.rare)} />{off ? ' (조건 미달)' : ''}</small></span></div>; })}
        </div>
        <FoeCards game={game} />
        {game.sites?.length > 0 && <><div className="rg-h">✨ 기연 <small className="muted">{game.sites.filter((x) => x.by).length}/{game.sites.length}곳 · {W ? '실제 위치에 배치' : '부대가 도착하면 보상 획득'}</small></div>
          <div className="rg-sites">{game.sites.map((x) => { const kn = W || siteKnown(game, x); return <button key={x.k} className={x.by ? 'got' : ''} onClick={() => { setOpen(false); onFocus(x.tile); }}><img src={`art:site|${x.k}|${kn ? 's' : 's0'}`} width={300} height={200} alt="" /><b>{x.by ? '✓ ' : ''}{kn ? SITES[x.k].name : '?'}</b><small>{!kn ? '안개 속' : SITES[x.as || x.k].gift.replace(/ \(.*\)/, '')}</small>{W && !x.by && <small className="at">{SITES[x.k].at.split(' · ')[0]}</small>}</button>; })}</div></>}
        <div className="rg-h">세트 효과 <small className="muted">같은 계열 2·4·6장마다 세트 효과</small></div>
        <SchoolList r={r} />
      </Modal>
    </>
  );
}

// 천명 카드 고르기: 화면 가운데에 카드를 세워 펼침. 누르면 그 카드가 떠오르고 나머지는 물러남
// 이 카드를 집으면 막 붙는 갈래 덤
const newSet = (r, id) => { const k = CARDS[id].sch, n = schoolN(r, k) + 1; return SCHOOLS[k].sets.find(([q]) => q === n); };
export function CardPick({ game, grid, onPick, onReroll, onClose, onFx, onSet }) {
  const r = game.rogue, o = r.offers[0], [sel, setSel] = useState(null), born = useRef(0), tm = useRef(null), key = o?.opts.join();
  useEffect(() => { born.current = performance.now(); setSel(null); }, [key]);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', k, true); return () => { window.removeEventListener('keydown', k, true); clearTimeout(tm.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const hint = useMemo(() => (o?.opts || []).map((id) => cardHint(game, grid, id)), [key]); // eslint-disable-line react-hooks/exhaustive-deps -- 「지금 판에서는」 얼마나 되는지 한 줄
  if (!o) return null;
  const nx = nextCrisis(game);
  const choose = (i, e) => { if (sel !== null || performance.now() - born.current < 350) return; setSel(i); onFx?.(e?.clientX, e?.clientY); const x = newSet(r, o.opts[i]), S = SCHOOLS[CARDS[o.opts[i]].sch]; if (x) onSet?.(x[1], `${S.name} 계열 ${x[0]}장 세트 효과 발동`, S.color, x[0] >= 6); tm.current = setTimeout(() => onPick(i), 520); }; // 펼쳐지는 동안의 헛누름은 무시
  return createPortal(
    <div className="modal-bg cp-bg" role="dialog" aria-modal="true" aria-label="천명 카드">
      <div className="cp-top"><h2>천명 카드</h2><span>{o.why}</span></div>
      {game.turn === 1 && <div className="cp-tip">{r.world ? <>🏳️ <b>도읍</b>을 점령하면 그 세력의 남은 성도 항복합니다. 성 {r.goal}곳을 확보하면 천하 결전!</> : r.unify ? <>👑 {runEnd(game)}턴 안에 <b>천하통일</b>하면 승리! 성 {r.goal}곳을 확보하면 천하 결전이 시작됩니다.</> : byCities(game) ? <>⏳ {RUN}턴 뒤 성 <b>{r.goal}곳</b>이면 승리! 카드는 {CARD_EVERY}턴마다 획득.</> : <>{FIELDS[r.field].icon} <b>{winText(game)}!</b>{r.field === 'keep' ? ' 도읍이 함락되면 패배합니다.' : ''} 카드는 {CARD_EVERY}턴마다 획득.</>}{fogOn(game) ? ' 어두운 지역은 부대를 보내면 밝혀집니다.' : ''}</div>}
      <div className={'cp-cards n' + o.opts.length + (sel !== null ? ' done' : '')}>
        {o.opts.map((id, i) => { const c = CARDS[id], k = r.cards[id] || 0, S = SCHOOLS[c.sch], set = newSet(r, id); return (
          <button key={id} className={`cp-card r${c.rare || 1}` + (sel === i ? ' on' : sel !== null ? ' off' : '')} onClick={(e) => choose(i, e)}>
            <span className="cp-art" style={{ background: S.color }}><em style={{ background: S.color }}>{S.name}</em><i>{c.icon}</i></span>
            <b>{c.name}</b>
            {k > 0 && <span className="cp-k">×{k} → ×{k + 1}</span>}
            <span className="cp-d">{c.desc.split(', ').map((x) => <span key={x}><Lit t={x} k={heat(c.rare)} /></span>)}</span>
            {hint[i] && <span className="cp-now">{hint[i]}</span>}
            {set && <span className="cp-set"><b>✨ {S.name} {set[0]}장 「{set[1]}」</b><span>{set[2]}</span></span>}
          </button>); })}
      </div>
      <SchoolBar r={r} />
      {Object.keys(r.cards).length < 3 && <small className="sc-tip">같은 계열 2·4·6장마다 세트 효과 발동</small>}
      {nx && <div className="cp-nx">{nx.icon} {nx.in}턴 뒤 고비 <b>{nx.name}</b></div>}
      <div className="cp-btns">
        {!o.take && <button disabled={r.reroll <= 0 || sel !== null} onClick={onReroll}>🎲 다시 뽑기 {r.reroll}</button>}
        <button disabled={sel !== null} onClick={onClose}>지도 먼저 보기</button>
      </div>
    </div>,
    document.body,
  );
}

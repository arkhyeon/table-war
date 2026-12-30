import { useEffect, useMemo, useRef, useState } from 'react';
import { document, window, createPortal } from '../gl/host.js';
import { fogOn, sightOf } from '../game/hex14.js';
import { fmtTroops } from '../game/format.js';
import { finalState } from '../game/hex14final.js';
import { CARDS, TRIALS, CRISES, ORIGINS, SCHOOLS, RARE, RUN, LAST_LEN, uniNeed, CARD_EVERY, cityN, nextCrisis, schoolN, runEnd, earlyOk, earlyBonus } from '../game/hex14rogue.js';
import { cardHint } from '../game/cardHint.js';
import { UNLOCKS } from '../game/achievements.js';
import { SITES, siteKnown } from '../game/hex14sites.js';

// 카드 갈래(풍·림·화·산)마다 다른 빛깔 (그림 자리 바탕)
export const CardIcon = ({ c, bg }) => <span className={'cd-ic' + (c.rare > 1 && !bg ? ` r${c.rare}` : '')} style={{ background: bg || SCHOOLS[c.sch]?.color || '#7d6036' }}>{c.icon}</span>;
export const CardKind = ({ c }) => <small className="cd-k">{SCHOOLS[c.sch]?.name}{c.rare > 1 && <u className={`r${c.rare}`}>{RARE[c.rare]}</u>}</small>;
// 갈래마다 몇 장 모았는지: 두 칸이 한 묶음, 묶음이 찰 때마다(두 장·넉 장·여섯 장) 덤
export const SchoolBar = ({ r }) => <div className="sc-bar">{Object.entries(SCHOOLS).map(([k, S]) => { const n = schoolN(r, k); return <span key={k} className={n ? '' : 'off'}><b style={{ background: S.color }}>{S.name}</b><span className="pips">{[1, 2, 3, 4, 5, 6].map((i) => <i key={i} className={i > n ? '' : i + (i % 2) <= n ? 'on set' : 'on'} />)}</span></span>; })}</div>;
const SchoolList = ({ r }) => <div className="sc-list">{Object.entries(SCHOOLS).map(([k, S]) => { const n = schoolN(r, k); return <div key={k}><b style={{ background: S.color }}>{S.name}</b><span><b>{S.say} <small>{n}장</small></b>{S.sets.map(([q, nm, ds]) => <small key={q} className={n >= q ? 'on' : ''}>{n >= q ? '✨ ' : ''}{q}장 「{nm}」 {ds}</small>)}</span></div>; })}</div>;
// 명성 막대: 다음에 풀리는 카드·출신까지 얼마나 왔는지 (a → b 만큼 늘었으면 그 몫을 밝게)
export function Fame({ a, b = a }) {
  const next = UNLOCKS.find((u) => u.fame > b), lo = Math.max(0, ...UNLOCKS.filter((u) => u.fame <= a).map((u) => u.fame)), hi = next?.fame || b || 1, W = (v) => Math.max(0, Math.min(100, ((v - lo) / Math.max(1, hi - lo)) * 100));
  return <div className="res-fame"><div><span>✨ 명성 <b>{b}</b>{b > a && <em> +{b - a}</em>}</span><small>{next ? `${next.kind} 「${next.name}」까지 ${next.fame - b} 남음` : '모두 풀렸어요'}</small></div><div className="rf-bar"><i style={{ width: `${W(a)}%` }} />{b > a && <u style={{ left: `${W(a)}%`, width: `${Math.max(2, W(b) - W(a))}%` }} />}</div></div>;
}

// 난세 도전 상태 줄: 지난 순 · 목표 · 다음 고비. 누르면 자세히
export function RogueHud({ game, grid, Modal, open, setOpen, onCards, onFocus, onEarly }) {
  const end = runEnd(game), [ask, setAsk] = useState(false); // ask: 「결전 앞당기기」를 한 번 누름
  useEffect(() => { if (!open) setAsk(false); }, [open]);
  const r = game.rogue, n = cityN(game), nx = nextCrisis(game), cur = r.cur && CRISES[r.cur.id];
  const uni = r.unify, F = open && uni ? finalState(game) : null, need = uni ? Math.round(uniNeed(game) * 100) : 0, have = F ? Math.round(F.r * 100) : 0; // 천하통일 판: 결전이 오기까지
  const W = r.world; // 세계 정복: 순 제한이 없음
  const near = nx && nx.in <= 3, raids = game.units.filter((u) => u.hunt === game.playerId), sight = open && fogOn(game) ? sightOf(game, grid) : null;
  return (
    <>
      <div className="rg-hud">
        <button className="rg-pill" onClick={() => setOpen(true)} aria-label={`${W ? '세계 정복' : '난세 도전'} 상태 자세히`}>
          {W ? <span>⏳<b>{game.turn}</b>순</span> : <span>⏳<b>{Math.min(end, game.turn)}</b>/{end}</span>}
          <span className={n >= r.goal ? 'ok' : ''}>🏯<b>{n}</b>/{r.goal}</span>
          {game.final ? null : cur && !r.cur.calm ? <span className="bad">{cur.icon} {r.cur.until - game.turn}순 남음</span> : nx ? <span className={near ? 'bad' : ''}>{nx.icon} {nx.in}순 뒤</span> : null}
        </button>
        {r.offers.length > 0 && <button className="rg-pill rg-card" onClick={onCards}>🃏 고르기{r.offers.length > 1 ? ` ${r.offers.length}` : ''}</button>}
      </div>
      <Modal open={open} title={W ? `🌍 세계 정복 · ${game.turn}순` : `🎲 난세 ${r.lv}단계 · ${Math.min(end, game.turn)}/${end}순`} onClose={() => setOpen(false)}>
        {uni ? <div className="rg-uni"><b>{W ? '🌍 온 세계를 하나로 만들면 승리' : `👑 ${end}순 안에 천하통일하면 승리`}</b>
          <span className={n >= r.goal ? 'ok' : ''}><i>{n >= r.goal ? '✓' : '1'}</i>성 {r.goal}곳 모으기 <small>지금 {n}곳</small></span>
          <span className={have >= need ? 'ok' : ''}><i>{have >= need ? '✓' : '2'}</i>병력이 남은 나라를 합친 것의 {need}% <small>지금 {have}%</small></span>
          <span className={game.final ? 'ok' : ''}><i>3</i>천하 결전이 오면 맹주의 도읍 빼앗기{game.final ? <small>지금이에요!</small> : null}</span>{W && <small className="rg-tip">🏳️ 도읍을 빼앗으면 그 나라의 나머지 성과 장수까지 따라 항복해요. 도읍(♛)부터 노리세요.</small>}</div>
          : <div className="rg-line">🏯 {end}순이 끝날 때 성 <b>{r.goal}곳</b>이면 승리 <span className={n >= r.goal ? 'ok' : 'muted'}>(지금 {n}곳)</span></div>}
        {earlyOk(game) && <div className="rg-early"><span><b>⏳ 결전 앞당기기</b><small>목표를 채웠으니 마지막 고비를 지금 부를 수 있어요. {LAST_LEN}순만 버티면 승리하고, 점수를 {earlyBonus(game.turn + LAST_LEN)}점 더 받아요. 대신 남은 카드와 고비는 건너뜁니다.</small></span><button className={ask ? 'primary' : ''} onClick={() => { if (!ask) return setAsk(true); setOpen(false); onEarly(); return undefined; }}>{ask ? '정말 부를까요? ▶' : '지금 부르기'}</button></div>}
        {cur && <div className={'rg-cr' + (r.cur.calm ? '' : ' now')}><b>{cur.icon} 지금: {cur.name}</b><small>{r.cur.calm ? '아무도 오지 않았어요. 이번 순만 지나면 넘긴 것으로 칩니다' : `${r.cur.until - game.turn}순 남음 · ${r.cur.id === 'last' ? `판이 끝날 때 성 ${r.goal}곳이면 승리` : '성을 하나도 안 잃고 넘기면 카드 한 장 더'}`}</small></div>}
        {raids.length > 0 && <div className="rg-raids">{raids.map((u) => sight && !sight[u.tile] ? <button key={u.id} className="sm" onClick={() => { setOpen(false); const c = game.castles[u.order?.id]; if (u.order?.kind === 'castle' && c) onFocus(c.tile); }}>🌫️ {game.generals[u.gens[0]]?.name} — 안개 속{u.order?.kind === 'castle' && game.castles[u.order.id] ? `, 노리는 성: ${game.castles[u.order.id].name}` : ''}</button> : <button key={u.id} className="sm" onClick={() => { setOpen(false); onFocus(u.tile); }}>📍 {game.generals[u.gens[0]]?.name} {fmtTroops(u.troops)}</button>)}</div>}
        {nx && <div className={'rg-cr' + (near ? ' now' : '')}><b>{nx.icon} {nx.in}순 뒤: {nx.name}</b><small>{nx.desc(game)}</small></div>}
        {r.lv >= TRIALS[0].lv && !W && <><div className="rg-h">난제 <small className="muted">이 단계에서 이겨 내야 할 것</small></div><div className="rs-info hard">{TRIALS.filter((t) => t.lv <= r.lv).map((t) => <span key={t.id}><i>{t.icon}</i><b>{t.name}</b><small>{t.desc}</small></span>)}</div></>}
        <div className="rg-h">내 카드 <small className="muted">다음 카드까지 {CARD_EVERY - ((game.turn - 1) % CARD_EVERY)}순</small></div>
        <div className="rg-mine">
          <div className="cd-row"><CardIcon c={ORIGINS[r.origin]} /><span><b>{ORIGINS[r.origin].name}<small className="cd-k">출신</small></b><small>{ORIGINS[r.origin].desc}</small></span></div>
          {Object.entries(r.cards).map(([id, k]) => { const c = CARDS[id], off = c.when && !c.when(game); return <div key={id} className={'cd-row' + (off ? ' off' : '')}><CardIcon c={c} /><span><b>{c.name}{k > 1 ? ` ×${k}` : ''}<CardKind c={c} /></b><small>{k > 1 && c.m ? '한 장마다 ' : ''}{c.desc}{off ? ' (지금은 조건이 안 맞음)' : ''}</small></span></div>; })}
        </div>
        {game.sites?.length > 0 && <><div className="rg-h">✨ 기연 <small className="muted">{game.sites.filter((x) => x.by).length}/{game.sites.length}곳 · {W ? '지도 위 진짜 그 자리에 있어요' : '부대가 닿으면 힘을 얻어요'}</small></div>
          <div className="rg-sites">{game.sites.map((x) => { const kn = W || siteKnown(game, x); return <button key={x.k} className={x.by ? 'got' : ''} onClick={() => { setOpen(false); onFocus(x.tile); }}><img src={`art:site|${x.k}|${kn ? 's' : 's0'}`} width={300} height={200} alt="" /><b>{x.by ? '✓ ' : ''}{kn ? SITES[x.k].name : '?'}</b><small>{!kn ? '안개 속' : SITES[x.as || x.k].gift.replace(/ \(.*\)/, '')}</small>{W && !x.by && <small className="at">{SITES[x.k].at.split(' · ')[0]}</small>}</button>; })}</div></>}
        <div className="rg-h">갈래 모으기 <small className="muted">같은 갈래 두 장·넉 장·여섯 장에 덤이 붙어요</small></div>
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
  const choose = (i, e) => { if (sel !== null || performance.now() - born.current < 350) return; setSel(i); onFx?.(e?.clientX, e?.clientY); const x = newSet(r, o.opts[i]), S = SCHOOLS[CARDS[o.opts[i]].sch]; if (x) onSet?.(x[1], `${S.name} 갈래 ${{ 2: '두', 4: '넉', 6: '여섯' }[x[0]] || x[0]} 장을 모았습니다`, S.color, x[0] >= 6); tm.current = setTimeout(() => onPick(i), 520); }; // 펼쳐지는 동안의 헛누름은 무시
  return createPortal(
    <div className="modal-bg cp-bg" role="dialog" aria-modal="true" aria-label="천명 카드">
      <div className="cp-top"><h2>천명 카드</h2><span>{o.why}</span></div>
      {game.turn === 1 && <div className="cp-tip">{r.world ? <>🏳️ <b>도읍</b>을 빼앗으면 그 나라의 나머지 성도 따라 항복해요. 성 {r.goal}곳을 모으면 천하 결전!</> : r.unify ? <>👑 {runEnd(game)}순 안에 <b>천하통일</b>하면 승리! 성 {r.goal}곳을 모으면 천하 결전이 와요.</> : <>⏳ {RUN}순 뒤 성 <b>{r.goal}곳</b>이면 승리! 카드는 {CARD_EVERY}순마다 와요.</>}{fogOn(game) ? ' 어두운 곳은 부대를 보내면 밝아져요.' : ''}</div>}
      <div className={'cp-cards n' + o.opts.length + (sel !== null ? ' done' : '')}>
        {o.opts.map((id, i) => { const c = CARDS[id], k = r.cards[id] || 0, S = SCHOOLS[c.sch], set = newSet(r, id); return (
          <button key={id} className={`cp-card r${c.rare || 1}` + (sel === i ? ' on' : sel !== null ? ' off' : '')} onClick={(e) => choose(i, e)}>
            <span className="cp-art" style={{ background: S.color }}><em style={{ background: S.color }}>{S.name}</em>{c.rare > 1 && <u>{RARE[c.rare]}</u>}<i>{c.icon}</i></span>
            <b>{c.name}</b>
            {k > 0 && <span className="cp-k">×{k} → ×{k + 1}</span>}
            <span className="cp-d">{c.desc.split(', ').map((x) => <span key={x}>{x}</span>)}</span>
            {hint[i] && <span className="cp-now">{hint[i]}</span>}
            {set && <span className="cp-set"><b>✨ {S.name} {set[0]}장 「{set[1]}」</b><span>{set[2]}</span></span>}
          </button>); })}
      </div>
      <SchoolBar r={r} />
      {Object.keys(r.cards).length < 3 && <small className="sc-tip">같은 갈래를 두 장·넉 장·여섯 장 모을 때마다 덤이 붙어요</small>}
      {nx && <div className="cp-nx">{nx.icon} {nx.in}순 뒤 고비 <b>{nx.name}</b></div>}
      <div className="cp-btns">
        <button disabled={r.reroll <= 0 || sel !== null} onClick={onReroll}>🎲 다시 뽑기 {r.reroll}</button>
        <button disabled={sel !== null} onClick={onClose}>지도 먼저 보기</button>
      </div>
    </div>,
    document.body,
  );
}

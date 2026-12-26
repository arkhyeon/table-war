import { useEffect, useRef, useState } from 'react';
import { document, window, createPortal } from '../gl/host.js';
import { fogOn, sightOf } from '../game/hex14.js';
import { fmtTroops } from '../game/format.js';
import { CARDS, CRISES, ORIGINS, RUN, CARD_EVERY, cityN, nextCrisis } from '../game/hex14rogue.js';
import { UNLOCKS } from '../game/achievements.js';

// 카드 갈래마다 다른 빛깔 (그림 자리 바탕)
export const CAT = { 전쟁: '#a02c1e', 내정: '#3a7a38', 성: '#86683a', 인재: '#2b62a0', 외교: '#6d489e', 바로: '#b27a1c' };
export const CardIcon = ({ c, bg }) => <span className="cd-ic" style={{ background: bg || CAT[c.cat] || '#7d6036' }}>{c.icon}</span>;
// 명성 막대: 다음에 풀리는 카드·출신까지 얼마나 왔는지 (a → b 만큼 늘었으면 그 몫을 밝게)
export function Fame({ a, b = a }) {
  const next = UNLOCKS.find((u) => u.fame > b), lo = Math.max(0, ...UNLOCKS.filter((u) => u.fame <= a).map((u) => u.fame)), hi = next?.fame || b || 1, W = (v) => Math.max(0, Math.min(100, ((v - lo) / Math.max(1, hi - lo)) * 100));
  return <div className="res-fame"><div><span>✨ 명성 <b>{b}</b>{b > a && <em> +{b - a}</em>}</span><small>{next ? `${next.kind} 「${next.name}」까지 ${next.fame - b} 남음` : '모두 풀렸어요'}</small></div><div className="rf-bar"><i style={{ width: `${W(a)}%` }} />{b > a && <u style={{ left: `${W(a)}%`, width: `${Math.max(2, W(b) - W(a))}%` }} />}</div></div>;
}

// 난세 도전 상태 줄: 지난 순 · 목표 · 다음 고비. 누르면 자세히
export function RogueHud({ game, grid, Modal, onCards, onFocus }) {
  const [open, setOpen] = useState(false);
  const r = game.rogue, n = cityN(game), nx = nextCrisis(game), cur = r.cur && CRISES[r.cur.id];
  const near = nx && nx.in <= 3, raids = game.units.filter((u) => u.hunt === game.playerId), sight = open && fogOn(game) ? sightOf(game, grid) : null;
  return (
    <>
      <div className="rg-hud">
        <button className="rg-pill" onClick={() => setOpen(true)} aria-label="난세 도전 상태 자세히">
          <span>⏳<b>{Math.min(RUN, game.turn)}</b>/{RUN}</span>
          <span className={n >= r.goal ? 'ok' : ''}>🏯<b>{n}</b>/{r.goal}</span>
          {cur && !r.cur.calm ? <span className="bad">{cur.icon} {r.cur.until - game.turn}순 남음</span> : nx ? <span className={near ? 'bad' : ''}>{nx.icon} {nx.in}순 뒤</span> : null}
        </button>
        {r.offers.length > 0 && <button className="rg-pill rg-card" onClick={onCards}>🃏 고르기{r.offers.length > 1 ? ` ${r.offers.length}` : ''}</button>}
      </div>
      <Modal open={open} title={`🎲 난세 ${r.lv}단계 · ${Math.min(RUN, game.turn)}/${RUN}순`} onClose={() => setOpen(false)}>
        <div className="rg-line">🏯 {RUN}순이 끝날 때 성 <b>{r.goal}곳</b>이면 승리 <span className={n >= r.goal ? 'ok' : 'muted'}>(지금 {n}곳)</span></div>
        {cur && <div className={'rg-cr' + (r.cur.calm ? '' : ' now')}><b>{cur.icon} 지금: {cur.name}</b><small>{r.cur.calm ? '아무도 오지 않았어요. 이번 순만 지나면 넘긴 것으로 칩니다' : `${r.cur.until - game.turn}순 남음 · ${r.cur.id === 'last' ? `판이 끝날 때 성 ${r.goal}곳이면 승리` : '성을 하나도 안 잃고 넘기면 카드 한 장 더'}`}</small></div>}
        {raids.length > 0 && <div className="rg-raids">{raids.map((u) => sight && !sight[u.tile] ? <button key={u.id} className="sm" onClick={() => { setOpen(false); const c = game.castles[u.order?.id]; if (u.order?.kind === 'castle' && c) onFocus(c.tile); }}>🌫️ {game.generals[u.gens[0]]?.name} — 안개 속{u.order?.kind === 'castle' && game.castles[u.order.id] ? `, 노리는 성: ${game.castles[u.order.id].name}` : ''}</button> : <button key={u.id} className="sm" onClick={() => { setOpen(false); onFocus(u.tile); }}>📍 {game.generals[u.gens[0]]?.name} {fmtTroops(u.troops)}</button>)}</div>}
        {nx && <div className={'rg-cr' + (near ? ' now' : '')}><b>{nx.icon} {nx.in}순 뒤: {nx.name}</b><small>{nx.desc(game)}</small></div>}
        <div className="rg-h">내 카드 <small className="muted">다음 카드까지 {CARD_EVERY - ((game.turn - 1) % CARD_EVERY)}순</small></div>
        <div className="rg-mine">
          <div className="cd-row"><CardIcon c={ORIGINS[r.origin]} /><span><b>{ORIGINS[r.origin].name}<small className="cd-k">출신</small></b><small>{ORIGINS[r.origin].desc}</small></span></div>
          {Object.entries(r.cards).map(([id, k]) => { const c = CARDS[id], off = c.when && !c.when(game); return <div key={id} className={'cd-row' + (off ? ' off' : '')}><CardIcon c={c} /><span><b>{c.name}{k > 1 ? ` ×${k}` : ''}<small className="cd-k">{c.cat}</small></b><small>{k > 1 ? '한 장마다 ' : ''}{c.desc}{off ? ' (지금은 조건이 안 맞음)' : ''}</small></span></div>; })}
        </div>
      </Modal>
    </>
  );
}

// 천명 카드 고르기: 화면 가운데에 카드를 세워 펼침. 누르면 그 카드가 떠오르고 나머지는 물러남
export function CardPick({ game, onPick, onReroll, onClose, onFx }) {
  const r = game.rogue, o = r.offers[0], [sel, setSel] = useState(null), born = useRef(0), tm = useRef(null), key = o?.opts.join();
  useEffect(() => { born.current = performance.now(); setSel(null); }, [key]);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', k, true); return () => { window.removeEventListener('keydown', k, true); clearTimeout(tm.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!o) return null;
  const nx = nextCrisis(game);
  const choose = (i, e) => { if (sel !== null || performance.now() - born.current < 350) return; setSel(i); onFx?.(e?.clientX, e?.clientY); tm.current = setTimeout(() => onPick(i), 520); }; // 펼쳐지는 동안의 헛누름은 무시
  return createPortal(
    <div className="modal-bg cp-bg" role="dialog" aria-modal="true" aria-label="천명 카드">
      <div className="cp-top"><h2>천명 카드</h2><span>{o.why}</span></div>
      {game.turn === 1 && <div className="cp-tip">⏳ {RUN}순 뒤 성 <b>{r.goal}곳</b>이면 승리! 카드는 {CARD_EVERY}순마다 와요.{fogOn(game) ? ' 어두운 곳은 부대를 보내면 밝아져요.' : ''}</div>}
      <div className={'cp-cards n' + o.opts.length + (sel !== null ? ' done' : '')}>
        {o.opts.map((id, i) => { const c = CARDS[id], k = r.cards[id] || 0; return (
          <button key={id} className={'cp-card' + (sel === i ? ' on' : sel !== null ? ' off' : '')} onClick={(e) => choose(i, e)}>
            <span className="cp-art" style={{ background: CAT[c.cat] }}><em>{c.cat}</em><i>{c.icon}</i></span>
            <b>{c.name}</b>
            {k > 0 && <span className="cp-k">×{k} → ×{k + 1}</span>}
            <span className="cp-d">{c.desc.split(', ').map((x) => <span key={x}>{x}</span>)}</span>
          </button>); })}
      </div>
      {nx && <div className="cp-nx">{nx.icon} {nx.in}순 뒤 고비 <b>{nx.name}</b></div>}
      <div className="cp-btns">
        <button disabled={r.reroll <= 0 || sel !== null} onClick={onReroll}>🎲 다시 뽑기 {r.reroll}</button>
        <button disabled={sel !== null} onClick={onClose}>지도 먼저 보기</button>
      </div>
    </div>,
    document.body,
  );
}

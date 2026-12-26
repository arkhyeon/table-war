import { useState } from 'react';
import { fogOn, sightOf } from '../game/hex14.js';
import { fmtTroops } from '../game/format.js';
import { CARDS, CRISES, ORIGINS, RUN, CARD_EVERY, cityN, nextCrisis } from '../game/hex14rogue.js';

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
          {cur ? <span className="bad">{cur.icon} {r.cur.until - game.turn}순 남음</span> : nx ? <span className={near ? 'bad' : ''}>{nx.icon} {nx.in}순 뒤</span> : null}
        </button>
        {r.offers.length > 0 && <button className="rg-pill rg-card" onClick={onCards}>🃏 고르기{r.offers.length > 1 ? ` ${r.offers.length}` : ''}</button>}
      </div>
      <Modal open={open} title={`🎲 난세 ${r.lv}단계 · ${Math.min(RUN, game.turn)}/${RUN}순`} onClose={() => setOpen(false)}>
        <div className="rg-line">🏯 {RUN}순이 끝날 때 성 <b>{r.goal}곳</b>이면 승리 <span className={n >= r.goal ? 'ok' : 'muted'}>(지금 {n}곳)</span></div>
        {cur && <div className="rg-cr now"><b>{cur.icon} 지금: {cur.name}</b><small>{r.cur.until - game.turn}순 남음 · 성을 하나도 안 잃고 넘기면 카드 한 장 더</small></div>}
        {raids.length > 0 && <div className="rg-raids">{raids.map((u) => sight && !sight[u.tile] ? <button key={u.id} className="sm" onClick={() => { setOpen(false); const c = game.castles[u.order?.id]; if (u.order?.kind === 'castle' && c) onFocus(c.tile); }}>🌫️ {game.generals[u.gens[0]]?.name} — 안개 속{u.order?.kind === 'castle' && game.castles[u.order.id] ? `, 노리는 성: ${game.castles[u.order.id].name}` : ''}</button> : <button key={u.id} className="sm" onClick={() => { setOpen(false); onFocus(u.tile); }}>📍 {game.generals[u.gens[0]]?.name} {fmtTroops(u.troops)}</button>)}</div>}
        {nx && <div className={'rg-cr' + (near ? ' now' : '')}><b>{nx.icon} {nx.in}순 뒤: {nx.name}</b><small>{nx.desc(game)}</small></div>}
        <div className="rg-h">내 카드 <small className="muted">다음 카드까지 {CARD_EVERY - ((game.turn - 1) % CARD_EVERY)}순</small></div>
        <div className="rg-mine">
          <div><b>{ORIGINS[r.origin].icon} {ORIGINS[r.origin].name}</b><small>{ORIGINS[r.origin].desc}</small></div>
          {Object.entries(r.cards).map(([id, k]) => <div key={id} className={CARDS[id].when && !CARDS[id].when(game) ? 'off' : ''}><b>{CARDS[id].icon} {CARDS[id].name}{k > 1 ? ` ×${k}` : ''}</b><small>{CARDS[id].desc}{CARDS[id].when && !CARDS[id].when(game) ? ' (지금은 조건이 안 맞음)' : ''}</small></div>)}
        </div>
      </Modal>
    </>
  );
}

export function CardPick({ game, Modal, onPick, onReroll, onClose }) {
  const r = game.rogue, o = r.offers[0];
  if (!o) return null;
  const nx = nextCrisis(game);
  return (
    <Modal open title={`🃏 천명 카드 — ${o.why}`} onClose={onClose}>
      {game.turn === 1 && <div className="rg-line">⏳ {RUN}순 뒤 성 <b>{r.goal}곳</b>이면 승리! 카드는 {CARD_EVERY}순마다 옵니다.{fogOn(game) ? ' 어두운 곳은 부대를 보내면 밝아져요.' : ''}</div>}
      {nx && <div className="rg-line muted">{nx.icon} {nx.in}순 뒤 고비: <b>{nx.name}</b></div>}
      <div className="offer-opts">
        {o.opts.map((id, i) => { const c = CARDS[id], k = r.cards[id] || 0; return (
          <button key={id} className="offer-opt rg-opt" onClick={(e) => onPick(i, e)}>
            <span className="rg-ic">{c.icon}</span>
            <span><span className="oo-top"><b>{c.name}{k ? ` ×${k + 1}` : ''}</b><span className="oo-kind">{c.cat}{k ? ' · 겹치면 효과가 더해져요' : ''}</span></span><span className="oo-desc">{c.desc}</span></span>
          </button>); })}
      </div>
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}>
        <button disabled={r.reroll <= 0} onClick={onReroll}>🎲 다시 뽑기 ({r.reroll})</button>
        <button onClick={onClose}>지도 먼저 보기</button>
      </div>
    </Modal>
  );
}

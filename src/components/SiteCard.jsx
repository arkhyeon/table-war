import { useMemo } from 'react';
import { SITES, siteKnown, sitePlan, siteWhy } from '../game/hex14sites.js';
import { gensOf, enemy, fogOn, sightOf } from '../game/hex14.js';
import { pathDays } from '../game/hex14reach.js';

// 지도에서 기연을 눌렀을 때: 그림엽서, 짧은 이야기, 닿으면 얻는 것, 「부대 보내기」
export default function SiteCard({ game, grid, x, busy, onSend }) {
  const S = SITES[x.k], kn = siteKnown(game, x), pid = game.playerId, going = game.units.find((u) => u.nation === pid && u.order?.kind === 'tile' && u.order.id === x.tile);
  const P = useMemo(() => (x.by || going || busy ? null : sitePlan(game, grid, x)), [game, x.k, busy]); // eslint-disable-line react-hooks/exhaustive-deps
  const see = fogOn(game) ? sightOf(game, grid) : null, foe = !x.by && game.units.find((u) => enemy(game, pid, u.nation) && (!see || see[u.tile]) && grid.dist(u.tile, x.tile) <= 4);
  return (
    <div className="card site-card">
      <img className="st-pic" src={`art:site|${x.k}|${kn ? 'l' : 'l0'}`} width={760} height={400} alt="" />
      <h3>{kn ? S.name : '수상한 빛'} <small className="muted">{kn ? S.at : '안개 속'}</small></h3>
      <div className="st-say">{kn ? S.say : '안개 너머로 금빛이 새어 나옵니다. 어렴풋한 그림자만 보일 뿐, 가까이 가 봐야 알 수 있습니다.'}</div>
      <div className={'st-gift' + (x.by ? ' got' : '')}><small>{x.by ? `${x.by}순에 얻음` : '닿으면'}</small><b>{!kn ? '???' : x.as ? `${SITES[x.as].name}의 힘 — ${SITES[x.as].gift}` : S.gift}</b></div>
      {!x.by && (going ? <div className="st-go muted">🚩 {gensOf(game, going.gens)[0]?.name} 부대가 가는 중 — {pathDays(game, grid, going) || 1}일 남음</div>
        : <button className="primary st-go" disabled={busy || !P} onClick={onSend}>{P ? <>🚩 {P.name} 보내기 <small>{P.u ? '들에 있는 부대' : `${P.c.name}에서 병사 1천`} · {P.days}일쯤</small></> : busy ? '날이 가는 중이에요' : siteWhy(game, grid, x)}</button>)}
      {foe && <div className="st-warn">⚠️ 가까이에 {gensOf(game, foe.gens)[0]?.name || '적'} 부대가 있어요</div>}
    </div>
  );
}

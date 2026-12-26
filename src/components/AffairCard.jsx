import { AFFAIRS, BOON, affairCost, affairName, canPay } from '../game/hex14affairs.js';
import { fmtGold, fmtTroops } from '../game/format.js';
import { fixJosa } from '../game/josa.js';
import { portraitURL } from '../game/portrait.js';

// 사건 창: 그림·이야기·보기 단추 (치를 값은 오른쪽, 얻는 것은 아래 줄)
export function AffairCard({ game, onPick, onClose }) {
  const f = game.affair, A = AFFAIRS[f?.id]; if (!A) return null;
  const who = (A.who?.(game, f.x) || []).map((id) => game.generals[id]).filter(Boolean);
  return (
    <div className="h14-over" style={{ fontSize: 15, fontWeight: 'normal' }}>
      <div className="card event-card affair">
        <div className="ev-art" style={{ background: f.id === 'boss' ? '#8a2f1c' : '#5a4a86' }}>{who.length ? who.map((g) => <span key={g.id} className="ev-face"><img src={portraitURL(g, game.nations[g.nation]?.color)} alt="" width={64} height={64} /><small>{g.name}</small></span>) : <span className="ev-ic">{A.icon}</span>}</div>
        <h3>{A.name}</h3>
        <div className="ev-tx">{fixJosa(A.text(game, f.x))}</div>
        <div className="af-opts">
          {A.opts.map((o, i) => { const c = affairCost(o, f.x), gain = o.gain?.(game, f.x); return (
            <button key={i} className={'af-opt' + (o.bad ? ' bad' : '')} disabled={!canPay(game, c)} onClick={() => onPick(i)}>
              <span className="af-top"><b>{fixJosa(affairName(o, game, f.x))}</b>{c.gold > 0 && <em className={game.nations[game.playerId].gold < c.gold ? 'no' : ''}>💰 {fmtGold(c.gold)}</em>}{c.food > 0 && <em className={game.nations[game.playerId].food < c.food ? 'no' : ''}>🌾 {fmtTroops(c.food)}</em>}</span>
              {gain && <small>{fixJosa(gain)}</small>}
            </button>); })}
        </div>
        <button className="sm af-later" onClick={onClose}>🗺️ 지도 먼저 보기</button>
      </div>
    </div>
  );
}

// 사건으로 얻어 몇 순 동안 가는 효과와 갚을 돈 (세력 탭)
export function Boons({ game }) {
  const L = [...(game.boons || []).map((b) => ['⏳', b.name, BOON[b.k]?.(b.v), b.till - game.turn]), ...(game.debts || []).map((d) => ['💸', d.name, `금 ${d.gold > 0 ? '+' : '−'}${fmtGold(Math.abs(d.gold))}`, d.turn - game.turn])];
  if (!L.length) return null;
  return <div className="sec"><div className="sec-h">⏳ 이어지는 일</div>{L.map(([ic, n, t, left], i) => <div key={i} className="boon-row"><span>{ic}</span><b>{n}</b><span>{t}</span><small>{left}순 {ic === '💸' ? '뒤' : '남음'}</small></div>)}</div>;
}

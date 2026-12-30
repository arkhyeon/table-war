// 적장이 일기토를 청해 왔을 때: 두 장수의 무력을 견주어 보고 승낙·거절만 고름 (싸우는 장면은 DuelView, 묻지 않게 하는 것은 설정에)
import { useEffect, useMemo } from 'react';
import { duelCase, duelPow } from '../game/hex14extra.js';
import { portraitURL } from '../game/portrait.js';
import { Val } from './Num.jsx';

export default function DuelAsk({ game, onAnswer }) {
  const q = useMemo(() => duelCase(game), [game]);
  useEffect(() => { if (!q) onAnswer(false); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps -- 묻는 사이 부대가 사라졌으면 그냥 넘어감 (창은 안 뜨는데 대답을 기다리느라 판이 멈췄음)
  if (!q) return null;
  const man = (g, nid, cls) => { const col = game.nations[nid]?.color, up = Math.round(duelPow(game, g, nid)) - g.war; return ( // up: 맹장·무쌍 같은 특성이 겨룰 때 더해 주는 무력
    <div className={'da-man ' + cls}><img src={portraitURL(g, col)} alt="" width={104} height={104} style={{ borderColor: col }} /><b>{g.name}</b><small>무력</small><span className="da-war"><Val v={g.war} />{up > 0 && <em>+{up}</em>}</span></div>); };
  return (
    <div className="h14-over" style={{ fontSize: 15, fontWeight: 'normal' }}>
      <div className="card event-card duel-ask">
        <h2 className="da-title">일기토</h2>
        <div className="da-art">{man(q.me, q.mu.nation, 'me')}<em className="da-vs">對</em>{man(q.foe, q.fu.nation, 'foe')}</div>
        <div className="da-btns"><button className="da-no" onClick={() => onAnswer(false)}>거절</button><button className="da-yes" onClick={() => onAnswer(true)}>⚔️ 승낙</button></div>
      </div>
    </div>
  );
}

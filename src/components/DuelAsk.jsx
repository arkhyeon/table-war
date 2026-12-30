// 적장이 일기토를 청해 왔을 때: 승낙할지 거절할지 고르는 창 (싸우는 장면은 DuelView)
import { useEffect, useMemo, useState } from 'react';
import { duelCase, duelOdds, REFUSE } from '../game/hex14extra.js';
import { portraitURL } from '../game/portrait.js';
import { fixJosa } from '../game/josa.js';
import { setPref } from '../prefs.js';

export default function DuelAsk({ game, onAnswer }) {
  const q = useMemo(() => duelCase(game), [game]), o = useMemo(() => duelOdds(game), [game]), [auto, setAuto] = useState(false);
  useEffect(() => { if (!q) onAnswer(false); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps -- 묻는 사이 부대가 사라졌으면 그냥 넘어감 (창은 안 뜨는데 대답을 기다리느라 판이 멈췄음)
  if (!q) return null;
  const say = (yes) => { if (auto) setPref('duelAsk', false); onAnswer(yes); };
  const man = (g, nat, cls) => { const tr = (g.traits || []).filter(([t]) => t === '맹장' || t === '무쌍').map(([t, l]) => t + (t === '맹장' ? 'ⅠⅡⅢ'[l - 1] || '' : '')).join(' · '); return (
    <div className={'da-man ' + cls}><img src={portraitURL(g, nat?.color)} alt="" width={76} height={76} style={{ borderColor: nat?.color }} /><b>{g.name}</b><small>{nat?.name}{tr && ` · ${tr}`}</small><span className="da-war"><i>무력</i>{g.war}</span></div>); };
  return (
    <div className="h14-over" style={{ fontSize: 15, fontWeight: 'normal' }}>
      <div className="card event-card duel-ask">
        <div className="da-art">{man(q.me, game.nations[q.mu.nation], 'me')}<em className="da-vs">對</em>{man(q.foe, game.nations[q.fu.nation], 'foe')}</div>
        <div className="ev-tx">{fixJosa(`적장 ${q.foe.name}이(가) 말을 몰고 나와 일기토를 청합니다.`)}</div>
        <div className="da-odds" aria-label="승산"><i className="w" style={{ flexGrow: o.win }} /><i className="d" style={{ flexGrow: o.draw }} /><i className="l" style={{ flexGrow: o.lose }} /></div>
        <div className="da-legend"><span className="w">이김 <b>{o.win}%</b></span><span>비김 <b>{o.draw}%</b></span><span className="l">짐 <b>{o.lose}%</b></span></div>
        <div className="af-opts">
          <button className="af-opt" onClick={() => say(true)}><span className="af-top"><b>⚔️ 승낙한다</b></span><small className="da-if">이기면 우리 사기 +20 · 적 사기 −30, 지면 그 반대{o.risk > 0 && <> · <u>장수를 잃을 위험 {o.risk}%</u></>}</small></button>
          <button className="af-opt bad" onClick={() => say(false)}><span className="af-top"><b>🛡️ 받지 않는다</b></span><small>우리 사기 −{-REFUSE[0]} · 적 사기 +{REFUSE[1]}</small></button>
        </div>
        <label className="da-auto"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> 다음부터는 묻지 않고 알아서 정하기</label>
      </div>
    </div>
  );
}

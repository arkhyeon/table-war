import { useMemo } from 'react';
import { seatInfo, HARDNESS, WORLD_DIFF } from '../game/worldStart.js';
import { cityN } from '../game/hex14rogue.js';
import { powerOf } from '../game/hex14gov.js';
import { fmtTroops } from '../game/format.js';
import { fixJosa } from '../game/josa.js';
import { sfx } from '../audio.js';

// 세계 정복: 지도 위에서 시작할 성 고르기. 지도는 그대로 밀고 벌리며 둘러보고, 성을 누르면 아래 칸에 둘레 나라와 어려움이 나옴
const LANDS = [['동아시아', 114, 34], ['동남아', 107, 13], ['인도', 79, 21], ['중앙아시아', 66, 42], ['중동', 43, 32], ['유럽', 14, 48], ['아프리카', 20, 4], ['북미', -96, 40], ['남미', -60, -14], ['오세아니아', 138, -24]];
export default function WorldPick({ game, grid, id, onFly, onPick, onStart, onBack }) {
  const info = useMemo(() => seatInfo(game, grid), [game, grid]);
  const c = id == null ? null : game.castles[id], q = c && info.get(c.id), N = c && c.owner !== null ? game.nations[c.owner] : null, n = N ? cityN(game, N.id) : 0;
  const lucky = () => { const L = game.castles.filter((x) => (info.get(x.id)?.hard ?? 9) <= 1 && x.id !== id); sfx('dice'); onPick(L[Math.floor(Math.random() * L.length)]); };
  return (
    <>
      <div className="wp-top">
        <div className="wp-head"><button onClick={onBack} aria-label="뒤로">←</button><span><b>시작할 성을 고르세요</b><small>{WORLD_DIFF[game.picking.diff]?.name} · 나라 {game.nations.filter((x) => x.alive && !x.horde).length}곳이 세계를 나눠 갖고 있어요</small></span></div>
        <div className="wp-lands"><button className="wp-luck" onClick={lucky}>🎲 골라 줘</button>{LANDS.map(([nm, lon, lat]) => <button key={nm} onClick={() => onFly(lon, lat)}>{nm}</button>)}</div>
      </div>
      <div className="wp-card">
        {!c || !q ? <div className="wp-none"><b>지도를 밀고 벌려 둘러보다가 성을 누르세요</b><small>어느 나라의 성이든, 도읍이라도 괜찮아요. 고른 성이 내 도읍이 됩니다.</small></div> : (
          <>
            <div className="wp-name"><b>{c.capital ? '♛ ' : ''}{c.name}</b>{c.port && <small>⚓ 항구</small>}<em style={{ background: HARDNESS[q.hard][1] }}>{HARDNESS[q.hard][0]}</em></div>
            <div className="wp-own">{N ? <><span className="chip" style={{ background: N.color }} /><span><b>{N.name}의 {c.capital ? '도읍' : '성'}</b><small>{n > 1 ? '빼앗긴 나라는 남은 성으로 물러나 우리를 미워해요' : '하나뿐인 성이라 이 나라는 사라져요'}</small></span></> : <span><b>주인 없는 고을</b><small>누구의 미움도 사지 않아요</small></span>}</div>
            <div className="wp-near">{q.foes.length ? q.foes.slice(0, 4).map((f) => { const x = game.nations[f.id]; return <span key={f.id}><span className="chip" style={{ background: x.color }} /><b>{x.name}</b><small>성 {cityN(game, f.id)} · {fmtTroops(powerOf(game, f.id))} · {f.d}칸</small></span>; }) : <span className="wide"><small>가까이에 아무 나라도 없는 외딴 땅이에요. 안전하지만 뻗어 나가는 데 오래 걸려요.</small></span>}</div>
            <button className="primary" data-snd="day" onClick={() => onStart(c.id)}>{fixJosa(`${c.name}에서 시작`)} ▶</button>
          </>)}
        <div className="wp-key">{HARDNESS.map(([nm, col]) => <span key={nm}><i style={{ background: col }} />{nm}</span>)}</div>
      </div>
    </>
  );
}

import { ACHIEVEMENTS, UNLOCKS } from '../game/achievements.js';
import { CARDS } from '../game/hex14rogue.js';
import { portraitURL } from '../game/portrait.js';
import { fmtTroops } from '../game/format.js';

// 순마다 성 수: 우리(굵은 선)와 그때의 1등 나라(가는 선)
function Graph({ hist, color, goal }) {
  if (!hist || hist.length < 3) return null;
  const W = 300, H = 84, top = Math.max(4, goal || 0, ...hist.map((h) => Math.max(h[0], h[1])));
  const pt = (k) => hist.map((h, i) => `${((i / (hist.length - 1)) * W).toFixed(1)},${(H - 4 - (h[k] / top) * (H - 10)).toFixed(1)}`).join(' ');
  return (
    <div className="res-graph">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="순마다 성 수">
        {goal && <line x1="0" x2={W} y1={H - 4 - (goal / top) * (H - 10)} y2={H - 4 - (goal / top) * (H - 10)} className="g-goal" />}
        <polyline points={pt(1)} className="g-top" />
        <polyline points={pt(0)} style={{ stroke: color }} className="g-me" />
      </svg>
      <small><i style={{ background: color }} /> 우리 성 <i className="k-top" /> 가장 큰 다른 나라{goal ? <> <i className="k-goal" /> 목표 {goal}</> : null}</small>
    </div>
  );
}

export default function Result({ game, onExit, onContinue }) {
  const r = game.result, me = game.nations[game.playerId], o = game.over, rg = game.rogue;
  const other = o.winner !== null && o.winner !== game.playerId ? game.nations[o.winner]?.name : null;
  const title = r.win ? (rg ? `🏆 난세 ${rg.lv}단계 승리!` : '🏆 천하통일!') : o.held ? '🏯 끝까지 버팀' : other ? `${other} 천하통일` : '💀 멸망';
  const next = UNLOCKS.find((u) => u.fame > r.fame[1]);
  return (
    <div className="h14-over res-over">
      <div className="res">
        <div className="res-head">
          <span className={`res-grade g${r.grade}`}>{r.grade}</span>
          <div><b>{title}</b><small className="muted">{me.name} · {rg ? Math.min(48, game.turn - 1) : game.turn}순{o.held ? ` · 성 ${rg.goal}곳에 모자랐어요` : ''}</small></div>
          <div className="res-score"><b>{r.score.toLocaleString()}</b><small className={r.record ? 'hl' : 'muted'}>{r.record ? '최고 기록!' : `최고 ${r.best.toLocaleString()}`}</small></div>
        </div>
        {!r.win && !o.held && !other && <div className="muted res-note">나라를 잃었지만 겪은 만큼 명성이 남습니다.</div>}
        {r.win && !rg && !o.final && <div className="muted res-note">성의 80%를 차지했습니다. 남은 나라까지 계속 싸울 수도 있습니다.</div>}
        <Graph hist={game.hist} color={me.color} goal={rg?.goal} />
        <div className="res-rows">{r.rows.map(([k, v]) => <span key={k}>{k}<b>+{v.toLocaleString()}</b></span>)}{r.mult !== 1 && <span>{rg ? `난세 ${rg.lv}단계` : '난이도'}<b>×{r.mult}</b></span>}</div>
        {r.heroes.length > 0 && (
          <div className="res-heroes">{r.heroes.map((id, i) => { const g = game.generals[id]; return g ? <span key={id}><img src={portraitURL(g, me.color)} alt="" width={40} height={40} /><b>{i === 0 ? '🥇 ' : ''}{g.name}</b><small className="muted">공적 {fmtTroops(g.merit)}</small></span> : null; })}</div>
        )}
        {rg && Object.keys(rg.cards).length > 0 && <div className="res-cards">{Object.entries(rg.cards).map(([id, n]) => <span key={id} className="tag">{CARDS[id].icon} {CARDS[id].name}{n > 1 ? ` ×${n}` : ''}</span>)}</div>}
        {r.news.map((id) => { const a = ACHIEVEMENTS.find((x) => x.id === id); return <div key={id} className="res-new">{a.icon} 업적 달성! <b>{a.name}</b> <small>{a.desc}</small></div>; })}
        {r.unlocks.map(([ic, name, kind, desc]) => <div key={name} className="res-new">{ic} 새 {kind}! <b>{name}</b> <small>{desc}</small></div>)}
        {r.fame[1] > r.fame[0] && <div className="res-fame">✨ 명성 {r.fame[0]} → <b>{r.fame[1]}</b>{next && <small className="muted"> · {next.fame - r.fame[1]} 더 쌓으면 {next.kind} 「{next.name}」</small>}</div>}
        <div className="row res-btns">
          {r.win && !rg && !o.final && <button onClick={onContinue}>계속 진행</button>}
          <button onClick={() => onExit()}>메인 화면</button>
          {rg && <button className="primary" onClick={() => onExit('rogue')}>한 판 더 ▶</button>}
        </div>
      </div>
    </div>
  );
}

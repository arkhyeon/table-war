import { useEffect, useRef, useState } from 'react';
import { ACHIEVEMENTS } from '../game/achievements.js';
import { CARDS, CRISES, CRISIS_AT, LEVELS, runEnd, cityN } from '../game/hex14rogue.js';
import { portraitURL } from '../game/portrait.js';
import { fmtTroops } from '../game/format.js';
import { fixJosa } from '../game/josa.js';
import { setPref } from '../prefs.js';
import { color, view } from '../gl/css.js';
import { CardIcon, Fame } from './RogueHud.jsx';
import Chest from './Chest.jsx';
import { Grow, lab } from './Band.jsx';
import { STATS, nextStep } from '../game/band.js';
import { WORLD_DIFF } from '../game/worldStart.js';
import { loadBand } from '../storage.js';
import { FIELDS, FIELD_IDS, aim, byCities, endText } from '../game/hex14field.js';

// 나라 색이 어두우면 어두운 바탕에서도 선이 보이게 밝힘 (명암비 4까지)
const lum = (c) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const bright = (s) => { let c = (color(s) || [200, 180, 120]).slice(0, 3); for (let i = 0; i < 30 && (lum(c) + 0.05) / 0.0565 < 4; i++) c = c.map((v) => Math.round(v + (255 - v) * 0.1)); return `rgb(${c.join(',')})`; };

// 점수가 0부터 차오름
function Count({ to, wait }) {
  const [v, setV] = useState(view.reduce ? to : 0);
  useEffect(() => {
    if (view.reduce) return undefined; let id; const t0 = performance.now() + wait;
    const f = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / 1000)); setV(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
  }, [to]); // eslint-disable-line react-hooks/exhaustive-deps
  return v.toLocaleString();
}

// 순마다 성 수: 우리(굵은 선)와 그때의 1등 나라(회색 선). 짚으면 그 순의 수, 난세면 고비가 온 때도 표시
function Graph({ hist, me, rg }) {
  const [at, setAt] = useState(null), box = useRef(null), goal = rg?.unify || byCities({ rogue: rg }) ? rg?.goal : null, gn = rg?.unify ? '결전' : '목표';
  if (!hist || hist.length < 3) return null;
  const n = hist.length, col = bright(me.color), max = Math.max(4, goal || 0, ...hist.map((h) => Math.max(h[0], h[1]))) * 1.1, last = hist[n - 1];
  const X = (i) => (i / (n - 1)) * 100, Y = (v) => 100 - (v / max) * 100, line = (k) => hist.map((h, i) => `${X(i).toFixed(2)},${Y(h[k]).toFixed(2)}`).join(' ');
  const move = (e) => { const r = box.current?.getBoundingClientRect(); if (r) setAt(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1))))); };
  const near = (a, b) => Math.abs(Y(a) - Y(b)) < 15, h = at === null ? null : hist[at], step = max > 40 ? 20 : max > 18 ? 10 : 5, grid = []; for (let v = step; v < max; v += step) grid.push(v);
  return (
    <div className="res-graph">
      <div className="rg-plot" ref={box} onPointerDown={move} onPointerMove={(e) => (e.pointerType === 'mouse' || at !== null) && move(e)} onPointerLeave={() => setAt(null)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`순마다 성 수: 우리는 ${last[0]}곳으로 끝남`}>
          {grid.map((v) => <line key={v} x1="0" x2="100" y1={Y(v)} y2={Y(v)} className="g-grid" />)}
          <line x1="0" x2="100" y1="100" y2="100" className="g-grid" />
          {goal && <line x1="0" x2="100" y1={Y(goal)} y2={Y(goal)} className="g-goal" strokeWidth="1.5" strokeDasharray="6 4" />}
          <polygon points={`0,100 ${line(0)} 100,100`} style={{ fill: col, stroke: 'none' }} opacity="0.13" />
          <polyline points={line(1)} className="g-top" strokeWidth="1.8" />
          <polyline points={line(0)} style={{ stroke: col }} strokeWidth="2.4" />
          {h && <line x1={X(at)} x2={X(at)} y1="0" y2="100" className="g-at" />}
        </svg>
        {grid.map((v) => !(goal && near(v, goal)) && <small key={v} className="g-y" style={{ top: `${Y(v)}%` }}>{v}</small>)}
        <i className="g-dot" style={{ left: '100%', top: `${Y(last[0])}%`, background: col }} />
        <b className="g-end" style={{ top: `${Y(last[0])}%` }}>{last[0]}</b>
        {goal && !near(goal, last[0]) && <span className="g-end" style={{ top: `${Y(goal)}%` }}>{gn} {goal}</span>}
        {!near(last[1], last[0]) && !(goal && near(last[1], goal)) && <span className="g-end" style={{ top: `${Y(last[1])}%` }}>{last[1]}</span>}
        {h && <><i className="g-dot" style={{ left: `${X(at)}%`, top: `${Y(h[0])}%`, background: col }} /><span className={'g-tip' + (at > n * 0.47 ? ' l' : '')} style={at > n * 0.47 ? { right: `${100 - X(at)}%` } : { left: `${X(at)}%` }}>{at + 1}순 · 우리 <b>{h[0]}</b> · 1등 <b>{h[1]}</b></span></>}
      </div>
      <div className="g-x"><small>1순</small>{rg && (rg.at || CRISIS_AT.map((t, i) => [t, rg.plan[i]])).map(([t, id]) => t <= n && CRISES[id] && <i key={t} style={{ left: `${X(t - 1)}%` }} data-tip={`${t}순: 고비 「${CRISES[id].name}」`}>{CRISES[id].icon}</i>)}<small>{n}순</small></div>
      <div className="g-key"><span><i style={{ background: col }} />{me.name}</span><span><i className="k-top" />그때 가장 큰 나라</span>{goal && <span><i className="k-goal" />{rg.unify ? `결전 문턱 ${goal}곳` : `목표 ${goal}곳`}</span>}</div>
    </div>
  );
}

const ROW_IC = [[/^성 /, '🏯'], [/고비/, '☄️'], [/순 버팀|순 만에/, '⏳'], [/목표 달성/, '🎯'], [/목표보다|목표 \+/, '⭐'], [/함락/, '🔥'], [/일기토/, '⚔️'], [/천하통일|천하 제패|세계 통일/, '👑'], [/결전|토벌/, '⚔️']];
const icOf = (k) => ROW_IC.find(([re]) => re.test(k))?.[1] || '⭐';

export default function Result({ game, onExit, onContinue }) {
  const [band, setBand] = useState(() => (game.result.band ? loadBand() : null)), [box, setBox] = useState(false), chest = band?.chest; // chest: 아직 안 연 보물 상자
  const r = game.result, me = game.nations[game.playerId], o = game.over, rg = game.rogue, n = cityN(game);
  useEffect(() => { if (rg && !rg.world && r.opened && rg.lv < LEVELS) setPref('rogueLv', rg.lv + 1); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- 이겨서 다음 단계가 열렸으면, 메인 화면으로 나가도 그 단계가 골라져 있게
  const A = rg ? aim(game) : null, fd = A && A.f !== 'land' ? FIELDS[A.f] : null; // 싸움터
  const more = r.win && !rg && (!o.final || !!o.boss); // 이긴 판을 이어서 둘 수 있나
  const other = o.winner !== null && o.winner !== game.playerId ? game.nations[o.winner]?.name : null;
  const title = r.win ? (rg ? (rg.world ? '세계 통일!' : rg.unify ? '천하통일!' : fd ? `${fd.name} 승리!` : `난세 ${rg.lv}단계 승리!`) : o.boss ? '천하 제패!' : '천하통일!') : A?.f === 'seal' && o.to ? '옥새를 놓침' : A?.f === 'giant' ? '패왕을 꺾지 못함' : A?.f === 'keep' && o.lost ? '도읍이 떨어짐' : o.held ? '끝까지 버팀' : other ? `${other} 천하통일` : '나라가 무너짐', tone = r.win ? 'win' : o.held ? 'held' : 'lost';
  const king = Object.values(game.generals).find((g) => g.nation === game.playerId && g.status === 'active' && g.ruler) || game.generals[r.heroes[0]];
  const news = [...r.news.map((id) => { const a = ACHIEVEMENTS.find((x) => x.id === id); return { icon: a.icon, bg: '#5b3f8c', name: a.name, kind: '업적', desc: a.desc }; }), ...r.unlocks.map(([icon, name, kind, desc]) => ({ icon, bg: kind === '카드' ? undefined : '#2b62a0', cat: Object.values(CARDS).find((c) => c.name === name)?.cat, name, kind: `새 ${kind}`, desc }))];
  return (
    <div className="h14-over res-over">
      <div className={'res ' + tone}>
        <div className="res-body">
          <div className="res-art">
            <div className="ra-score"><small>점수</small><b><Count to={r.score} wait={2300} /></b>{r.record ? <em>최고 기록!</em> : r.best > 0 && <i>최고 {r.best.toLocaleString()}</i>}</div>
            {king ? <span className="ev-face"><img src={portraitURL(king, me.color)} alt="" width={84} height={84} /><small>{king.ruler ? '♛ ' : ''}{king.name}</small></span> : <span className="ev-ic">🏯</span>}
            <span className={`res-grade g${r.grade}`} aria-label={`등급 ${r.grade}`}>{r.grade}</span>
          </div>
          <div className="res-head"><h2>{title}</h2><span>{me.name} · {rg ? Math.min(runEnd(game), game.turn - 1) : game.turn}순 · 성 {n}곳{rg && byCities(game) ? ` (목표 ${rg.goal})` : A?.f === 'seal' ? ` · 옥새 ${A.have}/${A.need}순` : ''}</span>
            {fd && <small>난세 {rg.lv}단계 · {endText(game, r.win)}</small>}
            {r.fields > 0 && <small className="res-fd">⭐ {rg.lv}단계 싸움터 <b>{r.fields}/{FIELD_IDS.length}</b> 이김{r.fields === FIELD_IDS.length ? ' — 모두 이겼습니다!' : ''}</small>}
            {r.win && rg?.unify && <small>{rg.world ? '성 하나에서 일어나 온 세계를 하나로 만들었습니다!' : '온 천하가 내 장수단 앞에 무릎을 꿇었습니다. 난세의 끝을 보았습니다!'}</small>}
            {!r.win && !o.held && !other && !fd && <small>{r.fame[1] > r.fame[0] ? '나라를 잃었지만 겪은 만큼 명성이 남습니다.' : '다음 판에는 가장 센 이웃과 정전부터 맺고, 빈틈이 난 성 하나를 노려 보세요.'}</small>}
            {r.win && !rg && !o.final && <small>성의 80%를 차지했습니다. 남은 나라까지 계속 싸울 수도 있습니다.</small>}
            {r.win && o.boss && <small>{fixJosa(`${o.boss}을(를) 무너뜨려 천하의 주인이 되었습니다. 이어서 남은 나라까지 통일할 수도 있습니다.`)}</small>}
          </div>
          <Graph hist={game.hist} me={me} rg={rg} />
          <div className="res-rows">{r.rows.map(([k, v]) => <span key={k}><i>{icOf(k)}</i><em>{k}</em><b>+{v.toLocaleString()}</b></span>)}{r.mult !== 1 && <span><i>🎲</i><em>{rg?.world ? `난이도 ${WORLD_DIFF[game.opts?.difficulty]?.name || ''}` : rg ? `난세 ${rg.lv}단계` : '난이도'}</em><b>×{r.mult}</b></span>}</div>
          {r.band?.length > 0 && <>
            <div className="sec-h">내 장수단</div>
            <div className="res-band">{r.band.map((m) => <span key={m.k}><img src={portraitURL(m, me.color)} alt="" width={52} height={52} /><span><b>{m.me ? '♛ ' : ''}{m.name}{m.lv[1] > m.lv[0] && <em>{m.lv[1]}단!</em>}</b><small>{m.hurt ? <i className="rb-hurt">🩹 크게 다침 · 5분 쉼</i> : `공적 +${fmtTroops(m.gain)}`}</small><Grow m={{ merit: m.merit, lv: m.lv[1] }} /></span><span className="rb-up">{m.up ? STATS.filter((k) => m.up[k]).map((k) => <i key={k}>{lab[k]} +{m.up[k]}</i>) : nextStep({ lv: m.lv[1] }) > m.merit ? <small>다음 단까지 {fmtTroops(nextStep({ lv: m.lv[1] }) - m.merit)}</small> : null}</span></span>)}</div>
          </>}
          {!(r.band && game.band?.solo) && r.heroes.length > 0 && <>
            <div className="sec-h">으뜸 공신</div>
            <div className="res-heroes">{r.heroes.map((id, i) => { const g = game.generals[id]; return g ? <span key={id}><img src={portraitURL(g, me.color)} alt="" width={58} height={58} /><i>{['🥇', '🥈', '🥉'][i]}</i><b>{g.name}</b><small>공적 {fmtTroops(g.merit - (g.meritAt || 0))}</small></span> : null; })}</div>
          </>}
          {rg && Object.keys(rg.cards).length > 0 && <>
            <div className="sec-h">모은 천명 카드</div>
            <div className="res-cards">{Object.entries(rg.cards).map(([id, k]) => <span key={id} data-tip={CARDS[id].desc}><CardIcon c={CARDS[id]} />{k > 1 && <i>×{k}</i>}<small>{CARDS[id].name}</small></span>)}</div>
          </>}
          {news.length > 0 && <>
            <div className="sec-h">새로 얻은 것</div>
            <div className="res-new">{news.map((x) => <div key={x.kind + x.name} className="cd-row"><CardIcon c={x} bg={x.bg} /><span><b>{x.name}<small className="cd-k">{x.kind}</small></b><small>{x.desc}</small></span></div>)}</div>
          </>}
          {r.jade?.length > 0 && <div className="res-jade"><b>💠 옥 <em>+{r.jade.reduce((a, x) => a + x[1], 0)}</em></b><span>{r.jade.map(([k, v]) => <small key={k}>{k} <i>+{v}</i></small>)}</span></div>}
          {r.fame[1] > r.fame[0] && <Fame a={r.fame[0]} b={r.fame[1]} />}
        </div>
        <div className={'res-btns' + (chest && more ? ' three' : '')}>
          {chest && more && <button className="primary res-chest" onClick={() => setBox(true)}>🎁 보물 상자 열기</button>}
          {more && <button onClick={onContinue}>{o.boss ? '이어서 천하통일까지' : '계속 진행'}</button>}
          <button onClick={() => onExit()}>메인 화면</button>
          {chest ? !more && <button className="primary res-chest" onClick={() => setBox(true)}>🎁 보물 상자 열기</button> : rg && (rg.world ? <button className="primary" onClick={() => onExit('world')}>다른 성에서 ▶</button> : r.opened && rg.lv < LEVELS ? <button className="primary" onClick={() => onExit('rogue')}>{rg.lv + 1}단계 도전 ▶</button> : <button className="primary" onClick={() => onExit('rogue')}>한 판 더 ▶</button>)}
        </div>
      </div>
      {box && chest && <Chest band={band} setBand={setBand} onClose={() => setBox(false)} />}
    </div>
  );
}

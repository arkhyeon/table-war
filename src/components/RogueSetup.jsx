import { useEffect, useMemo, useState } from 'react';
import { rogueChoices, startRogue, FOG_GOAL } from '../game/rogueStart.js';
import { CARDS, ORIGINS, LEVELS, RUN } from '../game/hex14rogue.js';
import { loadMeta, cardPool, originPool, maxLevel } from '../game/achievements.js';
import { portraitURL } from '../game/portrait.js';
import { tlabel } from '../game/hex14traits.js';
import { fixJosa } from '../game/josa.js';
import { fmtTroops } from '../game/format.js';
import { loadSlot, ROGUE } from '../storage.js';
import { uiConfirm } from '../dialog.js';
import { pref, setPref } from '../prefs.js';

const newSeed = () => Math.random().toString(36).slice(2, 8);

// 난세 도전 고르기: 단계 → 출신 → 나라 셋 가운데 하나
export default function RogueSetup({ onStart, onClose, setBusy }) {
  const meta = useMemo(loadMeta, []);
  const cap = maxLevel(meta), origins = originPool(meta.fame), pool = cardPool(meta.fame);
  const [lv, setLv] = useState(() => Math.min(cap, pref('rogueLv', 1)));
  const [origin, setOrigin] = useState(() => { const o = pref('rogueOrigin', 'common'); return origins.includes(o) ? o : 'common'; });
  const [fog, setFog] = useState(() => pref('rogueFog', true));
  const [seed, setSeed] = useState(newSeed);
  const [ch, setCh] = useState(null);
  const [pick, setPick] = useState(0);
  useEffect(() => {
    setCh(null);
    const t = setTimeout(() => { setCh(rogueChoices(seed, lv)); setPick(0); }, 40);
    return () => clearTimeout(t);
  }, [seed, lv]);
  const go = async () => {
    const old = loadSlot(ROGUE);
    if (old && !old.state?.over && !(await uiConfirm('하던 난세 도전이 있습니다. 새로 시작하면 사라집니다.', { ok: '새로 시작' }))) return;
    setPref('rogueLv', lv); setPref('rogueOrigin', origin); setPref('rogueFog', fog);
    setBusy(true);
    setTimeout(() => { try { onStart(ch.world, ch.scn, startRogue(ch, ch.list[pick].id, { lv, origin, pool, fog })); } catch (e) { console.error(e); setBusy(false); } }, 60);
  };
  return (
    <div className="rogue-setup">
      <div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ margin: 0 }}>🎲 난세 도전</h3><button onClick={onClose}>← 돌아가기</button></div>
      <p className="muted rs-lead">작은 대륙에서 {RUN}순(약 1년 4개월)만 버티는 짧은 판입니다. 6순마다 <b>천명 카드</b>를 고르고, 10순마다 <b>고비</b>를 넘기세요. 끝날 때 <b>성 {ch ? Math.max(3, ch.goal - (fog ? FOG_GOAL : 0)) : '…'}곳</b>을 갖고 있으면 승리, 져도 명성이 쌓여 새 카드와 출신이 풀립니다.</p>
      <div className="rs-fame">✨ 명성 <b>{meta.fame}</b><span className="muted"> · 카드 {pool.length}/{Object.keys(CARDS).length} · 출신 {origins.length}/{Object.keys(ORIGINS).length} · 승리 {meta.wins}번</span></div>
      <h4>난세 단계</h4>
      <div className="rs-lv">{Array.from({ length: LEVELS }, (_, i) => i + 1).map((n) => <button key={n} className={n === lv ? 'primary' : ''} disabled={n > cap} title={n > cap ? `${n - 1}단계를 이기면 열립니다` : ''} onClick={() => setLv(n)}>{n > cap ? '🔒' : ''}{n}</button>)}<small className="muted">{cap < LEVELS ? `${cap}단계를 이기면 다음이 열려요` : '모두 열렸어요'}</small></div>
      <h4>지도</h4>
      <div className="rs-org">{[[true, '🌫️ 안개', '내 성과 부대 둘레만 보여요. 부대를 보내 대륙을 밝혀 가요. 대신 목표 성이 2곳 적어요'], [false, '🗺️ 모두 공개', '땅과 적 병력이 처음부터 다 보여요. 처음 해 보는 분께 좋아요']].map(([v, n, d]) => <button key={n} className={'rs-opt' + (fog === v ? ' sel' : '')} aria-pressed={fog === v} onClick={() => setFog(v)}><b>{n}</b><small>{d}</small></button>)}</div>
      <h4>출신</h4>
      <div className="rs-org">{origins.map((id) => { const o = ORIGINS[id]; return <button key={id} className={'rs-opt' + (origin === id ? ' sel' : '')} onClick={() => setOrigin(id)}><b>{o.icon} {o.name}</b><small>{o.desc}</small></button>; })}</div>
      {origins.length < Object.keys(ORIGINS).length && <div className="muted rs-lock">🔒 {Object.keys(ORIGINS).filter((id) => !origins.includes(id)).map((id) => `${ORIGINS[id].name}(명성 ${ORIGINS[id].fame})`).join(' · ')}</div>}
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 14 }}><h4 style={{ margin: 0 }}>나라 고르기</h4><button className="sm" disabled={!ch} onClick={() => setSeed(newSeed())}>🎲 다른 대륙</button></div>
      <div className="rs-nats">
        {!ch && <div className="muted" style={{ padding: 24, textAlign: 'center' }}><span className="spinner" style={{ display: 'inline-block' }} /><br />대륙을 만드는 중…</div>}
        {ch?.list.map((n, i) => (
          <button key={n.id} className={'rs-opt rs-nat' + (pick === i ? ' sel' : '')} onClick={() => setPick(i)}>
            <span className="rs-nt"><span className="chip" style={{ background: n.color }} /><b>{n.name}</b><small className="muted">🏯 {n.castles}성 · 병력 {fmtTroops(n.power)} · 이웃 {n.foes}나라</small></span>
            <span className="rs-gens">{n.gens.slice(0, 3).map((g) => <span key={g.id}><img src={portraitURL(g, n.color)} alt="" width={34} height={34} /><span><b>{g.ruler ? '♛' : ''}{g.name}</b><small>무{g.war} 통{g.lead}</small><small className="hl">{(g.traits || []).slice(0, 1).map(tlabel).join(' ')}</small></span></span>)}</span>
          </button>
        ))}
      </div>
      <details className="rs-book">
        <summary>🃏 카드 도감 {pool.length}/{Object.keys(CARDS).length}</summary>
        <div>{Object.entries(CARDS).map(([id, c]) => <div key={id} className={pool.includes(id) ? '' : 'off'}><b>{pool.includes(id) ? c.icon : '🔒'} {c.name}</b><small>{pool.includes(id) ? c.desc : `명성 ${c.fame}에 풀림`}</small></div>)}</div>
      </details>
      <div className="rs-go"><button className="primary" disabled={!ch} onClick={go}>{ch ? fixJosa(`${ch.list[pick].name}(으)로 시작 ▶`) : '준비 중…'}</button></div>
    </div>
  );
}

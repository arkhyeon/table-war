import { useEffect, useMemo, useState } from 'react';
import { rogueChoices, startRogue, FOG_GOAL } from '../game/rogueStart.js';
import { CARDS, ORIGINS, SCHOOLS, LEVELS, RUN, TRIALS, uniLen, uniLv, levelInfo } from '../game/hex14rogue.js';
import { loadMeta, cardPool, originPool, maxLevel, beaten, nextField } from '../game/achievements.js';
import { FIELDS, FIELD_IDS, goalLine } from '../game/hex14field.js';
import { ITEMS } from '../game/itemdata.js';
import { fixJosa } from '../game/josa.js';
import { fmtTroops } from '../game/format.js';
import { loadSlot, ROGUE, loadBand } from '../storage.js';
import { uiConfirm } from '../dialog.js';
import { pref, setPref } from '../prefs.js';
import { describe } from './SaveSlots.jsx';
import { CardIcon, CardKind, Fame } from './RogueHud.jsx';
import { BandMake, BandPanel, useRest } from './Band.jsx';
import { outMen } from '../game/band.js';
import Chest from './Chest.jsx';

const newSeed = () => Math.random().toString(36).slice(2, 8);

// 난세 도전: 장수단이 없으면 먼저 만들고, 있으면 단계 → 출신 → 나라 셋 가운데 하나
export default function RogueSetup(props) {
  const [band, setBand] = useState(loadBand), { run, onResume } = props;
  const on = run && <button className="primary home-btn home-go rs-run" onClick={onResume}><span><b>하던 도전 이어하기</b><small>{describe(run, true).title.replace('🎲 ', '')} — {describe(run, true).sub}</small></span><i>▶</i></button>;
  if (!band?.men?.length) return <BandMake top={on} onDone={setBand} onClose={props.onClose} />;
  return <Pick {...props} top={on} band={band} setBand={setBand} />;
}

function Pick({ onStart, onClose, setBusy, top, band, setBand }) {
  const meta = useMemo(loadMeta, []); useRest(band); const none = !outMen(band).length; // none: 모두 다쳐 쉬는 중
  const cap = maxLevel(meta), origins = originPool(meta.fame), pool = cardPool(meta.fame);
  const [lv, setLv] = useState(() => Math.min(cap, pref('rogueLv', 1)));
  const [field, setField] = useState(() => nextField(meta, lv, pref('rogueField', ''))); // 가만히 두면 판마다 다음 싸움터
  const [origin, setOrigin] = useState(() => { const o = pref('rogueOrigin', 'common'); return origins.includes(o) ? o : 'common'; });
  const [fog, setFog] = useState(() => pref('rogueFog', true));
  const [seed, setSeed] = useState(newSeed);
  const [ch, setCh] = useState(null);
  const [pick, setPick] = useState(0);
  const uni = uniLv(lv), F = uni ? null : FIELDS[field], won = uni ? [] : beaten(meta, lv), three = !uni && field === 'three'; // 천하삼분만 땅 나눔이 다름
  const goLv = (n) => { setLv(n); setField(nextField(meta, n, pref('rogueField', ''))); };
  useEffect(() => {
    setCh(null);
    const t = setTimeout(() => { setCh(rogueChoices(seed, lv, three ? 'three' : 'land')); setPick(0); }, 40);
    return () => clearTimeout(t);
  }, [seed, lv, three]);
  const go = async () => {
    const old = loadSlot(ROGUE);
    if (old && !old.state?.over && !(await uiConfirm('하던 난세 도전이 있습니다. 새로 시작하면 사라집니다.', { ok: '새로 시작' }))) return;
    setPref('rogueLv', lv); setPref('rogueOrigin', origin); setPref('rogueFog', fog); if (F) setPref('rogueField', field);
    setBusy(true);
    setTimeout(() => { try { onStart(ch.world, ch.scn, startRogue(ch, ch.list[pick].id, { lv, origin, pool, fog, band, field: F ? field : 'land' })); } catch (e) { console.error(e); setBusy(false); } }, 60);
  };
  const goal = ch ? (uni ? ch.uni : Math.max(3, ch.goal - (fog ? FOG_GOAL : 0))) : '…';
  const sum = uni ? [['👑', '천하통일', `${lv}단계의 목표`], ['⏳', `${uniLen(lv)}순 안에`, '2년'], ['🏯', `성 ${goal}곳`, '모으면 천하 결전이 옴'], ['🃏', '천명 카드', '6순마다 하나']] : [[F.icon, ...goalLine(field, lv, goal)], ['⏳', `${RUN}순 한 판`, field === 'seal' || field === 'giant' ? '먼저 이루면 바로 끝' : '약 1년 4개월'], ['🃏', '천명 카드', '6순마다 하나']];
  return (
    <div className="rogue-setup">
      <div className="row setup-top"><h2>🎲 난세 도전</h2><button onClick={onClose}>← 처음으로</button></div>
      {top}
      <BandPanel band={band} setBand={setBand} onReset={() => setBand(null)} />
      {band.chest && <Chest band={band} setBand={setBand} onClose={() => {}} />}
      <h4>난세 단계</h4>
      <div className="rs-lv">{Array.from({ length: LEVELS }, (_, i) => i + 1).map((n) => <button key={n} className={n === lv ? 'primary' : ''} disabled={n > cap} title={n > cap ? `${n - 1}단계를 이기면 열립니다` : ''} onClick={() => goLv(n)}>{n > cap ? '🔒' : uniLv(n) ? '👑' : ''}{n}{n <= cap && !uniLv(n) && beaten(meta, n).length > 0 && <small>{beaten(meta, n).length === FIELD_IDS.length ? '⭐' : `${beaten(meta, n).length}/${FIELD_IDS.length}`}</small>}</button>)}<small className="muted">{cap >= LEVELS ? '모두 열렸어요' : uniLv(cap) ? `${cap}단계에서 천하통일하면 다음이 열려요` : `${cap}단계의 싸움터 가운데 한 곳만 이기면 다음이 열려요`}</small></div>
      {F && <><h4>싸움터 <small className="muted">판마다 이기는 길이 달라요</small></h4>
        <div className="rs-fd">{FIELD_IDS.map((id) => <button key={id} className={id === field ? 'sel' : ''} aria-pressed={id === field} onClick={() => setField(id)}><CardIcon c={{ icon: FIELDS[id].icon }} bg={FIELDS[id].color} /><b>{FIELDS[id].name}</b>{won.includes(id) && <em>✓</em>}</button>)}</div>
        <p className="rs-say">{F.desc()}</p></>}
      <div className="rs-info">{levelInfo(lv, F ? field : null).map(([ic, k, v]) => <span key={k}><i>{ic}</i><b>{k}</b><small>{v}</small></span>)}</div>
      {lv >= TRIALS[0].lv && <div className="rs-info hard"><em>난제 {TRIALS.filter((t) => t.lv <= lv).length}가지 <small>한 단계마다 하나씩 늘어 끝까지 쌓여요</small></em>{TRIALS.filter((t) => t.lv <= lv).map((t) => <span key={t.id}><i>{t.icon}</i><b>{t.name}</b><small>{t.desc}</small></span>)}</div>}
      <div className="rs-sum">{sum.map(([icon, n, d], i) => <div key={i} className="cd-row"><CardIcon c={{ icon }} bg={F && i === 0 ? F.color : { '👑': '#a06c14', '⏳': '#7d6036', '🏯': '#3a7a38', '🎯': '#3a7a38', '🃏': '#6d489e' }[icon]} /><span><b>{n}</b><small>{d}</small></span></div>)}</div>
      {uni && <p className="rs-say">성 {goal}곳을 모으고 병력도 넉넉해지면 남은 나라들이 한꺼번에 뭉쳐요. 그때 맹주의 도읍을 빼앗으면 천하통일! 다른 나라가 먼저 천하를 거의 다 가지면 지고요.</p>}
      <div className="rs-fame"><Fame a={meta.fame} /><small className="muted">카드 {pool.length}/{Object.keys(CARDS).length} · 출신 {origins.length}/{Object.keys(ORIGINS).length} · 승리 {meta.wins}번 (져도 쌓여요)</small></div>
      <h4>지도</h4>
      <div className="rs-org">{[[true, '🌫️', '안개', '#3d5674', `내 성과 부대 둘레만 보여요. 부대를 보내 대륙을 밝혀 가요.${uni || (field !== 'land' && field !== 'three') ? '' : ' 대신 목표 성이 2곳 적어요'}`], [false, '🗺️', '모두 공개', '#4f7a34', '땅과 적 병력이 처음부터 다 보여요. 처음 해 보는 분께 좋아요']].map(([v, icon, n, bg, d]) => <button key={n} className={'rs-opt cd-row' + (fog === v ? ' sel' : '')} aria-pressed={fog === v} onClick={() => setFog(v)}><CardIcon c={{ icon }} bg={bg} /><span><b>{n}</b><small>{d}</small></span></button>)}</div>
      <h4>출신</h4>
      <div className="rs-org">{origins.map((id) => { const o = ORIGINS[id]; return <button key={id} className={'rs-opt cd-row' + (origin === id ? ' sel' : '')} aria-pressed={origin === id} onClick={() => setOrigin(id)}><CardIcon c={o} /><span><b>{o.name}</b><small>{o.desc}</small></span></button>; })}</div>
      {origins.length < Object.keys(ORIGINS).length && <div className="rs-lock">{Object.keys(ORIGINS).filter((id) => !origins.includes(id)).map((id) => <span key={id}>🔒 {ORIGINS[id].name} <small>명성 {ORIGINS[id].fame}</small></span>)}</div>}
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 14 }}><h4 style={{ margin: 0 }}>어디서 일어설까</h4><button className="sm" disabled={!ch} onClick={() => setSeed(newSeed())}>🎲 다른 대륙</button></div>
      <div className="rs-nats">
        {!ch && <div className="muted" style={{ padding: 24, textAlign: 'center' }}><span className="spinner" style={{ display: 'inline-block' }} /><br />대륙을 만드는 중…</div>}
        {ch?.list.map((n, i) => (
          <button key={n.id} className={'rs-opt rs-nat' + (pick === i ? ' sel' : '')} onClick={() => setPick(i)}>
            <span className="rs-nt"><span className="chip" style={{ background: n.color }} /><b>{n.name}</b><small className="muted">🏯 {n.castles}성 · 병력 {fmtTroops(n.power)}</small></span>
            <small>{three ? null : <>가까운 빈 성 <b>{n.free}곳</b> · </>}이웃 <b>{n.foes}나라</b> · 가장 가까운 적 <b>{n.foe}칸</b>{n.items.length ? <> · 물려받는 보물 <b>{n.items.map((k) => ITEMS[k].name).join('·')}</b></> : ''}</small>
          </button>
        ))}
      </div>
      <details className="rs-book">
        <summary><span>🃏 카드 도감</span><small>{pool.length}/{Object.keys(CARDS).length} · 눌러서 보기</small></summary>
        {Object.entries(SCHOOLS).map(([k, S]) => <div key={k} className="rs-sc">
          <div className="sc-head"><b style={{ background: S.color }}>{S.name}</b><span>{S.sets.map(([q, nm, ds]) => <small key={q}>{q}장 「{nm}」 {ds}</small>)}</span></div>
          {Object.entries(CARDS).filter(([, c]) => c.sch === k).sort((x, y) => (x[1].fame || 0) - (y[1].fame || 0)).map(([id, c]) => { const has = pool.includes(id); return <div key={id} className={'cd-row' + (has ? '' : ' off')}><CardIcon c={has ? c : { icon: '🔒' }} bg={has ? undefined : '#3a342d'} /><span><b>{c.name}<CardKind c={c} /></b><small>{has ? c.desc : `명성 ${c.fame}에 풀림`}</small></span></div>; })}
        </div>)}
      </details>
      <div className="rs-go"><button className="primary" disabled={!ch || none} onClick={go}>{none ? '장수단이 모두 쉬는 중' : ch ? fixJosa(`${ch.list[pick].name}에서 시작 ▶`) : '준비 중…'}</button></div>
    </div>
  );
}

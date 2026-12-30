import { useEffect, useMemo, useState } from 'react';
import { rogueChoices, startRogue, FOG_GOAL } from '../game/rogueStart.js';
import { CARDS, ORIGINS, SCHOOLS, LEVELS, RUN, TRIALS, uniLen, uniLv, levelInfo } from '../game/hex14rogue.js';
import { loadMeta, cardPool, originPool, maxLevel, beaten, nextField } from '../game/achievements.js';
import { FIELDS, FIELD_IDS, goalLine } from '../game/hex14field.js';
import { ITEMS } from '../game/itemdata.js';
import { fmtTroops } from '../game/format.js';
import { loadSlot, ROGUE, loadBand } from '../storage.js';
import { uiConfirm } from '../dialog.js';
import { toast } from '../toast.js';
import { pref, setPref } from '../prefs.js';
import { describe } from './SaveSlots.jsx';
import { CardIcon, CardKind, Fame } from './RogueHud.jsx';
import { BandMake, useRest } from './Band.jsx';
import { BandPanel } from './BandHall.jsx';
import { load } from '../loading.js';
import { outMen } from '../game/band.js';
import Chest from './Chest.jsx';

const newSeed = () => Math.random().toString(36).slice(2, 8);

// 난세 도전: 장수단이 없으면 먼저 만들고, 있으면 단계 → 출신 → 나라 셋 가운데 하나
export default function RogueSetup(props) {
  const [band, setBand] = useState(loadBand), { run, onResume } = props;
  const on = run && <button className="primary home-btn home-go rs-run" onClick={onResume}><span><b>도전 이어하기</b><small>{describe(run, true).title.replace('🎲 ', '')} — {describe(run, true).sub}</small></span><i>▶</i></button>;
  if (!band?.men?.length) return <BandMake done="결성 완료" onDone={setBand} onClose={props.onClose} />;
  return <Pick {...props} top={on} band={band} setBand={setBand} />;
}

function Pick({ onStart, onClose, top, band, setBand }) {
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
    if (old && !old.state?.over && !(await uiConfirm('진행 중인 난세 도전이 있습니다.\n새로 시작하면 기록이 사라집니다.', { ok: '새로 시작' }))) return;
    setPref('rogueLv', lv); setPref('rogueOrigin', origin); setPref('rogueFog', fog); if (F) setPref('rogueField', field);
    load(`난세 ${lv}단계`, [
      ['세력과 장수를 배치하는 중', 2, () => startRogue(ch, ch.list[pick].id, { lv, origin, pool, fog, band, field: F ? field : 'land' })],
      ['전장으로 향하는 중', 0.4, (s) => onStart(ch.world, ch.scn, s)],
    ], { sub: `${uni ? '천하통일' : F.name} · ${ch.list[pick].name}` }).catch((e) => { console.error(e); toast('게임을 시작하지 못했습니다. 지도를 변경해 다시 시도하세요.'); });
  };
  const goal = ch ? (uni ? ch.uni : Math.max(3, ch.goal - (fog ? FOG_GOAL : 0))) : '…';
  const sum = uni ? [['👑', '천하통일', `${lv}단계 목표`], ['⏳', `${uniLen(lv)}턴`, '제한 시간'], ['🏯', `성 ${goal}곳`, '점령 시 천하 결전'], ['🃏', '천명 카드', '6턴마다 1장']] : [[F.icon, ...goalLine(field, lv, goal)], ['⏳', `${RUN}턴`, field === 'seal' || field === 'giant' ? '목표 달성 시 즉시 승리' : '제한 시간'], ['🃏', '천명 카드', '6턴마다 1장']];
  return (
    <div className="rogue-setup">
      <div className="row setup-top"><h2>난세 도전</h2><button onClick={onClose}>← 처음으로</button></div>
      {top}
      <BandPanel band={band} setBand={setBand} />
      {band.chest && <Chest band={band} setBand={setBand} onClose={() => {}} />}
      <h4>난세 단계</h4>
      <div className="rs-lv">{Array.from({ length: LEVELS }, (_, i) => i + 1).map((n) => <button key={n} className={n === lv ? 'primary' : ''} disabled={n > cap} title={n > cap ? `${n - 1}단계 승리 시 해금` : ''} onClick={() => goLv(n)}>{n > cap ? '🔒' : uniLv(n) ? '👑' : ''}{n}{n <= cap && !uniLv(n) && beaten(meta, n).length > 0 && <small>{beaten(meta, n).length === FIELD_IDS.length ? '⭐' : `${beaten(meta, n).length}/${FIELD_IDS.length}`}</small>}</button>)}<small className="muted">{cap >= LEVELS ? '모든 단계 해금' : uniLv(cap) ? `${cap}단계 천하통일 시 다음 단계 해금` : `${cap}단계 1승 시 다음 단계 해금`}</small></div>
      {F && <><h4>전장 <small className="muted">전장마다 다른 승리 조건</small></h4>
        <div className="rs-fd">{FIELD_IDS.map((id) => <button key={id} className={id === field ? 'sel' : ''} aria-pressed={id === field} onClick={() => setField(id)}><CardIcon c={{ icon: FIELDS[id].icon }} bg={FIELDS[id].color} /><b>{FIELDS[id].name}</b>{won.includes(id) && <em>✓</em>}</button>)}</div>
        <p className="rs-say">{F.desc()}</p></>}
      <div className="rs-info">{levelInfo(lv, F ? field : null).map(([ic, k, v]) => <span key={k}><i>{ic}</i><b>{k}</b><small>{v}</small></span>)}</div>
      {lv >= TRIALS[0].lv && <div className="rs-info hard"><em>난제 {TRIALS.filter((t) => t.lv <= lv).length} <small>단계마다 1개씩 누적</small></em>{TRIALS.filter((t) => t.lv <= lv).map((t) => <span key={t.id}><i>{t.icon}</i><b>{t.name}</b><small>{t.desc}</small></span>)}</div>}
      <div className="rs-sum">{sum.map(([icon, n, d], i) => <div key={i} className="cd-row"><CardIcon c={{ icon }} bg={F && i === 0 ? F.color : { '👑': '#a06c14', '⏳': '#7d6036', '🏯': '#3a7a38', '🎯': '#3a7a38', '🃏': '#6d489e' }[icon]} /><span><b>{n}</b><small>{d}</small></span></div>)}</div>
      {uni && <p className="rs-say">성 {goal}곳을 점령하고 병력에서 앞서면 남은 세력이 연합해 천하 결전이 열립니다. 맹주의 도읍을 함락하면 천하통일입니다. 다른 세력이 먼저 천하를 차지하면 패배합니다.</p>}
      <div className="rs-fame"><Fame a={meta.fame} /><small className="muted">카드 {pool.length}/{Object.keys(CARDS).length} · 출신 {origins.length}/{Object.keys(ORIGINS).length} · 통산 {meta.wins}승</small></div>
      <h4>전장의 안개</h4>
      <div className="rs-org">{[[true, '🌫️', '켜기', '#3d5674', `내 성과 부대 주변만 시야 확보${uni || (field !== 'land' && field !== 'three') ? '' : ' · 목표 성 −2'}`], [false, '🗺️', '끄기', '#4f7a34', '지도와 적 병력 공개 · 입문자 추천']].map(([v, icon, n, bg, d]) => <button key={n} className={'rs-opt cd-row' + (fog === v ? ' sel' : '')} aria-pressed={fog === v} onClick={() => setFog(v)}><CardIcon c={{ icon }} bg={bg} /><span><b>{n}</b><small>{d}</small></span></button>)}</div>
      <h4>출신</h4>
      <div className="rs-org">{origins.map((id) => { const o = ORIGINS[id]; return <button key={id} className={'rs-opt cd-row' + (origin === id ? ' sel' : '')} aria-pressed={origin === id} onClick={() => setOrigin(id)}><CardIcon c={o} /><span><b>{o.name}</b><small>{o.desc}</small></span></button>; })}</div>
      {origins.length < Object.keys(ORIGINS).length && <div className="rs-lock">{Object.keys(ORIGINS).filter((id) => !origins.includes(id)).map((id) => <span key={id}>🔒 {ORIGINS[id].name} <small>명성 {ORIGINS[id].fame} 해금</small></span>)}</div>}
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 14 }}><h4 style={{ margin: 0 }}>세력 선택</h4><button className="sm" disabled={!ch} onClick={() => setSeed(newSeed())}>🎲 지도 변경</button></div>
      <div className="rs-nats">
        {!ch && <div className="muted" style={{ padding: 24, textAlign: 'center' }}><span className="spinner" style={{ display: 'inline-block' }} /><br />지도 생성 중…</div>}
        {ch?.list.map((n, i) => (
          <button key={n.id} className={'rs-opt rs-nat' + (pick === i ? ' sel' : '')} onClick={() => setPick(i)}>
            <span className="rs-nt"><span className="chip" style={{ background: n.color }} /><b>{n.name}</b><small className="muted">🏯 {n.castles}성 · 병력 {fmtTroops(n.power)}</small></span>
            <small>{three ? null : <>인근 공백지 <b>{n.free}</b> · </>}인접 세력 <b>{n.foes}</b> · 가장 가까운 적 <b>{n.foe}칸</b>{n.items.length ? <> · 보물 <b>{n.items.map((k) => ITEMS[k].name).join('·')}</b></> : ''}</small>
          </button>
        ))}
      </div>
      <details className="rs-book">
        <summary><span>🃏 카드 도감</span><small>{pool.length}/{Object.keys(CARDS).length}</small></summary>
        {Object.entries(SCHOOLS).map(([k, S]) => <div key={k} className="rs-sc">
          <div className="sc-head"><b style={{ background: S.color }}>{S.name}</b><span>{S.sets.map(([q, nm, ds]) => <small key={q}>{q}장 「{nm}」 {ds}</small>)}</span></div>
          {Object.entries(CARDS).filter(([, c]) => c.sch === k).sort((x, y) => (x[1].fame || 0) - (y[1].fame || 0)).map(([id, c]) => { const has = pool.includes(id); return <div key={id} className={'cd-row' + (has ? '' : ' off')}><CardIcon c={has ? c : { icon: '🔒' }} bg={has ? undefined : '#3a342d'} /><span><b>{c.name}<CardKind c={c} /></b><small>{has ? c.desc : `명성 ${c.fame} 해금`}</small></span></div>; })}
        </div>)}
      </details>
      <div className="rs-go"><button className="primary" disabled={!ch || none} onClick={go}>{none ? '출전 가능한 장수 없음' : ch ? '출진 ▶' : '지도 생성 중…'}</button></div>
    </div>
  );
}

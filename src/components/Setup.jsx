import { RANKS, rankNations } from '../game/nationRank.js';
import SettingsPanel from './SettingsPanel.jsx';
import { setScene } from '../audio.js';
import CModal from './CModal.jsx';
import { document } from '../gl/host.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { versionText } from '../version.js';
import InstallCard from './InstallCard.jsx';
import MapView from './MapView.jsx';
import EditableName from './EditableName.jsx';
import SaveSlots, { describe } from './SaveSlots.jsx';
import RogueSetup from './RogueSetup.jsx';
import WorldSetup from './WorldSetup.jsx';
import { cloudList } from '../cloud.js';
import { SCENARIOS, canWorld, worldVariant, getScenario } from '../game/scenarios.js';
import { generateWorld } from '../game/mapgen.js';
import { fmtYear } from '../game/weather.js';
import { createGame } from '../game/setup.js';
import { createHex14 } from '../game/hex14.js';
import { CIVS } from '../game/civs.js';
import { loadHistory, loadSlot, lastSlot, loadBand, ROGUE, GLOBE, SLOT_COUNT } from '../storage.js';
import { joinBand } from '../game/hex14band.js';
import { outMen, menOf } from '../game/band.js';
import { fmtTroops } from '../game/format.js';
import { pref, setPref } from '../prefs.js';
import { BandMake, useRest } from './Band.jsx';
import BandHall, { BandPanel, BandButton, useHello } from './BandHall.jsx';
import Boot, { booted } from './Boot.jsx';
import { load } from '../loading.js';
import Chest from './Chest.jsx';
import { runEnd } from '../game/hex14rogue.js';
import { ACHIEVEMENTS, loadAchievements, loadMeta } from '../game/achievements.js';
import { CardIcon } from './RogueHud.jsx';
import { tourSeen } from './HexTour.jsx';

// 튜토리얼은 늘 같은 판: 삼국지 200년 · 조조 · 정해진 시드·역사 능력치 (나라마다 경우를 따지지 않게)
const TUT_SCN = 'threekingdoms200', TUT_SEED = 'tutorial', TUT_NATION = '조조';

// 게임 옵션: 저마다 고른 것의 뜻을 한 줄로 보여 줌
const OPTS = [
  ['difficulty', '난이도', [['easy', '쉬움', '내 수입·초기 병력 증가 · 18턴 동안 적의 선공 없음'], ['normal', '보통', '모든 세력이 같은 조건'], ['hard', '어려움', '적 세력의 수입·초기 병력 +20%']]],
  ['fog', '전장의 안개', [[false, '끄기', '지도와 모든 세력의 병력 공개'], [true, '켜기', '내 성과 부대 주변만 시야 확보']]],
  ['histStats', '장수 능력치', [[true, '역사', '역사 속 능력치와 특성 그대로'], [false, '무작위', '능력치와 특성을 새로 배분 · 세력별 총합은 비슷']]],
  ['finalWar', '천하 결전', [[true, '켜기', '한 세력이 앞서면 나머지가 연합해 결전'], [false, '끄기', '도시 80% 점령 시 승리']]],
];

const DETAILS = [['coarse', '소형', '성이 적은 단기전'], ['normal', '표준', '기본 크기'], ['fine', '대형', '성 1.4배 · 장기전'], ['ultra', '초대형', '성 1.8배 · 고사양 기기 권장']];
const SCOPES = [['region', '지역', '시나리오의 무대에서만 전투'], ['world', '세계', '같은 시대의 세계 전체 · 로딩 시간 증가']];
// 고르기 한 줄: 이름 · 단추들 · 고른 것의 뜻
const Pick = ({ name, list, v, set, off }) => { const now = list.find(([k]) => k === v) || list[0]; return (
  <div className="opt-row"><b>{name}</b><div className="seg" role="group" aria-label={name}>{list.map(([k, t]) => <button key={t} className={k === v ? 'on' : ''} aria-pressed={k === v} disabled={off} onClick={() => set(k)}>{t}</button>)}</div>{now[2] && <small className="muted">{now[2]}</small>}</div>); };

const Hello = () => { useHello(); return null; }; // 옥을 처음 받은 날 한 번 알림
const randomSeed = () => Math.random().toString(36).slice(2, 8);

export default function Setup({ onStart, onResume, hasSave, openView }) {
  const [view, setView] = useState(openView || 'home'); // home 제목 화면 · new 시나리오 고르기 · rogue 난세 도전 고르기 · world 세계 정복 고르기 · band 장수단 만들기 (첫 실행)
  const [gate, setGate] = useState(booted); // 켤 때 한 번 나오는 시작 화면을 지났는지
  const [hall, setHall] = useState(''); // 연 장수단 화면의 갈래 (team·draw·…)
  const go = (v) => { setView(v); document.querySelector('.setup')?.scrollTo(0, 0); };
  const [scnId, setScnId] = useState('threekingdoms200');
  const [seed, setSeed] = useState(randomSeed);
  const [nationCount, setNationCount] = useState(8);
  const [detail, setDetail] = useState('normal');
  const [scope, setScope] = useState('region');
  const [player, setPlayer] = useState(0);
  const [error, setError] = useState('');
  const [box, setBox] = useState(null); // 제목 화면에서 연 창: saves 불러오기 · medals 업적 · snd 설정
  const [cloudHas, setCloudHas] = useState(false); // 클라우드에 저장이 있으면 이어하기 버튼을 보임
  useEffect(() => { let on = true; cloudList(SLOT_COUNT).then((m) => on && setCloudHas(Object.keys(m).length > 0)); return () => { on = false; }; }, []);
  useEffect(() => { setScene('title'); }, []);
  const [rules0, setRules] = useState({ fog: false, finalWar: true, histStats: null, difficulty: 'normal' }); // histStats null = 고르지 않음: 역사 판은 역사 능력치, 랜덤 지도는 무작위
  const [names, setNames] = useState({});
  const achieved = useMemo(loadAchievements, []), meta = useMemo(loadMeta, []);
  const played = tourSeen() || !!hasSave || cloudHas || meta.runs > 0 || Object.keys(achieved).length > 0; // 한 판이라도 해 봤으면 튜토리얼은 맨 아래 작은 단추로
  const last = useMemo(lastSlot, [box]); // eslint-disable-line react-hooks/exhaustive-deps -- 가장 최근에 하던 판 (불러오기 창에서 지웠을 수 있어 닫을 때 다시 봄)
  const [bandN, setBandN] = useState(0), band = useMemo(loadBand, [view, bandN]), reBand = () => setBandN((v) => v + 1); // 내 장수단 (바뀌면 다시 읽음)
  const [withBand, setWithBand] = useState(() => pref('histBand', false)), going = withBand && band?.men?.length ? outMen(band) : []; useRest(band); // 역사 판에 데려갈지 · 함께 갈 사람들
  const [run, conq] = useMemo(() => [ROGUE, GLOBE].map((k) => { const d = last?.k === k ? last.d : loadSlot(k); return d?.state && !d.state.over ? d : null; }), [last]); // 하던 난세 도전 · 세계 정복
  const baseScn = SCENARIOS.find((s) => s.id === scnId);
  const scn = scope === 'world' && canWorld(baseScn) ? worldVariant(baseScn) : baseScn;
  const rules = { ...rules0, histStats: rules0.histStats ?? !scn.procedural };
  const opts = useMemo(() => ({ ...(scn.procedural ? { nationCount } : {}), histStats: rules.histStats, difficulty: rules.difficulty }), [scn, nationCount, rules.histStats, rules.difficulty]);

  // 지도 생성은 큰 지도에서 몇 초 걸리므로 로딩 표시를 먼저 그린 뒤 만듦
  const [world, setWorld] = useState(null);
  const [loading, setLoading] = useState(true);
  const need = view === 'new'; // 제목 화면에서는 지도를 만들지 않음 (켜자마자 버벅이지 않게)
  useEffect(() => {
    if (!need) return undefined;
    setLoading(true);
    const t = setTimeout(() => {
      try {
        setWorld(generateWorld(scn, seed, detail));
      } catch (e) {
        console.error(e);
        setWorld(null);
      }
      setLoading(false);
    }, 30);
    return () => clearTimeout(t);
  }, [scn, seed, detail, need]);

  const ready = world && !loading && world.scenarioId === scn.id && world.seed === seed && world.detail === detail;
  const preview = useMemo(() => (ready ? createGame(world, scn, seed, 0, opts) : null), [ready, world, scn, seed, opts]); // eslint-disable-line react-hooks/exhaustive-deps
  const pid = preview && player < preview.nations.length ? player : 0;
  // 나라마다 실제 게임(육각 지도)에서 받는 성 수: 옛 「지역」 수와 달라서, 미리보기가 준비되면 쉬는 틈에 실제 성 배치를 한 번 셈
  const [hexCount, setHexCount] = useState(null);
  useEffect(() => {
    if (!preview) return undefined;
    const t = setTimeout(() => {
      try {
        const h = createHex14(world, preview), m = {};
        for (const c of h.castles) if (c.owner !== null && c.kind !== 'pass') m[c.owner] = (m[c.owner] || 0) + 1;
        setHexCount({ of: preview, m, rank: rankNations(h, world) });
      } catch (e) { console.error(e); }
    }, 120);
    return () => clearTimeout(t);
  }, [preview]); // eslint-disable-line react-hooks/exhaustive-deps
  const rankOf = (id) => (hexCount?.of === preview ? RANKS[hexCount.rank[id]?.level] : null);
  const castlesOf = (id) => (hexCount?.of === preview ? hexCount.m[id] || 0 : null);

  // 게임 시작은 큰 지도에서 몇 초 걸리므로, 불러오는 화면을 띄우고 차례로 (loading.js)
  const oops = (e) => { console.error(e); setError('게임을 시작하지 못했습니다. 다시 시도하세요.'); };
  const start = (spectator = false) => load(scn.name, [
    ['세력을 배치하는 중', 1, () => createGame(world, scn, seed, pid, { ...opts, finalWar: rules.finalWar, revealMap: !rules.fog, revealTroops: !rules.fog, rememberExplored: true, names, spectator, detail }, loadHistory())],
    ['성과 장수를 배치하는 중', 2, (state) => { const h = createHex14(world, state); if (!spectator && going.length) joinBand(h, band, { solo: false }); return h; }],
    ['전장으로 향하는 중', 0.4, (h) => onStart(world, scn, h)],
  ], { sub: spectator ? '관전' : nameOf(preview.nations[pid]) }).catch(oops);
  // 🎓 튜토리얼: 늘 같은 판
  const startTutorial = () => { const T = getScenario(TUT_SCN); return load('튜토리얼', [
    ['지도를 펼치는 중', 5, () => generateWorld(T, TUT_SEED, 'normal')],
    ['성과 장수를 배치하는 중', 2, (w) => {
      const o = { histStats: true, difficulty: 'normal', revealMap: true, revealTroops: true, rememberExplored: true, detail: 'normal' }, me = Math.max(0, createGame(w, T, TUT_SEED, 0, o).nations.findIndex((n) => n.name === TUT_NATION));
      const h = createHex14(w, createGame(w, T, TUT_SEED, me, o)); h.tutorial = true; h.tutGame = true; return [w, h]; // tutorial: 안내 중 · tutGame: 자동 저장 안 하는 연습 판
    }],
    ['전장으로 향하는 중', 0.4, ([w, h]) => onStart(w, T, h)],
  ], { sub: `${T.name} · ${TUT_NATION}` }).catch(oops); };
  const nameOf = (n) => names[n.id] || n.name;
  const nationRef = useRef(null), again = useRef(null), toNation = () => nationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  useEffect(() => { if (!ready || again.current !== scn.id) return undefined; again.current = null; const t = setTimeout(toNation, 80); return () => clearTimeout(t); }, [ready, scn]); // 지도와 나라 목록이 다 뜬 뒤 한 번 더 (그 전에는 내릴 자리가 모자라 덜 내려감)
  const pick = (id) => {
    again.current = id === scn.id ? null : id;
    setScnId(id);
    setPlayer(0);
    setNames({});
    // 시나리오를 고르면 바로 나라 고르기로 (시나리오 목록이 길어 한참 내려야 했음)
    setTimeout(toNation, 120);
  };

  const open = async (d, msg) => { if (!(await onResume(d))) { setBox(null); setError(msg); } };
  const OLD = '불러올 수 없는 저장입니다. 업데이트로 지도가 바뀌었거나 이전 버전에서 만든 저장입니다.';
  const li = last && describe(last.d, true), medals = Object.keys(achieved).length;

  return (
    <div className={'setup' + (view === 'home' ? ' at-home' : view === 'new' ? ' at-new' : '')}>
      {view === 'home' && (
        <div className="home">
          <div className="home-art" />
          <div className="home-head">
            <div className="home-title"><b>TABLE WAR</b><i className="home-seal">천하</i></div>
            <div className="home-sub">천하를 놓고 겨루는 장수들의 전쟁</div>
          </div>
          <div className="home-gap" />
          {!gate ? <Boot onDone={() => { setGate(true); if (!band?.men?.length) go('band'); }} /> : <div className="home-menu">
            {error && <p className="home-err">{error}</p>}
            {last && <button className="primary home-btn home-go" onClick={() => open(last.d, OLD)}><span><b>이어하기</b><small>{li.title}</small><small>{li.sub}</small></span><i>▶</i></button>}
            {!played && <button className="primary home-btn home-go" onClick={startTutorial}><span><b>🎓 튜토리얼</b><small>3분 만에 배우는 기본 조작</small></span><i>▶</i></button>}
            {band?.men?.length ? <BandButton band={band} onOpen={setHall} /> : <button className="home-btn" onClick={() => go('band')}><em>🚩</em><span><b>장수단 결성</b><small>모든 모드에서 함께할 나만의 장수들</small></span><i>›</i></button>}
            <button className="home-btn rg" onClick={() => go('rogue')}><em>🎲</em><span><b>난세 도전{meta.runs || run ? null : <u>NEW</u>}</b><small>{run ? `진행 중 · ${Math.min(run.state.turn, runEnd(run.state))}/${runEnd(run.state)}턴` : band?.chest ? '열지 않은 보물 상자가 있습니다' : `48턴 단기전 · 통산 ${meta.wins}승`}</small></span><i>›</i></button>
            <div className="home-two">
              <button className="home-btn" onClick={() => go('world')}><span><b><em>🌍</em>세계 정복</b><small>{conq ? '진행 중' : '성 하나로 세계 통일'}</small></span></button>
              <button className="home-btn" onClick={() => go('new')}><span><b><em>🗺️</em>시나리오</b><small>삼국지 · 세계사</small></span></button>
            </div>
            <div className="home-tiles">
              {(hasSave || cloudHas) && <button onClick={() => setBox('saves')}><em>📂</em>불러오기</button>}
              {played && <button onClick={startTutorial}><em>🎓</em>튜토리얼</button>}
              <button onClick={() => setBox('medals')}><em>🏅</em>업적 {medals}/{ACHIEVEMENTS.length}</button>
              <button onClick={() => setBox('snd')}><em>⚙️</em>설정</button>
            </div>
            <InstallCard />
            <small className="home-ver">{versionText}</small>
          </div>}
        </div>
      )}
      {view === 'rogue' && <div className="setup-inner"><RogueSetup onStart={onStart} onClose={() => go('home')} run={run} onResume={() => open(run, '진행 중인 난세 도전을 불러올 수 없습니다.')} /></div>}
      {view === 'world' && <div className="setup-inner"><WorldSetup onStart={onStart} onClose={() => go('home')} run={conq} onResume={() => open(conq, '진행 중인 세계 정복을 불러올 수 없습니다.')} /></div>}
      {view === 'band' && <div className="setup-inner"><BandMake done="결성 완료" onDone={() => { reBand(); go('home'); }} onClose={hasSave || cloudHas ? () => go('home') : undefined} back="나중에" /></div>}
      {view === 'new' && <div className="setup-inner">
        <div className="row setup-top"><h2>시나리오</h2><button onClick={() => go('home')}>← 처음으로</button></div>
        {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}
        <h3 style={{ marginTop: 6 }}>1. 시대 선택</h3>
        <h4 className="scn-head">🌍 세계사</h4>
        <div className="timeline">
          {SCENARIOS.filter((s) => s.group === 'world')
            .sort((a, b) => a.startYear - b.startYear)
            .map((s) => (
              <button key={s.id} className={'tl-item' + (s.id === scnId ? ' sel' : '')} onClick={() => pick(s.id)} title={s.desc}>
                <span className="tl-dot" />
                <b>{fmtYear(s.startYear)}</b>
                <small>{s.era}</small>
              </button>
            ))}
        </div>
        {scn.group === 'world' && <p className="muted" style={{ fontSize: 13, margin: '4px 0 0' }}>{scn.desc}</p>}
        <h4 className="scn-head">🗺️ 지역</h4>
        <div className="scn-grid">
          {SCENARIOS.filter((s) => s.group !== 'world')
            .sort((a, b) => (a.group === 'random' ? -1 : b.group === 'random' ? 1 : a.startYear - b.startYear))
            .map((s) => (
              <button key={s.id} className={'scn' + (s.id === scnId ? ' sel' : '')} onClick={() => pick(s.id)}>
                <b>{s.name}</b>
                <small>{s.era}</small>
                <div style={{ fontSize: 12, marginTop: 6 }} className="muted">
                  {s.desc}
                </div>
              </button>
            ))}
        </div>
        <h3>2. 게임 옵션</h3>
        <div className="opt-rows">
          <Pick name="내 장수단" list={[[false, '미출전', band?.men?.length ? '선택한 세력의 장수로만 전투' : ''], [true, '출전', going.length ? `도읍에 병사 ${fmtTroops(going.reduce((a, m) => a + menOf(m, band), 0))}과 함께 합류 · 공적은 장수단에 누적` : '모든 장수가 중상으로 출전 불가']]} v={withBand && !!band?.men?.length} off={!band?.men?.length} set={(v) => { setWithBand(v); setPref('histBand', v); }} />
          {!band?.men?.length ? <div className="opt-band none"><small className="muted">모든 모드에서 함께하며 성장하는 장수들</small><button className="sm" onClick={() => go('band')}>장수단 결성</button></div> : withBand && <div className="opt-band"><BandPanel slim band={band} setBand={reBand} /></div>}
          {canWorld(baseScn) && <Pick name="전장 범위" list={SCOPES} v={scope} set={(v) => { setScope(v); setPlayer(0); }} />}
          <Pick name="지도 크기" list={DETAILS} v={detail} set={setDetail} />
          {scn.procedural && <div className="opt-row"><b>세력 수 {nationCount}</b><input type="range" min={4} max={14} value={nationCount} onChange={(e) => setNationCount(+e.target.value)} /></div>}
          {scn.procedural && <div className="opt-row"><b>지도 번호</b><div className="row" style={{ flexWrap: 'nowrap' }}><input value={seed} onChange={(e) => setSeed(e.target.value || '0')} style={{ width: 0, flex: 1 }} /><button onClick={() => setSeed(randomSeed())}>🎲 지도 변경</button></div><small className="muted">번호가 같으면 지도도 같습니다</small></div>}
          {OPTS.map(([k, name, L]) => <Pick key={k} name={name} list={L} v={rules[k]} set={(v) => setRules({ ...rules0, [k]: v })} />)}
        </div>
        <h3 ref={nationRef} style={{ scrollMarginTop: 12 }}>3. 세력 선택</h3>
        <p className="muted" style={{ marginTop: -4, fontSize: 13 }}>난이도는 이웃 세력과의 전력 차이로 매긴 추정치입니다. 세력 이름은 ✏️로 변경할 수 있습니다.</p>
        <div className="setup-body">
          <div className="preview" style={{ position: 'relative' }}>
            {!ready && (
              <div className="loading">
                <div className="spinner" />
                지도 생성 중… {scn.scope === 'world' ? '(세계 지도는 몇 초 걸립니다)' : ''}
              </div>
            )}
            {ready && preview ? (
              <MapView
                world={world}
                regions={preview.regions}
                nations={preview.nations.map((n) => ({ ...n, name: nameOf(n) }))}
                selected={preview.nations[pid]?.capital}
                me={pid}
                wide={scn.group === 'world' || scn.scope === 'world'}
                onClick={(rid) => {
                  const o = preview.regions[rid].owner;
                  if (o !== null) setPlayer(o);
                }}
              />
            ) : (
              <p style={{ padding: 20 }}>지도를 생성하지 못했습니다.</p>
            )}
          </div>
          <div className="nation-list">
            {preview?.nations.map((n) => {
              const ruler = preview.generals[n.ruler];
              return (
                <div key={n.id} role="button" tabIndex={0} className={'nation-item btnlike' + (n.id === pid ? ' sel' : '')} onClick={() => setPlayer(n.id)}>
                  <span>
                    <span className="chip" style={{ background: n.color }} />
                    <EditableName value={nameOf(n)} onSave={(t) => setNames({ ...names, [n.id]: t })} />
                    {ruler && ruler.name !== nameOf(n) && <small className="muted ni-ruler">{ruler.name}</small>}
                  </span>
                  <small className="muted" title="실제 게임(육각 지도)에서 이 세력이 갖고 시작하는 성 수 (관문 제외)">
                    {CIVS[n.civ]?.name} · {castlesOf(n.id) === null ? '성 …' : `🏯 ${castlesOf(n.id)}성`}
                    {rankOf(n.id) && <> · <b style={{ color: rankOf(n.id).color }}>{rankOf(n.id).name}</b></>}
                  </small>
                </div>
              );
            })}
          </div>
        </div>
        <div className="row start-bar">
          <span className="muted start-sel" key={`${scn.id}:${pid}:${hexCount ? 1 : 0}`}>
            {scn.name} · <b style={{ color: 'var(--text)' }}>{preview && nameOf(preview.nations[pid])}</b>{preview && castlesOf(pid) !== null && <> · 🏯 {castlesOf(pid)}성</>}{preview && rankOf(pid) && <> · <b style={{ color: rankOf(pid).color }}>{rankOf(pid).name}</b></>}{going.length > 0 && <> · 🚩 {going.length}명</>}
          </span>
          <button disabled={!ready} onClick={() => start(true)} title="모든 세력을 컴퓨터가 진행">
            👁️ 관전
          </button>
          <button className="primary" disabled={!ready} onClick={() => start(false)}>
            게임 시작 ▶
          </button>
        </div>
      </div>}
      {((view === 'home' && gate) || (view === 'new' && withBand)) && band?.chest && <Chest band={band} setBand={reBand} onClose={() => {}} />}
      {hall && band && <BandHall band={band} setBand={reBand} tab={hall} onClose={() => setHall('')} />}
      {gate && view === 'home' && band && <Hello />}
      <CModal open={box === 'saves'} title="📂 불러오기" onClose={() => setBox(null)}><SaveSlots onLoad={(d) => open(d, OLD)} /></CModal>
      <CModal open={box === 'medals'} title={`🏅 업적 ${medals}/${ACHIEVEMENTS.length}`} onClose={() => setBox(null)}>
        <small className="muted">업적 달성 보상 💠 옥 10</small>
        <div className="medals">{ACHIEVEMENTS.map((a) => { const g = achieved[a.id]; return <div key={a.id} className={'cd-row' + (g ? ' on' : '')}><CardIcon c={a} bg={g ? '#5b3f8c' : '#3a342d'} /><span><b>{a.name}</b><small>{a.desc}{g ? ` — ${g.nation}, ${g.turn}턴` : ''}</small></span></div>; })}</div>
      </CModal>
      <CModal open={box === 'snd'} title="⚙️ 설정" onClose={() => setBox(null)}><SettingsPanel tab="snd" /></CModal>
    </div>
  );
}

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
import { SCENARIOS, canWorld, worldVariant } from '../game/scenarios.js';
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
import { BandMake, BandPanel, useRest } from './Band.jsx';
import Chest from './Chest.jsx';
import { runEnd } from '../game/hex14rogue.js';
import { ACHIEVEMENTS, loadAchievements, loadMeta } from '../game/achievements.js';
import { CardIcon } from './RogueHud.jsx';
import { tourSeen } from './HexTour.jsx';

// 튜토리얼은 늘 같은 판: 삼국지 200년 · 조조 · 정해진 시드·역사 능력치 (나라마다 경우를 따지지 않게)
const TUT_SCN = 'threekingdoms200', TUT_SEED = 'tutorial', TUT_NATION = '조조';

// 게임 옵션: 저마다 고른 것의 뜻을 한 줄로 보여 줌
const OPTS = [
  ['difficulty', '난이도', [['easy', '쉬움', '내 수입과 처음 병력이 늘고, 반년 동안 적이 먼저 치지 않아요'], ['normal', '보통', '모든 나라가 같은 조건이에요'], ['hard', '어려움', '다른 나라의 수입과 처음 병력이 20% 많아요']]],
  ['fog', '시야', [[false, '모두 보임', '온 지도와 모든 나라의 병력이 보여요'], [true, '안개', '내 성과 부대 둘레만 보여요. 한 번 본 땅은 옅게 남아요']]],
  ['histStats', '장수 능력', [[true, '역사대로', '장비 무력 98처럼 역사 속 모습 그대로예요'], [false, '무작위', '능력치와 특성을 새로 섞어요. 나라마다 총합은 공평해요']]],
  ['finalWar', '천하 결전', [[true, '있음', '크게 앞서면 남은 나라가 뭉쳐 덤벼요. 작은 나라는 이웃을 이끌고 가장 센 나라를 칠 기회가 와요'], [false, '없음', '도시 80%를 차지해야 이겨요']]],
];

const DETAILS = [['coarse', '작게', '성이 적어 한 판이 짧아요'], ['normal', '보통', '알맞은 크기예요'], ['fine', '크게', '성이 1.4배로 많아 한 판이 길어요'], ['ultra', '아주 크게', '성이 1.8배로 많고 오래 걸려요. 오래된 폰에서는 느릴 수 있어요']];
const SCOPES = [['region', '이 지역만', '이 이야기의 땅에서만 겨뤄요'], ['world', '전 세계', '바깥도 같은 시대의 나라들로 채워져요. 처음 여는 데 몇 초 더 걸려요']];
// 고르기 한 줄: 이름 · 단추들 · 고른 것의 뜻
const Pick = ({ name, list, v, set, off }) => { const now = list.find(([k]) => k === v) || list[0]; return (
  <div className="opt-row"><b>{name}</b><div className="seg" role="group" aria-label={name}>{list.map(([k, t]) => <button key={t} className={k === v ? 'on' : ''} aria-pressed={k === v} disabled={off} onClick={() => set(k)}>{t}</button>)}</div>{now[2] && <small className="muted">{now[2]}</small>}</div>); };

const randomSeed = () => Math.random().toString(36).slice(2, 8);

export default function Setup({ onStart, onResume, hasSave, openView }) {
  const [view, setView] = useState(openView || 'home'); // home 제목 화면 · new 새 게임 고르기 · rogue 난세 도전 고르기 · world 세계 정복 고르기 · band 장수단 만들기 (새 게임에서)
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
  const [tut, setTut] = useState(false); // 🎓 튜토리얼을 준비하는 중
  const need = view === 'new' || tut; // 제목 화면에서는 지도를 만들지 않음 (켜자마자 버벅이지 않게)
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

  // 게임 시작은 큰 지도에서 몇 초 걸려 화면이 멈춘 것처럼 보이므로, 로딩 화면을 먼저 그린 뒤 만듦
  const [starting, setStarting] = useState(false);
  const start = (spectator = false) => {
    setStarting(true);
    setTimeout(() => {
      try {
        const state = createGame(world, scn, seed, pid, { ...opts, finalWar: rules.finalWar, revealMap: !rules.fog, revealTroops: !rules.fog, rememberExplored: true, names, spectator, detail }, loadHistory());
        const h = createHex14(world, state); if (!spectator && going.length) joinBand(h, band, { solo: false });
        onStart(world, scn, h);
      } catch (e) { console.error(e); setStarting(false); }
    }, 60);
  };
  // 🎓 튜토리얼: 정해진 지도가 준비되면 바로 시작
  const startTutorial = () => { setStarting(true); setScope('region'); setScnId(TUT_SCN); setSeed(TUT_SEED); setDetail('normal'); setTut(true); };
  useEffect(() => {
    if (!tut || !ready || scn.id !== TUT_SCN || seed !== TUT_SEED) return;
    setTut(false);
    setTimeout(() => {
      try {
        const tOpts = { histStats: true, difficulty: 'normal', revealMap: true, revealTroops: true, rememberExplored: true, detail: 'normal' };
        const probe = createGame(world, scn, TUT_SEED, 0, tOpts);
        const me = Math.max(0, probe.nations.findIndex((n) => n.name === TUT_NATION));
        const h = createHex14(world, createGame(world, scn, TUT_SEED, me, tOpts));
        h.tutorial = true; h.tutGame = true; // tutorial: 안내 중 · tutGame: 자동 저장 안 하는 연습 판
        onStart(world, scn, h);
      } catch (e) { console.error(e); setStarting(false); }
    }, 30);
  }, [tut, ready, scn, seed]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const open = (d, msg) => { setStarting(true); setTimeout(() => { if (!onResume(d)) { setStarting(false); setBox(null); setError(msg); } }, 60); };
  const OLD = '이 저장은 불러올 수 없습니다 — 업데이트로 지도 크기가 바뀌었거나 이전 버전입니다. 세계사 저장은 그대로 됩니다.';
  const li = last && describe(last.d, true), medals = Object.keys(achieved).length;

  return (
    <div className={'setup' + (view === 'home' ? ' at-home' : view === 'new' ? ' at-new' : '')}>
      {starting && (
        <div className="boot-loading">
          <div className="spinner" />
          <b>전장을 준비하는 중…</b>
          <small className="muted">성 배치·장수 배치·지도 그림 — 세계사는 10~20초 걸릴 수 있어요</small>
        </div>
      )}
      {view === 'home' && (
        <div className="home">
          <div className="home-art" />
          <div className="home-head">
            <div className="home-title"><b>TABLE WAR</b><i className="home-seal">천하</i></div>
            <div className="home-sub">천하를 놓고 겨루는 장수들의 전쟁</div>
          </div>
          <div className="home-gap" />
          <div className="home-menu">
            {error && <p className="home-err">{error}</p>}
            {last && <button className="primary home-btn home-go" onClick={() => open(last.d, OLD)}><span><b>이어하기</b><small>{li.title}</small><small>{li.sub}</small></span><i>▶</i></button>}
            {!played && <button className="primary home-btn home-go" onClick={startTutorial}><span><b>🎓 처음이라면 튜토리얼부터</b><small>조조로 3분 동안 직접 눌러 보며 배워요</small></span><i>▶</i></button>}
            <button className="home-btn rg" onClick={() => go('rogue')}><em>🎲</em><span><b>난세 도전{meta.runs || run ? null : <u>새 모드</u>}</b><small>{run ? `하던 도전 ${Math.min(run.state.turn, runEnd(run.state))}/${runEnd(run.state)}순 · 새 도전도 여기서` : band?.chest ? '아직 안 연 보물 상자가 있어요' : band?.men?.length ? `내 장수단 ${band.men.length}명과 함께 · 승리 ${meta.wins}번` : '내 장수단과 함께하는 짧은 판'}</small></span><i>›</i></button>
            <button className="home-btn" onClick={() => go('world')}><em>🌍</em><span><b>세계 정복{conq || achieved.world1 ? null : <u>새 모드</u>}</b><small>{conq ? describe(conq, true).sub : '성 하나에서 시작해 온 세계를 하나로'}</small></span><i>›</i></button>
            <button className="home-btn" onClick={() => go('new')}><em>🗺️</em><span><b>새 게임</b><small>삼국지·세계사 — 나라를 골라 통일까지</small></span><i>›</i></button>
            <div className="home-tiles">
              {(hasSave || cloudHas) && <button onClick={() => setBox('saves')}><em>📂</em>불러오기</button>}
              {played && <button onClick={startTutorial}><em>🎓</em>튜토리얼</button>}
              <button onClick={() => setBox('medals')}><em>🏅</em>업적 {medals}/{ACHIEVEMENTS.length}</button>
              <button onClick={() => setBox('snd')}><em>⚙️</em>설정</button>
            </div>
            <InstallCard />
            <small className="home-ver">판 {versionText}</small>
          </div>
        </div>
      )}
      {view === 'rogue' && <div className="setup-inner"><RogueSetup onStart={onStart} onClose={() => go('home')} setBusy={setStarting} run={run} onResume={() => open(run, '하던 난세 도전을 불러올 수 없습니다.')} /></div>}
      {view === 'world' && <div className="setup-inner"><WorldSetup onStart={onStart} onClose={() => go('home')} setBusy={setStarting} run={conq} onResume={() => open(conq, '하던 세계 정복을 불러올 수 없습니다.')} /></div>}
      {view === 'band' && <div className="setup-inner"><BandMake back="← 새 게임" done="이 셋으로 정하기" onDone={() => { setPref('histBand', true); setWithBand(true); go('new'); }} onClose={() => go('new')} /></div>}
      {view === 'new' && <div className="setup-inner">
        <div className="row setup-top"><h2>🗺️ 새 게임</h2><button onClick={() => go('home')}>← 처음으로</button></div>
        {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}
        <h3 style={{ marginTop: 6 }}>1. 시나리오</h3>
        <h4 className="scn-head">🌍 연도별 세계사</h4>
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
        <h4 className="scn-head">🗺️ 지역사</h4>
        <div className="scn-grid">
          {SCENARIOS.filter((s) => s.group !== 'world')
            .sort((a, b) => (a.group === 'random' ? -1 : b.group === 'random' ? 1 : a.startYear - b.startYear))
            .map((s) => (
              <button key={s.id} className={'scn' + (s.id === scnId ? ' sel' : '')} onClick={() => pick(s.id)}>
                <b>{s.name}</b>
                <small>
                  {s.group === 'random' ? '' : `${fmtYear(s.startYear)} · `}
                  {s.era}
                </small>
                <div style={{ fontSize: 12, marginTop: 6 }} className="muted">
                  {s.desc}
                </div>
              </button>
            ))}
        </div>
        <h3>2. 게임 옵션</h3>
        <div className="opt-rows">
          <Pick name="내 장수단" list={[[false, '안 데려감', band?.men?.length ? '고른 나라의 장수들로만 겨뤄요' : ''], [true, '데려감', going.length ? `고른 나라의 도읍에서 병사 ${fmtTroops(going.reduce((a, m) => a + menOf(m), 0))}과 함께 시작해요. 쌓은 공적은 판을 끝내지 않아도 남아요` : '지금은 모두 크게 다쳐 쉬고 있어요']]} v={withBand && !!band?.men?.length} off={!band?.men?.length} set={(v) => { setWithBand(v); setPref('histBand', v); }} />
          {!band?.men?.length ? <div className="opt-band none"><small className="muted">판을 넘어 함께 자라는 나만의 장수들이에요</small><button className="sm" onClick={() => go('band')}>장수단 만들기</button></div> : withBand && <div className="opt-band"><BandPanel slim band={band} setBand={reBand} onReset={reBand} /></div>}
          {canWorld(baseScn) && <Pick name="무대" list={SCOPES} v={scope} set={(v) => { setScope(v); setPlayer(0); }} />}
          <Pick name="지도 크기" list={DETAILS} v={detail} set={setDetail} />
          {scn.procedural && <div className="opt-row"><b>나라 {nationCount}곳</b><input type="range" min={4} max={14} value={nationCount} onChange={(e) => setNationCount(+e.target.value)} /></div>}
          {scn.procedural && <div className="opt-row"><b>지도 번호</b><div className="row" style={{ flexWrap: 'nowrap' }}><input value={seed} onChange={(e) => setSeed(e.target.value || '0')} style={{ width: 0, flex: 1 }} /><button onClick={() => setSeed(randomSeed())}>🎲 다른 지도</button></div><small className="muted">같은 번호는 같은 지도를 만들어요</small></div>}
          {OPTS.map(([k, name, L]) => <Pick key={k} name={name} list={L} v={rules[k]} set={(v) => setRules({ ...rules0, [k]: v })} />)}
        </div>
        <h3 ref={nationRef} style={{ scrollMarginTop: 12 }}>3. 국가 선택</h3>
        <p className="muted" style={{ marginTop: -4, fontSize: 13 }}>쉬움~매우 어려움은 이웃과 힘을 견준 어림입니다. 나라 이름은 ✏️로 바꿀 수 있습니다. 장수 이름은 게임 중 장수 목록에서 바꿉니다.</p>
        <div className="setup-body">
          <div className="preview" style={{ position: 'relative' }}>
            {!ready && (
              <div className="loading">
                <div className="spinner" />
                지도를 만드는 중… {scn.scope === 'world' ? '(세계판은 몇 초 걸립니다)' : ''}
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
                  <small className="muted" title="실제 게임(육각 지도)에서 이 나라가 갖고 시작하는 성 수 (관문 제외)">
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
          <button disabled={!ready} onClick={() => start(true)} title="모든 나라를 컴퓨터가 진행">
            👁️ 관전으로 시작
          </button>
          <button className="primary" disabled={!ready} onClick={() => start(false)}>
            게임 시작 ▶
          </button>
        </div>
      </div>}
      {view === 'new' && withBand && band?.chest && <Chest band={band} setBand={reBand} onClose={() => {}} />}
      <CModal open={box === 'saves'} title="📂 불러오기" onClose={() => setBox(null)}><SaveSlots onLoad={(d) => open(d, OLD)} /></CModal>
      <CModal open={box === 'medals'} title={`🏅 업적 ${medals}/${ACHIEVEMENTS.length}`} onClose={() => setBox(null)}>
        <small className="muted">업적을 하나 이룰 때마다 💠 옥 10개를 받아요</small>
        <div className="medals">{ACHIEVEMENTS.map((a) => { const g = achieved[a.id]; return <div key={a.id} className={'cd-row' + (g ? ' on' : '')}><CardIcon c={a} bg={g ? '#5b3f8c' : '#3a342d'} /><span><b>{a.name}</b><small>{a.desc}{g ? ` — ${g.nation}, ${g.turn}순` : ''}</small></span></div>; })}</div>
      </CModal>
      <CModal open={box === 'snd'} title="⚙️ 설정" onClose={() => setBox(null)}><SettingsPanel tab="snd" /></CModal>
    </div>
  );
}

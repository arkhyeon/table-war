import { RANKS, rankNations } from '../game/nationRank.js';
import { useGfx } from './GfxPanel.jsx';
import SettingsPanel from './SettingsPanel.jsx';
import { setScene } from '../audio.js';
import CModal from './CModal.jsx';
import { document } from '../gl/host.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { versionText } from '../version.js';
import InstallCard from './InstallCard.jsx';
import { pref, setPref } from '../prefs.js';
import { canVibrate } from '../haptics.js';
import MapView from './MapView.jsx';
import EditableName from './EditableName.jsx';
import SaveSlots, { describe } from './SaveSlots.jsx';
import RogueSetup from './RogueSetup.jsx';
import { cloudList } from '../cloud.js';
import { SCENARIOS, canWorld, worldVariant } from '../game/scenarios.js';
import { generateWorld, MAP_DETAIL } from '../game/mapgen.js';
import { fmtYear } from '../game/weather.js';
import { createGame } from '../game/setup.js';
import { createHex14 } from '../game/hex14.js';
import { CIVS } from '../game/civs.js';
import { loadHistory, loadSlot, lastSlot, loadBand, ROGUE, SLOT_COUNT } from '../storage.js';
import { runEnd } from '../game/hex14rogue.js';
import { ACHIEVEMENTS, loadAchievements, loadMeta } from '../game/achievements.js';
import { CardIcon } from './RogueHud.jsx';
import { tourSeen } from './HexTour.jsx';

// 튜토리얼은 늘 같은 판: 삼국지 200년 · 조조 · 정해진 시드·역사 능력치 (나라마다 경우를 따지지 않게)
const TUT_SCN = 'threekingdoms200', TUT_SEED = 'tutorial', TUT_NATION = '조조';

const randomSeed = () => Math.random().toString(36).slice(2, 8);

export default function Setup({ onStart, onResume, hasSave, openRogue }) {
  const [view, setView] = useState(openRogue ? 'rogue' : 'home'); // home 제목 화면 · new 새 게임 고르기 · rogue 난세 도전 고르기
  const go = (v) => { setView(v); document.querySelector('.setup')?.scrollTo(0, 0); };
  const [scnId, setScnId] = useState('threekingdoms200');
  const [seed, setSeed] = useState(randomSeed);
  const [nationCount, setNationCount] = useState(8);
  const [detail, setDetail] = useState('normal');
  const [scope, setScope] = useState('region');
  const [player, setPlayer] = useState(0);
  const [error, setError] = useState('');
  const [box, setBox] = useState(null); // 제목 화면에서 연 창: saves 불러오기 · medals 업적 · snd·gfx 설정(소리·그래픽)
  const [cloudHas, setCloudHas] = useState(false); // 클라우드에 저장이 있으면 이어하기 버튼을 보임
  useEffect(() => { let on = true; cloudList(SLOT_COUNT).then((m) => on && setCloudHas(Object.keys(m).length > 0)); return () => { on = false; }; }, []);
  const G = useGfx();
  useEffect(() => { setScene('title'); }, []);
  const [vibe, setVibe] = useState(() => pref('vibe', true));
  const [rules0, setRules] = useState({ revealMap: true, revealTroops: true, rememberExplored: true, showBattles: true, showArmy: true, finalWar: true, histStats: null, difficulty: 'normal' }); // histStats null = 고르지 않음: 역사 판은 역사 능력치, 랜덤 지도는 무작위
  const [names, setNames] = useState({});
  const achieved = useMemo(loadAchievements, []), meta = useMemo(loadMeta, []);
  const played = tourSeen() || !!hasSave || cloudHas || meta.runs > 0 || Object.keys(achieved).length > 0; // 한 판이라도 해 봤으면 튜토리얼은 맨 아래 작은 단추로
  const last = useMemo(lastSlot, [box]); // eslint-disable-line react-hooks/exhaustive-deps -- 가장 최근에 하던 판 (불러오기 창에서 지웠을 수 있어 닫을 때 다시 봄)
  const band = useMemo(loadBand, [view]); // 내 장수단
  const run = useMemo(() => { const d = last?.k === ROGUE ? last.d : loadSlot(ROGUE); return d?.state && !d.state.over ? d : null; }, [last]); // 하던 난세 도전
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
        const state = createGame(world, scn, seed, pid, { ...opts, ...rules, names, spectator, detail }, loadHistory());
        onStart(world, scn, createHex14(world, state));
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
        const tOpts = { histStats: true, difficulty: 'normal', revealMap: true, revealTroops: true, rememberExplored: true, showBattles: true, showArmy: true, detail: 'normal' };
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
        {baseScn.group === 'region' && (
          <div className="row" style={{ marginBottom: 8 }}>
            <span>무대</span>
            <button className={scope !== 'world' || !canWorld(baseScn) ? 'primary' : ''} onClick={() => setScope('region')}>🗺️ 이 지역만</button>
            <button className={scope === 'world' && canWorld(baseScn) ? 'primary' : ''} disabled={!canWorld(baseScn)} onClick={() => { setScope('world'); setPlayer(0); }}>🌍 전 세계</button>
            <span className="muted" style={{ fontSize: 12 }}>
              전 세계: 무대는 잘게 나뉘고, 바깥은 같은 시대의 다른 나라들로 채워집니다(뒤가 비지 않음).
            </span>
          </div>
        )}
        <div className="row" style={{ marginBottom: 12 }}>
          {scn.procedural && (
            <>
          <span>시드</span>
          <input value={seed} onChange={(e) => setSeed(e.target.value || '0')} style={{ width: 120 }} />
          <button onClick={() => setSeed(randomSeed())}>🎲 랜덤</button>
            </>
          )}
          <span style={{ marginLeft: scn.procedural ? 12 : 0 }} title="지역을 얼마나 잘게 나눌지. 잘게 할수록 지역·나라 영토가 많아지고 한 판이 길어집니다.">🧩 지역 크기</span>
          <select value={detail} onChange={(e) => setDetail(e.target.value)}>
            {Object.entries(MAP_DETAIL).map(([k, v]) => (
              <option key={k} value={k}>
                {v.name}
              </option>
            ))}
          </select>
          {scn.procedural && (
            <>
              <span style={{ marginLeft: 12 }}>국가 수 {nationCount}</span>
              <input type="range" min={4} max={14} value={nationCount} onChange={(e) => setNationCount(+e.target.value)} />
              <button className="sm" title="국가 수를 4~14 중 무작위로" onClick={() => setNationCount(4 + Math.floor(Math.random() * 11))}>🎲</button>
            </>
          )}
          <span className="muted" style={{ fontSize: 12 }}>
            {scn.procedural ? '같은 시드는 같은 지도를 만듭니다.' : '역사 시나리오는 그 시대의 정해진 지도·국가 배치로 시작합니다.'}
          </span>
        </div>
        <h3>2. 게임 옵션</h3>
        <div className="setup-gfx"><button onClick={() => setBox('gfx')}>⚙️ 그래픽 설정 (지금: {G.mode === 'auto' ? `자동 · ${['고', '중', '저'][G.q]}` : ['고', '중', '저'][G.q]})</button></div>
        <div className="setup-opts">
          {[
            ['revealMap', '🗺️ 지도 전체 공개', '끄면 내 성 둘레 5칸·내 부대 둘레 4칸 밖은 안개로 가려지고 적 부대·못 본 성이 안 보임'],
            ['revealTroops', '👁️ 병력 전체 공개', '끄면 시야 밖 적 성·부대의 병력은 ?로 표시'],
            ['rememberExplored', '🧭 탐색 지역 기억', '한 번 본 땅·성은 옅은 안개로 계속 보임 (지도 전체 공개를 껐을 때)'],
            ['showBattles', '⚔️ 일기토·전법 장면', '내 장수가 낀 일기토 장면과 고유 전법 컷인을 보여 줌'],
            ['showArmy', '💂 이동 애니메이션', '부대가 칸을 따라 움직이는 모습을 보여 줌. 끄면 하루가 바로 넘어감'],
            ['finalWar', '👑 천하 결전', '큰 나라: 한 해가 지나 홀로 크게 앞서면(도시 넷 가운데 하나) 남은 나라가 모두 뭉쳐 덤빕니다. 작은 나라: 30순부터 이웃들이 우리를 맹주로 모셔 가장 센 나라를 함께 칩니다. 상대의 도읍을 빼앗으면 승리. 끄면 도시 80%까지 차지해야 이김'],
            ['histStats', '📜 역사 능력치 사용', '켜면 장비 무력 98처럼 역사 속 능력치 그대로 (역사 시나리오의 기본). 끄면 능력치·특성이 무작위, 나라마다 총합만 공평하게 (랜덤 지도의 기본)'],
          ].map(([k, label, tip]) => (
            <label key={k} title={tip}>
              <input type="checkbox" checked={rules[k]} onChange={(e) => setRules({ ...rules0, [k]: e.target.checked })} /> {label}
            </label>
          ))}
          {canVibrate() && (
            <label title="내 부대가 부딪힐 때, 성을 얻거나 잃을 때, 적이 내 성을 노릴 때 폰이 진동 (이 기기에 저장, 게임 중 ⋯ 메뉴의 📳로도 바꿈)">
              <input type="checkbox" checked={vibe} onChange={(e) => { setPref('vibe', e.target.checked); setVibe(e.target.checked); }} /> 📳 진동
            </label>
          )}
          <label className="so-diff" title="쉬움: 내 수입·처음 병력이 늘고 18순 동안 먼저 쳐들어오지 않으며 적이 약함 · 어려움: 적의 수입·처음 병력 +20%">
            🎚️ 난이도{' '}
            <select value={rules.difficulty} onChange={(e) => setRules({ ...rules0, difficulty: e.target.value })}>
              <option value="easy">쉬움</option>
              <option value="normal">보통</option>
              <option value="hard">어려움</option>
            </select>
          </label>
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
            {scn.name} · <b style={{ color: 'var(--text)' }}>{preview && nameOf(preview.nations[pid])}</b>{preview && castlesOf(pid) !== null && <> · 🏯 {castlesOf(pid)}성</>}{preview && rankOf(pid) && <> · <b style={{ color: rankOf(pid).color }}>{rankOf(pid).name}</b></>}
          </span>
          <button disabled={!ready} onClick={() => start(true)} title="모든 나라를 컴퓨터가 진행">
            👁️ 관전으로 시작
          </button>
          <button className="primary" disabled={!ready} onClick={() => start(false)}>
            게임 시작 ▶
          </button>
        </div>
      </div>}
      <CModal open={box === 'saves'} title="📂 불러오기" onClose={() => setBox(null)}><SaveSlots onLoad={(d) => open(d, OLD)} /></CModal>
      <CModal open={box === 'medals'} title={`🏅 업적 ${medals}/${ACHIEVEMENTS.length}`} onClose={() => setBox(null)}>
        <div className="medals">{ACHIEVEMENTS.map((a) => { const g = achieved[a.id]; return <div key={a.id} className={'cd-row' + (g ? ' on' : '')}><CardIcon c={a} bg={g ? '#5b3f8c' : '#3a342d'} /><span><b>{a.name}</b><small>{a.desc}{g ? ` — ${g.nation}, ${g.turn}순` : ''}</small></span></div>; })}</div>
      </CModal>
      <CModal open={box === 'gfx' || box === 'snd'} title="⚙️ 설정" onClose={() => setBox(null)}><SettingsPanel tab={box} /></CModal>
    </div>
  );
}

import { Component, useEffect, useRef, useState } from 'react';
import Setup from './components/Setup.jsx';
import Hex14 from './components/Hex14.jsx';
import TouchTips from './components/TouchTips.jsx';
import Loading from './components/Loading.jsx';
import { skipBoot } from './components/Boot.jsx';
import { load } from './loading.js';
import { dress } from './deco.js';
import { generateWorld } from './game/mapgen.js';
import { normalizeHex14 } from './game/hex14.js';
import { getScenario } from './game/scenarios.js';
import { buildGrid } from './game/hex14.js';
import { loadSave, loadSlot, deleteSlot, autoKey, writeSave, writeHistory, hasSave, backupPending, loadBand, saveBand } from './storage.js';
import { creditBand } from './game/hex14band.js';
import { cloudSave } from './cloud.js';
import { describe } from './components/SaveSlots.jsx';

// 게임 중이라는 표시 (이 탭에서만 유지). 폰 브라우저가 메모리 때문에 페이지를 다시 열면 처음 화면 대신 이어서 들어감
const PLAYING = 'tw-playing';
const ss = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* 무시 */ } }, del: (k) => { try { sessionStorage.removeItem(k); } catch { /* 무시 */ } } };
const markOf = (st) => String(autoKey(st) || 1); // 일반 판은 '1', 난세 도전·세계 정복은 저장 칸 이름
const playingSave = () => { const k = ss.get(PLAYING); return k && k !== '1' ? loadSlot(k) : loadSave(); };
// 1분 안에 세 번째로 다시 열리면 이어 들어가지 않음 (들어가자마자 또 꺼지는 경우 처음 화면에서 멈추게)
const shouldAutoResume = () => {
  if (!ss.get(PLAYING) || !playingSave()) return false;
  const recent = Date.now() - +(ss.get('tw-autores-t') || 0) < 60000, n = recent ? +(ss.get('tw-autores') || 0) + 1 : 1;
  ss.set('tw-autores', String(n)); ss.set('tw-autores-t', String(Date.now()));
  return n <= 2;
};

// 화면을 그리다 뜻밖의 오류가 나도 까만 화면으로 멈추지 않게: 저장된 데서 바로 이어 하도록 안내
class Oops extends Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err) { console.error(err); }
  render() {
    const { err } = this.state; if (!err) return this.props.children; const on = !!ss.get(PLAYING) && !!playingSave();
    return (
      <div className="boot-loading oops">
        <b>⚠️ 화면에 문제가 발생했습니다</b>
        <small className="muted">{on ? '진행 상황은 저장되어 있습니다. 눌러서 이어 하세요.' : '저장된 판은 그대로 있습니다. 다시 실행하세요.'}</small>
        <button className="primary" onClick={() => location.reload()}>{on ? '▶ 이어서 하기' : '다시 열기'}</button>
        {on && <button onClick={() => { ss.del(PLAYING); location.reload(); }}>처음 화면으로</button>}
        <small className="muted oops-m">{String(err?.message || err).slice(0, 140)}</small>
      </div>
    );
  }
}

export default function Root() { return <Oops><App /><Loading /></Oops>; }

function App() {
  const [session, setSession] = useState(null); // { world, scn }
  const [game, setGame] = useState(null);
  const [again, setAgain] = useState(null); // 결산에서 「한 판 더」: 바로 열 화면 (rogue · world)
  const [gen, setGen] = useState(0); // 불러올 때마다 게임 화면을 새로 그림
  const cloudKey = useRef(null);

  // 자동 저장: 턴이 바뀌면 바로, 턴 중간(하루 진행·명령)에는 손이 멈추고 1.5초 뒤에 한 번만 (턴을 재생하는 동안 날마다 큰 상태를 저장하느라 끊기지 않게). 창을 닫을 때도 저장
  const saveT = useRef(null), latest = useRef(null);
  useEffect(() => {
    const flush = () => { if (latest.current) { writeSave(latest.current); latest.current = null; } backupPending(); };
    // 폰: 다른 앱으로 넘어가면(화면이 가려지면) 바로 저장 — 폰은 뒤로 간 앱을 창 닫기 신호 없이 꺼 버리는 일이 많음
    const hide = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hide);
    return () => { window.removeEventListener('beforeunload', flush); window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', hide); };
  }, []);
  useEffect(() => {
    if (!game || !session || game.tutGame || game.picking) return; // 튜토리얼 판·시작할 성을 고르는 동안은 자동 저장하지 않음 (진짜 저장을 덮지 않게)
    if (game.rogue && !ss.get(PLAYING)) ss.set(PLAYING, markOf(game)); // 세계 정복: 성을 고른 뒤부터
    const data = { scenarioId: game.scenarioId, seed: game.seed, state: game };
    latest.current = data;
    clearTimeout(saveT.current);
    const now = () => { if (latest.current === data) { writeSave(data); latest.current = null; } };
    if (game.day === 0 || game.over) now(); else saveT.current = setTimeout(now, 1500);
    // 내 장수단이 이 턴에 쌓은 공적과 자란 능력은 바로 장수단에 적음 (긴 판을 끝내지 않고 나가도 남게)
    if (game.band && game.day === 0 && !game.spectator) { const b = loadBand(); if (b?.men && creditBand(game, b)) saveBand(b); }
    writeHistory(game.appearHistory);
    // 클라우드 자동 저장은 턴이 바뀔 때만 (하루마다 쓰면 너무 잦음)
    const key = `${game.turn}:${game.over ? 1 : 0}`;
    if (cloudKey.current !== key && !game.rogue) {
      cloudKey.current = key;
      cloudSave(0, data, describe({ ...data, savedAt: Date.now() }));
    }
  }, [game, session]);

  const start = (world, scn, state) => {
    dress(state); // 꾸미기에서 고른 깃발 색
    if (state?.tutGame || state?.spectator) ss.del(PLAYING); else ss.set(PLAYING, markOf(state));
    setSession({ world, scn });
    setGame(state);
    setGen((v) => v + 1);
  };

  // 저장을 엶: 불러오는 화면을 띄우고 차례로 (열 수 없는 저장이면 false)
  const resume = async (data) => {
    const save = data || playingSave();
    if (!save) return false;
    const scn = getScenario(save.scenarioId);
    if (!scn || save.state?.mode !== 'hex14') return false; // 예전 지역 모드 저장은 더 이상 열지 않음
    const li = describe({ ...save, savedAt: save.savedAt || Date.now() }, true); let world;
    try {
      await load(li.title, [
        ['지도를 펼치는 중', 6, () => { world = generateWorld(scn, save.seed, save.state.opts?.detail || 'normal', save.state.mapV || 1); }],
        ['저장된 판을 되살리는 중', 2, () => {
          const grid = buildGrid(world); if (save.state.owner?.length !== grid.N) throw new Error('old-map'); // 지도 크기가 바뀐(업데이트 전) 저장은 칸 수가 달라 불러올 수 없음
          start(world, scn, normalizeHex14(save.state, grid));
        }],
      ], { sub: li.sub });
      return true;
    } catch (e) { if (e.message !== 'old-map') console.error(e); return false; }
  };

  // 갑자기 다시 열렸으면(폰에서 메모리 부족 등) 마지막 자동 저장으로 바로 이어 들어감
  const [resuming, setResuming] = useState(shouldAutoResume);
  useEffect(() => {
    if (!resuming) return;
    skipBoot(); resume().then((ok) => { if (!ok) ss.del(PLAYING); setResuming(false); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (resuming && !session) return <div className="setup at-home" />;
  if (!session || !game) return <><Setup onStart={start} onResume={resume} hasSave={hasSave()} openView={again} /><TouchTips /></>;
  return <><Hex14 key={gen} world={session.world} game={game} setGame={setGame} onLoad={resume} onExit={(more) => { if (game.rogue && game.over) deleteSlot(autoKey(game)); ss.del(PLAYING); setAgain(more || null); setSession(null); setGame(null); }} /><TouchTips /></>;
}

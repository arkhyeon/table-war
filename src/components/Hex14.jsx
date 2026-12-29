import { document, window, createPortal } from '../gl/host.js';
import { capturesFx, startFx, crisisFx, bossFx, itemFx, siteFx, cardFx, endFx } from './scenes.js';
import { stage, off, jolting, heldBy, ghosts, blazes, meleeLive, resetMelee } from './melee.js';
import DuelView, { duelMs } from './DuelView.jsx';
import Roles, { usedBy, abilityTip } from './Roles.jsx';
import { clearFx } from '../gl/fx.js';
import { MapGL, textWidth } from '../gl/mapgl.js';
import { reach, foeDistances, pathDays, BANDS, TOWER_R } from '../game/hex14reach.js';
import { bakeTerrain, bakeOwners, landView, seaColor, washTiles, gridLines, gridAll, outline } from '../gl/terrain.js';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { inLeague } from '../game/hex14league.js';
import { answerOffer, answerAll, nextMerit, traitName, offerOpts, stepsOf } from '../game/hex14merit.js';
import { uiConfirm, uiAlert } from '../dialog.js';
import SaveSlots from './SaveSlots.jsx';
import Result from './Result.jsx';
import { RogueHud, CardPick } from './RogueHud.jsx';
import { pickCard, rerollCard, runEnd, earlyOk, callLast, CRISES } from '../game/hex14rogue.js';
import { settle } from '../game/achievements.js';
import HexTour from './HexTour.jsx';
import { versionText } from '../version.js';
import { metNations, roomOf, findPath, buildGrid, stepDay, endTurn14, sortie, order, commandCap, gensOf, unitStats, nearestCastle, draft14, noteDraft, draftAgain, draftAgainPlan, draftFront, draftFrontPlan, draftMax14, draftSoft, draftCost, DAYS, dateOf, TERRAIN_NAME, castleIncome, landShare, enemy, districtTiles, queueOrder, orderNew, sendTroops, absDay, splitUnit, splitAll, buildSiege, summonGeneral, siegeCost, capOf, convoyDays, besieged, draftLeft14, planFront, sendFront, idleUnits, sendHome, fogOn, troopsHidden, sightOf, siegeStuck, sideName, moveCost, DEF14, canMerge, mergeUnits } from '../game/hex14.js';
import { aiTurn14, STRATS, warmAI } from '../game/hex14ai.js';
import { muteAll, sfx, setMood, holdSfx, setScene, setAmbient, heat, musicOnce, uiSfx } from '../audio.js';
import { cueOf } from '../audio/cue.js';
import { useAudio } from './SoundPanel.jsx';
import SettingsPanel from './SettingsPanel.jsx';
import { T } from '../game/rules.js';
import { lordOf, vassalChance, protectChance, surrenderChance, demandVassal, askProtection, urgeSurrender, surrWait, VASSAL_WAIT, WARY, fresh, declareIndependence, vassalInboxText } from '../game/hex14vassal.js';
import { guardOk, guardsOf } from '../game/hex14guard.js';
import { pactFull, pactMax, pactCost, ROLES, jobGen, volOf, foodIn, goldOf, popGold, harvestOf, foodUse, relOf, pactOf, PACT, acceptChance, gift, propose, renewPact, ransomValue, ransomChance, offerRansom, renewChance, RENEW_WINDOW, answerInbox, recruit, recruitChance, release, execute, powerOf, HARVEST_MONTH, trade, MARKET, isRuler, envoyOf, giftSizes, giftGain, bordering } from '../game/hex14gov.js';
import { TERRAIN } from '../game/rules.js';
import { tlabel, tdesc, TIER_NAME, T14, castleStats } from '../game/hex14traits.js';
import { corner, pixelToCell } from '../game/hex.js';
import { getScenario } from '../game/scenarios.js';
import { fmtTroops, fmtGold } from '../game/format.js';
import Slider from './Slider.jsx';
import { fixJosa } from '../game/josa.js';
import { onPortrait, portraitCanvas, portraitURL } from '../game/portrait.js';
import { drawCastle, drawFort, GROUND } from '../game/citysprite.js';
import { styleOf, settle as settlePeople } from '../game/cityplace.js';
import { weatherText, weatherAt, weatherShare, warmWeather, uniqueOf, slotOf, tacRate, groundAt, groundWords, WEATHER } from '../game/hex14extra.js';
import { groundMap } from '../gl/ground.js';
import { BUILDINGS, PERKS, BTURNS, canBuild, startBuild, cancelBuild, razeOne, buildPlan, buildAll, foodMake, fortSeen, bl, lv, slotsOf, usedSlots, foundCity, foundCheck, foundSpots, FOUND_COST, FOUND_TURNS, buildCost, FORTS, fortCheck, startFort, castleFortCheck } from '../game/hex14build.js';
import { hasPolicy, POLICIES, POLICY_UPKEEP, policyCost, policyKeep, policySlots, policyTips, adoptPolicy, dropPolicy } from '../game/hex14policy.js';
import { AFFAIRS, answerAffair, rollAffair } from '../game/hex14affairs.js';
import { AffairCard, Boons } from './AffairCard.jsx';
import FinalHud from './FinalHud.jsx';
import WinPath from './WinPath.jsx';
import { bossNeed } from '../game/hex14boss.js';
import { shut, stages } from '../game/hex14final.js';
import Assault from './Assault.jsx';
import { setMarch, planGens, sendFrontAll } from '../game/hex14march.js';
import { ITEMS, itemName, itemText, itemsOf, itemFit, moveItem, letItem, tidyItems, brosOf } from '../game/hex14items.js';
import { pref, setPref } from '../prefs.js';
import { gfx, mapDpr, restMs, stepDown } from '../gfx.js';
import { useGfx } from './GfxPanel.jsx';
import CModal from './CModal.jsx';
import SortieSheet from './SortieSheet.jsx';
import { GRADES, oddsFor, knownGuard, bestStrike, strikeTip, unitStrike, holdDays, RANK } from '../game/hex14odds.js';
import { canScout, startScout, scoutPick, scoutFrom, sendScout, SCOUT_TROOPS } from '../game/hex14scout.js';
import { SITES, siteKnown, siteOpen, sitePlan, sendToSite } from '../game/hex14sites.js';
import { drawWonder } from '../game/wonderart.js';
import { lendGL, returnGL } from '../gl/wonderpic.js';
import SiteCard from './SiteCard.jsx';
import { buzz, BUZZ, canVibrate } from '../haptics.js';

// ───────── 육각 전장 화면: 육각 칸 지도 + 도시·관문 + 부대 깃발 + 10일 진행 ─────────
const NEUTRAL = '#b9b2a0';
const clone = (s) => structuredClone(s);
const ownerColor = (s, o) => (o !== null && o >= 0 && s.nations[o] ? s.nations[o].color : NEUTRAL);

const isPhone = () => window.innerWidth <= 760; // 폰 화면 (아래 시트 배치)
// 굵은 글자 폭: 글자마다 한 번만 재고 크기에 비례해 씀 (매 장면 수백 번 재면 확대·끌기가 끊겼음 — 프로파일)
const textW = (text, px) => textWidth('bold 100px sans-serif', text) * px / 100;
// 폰은 그림 메모리를 아낌: 바탕 지도 2048점, 화면 배율 2까지, 확대 조각 36장까지 (폰 브라우저가 메모리가 모자라면 페이지를 꺼 버려 처음 화면으로 돌아갔음)
const mapScale = (grid) => Math.min(3, (isPhone() ? 1600 : 4096) / Math.max(grid.W, grid.H));
// 며칠 안에 닿는 땅의 색: [줄·바탕색, 바탕 짙기, 이름표 바탕, 이름표 글]
const PACT_NOTE = { truce: '맺으면 반년(18순) 동안 서로 치지 않아요.', ally: '맺으면 1년(36순) 동안 서로 치지 않아요.', guard: '1년(36순) 동안 서로 치지 않고, 한쪽 성이 공격받으면 다른 쪽도 함께 싸워요. 우리도 6순 안에 도와야 해요.' };
const runLeft = (g) => (g.rogue ? Math.max(1, runEnd(g) + 1 - g.turn) : 999); // 난세가 끝날 때까지 남은 순 (이번 순도 셈)
const pactNote = (g, type) => (runLeft(g) <= (type === 'truce' ? 18 : 36) ? PACT_NOTE[type].replace(/(반년|1년)\(\d+순\) 동안/, '판이 끝날 때까지') : PACT_NOTE[type]);
const BAND = { 3: [[255, 226, 120, 1], 0.2, 'rgba(92,66,8,0.94)', '#ffe58a'], 6: [[116, 214, 255, 1], 0.13, 'rgba(14,66,100,0.94)', '#c4ecff'], 10: [[150, 160, 255, 1], 0.07, 'rgba(44,44,110,0.94)', '#d9dcff'] };
// 폰 위쪽 정보 줄: 글이 길어 성 수 칸이 화면 밖으로 잘리면 칸을 좁히고, 그래도 넘치면 날씨 그림을, 그다음은 수입을 뺌. 글자 폭을 어림해 고르니 자꾸 빗나가, 놓인 자리를 직접 잼
const TIGHT = ['', ' tight', ' tight tight2', ' tight tight2 tight3'];
function TopStats({ k, title, children }) { // k: 적힌 글 — 바뀌면 가장 넓은 단계부터 다시 재어, 잘리는 동안 한 단계씩 좁힘
  const ref = useRef(null), [fit, setFit] = useState({ k: '', n: 0 }), key = `${k}|${window.innerWidth}`, n = fit.k === key ? fit.n : 0;
  useLayoutEffect(() => {
    const el = ref.current; if (!el || n >= TIGHT.length - 1 || window.innerWidth > 760) return; const R = el.getBoundingClientRect().right;
    if ([...el.querySelectorAll('.pill')].some((x) => { const r = x.getBoundingClientRect(); return r.width && r.right > R + 0.5; })) setFit({ k: key, n: n + 1 });
  }, [key, n]);
  useEffect(() => { const f = () => setFit({ k: '', n: 0 }); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []); // 폰을 돌리면 다시 잼
  return <div ref={ref} className={'tb-stats' + TIGHT[n]} title={title}>{children}</div>;
}
const TILE_SC = 40; // 확대 조각의 가장 촘촘한 배율 (12로 묶었더니 끝까지 확대하면 강·국경이 계단처럼 보였음)
const FLAMES = [[-0.19, -0.13, 0.28], [0.21, -0.08, 0.25], [0.02, 0.07, 0.2], [-0.35, 0.02, 0.17], [0.36, 0.05, 0.17], [0.05, -0.24, 0.27]]; // 공성 중인 성에 불이 붙는 자리 [가로, 세로, 높이] (성 그림 폭의 몫)
const OWN_SC = 0.5; // 전체 영토 그림은 바탕의 절반 해상도 (메모리 4분의 1)

// 바뀐 칸이 있는 구역(블록)만 지우고 다시 그림 — 세계 지도처럼 칸이 많을 때 매일 전체를 다시 칠하지 않게
const BLK = 8; // 작게 잡아야 바뀐 칸 몇 개 때문에 수백 칸을 다시 칠하지 않음
// 바뀐 칸들이 든 구역(블록) 사각형들 (지도 좌표) — 영토 그림·합친 그림·확대 조각을 그 부분만 고칠 때 씀
// 안개 그림: 칸 모양이 안 보이게 이웃 점과 섞음 (줄마다 반 칸 밀리는 끝 점은 옆 점으로 채움)
function fogBlur(raw, w, h, d) {
  for (let r = 0; r < h; r++) { const o = r * w; if (r & 1) raw[o] = raw[o + 1]; else raw[o + w - 1] = raw[o + w - 2]; }
  const t = new Float32Array(w * h), K = [1, 2, 3, 2, 1];
  for (let r = 0; r < h; r++) for (let x = 0; x < w; x++) { let a = 0; for (let k = -2; k < 3; k++) a += raw[r * w + Math.max(0, Math.min(w - 1, x + k))] * K[k + 2]; t[r * w + x] = a / 9; }
  for (let r = 0; r < h; r++) for (let x = 0; x < w; x++) { const u = Math.max(0, r - 1) * w + x, b = Math.min(h - 1, r + 1) * w + x, o = (r * w + x) * 4; d[o] = 12; d[o + 1] = 16; d[o + 2] = 24; d[o + 3] = (t[u] + t[r * w + x] * 2 + t[b]) / 4; }
}
// 지도 끝을 덮는 작은 그림 두 장 (칸마다 두 점): 바다 쪽은 바다색, 땅 쪽은 안개. 지도마다 한 번만 만듦
const MISTS = new WeakMap();
function edgeMist(grid) {
  const old = MISTS.get(grid); if (old) return old; const w = grid.cols * 2 + 1, h = grid.rows, n = w * h; let S = new Float32Array(n);
  for (let r = 0; r < h; r++) for (let x = 0; x < w; x++) { const c = Math.max(0, Math.min(grid.cols - 1, (x - (r & 1)) >> 1)); S[r * w + x] = grid.terrain[r * grid.cols + c] === T.SEA ? 1 : 0; }
  const blur = (A, R, step, len, rows, jump) => { const B = new Float32Array(n); for (let q = 0; q < rows; q++) { const o = q * jump, at = (k) => A[o + Math.max(0, Math.min(len - 1, k)) * step]; let sum = 0; for (let k = -R; k <= R; k++) sum += at(k); for (let k = 0; k < len; k++) { B[o + k * step] = sum / (R * 2 + 1); sum += at(k + R + 1) - at(k - R); } } return B; };
  for (let k = 0; k < 2; k++) { S = blur(S, 9, 1, w, h, w); S = blur(S, 5, w, h, w, 1); }
  const mk = () => { const cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = cv.getContext('2d'); return [cv, x, x.createImageData(w, h)]; }, A = mk(), B = mk(), sea = seaColor.match(/\d+/g).map(Number), ss = (a, b, v) => { const q = Math.max(0, Math.min(1, (v - a) / (b - a))); return q * q * (3 - 2 * q); }; let land = 0;
  for (let r = 0; r < h; r++) for (let x = 0; x < w; x++) {
    const d = Math.min(x / 2, (w - 1 - x) / 2, r * 0.87, (h - 1 - r) * 0.87), o = (r * w + x) * 4; if (d > 9) continue; const s = ss(0.3, 0.7, S[r * w + x]), g1 = 1 - ss(0.5, 5, d), g2 = 1 - ss(0.4, 6, d), edge = 1 - ss(0.4, 1.3, d);
    A[2].data[o] = sea[0]; A[2].data[o + 1] = sea[1]; A[2].data[o + 2] = sea[2]; A[2].data[o + 3] = 255 * Math.max(edge, g1 * s); const m = g2 * (1 - s); if (m > 0.02) land = 1; B[2].data[o + 3] = 255 * m;
  }
  for (const q of [A, B]) q[1].putImageData(q[2], 0, 0);
  const E = { w, h, sea: A[0], mist: land ? B[0] : null }; MISTS.set(grid, E); return E;
}
function ownerBlocks(grid, changed) {
  const blocks = new Set();
  for (const i of changed) blocks.add(Math.floor((i % grid.cols) / BLK) + ',' + Math.floor(Math.floor(i / grid.cols) / BLK));
  const hw = grid.size * Math.sqrt(3), out = [];
  for (const key of blocks) {
    const [bc, br] = key.split(',').map(Number);
    const c0 = bc * BLK, c1 = Math.min(grid.cols - 1, c0 + BLK - 1), r0 = br * BLK, r1 = Math.min(grid.rows - 1, r0 + BLK - 1);
    out.push({ x0: (c0 - 3) * hw, x1: (c1 + 4.5) * hw, y0: (r0 - 3) * grid.size * 1.5, y1: (r1 + 4) * grid.size * 1.5 + grid.size }); // 세 칸 넉넉히: 국경 줄을 부드럽게 펴면서 이웃 칸까지 모양이 바뀜
  }
  return out;
}
// ── 결과 보고서: 순 시작·정산 전·정산 후 세 번 재서 돈·병력·성 변화와 전투 내역을 보여 줌 ──
const tally = (s, pid) => ({
  turn: s.turn,
  gold: s.nations[pid].gold,
  food: s.nations[pid].food,
  troops: s.castles.reduce((a, c) => a + (c.owner === pid ? c.troops : 0), 0) + s.units.reduce((a, u) => a + (u.nation === pid ? u.troops : 0), 0),
  field: s.units.reduce((a, u) => a + (u.nation === pid ? u.troops : 0), 0),
  owned: s.castles.filter((c) => c.owner === pid && c.kind !== 'pass').map((c) => c.id),
});
const xf = (v) => `×${v.toFixed(2)}`;
// 전투 기록을 (공격 부대, 대상)마다 묶음: 며칠 싸웠는지, 서로 입힌 피해, 가장 크게 친 날의 까닭
export function battleRows(s, pid, turn) {
  const m = new Map();
  for (const r of s.btl || []) {
    if (r.turn !== turn) continue;
    const k = r.siege ? `s${r.a}:${r.c}` : `${r.a}:${r.d}`;
    const e = m.get(k) || { ...r, days: 0, dmg: 0, back: 0, wall: 0, dug: 0, raid: 0, best: r };
    e.days++; e.dmg += r.dmg; e.back += r.back; e.wall += r.wall || 0; e.dug += r.dug || 0; e.raid += r.raid || 0;
    if (r.dmg >= e.best.dmg) e.best = r;
    m.set(k, e);
  }
  return [...m.values()].map((e) => {
    const mine = e.an === pid, b = e.best;
    const why = [];
    if (e.siege) {
      if (e.wall > 0 && e.ram) { why.push(`성벽은 통솔 ${xf(e.ram / 1.1)}`); if (e.engine || b.engine) why.push('공성병기 ×5'); if (e.dug) why.push(`계략 「땅굴」로 −${e.dug}%`); }
      why.push(`${e.wall > 0 && e.ram ? '수비병은 ' : ''}무력 ${xf(b.ratio / 1.1)}`);
      if (b.hold && Math.abs(b.hold - 1) > 0.02) why.push(`지키는 통솔 ÷${b.hold.toFixed(2)}`);
      why.push(b.walled ? '성벽이 남아 수비병 피해 ×0.35·반격 ×1.4' : '성벽 무너짐 → 수비병 피해 ×1.8');
      if (b.guard > 1.001) why.push(`수성 특성 ÷${b.guard.toFixed(2)}`);
      if (b.burn) why.push(`계략 「${b.plot}」 +${fmtTroops(b.burn)}`);
      if (e.raid) why.push(`성에서 나온 「야습」에 −${fmtTroops(e.raid)}`);
    } else {
      why.push(`무력÷통솔 ${xf(b.ratio)}`);
      if (Math.abs(b.trait - 1) > 0.005) why.push(`특성 ${xf(b.trait)}`);
      why.push(`사기 ${xf(b.morale)}`);
      if (b.tdef > 1.001) why.push(`${TERRAIN_NAME[b.terr] || '지형'} 방어 ÷${b.tdef.toFixed(2)}`);
      if (b.pincer > 1) why.push(`협공 ${xf(b.pincer)}`);
      if (b.tac) why.push(b.plot ? `계략 「${b.tac}」 +${fmtTroops(b.plot)}` : `전법 「${b.tac}」`);
      if (b.extra && Math.abs(b.extra - 1) > 0.01) why.push(b.extra < 1 ? `맞는 쪽 방진·진지 ${xf(b.extra)}` : `맞는 쪽이 공성병기를 끌거나 패주 중 ${xf(b.extra)}`);
    }
    const foeN = s.nations[mine ? e.dn : e.an]?.name || '';
    const title = e.siege
      ? (mine ? `${e.al} 부대 → ${e.cn} 공성` : fixJosa(`${foeN} ${e.al} 부대가 ${e.cn}을(를) 공격`))
      : (mine ? `${e.al} → ${foeN} ${e.dl}` : `${foeN} ${e.al} → 아군 ${e.dl}`);
    // 내 쪽 피해 / 적 피해
    const myLoss = mine ? e.back : e.dmg, foeLoss = mine ? e.dmg : e.back;
    return { title, mine, days: e.days, myLoss, foeLoss, wall: e.wall, why, siege: !!e.siege, win: foeLoss >= myLoss };
  }).sort((a, b) => b.myLoss + b.foeLoss - (a.myLoss + a.foeLoss));
}


export default function Hex14({ world, game, setGame, onLoad, onExit }) {
  const grid = useMemo(() => buildGrid(world), [world]);
  const polar = useMemo(() => { const bb = getScenario(world.scenarioId)?.bbox; return !!bb && bb[2] - bb[0] >= 359; }, [world]);
  const pid = game.playerId;
  const me = game.nations[pid];
  const startYear = getScenario(game.scenarioId)?.startYear ?? 200;
  const [sel, setSel] = useState(null); // {type:'castle'|'unit', id}
  const [sortieOpen, setSortieOpen] = useState(false);
  const [genMore, setGenMore] = useState(null); // 장수 더보기를 펼친 성
  const [booted, setBooted] = useState(false); // 처음 지도 그림을 마쳤는지
  const [offerGid, setOfferGid] = useState(null); // 공적 특성 고르기 창 (내 장수)
  const [itemPick, setItemPick] = useState(null); // 보물을 누구에게 줄지 고르는 창
  const [offerPick, setOfferPick] = useState(null); // 가득 찬 장수가 새 특성을 골랐을 때: 무엇을 잊을지 고르는 단계
  const [cmodal, setCmodal] = useState(null); // 성 작업 창: draft·recv·jobs·build·fort (출진은 sortieOpen)
  const [savesOpen, setSavesOpen] = useState(false); // 💾 저장·불러오기 창
  const [loadingSave, setLoadingSave] = useState(false);
  const loadGame = async (d) => {
    if (!(await uiConfirm('이 저장을 불러올까요?\n지금 하던 판은 슬롯에 저장해 두지 않았으면 사라져요.', { ok: '불러오기' }))) return;
    setSavesOpen(false); setLoadingSave(true);
    setTimeout(() => { // 큰 지도는 몇 초 걸려 안내를 먼저 그림
      let ok = false;
      try { ok = onLoad(d); } catch (e) { console.error(e); }
      if (!ok) { setLoadingSave(false); uiAlert('이 저장은 불러올 수 없습니다 — 업데이트로 지도 크기가 바뀌었거나 이전 버전입니다.'); }
    }, 60);
  };
  const [moreOpen, setMoreOpen] = useState(false); // 폰: 위 막대의 소리·속도·나가기 버튼을 ⋯ 메뉴로 접어 둠
  useEffect(() => { if (!moreOpen) return undefined; const off = (e) => { if (!e.target.closest?.('.tb-btns, .tb-more')) setMoreOpen(false); }; window.addEventListener('pointerdown', off, true); return () => window.removeEventListener('pointerdown', off, true); }, [moreOpen]);
  const [tourOn, setTourOn] = useState(false); // 가이드 투어 (첫 판에 저절로, 도움말에서 다시)
  const [sheetH, setSheetH] = useState(() => { try { return +localStorage.getItem('tw-sheetH2') || 55; } catch { return 55; } }); // 폰 바텀시트 높이(vh)
  useEffect(() => { try { localStorage.setItem('tw-sheetH2', String(Math.round(sheetH))); } catch { /* 무시 */ } }, [sheetH]);
  const [draftAmt, setDraftAmt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false); playingRef.current = playing;
  // 그래픽 단계와 움직임 하나하나 (src/gfx.js — 이 기기에 저장)
  const G2 = useGfx(), [gfxOpen, setGfxOpen] = useState(false), downAt = useRef(0);
  useEffect(() => { document.documentElement.classList.toggle('low-gfx', G2.q > 0); return () => document.documentElement.classList.remove('low-gfx'); }, [G2]);
  const [vibe, setVibe] = useState(() => pref('vibe', true)); // 진동 알림 (안드로이드)
  // 군단(위임)은 뺌: 맡겨 두면 징병도 없이 돌진만 해서 쓸모가 없었음 — 예전 저장에 있던 군단은 풀어서 내가 다시 지휘
  useEffect(() => { if (game.corps?.length) setGame((g) => ({ ...g, corps: [], units: g.units.map((u) => (u.corps ? { ...u, corps: undefined } : u)) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 다른 것을 고르거나 날이 흐르기 시작하면 성 작업 창은 닫음
  useEffect(() => { setCmodal(null); }, [sel?.type, sel?.id, playing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (playing) setSortieOpen(false); }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps
  const [peek, setPeek] = useState(false);
  const [stopIdle, setStopIdle] = useState(() => { try { return localStorage.getItem('h14.stopIdle') === '1'; } catch { return false; } }); // 순 끝까지 중 내 부대가 도착하면 멈춤 (기본 끔)
  const [callAmt, setCallAmt] = useState(1000); // 장수 부를 때 데려올 병력
  const [sendGen, setSendGen] = useState(null);
  const [chain, setChain] = useState(false); // 이어서 명령(경유지) 모드
  const [sendFrom, setSendFrom] = useState(null); // 병력 수송: 보내는 성
  const [helpQ, setHelpQ] = useState('');
  const [helpHits, setHelpHits] = useState(0);
  const helpRef = useRef(null);
  useEffect(() => {
    const el = helpRef.current;
    if (!el) return;
    const q = helpQ.trim().toLowerCase();
    let hits = 0;
    for (const li of el.querySelectorAll('li')) { const on = !q || li.textContent.toLowerCase().includes(q); li.hidden = !on; if (on && q) hits++; li.classList.toggle('help-hit', !!q && on); }
    for (const ul of el.querySelectorAll('ul')) ul.hidden = !!q && ![...ul.children].some((c) => !c.hidden);
    setHelpHits(hits);
  });
  const [ransomAsk, setRansomAsk] = useState({}); // 포로별로 부를 몸값
  const [ordersOpen, setOrdersOpen] = useState(() => { try { const v = localStorage.getItem(isPhone() ? 'h14.ordersP' : 'h14.orders'); return isPhone() ? v === '1' : v !== '0'; } catch { return true; } });
  useEffect(() => { try { localStorage.setItem(isPhone() ? 'h14.ordersP' : 'h14.orders', ordersOpen ? '1' : '0'); } catch { /* 무시 */ } }, [ordersOpen]);
  const [sendAmt, setSendAmt] = useState(5000);
  const [donorsAll, setDonorsAll] = useState(null);
  // 한 번에 진행할 날 수 (1~10일), 이 기기에만 기억
  const [nDays, setNDaysRaw] = useState(() => { try { return Math.max(1, Math.min(10, +localStorage.getItem('h14-ndays') || 1)); } catch { return 1; } });
  const setNDays = (f) => setNDaysRaw((v) => { const n = typeof f === 'function' ? f(v) : f; try { localStorage.setItem('h14-ndays', String(n)); } catch {} return n; });
  const [tip, setTip] = useState(null); // 눌러서 띄운 작은 설명창 {text, x, y, top, el}
  // 설명창: data-tip이 있는 것(특성·전법·?)을 누르면 그 아래에 뜨고, 다시 누르거나 다른 데를 누르면 닫힘 (PC도 누를 때만)
  useEffect(() => {
    const at = (el) => { const r = el.getBoundingClientRect(); return { text: el.dataset.tip, x: r.left + r.width / 2, y: r.bottom, top: r.top, el }; };
    const click = (e) => {
      const el = e.target.closest?.('[data-tip]');
      if (el && el.dataset.tip) { e.preventDefault(); e.stopPropagation(); setTip((t) => (t?.el === el ? null : at(el))); return; }
      if (!e.target.closest?.('.tip-pop')) setTip(null);
    };
    const key = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.tip) { e.preventDefault(); setTip(at(e.target)); } else if (e.key === 'Escape') setTip(null); };
    const hide = () => setTip(null);
    document.addEventListener('click', click, true); document.addEventListener('keydown', key);
    window.addEventListener('scroll', hide, true); window.addEventListener('resize', hide);
    return () => { document.removeEventListener('click', click, true); document.removeEventListener('keydown', key); window.removeEventListener('scroll', hide, true); window.removeEventListener('resize', hide); };
  }, []);
  useEffect(() => { const h = pref('handGens', false); if (!game.spectator && !!game.handGens !== h) setGame((g) => ({ ...g, handGens: h })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const aud = useAudio(), loud = aud.bgm || aud.sfx || aud.amb;
  // 고른 나라의 문화권에 맞는 곡과 악기로 (남의 나라를 구경할 때는 그 나라)
  useEffect(() => { setScene('game', game.nations[pid]?.pools?.[0]); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 자연 소리: 지금 보고 있는 땅(바다·숲)과 그곳 날씨를 1.5초마다 살펴 맞춤. 크게 볼수록 또렷하게
  useEffect(() => {
    const look = () => {
      const v = view.current, el = wrap.current, s = gameRef.current; if (!v || !el || document.visibilityState === 'hidden') return;
      const w = el.clientWidth / v.k, h = el.clientHeight / v.k, q = { sea: 0, wood: 0, high: 0, rain: 0, snow: 0, wind: 0 }; let n = 0;
      for (let a = 1; a < 6; a++) for (let b = 1; b < 8; b++) {
        let x = v.x + (w * a) / 6; if (grid.wrap) x = ((x % grid.period) + grid.period) % grid.period; const t = pixelToCell(grid.size, grid.cols, grid.rows, x, v.y + (h * b) / 8); if (t < 0 || (fogOn(s) && s.seen && !s.seen[t])) continue; // 아직 안 가 본 땅의 바다·비는 들려주지 않음
        n++; const T0 = grid.terrain[t]; if (grid.sea?.[t]) q.sea++; else if (T0 === T.FOREST) q.wood++; else if (T0 === T.MOUNTAIN || T0 === T.PEAK) q.high++; const k = weatherAt(s, grid, t); if (q[k] !== undefined) q[k]++;
      }
      for (const k in q) q[k] /= n || 1;
      const near = Math.max(0.25, Math.min(1, (grid.size * v.k - 7) / 16)), calm = 1 - Math.min(1, q.rain * 1.3 + q.snow), cold = s.weather?.winter;
      setAmbient({ sea: q.sea > 0.06 ? Math.min(1, 0.25 + q.sea * 1.5) * near : 0, rain: Math.min(1, q.rain * 1.4) * (0.5 + 0.5 * near), storm: q.rain > 0.55 ? 0.8 : 0, wind: Math.min(1, q.wind * 1.2 + q.snow * 0.7 + q.high * 0.35 + 0.08) * (0.4 + 0.6 * near), birds: cold ? 0 : Math.min(1, 0.45 + q.wood * 2) * calm * near * (1 - q.sea) });
    };
    const id = setInterval(look, 1500); return () => { clearInterval(id); setAmbient({}); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 창이 저절로 뜰 때: 사건·사신·특성·카드
  const popKey = playing ? '' : game.eventsQ?.length ? `e${game.turn}.${game.eventsQ.length}` : game.inbox?.length ? `i${game.turn}.${game.inbox.length}` : game.rogue?.offers?.length ? `c${game.turn}.${game.rogue.offers.length}` : game.affair ? `a${game.affair.turn}` : '';
  useEffect(() => { if (popKey) sfx({ e: 'event', i: 'envoy', c: 'flip', a: 'event' }[popKey[0]], { wait: 0.1 }); }, [popKey]);
  const [speed, setSpeed] = useState(420);
  const duelTurn = useRef(-1); // 마지막으로 일기토 장면을 본 순
  const [turnU, setTurnU] = useState(null), [aim0, setAim0] = useState(null); // turnU: 성을 누르기 바로 전에 골랐던 내 부대 · aim0: 적 성 창에서 「치기」로 열 때 출진 창에 미리 고를 목표
  const [toastMsg, setToast] = useState(null), [wxMid, setWxMid] = useState(null); // 화면 가운데 땅의 날씨
  const [sheet, setSheet] = useState(false);
  const [tab, setTab] = useState('home');
  const [report, setReport] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [gsort, setGsort] = useState('sum'); // 장수 줄 세우기 기준
  const [csort, setCsort] = useState('troops'); // 내 성 목록 줄 세우기
  const [logF, setLogF] = useState('all'); // 기록 거르기
  useEffect(() => { const c = sel?.type === 'castle' ? game.castles[sel.id] : null; if (c && c.owner === pid) setDraftAmt(draftSoft(game, c)); }, [sel?.type, sel?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // PC: 오른쪽 패널 접기 (이 기기에 기억) — 성·부대를 고르면 다시 펼침
  const [panelOff, setPanelOffRaw] = useState(() => { try { return localStorage.getItem('h14-panel-off') === '1'; } catch { return false; } });
  const setPanelOff = (v) => { setPanelOffRaw(v); try { localStorage.setItem('h14-panel-off', v ? '1' : '0'); } catch {} setTimeout(() => window.dispatchEvent(new Event('resize')), 30); };
  const kb = useRef({});
  useEffect(() => { if (sel && panelOff && window.innerWidth > 760) setPanelOff(false); }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = requestAnimationFrame(() => draw()); return () => cancelAnimationFrame(id); }, [sheet]); // eslint-disable-line react-hooks/exhaustive-deps
  // 다른 성·부대·탭을 열면 창을 맨 위부터 보여 줌
  const panelRef = useRef(null);
  useEffect(() => { const p = panelRef.current; if (!p) return; for (const e of [p, ...p.querySelectorAll('.h14-side')]) e.scrollTop = 0; }, [sel?.type, sel?.id, tab, sheet]);
  const [peopleAll, setPeopleAll] = useState(false), [myGensOpen, setMyGensOpen] = useState(true);
  // 장수 줄 세우기: 종합·무력·통솔·지력·정치 (누를 때마다 다음 기준)
  const GSORT = [['sum', '종합'], ['war', '무력'], ['lead', '통솔'], ['intel', '지력'], ['pol', '정치']];
  const gsortKey = (k) => (g) => (k === 'sum' ? g.war + g.lead + g.intel + g.pol : g[k]);
  // 할 일 목록: 순이 바뀌면 저절로 열지(이 기기에 기억)
  const [todoOpen, setTodoOpen] = useState(false);
  const [todoAuto, setTodoAutoRaw] = useState(() => { try { return localStorage.getItem('h14-todo-auto') === '1'; } catch { return false; } }); // 기본은 저절로 열지 않음 (버튼만 반짝임)
  const setTodoAuto = (v) => { setTodoAutoRaw(v); try { localStorage.setItem('h14-todo-auto', v ? '1' : '0'); } catch {} };
  const [duel, setDuel] = useState(null);
  const skipDuel = useRef(null);
  const [cutin, setCutin] = useState(null);
  const [placeFort, setPlaceFort] = useState(null); // 성 수비대가 지을 시설 {cid, kind} // 보낼 장수 (지도에서 내 성을 누르면 그리로) // 사신 창을 잠시 접고 그 나라를 지도에서 봄
  const [founding, setFounding] = useState(false); // 새 도시 자리 고르는 중
  const spots = useMemo(() => {
    if (founding) return foundSpots(game, grid, pid);
    if (placeFort) { // 시설 지을 수 있는 칸 (성에서 4칸 안 내 땅)
      const c = game.castles[placeFort.cid], out = [];
      for (let t = 0; t < grid.N; t++) if (grid.dist(t, c.tile) <= 4 && !castleFortCheck(game, grid, c, t, placeFort.kind)) out.push(t);
      return out;
    }
    return null;
  }, [founding, placeFort, game, grid, pid]);
  const spotsRef = useRef(null);
  spotsRef.current = spots;
  const placeRef = useRef(null);
  placeRef.current = placeFort ? game.castles[placeFort.cid]?.tile ?? null : null;
  const canvas = useRef(null);
  const wrap = useRef(null);
  const view = useRef(null); // {x, y, k}
  const drag = useRef(null);
  const pointers = useRef(new Map());
  const shiftRef = useRef(false);
  const pressT = useRef(null); // 꾹 누르기 타이머 (폰: 경유지 추가)
  const gameRef = useRef(game);
  gameRef.current = game;
  // 게임 화면을 나갈 때 큰 그림(캔버스) 메모리를 바로 돌려줌 (폰 브라우저는 늦게 치워서 다음 판에서 메모리가 모자라 꺼지곤 함)
  useEffect(() => () => {
    const L = land.current;
    cancelAnimationFrame(L.wxT); returnGL(L.gl); L.gl?.end(); for (const c of [L.snow, L.fog, L.wxM]) if (c) { c.width = 0; c.height = 0; }
    L.tiles?.clear();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const selRef = useRef(sel);
  selRef.current = sel;
  const land = useRef({ key: null, img: null });
  const anim = useRef({ prev: new Map(), t0: 0, dur: 1 }); // 부대 이동 보간
  const raf = useRef(0);
  const ambT = useRef(0); // 느린 다시 그리기 타이머

  const toastT = useRef(0);
  const toast = (m) => { const x = fixJosa(m); setToast(x); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(null), Math.min(5200, 1700 + x.length * 55)); };
  const unitById = (id) => game.units.find((u) => u.id === id);
  const selUnit = sel?.type === 'unit' ? unitById(sel.id) : null;
  const selCastle = sel?.type === 'castle' ? game.castles[sel.id] : null;
  const selFort = sel?.type === 'fort' ? (game.forts || []).find((f) => f.id === sel.id) : null;
  const selSite = sel?.type === 'site' ? (game.sites || []).find((x) => x.k === sel.id) : null;

  const sheetRef = useRef(false), sheetHR = useRef(sheetH), roomR = useRef({ h: 0, till: 0 }); if (sheetRef.current && !sheet) roomR.current.till = performance.now() + 520; sheetRef.current = sheet; sheetHR.current = sheetH;
  // ── 그리기 ──
  // 지도 끝 너머 빈 바다가 화면을 채우지 않게 (위는 정보 줄, 아래는 열린 창에 가리는 만큼만 더 끌 수 있음)
  const lowRoom = () => { const R = roomR.current; if (sheetRef.current && isPhone()) return (R.h = (sheetHR.current / 100) * window.innerHeight); return performance.now() < R.till ? R.h : 0; }; // 창이 막 닫혔으면 제자리로 미끄러질 동안만 그 여유를 남겨 둠
  const clampView = (cw, ch) => {
    const v = view.current, k = v.k, fit = (p, len, vis, a, b) => (vis >= len + a + b ? (len - vis + b - a) / 2 : Math.max(-a, Math.min(len - vis + b, p)));
    const low = lowRoom();
    v.x = fit(v.x, grid.W, cw / k, 40 / k, 70 / k);
    v.y = fit(v.y, grid.H, ch / k, 100 / k, (40 + low) / k);
  };
  // 비·눈·바람은 그 날씨인 구역 위에만 내림: 구역 지도(R 비 · G 눈 · B 바람)를 작은 그림으로 만들어 셰이더가 그 짙기만큼 뿌리게 함. 안 가 본 안개 속은 뺌
  const wxMask = (s) => {
    const L = land.current; if (L.wxS === s && L.wxM) return L.wxM; const tw = grid.cols * 2 + 1, th = grid.rows;
    if (L.wxShT !== s.turn || !L.wxSh) { const A = (L.wxSh = L.wxSh || new Uint8Array(grid.N * 3)), K = ['rain', 'snow', 'wind'], has = K.map((x) => (s.wx || [s.weather?.kind]).includes(x)); L.wxShT = s.turn; for (let i = 0; i < grid.N; i++) for (let q = 0; q < 3; q++) A[i * 3 + q] = has[q] ? weatherShare(s, grid, i, K[q]) * 255 : 0; }
    const cv2 = L.wxM || Object.assign(document.createElement('canvas'), { width: tw, height: th }), c2 = cv2.getContext('2d'), img = c2.createImageData(tw, th), d = img.data, fog = fogOn(s), si = fog ? sightOf(s, grid) : null;
    for (let i = 0; i < grid.N; i++) { const f = !fog || si[i] ? 1 : s.seen?.[i] ? 0.6 : 0, r = (i / grid.cols) | 0, o = (r * tw + (i % grid.cols) * 2 + (r & 1)) * 4; for (const x of [o, o + 4]) { d[x] = L.wxSh[i * 3] * f; d[x + 1] = L.wxSh[i * 3 + 1] * f; d[x + 2] = L.wxSh[i * 3 + 2] * f; d[x + 3] = 255; } }
    for (let r = 0; r < th; r++) { const e = r & 1 ? r * tw * 4 : (r * tw + tw - 1) * 4, q = r & 1 ? e + 4 : e - 4; for (let x = 0; x < 4; x++) d[e + x] = d[q + x]; }
    c2.putImageData(img, 0, 0); cv2._ver = (cv2._ver || 0) + 1; L.wxS = s; L.wxD = d; L.wxM = cv2; return cv2;
  };
  const WX = [['rain', 9, 0.7], ['snow', 8, 0.95], ['wind', 10, 0.75]];
  // 화면을 가로 띠 여덟로 나눠, 띠마다 그 날씨(q)가 내리는 폭만 찾음 → 칠할 조각들 (한구석에만 비가 와도 화면 전체를 세 번 칠하던 것을 줄임)
  const wxStrips = (q, xs, v, W, H) => {
    const L = land.current, D = L.wxD, tw = L.wxM.width, th = L.wxM.height, hw = (grid.size * Math.sqrt(3)) / 2, vh = grid.size * 1.5, out = [], lim = (n, m) => Math.max(0, Math.min(m - 1, n)); let on = false;
    for (const x of xs) { // 둥근 지도는 이음매 양쪽을 따로
      const a = grid.wrap ? Math.max(0, -x * v.k) : 0, b = grid.wrap ? Math.min(W, (grid.period - x) * v.k) : W; if (b <= a) continue;
      const u = (x + a / v.k) / hw, w = (b - a) / v.k / hw, y = (v.y - grid.size * 0.25) / vh, h = H / v.k / vh / 8, dx = Math.max(1, Math.floor(w / 60)), dy = Math.max(1, Math.floor(h / 5));
      for (let n = 0; n < 8; n++) {
        let lo = tw, hi = -1; const y0 = y + h * n;
        for (let r = lim(Math.floor(y0) - 1, th), r1 = lim(Math.ceil(y0 + h) + 1, th); r <= r1; r += dy) for (let c = lim(Math.floor(u) - 1, tw), c1 = lim(Math.ceil(u + w) + 1, tw); c <= c1; c += dx) { const k = D[(r * tw + c) * 4 + q]; if (k <= 8) continue; if (c < lo) lo = c; if (c > hi) hi = c; if (k > 20) on = true; }
        if (hi < 0) continue; const e = dx + 1, u0 = lo - e <= 0 ? u : Math.max(u, lo - e), u1 = hi + e >= tw - 1 ? u + w : Math.min(u + w, hi + e + 1); // 그림 끝은 그 너머까지 이어짐
        if (u1 > u0) out.push([a + ((u0 - u) / w) * (b - a), (H * n) / 8, ((u1 - u0) / w) * (b - a), H / 8, u0, y0, u1 - u0, h]);
      }
    }
    return on ? out : null;
  };
  const weather = (t) => { // 날씨가 바뀌면 서서히 그치고 서서히 내림
    const L = land.current, G = L.gl, cv = canvas.current; cancelAnimationFrame(L.wxT); if (!G || G.lost || !cv) return;
    const X = (L.wx = L.wx || { a: {}, t }), dt = Math.min(100, t - X.t); X.t = t; let any = false;
    for (const [k] of WX) { const a = X.a[k] || 0; X.a[k] = L.wk?.includes(k) ? Math.min(1, a + dt / 500) : Math.max(0, a - dt / 500); if (X.a[k] > 0 || L.wk?.includes(k)) any = true; }
    if (any && !G.show((t / 1000) % 3600)) return;
    if (!any) { if (G.show(0)) G.flush(); L.wx = null; return; }
    const dpr = mapDpr(isPhone()), V = L.wxV, ws = G.ws; G.setTransform(dpr, 0, 0, dpr, 0, 0); G.globalAlpha = 1; G.ws = 1;
    for (const [k, mode, al] of WX) if (X.a[k] > 0 && V.r[k]) G.strips(L.wxM, V.r[k], mode, al * X.a[k]);
    G.ws = ws; G.flush();
    let n = document.querySelector('.modal-bg') ? 6 : gfx().q > 1 || restMs() > 120 ? 2 : 1; // 오래 손대지 않거나 창에 가려지면 덜 그림
    const step = (x) => { if (--n > 0) L.wxT = requestAnimationFrame(step); else weather(x); }; L.wxT = requestAnimationFrame(step);
  };
  const draw = () => {
    const cv = canvas.current, el = wrap.current, s = gameRef.current, sl = selRef.current;
    if (!cv || !el) return;
    const now = performance.now();
    const cw = el.clientWidth, ch = el.clientHeight, { q, on, any: LIVE } = gfx(), dpr = mapDpr(isPhone());
    if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
    if (!view.current) {
      // 처음엔 내 수도 쪽을 크게
      const k = Math.max(cw / grid.W, ch / grid.H) * (s.rogue ? 1.25 : 2); // 난세 도전은 작은 대륙이라 이웃까지 보이게
      const cap = s.castles.find((c) => c.owner === pid && c.capital) || s.castles.find((c) => c.owner === pid);
      const [x, y] = cap ? grid.center(cap.tile) : [grid.W / 2, grid.H / 2];
      view.current = { k, x: x - cw / k / 2, y: y - ch / k / 2 };
    }
    // 지도 그리는 이 (WebGL). 화면이 꺼졌다 돌아와 그래픽이 새로 시작되면 그림을 모두 다시 만듦
    if (!land.current.gl) { const L = land.current, G = (L.gl = new MapGL(cv)); lendGL(G); G.ws = 10 / grid.size; G.onRestore = () => { L.tiles?.clear(); L.ownPool = null; L.nextT = 0; L.statC = null; L.base = L.over = L.ref = null; draw(); }; }
    const ctx = land.current.gl;
    if (ctx.lost) return;
    // 땅 그림: 주인 배열이 바뀌었을 때만 새로
    // 처음 지도 그림은 큰 지도에서 몇 초 걸리므로 로딩 화면을 먼저 보여 준 뒤 그림
    if (!land.current.base) {
      if (!land.current.booting) {
        land.current.booting = true;
        setTimeout(() => {
          const L = land.current, t0 = performance.now(), sc = mapScale(grid);
          L.base = { cv: bakeTerrain(L.gl, grid, world, sc), sc }; L.paintMs = Math.round(performance.now() - t0); L.booting = false;
          if (!L.warm) { L.warm = true; warmAI(gameRef.current, grid); warmWeather(grid); setBooted(true); } else draw();
        }, 40);
      }
      return;
    }
    if (land.current.ref !== s.owner) {
      // 날마다 새 상태가 와도 실제로 바뀐 칸이 없으면 아무것도 다시 그리지 않음.
      // 조금 바뀌면 그 구역만 영토 그림·합친 그림·확대 조각에서 고침 (예전엔 날마다 큰 그림 세 장을 통째로 다시 합치고 확대 조각도 버렸음 → 날 바뀔 때 끊김)
      const L = land.current, prev = L.prev, W = landView(grid, s), T0 = L.view?.trail; L.view = W; // W: 그릴 땅 주인 (부대가 지나간 한두 줄은 뺌)
      const dPrev = L.dprev, dSame = dPrev && dPrev.length === s.district.length && s.district.every((v, i) => v === dPrev[i]);
      const full = () => { L.ownVer = (L.ownVer || 0) + 1; ctx.drop(L.over); L.over = bakeOwners(ctx, grid, world, W, ownerColor, L.base.sc * OWN_SC); for (const t of L.tiles?.values() || []) t.stale = true; };
      if (!prev || !dSame || !L.over) full();
      else {
        const changed = [];
        for (let i = 0; i < grid.N; i++) if (prev[i] !== W.owner[i] || (T0 && T0.has(i) !== W.trail.has(i))) changed.push(i);
        if (changed.length > grid.N * 0.2) full();
        else if (changed.length) {
          const sc = L.base.sc;
          const rects = ownerBlocks(grid, changed);
          bakeOwners(ctx, grid, world, W, ownerColor, sc * OWN_SC, null, L.over, rects);
          L.ownVer = (L.ownVer || 0) + 1;
          // 확대 그림 타일: 바뀐 구역에 걸린 타일만 '다시 그릴 것'으로 표시 (새로 그릴 때까지는 옛 그림을 보여 줌)
          for (const t of L.tiles?.values() || []) if (rects.some((r) => r.x1 > t.x && r.x0 < t.x + t.w && r.y1 > t.y && r.y0 < t.y + t.h)) t.stale = true;
        }
      }
      land.current.prev = W.owner;
      land.current.dprev = Int32Array.from(s.district);
      land.current.ref = s.owner;
    }
    // 둥근 세계 지도: 화면 x를 한 바퀴 안으로 감고, 화면 오른쪽이 지도 끝을 넘으면 지도를 한 번 더 이어 그림
    if (grid.wrap) view.current.x = ((view.current.x % grid.period) + grid.period) % grid.period;
    // 세계 지도는 위·아래 끝 너머로 너무 멀리 끌려가지 않게 (북극 위 빈 하늘이 일자 띠로 보이지 않게)
    if (grid.wrap) view.current.k = Math.max(view.current.k, ch / grid.H); // 세계 지도는 위아래가 화면을 꽉 채우는 데까지만 축소
    if (grid.wrap) { const vh = ch / view.current.k; view.current.y = vh >= grid.H ? (grid.H - vh) / 2 : Math.max(0, Math.min(grid.H - vh + lowRoom() / view.current.k, view.current.y)); }
    else clampView(cw, ch);
    const { k, y: vy } = view.current;
    ctx.begin((now / 1000) % 3600);
    { const a = anim.current, f = Math.max(0, Math.min(1, (now - a.t0) / a.dur)); ctx.land(on.ground ? (land.current.gm = groundMap(s, grid, s.day ? s.day - 1 + f : 0, land.current.gm)) : null, on.water); } // 쌓인 눈·젖은 땅·계절 (하루 사이에도 조금씩 바뀜)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 선명한 확대 그림: 지도를 작은 타일(512점)로 나눠, 보이는 타일만 쉬는 틈에 하나씩 그려 두고 다시 씀
    // (예전엔 화면 크기 조각을 한 번에 0.3~0.6초 들여 그려서, 끌다가 조각 밖으로 나가면 흐렸다가 멈칫하며 선명해졌음)
    const TL = (() => {
      const L = land.current, B0 = L.base, want = k * dpr, vx0 = view.current.x, vw = cw / k, vh = ch / k;
      const need = want > B0.sc * 1.1 && !(grid.wrap && vx0 + vw > grid.period);
      if (!need) { if (L.tileQ) L.tileQ.list = []; return null; } // 축소하면 남은 확대 조각 그리기를 멈춤 (예전엔 안 보이는 조각을 계속 그려 축소가 끊겼음)
      L.tiles = L.tiles || new Map();
      const lv = Math.round(Math.log2(want / B0.sc) * 2) / 2, sc = Math.min(B0.sc * 2 ** lv, TILE_SC), TW = 512 / sc; // 배율은 √2 단계로 (확대 중 조금씩 바뀔 때마다 새로 그리지 않게)
      const tx0 = Math.floor(vx0 / TW), tx1 = Math.floor((vx0 + vw) / TW), ty0 = Math.max(0, Math.floor(vy / TW)), ty1 = Math.floor((vy + vh) / TW);
      const vis = [], want2 = []; let needN = 0; // needN: 지금 화면+둘레에 필요한 조각 수 (이보다 적게 남기면 버렸다 다시 그리기를 끝없이 되풀이함)
      const frame = (L.frame = (L.frame || 0) + 1);
      for (let ty = ty0 - 1; ty <= ty1 + 1; ty++) for (let tx = tx0 - 1; tx <= tx1 + 1; tx++) {
        if (tx < 0 || ty < 0 || tx * TW > grid.W || ty * TW > grid.H) continue;
        needN++;
        const key = `${lv}|${tx}|${ty}`, t = L.tiles.get(key), inView = tx >= tx0 && tx <= tx1 && ty >= ty0 && ty <= ty1;
        if (inView) vis.push(key);
        if (t) t.used = frame;
        // 날이 넘어가는 동안(진행 중)엔 땅 주인이 바뀐 타일을 매일 새로 그리지 않고 옛 그림을 씀 — 진행이 멈추면 한 번에 고침 (느린 폰에서 하루하루가 끊기지 않게)
        if (!t || t.stale) want2.push({ key, tx, ty, inView, d: Math.hypot(tx - (tx0 + tx1) / 2, ty - (ty0 + ty1) / 2) });
      }
      // 그릴 차례: 화면 안 → 가운데 가까운 순, 옛 그림이 있는 것보다 없는 것 먼저
      want2.sort((a, b) => (b.inView - a.inView) || (!!L.tiles.get(a.key) - !!L.tiles.get(b.key)) || a.d - b.d);
      L.tileQ = { list: want2, lv, sc, TW }; L.tileNeed = needN;
      if (want2.length && !L.tileT) {
        L.tileT = setTimeout(function pump() {
          L.tileT = null;
          const Q = L.tileQ; if (!Q || !Q.list.length) return;
          // 조각 하나 그릴 때마다 화면 전체를 다시 그리지 않고 다음 화면 갱신 때 한 번만
          const pumpDraw = () => { if (!L.pumpRaf) L.pumpRaf = requestAnimationFrame(() => { L.pumpRaf = 0; draw(); }); };
          // 손가락으로 끌거나 확대하는 동안: 조각 하나가 금방 그려지는 기기에서만 이어서 그림 (느린 폰은 손을 뗀 뒤에)
          const busy = pointers.current.size || performance.now() - (L.gestureT || 0) < 220;
          if (busy && (L.tileMs || 0) > 7) { L.tileT = setTimeout(pump, 150); return; }
          // 타일마다 가장자리를 4점씩 더 그려 이웃 타일과 겹치게 함: 딱 맞대면 점 아래 자리에서 맞닿아 바탕색 실선이 비쳐 보임
          const pad = 4 / Q.sc;
          const job = Q.list.shift(), r = { x: job.tx * Q.TW - pad, y: job.ty * Q.TW - pad, w: Q.TW + pad * 2, h: Q.TW + pad * 2, sc: Q.sc };
          const s2 = L.view || landView(grid, gameRef.current), G = L.gl, t0 = performance.now(), osc = r.sc * (gfx().q > 1 ? 0.75 : 1); if (!G || G.lost) return;
          // 영토 그림: 타일마다 따로 둠 → 땅 주인이 바뀌면 이것만 다시 그림
          const oldT = L.tiles.get(job.key), next = () => { L.tileMs = (L.tileMs || 0) * 0.7 + (performance.now() - t0) * 0.3; pumpDraw(); if (Q.list.length) L.tileT = setTimeout(pump, busy ? 24 : 0); };
          // 화면 안 조각은 새 그림을 따로 그려 두었다가 모두 되면 한꺼번에 바꿈 (하나씩 바꾸면 조각 경계에서 나라 색이 어긋나 잠깐 네모난 금이 보였음)
          if (oldT) {
            const P = L.ownPool || (L.ownPool = []), hide = (cv, osc) => { P.push({ cv, osc }); while (P.length > 4) G.drop(P.shift().cv); };
            if (job.inView) { const i = oldT.next ? -1 : P.findIndex((x) => x.osc === oldT.osc); oldT.next = bakeOwners(G, grid, world, s2, ownerColor, oldT.osc, r, oldT.next || (i >= 0 ? P.splice(i, 1)[0].cv : null)); L.nextT = L.nextT || t0; }
            else { bakeOwners(G, grid, world, s2, ownerColor, oldT.osc, r, oldT.own); if (oldT.next) { hide(oldT.next, oldT.osc); oldT.next = null; } }
            oldT.stale = false; oldT.used = L.frame || 0;
            if (L.nextT && (!Q.list.some((x) => x.inView && L.tiles.get(x.key)?.stale) || t0 - L.nextT > 1500)) { L.nextT = 0; for (const t of L.tiles.values()) if (t.next) { hide(t.own, t.osc); t.own = t.next; t.next = null; } }
            next(); return;
          }
          L.tiles.set(job.key, { ...r, osc, comp: bakeTerrain(G, grid, world, r.sc, r), own: bakeOwners(G, grid, world, s2, ownerColor, osc, r), used: L.frame || 0, stale: false });
          // 너무 많이 쌓이면 오래 안 본 것부터 버림 (타일 하나 약 1MB)
          const MAXT = Math.max(isPhone() ? 24 : 72, (L.tileNeed || 0) + 6); if (L.tiles.size > MAXT) { const old = [...L.tiles].sort((a, b) => a[1].used - b[1].used).slice(0, L.tiles.size - MAXT); for (const [k2] of old) { const o3 = L.tiles.get(k2); ctx.drop(o3?.comp); ctx.drop(o3?.own); ctx.drop(o3?.next); L.tiles.delete(k2); } }
          next();
        }, 0);
      }
      const all = vis.every((key) => { const t = L.tiles.get(key); return t && (!t.stale || !!t.own); });
      // 확대·축소 직후 새 배율 타일이 아직 없으면: 이웃 배율에서 그려 둔 타일을 늘이거나 줄여 먼저 보여 줌 (흐린 전체 지도 대신)
      const fallback = [];
      const gest = pointers.current.size > 0 || performance.now() - (L.gestureT || 0) < 220;
      if (!all && !gest) for (const l2 of [lv - 0.5, lv + 0.5, lv - 1, lv + 1]) {
        const TW2 = 512 / Math.min(B0.sc * 2 ** l2, TILE_SC);
        for (let ty = Math.max(0, Math.floor(vy / TW2)); ty <= Math.floor((vy + vh) / TW2); ty++) for (let tx = Math.floor(vx0 / TW2); tx <= Math.floor((vx0 + vw) / TW2); tx++) { const t = L.tiles.get(`${l2}|${tx}|${ty}`); if (t) fallback.push(t); }
      }
      L.lastFallback = all ? 1 : fallback.length;
      return { vis, all, fallback };
    })();
    const passes = [view.current.x];
    if (grid.wrap) for (let n = 1; view.current.x + cw / k > n * grid.period; n++) passes.push(view.current.x - n * grid.period);
    // 세계 지도: 지도 위쪽 바깥도 북극 얼음으로 이어 그림 (화면 폭 전체, 한 번만)
    if (polar) { ctx.fillStyle = '#e6eef2'; ctx.fillRect(0, 0, cw, Math.max(0, (grid.size * 4 - vy) * k)); }
    let f = 1;
    for (const vx of passes) f = scene(vx);
    function scene(vx) {
    ctx.setTransform(dpr * k, 0, 0, dpr * k, -vx * k * dpr, -vy * k * dpr);
    const B = land.current.base;
    // 세계 지도: 지도 위쪽 바깥도 북극 얼음으로 이어 그림 (잘린 끝처럼 안 보이게)
    const vx1 = vx + cw / k, vy1 = vy + ch / k;
    const blit = (img, sc, mode) => { const L = img && ctx.up(img); if (L) ctx.layer(img, 0, 0, L.w / sc, L.h / sc, mode); };
    // 선명한 타일이 화면을 다 덮으면 흐린 바탕은 그릴 필요 없음
    const chCovers = !!TL && TL.all;
    // 지형(강 포함) 바탕 위에 영토 색(절반 해상도)을 겹쳐 그림 — 합친 그림을 따로 두지 않아 메모리를 아낌
    if (!chCovers) { blit(B.cv, B.sc, 3); blit(land.current.over, B.sc * OWN_SC); }
    // 크게 확대했을 때: 보이는 부분만 화면 배율로 다시 그린 선명한 조각을 덮어 그림 (흐릿하게 늘어나지 않게)
    if (TL) { const dt2 = (t) => { ctx.layer(t.comp, t.x, t.y, t.w, t.h, 3); if (t.own) ctx.layer(t.own, t.x, t.y, t.w, t.h); }; for (const t of TL.fallback) dt2(t); for (const key of TL.vis) { const t = land.current.tiles.get(key); if (t) dt2(t); } }
    // 지도 끝: 바다는 깊은 바다색으로, 땅은 가 볼 수 없는 어두운 안개로 흐려지게 (예전엔 땅도 바다색으로 덮여 물에 잠긴 듯 보였음). 끝이 화면에 들 때만
    if (!polar && (vx < grid.size * 12 || vy < grid.size * 12 || vx1 > grid.W - grid.size * 12 || vy1 > grid.H - grid.size * 12)) {
      const E = edgeMist(grid), hw = grid.size * Math.sqrt(3), fw = (E.w * hw) / 2, fh = E.h * grid.size * 1.5, e = 1.5, m = 1 + e * 2; // 지도 바깥까지 끝 칸의 색을 이어서
      const put = (F, mode) => F && ctx.layer(F, -fw * e, grid.size * 0.25 - fh * e, fw * m, fh * m, mode, 1, -E.w * e, -E.h * e, E.w * m, E.h * m);
      put(E.sea, 2); put(E.mist, 4);
    }
    // 천천히 흘러가는 구름 그림자와 볕
    if (on.clouds) {
      if (!grid.wrap) ctx.fxq(11, vx, vy, cw / k, ch / k);
      else { // 둥근 지도: 이음매 양쪽이 저마다 제 몫만 칠하고, 무늬는 지도를 몇 바퀴 돌았는지까지 이어서 (예전엔 이음매 왼쪽을 두 번 칠해 세로줄이 보였음)
        const L = land.current, x0 = view.current.x, d = x0 - (L.cloudX ?? x0); if (vx === x0) { if (Math.abs(d) > grid.period / 2) L.cloudN = (L.cloudN || 0) - Math.sign(d); L.cloudX = x0; }
        const a = Math.max(0, vx), b = Math.min(grid.period, vx1), o = Math.round((x0 - vx) / grid.period + (L.cloudN || 0)) * grid.period, w = ctx.ws; if (b > a) ctx.quad(a, vy, b - a, ch / k, 0, 0, 1, 1, [255, 255, 255, 1], 1, 11, (a + o) * w, vy * w, (b + o) * w, vy1 * w);
      }
    }
    // 안개: 「지도 전체 공개」를 끄면 지금 보이는 곳 말고는 어둡게 (한 번 본 곳은 옅게, 처음 보는 곳은 짙게)
    if (fogOn(s)) {
      if (!land.current.fog || land.current.fogS !== s) {
        const tw = grid.cols * 2 + 1, th = grid.rows, sight = sightOf(s, grid), seen = s.seen;
        const tiny = land.current.fog?.width === tw ? land.current.fog : Object.assign(document.createElement('canvas'), { width: tw, height: th });
        const tctx = tiny.getContext('2d'), img = tctx.createImageData(tw, th), d = img.data, raw = new Uint8Array(tw * th);
        for (let i = 0; i < grid.N; i++) {
          if (sight[i]) continue;
          const c = i % grid.cols, r = (i / grid.cols) | 0, o = r * tw + c * 2 + (r & 1); raw[o] = raw[o + 1] = seen && seen[i] ? 110 : 255; // 처음 보는 곳은 땅 모양도 안 비치게
        }
        fogBlur(raw, tw, th, d);
        tctx.putImageData(img, 0, 0);
        tiny._ver = (tiny._ver || 0) + 1; land.current.fog = tiny; land.current.fogS = s;
      }
      const hw = grid.size * Math.sqrt(3), fw = (land.current.fog.width * hw) / 2, fh = land.current.fog.height * grid.size * 1.5;
      if (grid.wrap) ctx.layer(land.current.fog, 0, grid.size * 0.25, fw, fh, 4);
      else { const F = land.current.fog, e = 1.5, m = 1 + e * 2; ctx.layer(F, -fw * e, grid.size * 0.25 - fh * e, fw * m, fh * m, 4, 1, -F.width * e, -F.height * e, F.width * m, F.height * m); } // 지도 바깥까지 끝 칸의 안개를 이어서 (바깥 바다만 네모나게 밝던 것)
      if (grid.wrap) ctx.layer(land.current.fog, grid.period, grid.size * 0.25, fw, fh, 4);
    }
    // 고른 도시의 관할 땅: 옅게 칠하고, 아직 내 것이 아닌 칸은 빗금처럼 진하게
    if (sl?.type === 'castle' && s.castles[sl.id]) {
      const c = s.castles[sl.id], tiles = districtTiles(s)[c.id] || [];
      const mine = tiles.filter((t) => s.owner[t] === c.owner && c.owner !== null), not = tiles.filter((t) => !(s.owner[t] === c.owner && c.owner !== null));
      washTiles(ctx, grid, world, mine, [255, 255, 255, 1], 0.26); washTiles(ctx, grid, world, not, [255, 60, 60, 1], 0.3);
    }
    const sz = grid.size;
    const px = 1 / k; // 화면 1픽셀
    const x0 = vx - sz * 4, x1 = vx + cw / k + sz * 4, y0 = vy - sz * 4, y1 = vy + ch / k + sz * 4;
    const vis = (x, y) => x > x0 && x < x1 && y > y0 && y < y1;
    // 부대 위치 (하루 사이를 미끄러지듯)
    const a = anim.current;
    const f = Math.max(0, Math.min(1, (now - a.t0) / a.dur));
    // 둥근 지도: 이음매 건너편 점은 가까운 쪽으로 펴서 그림 (선이 지도를 가로지르지 않게)
    const ux = (x, ref) => (grid.wrap ? x + Math.round((ref - x) / grid.period) * grid.period : x);
    const ease = a.linear ? f : f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
    const posOf = (u) => {
      const [tx, ty] = grid.center(u.tile);
      const p = a.prev.get(u.id);
      if (p === undefined || p === u.tile) return [tx, ty];
      const [fx1, fy0] = grid.center(p), fx0 = ux(fx1, tx);
      return [fx0 + (tx - fx0) * ease, fy0 + (ty - fy0) * ease];
    };
    // 새 도시 세울 수 있는 칸
    if (spotsRef.current) {
      washTiles(ctx, grid, world, spotsRef.current.filter((t) => vis(...grid.center(t))), [80, 230, 120, 1], 0.42 + 0.15 * Math.sin(now / 250));
    }
    // 고른 부대: 며칠 안에 닿는 땅(3·6·10일)과 가까운 적까지의 거리. 적 부대를 고르면 그 부대가 올 수 있는 땅
    const pick0 = sl?.type === 'unit' ? s.units.find((x) => x.id === sl.id) : null;
    const see0 = fogOn(s) ? sightOf(s, grid) : null, selU = pick0 && (pick0.nation === pid || !see0 || see0[pick0.tile]) && !s.spectator ? pick0 : null, mineSel = selU?.nation === pid;
    let RC = land.current.reach; const kn0 = (t) => !see0 || !!see0[t] || !!s.seen?.[t];
    if (!selU) RC = land.current.reach = null;
    else if (!RC || RC.s !== s || RC.id !== selU.id) {
      const see = (t) => !see0 || !!see0[t], days = reach(s, grid, selU, BANDS[BANDS.length - 1], see); let last = new Set();
      RC = land.current.reach = { s, id: selU.id, foes: mineSel ? foeDistances(s, grid, selU, { see, known: kn0 }).map((x) => ({ ...x, od: x.days === null ? null : oddsFor(s, grid, selU, x.kind, x.id) })) : [], bands: BANDS.map((d) => { // 안 가 본 안개 속은 칠하지도 줄을 긋지도 않음
        const set = new Set(); for (const [t, x] of days) if (x <= d) set.add(t); const own = [...set].filter((t) => !last.has(t) && kn0(t)); last = set; return { d, set, tiles: [...set].filter(kn0), own, line: outline(grid, set, (i, j) => kn0(i) && kn0(j)) }; }) };
    }
    const zone = (z, c, al, w) => {
      washTiles(ctx, grid, world, z.tiles, c, al); ctx.lineCap = 'butt'; ctx.beginPath(); for (const q of z.line) ctx.path.push({ p: q, z: false });
      ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},0.85)`; ctx.lineWidth = Math.max(sz * w, 1.2 * px); ctx.stroke();
    };
    const far = k * sz > 3.2; // 아주 멀리서 볼 때는 안 그림
    if (RC && far) for (const z of RC.bands.slice().reverse()) {
      const B = mineSel ? BAND[z.d] : [[214, 60, 40, 1], z.d === 3 ? 0.24 : z.d === 6 ? 0.15 : 0.08];
      washTiles(ctx, grid, world, z.own, B[0], B[1]); ctx.lineCap = 'butt';
      for (const [c, w] of [['rgba(8,12,24,0.5)', 1.9], [`rgba(${B[0][0]},${B[0][1]},${B[0][2]},${z.d === 10 ? 0.8 : 0.95})`, 1]]) { ctx.beginPath(); for (const q of z.line) ctx.path.push({ p: q, z: false }); if (z.d === 10) ctx.setLineDash([sz * 0.55, sz * 0.4]); ctx.strokeStyle = c; ctx.lineWidth = Math.max(Math.min(sz * 0.14, 3 * px), 1.4 * px) * (z.d === 3 ? 1.25 : 1) * w; ctx.stroke(); ctx.setLineDash([]); }
    }
    // 망루가 쏘는 땅: 내 부대를 골랐을 때 적 망루, 망루를 눌렀을 때 그 망루
    if (far) {
      if (land.current.towS !== s) { land.current.towS = s; land.current.tow = new Map(); }
      for (const t of s.forts || []) {
        if (t.kind !== 'tower' || t.left > 0 || (see0 && t.owner !== pid && !see0[t.tile]) || !((mineSel && enemy(s, pid, t.owner)) || (sl?.type === 'fort' && sl.id === t.id))) continue;
        const M = land.current.tow; if (!M.has(t.id)) { let q = [t.tile]; const set = new Set(q); for (let r = 0; r < TOWER_R; r++) { const n = []; for (const x of q) for (const y of grid.nb[x]) if (!set.has(y)) { set.add(y); n.push(y); } q = n; } M.set(t.id, { set, tiles: [...set], line: outline(grid, set) }); }
        zone(M.get(t.id), t.owner === pid ? [60, 170, 90, 1] : [226, 40, 30, 1], 0.26, 0.16);
      }
    }
    // 칸 눈금: 평소엔 없고(설정에서 항상 켤 수 있음), 내 부대를 골라 보낼 곳을 정하거나 자리를 고를 때만 둘레에 옅게
    {
      const from = mineSel ? selU.tile : placeRef.current;
      if (from != null && k * sz > 4 && !(gfx().grid && k * sz > 6)) gridLines(ctx, grid, from, mineSel ? 12 : 7, vis, px);
    }
    // 내 부대 도착 예정일 (진로 끝)
    if (land.current.etaS !== s) {
      const m = new Map(); land.current.etaS = s;
      for (const u of s.units) { if (u.nation !== pid || u.path.length < 2) continue; const tile = u.path[u.path.length - 1], d = pathDays(s, grid, u), e = m.get(tile) || { tile, d0: d, d1: d, ids: [], u, n: 0 }; e.d0 = Math.min(e.d0, d); e.d1 = Math.max(e.d1, d); e.ids.push(u.id); if (u.troops > e.n) { e.n = u.troops; e.u = u; } m.set(tile, e); }
      land.current.eta = [...m.values()].map((e) => { const o = e.u.order, od = (o?.kind === 'castle' && s.castles[o.id]?.owner !== pid) || o?.kind === 'unit' ? oddsFor(s, grid, e.u, o.kind, o.id) : null; return { ...e, g: od?.g }; });
    }
    const etas = land.current.eta.filter((e) => !(far && e.ids.includes(RC?.id) && RC.foes.some((x) => x.aim)));
    // 내 부대 진로
    for (const u of s.units) {
      if (u.nation !== pid || !u.path.length) continue;
      const on = sl?.type === 'unit' && sl.id === u.id;
      ctx.strokeStyle = on ? '#ffe066' : 'rgba(255,255,255,0.6)';
      ctx.lineWidth = Math.max(sz * 0.18, 2 * px);
      ctx.setLineDash([sz * 0.45, sz * 0.3]);
      ctx.beginPath();
      const [sx, sy] = posOf(u);
      ctx.moveTo(sx, sy);
      let lx = sx;
      for (const t of u.path) { const [qx0, qy] = grid.center(t), qx = ux(qx0, lx); ctx.lineTo(qx, qy); lx = qx; }
      ctx.stroke();
      ctx.setLineDash([]);
      const ex = lx, ey = grid.center(u.path[u.path.length - 1])[1];
      ctx.fillStyle = on ? '#ffe066' : 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.arc(ex, ey, sz * 0.35, 0, 7); ctx.fill();
      // 경유지: 다음 목표들을 점선과 번호로
      if (u.queue?.length) {
        const tileOf = (q) => (q.kind === 'tile' ? q.id : q.kind === 'castle' ? s.castles[q.id]?.tile : q.kind === 'fort' ? (s.forts || []).find((f) => f.id === q.id)?.tile : s.units.find((x) => x.id === q.id)?.tile);
        let [px0, py0] = [ex, ey];
        ctx.strokeStyle = on ? 'rgba(255,224,102,0.8)' : 'rgba(255,255,255,0.45)';
        ctx.setLineDash([sz * 0.2, sz * 0.3]);
        u.queue.forEach((q, i) => {
          const t = tileOf(q);
          if (t === undefined || t === null) return;
          const [qx0, qy] = grid.center(t), qx = ux(qx0, px0);
          ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(qx, qy); ctx.stroke();
          ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(qx, qy, sz * 0.55, 0, 7); ctx.fill();
          ctx.fillStyle = '#222'; ctx.font = `bold ${sz * 0.75}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), qx, qy + sz * 0.03);
          [px0, py0] = [qx, qy];
        });
        ctx.setLineDash([]); ctx.textBaseline = 'alphabetic';
      }
    }
    // 수송 중인 병력: 출발 성에서 도착 성까지 진행만큼 수레
    for (const v of s.convoys || []) {
      if (v.nation !== pid) continue;
      const [ax, ay] = grid.center(s.castles[v.from].tile), [bx0, by] = grid.center(s.castles[v.to].tile), bx = ux(bx0, ax);
      const f = Math.max(0, Math.min(1, (absDay(s) - v.start) / Math.max(1, v.arrive - v.start)));
      ctx.strokeStyle = 'rgba(180,230,140,0.5)'; ctx.lineWidth = Math.max(sz * 0.12, px); ctx.setLineDash([sz * 0.2, sz * 0.25]);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = `${Math.min(sz * 1.2, 22 * px)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9b8'; ctx.fillText('🚚', ax + (bx - ax) * f, ay + (by - ay) * f);
    }
    // ── 성·이름판·야전 시설: 화면이 그대로면(하루 움직임 그림 동안) 한 번 그려 둔 겹을 다시 씀 ──
    // 프로파일: 하루 진행 애니메이션 중 매 장면(초당 60번) 성 200여 개의 그림·성벽 막대·이름판을 새로 그려 그림 시간의 대부분을 차지했음
    const FOG = fogOn(s), HIDE = troopsHidden(s), SIGHT = FOG || HIDE ? sightOf(s, grid) : null, SEEN = s.seen;
    const known = (t) => !FOG || SIGHT[t] || (SEEN && SEEN[t]);
    const numOf = (owner, t, v, id) => (SIGHT && owner !== pid && !SIGHT[t] ? (s.intel?.[id] ? `~${fmtTroops(s.intel[id][0])}` : '?') : fmtTroops(v)); // 안 보이는 성은 마지막으로 본 병력
    const fs = Math.min(Math.max(sz * 0.9, 11 * px), 15 * px);
    // 그림 크기: 크게 확대하면 칸만 커지고 성·부대는 이 크기에서 멈춤 (예전엔 얼굴 하나가 화면 절반을 덮었음)
    const cz = Math.min(sz, 25 * px), uz = Math.min(sz, 21 * px);
    if (!land.current.gap || land.current.gapN !== s.castles.length) { land.current.gap = s.castles.map((c) => Math.min(9, ...s.castles.filter((d) => d !== c).map((d) => grid.dist(c.tile, d.tile)))); land.current.gapN = s.castles.length; }
    // 성마다 그 지역·시대의 모양 (옛 저장의 지어낸 지도는 이때 한 번 정해 둠)
    const SK = `${s.scenarioId}|${s.seed}|${s.castles.length}`; if (land.current.styK !== SK) { settlePeople(world, grid, s.castles, s.nations); land.current.sty = s.castles.map((c) => styleOf(world, grid, startYear, c)); land.current.styK = SK; }
    const STYLE = land.current.sty;
    // 이웃 성이 가까우면(세계판 중원처럼 2~3칸) 그만큼 작게 그려 서로 겹치지 않게
    const sizeOf = (c) => cz * (c.kind === 'pass' ? 4.6 : c.capital ? 6 : 5) * Math.max(0.42, Math.min(1, ((land.current.gap[c.id] ?? 5) * 1.15 * (sz / cz)) / 4.6));
    const standXY = s.units.filter((u) => !FOG || u.nation === pid || SIGHT[u.tile]).map((u) => grid.center(u.tile));
    const snowLv = (t) => (on.ground ? Math.min(3, Math.floor(groundAt(s, grid, t).snow * 3.4)) : 0); // 지붕에 쌓인 눈 0~3
    const JOLT = jolting(now);
    // 성 한 채 (맞고 있는 성은 덜컹거리며 하얗게 번쩍임)
    const castleArt = (ctx, c, o) => {
      let [cx, cy] = grid.center(c.tile); if (o) { cx += o[0] * sz; cy += o[1] * sz; }
      const goal = s.final?.cap === c.id && c.owner !== pid; // 천하 결전에서 빼앗을 맹주의 도읍
      const was = o && heldBy(c.id, now), col = ownerColor(s, was === undefined || o == null ? c.owner : was);
      const on = sl?.type === 'castle' && sl.id === c.id;
      // 도시·관문 그림 (나라 색 깃발), 바닥이 칸 아래쪽에 오게
      const S = sizeOf(c), baseY = cy + cz * 0.7;
      if (on) { ctx.fillStyle = 'rgba(255,224,102,0.45)'; ctx.beginPath(); ctx.ellipse(cx, baseY - cz * 0.2, S * 0.55, S * 0.2, 0, 0, 7); ctx.fill(); }
      if (c.founding) ctx.globalAlpha = 0.45;
      if (goal) { ctx.beginPath(); ctx.ellipse(cx, baseY - cz * 0.25, S * 0.6, S * 0.25, 0, 0, 7); ctx.fillStyle = 'rgba(200,40,20,0.32)'; ctx.fill(); ctx.lineWidth = Math.max(cz * 0.14, 2.5 * px); ctx.strokeStyle = '#ffcf5a'; ctx.stroke(); }
      drawCastle(ctx, c.kind, c.capital, col, cx - S / 2, cy - S * GROUND, S, snowLv(c.tile), STYLE[c.id]);
      if (o?.[2] > 0.03) ctx.fxq(7, cx - S * 0.62, cy - S * 0.78, S * 1.24, S * 1.1, '#fff2d6', o[2] * 0.6, 0);
      ctx.globalAlpha = 1;
      if (goal) { const r = Math.max(cz * 0.75, 11 * px), gy = cy - S * 0.62 - r; ctx.beginPath(); ctx.arc(cx, gy, r, 0, 7); ctx.fillStyle = '#9c2214'; ctx.fill(); ctx.lineWidth = Math.max(r * 0.14, px); ctx.strokeStyle = '#ffcf5a'; ctx.stroke(); ctx.font = `bold ${r * 1.3}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('👑', cx, gy + r * 0.45); }
      if (c.founding || c.build) {
        // 공사 중: 비계와 망치
        ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = Math.max(cz * 0.12, px); ctx.fillStyle = '#ffd98a';
        if (c.founding) for (let q = -2; q <= 2; q++) { ctx.beginPath(); ctx.moveTo(cx + q * S * 0.15, baseY); ctx.lineTo(cx + q * S * 0.15, baseY - S * 0.45); ctx.stroke(); }
        ctx.font = `bold ${Math.max(cz * 1.2, 13 * px)}px sans-serif`; ctx.textAlign = 'center';
        ctx.fillText('🔨', cx + S * 0.38, baseY - S * 0.5);
      }
    };
    const castleSeen = (c) => { const [cx, cy] = grid.center(c.tile); return vis(cx, cy) && (c.owner === pid || known(c.tile) || s.final?.cap === c.id); }; // 안개 속 아직 못 본 성은 안 그림
    const drawCities = (ctx) => {
    if (gfx().grid && k * sz > 6) gridAll(ctx, grid, vis, px);
    // 도시·관문
    const labelJobs = [];
    for (const c of s.castles) {
      if (!castleSeen(c)) continue;
      if (!JOLT.includes(c.id)) castleArt(ctx, c, null);
      const [cx, cy] = grid.center(c.tile), S = sizeOf(c), col = ownerColor(s, c.owner), goal = s.final?.cap === c.id && c.owner !== pid, on = sl?.type === 'castle' && sl.id === c.id;
      // 이름판: 바로 그리지 않고 모아 두었다가, 중요한 것부터 겹치지 않게 그림 (멀리서 볼 때 이름표가 뒤엉키지 않게)
      if (k * sz > 2.2 || c.capital || c.owner === pid) labelJobs.push({ c, cx, cy, col, S, pri: on || goal ? 0 : c.owner === pid ? 1 : c.capital ? 2 : c.owner !== null && c.owner >= 0 ? 3 : 4 });
    }
    return labelJobs;
    };
    const siteS = cz * 5.2, sites = (s.sites || []).filter((x) => vis(...grid.center(x.tile)));
    const drawStatic = (ctx, labelJobs) => {
    // 기연: 눈에 띈 세계유산 (찾은 곳에는 작은 우리 깃발)
    for (const x of sites) {
      if (!siteKnown(s, x)) continue; const [cx, cy] = grid.center(x.tile), S = siteS, on = sl?.type === 'site' && sl.id === x.k;
      if (on) { ctx.fillStyle = 'rgba(255,224,102,0.45)'; ctx.beginPath(); ctx.ellipse(cx, cy + cz * 0.3, S * 0.5, S * 0.22, 0, 0, 7); ctx.fill(); }
      drawWonder(ctx, x.k, cx - S / 2, cy - S * GROUND, S, snowLv(x.tile));
      if (x.by) { const X = cx + S * 0.33, Y = cy + S * 0.1, h = cz * 1.5; ctx.lineCap = 'butt'; ctx.strokeStyle = '#3a2412'; ctx.lineWidth = Math.max(cz * 0.09, px); ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X, Y - h); ctx.stroke(); ctx.fillStyle = ownerColor(s, pid); ctx.beginPath(); ctx.moveTo(X, Y - h); ctx.lineTo(X + cz * 0.85, Y - h * 0.8); ctx.lineTo(X, Y - h * 0.58); ctx.closePath(); ctx.fill(); }
    }
    // 야전 시설 (진지·망루·목책): 이름판보다 먼저 그려 이름을 가리지 않게
    for (const f of s.forts || []) {
      const [cx, cy] = grid.center(f.tile);
      if (!vis(cx, cy) || (f.owner !== pid && !known(f.tile)) || (!s.spectator && !fortSeen(s, f, pid))) continue; // 적의 함정은 들키기 전엔 안 보임
      const col = ownerColor(s, f.owner);
      const on = sl?.type === 'fort' && sl.id === f.id;
      ctx.globalAlpha = f.left > 0 ? 0.5 : 1;
      ctx.lineWidth = Math.max(sz * 0.08, px);
      ctx.strokeStyle = '#3a2412';
      { const S = cz * 2.9; drawFort(ctx, f.kind, col, cx - S / 2, cy - S * GROUND, S, snowLv(f.tile)); }
      ctx.globalAlpha = 1;
      if (f.left > 0) { ctx.font = `${Math.max(cz * 0.9, 11 * px)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd98a'; ctx.fillText('🔨', cx, cy - cz * 1.4); }
      if (f.hp < f.maxHp) { ctx.fillStyle = '#300'; ctx.fillRect(cx - sz * 0.8, cy + sz * 0.45, sz * 1.6, sz * 0.2); ctx.fillStyle = '#e8c35a'; ctx.fillRect(cx - sz * 0.8, cy + sz * 0.45, sz * 1.6 * Math.max(0, f.hp / f.maxHp), sz * 0.2); }
      if (on) { ctx.strokeStyle = '#ffe066'; ctx.lineWidth = Math.max(sz * 0.2, 2 * px); ctx.beginPath(); ctx.arc(cx, cy - sz * 0.4, sz * 1.3, 0, 7); ctx.stroke(); }
    }
    // 이름판 그리기: 선택 > 내 성 > 도읍 > 나라 성 > 주인 없는 성 순, 앞의 것과 겹치면 생략 (멀리서 볼 땐 주인 없는 성 이름은 숨김)
    const placed = [], LA = land.current.labAt || (land.current.labAt = new Map()); // 성 이름판 자리 (부대 이름표와 함께 겹침 검사), LA: 옮겨 놓은 이름판이 날마다 이리저리 뛰지 않게 기억해 둔 자리
    {
      labelJobs.sort((a, b) => a.pri - b.pri);
      // 이름판마다 글과 제자리(성 바로 아래)를 먼저 재 둠: 자리를 옮기는 이름판이 다른 성의 제자리에 앉으면 그 성 이름으로 잘못 읽힘
      for (const j of labelJobs) {
        const c = j.c, hide = j.pri === 4 && k * sz < 3.2, hb = c.dur < c.maxDur ? fs * 0.36 : 0;
        j.hide = hide; j.hb = hb; j.bh = fs * 1.25 + hb; j.y00 = j.cy + cz * 1.08 + fs * 0.1 - hb;
        // 확대했을 때만 병력을 이름 옆에 한 줄로 (예전엔 이름 아래 두 줄이라 겹침이 많았음)
        j.label = hide ? '' : `${c.capital ? '♛' : ''}${c.port ? '⚓' : ''}${c.name}${c.founding ? ` (공사 ${c.founding}순)` : ''}`; j.num = !hide && k * sz > 4.5 ? numOf(c.owner, c.tile, c.troops, c.id) : '';
        ctx.font = `bold ${fs}px sans-serif`; j.nw = hide ? 0 : textW(j.label, fs);
        ctx.font = `bold ${fs * 0.82}px sans-serif`; j.tw = hide ? j.S * 0.8 : j.nw + fs * 0.6 + (j.num ? textW(j.num, fs * 0.82) + fs * 0.4 : 0);
      }
      const lap = (ax, ay, aw, ah, x, y, w, h) => Math.max(0, Math.min(ax + aw / 2, x + w / 2) - Math.max(ax - aw / 2, x - w / 2)) * Math.max(0, Math.min(ay + ah, y + h) - Math.max(ay, y));
      for (const j of labelJobs) {
        const { c, cx, cy, col, S, pri, hide, hb, bh, y00, label, num, nw } = j;
        if (hide) continue;
        let showN = !!num;
        const oth = labelJobs.filter((o) => o !== j && Math.abs(o.cx - cx) < fs * 13 && Math.abs(o.cy - cy) < fs * 7);
        // 자리: 성 바로 아래 → (막혔으면) 어제 있던 자리 → 조금씩 비켜 가며 가까운 자리부터 → 부대들 아래 → 성 옆·위. 그래도 없으면 병력 수를 떼고 한 번 더.
        // 옮긴 자리는 다른 성의 제자리나 제 성보다 다른 성에 더 가까운 곳이면 안 됨 (다른 성 이름으로 읽힘)
        const was = LA.get(c.id), near = standXY.filter(([x, y]) => Math.abs(x - cx) < fs * 11 && y > cy - S * 1.4 && y < cy + sz * 5), pl = placed.filter((b) => Math.abs(b[0] - cx) < fs * 13 && Math.abs(b[1] - cy) < fs * 7);
        const free = (w) => {
          const hit = (x, y) => pl.some((b) => Math.abs(b[0] - x) * 2 < b[2] + w && y < b[1] + b[3] - fs * 0.12 && b[1] < y + bh - fs * 0.12) || near.some(([ux, uy]) => Math.abs(ux - x) < w / 2 + uz * 0.9 && y < uy + uz * 1.36 && y + bh > uy - uz * 1.7);
          if (!hit(cx, y00)) return [cx, y00];
          const wrong = (x, y, art) => { const d = Math.hypot(x - cx, y + bh / 2 - cy) * 0.95; return oth.some((o) => Math.hypot(x - o.cx, y + bh / 2 - o.cy) < d || lap(o.cx, o.y00, o.tw, o.bh, x, y, w, bh) > 0.2 * Math.min(w, o.tw) * bh || (art && lap(o.cx, o.cy - o.S * 0.36, o.S * 0.56, o.S * 0.54, x, y, w, bh) > 0)); };
          const up = cy - S * 0.5 - bh, L = [...near.filter(([x]) => Math.abs(x - cx) < fs * 6).map(([, y]) => [cx, y + uz * 1.4 + 2 * px, 1]).filter(([, y]) => y > y00 && y < cy + sz * 4.6), [cx + S * 0.42 + w / 2, cy - bh * 0.6, 1.5], [cx - S * 0.42 - w / 2, cy - bh * 0.6, 1.5]];
          for (const dx of [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45]) for (const [y, q] of [[y00, 0], [y00 - bh * 0.28, 0.25], [y00 - bh * 0.5, 0.55], [y00 + bh * 0.3, 0.3], [y00 + bh * 0.7, 0.8], [y00 + bh * 1.15, 1.2], [up, 1.1], [up + bh * 0.3, 1.3], [up - bh * 0.5, 1.6]]) if (dx || q) L.push([cx + dx * w, y, q + Math.abs(dx) * 1.7]);
          L.sort((p, q) => p[2] - q[2]); if (was && Math.abs(was[2] / k - 1) < 0.02) L.unshift([cx + was[0], cy + was[1], 0]);
          const ok = L.filter(([x, y]) => !hit(x, y)); return ok.find(([x, y]) => !wrong(x, y, true)) || ok.find(([x, y]) => !wrong(x, y, false)); // 다른 성 그림도 가리지 않는 자리부터
        };
        let tw = j.tw, at = free(tw);
        if (!at && showN) { showN = false; tw = nw + fs * 0.6; at = free(tw); }
        // 어디에도 자리가 없으면 제자리에: 다른 이름판과 겹치지 않고 부대에 조금만 가릴 때
        if (!at && !placed.some((b) => Math.abs(b[0] - cx) * 2 < b[2] + tw && y00 < b[1] + b[3] && b[1] < y00 + bh) && near.reduce((a, [ux, uy]) => a + lap(ux, uy - uz * 1.4, uz * 2, uz * 2.6, cx, y00, tw, bh), 0) < tw * bh * 0.3) at = [cx, y00];
        if (!at) { if (pri > 0) { if (hb && k * sz > 3.2) placed.push([cx, cy + cz * 0.8, S * 0.64, hb, c.id, hb]); continue; } at = [cx, y00]; }
        if (at[0] === cx && at[1] === y00) LA.delete(c.id); else LA.set(c.id, [at[0] - cx, at[1] - cy, k]);
        const ly = at[1] + hb + fs * 0.85, x0 = at[0] - tw / 2;
        placed.push([at[0], at[1], tw, bh, c.id, hb]);
        const own = c.owner === pid; // 내 성은 밝은 이름판에 금색 테두리 (작은 폰 화면에서도 한눈에)
        ctx.fillStyle = own ? '#fff0c4' : 'rgba(20,16,12,0.84)';
        ctx.beginPath(); ctx.roundRect(x0, ly - fs * 0.85, tw, fs * 1.2, fs * 0.25); ctx.fill();
        if (own) { ctx.strokeStyle = '#e09a1f'; ctx.lineWidth = Math.max(fs * 0.12, px); ctx.stroke(); }
        ctx.fillStyle = col;
        ctx.fillRect(x0, ly - fs * 0.85, fs * 0.22, fs * 1.2);
        ctx.textAlign = 'left';
        ctx.font = `bold ${fs}px sans-serif`;
        ctx.fillStyle = own ? '#2a1a06' : '#fff';
        ctx.fillText(label, x0 + fs * 0.35, ly + fs * 0.12);
        if (showN) {
          ctx.font = `bold ${fs * 0.82}px sans-serif`;
          ctx.fillStyle = own ? '#1f6b2a' : '#ffe9a8';
          ctx.fillText(num, x0 + fs * 0.35 + nw + fs * 0.4, ly + fs * 0.1);
        }
        ctx.textAlign = 'center';
      }
    }
    // 기연 이름: 성 이름판과 겹치면 숨김
    if (k * sz > 4.5) for (const x of sites) {
      if (!siteKnown(s, x)) continue; const [cx, cy] = grid.center(x.tile), t = SITES[x.k].name, z = fs * 0.92; ctx.font = `bold ${z}px sans-serif`; ctx.textAlign = 'center'; const w = textW(t, z), y = cy + cz * 1.02 + z;
      if (etas.some((e) => e.tile === x.tile) || placed.some((b) => Math.abs(b[0] - cx) * 2 < b[2] + w && y - z < b[1] + b[3] && b[1] < y + z * 0.3)) continue;
      ctx.lineWidth = z * 0.26; ctx.strokeStyle = 'rgba(28,16,6,0.85)'; ctx.strokeText(t, cx, y); ctx.fillStyle = x.by ? '#e6dcc2' : '#ffd66e'; ctx.fillText(t, cx, y);
    }
    return placed;
    };
    // 불타는 성: 적이 바로 옆에서 치는 성에 불길과 연기 (성벽이 무너질수록 거세게)
    if (land.current.burnS !== s) {
      const m = new Map(); land.current.burnS = s; land.current.burn = m;
      for (const u of s.units) if (u.order?.kind === 'castle') { const c = s.castles[u.order.id]; if (c && c.owner !== u.nation && grid.dist(u.tile, c.tile) <= 1) m.set(c.id, 1 - Math.max(0, c.dur / (c.maxDur || 1)) * 0.6); }
      for (const e of s.fx || []) if (e.type === 'capture') { const c = s.castles.find((x) => x.tile === e.tile); if (c) m.set(c.id, 1); }
    }
    const fires = () => { if (on.fire) for (const [id, p] of land.current.burn) {
      const c = s.castles[id], [cx, cy] = grid.center(c.tile); if (!vis(cx, cy) || (c.owner !== pid && FOG && !SIGHT[c.tile])) continue;
      const S = sizeOf(c), n = Math.round(1 + (p - 0.4) * 5); // 성 안 여러 곳의 작은 불 (성벽이 온전하면 한 곳, 무너지면 네 곳). 불·연기가 성을 덮어 어떤 성인지, 얼마나 무너졌는지 안 보이던 것을 줄임
      ctx.fxq(7, cx - S * 0.5, cy - S * 0.42, S, S * 0.7, '#ff7a22', 0.08 + 0.12 * p, 0);
      for (const [dx, dy, z] of n > 2 ? [[-0.19, -0.28, 0.72], [0.21, -0.24, 0.56]] : [[-0.19, -0.28, 0.6]]) ctx.fxq(6, cx + (dx - 0.36 * z) * S, cy + (dy - 1.1 * z) * S, S * 0.84 * z, S * 1.1 * z, '#2b2622', 0.34 + 0.22 * p, id + dx);
      FLAMES.slice(0, n).forEach(([dx, dy, h], q2) => { const H = Math.max(S * h * (0.5 + 0.3 * p), 6 * px); ctx.fxq(5, cx + dx * S - H * 0.48, cy + dy * S - H, H * 0.96, H, '#fff', 1, id * 7 + q2); });
    } }; // 성 그림과 이름판 사이에 그림 (연기가 위쪽 성의 이름을 가리지 않게)
    let placed;
    const shaken = () => { for (const id of JOLT) { const c = s.castles[id]; if (c && castleSeen(c)) castleArt(ctx, c, off('c' + id, now) || [0, 0, 0]); } };
    {
      const L = land.current, vkey = `${vx}|${vy}|${k}|${cw}|${ch}|${dpr}`, skey = `${vkey}|${sl?.type}:${sl?.id}|${gfx().grid}|${JOLT.join()}`;
      L.statC = L.statC || {}; L.statLast = L.statLast || {};
      const steady = L.statLast[vx] === vkey; // 앞 장면과 화면이 같을 때만 만들어 둔 꼭짓점을 다시 씀
      for (const o of [L.statC, L.statLast]) for (const key of Object.keys(o)) if (!passes.includes(+key)) delete o[key];
      L.statLast[vx] = vkey;
      const C = L.statC[vx];
      if (steady && C && C.key === skey && C.s === s && C.a.gen === ctx.gen && C.r.gen === ctx.gen) { ctx.play(C.a); shaken(); fires(); ctx.play(C.r); placed = C.r.out; }
      else if (steady) { ctx.snap = true; const a = ctx.rec(() => drawCities(ctx)); ctx.snap = false; shaken(); fires(); ctx.snap = true; const r = ctx.rec(() => drawStatic(ctx, a.out)); ctx.snap = false; placed = r.out; if (a.ok && r.ok) L.statC[vx] = { key: skey, s, a, r }; else delete L.statC[vx]; }
      else { const jobs = drawCities(ctx); shaken(); fires(); placed = drawStatic(ctx, jobs); }
    }
    for (const [x, y, w, , id, hb] of placed) if (hb) { const c = s.castles[id], h = hb - 1.5 * px; ctx.fillStyle = 'rgba(30,8,4,0.95)'; ctx.fillRect(x - w / 2, y, w, h); ctx.fillStyle = off('c' + id, now)?.[2] > 0.3 ? '#ffffff' : c.dur < c.maxDur * 0.34 ? '#ff7a4a' : '#e8c35a'; ctx.fillRect(x - w / 2 + px, y + px, (w - 2 * px) * Math.max(0, c.dur / c.maxDur), h - 2 * px); } // 성벽 막대: 다친 성만, 이름판 위쪽에 붙여서 (이름판은 부대를 피해 놓이므로 막대도 안 가림)
    // 기연의 빛: 아직 닿지 않은 곳은 금빛이 숨 쉬듯, 안개 속이라 무엇인지 모르는 곳은 「?」
    for (const x of sites) {
      if (x.by) continue; const [cx, cy] = grid.center(x.tile), kn = siteKnown(s, x), p = 0.5 + 0.5 * Math.sin(now / 620 + x.tile), S = kn ? siteS * 0.9 : Math.max(siteS * 0.8, 40 * px);
      ctx.fxq(7, cx - S / 2, cy - S * (kn ? 0.62 : 0.5), S, S, '#ffd05a', kn ? 0.2 + 0.16 * p : 0.62 + 0.28 * p, 0);
      if (!kn) { const z = Math.max(cz * 1.5, 17 * px); ctx.font = `bold ${z}px sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = z * 0.2; ctx.strokeStyle = 'rgba(60,30,4,0.9)'; ctx.strokeText('?', cx, cy + z * 0.36); ctx.fillStyle = sl?.type === 'site' && sl.id === x.k ? '#ffffff' : '#ffe9a8'; ctx.fillText('?', cx, cy + z * 0.36); }
    }
    // 화계로 타오르는 칸 (뒤 불길은 부대 뒤에, 앞 불길은 부대 앞에)
    const blaze = (front) => { if (front || gfx().q < 2) for (const h of blazes(now)) {
      const u = now - h.t0, [cx, cy] = grid.center(h.tile); if (u < 0 || !vis(cx, cy) || (FOG && !SIGHT[h.tile])) continue; const p = Math.min(1, u / 130) * Math.min(1, (h.t1 - now) / 500) * (h.s || 1), S = sz * 3.4;
      if (!front) { ctx.fxq(7, cx - S * 0.9, cy - S * 0.8, S * 1.8, S * 1.4, '#ff7a22', 0.55 * p, 0); ctx.fxq(6, cx - S * 0.6, cy - S * 1.6, S * 1.5, S * 1.6, '#2b2622', 0.8 * p, h.tile); }
      for (const [dx, dy, z, q2] of front ? [[-0.3, 0.34, 0.6, 6], [0.02, 0.4, 0.72, 7], [0.34, 0.33, 0.56, 8]] : [[-0.44, 0.1, 0.8, 1], [-0.2, 0.06, 1.15, 2], [0.08, 0.02, 1.25, 3], [0.3, 0.08, 1.05, 4], [0.5, 0.12, 0.75, 5]]) { const H = S * 0.95 * z * p; ctx.fxq(5, cx + dx * S - H * 0.4, cy + dy * S - H, H * 0.8, H, '#fff', 1, h.tile * 7 + q2); }
    } };
    blaze(false);
    // 교전 표시: 맞붙어 있는 자리에 엇갈린 칼 (부딪히는 동안엔 안 그림)
    if (!meleeLive(now) && k * sz > 4) { const done = new Set(); for (const e of s.fx || []) {
      if (e.type !== 'clash') continue; const id = e.a < e.b ? `${e.a}|${e.b}` : `${e.b}|${e.a}`; if (done.has(id)) continue; done.add(id);
      const [ax, ay] = grid.center(e.a), [bx0, by] = grid.center(e.b), mx = (ax + ux(bx0, ax)) / 2, my = (ay + by) / 2; if (!vis(mx, my) || (FOG && !SIGHT[e.a] && !SIGHT[e.b])) continue;
      const z = Math.max(sz * 0.9, 11 * px); ctx.fxq(7, mx - z * 1.5, my - z * 1.5, z * 3, z * 3, '#ff8a3c', 0.6 + 0.15 * Math.sin(now / 400 + mx), 0); ctx.font = `${z}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9c8'; ctx.fillText('⚔️', mx, my + z * 0.36);
    } }
    // ── 부대 ── 붙어 있으면 깃발 없이 칸 하나 크기로 줄여 얼굴·막대가 서로 덮지 않게 하고, 위쪽 부대를 먼저 그려 아래쪽이 앞에 오게 함
    // 성에 바짝 붙어 치는 부대는 성 그림 바깥쪽으로 조금 물려 그림 (얼굴들이 성을 덮어 무너져 가는 모습이 안 보였음)
    const lean = (u, [x, y]) => {
      const c = u.order?.kind === 'castle' && !u.path.length ? s.castles[u.order.id] : null; if (!c || c.owner === u.nation || c.tile === u.tile || grid.dist(u.tile, c.tile) > 1) return [x, y];
      const [cx, cy] = grid.center(c.tile), dx = x - ux(cx, x), dy = y - cy, d = Math.hypot(dx, dy) || 1, p0 = a.prev.get(u.id), m = Math.max(0, Math.min(sz * 1.05, sizeOf(c) * 0.38 + Math.max(uz * 1.12, 11 * px) - d)) * (p0 === undefined || p0 === u.tile ? 1 : ease); return [x + (dx / d) * m, y + (dy / d) * m];
    };
    const toks = [];
    for (const u of s.units) {
      if (FOG && u.nation !== pid && !SIGHT[u.tile]) continue; // 안개 속 적 부대는 안 보임
      const [x, y] = lean(u, posOf(u)); if (!vis(x, y)) continue;
      toks.push({ u, x, y, o: off('u' + u.id, now), on: sl?.type === 'unit' && sl.id === u.id, n: s.nations[u.banner ?? u.nation], g: gensOf(s, u.gens)[0], mine: u.nation === pid });
    }
    for (const a of toks) for (const b of toks) {
      if (a === b) continue; const dx = Math.abs(a.x - b.x), dy = a.y - b.y;
      if (dx < uz * 2.35 && Math.abs(dy) < uz * 2.85) a.tight = true; else if (dx < uz * 2.6 && dy > 0 && dy < uz * 4.7) a.low = true; // low: 깃발을 세우면 위 부대를 가림
    }
    for (const a of toks) if (!a.tight && !a.low) { const [tx, ty] = grid.center(a.u.tile), X = tx + uz * 0.6, Y = ty - uz * 3.25; if (placed.some(([x, y, w, h]) => Math.abs(x - X) * 2 < w + uz * 1.6 && y < Y + uz * 1.5 && Y < y + h)) a.low = true; } // 바로 위 성의 이름을 깃발이 가리지 않게
    const flagged = (a) => !a.tight && !a.low, squeeze = land.current.squeeze || (land.current.squeeze = new Map()); if (squeeze.size > 900) squeeze.clear();
    for (const a of toks) { // 자리: r 얼굴 반지름, fy 얼굴 가운데, y0~y1 차지하는 높이
      // 붙고 떨어질 때 얼굴 크기가 툭 바뀌지 않게 짧게 이어 줌 (g 0 떨어짐 ~ 1 붙음)
      const want = a.tight ? 1 : 0, e = squeeze.get(a.u.id) || { g: want, t: now }, d = Math.min(1, Math.max(0, now - e.t) / 170), g = e.g + Math.max(-d, Math.min(d, want - e.g)); squeeze.set(a.u.id, { g, t: now });
      a.r = Math.max(Math.min(sz * 0.86, uz * 1.12), 8.5 * px) * g + Math.max(uz * 1.12, Math.min(11 * px, uz * 1.5)) * (1 - g);
      a.fy = a.y - sz * 0.08 * g - uz * 0.55 * (1 - g);
      a.y0 = flagged(a) ? a.y - uz * 3.35 : a.fy - a.r * 1.14; a.y1 = a.tight ? a.fy + a.r * 1.14 : a.y + uz * 1.36;
    }
    // 멀리서 봐서 얼굴이 절반 가까이 겹치면, 같은 나라 부대끼리는 가장 큰 부대 얼굴 하나와 부대 수로 묶음 (가까이 보면 다시 나뉨)
    if (sz * 1.75 < 8.5 * px * 1.25) {
      toks.sort((a, b) => b.on - a.on || b.u.troops - a.u.troops); const keep = [];
      for (const a of toks) { const m = !a.on && keep.find((b) => !b.on && b.u.nation === a.u.nation && !b.u.transfer === !a.u.transfer && Math.hypot(b.x - a.x, b.y - a.y) < b.r * 1.7); if (m) { m.many = (m.many || 1) + 1; m.sum = (m.sum || m.u.troops) + a.u.troops; m.cap = (m.cap || m.u.max) + a.u.max; } else keep.push(a); }
      toks.length = 0; toks.push(...keep);
    }
    toks.sort((a, b) => a.on - b.on || a.y - b.y || a.x - b.x);
    const token = ({ u, x, y, o, on, n, g, r: r0, fy: f0, tight, low, many, sum, cap, al = 1 }) => {
      const ox = o ? o[0] * sz : 0, oy = o ? o[1] * sz : 0, cx = x + ox, cy = y + oy, fy = f0 + oy, pr = r0 * (o ? 1 + 0.16 * o[3] : 1);
      // 내달리는 잔상
      if (o?.[4] > 0.25 && g && gfx().q < 2) for (let q = 2; q > 0; q--) { const b = off('u' + u.id, now - q * 26); if (b) { ctx.globalAlpha = 0.34 / q * o[4] * al; ctx.drawImage(portraitCanvas(g, n.color), x + b[0] * sz - r0, f0 + b[1] * sz - r0, r0 * 2, r0 * 2); } }
      ctx.globalAlpha = (u.transfer ? 0.7 : 1) * al; // 장수 옮기는 부대는 옅게
      const top = cy - uz * 3.1;
      // 행군 먼지
      if (gfx().on.fire && f < 1 && !grid.sea[u.tile] && a.prev.get(u.id) !== undefined && a.prev.get(u.id) !== u.tile) ctx.fxq(6, cx - uz * 1.8, cy - uz * 1.1, uz * 3.6, uz * 1.8, '#cbb58c', 0.75, u.id);
      // 그림자 받침
      ctx.glow(cx + uz * 0.4, tight ? fy + pr * 0.7 : cy + uz * 0.5, tight ? pr * 1.25 : uz * 1.5, [18, 20, 36, 0.55]);
      // 깃대와 나라 깃발 (군주 성씨 한 글자, 펄럭임): 천이 접힌 곳은 어둡고 볕 드는 곳은 밝게
      if (!tight && !low) {
        const fw = uz * 1.7, fh = uz * 1.35, fx0 = cx - uz * 0.25;
        ctx.fillStyle = '#3a2a1a'; ctx.fillRect(fx0 - uz * 0.09, top - uz * 0.12, uz * 0.17, uz * 3.3); ctx.fillStyle = '#b98a4a'; ctx.fillRect(fx0 - uz * 0.09, top - uz * 0.12, uz * 0.06, uz * 3.3);
        ctx.beginPath(); ctx.arc(fx0, top - uz * 0.2, uz * 0.16, 0, 7); ctx.fillStyle = '#e9bf58'; ctx.fill();
        const tw = gfx().on.flags ? now / 260 + u.id : u.id, wave = Math.sin(tw - 1.4) * uz * 0.1;
        const N = 6, c0 = ctx.rgba(n.color), at = (q) => { const v = q / N, a = Math.sin(tw - v * 3.4), m = 0.95 + 0.27 * Math.cos(tw - v * 3.4) * (0.35 + v * 0.65), y = top + a * uz * 0.13 * v; return [fx0 + v * fw, y, y + fh * (1 - v * 0.06), [Math.min(255, c0[0] * m + (m > 1 ? 22 : 0)), Math.min(255, c0[1] * m + (m > 1 ? 20 : 0)), Math.min(255, c0[2] * m + (m > 1 ? 12 : 0)), 1]]; };
        ctx.fillStyle = 'rgba(16,12,10,0.8)'; ctx.beginPath(); for (let q = 0; q <= N; q++) { const A = at(q); ctx.lineTo(A[0] + (q === N ? uz * 0.09 : 0), A[1] - uz * 0.09); } for (let q = N; q >= 0; q--) { const A = at(q); ctx.lineTo(A[0] + (q === N ? uz * 0.09 : 0), A[2] + uz * 0.09); } ctx.closePath(); ctx.fill();
        ctx.room(N * 6); for (let q = 0; q < N; q++) { const A = at(q), B = at(q + 1); for (const [x, y, c, d] of [[A[0], A[1], A[3], 1], [B[0], B[1], B[3], 1], [B[0], B[2], B[3], 0.8], [A[0], A[1], A[3], 1], [B[0], B[2], B[3], 0.8], [A[0], A[2], A[3], 0.8]]) ctx.v(x, y, 0, 0, d === 1 ? c : [c[0] * d, c[1] * d, c[2] * d, 1], ctx.globalAlpha, 0, 0, 0); }
        ctx.font = `bold ${uz * 1.0}px serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = uz * 0.16;
        const mark = u.band ? u.band[0] : u.outlaw && u.banner == null ? ({ 도적: '도', 산적: '산', 비적: '비', 해적: '해' })[u.outlaw] || '도' : n.name[0];
        ctx.strokeText(mark, fx0 + fw / 2, top + fh * 0.75 + wave / 2); ctx.fillText(mark, fx0 + fw / 2, top + fh * 0.75 + wave / 2);
      }
      // 물 위면 배
      if (grid.sea[u.tile] && !tight) {
        // 뱃전은 볕 드는 왼쪽이 밝고 아래로 갈수록 어둡게, 널빤지 줄
        const hull = (x) => { const v = (x + 1) / 2, y0 = cy - uz * (0.08 + 0.3 * x * x), y1 = cy + uz * (0.62 - 0.42 * x * x * x * x), m = 1.18 - 0.5 * v; return [cx + x * uz * 1.55, y0, cx + x * uz * 1.12, y1, [150 * m, 100 * m, 58 * m, 1], [70 * m, 44 * m, 28 * m, 1]]; };
        ctx.room(60); for (let q = 0; q < 10; q++) { const A = hull(q / 5 - 1), B = hull((q + 1) / 5 - 1), V = (x, y, c) => ctx.v(x, y, 0, 0, c, ctx.globalAlpha, 0, 0, 0); V(A[0], A[1], A[4]); V(B[0], B[1], B[4]); V(B[2], B[3], B[5]); V(A[0], A[1], A[4]); V(B[2], B[3], B[5]); V(A[2], A[3], A[5]); }
        ctx.strokeStyle = '#e0b878'; ctx.lineWidth = uz * 0.09; ctx.beginPath(); for (let q = 0; q <= 10; q++) { const A = hull(q / 5 - 1); ctx.lineTo(A[0], A[1]); } ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = uz * 0.08; ctx.beginPath(); ctx.moveTo(cx - uz * 1.6, cy + uz * 0.6); ctx.quadraticCurveTo(cx, cy + uz * 0.9, cx + uz * 1.6, cy + uz * 0.6); ctx.stroke();
      }
      // 대장 초상 (장수마다 다른 얼굴). 깃발이 없으면 나라 색 테두리를 두껍게
      if (tight || low) { ctx.beginPath(); ctx.arc(cx, fy, pr * 1.13, 0, 7); ctx.fillStyle = 'rgba(16,12,10,0.9)'; ctx.fill(); ctx.beginPath(); ctx.arc(cx, fy, pr * 1.07, 0, 7); ctx.fillStyle = n.color; ctx.fill(); }
      { const q = tight || low ? pr * 0.93 : pr; if (g) ctx.drawImage(portraitCanvas(g, n.color), cx - q, fy - q, q * 2, q * 2); else if (tight || low) { ctx.font = `bold ${pr}px serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(n.name[0], cx, fy + pr * 0.36); } }
      const badge = (bx, by, r, bg, ic, fg = '#fff') => { ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = Math.max(uz * 0.08, px); ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.font = `bold ${r * 1.45}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = fg; ctx.fillText(ic, bx, by + r * 0.5); };
      const br = Math.max(uz * 0.5, 5.5 * px), bx = cx + pr * 0.88, by = fy - pr * 0.78, busy = u.path.length || u.queue?.length || (u.order?.kind === 'castle' && s.castles[u.order.id]?.owner !== pid && grid.dist(u.tile, s.castles[u.order.id].tile) <= 1);
      if (on || u.cut) { ctx.beginPath(); ctx.arc(cx, fy, pr * (tight || low ? 1.13 : 1) + uz * 0.1, 0, 7); ctx.lineWidth = Math.max(uz * 0.2, 2 * px); ctx.strokeStyle = on ? '#ffe066' : '#ff7a3c'; ctx.stroke(); }
      // 오른쪽 위 작은 표시: 옮기는 중 · 자기편에 막힘 · 정찰 중 · 쉬는 중
      if (u.transfer) badge(bx, by, br, '#3d7bd9', '➜');
      else if (u.nation === pid && u.stuck >= 2) badge(bx, by, br, '#d2622a', '🚧', '#ffe9c0');
      else if (u.nation === pid && u.scout) badge(bx, by, br, '#2c6e9e', '🧭', '#fff3d0');
      else if (u.nation === pid && u.march) badge(bx, by, br, '#a0522d', '🔁', '#fff3d0');
      else if (u.nation === pid && !busy && !tight) { ctx.font = `${Math.max(uz * 0.8, 9 * px)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#e8f0ff'; ctx.fillText('💤', bx + uz * 0.15, by + uz * 0.1); }
      // 공성병기를 끌고 다니는 부대: 초상 왼쪽 아래 동그란 배지 안에 투석기 (바퀴 달린 받침 + 던지는 팔 + 돌)
      if (u.siege) {
        const r = tight ? pr * 0.5 : uz * 0.62, bx = cx - pr * (tight ? 0.85 : 1.05), by = tight ? fy + pr * 0.5 : cy + uz * 0.2;
        ctx.save();
        ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fillStyle = '#f4e6c4'; ctx.fill();
        ctx.lineWidth = Math.max(r * 0.2, 1.2 * px); ctx.strokeStyle = n.color; ctx.stroke();
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#5a3416'; ctx.lineWidth = Math.max(r * 0.18, px);
        ctx.beginPath(); ctx.moveTo(bx - r * 0.6, by + r * 0.3); ctx.lineTo(bx + r * 0.6, by + r * 0.3); ctx.stroke(); // 받침
        ctx.beginPath(); ctx.moveTo(bx - r * 0.1, by + r * 0.3); ctx.lineTo(bx + r * 0.15, by - r * 0.15); ctx.stroke(); // 기둥
        ctx.beginPath(); ctx.moveTo(bx + r * 0.5, by + r * 0.15); ctx.lineTo(bx - r * 0.45, by - r * 0.55); ctx.stroke(); // 팔
        ctx.fillStyle = '#7d7d7d'; ctx.beginPath(); ctx.arc(bx - r * 0.5, by - r * 0.6, r * 0.2, 0, 7); ctx.fill(); // 돌
        ctx.fillStyle = '#3a220d'; for (const dx of [-0.38, 0.38]) { ctx.beginPath(); ctx.arc(bx + dx * r, by + r * 0.45, r * 0.17, 0, 7); ctx.fill(); }
        ctx.restore();
      }
      if (many) badge(cx + pr * 0.95, fy + pr * 0.55, Math.max(uz * 0.5, 6.2 * px), '#1d1a16', String(many), '#ffe066');
      else if (u.gens.length > 1 && !tight) { ctx.font = `bold ${Math.max(uz * 0.6, 8 * px)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe066'; ctx.strokeStyle = '#111'; ctx.lineWidth = uz * 0.12; const t = `+${u.gens.length - 1}`; ctx.strokeText(t, cx + pr * 0.95, fy + pr * 0.9); ctx.fillText(t, cx + pr * 0.95, fy + pr * 0.9); }
      // 병력·사기 막대: 붙어 있을 땐 얼굴 아래쪽에 얹어 짧게
      const bw = tight ? pr * 1.5 : uz * 2.1, h1 = tight ? pr * 0.22 : uz * 0.22, h2 = tight ? pr * 0.18 : uz * 0.2, b0 = tight ? fy + pr * 0.62 : cy + uz * 0.8, two = !u.outlaw;
      const bar = (y, h, v, a, b) => { ctx.fillStyle = b; ctx.fillRect(cx - bw / 2, y, bw * Math.min(1, v), h); ctx.fillStyle = a; ctx.fillRect(cx - bw / 2, y, bw * Math.min(1, v), h * 0.45); };
      ctx.fillStyle = 'rgba(14,12,12,0.86)'; ctx.beginPath(); ctx.roundRect(cx - bw / 2 - h1 * 0.36, b0 - h1 * 0.36, bw + h1 * 0.72, h1 * 1.72 + (two ? h2 * 1.2 : 0), h1 * 0.55); ctx.fill();
      bar(b0, h1, many ? sum / cap : u.troops / u.max, '#9be88c', '#4fae5c'); if (two) bar(b0 + h1 * 1.2, h2, u.morale / 100, '#8cccff', '#3f87d6'); // 도적은 사기 막대 없음
      if (o?.[2] > 0.03) { ctx.globalAlpha = o[2] * al; ctx.beginPath(); ctx.arc(cx, fy, pr * 1.06, 0, 7); ctx.fillStyle = 'rgba(255,248,232,0.72)'; ctx.fill(); ctx.fxq(7, cx - pr * 1.9, fy - pr * 1.9, pr * 3.8, pr * 3.8, '#ffd9a0', o[2] * al * 0.55, 0); } // 맞은 순간 하얗게 번쩍
    };
    for (const a of toks) token(a);
    blaze(true);
    // 오늘 사라진 부대: 성으로 뛰어드는 모습, 튕겨 나가며 흩어지는 모습
    for (const h of ghosts(now)) {
      const p = (now - h.t0) / (h.t1 - h.t0), [gx, gy] = grid.center(h.tile); if (FOG && h.u.nation !== pid && !SIGHT[h.tile]) continue; let x = gx, y = gy, al = 1, z = 1;
      if (h.kind === 'enter') { const q = Math.max(0, p), [tx0, ty] = grid.center(h.to), e = q * q * (3 - 2 * q); x += (ux(tx0, gx) - gx) * e; y += (ty - gy) * e; al = q < 0.7 ? 1 : (1 - q) / 0.3; z = 1 - 0.3 * q; }
      else if (p > 0) { const e = 1 - (1 - p) ** 3; x += h.x * sz * 2.1 * e; y += h.y * sz * 2.1 * e - Math.sin(Math.PI * Math.min(1, p * 1.15)) * sz * 1.3; al = p < 0.35 ? 1 : (1 - p) / 0.65; z = 1 - 0.25 * p; }
      if (!vis(x, y)) continue; const r = Math.max(uz * 1.12, Math.min(11 * px, uz * 1.5)) * z; token({ u: { ...h.u, transfer: false, siege: false, path: [1] }, x, y, o: h.kind === 'rout' ? [0, 0, p < 0 ? 0 : Math.max(0, 1 - p * 5), 0, 0] : null, on: false, n: s.nations[h.u.banner ?? h.u.nation], g: s.generals[h.u.gens[0]], r, fy: y - uz * 0.55, tight: h.kind === 'rout', low: false, al });
    }
    ctx.globalAlpha = 1;
    // ── 이름표와 꼬리표 ── 성 이름판·부대 얼굴·먼저 놓은 글과 겹치지 않는 자리를 찾아 놓고, 자리가 없으면 짧게, 그래도 없으면 뺌
    const boxes = placed.map(([x, y, w, h]) => [x, y, w, h]);
    for (const a of toks) { boxes.push((a.box = [a.x, a.fy - a.r, a.r * 1.9, a.y1 - a.fy + a.r])); if (flagged(a)) boxes.push([a.x + uz * 0.6, a.y - uz * 3.2, uz * 1.9, uz * 1.6]); }
    const clash = (x, y, w, h, own) => boxes.some((b) => b !== own && Math.abs(b[0] - x) * 2 < b[2] + w && y < b[1] + b[3] && b[1] < y + h);
    const labels = [];
    if (k * sz > 4.5 || toks.some((a) => a.on)) {
      const L = Math.max(fs * 0.8, 10 * px), h = L * 1.16;
      for (const a of toks.slice().sort((a, b) => b.on - a.on || b.mine - a.mine || b.u.troops - a.u.troops)) {
        if (k * sz <= 4.5 && !a.on) continue; const { u, x, g } = a, num = numOf(u.nation, u.tile, a.sum || u.troops), full = a.many ? `${a.many}부대 ${num}` : `${g?.name || ''} ${num}`.trim();
        let done = false;
        for (const lab of a.mine || a.on || k * sz > 7 ? [full, num] : [num]) {
          const w = textW(lab, L) + L * 0.3, side = a.r + w / 2 + 2 * px;
          for (const [lx, ly] of [[x, a.y0 - h], [x, a.y1 + px], [x + side, a.fy - h / 2], [x - side, a.fy - h / 2]]) if (!clash(lx, ly, w, h, a.box)) { labels.push([lx, ly, lab, L, a]); boxes.push([lx, ly, w, h]); done = true; break; }
          if (done) break;
        }
        if (!done && a.on) { const w = textW(full, L); labels.push([x, a.y0 - h, full, L, a]); boxes.push([x, a.y0 - h, w, h]); }
      }
    }
    ctx.textAlign = 'center'; ctx.strokeStyle = '#111';
    for (const [x0, y0, lab, L, a] of labels) { const x = x0 + (a.o ? a.o[0] * sz : 0), y = y0 + (a.o ? a.o[1] * sz : 0); ctx.font = `bold ${L}px sans-serif`; ctx.lineWidth = L * 0.28; ctx.fillStyle = a.on ? '#ffe98a' : a.mine ? '#fff6dc' : '#ffffff'; ctx.strokeText(lab, x, y + L * 0.93); ctx.fillText(lab, x, y + L * 0.93); }
    { // 누른 곳 찾기에 쓸 자리들 (지도 좌표)
      const H = (land.current.hits = land.current.hitF === now ? land.current.hits : { u: [], c: [], t: [], S: sizeOf }); land.current.hitF = now;
      for (const a of toks) H.u.push([a.u.id, a.x, a.fy, a.r, a.y0, a.y1, flagged(a) ? uz : 0]); for (const q of labels) H.u.push([q[4].u.id, q[0], q[1] + q[3] * 0.58, 0, q[1], q[1] + q[3] * 1.16, 0, textW(q[2], q[3]) / 2]);
      for (const [x, y, w, h, id] of placed) if (id != null) H.c.push([id, x - w / 2, y, x + w / 2, y + h]);
    }
    // 소식 고리: 함락·위협·전멸 자리에 3초 동안 퍼지는 고리
    if (pulses.current.length) {
      const nowP = performance.now();
      pulses.current = pulses.current.filter((q) => nowP - q.t0 < 3000);
      for (const q of pulses.current) {
        const [px1, py1] = grid.center(q.tile), a = (nowP - q.t0) / 3000;
        for (const ph of [0, 0.33]) { const t = (a * 2 + ph) % 1; ctx.globalAlpha = (1 - t) * (1 - a * 0.5); ctx.strokeStyle = q.col; ctx.lineWidth = Math.max(sz * 0.25, 3 * px); ctx.beginPath(); ctx.arc(px1, py1, sz * (1.2 + t * 4), 0, 7); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    }
    // 꼬리표: 비어 있는 자리에만 (must면 자리가 없어도 첫 자리에)
    const F = Math.max(10.5 * px, Math.min(sz * 0.72, 13 * px)), TH = F * 1.42;
    const tag = (x, ys, parts, bg, must, line, to) => {
      const ws = parts.map((q) => textW(q[0], F)), w = ws.reduce((a, b) => a + b, 0) + F * 0.9; let y = ys.find((v) => !clash(x, v, w, TH)); if (y === undefined) { if (!must) return false; y = ys[0]; } if (!vis(x, y)) return true;
      boxes.push([x, y, w, TH]); if (to) land.current.hits.t.push([to.kind, to.id, x - w / 2, y, x + w / 2, y + TH]); ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, TH, F * 0.4); ctx.fill(); if (line) { ctx.strokeStyle = line; ctx.lineWidth = Math.max(F * 0.1, px); ctx.stroke(); }
      ctx.font = `bold ${F}px sans-serif`; ctx.textAlign = 'left'; let lx = x - w / 2 + F * 0.45; parts.forEach(([q, c], i) => { ctx.fillStyle = c; ctx.fillText(q, lx, y + F * 1.05); lx += ws[i]; }); ctx.textAlign = 'center'; return true;
    };
    // 성이나 부대 둘레에 꼬리표를 놓을 만한 높이들
    const spotsOf = (cx, cy, tile) => { const q = toks.find((a) => a.u.tile === tile), b = placed.find((x) => x[4] != null && s.castles[x[4]]?.tile === tile); return b ? [b[1] + b[3] + 2 * px, b[1] + b[3] + TH + 4 * px, cy - cz * 4.2] : q ? [q.y1 + 2 * px, q.y0 - TH * 1.9, q.y1 + TH + 4 * px] : [cy + sz * 0.6, cy - sz * 0.6 - TH]; };
    // 진로 끝 도착 예정일과 승산: 같은 곳으로 가는 부대들은 하나로 묶어 「4~7일」
    for (const { tile, d0, d1, g, u } of etas) { const [ex, ey] = grid.center(tile); if (!vis(ex, ey)) continue; const G = g && GRADES[g]; tag(ex, spotsOf(ex, ey, tile), [[d0 === d1 ? `${d0}일` : `${d0}~${d1}일`, '#ffe066'], ...(G ? [[` ${G.t}`, G.c]] : [])], 'rgba(20,24,32,0.88)', false, null, /castle|unit/.test(u.order?.kind) ? u.order : null); }
    // 거리 꼬리표: 고른 부대에서 가까운 적까지 「3칸 · 5일 · 승산」 (노리는 곳은 금색 테두리), 띠에는 며칠 땅인지
    if (RC && far) {
      for (const x of RC.foes) {
        const u = x.kind === 'unit' && s.units.find((q) => q.id === x.id), [cx, cy] = u ? posOf(u) : grid.center(x.tile), G = x.od && GRADES[x.od.g];
        const sp = spotsOf(cx, cy, x.tile), say = [[`${x.n}칸 · ${x.days === null ? '길 없음' : x.n <= 1 ? '바로 옆' : `${x.days}일`}`, x.aim ? '#ffe066' : '#fff1e4'], ...(G ? [[` ${G.t}`, G.c]] : [])], who = u ? s.generals[u.gens[0]]?.name : s.castles[x.id]?.name, put = (ys, q, must) => tag(cx, ys, q, G ? G.bg : 'rgba(58,40,30,0.93)', must, x.aim ? '#ffd257' : null, x);
        if (!put(sp.slice(0, 1), say, false)) put(sp.slice(1), who ? [[`${who} `, '#ffffff'], ...say] : say, x.aim); // 제자리가 없어 밀려나면 누구 것인지 이름을 붙임
      }
      let prev = null;
      for (const z of RC.bands) { // 띠 이름은 그 띠의 가장자리 칸 가운데 비어 있는 자리에
        const [ux0, uy0] = grid.center(selU.tile), edge = z.tiles.filter((t) => !prev?.has(t) && grid.nb[t].some((j) => !z.set.has(j) && kn0(j))).map((t) => { const [x, y] = grid.center(t); return [Math.abs(Math.atan2(x - ux0, uy0 - y) - 0.7), x, y]; }).filter(([, x, y]) => x > vx + 30 * px && x < vx1 - 30 * px && y > vy + 70 * px && y < vy1 - 30 * px).sort((a, b) => a[0] - b[0]);
        for (const [, x, y] of edge.slice(0, 12)) if (tag(x, [y - F * 0.7], [[`${z.d}일`, mineSel ? BAND[z.d][3] : '#fff']], mineSel ? BAND[z.d][2] : 'rgba(150,34,22,0.92)', false)) break;
        prev = z.set;
      }
    }
    return f;
    }
    // 화면 가장자리 어둡게: CSS 겹 그림(.map-vignette)으로 — 예전엔 매 그림마다 화면 전체에 그러데이션을 칠했음 (프로파일에서 그림 시간의 큰 몫)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 위쪽 정보 줄의 날씨 그림: 지금 화면 가운데 땅의 날씨 (안 가 본 곳이면 내 도읍)
    { const v = view.current; let x = v.x + cw / v.k / 2; if (grid.wrap) x = ((x % grid.period) + grid.period) % grid.period; const t = pixelToCell(grid.size, grid.cols, grid.rows, x, v.y + ch / v.k / 2), w = t >= 0 && (!fogOn(s) || s.seen?.[t]) ? weatherAt(s, grid, t) : s.weather?.kind || 'clear'; if (w !== land.current.wxMid) { land.current.wxMid = w; setWxMid(w); } }
    ctx.flush();
    // 움직임이 있을 때(부대 이동·글자·충돌)는 매 프레임, 가만히 있는 부대 깃발·날씨만 있을 땐 초당 약 12번만 다시 그림 (가만히 있어도 화면을 쉼 없이 그리지 않게)
    const lively = !!spotsRef.current || f < 1 || meleeLive(now) || pulses.current.length;
    // 비·눈·바람: 장면을 잡아 두고 날씨만 매 화면 새로 얹음 (지도 전체는 쉴 때 초당 8~30번만 그리는데, 비까지 그 박자로 내려 끊겨 보였음)
    { // 화면 안에 내리고 있는 것만
      const L = land.current, v = view.current, any = on.weather && (s.wx || [s.weather?.kind]).some((x) => x && x !== 'clear'); L.wk = null;
      if (any) { wxMask(s); const r = {}; WX.forEach(([k], q) => { const l = wxStrips(q, passes, v, cw, ch); if (l) r[k] = l; }); L.wk = Object.keys(r); L.wxV = { r }; }
      if (L.wk?.length || (L.wx && L.wxV)) { ctx.hold(); weather(performance.now()); } else L.wx = null;
    }
    const ambient = !lively && LIVE; // 물결·구름·깃발
    const busy = lively || ambient;
    cancelAnimationFrame(raf.current); clearTimeout(ambT.current);
    // 아주 느린 폰에서만 장면 사이를 조금 쉼 (계산할 틈) — 부드러움이 먼저라 그림 시간의 절반만, 최대 0.06초
    const LC = land.current, dt = performance.now() - now;
    LC.drawAvg = LC.drawAvg ? LC.drawAvg * 0.8 + dt * 0.2 : dt;
    // 화질 자동 맞춤: 끌거나 부대가 움직이는 동안 화면이 실제로 갱신되는 간격을 잼 (그림 계산은 빨라도 화면에 올리는 게 느린 폰이 있어서) — 40장 평균이 0.03초를 넘으면 한 단계 가볍게
    if ((lively || now - (LC.gestureT || 0) < 100) && !thinkingRef.current) LC.flowT = now;
    if (G2.mode === 'auto' && q < 2 && LC.flowT === now && !LC.watch) {
      let last = 0, n = 0, sum = 0;
      const tick = (t) => {
        const idle = performance.now() - LC.flowT > 300 || thinkingRef.current || document.visibilityState !== 'visible';
        if (idle || !canvas.current) { LC.watch = 0; LC.meter = [n, sum]; return; } // 멈추면 재던 값을 들고 있다가 다음에 이어 잼
        const g = last ? t - last : 0; last = t;
        if (g > 0 && g < 400 && t - downAt.current > 800) { n++; sum += g; }
        if (n >= 40) { const avg = sum / n; n = 0; sum = 0; if (avg > 30 && stepDown()) { downAt.current = performance.now(); toast('화면이 끊겨서 그래픽을 한 단계 낮췄어요 (메뉴 → 설정 → 그래픽)'); } }
        LC.watch = requestAnimationFrame(tick);
      };
      [n, sum] = LC.meter || [0, 0];
      LC.watch = requestAnimationFrame(tick);
    }
    LC.frames = (LC.frames || 0) + 1; LC.drawSum = (LC.drawSum || 0) + dt;
    const rest = LC.drawAvg > 24 ? Math.min(60, LC.drawAvg * 0.5) : 0;
    // 군주들이 생각하는 동안엔 지도를 멈춰 둠 (끊겨 보이지 않고, 계산도 빨라짐) — 다 끝나면 다시 움직임
    if (thinkingRef.current && playingRef.current) return;
    if (lively) { if (rest) ambT.current = setTimeout(() => { raf.current = requestAnimationFrame(draw); }, rest); else raf.current = requestAnimationFrame(draw); }
    else if (busy) ambT.current = setTimeout(() => { raf.current = requestAnimationFrame(draw); }, document.querySelector('.modal-bg') ? 500 : Math.max(restMs(), rest));
  };
  // 화면(React)이 다시 그려질 때마다 지도를 통째로 다시 그리지 않고, 다음 프레임에 한 번만 (생각 중 표시처럼 자주 바뀌는 것 때문에 큰 지도를 수십 번 그리던 것 막음)
  const drawQ = useRef(0);
  useEffect(() => { if (drawQ.current) return; drawQ.current = requestAnimationFrame(() => { drawQ.current = 0; draw(); }); });
  useEffect(() => onPortrait(() => { if (!drawQ.current) drawQ.current = requestAnimationFrame(() => { drawQ.current = 0; draw(); }); }), []); // 장수 얼굴이 다 그려지면 지도에 얹음
  // Esc: 선택·새 도시 자리 고르기 취소
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { setSel(null); setFounding(false); setSortieOpen(false); setSendGen(null); setSendFrom(null); setChain(false); setPlaceFort(null); return; }
      // PC 단축키 (글 쓰는 칸·확인 창에서는 안 먹음)
      const tg = e.target, k = kb.current;
      if (e.ctrlKey || e.metaKey || e.altKey || (tg && /^(INPUT|SELECT|TEXTAREA)$/.test(tg.tagName)) || document.querySelector('.modal-bg')) return;
      if (e.code === 'Space') { e.preventDefault(); k.run?.(e.shiftKey ? true : k.nDays); return; }
      if (/^[1-5]$/.test(e.key)) { const t = ['home', 'diplo', 'people', 'log', 'help'][+e.key - 1]; setSel(null); setTab(t); k.openPanel?.(); return; }
      if (e.key === 't' || e.key === 'T' || e.key === 'ㅅ') { k.todo?.(); return; }
      if (e.key === 'p' || e.key === 'P' || e.key === 'ㅔ') { k.panel?.(); return; }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // 자동 시험용: 부대·도시의 화면 좌표
  useEffect(() => {
    window.__h14 = {
      perf: () => { const L = land.current; const r = { frames: L.frames || 0, drawMs: Math.round(L.drawSum || 0), avg: Math.round(L.drawAvg || 0) }; L.frames = 0; L.drawSum = 0; return r; },
      chunk: () => { const L = land.current; const Q = L.tileQ; return { ok: !!Q && Q.list.filter((x) => x.inView).length === 0, fb: (L.lastFallback || 0) > 0, tiles: L.tiles?.size || 0, queued: Q?.list.length || 0 }; },
      probe: (lon, lat) => { const [x, y] = world.geo.toPx(lon, lat); const t = pixelToCell(grid.size, grid.cols, grid.rows, x, y); return { t, terrain: grid.terrain[t], pass: grid.passable(t), N: grid.N, cols: grid.cols, W: world.W, H: world.H, wc: world.cols, wr: world.rows }; },
      screenOf: (tile, up = 0) => { const r = wrap.current.getBoundingClientRect(), v = view.current, [x0, y] = grid.center(tile), x = grid.wrap && x0 < v.x ? x0 + grid.period : x0; return [r.left + (x - v.x) * v.k, r.top + (y - grid.size * up - v.y) * v.k]; },
      spots: () => spotsRef.current || [],
      pickAt: (x, y) => { const r = wrap.current.getBoundingClientRect(), v = view.current, o = pickRef.current(v.x + (x - r.left) / v.k, v.y + (y - r.top) / v.k); return o && { type: o.type, id: o.o.id }; }, // 시험용: 이 화면 자리를 누르면 잡히는 것
      hits: () => { const v = view.current, H = land.current.hits, r = wrap.current.getBoundingClientRect(), X = (x) => r.left + (x - v.x) * v.k, Y = (y) => r.top + (y - v.y) * v.k; return { k: v.k, sz: grid.size, u: H.u.filter((a) => a[3]).map((a) => [a[0], X(a[1]), Y(a[2]), a[3] * v.k]), c: H.c.map((a) => [a[0], X(a[1]), Y(a[2]), X(a[3]), Y(a[4])]), S: gameRef.current.castles.map((c) => H.S(c) * v.k) }; },
      wx: () => { const L = land.current; return { wk: L.wk, a: L.wx?.a, mid: L.wxMid, on: gfx().on.weather, r: L.wxV?.r, max: L.wxD ? [0, 1, 2].map((q) => { let m = 0; for (let i = q; i < L.wxD.length; i += 4) m = Math.max(m, L.wxD[i]); return m; }) : null }; }, // 시험용: 지금 내리는 날씨
      castles: () => gameRef.current.castles.map((c) => ({ id: c.id, tile: c.tile, name: c.name, owner: c.owner, troops: c.troops, kind: c.kind, dur: c.dur, building: !!c.build, founding: !!c.founding })),
      units: () => gameRef.current.units.map((u) => ({ id: u.id, tile: u.tile, nation: u.nation, name: gensOf(gameRef.current, u.gens)[0]?.name, troops: u.troops, order: u.order?.kind || null, target: u.order?.id ?? null, moving: u.path.length > 0, dest: u.path[u.path.length - 1] ?? null })),
      dist: (a, b) => grid.dist(a, b),
      nb: (t) => grid.nb[t].filter((x) => grid.passable(x)),
      focus: (tile) => { const el = wrap.current, v = view.current; if (!el || !v) return; cam.current = null; lift.current = null; const [x, y] = grid.center(tile); v.x = x - el.clientWidth / v.k / 2; v.y = y - el.clientHeight / v.k / 2; draw(); },
      state: () => { const g = gameRef.current; return { turn: g.turn, day: g.day, gold: g.nations[pid].gold, food: g.nations[pid].food, alive: g.nations[pid].alive, over: g.over, pid, cities: g.castles.filter((c) => c.owner === pid).length, total: g.castles.filter((c) => c.kind !== 'pass').length, pacts: (g.pacts || []).filter((p) => p.until > g.turn && (p.a === pid || p.b === pid)).map((p) => (p.a === pid ? p.b : p.a)) }; },
      game: () => gameRef.current,
      meritTest: async (gid) => { const M = await import('../game/hex14merit.js'); return act((s) => { const g = s.generals[gid]; for (let k = 0; k < 6 && !(s.traitOffers || []).some((o) => o.gid === gid); k++) { g.merit = M.nextMerit(g) ?? 1e9; M.meritTurn(s); } return { ok: true, offers: (s.traitOffers || []).length, traits: g.traits.map(M.traitName).join(','), lv: g.meritLv }; }); }, // 시험용: 공적을 채워 특성 제안 띄우기
      showDuel: (d) => setDuel(d), // 시험용: 일기토 장면 띄우기
      showCaptures: (s, before, o) => capturesFx(s, before, s.playerId, screenAt, o), // 시험용: 함락 장면 띄우기
      showBattle: (list, o) => { const s = clone(gameRef.current); s.fx = list; return stage(s, { prevTiles: new Map(s.units.map((u) => [u.id, u.tile])), ownBefore: s.castles.map((c) => c.owner) }, { grid, pid, old: gameRef.current, t0: performance.now(), dur: 420, at: screenAt, seen: () => true, ...o }).cues.length; }, // 시험용: 싸움 장면 띄우기
      paintMs: () => land.current.paintMs,
      tileMs: () => land.current.tileMs,
      gpuMB: () => land.current.gl?.texMB(), // 시험용: 지도 텍스처 메모리(MB)
      mapGL: () => land.current.gl,
      canvasMB: () => land.current.gl?.texMB(), // 시험용: 지도 그림 메모리(MB)
      sfx: (k) => sfx(k),
      mood: (m) => { for (let i = 0; i < 4; i++) setMood(m); if (m !== 'calm') heat(9); },
      grid: () => grid,
      // 자동 시험용: 화면 버튼과 같은 명령을 함수로 (fn(s, grid, api))
      act: (fn) => { const s = clone(gameRef.current); const r = fn(s, grid, { sortie, order, draft14, draftMax14, sendTroops, startFort, castleFortCheck, propose, gift, renewPact, summonGeneral, adoptPolicy, buildSiege, commandCap, enemy, powerOf, relOf, pactOf, acceptChance, startBuild, canBuild, unitStats, nearestCastle, askProtection, demandVassal, urgeSurrender, surrenderChance, trade, recruit, sendFront, buildAll, razeOne, buildPlan, rollAffair, moveItem, letItem, tidyItems, answerAll }); if (!(r && r.ok === false)) { gameRef.current = s; setGame(s); } return JSON.parse(JSON.stringify(r ?? null, (k, v) => (k === 'unit' ? v?.id : v))); },
      gensAt: (cid) => Object.values(gameRef.current.generals).filter((g) => g.castle === cid && g.status === 'active').length,
    };
  });
  useEffect(() => () => { cancelAnimationFrame(raf.current); clearTimeout(ambT.current); }, []);
  useEffect(() => {
    const onR = () => draw();
    window.addEventListener('resize', onR);
    return () => window.removeEventListener('resize', onR);
  });

  // 연출이 지도 위 자리를 따라가게: 칸 → [화면 x, y, 크기]
  const screenAt = (tile) => () => { const v = view.current, el = wrap.current; if (!v || !el) return null; const r = el.getBoundingClientRect(), [x0, y] = grid.center(tile), x = grid.wrap && x0 < v.x ? x0 + grid.period : x0; return [r.left + (x - v.x) * v.k, r.top + (y - v.y) * v.k, Math.max(0.45, Math.min(1.7, (v.k * grid.size) / 13))]; };
  const inView = (tile) => { const q = screenAt(tile)(); return !!q && q[0] > -30 && q[0] < window.innerWidth + 30 && q[1] > 0 && q[1] < window.innerHeight; };
  const aliveRef = useRef(null);
  if (!aliveRef.current) aliveRef.current = game.nations.map((n) => n.alive);
  // 첫 장면: 나라 이름과 목표
  useEffect(() => {
    if (game.turn === 1 && game.day === 0 && !game.tutorial && !game.spectator && !game.over) startFx(game.nations[pid].name, game.rogue ? (game.rogue.unify ? `난세 마지막 단계 · ${runEnd(game)}순 안에 천하통일` : `난세 ${game.rogue.lv}단계 · ${runEnd(game)}순 뒤 성 ${game.rogue.goal}곳`) : game.opts?.finalWar !== false && game.castles.filter((c) => c.owner === pid && c.kind !== 'pass').length < bossNeed(game) ? `도시 ${bossNeed(game)}곳을 모아 맹주가 되어라` : '천하를 하나로'); // 작은 나라에게는 첫 목표를
    return () => { clearFx(); resetMelee(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 난세 도전의 고비: 큰 글씨가 지나간 뒤 설명 창
  const ev0 = !playing && !game.inbox?.length && game.eventsQ?.[0], crisis = ev0 && (ev0.big ? [ev0.title, '', ev0.big] : ev0.title?.match(/고비 (\d\/\d): (.+)|^🎉 .+ 격파$/u)); // 고비가 옴 · 천하 결전(big) · 두목을 쓰러뜨림(큰 글씨는 그날 이미 나감)
  const crisisKey = crisis ? `${game.turn}${crisis[0]}` : '';
  const [heldKey, setHeldKey] = useState('');
  useEffect(() => { if (!crisisKey || heldKey === crisisKey) return undefined; if (crisis[2]) { crisisFx(crisis[2], crisis[1] ? `고비 ${crisis[1]}` : ev0.bigSub ? fixJosa(ev0.bigSub) : '온 천하가 맞섭니다'); sfx('crisis'); } const t = setTimeout(() => setHeldKey(crisisKey), 1500); return () => clearTimeout(t); }, [crisisKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // 판이 끝남
  const endSeen = useRef(!!game.over);
  useEffect(() => { if (game.over && !playing && !endSeen.current && !game.spectator) { endSeen.current = true; const won = game.over.winner === pid; endFx(won, !!game.over.held); musicOnce(won ? 'win' : 'lose'); if (won) sfx('duelWin'); } }, [game.over, game.result, playing]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 화면 이동·확대·누르기 ──
  const toWorld = (px, py) => {
    const r = wrap.current.getBoundingClientRect(), v = view.current;
    const x = v.x + (px - r.left) / v.k;
    return [grid.wrap ? ((x % grid.period) + grid.period) % grid.period : x, v.y + (py - r.top) / v.k];
  };
  // 지도를 부드럽게 옮김: 그 칸이 위 정보 줄과 아래 창에 가리지 않는 곳 한가운데 오게. 손가락이 닿으면 바로 멈춤
  const cam = useRef(null), lift = useRef(null);
  const roomY = () => { const el = wrap.current, h = el.clientHeight; if (!isPhone()) return [0, h]; const top = el.getBoundingClientRect().top; return [56, sheetRef.current ? Math.max(140, window.innerHeight * (1 - sheetHR.current / 100) - top) : h - 84]; };
  const glide = (x, y, done) => {
    const v = view.current; if (!v) return; if (grid.wrap) x += Math.round((v.x - x) / grid.period) * grid.period;
    let x0 = v.x, y0 = v.y; const d = Math.hypot(x - x0, y - y0) * v.k, c = { x, y }; cam.current = c;
    if (d < 2 || !gfx().on.ui) { v.x = x; v.y = y; cam.current = null; draw(); done?.(); return; }
    if (d > 1800) { const f = 1 - 1800 / d; x0 += (x - x0) * f; y0 += (y - y0) * f; } // 아주 먼 곳은 가까이서부터 미끄러짐
    const t0 = performance.now(), ms = Math.min(420, 200 + d * 0.25);
    const step = (t) => {
      if (cam.current !== c) return; if (pointers.current.size) { cam.current = null; return; }
      const f = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - (1 - f) ** 3; v.x = x0 + (x - x0) * e; v.y = y0 + (y - y0) * e; land.current.gestureT = performance.now(); draw();
      if (f < 1) requestAnimationFrame(step); else { cam.current = null; setTimeout(() => draw(), 240); done?.(); }
    };
    requestAnimationFrame(step);
  };
  // 막 떠난 부대: 갈 곳까지 한 화면에 들어오면 둘의 가운데로, 멀면 부대가 화면 끝에 남을 만큼만 갈 곳 쪽으로
  const glideWay = (u) => requestAnimationFrame(() => {
    const el = wrap.current, v = view.current; if (!el || !v || !u) return; const [x, y] = grid.center(u.tile); let [tx, ty] = u.path?.length ? grid.center(u.path[u.path.length - 1]) : [x, y]; if (grid.wrap) tx += Math.round((x - tx) / grid.period) * grid.period;
    const [a0, b0] = roomY(), ph = isPhone(), a = ph ? 152 : a0, b = ph ? b0 - 58 : b0, rx = Math.max(0, el.clientWidth / 2 - 56) / v.k, ry = Math.max(0, (b - a) / 2 - (ph ? 24 : 80)) / v.k, // 폰은 위에 목표 줄과 부대 줄, 아래에 알림 줄이 있음
      half = (d, r) => Math.max(-r, Math.min(r, d / 2));
    lift.current = null; glide(x + half(tx - x, rx) - el.clientWidth / v.k / 2, y + half(ty - y, ry) - (a + b) / 2 / v.k);
  });
  const glideTo = (tile, then) => requestAnimationFrame(() => { // 창이 열리고 닫힌 다음에 자리를 셈
    const el = wrap.current, v = view.current; if (!el || !v || tile == null) return; const [x, y] = grid.center(tile), [a, b] = roomY();
    lift.current = null; glide(x - el.clientWidth / v.k / 2, y - (a + b) / 2 / v.k, then);
  });
  // 손가락 움직임마다 바로 그리지 않고 다음 화면 갱신 때 한 번만 그림 (두 손가락이면 움직임이 두 배로 와서 같은 장면을 두 번 그렸음)
  const gq = useRef(0);
  const drawSoon = () => { land.current.gestureT = performance.now(); if (gq.current) return; gq.current = requestAnimationFrame(() => { gq.current = 0; draw(); }); };
  const onDown = (e) => {
    if (e.target !== canvas.current) return; // 지도 위 버튼은 지도 누르기로 치지 않음
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.current.size === 2) { const [[ax, ay], [bx, by]] = [...pointers.current.values()]; drag.current = { pinch: Math.hypot(ax - bx, ay - by), k: view.current.k, moved: true }; return; }
    drag.current = { x: e.clientX, y: e.clientY, vx: view.current.x, vy: view.current.y, moved: false };
    clearTimeout(pressT.current);
    const sl = selRef.current, g0 = gameRef.current;
    if (sl?.type === 'unit' && g0.units.some((u) => u.id === sl.id && u.nation === pid)) {
      const d0 = drag.current, x0 = e.clientX, y0 = e.clientY;
      pressT.current = setTimeout(() => {
        if (drag.current !== d0 || d0.moved || pointers.current.size !== 1) return;
        d0.long = true; // 손을 떼도 보통 누르기로 치지 않음
        shiftRef.current = true;
        try { navigator.vibrate?.(30); } catch {}
        tap(x0, y0);
        shiftRef.current = false;
      }, 450);
    }
  };
  const onMove = (e) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    const d = drag.current;
    if (!d) return;
    if (d.pinch && pointers.current.size >= 2) {
      const [[ax, ay], [bx, by]] = [...pointers.current.values()];
      zoomAt((ax + bx) / 2, (ay + by) / 2, (d.k * Math.hypot(ax - bx, ay - by)) / d.pinch / view.current.k);
      return;
    }
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.moved = true; if (gtipR.current) setGtip(null);
    clearTimeout(pressT.current);
    view.current.x = d.vx - dx / view.current.k;
    view.current.y = d.vy - dy / view.current.k;
    drawSoon();
  };
  const onUp = (e) => {
    shiftRef.current = !!e.shiftKey; // PC: Shift+클릭은 경유지 추가
    pointers.current.delete(e.pointerId);
    const d = drag.current;
    drag.current = null;
    clearTimeout(pressT.current);
    if (d && !d.moved && !d.pinch && !d.long) tap(e.clientX, e.clientY);
    else if (d && !pointers.current.size) setTimeout(() => draw(), 240); // 손을 떼면 선명한 조각 그리기를 다시 시작
  };
  const zoomAt = (px, py, f) => {
    const v = view.current;
    const [wx, wy] = toWorld(px, py);
    const top = Math.max(38, Math.min(wrap.current.clientWidth, wrap.current.clientHeight) / 13) / grid.size; // 가장 크게: 폰에서 칸 여섯쯤이 가로로 (그보다 크게 해도 볼 것이 없음)
    const nk = Math.max(Math.min(0.5, top), grid.wrap ? wrap.current.clientHeight / grid.H : 0, Math.min(top, v.k * f));
    const r = wrap.current.getBoundingClientRect();
    v.k = nk; v.x = wx - (px - r.left) / nk; v.y = wy - (py - r.top) / nk;
    drawSoon();
  };
  const onWheel = (e) => zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.15 : 1 / 1.15);

  // 판이 끝나면 한 번: 점수·업적·명성을 셈해 상태에 담음 (다시 열어도 같은 결산)
  useEffect(() => { if (game.over && !playing && !game.result && !game.spectator && !game.tutGame) { const r = settle(game); setGame((g) => (g.over && !g.result ? { ...g, result: r } : g)); } }, [game, playing]); // eslint-disable-line react-hooks/exhaustive-deps
  // 난세 도전: 새 카드가 오면 고르기 창을 엶
  const [cardOpen, setCardOpen] = useState(true), [hudOpen, setHudOpen] = useState(false), [assaultOpen, setAssaultOpen] = useState(false); // hudOpen: 난세·결전 상태 줄을 눌러 연 창
  const [affairOpen, setAffairOpen] = useState(true); // 사건 창 (「지도 먼저 보기」로 접으면 할 일 목록에서 다시 엶)
  useEffect(() => { if (game.affair) setAffairOpen(true); }, [game.affair?.turn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (game.rogue?.offers.length) setCardOpen(true); }, [game.turn]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = (fn) => {
    const s = clone(game);
    const r = fn(s);
    if (r && r.ok === false) { sfx('no'); toast(r.msg); return r; }
    setGame(s);
    sfx(cueOf(game, s, pid, r?.msg));
    if (r?.msg) toast(r.msg);
    return r;
  };

  // 명령을 내린 뒤 알림글: 누가 · 어디로 · 며칠 뒤 · 이길 만한지. 경유지면 몇 번째이고 모두 며칠인지
  const orderText = (s, su, kind, id, more) => {
    const nm = (u) => gensOf(s, u.gens)[0]?.name || u.outlaw || '적', c = kind === 'castle' ? s.castles[id] : null, t = kind === 'unit' ? s.units.find((x) => x.id === id) : null, f = kind === 'fort' ? s.forts.find((x) => x.id === id) : null, si = kind === 'tile' && s.sites?.find((x) => x.tile === id && !x.by);
    const what = c ? `${c.name} ${c.owner === pid ? '입성' : '공격'}` : t ? `${nm(t)} 부대 공격` : f ? `${FORTS[f.kind].name} 부수기` : si ? (siteKnown(s, si) ? `기연 「${SITES[si.k].name}」` : '수상한 빛') : '이동', via = more ? su.queue?.length || 0 : 0;
    if (via) {
      let d = su.path.length ? pathDays(s, grid, su) : 0, at = su.path.length ? su.path[su.path.length - 1] : su.tile;
      for (const q of su.queue) { const to = q.kind === 'castle' ? s.castles[q.id]?.tile : q.kind === 'tile' ? q.id : q.kind === 'unit' ? s.units.find((x) => x.id === q.id)?.tile : s.forts?.find((x) => x.id === q.id)?.tile, p = to != null && findPath(s, grid, at, to, pid, su.navy); if (!p) { d = null; break; } d += pathDays(s, grid, { ...su, tile: at, mp: 0, path: p }, p); at = to; }
      return `${nm(su)} 부대 경유지 ${via}: ${what}${d ? ` · 모두 ${d}일 (싸움 빼고)` : ''}`;
    }
    const d = pathDays(s, grid, su), od = (c && c.owner !== pid) || t ? oddsFor(s, grid, su, kind, id) : null;
    return `${nm(su)} 부대 → ${what}${d ? ` · ${d}일 뒤${od ? '' : ' 도착'}` : od ? ' · 바로 옆' : ''}${od ? ` · ${GRADES[od.g].t}${od.need && (od.g === 'no' || od.g === 'hard') ? ` (${fmtTroops(od.need)}이면 유리)` : ''}` : ''}`;
  };
  // 독립: 종주국과 우리 힘을 견주어 보여 주고 물어봄
  const askIndep = () => {
    const L = lordOf(game, pid), n = game.nations[L], N = (id) => game.castles.filter((c) => c.owner === id && c.kind !== 'pass').length, rate = game.pacts.find((x) => x.type === 'vassal' && x.b === pid)?.rate || 0.15;
    return uiConfirm(fixJosa(`${n.name}에게서 독립할까요?
우리: 성 ${N(pid)}곳 · 병력 ${fmtTroops(powerOf(game, pid))}
${n.name}: 성 ${N(L)}곳 · 병력 ${fmtTroops(powerOf(game, L))}
조공(금 수입의 ${Math.round(rate * 100)}%)이 끝나고 서로 칠 수 있게 됩니다. 대신 ${n.name}이(가) 18순 동안 우리를 먼저 노립니다.`), { ok: '독립 선언', cancel: '그만두기' });
  };
  // 약조 청하기: 드는 금과 될 확률을 보여 주고 물어봄 (예전엔 누르자마자 금이 나갔음)
  const askPact = async (n, type, renew) => {
    const cost = pactCost(game, pid, n.id, type, renew), ch = Math.round((renew ? renewChance(game, pid, n.id) : acceptChance(game, pid, n.id, type)) * 100);
    const what = { truce: '반년 동안 서로 치지 않습니다.', ally: '1년 동안 서로 치지 않고 시야를 나눕니다.', guard: '1년 동안 한쪽 성이 공격받으면 함께 싸웁니다. 우리도 6순 안에 도와야 합니다.' }[type];
    if (await uiConfirm(fixJosa(`${n.name}에 ${PACT[type]}${renew ? ' 연장' : ''}을(를) 청할까요?
${what}
받아들이면 예물로 금 ${fmtGold(cost)}을 냅니다 (지금 ${fmtGold(me.gold)}) · 성공률 ${ch}%`), { ok: '사신 보내기', cancel: '그만두기' })) act((s) => (renew ? renewPact(s, pid, n.id) : propose(s, pid, n.id, type)));
  };

  // 누른 곳에 있는 것: 화면에 그려진 자리 그대로 찾음 (draw가 적어 둔 land.current.hits). 얼굴 → 성 그림·이름판·꼬리표 → 깃발·이름표 → 그 둘레 순
  // (예전엔 칸 가운데에서 잰 거리로만 찾아, 성 그림이나 이름을 누르면 옆 칸으로 「이동」이 되곤 했음)
  const pick = (wx, wy) => {
    const k = view.current?.k || 1, H = land.current.hits || { u: [], c: [], t: [] }, q = 1 / k, t = pixelToCell(grid.size, grid.cols, grid.rows, wx, wy), byId = new Map(game.units.map((u) => [u.id, u]));
    const at = grid.wrap ? [wx, wx + grid.period, wx - grid.period] : [wx], U = (id) => { const u = byId.get(id); return u && !(u.transfer && u.nation === pid) ? u : null; }; // 장수 옮기는 중인 내 부대는 누를 수 없음 (그 아래 땅·성이 눌림)
    let face = null, fd = 1e9, near = null, nd = 1e9;
    for (const [id, x, y, r, y0, y1, fl, hw] of H.u) for (const X of at) {
      const u = U(id); if (!u) continue; const d = Math.hypot(X - x, wy - y);
      if (r && d <= Math.max(r * 1.08, 11 * q) && d / r < fd) { fd = d / r; face = u; }
      const on = hw ? Math.abs(X - x) <= hw + 2 * q && wy >= y0 && wy <= y1 : fl && X > x - fl * 0.5 && X < x + fl * 1.7 && wy > y0 && wy < y;
      const e = on ? 0 : r ? d - (u.tile === t ? 6 * q : 0) : 1e9; if ((on || d <= Math.max(r * 1.45, 17 * q) || (r && u.tile === t)) && e < nd) { nd = e; near = u; }
    }
    if (face) return { type: 'unit', o: face };
    const inC = (c) => { const [x, y] = grid.center(c.tile), S = H.S?.(c) || grid.size * 5; return at.some((X) => Math.abs(X - x) <= S * 0.34 && wy >= y - S * 0.54 && wy <= y + S * 0.17); };
    for (const [id, x0, y0, x1, y1] of H.c) if (at.some((X) => X >= x0 - 2 * q && X <= x1 + 2 * q) && wy >= y0 - 2 * q && wy <= y1 + 2 * q) return { type: 'castle', o: game.castles[id] };
    for (const [kind, id, x0, y0, x1, y1] of H.t) if (at.some((X) => X >= x0 && X <= x1) && wy >= y0 && wy <= y1) { const o = kind === 'castle' ? game.castles[id] : U(id); if (o) return { type: kind, o }; }
    const fv = fogOn(game) ? sightOf(game, grid) : null, kn = (o, t2) => !fv || o === pid || fv[t2] || game.seen?.[t2]; // 안개 속은 눌러도 잡히지 않게
    let bc = null, dc = 1e9; for (const c of game.castles) { if (!kn(c.owner, c.tile) || !(c.tile === t || inC(c))) continue; const [x, y] = grid.center(c.tile), d = Math.min(...at.map((X) => Math.hypot(X - x, wy - y))); if (d < dc) { dc = d; bc = c; } }
    let bs = null, ds = Math.max(Math.min(grid.size, 25 * q) * 1.6, 20 * q); for (const x of game.sites || []) { const [cx, y] = grid.center(x.tile), d = Math.min(...at.map((X) => Math.hypot(X - cx, wy - y + grid.size * 0.4))); if (d < ds || x.tile === t) { ds = d; bs = x; } }
    if (near && nd === 0 && bc?.tile !== t) return { type: 'unit', o: near };
    if (bs && bc && !near && bc.tile !== t && (bs.tile === t || ds < dc)) return { type: 'site', o: bs }; // 성 곁의 기연: 손가락에 더 가까운 쪽
    if (bc) return { type: 'castle', o: bc };
    if (near) return { type: 'unit', o: near };
    let bf = null, df = Math.max(Math.min(grid.size, 25 * q) * 1.3, 15 * q);
    for (const f of game.forts || []) { if (!kn(f.owner, f.tile) || (!game.spectator && !fortSeen(game, f, pid))) continue; const [x, y] = grid.center(f.tile), d = Math.min(...at.map((X) => Math.hypot(X - x, wy - y + grid.size * 0.4))); if (d < df || f.tile === t) { df = d; bf = f; } }
    if (bf) return { type: 'fort', o: bf };
    if (bs) return { type: 'site', o: bs };
    // 작게 볼 때: 손가락이 성에서 조금 벗어나도 (16점 안)
    for (const c of game.castles) { if (!kn(c.owner, c.tile)) continue; const [x, y] = grid.center(c.tile), d = Math.min(...at.map((X) => Math.hypot(X - x, wy - y))); if (d < Math.max(16 * q, grid.size * 0.95) && d < dc) { dc = d; bc = c; } }
    return bc ? { type: 'castle', o: bc } : null;
  };

  const pickRef = useRef(pick); pickRef.current = pick;
  const tap = async (px, py) => {
    if (playing) return;
    const [wx, wy] = toWorld(px, py);
    let t = pixelToCell(grid.size, grid.cols, grid.rows, wx, wy);
    if (founding) {
      const why = foundCheck(game, grid, t, pid);
      if (why) return toast(why);
      act((s) => foundCity(s, grid, t, pid)); // 이름은 가까운 성 이름으로 자동 (샌드박스에서는 이름 입력 창이 막힘)
      setFounding(false);
      return;
    }
    const hit = pick(wx, wy);
    // 성 주변 시설 자리
    if (placeFort) {
      const why = castleFortCheck(game, grid, game.castles[placeFort.cid], t, placeFort.kind);
      if (why) return toast(why);
      const pf = placeFort;
      setPlaceFort(null);
      act((s) => { const r = startFort(s, grid, null, pf.kind, t, pid); r.msg = `${FORTS[pf.kind].icon} ${FORTS[pf.kind].name}: ${s.castles[pf.cid].name} 수비대가 짓습니다 (${FORTS[pf.kind].days}일)`; return r; });
      return;
    }
    // 병력 수송: 내 성을 누르면 그리로
    if (sendFrom !== null) {
      const to = hit?.type === 'castle' ? hit.o : null;
      if (!to || to.owner !== pid || to.id === sendFrom) return toast('받을 곳은 내 다른 성이어야 합니다. 취소하려면 ✕');
      const from = sendFrom;
      setSendFrom(null);
      act((s) => sendTroops(s, grid, from, to.id, sendAmt));
      return;
    }
    // 장수 보내기: 내 성을 누르면 그리로 행군
    if (sendGen) {
      const to = hit?.type === 'castle' ? hit.o : null;
      if (!to || to.owner !== pid) return toast('보낼 곳은 내 성이어야 합니다. 취소하려면 ✕');
      const gid = sendGen;
      setSendGen(null);
      act((s) => { const g = s.generals[gid]; if (!g || g.castle === null || g.castle === undefined) return { ok: false, msg: '보낼 수 없는 장수입니다.' }; return summonGeneral(s, grid, gid, to.id, Math.min(callAmt, s.castles[g.castle].troops - 500)); });
      return;
    }
    const u = hit?.type === 'unit' ? hit.o : null;
    const c = hit?.type === 'castle' ? hit.o : null;
    const fo = hit?.type === 'fort' ? hit.o : null, si = hit?.type === 'site' ? hit.o : null; if (si) t = si.tile; // 기연 그림은 칸보다 커서, 그림을 누르면 그 칸으로
    // 내 부대를 고른 상태에서 적 시설을 누르면 부수러 감
    if (selUnit && selUnit.nation === pid && fo && fo.owner !== pid) {
      if (!enemy(game, pid, fo.owner)) return toast('약조를 맺은 나라의 시설입니다.');
      act((s) => { const su = s.units.find((x) => x.id === selUnit.id); const more = chain || shiftRef.current, r = more ? queueOrder(s, grid, su, 'fort', fo.id) : orderNew(s, grid, su, 'fort', fo.id); if (r.ok) r.msg = orderText(s, su, 'fort', fo.id, more); return r; });
      return;
    }
    // 내 부대를 고른 상태: 누른 곳으로 명령
    if (selUnit && selUnit.nation === pid && !(u && u.nation === pid)) {
      const kind = u ? 'unit' : c ? 'castle' : 'tile';
      // 얕은 바다(뭍 가까이)는 누구나, 깊은 바다는 항구에서 나온 수군만 갈 수 있음
      if (kind === 'tile' && (t < 0 || !(grid.passable(t) || grid.water[t] || (selUnit.navy && grid.sea[t])))) return toast(grid.sea?.[t] ? '깊은 바다는 항구에서 나온 수군만 갈 수 있습니다.' : '갈 수 없는 곳입니다 (외지·험산).');
      const id = u ? u.id : c ? c.id : t;
      const other = u ? u.nation : c && c.owner !== pid ? c.owner : null;
      if (other !== null && other !== undefined && !enemy(game, pid, other)) {
        const p = pactOf(game, pid, other), lift = p.edict && edictAsk.current === other;
        if (p.edict && !lift) { edictAsk.current = other; return toast(`📜 조서로 정전 중이에요 (${p.until - game.turn}순). 한 번 더 누르면 ${game.nations[other].name}만 조서를 거두고 칩니다`); }
        if (p.type !== 'vassal' && !lift) return toast(`${game.nations[other].name}과(와)는 ${PACT[p.type]} 중이라 칠 수 없습니다 (${p.until - game.turn}순 남음)`);
        if (p.type === 'vassal' && p.a === pid) return toast(`${game.nations[other].name}은(는) 우리 속국이라 칠 수 없습니다.`);
        if (lift) { edictAsk.current = null; act((s) => { const su = s.units.find((x) => x.id === selUnit.id), q = orderNew(s, grid, su, kind, id); return q.ok ? { ok: true, msg: orderText(s, su, kind, id) } : q; }); return; }
        if (await askIndep()) act((s) => { const r = declareIndependence(s, pid); if (!r.ok) return r; const su = s.units.find((x) => x.id === selUnit.id), q = orderNew(s, grid, su, kind, id); return { ok: true, msg: `독립 선언! ${q.ok ? orderText(s, su, kind, id) : ''}` }; });
        return;
      }
      // 이미 명령을 받은 부대를 고른 채 내 성을 누르면 성을 보여 줌 (그 부대를 이리로 돌리는 단추는 성 창 맨 위에) — 예전엔 볼 때마다 「돌릴까요?」를 물었음
      const cur = selUnit.order, more = chain || shiftRef.current;
      if (c && c.owner === pid && !more && ((cur && !(cur.kind === 'castle' && cur.id === c.id)) || selUnit.scout)) { sfx('city'); setSel({ type: 'castle', id: c.id }); setTurnU({ u: selUnit.id, c: c.id }); setSortieOpen(false); setSheet(true); return; }
      act((s) => {
        const su = s.units.find((x) => x.id === selUnit.id);
        if (!su) return { ok: false, msg: '부대가 없습니다.' };
        // 「이어서 명령」을 켜면 지금 명령 뒤에 경유지로 붙음
        const r = more ? queueOrder(s, grid, su, kind, id) : orderNew(s, grid, su, kind, id);
        if (r.ok) r.msg = orderText(s, su, kind, id, more);
        return r;
      });
      return;
    }
    if (u) { sfx('select'); setSel({ type: 'unit', id: u.id }); setSortieOpen(false); setSheet(u.nation !== pid); return; }
    if (c) { sfx('city'); setSel({ type: 'castle', id: c.id }); setSortieOpen(false); setSheet(true); return; }
    if (fo) { sfx('select'); setSel({ type: 'fort', id: fo.id }); setSheet(true); return; }
    if (si) { sfx('select'); setSel({ type: 'site', id: si.k }); setSortieOpen(false); setSheet(true); return; }
    uiSfx('tick');
    // 아무것도 없는 땅: 그 칸의 지형·날씨·이동·방어를 작은 쪽지로
    if (!sel && !sheet && t >= 0 && gtip?.t !== t && (!fogOn(game) || game.seen?.[t])) { const r = wrap.current.getBoundingClientRect(); setGtip({ t, x: px - r.left, y: py - r.top }); clearTimeout(gtipT.current); gtipT.current = setTimeout(() => setGtip(null), 5000); } else setGtip(null);
    setSel(null);
    setSheet(false);
  };
  const [gtip, setGtip] = useState(null), gtipT = useRef(0), gtipR = useRef(null); gtipR.current = gtip; useEffect(() => () => clearTimeout(gtipT.current), []);
  const tipBox = () => {
    const { t, x, y } = gtip, T0 = grid.terrain[t], sea = !!grid.sea[t], w = Math.min(230, window.innerWidth - 24), pass = grid.passable(t), kind = weatherAt(game, grid, t), D = game.castles[game.district?.[t]], own = game.owner[t], c = sea ? null : moveCost(grid, -1, t, game), df = DEF14[T0] || 1;
    const words = [WEATHER[kind][1], ...groundWords(game, grid, t).filter((q) => q !== '강')], name = sea ? (grid.water[t] ? '얕은 바다' : '깊은 바다') : (TERRAIN_NAME[T0] || '험한 산') + (grid.river[t] ? '·강' : '');
    return <div className="tile-tip" style={{ width: w, left: Math.max(8, Math.min((wrap.current?.clientWidth || 390) - w - 8, x - w / 2)), top: Math.max(66, y - 92) }} onClick={() => setGtip(null)}><b>{name} <small>{own >= 0 && game.nations[own] ? game.nations[own].name : sea ? '' : '주인 없음'}{D && !sea ? ` · ${D.name} 땅` : ''}</small></b><span>{WEATHER[kind][0]} {words.join(' · ')}</span>{pass && !sea ? <span className="muted">이동 {c.toFixed(1)}배 걸림 · 방어 {df > 1.001 ? `+${Math.round((df - 1) * 100)}%` : '보정 없음'}</span> : <span className="muted">{sea ? '물 위에선 수군 없이 약해요' : '지나갈 수 없어요'}</span>}</div>;
  };

  // ── 진행: 하루씩(기본) 또는 순(10일) 끝까지. 순의 첫날에 컴퓨터가 명령을 내리고, 순이 끝나면 정산 ──
  // 하루 계산(화면과 상관없는 부분): 컴퓨터 판단 → 하루 진행. s를 그 자리에서 바꿈.
  // 나라 하나씩 잘게 나눠 하고 그 사이 화면에 쉴 틈을 줌 (계산하는 동안에도 지도를 끌 수 있고, 「○○ 생각 중」을 보여 줌). 부르는 순서·내용은 예전과 같아 결과도 같음
  const yieldNow = () => new Promise((res) => { const ch = new MessageChannel(); ch.port1.onmessage = () => res(); ch.port2.postMessage(0); });
  const stepComputeAsync = async (s, first, onStep, alive = () => true) => {
    const jobs = [];
    const ai = (nid, scope, daily) => jobs.push([nid, () => aiTurn14(s, grid, nid, scope, daily)]);
    if (first && s.day === 0) {
      for (const n of s.nations) if (n.alive && !n.outlaw && n.id !== pid) ai(n.id, null, false);
      if (s.spectator && s.nations[pid].alive) ai(pid, null, false);
      else for (const c of s.corps || []) ai(pid, { cities: new Set(c.cities.filter((id) => s.castles[id]?.owner === pid)), all: new Set(c.cities), corps: c.id }, false);
    }
    let t0 = performance.now(), k = 0;
    const run = async (list) => { for (const [nid, f] of list) { if (!alive()) return false; f(); k++; if (performance.now() - t0 > 10) { onStep?.(nid, k, total); await yieldNow(); t0 = performance.now(); } } return true; };
    let total = jobs.length;
    if (!(await run(jobs))) return null;
    const prevTiles = new Map(s.units.map((u) => [u.id, u.tile]));
    // 하루마다 컴퓨터도 군사 판단 (내정·외교는 순 첫날에만)
    const daily = [];
    if (s.day > 0) {
      for (const n of s.nations) if (n.alive && !n.outlaw && n.id !== pid) daily.push([n.id, () => aiTurn14(s, grid, n.id, null, true)]);
      if (s.spectator && s.nations[pid].alive) daily.push([pid, () => aiTurn14(s, grid, pid, null, true)]);
      else for (const c of s.corps || []) daily.push([pid, () => aiTurn14(s, grid, pid, { cities: new Set(c.cities.filter((id) => s.castles[id]?.owner === pid)), all: new Set(c.cities), corps: c.id }, true)]);
    }
    total += daily.length;
    if (!(await run(daily))) return null;
    const movingBefore = new Set(s.units.filter((u) => u.nation === pid && u.path.length).map((u) => u.id));
    const ownBefore = s.castles.map((c) => c.owner);
    const myBefore = s.units.filter((u) => u.nation === pid).map((u) => ({ id: u.id, tile: u.tile, name: gensOf(s, u.gens)[0]?.name, troops: u.troops }));
    const aimBefore = new Set(s.units.filter((u) => enemy(s, pid, u.nation) && u.order?.kind === 'castle' && s.castles[u.order.id]?.owner === pid).map((u) => `${u.id}:${u.order.id}`));
    const logN0 = s.logN || 0;
    if (performance.now() - t0 > 6) { await yieldNow(); if (!alive()) return null; }
    stepDay(s, grid);
    return { prevTiles, movingBefore, ownBefore, myBefore, aimBefore, logN0 };
  };
  // 생각 중 표시: 어느 나라가 다음 수를 생각하는지 (얼굴·이름), 0.15초 넘게 걸릴 때만 띄움
  const [thinking, setThinking] = useState(null);
  const thinkShow = useRef(0);
  const thinkT0 = useRef(0);
  // 군주 얼굴이 차례로 넘어가며 로딩 대신 보임 — 얼굴이 너무 빨리 바뀌지 않게 0.35초에 한 번
  const thinkHist = useRef([]);
  const thinkingRef = useRef(null); thinkingRef.current = thinking;
  useEffect(() => { if (!thinking) thinkHist.current = []; }, [thinking]);
  const onThink = (nid, k, n) => { const now = performance.now(); if (now - thinkT0.current < 150 || now - thinkShow.current < 350) return; thinkShow.current = now; const h = thinkHist.current; if (h[h.length - 1] !== nid) { h.push(nid); if (h.length > 4) h.shift(); } setThinking({ nid, k, n }); };
  // 미리 계산: 하루가 끝나고 가만히 있으면 다음 하루를 뒤에서 (잘게 나눠) 계산해 둠.
  // 「하루 진행」을 누를 때 그 사이 아무 명령도 없었으면(게임 상태가 그대로면) 그 결과를 씀 — 덜 끝났으면 이어서 끝냄. 명령을 내리면 게임 상태가 새로 바뀌므로 버리고 다시 계산
  const spec = useRef(null);
  const pendingNext = useRef(false), skipWait = useRef(null);
  const startSpec = (base) => {
    const s = clone(base), job = { base, s, D: null, startN: base.logN || 0, report: null };
    spec.current = job; // 먼저 지금 일로 등록 (계산 첫 조각이 바로 돌면서 '아직 지금 일인가'를 확인하므로)
    job.promise = stepComputeAsync(s, true, (nid, k, n) => job.report?.(nid, k, n), () => spec.current === job).then((D) => { job.D = D; return D; });
    return job;
  };
  useEffect(() => {
    if (playing || game.over || game.inbox?.length) return;
    if (pendingNext.current) { pendingNext.current = false; setTimeout(() => runTurnRef.current?.(false), 0); return; }
    if (spec.current?.base === game) return;
    spec.current = null;
    const id = setTimeout(() => { if (!spec.current) startSpec(game); }, 150);
    return () => clearTimeout(id);
  }, [game, playing]);
  const runTurnRef = useRef(null);
  const turnStart = useRef(null);
  useEffect(() => { if (game.day === 0 && turnStart.current?.turn !== game.turn) turnStart.current = tally(game, pid); }, [game]);
  // mode: false = 하루, 숫자 n = n일(순이 끝나면 정산하고 다음 순으로 이어 감), true = 이번 순 끝까지
  const multiRef = useRef(false), edictAsk = useRef(null); // edictAsk: 조서로 정전 중인 나라를 한 번 누름
  const runTurn = (mode = false) => {
    if (game.over) return;
    // 진행 중에 또 누르면: 지금 날의 남은 움직임을 건너뜀 (하루 진행이면 바로 다음 날로)
    if (playing) { if (mode !== true && skipWait.current && !duel) { if (!multiRef.current) pendingNext.current = true; skipWait.current(); } return; }
    const toEnd = mode === true || mode > 1;
    let left = mode === true ? Infinity : Math.max(1, Math.min(DAYS, +mode || 1));
    const spd = game.opts?.showArmy === false ? 0 : speed; // 게임 옵션 「이동 애니메이션」을 끄면 부대가 바로 옮겨 감
    multiRef.current = toEnd;
    if (game.inbox?.length) { setPeek(false); return; } // 사신에게 먼저 답해야 진행
    thinkT0.current = performance.now();
    const job = spec.current && spec.current.base === game ? spec.current : startSpec(game);
    let s = job.s;
    const startN = game.logN || 0;
    setPlaying(true);
    setReportOpen(false); setChain(false); setTurnU(null); // 「이어서」는 명령을 내리는 동안만 (예전엔 순을 넘긴 뒤에도 켜져 있었음)
    const finish = (snap) => {
      // 순이 끝남: 정산 후 이번 순 소식
      snap.fx = [];
      const t0 = turnStart.current?.turn === snap.turn ? turnStart.current : null;
      const pre = tally(snap, pid);
      const rows = battleRows(snap, pid, snap.turn);
      const mineG = () => Object.values(snap.generals).filter((g) => g.nation === pid && g.status === 'active'), g0 = new Set(mineG().map((g) => g.id));
      const n0 = snap.logN || 0; endTurn14(snap, grid);
      const joined = snap.spectator ? [] : mineG().filter((g) => !g0.has(g.id));
      const post = tally(snap, pid);
      turnStart.current = post;
      sfx('gong');
      const news = snap.log.filter((l) => (l.n || 0) > startN && l.nations?.includes(pid) && ['capture', 'battle', 'diplo', 'bad'].includes(l.kind) && !/^(🔥|🧠|🌙)/u.test(l.text) && !(l.kind === 'battle' && /^\S+ [^「]*의 「.+?」!/u.test(l.text))).map((l) => l.text);
      for (const c of snap.castles.filter((x) => x.owner === pid)) {
        const foes = snap.units.filter((u) => enemy(snap, pid, u.nation) && (!fogOn(snap) || sightOf(snap, grid)[u.tile]) && ((u.order?.kind === 'castle' && u.order.id === c.id) || grid.dist(u.tile, c.tile) <= 3));
        if (foes.length) { const q = peril(snap, c, foes); news.push(`⚠️ ${sidesOf(snap, foes)} ${foes.length > 1 ? `${foes.length}부대 ` : ''}${fmtTroops(q.tot)}이(가) ${c.name}(수비 ${fmtTroops(c.troops)})을(를) 노립니다${q.hold ? ` · 약 ${q.hold}일 버팀` : ''}`); }
      }
      const start = t0 || pre;
      const had = new Set(start.owned), now = new Set(post.owned);
      const sum = snap.spectator ? null : {
        turn: pre.turn, full: !!t0,
        gold: [start.gold, pre.gold, post.gold], food: [start.food, pre.food, post.food], troops: [start.troops, pre.troops, post.troops], field: post.field,
        gained: start.owned.length ? post.owned.filter((id) => !had.has(id)).map((id) => snap.castles[id].name) : [],
        lost: start.owned.filter((id) => !now.has(id)).map((id) => snap.castles[id].name),
        cities: post.owned.length,
        rows,
      };
      setReport(news.length || sum ? { news: news.slice(0, 8).map(fixJosa), sum } : null);
      // 순 결과 창은 저절로 띄우지 않고 소식 카드 한 장으로 알림 (📊 보기로 펼침) — 매 순 창을 닫는 게 번거로웠음
      if (sum) {
        // 들어온 금(정산)과 명령에 쓴 금을 갈라 적음 (예전엔 둘을 합쳐 「금 −2.6만」으로 적어, 징병한 순마다 적자처럼 보였음)
        const dg = sum.gold[2] - sum.gold[1], used = sum.full ? sum.gold[0] - sum.gold[1] : 0, ch = [sum.gained.length ? `+${sum.gained.length}성` : '', sum.lost.length ? `−${sum.lost.length}성` : ''].filter(Boolean).join(' ');
        const who = joined.slice().sort((a, b) => b.war + b.lead + b.intel + b.pol - a.war - a.lead - a.intel - a.pol), top = who[0], best = top && [['무', top.war], ['통', top.lead], ['지', top.intel], ['정', top.pol]].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => k + v).join('·');
        pushNews([{ icon: '📊', text: `${sum.turn}순 결과 · 들어온 금 ${dg >= 0 ? '+' : '−'}${fmtGold(Math.abs(dg))}${used >= 1000 ? ` (쓴\u00a0금\u00a0${fmtGold(used)})` : ''} · 성\u00a0${sum.cities}곳${ch ? ` (${ch})` : ''}`, tone: sum.lost.length > sum.gained.length ? 'bad' : sum.gained.length ? 'good' : '', report: true },
          ...(top ? [{ icon: '🤝', tone: 'good', text: who.length > 1 ? `새 장수 ${who.length}명이 왔습니다 — ${who.slice(0, 3).map((g) => g.name).join('·')}${who.length > 3 ? ' …' : ''}` : `${top.name}(${best})이(가) 우리 장수가 되었습니다${snap.castles[top.castle] ? ` — ${snap.castles[top.castle].name}` : ''}`, tile: snap.castles[top.castle]?.tile }] : []),
          // 곧 끝나는 약조 (예전엔 창이 떠서 하던 일을 막았음)
          ...(snap.pacts || []).filter((x) => x.type !== 'vassal' && (x.a === pid || x.b === pid) && x.until === snap.turn + 3).map((x) => ({ icon: '🕊️', tone: 'warn', text: `${snap.nations[x.a === pid ? x.b : x.a].name}과(와) 맺은 ${PACT[x.type]}이(가) 3순 뒤 끝납니다 — 할 일에서 이어 갈 수 있어요` })),
          // 알아서 익힌 특성 (한 장으로 묶음)
          ...((L) => (L.length ? [{ icon: '✨', tone: 'good', text: `${L.slice(0, 3).map(([, g, , x]) => `${g} 「${x}」`).join(' · ')}${L.length > 3 ? ` 외 ${L.length - 3}명` : ''} 익힘` }] : []))(snap.log.filter((l) => (l.n || 0) > n0 && l.nations?.includes(pid)).map((l) => l.text.match(/^✨ (.+?)[이가] (「.+?」 대신 )?「(.+?)」[을를] 익혔/)).filter(Boolean))]);
      }
      return snap;
    };
    const done = (snap) => {
      skipWait.current = null;
      setGame(snap);
      setPlaying(false);
      // 여러 날을 넘긴 뒤에는 할 일이 있는 부대의 선택을 풂 (골라진 채라 내 성이나 땅을 살펴보려다 부대를 돌리곤 했음). 하루씩 볼 때는 그대로
      setSel((v) => { if (v?.type !== 'unit') return v; const u = snap.units.find((x) => x.id === v.id); return !u || (toEnd && u.nation === pid && (u.path.length || u.queue?.length || u.order || u.scout)) ? null : v; });
    };
    const tick = (D) => {
      setThinking(null);
      const { prevTiles, movingBefore, ownBefore } = D, old = gameRef.current; // old: 어제 모습 (오늘 사라진 부대를 그릴 때)
      if (!s.spectator) pushNews(dayNews(s, D));
      // 순 끝까지 넘기는 중에 내 부대가 도착해 할 일이 없어지면 그날 멈춤 (모르고 며칠을 흘려보내지 않게)
      const idleNow = s.spectator ? [] : s.units.filter((u) => u.nation === pid && !u.corps && !u.march && movingBefore.has(u.id) && !u.path.length && !u.queue?.length);
      // 내 부대·성이 낀 일이 있었나
      const fogS = fogOn(s) ? sightOf(s, grid) : null, seen = (t) => (!fogS || !!fogS[t]) && inView(t), fxs = s.fx || [];
      const gained = s.castles.find((c, i) => c.owner === pid && ownBefore[i] !== pid), lost = s.castles.find((c, i) => ownBefore[i] === pid && c.owner !== pid);
      let live = s.spectator || (s.duels || []).some((x) => x.an === pid || x.bn === pid), wary = false; // live 내 싸움 · wary 적이 근처를 지나감
      {
        const mineT = new Set([...s.units.filter((u) => u.nation === pid).flatMap((u) => [u.tile, ...(u.order?.kind === 'castle' && s.castles[u.order.id] && grid.dist(u.tile, s.castles[u.order.id].tile) <= 1 ? [s.castles[u.order.id].tile] : [])]), ...s.castles.filter((c) => c.owner === pid).map((c) => c.tile)]); // 내 부대가 치고 있는 성도 내 싸움
        const near = (e) => (e.type === 'rout' || e.type === 'flee' ? e.nation === pid : mineT.has(e.tile) || mineT.has(e.a) || mineT.has(e.b) || mineT.has(e.to));
        // 분위기: 내 싸움이 벌어졌거나 내 부대가 적과 3칸 안이면 전투, 적 부대가 내 성 6칸 안에 오면 긴장, 그 밖엔 평상시
        const hot = fxs.some((e) => e.type !== 'capture' && e.type !== 'boss' && near(e));
        const fighting = hot || s.units.some((u) => u.nation === pid && s.units.some((v) => enemy(s, pid, v.nation) && (!fogS || fogS[v.tile]) && grid.dist(u.tile, v.tile) <= 3));
        const tense = !fighting && s.castles.some((c) => c.owner === pid && s.units.some((v) => enemy(s, pid, v.nation) && (!fogS || fogS[v.tile]) && grid.dist(c.tile, v.tile) <= 6));
        live = live || fighting || !!gained || !!lost || fxs.some(near); wary = tense;
        const cap = s.castles.find((c) => c.owner === pid && c.capital), dire = fighting && (!!s.rogue?.cur || s.final?.stage === 'war' || (cap && s.units.some((v) => enemy(s, pid, v.nation) && v.order?.kind === 'castle' && v.order.id === cap.id && grid.dist(cap.tile, v.tile) <= 2))); // 고비를 치르는 중이거나 도읍이 공격받음
        setMood(dire ? 'crisis' : fighting ? 'battle' : tense ? 'tension' : 'calm');
        if (fighting) heat(3.2);
      }
      // 싸움을 화면에 옮김: 들이받는 때에 맞춰 불꽃·숫자·소리·진동이 나옴. 더 붙들 시간(ms)을 돌려줌
      const strike = (t0, dur) => {
        const B = stage(s, D, { grid, pid, old, t0, dur, at: screenAt, seen, spectator: s.spectator, still: spd === 0 });
        const panOf = (t) => { const q = t == null ? null : screenAt(t)(); return q ? Math.max(-0.8, Math.min(0.8, (q[0] / window.innerWidth) * 1.8 - 0.9)) : 0; }; // 화면 왼쪽 싸움은 왼쪽에서 들림
        capturesFx(s, ownBefore, pid, screenAt, { big: !s.spectator && game.opts?.showBattles !== false && !s.over?.boss, seen, hadAlive: aliveRef.current, when: B.capAt });
        aliveRef.current = s.nations.map((n) => n.alive);
        const boss = fxs.find((e) => e.type === 'boss'); if (boss) { bossFx(boss.text, boss.sub, inView(boss.tile) ? screenAt(boss.tile) : null); sfx('boss'); buzz(BUZZ.gain); }
        for (const e of fxs.filter((e) => e.type === 'item').slice(0, 2)) { itemFx(e.text, fixJosa(e.sub)); sfx('shine', { wait: 0.35 }); }
        const st = fxs.filter((e) => e.type === 'site'); if (st.length) { for (const e of st.slice(0, 3)) { siteFx(inView(e.tile) ? screenAt(e.tile) : null, e.got); pulses.current.push({ tile: e.tile, t0: performance.now(), col: '#ffd05a' }); } sfx('shine', { g: st.some((e) => e.got) ? 1 : 0.6 }); if (!st.some((e) => e.got)) toast(`✨ 기연 「${st.map((e) => e.text).join('」 「')}」이(가) 보입니다`); }
        const big = lost || gained, tB = big ? B.capAt(big.tile) : 0; if (big) { sfx(lost ? 'lose' : 'capture', { pan: panOf(big.tile), wait: tB / 1000 }); setTimeout(() => buzz(lost ? BUZZ.lose : BUZZ.gain), tB); }
        // 소리: 내 싸움은 또렷하게, 보이는 남의 싸움은 멀리서 나는 것처럼 작게. 진동은 하루에 가장 센 것 셋까지
        const mine = B.cues.filter((c) => c.mine), list = (mine.length ? mine : B.cues).slice().sort((x, y) => y.b - x.b || y.g - x.g).slice(0, 5).sort((x, y) => x.t - y.t);
        for (const c of list) sfx(c.k, { pan: panOf(c.tile), g: c.g, wait: c.t / 1000 }); if (mine.some((c) => c.war) && s.day % 2) sfx('crowd', { pan: panOf(mine[0].tile), g: 0.5, wait: mine[0].t / 1000 + 0.05 });
        if (!big) for (const c of mine.filter((c) => c.b).sort((x, y) => y.b - x.b).filter((c, i, l) => !l.slice(0, i).some((q) => Math.abs(q.t - c.t) < 110)).slice(0, 3)) setTimeout(() => buzz([0, BUZZ.tick, BUZZ.hit, BUZZ.crit][c.b]), c.t);
        if (!B.cues.length && s.units.some((u) => u.nation === pid && movingBefore.has(u.id) && inView(u.tile))) sfx('walk', { pan: panOf(s.units.find((u) => u.nation === pid && movingBefore.has(u.id) && inView(u.tile)).tile) });
        return B.extra;
      };
      // 내 장수가 낀 일기토는 장면으로 보여 주고 잠시 멈춤, 고유 전법은 컷인
      const dl0 = (s.duels || []).find((x) => x.an === pid || x.bn === pid), dl = dl0 && { ...dl0, quick: duelTurn.current === s.turn };
      const ui = (s.fx || []).find((e) => e.type === 'tactic' && e.unique && (e.nation === pid || s.units.some((u) => u.nation === pid && u.tile === e.to)));
      const scenes = game.opts?.showBattles !== false; // 게임 옵션 「일기토·전법 장면」
      if (ui && scenes) { setCutin(ui); sfx('cutin'); holdSfx(1.5); setTimeout(() => setCutin(null), 1500); }
      if (dl && scenes) { setDuel(dl); duelTurn.current = s.turn; }
      // 일기토 장면을 누르면 바로 다음으로 (기다리던 타이머를 당겨 실행), 하루씩 진행 중 다시 누르면 남은 움직임 건너뜀
      const later = (fn, ms, duel) => { let fired = false; const run = () => { if (fired) return; fired = true; skipDuel.current = null; skipWait.current = null; fn(); }; let id = setTimeout(run, ms); if (duel) skipDuel.current = (rest) => { clearTimeout(id); if (rest) id = setTimeout(run, rest); else run(); }; skipWait.current = () => { clearTimeout(id); run(); }; };
      const snap = clone(s);
      // 여러 날을 넘길 때의 빠르기: 내 싸움이 있으면 그대로, 행군하거나 적이 근처를 지나면 조금 빠르게, 아무 일 없는 날은 휙 넘김
      const pace = !toEnd || !spd || live ? spd : wary ? spd * 0.6 : movingBefore.size && s.units.some((u) => u.nation === pid && movingBefore.has(u.id)) ? spd * 0.6 : Math.min(spd, 110);
      // 움직임은 계산이 끝난 뒤부터 셈 (계산하느라 걸린 시간만큼 앞부분이 잘려 순간이동하지 않게).
      // 순 끝까지는 하루 내내 같은 빠르기로 쭉 움직이고 바로 다음 날로 이어짐 (예전엔 날마다 천천히 멈췄다 다시 출발해 뚝뚝 끊겨 보였음)
      // 판을 끝내는 마지막 싸움: 그 성으로 먼저 다가간 다음 부딪히고, 다 보여 준 뒤 결과로
      const fc = s.final && s.castles[s.final.cap], star = s.over && spd && !s.spectator && scenes && !(dl && scenes) && ((fc && fc.owner === pid && ownBefore[fc.id] !== pid ? fc : null) || gained || lost); if (star) glideTo(star.tile);
      anim.current = { prev: prevTiles, t0: performance.now() + (star ? 620 : 0), dur: spd === 0 ? 1 : toEnd ? pace : spd * 0.9, linear: toEnd };
      // 일기토가 있는 날은 장면이 끝난 뒤에 부대가 맞붙음
      const hold = dl && scenes ? 0 : strike(anim.current.t0, anim.current.dur);
      setGame(snap);
      const next = (fn, ms) => { if (!(dl && scenes)) later(fn, ms + (toEnd ? hold : 0)); else later(() => { setDuel(null); const h = strike(performance.now(), spd ? 300 : 1); later(fn, ms + h); }, duelMs(dl, pid), true); };
      const endOfTurn = s.day >= DAYS || s.over;
      left -= 1;
      if (stopIdle && toEnd && !endOfTurn && idleNow.length) {
        next(() => { done(snap); toast(`⚑ ${idleNow.map((u) => gensOf(s, u.gens)[0]?.name).join('·')} 부대가 도착해 멈췄습니다. 다음 명령을 내리세요 (${DAYS - s.day}일 남음)`); }, pace * 0.9);
        return;
      }
      // n일 진행이 순을 넘어가면: 정산(보고서)하고 새 순 첫날부터 이어서 (사신이 왔거나 게임이 끝나면 멈춤)
      if (endOfTurn && left > 0 && mode !== true && !s.over) {
        next(() => {
          const ns = finish(clone(s));
          if (ns.over || ns.inbox?.length) { done(ns); return; }
          s = ns;
          setGame(clone(ns));
          thinkT0.current = performance.now();
          stepComputeAsync(s, true, onThink).then((D) => (D ? tick(D) : done(s)));
        }, pace * 0.9);
        return;
      }
      if (endOfTurn || left <= 0) {
        next(() => done(endOfTurn ? finish(clone(s)) : snap), pace * 0.9 + (star ? 2300 : 0));
        return;
      }
      next(() => { thinkT0.current = performance.now(); stepComputeAsync(s, false, onThink).then(tick); }, pace);
    };
    // 첫날: 미리 계산이 끝났으면 바로 움직이고, 덜 끝났으면 그 계산을 이어서 기다림 (그동안 「생각 중」 표시)
    if (job.D) tick(job.D);
    else { job.report = onThink; job.promise.then((D) => { spec.current = null; if (D) tick(D); else { setThinking(null); setPlaying(false); } }); }
    if (job.D) spec.current = null;
  };
  runTurnRef.current = runTurn;
  kb.current = { nDays, run: (m) => runTurnRef.current?.(m), todo: () => setTodoOpen((v) => !v), panel: () => setPanelOff(!panelOff), openPanel: () => { if (panelOff) setPanelOff(false); setSheet(true); } };

  // 출진 창 기본값
  const castleGens = selCastle ? Object.values(game.generals).filter((g) => g.castle === selCastle.id && g.status === 'active').sort((a, b) => gsortKey(gsort)(b) - gsortKey(gsort)(a)) : [];
  const shownGens = genMore === selCastle?.id ? castleGens : castleGens.slice(0, 3);
  const cities = game.castles.filter((c) => c.kind !== 'pass');
  const myCities = cities.filter((c) => c.owner === pid).length;
  const myUnits = game.units.filter((u) => u.nation === pid);
  // 진행 중(하루·순 재생)에는 무거운 내정 계산(수입·할 일·장수 배치·내 성 목록)을 다시 하지 않고 진행이 끝나면 한 번에 고침 (큰 판에서 매일 다시 계산해 화면이 끊겼음)
  const calmRef = useRef(game); if (!playing) calmRef.current = game; const calmGame = calmRef.current;
  const policyRec = useMemo(() => (calmGame.spectator || !calmGame.nations[pid]?.alive ? [] : policyTips(calmGame, pid).slice(0, Math.max(1, policySlots(calmGame, pid) - (calmGame.nations[pid].policies || []).length)).map((x) => x.k)), [calmGame, pid]); // 추천 정책 (세력 창)
  const inc = useMemo(
    () =>
      game.castles.filter((c) => c.owner === pid).reduce((a, c) => a + castleIncome(game, grid, c), 0) -
      Object.values(game.generals).filter((g) => g.nation === pid && g.status === 'active').length * 200 * (hasPolicy(game, pid, 'talent') ? 0.6 : 1) - policyKeep(game, pid),
    [calmGame, grid, pid], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // 위급한가: 이대로면 열흘 남짓에 무너지거나, 노리는 적이 수비보다 확실히 많을 때 (예전엔 수비의 60%만 넘어도 빨갛게 떠서 늘 위급해 보였음)
  const sidesOf = (st, fs) => [...new Set(fs.map((u) => (u.band || st.nations[u.nation]?.outlaw && u.banner == null ? sideName(st, u) : sideName(st, u) + '군')))].join('·'); // 「여포군」 「도적」 「악숨군」
  const peril = (st, c, fs) => { const tot = fs.reduce((a, u) => a + u.troops, 0), hold = holdDays(st, grid, c, fs); return { tot, hold, bad: (hold !== null && hold <= 12) || tot > c.troops * 1.15 }; };
  // 내 성 목록 (진행 중엔 다시 세지 않음)
  // 내 성을 노리는 적 부대 (세력 창 표와 할 일 목록이 같이 씀): 보이는 적만, 부대 하나는 한 성에만 — 그 성을 치러 가는 중이거나, 3칸 안이면 가장 가까운 성
  const threats = useMemo(() => {
    const m = new Map(); if (game.spectator) return m;
    const sight = fogOn(game) ? sightOf(game, grid) : null, mine = game.castles.filter((c) => c.owner === pid);
    for (const u of game.units) {
      if (!enemy(game, pid, u.nation) || (sight && !sight[u.tile])) continue;
      const aim = u.order?.kind === 'castle' && game.castles[u.order.id]?.owner === pid ? game.castles[u.order.id] : null;
      const c = aim || mine.map((x) => [x, grid.dist(u.tile, x.tile)]).filter(([, d]) => d <= 3 * (grid.k || 1)).sort((a, b) => a[1] - b[1])[0]?.[0];
      if (c) m.set(c.id, [...(m.get(c.id) || []), u]);
    }
    return m;
  }, [calmGame, pid, grid]); // eslint-disable-line react-hooks/exhaustive-deps
  const short = (v) => (Math.abs(v) >= 100000 ? Math.round(v / 10000) * 10000 : v); // 위쪽 막대: 10만부터는 만 단위로 (성 수가 잘리지 않게)
  const cityRows = useMemo(() => {
    const mine = game.castles.filter((c) => c.owner === pid);
    const thM = new Map(mine.map((c) => [c.id, (threats.get(c.id) || []).reduce((a, u) => a + u.troops, 0)]));
    const gnM = new Map(); for (const g of Object.values(game.generals)) if (g.status === 'active' && g.castle != null) gnM.set(g.castle, (gnM.get(g.castle) || 0) + 1);
    const badM = new Map(mine.map((c) => [c.id, threats.has(c.id) && peril(game, c, threats.get(c.id)).bad]));
    const threat = (c) => thM.get(c.id) || 0, gn = (c) => gnM.get(c.id) || 0, grave = (c) => badM.get(c.id);
    const goldM = new Map(mine.map((c) => [c.id, goldOf(game, c)])), gold = (c) => goldM.get(c.id) || 0;
    const key = { name: (c) => c.name, troops: (c) => -c.troops, gens: (c) => -gn(c), gold: (c) => -goldM.get(c.id), threat: (c) => -threat(c) }[csort] || ((c) => -c.troops);
    const kv = new Map(mine.map((c) => [c.id, key(c)]));
    const list = mine.slice().sort((a, b) => { const x = kv.get(a.id), y = kv.get(b.id); return x < y ? -1 : x > y ? 1 : 0; });
    return { list, threat, gn, gold, grave };
  }, [calmGame, csort, pid, grid, threats]); // eslint-disable-line react-hooks/exhaustive-deps
  const food = me.food ?? 0, use = foodUse(game, pid) - foodIn(game, pid); // 둔전에서 들어오는 몫을 뺀 순 소모 (음수면 저절로 쌓임)
  const turnsToHarvest = (((HARVEST_MONTH * 3 - (game.turn - 1)) % 36) + 36) % 36;
  // 후방 병력을 전선으로: 적과 먼 성에 남는 병력을 한 번에
  const frontPlan = useMemo(() => (game.spectator ? [] : planFront(game, grid, pid)), [calmGame, grid, pid]); // eslint-disable-line react-hooks/exhaustive-deps
  const genPlan = useMemo(() => (game.spectator ? [] : planGens(game, grid)), [calmGame, grid, pid]); // eslint-disable-line react-hooks/exhaustive-deps
  const gather = useMemo(() => { if (game.spectator || !game.final) return null; const L = stages(game, grid); return L.length ? { goal: game.castles[game.final.cap].name, at: L.map((c) => c.name).join('·') } : null; }, [calmGame, grid, pid]); // eslint-disable-line react-hooks/exhaustive-deps -- 결전 때 병력을 모을 우리 성들 (하루가 흐르는 동안 결전이 끝나도 버티게, 필요한 이름을 여기서 다 뽑아 둠)
  // ── 할 일 목록: 지금 손봐야 할 것을 모음 (대신 해 주지 않음 — 누르면 그곳으로, 버튼은 사람이 누를 때만) ──
  const focusTile = (t) => glideTo(t);
  const tipC = useRef(null), siteC = useRef(null), scoutC = useRef(null); // 추천은 길을 다 훑어야 해서 하루에 한 번만 셈
  const todos = useMemo(() => {
    const g = game;
    if (g.spectator || g.over) return [];
    const me = g.nations[pid], out = [];
    const mine = g.castles.filter((c) => c.owner === pid);
    const gensAt = new Map();
    for (const x of Object.values(g.generals)) if (x.status === 'active' && x.nation === pid && (x.unit === null || x.unit === undefined) && x.castle != null) gensAt.set(x.castle, (gensAt.get(x.castle) || 0) + 1);
    const goC = (c) => () => { goTo(c); setSheet(true); };
    const idle = idleUnits(g, grid, pid), ldOf = (u) => gensOf(g, u.gens)[0]?.name || '부대', used = new Set();
    // 쉬는 부대에게 바로 치라고 하는 버튼
    const hitAct = (u, q) => ({ label: '치기', primary: true, tip: '이 부대에 바로 치라고 명령합니다', fn: () => act((s) => { const x = s.units.find((y) => y.id === u.id), r = x ? orderNew(s, grid, x, q.kind, q.x.id) : { ok: false, msg: '부대가 없습니다.' }; return r.ok ? { ok: true, msg: orderText(s, x, q.kind, q.x.id) } : r; }) });
    if (g.final) { const f = g.final, c = g.castles[f.cap]; out.push({ id: 'final', sev: 'tip', icon: '⚔️', title: ((w) => (f.stage === 'war' ? `${w} — ${Math.max(0, f.until - g.turn)}순 남음` : `${w} ${Math.max(0, f.at - g.turn)}순 전`))(f.boss ? `${g.nations[f.head].name} ${f.even ? '결전' : '토벌'}` : '천하 결전'), sub: fixJosa(f.boss ? `${f.hq ? '적의 본진' : '적의 도읍'} ${c.name}을(를) 빼앗으면 천하의 주인` : `맹주의 도읍 ${c.name}을(를) 빼앗으면 천하통일`), go: () => pingTile(c.tile), act: { label: '보기', fn: () => setHudOpen(g.rogue ? 'fin' : true) } }); }
    if (earlyOk(g)) out.push({ id: 'early', sev: 'tip', icon: '⏳', title: '결전을 앞당길 수 있어요', sub: `목표 ${g.rogue.goal}곳을 채웠으니 여덟 순만 버티면 바로 승리`, act: { label: '보기', fn: () => setHudOpen(true) } });
    if (g.affair) out.push({ id: 'affair', sev: 'todo', icon: AFFAIRS[g.affair.id].icon, title: `사건: ${AFFAIRS[g.affair.id].name}`, sub: '이번 순이 끝나기 전에 골라 주세요', go: () => setAffairOpen(true) });
    // 위급: 내 성을 노리는 적
    const help0 = new Map(); // 위급한데 나가 칠 수도 없는 성을 노리는 나라 → 그 병력
    for (const c of mine) {
      const fs = threats.get(c.id) || [];
      if (!fs.length) continue;
      const { tot, hold, bad } = peril(g, c, fs), sieged = besieged(g, grid, c);
      // 곁에서 명령을 기다리는 내 부대가 있으면 그 부대부터 (성에서 새로 내보내는 것보다 빠름)
      const near = playing ? null : idle.filter((u) => !used.has(u.id)).map((u) => ({ u, q: unitStrike(g, grid, u, fs.map((f) => f.id)) })).filter((x) => x.q).sort((a, b) => a.q.v - b.q.v)[0]; if (near) used.add(near.u.id);
      // 위험한데 나가 칠 만하지 않으면: 곁에서 쉬는 부대를 성에 넣어 지키기 (들어갈 자리만큼)
      let room = roomOf(c, g); const inn = near || !bad || playing ? [] : idle.filter((u) => !used.has(u.id) && grid.dist(u.tile, c.tile) <= 4 * (grid.k || 1) && u.troops <= room && ((room -= u.troops), true)); inn.forEach((u) => used.add(u.id));
      // 치러 나갈 만한 성이 있으면 바로 출진 창으로: 가장 큰 무리와 성에 붙은 무리 가운데 승산이 나은 쪽
      const top = (l) => l.reduce((m, u) => (!m || u.troops > m.troops ? u : m), null), aims = [...new Set([top(fs), top(fs.filter((u) => grid.dist(u.tile, c.tile) <= 1))])].filter(Boolean);
      const [big, hit] = (out.length < 4 && !playing && !near && !inn.length ? aims.map((u) => [u, bestStrike(g, grid, 'unit', u.id, pid, !bad)]).filter(([, x]) => x).sort((a, b) => RANK[b[1].od.g] - RANK[a[1].od.g])[0] : null) || [null, null], ok = hit && RANK[hit.od.g] >= (bad ? 1 : 2) && hit.days <= 12;
      // 이 성을 도우러 오는 내 부대 (가장 먼저 닿는 것)
      const help = g.units.filter((u) => u.nation === pid && !u.scout && u.path.length && (u.order?.kind === 'castle' ? u.order.id === c.id : u.order?.kind === 'unit' && fs.some((f) => f.id === u.order.id))).map((u) => ({ u, d: pathDays(g, grid, u) })).sort((a, b) => a.d - b.d)[0];
      // 그런 수가 하나도 없는데 위급하면: 곁에서 딴 일을 하던 내 부대라도 돌려 구하기
      const turn = bad && !playing && !near && !inn.length && !ok && !help ? g.units.filter((u) => u.nation === pid && !u.corps && !u.scout && !u.routed && !used.has(u.id)).map((u) => ({ u, q: unitStrike(g, grid, u, fs.map((f) => f.id)) })).filter((x) => x.q).sort((a, b) => a.q.v - b.q.v)[0] : null; if (turn) used.add(turn.u.id);
      if (bad && !near && !turn && !(ok && RANK[hit.od.g] >= 2)) for (const f of fs) if (!g.nations[f.nation]?.outlaw && !g.nations[f.nation]?.horde) help0.set(f.nation, (help0.get(f.nation) || 0) + f.troops);
      out.push({ id: 'th' + c.id, sev: bad ? 'danger' : 'todo', icon: sieged ? '🏯' : '⚠️', title: `${c.name} ${sieged ? (hold ? `포위됨 — 약 ${hold}일 버팀` : '포위됨 — 당분간 버팀') : bad ? '위협' : '근처에 적'}`, sub: `${/·/.test(sidesOf(g, fs)) ? '적 ' : `${sidesOf(g, fs)} ${fs.length > 1 ? `${fs.length}부대 ` : ''}`}${fmtTroops(tot)} vs 수비\u00a0${fmtTroops(c.troops)}${help ? ` · 구원 ${fmtTroops(help.u.troops)} ${help.d > 1 ? `${help.d}일 뒤` : '곧'} 도착` : near ? ` · 곁의 ${fmtTroops(near.u.troops)}으로 치면 유리` : inn.length ? ` · 곁의 ${fmtTroops(inn.reduce((a, u) => a + u.troops, 0))} 넣기` : turn ? ` · 곁의 ${fmtTroops(turn.u.troops)}으로 치면 유리` : ok ? ` · ${hit.m.id === c.id ? '나가' : `${hit.m.name}에서`} 치면 ${GRADES[hit.od.g].t}` : ''}`, go: goC(c), act: near ? hitAct(near.u, near.q) : turn ? { ...hitAct(turn.u, turn.q), label: '구원', tip: '딴 일을 하던 부대를 돌려 치게 합니다' } : inn.length ? { label: '지키기', primary: true, tip: '곁에서 쉬는 부대를 이 성에 넣습니다', fn: () => act((s) => { let n = 0; for (const x of s.units) if (inn.some((u) => u.id === x.id) && orderNew(s, grid, x, 'castle', c.id).ok) n++; return n ? { ok: true, msg: `${n > 1 ? `부대 ${n}곳이` : '부대가'} ${c.name}(으)로 들어갑니다` } : { ok: false, msg: '갈 수 있는 길이 없습니다.' }; }) } : ok ? { label: hit.m.id === c.id ? '치기' : '구원', tip: '출진 창이 목표까지 골라진 채 열립니다', fn: () => { strikeGo(hit, 'unit', big.id); if (isPhone()) setTodoOpen(false); } } : undefined });
    }
    // 나가 싸울 수도 없는데 성이 위급하면: 가장 많이 몰려온 나라에 정전을 청하는 길 (받아 줄 때만 금이 나감). 잘 안 받아 줄 것 같으면 선물부터
    if (!playing && help0.size && !pactFull(g)) {
      const [id] = [...help0].sort((x, y) => y[1] - x[1])[0], n = g.nations[id], cost = pactCost(g, pid, id, 'truce'), ch = Math.round(acceptChance(g, pid, id, 'truce') * 100), up = giftGain(g, pid, id, 10000), ch2 = Math.min(95, ch + Math.round((up / 70) * 100));
      if (!pactOf(g, pid, id) && !shut(g, pid, id) && me.lastAsk?.[id] !== g.turn) {
        if (ch >= 10 && me.gold >= cost) out.push({ id: 'peace' + id, sev: 'todo', icon: '🕊️', title: `${n.name}에 정전 청하기`, sub: `성공률 ${ch}% · 예물 금 ${fmtGold(cost)} · 반년 정전`, act: { label: '사신', primary: ch >= 30, tip: '거절하면 금은 안 나갑니다. 다음 순에 다시 청할 수 있습니다', fn: () => askPact(n, 'truce') } });
        else if (ch < 10 && relOf(g, pid, id) >= 15 && me.gold >= 10000 + cost) out.push({ id: 'gift' + id, sev: 'todo', icon: '🎁', title: `${n.name}에 선물 보내기`, sub: `우호 +${up} — 정전 성공률이 ${ch}%에서 약 ${ch2}%로`, act: { label: '금 1만', tip: '선물을 보낸 뒤 정전을 청할 수 있습니다', fn: () => act((s) => gift(s, pid, id, 10000)) } });
      }
    }
    // 병량: 다음 수확까지 버틸 수 있나
    {
      const use = foodUse(g, pid) - foodIn(g, pid), har = (((HARVEST_MONTH * 3 - (g.turn - 1)) % 36) + 36) % 36 || 36, end = runLeft(g), left = Math.min(har, end), need = use * left, till = end < har ? '판 끝' : '수확'; // 난세는 48순에 끝나니 그때까지만
      if (use > 0 && me.food < need) out.push({ id: 'food', sev: me.food < use * 3 ? 'danger' : 'todo', icon: '🌾', title: `병량이 ${till}까지 모자라요`, sub: `필요 ${fmtTroops(need)} · 있음 ${fmtTroops(me.food)} · ${left}순 남음`, act: { label: '시장 열기', fn: () => { setSel(null); setTab('home'); setSheet(true); if (isPhone()) setTodoOpen(false); } } });
    }
    // 할 일: 멈춰 선 부대 (셋부터는 한 줄로 묶음)
    const goU = (u) => () => { setSel({ type: 'unit', id: u.id }); focusTile(u.tile); };
    // 위급: 싸우다 무너지기 직전인 부대 (사기가 바닥이거나 병사가 다 줄어듦). 이미 내 성으로 물러나는 중이면 뺌
    const sightU = fogOn(g) ? sightOf(g, grid) : null;
    for (const u of g.units) {
      const full = u.max || u.troops; // 병력이 절반 넘게 남은 내 부대는 사기가 바닥나도 무너지지 않음
      if (u.nation !== pid || u.corps || u.scout || u.routed || (u.troops >= full * 0.3 && (u.morale > 20 || u.troops >= full * 0.5)) || (u.order?.kind === 'castle' && g.castles[u.order.id]?.owner === pid)) continue;
      // 곁의 적이 우리 4할도 안 되면(다 이긴 싸움) 알리지 않음
      if (g.units.reduce((a, x) => (enemy(g, pid, x.nation) && (!sightU || sightU[x.tile]) && grid.dist(x.tile, u.tile) <= 2 ? a + x.troops : a), 0) < Math.max(1, u.troops * 0.4)) continue;
      out.push({ id: 'low' + u.id, sev: 'danger', icon: '💔', title: `${ldOf(u)} 부대가 위태로움`, sub: `${fmtTroops(u.troops)} · 사기 ${Math.round(u.morale)} — 무너지면 장수가 잡힐 수 있어요`, go: goU(u), act: { label: '물러나기', tip: '가까운 내 성으로 돌아갑니다', fn: () => act((s) => sendHome(s, grid, pid, [u.id])) } });
    }
    if (idle.length >= 3) out.push({ id: 'idle', sev: 'todo', icon: '⚑', title: `쉬는 부대 ${idle.length}곳 — 명령 기다림`, sub: idle.slice(0, 4).map((u) => `${ldOf(u)} ${fmtTroops(u.troops)}`).join(' · ') + (idle.length > 4 ? ' …' : ''), go: goU(idle[0]), act: { label: '모두 성으로', tip: '저마다 가까운 내 성으로 돌아갑니다', fn: () => act((s) => sendHome(s, grid, pid)) } });
    else for (const u of idle) {
      if (used.has(u.id)) continue; const q = playing ? null : unitStrike(g, grid, u);
      out.push({ id: 'u' + u.id, sev: 'todo', icon: '⚑', title: `${ldOf(u)} 부대 명령 기다림`, sub: `${fmtTroops(u.troops)} · 사기 ${Math.round(u.morale)}${q ? ` · ${q.kind === 'unit' ? `${ldOf(q.x)} 부대` : q.x.name}(${q.days <= 1 ? '바로 앞' : `${q.days}일`}) 치면 유리` : ''}`, go: goU(u), act: q ? hitAct(u, q) : { label: '성으로', tip: '가까운 내 성으로 돌아갑니다', fn: () => act((s) => sendHome(s, grid, pid, [u.id])) } });
    }
    // 할 일: 길이 막힌 부대
    for (const u of g.units) {
      if (u.nation !== pid || u.corps || !(u.stuck >= 3) || !u.path.length) continue; const b = g.units.find((x) => x.id === u.jam);
      out.push({ id: 'jam' + u.id, sev: 'todo', icon: '🚧', title: `${ldOf(u)} 부대가 ${u.stuck}일째 막힘`, sub: b ? `앞의 ${ldOf(b)} 부대${b.nation === pid ? '를 옮기거나' : ' 때문이에요.'} 다른 길로 보내세요` : '다른 길로 보내세요', go: goU(u) });
    }
    // 할 일: 안개 — 초반에 아직 못 만난 나라가 있으면 정찰대를 권함
    if (g.turn <= 12 && canScout(g)) {
      const key = `${g.turn}.${g.day}.${g.units.length}`, met = metNations(g, grid); if (scoutC.current?.key !== key) scoutC.current = { key, v: met && g.nations.some((n) => n.alive && !n.horde && !met.has(n.id)) ? scoutPick(g, grid) : null };
      const q = scoutC.current.v; if (q) out.push({ id: 'scout', sev: 'todo', icon: '🧭', title: '정찰대로 지도 밝히기', sub: `${q.g.name} · 병사 1천 — 알아서 다니며 안개를 걷어요`, go: goC(q.c), act: { label: '보내기', primary: true, tip: '센 적은 피해 다니고, 다 보면 돌아옵니다', fn: () => act((s) => sendScout(s, grid, q.c.id, q.g.id)) } });
    }
    // 귀띔: 눈에 띈 기연 — 가장 빨리 닿을 수 있는 곳 하나
    if (!playing && g.sites?.some((x) => siteOpen(g, x))) {
      const key = `${g.turn}.${g.day}.${g.units.length}.${g.sites.filter((x) => siteOpen(g, x)).length}`;
      if (siteC.current?.key !== key) { const far = (x) => Math.min(...mine.map((c) => grid.dist(c.tile, x.tile)), ...g.units.filter((u) => u.nation === pid).map((u) => grid.dist(u.tile, x.tile))); siteC.current = { key, v: g.sites.filter((x) => siteOpen(g, x) && !g.units.some((u) => u.nation === pid && u.order?.kind === 'tile' && u.order.id === x.tile)).sort((a, b) => far(a) - far(b)).slice(0, 2).map((x) => ({ x, P: sitePlan(g, grid, x) })).filter((q) => q.P && q.P.days <= 20).sort((a, b) => a.P.days - b.P.days)[0] || null }; }
      const q = siteC.current.v; if (q) out.push({ id: 'site', sev: 'tip', icon: '✨', title: `기연 「${SITES[q.x.k].name}」 — ${q.P.days}일 거리`, sub: `닿으면 ${SITES[q.x.k].gift}`, go: () => { setSel({ type: 'site', id: q.x.k }); setSheet(true); focusTile(q.x.tile); }, act: { label: '보내기', tip: `${q.P.name} 부대가 다녀옵니다`, fn: () => act((s) => sendToSite(s, grid, q.x.k)) } });
    }
    // 할 일: 곧 끝나는 약조 — 외교 탭을 찾아가지 않고 바로 연장
    for (const p of g.pacts || []) {
      if (p.type === 'vassal' || (p.a !== pid && p.b !== pid) || p.until <= g.turn || p.until - g.turn > RENEW_WINDOW) continue;
      const o = p.a === pid ? p.b : p.a, on = g.nations[o];
      if (!on?.alive || g.nations[pid].lastAsk?.[o] === g.turn) continue;
      const cost = pactCost(g, pid, o, p.type, true), poor = g.nations[pid].gold < cost;
      out.push({ id: 'pact' + o, sev: 'todo', icon: '🕊️', title: fixJosa(`${on.name}과(와) ${PACT[p.type]} ${p.until - g.turn}순 남음`), sub: `연장 성공률 ${Math.round(renewChance(g, pid, o) * 100)}% · 예물 금 ${fmtGold(cost)}${poor ? ' (금 모자람)' : ''}`, act: { label: '🔁 연장', fn: () => (poor ? toast('금이 모자랍니다') : act((s) => renewPact(s, pid, o))) } });
    }
    // 할 일: 공동 방어 약속 지키기
    for (const p of (g.pacts || []).filter((x) => x.type === 'guard' && x.duty && (x.a === pid || x.b === pid))) {
      const o = p.a === pid ? p.b : p.a, foe = p.duty.foe, my = g.castles.filter((c) => c.owner === pid);
      const t = my.length ? g.castles.filter((c) => c.owner === foe).map((c) => [c, Math.min(...my.map((m) => grid.dist(m.tile, c.tile)))]).sort((a, b) => a[1] - b[1])[0]?.[0] : null;
      out.push({ id: 'duty' + o, sev: 'danger', icon: '🛡️', title: fixJosa(`${g.nations[o].name}을(를) 도와야 함 — ${Math.max(0, p.duty.by - g.turn)}순 남음`), sub: `${g.nations[foe].name}의 성이나 부대를 치러 나가면 됩니다. 안 도우면 약조가 깨지고 우호 −25`, go: t ? () => goTo(t) : undefined });
    }
    // 할 일: 막힌 공성 (3순 동안 성이 거의 줄지 않음)
    for (const u of g.units) {
      if (u.nation !== pid || u.corps || !siegeStuck(u) || u.order?.id !== u.sieging.id) continue;
      const c = g.castles[u.sieging.id];
      out.push({ id: 'sg' + u.id, sev: 'todo', icon: '🧱', title: `${c.name} 공성이 막힘 — ${gensOf(g, u.gens)[0]?.name} ${fmtTroops(u.troops)}, ${u.sieging.n}순째`, sub: `수비 ${fmtTroops(c.troops)} · 성벽 ${Math.round((c.dur / Math.max(1, c.maxDur)) * 100)}% — ${c.dur > 0 ? '통솔 높은 장수나 공성병기가 성벽을 빨리 깎아요' : '병력이나 무력 높은 장수를 보태세요'}`, go: () => { setSel({ type: 'unit', id: u.id }); setSheet(true); focusTile(u.tile); } });
    }
    // 할 일: 특성이 가득 찬 장수가 새 특성을 익힐 수 있음 (무엇을 잊을지 고르기)
    // 특성 고르기가 셋 넘게 밀리면 한 줄로 묶음 (위급한 일이 묻히지 않게)
    const offerG = !g.handGens ? [] : [...new Set((g.traitOffers || []).map((o) => o.gid))].map((id) => g.generals[id]).filter((x) => x?.status === 'active' && x.nation === pid);
    if (offerG.length >= 3) out.push({ id: 'offers', sev: 'todo', icon: '✨', title: `새 특성을 고를 장수 ${offerG.length}명`, sub: offerG.slice(0, 5).map((x) => x.name).join(' · ') + (offerG.length > 5 ? ' …' : ''), act: { label: '고르기', primary: true, tip: '한 명씩 이어서 고르거나, 창에서 모두 맡길 수 있습니다', fn: () => { setOfferPick(null); setOfferGid(offerG[0].id); } } });
    else if (g.handGens) for (const o of g.traitOffers || []) { const gg = g.generals[o.gid]; if (gg && gg.status === 'active' && gg.nation === pid && !out.some((x) => x.id === 'offer' + o.gid)) out.push({ id: 'offer' + o.gid, sev: 'todo', icon: '✨', title: `${gg.name} 공적 — 새 특성 고르기`, sub: offerOpts(o).map((x) => (x[2] ? `${x[0]}${['', 'Ⅰ', 'Ⅱ', 'Ⅲ'][x[1]]}↑` : traitName(x))).join(' · '), act: { label: '고르기', primary: true, fn: () => { setOfferPick(null); setOfferGid(o.gid); } } }); }
    // 귀띔: 금이 석 순 치 넘게 놀고 있으면 — 적과 가까운 성에서 징병하거나, 벌이가 좋은 성에 시장 짓기
    if (!playing && me.gold >= Math.max(20000, inc * 3) && (me.gold >= 300000 || !out.some((x) => x.id === 'food' || /^(peace|gift)/.test(x.id)))) { // 병량·정전에 쓸 금이면 권하지 않음 (아주 넉넉하면 권함)
      const foe = g.castles.filter((c) => c.owner !== pid && c.owner !== null && enemy(g, pid, c.owner)), near = new Map(mine.map((c) => [c.id, foe.reduce((m, f) => Math.min(m, grid.dist(f.tile, c.tile)), 999)]));
      const nOf = (c) => draftSoft(g, c), A = mine.filter((c) => nOf(c) >= 3000 && (mine.length === 1 || (c.troops + nOf(c)) * 1.5 >= (threats.get(c.id) || []).reduce((s, u) => s + u.troops, 0)) /* 뽑아도 못 지킬 성은 빼고 (마지막 성이면 끝까지) */).sort((x, y) => near.get(x.id) - near.get(y.id))[0];
      const keep = 10000 + ((me.policies || []).length < policySlots(g, pid) && policyTips(g, pid)[0] ? policyCost(g, pid) : 0); let g0 = me.gold - keep; const pl = runLeft(g) >= 10 ? buildPlan(g, grid, pid, (x) => (threats.get(x.id) || []).reduce((a, u) => a + u.troops, 0)).filter((p) => g0 >= p.cost && (g0 -= p.cost, true)) : [], B = pl[0]?.c, c = A || B;
      if (pl.length) out.push({ id: 'build', sev: 'tip', icon: '🏗️', title: `시설 지을 곳 ${pl.length}곳`, sub: `${pl.slice(0, 2).map((p) => `${p.c.name} ${BUILDINGS[p.k].name}`).join(', ')}${pl.length > 2 ? ` 외 ${pl.length - 2}곳` : ''} · 금 ${fmtGold(pl.reduce((a, p) => a + p.cost, 0))}`, go: goC(B), act: { label: pl.length > 1 ? '모두 짓기' : '짓기', tip: `추천대로 짓습니다 (금 ${fmtGold(pl.reduce((a, p) => a + p.cost, 0))})`, fn: () => act((s) => buildAll(s, grid, pid, keep, 99, (x) => (threats.get(x.id) || []).reduce((a, u) => a + u.troops, 0))) } });
      if (A) out.push({ id: 'gold', sev: 'tip', icon: '💰', title: `금 ${fmtGold(me.gold)}이 놀고 있어요`, sub: `${A.name}에서 병사 ${fmtTroops(nOf(A))} 징병 · 금 ${fmtGold(nOf(A) * draftCost(A, g))}`, go: goC(A), act: { label: '징병', tip: '이 성의 징병 창을 엽니다', fn: () => { goC(A)(); if (isPhone()) setTodoOpen(false); setTimeout(() => setCmodal('draft'), 80); } } });
    }
    // 귀띔: 빈 정책 칸 (유지비보다 이득인 정책이 있고, 펼치고도 금 1만이 남을 때)
    if (!playing && (me.policies || []).length < policySlots(g, pid) && me.gold >= policyCost(g, pid) + 10000 && !out.some((x) => x.id === 'food' || /^(peace|gift)/.test(x.id))) {
      const p = policyTips(g, pid)[0], P = p && POLICIES[p.k];
      if (P) out.push({ id: 'policy', sev: 'tip', icon: '📜', title: `정책 칸이 비었어요 (${(me.policies || []).length}/${policySlots(g, pid)})`, sub: `추천 「${P.name}」 ${P.desc.split(', ')[0]} · 금 ${fmtGold(policyCost(g, pid))}`, act: { label: '펼치기', tip: `금 ${fmtGold(policyCost(g, pid))}, 순마다 ${fmtGold(POLICY_UPKEEP)}. 다른 정책은 세력 창에서 고를 수 있어요`, fn: () => act((s) => adoptPolicy(s, pid, p.k)) } });
    }
    // 귀띔: 지금 나가면 승산이 좋은 가까운 적 성 하나 (할 일 수에는 넣지 않음)
    if (!playing) {
      const key = `${g.turn}.${g.day}.${g.units.length}.${mine.reduce((a, c) => a + Math.round(c.troops / 500), 0)}`; if (tipC.current?.key !== key) tipC.current = { key, v: strikeTip(g, grid) };
      const x = tipC.current.v; if (x && mine.some((c) => c.id === x.m.id)) out.push({ id: 'tip', sev: 'tip', icon: '⚔️', title: `${x.c.name} — 지금 치면 유리`, sub: `${x.m.name}에서 ${x.days}일 · 병사 ${fmtTroops(x.n)}으로 약 ${x.od.days}일 만에 빼앗음`, go: () => goTo(x.c), act: { label: '출진', tip: '출진 창이 목표까지 골라진 채 열립니다', fn: () => { strikeGo(x, 'castle', x.c.id); if (isPhone()) setTodoOpen(false); } } });
      if (x && mine.length >= 5) out.push({ id: 'assault', sev: 'tip', icon: '🔥', title: '총공격', sub: '이길 만한 적 성마다 한 부대씩, 한꺼번에 내보내기', act: { label: '보기', tip: '어디로 얼마나 가는지 먼저 보여 드려요', fn: () => { if (isPhone()) setTodoOpen(false); setAssaultOpen(true); } } });
    }
    return out;
  }, [calmGame, pid, grid, threats]); // eslint-disable-line react-hooks/exhaustive-deps
  const todoN = todos.filter((t) => t.sev !== 'tip').length;
  // 순이 바뀌면(첫날) 할 일 목록을 저절로 엶
  const todoTurn = useRef(null);
  const [todoPing, setTodoPing] = useState(false); // 저절로 열지 않은 순: 할 일 버튼을 반짝여 알림
  // 폰: 할 일 목록을 열면 아래 패널을 접어 목록이 가려지지 않게, 줄을 누르면 목록을 닫고 그곳으로
  useEffect(() => { if (todoOpen) { setTodoPing(false); if (isPhone()) setSheet(false); } }, [todoOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  // 폰: 부대·성을 고르면 할 일 목록을 접음 (부대 안내줄과 같은 자리라 ✕·이어서 버튼이 깔렸음)
  useEffect(() => { if (isPhone() && (sel || sheet || placeFort || sendFrom !== null || sendGen || founding)) setTodoOpen(false); }, [sel, sheet, placeFort, sendFrom, sendGen, founding]);
  useEffect(() => { if (playing && isPhone() && !todoAuto) setTodoOpen(false); }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps -- 폰: 날을 보내면 접음 (챙길 일이 없다는 창이 지도를 가린 채 남던 것)
  const todoGo = (t) => { if (!t.go) return; t.go(); if (isPhone()) setTodoOpen(false); };
  useEffect(() => { if (playing || game.spectator || game.day !== 0 || todoTurn.current === game.turn) return; todoTurn.current = game.turn; if (todoAuto && todoN && (window.innerWidth > 760 || todos.some((t) => t.sev === 'danger'))) setTodoOpen(true); else if (todoN) setTodoPing(true); }, [game, playing]); // eslint-disable-line react-hooks/exhaustive-deps
  // ── 오늘의 소식: 하루가 끝날 때 내게 중요한 일을 지도 위 카드로 (📍로 그 자리로, 지도에 고리 표시) ──
  const [news, setNews] = useState([]);
  const pulses = useRef([]);
  const newsId = useRef(0);
  const dayNews = (st, D) => {
    const out = [];
    st.castles.forEach((c, i) => {
      const b = D.ownBefore[i];
      if (b !== pid && c.owner === pid) out.push({ icon: '🏯', tone: 'good', text: `${c.name}을(를) 빼앗았습니다!`, tile: c.tile });
      else if (b === pid && c.owner !== pid) out.push({ icon: '💥', tone: 'bad', text: `${c.name}을(를) 잃었습니다${c.owner !== null && st.nations[c.owner] ? ` (${st.nations[c.owner].name})` : ''}`, tile: c.tile });
    });
    // 내 부대가 사라짐: 성에 들어간 것과 전멸은 기록으로 가름 (하루에 여러 칸을 가서 자리만으로는 알 수 없음)
    const alive = new Set(st.units.map((u) => u.id)), lost = new Set();
    for (const l of st.log) { if ((l.n || 0) <= (D.logN0 || 0)) break; const m = l.nations?.includes(pid) && l.text.match(/의 (.+) 부대가 전멸했습니다/); if (m) lost.add(m[1]); }
    for (const u of D.myBefore || []) {
      if (alive.has(u.id) || !lost.has(u.name)) continue;
      const g = Object.values(st.generals).find((x) => x.name === u.name && x.nation === pid && x.status === 'active'), at = g && st.castles[g.castle];
      out.push({ icon: '☠️', tone: 'bad', text: `${u.name || '?'} 부대(${fmtTroops(u.troops)})가 무너졌습니다${at ? ` — 장수는 ${at.name}(으)로 피했습니다` : ''}`, tile: u.tile });
    }
    // 자기편·적 부대에 가로막혀 사흘째 못 가는 부대
    for (const u of st.units) {
      if (u.nation !== pid || u.corps || u.stuck !== 3) continue; const b = st.units.find((x) => x.id === u.jam), nm = (x) => gensOf(st, x.gens)[0]?.name || '적';
      out.push({ icon: '🚧', tone: 'warn', text: `${nm(u)} 부대가 사흘째 길이 막힘${b ? ` — 앞에 ${b.nation === pid ? '우리 ' : ''}${nm(b)} 부대` : ''}`, tile: u.tile });
    }
    // 치던 성을 동맹·정전국이 먼저 차지해 멈춘 부대
    for (const u of st.units) if (u.nation === pid && u.moot != null && !u.order) out.push({ icon: '🤝', tone: 'warn', text: `${st.nations[st.castles[u.moot].owner]?.name || '다른 나라'}이(가) ${st.castles[u.moot].name}을(를) 먼저 차지해 ${gensOf(st, u.gens)[0]?.name || ''} 부대가 멈췄습니다`, tile: u.tile });
    // 새로 내 성을 노리는 적 부대
    const seen = new Set();
    for (const u of st.units) {
      if (!enemy(st, pid, u.nation) || u.order?.kind !== 'castle') continue;
      const c = st.castles[u.order.id];
      if (c?.owner !== pid || D.aimBefore?.has(`${u.id}:${c.id}`) || seen.has(c.id)) continue;
      if (fogOn(st) && !sightOf(st, grid)[u.tile]) continue;
      seen.add(c.id);
      const tot = st.units.filter((v) => v.nation === u.nation && (!fogOn(st) || sightOf(st, grid)[v.tile]) && v.order?.kind === 'castle' && v.order.id === c.id).reduce((a, v) => a + v.troops, 0);
      out.push({ icon: '⚠️', tone: tot > c.troops * 1.15 ? 'bad' : 'warn', text: `${sidesOf(st, [u])} ${fmtTroops(tot)}이(가) ${c.name}(수비 ${fmtTroops(c.troops)})을 노립니다`, tile: c.tile });
    }
    // 장수 포로·사로잡음 (기록에서)
    for (const l of st.log) { if ((l.n || 0) <= (D.logN0 || 0)) break; if (!l.nations?.includes(pid)) continue; if (/^(🎁 (보물|「)|💔 보물)|^🤝 .*의형제/u.test(l.text)) out.push({ icon: l.text.startsWith('🤝') ? '🤝' : '🎁', tone: l.text.startsWith('💔') ? 'warn' : 'good', text: l.text.replace(/^\S+\s/, '').replace(/ — .*\. (?=[^.]*지닙니다)/, ' — ') }); else if (/사로잡/.test(l.text)) out.push({ icon: '⛓️', tone: l.text.includes(st.nations[pid].name) ? 'warn' : 'good', text: l.text.replace(/^\S+\s/, '') }); }
    return out.slice(0, 6);
  };
  const pushNews = (list) => {
    list = list.map((x) => (typeof x?.text === 'string' ? { ...x, text: fixJosa(x.text) } : x));
    if (!list.length) return;
    if (list.some((n) => n.icon === '⚠️')) { buzz(BUZZ.threat); sfx('alarm'); } // 적이 새로 내 성을 노림
    const now = performance.now();
    for (const n of list) if (n.tile != null) pulses.current.push({ tile: n.tile, t0: now, col: n.tone === 'good' ? '#8fe08a' : n.tone === 'bad' ? '#ff6b5a' : '#ffd166' });
    const rep = list.some((n) => n.report); // 새 순 결과가 나오면 지난 순 소식은 치움 (폰 지도를 가리지 않게)
    // 같은 소식은 새 것으로 바꿈. 폰은 두 장까지 — 다만 나쁜 소식(부대를 잃음·성이 위험)은 순이 넘어가도 남겨 순 결과와 함께 보임 (안 그러면 며칠을 한꺼번에 넘길 때 못 보고 지나감)
    const ph = isPhone(), rank = (x) => (x.tone === 'bad' ? 0 : x.report ? 1 : 2);
    setNews((v) => {
      const old = v.filter((x) => !(rep && (x.report || (ph && x.tone !== 'bad'))) && !list.some((n) => n.text === x.text)).map((x) => (rep && x.tone === 'bad' ? { ...x, at: Date.now() } : x));
      const all = [...list.map((n) => ({ ...n, id: ++newsId.current, at: Date.now() })), ...old]; if (!ph) return all.slice(0, 5);
      const keep = new Set([...all].sort((a, b) => rank(a) - rank(b)).slice(0, rep && all.some((x) => x.tone === 'bad') ? 3 : 2)); return all.filter((x) => keep.has(x));
    });
  };
  useEffect(() => { if (!news.length) return; const id = setInterval(() => setNews((v) => v.filter((n) => Date.now() - n.at < (isPhone() ? (n.tone === 'bad' ? 12000 : 8000) : 15000))), 1000); return () => clearInterval(id); }, [news.length]);
  // ── 가이드 투어 단계: 실제 화면을 비추며 한 판의 흐름을 설명 ──
  const capC = game.castles.find((c) => c.owner === pid && c.capital) || game.castles.find((c) => c.owner === pid);
  const mapRect = (tile, w = 150, h = 120) => () => { const r = wrap.current?.getBoundingClientRect(); if (!r || tile == null) return null; const [x, y] = window.__h14?.screenOf(tile, 1) || [0, 0]; return { left: Math.max(r.left, x - w / 2), top: Math.max(r.top, y - h / 2), width: w, height: h }; };
  const tourBase = useRef({});
  const foeC = capC ? game.castles.filter((c) => c.owner !== pid && c.owner !== null && c.owner >= 0 && c.kind !== 'pass').sort((x, y) => grid.dist(x.tile, capC.tile) - grid.dist(y.tile, capC.tile))[0] : null;
  const focusOn = (t) => { const el = wrap.current, v = view.current; if (!el || !v || t == null) return; const [x, y] = grid.center(t); v.x = x - el.clientWidth / v.k / 2; v.y = y - el.clientHeight / v.k / 2; draw(); };
  const myUnitN = game.units.filter((u) => u.nation === pid).length, nowDay = (game.turn - 1) * DAYS + game.day;
  const tourSteps = [
    { title: '🎓 Table War에 오신 걸 환영해요', body: <>성을 빼앗아 <b>전체 성의 80%</b>를 차지하면 천하통일입니다. 시간은 <b>하루씩</b> 흐르고, <b>10일 = 1순</b>마다 금·병량이 정산돼요. 직접 해 보면서 배워 볼게요.</> },
    { title: '📊 위쪽 정보 막대', target: '.tb-stats', body: <>날짜·날씨, <b>💰 금</b>(옆 초록 숫자 = 순마다 들어오는 돈), <b>🍚 병량</b>(병사가 먹음, 가을에 수확), <b>🏯 내 성 수/전체</b>, <b>⚑ 부대 수</b>입니다.</> },
    { title: '🗺️ 내 도읍', target: capC ? mapRect(capC.tile) : null, before: () => { setSel(null); setSheet(false); setSortieOpen(false); focusOn(capC?.tile); }, wait: () => sel?.type === 'castle' && game.castles[sel.id]?.owner === pid, doIt: `♛ ${capC?.name} 성을 누르세요`, body: <>내 나라 색으로 칠해진 곳이 내 땅, <b>♛</b>가 도읍 <b>{capC?.name}</b>이에요. 성 아래 숫자는 수비병입니다.</> },
    { title: '🏯 성 정보', target: '.h14-panel .stat-tiles', before: () => { if (!(sel?.type === 'castle' && game.castles[sel.id]?.owner === pid) && capC) goTo(capC); setSheet(true); }, body: <>수비병·성벽·인구·수입이 한눈에. 인구를 뽑아 징병하면 그만큼 금 수입이 줄어요(바닥나면 절반).</> },
    { title: '⚔️ 출진', target: '.h14-panel .big-act', before: () => { if (!(sel?.type === 'castle' && game.castles[sel.id]?.owner === pid) && capC) goTo(capC); setSheet(true); }, wait: () => sortieOpen, doIt: '「⚔️ 출진」을 누르세요', body: <>출진은 장수(최대 3명)가 병사를 데리고 성 밖으로 나가는 거예요. 전쟁은 결국 <b>병사 수</b> 싸움이에요.</> },
    { title: '🧑‍✈️ 장수 고르고 내보내기', top: true, target: () => (document.querySelector('.sortie-go')?.closest('.cmodal') || document.querySelector('.h14-panel .act-card'))?.getBoundingClientRect(), before: () => { tourBase.current.units = myUnitN; setSheet(true); if (!sortieOpen) setSortieOpen(true); }, wait: () => myUnitN > (tourBase.current.units ?? myUnitN), doIt: '장수를 고르고 아래 「출진」을 누르세요', body: <><b>무력은 공격, 통솔은 방어와 성벽 부수기, 지력은 계략</b>이에요. 부대에서 가장 높은 장수의 것이 쓰이니, 잘하는 것이 서로 다른 셋을 묶으면 가장 세요(「강한 3명」). 막대로 병사 수를 정하고, 모자라면 「징병하기」로 바로 뽑아요.</> },
    { title: '🎯 적 성 공략', target: foeC ? mapRect(foeC.tile, 170, 130) : null, before: () => { setSortieOpen(false); setSheet(false); focusOn(foeC?.tile); if (sel?.type !== 'unit' || game.units.find((u) => u.id === sel.id)?.nation !== pid) { const mine = game.units.filter((u) => u.nation === pid && !u.order); if (mine.length) setSel({ type: 'unit', id: mine[mine.length - 1].id }); } }, wait: () => game.units.some((u) => u.nation === pid && u.order && (u.order.kind !== 'castle' || game.castles[u.order.id]?.owner !== pid)), doIt: foeC ? `부대가 골라진 채로 ${foeC.name} 성(${game.nations[foeC.owner]?.name})을 누르세요` : '지도에서 갈 곳을 누르세요', body: <>부대(깃발)를 고른 뒤 지도를 누르면: 빈 땅은 <b>이동</b>, 적 부대는 <b>공격</b>, 적 성은 <b>공략</b>. 진로 끝 <b>○일</b>이 도착 예정일이고, 지나간 칸은 내 땅이 됩니다.</> },
    { title: '▶ 시간 진행', target: '.end-turn-box', before: () => { tourBase.current.day = nowDay; setSheet(false); }, wait: () => nowDay > (tourBase.current.day ?? nowDay) && !playing, doIt: '「하루 진행」을 눌러 보세요', body: <>누를 때마다 모든 나라가 하루씩 동시에 움직여요. <b>－/＋</b>로 한 번에 며칠(최대 10일), <b>⏩ 순 끝까지</b>는 이번 순 끝까지예요.{!isPhone() && <> PC는 <kbd>Space</kbd>.</>}</> },
    { title: '✅ 할 일 목록', target: '.todo-btn', body: <>위험한 성, 멈춘 부대, 등용할 인재, 끝나가는 약조, 시설 지을 곳처럼 <b>챙길 일</b>을 모아 줘요. 줄을 누르면 그곳으로, 버튼으로 바로 처리. 새 순이 되면 이 버튼이 반짝여요.</> },
    { title: '📋 세력·외교·인재 탭', target: '.tabs-top', before: () => { setSel(null); setTab('home'); setSheet(true); }, body: <div className="tour-list"><span><b>🏯 세력</b>내 성 표 · 정책 · 빠른 작업</span><span><b>🤝 외교</b>정전 · 동맹 · 친선</span><span><b>🧑 인재</b>장수 목록 · 등용 · 포로</span><span><b>📜 기록</b>지난 소식</span>{!isPhone() && <span>PC는 <kbd>1</kbd>~<kbd>5</kbd>로도 바꿔요.</span>}</div> },
    { title: '🤝 외교 요령', target: '.h14-panel .sec-h', before: () => { setSel(null); setTab('diplo'); setSheet(true); }, body: <>맞닿은 나라가 위에 나와요. 사방과 다 싸우면 버티기 어려우니, <b>센 이웃과는 정전</b>을 맺고 <b>한 곳을 집중</b>해서 치는 게 기본이에요.</> },
    { title: '🎉 준비 끝!', before: () => { setTab('home'); setSheet(false); }, body: <>보낸 부대가 도착하면 성을 공략해요. 지도 왼쪽 아래 <b>소식 카드</b>가 함락·위협과 <b>순 결과</b>(📊 보기)를 알려 줘요. 이 판은 <b>연습용</b>(자동 저장 안 됨)이에요. 🚪 나가서 원하는 나라로 시작하세요. 튜토리얼은 <b>처음 화면</b>에서 다시 할 수 있어요.</> },
  ];
  useEffect(() => {
    if (!booted || !game.tutorial || game.spectator) return; setTourOn(true);
    if (game.turn === 1 && foeC && foeC.troops > 6000) setGame((g) => ({ ...g, castles: g.castles.map((c) => (c.id === foeC.id ? { ...c, troops: 6000 } : c)) })); // 처음 치라고 하는 성은 이길 만하게
  }, [booted]); // eslint-disable-line react-hooks/exhaustive-deps
  // 튜토리얼 동안은 사신·사건 창을 띄우지 않음 (설명에만 집중) — 그리기 전에 비워서 깜박이지 않게
  useLayoutEffect(() => { if (game.tutorial && tourOn && (game.inbox?.length || game.eventsQ?.length)) setGame((g) => ({ ...g, inbox: [], eventsQ: [] })); }, [game, tourOn]); // eslint-disable-line react-hooks/exhaustive-deps
  // 폰: 창이 올라와 고른 곳을 가리면 지도를 그만큼 밀어 올리고, 창을 닫으면 도로 내려 놓음 (그사이 지도를 옮겼으면 그대로)
  useEffect(() => {
    const el = wrap.current, v = view.current; if (!el || !v || !isPhone()) return;
    if (!sheet) { const L = lift.current; lift.current = null; if (cam.current) return; const max = grid.H - el.clientHeight / v.k + (grid.wrap ? 0 : 40 / v.k); if (L && v.k === L.k && Math.hypot(v.x - L.x, v.y - L.y1) * v.k < 3) glide(L.x, L.y0); else if (v.y > max + 1 / v.k) glide(v.x, max); return; }
    if (!sel || (sel.type !== 'castle' && sel.type !== 'unit' && sel.type !== 'site')) return;
    const tile = sel.type === 'castle' ? game.castles[sel.id]?.tile : sel.type === 'site' ? game.sites?.find((x) => x.k === sel.id)?.tile : game.units.find((u) => u.id === sel.id)?.tile; if (tile == null) return;
    const [a, b] = roomY(), y = grid.center(tile)[1], at = (y - (cam.current || v).y) * v.k;
    if (at > a + 30 && at < b - 46) return;
    const y0 = lift.current ? lift.current.y0 : v.y, y1 = y - (a + b) / 2 / v.k; lift.current = { x: v.x, y0, y1, k: v.k }; glide(v.x, y1);
  }, [sheet, sel?.type, sel?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const goTo = (c) => { setSel({ type: 'castle', id: c.id }); setSortieOpen(false); glideTo(c.tile); };
  const myPrisoners = Object.values(game.generals).filter((g) => g.status === 'prisoner' && g.captor === pid);
  const freeIn = (c) => Object.values(game.generals).filter((g) => g.status === 'free' && g.castle === c.id && !isRuler(g)); // 옛 군주는 신하가 되지 않으므로 빼고
  const Help = ({ t }) => <button type="button" className="help-q" data-tip={t} aria-label="도움말">?</button>;
  // 능력치: 85 이상 금색, 95 이상 주황 굵게
  const St = ({ k, v, use }) => <span className={[v >= 95 ? 'stat-top' : v >= 90 ? 'stat-90' : v >= 80 ? 'stat-high' : '', use ? 'stat-use' : ''].join(' ').trim() || undefined}>{k}{v}</span>;
  // 특성: 이름+등급(Ⅰ~Ⅲ), 마우스를 올리면 효과
  // 특성 꼬리표: 마우스를 올리거나(PC) 누르면(폰) 효과가 펼쳐짐 — 다시 누르면 접힘
  const Traits = ({ g }) => ((g.traits || []).length ? <span className="traits">{g.traits.map((tr) => (
    <span key={tr[0]} className={`trait t${tr[1]}`} data-tip={`${tr[0]} ${TIER_NAME[tr[1]]} — ${tdesc(tr[0], tr[1])}`} role="button" tabIndex={0}>{tlabel(tr)}</span>))}</span> : null);
  // use: 부대·성에서 이 장수의 어느 능력이 쓰이는지 (usedBy) → 그 능력에 바탕색 · tip: 누르면 네 능력이 어디에 얼마나 쓰이는지
  const Stats = ({ g, keys = ['war', 'lead', 'intel', 'pol'], traits = true, use = null, tip: tp = false }) => <span className="stats" {...(tp ? { 'data-tip': abilityTip(game, g), role: 'button', tabIndex: 0 } : {})}>{keys.map((k) => <St key={k} k={{ war: '무', lead: '통', intel: '지', pol: '정' }[k]} v={g[k]} use={use?.[k] === g.id} />)}{traits && <Traits g={g} />}</span>;
  // 장수 카드: 1줄 이름(+담당), 2줄 능력치, 3줄 특성·전법
  const GenCard = ({ g, pick = false, use = null }) => { const tn = tacticName(g); return (
    <div className="gen-main">
      <div className="gen-top"><b data-tip={pick ? undefined : `${g.name} · 공적 ${fmtTroops(g.merit || 0)}${nextMerit(g) ? ` — ${fmtTroops(nextMerit(g))}이면 특성을 하나 익히거나 올림 (적 병사를 쓰러뜨리거나 내정을 맡으면 쌓임)` : ' — 더 익힐 수 없음'}`}>{g.ruler ? '♛ ' : ''}{g.name}</b><Job g={g} />{game.handGens && (game.traitOffers || []).some((o) => o.gid === g.id) && (pick ? <span className="offer-dot" title="새 특성을 익힐 수 있어요">✨</span> : <button className="xs offer-badge" title="새 특성을 익힐 수 있어요" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOfferPick(null); setOfferGid(g.id); }}>✨ 새 특성</button>)}</div>
      <div className="gen-line"><Stats g={g} traits={false} use={use} tip={!pick} /></div>
      <div className="gen-line"><Traits g={g} />{tn && <span className="tac" data-tip={tacticTip(g)} role="button" tabIndex={0}>「{tn}」</span>}{ITEMS[g.item] && <span className="it-chip" data-tip={`보물 「${itemName(game, g.item)}」 — ${itemText(g.item)}`} role="button" tabIndex={0}>{ITEMS[g.item].icon} {itemName(game, g.item)}</span>}{g.bro && brosOf(game, g).some((x) => x.nation === g.nation) && <span className="bro-chip" data-tip={`의형제 ${brosOf(game, g).filter((x) => x.nation === g.nation).map((x) => x.name).join('·')} — 같은 부대에 있으면 공격·방어 +8%`} role="button" tabIndex={0}>🤝 의형제</span>}</div>
    </div>); };
  const SortBar = ({ v, set }) => { const i = Math.max(0, GSORT.findIndex(([k]) => k === v)); return <button className="xs gsort" aria-label={`장수 줄 세우기: ${GSORT[i][1]} 높은 순`} title="누를 때마다 종합 → 무력 → 통솔 → 지력 → 정치 순으로 바뀝니다" onClick={(e) => { e.preventDefault(); set(GSORT[(i + 1) % GSORT.length][0]); }}>{GSORT[i][1]} 높은 순 ▾</button>; };
  // 지금 맡은 내정 (그 성 담당이면 배지)
  const jobOf = (g) => { const c = g.castle !== null && g.castle !== undefined ? game.castles[g.castle] : null; if (!c) return null; return Object.keys(ROLES).find((r) => jobGen(game, c, r)?.id === g.id) || null; };
  const facPanel = (c) => {
    const free = slotsOf(c) - usedSlots(c), pass = c.kind === 'pass', rec = free > 0 && !c.build ? buildPlan(game, grid, pid, (x) => (threats.get(x.id) || []).reduce((a, u) => a + u.troops, 0)).find((x) => x.c.id === c.id)?.k : null;
    return <div className="fac">
      <div className="stat-tiles fac-sum">
        {!pass && <div><small>금/순</small><b>+{fmtGold(goldOf(game, c))}</b></div>}
        {!pass && <div data-tip={`가을 수확 ${fmtTroops(harvestOf(game, c))}${foodMake(game, c) ? ` · 둔전에서 순마다 ${fmtTroops(foodMake(game, c))}` : ' · 둔전을 지으면 순마다 들어옵니다'}`}><small>병량</small><b>{foodMake(game, c) ? `+${fmtTroops(foodMake(game, c))}` : `가을 ${fmtTroops(harvestOf(game, c))}`}</b></div>}
        {!pass && <div data-tip={c.troops >= c.pop * 250 ? `성에 병사가 넉넉해(${fmtTroops(c.pop * 250)} 이상) 자원병이 멈췄어요. 부대로 내보내면 다시 모입니다. 병영은 성이 차 있어도 늘어요` : '순마다 저절로 모이는 병사. 인구와 징병 담당의 통솔에 따라 달라집니다'}><small>자원병/순</small><b>{volOf(game, c) ? `+${fmtTroops(volOf(game, c))}` : '꽉 참'}</b></div>}
        <div><small>성벽</small><b>{Math.round((c.dur / Math.max(1, c.maxDur)) * 100)}%</b></div>
      </div>
      {!pass && <div className="fac-jobs">{Object.entries(ROLES).map(([r, label]) => { const g = jobGen(game, c, r); return <span key={r} className={g ? '' : 'none'} data-tip={r === 'draft' ? `징병 담당 — 통솔이 높은 장수가 맡아 통솔 1에 3명씩 순마다 더 모읍니다${g ? `\n${g.name} 통솔 ${g.lead} → 자원병 +${g.lead * 3}명` : ''}` : `${label} 담당 — 정치가 높은 장수가 맡아 정치 1에 0.5%씩 더 거두고, 순마다 ${label}도 자랍니다${g ? `\n${g.name} 정치 ${g.pol} → ${r === 'farm' ? '수확' : '금'} +${Math.round(g.pol * 0.5)}%` : ''}`}><em>{JOB_ICON[r]} {label}{g ? <i>+{r === 'draft' ? `${g.lead * 3}명` : `${Math.round(g.pol * 0.5)}%`}</i> : null}</em>{g ? <b><small>{r === 'draft' ? `통${g.lead}` : `정${g.pol}`}</small> {g.name}</b> : <small>장수 없음</small>}</span>; })}</div>}
      {c.perk && <div className="fac-perk">✨ 특산 <b>{PERKS[c.perk]}</b> — {fixJosa(`${BUILDINGS[c.perk].name}을(를) 지으면 효과 1.5배`)}</div>}
      {c.founding ? <div className="fac-now">🔨 새 도시 공사 중 — {c.founding}순 남음</div> : c.build ? <div className="fac-now"><span>🔨 {BUILDINGS[c.build.type].icon} <b>{BUILDINGS[c.build.type].name} {lv(c, c.build.type) + 1}단계</b> — {c.build.left}순 남음</span>{!playing && <button className="sm" onClick={async () => { if (await uiConfirm(fixJosa(`${c.name}의 ${BUILDINGS[c.build.type].name} 공사를 그만둘까요?\n들인 금 ${fmtGold(buildCost(game, c, c.build.type))} 가운데 절반(${fmtGold(Math.round(buildCost(game, c, c.build.type) * 0.5))})만 돌아와요.`), { ok: '그만두기', cancel: '계속 짓기' })) act((s) => cancelBuild(s, c.id)); }}>그만두기</button>}</div>
        : <div className="fac-slots"><span className="pips">{Array.from({ length: slotsOf(c) }, (_, i) => <i key={i} className={i < usedSlots(c) ? 'on' : ''} />)}</span>{free > 0 ? `지을 자리 ${free}칸` : '자리가 다 찼어요 — 하나를 헐면 다른 것을 지을 수 있어요'}</div>}
      {Object.entries(BUILDINGS).filter(([k, b]) => (!pass || k === 'wall' || k === 'clinic') && (!b.port || c.port)).map(([k, b]) => {
        const n = lv(c, k), why = canBuild(game, c, k), m = c.perk === k ? 1.5 : 1, cost = buildCost(game, c, k);
        return <div key={k} className={'fac-row' + (rec === k ? ' rec' : '') + (n ? ' has' : '')}>
          <span className="fac-ic">{b.icon}</span>
          <span className="fac-tx"><b>{b.name}<span className="pips">{[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : c.build?.type === k && i === n + 1 ? 'now' : ''} />)}</span>{c.perk === k && <em className="fac-tag">특산</em>}{rec === k && <em className="fac-tag rec">추천</em>}</b>
            <small>{n ? b.fx(n * m) : b.fx(m)}</small>{n > 0 && n < 3 && <small className="next">다음 단계 — {b.fx((n + 1) * m)}</small>}<small className={'top' + (n >= 3 ? ' on' : '')}>{n >= 3 ? '★ ' : '3단계 덤: '}{b.top}</small></span>
          {!playing && (n >= 3 || (free <= 0 && n > 0) ? (free <= 0 && !c.build ? <button className="sm raze" onClick={() => act((s) => razeOne(s, c.id, k))}>헐기</button> : <span />) : free > 0 && !c.build ? <button className={'sm' + (rec === k ? ' primary' : '')} disabled={!!why} title={why || ''} onClick={() => act((s) => startBuild(s, c.id, k))}>{n ? '올리기' : '짓기'}<small>금 {fmtGold(cost)}</small></button> : <span />)}
        </div>;
      })}
    </div>;
  };
  const JOB_ICON = { farm: '🌾', trade: '💰', draft: '💂' };
  const Job = ({ g }) => { const r = jobOf(g); return r ? <span className="job-badge" title={`${ROLES[r]} 담당`}>{JOB_ICON[r]}{ROLES[r]}</span> : null; };
  const Face = ({ g, size = 34, col = '#fff' }) => <img src={portraitURL(g, col)} alt="" width={size} height={size} style={{ verticalAlign: 'middle', marginRight: 4, borderRadius: '50%' }} />;
  const TAC_KIND = { atk: '들이침', fire: '불 계략(옆 적까지 · 비 오면 약하고 바람 불면 셈)', shout: '호통(둘레 2칸 적 사기↓ · 하루 멈춤)', scare: '흔드는 계략(적 사기 크게↓)', guard: '사흘 동안 받는 피해 −40%' };
  const SLOT = { war: '무력', lead: '통솔', intel: '지력' };
  const tacticTip = (g) => {
    const un = uniqueOf(g);
    if (un) return `「${un[0]}」 고유 전법(${SLOT[slotOf(un[1])]}) — ${TAC_KIND[un[1]] || un[1]}${un[1] === 'guard' || un[1] === 'scare' ? '' : slotOf(un[1]) === 'intel' ? ` · 계략의 힘 ×${un[2]}` : ` · 피해 ×${un[2]}`} · 적 사기 −${un[3]}\n싸우는 날마다 25%로 먼저 쓰고, 쓰고 나면 나흘 쉽니다`;
    const tn = tacticName(g); if (!tn) return '';
    return { 돌격: `「돌격」 — 무력 70부터 · 그날 피해 두 배\n평지의 기마는 기마돌격(×2.2), 험한 땅에서는 일제사격(×1.9) · 하루 ${Math.round(tacRate(g.war) * 100)}%`, 방원진: `「방원진」 — 통솔 70부터 · 이틀 동안 받는 피해 −40%\n사기가 꺾였을 때는 독려(둘레 부대 사기 +15) · 하루 ${Math.round(tacRate(g.lead) * 100)}%`, 화계: `「화계」 — 지력 70부터 · 내 병사가 적어도 큰 군대일수록 많이 태움\n비 온 강가는 수공, 산은 낙석, 눈밭은 기습, 성에는 땅굴 · 하루 ${Math.round(tacRate(g.intel) * 100)}%` }[tn] || '';
  };
  const tacticName = (g) => {
    const un = uniqueOf(g);
    if (un) return `${un[0]}★`;
    const [k, v] = [['war', g.war], ['lead', g.lead], ['intel', g.intel]].sort((a, b) => b[1] - a[1])[0];
    return v < 70 ? null : { war: '돌격', lead: '방원진', intel: '화계' }[k];
  };

  // 적 성이나 적 부대를 눌렀을 때: 치러 가기 가장 나은 내 성과 승산 — 누르면 그 성의 출진 창이 목표까지 골라진 채 열림
  const strike = useMemo(() => {
    if (playing || game.spectator || game.over) return null;
    const kind = selCastle ? 'castle' : 'unit', T = selCastle || selUnit; if (!T) return null;
    if (kind === 'castle' ? T.owner === pid || !enemy(game, pid, T.owner) || !knownGuard(game, grid, T) : T.nation === pid || T.routed || !enemy(game, pid, T.nation)) return null;
    return bestStrike(game, grid, kind, T.id) || { none: true };
  }, [calmGame, sel?.type, sel?.id, playing]); // eslint-disable-line react-hooks/exhaustive-deps
  const strikeGo = (x, kind, id) => { setAim0({ kind, id, n: x.n }); setSel({ type: 'castle', id: x.m.id }); setSortieOpen(true); setSheet(true); };
  const strikeRow = (kind, id) => {
    if (!strike) return null; if (strike.none) return kind === 'castle' ? <div className="castle-note muted">가까운 내 성에 나갈 장수나 병력이 없어요</div> : null;
    const g = GRADES[strike.od.g]; return (
      <button className="castle-strike" onClick={() => strikeGo(strike, kind, id)}>
        <span><b>⚔️ {strike.m.name}에서 치기</b><small>{strike.days <= 1 ? '바로 앞' : `${strike.days}일 거리`} · 보낼 병력 {fmtTroops(strike.n)}{strike.od.hit ? ` · 옆 ${game.castles[strike.od.hit.id].name} 조심` : strike.od.need ? ` · ${fmtTroops(strike.od.need)}이면\u00a0유리` : ''}</small></span>
        <i style={{ color: g.c, borderColor: g.c }}>{g.t}</i>
      </button>);
  };
  const castleFog = !!selCastle && selCastle.owner !== pid && fogOn(game) && !sightOf(game, grid)[selCastle.tile]; // 안개 속 성: 장수·내정·시설은 가림
  const turnable = sel?.type === 'castle' && turnU?.c === sel.id ? game.units.find((u) => u.id === turnU.u && u.nation === pid && !(u.order?.kind === 'castle' && u.order.id === sel.id)) : null;
  // 기록 한 줄의 색: 누가 당했는지까지 봄 (예전엔 「함락」이면 내가 빼앗은 것도 빨갰음)
  const logTone = (l) => {
    const T = l.text, N = me.name;
    if (/함락했/.test(T)) return l.nations?.[0] === pid ? ' good' : ' alert';
    if (/전멸했|패주해/.test(T)) return T.includes(`${N}의 `) ? ' alert' : ' good';
    if (/에 사로잡/.test(T)) return T.includes(`${N}에 사로잡`) ? ' good' : ' alert';
    if (/멸망했|무너졌/.test(T)) return T.includes(N) ? ' alert' : ' good';
    if (/완공|등용 성공|등용했|우리 편|넘겼습니다|달성/.test(T)) return ' good';
    return /반란|떠났|끝났|끝냈|끝납|배신|잃었|의심|거절/.test(T) ? ' alert' : '';
  };
  // 사건 카드가 가리키는 자리: 그 무리가 보이면 무리, 안개 속이면 노리는 성
  const pingTile = (t) => { focusTile(t); pulses.current.push({ tile: t, t0: performance.now(), col: '#ff9d7a' }); draw(); };
  const eventTile = (ev) => { const u = ev.unit != null && game.units.find((x) => x.id === ev.unit); return u && (!fogOn(game) || sightOf(game, grid)[u.tile]) ? u.tile : ev.tile ?? null; };
  const hasSel = !!(selCastle || selUnit || selFort || selSite);
  const wxText = weatherText(wxMid ? { weather: { ...game.weather, kind: wxMid } } : game);
  const TAB_LIST = [['home', '🏯 세력'], ['diplo', '🤝 외교'], ['people', '🧑 인재'], ['log', '📜 기록'], ['help', '❓']];
  const panel = (
    <div className="h14-side">
      <div className="h14-tabs seg tabs-top" role="tablist">
        {TAB_LIST.map(([k, l], i) => (
          <button key={k} role="tab" aria-selected={!hasSel && tab === k} className={!hasSel && tab === k ? 'on' : ''} title={`${l} (단축키 ${i + 1})`} onClick={() => { setSel(null); setSortieOpen(false); setTab(k); }}>{l}</button>
        ))}
      </div>
      {selCastle && (
        <div className="card">
          <div className="ci-head">
            <h3>{selCastle.kind === 'pass' ? '⛩️' : '🏯'} {selCastle.capital ? '♛ ' : ''}{selCastle.name}</h3>
            <span className="ci-owner" style={{ '--oc': ownerColor(game, selCastle.owner) }}>{selCastle.owner !== null && selCastle.owner >= 0 ? game.nations[selCastle.owner].name : selCastle.bandit || '중립'}</span>
            {selCastle.port && <span className="ci-tag" title="여기서 나간 부대는 배로 바닷길을 갈 수 있습니다">⚓ 항구</span>}
            {selCastle.kind === 'pass' && <span className="ci-tag" title="수입은 없지만 성벽이 두꺼워 길목을 막음">관문</span>}
          </div>
          {(() => {
            const hidden = selCastle.owner !== pid && (fogOn(game) || troopsHidden(game)) && !sightOf(game, grid)[selCastle.tile];
            const durP = Math.round((selCastle.dur / Math.max(1, selCastle.maxDur)) * 100);
            return (
              <div className="stat-tiles">
                <div><small>수비병</small><b>{hidden ? (game.intel?.[selCastle.id] ? `~${fmtTroops(game.intel[selCastle.id][0])}` : '?') : fmtTroops(selCastle.troops)}</b><small>{hidden ? (game.intel?.[selCastle.id] ? `${Math.max(1, game.turn - game.intel[selCastle.id][1])}순 전` : '아직 못 봄') : `수용 ${fmtTroops(capOf(selCastle, game))}`}</small></div>
                {hidden ? <div><small>성벽</small><b>{game.intel?.[selCastle.id]?.[2] !== undefined ? `~${Math.round((game.intel[selCastle.id][2] / Math.max(1, selCastle.maxDur)) * 100)}%` : '?'}</b><small>{game.intel?.[selCastle.id]?.[2] !== undefined ? '그때 본 것' : '안개 속'}</small></div> : <div className={durP < 40 ? 'warn' : ''} title={`성벽 내구 ${Math.round(selCastle.dur)} / ${selCastle.maxDur}`}><small>성벽</small><b>{durP}%</b><small>{durP >= 100 ? '성함' : durP < 40 ? '많이 헐림' : '헐림'}</small></div>}
                {hidden ? <><div><small>인구</small><b>?</b><small>안개 속</small></div><div><small>수입</small><b>?</b><small>안개 속</small></div></> : selCastle.kind !== 'pass' ? <>
                  <div className={popGold(selCastle) < 0.8 ? 'warn' : ''} title="징병으로 인구가 줄면 금 수입도 줄어듭니다 (바닥나면 절반). 인구는 순마다 조금씩 다시 늘어납니다"><small>인구</small><b>{fmtTroops(Math.round(selCastle.pop) * 1000)}</b><small>{popGold(selCastle) < 0.995 ? `수입 ${Math.round(popGold(selCastle) * 100)}%로 줆` : '넉넉함'}</small></div>
                  {selCastle.owner !== null ? <div title="관할 땅: 지도에 흰색=내 관할, 빨강=아직 남의 것 (채울수록 금·병량·자원병↑, 매 순 저절로 몇 칸씩 넓어짐)"><small>수입</small><b>{fmtGold(castleIncome(game, grid, selCastle))}</b><small>땅 {Math.round(landShare(game, selCastle) * 100)}%</small></div> : <div><small>수입</small><b>-</b><small>중립</small></div>}
                </> : <><div><small>인구</small><b>-</b><small>관문</small></div><div><small>수입</small><b>-</b><small>길목</small></div></>}
              </div>
            );
          })()}
          {selCastle.owner === pid && threats.has(selCastle.id) && (() => {
            const q = peril(game, selCastle, threats.get(selCastle.id)), sg = besieged(game, grid, selCastle);
            return <div className={'castle-note' + (q.bad ? ' bad' : '')}>{sg ? '🏯 포위됨' : '⚠️ 근처에 적'} · 적 {fmtTroops(q.tot)}{sg ? (q.hold ? <> · 이대로면 <b>약 {q.hold}일</b> 버팁니다</> : ' · 한 달은 넘게 버팁니다') : q.bad ? ' — 수비보다 많아요' : ''}</div>;
          })()}
          {/* 여러 나라가 함께 치는 성: 떨어지면 누구 것이 되는지 */}
          {selCastle.hurt && (!fogOn(game) || sightOf(game, grid)[selCastle.tile]) && (() => {
            const l = Object.entries(selCastle.hurt).map(([n, v]) => [game.nations[n], v]).sort((a, b) => b[1] - a[1]), sum = l.reduce((a, [, v]) => a + v, 0) || 1, pct = (v) => Math.round((v / sum) * 100); if (l.length < 2 || pct(l[1][1]) < 3) return null;
            return (
              <div className="castle-note hurt">
                <div className="hurt-h"><span>⚔️ 깎은 몫</span><small>성이 떨어지면 많이 깎은 나라가 차지</small></div>
                <div className="hurt-bar">{l.map(([n, v]) => <i key={n.id} style={{ flex: `${v / sum} 1 0`, background: n.color }} />)}</div>
                <div className="hurt-l">{l.slice(0, 3).map(([n, v]) => <span key={n.id}><i style={{ background: n.color }} />{n.name} <b className={n.id === pid ? 'hl' : ''}>{pct(v)}%</b></span>)}</div>
              </div>
            );
          })()}
          {strikeRow('castle', selCastle.id)}
          {turnable && !playing && <button className="castle-turn" onClick={() => { act((s) => { const su = s.units.find((x) => x.id === turnable.id), r = orderNew(s, grid, su, 'castle', selCastle.id); if (r.ok) r.msg = orderText(s, su, 'castle', selCastle.id); return r; }); setTurnU(null); setSel({ type: 'unit', id: turnable.id }); setSheet(false); }}>↩️ {gensOf(game, turnable.gens)[0]?.name} 부대({fmtTroops(turnable.troops)})를 이 성으로</button>}
          {selCastle.owner === pid && !playing && !turnable && idleUnits(game, grid, pid, true).map((u) => [grid.dist(u.tile, selCastle.tile), u]).filter(([d, u]) => d <= (threats.has(selCastle.id) ? 4 : 2) * (grid.k || 1) && u.troops <= roomOf(selCastle, game)).sort((a, b) => a[0] - b[0]).slice(0, 2).map(([, u]) => (
            <button key={u.id} className="castle-turn" onClick={() => { const r = act((s) => { const su = s.units.find((x) => x.id === u.id), q = orderNew(s, grid, su, 'castle', selCastle.id); if (q.ok) q.msg = orderText(s, su, 'castle', selCastle.id); return q; }); if (r?.ok) { setSel(null); setSheet(false); } }}>🏯 곁의 {gensOf(game, u.gens)[0]?.name} 부대({fmtTroops(u.troops)}) 들이기</button>))}
          {selCastle.owner === pid && !playing && (
            <div className="col act-card">
              <button className="primary big-act" disabled={!castleGens.length || selCastle.troops + (selCastle.kind === 'pass' ? 0 : draftMax14(game, selCastle)) < 1500} onClick={() => { setAim0(null); setSortieOpen(true); }}>⚔️ 출진 <small>{castleGens.length ? `장수 ${castleGens.length}명 · ${selCastle.troops < 1500 ? '징병해서 나가기' : `병력 ${fmtTroops(selCastle.troops)}`}` : '장수 없음'}</small></button>
              <SortieSheet open={sortieOpen} aim0={aim0} onClose={() => { setSortieOpen(false); setAim0(null); }} castle={selCastle} game={game} grid={grid} pid={pid} gens={castleGens} act={act} toast={toast}
                row={(g, use) => <><Face g={g} size={38} col={me.color} /><GenCard g={g} pick use={use} /></>} onDone={(u) => { setSortieOpen(false); setAim0(null); setSel({ type: 'unit', id: u.id }); setSheet(false); glideWay(u); }} />
              {selCastle.kind !== 'pass' && (() => {
                const dm = draftMax14(game, selCastle);
                const inbound = (game.convoys || []).filter((v) => v.to === selCastle.id).length, fog = canScout(game), sg = fog && scoutFrom(game, selCastle), poor = selCastle.troops < SCOUT_TROOPS + 500;
                return (
                  <div className={'act-grid' + (fog ? ' fog' : '')}>
                    <button className="act-tile" onClick={() => setCmodal('draft')}><span>💂 징병</span><small>{dm >= 1000 ? `최대 ${fmtTroops(dm)}` : draftLeft14(game, selCastle) >= 1000 ? '금 부족' : '인구 부족'}</small></button>
                    <button className="act-tile" onClick={() => setCmodal('recv')}><span>🚚 병력 받기</span><small>{inbound ? `오는 중 ${inbound}` : '다른 성에서'}</small></button>
                    <button className="act-tile" onClick={() => setCmodal('build')}><span>🏗️ 내정·시설</span><small>{selCastle.build ? `🔨 ${BUILDINGS[selCastle.build.type].name} ${selCastle.build.left}순` : usedSlots(selCastle) < slotsOf(selCastle) ? `빈 자리 ${slotsOf(selCastle) - usedSlots(selCastle)}칸` : '자리 다 참'}</small></button>
                    <button className="act-tile half" onClick={() => setCmodal('fort')}><span>⛺ 야전 시설</span><small>망루·함정·진지</small></button>
                    {fog && <button className="act-tile half" disabled={!sg || poor} title="병사 1천을 딸려 보내면 알아서 다니며 안개를 걷고, 센 적은 피하고, 다 보면 돌아옵니다" onClick={() => { const r = act((s) => sendScout(s, grid, selCastle.id, sg.id)); if (r?.ok && r.unit) { setSel({ type: 'unit', id: r.unit.id }); setSheet(false); glideTo(r.unit.tile); } }}><span>🧭 정찰대</span><small>{!sg ? '장수 없음' : poor ? '병력 부족' : `병사 ${fmtTroops(SCOUT_TROOPS)}`}</small></button>}
                  </div>
                );
              })()}
              <CModal open={cmodal === 'draft'} title="💂 징병" onClose={() => setCmodal(null)}>
                <div style={{ fontSize: 13 }}>
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}><span>수비 <b>{fmtTroops(selCastle.troops)}</b>{draftMax14(game, selCastle) >= 1000 && <> → <b className="hl">{fmtTroops(selCastle.troops + Math.min(draftAmt, draftMax14(game, selCastle)))}</b></>}</span><small className="muted">보유 금 {fmtGold(me.gold)}<Help t={`1명당 ${draftCost(selCastle, game)}금. 뽑은 만큼 인구가 줄고 그 성 금 수입도 줄어요(인구가 바닥나면 절반). 이 성에서 지금 뽑을 수 있는 인구는 ${fmtTroops(draftLeft14(game, selCastle))}입니다.`} /></small></div>
                  {draftMax14(game, selCastle) < 1000 ? <p className="draft-none">{draftLeft14(game, selCastle) >= 1000 ? `금이 모자랍니다. 1천 명에 금 ${fmtGold(1000 * draftCost(selCastle, game))}이 듭니다.` : '더 뽑을 사람이 없습니다. 인구는 순마다 조금씩 다시 늘어납니다.'}</p> : <><Slider min={0} max={draftMax14(game, selCastle)} step={1000} value={Math.min(draftAmt, draftMax14(game, selCastle))} onChange={(v) => setDraftAmt(Math.floor(v / 1000) * 1000)} style={{ width: '100%' }} />
                  <div className="row draft-row">
                    <button className="sm" disabled={draftMax14(game, selCastle) < 1000} onClick={() => setDraftAmt(Math.floor(draftMax14(game, selCastle) / 2000) * 1000)}>절반</button>
                    <button className="sm" disabled={draftMax14(game, selCastle) < 1000} onClick={() => setDraftAmt(draftMax14(game, selCastle))}>최대 {fmtTroops(draftMax14(game, selCastle))}</button>
                    <button className="primary sm" style={{ marginLeft: 'auto' }} disabled={Math.min(draftAmt, draftMax14(game, selCastle)) < 100} onClick={() => { const r = act((s) => { const amt = Math.min(draftAmt, draftMax14(s, s.castles[selCastle.id])), q = draft14(s, selCastle.id, draftAmt); if (q.ok) noteDraft(s, selCastle.id, amt); return q; }); if (r?.ok) setCmodal(null); }}>💂 {fmtTroops(Math.min(draftAmt, draftMax14(game, selCastle)))} 징병 <small style={{ opacity: 0.85 }}>· 금 {fmtGold(Math.min(draftAmt, draftMax14(game, selCastle)) * draftCost(selCastle, game))}</small></button>
                  </div></>}
                </div>
              </CModal>
              <CModal open={cmodal === 'recv'} title={<>🚚 병력 받기<Help t="다른 내 성에서 장수 없이 병력만 받습니다. 수송대는 내 땅 길로 하루 1.5칸 가고, 이 성이 포위당하면 들어올 수 없어요." /></>} onClose={() => setCmodal(null)}>
                <div style={{ fontSize: 13 }}>
                    {besieged(game, grid, selCastle) ? <div style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4 }}>포위당해 수송대가 들어올 수 없습니다. 장수가 부대로 데리고 와야 합니다.</div> : <>
                      <div style={{ fontSize: 12, marginTop: 4 }}>받을 병력 {fmtTroops(sendAmt)} <small className="muted">(남은 자리 {fmtTroops(Math.max(0, capOf(selCastle, game) - selCastle.troops))})</small></div>
                      <Slider min={1000} max={30000} step={1000} value={sendAmt} onChange={(v) => setSendAmt(Math.floor(v / 1000) * 1000)} style={{ width: '100%' }} />
                      {(() => {
                        const donors = game.castles.filter((d) => d.owner === pid && d.id !== selCastle.id && d.troops >= 1500 && !(game.convoys || []).some((v) => v.from === d.id && v.to === selCastle.id)).map((d) => ({ d, dist: grid.dist(d.tile, selCastle.tile) })).sort((x, y) => x.dist - y.dist);
                        const allDon = donors.length, shownDon = donorsAll === selCastle.id ? donors : donors.slice(0, 5);
                        if (!donors.length) return <div className="muted" style={{ fontSize: 12.5 }}>{(game.convoys || []).some((v) => v.to === selCastle.id) ? '더 보낼 성이 없어요. 아래 수송대가 오고 있습니다.' : '병력을 보낼 만한 다른 내 성이 없어요 (병사 1,500명 이상이어야 보냅니다).'}</div>;
                        return <>{shownDon.map(({ d, dist }) => { const amt = Math.min(sendAmt, Math.floor((d.troops - 500) / 1000) * 1000); return (
                          <div key={d.id} className="row" style={{ justifyContent: 'space-between', alignItems: 'center', padding: '2px 0' }}>
                            <span>{d.name} <small className="muted">보유 {fmtTroops(d.troops)} · 약 {convoyDays(Math.ceil(dist * 1.15))}일</small></span>
                            <button className="sm" disabled={playing || amt < 1000} onClick={() => act((s) => sendTroops(s, grid, d.id, selCastle.id, amt))}>{fmtTroops(amt)} 받기</button>
                          </div>); })}
                          {allDon > 5 && <button className="sm" style={{ marginTop: 4 }} onClick={() => setDonorsAll(donorsAll === selCastle.id ? null : selCastle.id)}>{donorsAll === selCastle.id ? '접기' : `더보기 (+${allDon - 5}곳, 먼 순서)`}</button>}</>;
                      })()}
                    </>}
                  {(game.convoys || []).filter((v) => v.from === selCastle.id || v.to === selCastle.id).map((v, i) => <div key={i} className="muted" style={{ fontSize: 11 }}>🚚 {game.castles[v.from].name} → {game.castles[v.to].name} {fmtTroops(v.troops)} · {Math.max(0, v.arrive - absDay(game))}일 남음</div>)}
                </div>
              </CModal>
            </div>
          )}
          {castleFog ? <div className="castle-note muted">🌫️ 안개 속이라 장수·내정은 알 수 없어요. 부대나 정찰대를 가까이 보내면 보입니다</div> : <>
          <div className="sec-h row" style={{ justifyContent: 'space-between' }}><span>👥 장수 {castleGens.length}명</span>{castleGens.length > 1 && <SortBar v={gsort} set={setGsort} />}</div>
          {selCastle.owner !== null && selCastle.owner >= 0 && (() => { const st = castleStats(castleGens); return <Roles gens={castleGens} castle v={{ atk: st.atk * 110, def: st.def * 110, wit: st.wit }} />; })()}
          <div className="kv-free"><div className="gen-list">{castleGens.length ? shownGens.map((g) => (
              <div key={g.id} className="gen-row">
                <Face g={g} size={34} col={ownerColor(game, selCastle.owner)} />
                <GenCard g={g} use={castleGens.length > 1 ? usedBy(castleGens, true) : null} />
                {selCastle.owner === pid && !playing ? <button className="xs" title="다른 내 성으로 보내기 (지도에서 성을 누름)" onClick={() => { setSendGen(g.id); setSheet(false); toast(`${g.name}: 보낼 내 성을 지도에서 누르세요 (병력 ${fmtTroops(callAmt)} 데려감)`); }}>➡️</button> : <span />}
              </div>)) : <span className="muted">없음</span>}
              {castleGens.length > 3 && <button className="xs" style={{ marginTop: 4 }} onClick={() => setGenMore(genMore === selCastle.id ? null : selCastle.id)}>{genMore === selCastle.id ? '접기' : `더보기 (+${castleGens.length - 3}명)`}</button>}</div>
          </div></>}
          {(game.corps || []).filter((co) => co.cities.includes(selCastle.id)).map((co) => <div key={co.id} className="muted" style={{ fontSize: 12, marginTop: 4 }}>🎖️ {game.generals[co.leader]?.name} 군단이 맡은 도시입니다 (직접 출진도 가능)</div>)}
          {selCastle.kind !== 'pass' && selCastle.owner !== null && selCastle.owner !== pid && !castleFog && (
            <div className="sub-card">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}><b>🏛️ 내정</b></div>
              <div className="dev-lines">
                <div><span>🌾 농업</span><span className="dev-bar"><i style={{ width: `${Math.round((selCastle.farm / Math.max(1, selCastle.devMax)) * 100)}%` }} /></span><small>{selCastle.farm}/{selCastle.devMax} · 수확 {fmtTroops(harvestOf(game, selCastle))}/년</small></div>
                <div><span>💰 상업</span><span className="dev-bar"><i style={{ width: `${Math.round((selCastle.trade / Math.max(1, selCastle.devMax)) * 100)}%` }} /></span><small>{selCastle.trade}/{selCastle.devMax} · 금 +{fmtGold(goldOf(game, selCastle))}/순</small></div>
              </div>
            </div>
          )}
          {selCastle.owner === pid && freeIn(selCastle).length > 0 && (
            <div className="sub-card">
              <b>🧑‍🎓 재야 인재</b>
              {freeIn(selCastle).filter((g) => !castleGens.length || Math.round(recruitChance(game, g, pid, selCastle.id) * 100) >= 1).map((g) => (
                <div key={g.id} className="line-row">
                  <span className="line-tx inline"><Face g={g} /><b>{g.name}</b><small className="muted"><Stats g={g} traits={false} /></small></span>
                  <button className="sm" disabled={playing || g.tried === game.turn || !castleGens.length} onClick={() => act((s) => recruit(s, g.id, pid))}>등용 {Math.round(recruitChance(game, g, pid, selCastle.id) * 100)}%</button>
                </div>
              ))}
              {!castleGens.length && <div className="muted" style={{ fontSize: 11 }}>이 도시에 내 장수가 있어야 설득할 수 있습니다.</div>}
            </div>
          )}
          {selCastle.owner !== pid && selCastle.owner !== null && selCastle.capital && itemsOf(game, selCastle.owner).length > 0 && <div className="it-loot">🎁 이 도읍을 빼앗으면 보물 한 점: {itemsOf(game, selCastle.owner).map((k) => <span key={k} className="it-chip" data-tip={`「${itemName(game, k)}」 — ${itemText(k)}`} role="button" tabIndex={0}>{ITEMS[k].icon} {itemName(game, k)}</span>)}</div>}
          {selCastle.owner !== pid && selCastle.owner !== null && (
            <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
              {game.nations[selCastle.owner].name} · 우호 {Math.round(relOf(game, pid, selCastle.owner))}{pactOf(game, pid, selCastle.owner) ? ` · ${PACT[pactOf(game, pid, selCastle.owner).type]} 중` : ''}{selCastle.owner !== pid && guardsOf(game, selCastle.owner).filter((x) => x !== pid).length > 0 && <div style={{ color: 'var(--danger)', fontSize: 12 }}>🛡️ 치면 함께 싸울 나라: {guardsOf(game, selCastle.owner).filter((x) => x !== pid).map((x) => game.nations[x].name).join('·')}</div>}
              {!castleFog && freeIn(selCastle).length ? ` · 재야 ${freeIn(selCastle).length}명` : ''}
            </div>
          )}
          {selCastle.owner !== null && !castleFog && (selCastle.owner === pid || Object.keys(selCastle.bld || {}).length > 0) && (
            selCastle.owner === pid ? (
            <CModal open={cmodal === 'build'} title={<>🏗️ {selCastle.name} 내정·시설<Help t={`도시마다 지을 자리가 ${slotsOf(selCastle)}칸이고 한 단계가 한 칸입니다. 한 가지를 3단계까지 올리면 덤이 붙어요. 특산이 맞는 시설은 효과가 1.5배입니다. 농업·상업·징병 담당은 성에 머무는 장수 가운데 알맞은 사람이 알아서 맡습니다.`} /></>} onClose={() => setCmodal(null)}>
              {facPanel(selCastle)}
            </CModal>
            ) : (
            <div className="sub-card fac-view"><b>🏗️ 시설</b>{Object.entries(selCastle.bld || {}).filter(([k, n]) => BUILDINGS[k] && n > 0).map(([k, n]) => <span key={k} className="fac-chip" data-tip={`${BUILDINGS[k].name} ${n}단계 — ${BUILDINGS[k].fx(bl(selCastle, k))}`}>{BUILDINGS[k].icon} {BUILDINGS[k].name} <i>{n}</i></span>)}{selCastle.perk && <small className="muted">특산 {PERKS[selCastle.perk]}</small>}</div>
            )
          )}
          {selCastle.owner === pid && !playing && selCastle.kind !== 'pass' && (
            <CModal open={cmodal === 'fort'} title={<>⛺ 야전 시설 짓기<Help t="장수 없이 성 수비대가 이 성 관할의 내 땅(초록 칸)에 짓습니다. 도시마다 시설 4개(망루·함정은 2개씩)까지, 공격받는 중엔 못 지어요. 고른 뒤 지도에서 자리를 누르세요." /></>} onClose={() => setCmodal(null)}>
                  {Object.entries(FORTS).map(([k, f]) => (
                    <div key={k} className="line-row">
                      <span className="line-tx"><b>{f.icon} {f.name} <small className="muted">금 {fmtGold(f.cost)} · {f.days ? `${f.days}일` : '바로'}</small></b><small className="muted">{f.desc}</small></span>
                      <button className="sm" disabled={me.gold < f.cost} onClick={() => { setPlaceFort({ cid: selCastle.id, kind: k }); setCmodal(null); setSheet(false); toast(`${f.name} 지을 자리를 지도에서 누르세요`); }}>짓기</button>
                    </div>
                  ))}
            </CModal>
          )}
        </div>
      )}
      {selFort && (
        <div className="card">
          <h3 style={{ margin: '0 0 6px' }}>{FORTS[selFort.kind].icon} {FORTS[selFort.kind].name} <small className="muted">{game.nations[selFort.owner]?.name}</small></h3>
          <div className="kv">
            <span>내구</span><span>{Math.max(0, Math.round(selFort.hp))} / {selFort.maxHp}</span>
            <span>효과</span><span>{FORTS[selFort.kind].desc}</span>
            {selFort.left > 0 && <><span>공사</span><span>{selFort.left}일 남음</span></>}
          </div>
          {selFort.owner !== pid && <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>내 부대를 고른 뒤 이 시설을 누르면 부수러 갑니다.</div>}
        </div>
      )}
      {selUnit && (() => {
        const gs = gensOf(game, selUnit.gens), st = unitStats(game, selUnit);
        const tgt = selUnit.order ? (selUnit.order.kind === 'castle' ? game.castles[selUnit.order.id]?.name : selUnit.order.kind === 'unit' ? `${gensOf(game, unitById(selUnit.order.id)?.gens || [])[0]?.name || '?'} 부대` : '지정한 곳') : '없음';
        const days = pathDays(game, grid, selUnit);
        return (
          <div className="card">
            <h3 className="unit-h">⚑ {gs.map((g) => g.name).join('·')} 부대 <small className="muted">{selUnit.banner != null ? `${game.nations[selUnit.banner].name} 선봉대` : selUnit.band || selUnit.outlaw || game.nations[selUnit.nation].name}</small>{selUnit.siege && <span className="ci-tag" title="성벽을 5배로 깎지만 느리고 들판 싸움에 약함">⚙️ 공성병기</span>}</h3>
            {(() => { const hid = selUnit.nation !== pid && troopsHidden(game) && !sightOf(game, grid)[selUnit.tile]; const tp = Math.round((selUnit.troops / Math.max(1, selUnit.max)) * 100); return (
              <><div className="stat-tiles tri">
                <div><small>병력</small><b>{hid ? '?' : fmtTroops(selUnit.troops)}</b><span className="mini-bar"><i style={{ width: `${hid ? 0 : tp}%`, background: '#6fd37f' }} /></span></div>
                {selUnit.outlaw ? <div title="사기가 없어 꺾이지 않고 끝까지 싸웁니다"><small>사기</small><b>—</b><small>안 꺾임</small></div> : <div className={selUnit.morale < 30 ? 'warn' : ''} title="5 이하면 패주 · 내 땅에서 쉬면 +3/일, 진지 안 +6/일"><small>사기</small><b>{Math.round(selUnit.morale)}</b><span className="mini-bar"><i style={{ width: `${Math.round(selUnit.morale)}%`, background: '#5a8dee' }} /></span></div>}
                <div className={selUnit.cut || selUnit.cold ? 'warn' : ''}><small>보급</small><b>{selUnit.cut ? '끊김' : selUnit.cold ? '눈밭 추위' : '이어짐'}</b><small>{selUnit.cut || selUnit.cold ? '병력·사기 감소' : TERRAIN_NAME[grid.terrain[selUnit.tile]] || '\u00a0'}</small></div>
              </div>{gs.length > 0 && <Roles gens={gs} v={st} />}</>); })()}
            <div className="gen-list unit-gens">
              {gs.map((g) => (
                <div key={g.id} className="gen-row">
                  <Face g={g} size={44} col={game.nations[selUnit.banner ?? selUnit.nation].color} />
                  <GenCard g={g} use={gs.length > 1 ? usedBy(gs) : null} />
                  {selUnit.nation === pid && gs.length > 1 && !playing ? <button className="xs" title="이 장수를 떼어 병력을 나눠 옆 칸에 세움" onClick={() => act((s) => splitUnit(s, grid, selUnit.id, g.id))}>✂️</button> : <span />}
                </div>))}
            </div>
            <div className="kv">
              <span>목표</span><span>{selUnit.scout ? '🧭 스스로 정찰' : selUnit.march && !selUnit.order ? '🔁 다음 성을 찾는 중' : tgt}{days ? ` · ${days}일 거리` : ''}{(() => { const o = selUnit.nation === pid && selUnit.order && selUnit.order.kind !== 'tile' && selUnit.order.kind !== 'fort' ? oddsFor(game, grid, selUnit, selUnit.order.kind, selUnit.order.id) : null; return o && <> · <b style={{ color: GRADES[o.g].c }}>{GRADES[o.g].t}</b>{o.days ? <small className="muted"> ({selUnit.order.kind === 'castle' ? '빼앗는 데' : '이기는 데'} 약 {o.days}일)</small> : null}</>; })()}</span>
              {selUnit.nation === pid && selUnit.stuck >= 2 && selUnit.path.length > 0 && <><span>길</span><span className="bad">🚧 {selUnit.stuck}일째 막힘{(() => { const b = unitById(selUnit.jam); return b ? ` — 앞에 ${b.nation === pid ? '우리 ' : ''}${gensOf(game, b.gens)[0]?.name || '적'} 부대` : ''; })()}</span></>}
              {selUnit.queue?.length > 0 && <><span>경유지</span><span>{selUnit.queue.map((q, i) => `${i + 1}. ${q.kind === 'castle' ? (game.castles[q.id]?.owner === selUnit.nation ? `${game.castles[q.id]?.name} 입성` : `${game.castles[q.id]?.name} 공략`) : q.kind === 'unit' ? `${gensOf(game, game.units.find((x) => x.id === q.id)?.gens || [])[0]?.name || '적'} 부대 공격` : q.kind === 'fort' ? '시설 파괴' : '이동'}`).join(' → ')} <small className="muted">(최대 8개 · 목표가 사라지면 다음으로)</small></span></>}
            </div>
            {selUnit.nation !== pid && strikeRow('unit', selUnit.id)}
            {selUnit.nation === pid && !playing && (
              <>
                <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>지도를 눌러: 이동 · 공격 · 공략 · 입성</div>
                <div className="row" style={{ marginTop: 6, gap: 6 }}>
                  <button onClick={() => act((s) => { const u = s.units.find((x) => x.id === selUnit.id); const h = nearestCastle(s, grid, u.tile, pid); if (!h) return { ok: false, msg: '돌아갈 성이 없습니다.' }; const r = orderNew(s, grid, u, 'castle', h.id); if (r.ok) r.msg = orderText(s, u, 'castle', h.id); return r; })}>🏠 귀환</button>
                  <button onClick={() => act((s) => { const u = s.units.find((x) => x.id === selUnit.id); u.path = []; u.order = null; u.queue = []; delete u.scout; delete u.siteBack; delete u.march; return { ok: true, msg: `${gensOf(s, u.gens)[0]?.name} 부대가 그 자리에 멈춥니다` }; })}>✋ 정지</button>
                  <button className={selUnit.march ? 'primary' : ''} aria-pressed={!!selUnit.march} title="켜면 성을 빼앗은 뒤 지킬 병사를 남기고, 이길 만한 다음 성으로 스스로 나아갑니다. 지치거나 칠 곳이 없으면 가까운 성으로 돌아와요" onClick={() => act((s) => setMarch(s, selUnit.id, !selUnit.march))}>🔁 연속 진격{selUnit.march ? ' 켬' : ''}</button>
                  {canScout(game) && !selUnit.scout && <button title="못 본 땅으로 스스로 다니며 지도를 밝힙니다. 센 적은 피하고, 다 보면 가까운 성으로 돌아옵니다. 병사 3천 이하면 1.5배 빠름" onClick={() => act((s) => startScout(s, grid, s.units.find((x) => x.id === selUnit.id)))}>🧭 정찰</button>}
                </div>
                <div className="row" style={{ marginTop: 6, gap: 6, flexWrap: 'wrap' }}>
                  {!selUnit.siege && <button className="sm" disabled={me.gold < siegeCost(game, pid)} title="성벽 5배로 깎음 · 느려지고 들판 싸움에 약함 · 함락하면 부서짐" onClick={() => act((s) => buildSiege(s, selUnit.id))}>⚙️ 공성병기 만들기 {fmtGold(siegeCost(game, pid))}</button>}
                  {gs.length > 1 && <button className="sm" title="장수마다 한 부대씩, 병력을 똑같이 나눔" onClick={() => act((s) => splitAll(s, grid, selUnit.id))}>✂️ 모두 나누기 ({gs.length}부대)</button>}
                  {game.units.filter((o) => canMerge(game, grid, selUnit, o)).slice(0, 3).map((o) => <button key={o.id} className="sm" title="맞붙은 부대를 하나로: 장수를 섞으면 무력·통솔·지력 가운데 저마다 가장 높은 사람의 것을 쓰고, 부장 한 명마다 8%씩 더 세집니다" onClick={() => act((s) => { const u = s.units.find((v) => v.id === selUnit.id), w = s.units.find((v) => v.id === o.id); return mergeUnits(s, grid, u, w); })}>🤝 {gensOf(game, o.gens)[0]?.name} 부대와 합치기</button>)}
                </div>
                {(() => {
                  const building = (game.forts || []).find((f) => f.builder === selUnit.id && f.left > 0);
                  if (building) return <div style={{ fontSize: 12, marginTop: 6 }}>🔨 {FORTS[building.kind].icon} {FORTS[building.kind].name} 짓는 중 — {building.left}일 남음 (움직이면 취소)</div>;
                  return (
                    <div className="row" style={{ gap: 4, marginTop: 6, flexWrap: 'wrap' }}>
                      {Object.entries(FORTS).map(([k, f]) => {
                        const why = fortCheck(game, grid, selUnit, k);
                        return <button key={k} className="sm" disabled={!!why} title={why || f.desc} onClick={() => act((s) => startFort(s, grid, s.units.find((x) => x.id === selUnit.id), k))}>{f.icon} {f.name} {fmtGold(f.cost)}·{f.days}일</button>;
                      })}
                    </div>
                  );
                })()}
                <details className="tip-more"><summary>⛺ 진지·망루·목책·함정은?</summary><div className="muted">{Object.values(FORTS).map((f) => `${f.name}: ${f.desc}`).join(' · ')}. 목책 말고는 부대가 그 칸에 멈춰 지어야 합니다.</div></details>
              </>
            )}
          </div>
        );
      })()}
      {selSite && <SiteCard game={game} grid={grid} x={selSite} busy={playing || !!game.over} onSend={() => { const r = act((s) => sendToSite(s, grid, selSite.k)); if (r?.ok && r.unit) { setSel({ type: 'unit', id: r.unit.id }); setSheet(false); glideWay(r.unit); } }} />}
      {!selCastle && !selUnit && !selFort && !selSite && (
        <>
          {tab === 'home' && (
            <div className="card home-card" style={{ fontSize: 13 }}>
              {(() => {
                const gs = Object.values(game.generals).filter((g) => g.nation === pid && g.status === 'active');
                const foodTurns = use > 0 ? Math.floor(food / use) : 99;
                return (
                  <div className="stat-tiles two">
                    <div data-tip={`순마다 들어오는 금 (세금·상업 − 유지비) · 지금 ${fmtGold(me.gold)}`}><small>순마다 금</small><b>{inc >= 0 ? '+' : ''}{fmtGold(inc)}</b></div>
                    <div className={foodTurns < Math.min(turnsToHarvest, runLeft(game)) ? 'warn' : ''} data-tip={`병량 ${fmtTroops(food)} · 순마다 ${use >= 0 ? '−' : '+'}${fmtTroops(Math.abs(use))} · 수확까지 ${turnsToHarvest}순`}><small>병량 버팀</small><b>{foodTurns >= 99 ? '넉넉' : `${foodTurns}순`}</b></div>
                    <div data-tip={`성 수비와 나가 있는 부대를 합친 병력 · 장수 ${gs.length}명`}><small>병력</small><b>{fmtTroops(powerOf(game, pid))}</b></div>
                    <div data-tip={`우리 장수 ${gs.length}명 (녹봉 1명당 순마다 200)`}><small>장수</small><b>{gs.length}명</b></div>
                  </div>
                );
              })()}
              <WinPath game={game} grid={grid} />
              <Boons game={game} />
              {(() => {
                const idle = idleUnits(game, grid, pid);
                const list = [
                  me.alive && game.castles.filter((c) => c.owner === pid).length >= 3 && <button key="assault" className="qa" disabled={playing} title="이길 만한 적 성마다 부대를 짝지어 한꺼번에 내보냅니다. 버거운 성은 여럿이 함께 칩니다. 어디로 얼마나 가는지 먼저 보여 드려요" onClick={() => setAssaultOpen(true)}>🔥 총공격<small>이길 만한 성을 한꺼번에</small></button>,
                  frontPlan.length + genPlan.length > 0 && <button key="front" className="qa" disabled={playing} title={gather ? `결전의 성 ${gather.goal}까지 걸어서 가까운 우리 성(${gather.at})으로 병력과 장수를 모읍니다. 다른 성에는 지킬 만큼만 남기고, 들판에서 쉬는 부대도 함께 모입니다` : '적 성과 6칸보다 먼 내 성에서 2천(도읍 5천)씩만 남기고 나머지 병력을 가까운 전선 성으로 보냅니다. 장수가 모자란 전선 성에는 후방의 쉬는 맹장도 함께 보냅니다'} onClick={() => act((s) => sendFrontAll(s, grid))}>🚚 {gather ? '결전지로 모으기' : '후방에서 전선으로'}<small>{[frontPlan.length ? `병력 ${fmtTroops(frontPlan.reduce((a, m) => a + m.amt, 0))}` : '', genPlan.length ? `장수 ${genPlan.length}명` : ''].filter(Boolean).join(' · ')}</small></button>,
                  idle.length > 0 && <button key="home" className="qa" disabled={playing} title="들판에서 명령을 기다리는 부대가 저마다 가까운 내 성으로 돌아갑니다" onClick={() => act((s) => sendHome(s, grid, pid))}>🏠 쉬는 부대 성으로<small>{idle.length}곳 · {fmtTroops(idle.reduce((a, u) => a + u.troops, 0))}</small></button>,
                  (() => { const pl = draftAgainPlan(game), sum = pl.reduce((a, x) => a + x.amt, 0), done = me.draftPlan?.turn === game.turn, fr = draftFrontPlan(game, grid), fs = fr.reduce((a, x) => a + x.amt, 0); if (fs >= Math.max(10000, sum * 2)) return <button key="draftf" className="qa" disabled={playing} title="금이 넉넉할 때, 적과 가까운 성 여덟 곳까지 한 번에 징병합니다. 금 5만과 인구 4할은 남기고, 수확 때까지 병량이 버틸 만큼만 뽑습니다" onClick={() => act((s) => draftFront(s, grid))}>💂 전선에서 징병<small>{fr.length}개 성 {fmtTroops(fs)} · 금 {fmtGold(fr.reduce((a, x) => a + x.amt * draftCost(x.c, game), 0))}</small></button>; return (sum > 0 || done) && <button key="draft" className="qa" disabled={playing || !sum} title="지난번에 징병한 성들에서 같은 수만큼 한 번에 다시 뽑습니다. 금이 모자라면 같은 비율로 줄이고, 인구는 처음의 30%를 남깁니다" onClick={() => act((s) => draftAgain(s))}>💂 지난번처럼 징병<small>{sum ? `${pl.length}개 성 ${fmtTroops(sum)} · 금 ${fmtGold(pl.reduce((a, x) => a + x.amt * draftCost(x.c, game), 0))}` : done ? '이번 순엔 했음' : me.draftPlan ? '금·인구 모자람' : '먼저 성에서 징병'}</small></button>; })(),
                ].filter(Boolean);
                return list.length > 0 && <><div className="sec-h">⚡ 빠른 작업</div><div className="qa-grid">{list}</div></>; // 지금 쓸 수 있는 것만 보여 줌
              })()}
              {(() => {
                const plan = buildPlan(game, grid, pid, (x) => (threats.get(x.id) || []).reduce((a, u) => a + u.troops, 0)); let g0 = me.gold - 10000, k = 0, sum = 0; for (const p of plan) if (g0 >= p.cost) { g0 -= p.cost; k++; sum += p.cost; }
                const now = game.castles.filter((c) => c.owner === pid && c.build);
                return <><div className="sec-h">🏗️ 도시 시설{now.length > 0 && <small className="muted"> 공사 {now.length}곳</small>}</div><div className="qa-grid">
                  <button className="qa" disabled={playing || !k} title="도시마다 가장 이득인 시설을 골라 이득이 큰 곳부터 짓습니다 (금 1만은 남김)" onClick={() => act((s) => buildAll(s, grid, pid, 10000, 99, (x) => (threats.get(x.id) || []).reduce((a, u) => a + u.troops, 0)))}>🏗️ 추천대로 모두 짓기<small>{k ? `${k}곳 · 금 ${fmtGold(sum)}` : plan.length ? '금이 모자람' : '지을 자리 없음'}</small></button>
                  <button className={'qa' + (game.autoBuild ? ' on' : '')} disabled={playing} title="순이 끝날 때마다 금을 1만 2천 남기고 세 곳까지 추천대로 짓습니다" onClick={() => act((s) => { s.autoBuild = !s.autoBuild; return { ok: true, msg: s.autoBuild ? '이제 시설을 알아서 짓습니다 (순마다 세 곳까지)' : '시설을 직접 짓습니다' }; })}>{game.autoBuild ? '✅' : '⚙️'} 알아서 짓기<small>{game.autoBuild ? '켜짐 — 순마다 세 곳까지' : '꺼짐 — 누르면 켜짐'}</small></button>
                </div></>;
              })()}
              <details className="sec" open>
                <summary className="sec-h">🏯 내 성 {game.castles.filter((c) => c.owner === pid).length}곳 <small className="muted">눌러서 그 성으로</small></summary>
                {(() => {
                  const { list, threat, gn, gold, grave } = cityRows;
                  const H = ({ k, children }) => <th className={'sortable' + (csort === k ? ' on' : '')} onClick={() => setCsort(k)}>{children}{csort === k ? ' ▾' : ''}</th>;
                  return (
                    <table className="city-table">
                      <thead><tr><H k="name">도시</H><H k="troops">병력</H><H k="gens">장수</H><H k="gold">수입</H><H k="threat">위협</H></tr></thead>
                      <tbody>
                        {list.map((c) => { const th = threat(c); return (
                          <tr key={c.id} className="clickable" onClick={() => { goTo(c); }}>
                            <td>{c.kind === 'pass' ? '⛩️' : c.capital ? '♛' : ''}{c.port ? '⚓' : ''}{c.name}{(game.corps || []).some((co) => co.cities.includes(c.id)) ? ' 🎖️' : ''}{c.build ? ' 🔨' : ''}</td>
                            <td>{fmtTroops(c.troops)}</td>
                            <td>{gn(c)}</td>
                            <td>{c.kind === 'pass' ? '-' : fmtGold(gold(c))}</td>
                            <td className={grave(c) ? 'bad' : th ? 'warn' : 'muted'}>{th ? fmtTroops(th) : '·'}</td>
                          </tr>); })}
                      </tbody>
                    </table>
                  );
                })()}
              </details>
              <div className="sec-h">🏪 시장 · 개척</div>
              <div className="qa-grid three">
                <button className="qa" disabled={playing || me.gold < 10000} onClick={() => act((s) => trade(s, pid, 'buy', 10000))}>🌾 병량 사기<small>금 1만 → {fmtTroops(10000 * MARKET.buy)}</small></button>
                <button className="qa" disabled={playing || food < 10000} onClick={() => act((s) => trade(s, pid, 'sell', 10000))}>💰 병량 팔기<small>1만 → 금 {fmtGold(10000 * MARKET.sell)}</small></button>
                <button className="qa" disabled={playing || me.gold < FOUND_COST} onClick={() => { setFounding(true); setSheet(false); toast('지도에서 새 도시 자리를 누르세요.'); }}>🏗️ 새 도시<small>금 {fmtGold(FOUND_COST)} · {FOUND_TURNS}순</small></button>
              </div>
              <div className="sec">
                <div className="row sec-h" style={{ justifyContent: 'space-between' }}><span>📜 정책</span><small className="muted">{(me.policies || []).length}/{policySlots(game, pid)}칸 · {policyCost(game, pid) ? `펼칠 때 금 ${fmtGold(policyCost(game, pid))}, 순마다 ${fmtGold(POLICY_UPKEEP)}` : '변법: 금이 들지 않음'}</small></div>
                {Object.entries(POLICIES).map(([k, p]) => {
                  const on = (me.policies || []).includes(k), rec = !on && policyRec.includes(k);
                  return (
                    <div key={k} className={'pol-row' + (on ? ' on' : '')}>
                      <span className="pol-tx"><b>{p.icon} {p.name}{rec && <i className="tag pol-rec">추천</i>}</b><small className="muted">{p.desc}</small></span>
                      {on ? <button className="sm" disabled={playing} onClick={() => act((s) => dropPolicy(s, pid, k))}>거두기</button> : <button className="sm" disabled={playing || (me.policies || []).length >= policySlots(game, pid) || me.gold < policyCost(game, pid)} onClick={() => act((s) => adoptPolicy(s, pid, k))}>펼치기</button>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {tab === 'diplo' && (
            <div className="card" style={{ fontSize: 13 }}>
              {(() => {
                const e = envoyOf(game, pid);
                return (
                  <div className="gen-row dip-envoy">
                    {e.g ? <Face g={e.g} size={40} col={me.color} /> : <span className="dip-noface">🕊️</span>}
                    <span className="dip-etx"><b>{e.g ? <>🕊️ 사신 {e.g.name} <small className="muted">정치 {e.pol}</small></> : '🕊️ 사신으로 보낼 장수 없음'}</b>
                      <small>{e.g ? <>제안 성공률 <b className="hl">{e.bonus >= 0 ? '+' : '−'}{Math.abs(Math.round(e.bonus * 100))}%</b> · 친선 효과 <b className="hl">×{e.mult.toFixed(2)}</b></> : '정치 높은 장수가 성에 있으면 맡아요'}</small></span>
                  </div>
                );
              })()}
              {(() => {
                // 우리 나라 순위 (도시 수, 같으면 병력)
                const cityN = (id) => game.castles.filter((c) => c.owner === id && c.kind !== 'pass').length;
                const met = metNations(game, grid), ranked = game.nations.filter((n) => n.alive && !n.horde && (!met || met.has(n.id))).sort((a, b) => cityN(b.id) - cityN(a.id) || powerOf(game, b.id) - powerOf(game, a.id));
                const rk = ranked.findIndex((n) => n.id === pid) + 1;
                const pacts = (game.pacts || []).filter((x) => x.until > game.turn && (x.a === pid || x.b === pid));
                return (
                  <div className="diplo-head">
                    <div><b>🏆 {met && game.nations.some((n) => n.alive && !n.horde && !met.has(n.id)) ? '아는 나라 가운데' : '우리 순위'} {rk}위</b> <small className="muted">/ {ranked.length}나라 · 도시 {cityN(pid)} · 병력 {fmtTroops(powerOf(game, pid))}</small></div>
                    {game.rogue && (() => { const n = pacts.filter((x) => x.type !== 'vassal').length, M = pactMax(game); return <div className={'dip-cap' + (pactFull(game) ? ' full' : '')}>맺은 약조 <b>{n}/{M}</b><small>{pactFull(game) ? '가득 참 — 끝나야 새로 맺어요' : `난세에서는 ${M}곳까지`}</small></div>; })()}
                    <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                      {pacts.length ? pacts.map((x) => { const o = x.a === pid ? x.b : x.a; return <span key={o} className={'pact-pill ' + x.type}>{x.type === 'ally' ? '🤝' : x.type === 'guard' ? '🛡️' : x.type === 'vassal' ? '👑' : '🕊️'} {game.nations[o].name} {x.type === 'vassal' ? (x.a === pid ? '(우리 속국)' : '(종주국)') : PACT[x.type]}{x.type !== 'vassal' ? ` ${x.until - game.turn}순` : ''}</span>; }) : <small className="muted">맺은 약조 없음</small>}
                    </div>
                    {game.noPact > game.turn && <div className="dip-note">{CRISES.chaos.icon} 천하 대란 — {game.noPact - game.turn}순 동안 새 약조를 맺을 수 없어요</div>}
                    {!game.final && (() => { const w = fresh(game, pid); return w.length > 0 && <div className="dip-note">👁️ 이웃 나라들이 경계해요 — 새 속국 {w.length}곳 때문에 {Math.max(...w.map((p) => p.since)) + WARY - game.turn}순 동안 속국 요구가 잘 안 통해요</div>; })()}
                    {game.final?.boss && <div className="dip-note">{fixJosa(`⚔️ ${game.nations[game.final.head].name} ${game.final.even ? '결전' : '토벌'} — ${game.nations[game.final.head].name}은(는) 사신을 받지 않아요.${game.final.allies.length ? ' 함께하는 나라와 맺은 정전은 싸움이 끝날 때까지 저절로 이어져요' : ''}`)}</div>}
                    {game.final && !game.final.boss && <div className="dip-note">⚔️ 천하 결전 — {game.final.stage === 'war' ? '연합에 든 나라는 사신을 받지 않아요' : `${Math.max(0, game.final.at - game.turn)}순 안에 약조를 맺은 나라는 결전에 끼지 않아요. 힘이 우리 절반을 넘는 큰 나라는 사신을 받지 않아요`}</div>}
                    {game.league && <div style={{ marginTop: 6, color: 'var(--danger)', fontSize: 12, lineHeight: 1.5 }}>🛡️ 반{me.name} 연합: {game.league.members.map((id) => game.nations[id]?.name).join(' · ')} — 정전을 맺거나 우호 60을 넘기면 빠집니다</div>}
                  </div>
                );
              })()}
              {(() => {
              // 맞닿은 나라(내 성에서 12칸 안에 성이 있는 나라)를 위에, 멀리 있는 나라는 접어 둠
              const R12 = 12 * (grid.k || 1), mineC = game.castles.filter((c) => c.owner === pid);
              const met = metNations(game, grid), unmet = met ? game.nations.filter((n) => n.alive && !n.horde && !met.has(n.id)).length : 0;
              const others = game.nations.filter((n) => n.alive && !n.horde && n.id !== pid && (!met || met.has(n.id))).sort((a, b) => powerOf(game, b.id) - powerOf(game, a.id));
              const isNear = (n) => game.castles.some((c) => c.owner === n.id && mineC.some((m) => grid.dist(m.tile, c.tile) <= R12));
              const atWar = (n) => game.units.some((u) => (u.nation === n.id && u.order?.kind === 'castle' && game.castles[u.order.id]?.owner === pid) || (u.nation === pid && u.order?.kind === 'castle' && game.castles[u.order.id]?.owner === n.id));
              const near = others.filter(isNear), far = others.filter((n) => !isNear(n));
              const row = (n) => {
                const p = pactOf(game, pid, n.id), r = Math.round(relOf(game, pid, n.id));
                return (
                  <div key={n.id} className="dip-row" style={{ borderLeftColor: n.color }}>
                    <div className="row dip-top" style={{ justifyContent: 'space-between' }}>
                      <b><span className="chip" style={{ background: n.color }} /> {n.name}{!p && atWar(n) && <span className="pact-pill war" style={{ marginLeft: 6 }}>⚔️ 교전 중</span>}{inLeague(game, n.id) && <span className="pact-pill war" style={{ marginLeft: 6 }}>{game.final ? '⚔️ 결전' : '🛡️ 연합'}</span>}{game.final?.boss && game.final.ids.includes(n.id) && <span className="pact-pill war" style={{ marginLeft: 6 }}>⚔️ {game.final.even ? '결전' : '토벌 상대'}</span>}{game.final?.boss && game.final.allies.includes(n.id) && <span className="pact-pill ally" style={{ marginLeft: 6 }}>⚔️ 함께</span>}{p && <span className={'pact-pill ' + p.type} style={{ marginLeft: 6 }}>{p.type === 'ally' ? '🤝 동맹' : p.type === 'guard' ? '🛡️ 공동 방어' : p.type === 'vassal' ? (p.a === pid ? '👑 우리 속국' : '👑 우리 종주국') : '🕊️ 정전'}{p.type !== 'vassal' ? ` ${p.until - game.turn}순` : ''}</span>}</b>
                      <small className="muted">{game.castles.filter((c) => c.owner === n.id && c.kind !== 'pass').length}도시 · {fmtTroops(powerOf(game, n.id))}</small>
                    </div>
                    <div className="dip-rel"><span>우호 <b style={{ color: r >= 60 ? '#8fe0a0' : r >= 30 ? '#f0cf74' : '#ff9a8a' }}>{r}</b></span><i><em style={{ width: `${r}%`, background: r >= 60 ? '#6fd37f' : r >= 30 ? '#e8c35a' : '#e2655a' }} /></i></div>
                    <div className="row dip-acts">
                      <small className="dip-strat">{STRATS[n.strat] ? <span title={STRATS[n.strat].desc}>전략 {STRATS[n.strat].name}{n.focus !== null && n.focus !== undefined && game.nations[n.focus] ? `(${n.focus === pid ? '우리' : met && !met.has(n.focus) ? '모르는 나라' : game.nations[n.focus].name} 노림)` : ''}</span> : null}</small>
                      {giftSizes(game, pid, n.id).map((amt, i) => <button key={i} className="sm" disabled={playing || me.gold < amt} title={`우호 +${giftGain(game, pid, n.id, amt)}`} onClick={() => act((s) => gift(s, pid, n.id, amt))}>🎁 {fmtGold(amt)} (+{giftGain(game, pid, n.id, amt)})</button>)}
                      {p && p.type !== 'vassal' && p.until - game.turn <= RENEW_WINDOW && <button className="sm primary" disabled={playing || me.lastAsk?.[n.id] === game.turn} title="끝나기 전에 같은 약조를 이어 감" onClick={() => askPact(n, p.type, true)}>🔁 연장 요청 {Math.round(renewChance(game, pid, n.id) * 100)}% · 💰{fmtGold(pactCost(game, pid, n.id, p.type, true))} ({p.until - game.turn}순 남음)</button>}
                      {!p && Math.round(acceptChance(game, pid, n.id, 'ally') * 100) >= 1 && <button className="sm" disabled={playing || me.lastAsk?.[n.id] === game.turn || me.gold < pactCost(game, pid, n.id, 'ally')} title="받아들이면 예물로 금을 줍니다" onClick={() => askPact(n, 'ally')}>동맹 {Math.round(acceptChance(game, pid, n.id, 'ally') * 100)}% · 💰{fmtGold(pactCost(game, pid, n.id, 'ally'))}</button>}
                      {!p && Math.round(acceptChance(game, pid, n.id, 'truce') * 100) >= 1 && <button className="sm" disabled={playing || me.lastAsk?.[n.id] === game.turn || me.gold < pactCost(game, pid, n.id, 'truce')} title="받아들이면 예물로 금을 줍니다. 우리 성을 치는 중이거나 연합한 나라는 더 비쌉니다" onClick={() => askPact(n, 'truce')}>정전 {Math.round(acceptChance(game, pid, n.id, 'truce') * 100)}% · 💰{fmtGold(pactCost(game, pid, n.id, 'truce'))}</button>}
                      {(() => {
                        // 속국·항복: 힘 차이가 클 때만 버튼이 나옴
                        const asked = playing || me.lastAsk?.[n.id] === game.turn;
                        const vc = vassalChance(game, pid, n.id, grid), pc = protectChance(game, pid, n.id), sc = surrenderChance(game, pid, n.id, grid), rest = surrWait(game, pid, n.id);
                        const vs = p?.type === 'vassal' && p.a === pid ? VASSAL_WAIT - (game.turn - p.since) : 0, gc = !p && guardOk(game, grid, pid, n.id) ? acceptChance(game, pid, n.id, 'guard') : 0;
                        return <>
                          {gc >= 0.005 && <button className="sm" disabled={asked || me.gold < pactCost(game, pid, n.id, 'guard')} title="약한 나라끼리 맺는 약조(1년, 둘까지). 한쪽 성이 공격받으면 다른 쪽이 함께 싸웁니다. 우리도 6순 안에 도와야 하고, 안 도우면 깨집니다" onClick={() => askPact(n, 'guard')}>🛡️ 공동 방어 {Math.round(gc * 100)}% · 💰{fmtGold(pactCost(game, pid, n.id, 'guard'))}</button>}
                          {!p && vc >= 0.005 && <button className="sm" disabled={asked} title="받아들이면 서로 치지 않고, 순마다 금 수입의 15%를 바치며 우리 전쟁을 돕습니다" onClick={() => act((s) => demandVassal(s, pid, n.id, Math.random, grid))}>👑 속국 요구 {Math.round(vc * 100)}%</button>}
                          {sc >= 0.005 && <button className="sm" disabled={asked || rest > 0} title="받아들이면 도시·장수·부대가 모두 우리 것이 됩니다. 큰 나라일수록 버티고, 거절당하면 6순 뒤에 다시 권할 수 있습니다" onClick={() => act((s) => urgeSurrender(s, pid, n.id, Math.random, grid))}>🏳️ 항복 권유 {rest > 0 ? `${rest}순 뒤` : `${Math.round(sc * 100)}%`}</button>}
                          {vs > 0 && <small className="muted">항복 권유는 {vs}순 뒤부터</small>}
                          {!p && pc >= 0.005 && lordOf(game, pid) === null && <button className="sm" disabled={asked} title="그 나라가 우리를 치지 않게 되고, 순마다 금 수입의 15%를 바칩니다" onClick={async () => { if (await uiConfirm(`${n.name}의 속국이 될까요? 순마다 금 수입의 15%를 바칩니다. 우리가 종주국 힘의 60%를 넘으면 조공을 올리거나 성을 내놓으라고 할 수 있습니다.`)) act((s) => askProtection(s, pid, n.id)); }}>🙇 속국 되기 {Math.round(pc * 100)}%</button>}
                          {p?.type === 'vassal' && p.b === pid && <button className="sm danger" disabled={playing} onClick={async () => { if (await askIndep()) act((s) => declareIndependence(s, pid)); }}>⚔️ 독립 선언</button>}
                        </>;
                      })()}
                    </div>
                  </div>
                );
              };
              return <>
                <div className="sec-h">🗺️ 맞닿은 나라 {near.length} <small className="muted">내 성에서 12칸 안</small></div>
                {near.length ? near.map(row) : <div className="muted" style={{ fontSize: 12 }}>없음</div>}
                {far.length > 0 && <details className="sec dip-far"><summary className="sec-h">🌍 멀리 있는 나라 {far.length}</summary>{far.map(row)}</details>}
                {unmet > 0 && <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>🌫️ 아직 만나지 못한 나라 {unmet}곳. 그 나라의 성이나 부대를 보면 사신을 보낼 수 있어요.</div>}
              </>;
              })()}
              <details className="dip-help"><summary>❓ 약조와 친선은 어떻게 되나요?</summary>
                <ul>
                  <li><b>동맹</b>(1년)·<b>정전</b>(반년) 중에는 서로 칠 수 없습니다. 끝나기 3순 전과 끝날 때 알려 드려요.</li>
                  <li><b>공동 방어</b>(1년)는 약한 나라끼리 맺고, 공격받으면 함께 싸웁니다.</li>
                  <li>💰는 받아들일 때만 내는 예물, 🎁는 친선 선물이고 괄호 안이 오르는 우호입니다.</li>
                  <li>도시를 빼앗으면 우호가 크게 떨어집니다.</li>
                </ul>
              </details>
            </div>
          )}
          {tab === 'people' && (
            <div className="card" style={{ fontSize: 13 }}>
              {!game.spectator && <button className={'qa gen-auto' + (game.handGens ? '' : ' on')} disabled={playing} title="장수가 공적을 쌓으면 저마다 어울리는 특성을 익히고, 보물은 순마다 가장 잘 쓸 장수에게 갑니다" onClick={() => { setPref('handGens', !game.handGens); act((s) => { s.handGens = !s.handGens; if (!s.handGens) { answerAll(s); tidyItems(s); } return { ok: true, msg: s.handGens ? '이제 새 특성과 보물 임자를 직접 고릅니다' : '이제 장수들이 특성과 보물을 알아서 챙깁니다' }; }); }}>{game.handGens ? '⚙️' : '✅'} 알아서 키우기<small>{game.handGens ? '꺼짐 — 새 특성은 할 일에서 직접 고름' : '켜짐 — 특성도 보물도 알맞게, 손댈 것 없음'}</small></button>}
              {(() => {
                const mine = Object.values(game.generals).filter((g) => g.nation === pid && g.status === 'active').sort((a, b) => gsortKey(gsort)(b) - gsortKey(gsort)(a));
                const list = peopleAll ? mine : mine.slice(0, 8);
                return (
                  <details className="my-gens" open={myGensOpen} onToggle={(e) => setMyGensOpen(e.currentTarget.open)}>
                    <summary><b>👥 내 장수 {mine.length}명</b> <small className="muted">눌러서 그 장수가 있는 곳으로</small></summary>
                    <SortBar v={gsort} set={setGsort} />
                    {list.map((g) => { const c = g.castle != null ? game.castles[g.castle] : null, u = g.unit != null ? game.units.find((x) => x.id === g.unit) : null; return (
                      <div key={g.id} className="gen-row clickable" role="button" tabIndex={0} onClick={() => { if (u) { setSel({ type: 'unit', id: u.id }); focusTile(u.tile); } else if (c) goTo(c); }}>
                        <Face g={g} size={34} col={me.color} />
                        <GenCard g={g} />
                        <small className="muted gen-where">{u ? `⚑ 출진 중` : c ? c.name : ''}</small>
                      </div>); })}
                    {mine.length > 8 && <button className="xs" style={{ marginTop: 4 }} onClick={() => setPeopleAll((v) => !v)}>{peopleAll ? '접기' : `모두 보기 (+${mine.length - 8}명)`}</button>}
                  </details>
                );
              })()}
              {game.items && (() => { const L = itemsOf(game, pid); return (
                <details className="sec my-items">
                  <summary className="sec-h"><span>🎁 보물 {L.length}점 <small className="muted">{L.length ? (game.handGens ? '누가 지닐지 직접 고름' : '가장 잘 쓸 장수가 지님') : ''}</small></span><Help t="지닌 장수의 능력치와 특성이 올라요. 적의 도읍을 빼앗거나, 보물을 지닌 장수를 사로잡거나, 나라를 무너뜨리면 얻습니다. 이름난 적장을 쓰러뜨려도 나와요. 우리 장수가 사로잡히면 보물도 빼앗깁니다." /></summary>
                  {!L.length && <div className="muted" style={{ fontSize: 13 }}>아직 없어요. 다른 나라의 도읍을 빼앗으면 하나를 얻습니다.</div>}
                  {L.map((k) => { const g = game.generals[game.items[k].g]; return (
                    <div key={k} className="cd-row it-row"><span className="cd-ic r3" style={{ background: '#7a5a1e' }}>{ITEMS[k].icon}</span><span><b>{itemName(game, k)}</b><small className="hl">{itemText(k)}</small><small className="muted">{g ? fixJosa(`${g.name}이(가) 지님`) + (game.items[k].pin && !game.handGens ? ' · 손수 줌' : '') : '창고에 있음'}</small></span>{!playing && <button className="sm" onClick={() => setItemPick(k)}>{g ? '바꾸기' : '주기'}</button>}</div>); })}
                </details>); })()}
              {(() => {
                const cand = Object.values(game.generals).filter((g) => g.tried !== game.turn && !isRuler(g) && ((g.status === 'free' && game.castles[g.castle]?.owner === pid) || (g.status === 'prisoner' && g.captor === pid)) && recruitChance(game, g, pid, g.status === 'free' ? g.castle : undefined) >= 0.01);
                return (
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                    <span className="muted">순이 끝나면 저절로 등용을 권하는 재야·포로 <b style={{ color: 'var(--text)' }}>{cand.length}명</b></span>
                  </div>
                );
              })()}
              <b>⛓️ 포로</b>
              {!myPrisoners.length && <div className="muted">없음</div>}
              {myPrisoners.map((g) => (
                <div key={g.id} style={{ padding: '4px 0', borderBottom: '1px solid var(--line)' }}>
                  <div><Face g={g} size={28} /> {g.name} <small className="muted">({game.nations[g.nation]?.name || '재야'}){g.heldAt != null && game.castles[g.heldAt] ? ` · ${game.castles[g.heldAt].name}에 갇힘(등용하면 그 성에서 일함)` : ''} <Stats g={g} /></small></div>
                  <div className="row" style={{ gap: 4 }}>
                    {isRuler(g) ? <small className="muted">군주라 등용 불가</small> : Math.round(recruitChance(game, g, pid) * 100) >= 1 && <button className="sm" disabled={playing || g.tried === game.turn} onClick={() => act((s) => recruit(s, g.id, pid))}>등용 {Math.round(recruitChance(game, g, pid) * 100)}%</button>}
                    <button className="sm" disabled={playing} onClick={() => act((s) => release(s, g.id))}>{isRuler(g) && !game.nations[g.nation]?.alive ? '석방 (은거)' : '그냥 석방 (우호+)'}</button>
                    <button className="sm danger" disabled={playing} onClick={() => act((s) => execute(s, g.id))}>처단</button>
                  </div>
                  {game.nations[g.nation]?.alive && (() => {
                    const val = ransomValue(g), purse = Math.floor(game.nations[g.nation].gold / 1000) * 1000;
                    if (purse < 1000) return <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>💰 {game.nations[g.nation].name}에 금이 없어(금 {fmtGold(game.nations[g.nation].gold)}) 지금은 몸값을 낼 수 없습니다.</div>;
                    // 상대가 가진 금보다 비싸게는 못 부름 (넘으면 0%) — 슬라이더도 상대 금까지만
                    const top = Math.max(1000, Math.min(Math.round(val * 2 / 1000) * 1000, purse)), price = Math.min(ransomAsk[g.id] ?? Math.min(val, purse), top);
                    const ch = ransomChance(game, g, price);
                    return (
                      <div style={{ marginTop: 4 }}>
                        <div style={{ fontSize: 12 }}>💰 몸값 {fmtGold(price)} <small className="muted">· 받아들일 확률 {Math.round(ch * 100)}% · 가치 약 {fmtGold(val)} · {game.nations[g.nation].name} 금 {fmtGold(game.nations[g.nation].gold)}{purse < val ? ' (가치만큼은 못 냄)' : ''}</small></div>
                        <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'nowrap' }}>
                          <Slider min={1000} max={Math.max(2000, top)} step={1000} value={price} onChange={(v) => setRansomAsk((m) => ({ ...m, [g.id]: v }))} style={{ flex: 1, minWidth: 0 }} />
                          <button className="sm primary" disabled={playing || g.ransomAsked === game.turn || ch <= 0} onClick={() => act((s) => offerRansom(s, pid, g.id, price))}>몸값 제안</button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ))}
              <b style={{ display: 'block', marginTop: 10 }}>🧑‍🎓 내 도시의 재야</b>
              {game.castles.filter((c) => c.owner === pid).flatMap((c) => freeIn(c).map((g) => [c, g])).map(([c, g]) => (
                <div key={g.id} className="row clickable" style={{ justifyContent: 'space-between', padding: '3px 0' }} onClick={() => goTo(c)}>
                  <span>{g.name} <small className="muted">{c.name} · <Stats g={g} /></small></span>
                  <span>›</span>
                </div>
              ))}
              <div className="muted" style={{ fontSize: 11, marginTop: 6 }}>재야는 그 도시를 눌러 등용합니다(그 도시 장수 정치가 높을수록 잘 됨). 다른 나라 도시의 재야는 그 도시를 빼앗아야 데려올 수 있습니다.</div>
            </div>
          )}
          {tab === 'help' && (
            <div className="card muted help-box" style={{ fontSize: 13 }} ref={helpRef}>
              <input type="search" id="help-q" className="help-search" placeholder="🔍 도움말 검색 (예: 망루, 정전, 보급)" value={helpQ} onChange={(e) => setHelpQ(e.target.value)} />
              {helpQ.trim() && helpHits === 0 && <div className="help-none">「{helpQ.trim()}」에 맞는 도움말이 없습니다.</div>}
              내 도시를 눌러 <b>출진</b>하고, 깃발(부대)을 고른 뒤 지도를 눌러 명령하세요. <b>하루 진행</b>을 누를 때마다 모든 부대가 하루씩 함께 움직이니 매일 명령을 바꿀 수 있습니다. 수입·수확 정산은 10일(1순)마다, 「⏩ 순 끝까지」는 한 번에 넘김.
              <div className="muted" style={{ margin: '6px 0', fontSize: 12.5 }}>🎓 튜토리얼은 처음 화면(🚪 나가기) 맨 아래에서 언제든 다시 할 수 있어요.</div>
              {!isPhone() && <div className="kbd-help">⌨️ PC 단축키: <kbd>Space</kbd> 진행(고른 날 수) · <kbd>Shift</kbd>+<kbd>Space</kbd> 순 끝까지 · <kbd>1</kbd>~<kbd>5</kbd> 탭 · <kbd>T</kbd> 할 일 · <kbd>P</kbd> 패널 접기 · <kbd>Esc</kbd> 선택 해제</div>}
              <details className="trait-list">
                <summary>📜 특성 {Object.keys(T14).length}가지와 효과 (Ⅰ / Ⅱ / Ⅲ)</summary>
                <div className="muted" style={{ fontSize: 12, margin: '4px 0 6px' }}>장수마다 최대 3개. 「역사 능력치 사용」을 켜면 인물의 역사 속 특기, 끄면 무작위. 싸워서 적 병사를 쓰러뜨리거나 내정을 맡아 <b>공적</b>이 1.5만·5만·15만·40만·100만에 이를 때마다 무작위로 하나를 익히거나 올립니다(3개가 차 있으면 하나를 잊고 배울지 고름). 부대에서는 함께 간 장수 중 가장 높은 등급이 적용돼요.</div>
                {[['mil', '⚔️ 무관 — 싸움'], ['civ', '🏛️ 문관 — 내정·외교']].map(([cat, label]) => (
                  <div key={cat}>
                    <div className="sec-h" style={{ marginTop: 6 }}>{label}</div>
                    {Object.keys(T14).filter((k) => T14[k].cat === cat).map((k) => (
                      <div key={k} className="trait-row"><b>{k}</b><span>{[1, 2, 3].map((t) => <span key={t} className={`tl t${t}`}><i>{['', 'Ⅰ', 'Ⅱ', 'Ⅲ'][t]}</i> {tdesc(k, t)}</span>)}</span></div>
                    ))}
                  </div>
                ))}
              </details>
              <div className="help-ab"><div className="sec-h">🎖️ 장수 능력 네 가지</div>
                <div><b>⚔️ 무력</b><span><b>공격</b> — 들판의 적과 성의 수비병을 더 쓰러뜨림. 70부터 「돌격」. 성을 지킬 때는 화살. 일기토도 무력으로 겨룸</span></div>
                <div><b>🛡️ 통솔</b><span><b>방어와 성벽</b> — 병사를 덜 잃고(성에서 쏘는 화살도), 성을 칠 때 성벽을 빨리 무너뜨림. 70부터 「방원진」. 거느리는 병사 수도 늘고(5천 + 통솔×500), 성을 지킬 때는 수비병이 잘 버팀</span></div>
                <div><b>🧠 지력</b><span><b>계략</b> — 70부터 화계·수공·낙석·기습. 큰 군대일수록 많이 잃음. 성에는 땅굴을 파고, 지킬 때는 밤에 「야습」. 75부터 적의 돌격과 계략을 간파</span></div>
                <div><b>🏛️ 정치</b><span><b>살림</b> — 상업·농업을 맡으면 정치 1에 금·수확 +0.5%. 등용과 외교가 잘 됨. 싸움에는 쓰이지 않음</span></div>
                <small>부대와 성에서는 그 능력이 가장 높은 한 명의 것이 쓰입니다. 그래서 무력·통솔·지력이 높은 셋을 한 부대로 묶으면, 셋 다 힘센 장수인 부대보다 두 배쯤 세요. 화면의 숫자는 능력 70이 100입니다.</small>
              </div>
              <ul style={{ paddingLeft: 18, margin: '6px 0' }}>
                <li>부대가 지나간 칸은 내 땅. 도시는 관할(점선 안) 땅을 매 순 조금씩 넓히고, 내 땅 비율만큼 금·병량이 들어옵니다. 주인 없는 성 둘레에 지나가며 칠한 땅은 부대가 떠나면 순이 바뀔 때 걷힙니다(부대까지 이어진 보급길은 남음).</li>
                <li>금은 상업에서 순마다, 병량은 농업에서 가을(8월)에 한 해 몫이 들어옵니다. 병사는 병량을 먹고, 병량이 떨어지면 흩어집니다.</li>
                <li>적 부대 옆 칸에 들어서면 그날은 더 못 갑니다(통제 구역). 여러 방향에서 치면 <b>협공</b>(+30%씩).</li>
                <li>전법은 능력마다 따로 나옵니다: 무력 <b>돌격</b>, 통솔 <b>방원진</b>, 지력 <b>계략</b>. 70이면 하루 10%, 100이면 40%로 쓰고, 쓰고 나면 사흘 쉽니다.</li>
                <li>깃발 아래 초록 막대는 병력, 파란 막대는 사기. 사기가 낮으면 주는 피해가 줄지만 계속 싸웁니다. 병력이 절반 아래로 줄고 사기도 바닥(5 이하)이면 패주해 가까운 성으로 물러나고, 병력 300 이하면 무너집니다.</li>
                <li>사기는 싸우지 않고 내 땅에서 쉬면 하루 +3, 내 <b>진지</b> 안이면 +6 회복 — 성에 돌아갈 필요 없음.</li>
                <li>내 도시·땅과 끊기면 보급이 끊겨 병력·사기가 줄어듭니다(주황 테두리).</li>
                <li>장수 둘 이상이 한 부대로 나가면 능력은 가장 높은 장수 기준, 부장 하나마다 공·방 +8%(둘까지). 같은 능력을 겹치기보다 서로 다른 능력을 채우는 편이 훨씬 셉니다.</li>
                <li>🏯 성은 머무는 장수가 지킵니다: 무력은 화살, 통솔은 수비병, 지력은 계략 막기와 <b>야습</b>(밤에 가장 큰 적 진영을 덮침, 사흘에 한 번까지). 장수가 없는 성은 약해요.</li>
                <li>포로 석방: 그 나라가 살아 있으면 돌아가고(우호 +), 없으면 재야로. 등용 확률은 다시 잡아도 오르지 않습니다.</li>
                <li>성벽이 남아 있으면 수비병이 잘 안 죽습니다. 그래서 먼저 <b>통솔</b>로 성벽을 무너뜨리고, <b>무력</b>으로 수비병을 쓰러뜨립니다. <b>지력</b>은 땅굴과 불로 둘 다 거듭니다. 수비병이 0이면 함락, 관할 땅이 통째로 넘어옵니다. 여러 나라가 함께 친 성은 성벽과 수비를 가장 많이 깎은 나라가 차지해요(성 창의 「깎은 몫」).</li>
                <li>⛩️ 관문은 수입이 없지만 성벽이 두꺼운 길목입니다.</li>
                <li>⚓ 항구에서 나간 부대는 배로 바닷길(뭍에서 3칸 안 바다)을 갑니다. 물 위에선 수군 장수가 없으면 약합니다.</li>
                <li>이름난 장수는 고유 전법(★)을 씁니다: 관우 「청룡언월」, 장비 「장판교 일갈」(주변 적 발 묶음), 제갈량 「팔진」(사흘 동안 받는 피해 −40%) …</li>
                <li>무력 75 이상 대장끼리 붙으면 가끔 <b>일기토</b>. 지면 사기가 크게 꺾이고 사로잡히기도 합니다.</li>
                <li>🌦️ 날씨는 지도를 여러 구역으로 나눠 위도와 계절에 맞게 따로 정해집니다(열대는 비가 잦고, 북쪽은 겨울이 길고, 남반구는 계절이 반대). 빗줄기·눈송이·바람결은 그 날씨인 땅 위에만 내리고(안개에 가린 땅은 빼고), 위쪽 표시줄은 지금 화면 가운데 땅의 날씨예요.</li>
                <li>❄️ 눈은 오는 만큼 쌓이고 날이 풀리면 녹아 땅을 적십니다. 눈이 쌓이면 이동이 최대 45% 느려지지만 강이 꽁꽁 얼어 그냥 건널 수 있고, 눈밭인 남의 땅에 머물면 추위에 병사를 잃어요. 비에 젖은 땅은 조금 느리고 강이 불어 건너기 힘들며, 망루와 공성병기가 약해집니다. 빈 땅을 누르면 그 칸의 상태가 나와요. 「불 세기」는 화계 같은 불 전법과 화공 특성의 위력입니다(바람 1.6배, 비 0.5배, 눈 0.7배).</li>
                <li>🕊️ 처음 석 달(9순, 쉬움은 18순)은 컴퓨터가 내 도시를 먼저 치지 않습니다. 그동안 친선·정전·동맹으로 외교를 다지세요.</li>
                <li>💰 금 지출: 장수 녹봉 1명당 200/순, 정책 유지비, 징병 1명당 10금. 시설은 지을 때만 돈이 들어요. 출진은 공짜예요. 국고가 「10만 + 도시당 1만」을 넘으면 넘는 금의 5%가 순마다 새어 나갑니다.</li>
                <li>🧑‍🎓 내 성의 재야와 내 포로에게는 순이 끝날 때마다 저절로 등용을 권합니다. 정치 높은 장수가 있는 성일수록 잘 됩니다.</li>
                <li>🚚 세력 창의 「후방에서 전선으로」를 누르면 적과 먼 성의 남는 병력과 쉬고 있는 맹장이 가까운 전선 성으로 한꺼번에 떠납니다.</li>
                <li>🔥 총공격(성이 셋 이상이면 세력 창): 이길 만한 적 성마다 부대를 짝지어 보여 주고 한 번에 내보냅니다. 한 부대로 버거운 성은 둘셋이 함께 쳐요(합동). 빼고 싶은 줄은 눌러서 끄세요.</li>
                <li>🔁 연속 진격: 부대나 출진 창에서 켜면, 성을 빼앗은 뒤 지킬 병사를 남기고 승산이 「유리」한 다음 성으로 스스로 나아갑니다. 지치거나 칠 곳이 없으면 가까운 성으로 돌아와요. 손수 내린 명령이 늘 먼저입니다.</li>
                <li>👑 천하 결전(긴 판): 18순이 지나 우리와 속국이 도시 절반(힘이 크게 앞서면 셋 가운데 하나)을 넘기고, 힘도 나머지 모두를 합친 것보다 세지면 남은 나라가 맹주 아래 뭉칩니다. 한 해가 지난 뒤에는 우리 도시만으로 넷 가운데 하나만 쥐어도, 둘째 나라보다 1.7배 넘게 세고 나머지를 합친 힘의 60%가 되면 옵니다 (세력 탭의 「이기는 길」에 지금 어디까지 왔는지 나와요). 2순 뒤부터 18순 동안 한꺼번에 맞서고, <b>맹주의 도읍</b>(멀면 전선 가까운 본진)을 빼앗으면 모두 항복해 천하통일이에요. 👑가 붙은 붉은 고리로 보여요. 우리와 정전·동맹을 맺은 나라는 끼지 않지만, 힘이 우리 절반을 넘는 큰 나라는 약조를 깨고 나섭니다. 새 게임 옵션에서 끌 수 있어요.</li>
                <li>🎁 보물: 도읍을 빼앗거나, 보물을 지닌 장수나 이름난 적장을 쓰러뜨리면 얻습니다. 지닌 장수의 능력치와 특성이 올라요. 가장 잘 쓸 장수가 알아서 지니니 손댈 것이 없고, 꼭 주고 싶은 장수가 있으면 인재 창에서 바꾸세요.</li>
                <li>✨ 특성: 장수가 공적(쓰러뜨린 적 병사·맡은 내정)을 쌓으면 저마다 어울리는 특성을 알아서 익힙니다(셋까지). 직접 고르고 싶으면 인재 창의 「알아서 키우기」를 끄세요.</li>
                <li>🤝 의형제: 한 부대에서 오래 함께 싸운 장수들은 의형제가 됩니다(셋까지). 같은 부대면 공격·방어 +8%.</li>
                <li>📜 사건: 떠돌이 의원, 유민, 옛 무덤 같은 일이 가끔 찾아옵니다. 그 순이 끝나기 전에 고르세요. 미뤄 두면 할 일 목록에 남고, 끝까지 고르지 않으면 그냥 지나갑니다. 얻은 효과가 얼마나 남았는지는 세력 창에 나와요.</li>
                <li>🃏 난세 도전의 카드는 풍·림·화·산 네 갈래입니다. 같은 갈래가 두 장, 넉 장 모이면 덤이 붙어요. 목표를 채운 뒤에는 위쪽 난세 줄을 눌러 마지막 결전을 앞당겨 부를 수 있습니다.</li>
                <li>🎲 난세의 장수단: 주사위로 만든 셋이 판을 넘어 함께 갑니다. 공적이 쌓이면 능력치가 오르고, 사로잡혀도 3순이면 빠져나와요. 판에서 얻은 장수는 그 판에서만 함께 싸우고, 판이 끝나면 상자에서 그 가운데 누군가가 장수단에 들어올 수 있습니다. 뛰어난 사람일수록 드물게 나와요.</li>
                <li>✨ 기연: 난세의 땅에는 세계유산 여덟 곳이 숨어 있습니다. 부대가 닿으면 저마다 다른 힘을 얻어요. 안개 속 금빛 「?」나 그림을 누르면 부대를 보낼 수 있습니다.</li>
                <li>🕯️ 장수는 해마다 나이를 먹고 60세 무렵부터 세상을 떠날 수 있습니다.</li>
                <li>👑 군주가 사로잡히거나 죽으면 통솔+정치가 가장 높은 장수가 잇고 사기가 꺾입니다. 이을 사람이 없으면 나라가 무너집니다.</li>
                <li>🏗️ 도시 시설은 도시마다 세 칸(도읍 네 칸, 관문 두 칸)이고 한 단계가 한 칸입니다. {Object.values(BUILDINGS).map((b) => `${b.icon} ${b.name}(${b.fx(1)})`).join(' · ')}. 한 가지를 3단계까지 올리면 덤이 붙어요. 도시마다 <b>특산</b>이 있어 맞는 시설은 효과가 1.5배예요.</li>
                <li>⛺🗼🚧🕳️ 부대를 고르면 그 자리에 야전 시설을 지을 수 있습니다. {Object.values(FORTS).map((f) => `${f.name}: ${f.desc}`).join(' · ')}. 적 시설은 부대로 눌러 부숩니다.</li>
                <li>⚙️ 공성병기(들판 어디서든 부대로 만들기, 금 5천)는 성벽을 5배(비 오면 3.5배)로 깎지만 느려지고 들판 싸움에 약하며(공격 −20%·받는 피해 +35%) 함락하면 부서집니다. 장수 여럿 부대는 「✂️ 나누기」로 언제든 갈라 협공하고, 맞붙은 부대는 「🤝 합치기」로 하나가 됩니다. 무력·통솔·지력이 저마다 뛰어난 장수를 섞으면 더 셉니다.</li>
                <li>🌊 얕은 바다(뭍에서 3칸)는 어느 부대나, 깊은 바다는 항구 도시에서 나온 부대만 건넙니다.</li>
                <li>➕ 부대를 고르고 「이어서 명령」을 켜면 누르는 곳이 차례로 경유지가 됩니다(망루 부수고 → 성 치고 → 이동). 성을 함락해도 경유지가 남으면 수비병만 남기고 계속 갑니다.</li>
                <li>🚚 도시 패널에서 장수 없이 병력만 내 다른 성으로 보낼 수 있습니다(길 길이만큼 걸림).</li>
                <li>🏗️ 도시 창에서 성 수비대가 4칸 안에 야전 시설을 지을 수 있습니다. 한 도시 땅에 4개(망루·함정은 2개씩)까지, 성을 빼앗으면 그 지역 시설도 넘어옵니다. 부대는 옆에 붙은 적 망루를 먼저 부숩니다.</li>
                <li>⚔️ 일기토는 무력이 높을수록 유리하지만 운도 큽니다(무력 차 10이면 약 30% 역전). 이기면 사기 +20, 적 병사 8% 도주, 무력이 자라기도 합니다. 🧠 지력 75가 넘는 장수는 적의 돌격과 계략을 간파해 막습니다(지력 차이만큼 잘 됨).</li>
                <li>👑 외교: 훨씬 약한 나라에 <b>속국 요구</b>(서로 안 싸우고 순마다 금 수입 15% 조공, 우리 전쟁을 도움. 새 속국을 얻으면 여섯 순 동안은 이웃들이 경계해 다음 요구가 잘 안 통함), 아주 약한 나라나 1년 넘은 속국에는 <b>항복 권유</b>(통째로 흡수). 반대로 우리가 약하면 강한 나라의 <b>속국이 되어</b> 살아남을 수 있고, 나중에 독립 선언도 가능.</li>
                <li>👥 성에 머무는 장수 가운데 정치 높은 사람이 농업·상업을, 통솔 높은 사람이 징병을 저절로 맡아 일하고 공적을 쌓습니다. 장수 카드의 ➡️로 다른 성에 보낼 수 있어요.</li>
                <li>🗡️ 넓은 변방 도시는 수비가 얇으면 도적이 땅을 휩쓸고, 조선소 없는 항구는 해적에게 털립니다.</li>
                <li>🔥 도시 15개 넘게 커진 나라는 도읍에서 먼, 장수 없고 수비 얇은 변방 도시가 가끔 반란으로 떨어져 나가거나 이웃에 귀순합니다(장수가 있거나 수비 2만 넘으면 안전).</li>
                <li>🕊️ 외교: 정치가 가장 높은 장수가 사신이 되어 제안 성공률(최대 +20%)과 친선 효과를 높입니다. 친선은 1만에 우호 +10, 3만에 +30 (나라 크기와 상관없음).</li>
                <li>🧠 컴퓨터 나라는 확장·속공·내실·편승·반패권·수성·사방 방어 중 형편에 맞는 전략을 고릅니다(외교 탭에서 확인).</li>
                <li>⚖️ 밸런스 기준: 병사 1명 = 금 10 = 공격력 1(병사 1명이 내는 힘) = 병량 1.5. 정책·시설·특성은 모두 이 환율로 「한 순에 금 몇 어치」인지 따져 맞춥니다.</li>
                <li>🗺️ 관할 땅은 칸 수가 아니라 <b>채운 비율</b>로 수입이 정해집니다. 넓은 도시라고 더 버는 것은 아니에요.</li>
                <li>🎖️ 장수 특성: 장수 이름 옆 꼬리표(예: 맹장Ⅱ)가 특성이고, {isPhone() ? '누르면' : '마우스를 올리면'} 효과가 나옵니다. 등급은 브론즈(Ⅰ)·실버(Ⅱ)·골드(Ⅲ)이고, 병사 1명 = 금 10으로 쳐서 한 순에 브론즈 ≈ 금 200(장수 녹봉 하나)·실버 ≈ 400·골드 ≈ 700만큼 벌어 주도록 맞췄어요. 그래서 자주 쓰이는 특성(명장: 공격 +8~29%)은 수치가 작고, 가끔 쓰이는 특성(산악: 산·구릉 공격 +25~80%, 사막·화공 등)은 수치가 큽니다. 싸움 특성은 부대에 있을 때, 성 특성(수성·궁술·철벽·정치·교역·모병·인덕·축성·건축)은 그 성에 머물 때, 농정·징병은 그 일을 맡았을 때, 상업·외교는 나라에서 가장 높은 장수 하나가 적용돼요.</li>
                <li>🏴 도적·산적·비적·해적: 성 근처 아무 데서나 무리(5천~2.5만)가 일어나 6칸 안의 성이나 부대를 바로 들이받습니다. 들판은 도적, 산·숲은 산적, 사막·동토는 비적, 얕은 바다는 해적이에요. 무리 크기에 따라 두목(6천 아래)·단장(6천~)·대장(1만~)·총대장(1.5만~)이 이끌고, 길에서 부대를 보면 성보다 부대(장수)를 먼저 들이받습니다. 금·병량은 안 뺏지만, 성 수비병을 0으로 만들면 그 성은 주인 없는 중립 성이 되고(수비병도 중립 성만큼 다시 모임) 도적은 다음 먹잇감을 찾아 떠납니다. 두목은 사로잡거나 등용할 수 없고, 도적에게 진 장수도 사로잡히지 않습니다. 토벌하지 않으면 사라지지 않고, 병력이 1천 아래로 줄어야 흩어집니다. <b>도적은 사기가 없어</b> 끝까지 싸우고, 부대를 쳐부수거나 성을 깰수록 병사가 모여 세를 불립니다(최대 4만). 컴퓨터 나라도 자기 땅 가까이 온 무리는 토벌하러 나갑니다.</li>
                <li>🏯 성 수용 한도: 성마다 들일 수 있는 병력이 정해져 있습니다(인구의 0.6배, 최소 4만, 성벽 증축 단계마다 +1만, 거기에 머무는 장수 셋이 거느릴 몫까지). 넘는 병력은 순마다 15%씩 흩어지니 부대로 내보내세요.</li>
                <li>🚚 병력 받기: 받을 성을 눌러 「병력 받기」에서 보낼 성을 고릅니다. 수송대는 내 땅 길로 하루 1.5칸 가고, 포위된 성에는 못 들어갑니다(장수가 부대로 데려가야 함).</li>
                <li>🏳️ 패주: 사기가 꺾인 부대는 가까운 내 성으로 걸어서 물러납니다. 물러나는 동안은 싸우지 않고 받는 피해가 30% 늘어 쫓아가면 잡을 수 있습니다.</li>
                <li>⚔️ 토벌 연합(긴 판): 작은 나라로도 이길 수 있어요. 30순부터, 우리가 도시를 어느 만큼(지도마다 5~10곳, 속국 포함) 모으고 가장 센 나라가 천하 병력의 큰 몫을 쥐면 이웃들이 우리를 <b>맹주</b>로 모십니다. 받아들이면 이웃과는 정전, 2순 뒤 원군이 오고, 18순 안에 <b>그 나라의 도읍</b>(멀면 전선 가까운 본진)을 우리가 빼앗으면 이겨요. 못 빼앗아도 판은 이어지고 반년 뒤 기회가 다시 옵니다. 지금 얼마나 찼는지는 세력 창의 「이기는 길」에서 볼 수 있어요.</li>
                <li>👑 견제: 한 나라가 도시의 30~45%를 차지하면 다른 나라들이 견제합니다(정전을 잘 안 받아 주고 서로 동맹). 45%를 넘거나 300순이 지나면 견제가 풀리고 작은 나라들이 속국으로 잘 들어옵니다. 더 커지면 천하 결전이 옵니다.</li>
                <li>🔁 약조 연장: 정전·동맹이 6순 이하로 남으면 외교 탭에서 연장을 청할 수 있습니다.</li>
                <li>➕ 경유지: 부대를 고른 뒤 {isPhone() ? '지도를 꾹 누르면' : 'Shift+클릭하면'} 다음 목적지가 이어서 붙습니다(최대 8개). 알림에 모두 며칠 걸리는지 나와요.</li>
                <li>📜 정책: 세력 탭에서 {Object.values(POLICIES).map((p) => p.name).join('·')} 가운데 칸만큼 펼칩니다(도시 8곳마다 1칸, 태학이 있으면 1칸 더).</li>
                <li>🏗️ 세력 탭의 「새 도시 세우기」로 내 땅 빈 곳(다른 성과 6칸 이상, 초록 칸)에 도시를 세웁니다. 완공되면 주변 땅이 그 도시 관할이 됩니다.</li>
                <li>⚔️ 승산: 부대를 고르면 닿는 적 성·부대마다 며칠 거리인지와 <b>유리·해볼 만·힘겨움·무리</b>가 보입니다. 지금 병력·성벽·장수로 끝까지 싸웠을 때를 어림한 것이라 전법·일기토·구원군에 따라 달라질 수 있어요. 옆에 훨씬 센 적 성이 있으면 덮치러 나올 수 있어 「힘겨움」으로 봅니다. 안개 속 성은 마지막으로 본 병력으로 셉니다.</li>
                <li>🧭 정찰: 안개가 있는 판에서는 출진 창이나 부대 창의 「정찰」로 부대가 스스로 다니며 지도를 밝힙니다. 센 적은 피해 다니고, 다 보면 가까운 성으로 돌아와요. 병사 3천 이하 정찰대는 1.5배 빠릅니다.</li>
                <li>👑 종주국: 속국인 우리가 종주국 성 가까이(3칸 안)에 수비의 절반이 넘는 병력을 세워 두면 의심을 사고, 다음 순에도 그대로면 약조를 깨고 쳐들어옵니다. 독립하면 18순 동안 우리를 먼저 노립니다.</li>
                <li>삼국지 시나리오는 손책의 죽음, 관도대전, 삼고초려, 적벽대전 같은 역사 사건이 때가 되면 일어납니다.</li>
              </ul>
              <div className="build-info">판 {versionText}</div>
            </div>
          )}
          {tab === 'log' && (
            <div className="card h14-log" style={{ maxHeight: 'none' }}>
              <div className="log-filter seg">{[['all', '전체'], ['war', '전투·함락']].map(([k, l]) => <button key={k} className={logF === k ? 'on' : ''} onClick={() => setLogF(k)}>{l}</button>)}</div>
              {!game.log.length && <div className="todo-empty">아직 기록이 없습니다. 날을 진행하면 전투·외교·내정 소식이 쌓여요.</div>}
              {game.log.filter((l) => l.nations?.includes(pid) && (logF !== 'war' || /battle|capture/.test(l.kind || '') || /함락|전멸|패주|사로잡/.test(l.text))).slice(0, 120).map((l, i, L) => (
                <Fragment key={i}>
                  {l.turn !== L[i - 1]?.turn && <div className="log-turn"><b>{l.turn}순</b> <small>{dateOf({ turn: l.turn }).split(' ').slice(1).join(' ')}</small></div>}
                  <div className={'log-line mine' + logTone(l)}><i>{l.day ? `${l.day}일` : '정산'}</i><span>{fixJosa(l.text)}</span></div>
                </Fragment>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );

  return (
    <div className={'h14' + (sheet ? ' sheet-open' : '')} style={{ '--sheet-h': `${sheetH}vh` }}>
      <div className={'topbar h14-top' + (moreOpen ? ' more-open' : '')}>
        <b className="tb-nation" title={me.name}><span className="chip" style={{ background: me.color }} /> <span className="tb-nname" style={{ borderBottom: `2px solid ${me.color}` }}>{me.name}</span></b>
        <TopStats k={[game.turn, me.gold, inc, food, myCities].join()} title={`금 ${fmtGold(me.gold)} · 병량 ${fmtTroops(food)}`}>
          {(() => { const [y, ...rest] = dateOf(game, startYear).split(' '); return <span className="pill"><span className="tb-cal">📅 </span><span className="tb-year">{y} </span>{rest.join(' ')} <span className="lbl-long">{game.day + 1}일</span><span className="tb-wic" title={wxText}> {wxText.split(' ')[0]}</span></span>; })()}
          {(() => { const [ic, ...rest] = wxText.split(' '); return <span className="pill tb-weather" title={`${wxText} — 지금 화면 가운데 땅의 날씨예요. 날씨는 지역마다 다릅니다(위도·계절). 눈이 쌓이면 이동이 느리고 남의 땅에서 추위에 병사를 잃지만 강이 얼어 그냥 건넙니다 · 비: 땅이 질척하고 강이 불어남, 불·화살·공성병기 약함 · 바람: 불 강함`}>{ic}<span className="tb-wtx"> {rest.join(' ')}</span></span>; })()}
          <span className="pill">💰 {fmtGold(short(me.gold))} <small style={{ color: inc < 0 ? 'var(--danger)' : 'var(--ok)' }}>{inc >= 0 ? '+' : ''}{fmtGold(short(inc))}</small></span>
          <span className={'pill' + (food < use * Math.min(6, runLeft(game)) ? ' bad' : '')}>🍚 {fmtTroops(food)}</span>
          <span className={`pill${game.rogue ? ' tb-rg' : ''}`} title={`내 성 ${myCities} / 전체 ${cities.length}`}>🏯 {myCities}<small className="tb-total">/{cities.length}</small></span>
          <span className="pill tb-units">⚑ {myUnits.length}</span>
        </TopStats>
        <button className="icon tb-more" aria-label="메뉴 (저장·소리·속도·나가기)" aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)}>⋯</button>
        <div className="tb-btns" onClick={(e) => e.stopPropagation()}>
          {!game.tutGame && !game.rogue && <button className="icon" title="저장·불러오기" disabled={playing} onClick={() => { setMoreOpen(false); setSavesOpen(true); }}>💾<span className="tb-lb">저장·불러오기</span></button>}
          <button className="icon" title="소리 모두 켜고 끄기" aria-pressed={loud} onClick={() => muteAll()}>{loud ? '🔔' : '🔇'}<span className="tb-lb">소리 {loud ? '켬' : '끔'}</span></button>
          <button className="icon" title={stopIdle ? "순 끝까지 넘길 때 내 부대가 도착하면 멈춤 (켬)" : "순 끝까지 넘길 때 부대가 도착해도 멈추지 않음 (끔)"} style={{ opacity: stopIdle ? 1 : 0.45 }} onClick={() => setStopIdle((v) => { try { localStorage.setItem('h14.stopIdle', v ? '0' : '1'); } catch {} return !v; })}>⏸️<span className="tb-lb">도착하면 멈춤 {stopIdle ? '켬' : '끔'}</span></button>
          <button className="icon" title="설정 — 배경음악·효과음·자연 소리 크기, 그래픽 단계와 움직임" onClick={() => { setMoreOpen(false); setGfxOpen(true); }}>⚙️<span className="tb-lb">설정</span></button>
          {canVibrate() && <button className="icon" title={vibe ? '진동 (켬) — 내 부대가 부딪힐 때, 성을 얻거나 잃을 때, 적이 내 성을 노릴 때' : '진동 (끔)'} aria-pressed={vibe} style={{ opacity: vibe ? 1 : 0.45 }} onClick={() => { const v = !vibe; setPref('vibe', v); setVibe(v); if (v) buzz(60); }}>📳<span className="tb-lb">진동 {vibe ? '켬' : '끔'}</span></button>}
          <button className="icon" title="진행 속도" onClick={() => setSpeed((v) => (v > 250 ? 170 : 420))}><i className="tb-ic">{speed > 250 ? '▶' : '⏩'}</i><span className="tb-lb">속도 {speed > 250 ? '보통' : '빠름'}</span></button>
          <button className="icon" title="나가기" onClick={() => onExit()}>🚪<span className="tb-lb">나가기</span></button>
        </div>
      </div>
      <CModal open={gfxOpen} title="⚙️ 설정" onClose={() => setGfxOpen(false)}><SettingsPanel /></CModal>
      <CModal open={savesOpen} title="💾 저장·불러오기" onClose={() => setSavesOpen(false)}>
        <SaveSlots current={{ scenarioId: game.scenarioId, seed: game.seed, state: game }} onLoad={loadGame} onSaved={(m, bad) => (bad ? uiAlert(m) : toast(m))} />
        <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>자동 저장은 하나뿐이라 새 게임을 시작하면 덮어써요. 남겨 둘 판은 슬롯에 저장하세요. 저장은 이 기기에만 남습니다.</div>
      </CModal>
      {loadingSave && <div className="boot-loading"><div className="spinner" /><b>저장을 불러오는 중…</b></div>}
      <div className={'h14-body' + (panelOff ? ' panel-off' : '')}>
        <div className="h14-map" ref={wrap} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}>
          <canvas ref={canvas} style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none', background: '#1a4064' }} />
          <div className="map-vignette" aria-hidden />
          <div className="map-ctrl">
            <button className="zoom-btn" title="확대 (폰은 두 손가락으로)" onClick={() => { const r = wrap.current.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.4); }}>＋</button>
            <button className="zoom-btn" title="축소" onClick={() => { const r = wrap.current.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / 1.4); }}>－</button>
            <button className="h14-menu" title="세력·외교·인재" onClick={() => { setSel(null); setSheet(true); }}>📋</button>
            <button className="panel-toggle" title={`${panelOff ? '오른쪽 패널 펴기' : '오른쪽 패널 접기 (지도 넓게)'} — 단축키 P`} onClick={() => setPanelOff(!panelOff)}>{panelOff ? '⇤' : '⇥'}</button>
            {!game.spectator && <button className={'todo-btn' + (todoOpen ? ' on' : '') + (todoPing && !todoOpen ? ' ping' : '')} title="할 일 목록" aria-label={`할 일 ${todoN}개`} onClick={() => setTodoOpen((v) => !v)}>✅{todoN ? <span className={'todo-badge' + (todos.some((t) => t.sev === 'danger') ? ' danger' : '')}>{todoN > 99 ? '99+' : todoN}</span> : null}</button>}
            {report && <button title="지난 순 결과 다시 보기" disabled={playing} onClick={() => setReportOpen((v) => !v)}>📊</button>}
          </div>
          {gtip && !hasSel && !playing && !placeFort && tipBox()}
          {placeFort && <div className="map-hint">{FORTS[placeFort.kind].icon} {game.castles[placeFort.cid]?.name}에서 4칸 안, 내 땅을 누르면 {fixJosa(`${FORTS[placeFort.kind].name}을(를) 짓습니다`)} <button className="hint-clear" onClick={() => setPlaceFort(null)}>✕ 취소</button></div>}
          {sendFrom !== null && <div className="map-hint">🚚 {game.castles[sendFrom]?.name}의 병력 {fmtTroops(sendAmt)} — 받을 내 성을 누르세요 <button className="hint-clear" onClick={() => setSendFrom(null)}>✕ 취소</button></div>}
          {sendGen && <div className="map-hint">➡️ {fixJosa(`${game.generals[sendGen]?.name}을(를)`)} 보낼 내 성을 누르세요 (병력 {fmtTroops(callAmt)}) <button className="hint-clear" onClick={() => setSendGen(null)}>✕ 취소</button></div>}
          {founding && <div className="map-hint">🏗️ 초록 칸 중 새 도시 자리를 누르세요 ({spots?.length || 0}곳) <button className="sm" onClick={() => setFounding(false)}>취소</button></div>}
          {selUnit && selUnit.nation === pid && !playing && (
            <div className="map-hint unit-hint">
              <span className="uh-tx"><b>{(gensOf(game, selUnit.gens)[0]?.name || '').length > 4 ? '' : '⚑ '}{gensOf(game, selUnit.gens)[0]?.name}</b> <b className="uh-n">{fmtTroops(selUnit.troops)}</b> <span className="muted">{chain ? '누르는 곳이 차례로 경유지' : '지도를 눌러 이동·공격'}{selUnit.queue?.length ? ` · 경유 ${selUnit.queue.length}` : ''}</span></span>
              <span className="uh-btns">
                <button className={'xs' + (chain ? ' primary' : '')} title="켜면 누른 곳들을 차례대로 이어서 감 (망루 부수고 → 성 치고 → 이동). PC는 Shift+클릭, 폰은 꾹 누르기로도 경유지 추가" onClick={() => setChain((v) => !v)}>➕<span className="uh-lb"> 이어서{chain ? ' 켬' : ''}</span></button>
                {selUnit.queue?.length ? <button className="xs" title="마지막 경유지 하나 취소 (모두 지우려면 길게)" onClick={() => act((s) => { const su = s.units.find((x) => x.id === selUnit.id); su.queue = su.queue.slice(0, -1); return { ok: true, msg: `경유지 하나 취소 (${su.queue.length}개 남음)` }; })}>↩️</button> : null}
                <button className={'xs' + (selUnit.march ? ' primary' : '')} aria-pressed={!!selUnit.march} aria-label="연속 진격" title="연속 진격: 성을 빼앗으면 지킬 병사를 남기고 다음 성으로 스스로 나아감" onClick={() => act((s) => setMarch(s, selUnit.id, !selUnit.march))}>🔁{selUnit.march ? ' 켬' : ''}</button>
                <button className="xs h14-menu" title="부대 정보·명령" onClick={() => setSheet(true)}>ℹ️</button>
                <button className="xs hint-clear" title="선택 해제 (Esc)" onClick={() => { setSel(null); setChain(false); }}>✕</button>
              </span>
            </div>
          )}
          
          <div className="end-turn-box">
            <button className="sm" disabled={playing || !!game.over} onClick={() => runTurn(true)} title="이번 순(10일)이 끝날 때까지 한 번에">⏩ 순 끝까지 <span className="lbl-long">({DAYS - game.day}일)</span></button>
            <div className="days-step">
              <button className="sm" disabled={playing || nDays <= 1} title="진행할 날 수 줄이기" onClick={() => setNDays((v) => Math.max(1, v - 1))}>－</button>
              <button className="primary end-turn" data-snd="day" title="단축키 Space (순 끝까지는 Shift+Space)" disabled={(playing && (!skipWait.current || !!duel || !!thinking)) || !!game.over} onClick={() => runTurn(nDays)}>
                {playing ? '⏳ 진행 중' : (() => {
                  const endD = game.day + nDays, over = endD > DAYS;
                  return <><span>{nDays === 1 ? '하루' : `${nDays}일`} 진행 ▶ <span className="lbl-day">{over ? `다음 순 ${endD - DAYS}일까지` : `${endD}일까지`}</span></span>
                    <span className="day-strip" aria-hidden>{Array.from({ length: DAYS }, (_, i) => <i key={i} className={i < game.day ? 'past' : i < Math.min(DAYS, endD) ? 'go' : ''} />)}{over && <b className="go-next">+{endD - DAYS}</b>}</span></>;
                })()}
              </button>
              <button className="sm" disabled={playing || nDays >= DAYS} title="진행할 날 수 늘리기 (최대 10일)" onClick={() => setNDays((v) => Math.min(DAYS, v + 1))}>＋</button>
            </div>
          </div>
          {toastMsg && createPortal(<div className={'map-toast' + (sheet ? ' sheet' : news.length ? ' news' : '')} role="status" style={{ '--sheet-h': `${sheetH}vh` }}><div className="toast" key={toastMsg} onClick={() => setToast(null)}>{toastMsg}</div></div>, document.body)}
          {thinking && playing && (() => {
            const n = game.nations[thinking.nid], g = Object.values(game.generals).find((x) => x.nation === thinking.nid && x.ruler);
            // 얼굴 하나: 군주가 없으면 나라 색 동그라미에 나라 이름 첫 글자
            const face = (nid, cls) => { const n2 = game.nations[nid]; if (!n2) return null; const g2 = Object.values(game.generals).find((x) => x.nation === nid && x.ruler); return g2 ? <img key={`${nid}`} className={cls} src={portraitURL(g2, n2.color)} alt="" style={{ borderColor: n2.color }} /> : <span key={`${nid}`} className={cls + ' think-flag'} style={{ background: n2.color }}>{n2.name[0]}</span>; };
            const prev = thinkHist.current.filter((x) => x !== thinking.nid).slice(-3);
            return n ? (
              <div className="h14-think">
                <div className="think-faces">{prev.map((x) => face(x, 'think-prev'))}{face(thinking.nid, 'think-cur')}</div>
                <div className="think-txt" key={thinking.nid}><b style={{ color: n.color }}>{n.name}</b>{g ? ` ${g.name}` : ''}<small>생각하는 중… ({thinking.k}/{thinking.n})</small></div>
                <div className="h14-think-bar"><div style={{ width: `${Math.round((thinking.k / Math.max(1, thinking.n)) * 100)}%` }} /></div>
              </div>
            ) : null;
          })()}
          {duel && <DuelView d={duel} game={game} grid={grid} pid={pid} onSkip={(rest) => { if (rest) { skipDuel.current?.(rest); return; } setDuel(null); skipDuel.current?.(); }} />}
          {cutin && (() => {
            const [gname, tname] = cutin.text.split(' 「');
            const gg = Object.values(game.generals).find((x) => x.name === gname);
            return (
              <div className="cutin" style={{ borderColor: game.nations[cutin.nation]?.color }}>
                {gg && <img src={portraitURL(gg, game.nations[cutin.nation]?.color)} alt="" width={64} height={64} />}
                <div><small>{gname}</small><b>「{tname}</b></div>
              </div>
            );
          })()}
          {!playing && !game.over && !game.inbox?.length && game.eventsQ?.length > 0 && !(crisisKey && heldKey !== crisisKey) && (() => {
            const ev = game.eventsQ[0], [, ic = '📜', name = ev.title] = ev.title.match(/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*(.+)$/u) || [], cr = ev.big ? [0, '', ev.big] : name.match(/^고비 (\d\/\d): (.+)/);
            return (
              <div className="h14-over" style={{ fontSize: 15, fontWeight: 'normal' }}>
                <div className={'card event-card' + (cr ? ' crisis' : '')}>
                  {ev.site ? <img className="ev-post" src={`art:site|${ev.site}|l`} width={760} height={400} alt="" /> : <div className="ev-art" style={cr ? { background: '#8e2016' } : ev.item ? { background: '#7a5a1e' } : undefined}>
                    {ev.item && <span className="ev-ic">{ITEMS[ev.item]?.icon}</span>}
                    {ev.faces?.length > 0 ? ev.faces.map((nm) => { const gg = Object.values(game.generals).find((x) => x.name === nm) || { name: nm, war: 60, lead: 60, intel: 60, pol: 60 }; return <span key={nm} className="ev-face"><img src={portraitURL(gg, gg.nation !== null && gg.nation !== undefined ? game.nations[gg.nation]?.color : '#fff')} alt="" width={64} height={64} /><small>{nm}</small></span>; }) : !ev.item && <span className="ev-ic">{ic}</span>}
                  </div>}
                  {cr && <div className="ev-kind">{cr[1] ? `고비 ${cr[1]}` : ev.bigSub ? fixJosa(ev.bigSub) : '온 천하가 맞섭니다'}</div>}
                  {ev.say && <div className="ev-kind gold">✨ 기연을 만났습니다</div>}
                  <h3>{cr ? cr[2] : name}{ev.at && <small className="ev-at">{ev.at}</small>}</h3>
                  {ev.say && <div className="ev-say">{ev.say}</div>}
                  <div className={ev.say ? 'ev-got' : ''} style={{ lineHeight: 1.6 }}>{fixJosa(ev.text)}</div>
                  <div className="row event-btns">{(() => { const at = eventTile(ev); return at != null && <button onClick={() => { act((s) => { s.eventsQ.shift(); }); focusTile(at); pulses.current.push({ tile: at, t0: performance.now(), col: '#ff9d7a' }); }}>📍 지도 보기</button>; })()}<button className="primary" onClick={() => act((s) => { s.eventsQ.shift(); })}>확인</button></div>
                </div>
              </div>
            );
          })()}
          {game.rogue && !game.over && <RogueHud game={game} grid={grid} Modal={CModal} open={hudOpen === true} setOpen={setHudOpen} onCards={() => setCardOpen(true)} onFocus={pingTile} onEarly={() => act((s) => callLast(s, grid))} />}
          {game.final && !game.over && <FinalHud game={game} Modal={CModal} open={game.rogue ? hudOpen === 'fin' : !!hudOpen} setOpen={(v) => setHudOpen(v && game.rogue ? 'fin' : v)} onFocus={pingTile} onAssault={() => setAssaultOpen(true)} />}
          <Assault open={assaultOpen && !playing && !game.over} onClose={() => setAssaultOpen(false)} onGo={() => { setAssaultOpen(false); setSheet(false); }} game={game} grid={grid} act={act} />
          <div className={'h14-left' + (placeFort || sendFrom !== null || sendGen || founding || (selUnit && selUnit.nation === pid && !playing) ? ' below-hint' : '')}>
          {(() => {
            // 내 명령: 부대 목적지·남은 날, 수송, 공사, 포로
            const etaOf = (u) => pathDays(game, grid, u);
            const what = (u) => { const o = u.order; if (!o) return u.march ? '다음 성 찾는 중' : '대기'; if (o.kind === 'castle') { const c = game.castles[o.id]; return c?.owner === pid ? `${c.name} 입성` : `${c?.name} 공략`; } if (o.kind === 'unit') { const t = game.units.find((x) => x.id === o.id); return `${gensOf(game, t?.gens || [])[0]?.name || '적'} 부대 공격`; } if (o.kind === 'fort') return '시설 파괴'; return '이동'; };
            const sieging = (u) => { const c = !u.routed && u.order?.kind === 'castle' ? game.castles[u.order.id] : null; return !!c && c.owner !== pid && grid.dist(u.tile, c.tile) <= 1; }; // 성에 붙어 싸우는 중이면 남은 날 대신 몇 순째인지
            const units = game.units.filter((u) => u.nation === pid);
            const convoys = (game.convoys || []).filter((v) => v.nation === pid);
            const builds = game.castles.filter((c) => c.owner === pid && (c.build || c.founding));
            const forts = (game.forts || []).filter((f) => f.owner === pid && f.left > 0);
            const n = units.length + convoys.length + builds.length + forts.length;
            // 사신·확인 창이 떠 있으면 겹치지 않게 숨김
            if (!n || (!playing && !game.over && game.inbox?.length > 0 && !peek)) return null;
            return (
              <details className="h14-orders" open={ordersOpen} onToggle={(e) => setOrdersOpen(e.currentTarget.open)}>
                <summary><b>📋 내 명령</b> <small className="muted">부대 {units.length}{convoys.length ? ` · 수송 ${convoys.length}` : ''}{builds.length + forts.length ? ` · 공사 ${builds.length + forts.length}` : ''}</small>{units.some(siegeStuck) && <small style={{ color: 'var(--danger)', whiteSpace: 'nowrap' }}> · ⚠️ 막힘 {units.filter(siegeStuck).length}</small>}</summary>
                {units.map((u) => { const d = etaOf(u); return (
                  <button key={'u' + u.id} className="ord-row" onClick={() => { if (isPhone()) setOrdersOpen(false); setSel({ type: 'unit', id: u.id }); window.__h14?.focus(u.tile); }}>
                    <span>{u.routed ? '🏳️' : u.transfer ? '🚶' : '⚑'} {gensOf(game, u.gens)[0]?.name} <small className="muted">{fmtTroops(u.troops)}</small></span>
                    <span className="muted">{u.routed ? '패주 중' : what(u)}{u.queue?.length ? ` +${u.queue.length}` : ''}</span>
                    <span className="ord-eta">{sieging(u) ? (siegeStuck(u) ? <span style={{ color: 'var(--danger)' }}>⚠️ 막힘</span> : u.sieging?.n ? `공성 ${u.sieging.n}순` : '공성 중') : u.path.length ? `${d}일` : '도착'}</span>
                  </button>); })}
                {convoys.map((v, i) => <div key={'v' + i} className="ord-row"><span>🚚 {fmtTroops(v.troops)}</span><span className="muted">{game.castles[v.from]?.name} → {game.castles[v.to]?.name}</span><span className="ord-eta">{Math.max(0, v.arrive - absDay(game))}일</span></div>)}
                {builds.map((c) => <button key={'b' + c.id} className="ord-row" onClick={() => goTo(c)}><span>🔨 {c.name}</span><span className="muted">{c.founding ? '새 도시' : BUILDINGS[c.build.type]?.name}</span><span className="ord-eta">{c.founding || c.build.left}순</span></button>)}
                {forts.map((f) => <div key={'f' + f.id} className="ord-row"><span>{FORTS[f.kind].icon} {FORTS[f.kind].name}</span><span className="muted">공사 중</span><span className="ord-eta">{f.left}일</span></div>)}
              </details>
            );
          })()}

          </div>
          {!playing && !game.over && game.inbox?.length > 0 && peek && (() => {
            const n = game.nations[game.inbox[0].from];
            return (
              <div className="h14-peek">
                <span className="chip" style={{ background: n.color }} /> {fixJosa(`${n.name}의 사신이 기다려요`)}
                <button className="primary sm" onClick={() => { setPeek(false); setSel(null); }}>✉️ 답하기</button>
              </div>
            );
          })()}
          {!playing && !game.over && game.inbox?.length > 0 && !peek && (() => {
            const p = game.inbox[0], n = game.nations[p.from], king = Object.values(game.generals).find((g) => g.nation === p.from && g.status === 'active' && g.ruler);
            const fv = fogOn(game) ? sightOf(game, grid) : null, theirs = game.castles.filter((c) => c.owner === p.from && (!fv || fv[c.tile] || game.seen?.[c.tile])), cap = theirs.find((c) => c.capital) || theirs[0]; // 안개 속이라 아직 못 본 성은 가리키지 않음
            // 받아들이면 그 나라와는 못 싸움: 지금 치러 간 내 부대가 있으면 미리 알림
            const going = p.type === 'ransom' ? [] : game.units.filter((u) => u.nation === pid && (u.order?.kind === 'castle' ? game.castles[u.order.id]?.owner === p.from : u.order?.kind === 'unit' && game.units.find((x) => x.id === u.order.id)?.nation === p.from));
            const aims = [...new Set(going.filter((u) => u.order.kind === 'castle').map((u) => game.castles[u.order.id].name))];
            return (
              <div className="h14-over" style={{ fontSize: 16, fontWeight: 'normal' }}>
                <div className="card event-card envoy">
                  <div className="ev-art" style={{ background: n.color }}>{king ? <span className="ev-face"><img src={portraitURL(king, n.color)} alt="" width={72} height={72} /><small>♛ {king.name}</small></span> : <span className="ev-ic">✉️</span>}</div>
                  <h3>{n.name}의 사신</h3>
                  <div className="ev-tx">{vassalInboxText(game, p) || fixJosa(`${PACT[p.type]}을(를) 맺자고 합니다.`)}</div>
                  {PACT_NOTE[p.type] && <div className="ev-note">{pactNote(game, p.type)}{p.type !== 'truce' && fogOn(game) ? ' 그 나라가 보는 곳도 함께 보여요.' : ''}</div>}
                  {going.length > 0 && enemy(game, pid, p.from) && <div className="ev-note warn">⚠️ {fixJosa(aims.length ? `수락하면 지금 치고 있는 ${aims.slice(0, 2).join('·')}을(를) 더 칠 수 없어요` : `수락하면 치러 간 부대 ${going.length}곳이 멈춰요`)}</div>}
                  {(p.type === 'truce' || p.type === 'ally' || p.type === 'guard') && !game.rogue && !game.nations.some((x) => x.alive && !x.horde && x.id !== pid && x.id !== p.from && enemy(game, pid, x.id) && bordering(game, grid, pid, x.id)) && <div className="ev-note warn">⚠️ 받아들이면 가까이에 칠 수 있는 나라가 하나도 없어요. {p.type === 'truce' ? '반년' : '1년'} 동안 땅을 넓히기 어려워요</div>}
                  <div className="ev-sub"><span>우호 <b>{Math.round(relOf(game, pid, p.from))}</b></span><span>{n.name} 병력 <b>{fmtTroops(powerOf(game, p.from))}</b></span><span>우리 <b>{fmtTroops(powerOf(game, pid))}</b></span>{game.rogue && PACT_NOTE[p.type] && <span>맺은 약조 <b>{game.pacts.filter((x) => x.type !== 'vassal' && x.until > game.turn && (x.a === pid || x.b === pid)).length}/{pactMax(game)}</b></span>}</div>
                  <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
                    <button onClick={() => { if (cap) goTo(cap); setPeek(true); }}>📍 지도 보기</button>
                    <button className={p.type.startsWith('lord_') ? 'danger' : undefined} onClick={() => act((s) => answerInbox(s, 0, false))}>{p.type.startsWith('lord_') ? '⚔️ 거절하고 싸움' : '거절'}</button>
                    <button className="primary" disabled={p.type === 'ransom' && me.gold < p.price} onClick={() => act((s) => answerInbox(s, 0, true))}>{p.type === 'ransom' && me.gold < p.price ? '금 모자람' : '수락'}</button>
                  </div>
                </div>
              </div>
            );
          })()}
          {!playing && !game.spectator && !game.over && todoOpen && !tourOn && !(report && reportOpen) && (!game.inbox?.length || peek) && !game.eventsQ?.length && (() => {
            const T = todos;
            const groups = [['danger', '🚨 위급'], ['todo', '📝 할 일'], ['tip', '💡 이런 건 어때요']];
            return (
              <div className="h14-todo" role="dialog" aria-label="할 일 목록">
                <div className="todo-head">
                  <b>✅ 할 일 {todoN ? <span className="todo-n">{todoN}</span> : null}</b>
                  <small className="muted">{game.turn}순 {game.day + 1}일</small>
                  <label className="todo-auto" title="순이 바뀔 때마다 이 목록을 저절로 엽니다"><input type="checkbox" checked={todoAuto} onChange={(e) => setTodoAuto(e.target.checked)} /> 순마다 열기</label>
                  <button className="sm todo-x" aria-label="닫기" onClick={() => setTodoOpen(false)}>✕</button>
                </div>
                {!todoN && <div className="todo-empty">🎉 지금 챙길 일이 없습니다. 진행해도 좋아요.</div>}
                {groups.map(([sev, label]) => {
                  const list = T.filter((t) => t.sev === sev);
                  if (!list.length) return null;
                  return (
                    <div key={sev} className={`todo-group ${sev}`}>
                      {(T[0].sev === 'danger' || sev === 'tip') && <div className="todo-gl">{label}{sev !== 'tip' && <small> {list.length}</small>}</div>}
                      {list.map((t) => (
                        <div key={t.id} className={'todo-row' + (t.go ? ' clickable' : '') + (t.act?.label.length > 6 ? ' has-act' : '')} onClick={() => todoGo(t)} role={t.go ? 'button' : undefined} tabIndex={t.go ? 0 : undefined} onKeyDown={(e) => { if (t.go && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); todoGo(t); } }}>
                          <span className="todo-ic" aria-hidden>{t.icon}</span>
                          <span className="todo-tx"><b>{fixJosa(t.title)}</b>{t.sub ? <small>{fixJosa(t.sub)}</small> : null}</span>
                          {t.act && <button className={'sm' + (t.act.primary || t.sev === 'danger' ? ' primary' : '')} disabled={t.act.disabled} title={t.act.tip} onClick={(e) => { e.stopPropagation(); t.act.fn(); }}>{t.act.label}</button>}
                          {t.go && !t.act && <span className="todo-go" aria-hidden>›</span>}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            );
          })()}
          {report && reportOpen && !playing && !game.over && !game.inbox?.length && !game.eventsQ?.length && (() => {
            const S = report.sum, sg = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±');
            const dv = (a, b, f) => <b className={b - a > 0 ? 'up' : b - a < 0 ? 'down' : ''}>{sg(b - a)}{f(Math.abs(b - a))}</b>;
            return (
              <div className="h14-turnrep" onClick={(e) => e.target === e.currentTarget && setReportOpen(false)}><div className="h14-report">
                <div className="row" style={{ justifyContent: 'space-between' }}><b>📊 {S ? `${S.turn}순 결과` : '이번 순 소식'}</b><button className="sm" onClick={() => setReportOpen(false)}>✕</button></div>
                {S && (
                  <div className="rep-grid">
                    <span>💰 금</span><span>{fmtGold(S.gold[2])} {dv(S.gold[0], S.gold[2], fmtGold)}</span>
                    <small>{S.full ? <>명령에 씀 {sg(S.gold[1] - S.gold[0])}{fmtGold(Math.abs(S.gold[1] - S.gold[0]))} · </> : null}정산 {sg(S.gold[2] - S.gold[1])}{fmtGold(Math.abs(S.gold[2] - S.gold[1]))}</small>
                    <span>🌾 병량</span><span>{fmtGold(S.food[2])} {dv(S.food[0], S.food[2], fmtGold)}</span>
                    <small>{S.full && Math.round(S.food[1] - S.food[0]) ? <>순 동안 {sg(S.food[1] - S.food[0])}{fmtGold(Math.abs(S.food[1] - S.food[0]))} · </> : null}정산 {sg(S.food[2] - S.food[1])}{fmtGold(Math.abs(S.food[2] - S.food[1]))}</small>
                    <span>⚔️ 병력</span><span>{fmtTroops(S.troops[2])} {dv(S.troops[0], S.troops[2], fmtTroops)}</span>
                    <small>출진 {S.field ? fmtTroops(S.field) : '없음'}{[['전투 손실', 'myLoss'], ['적에게', 'foeLoss']].map(([t, k]) => [t, Math.round(S.rows.reduce((a, r) => a + r[k], 0))]).filter(([, v]) => v > 0).map(([t, v]) => ` · ${t} −${fmtTroops(v)}`).join('')}</small>
                    <span>🏯 성</span><span>{S.cities}곳</span>
                    <small>{S.gained.length ? <span className="up">얻음 {S.gained.join('·')}</span> : null}{S.gained.length && S.lost.length ? ' · ' : null}{S.lost.length ? <span className="down">잃음 {S.lost.join('·')}</span> : null}{!S.gained.length && !S.lost.length ? '변화 없음' : null}</small>
                  </div>
                )}
                {S?.rows.length ? (
                  <details className="rep-battles" open={S.rows.length <= 3}>
                    <summary>⚔️ 전투 {S.rows.length}건 (아군 −{fmtTroops(S.rows.reduce((a, r) => a + r.myLoss, 0))} / 적 −{fmtTroops(S.rows.reduce((a, r) => a + r.foeLoss, 0))})</summary>
                    {S.rows.slice(0, 12).map((r, i) => (
                      <div key={i} className={`rep-b ${r.win ? 'win' : 'lose'}`}>
                        <div><b>{r.title}</b> <small>{r.days}일</small></div>
                        <div>적 −{fmtTroops(r.foeLoss)} / 아군 −{fmtTroops(r.myLoss)}{r.siege && r.wall ? ` · 성벽 −${Math.round(r.wall)}` : ''}</div>
                        <small>{r.mine ? '우리가 친 힘' : '적이 친 힘'}: {r.why.join(' · ')}</small>
                      </div>
                    ))}
                  </details>
                ) : null}
                {report.news.map((t, i) => <div key={i} style={{ color: /잃|무너|사로|⚠️|병량/.test(t) ? '#ffb4a8' : undefined }}>{t}</div>)}
                <div className="row" style={{ justifyContent: 'flex-end', marginTop: 6 }}><button className="primary sm" onClick={() => setReportOpen(false)}>확인</button></div>
              </div></div>
            );
          })()}
          {news.length > 0 && !tourOn && !game.eventsQ?.length && !game.inbox?.length && !(report && reportOpen) && (
            <div className="news-stack" aria-live="polite">
              {news.map((n) => (
                <div key={n.id} className={`news-card ${n.tone || ''}`}>
                  <span className="news-ic">{n.icon}</span>
                  <span className="news-tx">{n.text}</span>
                  {n.report && <button className="xs" title="지난 순 결과 자세히" onClick={() => { setReportOpen(true); setNews((v) => v.filter((x) => x.id !== n.id)); }}>보기</button>}
                  {n.tile != null && <button className="xs" title="그 자리로" onClick={() => { focusTile(n.tile); pulses.current.push({ tile: n.tile, t0: performance.now(), col: '#ffd166' }); draw(); }}>📍</button>}
                  <button className="xs news-x" aria-label="닫기" onClick={() => setNews((v) => v.filter((x) => x.id !== n.id))}>✕</button>
                </div>
              ))}
            </div>
          )}
          {(() => {
            const o = offerGid && (game.traitOffers || []).find((x) => x.gid === offerGid); const gg = o && game.generals[o.gid];
            if (!o || !gg) return null;
            const opts = offerOpts(o), full = (gg.traits || []).length >= 3;
            const tiers = (k) => [1, 2, 3].map((t) => `${['', 'Ⅰ', 'Ⅱ', 'Ⅲ'][t]} ${tdesc(k, t)}`).join('\n');
            const close = () => { setOfferGid(null); setOfferPick(null); };
            // 고르면 다음 장수로 바로 이어 감
            const rest = (game.traitOffers || []).filter((x) => x !== o && game.generals[x.gid]?.status === 'active' && game.generals[x.gid].nation === pid);
            const done = (pick, forget) => { act((s) => answerOffer(s, o.gid, pick, forget)); setOfferPick(null); setOfferGid(rest.length ? rest[0].gid : null); };
            const all = async () => { if (await uiConfirm(`밀린 특성 ${rest.length + 1}개를 모두 알아서 고를까요?\n가진 특성 올리기를 먼저, 없으면 등급이 높은 것을 익힙니다.`, { ok: '모두 맡기기' })) { act((s) => answerAll(s)); close(); } };
            const choose = (i) => { const x = opts[i]; if (x[2] || !full) done(i, null); else setOfferPick(i); };
            const more = (game.traitOffers || []).filter((x) => x.gid === o.gid).length - 1;
            const steps = stepsOf(gg), step = steps[(o.lv || 1) - 1];
            return (
              <CModal open title={<>✨ {gg.name} — 새 특성 고르기<Help t={`${gg.band ? '내 장수단은 판을 넘어 공적이 쌓이고, 문턱을 넘을 때마다 능력치도 함께 자라 다음 판까지 남습니다. ' : ''}공적(쓰러뜨린 적 병사 수·내정 담당 기간)이 ${steps.slice(0, 5).map((v) => fmtTroops(v)).join('·')}에 이를 때마다 무작위 후보 3가지 중 하나를 고릅니다. 새 특성이나 가진 특성 한 단계 올리기가 섞여 나와요. 특성은 3개까지라, 가득 찼을 때 새 특성을 고르면 하나를 잊어야 합니다. 등급 Ⅰ→Ⅱ→Ⅲ으로 갈수록 효과가 커지고, 부대에서는 함께 간 장수 중 가장 높은 등급 하나가 적용돼요.`} /></>} onClose={close}>
                <div className="offer-head"><Face g={gg} size={36} col={me.color} /><div><b>{gg.name}</b><small className="muted"> 공적 {fmtTroops(gg.merit || 0)}{step ? ` · ${fmtTroops(step)} 달성` : ''}{more > 0 ? ` · 남은 고르기 ${more}번` : ''}</small><div className="gen-line" style={{ marginTop: 2 }}><Traits g={gg} /></div></div></div>
                {offerPick === null ? (
                  <>
                    <div className="muted" style={{ fontSize: 12.5, margin: '10px 0 6px' }}>하나를 고르세요{full ? ' (특성이 3개라 새 특성을 고르면 하나를 잊어야 해요)' : ''}</div>
                    <div className="offer-opts">
                      {opts.map((x, i) => (
                        <button key={i} className={'offer-opt' + (x[2] ? ' up' : '')} onClick={() => choose(i)}>
                          <span className="oo-top"><span className={`trait t${x[1]}`}>{traitName(x)}</span><span className="oo-kind">{x[2] ? `올리기 ${['', 'Ⅰ', 'Ⅱ', 'Ⅲ'][x[1] - 1]}→${['', 'Ⅰ', 'Ⅱ', 'Ⅲ'][x[1]]}` : T14[x[0]]?.cat === 'civ' ? '새 · 문관' : '새 · 무관'}</span><span className="help-q" role="button" tabIndex={0} data-tip={`${x[0]} 등급별 효과\n${tiers(x[0])}`} onClick={(e) => e.stopPropagation()}>?</span></span>
                          <span className="oo-desc">{x[2] ? `${tdesc(x[0], x[1] - 1)} → ${tdesc(x[0], x[1])}` : tdesc(x[0], x[1])}</span>
                        </button>
                      ))}
                    </div>
                    <div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}><button className="sm" onClick={close}>나중에</button><button className="sm" onClick={() => done(null)}>이번엔 고르지 않기</button></div>
                    {rest.length > 0 && <button className="sm" style={{ width: '100%', marginTop: 8 }} onClick={all}>✨ 남은 {rest.length + 1}개 모두 알아서 고르기</button>}
                  </>
                ) : (
                  <>
                    <div className="offer-new" style={{ marginTop: 10 }}><div><div className="muted" style={{ fontSize: 12 }}>새로 익힐 특성</div><b className={`trait t${opts[offerPick][1]}`} style={{ fontSize: 13 }}>{traitName(opts[offerPick])}</b><div style={{ fontSize: 12.5, marginTop: 2 }}>{tdesc(opts[offerPick][0], opts[offerPick][1])}</div></div></div>
                    <div className="muted" style={{ fontSize: 12.5, margin: '10px 0 4px' }}>무엇을 잊을까요?</div>
                    {(gg.traits || []).map((t, i) => (
                      <div key={i} className="line-row"><span className="line-tx"><b><span className={`trait t${t[1]}`}>{traitName(t)}</span></b><small className="muted">{tdesc(t[0], t[1])}</small></span><button className="sm" onClick={() => done(offerPick, i)}>잊고 배우기</button></div>
                    ))}
                    <div className="row" style={{ justifyContent: 'flex-start', marginTop: 8 }}><button className="sm" onClick={() => setOfferPick(null)}>← 다른 후보 보기</button></div>
                  </>
                )}
              </CModal>
            );
          })()}
          {itemPick && game.items?.[itemPick]?.n === pid && (() => {
            const k = itemPick, it = ITEMS[k], add = Object.entries(it.add), was = game.items[k].g, auto = !game.handGens;
            const L = Object.values(game.generals).filter((g) => g.nation === pid && g.status === 'active' && g.id !== was && !g.boss).sort((a, b) => itemFit(b, k) - itemFit(a, k)).slice(0, 20);
            return (
              <CModal open title={<>{it.icon} {itemName(game, k)} — 누구에게 줄까요?</>} onClose={() => setItemPick(null)}>
                <div className="muted" style={{ fontSize: 13.5, lineHeight: 1.5 }}>{it.note}. {itemText(k)}{auto && !game.items[k].pin ? ' — 여기서 손수 주면 그 장수가 계속 지닙니다.' : ''}</div>
                {auto && game.items[k].pin && <button className="qa on" style={{ width: '100%', marginTop: 8 }} onClick={() => { setItemPick(null); act((s) => letItem(s, k)); }}>✅ 다시 알아서 맡기기<small>순마다 가장 잘 쓸 장수에게</small></button>}
                <div className="it-pick">{L.map((g) => <div key={g.id} className="gen-row">
                  <Face g={g} size={38} col={me.color} /><GenCard g={g} pick /><span className="it-up">{add.map(([a, v]) => { const base = (g[a] || 0) - (g.itemAdd?.[a] || 0); return <span key={a}>{{ war: '무', lead: '통', intel: '지', pol: '정' }[a]} {base}→<b>{Math.min(100, base + v)}</b></span>; })}<button className="sm" onClick={() => { setItemPick(null); act((s) => moveItem(s, k, g.id)); }}>{ITEMS[g.item] && ITEMS[k] && was != null ? '맞바꾸기' : ITEMS[g.item] ? '바꿔 주기' : '주기'}</button></span></div>)}</div>
              </CModal>);
          })()}
          {tip && createPortal((() => {
            const W = Math.min(270, window.innerWidth - 16), left = Math.max(8, Math.min(window.innerWidth - W - 8, tip.x - W / 2));
            const below = tip.y + 8 + 90 < window.innerHeight;
            return <div className="tip-pop" role="tooltip" style={{ left, width: W, ...(below ? { top: tip.y + 6 } : { bottom: window.innerHeight - tip.top + 6 }) }}>{tip.text}</div>;
          })(), document.body)}
          {tourOn && <HexTour steps={tourSteps} paused={!playing && !game.over && !!(game.inbox?.length || game.eventsQ?.length || (report && reportOpen))} onClose={() => { setTourOn(false); setSel(null); setTab('home'); if (game.tutorial) { setGame((g) => ({ ...g, tutorial: false })); toast('튜토리얼 끝! 이 판은 연습용이라 자동 저장되지 않아요. 🚪 나가서 원하는 나라로 새로 시작하세요.'); } }} />}
          {game.over && game.result && <Result game={game} onExit={onExit} onContinue={() => act((s) => { s.keepPlaying = { ...s.over, turn: s.turn }; s.over = null; s.famed = true; s.result = null; return { ok: true, msg: '계속 진행합니다 — 남은 나라를 모두 꺾으면 완전한 통일!' }; })} />}
          {game.affair && !game.over && affairOpen && !playing && !tourOn && !game.eventsQ?.length && !game.inbox?.length && <AffairCard key={game.affair.turn} game={game} onPick={(i) => act((s) => answerAffair(s, i, grid))} onClose={() => setAffairOpen(false)} />}
          {game.rogue && !game.over && cardOpen && !playing && !game.eventsQ?.length && !game.inbox?.length && <CardPick key={`${game.turn}.${game.rogue.offers.length}`} game={game} onFx={cardFx} onPick={(i) => act((s) => pickCard(s, i, grid))} onReroll={() => act((s) => rerollCard(s))} onClose={() => setCardOpen(false)} />}
        </div>
        {!booted && <div className="boot-loading"><div className="spinner" /><b>지도를 그리는 중…</b><small className="muted">바다·지형·영토를 그리고 있어요 (큰 지도는 몇 초 걸려요)</small></div>}
        <div ref={panelRef} className={'h14-panel' + (sheet ? ' open' : '') + (sel ? ' has-sel' : '')} style={{ '--sheet-h': `${sheetH}vh` }}>
          {/* 폰: 손잡이를 위아래로 끌어 높이 조절 (짧게 누르면 작게↔크게), 아주 내리면 닫힘 */}
          <div className="h14-sheethead">
          <div
            className="h14-grip"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              const y0 = e.clientY, h0 = sheetH;
              let moved = false;
              const mv = (ev) => { const dy = ev.clientY - y0; if (Math.abs(dy) > 4) moved = true; setSheetH(Math.max(15, Math.min(88, h0 - (dy / window.innerHeight) * 100))); };
              const up = (ev) => {
                window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
                const h = h0 - ((ev.clientY - y0) / window.innerHeight) * 100;
                if (!moved) setSheetH(h0 > 65 ? 55 : 80);
                else if (h < 12) { setSheet(false); setSheetH(h0); }
              };
              window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
            }}
          />
            <button className="sm h14-close" title="닫고 선택 해제" onClick={() => { setSheet(false); setSel(null); setSortieOpen(false); }}>✕</button>
          </div>
          {panel}
        </div>
      </div>
    </div>
  );
}

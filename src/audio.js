// 소리: 배경음악 · 효과음 · 자연 소리. 소리 파일은 하나도 없고 악기부터 모두 셈으로 만들어 냄 (src/audio/*)
//  bank.js 악기와 효과음 재료 · worker.js 뒤에서 만들기 · songs.js 악보 · music.js 곡 이어 틀기 · sfx.js 효과음 · cue.js 어떤 소리를 낼지
import { makeRig } from './audio/rig.js';
import { makeMusic } from './audio/music.js';
import { makeSfx, makeAmb, uiJobs, firstJobs, gameJobs } from './audio/sfx.js';
import { ask, keep, whenBaked, stats, ready } from './audio/store.js';
import { compile, regionOf } from './audio/score.js';
import { REGION, TURN } from './audio/songs.js';

const KEY = 'tablewar-audio', DEF = { bgm: true, sfx: true, amb: true, vm: 70, vs: 80, va: 60 };
let opt = (() => { try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEF }; } })();
const subs = new Set();
export const audioOpt = () => ({ ...opt });
export const onAudio = (f) => { subs.add(f); return () => subs.delete(f); };

let ctx = null, rig = null, music = null, fx = null, amb = null, timer = 0;
let scene = '', region = 'east', mood = 'calm', heatAt = 0, ambGoal = {}, quietEnd = false;
const curve = (v) => (Math.max(0, Math.min(100, v)) / 100) ** 1.7; // 손잡이를 반쯤 내리면 귀에도 반쯤 작게 들리도록
const vols = () => ({ bgm: opt.bgm ? curve(opt.vm) * 0.92 : 0, sfx: opt.sfx ? curve(opt.vs) * 1.3 : 0, amb: opt.amb ? curve(opt.va) * 1.5 : 0 });
const any = () => opt.bgm || opt.sfx || opt.amb;

// 배경음악·효과음·자연 소리 켜고 끄기(bgm·sfx·amb) 또는 크기(vm·vs·va, 0~100)
export function setAudio(k, v) {
  opt = { ...opt, [k]: v }; const on = { vm: 'bgm', vs: 'sfx', va: 'amb' }[k]; if (on) opt[on] = v > 0; else if (v && !opt[{ bgm: 'vm', sfx: 'vs', amb: 'va' }[k]]) opt[{ bgm: 'vm', sfx: 'vs', amb: 'va' }[k]] = DEF[{ bgm: 'vm', sfx: 'vs', amb: 'va' }[k]];
  try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch { /* 저장 못 해도 이번 실행엔 적용 */ }
  if (rig) { const q = vols(); rig.music.set(q.bgm); rig.sfx.set(q.sfx); rig.amb.set(q.amb); music.quiet(!opt.bgm); amb.set(opt.amb ? ambGoal : {}); if (any()) wake(); else rest(); }
  stock(); subs.forEach((f) => f(audioOpt()));
}

// 한 번에 모두 끄고, 다시 누르면 켜져 있던 것만 되살림
export function muteAll() {
  if (any()) { const back = { bgm: opt.bgm, sfx: opt.sfx, amb: opt.amb }; for (const k in back) opt = { ...opt, [k]: false }; opt.back = back; } else opt = { ...opt, bgm: true, sfx: true, amb: true, ...(opt.back || {}) };
  setAudio('bgm', opt.bgm);
}

// ── 재료 미리 만들기: 당장 필요한 것부터 ──
const pile = (id, n = 99) => compile(id, region).bars.slice(0, n).flatMap((b) => b.need);
function stock() {
  if (!any() || !scene) return;
  if (opt.sfx) ask(uiJobs(), 0);
  if (ctx) ask([`r:${ctx.sampleRate}`], 1);
  if (opt.bgm) {
    if (scene === 'title') { ask(pile('title', 5), 2); ask(pile('title'), 3); }
    else { const l = REGION[region].calm; ask(pile(l[0], 3), 2); ask(pile(l[0]), 4); ask(pile('tension'), 6); ask(pile('battle', 6), 7); ask(l.slice(1).flatMap((x) => pile(x)), 8); ask(pile('battle'), 8); ask(pile('crisis'), 9); for (const k in TURN) ask(TURN[k].flatMap((x) => pile(x)), 9); }
  }
  if (opt.sfx) ask(firstJobs(), scene === 'title' ? 2.5 : 1);
  if (opt.sfx) ask(gameJobs(), scene === 'title' ? 6 : 1.5); // 첫 화면에서 미리 만들어 두면 게임에 들어가자마자 소리가 남
}
whenBaked((job) => { if (rig && job[0] === 'r') rig.setRoom(); });

// ── 켜고 쉬기 ── 브라우저는 사람이 한 번 눌러야 소리를 낼 수 있고, 다른 앱으로 가면 멈춰야 함
function boot() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC || ctx) return;
  try { ctx = new AC({ latencyHint: 'balanced' }); } catch { try { ctx = new AC(); } catch { return; } }
  rig = makeRig(ctx, vols()); music = makeMusic(rig); fx = makeSfx(rig); amb = makeAmb(rig); music.setRegion(region); music.quiet(!opt.bgm); amb.set(opt.amb ? ambGoal : {}); aim(); rig.setRoom(); stock();
  ctx.onstatechange = () => { if (ctx.state === 'running') run(); };
}
function run() { if (!timer) { timer = setInterval(beat, 180); beat(); } }
function rest() { if (timer) { clearInterval(timer); timer = 0; } if (ctx?.state === 'running') ctx.suspend().catch(() => {}); }
function wake() { if (!any() || document.visibilityState === 'hidden') return; if (!ctx) boot(); if (!ctx) return; if (ctx.state !== 'running') ctx.resume?.()?.then?.(run, () => {}); else run(); }
export const unlockAudio = wake;
let lastBeat = 0;
function beat() {
  if (!ctx || ctx.state !== 'running') return; const now = ctx.currentTime;
  // 싸움이 벌어져도 한동안 명령만 고르고 있으면 긴장 곡으로 가라앉힘
  if (scene === 'game' && (mood === 'battle' || mood === 'crisis') && now - heatAt > 26) { music.set('tension'); }
  music.tick(); if (now - lastBeat > 0.7) { lastBeat = now; amb.tick(); }
}
if (typeof window !== 'undefined' && window.addEventListener) {
  for (const t of ['pointerup', 'touchend', 'click', 'keydown', 'mousedown']) window.addEventListener(t, () => { if (!ctx || ctx.state !== 'running') wake(); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') rest(); else if (ctx) wake(); });
  window.addEventListener('pagehide', rest); window.addEventListener('pageshow', () => { if (ctx) wake(); });
  // 앱(APK)이나 홈 화면에 설치한 곳은 누르지 않아도 소리를 낼 수 있음
  setTimeout(() => { if (window.Capacitor || window.matchMedia?.('(display-mode: standalone)').matches) wake(); }, 900);
  setTimeout(stock, 1200);
}

// ── 화면·분위기 ──
const aim = () => { if (!music || !scene) return; music.set(scene === 'title' ? 'title' : mood); };
// 첫 화면('title')이나 게임('game', 내 나라 문화권)으로 들어감
export function setScene(name, civ) {
  const r = name === 'game' ? regionOf(civ) : region; quietEnd = false;
  if (name === scene && r === region) return; scene = name; mood = 'calm'; want = 'calm'; days = 0; heatAt = 0;
  if (r !== region) { region = r; music?.setRegion(r); }
  if (name === 'game') { const set = new Set([...Object.values(TURN).flat(), 'crisis', 'win', 'lose', ...REGION[region].calm].flatMap((x) => pile(x))); for (const j of gameJobs()) set.add(j); keep(set); } // 이제 안 쓰는 악기는 버려 메모리를 비움
  else setAmbient({ torch: 0.75, wind: 0.25, night: 0.4 }); // 달밤의 성: 횃불과 풀벌레
  aim(); stock();
}
let want = 'calm', days = 0;
const RANK = { calm: 0, tension: 1, battle: 2, crisis: 3 };
// 하루마다 부름. 싸움은 바로, 가라앉을 때는 이틀쯤 지켜보고 바꿈 (왔다 갔다 하지 않게)
export function setMood(m) {
  if (m === want) days += 1; else { want = m; days = 1; }
  if (ctx && m !== 'calm') heatAt = Math.max(heatAt, RANK[m] >= 2 ? ctx.currentTime : 0);
  if (m === mood) { if (scene === 'game') aim(); return; }
  if (days >= (RANK[m] >= 2 ? 1 : RANK[m] > RANK[mood] ? 2 : 3)) { mood = m; if (scene === 'game') aim(); }
}
export const heat = (sec) => { if (music) { music.heat(sec); heatAt = ctx.currentTime; } }; // 날이 흐르며 싸우는 동안 온 힘으로
export function musicOnce(id) { if (music && opt.bgm) { music.play(id); mood = 'calm'; want = 'calm'; aim(); } }
export function setAmbient(g) { ambGoal = g; if (amb) amb.set(opt.amb ? g : {}); }

// ── 효과음 ──
let acted = -1;
export function holdSfx(sec) { fx?.hold(sec); }
export function sfx(kind, o) { if (!opt.sfx || !fx) return; if (kind === 'click') kind = 'tap'; acted = performance.now(); fx.play(kind, o); }
// 단추 소리: 그 단추가 다른 소리(명령 등)를 냈으면 겹치지 않게 내지 않음
export function uiSfx(kind, after = 0) { if (!opt.sfx || !kind) return; const t = performance.now(); setTimeout(() => { if (acted < t - after && fx) fx.play(kind); }, 0); }
export const audioState = () => ({ opt, scene, region, mood, ctx: ctx?.state, rate: ctx?.sampleRate, music: music?.state, amb: amb?.state, store: stats(), ready });
if (typeof window !== 'undefined') window.__snd = { state: audioState, test: () => ({ ctx, rig, music, fx, amb }) }; // 시험용

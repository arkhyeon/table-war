// 그래픽 설정: 단계(자동·저·중·고)와 움직임 하나하나 켜고 끄기. 이 기기에만 저장
import { pref, setPref } from './prefs.js';

export const LEVELS = [['auto', '자동'], ['low', '저'], ['mid', '중'], ['high', '고']];
export const LEVEL_DESC = { auto: '기기에 맞춰 고르고 끊기면 한 단계 내려요', low: '옛날 폰·배터리 아끼기. 해상도를 낮추고 움직임을 멈춰요', mid: '보통 폰. 또렷함은 조금 줄이고 가벼운 움직임만', high: '새 폰·PC. 가장 또렷하고 모든 효과' };
// [이름, 표시, 설명, 켜지는 가장 가벼운 단계(0 고 · 1 중 · 2 저)]
export const EFFECTS = [
  ['weather', '비·눈·바람', '날씨가 화면에 내림. 꺼도 날씨의 규칙은 그대로', 1], ['ground', '땅의 눈·계절', '쌓인 눈, 비에 젖은 땅, 언 강, 철마다 바뀌는 풀과 나무 색', 2], ['water', '바다·강 물결', '물이 일렁이고 반짝임', 1], ['clouds', '구름 그림자', '땅 위로 구름 그림자가 지나감', 0],
  ['flags', '깃발 흔들림', '부대 깃발이 바람에 흔들림', 1], ['fire', '불·연기·먼지', '공격받는 성의 불길, 행군 먼지', 1], ['fog', '안개 일렁임', '가려진 땅의 안개가 흐름', 0], ['ui', '단추 반짝임', '단추 빛과 알림 깜빡임', 1],
];
const DPR = [2.5, 1.75, 1.25], DPR_PC = [3, 2, 1.25], DPR_UI = [3, 2, 1.5], FPS = [30, 15, 10];
// 처음 볼 때 기기 짐작: 0 새 기기 · 1 보통 · 2 오래된 기기 (메모리·코어 수·그래픽 칩 이름)
const guess = (() => {
  try {
    const mem = navigator.deviceMemory || 8, core = navigator.hardwareConcurrency || 8; let gpu = '';
    const gl = document.createElement('canvas').getContext('webgl'); if (gl) { const x = gl.getExtension('WEBGL_debug_renderer_info'); gpu = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext(); }
    if (/Apple/i.test(gpu)) return 0; // 아이폰·아이패드·맥은 코어 수를 적게 알려 줘 「중」으로 잘못 짐작했음 (느리면 알아서 내려감)
    if (mem <= 2 || /Adreno.{0,6} [2-4]\d\d\b|Mali-(4|T)|PowerVR.*(SGX|G6|GE8)/i.test(gpu)) return 2;
    return mem <= 4 || core <= 4 || /Adreno.{0,6} (5\d\d|60\d|61\d)\b|Mali-G(31|5[127])|PowerVR/i.test(gpu) ? 1 : 0;
  } catch { return 0; }
})();
let st = (() => {
  const v = pref('gfx', {}), mode = LEVELS.some((l) => l[0] === v.mode) ? v.mode : 'auto', fx = pref('gfxFx', null) || (pref('motion', true) ? {} : Object.fromEntries(EFFECTS.map((e) => [e[0], false])));
  const old = v.lv && Date.now() - (v.at || 0) > 3 * 864e5; // 자동으로 내린 지 사흘이 지나면 한 단계 되돌려 다시 재 봄
  return { mode, lv: Math.max(guess, (v.lv || 0) - (old ? 1 : 0)), at: v.at || 0, fx };
})();
const subs = new Set(); let now = null;
const calc = () => { const q = st.mode === 'auto' ? st.lv : { high: 0, mid: 1, low: 2 }[st.mode], on = {}; for (const [k, , , min] of EFFECTS) on[k] = st.fx[k] ?? q <= min; now = { q, on, mode: st.mode, any: EFFECTS.some(([k]) => k !== 'ui' && k !== 'ground' && on[k]), fx: st.fx, grid: pref('grid', false) }; };
calc();
const save = () => { setPref('gfx', { mode: st.mode, lv: st.lv, at: st.at }); setPref('gfxFx', st.fx); calc(); for (const f of subs) f(now); };
export const setGrid = (v) => { setPref('grid', v); save(); }; // 칸 눈금 항상 보기 (단계를 바꿔도 그대로)
export const gfx = () => now;
export const onGfx = (f) => { subs.add(f); return () => subs.delete(f); };
export const setLevel = (mode) => { st = { mode, lv: guess, at: Date.now(), fx: {} }; save(); }; // 단계를 고르면 그 단계의 기본 움직임으로
export const setEffect = (k, v) => { st = { ...st, fx: { ...st.fx, [k]: v } }; save(); };
export const setAll = (v) => { st = { ...st, fx: Object.fromEntries(EFFECTS.map((e) => [e[0], v])) }; save(); };
export const stepDown = () => { if (st.mode !== 'auto' || st.lv >= 2) return false; st = { ...st, lv: st.lv + 1, at: Date.now() }; save(); return true; };
export const mapDpr = (phone) => Math.min(window.devicePixelRatio || 1, (phone ? DPR : DPR_PC)[now.q]);
export const uiDpr = () => Math.min(window.devicePixelRatio || 1, DPR_UI[now.q]);
// 가만히 있을 때 움직임을 다시 그리는 간격(ms). 15초 넘게 손대지 않으면 초당 8장으로 줄여 발열을 낮춤
let touched = 0; for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel']) window.addEventListener(e, () => { touched = performance.now(); }, { capture: true, passive: true });
export const restMs = () => (performance.now() - touched > 15000 ? 125 : 1000 / FPS[now.q]);

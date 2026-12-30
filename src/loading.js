// 불러오는 화면의 진행: 무거운 일을 몇 걸음으로 나눠, 걸음을 마칠 때마다 막대가 나아감 (화면은 components/Loading.jsx)
// 한 걸음 안에서는 기기가 계산하느라 화면이 멈추므로, 걸음 앞에서 한 번 그리고 시작함
import { useEffect, useState } from 'react';
import { TIPS } from './tips.js';

let now = null, off = 0; const subs = new Set(), tell = () => subs.forEach((f) => f());
const put = (o) => { now = o && { ...now, ...o }; tell(); };
const shown = () => new Promise((r) => { let on = true; const end = () => { if (on) { on = false; r(); } }; requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(end, 0))); setTimeout(end, 160); }); // 바뀐 글이 화면에 나온 뒤 (화면이 가려져 있으면 0.16초 뒤)
export function useLoading() { const [v, set] = useState(now); useEffect(() => { const f = () => set(now); subs.add(f); f(); return () => subs.delete(f); }, []); return v; }
// load('난세 도전 3단계', [['대륙을 그리는 중', 5, () => …], …]): 앞 걸음의 결과를 다음 걸음에 넘기고 마지막 결과를 돌려줌
// 다 되어도 화면은 남아 있음 — 지도가 처음 그려지면 loadDone()이 닫음 (hold: 0이면 바로 닫음). 오류가 나면 닫고 그대로 던짐
export async function load(title, steps, { hold = 0.72, sub = '' } = {}) {
  clearTimeout(off); const sum = steps.reduce((a, s) => a + s[1], 0); let at = 0, r;
  now = { title, sub, p: 0.04, text: steps[0][0], tip: TIPS[Math.floor(Math.random() * TIPS.length)] }; tell();
  try { for (const [text, w, f] of steps) { put({ text }); await shown(); r = await f(r); at += w; put({ p: Math.max(0.04, (at / sum) * (hold || 1)) }); } } catch (e) { now = null; tell(); throw e; }
  if (hold) { put({ text: '전장을 그리는 중' }); off = setTimeout(loadDone, 20000); } else loadDone(); return r;
}
export function loadDone() { clearTimeout(off); if (!now) return; put({ p: 1, text: '준비 완료' }); off = setTimeout(() => { now = null; tell(); }, 260); }

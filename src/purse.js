// 옥 지갑: 이 기기에 저장 (장수단을 새로 만들어도 남음). 벌이와 값은 game/jade.js
// purse = { v, jade 지금 가진 것, got 모두 번 것, used 모두 쓴 것, day 「오늘의 첫 판」을 준 날, free 무료 모집을 쓴 날, g1 카드팩이 새로 나온 날의 선물을 줬음, tell 아직 안 알린 선물, log: [[때, 까닭, 몫]…] }
import { useEffect, useState } from 'react';
import { loadPurse, savePurse } from './storage.js';
import { loadMeta, loadAchievements } from './game/achievements.js';
import { JADE } from './game/jade.js';
import { bookJade } from './game/recruit.js';

const subs = new Set();
const note = (p, why, n) => { p.log = [...(p.log || []), [Date.now(), why, n]].slice(-40); };
const put = (p) => { savePurse(p); subs.forEach((f) => f()); return p; };
// 처음이면: 지금까지 깬 단계와 업적만큼 한꺼번에 줌
function born() { const m = loadMeta(), n = Object.keys(loadAchievements()).length, jade = JADE.hello + m.top * JADE.stage + n * JADE.medal; return put({ v: 1, jade, got: jade, used: 0, day: '', log: [[Date.now(), m.top || n ? '지금까지 깬 단계와 업적' : '첫 선물', jade]], g1: 1, tell: ['첫 선물', jade] }); }
// 이미 하던 사람: 카드팩이 새로 나온 뒤 처음 열 때 한 번
function gift(p) { p.g1 = 1; p.jade += JADE.gift; p.got += JADE.gift; p.tell = ['새 카드팩 기념', JADE.gift + (p.hello ? p.log[0]?.[2] || 0 : 0)]; delete p.hello; note(p, '새 카드팩 기념', JADE.gift); return put(p); }
export const purse = () => { const p = loadPurse(); return !p ? born() : p.g1 ? p : gift(p); };
export const jadeNow = () => purse().jade;
export function earn(rows) { const p = purse(); let sum = 0; for (const [why, n] of rows) { if (!(n > 0)) continue; sum += n; note(p, why, n); } if (sum) { p.jade += sum; p.got += sum; put(p); } return sum; }
export function spend(n, why) { const p = purse(); if (!(n >= 0) || p.jade < n) return false; p.jade -= n; p.used += n; note(p, why, -n); put(p); return true; }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export const freshDay = () => purse().day !== today();
export function markDay() { const p = purse(); p.day = today(); put(p); }
// 하루 한 번 무료 모집 (나중에 「광고 보고 한 번 더」를 넣을 자리)
export const freeDraw = () => purse().free !== today();
export function takeFree() { const p = purse(); p.free = today(); put(p); }
export function payBook(was, now) { const n = bookJade(was, now); if (n > 0) earn([['도감', n]]); return n; } // 도감 열 사람마다
export function hello() { const p = purse(), t = p.tell; if (!t) return null; delete p.tell; put(p); return t; } // 선물로 받은 옥을 한 번만 알려 줌: [까닭, 몫]
export function useJade() { const [n, set] = useState(jadeNow); useEffect(() => { const f = () => set(jadeNow()); subs.add(f); f(); return () => subs.delete(f); }, []); return n; }

// ── 값을 치르는 길 ── 지금은 옥뿐. 나중에 「광고 보고 받기」 같은 길을 넣을 때는 여기에 한 줄만 더하면 낫기·다시 뽑기·상자 자리에 한꺼번에 나옴
//   { by, cost, ok, run: async () => 치렀으면 true }
export const waysFor = (kind, cost, why) => [{ by: 'jade', cost, ok: jadeNow() >= cost, run: async () => spend(cost, why) }];

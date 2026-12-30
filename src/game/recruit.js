// ───────── 장수 모집 · 특성 사기: 규칙만 (화면은 components/Recruit.jsx · BandHall.jsx, 값은 jade.js) ─────────
// 이름난 역사 인물 가운데서 옥으로 뽑음. 네 갈래(삼국지·동아시아·초원과 남방·유럽) 가운데 하나를 골라 뽑아, 같은 사람을 다시 만날 일이 너무 드물지 않게 함
//   · 처음 온 사람(★1)은 젊은 시절: 가장 높은 능력은 거의 그대로, 나머지는 아직 덜 여묾. 별 다섯이면 역사 속 능력과 같거나 조금 더 높음
//   · 이미 있는 장수를 다시 뽑으면 그 사람의 별이 하나 오름(승급). 별이 다 찬 사람은 더 나오지 않음
//   · 확률: 가장 높은 능력이 90대인 사람이 10%, 나머지가 90%. 90대 없이 아홉 번을 뽑으면 열 번째는 꼭 90대. 이미 함께하는 장수는 세 배로 잘 나옴 (승급할 일이 있게)
import { POOLS } from './generals.js';
import { EXTRA, RULERS } from './hex14roster.js';
import { histTraitsOf } from './histtraits.js';
import { T14 } from './hex14traits.js';
import { traitFit } from './hex14merit.js';
import { STATS, STAR_MAX, starOf, gainMan, whoOf } from './band.js';
import { JADE } from './jade.js';

export const REGIONS = [['tk', '삼국지'], ['east', '동아시아'], ['far', '초원·남방'], ['euro', '유럽']];
const EAST = new Set(['china', 'korea', 'japan', 'jurchen']), EURO = new Set(['byzantine', 'rome', 'frank', 'english', 'german', 'iberian', 'italian', 'slavic', 'magyar', 'nordic', 'scottish', 'balkan', 'dutch']);
const regOf = (pool) => (pool.startsWith('tk') ? 'tk' : EAST.has(pool) ? 'east' : EURO.has(pool) ? 'euro' : 'far');
export const DRAW = { hi: 0.1, sure: 10, shown: 90, again: 3 }; // hi: 90대가 나올 확률 · sure: 이 횟수 안에는 꼭 한 명 · shown: 「90대」의 잣대 (처음 왔을 때의 가장 높은 능력) · again: 이미 있는 장수는 이만큼 잘 나옴

// ★1의 능력치와, 별 다섯까지 오를 몫
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
function youth(d) {
  const top = STATS.reduce((a, k) => (d[k] > d[a] ? k : a), 'war'), sum = STATS.reduce((a, k) => a + d[k], 0), first = Math.max(d[top] - 4, Math.round(70 + (d[top] - 74) * 0.35));
  const cut = cl((sum - d[top] + first - cl(250 + 0.25 * (sum - 300), 225, 275)) / 3, -16, 30), m = {}, pk = {}; // 모자란 사람은 북돋우고 뛰어난 사람은 깎아, 처음 왔을 때의 능력 합이 220~270쯤이 되게 (허탕은 없고, 어디가 뛰어난지가 다름)
  for (const k of STATS) { m[k] = k === top ? first : cl(Math.round(d[k] - cut), 12, first - 3); pk[k] = k === top ? 4 : Math.max(0, Math.min(97, Math.max(d[k], m[k] + 16)) - m[k]); }
  return { m, pk, top: first };
}
let ALL = null;
export function people() { // 뽑을 수 있는 사람들: 명단의 장수 + 그 시대의 다른 장수들 + 삼국지 군주
  if (ALL) return ALL; const L = new Map(), put = (d, pool) => { if (L.has(d.name) || /자매/.test(d.name)) return; const { m, pk, top } = youth(d), tr = (histTraitsOf(d.name) || []).filter(([t]) => T14[t]), hi = top >= DRAW.shown; L.set(d.name, { name: d.name, reg: regOf(pool), hi, top, full: { war: d.war, lead: d.lead, intel: d.intel, pol: d.pol }, own: tr, man: { name: d.name, who: d.name, face: { n: d.name, p: pool, w: d.war, i: d.intel }, ...m, pk, tr: tr.slice(0, hi ? 2 : 1).map(([t, g], i) => [t, hi && !i ? Math.min(2, g) : 1]), from: '모집' } }); };
  const HOME = { 조조: 'tk_cao', 원소: 'tk_yuan', 손권: 'tk_sun', 손책: 'tk_sun', 유비: 'tk_liu_bei', 유표: 'tk_liu_biao', 유장: 'tk_liu_zhang', 장로: 'tk_zhang_lu', 마등: 'tk_ma', 공손도: 'tk_gongsun', 사섭: 'tk_shi', 조비: 'tk225_wei', 맹획: 'tk_nanman' };
  for (const [n, d] of Object.entries(RULERS)) put(d, HOME[n] || 'tk_free');
  for (const SRC of [POOLS, EXTRA]) for (const k of Object.keys(SRC).sort((a, b) => b.startsWith('tk') - a.startsWith('tk'))) for (const d of SRC[k]) put(d, k);
  return (ALL = [...L.values()]);
}
let BY = null; export const personOf = (name) => (BY ||= new Map(people().map((p) => [p.name, p]))).get(name) || null;

// 이 갈래에서 지금 뽑힐 수 있는 사람과 저마다의 확률 (별이 다 찬 사람은 빠짐)
export function oddsOf(b, reg) {
  const mine = new Map((b?.men || []).map((m) => [whoOf(m), starOf(m)])), L = people().filter((p) => p.reg === reg && !(mine.get(p.name) >= STAR_MAX)), w = (p) => (mine.has(p.name) ? DRAW.again : 1), sum = (hi) => L.reduce((a, p) => a + (p.hi === hi ? w(p) : 0), 0), hi = sum(true), lo = sum(false), ph = !hi ? 0 : !lo ? 1 : DRAW.hi;
  return L.map((p) => ({ p, odds: (w(p) * (p.hi ? ph : 1 - ph)) / (p.hi ? hi : lo) })).sort((a, z) => z.p.top - a.p.top || (a.p.name < z.p.name ? -1 : 1));
}
export const leftSure = (b) => Math.max(1, DRAW.sure - (b.pity || 0)); // 몇 번 안에 90대가 꼭 나오나
// n번 뽑기: 얻은 것은 바로 장수단에. [{ p, k 장수 번호, up 오른 뒤의 별(처음이면 0), hi }]
export function drawMen(b, reg, n, rng) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const L = oddsOf(b, reg); if (!L.length) break; const his = L.filter((q) => q.p.hi), los = L.filter((q) => !q.p.hi), hi = his.length > 0 && (!los.length || leftSure(b) <= 1 || rng() < DRAW.hi), S = hi ? his : los; let x = rng() * S.reduce((a, q) => a + q.odds, 0); const { p } = S.find((q) => (x -= q.odds) <= 0) || S[S.length - 1];
    b.pity = hi ? 0 : (b.pity || 0) + 1; out.push({ p, hi, ...gainMan(b, JSON.parse(JSON.stringify(p.man))) });
  }
  return out;
}

// ── 특성 ── 빈칸에 새로 익히거나, 있던 것을 다른 것으로 바꾸거나, 한 등급 올림. 그 사람이 역사에서 이름을 떨친 특성(고유)은 반값
export const SLOTS = 3;
export const ownTraits = (m) => (histTraitsOf(whoOf(m)) || []).filter(([t]) => T14[t]).map(([t]) => t);
export const traitCost = (m, id, grade) => JADE.trait[grade] / (ownTraits(m).includes(id) ? 2 : 1); // grade: 되려는 등급
export const traitList = (m) => { const own = ownTraits(m), has = new Set((m.tr || []).map(([t]) => t)); return Object.keys(T14).filter((t) => !has.has(t)).map((t) => ({ t, own: own.includes(t), fit: traitFit(m, t) })).sort((a, z) => z.own - a.own || z.fit - a.fit); }; // 고유 특성 먼저, 그다음은 잘 어울리는 것부터
export function setTrait(b, k, slot, id) { const m = b.men.find((x) => x.k === k); if (!m || !T14[id] || m.tr.some(([t]) => t === id) || slot > SLOTS - 1) return false; if (slot < m.tr.length) m.tr = m.tr.map((t, i) => (i === slot ? [id, 1] : t)); else if (m.tr.length < SLOTS) m.tr = [...m.tr, [id, 1]]; else return false; return true; }
export function raiseTrait(b, k, slot) { const m = b.men.find((x) => x.k === k), t = m?.tr[slot]; if (!t || t[1] >= 3) return false; m.tr = m.tr.map((x, i) => (i === slot ? [x[0], x[1] + 1] : x)); return true; }

// ── 도감 ── 열 사람을 새로 만날 때마다 옥
export const bookJade = (was, now) => (Math.floor(now / 10) - Math.floor(was / 10)) * JADE.book;
export const inBook = (b) => new Set((b.book || []).filter((n) => personOf(n)));

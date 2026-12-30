// ───────── 장수 모집: 규칙만 (화면은 components/Recruit.jsx · BandHall.jsx, 값은 jade.js) ─────────
// 이름난 역사 인물 가운데서 옥으로 뽑음. 카드팩(packs.js)은 전체 하나, 시대마다, 나라마다
//   · 처음 온 사람(★1)은 젊은 시절: 가장 높은 능력은 거의 그대로, 나머지는 아직 덜 여묾
//   · 이미 있는 장수를 다시 뽑으면 그 사람의 별이 하나 오름(승급). 별이 다 찬 사람은 더 나오지 않음
//   · 확률(RATE): 가장 높은 능력이 90대 4% · 80대 26% · 79 이하 70%. 이미 함께하는지는 확률에 상관없음 (함께하는 장수가 잘 나오게 하면 흔한 사람만 겹침)
//   · 10회에는 1회를 더 주고, 그 열하나 가운데 80대 이상이 꼭 하나. 90대 없이 아흔아홉 번이면 백 번째는 꼭 90대 (팩을 바꿔도 이어서 셈)
//   · 집중 모집: 팩마다 90대 한 사람을 골라 두면, 90대가 나올 때 절반은 그 사람. 백 번째는 꼭 그 사람. 태어나 처음 하는 10+1회도 꼭 그 사람 (좋은 사람이 나올 때까지 지우고 새로 시작하지 않아도 되게)
import { POOLS } from './generals.js';
import { EXTRA, RULERS } from './hex14roster.js';
import { histTraitsOf } from './histtraits.js';
import { T14 } from './hex14traits.js';
import { traitFit } from './hex14merit.js';
import { STATS, STAR_MAX, starOf, gainMan, whoOf } from './band.js';
import { ITEMS } from './itemdata.js';
import { PACKS, heroes, natByName, eraOfOld, inPack } from './packs.js';
import { JADE } from './jade.js';

export const RATE = [0.7, 0.26, 0.04], DRAW = { sure: 100, bonus: 1, want: 0.5 }; // RATE: 79 이하 · 80대 · 90대 (처음 왔을 때의 가장 높은 능력) · sure: 이 횟수 안에는 꼭 90대 · bonus: 10회에 더 주는 몫 · want: 90대가 나올 때 골라 둔 사람일 확률
export const gradeOf = (top) => (top >= 90 ? 2 : top >= 80 ? 1 : 0);

// ★1의 능력치와, 별 다섯까지 오를 몫
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
function youth(d) {
  const top = STATS.reduce((a, k) => (d[k] > d[a] ? k : a), 'war'), sum = STATS.reduce((a, k) => a + d[k], 0), first = Math.max(d[top] - 4, Math.round(70 + (d[top] - 74) * 0.35));
  const cut = cl((sum - d[top] + first - cl(250 + 0.25 * (sum - 300), 225, 275)) / 3, -16, 30), m = {}, pk = {}; // 모자란 사람은 북돋우고 뛰어난 사람은 깎아, 처음 왔을 때의 능력 합이 220~270쯤이 되게 (허탕은 없고, 어디가 뛰어난지가 다름)
  for (const k of STATS) { m[k] = k === top ? first : cl(Math.round(d[k] - cut), 12, first - 3); pk[k] = k === top ? 15 : Math.max(0, Math.min(97, Math.max(d[k], m[k] + 16)) - m[k]); }
  return { m, pk, top: first };
}
let ALL = null;
export function people() { // 뽑을 수 있는 사람들: 명단의 장수 + 그 시대의 다른 장수들 + 삼국지 군주 + 세계 역사 인물(heroes.js)
  if (ALL) return ALL; const L = new Map(), put = (d, pool, nat, era, own) => { if (L.has(d.name) || /자매/.test(d.name)) return; const { m, pk, top } = youth(d), tr = own || (histTraitsOf(d.name) || []).filter(([t]) => T14[t]), g = gradeOf(top); L.set(d.name, { name: d.name, nat, era, g, hi: g === 2, top, full: { war: d.war, lead: d.lead, intel: d.intel, pol: d.pol }, own: tr, man: { name: d.name, who: d.name, face: { n: d.name, p: pool, w: d.war, i: d.intel }, ...m, pk, tr: tr.slice(0, g ? 2 : 1).map(([t, q], i) => [t, g === 2 && !i ? Math.min(2, q) : 1]), from: '모집' } }); };
  const old = (d, pool) => put(d, pool, natByName(d.name, pool), eraOfOld(d.name, pool)), HOME = { 조조: 'tk_cao', 원소: 'tk_yuan', 손권: 'tk_sun', 손책: 'tk_sun', 유비: 'tk_liu_bei', 유표: 'tk_liu_biao', 유장: 'tk_liu_zhang', 장로: 'tk_zhang_lu', 마등: 'tk_ma', 공손도: 'tk_gongsun', 사섭: 'tk_shi', 조비: 'tk225_wei', 맹획: 'tk_nanman' };
  for (const [n, d] of Object.entries(RULERS)) old(d, HOME[n] || 'tk_free');
  for (const SRC of [POOLS, EXTRA]) for (const k of Object.keys(SRC).sort((a, b) => b.startsWith('tk') - a.startsWith('tk'))) for (const d of SRC[k]) old(d, k);
  for (const h of heroes()) put(h, h.pool, h.nat, h.era, h.tr);
  return (ALL = [...L.values()]);
}
let BY = null; export const personOf = (name) => (BY ||= new Map(people().map((p) => [p.name, p]))).get(name) || null;
const MEMO = {}; export const packMen = (id) => (MEMO[id] ||= people().filter((p) => inPack(p, id)));

// 이 팩에서 지금 뽑힐 수 있는 사람과 저마다의 확률 (별이 다 찬 사람은 빠짐). 비어 있는 급의 몫은 나머지 급이 나눠 가짐
export const wantOf = (b, id) => { const n = b?.want?.[id], p = n && personOf(n); return p?.hi && inPack(p, id) && !(b.men || []).some((m) => whoOf(m) === n && starOf(m) >= STAR_MAX) ? p : null; };
export function setWant(b, id, name) { (b.want ||= {})[id] = name || undefined; return true; }
export function oddsOf(b, id) {
  const full = new Set((b?.men || []).filter((m) => starOf(m) >= STAR_MAX).map(whoOf)), L = packMen(id).filter((p) => !full.has(p.name)), N = [0, 0, 0]; for (const p of L) N[p.g] += 1;
  const sum = RATE.reduce((a, r, g) => a + (N[g] ? r : 0), 0) || 1, w = wantOf(b, id);
  return L.map((p) => ({ p, odds: (RATE[p.g] / sum) * (p.g < 2 || !w || N[2] < 2 ? 1 / N[p.g] : p === w ? DRAW.want : (1 - DRAW.want) / (N[2] - 1)) })).sort((a, z) => z.p.top - a.p.top || (a.p.name < z.p.name ? -1 : 1));
}
export const leftSure = (b) => Math.max(1, DRAW.sure - (b.pity || 0)); // 몇 번 안에 90대가 꼭 나오나
export const firstTen = (b) => !b.tens; // 처음 하는 10+1회: 90대 한 사람이 꼭 나옴
// n번 뽑기(10이면 하나 더): 얻은 것은 바로 장수단에. [{ p, k 장수 번호, up 오른 뒤의 별(처음이면 0), hi, g }]
export function drawMen(b, id, n, rng) {
  const out = [], ten = n >= 10, all = ten ? n + DRAW.bonus : n, gift = ten && firstTen(b), at = gift ? 3 + Math.floor(rng() * (all - 4)) : -1; if (ten) b.tens = (b.tens || 0) + 1;
  for (let i = 0; i < all; i++) {
    const L = oddsOf(b, id); if (!L.length) break; const w = wantOf(b, id), last = leftSure(b) <= 1, pick = (S) => { let x = rng() * S.reduce((a, q) => a + q.odds, 0); return (S.find((q) => (x -= q.odds) <= 0) || S[S.length - 1]).p; };
    const his = L.filter((q) => q.p.hi), ups = L.filter((q) => q.p.g > 0), sure = his.length && (last || (i === at && !out.some((q) => (w ? q.p === w : q.hi))));
    const p = sure ? w || pick(his) : ten && i === all - 1 && ups.length && !out.some((q) => q.g > 0) ? pick(ups) : pick(L);
    b.pity = p.hi ? 0 : Math.min(DRAW.sure - 1, (b.pity || 0) + 1); out.push({ p, hi: p.hi, g: p.g, ...gainMan(b, JSON.parse(JSON.stringify(p.man))) });
  }
  return out;
}

// ── 특성 연마 ── 칸 하나를 골라 무작위로 뽑음 (한 번에 JADE.roll옥, 레벨이 오르면 한 번 그냥)
//   · 어떤 특성: 그 사람에게 어울릴수록 잘 나오고, 역사에서 이름을 떨친 특성(고유)은 다섯 배 · 등급: Ⅰ 60% Ⅱ 30% Ⅲ 10%, 스무 번 안에는 꼭 Ⅲ
//   · 빈칸이면 바로 익힘. 있던 칸이면 보고 나서 바꿀지 그대로 둘지 고름. 있던 것과 같은 특성이 나오면 한 등급 오름
export const SLOTS = 3, GRADES = [0.6, 0.3, 0.1], ROLL_SURE = 20;
export const ownTraits = (m) => (personOf(whoOf(m))?.own || []).map(([t]) => t);
export const rollLeft = (b) => Math.max(1, ROLL_SURE - (b.tp || 0));
export function rollOdds(m, slot) {
  const own = ownTraits(m), no = new Set((m.tr || []).filter(([, g], i) => i !== slot || g >= 3).map(([t]) => t)), L = Object.keys(T14).filter((t) => !no.has(t)), W = L.map((t) => (own.includes(t) ? 5 : 1) * traitFit(m, t)), sum = W.reduce((a, v) => a + v, 0);
  return L.map((t, i) => ({ t, own: own.includes(t), odds: W[i] / sum })).sort((a, z) => z.odds - a.odds);
}
// 돌려줌: { t 특성, g 등급, kind: 'new' 빈칸에 익힘 · 'up' 같은 것이 나와 오름 · 'pick' 바꿀지 골라야 함(b.roll에 남음) }
export function rollTrait(b, k, slot, rng) {
  const m = b.men.find((x) => x.k === k); if (!m || slot >= SLOTS) return false; delete b.roll; const i = Math.min(slot, m.tr.length), old = m.tr[i], L = rollOdds(m, i); let x = rng(); const { t } = L.find((q) => (x -= q.odds) <= 0) || L[L.length - 1];
  const r = rng(), g = rollLeft(b) <= 1 || r < GRADES[2] ? 3 : r < GRADES[2] + GRADES[1] ? 2 : 1; b.tp = g === 3 ? 0 : (b.tp || 0) + 1;
  if (!old) { m.tr = [...m.tr, [t, g]]; return { t, g, slot: i, kind: 'new' }; }
  if (old[0] === t) { const up = Math.max(g, old[1] + 1); m.tr = m.tr.map((q, j) => (j === i ? [t, up] : q)); return { t, g: up, slot: i, kind: 'up' }; }
  b.roll = { k, slot: i, t, g }; return { ...b.roll, kind: 'pick' };
}
export function endRoll(b, yes) { const r = b.roll, m = r && b.men.find((x) => x.k === r.k); delete b.roll; if (yes && m?.tr[r.slot] && !m.tr.some(([t], i) => t === r.t && i !== r.slot)) m.tr = m.tr.map((q, j) => (j === r.slot ? [r.t, r.g] : q)); return true; }

// ── 도감 ── 열 사람을 새로 만날 때마다 옥. 팩마다 세 단계(3할·6할·모두)를 채우면 상과 도감 레벨 하나 — 레벨마다 모든 장수의 사병이 늘어남 (band.js BOOK_MEN)
export const bookJade = (was, now) => (Math.floor(now / 10) - Math.floor(was / 10)) * JADE.book;
export const inBook = (b) => new Set((b.book || []).filter((n) => personOf(n)));
export const BOOK_STEPS = [{ at: 0.3, jade: 20 }, { at: 0.6, item: 1 }, { at: 1, jade: 100 }];
export function bookOfPack(b, id, has = inBook(b)) { const L = packMen(id), n = L.reduce((a, p) => a + (has.has(p.name) ? 1 : 0), 0), need = BOOK_STEPS.map((q) => Math.max(1, Math.ceil(L.length * q.at))), took = b.got?.[id] || 0, done = need.filter((q) => n >= q).length; return { n, all: L.length, need, took, done, ready: Math.max(0, done - took) }; }
const SETS = PACKS.filter((p) => p.id !== 'all'); export const bookReady = (b) => { const has = inBook(b); return SETS.reduce((a, p) => a + bookOfPack(b, p.id, has).ready, 0); };
// 받을 수 있는 상을 모두 받음: { jade, items, lv 오른 도감 레벨 }. 보물은 아직 없는 것 가운데 하나 (다 있으면 옥 40)
export function claimBook(b, ids, rng) {
  const has = inBook(b), out = { jade: 0, items: [], lv: 0 };
  for (const id of ids) { const q = bookOfPack(b, id, has); for (let i = q.took; i < q.done; i++) { const S = BOOK_STEPS[i]; if (S.item) { const L = Object.keys(ITEMS).filter((x) => !b.items.includes(x)); if (L.length) { const x = L[Math.floor(rng() * L.length)]; b.items.push(x); out.items.push(x); } else out.jade += 40; } out.jade += S.jade || 0; out.lv += 1; } if (q.ready) (b.got ||= {})[id] = q.done; }
  b.bk = (b.bk || 0) + out.lv; return out.lv ? out : false;
}

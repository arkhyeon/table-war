// ───────── 내 장수단: 판을 넘어 함께하는 장수들 (난세 도전) — 화면·판과 상관없는 규칙만 ─────────
// 처음 한 번 나(군주)와 동료 둘을 주사위로 만들고, 그 뒤로는 어느 나라를 고르든 이 장수들만 데리고 시작함 (판 안의 일은 hex14band.js)
//   · 공적은 판을 넘어 쌓이고, 문턱(BAND_STEPS)을 넘을 때마다 능력치가 조금 오르고 특성 연마를 한 번 그냥 할 수 있음(free) — 한 판짜리 장수보다 훨씬 더디지만 사라지지 않음
//   · 특성과 보물은 저절로 바뀌지 않음: 장수단 화면에서 사용자가 정함
//   · 새 장수는 옥으로 모집하거나(recruit.js), 판이 끝날 때의 상자에서 얻음: 그 판에 사로잡았거나 함께한 적이 있는 사람 가운데서, 뛰어난 사람일수록 드물게
//   · 이미 있는 장수를 또 얻으면 한 사람으로 합쳐져 별이 하나 오름 (승급). 별이 오르면 능력치의 한도(STAR_CAP)도 99를 넘어 올라감 (한계 돌파)
//   · 판에서 크게 다친 사람(심한 부상)은 그 판이 끝난 뒤 REST_MS 동안 쉬고 돌아옴
// band = { v, n: 다음 번호, men: [사람], items: [보물], out: 편성한 번호들, chest: 아직 안 연 상자, last: 지난 상자에 있던 사람과 보물(옥으로 한 번 더 열거나 영입), dry: 이어서 허탕 친 수, pity: 90대 장수 없이 모집한 수, tens: 10+1회 모집을 한 수, want: { 팩: 집중 모집할 이름 }, book: 도감(얻어 본 이름), got: { 팩: 받은 도감 보상 단계 }, bk: 도감 레벨, tp: Ⅲ 등급 없이 연마한 수, roll: 연마하고 아직 안 고른 특성, runs }
// 사람 = { k 번호, me 나(군주), name, who: 본디 이름(이름을 바꿔도 같은 사람인지 알게), face: { n, p, w, i } 얼굴 본, war·lead·intel·pol, tr: [[특성, 등급]], stars: 별(없으면 1), pk: 별 다섯까지 오를 몫, merit, lv, free: 그냥 할 수 있는 연마 횟수, its: 장착한 보물, runs, wins, from: 만난 곳, rest: 쉬고 돌아오는 때(ms) }
import { T14 } from './hex14traits.js';
import { ITEMS } from './itemdata.js';

export const BAND_OUT = 6, START_MEN = 3, STATS = ['war', 'lead', 'intel', 'pol'], STAT_NAME = { war: '무력', lead: '통솔', intel: '지력', pol: '정치' };
export const BAND_STEPS = [40000, 120000, 250000, 440000, 700000, 1050000, 1500000, 2050000, 2700000, 3500000];
export const REST_MS = 5 * 60000;
export const restLeft = (m, now = Date.now()) => Math.max(0, Math.min(REST_MS, (m.rest || 0) - now)); // 돌아오기까지 (기기 시계를 되돌려도 REST_MS를 넘지 않게)
export const nextStep = (m) => BAND_STEPS[m.lv || 0] ?? null;
export const STAR_MAX = 5, starOf = (m) => m.stars || 1;
export const STAR_CAP = [99, 99, 102, 105, 109, 114], capOf = (m, n = starOf(m)) => STAR_CAP[Math.min(STAR_MAX, n)]; // 능력치의 한도: 별이 오를수록 높아짐
export const BOOK_MEN = 20, menOf = (m, b = null) => 4000 + 250 * ((m.lv || 0) + starOf(m) - 1) + BOOK_MEN * (b?.bk || 0); // 판이 시작될 때 데리고 오는 사병: 레벨과 별마다, 그리고 도감 레벨마다 늘어남
const any = (rng, L) => L[Math.floor(rng() * L.length)];
const sumOf = (m) => STATS.reduce((a, k) => a + (m[k] || 0), 0);

// ── 주사위 ── 네 능력에 주사위 하나씩. 눈의 합은 거의 같아서 망한 장수는 없고, 어디에 큰 눈이 나오느냐로 사람이 달라짐. 열두 번에 한 번쯤은 「타고난 재능」
export const statOf = (d, rng) => 30 + d * 8 + Math.floor(rng() * 8);
export const KINDS = { war: ['용장', '앞장서 베는 사람'], lead: ['대장감', '많은 병사를 이끄는 사람'], intel: ['책사', '꾀로 이기는 사람'], pol: ['살림꾼', '나라를 살찌우는 사람'], all: ['팔방미인', '무엇이든 두루 하는 사람'] };
const BORN = { war: ['맹장', '돌격', '기마', '무쌍', '신속', '추격', '위압'], lead: ['명장', '고무', '노련', '공성', '수성', '산악', '궁술'], intel: ['책략', '화공', '매복', '천기', '의술', '보좌'], pol: ['인덕', '모병', '정치', '건축', '의술', '보좌'], all: ['명장', '보좌', '고무', '신속', '노련'] };
export const kindOf = (m) => { const L = STATS.map((k) => m[k]).sort((a, b) => b - a), top = STATS.reduce((a, k) => (m[k] > m[a] ? k : a), 'war'); return L[0] - L[3] <= 18 ? 'all' : top; };
export function rollMan(rng, me = false) {
  const star = rng() < 0.08, want = (me ? 15 : 14) + (rng() < 0.5 ? 1 : 0) + (star ? 2 : 0); let d;
  do d = STATS.map(() => 1 + Math.floor(rng() * 6)); while (d.reduce((a, v) => a + v, 0) !== want || Math.max(...d) < 5);
  const m = { dice: d, star }; STATS.forEach((k, i) => { m[k] = statOf(d[i], rng); });
  m.tr = [[any(rng, BORN[kindOf(m)]), star ? 2 : 1]]; return m;
}

// ── 이름과 얼굴 ── 얼굴은 게임에 나오는 장수들의 초상에서 고름 (n·p·w·i: 그 초상을 그리는 데 드는 이름·명단·무력·지력)
const NAMES = {
  east: ['백운', '조휘', '서린', '곽진', '윤회', '장헌', '한서', '문태', '진무', '하송', '방욱', '채연', '마균', '강무', '신평', '도겸', '류하', '단목', '연호', '무진', '태율', '은석', '가람', '현도'],
  euro: ['로웬', '발터', '세드릭', '에드가', '아르노', '브란', '카이', '루카', '레온', '오스카', '알릭', '지그'], mideast: ['자밀', '카림', '라시드', '사이드', '파루크', '나심', '우마르', '젤랄'], india: ['아르준', '라비', '비크람', '데브', '하르샤', '인드라'],
  africa: ['콰메', '세쿠', '타리크', '만사르', '오비', '젤라니'], americas: ['야마', '키누', '차스카', '이츠코', '우라코', '틀락'], steppe: ['바투르', '차간', '테무르', '울란', '보로', '아르슬란'],
  sea: ['수리야', '아리프', '라덴', '붕마', '다투', '라자', '참란', '위자야'], viet: ['쩐민', '레캉', '응우옌비', '딘롱', '팜호아', '브엉'], egypt: ['아멘', '호루스', '세티', '카모스'],
}, WOMEN = { east: ['설화', '연우', '소하', '채린', '백련', '초희', '유리', '은별'], euro: ['이졸데', '엘라', '로잘린', '이레네', '마틸다'], mideast: ['레일라', '파티마', '아이샤', '자이납'], other: ['아마라', '니아', '미라', '사란', '칸다'] };
export function newName(rng, stock, female, not = []) { if (stock === 'modern') stock = 'euro'; const L = (female ? WOMEN[stock] || WOMEN.other : NAMES[stock] || NAMES.east).filter((n) => !not.includes(n)); return any(rng, L.length ? L : NAMES.east.filter((n) => !not.includes(n))); }

// ── 자라기 ── 모자란 사람일수록 한 번에 많이 자람 (나는 조금 더). 잘하는 능력에 더 많이 붙음
export const growBy = (m) => Math.max(2, Math.round((345 - sumOf(m)) / 20)) + (m.me ? 1 : 0);
export function growStats(m, rng) {
  const add = {}, cap = capOf(m); for (let i = growBy(m); i > 0; i--) { const L = STATS.filter((k) => (m[k] || 0) + (add[k] || 0) < cap); if (!L.length) break; const w = L.map((k) => ((m[k] || 0) / 60) ** 3 + 0.15); let x = rng() * w.reduce((a, v) => a + v, 0), j = 0; while (j < L.length - 1 && (x -= w[j]) > 0) j++; add[L[j]] = (add[L[j]] || 0) + 1; }
  return add;
}

// ── 승급 ── 별 하나마다 네 능력이 오르고 사병과 능력치의 한도가 늘어남. 다섯이 끝. 한도에 막힌 몫은 버리지 않고 다른 능력으로 넘어감
const topOf = (m) => STATS.reduce((a, k) => ((m[k] || 0) > (m[a] || 0) ? k : a), 'war');
const PEAK = 15, peak = (m) => { const top = topOf(m), pk = m.pk || Object.fromEntries(STATS.map((k) => [k, 16])); return { ...pk, [top]: Math.max(PEAK, pk[top] || 0) }; }; // 별 다섯까지 모두 합쳐 오르는 몫 (모집한 역사 인물은 recruit.js에서 저마다 정해 둠)
export const starGain = (m) => {
  const n = starOf(m); if (n >= STAR_MAX) return null; const pk = peak(m), cap = capOf(m, n + 1), g = {}; let left = 0;
  for (const k of STATS) { const want = Math.round((pk[k] * n) / 4) - Math.round((pk[k] * (n - 1)) / 4); g[k] = Math.max(0, Math.min(cap - (m[k] || 0), want)); left += want - g[k]; }
  for (const k of [...STATS].sort((a, b) => (m[b] || 0) - (m[a] || 0))) { const more = Math.max(0, Math.min(left, cap - (m[k] || 0) - g[k])); g[k] += more; left -= more; }
  return g;
};
export function starUp(m) { const g = starGain(m); if (!g) return false; m.pk = peak(m); for (const k of STATS) m[k] += g[k]; m.stars = starOf(m) + 1; return true; }
export const whoOf = (m) => m.who || m.name, findMan = (b, name) => b.men.find((m) => whoOf(m) === name);

// ── 장수단 ──
export const newBand = () => ({ v: 1, n: 1, men: [], items: [], out: [], chest: null, dry: 0, pity: 0, tens: 0, book: [], got: {}, bk: 0, runs: 0 });
export function addMan(b, m) { const k = b.n++; b.men.push({ merit: 0, lv: 0, runs: 0, wins: 0, tr: [], ...m, k }); if (b.out.length < BAND_OUT) b.out.push(k); return k; }
// 새로 얻은 사람: 처음이면 들어오고, 이미 있으면 별이 오름. { k, up: 오른 뒤의 별(처음이면 0) }
export function gainMan(b, m) { const old = findMan(b, whoOf(m)); note(b, whoOf(m)); if (old) { starUp(old); return { k: old.k, up: starOf(old) }; } return { k: addMan(b, { ...m, who: whoOf(m) }), up: 0 }; }
// 도감: 한 번이라도 얻은 이름 (주사위로 만든 사람은 빼고). 옛 장수단에는 없으므로 지금 있는 사람들로 채움
export const bookOf = (b) => (b.book ||= b.men.filter((m) => m.from).map(whoOf));
const note = (b, name) => { const L = bookOf(b); if (!L.includes(name)) L.push(name); };
export const meOf = (b) => b?.men.find((m) => m.me) || b?.men[0] || null;
export const outMen = (b) => { const L = b.men.filter((m) => (m.me || b.out.includes(m.k)) && !restLeft(m)); return [...L].sort((a, c) => (c.me ? 1 : 0) - (a.me ? 1 : 0)).slice(0, BAND_OUT); }; // 쉬는 사람은 빼고, 맨 앞이 이끔 (나, 내가 쉬면 그다음 사람)
// 데려갈 장수 넣고 빼기 (나는 늘 감, 여섯까지)
export function toggleOut(b, k) { const m = b.men.find((x) => x.k === k); if (!m || m.me || restLeft(m)) return false; if (b.out.includes(k)) b.out = b.out.filter((x) => x !== k); else if (outMen(b).length >= BAND_OUT) return false; else b.out = [...b.out, k]; return true; }
export function letGo(b, k) { const m = b.men.find((x) => x.k === k); if (!m || m.me || b.men.length <= START_MEN) return false; b.men = b.men.filter((x) => x !== m); b.out = b.out.filter((x) => x !== k); return true; }

// ── 보물 장착 ── 장수마다 세 칸(무기 · 말과 갑옷 · 책과 보물)에 하나씩, 보물 하나는 한 사람만. 판에 들어가면 그대로 장착됨 (hex14band.js). 안 채운 칸에는 남는 보물이 알아서 들어감
export const gearOf = (b, m) => (m.its || []).filter((k) => ITEMS[k] && b.items.includes(k)), gearIn = (b, m, slot) => gearOf(b, m).find((k) => ITEMS[k].slot === slot) || null, wearer = (b, k) => b.men.find((m) => m.its?.includes(k)) || null;
export const gearAdd = (b, m) => { const add = {}; for (const k of gearOf(b, m)) for (const [s, v] of Object.entries(ITEMS[k].add)) add[s] = (add[s] || 0) + v; return add; };
export const unequip = (b, id) => { for (const m of b.men) if (m.its?.includes(id)) m.its = m.its.filter((x) => x !== id); return true; };
export function equip(b, k, id) { const m = b.men.find((x) => x.k === k), I = ITEMS[id]; if (!m || !I || !b.items.includes(id)) return false; unequip(b, id); m.its = [...(m.its || []).filter((x) => ITEMS[x]?.slot !== I.slot), id]; return true; }
const gearFit = (m, id) => { const I = ITEMS[id]; return (m[I.fit] || 0) + Object.values(I.add).reduce((a, v) => a + v, 0) * 1.5 + I.tr.reduce((a, [t, g]) => a + Math.max(0, g - ((m.tr || []).find((q) => q[0] === t)?.[1] || 0)), 0) * 2; };
// 편성한 장수들에게 알아서 나눠 줌: 이름난 임자부터, 그다음은 센 보물부터 가장 어울리는 사람에게
export function autoGear(b) {
  const L = outMen(b), ids = b.items.filter((k) => ITEMS[k]).sort((a, z) => itemWorth(z) - itemWorth(a)); if (!L.length || !ids.length) return false; for (const m of b.men) delete m.its;
  for (const own of [true, false]) for (const id of ids) { if (wearer(b, id)) continue; const S = L.filter((m) => !gearIn(b, m, ITEMS[id].slot) && (!own || ITEMS[id].own.includes(whoOf(m)))).sort((x, y) => gearFit(y, id) - gearFit(x, id)); if (S[0]) S[0].its = [...(S[0].its || []), id]; }
  return true;
}

// ── 상자 ── 카드 석 장. 장마다 장수·보물·꽝 가운데 하나
// 얼마나 귀한가: 가장 높은 능력이 가장 크게, 특성도 조금. 값이 20 높을 때마다 나올 확률이 절반
export const worth = (m) => { const L = STATS.map((k) => m[k] || 0).sort((a, b) => b - a); return L[0] + L[1] * 0.6 + (L[2] + L[3]) * 0.25 + (m.tr || []).reduce((a, [, t]) => a + t * 1.5, 0); };
const itemWorth = (k) => Object.values(ITEMS[k].add).reduce((a, v) => a + v, 0) + ITEMS[k].tr.reduce((a, q) => a + q[1] * 2, 0);
export const itemGrade = (k) => { const w = itemWorth(k); return w >= 14 ? 3 : w >= 12 ? 2 : 1; };
export const CHEST_MEN = 6, RATES = { win: [0.08, 0.18], held: [0.06, 0.15], lost: [0.03, 0.1] };
// 판이 끝났을 때 상자에 담을 이름 추리기: 만난 사람 가운데 여섯까지 (별이 다 찬 사람은 빼고. 이미 장수단에 있는 사람이면 승급)
export function packChest(b, { met = [], items = [], how = 'held', lv = 1, place = '' }, rng) {
  const full = new Set(b.men.filter((m) => starOf(m) >= STAR_MAX).map(whoOf)), pool = met.filter((m) => !full.has(m.name)), men = []; while (pool.length && men.length < CHEST_MEN) men.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  const W = men.map((m) => 2 ** (-(worth(m) - 140) / 20)), sw = W.reduce((a, v) => a + v, 0) || 1, its = items.filter((k) => ITEMS[k] && !b.items.includes(k)), V = its.map((k) => 2 ** (-(itemWorth(k) - 10) / 4)), sv = V.reduce((a, v) => a + v, 0) || 1, [pg, pi] = RATES[how];
  return { how, lv, place, men: men.map((m, i) => ({ ...m, odds: W[i] / sw })).sort((a, c) => worth(c) - worth(a)), items: its.map((k, i) => ({ k, odds: V[i] / sv })), p: [men.length ? pg + 0.005 * (lv - 1) : 0, its.length ? pi + 0.005 * (lv - 1) : 0], cards: null, re: how === 'win' ? 1 : 0, buy: 1 };
}
const drawOne = (c, rng, took, sure = false) => {
  const men = c.men.filter((m) => !took.has(m.name)), items = c.items.filter((x) => !took.has(x.k)), pg = men.length ? c.p[0] : 0, pi = items.length ? c.p[1] : 0; if (!pg && !pi) return { t: 'none' };
  const x = rng() * (sure ? pg + pi : 1), pick = (L) => { let r = rng() * L.reduce((a, q) => a + q.odds, 0); return L.find((q) => (r -= q.odds) <= 0) || L[L.length - 1]; };
  if (x < pg) { const m = pick(men); took.add(m.name); return { t: 'man', m }; } if (x < pg + pi) { const q = pick(items); took.add(q.k); return { t: 'item', k: q.k }; } return { t: 'none' };
};
// 한 장은 꼭 나오는 상자인가: 지난 상자가 모두 꽝이었거나(dry), 태어나 처음 여는 상자(first)
export const luckyChest = (b) => (!b.chest?.men.length && !b.chest?.items.length ? '' : b.chest.sure ? 'jade' : b.dry > 0 ? 'dry' : !b.opened && (b.runs || 0) <= 1 ? 'first' : '');
// 상자를 엶: 카드 석 장이 정해지고 얻은 것은 바로 장수단에 들어옴
export function openChest(b, rng) {
  const c = b.chest; if (!c || c.cards) return; const took = new Set(), sure = !!luckyChest(b); b.opened = (b.opened || 0) + 1; c.cards = [0, 1, 2].map((i) => drawOne(c, rng, took, i === 0 && sure)); c.cards = c.cards.map((q) => [rng(), q]).sort((a, z) => a[0] - z[0]).map((q) => q[1]);
  c.cards.forEach((q) => keep(b, c, q)); if (c.men.length || c.items.length) b.dry = c.cards.every((q) => q.t === 'none') ? b.dry + 1 : 0;
}
// 꽝만 다시 뽑기: 이긴 판은 한 번 그냥(re), 그 뒤에는 옥으로 한 번(buy)
export const blanks = (c) => (c?.cards || []).filter((q) => q.t === 'none').length;
export const canRedraw = (c) => (!blanks(c) ? '' : c.re > 0 ? 'free' : c.buy > 0 ? 'pay' : '');
export function redraw(b, rng) {
  const c = b.chest; if (!c?.cards || !canRedraw(c)) return false; if (c.re > 0) c.re -= 1; else c.buy = 0; const took = new Set(c.cards.flatMap((q) => (q.t === 'man' ? [q.m.name] : q.t === 'item' ? [q.k] : [])));
  c.cards = c.cards.map((q) => { if (q.t !== 'none') return q; const z = { ...drawOne(c, rng, took), re: 1 }; keep(b, c, z); return z; }); if (blanks(c) < 3) b.dry = 0; return true;
}
function keep(b, c, q) {
  if (q.t === 'item' && !b.items.includes(q.k)) b.items.push(q.k);
  if (q.t === 'man') { const { odds, ...m } = q.m, r = gainMan(b, { ...m, tr: (m.tr || []).filter(([t]) => T14[t]).slice(0, 3).map(([t, g]) => [t, Math.min(2, g)]), from: c.place || '난세' }); q.k = r.k; q.up = r.up || undefined; q.out = b.out.includes(q.k); } // 특성은 Ⅱ까지만 지니고 옴 (나머지는 함께 싸우며 기름)
}
// 닫을 때: 못 만난 사람과 보물은 남겨 둠 (다음 판이 끝날 때까지 옥으로 한 번 더 열거나, 한 사람을 모셔 올 수 있음)
export const closeChest = (b) => {
  const c = b.chest; if (!c) return; const got = new Set((c.cards || []).filter((q) => q.t === 'man').map((q) => q.m.name)), jade = c.how === 'jade';
  b.last = { at: c.at, lv: c.lv, place: c.place, men: c.men.filter((m) => !got.has(m.name)), items: c.items.filter((x) => !b.items.includes(x.k)), more: jade ? 0 : 1, ask: jade ? b.last?.ask ?? 1 : 1 }; b.chest = null;
};
// 옥으로 여는 상자: 지난 판에서 만난 사람과 보물 그대로, 한 장은 꽝이 아님 (판마다 한 번). peek: 확률만 보려고
export function againChest(b, peek = false) {
  const z = b.last; if (!z || b.chest || (!peek && !(z.more > 0)) || (!z.men.length && !z.items.length)) return null;
  const c = { how: 'jade', at: z.at, lv: z.lv, place: z.place, men: z.men, items: z.items, p: [z.men.length ? 0.2 : 0, z.items.length ? 0.16 : 0], cards: null, re: 0, buy: 0, sure: 1 }; if (!peek) { b.chest = c; z.more = 0; } return c;
}
export function askMan(b, name) { const z = b.last, m = z?.men.find((x) => x.name === name); if (!m || !(z.ask > 0)) return false; z.ask = 0; z.men = z.men.filter((x) => x !== m); keep(b, z, { t: 'man', m }); return true; } // 모셔 오기 (판마다 한 명)
export const healNow = (b, k) => { const m = b.men.find((x) => x.k === k); if (m) delete m.rest; };

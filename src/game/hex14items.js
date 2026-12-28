// ───────── 보물: 이름난 말·무기·책. 지닌 장수의 능력치와 특성이 오름 ─────────
// 얻는 길: 도읍을 빼앗음(그 나라 보물 하나) · 지닌 장수를 사로잡음 · 나라를 무너뜨림 · 이름난 적장을 쓰러뜨림 · 카드·사건
// s.items = { 보물: { n: 가진 나라, g: 지닌 장수(없으면 창고), pin: 손수 준 것 } } — 아직 세상에 안 나온 보물은 여기에 없음
// 누가 지닐지는 순마다 알아서 맞춤 (tidyItems). 손수 준 것(pin)은 그대로 둠
import { ITEMS } from './itemdata.js';
import { log, gensOf } from './hex14.js';
import { makeRng } from './rng.js';
import { tlabel } from './hex14traits.js';
export { ITEMS };

const EAST = new Set(['china', 'korea', 'japan', 'steppe', 'tibet', 'southeast_asian', 'jurchen']);
export const itemName = (s, k) => (s.west ? ITEMS[k].west : ITEMS[k].name);
const STAT = { war: '무력', lead: '통솔', intel: '지력', pol: '정치' };
export const itemText = (k) => [...Object.entries(ITEMS[k].add).map(([a, v]) => `${STAT[a]} +${v}`), ...ITEMS[k].tr.map(tlabel)].join(' · ');
export const itemsOf = (s, nid) => Object.keys(s.items || {}).filter((k) => s.items[k].n === nid);

function off(g) { if (!g?.item) return; for (const [a, v] of Object.entries(g.itemAdd || {})) g[a] -= v; delete g.item; delete g.itemAdd; }
function on(g, k) { g.item = k; g.itemAdd = {}; for (const [a, v] of Object.entries(ITEMS[k].add)) { const q = Math.max(0, Math.min(100, (g[a] || 0) + v) - (g[a] || 0)); g[a] = (g[a] || 0) + q; g.itemAdd[a] = q; } }
const base = (g, a) => (g[a] || 0) - (g.itemAdd?.[a] || 0); // 보물을 뺀 본디 능력치
// 어울림: 그 능력 + 실제로 오르는 값(100에서 막힘) + 아직 없는 특성. 싸움 보물은 자주 나가 싸우는 장수(부대에 있거나 공적이 많은 이)가, 살림 보물은 성에 머무는 장수가 먼저
export function itemFit(g, k) {
  const I = ITEMS[k], out = g.unit != null, war = I.fit !== 'pol';
  const up = Object.entries(I.add).reduce((n, [a, v]) => n + Math.min(100, base(g, a) + v) - base(g, a), 0), tr = I.tr.reduce((n, [x, v]) => n + Math.max(0, v - (g.traits?.find((q) => q[0] === x)?.[1] || 0)), 0);
  return base(g, I.fit) + up * 1.5 + tr * 2 + (war ? (out ? 8 : 0) + Math.min(12, (g.merit || 0) / 15000) : out ? -12 : 0);
}
const hands = (s, nid) => Object.values(s.generals).filter((g) => g.nation === nid && g.status === 'active' && !g.boss);
export const bestFor = (s, nid, k) => hands(s, nid).filter((g) => !g.item).sort((a, b) => itemFit(b, k) - itemFit(a, k))[0] || null;
// 나라 nid의 보물을 센 것부터 가장 어울리는 장수에게 (지금 지닌 이보다 뚜렷하게 나을 때만 옮김). 옮긴 것을 [[보물, 새 임자]]로 돌려줌
const POWER = (k) => Object.values(ITEMS[k].add).reduce((a, v) => a + v, 0) + ITEMS[k].tr.reduce((a, q) => a + q[1] * 2, 0);
export function matchItems(s, nid) {
  const mine = itemsOf(s, nid), stay = new Set(mine.filter((k) => s.items[k].pin && s.items[k].g).map((k) => s.items[k].g)), ks = mine.filter((k) => !stay.has(s.items[k].g)).sort((a, b) => POWER(b) - POWER(a)); if (!ks.length) return [];
  const gs = hands(s, nid).filter((g) => !stay.has(g.id)), plan = new Map(), done = new Set();
  for (const k of ks) { const g = ITEMS[k].own.map((nm) => gs.find((x) => x.name === nm && !plan.has(x.id))).find(Boolean); if (g) { plan.set(g.id, k); done.add(k); } } // 이름난 임자부터 (조조의 의천검, 관우의 청룡언월도)
  for (const k of ks) { if (done.has(k)) continue; let to = null, v = -1; for (const g of gs) { if (plan.has(g.id)) continue; const q = itemFit(g, k) + (s.items[k].g === g.id ? 10 : 0); if (q > v) { v = q; to = g; } } if (to) plan.set(to.id, k); }
  const moved = [...plan].filter(([id, k]) => s.items[k].g !== id); if (!moved.length) return [];
  for (const k of ks) { const g = s.generals[s.items[k].g]; if (g) off(g); s.items[k].g = null; }
  for (const [id, k] of plan) { on(s.generals[id], k); s.items[k].g = id; }
  return moved.map(([id, k]) => [k, s.generals[id]]);
}
// 순마다: 모든 나라가 보물을 알맞은 장수에게 (내 나라는 「알아서 키우기」를 껐으면 그대로)
export function tidyItems(s) {
  for (const n of s.nations) {
    if (!n.alive || n.outlaw || (n.id === s.playerId && s.handGens && !s.spectator)) continue; const mv = matchItems(s, n.id);
    if (n.id === s.playerId && !s.spectator) for (const [k, g] of mv) log(s, `🎁 이제 ${g.name}이(가) 「${itemName(s, k)}」을(를) 지닙니다.`, 'info', [n.id]);
  }
}
// 손수 준 보물을 다시 맡김
export function letItem(s, k) { const it = s.items?.[k]; if (!it) return { ok: false, msg: '없는 보물입니다.' }; delete it.pin; matchItems(s, it.n); return { ok: true, msg: `「${itemName(s, k)}」은(는) 이제 알아서 맡깁니다${it.g ? ` — ${s.generals[it.g].name}` : ''}` }; }
// 나라 nid가 보물 k를 가짐 (알맞은 장수에게 바로 줌. why가 있으면 내 나라일 때 알림 창)
export function giveItem(s, nid, k, why = '', gid = null) {
  s.items ||= {};
  const old = s.items[k]; if (old?.g) off(s.generals[old.g]);
  const g = (gid && s.generals[gid]) || bestFor(s, nid, k); if (g) { if (g.item) { s.items[g.item].g = null; off(g); } on(g, k); }
  s.items[k] = { n: nid, g: g?.id ?? null };
  if (why && nid === s.playerId && !s.spectator) {
    const text = `${why} ${ITEMS[k].note}. ${g ? `${g.name}이(가) 지닙니다 — ${itemText(k)}` : '지닐 장수가 없어 창고에 둡니다.'}`;
    log(s, `🎁 보물 「${itemName(s, k)}」을(를) 얻었습니다 — ${text}`, 'info', [nid]);
    (s.fx ||= []).push({ type: 'item', text: `「${itemName(s, k)}」`, sub: g ? `${g.name} — ${itemText(k)}` : `${ITEMS[k].note}` }); // 지도 위에 큰 글씨로 잠깐 (창을 띄워 멈추지 않음)
  }
  return g;
}
// 아직 세상에 안 나온 보물 하나
export function freshItem(s, rng) { const L = Object.keys(ITEMS).filter((k) => !s.items?.[k]); return L.length ? L[Math.floor(rng() * L.length)] : null; }
// 보물을 다른 장수에게 (둘 다 지녔으면 맞바꿈)
export function moveItem(s, k, gid) {
  const it = s.items?.[k], g = s.generals[gid]; if (!it || !g || g.nation !== it.n || g.status !== 'active') return { ok: false, msg: '줄 수 없는 장수입니다.' };
  const from = it.g ? s.generals[it.g] : null, swap = g.item; if (from === g) return { ok: false, msg: '이미 지니고 있습니다.' };
  if (from) off(from); if (swap) off(g);
  on(g, k); it.g = gid; it.pin = 1; if (swap) { s.items[swap].g = from?.id ?? null; delete s.items[swap].pin; if (from) on(from, swap); }
  return { ok: true, msg: `${g.name}에게 「${itemName(s, k)}」을(를) 주었습니다${swap && from ? ` (${from.name}은(는) 「${itemName(s, swap)}」)` : ''}` };
}

// 새 판: 이름난 임자가 있으면 그 사람에게, 나머지는 나라마다 하나씩 (남는 것은 나중에 세상에 나옴)
export function initItems(s) {
  if (s.items) return;
  s.items = {}; const rng = makeRng(`items:${s.seed}`), tk = s.nations.some((n) => (n.pools || []).some((p) => p.startsWith('tk')));
  s.west = !tk && s.nations.filter((n) => n.alive && !n.horde && EAST.has(n.pools?.[0])).length * 2 < s.nations.filter((n) => n.alive && !n.horde).length;
  const act = Object.values(s.generals).filter((g) => g.status === 'active' && g.nation !== null);
  if (!s.west) for (const k in ITEMS) { const g = ITEMS[k].own.map((nm) => act.find((x) => x.name === nm && !x.item)).find(Boolean); if (g) giveItem(s, g.nation, k, '', g.id); }
  const need = s.nations.filter((n) => n.alive && !n.horde && !n.outlaw && !itemsOf(s, n.id).length && s.castles.some((c) => c.owner === n.id)).map((n) => [n, s.castles.filter((c) => c.owner === n.id).length + (n.id === s.playerId ? 99 : rng())]).sort((a, b) => b[1] - a[1]);
  for (const [n] of need) { if (Object.keys(s.items).length >= Object.keys(ITEMS).length - 4) break; const k = freshItem(s, rng); if (k) giveItem(s, n.id, k); }
}

// 날마다: 지닌 장수가 사로잡히거나 죽거나 나라가 무너지면 임자가 바뀜
export function itemsDay(s) {
  for (const k of Object.keys(s.items || {})) {
    const it = s.items[k], g = it.g ? s.generals[it.g] : null;
    if (g && g.status === 'active' && g.nation === it.n && s.nations[it.n]?.alive) continue;
    const was = it.n, real = (n) => n !== null && n !== undefined && s.nations[n]?.alive && !s.nations[n].outlaw;
    let to = g?.status === 'prisoner' && real(g.captor) ? g.captor : g?.status === 'active' && real(g.nation) ? g.nation : it.n;
    if (!real(to)) to = s.nations[to]?.slain;
    if (g) off(g);
    if (!real(to)) { delete s.items[k]; continue; } // 임자 없이 사라짐: 나중에 다시 세상에 나옴
    if (to === was) { if (g || !it.g) { it.g = null; delete it.pin; const b = bestFor(s, to, k); if (b) { on(b, k); it.g = b.id; if (g && to === s.playerId && !s.spectator) log(s, `🎁 「${itemName(s, k)}」을(를) ${b.name}이(가) 물려받았습니다.`, 'info', [to]); } } continue; }
    giveItem(s, to, k, g ? `${g.name}이(가) 지니던 것을 거두었습니다.` : `${s.nations[was]?.name}의 창고에서 찾았습니다.`);
    if (was === s.playerId && !s.spectator) log(s, `💔 보물 「${itemName(s, k)}」을(를) ${s.nations[to].name}에 빼앗겼습니다.`, 'bad', [was]);
  }
}
// 도읍을 빼앗음: 그 나라 보물 하나를 얻음
export function lootCapital(s, from, to, c) {
  const k = itemsOf(s, from).sort((a, b) => (s.items[a].g ? 1 : 0) - (s.items[b].g ? 1 : 0))[0];
  if (k && !s.nations[to]?.outlaw) giveItem(s, to, k, `${s.nations[from].name}의 도읍 ${c.name}에서 찾아냈습니다.`);
}
// 이름난 적장을 쓰러뜨림: 정해진 보물(이미 나왔으면 아무거나)
export function bossItem(s, nid, k, who, rng) { const x = k && !s.items?.[k] ? k : freshItem(s, rng); if (x) giveItem(s, nid, x, `${who}에게서 빼앗았습니다.`); return x; }

// ── 의형제: 한 부대에서 오래 함께 싸운 장수들 (셋까지). 같은 부대면 공격·방어 +8% ──
export const BOND_AT = 20000, BOND = 0.08;
const OATH = [['유비', '관우', '장비'], ['손책', '주유'], ['조조', '하후돈', '하후연'], ['손권', '노숙'], ['안량', '문추'], ['제갈량', '강유'], ['마초', '방덕']];
export const bonded = (gs) => { for (let i = 0; i < gs.length; i++) if (gs[i].bro) for (let j = i + 1; j < gs.length; j++) if (gs[j].bro === gs[i].bro) return true; return false; };
export const brosOf = (s, g) => (g.bro ? Object.values(s.generals).filter((x) => x.bro === g.bro && x.id !== g.id && x.status !== 'gone') : []);
export function initBonds(s) { OATH.forEach((l, i) => { const gs = l.map((nm) => Object.values(s.generals).find((g) => g.name === nm && g.status === 'active')).filter(Boolean); if (gs.length > 1 && gs.every((g) => g.nation === gs[0].nation)) for (const g of gs) g.bro = `o${i}`; }); }
export function bondCredit(s, gs, amt) {
  for (let i = 1; i < gs.length; i++) {
    const a = gs[0], b = gs[i]; if (a.boss || b.boss || (a.bro && b.bro)) continue;
    const L = a.bro || b.bro; if (L && Object.values(s.generals).filter((g) => g.bro === L).length >= 3) continue;
    a.pal = { ...(a.pal || {}), [b.id]: (a.pal?.[b.id] || 0) + Math.round(amt) };
    if (a.pal[b.id] < BOND_AT) continue;
    a.bro = b.bro = L || `b${a.id}`; delete a.pal; delete b.pal;
    if (a.nation === s.playerId && !s.spectator) { const text = `${a.name}과(와) ${b.name}이(가) 여러 싸움을 함께 넘기고 의형제를 맺었습니다. 같은 부대에 있으면 공격·방어가 8% 오릅니다.`; log(s, `🤝 ${text}`, 'info', [a.nation]); }
  }
}

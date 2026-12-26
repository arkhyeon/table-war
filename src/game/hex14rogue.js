// ───────── 난세 도전: 48순짜리 짧은 판 — 6순마다 천명 카드, 10순마다 고비 ─────────
// 이기는 길: 48순이 끝날 때 목표만큼 성을 갖고 있으면 승리. 모자라면 '버팀', 나라를 잃으면 '멸망'
// 카드 효과는 s.rogue.m, 고비 효과는 s.rogue.cm 에 모아 두고 rm(s, 나라, 이름)으로 읽음
import { fixJosa } from './josa.js';
import { makeRng } from './rng.js';
import { log, order } from './hex14.js';
import { powerOf, pactOf, makePact, bordering } from './hex14gov.js';
import { outlawId } from './hex14outlaw.js';
import { lordOf } from './hex14vassal.js';
import { fmtTroops } from './format.js';

export const RUN = 48, CARD_EVERY = 6, CRISIS_AT = [10, 20, 30, 40], LEVELS = 5;
const p = (v) => `${Math.round(Math.abs(v) * 100)}%`;
const mine = (s) => s.castles.filter((c) => c.owner === s.playerId);
export const cityN = (s, nid = s.playerId) => s.castles.filter((c) => c.owner === nid && c.kind !== 'pass').length;
const capital = (s) => mine(s).find((c) => c.capital) || mine(s).slice().sort((a, b) => b.troops - a.troops)[0];
const myGens = (s) => Object.values(s.generals).filter((g) => g.nation === s.playerId && g.status === 'active');

// ── 천명 카드 ── m: 계속 가는 효과 · now: 고르는 순간 한 번 · when: 조건이 맞을 때만 · max: 겹칠 수 있는 장수 · fame: 이만큼 명성이 쌓이면 풀림
export const CARDS = {
  iron: { icon: '🐎', name: '철기병', cat: '전쟁', desc: '모든 부대 이동 속도 +35%, 병량 소모 +20%', m: { speed: 0.35, eat: 0.2 }, max: 2 },
  brave: { icon: '🗡️', name: '결사대', cat: '전쟁', desc: '적보다 병력이 적을 때 피해 +40%', m: { under: 0.4 }, max: 2 },
  siege: { icon: '🧨', name: '공성의 달인', cat: '전쟁', desc: '성벽 피해 2배, 공성병기 1천 금', m: { wall: 1, siegeCut: 0.8 }, max: 1 },
  elite: { icon: '⚔️', name: '정예병', cat: '전쟁', desc: '주는 피해 +25%, 징병값 +15%', m: { atk: 0.25, draft: 0.15 }, max: 2 },
  shield: { icon: '🛡️', name: '중갑병', cat: '전쟁', desc: '부대 방어 +30%, 이동 속도 −5%', m: { def: 0.3, speed: -0.05 }, max: 2 },
  medic: { icon: '⛑️', name: '야전 의원', cat: '전쟁', desc: '싸워 잃은 병사의 25%가 다쳤다 돌아옴', m: { heal: 0.25 }, max: 2 },
  guard: { icon: '🏯', name: '철옹성', cat: '성', desc: '우리 성 수비병 피해 −17%, 성벽이 순마다 5% 더 고쳐짐', m: { guard: 0.2, fix: 0.05 }, max: 1 },
  militia: { icon: '🌱', name: '의병', cat: '성', desc: '성마다 자원병 +400명/순', m: { vol: 400 }, max: 3 },
  merchant: { icon: '🪙', name: '상인 길드', cat: '내정', desc: '금 수입 +30%', m: { gold: 0.3 }, max: 3 },
  granary: { icon: '🌾', name: '둔전', cat: '내정', desc: '병량 소모 −40%, 금 수입 +15%', m: { eat: -0.4, gold: 0.15 }, max: 1 },
  levy: { icon: '🥁', name: '총동원령', cat: '내정', desc: '징병값 −35%, 금 수입 −10%', m: { draft: -0.35, gold: -0.1 }, max: 1 },
  loot: { icon: '💰', name: '약탈', cat: '전쟁', desc: '성을 함락할 때마다 금 1만', m: { loot: 10000 }, max: 2 },
  absorb: { icon: '🤝', name: '항복한 병사', cat: '전쟁', desc: '성을 함락할 때마다 병사 3천이 합류', m: { absorb: 3000 }, max: 2 },
  mercy: { icon: '🕊️', name: '항장 우대', cat: '인재', desc: '포로 등용 +40%p, 재야 등용 +20%p', m: { pris: 0.4, free: 0.2 }, max: 1 },
  chest: { icon: '🎁', name: '뜻밖의 재물', cat: '바로', desc: '지금 금 8만', now: (s) => { s.nations[s.playerId].gold += 80000; }, max: 3 },
  people: { icon: '🏘️', name: '민심', cat: '바로', desc: '지금 모든 성에 병사 +4천, 인구 +15%', now: (s) => { for (const c of mine(s)) { c.troops += 4000; if (c.kind !== 'pass') { c.pop = Math.round(c.pop * 11.5) / 10; c.popMax = Math.max(c.popMax || 0, c.pop); } } }, max: 3 },
  // 명성으로 풀리는 카드
  sage: { icon: '🧙', name: '삼고초려', cat: '바로', desc: '지금 뛰어난 장수 한 명이 찾아옴', fame: 15, now: (s, rng) => sage(s, rng), max: 2 },
  drill: { icon: '🎯', name: '스승', cat: '바로', desc: '지금 우리 장수 모두 무력·통솔 +9', fame: 30, now: (s) => { for (const g of myGens(s)) { g.war = Math.min(100, g.war + 9); g.lead = Math.min(100, g.lead + 9); } }, max: 2 },
  last: { icon: '🔥', name: '배수진', cat: '전쟁', desc: '성이 5곳 이하일 때 피해·방어 +35%', fame: 45, when: (s) => cityN(s) <= 5, m: { atk: 0.35, def: 0.35 }, max: 1 },
  empire: { icon: '👑', name: '대세', cat: '전쟁', desc: '성이 8곳 이상일 때 피해 +25%, 금 수입 +15%', fame: 60, when: (s) => cityN(s) >= 8, m: { atk: 0.25, gold: 0.15 }, max: 1 },
  envoy: { icon: '📜', name: '천하의 유세객', cat: '외교', desc: '외교 수락 +20%p, 약조 값 절반, 약조를 한 곳 더', fame: 80, m: { dip: 0.2, dipCut: 0.5, pact: 1 }, max: 1 },
  mercs: { icon: '🪓', name: '용병단', cat: '바로', desc: '지금 도읍에 병사 1만5천, 대신 순마다 금 −1천', fame: 105, now: (s) => { const c = capital(s); if (c) c.troops += 15000; }, m: { pay: 1000 }, max: 2 },
  snake: { icon: '🐍', name: '이간계', cat: '바로', desc: '지금 우리를 뺀 가장 강한 나라의 성 병력 −25%', fame: 135, now: (s) => { const t = strongest(s); if (t) for (const c of s.castles) if (c.owner === t.id) c.troops = Math.round(c.troops * 0.75); }, max: 2 },
  horde: { icon: '🚩', name: '대군', cat: '전쟁', desc: '한 부대가 거느리는 병력 +40%, 출진 사기 +20', fame: 170, m: { cap: 0.4, morale: 20 }, max: 1 },
  gamble: { icon: '🎲', name: '천운', cat: '인재', desc: '앞으로 카드가 4장 나오고, 다시 뽑기 +2번', fame: 210, now: (s) => { s.rogue.reroll += 2; }, m: { four: 1 }, max: 1 },
};

// ── 출신: 시작할 때 고름 (더 센 것이 아니라 다른 것) ──
export const ORIGINS = {
  common: { icon: '🧑‍🌾', name: '평민', desc: '카드 다시 뽑기를 한 번 더 할 수 있음', fame: 0, now: (s) => { s.rogue.reroll += 1; } },
  trader: { icon: '🏪', name: '상인', desc: '금 +6만으로 시작, 대신 장수 무력 −8', fame: 25, now: (s) => { s.nations[s.playerId].gold += 60000; for (const g of myGens(s)) g.war = Math.max(20, g.war - 8); } },
  soldier: { icon: '🎖️', name: '무장', desc: '장수 무력·통솔 +6, 대신 금 수입 −15%', fame: 55, now: (s) => { for (const g of myGens(s)) { g.war = Math.min(100, g.war + 6); g.lead = Math.min(100, g.lead + 6); } }, m: { gold: -0.15 } },
  bandit: { icon: '🏴', name: '산적 두목', desc: '성을 함락하면 금 8천과 병사 2천, 대신 외교 수락 −20%p', fame: 95, m: { loot: 8000, absorb: 2000, dip: -0.2 } },
  tactician: { icon: '🪶', name: '책사', desc: '늘 카드 4장 중에서 고름, 대신 시작 병력 −30%', fame: 150, m: { four: 1 }, now: (s) => { for (const c of mine(s)) c.troops = Math.round(c.troops * 0.7); } },
};

// ── 고비 ── dur: 이어지는 순 수
export const CRISES = {
  lubu: { icon: '👹', name: '비장의 습격', dur: 6, desc: (s) => `천하제일 맹장이 ${fmtTroops(foeSize(s, 0.34))}쯤을 이끌고 우리 성을 노립니다. 들판에서 맞서기보다 성벽 안에서 지치게 한 뒤 여럿이 치세요.` },
  league: { icon: '🤝', name: '연합군', dur: 7, desc: () => '이웃 나라들이 손잡고 우리만 노립니다. 미리 동맹·정전을 맺은 나라는 끼지 않지만, 약조는 두 곳까지입니다.' },
  famine: { icon: '🥀', name: '대기근', dur: 5, desc: () => '5순 동안 병량 소모 2.5배, 금 수입 −30%. 병량을 미리 사 두세요.', m: { eat: 1.5, gold: -0.3 } },
  bandits: { icon: '🏴', name: '민란', dur: 6, desc: (s) => `성난 무리 셋(모두 ${fmtTroops(foeSize(s, 0.12) * 3)}쯤)이 우리 성 가까이에서 일어납니다. 병력을 한 성에만 몰아 두면 다른 성이 뚫립니다.` },
  plague: { icon: '🦠', name: '역병', dur: 1, desc: () => '3만 넘게 모인 성과 부대는 병사 35%, 나머지는 10%를 잃습니다. 병력을 나눠 두세요.' },
  last: { icon: '☄️', name: '마지막 결전', dur: 8, desc: (s) => `가장 강한 ${strongest(s)?.name || '나라'}이(가) 모든 약조를 깨고 총공격합니다. 선봉대 ${fmtTroops(foeSize(s, 0.22))}쯤도 함께 옵니다.` },
};

export const strongest = (s) => s.nations.filter((n) => n.alive && !n.horde && n.id !== s.playerId).sort((a, b) => powerOf(s, b.id) - powerOf(s, a.id))[0] || null;
const hard = (s) => 0.8 + 0.2 * s.rogue.lv;
const foeSize = (s, k) => Math.round(Math.max(8000, Math.min(60000, powerOf(s, s.playerId) * k)) * hard(s) / 1000) * 1000;

// 카드·출신 효과를 모두 더함 (조건부 카드가 있어 순마다 다시)
export function refresh(s) {
  const r = s.rogue, m = {};
  const add = (o, n = 1) => { for (const [k, v] of Object.entries(o || {})) m[k] = (m[k] || 0) + v * n; };
  add(ORIGINS[r.origin]?.m);
  for (const [id, n] of Object.entries(r.cards)) { const c = CARDS[id]; if (c && (!c.when || c.when(s))) add(c.m, n); }
  m.eat = Math.max(-0.7, m.eat || 0); m.draft = Math.max(-0.5, m.draft || 0);
  r.m = m;
}

function sage(s, rng) {
  const c = capital(s); if (!c) return;
  const free = Object.values(s.generals).filter((g) => g.status === 'free' && !g.exRuler && !g.boss).sort((a, b) => b.war + b.lead + b.intel - a.war - a.lead - a.intel)[0];
  const up = (v) => Math.min(100, Math.max(v || 0, 84 + Math.floor(rng() * 12)));
  if (free && rng() < 0.7) { Object.assign(free, { nation: s.playerId, status: 'active', castle: c.id, war: up(free.war), lead: up(free.lead), captor: null }); s.rogue.guest = free.name; return; }
  const names = ['백운', '조휘', '서린', '곽진', '윤회', '장헌', '유경', '한서', '석륜', '문태'].filter((x) => !Object.values(s.generals).some((g) => g.name === x));
  const name = names[Math.floor(rng() * names.length)] || '무명객', id = `sage_${s.turn}_${s.rogue.n}`;
  const mil = rng() < 0.6;
  s.generals[id] = { id, name, pool: s.nations[s.playerId].pools?.[0], war: mil ? up(0) : 55, lead: up(0), intel: mil ? 65 : up(0), pol: mil ? 55 : up(0), traits: [[mil ? '맹장' : '책략', 2]], nation: s.playerId, castle: c.id, unit: null, status: 'active' };
  s.rogue.guest = name;
}

// 카드 뽑기: 풀린 카드 가운데, 이미 가득 겹친 것 빼고 3장(또는 4장)
function roll(s, not = []) {
  const r = s.rogue, rng = makeRng(`card:${s.seed}:${s.turn}:${r.n++}`);
  const pool = r.pool.filter((id) => CARDS[id] && (r.cards[id] || 0) < CARDS[id].max && !not.includes(id));
  return rng.shuffle(pool).slice(0, r.m?.four ? 4 : 3);
}
const offer = (s, why) => { const o = roll(s); if (o.length) s.rogue.offers.push({ why, opts: o }); };
export function rerollCard(s) {
  const r = s.rogue, o = r.offers[0];
  if (!o || r.reroll <= 0) return { ok: false, msg: '다시 뽑을 수 없습니다.' };
  const n = roll(s, o.opts);
  if (!n.length) return { ok: false, msg: '더 나올 카드가 없습니다.' };
  r.reroll -= 1; o.opts = n;
  return { ok: true };
}
export function pickCard(s, i) {
  const r = s.rogue, o = r.offers[0], id = o?.opts[i], c = CARDS[id];
  if (!c) return { ok: false, msg: '없는 카드입니다.' };
  r.offers.shift();
  r.cards[id] = (r.cards[id] || 0) + 1;
  r.guest = null;
  c.now?.(s, makeRng(`now:${s.seed}:${s.turn}:${r.n}`));
  refresh(s);
  log(s, `🃏 천명 카드 「${c.name}」을(를) 얻었습니다 — ${c.desc}`, 'info', [s.playerId]);
  return { ok: true, msg: r.guest ? `${c.icon} ${r.guest}이(가) 찾아왔습니다!` : `${c.icon} ${c.name}!` };
}

// 옛 저장: 없어진 고비(배신)를 아직 안 나온 고비로 바꿈
export function fixRogue(s) {
  const r = s.rogue; if (!r) return;
  r.plan = r.plan.map((id) => (CRISES[id] ? id : Object.keys(CRISES).find((x) => x !== 'last' && !r.plan.includes(x)) || 'plague'));
  if (r.cur && !CRISES[r.cur.id]) r.cur = null;
  if (r.cur?.id === 'last') r.cur.until = RUN + 1;
  if (r.cur && !r.cur.raid && ['lubu', 'bandits', 'last'].includes(r.cur.id)) r.cur.raid = s.units.filter((u) => String(u.gens?.[0]).startsWith('boss_')).map(bossOf(s)); // 두목을 안 적어 둔 옛 저장
}

// 새 판 준비: createHex14로 만든 상태에 덧씌움
export function setupRogue(s, { lv = 1, origin = 'common', pool }) {
  const rng = makeRng(`rogue:${s.seed}`), n = s.castles.filter((c) => c.kind !== 'pass').length;
  s.rogue = {
    lv, origin, id: `${s.seed}:${Date.now().toString(36)}`, pool, cards: {}, m: {}, cm: null, offers: [], reroll: 1, n: 0,
    goal: goalOf(n, lv), plan: [...rng.shuffle(['lubu', 'league', 'famine', 'bandits', 'plague']).slice(0, 3), 'last'], ci: 0, cur: null, clear: 0,
  };
  // 짧은 판이라 빨리 붙게: 빈 성은 수비가 얇고(먼 곳일수록 두꺼움) 성벽도 낮음, 모든 부대가 빨리 걸음, 첫 살림이 넉넉함
  for (const c of s.castles) {
    if (c.owner === null) { c.troops = Math.round((c.kind === 'pass' ? 3000 : 4000 + c.pop * 60 + rng() * 3000) / 100) * 100; c.dur = Math.round(c.maxDur * 0.4); }
    else if (c.owner === s.playerId) c.troops += 3000;
  }
  s.kmScale = Math.max(s.kmScale || 1, 1.5);
  for (const x of s.nations) if (x.alive && !x.horde) x.gold += 20000;
  ORIGINS[origin]?.now?.(s);
  refresh(s);
  offer(s, '시작 카드');
  return s;
}
export const goalOf = (n, lv) => Math.round(n * (0.3 + 0.025 * lv));
export const nextCrisis = (s) => { const r = s.rogue; return r.ci < r.plan.length ? { id: r.plan[r.ci], in: CRISIS_AT[r.ci] - s.turn, ...CRISES[r.plan[r.ci]] } : null; };

// 우리 성을 노리는 무리 하나: 성에서 5~10칸 떨어진 땅에서 일어남
function raid(s, grid, rng, near, troops, o) {
  const k = grid.k || 1, ring = [], seen = new Set([near.tile]); let q = [near.tile];
  for (let d = 1; d <= 9 * k && q.length; d++) { const nx = []; for (const t of q) for (const j of grid.nb[t]) if (!seen.has(j) && grid.passable(j)) { seen.add(j); nx.push(j); if (d >= 4 * k) ring.push(j); } q = nx; }
  const spots = rng.shuffle(ring).filter((t) => !s.units.some((u) => u.tile === t) && !s.castles.some((c) => grid.dist(c.tile, t) < 3)).slice(0, 12);
  const oid = outlawId(s);
  for (const tile of spots) {
    const gid = `boss_${s.turn}_${tile}`, uid = s.nextUnit++;
    const g = { id: gid, war: 80, lead: 75, intel: 40, pol: 20, nation: oid, castle: null, unit: uid, status: 'active', boss: null, traits: [], ...o };
    const u = { id: uid, nation: oid, gens: [gid], troops, max: troops, morale: 100, tile, path: [], order: null, mp: 0, home: null, wait: 0, cd: 0, outlaw: '도적', hunt: s.playerId };
    s.generals[gid] = g; s.units.push(u);
    if (order(s, grid, u, 'castle', near.id).ok) return u;
    s.units.pop(); delete s.generals[gid];
  }
  return null;
}
const bossOf = (s) => (u) => ({ id: u.id, name: s.generals[u.gens[0]]?.name || '두목', tile: u.tile });
const tell = (s, title, text, extra = {}, kind = 'bad') => { log(s, `${title} — ${text}`, kind, [s.playerId]); (s.eventsQ ||= []).push({ title, text, nations: [s.playerId], ...extra }); };

function startCrisis(s, grid, id) {
  const r = s.rogue, C = CRISES[id], rng = makeRng(`crisis:${s.seed}:${s.turn}`), pid = s.playerId, my = mine(s), k = hard(s);
  const cur = { id, until: id === 'last' ? RUN + 1 : s.turn + C.dur, had: my.map((c) => c.id) }; // 마지막 결전은 판이 끝날 때까지 (예전엔 마지막 순에 이미 넘긴 것으로 나왔음)
  let text = '', spot = {}; const mark = (u, at) => { if (u) (cur.raid ||= []).push(bossOf(s)(u)); if (u && spot.unit === undefined) spot = { unit: u.id, tile: at.tile }; }; // spot: 알림 카드의 「지도에서 보기」가 갈 곳
  if (id === 'famine') text = `${C.dur}순 동안 병량 소모가 2.5배가 되고 금 수입이 30% 줍니다.`;
  if (id === 'lubu') {
    const at = my.slice().sort((a, b) => a.troops - b.troops)[0];
    const u = raid(s, grid, rng, at, foeSize(s, 0.34), { name: '비장 여포', war: 100, lead: 92, intel: 45, traits: [['맹장', 3], ['무쌍', 3], ['기마', 2]] }); if (u) u.band = '여포군'; mark(u, at);
    text = u ? `여포가 ${fmtTroops(u.troops)}을 이끌고 ${at.name}(으)로 달려옵니다! 성문을 닫고 버티거나, 여러 부대로 둘러싸세요.` : '여포가 길을 찾지 못하고 물러갔습니다.';
  }
  if (id === 'bandits') {
    const names = ['장각', '장보', '장량']; let n = 0, sum = 0;
    for (let i = 0; i < 3; i++) { const at = my[Math.floor(rng() * my.length)]; const u = raid(s, grid, rng, at, foeSize(s, 0.12), { name: `황건 ${names[i]}`, war: 78, lead: 76, traits: [['돌격', 1 + Math.floor(s.rogue.lv / 3)]] }); if (u) { n++; sum += u.troops; u.band = '황건적'; mark(u, at); } }
    text = `누런 두건을 쓴 무리 ${n}곳, 모두 ${fmtTroops(sum)}이 일어났습니다.`;
  }
  if (id === 'league') {
    const m = s.nations.filter((n) => n.alive && !n.horde && n.id !== pid && !pactOf(s, pid, n.id) && lordOf(s, n.id) === null && bordering(s, grid, pid, n.id)).sort((a, b) => powerOf(s, b.id) - powerOf(s, a.id)).slice(0, 3);
    cur.foes = m.map((n) => n.id); if (!m.length) { cur.until = s.turn + 1; cur.calm = true; } // 아무도 안 오면 한 순 뒤 끝 (예전엔 7순 동안 빨간 셈이 돌았음)
    for (const n of m) for (const c of s.castles) if (c.owner === n.id) c.troops = Math.round(c.troops * (1 + 0.15 * k));
    for (const a of m) for (const b of m) if (a.id < b.id && !pactOf(s, a.id, b.id)) makePact(s, a.id, b.id, 'truce');
    text = m.length ? `${m.map((n) => n.name).join('·')}이(가) ${m.length > 1 ? '손잡고' : '홀로 나서'} 우리를 노립니다! ${m.length > 1 ? '한 나라씩 ' : ''}정전을 맺으면 빠집니다.` : '약조를 단단히 맺어 둔 덕분에 아무도 연합에 끼지 않았습니다!';
  }
  if (id === 'plague') {
    let lost = 0; const hit = (x) => { const v = Math.round(x.troops * (x.troops > 30000 ? 0.35 : 0.1)); x.troops -= v; lost += v; };
    my.forEach(hit); s.units.filter((u) => u.nation === pid).forEach(hit);
    text = `병사 ${fmtTroops(lost)}을 잃었습니다.`;
  }
  if (id === 'last') {
    const n = strongest(s); cur.foes = n ? [n.id] : [];
    if (n) { s.pacts = (s.pacts || []).filter((q) => !((q.a === n.id && q.b === pid) || (q.b === n.id && q.a === pid))); for (const c of s.castles) if (c.owner === n.id) c.troops = Math.round(c.troops * (1 + 0.25 * k)); }
    const at = my.slice().sort((a, b) => a.troops - b.troops)[0];
    const u = at && raid(s, grid, rng, at, foeSize(s, 0.22), { name: `${n?.name || '적'}의 선봉장`, pool: Object.values(s.generals).find((q) => q.nation === n?.id && q.pool)?.pool, war: 92, lead: 90, traits: [['맹장', 2], ['위압', 2]] }); if (u && n) u.banner = n.id; mark(u, at); // 그 나라 깃발을 들고 옴 (도적 무리로 보이지 않게)
    text = `${n?.name || '적'}이(가) 천하를 걸고 총공격합니다!${u ? ` 선봉대 ${fmtTroops(u.troops)}이 ${at.name}(으)로 옵니다.` : ''} ${RUN}순이 끝날 때 성 ${r.goal}곳을 지키면 승리입니다.`;
  }
  r.cur = cur; r.cm = C.m || null; r.ci += 1;
  tell(s, `${C.icon} 고비 ${r.ci}/4: ${C.name}`, text, spot);
}

// 고비를 넘김: 그동안 성을 하나도 안 잃었으면 카드 한 장 더
function endCrisis(s) {
  const r = s.rogue, C = CRISES[r.cur.id], clean = !r.cur.had.some((id) => s.castles[id].owner !== s.playerId);
  r.clear += 1; r.cm = null; r.cur = null;
  if (s.turn > RUN) return ''; // 판이 끝났으니 카드는 없음
  if (clean) offer(s, fixJosa(`${C.name}을(를) 완벽히 넘김`));
  return clean ? ' 성을 하나도 잃지 않아 카드를 한 장 더 받습니다!' : '';
}
// 날마다: 고비의 두목(여포·황건 장수·선봉장)이 쓰러지면 바로 알리고, 다 쓰러지면 고비를 그 자리에서 끝냄 (예전엔 여포를 잡고도 아무 말 없이 남은 순을 다 채워야 했음)
export function rogueDay(s) {
  const r = s.rogue, cur = r?.cur; if (!cur?.raid?.length || s.over || !s.nations[s.playerId].alive) return;
  const at = new Map(s.units.map((u) => [u.id, u.tile])), gone = cur.raid.filter((x) => !at.has(x.id)); cur.raid = cur.raid.filter((x) => at.has(x.id)); for (const x of cur.raid) x.tile = at.get(x.id);
  if (!gone.length) return;
  const C = CRISES[cur.id], n = cur.raid.length, names = gone.map((x) => x.name).join('·'), early = cur.until - s.turn;
  s.fx.push({ type: 'boss', tile: gone[0].tile, text: `${gone.length > 1 ? `${gone.length}무리` : gone[0].name} 격파`, sub: n ? `남은 무리 ${n}곳` : cur.id === 'last' ? '선봉대를 물리쳤습니다' : '고비를 넘겼습니다' });
  if (n || cur.id === 'last') { log(s, `🎉 ${names}이(가) 쓰러졌습니다!${n ? ` 남은 무리 ${n}곳.` : ' 이제 본대만 막으면 됩니다.'}`, 'info', [s.playerId]); return; }
  tell(s, `🎉 ${names} 격파`, `고비 「${C.name}」을(를) ${early > 0 ? `${early}순 일찍 ` : ''}넘겼습니다.${endCrisis(s)}`, { faces: gone.slice(0, 3).map((x) => x.name) }, 'info');
}

export function rogueTurn(s, grid) {
  const r = s.rogue;
  if (!r || s.over) return;
  const pid = s.playerId, me = s.nations[pid];
  if (!me.alive) return;
  refresh(s);
  // 고비의 순이 다 참
  if (r.cur && s.turn >= r.cur.until) { const C = CRISES[r.cur.id]; log(s, `✅ 고비 「${C.name}」을(를) 넘겼습니다.${endCrisis(s)}`, 'info', [pid]); }
  if (r.ci < CRISIS_AT.length && s.turn === CRISIS_AT[r.ci]) startCrisis(s, grid, r.plan[r.ci]);
  // 연합·총공격 중인 나라는 계속 우리를 노림 (정전을 맺으면 빠짐)
  for (const id of r.cur?.foes || []) { const n = s.nations[id]; if (n.alive && !pactOf(s, id, pid)) { n.strat = 'coalition'; n.focus = pid; } }
  if (s.turn > 1 && (s.turn - 1) % CARD_EVERY === 0 && s.turn < RUN) offer(s, `${s.turn}순 천명`);
  // 목표를 채운 때와 마지막 석 순·한 순 전에 알림
  const n = cityN(s), left = RUN - s.turn + 1, need = r.goal - n;
  if (need <= 0 && !r.hit && left > 0) { r.hit = s.turn; tell(s, `🎯 목표 ${r.goal}곳 달성`, left > 1 ? `성이 ${n}곳이 되었습니다. ${RUN}순이 끝날 때까지 ${r.goal}곳만 지키면 승리합니다 (${left}순 남음).` : '이번 순이 끝날 때까지 지키면 승리합니다!', {}, 'info'); }
  else if (need > 0 && r.hit && !r.fell) { r.fell = s.turn; tell(s, '🎯 목표에서 모자람', `성이 ${n}곳으로 줄어 목표까지 ${need}곳이 모자랍니다. ${left}순 안에 되찾아야 합니다.`); }
  else if (left === 3 || left === 1) tell(s, left === 3 ? '⏳ 세 순 남음' : '⌛ 마지막 순', need <= 0 ? `지금 성 ${n}곳으로 목표 ${r.goal}곳을 채웠습니다. ${left === 1 ? '이번 순만 지키면 승리합니다!' : '지키기만 하면 승리합니다.'}` : `지금 성 ${n}곳이라 ${need}곳이 모자랍니다. ${left === 1 ? '이번 순 안에 빼앗아야 승리합니다.' : '가까운 약한 성을 서둘러 치세요.'}`, {}, need <= 0 ? 'info' : 'bad');
  if (need <= 0) r.fell = 0;
  if (s.turn > RUN) { const win = cityN(s) >= r.goal; s.over = { winner: win ? pid : null, held: !win, final: true }; }
}

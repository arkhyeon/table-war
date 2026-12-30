// ───────── 난세 도전: 48턴짜리 짧은 판 — 6턴마다 천명 카드, 10턴마다 고비 ─────────
// 이기는 길: 48턴이 끝날 때 목표만큼 성을 갖고 있으면 승리. 모자라면 '버팀', 나라를 잃으면 '멸망'
// 카드 효과는 s.rogue.m, 고비 효과는 s.rogue.cm 에 모아 두고 rm(s, 나라, 이름)으로 읽음
import { fixJosa } from './josa.js';
import { makeRng } from './rng.js';
import { log, order, enemy, fogOn, nearestCastle, fixCapitals } from './hex14.js';
import { powerOf, pactOf, makePact, bordering, addRel } from './hex14gov.js';
import { rollWeather } from './hex14extra.js';
import { freshItem, giveItem, itemName, itemText } from './hex14items.js';
import { outlawId } from './hex14outlaw.js';
import { hire } from './hex14hire.js';
import { lordOf } from './hex14vassal.js';
import { lift } from './hex14mod.js';
import { fmtTroops } from './format.js';
import { DIFFICULTY } from './rules.js';
import { RATES } from './band.js';
import { joinBand, meetBoss } from './hex14band.js';
import { siteMods } from './hex14sites.js';
import { BUILDINGS, raiseAll } from './hex14build.js';
import { fieldSetup, fieldDay, fieldTurn, fieldShut, byCities, startWave, waveOf, waveSize, aimText } from './hex14field.js';

export const RUN = 48, CARD_EVERY = 6, CRISIS_AT = [10, 20, 30, 40], LEVELS = 10, LAST_LEN = 8;
// 5단계와 10단계는 천하통일. 6단계부터는 한 단계마다 난제가 하나씩 늘어 10단계까지 쌓임
export const uniLv = (lv) => lv === 5 || lv === 10;
export const TRIALS = [
  { lv: 6, id: 'ace', icon: '🗡️', name: '명장의 시대', desc: '모든 적 세력에 명장 1명 추가' },
  { lv: 7, id: 'often', icon: '☄️', name: '잇따른 고비', desc: '고비 주기 10턴 → 8턴' },
  { lv: 8, id: 'poor', icon: '🥀', name: '메마른 땅', desc: '아군 금 수입 −20%' },
  { lv: 9, id: 'lord', icon: '🐅', name: '패왕의 세력', desc: '최강 세력이 성 3곳을 더 갖고 시작' },
];
const onTrial = (s, id) => !s.rogue.world && s.rogue.lv >= TRIALS.find((t) => t.id === id).lv; // 세계 정복에는 난제가 없음 (나라 수와 넓이가 곧 난제)
export const everyOf = (s) => s.rogue?.every || 10; // 고비가 오는 사이 (턴)
// 3단계부터: 우리가 커질수록 이웃들이 우리를 먼저 노림 (여섯 턴마다 나라별로 이 확률로 마음을 굳힘. 약조를 맺은 나라는 빼고)
export const envy = (s) => (s.rogue && !s.spectator ? Math.min(0.6, Math.max(0, s.rogue.lv - 2) * 0.1) * Math.min(1, (cityN(s) * 1.25) / Math.max(1, s.rogue.goal)) : 0);
// 천하통일 단계: 턴을 채우는 대신, 성 uniCity만큼(과 남은 나라들 힘의 UNI_POW배)을 모으면 온 천하와의 결전(hex14final.js)이 오고 맹주의 도읍을 빼앗으면 끝. 고비는 끝날 때까지 열 턴마다
// 세계 정복(worldStart.js): 턴 제한 없이 세계의 성 city만큼과 나머지를 합친 힘의 pow배를 모으면 세계 결전. ease턴부터는 문턱이 차츰 낮아짐
export const WORLD = { city: 0.3, pow: 0.4, ease: 60, crises: 60 };
export const UNI_POW = 0.6, uniLen = () => 72, uniCity = (lv) => (lv < 10 ? 0.6 : 0.55);
export const uniNeed = (s) => (s.rogue.world ? Math.max(0.15, WORLD.pow - Math.max(0, s.turn - WORLD.ease) * 0.005) : Math.max(0.15, UNI_POW - Math.max(0, s.turn - ((s.rogue.end || 96) - 50)) * 0.0125)); // 성은 모았는데 병력이 모자라 결전이 영영 안 오는 일이 없게, 끝나기 50턴 전부터는 문턱이 차츰 낮아짐
export const runEnd = (s) => s.rogue?.end || RUN; // 이 판이 끝나는 턴 (결전을 앞당기면 줄어듦)
const p = (v) => `${Math.round(Math.abs(v) * 100)}%`;
const mine = (s, nid = s.playerId) => s.castles.filter((c) => c.owner === nid);
export const chestGold = (s) => 96000 + 4000 * Math.min(60, s.turn); // 카드 「뜻밖의 재물」
export const cityN = (s, nid = s.playerId) => s.castles.filter((c) => c.owner === nid && c.kind !== 'pass').length;
const capital = (s, nid) => mine(s, nid).find((c) => c.capital) || mine(s, nid).slice().sort((a, b) => b.troops - a.troops)[0];
const myGens = (s, nid = s.playerId) => Object.values(s.generals).filter((g) => g.nation === nid && g.status === 'active');

// ── 네 갈래(풍림화산): 같은 갈래를 두 장·넉 장·여섯 장 모으면 덤이 붙음 (넉 장까지는 아무거나 집어도 절로 모이고, 여섯 장은 노려야 제때 모임) ──
export const SCHOOLS = {
  wind: { name: '풍', say: '바람처럼 빠르게', color: '#2f7f8c', sets: [[2, '질풍', '이동 속도 +12%', { speed: 0.12 }], [4, '신출귀몰', '적 부대를 통과해 이동, 피해 +15%', { slip: 1, atk: 0.15 }], [6, '천리행군', '이동 속도 추가 +40%, 피해 추가 +30%', { speed: 0.4, atk: 0.3 }]] },
  wood: { name: '림', say: '숲처럼 고요히', color: '#3a7a38', sets: [[2, '암약', '전법 발동 1.5배, 잃은 병사 30% 회복', { tac: 0.5, heal: 0.3 }], [4, '신산귀모', '전법이 간파되지 않음, 전법의 사기 피해 2배, 피해 +30%', { veil: 1, atk: 0.3 }], [6, '천라지망', '전법 발동 2배, 잃은 병사 추가 40% 회복, 피해 추가 +45%', { tac: 0.7, heal: 0.4, atk: 0.45 }]] },
  fire: { name: '화', say: '불처럼 거세게', color: '#a02c1e', sets: [[2, '맹화', '피해 +10%', { atk: 0.1 }], [4, '요원의 불길', '피해 추가 +15%, 성 함락 시 금 +1만', { atk: 0.15, loot: 10000 }], [6, '천하를 태우는 불', '피해 추가 +40%, 성 함락 시 병사 +6천', { atk: 0.4, absorb: 6000 }]] },
  hill: { name: '산', say: '산처럼 굳게', color: '#86683a', sets: [[2, '태산', '수성 피해 −9%, 금 수입 +15%', { guard: 0.1, gold: 0.15 }], [4, '부동여산', '금 수입 추가 +25%, 성마다 자원병 +300/턴', { gold: 0.25, vol: 300 }], [6, '금성탕지', '부대 방어 +40%, 피해 +25%, 성마다 자원병 추가 +700/턴', { def: 0.4, atk: 0.25, vol: 700 }]] },
};
const RATE = [0, 1, 0.55, 0.24]; // 층마다 나올 몫 (화면에는 말 대신 숫자와 테두리 빛깔로: 2 파랑 · 3 빨강)
export const schoolN = (r, k) => Object.entries(r.cards).reduce((a, [id, n]) => a + (CARDS[id]?.sch === k ? n : 0), 0);

// ── 천명 카드 ── sch: 갈래 · rare: 1 보통 2 귀한 3 전설 · m: 계속 가는 효과 · now: 고르는 순간 한 번 · when: 조건이 맞을 때만 듣는 효과
// on: 이 판에 나올 수 있는지 · max: 겹칠 수 있는 장수 · fame: 이만큼 명성이 쌓이면 풀림
export const CARDS = {
  // 풍 — 빠르기
  iron: { sch: 'wind', icon: '🐎', name: '철기병', desc: '모든 부대 이동 속도 +25%, 병량 소모 +10%', m: { speed: 0.25, eat: 0.1 }, max: 2 },
  drum: { sch: 'wind', icon: '🥁', name: '군악대', desc: '부대 사기 +4/일, 출진 사기 +20', m: { drum: 4, morale: 20 }, max: 2 },
  chase: { sch: 'wind', icon: '🦅', name: '추격령', desc: '야전 피해 +20%, 사기 60 미만의 적에게 +80%', m: { field: 0.2, chase: 0.6 }, max: 1 },
  scout: { sch: 'wind', icon: '🔍', name: '척후대', desc: '시야 +3칸, 이동 속도 +10%', m: { sight: 3, speed: 0.1 }, max: 1, on: (s) => fogOn(s) },
  loot: { sch: 'wind', icon: '💰', name: '약탈', desc: '성 함락 시 금 +4만', m: { loot: 40000 }, max: 2 },
  spoil: { sch: 'wind', icon: '🪖', name: '노획', desc: '적 병사 1만 처치마다 금 +2만 5천', m: { spoil: 2.5 }, max: 2 },
  dash: { sch: 'wind', rare: 2, icon: '🌪️', name: '속전속결', desc: '출진 후 10일간 이동 속도 2배', fame: 22, m: { dash: 10 }, max: 1 },
  solo: { sch: 'wind', rare: 2, icon: '🐴', name: '단기필마', desc: '장수 1명 부대의 피해 +40%, 이동 속도 +15%', m: { solo: 0.4 }, max: 1 },
  sky: { sch: 'wind', rare: 2, icon: '🌙', name: '천문', desc: '비·눈의 이동 감소 무시, 비·눈 속 피해 +50%', fame: 38, m: { sky: 0.5 }, max: 1 },
  glide: { sch: 'wind', rare: 2, icon: '⛰️', name: '축지법', desc: '산·숲·강의 이동 감소 무시', fame: 160, m: { glide: 1 }, max: 1 },
  zeal: { sch: 'wind', rare: 3, icon: '🎋', name: '파죽지세', desc: '성을 함락한 부대의 사기 100, 병사 +7천, 5일간 이동 속도 2배', fame: 145, m: { zeal: 7000 }, max: 1 },
  // 림 — 계책과 사람
  wood: { sch: 'wood', icon: '🌲', name: '매복', desc: '아군 영토나 숲·언덕·산의 적에게 피해 +55%', m: { wood: 0.55 }, max: 1 },
  mercy: { sch: 'wood', icon: '🕊️', name: '항장 우대', desc: '포로·재야 등용 확률 대폭 증가, 등용한 포로마다 병사 +2천', m: { pris: 0.6, free: 0.3, catch: 0.25, bring: 2000 }, max: 1 },
  medic: { sch: 'wood', icon: '⛑️', name: '야전 의원', desc: '전투에서 잃은 병사 50% 회복', m: { heal: 0.5 }, max: 1 },
  people: { sch: 'wood', icon: '🏘️', name: '민심', desc: '모든 성 병사 +5천, 인구 +15%', now: (s, rng, grid, nid) => { for (const c of mine(s, nid)) { c.troops += 5000; if (c.kind !== 'pass') { c.pop = Math.round(c.pop * 11.5) / 10; c.popMax = Math.max(c.popMax || 0, c.pop); } } }, max: 3 },
  guests: { sch: 'wood', icon: '🍶', name: '빈객', desc: '장수 2명 합류', now: (s, rng) => { for (let i = 0; i < 2; i++) guest(s, rng, 72, 16); }, max: 2 },
  drill: { sch: 'wood', icon: '🎯', name: '스승', desc: '모든 장수의 무력·통솔·지력 +10', fame: 30, now: (s, rng, grid, nid) => { for (const g of myGens(s, nid)) for (const k of ['war', 'lead', 'intel']) lift(g, k, 10); }, max: 2 },
  envoy: { sch: 'wood', icon: '🤝', name: '천하의 유세객', desc: '외교 수락 +20%p, 조약 비용 −50%, 조약 한도 +1, 조약 세력마다 금 +3천/턴', fame: 80, m: { dip: 0.2, dipCut: 0.5, pact: 1, gift: 3000 }, max: 1 },
  sage: { sch: 'wood', rare: 2, icon: '🧙', name: '삼고초려', desc: '명장 1명 합류, 병사 +5천', fame: 15, now: (s, rng) => { guest(s, rng, 86, 13); const c = capital(s); if (c) c.troops += 5000; }, max: 2 },
  tigers: { sch: 'wood', rare: 2, icon: '🐯', name: '이호경식', desc: '최강 두 세력이 서로 전쟁, 두 세력의 성 병력 −20%, 연합군에서 이탈', on: (s) => rivals(s).length > 1, now: (s) => tigers(s), max: 2 },
  snake: { sch: 'wood', rare: 2, icon: '🐍', name: '이간계', desc: '인접한 최강 세력의 성 병력 −50%', fame: 135, now: (s, rng, grid) => { const t = nearStrong(s, grid); if (t) for (const c of s.castles) if (c.owner === t.id) c.troops = Math.round(c.troops * 0.5); if (t) s.rogue.got = `${t.name}의 모든 성에서 병력 이탈`; }, max: 2 },
  gamble: { sch: 'wood', rare: 2, icon: '🎲', name: '천운', desc: '무작위 카드 1장 획득, 이후 카드 선택지 4장', fame: 210, now: (s, rng, grid) => luck(s, rng, grid, 1), m: { four: 1 }, max: 1 },
  defect: { sch: 'wood', rare: 3, icon: '🗝️', name: '내응', desc: '가장 가까운 적 성 1곳 투항', fame: 240, on: (s) => s.turn > 1, now: (s, rng, grid) => defect(s, grid), max: 2 },
  truce: { sch: 'wood', rare: 3, icon: '📜', name: '천자의 조서', desc: '금 +12만·병사 +1만 5천, 12턴간 인접 세력의 공격 차단 (먼저 공격한 세력은 해제)', fame: 260, now: (s, rng, grid) => edict(s, grid), max: 1 },
  // 화 — 공격
  elite: { sch: 'fire', icon: '⚔️', name: '정예병', desc: '피해 +25%, 징병 비용 +10%', m: { atk: 0.25, draft: 0.1 }, max: 2 },
  brave: { sch: 'fire', icon: '🗡️', name: '결사대', desc: '적보다 병력이 적으면 피해 +60% (수성 포함)', m: { under: 0.6 }, max: 2 },
  siege: { sch: 'fire', icon: '🧨', name: '공성의 달인', desc: '성벽 피해 2.5배, 공성병기 비용 금 1천', m: { wall: 1.5, siegeCut: 0.8 }, max: 1 },
  absorb: { sch: 'fire', icon: '🏳️', name: '항복한 병사', desc: '성 함락 시 병사 +4천', m: { absorb: 4000 }, max: 2 },
  mercs: { sch: 'fire', icon: '⛺', name: '용병단', desc: '도읍 병사 +2만, 금 −1천/턴', fame: 105, now: (s, rng, grid, nid) => { const c = capital(s, nid); if (c) c.troops += 20000; }, m: { pay: 1000 }, max: 2 },
  fire: { sch: 'fire', rare: 2, icon: '🔥', name: '화공대', desc: '화계 발동 1.5배, 화계 위력 2.2배, 비에도 발동', m: { fire: 1.2 }, max: 1 },
  last: { sch: 'fire', rare: 2, icon: '🌊', name: '배수진', desc: '보유 성 5곳 이하일 때 피해·방어 +50%', fame: 45, when: (s, nid) => cityN(s, nid) <= 5, m: { atk: 0.5, def: 0.5 }, max: 1 },
  trio: { sch: 'fire', rare: 2, icon: '🔱', name: '삼군', desc: '장수 3명 부대의 피해·방어 +45%', fame: 52, m: { trio: 0.45 }, max: 1 },
  empire: { sch: 'fire', rare: 2, icon: '👑', name: '대세', desc: '보유 성 7곳 이상일 때 피해 +35%, 금 수입 +20%', fame: 60, when: (s, nid) => cityN(s, nid) >= 7, m: { atk: 0.35, gold: 0.2 }, max: 1 },
  duel: { sch: 'fire', rare: 2, icon: '🐉', name: '패왕', desc: '일기토 발생 3배, 일기토 위력 +40, 승리 시 적 병사 25% 도주', fame: 118, m: { duel: 40 }, max: 1 },
  horde: { sch: 'fire', rare: 2, icon: '🚩', name: '대군', desc: '부대 지휘 한도 +50%, 방어 +40%', fame: 170, m: { cap: 0.5, def: 0.4 }, max: 1 },
  berserk: { sch: 'fire', rare: 2, icon: '🪓', name: '광전사', desc: '피해 +45%, 방어 −20%', fame: 225, m: { atk: 0.45, def: -0.2 }, max: 1 },
  storm: { sch: 'fire', rare: 3, icon: '⚡', name: '태평요술', desc: '매 턴 가까운 적 성 2곳에 벼락: 병사 −12%, 성벽 −30%', m: { storm: 2 }, max: 1 },
  // 산 — 수비와 살림
  shield: { sch: 'hill', icon: '🛡️', name: '중갑병', desc: '부대 방어 +35%, 이동 속도 −5%', m: { def: 0.35, speed: -0.05 }, max: 2 },
  guard: { sch: 'hill', icon: '🏯', name: '철옹성', desc: '수성 피해 −17%, 성벽 회복 +5%/턴', m: { guard: 0.2, fix: 0.05 }, max: 1 },
  militia: { sch: 'hill', icon: '🌱', name: '의병', desc: '성마다 자원병 +350/턴', m: { vol: 350 }, max: 3 },
  merchant: { sch: 'hill', icon: '🪙', name: '상인 길드', desc: '금 수입 +40%', m: { gold: 0.4 }, max: 3 },
  granary: { sch: 'hill', icon: '🌾', name: '군량고', desc: '병량 소모 −50%, 금 수입 +30%', m: { eat: -0.5, gold: 0.3 }, max: 1 },
  levy: { sch: 'hill', icon: '📯', name: '총동원령', desc: '징병 비용 −45%, 성마다 자원병 +100/턴', m: { draft: -0.45, vol: 100 }, max: 1 },
  chest: { sch: 'hill', icon: '🎁', name: '뜻밖의 재물', desc: '금 +10만, 경과한 턴마다 +4천', now: (s) => { s.nations[s.playerId].gold += chestGold(s); }, max: 3 },
  scorch: { sch: 'hill', rare: 2, icon: '🍂', name: '청야', desc: '아군 영토의 적 부대: 10일마다 병사 −6%, 사기 −10', m: { scorch: 0.006 }, max: 1 },
  craft: { sch: 'hill', rare: 2, icon: '🔨', name: '장인 길드', desc: '도시마다 시설 2개 즉시 완공, 건설 비용 −50%, 건설 기간 1턴', now: (s, rng, grid) => { if (!grid) return; const L = raiseAll(s, grid, s.playerId); raiseAll(s, grid, s.playerId); s.rogue.got = L.length ? L.slice(0, 3).map((p) => `${p.c.name} ${BUILDINGS[p.k].name}`).join('·') + (L.length > 3 ? ` 등 ${L.length}곳` : '') : null; }, m: { build: -0.5, haste: 1 }, max: 1 },
  treasure: { sch: 'hill', rare: 2, icon: '💎', name: '보물 창고', desc: '보물 1점 획득, 금 +14만', on: (s) => !!freshItem(s, () => 0), now: (s, rng) => { s.nations[s.playerId].gold += 140000; const k = freshItem(s, rng); if (k) { giveItem(s, s.playerId, k); s.rogue.got = `${itemName(s, k)} — ${itemText(k)}`; } }, max: 3 },
  law: { sch: 'hill', rare: 2, icon: '⚖️', name: '변법', desc: '정책 칸 +2, 정책 비용 무료', fame: 70, m: { slot: 2, law: 1 }, max: 1 },
  beacon: { sch: 'hill', rare: 2, icon: '🗼', name: '봉화', desc: '공격받는 아군 성에 의병 +300/일', fame: 92, m: { beacon: 300 }, max: 1 },
  maze: { sch: 'hill', rare: 3, icon: '🧩', name: '팔진도', desc: '아군 영토의 적: 이동 속도 감소, 주는 피해 −25%', fame: 185, m: { maze: 1 }, max: 1 },
};

// ── 출신: 시작할 때 고름 (더 센 것이 아니라 다른 것) ──
export const ORIGINS = {
  common: { icon: '🧑‍🌾', name: '평민', desc: '카드 다시 뽑기 +1회', fame: 0, now: (s) => { s.rogue.reroll += 1; } },
  trader: { icon: '🏪', name: '상인', desc: '시작 금 +6만, 장수 무력 −8', fame: 25, now: (s) => { s.nations[s.playerId].gold += 60000; for (const g of myGens(s)) g.war = Math.max(20, g.war - 8); } },
  soldier: { icon: '🎖️', name: '무장', desc: '장수 무력·통솔 +6, 금 수입 −15%', fame: 55, now: (s) => { for (const g of myGens(s)) { lift(g, 'war', 6); lift(g, 'lead', 6); } }, m: { gold: -0.15 } },
  hunter: { icon: '💎', name: '보물 사냥꾼', desc: '보물 2점 보유, 시작 금 −2만', fame: 75, now: (s, rng) => { const n = s.nations[s.playerId]; n.gold = Math.max(3000, n.gold - 20000); const k = freshItem(s, rng); if (k) giveItem(s, s.playerId, k); } },
  bandit: { icon: '🏴', name: '산적 두목', desc: '성 함락 시 금 +8천·병사 +2천, 외교 수락 −20%p', fame: 95, m: { loot: 8000, absorb: 2000, dip: -0.2 } },
  tactician: { icon: '🪶', name: '책사', desc: '카드 선택지 4장, 시작 병력 −30%', fame: 150, m: { four: 1 }, now: (s) => { for (const c of mine(s)) c.troops = Math.round(c.troops * 0.7); } },
  gambler: { icon: '🎲', name: '노름꾼', desc: '무작위 카드 2장 보유, 카드 다시 뽑기 불가', fame: 200, now: (s, rng) => { s.rogue.reroll = 0; luck(s, rng, null); s.rogue.got = null; } },
};

// ── 고비 ── dur: 이어지는 턴 수
export const CRISES = {
  lubu: { icon: '👹', name: '비장의 습격', dur: 6, desc: (s) => `천하제일 맹장이 약 ${fmtTroops(foeSize(s, 0.34))}을 이끌고 우리 성을 노립니다. 야전을 피하고 농성으로 지치게 한 뒤 협공하세요.` },
  league: { icon: '🤝', name: '연합군', dur: 7, desc: () => '이웃 세력들이 연합해 우리만 노립니다. 동맹·정전 중인 세력은 참가하지 않으며, 조약은 2곳까지 맺을 수 있습니다.' },
  famine: { icon: '🥀', name: '대기근', dur: 5, desc: () => '5턴간 병량 소모 2.5배, 금 수입 −30%. 병량을 미리 비축하세요.', m: { eat: 1.5, gold: -0.3 } },
  bandits: { icon: '🏴', name: '민란', dur: 6, desc: (s) => `반란군 3부대(총 약 ${fmtTroops(foeSize(s, 0.12) * 3)})가 우리 성 근처에서 봉기합니다. 병력을 한 성에만 모으면 다른 성이 위험합니다.` },
  plague: { icon: '🦠', name: '역병', dur: 1, desc: () => '병력 3만 초과 성·부대는 병사 −35%, 나머지는 −10%. 병력을 분산하세요.' },
  cold: { icon: '❄️', name: '대한파', dur: 5, desc: () => '5턴간 폭설로 이동 속도 감소, 병량 소모 +60%. 강이 얼어 어디서든 건널 수 있습니다.', m: { eat: 0.6 } },
  chaos: { icon: '💥', name: '천하 대란', dur: 6, desc: () => '모든 조약이 파기되고 6턴간 체결할 수 없습니다. 이웃끼리 싸우는 틈에 수비가 약한 성을 노리세요.' },
  wave: { icon: '🌊', name: '몰려오는 무리', dur: 5, only: 'keep', desc: (s) => ((w) => `${w.name}의 ${w.band}${w.n > 1 ? ` ${w.n}무리(모두 ${fmtTroops(w.all)}쯤)` : ` ${fmtTroops(w.all)}쯤`}이 우리 도읍으로 진격합니다. 도읍이 함락되면 즉시 패배합니다.`)(waveOf(s)) },
  last: { icon: '☄️', name: '마지막 결전', dur: 8, desc: (s) => `가장 강한 ${strongest(s)?.name || '세력'}이(가) 모든 조약을 깨고 총공격합니다. 선봉대 ${fmtTroops(foeSize(s, 0.22))}쯤도 함께 옵니다.` },
};

const anyCrisis = () => Object.keys(CRISES).filter((k) => k !== 'last' && !CRISES[k].only); // 어느 판에나 올 수 있는 고비 (배수진의 물결은 빼고)
export const strongest = (s) => s.nations.filter((n) => n.alive && !n.horde && n.id !== s.playerId).sort((a, b) => powerOf(s, b.id) - powerOf(s, a.id))[0] || null;
export const crisisPow = (lv) => 0.8 + 0.2 * Math.min(5, lv) + 0.08 * Math.max(0, lv - 5); // 고비의 세기
const hard = (s) => crisisPow(s.rogue.lv);
const foeSize = (s, k) => Math.round(Math.max(8000, Math.min(60000, powerOf(s, s.playerId) * k)) * hard(s) / 1000) * 1000;

// 카드·출신 효과를 모두 더함 (조건부 카드가 있어 턴마다 다시)
function tally(s, x, nid, more = []) {
  const m = {}, add = (o, n = 1) => { for (const [k, v] of Object.entries(o || {})) m[k] = (m[k] || 0) + v * n; };
  for (const [id, n] of Object.entries(x.cards)) { const c = CARDS[id]; if (c && (!c.when || c.when(s, nid))) add(c.m, n); }
  for (const k in SCHOOLS) { const n = schoolN(x, k); for (const [need, , , fx] of SCHOOLS[k].sets) if (n >= need) add(fx); }
  more.forEach((fx) => add(fx));
  m.eat = Math.max(-0.7, m.eat || 0); m.draft = Math.max(-0.5, m.draft || 0);
  return m;
}
// 우리: 카드 + 출신 + 찾은 기연의 힘 + 난제
export function refresh(s) { const r = s.rogue; r.m = tally(s, r, s.playerId, [ORIGINS[r.origin]?.m, ...siteMods(s), onTrial(s, 'poor') ? { gold: -0.2 } : null]); }

// ── 적 세력의 천명 카드 ── 우리와 같은 카드·같은 세트 효과. 단계가 오를수록 빨리, 자주 뽑음. 세력마다 군주의 재주(무력 화 · 통솔 풍 · 지력 림 · 정치 산)를 따라 즐겨 모으는 계열이 있음
// 멸망시키면 그 세력의 카드 한 장을 이어받음 (우리가 무너뜨리면 셋까지 펼쳐 놓고 고름)
const FOE_POOL = ['iron', 'drum', 'chase', 'loot', 'dash', 'zeal', 'wood', 'medic', 'people', 'drill', 'elite', 'brave', 'siege', 'absorb', 'mercs', 'fire', 'trio', 'empire', 'horde', 'berserk', 'shield', 'guard', 'militia', 'merchant', 'granary', 'levy'];
const FOE_AT = [null, [13, 18, 2], [13, 12, 3], [7, 12, 4], [7, 9, 5], [7, 9, 5], [7, 8, 5], [7, 7, 6], [7, 6, 7], [1, 6, 8], [1, 6, 8]]; // [첫 턴, 사이, 한 세력이 뽑는 최대 장수]
export const foeEvery = (lv) => FOE_AT[lv] || FOE_AT[4];
export const foeCards = (s, nid) => (s.rogue?.foe?.[nid] ? Object.entries(s.rogue.foe[nid].cards) : []);
const foeOf = (s, nid) => ((s.rogue.foe ||= {})[nid] ||= { sch: tasteOf(s, nid), cards: {}, m: {}, n: 0 });
function tasteOf(s, nid) {
  const g = myGens(s, nid).sort((a, b) => !!b.ruler - !!a.ruler)[0] || {}, W = [['fire', g.war], ['wind', g.lead], ['wood', g.intel], ['hill', g.pol]].map(([k, v]) => [k, Math.max(4, (v || 60) - 50) ** 2]);
  let x = makeRng(`taste:${s.seed}:${nid}`)() * W.reduce((a, [, v]) => a + v, 0); return (W.find(([, v]) => (x -= v) <= 0) || W[0])[0];
}
function foeGain(s, nid, id, rng) { const f = foeOf(s, nid); f.cards[id] = (f.cards[id] || 0) + 1; CARDS[id].now?.(s, rng, null, nid); f.m = tally(s, f, nid); }
function foePick(s, nid, rng) {
  const f = foeOf(s, nid), n = cityN(s, nid), L = FOE_POOL.filter((id) => (f.cards[id] || 0) < CARDS[id].max && (id !== 'empire' || n >= 6) && (id !== 'trio' || myGens(s, nid).length >= 3)), W = (id) => RATE[CARDS[id].rare || 1] * (CARDS[id].sch === f.sch ? 4 : 1);
  let x = rng() * L.reduce((a, id) => a + W(id), 0); return L.find((id) => (x -= W(id)) <= 0) || L[0];
}
const foeNations = (s) => s.nations.filter((n) => n.alive && !n.horde && !n.outlaw && n.id !== s.playerId && cityN(s, n.id));
export function foeTurn(s) {
  const r = s.rogue, [first, gap, most] = foeEvery(r.lv), L = foeNations(s);
  for (const n of L) if (r.foe?.[n.id]) r.foe[n.id].m = tally(s, r.foe[n.id], n.id); // 성 수에 따라 켜지는 카드
  if (s.turn < first || (s.turn - first) % gap || s.turn >= runEnd(s)) return;
  const rng = makeRng(`foe:${s.seed}:${s.turn}`), got = [];
  for (const n of L) { const f = foeOf(s, n.id); if (f.n >= most) continue; const id = foePick(s, n.id, rng); if (!id) continue; f.n += 1; foeGain(s, n.id, id, rng); got.push([n, id]); }
  const seen = fogOn(s) ? new Set(s.met || []) : null, K = got.filter(([n]) => !seen || seen.has(n.id)).sort((a, b) => powerOf(s, b[0].id) - powerOf(s, a[0].id));
  if (got.length && s.turn > 1) log(s, `🃏 적 세력도 천명 카드를 뽑았습니다${K.length ? ` — ${K.slice(0, 3).map(([n, id]) => `${n.name} 「${CARDS[id].name}」`).join(' · ')}${K.length > 3 ? ` 외 ${K.length - 3}곳` : ''}` : ''}`, 'info', [s.playerId]);
}
// 세력이 사라질 때 (by: 무너뜨린 세력)
export function heirCard(s, nid, by) {
  const r = s.rogue, f = r?.foe?.[nid]; if (!f) return; delete r.foe[nid];
  const by1 = (id) => CARDS[id].rare || 1, me = by === s.playerId, own = me ? r.cards : r.foe[by]?.cards || {};
  const L = Object.keys(f.cards).filter((id) => CARDS[id] && (own[id] || 0) < CARDS[id].max && (!me || !CARDS[id].on || CARDS[id].on(s))).sort((a, b) => by1(b) - by1(a) || f.cards[b] - f.cards[a]);
  if (!L.length || s.turn > runEnd(s)) return;
  if (me) { r.offers.push({ why: `${s.nations[nid].name} 멸망 · 1장 획득`, opts: L.slice(0, 3), take: s.nations[nid].name }); log(s, `🃏 ${s.nations[nid].name}의 천명을 빼앗았습니다! 그 세력의 카드 1장 획득`, 'info', [s.playerId]); }
  else if (s.nations[by]?.alive && !s.nations[by].outlaw) foeGain(s, by, L[0], makeRng(`heir:${s.seed}:${s.turn}:${nid}`));
}

// 찾아오는 장수. lo~lo+span: 잘하는 능력치
function guest(s, rng, lo, span) {
  const c = capital(s); if (!c) return;
  const g = hire(s, s.playerId, c, rng, { lo, span }); s.rogue.got = s.rogue.got ? `${s.rogue.got}·${g.name}` : g.name;
}
// 천하의 다툼에서 서로 견줄 만한 센 나라들 (우리·속국 빼고 센 순)
const rivals = (s) => s.nations.filter((n) => n.alive && !n.horde && !n.outlaw && n.id !== s.playerId && lordOf(s, n.id) === null && cityN(s, n.id)).sort((a, b) => powerOf(s, b.id) - powerOf(s, a.id));
function tigers(s) {
  const [a, b] = rivals(s); if (!a || !b) return;
  s.pacts = (s.pacts || []).filter((q) => !((q.a === a.id && q.b === b.id) || (q.a === b.id && q.b === a.id)));
  addRel(s, a.id, b.id, -100);
  for (const c of s.castles) if (c.owner === a.id || c.owner === b.id) c.troops = Math.round(c.troops * 0.8);
  for (const [x, y] of [[a, b], [b, a]]) { x.strat = 'coalition'; x.focus = y.id; x.stratAt = s.turn; x.stratN = (x.stratN || 0) + 1; x.stratCities = cityN(s, x.id); }
  if (s.rogue?.cur?.foes && s.rogue.cur.id === 'league') s.rogue.cur.foes = s.rogue.cur.foes.filter((id) => id !== a.id && id !== b.id);
  if (s.rogue) s.rogue.got = `${a.name}과(와) ${b.name}이(가) 전쟁을 시작했습니다`;
}
export const topRivals = (s) => rivals(s).slice(0, 2);
// 내응: 우리 성에서 가장 가까운 적의 성(도읍·관문 빼고)이 성문을 엶. 안에 있던 장수는 제 나라로 돌아감
export function defectAt(s, grid) {
  const my = mine(s), d = (c) => (grid ? Math.min(...my.map((m) => grid.dist(m.tile, c.tile))) : c.troops);
  return s.castles.filter((x) => x.owner !== null && x.owner !== s.playerId && enemy(s, s.playerId, x.owner) && !s.nations[x.owner]?.outlaw && !x.capital && x.kind !== 'pass').map((x) => [d(x), x]).sort((a, b) => a[0] - b[0])[0]?.[1] || null;
}
export function defect(s, grid) {
  const c = defectAt(s, grid);
  if (!c) { s.nations[s.playerId].gold += 60000; s.rogue.got = '대상 성이 없어 금 6만 획득'; return; }
  const old = c.owner, pid = s.playerId; for (let t = 0; t < s.owner.length; t++) if (s.district?.[t] === c.id && s.owner[t] === old) s.owner[t] = pid;
  c.owner = pid; c.troops = Math.max(4000, Math.round(c.troops * 0.7)); s.owner[c.tile] = pid;
  for (const g of Object.values(s.generals)) if (g.castle === c.id && g.nation === old && g.status === 'active') g.castle = (grid ? nearestCastle(s, grid, c.tile, old) : s.castles.find((x) => x.owner === old))?.id ?? null;
  for (const u of s.units) if (u.nation === pid && u.order?.kind === 'castle' && u.order.id === c.id && !u.path.length) u.order = null;
  s.rogue.got = `${s.nations[old].name}의 ${c.name}이(가) 투항했습니다`;
  log(s, `🗝️ ${s.rogue.got}!`, 'capture', [pid, old]); fixCapitals(s);
}
const farOf = (s, grid, n) => (grid ? Math.min(...s.castles.filter((c) => c.owner === n.id).map((c) => Math.min(...mine(s).map((m) => grid.dist(m.tile, c.tile))))) : 0);
// 이간계: 가장 가까운 세 나라 가운데 가장 센 나라
export const nearStrong = (s, grid) => rivals(s).map((n) => [farOf(s, grid, n), n]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, n]) => n).sort((a, b) => powerOf(s, b.id) - powerOf(s, a.id))[0] || strongest(s);
// 천자의 조서에 따를 나라: 가장 가까운 세 나라, 스무 칸 안이면 더
export function edictWith(s, grid) {
  const pid = s.playerId, far = (n) => farOf(s, grid, n);
  return rivals(s).filter((n) => !pactOf(s, pid, n.id) && !fieldShut(s, pid, n.id)).map((n) => [far(n), n]).sort((x, y) => x[0] - y[0]).filter(([d], i) => i < 3 || d <= 20 * (grid?.k || 1)).map(([, n]) => n);
}
function edict(s, grid) {
  const pid = s.playerId, l = edictWith(s, grid);
  for (const n of l) { makePact(s, pid, n.id, 'truce'); const q = pactOf(s, pid, n.id); if (q) { q.until = s.turn + 12; q.edict = true; } }
  s.nations[pid].gold += 120000; const c = capital(s); if (c) c.troops += 15000;
  s.rogue.got = l.length ? `${l.map((n) => n.name).join('·')}와(과) 휴전 · 금 12만 · 병사 1만 5천 획득` : '금 12만 · 병사 1만 5천 획득';
}
// 천운·노름꾼: 무작위 카드 (노름꾼은 두 장)
function luck(s, rng, grid, n = 2) {
  const got = [];
  for (let i = 0; i < n; i++) { const id = roll(s, ['gamble', 'treasure'])[0]; if (!id) continue; gain(s, id, rng, grid); got.push(CARDS[id].name); }
  s.rogue.got = got.length ? `「${got.join('」 「')}」` : null;
}

// 카드 뽑기: 풀린 카드 가운데, 이미 가득 겹친 것 빼고 3장(또는 4장). 귀한 카드일수록 드물게, 절반은 내가 모으는 갈래에서 한 장, 같은 갈래는 두 장까지
function roll(s, not = [], best = 1) {
  const r = s.rogue, rng = makeRng(`card:${s.seed}:${s.turn}:${r.n++}`), k = r.m?.four ? 4 : 3, out = [];
  const pool = r.pool.filter((id) => CARDS[id] && (r.cards[id] || 0) < CARDS[id].max && !not.includes(id) && (!CARDS[id].on || CARDS[id].on(s)));
  const take = (ok) => {
    const L = pool.filter((id) => !out.includes(id) && ok(CARDS[id])), W = (id) => RATE[CARDS[id].rare || 1]; let x = rng() * L.reduce((a, id) => a + W(id), 0);
    const id = L.find((q) => (x -= W(q)) <= 0) || L[L.length - 1]; if (id) out.push(id); return !!id;
  };
  const fav = Object.keys(SCHOOLS).map((q) => [schoolN(r, q), q]).sort((a, b) => b[0] - a[0])[0];
  if (best > 1) take((c) => (c.rare || 1) >= best);
  if (fav[0] > 0 && out.length < k && rng() < 0.5) take((c) => c.sch === fav[1]);
  while (out.length < k && (take((c) => out.filter((q) => CARDS[q].sch === c.sch).length < 2) || take(() => true)));
  return rng.shuffle(out);
}
export const offer = (s, why, best) => { const o = roll(s, [], best); if (o.length) s.rogue.offers.push({ why, opts: o, best }); };
export function rerollCard(s) {
  const r = s.rogue, o = r.offers[0];
  if (!o || o.take || r.reroll <= 0) return { ok: false, msg: '다시 뽑을 수 없습니다.' };
  const n = roll(s, o.opts, o.best);
  if (!n.length) return { ok: false, msg: '더 나올 카드가 없습니다.' };
  r.reroll -= 1; o.opts = n;
  return { ok: true };
}
function gain(s, id, rng, grid) {
  const r = s.rogue, c = CARDS[id], n0 = schoolN(r, c.sch);
  r.cards[id] = (r.cards[id] || 0) + 1;
  c.now?.(s, rng, grid);
  refresh(s);
  log(s, `🃏 천명 카드 「${c.name}」을(를) 획득했습니다 — ${c.desc}`, 'info', [s.playerId]);
  const set = SCHOOLS[c.sch].sets.find(([k]) => n0 < k && n0 + 1 >= k); if (set) { r.set = [c.sch, set[0]]; log(s, `✨ ${SCHOOLS[c.sch].name} 계열 ${set[0]}장 「${set[1]}」 — ${set[2]}`, 'info', [s.playerId]); }
}
export function pickCard(s, i, grid = null) {
  const r = s.rogue, o = r.offers[0], id = o?.opts[i], c = CARDS[id];
  if (!c) return { ok: false, msg: '없는 카드입니다.' };
  r.offers.shift(); r.got = null; r.set = null;
  gain(s, id, makeRng(`now:${s.seed}:${s.turn}:${r.n}`), grid);
  const S = SCHOOLS[r.set?.[0]], q = S?.sets.find(([k]) => k === r.set[1]);
  return { ok: true, msg: `${c.icon} ${c.name}${r.got ? ` — ${r.got}` : '!'}${q ? ` ✨ ${S.name} 계열 ${q[0]}장 「${q[1]}」: ${q[2]}` : ''}`, set: r.set };
}

// 옛 저장: 없어진 고비(배신)를 아직 안 나온 고비로 바꿈
export function fixRogue(s) {
  const r = s.rogue; if (!r) return;
  r.plan = r.plan.map((id) => (CRISES[id] ? id : anyCrisis().find((x) => !r.plan.includes(x)) || 'plague'));
  if (r.cur && !CRISES[r.cur.id]) r.cur = null;
  if (r.cur?.id === 'last') r.cur.until = runEnd(s) + 1;
  if (r.cur && !r.cur.raid && ['lubu', 'bandits', 'last'].includes(r.cur.id)) r.cur.raid = s.units.filter((u) => String(u.gens?.[0]).startsWith('boss_')).map(bossOf(s)); // 두목을 안 적어 둔 옛 저장
}

// 새 판 준비: createHex14로 만든 상태에 덧씌움
export function setupRogue(s, { lv = 1, origin = 'common', pool, band = null, grid, world = false, field = 'land' }) {
  const rng = makeRng(`rogue:${s.seed}`), n = s.castles.filter((c) => c.kind !== 'pass').length;
  s.rogue = {
    lv, origin, id: `${s.seed}:${Date.now().toString(36)}`, pool, cards: {}, m: {}, cm: null, offers: [], reroll: 1, n: 0,
    goal: goalOf(n, lv), plan: [...rng.shuffle(['lubu', 'league', 'famine', 'bandits', 'plague', 'cold', 'chaos']).slice(0, 3), 'last'], ci: 0, cur: null, clear: 0,
  };
  // 짧은 판이라 빨리 붙게: 빈 성은 수비가 얇고(먼 곳일수록 두꺼움) 성벽도 낮음, 모든 부대가 빨리 걸음, 첫 살림이 넉넉함
  for (const c of s.castles) {
    if (c.owner === null) { c.troops = Math.round((c.kind === 'pass' ? 3000 : 4000 + c.pop * 60 + rng() * 3000) / 100) * 100; c.dur = Math.round(c.maxDur * 0.4); }
    else if (c.owner === s.playerId && (field !== 'three' || c.capital)) c.troops += 3000;
  }
  if (lv >= 7 && !world) { s.rogue.every = 8; s.rogue.plan = [...rng.shuffle(anyCrisis()).slice(0, 4), 'last']; }
  if (world) { const A = anyCrisis(), plan = []; while (plan.length < WORLD.crises) { const a = rng.shuffle([...A]); if (a[0] === plan[plan.length - 1]) a.push(a.shift()); plan.push(...a); } Object.assign(s.rogue, { world: true, unify: true, end: 9999, goal: Math.round(n * WORLD.city), plan }); }
  else if (uniLv(lv)) { const A = anyCrisis(), a = rng.shuffle([...A]), b = rng.shuffle(A.filter((k) => k !== a[a.length - 1])); Object.assign(s.rogue, { unify: true, end: uniLen(lv), goal: Math.round(n * uniCity(lv)), plan: [...a, ...b].slice(0, Math.floor((uniLen(lv) - 1) / everyOf(s))) }); }
  s.kmScale = Math.max(s.kmScale || 1, 1.5);
  if (band) joinBand(s, band); // 내 장수단만 데리고 감
  if (field !== 'land' && !s.rogue.unify) { s.rogue.field = field; fieldSetup(s, grid, rng); }
  for (const x of s.nations) if (x.alive && !x.horde) x.gold += 20000;
  trials(s, rng, grid);
  ORIGINS[origin]?.now?.(s, rng);
  refresh(s);
  offer(s, '시작 카드'); foeTurn(s);
  return s;
}
// 난제 가운데 판을 차릴 때 들어가는 것: 이름난 장수 · 패왕의 나라
function trials(s, rng, grid) {
  const L = s.nations.filter((x) => x.alive && !x.horde && !x.outlaw && x.id !== s.playerId), seat = (x) => s.castles.find((c) => c.owner === x.id && c.capital) || s.castles.find((c) => c.owner === x.id);
  if (onTrial(s, 'ace')) for (const x of L) { const c = seat(x); if (c) hire(s, x.id, c, rng, { lo: 86, span: 9, free: 0 }); }
  const k = onTrial(s, 'lord') && s.rogue.field !== 'giant' && strongest(s), at = k && seat(k); if (!at) return;
  // 빈 성이 없는 천하삼분에서는 셋째 나라의 성을 가져옴 (우리 성은 그대로)
  const three = s.rogue.field === 'three', free = (x) => (three ? x.owner !== null && x.owner !== k.id && x.owner !== s.playerId && !x.capital && !Object.values(s.generals).some((g) => g.castle === x.id && g.nation === x.owner) : x.owner === null);
  for (const c of s.castles.filter((x) => x.kind !== 'pass' && free(x)).sort((a, b) => grid.dist(a.tile, at.tile) - grid.dist(b.tile, at.tile)).slice(0, 3)) {
    const was = c.owner ?? -1; c.owner = k.id; c.troops = Math.max(c.troops, 9000); c.dur = c.maxDur;
    for (let i = 0; i < s.owner.length; i++) if (s.district[i] === c.id && (s.owner[i] < 0 || s.owner[i] === was)) s.owner[i] = k.id;
  }
}
// 목표 성: 난이도를 가장 크게 좌우함(성 하나에 승률 8%쯤. 적의 수입·병력은 0.25 올려도 6%쯤). 단계마다 온 도시 가운데 몇을 (5·10단계는 천하통일이라 uniCity를 씀)
export const GOAL = [0, 0.3, 0.41, 0.45, 0.495, 0.54, 0.515, 0.545, 0.565, 0.58, 0.62];
export const goalOf = (n, lv) => Math.round(n * GOAL[Math.max(1, Math.min(10, lv))]);
// 단계마다 무엇이 달라지는지 (고르기 화면에 보여 줌)
export const levelInfo = (lv, field) => {
  const chance = (i) => `${(RATES.win[i] * 100 + 0.5 * (lv - 1)).toFixed(1).replace('.0', '')}%`, D = DIFFICULTY[`r${lv}`], pc = (v) => `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%`, gap = lv >= 7 ? 8 : 10, end = uniLv(lv) ? uniLen(lv) : RUN;
  return [
    ['🧠', '적 전술', lv < 3 ? '낮음 — 부대를 따로 보냄' : `높음 — 합동 공격·장수 조합 사용. 우리가 커지면 이웃이 우리를 ${lv < 5 ? '가끔' : lv < 7 ? '자주' : '집중해서'} 공격`],
    ['🃏', '적 카드', `${foeEvery(lv)[0]}턴부터 ${foeEvery(lv)[1]}턴마다 세력마다 1장 (최대 ${foeEvery(lv)[2]}장) · 멸망시키면 1장 획득`],
    ['⚔️', '적 국력', D.tax ? `초기 병력 ${pc(D.troops - 1)} · 수입 ${pc(D.tax)}` : '우리와 같은 조건'],
    field === 'keep' ? ['🌊', '적 습격', `6턴마다 · 총 ${Math.floor((end - 1) / 6)}회 · 병력 ${fmtTroops(waveSize(lv, 0))} → ${fmtTroops(waveSize(lv, 5))}`] : ['☄️', '고비', `${gap}턴마다 · 총 ${Math.floor((end - 1) / gap)}회 · 강도 ×${crisisPow(lv).toFixed(1)}`],
    ['🎁', '승리 보상', `보물 상자 카드당 장수 ${chance(0)} · 보물 ${chance(1)} · 점수 ×${1 + 0.25 * (lv - 1)}`],
  ];
};
// 치첸이트사의 달력으로 피해 가는 고비(r.skip: 차례 번호)는 빼고
export const nextCrisis = (s) => { const r = s.rogue; let i = r.ci; while (r.skip?.includes(i)) i++; return i < r.plan.length ? { i, id: r.plan[i], in: (i + 1) * everyOf(s) - s.turn, ...CRISES[r.plan[i]] } : null; };

// 우리 성을 노리는 무리 하나: 성에서 5~10칸 떨어진 땅에서 일어남
export function raid(s, grid, rng, near, troops, o) {
  const k = grid.k || 1, ring = [], seen = new Set([near.tile]); let q = [near.tile];
  for (let d = 1; d <= 9 * k && q.length; d++) { const nx = []; for (const t of q) for (const j of grid.nb[t]) if (!seen.has(j) && grid.passable(j)) { seen.add(j); nx.push(j); if (d >= 4 * k) ring.push(j); } q = nx; }
  const spots = rng.shuffle(ring).filter((t) => !s.units.some((u) => u.tile === t) && !s.castles.some((c) => grid.dist(c.tile, t) < 3)).slice(0, 12);
  const oid = outlawId(s);
  for (const tile of spots) {
    const gid = `boss_${s.turn}_${tile}`, uid = s.nextUnit++;
    const g = { id: gid, war: 80, lead: 75, intel: 40, pol: 20, nation: oid, castle: null, unit: uid, status: 'active', boss: null, traits: [], ...o };
    const u = { id: uid, nation: oid, gens: [gid], troops, max: troops, morale: 100, tile, path: [], order: null, mp: 0, home: null, wait: 0, outlaw: '도적', hunt: s.playerId };
    s.generals[gid] = g; s.units.push(u);
    if (order(s, grid, u, 'castle', near.id).ok) return u;
    s.units.pop(); delete s.generals[gid];
  }
  return null;
}
const bossOf = (s) => (u) => ({ id: u.id, name: s.generals[u.gens[0]]?.name || '두목', tile: u.tile });
export const tell = (s, title, text, extra = {}, kind = 'bad') => { log(s, `${title} — ${text}`, kind, [s.playerId]); (s.eventsQ ||= []).push({ title, text, nations: [s.playerId], ...extra }); };

function startCrisis(s, grid, id) {
  const r = s.rogue, C = CRISES[id], rng = makeRng(`crisis:${s.seed}:${s.turn}`), pid = s.playerId, my = mine(s), k = hard(s);
  const cur = { id, until: id === 'last' ? runEnd(s) + 1 : s.turn + C.dur, had: my.map((c) => c.id) }; // 마지막 결전은 판이 끝날 때까지 (예전엔 마지막 턴에 이미 넘긴 것으로 나왔음)
  let text = '', spot = {}; const mark = (u, at) => { if (u) (cur.raid ||= []).push(bossOf(s)(u)); if (u && spot.unit === undefined) spot = { unit: u.id, tile: at.tile }; }; // spot: 알림 카드의 「지도에서 보기」가 갈 곳
  if (id === 'wave') text = startWave(s, grid, rng, mark);
  if (id === 'cold') { s.coldTill = s.turn + C.dur - 1; s.gnd = s.gnd && { ...s.gnd, t: s.turn - 1, sn: s.gnd.sn0, wt: s.gnd.wt0 }; rollWeather(s, grid); text = `${C.dur}턴간 전역에 폭설. 이동 속도 감소, 병량 소모 +60%.`; } // 이번 턴 날씨부터 바로 눈으로
  if (id === 'chaos') { const was = (s.pacts || []).filter((q) => q.type !== 'vassal' && q.until > s.turn), my = was.filter((q) => q.a === pid || q.b === pid).length; s.pacts = (s.pacts || []).filter((q) => q.type === 'vassal'); s.noPact = s.turn + C.dur; for (const a of s.nations) for (const b of s.nations) if (a.id < b.id && a.alive && b.alive) addRel(s, a.id, b.id, -10); text = `${was.length ? `천하의 조약 ${was.length}개가 모두 파기되었습니다${my ? ` (우리 것 ${my}개)` : ''}.` : '세력 간 불신이 커집니다.'} ${C.dur}턴간 새 조약 체결 불가.`; }
  if (id === 'famine') text = `${C.dur}턴간 병량 소모 2.5배, 금 수입 −30%.`;
  if (id === 'lubu') {
    const at = my.slice().sort((a, b) => a.troops - b.troops)[0];
    const u = raid(s, grid, rng, at, foeSize(s, 0.34), { name: '비장 여포', war: 100, lead: 92, intel: 45, traits: [['맹장', 3], ['무쌍', 3], ['기마', 2]] }); if (u) u.band = '여포군'; mark(u, at);
    text = u ? `여포가 ${fmtTroops(u.troops)}을 이끌고 ${at.name}(으)로 진격합니다! 농성하거나 여러 부대로 포위하세요.` : '여포가 길을 찾지 못해 철수했습니다.';
  }
  if (id === 'bandits') {
    const names = ['장각', '장보', '장량']; let n = 0, sum = 0;
    for (let i = 0; i < 3; i++) { const at = my[Math.floor(rng() * my.length)]; const u = raid(s, grid, rng, at, foeSize(s, 0.12), { name: `황건 ${names[i]}`, war: 78, lead: 76, traits: [['돌격', 1 + Math.floor(s.rogue.lv / 3)]] }); if (u) { n++; sum += u.troops; u.band = '황건적'; mark(u, at); } }
    text = `황건 잔당 ${n}곳, 모두 ${fmtTroops(sum)}이 봉기했습니다.`;
  }
  if (id === 'league') {
    const m = s.nations.filter((n) => n.alive && !n.horde && n.id !== pid && !pactOf(s, pid, n.id) && lordOf(s, n.id) === null && bordering(s, grid, pid, n.id)).sort((a, b) => powerOf(s, b.id) - powerOf(s, a.id)).slice(0, 3);
    cur.foes = m.map((n) => n.id); if (!m.length) { cur.until = s.turn + 1; cur.calm = true; } // 아무도 안 오면 한 턴 뒤 끝 (예전엔 7턴 동안 빨간 셈이 돌았음)
    for (const n of m) for (const c of s.castles) if (c.owner === n.id) c.troops = Math.round(c.troops * (1 + 0.15 * k));
    for (const a of m) for (const b of m) if (a.id < b.id && !pactOf(s, a.id, b.id)) makePact(s, a.id, b.id, 'truce');
    text = m.length ? `${m.map((n) => n.name).join('·')}이(가) ${m.length > 1 ? '손잡고' : '홀로 나서'} 우리를 공격합니다! ${m.length > 1 ? '한 세력씩 ' : ''}정전을 체결하면 연합에서 빠집니다.` : '체결한 조약 덕분에 아무도 연합에 참가하지 않았습니다!';
  }
  if (id === 'plague') {
    let lost = 0; const hit = (x) => { const v = Math.round(x.troops * (x.troops > 30000 ? 0.35 : 0.1)); x.troops -= v; lost += v; };
    my.forEach(hit); s.units.filter((u) => u.nation === pid).forEach(hit);
    text = `병사 ${fmtTroops(lost)}을 잃었습니다.`;
  }
  if (id === 'last') {
    const n = strongest(s); cur.foes = n ? [n.id] : [];
    if (n) { s.pacts = (s.pacts || []).filter((q) => !((q.a === n.id && q.b === pid) || (q.b === n.id && q.a === pid))); for (const c of s.castles) if (c.owner === n.id) c.troops = Math.round(c.troops * (1 + 0.25 * k)); }
    const at = r.field === 'keep' ? s.castles[r.mark] : my.slice().sort((a, b) => a.troops - b.troops)[0];
    const u = at && raid(s, grid, rng, at, foeSize(s, 0.22), { name: `${n?.name || '적'}의 선봉장`, pool: Object.values(s.generals).find((q) => q.nation === n?.id && q.pool)?.pool, war: 92, lead: 90, traits: [['맹장', 2], ['위압', 2]] }); if (u && n) u.banner = n.id; mark(u, at); // 그 나라 깃발을 들고 옴 (도적 무리로 보이지 않게)
    text = `${n?.name || '적'}이(가) 총공격을 시작했습니다!${u ? ` 선봉대 ${fmtTroops(u.troops)}이 ${at.name}(으)로 옵니다.` : ''} ${byCities(s) ? `${runEnd(s)}턴 종료 시 성 ${r.goal}곳을 보유하면 승리합니다.` : r.field === 'keep' ? `${runEnd(s)}턴 종료까지 도읍을 지키면 승리합니다.` : `목표: ${aimText(s)}.`}`;
  }
  r.cur = cur; r.cm = C.m || null; r.ci += 1; (r.at ||= []).push([s.turn, id]);
  tell(s, `${C.icon} 고비 ${r.ci}${r.unify ? '' : `/${r.plan.length}`}: ${C.name}`, text, spot);
}

// 결전 앞당기기: 목표를 이미 채웠으면 마지막 고비를 지금 불러 여덟 턴 만에 판을 끝냄 (남은 턴을 기다리기만 하지 않게). 일찍 부를수록 점수가 많음
export const earlyOk = (s) => { const r = s.rogue; return !!r && byCities(s) && !s.over && r.ci < r.plan.length && s.turn >= 12 && s.turn < r.plan.length * everyOf(s) - 1 && !(r.cur && !r.cur.calm) && cityN(s) >= r.goal; };
export const earlyBonus = (end) => Math.max(0, RUN - end) * 25;
export function callLast(s, grid) {
  if (!earlyOk(s)) return { ok: false, msg: '목표를 달성하고 진행 중인 고비가 없을 때 시작할 수 있습니다.' };
  const r = s.rogue; r.cur = null; r.cm = null; r.ci = r.plan.length - 1; r.end = s.turn + LAST_LEN;
  startCrisis(s, grid, 'last');
  return { ok: true, msg: '' };
}
// 고비를 넘김: 그동안 성을 하나도 안 잃었으면 카드 한 장 더
function endCrisis(s) {
  const r = s.rogue, C = CRISES[r.cur.id], clean = !r.cur.had.some((id) => s.castles[id].owner !== s.playerId);
  r.clear += 1; r.cm = null; r.cur = null;
  if (s.turn > runEnd(s)) return ''; // 판이 끝났으니 카드는 없음
  if (clean) offer(s, fixJosa(`${C.name}을(를) 완벽히 넘김`), 2);
  return clean ? ' 무손실 극복 — 상급 카드 1장 추가 획득!' : '';
}
// 날마다: 고비의 두목(여포·황건 장수·선봉장)이 쓰러지면 바로 알리고, 다 쓰러지면 고비를 그 자리에서 끝냄 (예전엔 여포를 잡고도 아무 말 없이 남은 턴을 다 채워야 했음)
export function rogueDay(s) {
  fieldDay(s);
  const r = s.rogue, cur = r?.cur; if (!cur?.raid?.length || s.over || !s.nations[s.playerId].alive) return;
  const at = new Map(s.units.map((u) => [u.id, u.tile])), gone = cur.raid.filter((x) => !at.has(x.id)); cur.raid = cur.raid.filter((x) => at.has(x.id)); for (const x of cur.raid) x.tile = at.get(x.id);
  if (!gone.length) return;
  const C = CRISES[cur.id], n = cur.raid.length, names = gone.map((x) => x.name).join('·'), early = cur.until - s.turn; for (const x of gone) meetBoss(s, x.name);
  s.fx.push({ type: 'boss', tile: gone[0].tile, text: `${gone.length > 1 ? `${gone.length}무리` : gone[0].name} 격파`, sub: n ? `남은 무리 ${n}곳` : cur.id === 'last' ? '선봉대를 격퇴했습니다' : '고비를 극복했습니다' });
  if (n || cur.id === 'last') { log(s, `🎉 ${names}을(를) 격파했습니다!${n ? ` 남은 부대 ${n}곳.` : ' 이제 본대만 막으면 됩니다.'}`, 'info', [s.playerId]); return; }
  // 두목이 지니던 보물 (여포: 방천화극·적토마)
  const rng = makeRng(`spoil:${s.seed}:${s.turn}`), k = cur.id === 'wave' && r.ci % 2 ? null : (cur.id === 'lubu' ? ['halberd', 'redhare'].find((x) => !s.items?.[x]) : null) || freshItem(s, rng), g = k && giveItem(s, s.playerId, k);
  tell(s, `🎉 ${names} 격파`, `고비 「${C.name}」을(를) ${early > 0 ? `${early}턴 일찍 ` : ''}극복했습니다.${endCrisis(s)}${k ? ` 보물 「${itemName(s, k)}」도 획득했습니다 — ${itemText(k)}${g ? ` (${g.name}이(가) 장착)` : ''}.` : ''}`, { faces: gone.slice(0, 3).map((x) => x.name), item: k || undefined }, 'info');
}

// 날마다 도는 카드: 태평요술(턴 첫날 벼락) · 봉화(포위된 성에 의병) · 청야(우리 땅의 적이 시듦)
export function cardDay(s, grid) {
  const m = s.rogue?.m, pid = s.playerId; if (!m || s.over || s.spectator || !s.nations[pid].alive) return;
  if (m.storm && s.day === 1) {
    const my = mine(s), d = (c) => Math.min(...my.map((x) => grid.dist(x.tile, c.tile)));
    const l = s.castles.filter((c) => c.owner !== null && c.owner !== pid && enemy(s, pid, c.owner)).map((c) => [d(c), c]).filter(([k]) => k <= 12 * (grid.k || 1)).sort((a, b) => a[0] - b[0]).slice(0, m.storm);
    let sum = 0; for (const [, c] of l) { const v = Math.round(c.troops * 0.12); c.troops -= v; c.dur = Math.max(0, c.dur - c.maxDur * 0.3); sum += v; s.fx.push({ type: 'bolt', tile: c.tile, text: '벼락!', nation: pid }); if (v >= 30) s.fx.push({ type: 'hit', tile: c.tile, amt: v }); }
    if (l.length) log(s, `⚡ 태평요술: ${l.map(([, c]) => c.name).join('·')}에 벼락이 떨어져 병사 ${fmtTroops(sum)}을 잃고 성벽이 파손되었습니다.`, 'battle', [pid]);
  }
  if (m.beacon) for (const c of mine(s)) if (s.units.some((u) => !u.dead && u.order?.kind === 'castle' && u.order.id === c.id && enemy(s, u.nation, pid) && grid.dist(u.tile, c.tile) <= 1)) c.troops += m.beacon;
  if (m.scorch) for (const u of s.units) if (!u.dead && s.owner[u.tile] === pid && enemy(s, u.nation, pid)) { u.troops = Math.max(100, Math.round(u.troops * (1 - m.scorch))); u.morale = Math.max(0, u.morale - 1); }
}

export function rogueTurn(s, grid) {
  const r = s.rogue;
  if (!r || s.over) return;
  const pid = s.playerId, me = s.nations[pid];
  if (!me.alive) return;
  refresh(s);
  // 고비의 턴이 다 참
  if (r.cur && s.turn >= r.cur.until) { const C = CRISES[r.cur.id]; log(s, `✅ 고비 「${C.name}」을(를) 극복했습니다.${endCrisis(s)}`, 'info', [pid]); }
  if (r.ci < r.plan.length && s.turn === (r.ci + 1) * everyOf(s)) {
    if (s.final) r.ci += 1; // 천하 결전 중에는 고비가 겹치지 않음
    else if (r.skip?.includes(r.ci)) { const C = CRISES[r.plan[r.ci]]; r.ci += 1; r.clear += 1; tell(s, `🗓️ 고비 「${C.name}」을(를) 피해 감`, '치첸이트사의 달력 덕분에 고비를 피해 갔습니다.', { site: 'chichen' }, 'info'); }
    else startCrisis(s, grid, r.plan[r.ci]);
  }
  // 연합·총공격 중인 나라는 계속 우리를 노림 (정전을 맺으면 빠짐)
  for (const id of r.cur?.foes || []) { const n = s.nations[id]; if (n.alive && !pactOf(s, id, pid)) { n.strat = 'coalition'; n.focus = pid; } }
  if (s.turn > 1 && (s.turn - 1) % CARD_EVERY === 0 && s.turn < runEnd(s)) offer(s, `${s.turn}턴 천명`);
  foeTurn(s);
  if (r.unify) { uniTurn(s); return; }
  if (fieldTurn(s, grid)) return; // 옥새 쟁탈·패왕 타도·배수진은 저마다의 셈으로 끝남
  // 목표를 채운 때와 마지막 석 턴·한 턴 전에 알림
  const n = cityN(s), end = runEnd(s), left = end - s.turn + 1, need = r.goal - n;
  if (need <= 0 && !r.hit && left > 0) { r.hit = s.turn; tell(s, `🎯 목표 ${r.goal}곳 달성`, left > 1 ? `성 ${n}곳 확보. ${end}턴 종료까지 ${r.goal}곳만 지키면 승리합니다 (${left}턴 남음).${earlyOk(s) ? ' 위쪽 ⏳를 누르면 마지막 결전을 앞당길 수 있습니다.' : ''}` : '이번 턴 종료까지 지키면 승리합니다!', {}, 'info'); }
  else if (need > 0 && r.hit && !r.fell) { r.fell = s.turn; tell(s, '🎯 목표 미달', `성이 ${n}곳으로 줄어 목표까지 ${need}곳 부족합니다. ${left}턴 안에 탈환하세요.`); }
  else if (left === 3 || left === 1) tell(s, left === 3 ? '⏳ 3턴 남음' : '⌛ 마지막 턴', need <= 0 ? `현재 성 ${n}곳 — 목표 ${r.goal}곳 달성. ${left === 1 ? '이번 턴만 지키면 승리합니다!' : '지키기만 하면 승리합니다.'}` : `현재 성 ${n}곳 — ${need}곳 부족합니다. ${left === 1 ? '이번 턴 안에 점령해야 승리합니다.' : '가깝고 수비가 약한 성을 공격하세요.'}`, {}, need <= 0 ? 'info' : 'bad');
  if (need <= 0) r.fell = 0;
  if (s.turn > end) { const win = cityN(s) >= r.goal; s.over = { winner: win ? pid : null, held: !win, final: true }; }
}
// 천하통일 판의 턴: 결전이 오는 길을 알리고, 정한 턴까지 통일하지 못하면 끝 (통일은 hex14final.js가 셈)
function uniTurn(s) {
  const r = s.rogue, n = cityN(s), left = r.end - s.turn + 1;
  if (left <= 0) { s.over = { winner: null, held: true, final: true }; return; }
  const all = s.castles.filter((c) => c.kind !== 'pass').length, big = s.nations.filter((x) => x.alive && x.id !== s.playerId).map((x) => [cityN(s, x.id), x]).sort((a, b) => b[0] - a[0])[0];
  if (big && big[0] >= all * 0.6 && !r.warn) { r.warn = s.turn; tell(s, '⚠️ 패권 경고', `${big[1].name}이(가) 성 ${big[0]}곳을 차지했습니다. ${Math.ceil(all * 0.8)}곳을 점령하면 그 세력의 천하통일로 패배합니다. 이웃과 동맹해 저지하세요.`); }
  if (n >= r.goal && !r.hit && !s.final) { r.hit = s.turn; tell(s, `🎯 성 ${r.goal}곳`, `성 ${n}곳 확보. 병력도 나머지 세력 합계의 ${Math.round(uniNeed(s) * 100)}%를 넘으면 천하 결전이 시작됩니다. 맹주의 도읍을 함락하면 천하통일입니다.`, {}, 'info'); }
  if (left === 24 || left === 10 || left === 3 || left === 1) tell(s, left === 1 ? '⌛ 마지막 턴' : `⏳ ${left}턴 남음`, s.final ? `${left > 1 ? `${left}턴` : '이번 턴'} 안에 ${s.castles[s.final.cap].name}을(를) 함락해야 천하통일입니다.` : n < r.goal ? `성 ${r.goal}곳을 확보하면 천하 결전이 시작됩니다 (현재 ${n}곳).` : '병력을 더 모으면 천하 결전이 시작됩니다.', {}, 'bad');
}

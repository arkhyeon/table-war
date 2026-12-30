// 업적·명성·나라별 최고 기록: 판이 끝나면 한 번 계산해 이 기기에 기록 (판을 넘어 이어지는 것)
import { CARDS, ORIGINS, LEVELS, runEnd, earlyBonus, cityN, uniLv } from './hex14rogue.js';
import { WORLD_DIFF } from './worldStart.js';
import { vassalsOf } from './hex14vassal.js';
import { leaveBand } from './hex14band.js';
import { loadBand, saveBand } from '../storage.js';
import { earnings } from './jade.js';
import { FIELDS, FIELD_IDS, fieldOf, byCities } from './hex14field.js';

const won = (s) => s.over?.winner === s.playerId, dared = (s) => !!s.rogue && !s.rogue.world; // dared: 난세 도전 (세계 정복 말고)
export const ACHIEVEMENTS = [
  { id: 'first', icon: '🏆', name: '천하통일', desc: '통일 모드에서 처음으로 승리', ok: (s) => won(s) && !s.rogue },
  { id: 'fast', icon: '⚡', name: '질풍노도', desc: '통일 모드에서 150순 안에 승리', ok: (s) => won(s) && !s.rogue && s.turn <= 150 },
  { id: 'island', icon: '🏝️', name: '바다 건너 천하', desc: '섬에서 시작해 승리', ok: (s) => won(s) && !!s.start?.startIsland },
  { id: 'underdog', icon: '🐜', name: '약자의 반란', desc: '시작 국력 하위 3위 안의 나라로 통일', ok: (s) => won(s) && !s.rogue && s.start && s.start.startCount > 3 && s.start.startRank >= s.start.startCount - 3 },
  { id: 'phoenix', icon: '🔥', name: '불사조', desc: '10순 뒤 성이 2곳 이하로 몰렸다가 승리', ok: (s) => won(s) && (s.tally?.low ?? 9) <= 2 },
  { id: 'hard', icon: '💀', name: '난세의 영웅', desc: '어려움 난이도에서 통일', ok: (s) => won(s) && s.opts?.difficulty === 'hard' },
  { id: 'duelist', icon: '⚔️', name: '만인지적', desc: '한 판에서 일기토 10승', ok: (s) => (s.tally?.duel || 0) >= 10 },
  { id: 'emperor', icon: '👑', name: '황제', desc: '속국 3곳 이상을 거느린 채 승리', ok: (s) => won(s) && vassalsOf(s, s.playerId).length >= 3 },
  { id: 'veteran', icon: '🎖️', name: '백전노장', desc: '한 판에서 성 50곳 함락', ok: (s) => (s.tally?.cap || 0) >= 50 },
  { id: 'final', icon: '⚔️', name: '천하 결전', desc: '남은 나라가 모두 뭉친 결전에서 맹주의 도읍을 빼앗아 승리', ok: (s) => won(s) && !!s.finalWon },
  { id: 'boss', icon: '🤝', name: '토벌 연합의 맹주', desc: '이웃들을 이끌고 천하에서 가장 센 나라를 무너뜨려 승리', ok: (s) => won(s) && !!s.over?.boss && !s.over.even },
  { id: 'early', icon: '⏳', name: '단숨에', desc: '난세 도전에서 마지막 결전을 앞당겨 승리', ok: (s) => won(s) && !!s.rogue?.end && !s.rogue.unify },
  { id: 'nofog', icon: '🌫️', name: '안개 속 승리', desc: '지도 전체 공개를 끄고 승리', ok: (s) => won(s) && s.opts?.revealMap === false },
  { id: 'rogue1', icon: '🎲', name: '난세를 넘다', desc: '난세 도전에서 처음으로 승리', ok: (s) => won(s) && dared(s) },
  { id: 'rogue3', icon: '🌪️', name: '난세의 주인', desc: '난세 3단계에서 승리', ok: (s) => won(s) && dared(s) && s.rogue.lv >= 3 },
  { id: 'rogue5', icon: '☄️', name: '하늘이 내린 자', desc: '난세 5단계에서 천하통일', ok: (s) => won(s) && dared(s) && s.rogue.lv >= 5 },
  { id: 'rogue10', icon: '🌠', name: '천하제일인', desc: '난세 10단계에서 천하통일', ok: (s) => won(s) && dared(s) && s.rogue.lv >= 10 },
  { id: 'double', icon: '🏰', name: '파죽지세', desc: '난세 도전에서 목표의 1.5배 넘게 성을 갖고 승리', ok: (s) => won(s) && !!s.rogue && byCities(s) && cityN(s) >= s.rogue.goal * 1.5 },
  ...[['seal', '옥새의 주인'], ['giant', '용을 베다'], ['keep', '철옹성'], ['three', '솥의 세 발']].map(([f, name]) => ({ id: 'f_' + f, icon: FIELDS[f].icon, name, desc: `난세 도전 「${FIELDS[f].name}」에서 승리`, ok: (s) => won(s) && fieldOf(s) === f })),
  { id: 'fields', icon: '🏅', name: '싸움터의 주인', desc: '난세 한 단계의 싸움터 다섯 곳을 모두 이김', ok: (s, m) => won(s) && !!fieldOf(s) && beaten(m, s.rogue.lv, fieldOf(s)).length === FIELD_IDS.length },
  { id: 'world1', icon: '🌍', name: '세계의 주인', desc: '세계 정복에서 처음으로 승리', ok: (s) => won(s) && !!s.rogue?.world },
  { id: 'worldfast', icon: '🐎', name: '바람처럼 온 세계를', desc: '세계 정복에서 90순 안에 승리', ok: (s) => won(s) && !!s.rogue?.world && s.turn <= 90 },
  { id: 'worldhard', icon: '🌋', name: '불구덩이에서', desc: '「아주 어려움」이 붙은 성에서 시작해 세계 정복에 승리', ok: (s) => won(s) && !!s.rogue?.world && s.start?.seat === 3 },
];

const KEY = 'tablewar-achieve', META = 'tablewar-meta';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 환경 */ } };
export const loadAchievements = () => read(KEY);
// fame 쌓인 명성 · top 이긴 가장 높은 난세 단계 · fields 단계마다 이긴 싸움터 · runs/wins 판 수 · best 최고 기록 · done 이미 셈한 판
export const loadMeta = () => {
  const m = { fame: 0, top: 0, runs: 0, wins: 0, best: {}, done: [], ...read(META) };
  if (!m.fields) { m.fields = {}; for (let l = 1; l <= m.top; l++) if (!uniLv(l)) m.fields[l] = ['land']; } // 싸움터가 생기기 전에 이긴 단계는 군웅할거를 이긴 것
  return m;
};
// 싸움터: 그 단계에서 이긴 곳들 · 다음에 권할 곳 (지난 판 다음 차례의 아직 못 이긴 곳 — 가만히 두어도 판마다 다른 싸움터가 되게)
export const beaten = (m, lv, plus) => FIELD_IDS.filter((f) => f === plus || m.fields?.[lv]?.includes(f));
export function nextField(m, lv, last) {
  const done = beaten(m, lv), k = FIELD_IDS.indexOf(last), L = FIELD_IDS.map((_, i) => FIELD_IDS[(k + 1 + i) % FIELD_IDS.length]);
  return L.find((f) => !done.includes(f)) || L[0];
}
export const cardPool = (fame) => Object.keys(CARDS).filter((k) => (CARDS[k].fame || 0) <= fame);
export const originPool = (fame) => Object.keys(ORIGINS).filter((k) => ORIGINS[k].fame <= fame);
export const maxLevel = (m) => Math.min(LEVELS, m.top + 1);
export const UNLOCKS = [...Object.values(CARDS).filter((c) => c.fame).map((c) => ({ ...c, kind: '카드' })), ...Object.values(ORIGINS).filter((c) => c.fame).map((c) => ({ ...c, kind: '출신' }))].sort((a, b) => a.fame - b.fame);

export function scoreOf(s) {
  const n = cityN(s), w = won(s), rows = [], T = Math.max(1, s.turn - 1); // T: 둔 순 (끝난 뒤에 순이 하나 넘어가 있음)
  const add = (k, v) => { if (v) rows.push([k, Math.round(v)]); };
  if (s.rogue?.world) {
    add(`성 ${n}곳`, n * 15);
    add(`고비 ${s.rogue.clear}번 넘김`, s.rogue.clear * 60);
    if (!w) { add(`${s.turn - 1}순 버팀`, Math.min(150, s.turn - 1) * 8); add(`함락 ${s.tally?.cap || 0}번`, Math.min(60, s.tally?.cap || 0) * 12); } // 져도 겪은 만큼은 남음
    add('세계 통일', w ? 1500 : 0);
    add(`${T}순 만에`, w ? Math.max(0, 160 - s.turn) * 20 : 0);
  } else if (s.rogue) {
    add(`성 ${n}곳`, n * 60);
    add(`고비 ${s.rogue.clear}번 넘김`, s.rogue.clear * 150);
    add(`${Math.min(runEnd(s), s.turn - 1)}순 버팀`, Math.min(runEnd(s), s.turn - 1) * 5);
    if (s.rogue.unify) { add('천하통일', w ? 1500 : 0); add(`${T}순 만에`, w ? Math.max(0, runEnd(s) - s.turn) * 15 : 0); }
    else add('목표 달성', w ? 800 : 0);
    if (!s.rogue.unify && !byCities(s)) add(`${T}순 만에`, w && s.turn <= runEnd(s) ? Math.min(20, runEnd(s) + 1 - s.turn) * 25 : 0); // 옥새·패왕은 일찍 끝낼수록
    add('결전 앞당김', w && s.rogue.end ? earlyBonus(s.rogue.end) : 0);
    add(`목표 +${n - s.rogue.goal}곳`, w && byCities(s) ? (n - s.rogue.goal) * 40 : 0);
  } else {
    const all = s.castles.filter((c) => c.kind !== 'pass').length;
    add(`성 ${n}/${all}곳`, (n / all) * 1500);
    add(`함락 ${s.tally?.cap || 0}번`, Math.min(500, (s.tally?.cap || 0) * 5));
    add(`일기토 ${s.tally?.duel || 0}승`, (s.tally?.duel || 0) * 20);
    add('천하통일', w && !s.over.boss ? 1500 : 0);
    add('천하 제패', w && s.over.boss ? 1200 : 0);
    add('결전 승리', w && s.finalWon ? 500 : 0);
    add(s.over?.even ? '맞수 격파' : '토벌 성공', w && s.over.boss ? 300 : 0);
    add(`${T}순 만에`, w ? Math.max(0, 400 - s.turn) * 4 : 0);
  }
  const mult = s.rogue ? 1 + 0.25 * (s.rogue.lv - 1) : { easy: 0.8, hard: 1.3 }[s.opts?.difficulty] || 1;
  const score = Math.round(rows.reduce((a, r) => a + r[1], 0) * mult);
  const raw = s.rogue?.world ? (score / mult) * 0.72 : score; // 세계 정복은 판이 길어 점수도 큼: 100순 안에 이기면 S, 125순이면 A, 이기면 B
  const grade = raw >= 3400 ? 'S' : raw >= (s.rogue?.world ? 3100 : 2500) ? 'A' : raw >= 1700 ? 'B' : raw >= 900 ? 'C' : 'D';
  return { rows, mult, score, grade };
}

// 판이 끝났을 때 한 번: 점수·업적·명성을 셈하고 저장
export function settle(s, today = false) { // today: 오늘 처음 끝낸 판인가 (옥을 조금 더)
  const sc = scoreOf(s), me = s.nations[s.playerId], w = won(s), meta = loadMeta(), ach = loadAchievements();
  const id = s.rogue?.id || `${s.scenarioId}:${s.seed}:${s.playerId}:${s.turn}`, again = meta.done.includes(id);
  const news = ACHIEVEMENTS.filter((a) => !ach[a.id] && a.ok(s, meta));
  for (const a of news) ach[a.id] = { nation: me.name, turn: s.turn };
  if (news.length) save(KEY, ach);
  const f0 = meta.fame, gain = again ? 0 : s.rogue ? Math.max(1, Math.round(sc.score / 100)) : w && !s.famed ? 40 : 0;
  const bk = s.rogue?.world ? `세계 정복 ${WORLD_DIFF[s.opts?.difficulty]?.name || ''}` : s.rogue ? `난세 ${s.rogue.lv}단계${fieldOf(s) && fieldOf(s) !== 'land' ? ` ${FIELDS[fieldOf(s)].name}` : ''}` : `${s.scenarioId}:${me.name}`, old = meta.best[bk];
  const better = !again && (!old || sc.score > old.score), record = better && sc.score > 0 && (!!old || w || !!s.rogue); // 처음 해 보고 진 판에 「최고 기록!」이라고 하지 않음
  const opened = w && dared(s) && s.rogue.lv > meta.top, fd = w && dared(s) ? fieldOf(s) : null, had = fd ? beaten(meta, s.rogue.lv) : []; // opened: 이 판으로 다음 단계가 열림 · fd: 이긴 싸움터
  const jade = again || s.spectator || s.tutGame ? [] : earnings(s, { w, first: opened, medals: news.length, today, field: fd && !had.includes(fd) ? FIELDS[fd].name : null, all: !!fd && !had.includes(fd) && had.length === FIELD_IDS.length - 1 });
  if (!again) {
    meta.fame += gain; meta.runs += 1; meta.wins += w ? 1 : 0;
    if (dared(s) && w) meta.top = Math.max(meta.top, s.rogue.lv);
    if (fd) meta.fields[s.rogue.lv] = beaten(meta, s.rogue.lv, fd);
    if (better) meta.best[bk] = { score: sc.score, grade: sc.grade, turn: s.turn, nation: me.name, win: w };
    meta.done = [...meta.done, id].slice(-60);
    save(META, meta);
  }
  // 내 장수단: 마저 적고 상자를 꾸림 (판마다 한 번)
  let band = null; if (!again && s.band && !s.spectator) { const b = loadBand(); if (b?.men?.length) { band = leaveBand(s, b, w ? 'win' : s.over.held ? 'held' : 'lost'); saveBand(b); } }
  const heroes = Object.values(s.generals).filter((g) => (g.nation === s.playerId || g.exOf === s.playerId) && g.merit > (g.meritAt || 0)).sort((a, b) => b.merit - (b.meritAt || 0) - a.merit + (a.meritAt || 0)).slice(0, 3).map((g) => g.id);
  return { ...sc, win: w, fame: [f0, f0 + gain], unlocks: UNLOCKS.filter((u) => u.fame > f0 && u.fame <= f0 + gain).map((u) => [u.icon, u.name, u.kind, u.desc]), news: news.map((a) => a.id), record, best: old?.score || 0, heroes, band, jade, opened: opened && !again, fields: fd ? beaten(meta, s.rogue.lv).length : 0 };
}

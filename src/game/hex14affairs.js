// ───────── 사건: 몇 순마다 찾아오는 고를 거리 ─────────
// 고르는 대로 얻는 것과 잃는 것이 다름. 플레이어 나라에만 오고, 답하지 않으면 다음 순에 마지막 보기로 넘어감
//   s.affair = { id, turn, x } — 지금 온 사건(x: 어느 성·장수·나라인지와 값의 크기 W)
//   s.boons  = [{ k, v, till, name }] — 몇 순 동안 가는 효과. 합은 s.bm에 두고 rm()이 읽음
//   s.debts  = [{ turn, gold, name }] — 나중에 들어오거나 나갈 돈
import { log } from './hex14.js';
import { pactOf, pactFull, makePact, bordering, relOf, addRel, isRuler } from './hex14gov.js';
import { monthOf, shaky, held, breakAway } from './hex14extra.js';
import { makeRng } from './rng.js';
import { fmtTroops, fmtGold } from './format.js';
import { ITEMS, freshItem, giveItem, itemName, itemText } from './hex14items.js';
import { nextCrisis } from './hex14rogue.js';
import { hire } from './hex14hire.js';
import { bossStart, BOSS_REST } from './hex14boss.js';
import { shut } from './hex14final.js';
import { fieldShut } from './hex14field.js';
import { fixJosa } from './josa.js';

const mine = (s) => s.castles.filter((c) => c.owner === s.playerId && c.kind !== 'pass' && !c.founding);
const any = (rng, L) => (L.length ? L[Math.floor(rng() * L.length)] : null);
const pick = (rng, L, n) => { const q = L.slice(), o = []; while (q.length && o.length < n) o.push(q.splice(Math.floor(rng() * q.length), 1)[0]); return o; };
const k1 = (v) => Math.max(500, Math.round(v / 500) * 500), h1 = (v) => Math.max(100, Math.round(v / 100) * 100);
const men = (x, k) => h1((x.W * k) / 10); // 병사 1명 = 금 10
const me = (s) => s.nations[s.playerId];
const gens = (s, f = () => true) => Object.values(s.generals).filter((g) => g.nation === s.playerId && g.status === 'active' && !g.boss && f(g));
const near = (s, grid) => s.nations.filter((n) => n.alive && !n.horde && !n.outlaw && n.id !== s.playerId && s.castles.some((c) => c.owner === n.id) && !shut(s, s.playerId, n.id) && bordering(s, grid, s.playerId, n.id));
const names = (s, ids) => ids.map((i) => s.castles[i].name).join('·');
const grow = (c, farm, trade = 0) => { c.farm = Math.max(0, Math.min(c.devMax, c.farm + farm)); c.trade = Math.max(0, Math.min(c.devMax, c.trade + trade)); };
const cheer = (s, v) => { for (const u of s.units) if (u.nation === s.playerId) u.morale = Math.max(5, Math.min(100, u.morale + v)); };
const nice = (s, grid, v) => { for (const n of near(s, grid)) addRel(s, s.playerId, n.id, v); };
export function boon(s, k, v, turns, name) { (s.boons ||= []).push({ k, v, till: s.turn + turns, name }); sum(s); }
const sum = (s) => { s.bm = {}; for (const b of s.boons || []) s.bm[b.k] = (s.bm[b.k] || 0) + b.v; };
export const BOON = { atk: (v) => `주는 피해 +${Math.round(v * 100)}%`, def: (v) => `부대 방어 +${Math.round(v * 100)}%`, speed: (v) => `이동 속도 +${Math.round(v * 100)}%`, gold: (v) => `금 수입 +${Math.round(v * 100)}%`, heal: (v) => `싸워 잃은 병사의 ${Math.round(v * 100)}%가 돌아옴`, tac: (v) => `전법이 ${(1 + v).toFixed(1)}배 자주 나옴`, morale: (v) => `출진 사기 +${v}`, calm: () => '어느 성도 흔들리지 않음' };

const seat = (s) => s.castles.find((c) => c.owner === s.playerId && c.capital) || mine(s)[0];
const guard = (s, x) => (seat(s).id === x.c ? 0 : h1(Math.min(8000, seat(s).troops * 0.4)));
const king = (s, n) => Object.values(s.generals).filter((g) => g.nation === n && g.status === 'active').sort((a, b) => (b.ruler ? 1 : 0) - (a.ruler ? 1 : 0))[0]?.id;
// who: 창에 얼굴을 보일 장수들. 보기: { t 이름, cost(x) → {gold, food}, gain(s,x) → 얻는 것, luck 결과를 창으로 보여 줌, run(s,x,rng,grid) → 결과 글 }
export const AFFAIRS = {
  refugee: { icon: '🏘️', name: '유민',
    when: (s, rng) => ({ c: any(rng, mine(s)).id }),
    text: (s, x) => `싸움을 피해 온 백성 수천이 ${s.castles[x.c].name} 성문 앞에 모였습니다. 굶주린 아이들이 울고 있습니다.`,
    opts: [
      { t: '땅을 나눠 준다', cost: (x) => ({ food: x.W * 1.5 }), gain: (s, x) => `${s.castles[x.c].name} 농업 +70, 인구 +8`, run: (s, x) => { const c = s.castles[x.c]; grow(c, 70); c.pop += 8; return `${c.name}에 새 마을이 섰습니다.`; } },
      { t: '장정을 병사로 뽑는다', cost: (x) => ({ food: x.W * 0.5 }), gain: (s, x) => `${s.castles[x.c].name} 병사 +${fmtTroops(men(x, 2))}`, run: (s, x) => { s.castles[x.c].troops += men(x, 2); return `병사 ${fmtTroops(men(x, 2))}이 늘었습니다.`; } },
      { t: '돌려보낸다' },
    ] },
  trader: { icon: '💰', name: '서역 상인',
    when: (s, rng) => { const k = freshItem(s, rng); return k && { k }; },
    text: (s, x) => `먼 길을 온 상인이 짐을 풀었습니다. 「${itemName(s, x.k)}」도 있습니다. ${ITEMS[x.k].note}.`,
    opts: [
      { t: (s, x) => `「${itemName(s, x.k)}」을(를) 산다`, cost: (x) => ({ gold: x.W * 3.5 }), gain: (s, x) => itemText(x.k), run: (s, x) => { const g = s.items?.[x.k] ? null : giveItem(s, s.playerId, x.k); return g ? `${g.name}이(가) 지니기로 했습니다.` : '창고에 넣어 두었습니다.'; } },
      { t: '병량을 산다', cost: (x) => ({ gold: x.W }), gain: (s, x) => `병량 +${fmtTroops(x.W * 3)} (시장의 두 배)`, run: (s, x) => { me(s).food += x.W * 3; return `병량 ${fmtTroops(x.W * 3)}을 실어 왔습니다.`; } },
      { t: '구경만 한다' },
    ] },
  drought: { icon: '☀️', name: '가뭄',
    when: (s, rng, grid, x) => monthOf(s) >= 3 && monthOf(s) <= 7 && { cs: pick(rng, mine(s), x.few).map((c) => c.id) },
    text: (s, x) => `석 달째 비가 오지 않아 ${names(s, x.cs)}의 논이 갈라집니다.`,
    opts: [
      { t: '우물을 판다', cost: (x) => ({ gold: x.W }), gain: (s, x) => `${names(s, x.cs)} 농업 +30`, run: (s, x) => { for (const i of x.cs) grow(s.castles[i], 30); return '마을마다 우물이 생겨 오히려 논이 늘었습니다.'; } },
      { t: '창고를 연다', cost: (x) => ({ food: x.W * 1.2 }), gain: (s, x) => `의병 +${fmtTroops(men(x, 1.5))}`, run: (s, x) => { s.castles[x.cs[0]].troops += men(x, 1.5); return `고마워한 백성들이 의병 ${fmtTroops(men(x, 1.5))}을 모아 왔습니다.`; } },
      { t: '비를 기다린다', gain: (s, x) => `${names(s, x.cs)} 농업 −40`, bad: true, run: (s, x) => { for (const i of x.cs) grow(s.castles[i], -40); return '비는 끝내 오지 않았습니다.'; } },
    ] },
  scholar: { icon: '📚', name: '이름난 선비',
    when: (s, rng) => { const g = gens(s, (q) => q.intel < 82 && !isRuler(q)).sort((a, b) => b.war + b.lead - a.war - a.lead)[0]; return g && { c: any(rng, mine(s)).id, g: g.id }; },
    text: (s, x) => `천하를 두루 다닌 선비가 ${s.castles[x.c].name}의 주막에 묵고 있습니다. 모셔 가려는 나라가 여럿이라 합니다.`,
    opts: [
      { t: '예를 갖춰 모신다', cost: (x) => ({ gold: x.W * 1.5 }), gain: () => '지력·정치가 뛰어난 문관이 옴', luck: true, run: (s, x, rng) => { const g = hire(s, s.playerId, s.castles[x.c], rng, { mil: false, lo: 82, span: 14, free: 0.4 }); return `${g.name}이(가) 우리를 돕기로 했습니다. 지력 ${g.intel}, 정치 ${g.pol}.`; } },
      { t: (s, x) => `${s.generals[x.g].name}을(를) 보내 배우게 한다`, cost: (x) => ({ gold: x.W * 0.4 }), gain: (s, x) => `${s.generals[x.g].name} 지력 +10, 통솔 +3`, run: (s, x) => { const g = s.generals[x.g]; g.intel = Math.min(100, g.intel + 10); g.lead = Math.min(100, g.lead + 3); return `${g.name}이(가) 밤새 병서를 배웠습니다.`; } },
      { t: '지나가게 둔다' },
    ] },
  robber: { icon: '🏴', name: '산적의 항복',
    when: (s, rng, grid) => near(s, grid).length && { c: any(rng, mine(s)).id },
    text: (s, x) => `${s.castles[x.c].name} 뒷산의 산적 두목이 부하들을 이끌고 와 무릎을 꿇었습니다. 이웃 나라들도 이들에게 시달려 왔습니다.`,
    opts: [
      { t: '받아들인다', gain: (s, x) => `무장 한 명, 병사 +${fmtTroops(men(x, 2))} · 이웃 나라 우호 −10`, luck: true, run: (s, x, rng, grid) => { const c = s.castles[x.c], g = hire(s, s.playerId, c, rng, { mil: true, lo: 76, span: 16, free: 0 }); c.troops += men(x, 2); nice(s, grid, -10); return `두목 ${g.name}이(가) 병사 ${fmtTroops(men(x, 2))}과 함께 우리 편이 되었습니다. 무력 ${g.war}, 통솔 ${g.lead}.`; } },
      { t: '목을 베어 내건다', gain: (s, x) => `이웃 나라 우호 +14 · 산채의 금 +${fmtGold(x.W)}`, run: (s, x, rng, grid) => { me(s).gold += x.W; nice(s, grid, 14); return `산채에서 금 ${fmtGold(x.W)}을 거두었고 이웃 나라들이 고마워합니다.`; } },
    ] },
  smith: { icon: '🔨', name: '이름난 대장장이',
    when: () => ({}),
    text: () => '대대로 명검을 벼려 온 대장장이가 솜씨를 보이고 싶다고 합니다.',
    opts: [
      { t: '창칼을 벼린다', cost: (x) => ({ gold: x.W * 1.3 }), gain: () => '8순 동안 주는 피해 +12%', run: (s) => { boon(s, 'atk', 0.12, 8, '벼린 창칼'); return '병사들의 창끝이 새파랗게 빛납니다.'; } },
      { t: '갑옷을 맞춘다', cost: (x) => ({ gold: x.W * 1.3 }), gain: () => '8순 동안 부대 방어 +12%', run: (s) => { boon(s, 'def', 0.12, 8, '새 갑옷'); return '두꺼운 갑옷이 부대마다 돌아갔습니다.'; } },
      { t: '다음에 부른다' },
    ] },
  seer: { icon: '🧙', name: '떠돌이 도사',
    when: () => ({}),
    text: () => '머리가 하얀 도사가 우리 군기를 한참 올려다보더니, 앞날을 봐 주겠다고 합니다.',
    opts: [
      { t: '점괘를 뽑는다', cost: (x) => ({ gold: x.W * 0.6 }), gain: () => '대길·길·흉 가운데 하나', luck: true, run: (s, x, rng) => { const r = rng(); if (r < 0.4) { const v = k1(x.W * 2.5); me(s).gold += v; return `대길! 도사가 짚은 곳을 파니 금 ${fmtGold(v)}이 든 항아리가 나왔습니다.`; } if (r < 0.7) { cheer(s, 20); boon(s, 'speed', 0.12, 6, '길한 점괘'); return '길! 하늘이 길을 연다는 말에 군사들이 들떴습니다. 부대 사기 +20, 6순 동안 이동 속도 +12%.'; } return '흉! 도사는 고개를 젓고 복채만 챙겨 떠났습니다.'; } },
      { t: '하늘에 제사를 올린다', cost: (x) => ({ gold: x.W * 1.2 }), gain: () => '8순 동안 전법이 1.4배 자주 나옴', run: (s) => { boon(s, 'tac', 0.4, 8, '하늘의 도움'); return '향이 곧게 올라갔습니다. 장수들의 눈빛이 달라졌습니다.'; } },
      { t: '내보낸다' },
    ] },
  feast: { icon: '🎉', name: '풍년 잔치',
    when: (s) => (monthOf(s) >= 7 || monthOf(s) <= 1) && {},
    text: () => '곳간이 찬 고을마다 잔치를 열자고 아룁니다.',
    opts: [
      { t: '크게 연다', cost: (x) => ({ gold: x.W * 1.2 }), gain: () => '부대 사기 +25 · 8순 동안 금 수입 +15%', run: (s) => { cheer(s, 25); boon(s, 'gold', 0.15, 8, '잔치 덕'); return '사흘 밤낮 북소리가 울리고 장터가 붐볐습니다.'; } },
      { t: '조촐하게 연다', cost: (x) => ({ gold: x.W * 0.4 }), gain: () => '부대 사기 +15', run: (s) => { cheer(s, 15); return '술 한 잔씩에 병사들이 웃었습니다.'; } },
      { t: '다음으로 미룬다' },
    ] },
  horses: { icon: '🐴', name: '북방 말 장수',
    when: (s) => ({ k: ['redhare', 'dilu'].find((q) => !s.items?.[q]) || null }),
    text: (s, x) => `북쪽 초원의 말 장수가 말 떼를 몰고 왔습니다.${x.k ? ` 그 가운데 「${itemName(s, x.k)}」이(가) 있습니다.` : ''}`,
    opts: [
      { t: '군마를 산다', cost: (x) => ({ gold: x.W * 1.2 }), gain: () => '8순 동안 이동 속도 +18%', run: (s) => { boon(s, 'speed', 0.18, 8, '북방 군마'); return '기병들이 새 말에 올랐습니다.'; } },
      { t: (s, x) => (x.k ? `「${itemName(s, x.k)}」을(를) 산다` : '씨말을 들인다'), cost: (x) => ({ gold: x.W * (x.k ? 3 : 1.5) }), gain: (s, x) => (x.k ? itemText(x.k) : '가장 용맹한 장수가 「기마」를 익힘'), run: (s, x) => { if (x.k && !s.items?.[x.k]) { const g = giveItem(s, s.playerId, x.k); return g ? `${g.name}이(가) 고삐를 잡았습니다.` : '마구간에 매어 두었습니다.'; } const g = gens(s, (q) => (q.traits || []).length < 3 && !(q.traits || []).some((t) => t[0] === '기마')).sort((a, b) => b.war - a.war)[0]; if (g) (g.traits ||= []).push(['기마', 2]); return g ? `${g.name}이(가) 말 위에서 싸우는 법을 익혔습니다.` : '마구간이 가득 찼습니다.'; } },
      { t: '그냥 보낸다' },
    ] },
  plea: { icon: '🕊️', name: '이웃의 부탁', who: (s, x) => [king(s, x.n)],
    when: (s, rng, grid) => { const n = any(rng, near(s, grid).filter((q) => !pactOf(s, s.playerId, q.id) && !(s.league?.members || []).includes(q.id) && !(s.rogue?.cur?.foes || []).includes(q.id))); return n && !(s.noPact > s.turn) && { n: n.id, p: !pactFull(s) && !fieldShut(s, s.playerId, n.id) }; },
    text: (s, x) => `흉년이 든 ${s.nations[x.n].name}에서 사신을 보내 병량을 꾸어 달라고 합니다.`,
    opts: [
      { t: '꾸어 준다', cost: (x) => ({ food: x.W * 1.5 }), gain: (s, x) => (x.p ? '반년 동안 정전 · 우호 +25' : '우호 +40'), run: (s, x) => { addRel(s, s.playerId, x.n, x.p ? 15 : 40); if (x.p && !pactOf(s, s.playerId, x.n)) makePact(s, s.playerId, x.n, 'truce'); return `${s.nations[x.n].name}의 사신이 세 번 절하고 돌아갔습니다.`; } },
      { t: '비싸게 판다', cost: (x) => ({ food: x.W * 1.5 }), gain: (s, x) => `금 +${fmtGold(k1(x.W * 1.6))} · 우호 −6`, run: (s, x) => { const v = k1(x.W * 1.6); me(s).gold += v; addRel(s, s.playerId, x.n, -6); return `금 ${fmtGold(v)}을 받았습니다.`; } },
      { t: '거절한다', gain: () => '우호 −8', bad: true, run: (s, x) => { addRel(s, s.playerId, x.n, -8); return '사신이 빈손으로 돌아갔습니다.'; } },
    ] },
  wedding: { icon: '🤝', name: '혼담', who: (s, x) => [king(s, x.n)],
    when: (s, rng, grid) => { const n = any(rng, near(s, grid).filter((q) => !pactOf(s, s.playerId, q.id) && !fieldShut(s, s.playerId, q.id) && relOf(s, s.playerId, q.id) >= 25 && !(s.league?.members || []).includes(q.id) && !(s.rogue?.cur?.foes || []).includes(q.id))); return n && !(s.noPact > s.turn) && !pactFull(s) && { n: n.id }; },
    text: (s, x) => `${s.nations[x.n].name}이(가) 두 집안을 맺자며 예물을 실어 보냈습니다.`,
    opts: [
      { t: '혼인을 맺는다', cost: (x) => ({ gold: x.W * 1.3 }), gain: (s, x) => `${s.nations[x.n].name}과(와) 1년 동맹`, run: (s, x) => { if (!pactOf(s, s.playerId, x.n)) makePact(s, s.playerId, x.n, 'ally'); return `${s.nations[x.n].name}과(와) 사돈이 되었습니다.`; } },
      { t: '예물만 받는다', gain: (s, x) => `금 +${fmtGold(x.W)} · 우호 −20`, run: (s, x) => { me(s).gold += x.W; addRel(s, s.playerId, x.n, -20); return `금 ${fmtGold(x.W)}을 챙겼지만 상대가 크게 화났습니다.`; } },
      { t: '좋은 말로 거절한다', gain: () => '우호 −3', run: (s, x) => { addRel(s, s.playerId, x.n, -3); return '사신이 아쉬워하며 돌아갔습니다.'; } },
    ] },
  quarrel: { icon: '🍶', name: '장수들의 다툼', who: (s, x) => [x.a, x.b],
    when: (s, rng) => { const L = pick(rng, gens(s, (g) => !isRuler(g) && !g.bro && g.war >= 60 && g.merit > 0), 99), at = (g) => (g.unit != null ? `u${g.unit}` : g.castle != null ? `c${g.castle}` : null); for (const a of L) { const b = at(a) && L.find((q) => q !== a && at(q) === at(a)); if (b) return { a: a.id, b: b.id }; } return null; }, // 한곳에 있는, 둘 다 공을 세운 장수끼리만
    text: (s, x) => `${s.generals[x.a].name}과(와) ${s.generals[x.b].name}이(가) 서로 공이 크다며 칼자루에 손을 올렸습니다.`,
    opts: [
      { t: '술자리를 마련한다', cost: (x) => ({ gold: x.W * 0.4 }), gain: () => '둘이 의형제가 됨 (같은 부대면 공격·방어 +8%)', run: (s, x) => { const a = s.generals[x.a], b = s.generals[x.b]; a.bro = b.bro = `b${a.id}`; return `${a.name}과(와) ${b.name}이(가) 새벽까지 마시고 형제가 되었습니다.`; } },
      { t: '무예를 겨루게 한다', gain: () => '이긴 이 무력 +5 · 진 이 통솔 +4', luck: true, run: (s, x, rng) => { let a = s.generals[x.a], b = s.generals[x.b]; if (rng() < 0.5 + (b.war - a.war) / 60) [a, b] = [b, a]; a.war = Math.min(100, a.war + 5); b.lead = Math.min(100, b.lead + 4); return `쉰 합 끝에 ${a.name}이(가) 이겼습니다! 무력이 ${a.war}(으)로 올랐고, ${b.name}은(는) 분을 삭이며 병서를 펼쳤습니다 (통솔 ${b.lead}).`; } },
      { t: '모른 척한다' },
    ] },
  tomb: { icon: '🗝️', name: '옛 무덤',
    when: (s, rng) => ({ c: any(rng, mine(s)).id, k: freshItem(s, rng) }),
    text: (s, x) => `${s.castles[x.c].name} 근처에서 밭을 갈던 농부가 옛 임금의 무덤을 찾아냈습니다. 천장이 위태롭다고 합니다.`,
    opts: [
      { t: '들어가 본다', gain: (s, x) => `보물이나 금, 아니면 병사 −${fmtTroops(men(x, 1.5))}`, luck: true, run: (s, x, rng) => { const r = rng(); if (r < 0.33 && x.k && !s.items?.[x.k]) { const g = giveItem(s, s.playerId, x.k); return `돌문 너머에 「${itemName(s, x.k)}」이(가) 있었습니다! ${itemText(x.k)}${g ? ` — ${g.name}이(가) 지닙니다` : ''}.`; } if (r < 0.65) { const v = k1(x.W * 2); me(s).gold += v; return `금붙이가 가득했습니다. 금 +${fmtGold(v)}.`; } const c = s.castles[x.c], v = Math.min(men(x, 1.5), Math.round(c.troops * 0.3)); c.troops -= v; return `천장이 무너졌습니다! 병사 ${fmtTroops(v)}을 잃었습니다.`; } },
      { t: '제사를 지내고 덮는다', cost: (x) => ({ gold: x.W * 0.4 }), gain: () => '이웃 나라 우호 +10 · 부대 사기 +10', run: (s, x, rng, grid) => { nice(s, grid, 10); cheer(s, 10); return '예를 아는 나라라는 소문이 퍼졌습니다.'; } },
      { t: '못 본 척한다' },
    ] },
  locust: { icon: '🌾', name: '메뚜기 떼',
    when: (s, rng, grid, x) => monthOf(s) >= 5 && monthOf(s) <= 8 && me(s).food > x.W * 2 && { cs: pick(rng, mine(s), x.few).map((c) => c.id) },
    text: () => '하늘을 덮은 메뚜기 떼가 다가옵니다. 하루면 들판이 남아나지 않을 것입니다.',
    opts: [
      { t: '병사를 풀어 잡는다', gain: () => '모든 부대 사기 −20 · 성 병사 −4%', bad: true, run: (s) => { cheer(s, -20); for (const c of mine(s)) c.troops = Math.round(c.troops * 0.96); return '사흘 만에 메뚜기를 쫓았습니다. 병사들이 지쳤습니다.'; } },
      { t: '길목의 들에 불을 놓는다', gain: (s, x) => `${names(s, x.cs)} 농업 −60`, bad: true, run: (s, x) => { for (const i of x.cs) grow(s.castles[i], -60); return '불길 앞에서 메뚜기 떼가 돌아섰습니다.'; } },
      { t: '하늘에 맡긴다', gain: () => '절반은 무사, 절반은 병량 −40%', bad: true, luck: true, run: (s, x, rng) => { if (rng() < 0.5) return '바람이 바뀌어 메뚜기 떼가 바다로 날아갔습니다. 무사합니다!'; const v = Math.round(me(s).food * 0.4); me(s).food -= v; return `메뚜기 떼가 곳간까지 덮쳤습니다. 병량 −${fmtTroops(v)}.`; } },
    ] },
  flood: { icon: '🌊', name: '위태로운 강둑',
    when: (s, rng, grid) => { if (monthOf(s) < 2 || monthOf(s) > 8) return null; const c = any(rng, mine(s).filter((q) => q.port || grid.river[q.tile] || grid.nb[q.tile].some((t) => t >= 0 && grid.river[t]))); return c && { c: c.id }; },
    text: (s, x) => `물이 불어 ${s.castles[x.c].name}의 둑이 출렁입니다. 오늘 밤이 고비입니다.`,
    opts: [
      { t: '둑을 새로 쌓는다', cost: (x) => ({ gold: x.W }), gain: (s, x) => `${s.castles[x.c].name} 농업 +50, 상업 +30`, run: (s, x) => { grow(s.castles[x.c], 50, 30); return '튼튼한 둑 덕분에 새 논과 나루가 생겼습니다.'; } },
      { t: '백성을 옮긴다', gain: (s, x) => `${s.castles[x.c].name} 농업 −35`, bad: true, run: (s, x) => { grow(s.castles[x.c], -35); return '밤새 백성을 언덕으로 옮겼습니다. 논은 잠겼지만 다친 이가 없습니다.'; } },
      { t: '지켜본다', gain: () => '절반은 무사, 절반은 농업 −100·병사 −12%', bad: true, luck: true, run: (s, x, rng) => { if (rng() < 0.5) return '새벽에 비가 그쳤습니다. 둑은 무사합니다!'; const c = s.castles[x.c]; grow(c, -100); c.troops = Math.round(c.troops * 0.88); return `둑이 터져 ${c.name}이(가) 물에 잠겼습니다. 농업 −100, 병사 −12%.`; } },
    ] },
  match: { icon: '🏆', name: '무술 대회',
    when: (s) => { const c = s.castles.find((q) => q.owner === s.playerId && q.capital) || mine(s)[0]; return { c: c.id, gs: gens(s, (g) => g.war >= 60).sort((a, b) => b.war - a.war).slice(0, 3).map((g) => g.id) }; },
    text: () => '장수들이 무술 대회를 열자고 청합니다. 천하의 이름난 무사들도 귀를 세우고 있습니다.',
    opts: [
      { t: '천하에 방을 붙인다', cost: (x) => ({ gold: x.W * 1.5 }), gain: () => '열에 일곱은 뛰어난 무장이 옴, 아니면 우리 장수 공적 +8천', luck: true, run: (s, x, rng) => { if (rng() < 0.7) { const g = hire(s, s.playerId, s.castles[x.c], rng, { mil: true, lo: 84, span: 13, free: 0.4 }); return `이름 없던 무사가 모두를 꺾었습니다. ${g.name}이(가) 우리 장수가 되었습니다! 무력 ${g.war}, 통솔 ${g.lead}.`; } for (const i of x.gs) if (s.generals[i]) s.generals[i].merit = (s.generals[i].merit || 0) + 8000; return `우리 장수들이 끝까지 자리를 지켰습니다. ${x.gs.map((i) => s.generals[i]?.name).join('·')} 공적 +8천.`; } },
      { t: '우리끼리 겨룬다', cost: (x) => ({ gold: x.W * 0.3 }), gain: (s, x) => `${x.gs.map((i) => s.generals[i]?.name).join('·')} 공적 +8천`, run: (s, x) => { for (const i of x.gs) if (s.generals[i]) s.generals[i].merit = (s.generals[i].merit || 0) + 8000; return '장수들이 땀을 흘리며 서로를 다시 보았습니다.'; } },
      { t: '열지 않는다' },
    ] },
  loan: { icon: '💸', name: '큰손 상인',
    when: () => ({}),
    text: () => '배 백 척을 부리는 상인이 찾아와, 돈 이야기를 하자고 합니다.',
    opts: [
      { t: '돈을 빌린다', gain: (s, x) => `지금 금 +${fmtGold(k1(x.W * 2.5))} · 6순 뒤 금 −${fmtGold(k1(x.W * 3.2))}`, run: (s, x) => { me(s).gold += k1(x.W * 2.5); (s.debts ||= []).push({ turn: s.turn + 6, gold: -k1(x.W * 3.2), name: '큰손 상인에게 빌린 돈' }); return `금 ${fmtGold(k1(x.W * 2.5))}을 받았습니다. 6순 뒤에 갚습니다.`; } },
      { t: '장사에 돈을 댄다', cost: (x) => ({ gold: x.W * 1.5 }), gain: (s, x) => `6순 뒤 금 +${fmtGold(k1(x.W * 2.6))}`, run: (s, x) => { (s.debts ||= []).push({ turn: s.turn + 6, gold: k1(x.W * 2.6), name: '큰손 상인의 장사' }); return '배가 돛을 올렸습니다. 6순 뒤에 돌아옵니다.'; } },
      { t: '사양한다' },
    ] },
  spy: { icon: '🕵️', name: '수상한 길손',
    when: (s, rng, grid) => { const my = mine(s), L = near(s, grid).filter((n) => !pactOf(s, s.playerId, n.id)).map((n) => s.castles.filter((c) => c.owner === n.id && c.kind !== 'pass').map((c) => [Math.min(...my.map((q) => grid.dist(q.tile, c.tile))), c]).sort((a, b) => a[0] - b[0])[0]).filter(Boolean); const v = any(rng, L); return v && { c: v[1].id, n: v[1].owner }; },
    text: (s, x) => `${s.nations[x.n].name}에서 왔다는 길손이 ${s.castles[x.c].name}의 뒷문을 안다고 속삭입니다.`,
    opts: [
      { t: '밤에 불을 지르게 한다', cost: (x) => ({ gold: x.W }), gain: (s, x) => `${s.castles[x.c].name} 병사 −20%, 성벽 −40%`, run: (s, x) => { const c = s.castles[x.c], v = Math.round(c.troops * 0.2); c.troops -= v; c.dur = Math.max(0, c.dur - c.maxDur * 0.4); s.fx.push({ type: 'tactic', kind: 'fire', tile: c.tile, text: '불이야!', nation: s.playerId }); return `${c.name}에 불길이 치솟아 병사 ${fmtTroops(v)}이 흩어졌습니다.`; } },
      { t: '군량을 태우게 한다', cost: (x) => ({ gold: x.W * 0.7 }), gain: (s, x) => `${s.nations[x.n].name}의 병량 절반이 타고, 부대 사기 −25`, run: (s, x) => { const n = s.nations[x.n]; n.food = Math.round((n.food || 0) * 0.5); for (const u of s.units) if (u.nation === x.n) u.morale = Math.max(5, u.morale - 25); return `${n.name}의 곳간에서 연기가 오릅니다.`; } },
      { t: '내쫓는다' },
    ] },
  doctor: { icon: '💊', name: '떠돌이 의원',
    when: () => ({}),
    text: () => '죽은 사람도 살린다는 의원이 진맥 보따리를 메고 지나갑니다.',
    opts: [
      { t: '군영에 모신다', cost: (x) => ({ gold: x.W }), gain: () => '8순 동안 싸워 잃은 병사의 20%가 돌아옴', run: (s) => { boon(s, 'heal', 0.2, 8, '이름난 의원'); return '막사마다 약 달이는 냄새가 납니다.'; } },
      { t: '약재를 산다', cost: (x) => ({ gold: x.W * 0.7 }), gain: () => '모든 부대가 줄어든 병력의 40%를 바로 되찾음', run: (s) => { let v = 0; for (const u of s.units) if (u.nation === s.playerId && u.max > u.troops) { const q = Math.round((u.max - u.troops) * 0.4); u.troops += q; v += q; } return v ? `다친 병사 ${fmtTroops(v)}이 일어났습니다.` : '다친 병사가 없어 약재를 쌓아 두었습니다.'; } },
      { t: '그냥 보낸다' },
    ] },
  // 너무 커진 나라의 장수 없는 변방이 흔들림 (affairTurn이 때를 보아 부름 — 아무 때나 뽑히지 않음)
  unrest: { icon: '🔥', name: '흔들리는 변방',
    when: () => null,
    text: (s, x) => `나라가 커지면서 손길이 닿지 않던 ${s.castles[x.c].name}에 흉흉한 소문이 돕니다. 지키는 장수도 없어, 이대로 두면 등을 돌릴 것입니다.`,
    opts: [
      { t: '세금을 덜어 준다', cost: (x) => ({ gold: x.W * 0.8 }), gain: () => '12순 동안 어느 성도 흔들리지 않음', run: (s, x) => { boon(s, 'calm', 1, 12, '덜어 준 세금'); return `${s.castles[x.c].name}의 장터에 다시 웃음이 돕니다.`; } },
      { t: '도읍의 군사를 보낸다', gain: (s, x) => `도읍 병사 ${fmtTroops(guard(s, x))}이 ${s.castles[x.c].name}(으)로 감 · 5순 동안 잠잠함`, run: (s, x) => { const v = guard(s, x); seat(s).troops -= v; s.castles[x.c].troops += v; boon(s, 'calm', 1, 5, '변방에 간 군사'); return `병사 ${fmtTroops(v)}이 ${s.castles[x.c].name}에 닿자 소문이 가라앉았습니다.`; } },
      { t: '내버려 둔다', gain: (s, x) => `${s.castles[x.c].name}이(가) 떨어져 나감 (그 전에 장수를 보내면 가라앉음)`, bad: true, tell: true, run: (s, x, rng, grid) => { const c = s.castles[x.c]; return c.owner !== s.playerId ? '' : held(s, c) ? `지키는 이가 생기자 ${c.name}의 소문이 가라앉았습니다.` : breakAway(s, grid, me(s), c, rng); } },
    ] },
  // 천하에서 가장 센 나라를 함께 치자고 이웃들이 찾아옴 (hex14boss.js가 때를 보아 부름 — 아무 때나 뽑히지 않음)
  boss: { icon: '⚔️', name: '천하의 갈림길', who: (s, x) => [x.boss, ...x.allies.slice(0, 2)].map((n) => king(s, n)),
    when: () => null,
    text: (s, x) => { const B = s.nations[x.boss], c = s.castles[x.cap], n = s.castles.filter((q) => q.owner === x.boss && q.kind !== 'pass').length; return `${B.name}이(가) 도시 ${n}곳과 천하 병력의 ${x.share}%를 쥐고 온 나라에 무릎을 꿇으라 합니다. ${x.even ? '이제 맞설 수 있는 나라는 우리뿐입니다.' : `${x.allies.slice(0, 3).map((i) => s.nations[i].name).join('·')}${x.allies.length > 3 ? ` 등 ${x.allies.length}나라` : ''}의 사신이 함께 찾아와 우리를 맹주로 받들겠다고 합니다.`} 스무 순 안에 ${x.hq ? '적의 본진' : '적의 도읍'} ${c.name}을(를) 빼앗으면 천하의 주인이 됩니다.`; },
    opts: [
      { t: (s, x) => (x.even ? '천하를 걸고 겨룬다' : '맹주가 되어 깃발을 든다'), gain: (s, x) => `${x.even ? '' : `이웃 ${x.allies.length}나라와 정전 · 2순 뒤 원군 ${fmtTroops(x.aid)} · `}${s.nations[x.boss].name}과(와) 전쟁${pactOf(s, s.playerId, x.boss) ? '(약조가 깨짐)' : ''}`, run: (s, x, rng, grid) => bossStart(s, grid, x) },
      { t: (s, x) => `${s.nations[x.boss].name}과(와) 화친한다`, gain: (s, x) => `${s.nations[x.boss].name}과(와) 반년 정전, 우호 +15${x.even ? '' : ' · 찾아온 나라들 우호 −10'}`, run: (s, x) => { const p = pactOf(s, s.playerId, x.boss); if (!p) makePact(s, s.playerId, x.boss, 'truce'); else if (p.type !== 'vassal') p.until = Math.max(p.until, s.turn + 18); addRel(s, s.playerId, x.boss, 5); for (const n of x.allies) addRel(s, s.playerId, n, -10); s.bossRest = s.turn + 18; return `${s.nations[x.boss].name}이(가) 흡족해하며 칼을 거두었습니다.`; } },
      { t: '아직 때가 아니다', gain: () => `${BOSS_REST}순 뒤에 다시 묻습니다` },
    ] },
};

const GAP = 3, RATE = 0.42, KEEP = 9;
export const affairCost = (o, x) => { const c = o.cost?.(x) || {}; return { gold: c.gold ? k1(c.gold) : 0, food: c.food ? k1(c.food) : 0 }; };
export const affairName = (o, s, x) => (typeof o.t === 'function' ? o.t(s, x) : o.t);
export const canPay = (s, c) => me(s).gold >= c.gold && me(s).food >= c.food;

// 지금 사건에 답함 (i: 보기 번호)
export function answerAffair(s, i, grid, auto = false) {
  const f = s.affair, A = AFFAIRS[f?.id], o = A?.opts[i]; if (!o) return { ok: false, msg: '지나간 일입니다.' };
  const c = affairCost(o, f.x); if (!canPay(s, c)) return { ok: false, msg: c.gold > me(s).gold ? '금이 모자랍니다.' : '병량이 모자랍니다.' };
  const name = affairName(o, s, f.x); me(s).gold -= c.gold; me(s).food -= c.food;
  const msg = fixJosa(o.run?.(s, f.x, makeRng(`affair!:${s.seed}:${f.turn}:${i}`), grid) || '');
  s.affair = null; s.affairAt = s.turn;
  log(s, `${A.icon} ${A.name}: ${auto ? '답을 미루는 사이 ' : ''}「${name}」${msg ? ` — ${msg}` : ''}`, 'info', [s.playerId]);
  if (msg && (o.tell || (o.luck && !auto))) (s.eventsQ ||= []).push({ title: `${A.icon} ${o.tell ? A.name : name}`, text: msg, nations: [s.playerId] });
  return { ok: true, msg: o.luck || o.tell ? '' : msg };
}

// 나라 크기에 맞춘 값의 크기
const scale = (s) => { const n = mine(s).length; return { W: Math.round(3 + 1.6 * Math.min(20, n) + 0.8 * Math.max(0, n - 20)) * 1000, few: Math.max(1, Math.min(8, Math.round(n / 5))) }; };
// 새 사건 하나 (없으면 null). 요즘 본 것은 빼고 고름
export function rollAffair(s, grid, rng, only = null) {
  if (!mine(s).length) return null;
  const base = scale(s);
  const L = only ? [only] : pick(rng, Object.keys(AFFAIRS).filter((id) => !(s.afSeen || []).includes(id)), 99);
  for (const id of L) { const x = AFFAIRS[id].when(s, rng, grid, base); if (x) return { id, turn: s.turn, x: { ...base, ...x } }; }
  return null;
}

// 순마다: 끝난 효과·갚을 돈·답하지 않은 사건 정리, 새 사건
export function affairTurn(s, grid) {
  if (s.spectator || s.tutGame || s.over || !me(s)?.alive) { s.affair = null; return; }
  const out = (s.boons || []).filter((b) => b.till <= s.turn);
  if (out.length) { s.boons = s.boons.filter((b) => b.till > s.turn); sum(s); log(s, `⏳ ${out.map((b) => `「${b.name}」`).join('·')}의 효과가 끝났습니다.`, 'info', [s.playerId]); }
  for (const d of (s.debts || []).filter((q) => q.turn <= s.turn)) { me(s).gold = Math.max(0, me(s).gold + d.gold); log(s, `💸 ${d.name}: 금 ${d.gold > 0 ? '+' : '−'}${fmtGold(Math.abs(d.gold))}`, d.gold > 0 ? 'info' : 'bad', [s.playerId]); }
  if (s.debts) s.debts = s.debts.filter((q) => q.turn > s.turn);
  if (s.affair && s.affair.turn < s.turn) answerAffair(s, AFFAIRS[s.affair.id].opts.length - 1, grid, true);
  if (s.affair) return; // 이번 순에 온 천하의 갈림길
  if ((s.eventsQ || []).some((e) => e.big)) return; // 천하 결전을 알리는 순에는 쉼
  if (s.rogue && (s.rogue.offers.length || (nextCrisis(s)?.in ?? 9) <= 1)) return; // 카드·고비와 겹치지 않게
  // 너무 커진 나라의 변방: 난세는 성 수가 곧 승패라 안 일어남
  const c = (s.rogue && !s.rogue.world) || s.bm?.calm || s.turn - (s.affairAt || 0) < 2 ? null : shaky(s, grid, me(s), makeRng(`unrest:${s.seed}:${s.turn}`));
  if (c) { s.affair = { id: 'unrest', turn: s.turn, x: { ...scale(s), c: c.id } }; s.affairAt = s.turn; return; }
  const rng = makeRng(`affair:${s.seed}:${s.turn}`);
  if (s.turn < 3 || s.turn - (s.affairAt || 0) < GAP || rng() > RATE) return;
  const f = rollAffair(s, grid, rng); if (!f) return;
  s.affair = f; s.affairAt = s.turn; s.afSeen = [...(s.afSeen || []), f.id].slice(-KEEP);
}

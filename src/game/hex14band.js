// ───────── 내 장수단이 판에 들어가고 나오는 일 ─────────
// 두 가지로 들어감
//   · 홀로(solo): 난세 도전·세계 정복 — 그 나라의 장수들이 물러나고 장수단만 남음 (그 나라 보물은 물려받음). 맨 앞사람이 군주
//   · 손님: 역사 판 — 고른 나라의 군주와 장수들 곁에 함께 섬
//   · 들어올 때 편성한 사람들의 인연(bonds.js)이 붙음: 세력 효과는 s.bond, 특별한 인연은 그 사람들의 능력치
// 판 안에서: 특성과 장착한 보물은 저절로 바뀌지 않음(빈칸에 새 보물을 넣는 것만). 장수단은 남의 나라로 넘어가지 않음. 크게 다치거나 옥에서 끝내 못 나오면 그 판에서 빠지고, 판이 끝난 뒤 몇 분 쉬면 돌아옴. 새로 얻은 장수는 그 판에서만 함께함
// 나올 때: 공적·자란 능력치·익힌 특성은 턴이 바뀔 때마다 장수단에 적음(creditBand — 긴 판을 끝내지 않아도 남음). 판이 끝나면 만난 사람들로 상자를 꾸림(leaveBand)
// s.band = { id 판 이름표, solo, ids 장수 번호들, was 들어올 때의 능력치·단, items 가져온 보물, met 만난 사람, got 얻은 보물 }
import { makeRng } from './rng.js';
import { getScenario } from './scenarios.js';
import { log } from './hex14.js';
import { ITEMS, giveItem, itemsOf, bareStat, wearOn } from './hex14items.js';
import { bondsOf, fxOf, tiesOf, bondText } from './bonds.js';
import { freshName } from './hex14hire.js';
import { meritUp, answerAll } from './hex14merit.js';
import { fmtTroops } from './format.js';
import { STATS, BAND_STEPS, growStats, capOf, outMen, packChest, menOf, starOf, REST_MS } from './band.js';

export const CHEST_FROM = 36; // 역사 판·세계 정복은 한 해를 채우거나 이겨야 상자가 나옴 (일부러 빨리 지고 상자만 받아 가지 않게)
const bare = (g) => Object.fromEntries(STATS.map((k) => [k, bareStat(g, k)])); // 보물과 인연을 뺀 제 능력치

export function joinBand(s, band, { solo = true, id = s.rogue?.id || `${s.scenarioId}:${s.seed}:${Date.now().toString(36)}` } = {}) {
  const pid = s.playerId, me = s.nations[pid], men = outMen(band), names = new Set(men.map((m) => m.name)), rng = makeRng(`band:${s.seed}`);
  const cap = s.castles.find((c) => c.owner === pid && c.capital) || s.castles.find((c) => c.owner === pid && c.kind !== 'pass'); if (!men.length || !cap) return s;
  for (const g of Object.values(s.generals)) {
    if (solo && g.nation === pid) { Object.assign(g, { status: 'gone', nation: null, castle: null, unit: null, ruler: undefined }); continue; } // 이 나라에 있던 장수들은 물러남
    if (names.has(g.name) && g.status !== 'gone' && (solo || !g.ruler)) { const f = freshName(s, g.nation ?? pid, rng); g.name = f.name; g.pool = f.pool; } // 장수단에 같은 이름이 있으면 그 자리엔 다른 사람 (역사 판의 군주는 그대로)
  }
  const ids = [], was = {}, B = bondsOf(men);
  men.forEach((m, i) => {
    const gid = `band_${m.k}`; ids.push(gid); was[m.k] = { ...Object.fromEntries(STATS.map((k) => [k, m[k]])), lv: m.lv || 0, tr: JSON.stringify(m.tr || []) };
    s.generals[gid] = { id: gid, band: m.k, me: m.me || undefined, name: m.name, face: m.face, pool: m.face?.p || me.pools?.[0], war: m.war, lead: m.lead, intel: m.intel, pol: m.pol, traits: (m.tr || []).map((t) => [...t]), merit: m.merit || 0, meritAt: m.merit || 0, meritLv: m.lv || 0, stars: starOf(m), nation: pid, castle: cap.id, unit: null, status: 'active', ruler: (solo && i === 0) || undefined, age: 24 + ((m.k * 7) % 14) };
    const tie = tiesOf(B, m); if (tie) wearOn(s.generals[gid], '~tie', Object.fromEntries(STATS.map((k) => [k, tie])));
  });
  s.bond = { m: fxOf(B), on: [...B.nat, ...B.era].filter((q) => q.at).map((q) => [`${q.name} ${q.AT[q.at - 1]}`, bondText(q)]).concat(B.tie.filter((t) => t.on).map((t) => [t.name, `${t.men.join('·')} 전 능력 +${t.add}`])) };
  const own = men.reduce((a, m) => a + menOf(m, band), 0); cap.troops += own; // 저마다 데리고 온 사병
  for (const m of men) for (const k of m.its || []) if (ITEMS[k] && band.items.includes(k)) { giveItem(s, pid, k, '', `band_${m.k}`); s.items[k].pin = 1; } // 장수단 화면에서 장착해 둔 것
  const worn = new Set(men.flatMap((m) => m.its || [])); for (const k of [...band.items.filter((q) => ITEMS[q] && !worn.has(q)), ...(solo ? itemsOf(s, pid).filter((q) => !s.items[q].g || s.generals[s.items[q].g]?.status !== 'active') : [])]) giveItem(s, pid, k); // 나머지와, 물러난 장수가 지니던 이 나라 보물은 빈칸에
  s.band = { id, solo, ids, was, items: [...band.items], met: {}, got: [] };
  if (!solo) { const who = men.map((m) => m.name).join('·'), text = `${who}이(가) 병사 ${fmtTroops(own)}과 함께 ${cap.name}에 합류했습니다. 이번 게임에서 얻은 공적과 능력치는 장수단에 그대로 유지됩니다.`; log(s, `🚩 내 장수단 합류: ${text}`, 'info', [pid]); (s.eventsQ ||= []).push({ title: '🚩 내 장수단 합류', text, faces: men.map((m) => m.name), nations: [pid], tile: cap.tile }); }
  return s;
}
// 옛 저장(난세 안에 적어 두던 때): 그때까지 자란 몫은 이미 자란 것으로 옮김
export function fixBand(s) {
  const b = s.rogue?.band; if (!b || s.band) return; delete s.rogue.band; s.band = { id: s.rogue.id, solo: true, was: {}, ...b };
  for (const id of b.ids) { const g = s.generals[id]; if (!g) continue; g.me = g.ruler || undefined; g.gift = g.up; g.lvIn = g.meritLv || 0; delete g.up; }
}

const snap = (g) => ({ name: g.name, face: { n: g.name, p: g.pool, w: g.war, i: g.intel }, ...bare(g), tr: (g.traits || []).slice(0, 3).map((t) => [...t]) });
// 날마다: 사로잡았거나 함께하게 된 사람과 보물을 적어 둠 (처음 만났을 때의 능력치로)
export function bandDay(s) {
  const b = s.band, pid = s.playerId; if (!b) return;
  for (const g of Object.values(s.generals)) if (!g.band && !g.boss && !b.met[g.id] && ((g.status === 'prisoner' && g.captor === pid) || (g.status === 'active' && g.nation === pid)) && !/ 교위$/.test(g.name)) b.met[g.id] = snap(g);
  for (const k of itemsOf(s, pid)) if (!b.items.includes(k) && !b.got.includes(k)) b.got.push(k);
}
// 고비의 두목을 쓰러뜨리면 그 사람도 상자에 섞임 (여포)
export const meetBoss = (s, name) => { const b = s.band; if (b && /여포/.test(name)) b.met.boss = { name: '여포', face: { n: '여포', p: 'tk_free', w: 100, i: 45 }, war: 98, lead: 84, intel: 38, pol: 24, tr: [['무쌍', 2], ['기마', 2], ['맹장', 1]] }; };

// ── 자라기 ── 문턱 하나를 넘을 때 자라는 몫은 사람·단·지금 능력치로만 정해짐: 판 안의 장수와 장수단에 적히는 몫이 같음
const growth = (k, lv, base, me) => growStats({ ...base, me }, makeRng(`grow:${k}:${lv}:${STATS.map((q) => base[q]).join()}`));
export function growMan(s, g) { const add = growth(g.band, g.meritLv, { ...bare(g), stars: g.stars }, g.me); for (const [k, v] of Object.entries(add)) g[k] += v; return add; }
// 장수단에 적기: 이 판에서 아직 안 적은 몫만 (band.led[판] = { g 적은 공적, x 적은 기연, t 적은 특성, n 그때의 단, end }) — 옛 저장을 다시 불러와도, 여러 판을 번갈아 해도 두 번 적히지 않음. 적은 것이 있으면 true
export function creditBand(s, band) {
  const b = s.band; if (!b) return false; const led = (band.led ||= {}), L = (led[b.id] ||= { g: {}, x: {}, t: {}, n: {} }); let hit = false;
  for (const old of Object.keys(led).slice(0, -12)) if (old !== b.id) delete led[old];
  for (const id of b.ids) {
    const g = s.generals[id], m = band.men.find((x) => x.k === g?.band); if (!m) continue; const k = m.k, gain = (g.merit || 0) - (g.meritAt || 0), gave = (L.x[k] ||= {}), tr = JSON.stringify(g.traits || []);
    for (const [q, v] of Object.entries(g.gift || {})) if (v > (gave[q] || 0)) { m[q] = Math.max(m[q], Math.min(capOf(m), m[q] + v - (gave[q] || 0))); gave[q] = v; hit = true; } // 기연에서 배운 것
    if ((g.lvIn || 0) > (m.lv || 0)) m.lv = g.lvIn; // 옛 저장: 그때 자란 몫은 위에서 이미 적음
    if (gain > (L.g[k] || 0)) { m.merit = (m.merit || 0) + gain - (L.g[k] || 0); L.g[k] = gain; hit = true; while ((m.lv || 0) < BAND_STEPS.length && m.merit >= BAND_STEPS[m.lv || 0]) { m.lv = (m.lv || 0) + 1; m.free = (m.free || 0) + 1; for (const [q, v] of Object.entries(growth(k, m.lv, m, m.me))) m[q] += v; } } // 레벨마다 특성 연마 한 번
    if ((g.meritLv || 0) >= (L.n[k] || 0) && tr !== (L.t[k] ?? b.was?.[k]?.tr ?? JSON.stringify(m.tr || []))) { m.tr = JSON.parse(tr); L.t[k] = tr; L.n[k] = g.meritLv || 0; hit = true; } // 이 판에서 익힌 특성 (더 뒤에서 적은 것이 있으면 옛 저장의 것으로 되돌리지 않음)
  }
  return hit;
}

// 판이 끝남: 마저 적고 상자를 꾸림. 판마다 한 번만 (이기고 계속하는 판에서 다시 끝나도 상자는 한 번)
export function leaveBand(s, band, how) {
  const b = s.band; if (!b || band.led?.[b.id]?.end) return null; bandDay(s); const rows = [];
  for (const id of b.ids) if (s.generals[id]) meritUp(s, s.generals[id]); if (s.traitOffers?.length) answerAll(s, b.ids); // 턴 중간에 끝난 판: 마지막에 세운 공적으로 넘은 단과 못 고른 특성까지 마저
  creditBand(s, band); band.led[b.id].end = 1;
  for (const id of b.ids) {
    const g = s.generals[id], m = band.men.find((x) => x.k === g?.band); if (!m) continue; const w = b.was?.[m.k] || { ...bare(g), ...Object.fromEntries(STATS.map((k) => [k, bare(g)[k] - (g.gift?.[k] || 0)])), lv: m.lv || 0, tr: '' }, up = Object.fromEntries(STATS.map((k) => [k, m[k] - w[k]]).filter(([, v]) => v > 0));
    m.runs = (m.runs || 0) + 1; if (how === 'win') m.wins = (m.wins || 0) + 1; const hurt = g.status === 'hurt'; if (hurt) m.rest = Date.now() + REST_MS; // 크게 다친 사람은 몇 분 쉼
    rows.push({ k: m.k, name: m.name, face: m.face, me: m.me, war: m.war, lead: m.lead, intel: m.intel, pol: m.pol, merit: m.merit, gain: (g.merit || 0) - (g.meritAt || 0), up: Object.keys(up).length ? up : null, lv: [w.lv, m.lv], tr: !!w.tr && w.tr !== JSON.stringify(m.tr), hurt });
  }
  band.runs = (band.runs || 0) + 1; const early = how !== 'win' && (!s.rogue || s.rogue.world) && s.turn <= CHEST_FROM, lv = s.rogue?.lv || { easy: 1, hard: 5 }[s.opts?.difficulty] || 3;
  const chest = early ? null : packChest(band, { met: Object.values(b.met), items: b.got, how, lv, place: s.nations[s.playerId].name }, makeRng(`chest:${b.id}`)); if (chest && (chest.men.length || chest.items.length)) band.chest = { ...chest, at: s.rogue ? (s.rogue.world ? '세계 정복' : undefined) : getScenario(s.scenarioId)?.name }; // at: 난세 도전이 아닌 판의 이름. 만난 사람도 보물도 없으면 상자도 없음
  return rows;
}

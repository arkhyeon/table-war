// ───────── 내 장수단이 판에 들어가고 나오는 일 (난세 도전) ─────────
// 들어갈 때: 고른 나라의 장수들이 물러나고 장수단만 남음 (그 나라 보물은 물려받고, 장수단이 모아 둔 보물도 함께 옴)
// 판 안에서: 장수단은 남의 나라로 넘어가지 않고, 사로잡혀도 석 순 안에 빠져나옴. 새로 얻은 장수는 그 판에서만 함께함
// 나올 때: 공적·자란 능력치·익힌 특성을 장수단에 적고, 만난 사람들로 상자를 꾸림
import { makeRng } from './rng.js';
import { log } from './hex14.js';
import { giveItem, itemsOf } from './hex14items.js';
import { freshName } from './hex14hire.js';
import { meritUp, answerAll } from './hex14merit.js';
import { STATS, growStats, outMen, packChest, menOf } from './band.js';

export const ESCAPE = 3; // 사로잡힌 뒤 이만큼 지나면 빠져나옴 (순)
export const bandOn = (s) => !!s.rogue?.band;

export function joinBand(s, band) {
  const pid = s.playerId, me = s.nations[pid], men = outMen(band), names = new Set(band.men.map((m) => m.name)), rng = makeRng(`band:${s.seed}`);
  const cap = s.castles.find((c) => c.owner === pid && c.capital) || s.castles.find((c) => c.owner === pid && c.kind !== 'pass');
  for (const g of Object.values(s.generals)) {
    if (g.nation === pid) { Object.assign(g, { status: 'gone', nation: null, castle: null, unit: null, ruler: undefined }); continue; } // 이 나라에 있던 장수들은 물러남
    if (names.has(g.name) && g.status !== 'gone') { const f = freshName(s, g.nation ?? pid, rng); g.name = f.name; g.pool = f.pool; } // 장수단에 같은 이름이 있으면 그 자리엔 다른 사람
  }
  const ids = [];
  men.forEach((m, i) => {
    const id = `band_${m.k}`; ids.push(id);
    s.generals[id] = { id, band: m.k, name: m.name, face: m.face, pool: m.face?.p || me.pools?.[0], war: m.war, lead: m.lead, intel: m.intel, pol: m.pol, traits: (m.tr || []).map((t) => [...t]), merit: m.merit || 0, meritAt: m.merit || 0, meritLv: m.lv || 0, nation: pid, castle: cap.id, unit: null, status: 'active', ruler: i === 0 || undefined, age: 24 + ((m.k * 7) % 14) };
  });
  const own = men.reduce((a, m) => a + menOf(m), 0); cap.troops += own; // 저마다 데리고 온 사병
  for (const k of Object.keys(s.items || {})) if (s.items[k].n === pid) giveItem(s, pid, k); // 물러난 장수가 지니던 이 나라 보물
  for (const k of band.items) giveItem(s, pid, k);
  s.rogue.band = { ids, items: [...band.items], met: {}, got: [] };
}

const snap = (g) => ({ name: g.name, face: { n: g.name, p: g.pool, w: g.war, i: g.intel }, ...Object.fromEntries(STATS.map((k) => [k, (g[k] || 0) - (g.itemAdd?.[k] || 0)])), tr: (g.traits || []).slice(0, 3).map((t) => [...t]) });
// 날마다: 사로잡았거나 함께하게 된 사람과 보물을 적어 둠 (처음 만났을 때의 능력치로)
export function bandDay(s) {
  const b = s.rogue?.band, pid = s.playerId; if (!b) return;
  for (const g of Object.values(s.generals)) if (!g.band && !g.boss && !b.met[g.id] && ((g.status === 'prisoner' && g.captor === pid) || (g.status === 'active' && g.nation === pid)) && !/ 교위$/.test(g.name)) b.met[g.id] = snap(g);
  for (const k of itemsOf(s, pid)) if (!b.items.includes(k) && !b.got.includes(k)) b.got.push(k);
}
// 고비의 두목을 쓰러뜨리면 그 사람도 상자에 섞임 (여포)
export const meetBoss = (s, name) => { const b = s.rogue?.band; if (b && /여포/.test(name)) b.met.boss = { name: '여포', face: { n: '여포', p: 'tk_free', w: 100, i: 45 }, war: 98, lead: 84, intel: 38, pol: 24, tr: [['무쌍', 2], ['기마', 2], ['맹장', 1]] }; };
// 사로잡힌 장수단: 석 순이면 빠져나와 가까운 우리 성으로
export function escape(s, g) {
  if (!g.band || g.held < ESCAPE) return false; const home = s.castles.find((c) => c.owner === g.nation && c.capital) || s.castles.find((c) => c.owner === g.nation); if (!home) return false;
  Object.assign(g, { status: 'active', castle: home.id, held: 0, captor: null }); log(s, `🏃 ${g.name}이(가) 빠져나와 ${home.name}(으)로 돌아왔습니다.`, 'info', [g.nation]); return true;
}
// 문턱을 넘은 장수단: 능력치가 오름 (판이 끝나도 남음). 자란 몫은 g.up에 모아 둠
export function growMan(s, g) {
  const base = Object.fromEntries(STATS.map((k) => [k, (g[k] || 0) - (g.itemAdd?.[k] || 0)])), add = growStats({ ...base, me: !!g.ruler }, makeRng(`grow:${s.seed}:${g.id}:${g.meritLv}`)); g.up ||= {};
  for (const [k, v] of Object.entries(add)) { g[k] = Math.min(100, g[k] + v); g.up[k] = (g.up[k] || 0) + v; } return add;
}

// 판이 끝남: 장수단에 적고 상자를 꾸림. 판마다 한 번만 부름
export function leaveBand(s, band, how) {
  const b = s.rogue?.band; if (!b) return null; bandDay(s); const rows = [];
  for (const id of b.ids) if (s.generals[id]) meritUp(s, s.generals[id]); if (s.traitOffers?.length) answerAll(s); // 순 중간에 끝난 판: 마지막에 세운 공적으로 넘은 단과 못 고른 특성까지 마저
  for (const id of b.ids) {
    const g = s.generals[id], m = band.men.find((x) => x.k === g?.band); if (!m) continue; const was = m.lv || 0, tr0 = JSON.stringify(m.tr || []);
    for (const k of STATS) m[k] = Math.min(99, m[k] + (g.up?.[k] || 0));
    m.merit = Math.max(m.merit || 0, g.merit || 0); m.lv = Math.max(was, g.meritLv || 0); m.tr = (g.traits || []).map((t) => [...t]); m.runs = (m.runs || 0) + 1; if (how === 'win') m.wins = (m.wins || 0) + 1;
    rows.push({ k: m.k, name: m.name, face: m.face, me: m.me, war: m.war, lead: m.lead, intel: m.intel, pol: m.pol, merit: m.merit, gain: (g.merit || 0) - (g.meritAt || 0), up: g.up || null, lv: [was, m.lv], tr: tr0 !== JSON.stringify(m.tr) });
  }
  band.runs = (band.runs || 0) + 1; const chest = packChest(band, { met: Object.values(b.met), items: b.got, how, lv: s.rogue.lv, place: s.nations[s.playerId].name }, makeRng(`chest:${s.rogue.id}`)); band.chest = chest.men.length || chest.items.length ? chest : null; // 만난 사람도 보물도 없으면 상자도 없음
  return rows;
}

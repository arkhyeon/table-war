// ───────── 공적: 싸워서 적 병사를 쓰러뜨리거나 내정을 맡으면 쌓이고, 일정 공적마다 특성을 하나 익히거나 올림 ─────────
// 문턱마다 무작위 후보 3가지(새 특성·가진 특성 올리기 섞어서) 중 하나를 고름 — 매 판 다르게
//   · 내 장수: 처음에는 알아서 익힘(pickFor: 그 장수에게 어울리고 등급이 많이 오르는 것). 「알아서 키우기」를 끄면(s.handGens) 할 일 목록에서 직접 고르고, 특성이 3개로 차 있으면 무엇을 잊을지도 고름
//   · 컴퓨터 장수: 알아서 고름 (올리기 우선, 가득 차면 가장 낮은 것과 바꿈)
// 후보는 지도에 맞게 뽑음: 사막·동토가 드문 지도에선 「풍토」가, 항구가 적으면 「수군·교역」이 잘 안 나옴
import { T14 } from './hex14traits.js';
import { T } from './rules.js';
import { makeRng } from './rng.js';
import { gensOf, log } from './hex14.js';
import { ROLES, jobGen } from './hex14gov.js';
import { hasPolicy } from './hex14policy.js';
import { bl } from './hex14build.js';
import { rm } from './hex14mod.js';
import { bondCredit, tidyItems } from './hex14items.js';
import { BAND_STEPS, STAT_NAME } from './band.js';
import { growMan } from './hex14band.js';

// 이만큼 공적이 쌓일 때마다 하나 (적 병사 1명 = 공적 1, 내정 담당 1턴 = 약 600~1,400: 그 일에 쓰는 능력이 높을수록 빨라 한꺼번에 몰리지 않음)
export const MERIT_STEPS = [15000, 50000, 150000, 400000, 1000000];
export const jobMerit = (g, role) => 500 + Math.round((role === 'draft' ? g.lead : g.pol) || 0) * 9;
const ALL = Object.keys(T14);
const TIER = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ'];
export const traitName = ([k, t]) => `${k}${TIER[t] || ''}`;
export const stepsOf = (g) => (g.band ? BAND_STEPS : MERIT_STEPS); // 내 장수단은 판을 넘어 쌓이는 만큼 문턱이 훨씬 높음 (band.js)
export const nextMerit = (g) => stepsOf(g)[g.meritLv || 0] ?? null;

// 지도에 맞는 특성 무게 (게임을 만들 때 한 번)
export function mapTraitWeights(s, grid) {
  let land = 0; const n = {};
  for (let i = 0; i < grid.N; i++) { const t = grid.terrain[i]; if (t === T.SEA || t === T.PEAK || grid.outside?.[i]) continue; land++; n[t] = (n[t] || 0) + 1; if (grid.river?.[i]) n.river = (n.river || 0) + 1; }
  const sh = (k) => (n[k] || 0) / Math.max(1, land);
  const cities = s.castles.filter((c) => c.kind !== 'pass'), ports = cities.filter((c) => c.port).length / Math.max(1, cities.length);
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  return {
    풍토: cl((sh(T.DESERT) + sh(T.TUNDRA)) / 0.12, 0.35, 1.5), // 겨울 눈밭에서도 쓰이니 아주 없애지는 않음
    산악: cl((sh(T.HILLS) + sh(T.MOUNTAIN)) / 0.2, 0.2, 1.5),
    화공: cl((sh(T.FOREST) + sh(T.HILLS)) / 0.3, 0.3, 1.4),
    기마: cl(sh(T.PLAINS) / 0.4, 0.4, 1.4),
    도하: cl(sh('river') / 0.05, 0.2, 1.3),
    수군: cl(ports / 0.3, 0.15, 1.3),
    교역: cl(ports / 0.3, 0.15, 1.3),
    공병: 0.5,
    상업: 0.6, 외교: 0.6, // 나라에서 가장 높은 장수 하나만 쓰임
  };
}

// 부대가 적 병사를 쓰러뜨림: 대장은 전부, 함께 간 장수는 절반
export function meritCredit(s, u, amt) {
  if (!u || u.outlaw || !(amt > 0)) return;
  const gs = gensOf(s, u.gens), k = hasPolicy(s, u.nation, 'talent') ? 1.3 : 1; // 인재 우대
  gs.forEach((g, i) => { g.merit = (g.merit || 0) + Math.round((i ? amt / 2 : amt) * k); });
  if (gs.length > 1) bondCredit(s, gs, amt); // 함께 싸운 정
  const sp = rm(s, u.nation, 'spoil'); if (sp) s.nations[u.nation].gold += Math.round(amt * sp); // 카드 「노획」
}
// 성을 지킨 장수: 성 수비대가 쓰러뜨린 만큼 (성에 있는 장수 중 통솔이 가장 높은 이)
export function meritCreditCastle(cg, amt) {
  if (!cg?.length || !(amt > 0)) return;
  const g = cg.reduce((a, b) => (b.lead > a.lead ? b : a));
  g.merit = (g.merit || 0) + Math.round(amt);
}

// 공적이 문턱을 넘은 만큼 단을 올림
export const meritUp = (s, g) => { while (nextMerit(g) !== null && g.merit >= nextMerit(g)) { g.meritLv = (g.meritLv || 0) + 1; grant(s, g); } };
// 턴마다: 내정 담당 공적 + 문턱을 넘은 장수에게 후보
export function meritTurn(s) {
  for (const c of s.castles) {
    if (c.owner === null || c.owner < 0 || c.kind === 'pass') continue;
    const k = hasPolicy(s, c.owner, 'talent') ? 1.3 : 1;
    for (const r of Object.keys(ROLES)) { const g = jobGen(s, c, r); if (g) g.merit = (g.merit || 0) + Math.round(jobMerit(g, r) * k); }
  }
  // 서원: 머무는 장수마다 공적
  if (s.castles.some((c) => c.bld?.academy)) for (const g of Object.values(s.generals)) if (g.status === 'active' && g.castle != null) { const c = s.castles[g.castle]; if (c?.bld?.academy && c.owner === g.nation) g.merit = (g.merit || 0) + Math.round(800 * bl(c, 'academy') * (hasPolicy(s, g.nation, 'talent') ? 1.3 : 1)); }
  for (const g of Object.values(s.generals)) {
    if (g.status !== 'active' || !g.merit || g.boss) continue;
    meritUp(s, g);
  }
  if (!s.handGens && s.traitOffers?.length) answerAll(s); // 직접 고르던 때(옛 저장)에 밀린 것
  tidyItems(s);
}

// 후보 3가지: 올리기(가진 특성 한 단계)와 새 특성을 섞어서
// 장수에게 어울리는 특성일수록 잘 나옴: 싸움(무력·통솔)과 살림(지력·정치) 가운데 어느 쪽이 높은가 — 문관에게 「기마·돌격」만 권하지 않게
const WIT = new Set(['책략', '천기', '매복', '화공', '보좌', '공병']); // 싸움터의 꾀: 지력이 높으면 문관에게도 어울림
export function traitFit(g, k) {
  const d = ((g.war || 0) + (g.lead || 0) - (g.intel || 0) - (g.pol || 0)) / 80, cl = (v) => Math.max(0.2, Math.min(1.6, v));
  if (k === '책략') return (g.intel || 0) >= 70 ? 1.6 : 0.1; // 계략은 지력이 가장 높은 장수의 것이라, 지력 낮은 장수에게는 쓸모가 없음
  if (WIT.has(k)) return Math.max(cl(1 + d), (g.intel || 0) >= 75 ? 1.3 : 0.2);
  return cl(T14[k].cat === 'mil' ? 1 + d : 1 - d);
}
export function meritOptions(s, g, rng) {
  const W0 = s.traitW || {}, W = Object.fromEntries(ALL.map((k) => [k, (W0[k] ?? 1) * traitFit(g, k)]));
  const own = g.traits || [];
  const opts = [];
  const ups = own.filter(([, t]) => t < 3).map(([k, t]) => [k, t + 1, true]);
  const fresh = ALL.filter((k) => !own.some(([x]) => x === k));
  for (let i = 0; i < 3; i++) {
    const upLeft = ups.filter(([k]) => !opts.some(([x]) => x === k));
    if (upLeft.length && rng() < 0.4) { opts.push(upLeft[Math.floor(rng() * upLeft.length)]); continue; }
    const pool = fresh.filter((k) => !opts.some(([x]) => x === k));
    if (!pool.length) { if (upLeft.length) opts.push(upLeft[0]); continue; }
    let sum = pool.reduce((a, k) => a + (W[k] ?? 1), 0), r = rng() * sum, pick = pool[0];
    for (const k of pool) { r -= W[k] ?? 1; if (r <= 0) { pick = k; break; } }
    opts.push([pick, rng() < 0.25 ? 2 : 1, false]);
  }
  return opts;
}

function grant(s, g) {
  const rng = makeRng(`merit:${s.seed}:${g.id}:${g.meritLv}`);
  g.traits = g.traits || [];
  if (g.band) { const add = growMan(s, g); log(s, `🌟 ${g.name}의 레벨이 올랐습니다 — ${Object.entries(add).map(([k, v]) => `${STAT_NAME[k]} +${v}`).join(' · ')} (게임 종료 후에도 유지)`, 'info', [g.nation]); }
  const opts = g.band && !s.handGens && g.traits.length >= 3 ? g.traits.filter(([, t]) => t < 3).map(([k, t]) => [k, t + 1, true]) : meritOptions(s, g, rng); // 내 장수단: 익힌(옥으로 산) 특성은 저절로 바뀌지 않음 — 셋이 찼으면 등급만 오름
  if (!opts.length) return;
  if (!s.spectator && g.nation === s.playerId && !s.handGens) { learn(s, g, opts); return; }
  if (!s.spectator && g.nation === s.playerId) {
    s.traitOffers = [...(s.traitOffers || []), { gid: g.id, opts, lv: g.meritLv, turn: s.turn }];
    log(s, `✨ ${g.name}이(가) 공적 ${stepsOf(g)[g.meritLv - 1] / 10000}만을 넘어 새 특성을 고를 수 있습니다 (할 일 목록)`, 'info', [g.nation]);
    return;
  }
  autoPick(g, opts);
}
// 알아서 고르기: 올리기가 있으면 가장 높은 등급이 되는 것, 없으면 새 특성 (가득 차면 가장 낮은 것과 바꿈)
function autoPick(g, opts) {
  const up = opts.filter((o) => o[2]).sort((a, b) => b[1] - a[1])[0];
  const pick = up || opts[0];
  applyPick(g, pick, g.traits.length >= 3 && !pick[2] ? g.traits.reduce((a, b, i) => (b[1] < g.traits[a][1] ? i : a), 0) : null);
}

// 내 장수가 알아서 익힘: 등급이 오르는 값 × 그 장수·지도에 어울리는 정도가 가장 큰 것. 셋이 찼으면 가장 값싼 것을 잊는데, 그래도 손해면 그대로 둠
export function pickFor(s, g, opts) {
  const V = [0, 2, 4, 7], fit = (k) => (T14[k] ? traitFit(g, k) * (s.traitW?.[k] ?? 1) : 0), own = g.traits || [], cheap = own.length < 3 ? null : own.reduce((a, x, i) => (V[x[1]] * fit(x[0]) < V[own[a][1]] * fit(own[a][0]) ? i : a), 0);
  let best = null, bv = 0.01;
  for (const o of opts) {
    const [k, t, up] = o, has = own.find(([x]) => x === k); if (up ? !has || has[1] >= t : has) continue; // 먼저 고른 것 때문에 이미 가진 특성·등급이 된 후보는 뺌
    const v = up ? (V[t] - V[has[1]]) * fit(k) : V[t] * fit(k) - (cheap === null ? 0 : V[own[cheap][1]] * fit(own[cheap][0])); if (v > bv) { bv = v; best = o; }
  }
  return best && [best, best[2] ? null : cheap];
}
function learn(s, g, opts) {
  g.traits = g.traits || []; const q = pickFor(s, g, opts); if (!q) return false; const old = q[1] === null ? null : g.traits[q[1]];
  applyPick(g, q[0], q[1]); log(s, `✨ ${g.name}이(가) ${old ? `「${traitName(old)}」 대신 ` : ''}「${traitName(q[0])}」을(를) 습득했습니다`, 'info', [g.nation]); return true;
}
// 내 장수의 밀린 제안을 모두 알아서
export function answerAll(s, only = null) { // only: 이 장수들 것만
  let n = 0; const L = (s.traitOffers || []).filter((o) => !only || only.includes(o.gid));
  for (const o of L) { const g = s.generals[o.gid]; if (g && g.status === 'active' && g.nation === s.playerId && learn(s, g, offerOpts(o))) n++; }
  s.traitOffers = (s.traitOffers || []).filter((o) => !L.includes(o));
  return { ok: true, msg: n ? `장수들이 특성 ${n}개를 습득했습니다` : '더 나은 특성이 없습니다' };
}

function applyPick(g, [k, t, up], forget) {
  if (up) { const tr = g.traits.find(([x]) => x === k); if (tr) tr[1] = Math.max(tr[1], t); return; }
  if (g.traits.length < 3) { g.traits.push([k, t]); return; }
  if (forget === null || forget === undefined) return;
  g.traits = g.traits.map((x, i) => (i === forget ? [k, t] : x));
}

// 예전 저장의 제안({gid, trait})을 새 꼴로
export const offerOpts = (o) => o.opts || (o.trait ? [[o.trait[0], o.trait[1], false]] : []);

// 내 장수 제안 처리: pick = 고른 후보 번호, forget = 잊을 특성 번호(가득 찼을 때), pick이 null이면 이번엔 건너뜀
export function answerOffer(s, gid, pick, forget) {
  const o = (s.traitOffers || []).find((x) => x.gid === gid);
  if (!o) return { ok: false, msg: '고를 특성이 없습니다.' };
  const g = s.generals[gid];
  s.traitOffers = s.traitOffers.filter((x) => x !== o);
  if (!g || pick === null || pick === undefined) return { ok: true, msg: `${g?.name || '장수'}은(는) 이번 특성을 고르지 않았습니다` };
  const opt = offerOpts(o)[pick];
  if (!opt) return { ok: false, msg: '없는 후보입니다.' };
  const old = forget !== null && forget !== undefined ? g.traits[forget] : null;
  applyPick(g, opt, forget);
  return { ok: true, msg: opt[2] ? `${g.name}의 「${opt[0]}」이(가) ${TIER[opt[1]]}로 강화되었습니다` : old ? `${g.name}이(가) 「${traitName(old)}」 대신 「${traitName(opt)}」을(를) 습득했습니다` : `${g.name}이(가) 새 특성 「${traitName(opt)}」을(를) 습득했습니다` };
}

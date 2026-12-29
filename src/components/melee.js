// 지도 위 싸움의 움직임: 하루 결과(s.fx)를 「누가 누구를 언제 들이받는지」로 풀어, 부대와 성이 얼마나 밀렸는지(off)와
// 불꽃·돌가루·숫자·소리·진동이 나올 때를 정함. 그리는 쪽(Hex14)은 매 장면 off()만 물어봄
import { impact, slam, volley, popText, shakeMap, burst, ringFx, bolt, flash } from '../gl/fx.js';
import { view } from '../gl/css.js';

const cl = (t, a = 0, b = 1) => Math.max(a, Math.min(b, t)), out = (t) => 1 - (1 - cl(t)) ** 3;
const MO = new Map(), CAP = new Map(), REP = new Map(); let GH = [], FI = [], end = 0;
export const meleeLive = (now) => now < end;
const add = (key, m) => { let l = MO.get(key); if (!l) MO.set(key, (l = [])); l.push(m); end = Math.max(end, m.t + m.F + m.B); };
// 지금 얼마나 밀렸나: [x, y (칸 크기 단위), 하얗게 번쩍임 0~1, 눌림 0~1, 내달리는 빠르기 0~1]. 가만히 있으면 null
export function off(key, now) {
  const l = MO.get(key); if (!l) return null; let x = 0, y = 0, w = 0, q = 0, v = 0, on = false; const z = view.reduce ? 0.35 : 1;
  for (const m of l) {
    const u = now - m.t; if (u > m.F + m.B) continue; on = true; if (u < -m.L) continue; let f = 0;
    if (m.go) { // 들이받는 쪽: 살짝 물러섰다가 내달리고, 부딪힌 채 멈칫한 뒤 튕겨 돌아옴
      if (u < 0) { const a = 1 + u / m.L; if (a < 0.4) f = -0.24 * Math.sin((a / 0.4) * 1.571); else { const b = (a - 0.4) / 0.6; f = -0.24 + 1.24 * b ** 2.3; v = Math.max(v, b); } }
      else if (u < m.F) { f = 1; v = Math.max(v, 1 - u / m.F); } else { const b = (u - m.F) / m.B; f = (1 - b) ** 2 * Math.cos(b * 4.4); }
    } else if (m.jit) { if (u < 0) continue; const a = m.jit * Math.exp(-u / 95); x += Math.cos(u * 0.12) * a * z * (m.x < 0 ? -1 : 1); y += Math.sin(u * 0.17) * a * 0.5 * z; w = Math.max(w, 0.62 * cl(1 - u / 95)); continue; } // 성: 좌우로 덜컹
    else { if (u < 0) continue; if (u < m.F) { f = 0.16 * Math.sin(u * 0.8); w = q = 1; } else { const b = (u - m.F) / m.B; f = b < 0.2 ? out(b / 0.2) : (1 - (b - 0.2) / 0.8) ** 2; w = Math.max(w, 1 - (u - m.F) / 85); q = Math.max(q, 1 - (u - m.F) / 170); } } // 맞은 쪽: 하얗게 번쩍 → 밀려남
    x += m.x * m.R * f * z; y += m.y * m.R * f * z;
  }
  return on ? [x, y, cl(w) * (view.reduce ? 0.4 : 1), cl(q), cl(v)] : null;
}
export const jolting = (now) => { const r = []; for (const [k, l] of MO) if (k[0] === 'c' && l.some((m) => now < m.t + m.F + m.B)) r.push(+k.slice(1)); return r; }; // 덜컹거리는(곧 덜컹거릴) 성들
export const heldBy = (id, now) => { const c = CAP.get(id); return c && now < c.t ? c.was : undefined; }; // 부딪히기 전까지는 옛 주인 색
export const ghosts = (now) => (GH.length ? (GH = GH.filter((h) => now < h.t1)) : GH); // 오늘 사라진 부대: 성으로 뛰어드는 모습 · 튕겨 나가며 흩어지는 모습
export const blazes = (now) => (FI.length ? (FI = FI.filter((h) => now < h.t1)) : FI); // 화계로 타오르는 칸
export const resetMelee = () => { MO.clear(); CAP.clear(); REP.clear(); GH = []; FI = []; end = 0; };

const MINE = [255, 202, 92, 1], HURT = [255, 104, 72, 1], PALE = [236, 214, 176, 1], NUM = { win: [255, 220, 84, 1], hurt: [255, 112, 92, 1], far: [238, 230, 214, 1] };
const FIRE = { col: [255, 190, 90, 1], col2: [255, 84, 34, 1] }, WATER = { col: [150, 210, 240, 1], col2: [50, 120, 180, 1] }, SNOW = { col: [255, 255, 255, 1], col2: [190, 215, 240, 1] }, SPARK = { col: [215, 225, 255, 1], col2: [120, 150, 255, 1] };
const powOf = (n) => cl(0.5 * Math.log10(Math.max(1, n) / 120)); // 피해 120명 0 · 1,200명 0.5 · 1.2만 명 1
const SHOT = /사격|신궁|백보|철포|학익|트라팔|비도/; // 쏘는 전법

// o: grid, pid, old(어제 모습), t0·dur(하루 움직임의 시작과 길이), at(칸→화면 자리 함수), seen(보이는 칸), spectator, still(움직임 끔)
// 돌려주는 것: cues 소리·진동 [{t(ms 뒤), k, tile, g, b}] · capAt(칸) 그 성이 떨어지는 때(ms 뒤) · extra 이 날을 더 붙들 시간
export function stage(s, { prevTiles, ownBefore }, o) {
  const { grid, pid, old, t0, dur, at, seen, spectator, still } = o, E = s.fx || [], pn = performance.now(), fast = dur < 260 ? 0.62 : 1, cues = []; let extra = 0;
  for (const [k, l] of MO) { const r = l.filter((m) => pn < m.t + m.F + m.B); if (r.length) MO.set(k, r); else MO.delete(k); } for (const [k, c] of CAP) if (pn > c.t) CAP.delete(k);
  if (!E.length && prevTiles.size === s.units.length) return { cues, capAt: () => 0, extra };
  const T = (t) => t0 + t - pn, day = s.turn * 10 + s.day, isMe = (n) => n === pid || !!spectator, cen = (t) => grid.center(t);
  const vec = (a, b) => { const [ax, ay] = cen(a), [bx0, by] = cen(b), bx = grid.wrap ? bx0 + Math.round((ax - bx0) / grid.period) * grid.period : bx0, l = Math.hypot(bx - ax, by - ay) || 1; return [(bx - ax) / l, (by - ay) / l, l / grid.size]; };
  const between = (a, b, f, up = 0) => { const A = at(a), B = at(b); return () => { const p = A(), q = B(); return p && q && [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f - up * q[2], q[2]]; }; }, over = (t, up) => { const A = at(t); return () => { const p = A(); return p && [p[0], p[1] - up * p[2], p[2]]; }; };
  // ── 누가 어디 있었나 ──
  const live = new Map(s.units.map((u) => [u.id, u])), byT = new Map(s.units.map((u) => [u.tile, u])), oldU = new Map((old?.units || []).map((u) => [u.id, u])), gone = [];
  const routs = new Map(E.filter((e) => e.type === 'rout').map((e) => [e.id, e]));
  for (const [id, t] of prevTiles) if (!live.has(id)) { const u = oldU.get(id), r = routs.get(id); if (!u) continue; const tile = r ? r.tile : t; gone.push({ u, tile, from: t, r }); if (!byT.has(tile)) byT.set(tile, u); }
  const casT = new Map(s.castles.map((c) => [c.tile, c])), fortT = new Map((s.forts || []).map((f) => [f.tile, f])), caps = new Set(E.filter((e) => e.type === 'capture').map((e) => e.tile));
  const moved = (u) => u && prevTiles.get(u.id) !== undefined && prevTiles.get(u.id) !== (live.has(u.id) ? u.tile : routs.get(u.id)?.tile ?? u.tile);
  // ── 칸마다 피해를 하나로 ──
  const hurt = new Map(); for (const e of E) if (e.type === 'hit') { const h = hurt.get(e.tile) || { n: 0, chip: 0, wall: false }; h.n += e.amt; h.chip += e.chip || 0; h.wall = h.wall || !!e.wall; hurt.set(e.tile, h); }
  // ── 맞붙은 짝 ──
  const pairs = new Map();
  for (const e of E) if (e.type === 'clash') { const k = e.a < e.b ? `${e.a}|${e.b}` : `${e.b}|${e.a}`, q = pairs.get(k); if (q) { if (q.a !== e.a) q.both = true; } else pairs.set(k, { a: e.a, b: e.b, both: false }); }
  for (const e of E) if (e.type === 'tactic' && e.to != null && e.kind) { const k = e.tile < e.to ? `${e.tile}|${e.to}` : `${e.to}|${e.tile}`, q = pairs.get(k); if (q) { q.tac = e; if (q.a !== e.tile) [q.a, q.b] = [q.b, q.a]; e.done = true; } }
  const L = [...pairs.values()].map((P) => {
    const ua = byT.get(P.a), c = casT.get(P.b), ub = c && !byT.get(P.b) ? null : c && ua?.order?.kind === 'castle' ? null : byT.get(P.b), cas = !ub && c, fort = !ub && !cas && fortT.get(P.b), na = ua?.nation, nb = ub ? ub.nation : cas ? ownBefore[c.id] : fort?.owner, h = hurt.get(P.b) || { n: 0, chip: 0 };
    const pow = cas ? cl(0.42 * Math.log10(Math.max(1, h.n + h.chip * 3) / 70)) : powOf(h.n);
    return { ...P, ua, ub, cas, fort, h, pow: cl(pow + (P.tac ? 0.22 : 0)), mine: isMe(na) || isMe(nb), my: na === pid, lose: nb === pid, vis: seen(P.a) || seen(P.b), key: cas ? 'c' + c.id : ub ? 'u' + ub.id : 'f' + (fort?.id ?? P.b), cap: cas && caps.has(P.b) };
  }).filter((P) => P.vis);
  L.sort((x, y) => y.mine - x.mine || !!y.tac - !!x.tac || y.cap - x.cap || y.pow - x.pow);
  // ── 부딪히는 때: 오늘 다가온 부대는 도착하면서, 붙어 있던 부대는 하루 가운데쯤. 한 곳을 여럿이 치면 퍽·퍽·퍽 ──
  const sites = new Map(), last = new Map(); let rich = 0;
  for (const P of L) {
    let S = sites.get(P.key); if (!S) sites.set(P.key, (S = { n: 0, i: sites.size, num: false }));
    const come = moved(P.ua) || moved(P.ub), rk = `${P.ua?.id}>${P.key}`, R0 = REP.get(rk), rep = R0 && day - R0.d <= 1 ? R0.n + 1 : 1; if (REP.size > 2000) REP.clear(); REP.set(rk, { d: day, n: rep });
    const L0 = (P.tac ? 250 : 165) * fast, t = still ? 0 : (come ? dur * 0.94 : Math.max(L0, Math.min(dur * 0.5, 210))) + (P.tac ? 120 : 0) + S.n++ * 72 * fast + Math.min(S.i, 4) * 38 * fast, F = still ? 0 : (P.mine ? 42 + 58 * P.pow + (P.tac || P.cap ? 45 : 0) : 40) * fast;
    P.t = t; P.F = F; last.set(P.b, Math.max(last.get(P.b) || 0, t + F)); if (P.both) last.set(P.a, Math.max(last.get(P.a) || 0, t + F));
    const [dx, dy] = vec(P.a, P.b), shot = P.tac && (SHOT.test(P.tac.text) || P.tac.kind === 'fire' || P.tac.kind === 'rock' || P.tac.kind === 'water'), eng = P.cas && P.ua?.siege, far = shot || eng;
    // 움직임
    if (!still) {
      if (P.ua) { add('u' + P.ua.id, { t: t0 + t, L: L0, F, B: 300 * fast, x: far ? -dx : dx, y: far ? -dy : dy, R: far ? 0.2 : P.cas ? 0.85 : P.both ? 0.5 : 0.72, go: true }); if (P.both) add('u' + P.ua.id, { t: t0 + t, L: 0, F, B: 340 * fast, x: -dx, y: -dy, R: 0.12 + 0.4 * powOf(hurt.get(P.a)?.n || 0) }); }
      if (P.ub) { if (P.both && !shot) add('u' + P.ub.id, { t: t0 + t, L: L0, F, B: 300 * fast, x: -dx, y: -dy, R: 0.4, go: true }); add('u' + P.ub.id, { t: t0 + t, L: 0, F, B: 380 * fast, x: dx, y: dy, R: 0.2 + 0.62 * P.pow }); }
      if (P.cas) add('c' + P.cas.id, { t: t0 + t, L: 0, F: 0, B: 420, x: dx, y: dy, R: 0, jit: (P.cap ? 0.55 : 0.12 + 0.26 * P.pow) * (rep > 2 ? 0.7 : 1) });
    }
    const big = P.mine && rich < 7, amp = rep > 2 ? 0.55 : 1, p = P.cas ? between(P.a, P.b, 0.62, 12) : between(P.a, P.b, P.both ? 0.5 : 0.66, 9), col = P.my || (spectator && P.mine) ? MINE : P.lose ? HURT : PALE;
    if (rich < 12) { // 부딪힌 자리의 빛과 먼지
      rich++; if (shot && P.tac.kind !== 'water' && P.tac.kind !== 'rock') volley(at(P.a), over(P.b, 8), { n: P.tac.kind === 'fire' ? 7 : 14, kind: P.tac.kind === 'fire' ? 'fire' : 'arrow', wait: T(t - 250 * fast), fly: 250 * fast, spread: 30, gap: 110, arc: 74 });
      if (eng) volley(over(P.a, 14), over(P.b, 16), { n: P.pow > 0.5 ? 2 : 1, kind: 'stone', wait: T(t - 280 * fast), fly: 280 * fast, arc: 92, gap: 70, spread: 16 });
      impact(p, { dir: [dx, dy], pow: big ? P.pow : P.pow * 0.5, col, stone: P.cas || P.fort ? (P.h.wall ? 1 : 0) : 0, hold: F, wait: T(t), cut: big && !P.cas && !P.fort && !shot && P.pow > 0.36, small: !big });
      if (P.cas && big && rep < 4 && !P.cap) volley(over(P.b, 26), at(P.a), { n: 4, wait: T(t + 60), fly: 220, arc: 34, spread: 24, gap: 80 }); // 성에서 쏘는 화살
    }
    if (big && (P.pow > 0.3 || P.tac)) shakeMap((1.3 + 4.4 * P.pow) * amp * (P.tac ? 1.35 : 1), 220 + 150 * P.pow, { wait: T(t), dir: [dx, dy], zoom: P.tac || P.pow > 0.8 ? 0.012 : 0 });
    if (P.mine || rich <= 3) cues.push({ t: T(t), k: P.cas || P.fort ? (eng ? 'stoneHit' : P.h.wall ? 'ram' : 'bump') : P.pow > 0.62 || P.tac ? 'smash' : 'bump', tile: P.b, g: (P.mine ? 0.72 + 0.4 * P.pow : 0.3) * (rep > 3 ? 0.75 : 1), b: !P.mine ? 0 : P.tac || P.pow > 0.7 ? 3 : P.pow > 0.34 && rep < 3 ? 2 : rep < 2 ? 1 : 0, mine: P.mine, war: true });
    // 숫자: 여럿이 친 곳은 마지막 한 방에 합쳐서
    P.S = S;
    if (P.mine && shot && P.tac.kind !== 'water' && P.tac.kind !== 'rock') cues.push({ t: T(t - 250 * fast), k: 'arrow', tile: P.b, g: 0.9, b: 0, mine: true, war: true }); else if (P.mine && P.tac) cues.push({ t: T(t - L0), k: 'windup', tile: P.a, g: 1, b: 0, mine: true, war: true });
    if (P.tac) tactic(P.tac, P, T(t - L0), T(t + F * 0.5), big); if (P.tac && P.mine) extra = Math.max(extra, 190);
  }
  const shown = new Set(), number = (tile, n, t, who, dx = 0) => { if (n < (who === 'far' ? 300 : 30)) return; const w = powOf(n), far = who === 'far'; popText(over(tile, 14), `−${n.toLocaleString()}`, { col: NUM[who], fs: Math.round(far ? 10 + 4 * w : 12.5 + 19 * w), wait: T(t), life: far ? 900 : 1050 + 350 * w, rise: 18 + 10 * w, dy: -22 - 8 * w, dx, tilt: far ? 0 : dx * 0.004 }); };
  for (const P of L) for (const [tile, nat, side] of [[P.b, P.ub ? P.ub.nation : P.cas ? ownBefore[P.cas.id] : P.fort?.owner, 1], [P.a, P.ua?.nation, -1]]) {
    const h = hurt.get(tile); if (!h || shown.has(tile)) continue; shown.add(tile); const foe = tile === P.b ? P.ua?.nation : P.ub?.nation ?? (P.cas ? ownBefore[P.cas.id] : null);
    number(tile, h.n, (tile === P.b ? P.S.n ? last.get(tile) - P.F * 0.8 : P.t : P.t + 70), nat === pid ? 'hurt' : isMe(nat) || isMe(foe) ? 'win' : 'far', vec(P.a, P.b)[0] * 12 * side);
  }
  // ── 짝이 없는 일: 망루 화살 · 함정 · 번진 불 · 벼락 · 간파 · 협공 ──
  let nb = 0; const mid = still ? 0 : dur * 0.55;
  for (const e of E) {
    if (e.type === 'arrow' && (seen(e.a) || seen(e.b))) { volley(over(e.a, 24), over(e.b, 6), { n: 5, wait: T(mid - 230), fly: 230, arc: 46, gap: 80 }); const u = byT.get(e.b), [x, y] = vec(e.a, e.b); if (u && !still) add('u' + u.id, { t: t0 + mid, L: 0, F: 30, B: 260, x, y, R: 0.16 }); last.set(e.b, Math.max(last.get(e.b) || 0, mid)); if (isMe(u?.nation)) cues.push({ t: T(mid - 200), k: 'arrow', tile: e.b, g: 0.8, b: 0, mine: true, war: true }); }
    else if (e.type === 'tactic' && !e.done && seen(e.tile)) tactic(e, null, T(e.text === '협공!' ? last.get(e.tile) ?? mid : mid), T(mid + 60), isMe(e.nation) || (!!e.kind && isMe(byT.get(e.tile)?.nation)));
    else if (e.type === 'bolt' && seen(e.tile)) { const w = T(mid * 0.4 + nb++ * 170), p = at(e.tile), c = casT.get(e.tile); bolt(p, { wait: w }); flash([200, 215, 255, 1], 260, 0.22, 'over', w); burst(p, { ...SPARK, n: 30, size: 6, speed: 170, smoke: 4, wait: w + 60 }); impact(p, { pow: 0.9, stone: 1, col: SPARK.col, wait: w }); shakeMap(5, 320, { wait: w }); if (c && !still) add('c' + c.id, { t: pn + w, L: 0, F: 0, B: 420, x: 1, y: 0, R: 0, jit: 0.4 }); popText(over(e.tile, 40), e.text, { col: [214, 226, 255, 1], fs: 22, ff: true, wait: w, life: 1500 }); cues.push({ t: w, k: 'smash', tile: e.tile, g: 1, b: 2, mine: true, war: true }); last.set(e.tile, mid * 0.4 + nb * 170); }
    else if (e.type === 'flee' && seen(e.tile) && (e.nation === pid || isMe(byT.get(e.tile)?.nation) || L.some((P) => P.mine && (P.a === e.tile || P.b === e.tile)))) popText(over(e.tile, 34), '패주!', { col: e.nation === pid ? NUM.hurt : [255, 236, 200, 1], fs: 19, ff: true, wait: T((last.get(e.tile) ?? mid) + 130), life: 1400 });
  }
  for (const [tile, h] of hurt) if (!shown.has(tile) && seen(tile)) { const u = byT.get(tile), c = casT.get(tile), nat = u?.nation ?? (c ? ownBefore[c.id] : null); if (u && !still && !last.has(tile)) add('u' + u.id, { t: t0 + mid, L: 0, F: 50, B: 300, x: 0, y: 1, R: 0.2 }); number(tile, h.n, last.get(tile) ?? mid, nat === pid ? 'hurt' : 'far'); }
  // ── 오늘 사라진 부대 ──
  for (const g of gone) {
    const near = seen(g.tile) || seen(g.from); if (!near) continue;
    if (!g.r) { const c = g.u.order?.kind === 'castle' ? s.castles[g.u.order.id] : null; if (!c || still || grid.dist(g.from, c.tile) > 4) continue; const cp = caps.has(c.tile), t1 = cp ? last.get(c.tile) ?? dur * 0.7 : dur * 0.96; GH.push({ u: g.u, tile: g.from, to: c.tile, kind: 'enter', t0: cp ? t0 + t1 - Math.min(t1, 230) : t0, t1: t0 + t1 }); end = Math.max(end, t0 + t1); continue; }
    const P = L.find((q) => q.ub?.id === g.u.id) || L.find((q) => q.ua?.id === g.u.id), d = P ? vec(P.a, P.b) : g.r.foe != null ? vec(g.r.foe, g.tile) : [0, -1], sg = P && P.ua?.id === g.u.id ? -1 : 1, t = last.get(g.tile) ?? mid, me = g.u.nation === pid, big = me || !!spectator || !!P?.mine;
    GH.push({ u: g.u, tile: g.tile, kind: 'rout', x: d[0] * sg, y: d[1] * sg, t0: t0 + t, t1: t0 + t + 760, big }); MO.delete('u' + g.u.id); if (P) add('u' + g.u.id, { t: t0 + P.t, L: 0, F: P.F, B: 1, x: 0, y: 0, R: 0 }); end = Math.max(end, t0 + t + 760);
    slam(over(g.tile, 6), { wait: T(t), r: big ? 74 : 44, smoke: big ? 4 : 2, rocks: 0, soot: false, col: me ? HURT : MINE }); if (big) { popText(over(g.tile, 30), '전멸!', { col: me ? NUM.hurt : NUM.win, fs: 27, ff: true, wait: T(t + 60), life: 1500, tilt: -0.06, rise: 14 }); shakeMap(5.5, 340, { wait: T(t), dir: [d[0] * sg, d[1] * sg], zoom: 0.02 }); cues.push({ t: T(t), k: 'smash', tile: g.tile, g: 1.1, b: 3, mine: true }); extra = Math.max(extra, 180); }
  }
  // ── 성이 떨어지는 때: 마지막으로 들이받은 순간 ──
  const capT = new Map(); s.castles.forEach((c, i) => { if (ownBefore[i] !== c.owner) { const t = last.get(c.tile) ?? (still ? 0 : dur * 0.5); capT.set(c.tile, T(t)); if (last.has(c.tile)) CAP.set(c.id, { t: t0 + t, was: ownBefore[i] }); if (c.owner === pid || ownBefore[i] === pid) extra = Math.max(extra, 420); } });
  return { cues, capAt: (tile) => capT.get(tile) ?? 0, extra: still ? 0 : extra * fast };

  // 전법: 이름은 힘을 모을 때(w0), 그 전법만의 모습은 부딪힐 때(w1)
  function tactic(e, P, w0, w1, big) {
    const k = e.kind, txt = e.text, me = e.nation === pid, tgt = e.to ?? e.tile, p = over(tgt, 4), col = txt === '협공!' ? [255, 168, 74, 1] : e.unique ? [255, 150, 226, 1] : /간파/.test(txt) ? [170, 214, 255, 1] : e.trap ? [255, 150, 110, 1] : [255, 228, 120, 1];
    popText(over(e.tile, 34), txt, { col, fs: e.unique ? 25 : big ? 20 : 15, ff: true, wait: w0, life: e.unique ? 1900 : 1450, rise: 16, tilt: -0.04 }); if (!big && !P?.mine && !me) return;
    if (k === 'fire') { burst(p, { ...FIRE, n: 40, smoke: 6, dur: 1400, wait: w1 }); ringFx(p, { ...FIRE, r: 105, dur: 430, w: 0.11, wait: w1 }); FI.push({ tile: tgt, t0: pn + w1 - 30, t1: pn + w1 + 1500 }); for (const t of grid.nb[tgt]) if (hurt.has(t) && byT.get(t)?.nation === byT.get(tgt)?.nation) FI.push({ tile: t, t0: pn + w1 + 120, t1: pn + w1 + 1300, s: 0.7 }); end = Math.max(end, pn + w1 + 1500); cues.push({ t: w1, k: 'fire', tile: tgt, g: 1, b: 0, mine: true }); }
    else if (k === 'water') { burst(p, { ...WATER, n: 48, size: 8, speed: 190, dur: 1300, grav: 300, wait: w1 }); ringFx(p, { col: [120, 190, 235, 1], r: 130, dur: 1000, wait: w1 }); ringFx(p, { col: [190, 230, 250, 1], r: 90, dur: 800, wait: w1 + 130 }); }
    else if (k === 'snow') { burst(p, { ...SNOW, n: 44, size: 6, speed: 130, dur: 1500, grav: 60, wait: w1 }); ringFx(p, { col: [235, 245, 255, 1], r: 95, wait: w1 }); }
    else if (k === 'rock') { volley(over(tgt, 150), p, { n: 6, kind: 'stone', wait: w1 - 260, fly: 260, arc: 0, spread: 54, gap: 150 }); for (let i = 0; i < 3; i++) impact(over(tgt, 2), { pow: 0.6, stone: 1, hold: 20, wait: w1 + i * 60 }); }
    else if (k === 'dig') { for (let i = 0; i < 3; i++) impact(over(tgt, 2 + i * 5), { pow: 0.75, stone: 1, hold: 20, wait: w1 + i * 90 }); burst(p, { col: [196, 176, 146, 1], col2: [120, 102, 82, 1], n: 34, size: 7, smoke: 7, speed: 120, dur: 1300, grav: 220, wait: w1 }); shakeMap(4.5, 380, { wait: w1 }); cues.push({ t: w1 + 60, k: 'ram', tile: tgt, g: 1, b: 2, mine: true }); } // 땅굴: 성벽 밑이 꺼지며 흙먼지가 솟음
    else if (k === 'guard') { ringFx(over(e.tile, 6), { col: [150, 200, 255, 1], r: 58, dur: 1000, w: 0.32, wait: w0 }); ringFx(over(e.tile, 6), { col: [210, 232, 255, 1], r: 40, dur: 800, w: 0.2, wait: w0 + 110 }); }
    else if (k === 'cheer' || k === 'scare' || k === 'shout') { const c = k === 'cheer' ? [255, 220, 130, 1] : [225, 110, 90, 1]; for (let i = 0; i < 3; i++) ringFx(over(e.tile, 6), { col: c, r: 150 - i * 30, dur: 950, wait: w0 + i * 120 }); if (k === 'shout') shakeMap(4, 420, { wait: w0 }); }
    else if (k === 'atk' && P && !SHOT.test(txt)) burst(at(P.a), { col: [226, 204, 160, 1], col2: [180, 150, 104, 1], n: 10, smoke: 3, speed: 70, dur: 700, wait: w0 + 90 }); // 박차고 나가는 흙먼지
    else if (e.trap) { impact(p, { pow: 0.8, stone: 1, wait: w1 }); burst(p, { col: [190, 170, 150, 1], col2: [120, 100, 90, 1], n: 20, smoke: 6, dur: 1100, wait: w1 }); shakeMap(4, 300, { wait: w1 }); cues.push({ t: w1, k: 'ram', tile: tgt, g: 1, b: 2, mine: true }); }
    else if (/간파/.test(txt)) ringFx(over(e.tile, 6), { col: [150, 190, 255, 1], r: 60, dur: 800, wait: w0 });
  }
}

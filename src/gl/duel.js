// 일기토: 화면 전체를 쓰는 맞대결. 시각표(duelPlan)를 먼저 짜 두고, 지금 시각 하나로 자리·기울기·빛을 모두 셈해 WebGL로 그림
import { view, color } from './css.js';
import { line } from './paint.js';
import { fontOf, textW } from './text.js';
import { cutout } from '../game/portrait.js';
import { weaponOf, drawWeapon, LONG } from './weapon.js';
import { gfx } from '../gfx.js';
import { pref } from '../prefs.js';

const NO = [0, 0, 0, 0], SOLID = [0, 0, 0, 1], ID = [1, 0, 0, 1, 0, 0], WHITE = [255, 255, 255, 1], INK = [0, 0, 0, 1];
const cl = (t, a = 0, b = 1) => Math.max(a, Math.min(b, t)), out = (t) => 1 - (1 - cl(t)) ** 3, io = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, back = (t) => { t = cl(t) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; };
const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
const at = (x, y, r = 0, sx = 1, sy = sx) => { const c = Math.cos(r), s = Math.sin(r); return [c * sx, s * sx, -s * sy, c * sy, x, y]; };
const rnd = (seed) => { let h = (seed * 2654435761) >>> 0; return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
const D2R = Math.PI / 180;

// ── 시각표(ms): 소개 → 합마다 작은 한 방, 되받아치는 큰 한 방 → 마지막 일격 → 승부 ──
export function duelPlan(d, pid) {
  const me = d.bn === pid && d.an !== pid ? 1 : 0, n = d.rounds.length, Q = !!d.quick, T0 = Q ? 640 : 1300, blows = [], marks = []; let t = T0;
  for (let i = Q ? n - 1 : 0; i < n; i++) {
    const a = d.rounds[i], b = i ? d.rounds[i - 1] : [100, 100], got = [Math.max(0, b[0] - a[0]), Math.max(0, b[1] - a[1])], last = i === n - 1, win = !last ? null : d.winner ? (d.winner === d.a ? 0 : 1) : -1;
    const v2 = last && win >= 0 ? 1 - win : got[1] >= got[0] ? 1 : 0, v1 = 1 - v2, both = last && win < 0; // v2: 나중에(크게) 맞는 쪽. 마지막 합은 진 쪽
    marks.push({ at: t, n: i + 1, got, last });
    const one = (when, v, o) => blows.push({ at: when, v, by: 1 - v, dmg: got[v], hp0: b[v], hp1: a[v], crit: got[v] >= 30, seed: i * 2 + (v === v2 ? 1 : 0) + 1, slow: 0, ...o });
    if (both) { t += 660; for (const v of [0, 1]) one(t, v, { W: 330, D: 110, F: 190, ko: true, slow: 200, twin: true }); continue; }
    const slow = last ? 260 : got[v2] >= 30 ? 220 : 0, t1 = t + 290, t2 = t1 + 390 + slow;
    one(t1, v1, { W: 150, D: 85, F: got[v1] >= 30 ? 90 : 55 }); one(t2, v2, { W: 160 + slow, D: last ? 110 : 90, F: last ? 190 : slow ? 145 : 85, ko: last, slow });
    t = last ? t2 : t2 + (slow ? 640 : 520);
  }
  return { d, me, T0, blows, marks, ko: t, show: t + (Q ? 760 : 1040), total: t + (Q ? 1900 : 2900), quick: Q };
}

// ── 자리 ──
function layout(W, H) {
  const P = H > W * 1.05, sat = view.sat || 0, sab = view.sab || 0, L = {};
  if (P) { L.S = Math.min(W * 0.88, H * 0.4); L.home = [[W * 0.335, H * 0.635], [W * 0.665, H * 0.322]]; L.pw = Math.min(W * 0.62, 330); L.plate = [[W - L.pw - 12 - (view.sar || 0), H - sab - 152], [12 + (view.sal || 0), sat + 12]]; L.msg = [W / 2, H - sab - 46]; L.end = [W * 0.5, H * 0.40]; L.txt = H * 0.70; }
  else { L.S = Math.min(H * 0.92, W * 0.37); L.home = [[W * 0.265, H * 0.60], [W * 0.735, H * 0.56]]; L.pw = Math.min(W * 0.36, 380); L.plate = [[14 + (view.sal || 0), sat + 10], [W - L.pw - 14 - (view.sar || 0), sat + 10]]; L.msg = [W / 2, H - sab - 34]; L.end = [W * 0.5, H * 0.50]; L.txt = H * 0.80; }
  const dx = L.home[1][0] - L.home[0][0], dy = L.home[1][1] - L.home[0][1]; L.dist = Math.hypot(dx, dy); L.dir = [dx / L.dist, dy / L.dist]; L.ang = Math.atan2(dy, dx); L.P = P; return L;
}
// 두 장수와 무기를 한 장에 구움
function bake(g, S, L) {
  const D = view.dpr, F = Math.min(960, Math.round(L.S * D)), Ww = F * 2, Wh = Math.round(Ww * 0.1), key = `${S.id}|${F}|${g.boot}`; S.uv = [];
  const H = F + Wh * 2 + 4, K = (x, y, w, h) => [(x + 1) / Ww, (y + 1) / H, (x + w - 1) / Ww, (y + h - 1) / H];
  g.sheet(key, Ww, H, (x) => { S.who.forEach((q, i) => { try { x.drawImage(cutout(q.gen, q.hex, F), i * F, 0); } catch (e) { console.error(e); } x.save(); x.translate(Ww * 0.0, F + 2 + i * (Wh + 2)); x.beginPath(); x.rect(0, 0, Ww / 2, Wh); x.clip(); drawWeapon(x, Ww / 2, Wh, q.wp, q.hex); x.restore(); }); });
  S.fig = [K(0, 0, F, F), K(F, 0, F, F)]; S.wuv = [K(0, F + 2, Ww / 2, Wh), K(0, F + 4 + Wh, Ww / 2, Wh)]; S.key = key;
}
const OUT = (c, w = 2) => [[w, 0], [-w, 0], [0, w], [0, -w], [w * 0.7, w * 0.7], [-w * 0.7, w * 0.7], [w * 0.7, -w * 0.7], [-w * 0.7, -w * 0.7], [0, w * 2]].map(([x, y]) => ({ x, y, blur: 0, col: c }));
const DARK = OUT([24, 8, 4, 1]), DARK3 = OUT([24, 8, 4, 1], 3), THIN = OUT([10, 6, 4, 0.95], 1);
// 긴 글을 폭에 맞춰 낱말 단위로 나눔
const wrap = (s, fs, fw, w) => { const f = fontOf(fs, fw, false, false), o = []; let l = ''; for (const q of s.split(' ')) { const n = l ? `${l} ${q}` : q; if (l && textW(f, n) > w) { o.push(l); l = q; } else l = n; } if (l) o.push(l); return o; };

// S: { plan, who:[내 쪽(왼쪽 아래), 상대(오른쪽 위)] {name, sub, hex, gen, wp}, t0, id, msg:[합마다], end:[큰 글, 작은 글], won }
export function drawDuel(g, S, W, H, al, now) {
  const L = layout(W, H), PL = S.plan; if (!S.key || S.W !== W || S.H !== H || S.boot !== g.boot) { g.flush(); bake(g, S, L); S.W = W; S.H = H; S.boot = g.boot; if (S.t0 == null) { S.t0 = performance.now() + 16; S.onStart?.(); } }
  const t = Math.max(0, now - S.t0); if (t > PL.total) return; const RM = view.reduce, still = RM || !pref('shake', true), q = gfx().q, hot = RM ? 0.25 : 1, S0 = L.S, blows = PL.blows, slot = (side) => side ^ PL.me, cols = S.who.map((w) => S.rgb?.[w.hex] || ((S.rgb = S.rgb || {})[w.hex] = color(w.hex)));
  const kt = t - PL.ko, KF = blows.at(-1).F, tie = !PL.d.winner, loser = tie ? -1 : slot(PL.d.winner === PL.d.a ? 1 : 0), winner = tie ? -1 : 1 - loser;
  // ── 두 장수의 자세 ──
  const th = L.ang / D2R, SW = [{ rest: -78, wind: th - 88, hit: th, end: th + 62, px: -0.30 }, { rest: -102, wind: Math.max(-62, th + 12), hit: th - 180, end: th - 238, px: 0.30 }]; // 무기: 쉼·뒤로 당김·맞는 순간·휘두른 끝 (각도)
  const pose = [0, 1].map((i) => {
    const s = i ? -1 : 1, R = { x: L.home[i][0], y: L.home[i][1], r: 0, sx: 1, sy: 1, fl: 0, wa: SW[i].rest, wx: SW[i].px, gray: 0, al: 1, hitU: null, atk: null, ghost: [] };
    const e = i ? out((t - 130) / 300) : out((t - 60) / 300), far = (1 - e) * L.dist * 1.25; R.x -= s * L.dir[0] * far; R.y -= s * L.dir[1] * far; // 등장
    const br = RM ? 0 : Math.sin(t * 0.0042 + i * 2) * 0.006; R.sy += br; R.y += Math.sin(t * 0.0042 + i * 2) * -1.5;
    let f = 0; // 상대 쪽으로 나간 거리
    for (const b of blows) {
      const u = t - b.at; if (slot(b.by) === i) {
        if (u < -(b.W + b.D) || u > b.F + 620) continue; const B = L.dist * 0.17, X = L.dist * (b.twin ? 0.17 : b.ko ? 0.56 : b.crit ? 0.44 : 0.34), w = SW[i]; R.atk = u;
        if (u < -b.D) { const k = out((u + b.W + b.D) / (b.W * 0.8)); f -= B * k; R.r -= s * 0.10 * k; R.sx += 0.03 * k; R.sy -= 0.05 * k; R.wa = mix(w.rest, w.wind, k); }
        else if (u < 0) { const k = 1 + u / b.D; f += mix(-B, X, k * k); R.r += s * mix(-0.10, 0.12, k); R.sx -= 0.05 * k; R.sy += 0.07 * k; R.wa = mix(w.wind, w.hit, k ** 1.4); R.dash = k; }
        else if (u < b.F) { f += X; R.r += s * 0.12; R.wa = w.hit; R.dash = 1; }
        else { const k = u - b.F, z = out(k / 150), bk = b.ko ? 0 : io((k - 170) / 430); f += mix(X * (1 + 0.10 * z), 0, bk); R.r += s * mix(mix(0.12, 0.17, z), 0, bk); R.wa = mix(mix(w.hit, w.end, z), w.rest, bk); }
      } else {
        if (u < 0 || (u > b.F + 640 && !b.ko)) continue; const K = L.dist * (b.ko ? 0.30 : b.crit ? 0.27 : 0.12 + b.dmg * 0.003);
        if (R.hitU == null || u < R.hitU) { R.hitU = u; R.hb = b; }
        if (u < b.F) { if (!RM) { const j = (b.crit || b.ko ? 5 : 3) * (1 - u / b.F * 0.5); R.x += Math.sin(u * 0.55) * j; R.y += Math.cos(u * 0.71) * j * 0.6; } R.fl = Math.max(R.fl, b.ko ? 0 : cl(1.15 - u / b.F * 0.75)); R.sx += 0.04; R.sy -= 0.05; }
        else { const k = u - b.F, kn = b.ko ? out(k / 620) : k < 95 ? out(k / 95) : 1 - io((k - 95) / 470); f -= K * kn * hot; R.r -= s * (b.ko ? 0.10 : b.crit ? 0.20 : 0.11) * kn * hot; R.fl = Math.max(R.fl, cl(0.4 - k / 170)); R.sx += 0.05 * cl(1 - k / 120); R.sy -= 0.06 * cl(1 - k / 120); R.wa += s * 16 * kn; }
      }
    }
    R.x += s * L.dir[0] * f; R.y += s * L.dir[1] * f; return R;
  });
  // ── 카메라: 큰 한 방 앞에서 다가가고, 맞는 순간 확 당겨지며 흔들림 ──
  let zoom = 1, fx = W / 2, fy = H / 2, shx = 0, shy = 0, flash = 0, dim = 0, lines = 0, lineP = null, prep = 0;
  const contact = (b) => { const v = slot(b.v), s = v ? 1 : -1; return [L.home[v][0] - s * L.dir[0] * S0 * 0.13, L.home[v][1] - s * L.dir[1] * S0 * 0.13 - S0 * 0.06]; };
  for (const b of blows) {
    const u = t - b.at, big = b.ko || b.crit;
    if (b.slow && u < 0 && u > -(b.slow + b.D + 120)) { const k = io((u + b.slow + b.D + 120) / (b.slow + 60)), v = slot(b.by); prep = Math.max(prep, k); if (!RM) { zoom = Math.max(zoom, 1 + 0.11 * k); fx = mix(fx, L.home[v][0], 0.7 * k); fy = mix(fy, L.home[v][1], 0.7 * k); } dim = Math.max(dim, 0.55 * k); }
    if (u >= 0 && u < 620) {
      const p = contact(b), z = big ? 0.15 : 0.03 + b.dmg * 0.0016, k = u < b.F ? 1 : cl(1 - (u - b.F) / 260); if (!RM) { zoom = Math.max(zoom, 1 + z * k * k); if (k > 0.02) { fx = p[0]; fy = p[1]; } }
      const A = (b.ko ? 17 : b.crit ? 14 : 4 + b.dmg * 0.18) * cl(1 - u / (big ? 520 : 300)) ** 1.6 * (still ? 0 : 1); shx += Math.sin(u * 0.105 + b.seed) * A * L.dir[0] + Math.sin(u * 0.137) * A * 0.5; shy += Math.sin(u * 0.105 + b.seed) * A * L.dir[1] + Math.cos(u * 0.151) * A * 0.45;
      if (big) { lines = Math.max(lines, cl(1 - (u - b.F) / 220)); lineP = p; dim = Math.max(dim, u < b.F ? 0.6 : 0.6 * cl(1 - (u - b.F) / 300)); } if (!still && b.crit && !b.ko) flash = Math.max(flash, 0.34 * cl(1 - u / 90));
    }
  }
  if (t > 150 && t < 460) { const k = cl(1 - (t - 190) / 270); if (t >= 190 && !still) { shx += Math.sin(t * 0.12) * 9 * k * k; shy += Math.cos(t * 0.1) * 9 * k * k; } }
  const st = t - PL.show; if (st > 0 && st < 320 && !still) { const k = (1 - st / 320) ** 2; shx += Math.sin(st * 0.13) * 11 * k; shy += Math.cos(st * 0.11) * 11 * k; }
  const K = [zoom, 0, 0, zoom, fx - fx * zoom + shx, fy - fy * zoom + shy], KM = (M) => mul(K, M);
  // ── 바탕 ──
  const hp = [0, 1].map((i) => { let v = 100, w = 100, h = 0, f0 = blows.filter((b) => slot(b.v) === i); if (f0.length) v = w = f0[0].hp0; for (const b of f0) { const u = t - b.at; if (u >= 0) { v = b.hp1; w = mix(b.hp0, b.hp1, io((u - b.F - 200) / 380)); h = u; } } return { v, w, h, f0 }; });
  const lead = (hp[0].v - hp[1].v) / 100, gone = kt > KF + 330 && !tie ? io((kt - KF - 330) / 460) : 0, off = lead * L.dist * 0.16 * (1 - gone) + (winner === 0 ? 1 : -1) * gone * (W + H) * 0.62, shut = t < 190 ? (1 - (t / 190) ** 2) * (W + H) * 0.55 + 1 : t > PL.total - 230 ? io((t - PL.total + 230) / 230) * (W + H) * 0.62 + 1 : 0;
  const frame = kt >= 0 && kt < 75 && !still ? 1 : kt >= 75 && kt < KF + 60 && !RM ? -0.86 : flash, run = 0.55 + prep * 0.5 + (lines ? 0.6 : 0), cA = S.won === false && gone ? cols[0].map((v, i) => (i < 3 ? v * 0.5 : v)) : cols[0];
  S.ph = (S.ph || 0) + Math.min(60, now - (S.last || now)) * 0.001 * (kt > 0 ? 0.35 : prep ? 0.5 : 1.5) * (RM ? 0.2 : 1); S.last = now;
  g.add(KM(ID), -W * 0.2, -H * 0.2, W * 1.4, H * 1.4, 16, cA, al, { col2: cols[1], uv: [off, run, S.ph % 500, frame], r: [L.dir[0], L.dir[1], dim * 0.75, (t < 190 ? 0 : cl((t - 190) / 60) * (1 + 1.6 * cl(1 - (t - 190) / 260))) * (1 - gone) * (1 - dim * 0.6)], bw: shut }, null, 0);
  if (shut && t > 1000) al *= cl((PL.total - t) / 190); if (t < 40) return;
  if (lines && q < 2) g.add(ID, 0, 0, W, H, 19, frame > 0.9 ? INK : WHITE, 0.55 * lines * al, { col2: NO, uv: [lineP[0] - W / 2, lineP[1] - H / 2, S0 * 0.62, Math.floor(t / 45)], tex: 90 }, null, 0);
  if (gone && S.won !== false && !RM) g.add(ID, L.end[0] - H * 0.7, L.end[1] - H * 0.7, H * 1.4, H * 1.4, 11, [255, 206, 120, 1], 0.30 * gone * al, { sf: 9, uv: [t * 0.0005, 0, 0, 0] }, null, 0);
  // ── 사람과 무기 ──
  const blk = frame > 0.9 ? 1 : 0, order = blows.some((b) => slot(b.by) === 1 && !b.ko && t - b.at > -b.D && t - b.at < b.F + 160) ? [0, 1] : [1, 0];
  const FIG = (M, i, o) => g.add(M, -S0 / 2, -S0 / 2, S0, S0, 23, o.c || WHITE, o.a, { uv: S.fig[i], bw: o.f || 0, col2: o.add || NO, r: o.cut || null, tex: o.cut ? 1.4 : 0 }, null, o.gray || 0);
  const WL = (i) => S0 * (LONG.has(S.who[i].wp) ? 1.22 : 0.98), WP = (M, i, o) => { const w = WL(i), h = w * 0.2; g.add(M, -w * (LONG.has(S.who[i].wp) ? 0.22 : 0.10), -h / 2, w, h, 23, o.c || WHITE, o.a, { uv: S.wuv[i], bw: o.f || 0, col2: o.add || NO }, null, o.gray || 0); };
  const weap = (R, i, a, wa = R.wa) => mul(KM(at(R.x, R.y, R.r)), at(R.wx * S0, S0 * 0.30, wa * D2R, 1, i ? -1 : 1)); // 상대의 무기는 뒤집어 날이 아래로 오게
  // 쓰러지는 쪽: 칼자국을 따라 둘로 갈라져 미끄러져 내림
  const drop = (i) => {
    const R = pose[i], sgn = i ? 1 : -1, cut = L.ang + Math.PI / 2 + 0.12, nx = Math.cos(cut + Math.PI / 2 - R.r), ny = Math.sin(cut + Math.PI / 2 - R.r), k = kt - KF, sl = k < 0 ? 0 : RM ? 4 : out(k / 420) * S0 * 0.075 + (k > 420 ? ((k - 420) / 1000) ** 2 * S0 * 1.6 : 0), fall = k > 380 ? ((k - 380) / 1000) ** 2 * S0 * 2.6 : 0, a = al * cl(1 - (k - 560) / 420), gy = 0.9 * cl(k / 300);
    if (a <= 0.01) return; const tx = Math.cos(cut), ty = Math.sin(cut), P = [0, -S0 * 0.06];
    const wr = R.wa + sgn * -(k > 0 ? k * 0.42 : 0), wx = R.x + R.wx * S0 - sgn * -(k > 0 ? k * 0.10 : 0), wy = R.y + S0 * 0.3 - (k > 0 ? Math.sin(cl(k / 700) * Math.PI) * S0 * 0.32 : 0) + fall * 0.6; WP(KM(at(wx, wy, wr * D2R, 1, i ? -1 : 1)), i, { a, f: blk, c: blk ? INK : WHITE }); // 손에서 날아가는 무기
    if (k < 0) FIG(KM(at(R.x, R.y, R.r, R.sx, R.sy)), i, { a, c: blk ? INK : WHITE, f: blk });
    else for (const s of [-1, 1]) FIG(KM(at(R.x + (tx * sl * s) - (nx * s * -sl * 0.35), R.y + ty * sl * s * 0.8 + (ny * s * sl * 0.35) + fall * (s > 0 ? 1 : 0.8), R.r + s * (k > 0 ? out(k / 700) * 0.10 : 0))), i, { a, c: blk ? INK : WHITE, f: blk, gray: gy, cut: [nx, ny, P[0] * nx + P[1] * ny, s] });
  };
  for (const i of order) {
    const R = pose[i], lost = kt > 0 && (tie || i === loser), won = kt > 0 && i === winner; if (lost) { drop(i); continue; }
    let M = at(R.x, R.y, R.r, R.sx, R.sy), a = al;
    if (won) { const k = io((kt - KF - 380) / 520), z = mix(1, L.P ? 1.12 : 1.05, k); R.x = mix(R.x, L.end[0], k); R.y = mix(R.y, L.end[1], k); R.r = mix(R.r, 0, k); R.wa = mix(R.wa, SW[i].rest, k); M = at(R.x, R.y, R.r, z, z); }
    // 돌진하는 잔상
    if (R.dash && !RM && !blk && q < 2) for (let k = 3; k > 0; k--) { const s = i ? -1 : 1, bk = L.dist * 0.115 * k * R.dash * (R.atk > 0 ? cl(1 - R.atk / 120) : 1); if (bk < 3) continue; FIG(KM(at(R.x - s * L.dir[0] * bk, R.y - s * L.dir[1] * bk, R.r, R.sx, R.sy)), i, { a: a * 0.26 / k, c: cols[i], f: 0.75 }); }
    const u = R.atk, act = blows.find((b) => slot(b.by) === i && t - b.at > -b.D - 8 && t - b.at < b.F + 230), f = blk ? 1 : 0, fc = blk ? INK : WHITE;
    if (!won || kt < KF + 420) { // 휘두르는 무기의 잔상과 궤적
      if (act && !RM && !blk) for (let k = 3; k > 0; k--) { const wa = u < 0 ? mix(SW[i].wind, SW[i].hit, cl(1 + u / act.D - k * 0.14) ** 1.4) : u < act.F ? SW[i].hit - (i ? -1 : 1) * k * 9 * cl(1 - u / act.F) : null; if (wa != null) WP(weap(R, i, a, wa), i, { a: a * 0.30 / k, add: [255, 220, 160, 0.4], f, c: fc }); }
    }
    const zf = won ? mix(1, L.P ? 1.12 : 1.05, io((kt - KF - 380) / 520)) : 1; WP(mul(KM(at(R.x, R.y, R.r, zf)), at(R.wx * S0, S0 * 0.30, R.wa * D2R, 1, i ? -1 : 1)), i, { a, f: Math.max(f, R.fl * 0.6), c: fc });
    if (act) { const k = u < act.F ? cl((u + act.D) / act.D) * 0.72 : 0.72 + 0.5 * cl((u - act.F) / 200), sgn = i ? -1 : 1, mid = (SW[i].hit - sgn * 12) * D2R, rr = WL(i) * 1.02, Mo = mul(KM(at(R.x, R.y, R.r)), at(R.wx * S0, S0 * 0.30, mid, 1, sgn)); g.add(Mo, -rr, -rr, rr * 2, rr * 2, 17, act.ko || act.crit ? [255, 150, 60, 1] : [255, 206, 130, 1], a * (blk ? 0 : 1), { col2: [0, 0, 0, 0.5], uv: [cl(k, 0, 1.25), 1.25, act.seed, act.ko || act.crit ? 0.34 : 0.22] }, null, 0); }
    FIG(KM(M), i, { a, f: Math.max(f, R.fl), c: blk ? INK : WHITE, gray: 0 });
    if (R.fl > 0.1 && !blk) FIG(KM(at(R.x, R.y, R.r, R.sx * 1.03, R.sy * 1.03)), i, { a: a * R.fl * 0.35, add: [255, 120, 60, 0.8] });
  }
  // ── 맞는 순간의 빛 ──
  for (const b of blows) {
    const u = t - b.at, big = b.ko || b.crit; if (u < 0 || u > 1100) continue; const p = contact(b), v = slot(b.v), R = pose[v], w = u - b.F, rr = rnd(b.seed * 97 + 11), tan = L.ang + Math.PI / 2 + 0.12, px = p[0], py = p[1], sz = S0 * (b.ko ? 1.5 : b.crit ? 1.25 : 0.42 + b.dmg * 0.013), hold = w < 0 ? 1 : cl(1 - w / 110), gold = v ? [255, 170, 64, 1] : [255, 96, 60, 1];
    if (hold > 0 && !blk) { const z = sz * (0.86 + 0.14 * out(u / 40) + (w > 0 ? w / 110 * 0.35 : 0)); g.add(KM(at(px, py, rr() * 6)), -z / 2, -z / 2, z, z, 20, gold, al * hold, { col2: [0, 0, 0, 0.9], uv: [b.seed + 0.37, big ? 17 : 13, big ? 0.17 : 0.2] }, null, 0); }
    { const len = S0 * (b.ko ? 3.4 : b.crit ? 2.0 : 1.05), th2 = S0 * (b.ko ? 0.085 : b.crit ? 0.07 : 0.045), hd = cl(u / 45) * 1.05, tl = w < 40 ? 0 : cl((w - 40) / (b.ko ? 420 : 190)) * 1.05; if (tl < 1.05) g.add(KM(at(px, py, tan)), -len / 2, -th2, len, th2 * 2, 18, gold, al, { col2: blk ? [255, 40, 20, 1] : WHITE, uv: [hd, tl, b.seed, big ? 5 : 3], sf: 0.36 }, null, 0); }
    if (w > -20) { // 멈칫이 풀리며 터지는 것들
      const s = Math.max(0, w) / 1000, n = Math.round((b.ko ? 56 : b.crit ? 44 : 14 + b.dmg * 0.5) * (q > 1 ? 0.4 : q ? 0.75 : 1) * (RM ? 0.3 : 1));
      if (big && w < 520) { const k = cl(w / 520), z = S0 * (0.35 + 1.25 * out(k)); g.add(KM(at(px, py)), -z, -z * 0.92, z * 2, z * 1.84, 10, gold, al * (1 - k) * 0.95, { bw: 0.13 * (1 - k * 0.7), col2: NO }, null, 0); g.add(KM(at(px, py, 0.4)), -z * 0.8, -z * 0.8, z * 1.6, z * 1.6, 24, [96, 70, 52, 1], al * (1 - k) * 0.55, { bw: 0.32, col2: [214, 176, 128, 1], uv: [b.seed, 0, 0, 0] }, null, 0); }
      for (let i = 0; i < n; i++) { const side = rr() < 0.5 ? -1 : 1, a0 = tan + (side < 0 ? Math.PI : 0) + (rr() - 0.5) * (big ? 1.7 : 1.3), sp = S0 * (big ? 2.7 : 1.9) * (0.3 + rr()), life = 0.24 + rr() * (b.ko ? 0.75 : 0.42), z = 1.6 + rr() * 2.6; if (s > life) continue; const dr = (1 - Math.exp(-s * 5.2)) / 5.2, x = px + Math.cos(a0) * sp * dr, y = py + Math.sin(a0) * sp * dr + 460 * s * s, vx = Math.cos(a0) * sp * Math.exp(-s * 5.2), vy = Math.sin(a0) * sp * Math.exp(-s * 5.2) + 920 * s, vl = Math.hypot(vx, vy), ln = cl(vl * 0.034, 3, S0 * 0.2), k = 1 - s / life, M = KM(at(x, y, Math.atan2(vy, vx))); g.add(M, -ln, -z, ln * 1.3, z * 2, 9, i % 3 ? [255, 214, 130, 1] : gold, al * k, { col2: NO, sf: 0.8 }, null, 0); g.add(M, -z * 0.6, -z * 0.6, z * 1.2, z * 1.2, 9, [255, 250, 230, 1], al * k, { col2: NO, sf: 0.6 }, null, 0); }
      if (big && !RM) for (let i = 0; i < (q > 1 ? 5 : 11); i++) { const a0 = rr() * 6.28, sp = S0 * (0.7 + rr() * 1.7), z = 7 + rr() * 13, sh = [rr(), rr(), rr(), 0], life = 0.55 + rr() * 0.4; if (s > life) continue; const dr = (1 - Math.exp(-s * 3)) / 3 + 0.13; g.add(KM(at(px + Math.cos(a0) * sp * dr, py + Math.sin(a0) * sp * dr * 0.85 + 620 * s * s - S0 * 0.4 * dr, a0 + s * (rr() * 26 - 13), 1, 0.55 + 0.45 * Math.cos(s * 17 + i))), -z, -z, z * 2, z * 2, 25, [58, 48, 40, 1], al * cl((life - s) * 5) * cl(s * 26), { col2: [226, 206, 160, 1], uv: sh }, null, 0); }
    }
  }
  // 힘을 모을 때 날 끝이 번쩍
  for (const b of blows) if (b.slow) { const u = t - b.at + b.D + b.slow * 0.75; if (u < 0 || u > 260) continue; const i = slot(b.by), R = pose[i], k = u / 260, M = mul(weap(R, i, 1), at(WL(i) * 0.70, 0, -R.wa * D2R * (i ? -1 : 1))), z = S0 * 0.42 * Math.sin(Math.PI * cl(k * 1.1)); g.add(M, -z, -z, z * 2, z * 2, 26, [190, 220, 255, 1], al, { col2: NO }, null, 0); }
  // ── 숫자 ──
  if (kt < KF + 700 && !blk) for (const b of blows) { const u = t - b.at; if (u < 0 || u > 900 || b.dmg <= 0) continue; const v = slot(b.v), big = b.crit || b.ko, fs = Math.round(Math.min(78, 25 + b.dmg * 1.05) * (L.P ? 1 : 0.95)), z = RM ? 1 : u < 60 ? mix(0.6, 1.75, u / 60) : mix(1.75, 1, out((u - 60) / 130)), a = al * cl((900 - u) / 220), x = cl(L.home[v][0] + (v ? -1 : 1) * S0 * 0.30, fs * 1.3, W - fs * 1.3) + shx, y = L.home[v][1] - S0 * 0.16 - out(u / 900) * 22 + shy; line(at(x, y, v ? -0.10 : 0.08, z), `−${b.dmg}`, 0, fs * 0.36, fs, 900, v ? (big ? [255, 214, 70, 1] : [255, 240, 200, 1]) : big ? [255, 84, 60, 1] : [255, 160, 140, 1], a, { mid: true, ff: false, sh: big ? DARK3 : DARK }); }
  // ── 큰 글씨: 일기토 · 회심의 일격 ──
  const brush = (s, y, u, dur, col, o = {}) => { if (u < 0 || u > dur) return; const n = [...s].length, fs = Math.min(o.fs || 56, W * 0.84 / (n * 1.02)), bw = Math.min(W * 1.1, fs * (n + 2.4)), bh = fs * 1.75, i = out(u / 150), k = cl((dur - u) / 170), z = RM ? 1 : mix(1.9, 1, out((u - 40) / 130)), r = o.r ?? -0.07; g.add(at(W / 2 + shx, y + shy, r, i, 1), -bw / 2, -bh / 2, bw, bh, 13, col, 0.94 * k * al, { uv: [o.sd || 7, 0, 0, 0] }, null, 0); if (u > 40) line(at(W / 2 + shx, y + shy, r, z), s, 0, fs * 0.35, fs, 700, [255, 244, 214, 1], cl((u - 40) / 60) * k * al, { mid: true, ff: true, sp: fs * 0.06, sh: [{ x: 0, y: 3, blur: 0, col: [40, 6, 2, 0.95] }, { x: 0, y: 0, blur: 16, col: [255, 150, 50, 1] }] }); };
  const my = H * (L.P ? 0.478 : 0.5); brush('일기토', my, t - (PL.quick ? 200 : 420), PL.quick ? 430 : 860, [146, 24, 16, 1], { fs: 62 });
  // 회심의 일격: 때린 쪽에 붙임 (내가 때리면 아래, 상대가 때리면 위). 얼굴과 이름표를 가리지 않는 자리
  for (const b of blows) if (b.crit && !b.ko) brush('회심의 일격!', !L.P ? H * 0.80 : slot(b.by) ? Math.max(H * 0.165, L.plate[1][1] + 124) : Math.min(H * 0.735, L.plate[0][1] - 52), t - b.at - b.F * 0.6, 720, [120, 20, 12, 1], { fs: 46, sd: b.seed * 3 });
  // 몇 합째인지
  for (const m of PL.marks) { const u = t - m.at, end = (PL.marks[PL.marks.indexOf(m) + 1]?.at ?? PL.ko) - m.at; if (u < 0 || u > end) continue; const z = RM ? 1 : mix(1.5, 1, out(u / 160)), x = L.P ? W - 14 - (view.sar || 0) : W / 2, y = L.P ? H * 0.612 : (view.sat || 0) + 40, lb = m.last ? '마지막 합' : `제 ${m.n}합`, lw = L.P ? textW(fontOf(20, 700, false, true), lb) : 0; if (blk) continue; line(at(x + shx * 0.4, y + shy * 0.4, 0, z), lb, -lw, 0, L.P ? 20 : 24, 700, [255, 214, 120, 1], al * cl(u / 90) * cl((end - u) / 90), { ff: true, mid: !L.P, sh: THIN }); }
  // ── 이름표와 체력 ──
  const pk = blk ? 0 : kt > KF + 240 ? cl(1 - (kt - KF - 240) / 200) : 1; if (pk > 0) for (const i of [0, 1]) {
    const e = out((t - (PL.quick ? 180 : 420) - i * 70) / 260), wq = S.who[i], left = L.P ? i === 1 : i === 0, h0 = hp[i], hu = h0.h, jo = hu > 0 && hu < 320 && !RM ? Math.sin(hu * 0.09) * 6 * (1 - hu / 320) : 0, x0 = L.plate[i][0] + (left ? -1 : 1) * (1 - e) * L.pw * 1.2 + jo, y0 = L.plate[i][1] + jo * 0.4, w = L.pw, a = al * pk * e; if (e <= 0) continue;
    g.add(ID, x0 - 26, y0 - 8, w + 52, 92, 13, [8, 6, 8, 1], 0.62 * a, { uv: [i * 9 + 3, 0, 0, 0] }, null, 0);
    const nfs = Math.min(29, (w - 8) / Math.max(4, [...wq.name].length) * 0.98), tx = left ? x0 + 4 : x0 + w - 4, nm = fontOf(nfs, 700, false, true), nw = textW(nm, wq.name), sb = fontOf(12, 700, false, false), sw = textW(sb, wq.sub), sf = Math.min(12, 12 * (w - 8) / Math.max(1, sw));
    line(ID, wq.name, left ? tx : tx - nw, y0 + 27, nfs, 700, [255, 246, 226, 1], a, { ff: true, sh: THIN }); line(ID, wq.sub, left ? tx : tx - sw * sf / 12, y0 + 45, sf, 700, [236, 214, 170, 1], a, { sh: [{ x: 0, y: 1, blur: 0, col: [0, 0, 0, 1] }] });
    const bh = 15, by = y0 + 53, fill = out((t - (PL.quick ? 260 : 620)) / 420), hv = cl(h0.v / 100) * fill, hw = cl(h0.w / 100) * fill, sk = left ? -0.32 : 0.32, M = [1, 0, sk, 1, x0 + (left ? 8 : 0), by], bw = w - 12, col = h0.v > 50 ? [96, 206, 112, 1] : h0.v > 25 ? [244, 190, 60, 1] : [232, 74, 58, 1], X = (k) => (left ? 0 : bw * (1 - k)), r2 = [2, 2, 2, 2];
    g.add(M, -2, -2, bw + 4, bh + 4, 0, [16, 10, 8, 1], a, { r: r2, bw: 1.5, col2: [214, 172, 96, 1] }, null, 0); g.add(M, 0, 0, bw, bh, 0, [70, 16, 14, 1], a, { r: r2 }, null, 0);
    if (hw > hv) g.add(M, X(hw), 0, bw * hw, bh, 0, hu < 260 ? WHITE : [255, 226, 150, 1], a, { r: r2 }, null, 0);
    if (hv > 0) { g.add(M, X(hv), 0, bw * hv, bh, 0, col, a, { r: r2 }, null, hu > 0 && hu < 110 ? 1.8 : 0); g.add(M, X(hv), 1, bw * hv, bh * 0.42, 0, [255, 255, 255, 0.34], a, { r: r2 }, null, 0); g.add(M, X(hv), bh * 0.72, bw * hv, bh * 0.28, 0, [0, 0, 0, 0.22], a, { r: r2 }, null, 0); }
    const num = String(Math.round(h0.v * fill)); line(ID, num, left ? x0 + w - 8 - textW(fontOf(17, 900, false, false), num) : x0 + 8, y0 + 46, 17, 900, h0.v > 25 ? [255, 250, 236, 1] : [255, 140, 120, 1], a, { sh: THIN });
  }
  // ── 한마디 ──
  if (pk > 0 && t > PL.T0) { const i = PL.marks.findLastIndex((m) => t >= m.at), m = PL.marks[i], b2 = blows.filter((b) => b.at >= m.at)[1] || blows.at(-1), s = S.msg[i], u = t - b2.at; if (s && u > 0) { const fs = Math.min(17, (W - 32) / Math.max(10, [...s].length * 0.92)); line(ID, s, L.msg[0], L.msg[1] + (1 - out(u / 160)) * 8, fs, 800, [255, 240, 214, 1], al * pk * cl(u / 120), { mid: true, sh: THIN }); } }
  // ── 승부 ──
  if (kt > KF + 420) {
    const u = kt - KF - 420, a = al * cl(u / 200), y = L.txt, dark = S.won === false; g.add(ID, -20, y - 46, W + 40, 128, 13, dark ? [18, 16, 26, 1] : [60, 14, 8, 1], 0.78 * a, { uv: [21, 0, 0, 0] }, null, 0);
    const fs = Math.min(36, (W - 40) / Math.max(5, [...S.end[0]].length)); line(ID, S.end[0], W / 2, y + 4 + (1 - out(u / 260)) * 14, fs, 700, dark ? [226, 214, 220, 1] : [255, 236, 190, 1], a, { mid: true, ff: true, sh: THIN });
    wrap(S.end[1], 15, 700, W - 44).slice(0, 3).forEach((s, i) => line(ID, s, W / 2, y + 32 + i * 21, 15, 700, [240, 222, 190, 1], a * cl((u - 160) / 200), { mid: true, sh: [{ x: 0, y: 1, blur: 0, col: [0, 0, 0, 1] }] }));
  }
  if (st > -90) { // 도장
    const u = st + 90, k = cl(u / 90), z = RM ? 1 : mix(3.2, 1, k * k), a = al * cl(u / 50), tx = tie ? '무' : S.won === false ? '패' : '승', sz = Math.min(96, S0 * 0.3), X = tie ? L.end[0] : L.end[0] + S0 * (L.P ? 0.40 : 0.60), Y = tie ? L.end[1] : L.end[1] + S0 * (L.P ? 0.26 : 0.02), col = tie ? [92, 84, 78, 1] : S.won === false ? [52, 50, 74, 1] : [178, 30, 22, 1], M = at(X + shx, Y + shy, -0.16, z);
    if (u > 90 && u < 620 && !RM) { const w = (u - 90) / 530, q2 = sz * (0.9 + 1.0 * out(w)); g.add(at(X, Y, 0.3), -q2, -q2, q2 * 2, q2 * 2, 24, [120, 96, 76, 1], al * (1 - w) * 0.8, { bw: 0.34, col2: [230, 208, 170, 1], uv: [5, 0, 0, 0] }, null, 0); }
    g.add(M, -sz / 2 + 3, -sz / 2 + 5, sz, sz, 3, [0, 0, 0, 0.6], a, { uv: [10, 0, 0, 3], r: [8, 8, 8, 8] }, null, 0); g.add(M, -sz / 2, -sz / 2, sz, sz, 27, col, a, { col2: [255, 232, 205, 1], uv: [3.3, 0, 0, 0] }, null, 0); line(M, tx, 0, sz * 0.24, sz * 0.66, 700, [255, 238, 214, 1], a, { mid: true, ff: true });
  }
  if (t > 500) line(ID, kt > KF ? '화면을 누르면 닫힙니다' : '화면을 누르면 결과로', W / 2, H - (view.sab || 0) - 16, 11, 600, [255, 255, 255, 1], al * 0.45, { mid: true });
}
// 두 판이 완전히 닫혀 뒤가 안 보이는 동안 (paint.js가 뒤에 있는 것을 그리지 않게)
export const duelShut = (S, now) => S?.t0 != null && now - S.t0 > 230 && now - S.t0 < S.plan.total - 250;
export { weaponOf };

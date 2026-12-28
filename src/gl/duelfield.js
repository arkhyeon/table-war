// 일기토 들판: 말 달려와 부딪히고, 튕겨 나갔다 다시 달려들고, 진 쪽이 말에서 떨어짐. 지금 시각 하나로 자리·자세·카메라를 모두 셈함
// 자리는 말 등 높이를 100으로 치는 들판 단위. 맞부딪히는 곳이 (0,0), 내 장수는 왼쪽 앞, 상대는 오른쪽 뒤에서 달려옴
import { riderSheet, gallop, rear, brace, stand, blendPose, solve, drawHorse, drawMan, mul, at } from './rider.js';

const NO = [0, 0, 0, 0], WHITE = [255, 255, 255, 1], INK = [0, 0, 0, 1], ID = [1, 0, 0, 1, 0, 0], D2R = Math.PI / 180;
const cl = (t, a = 0, b = 1) => Math.max(a, Math.min(b, t)), out = (t) => 1 - (1 - cl(t)) ** 3, io = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const rnd = (seed) => { let h = (seed * 2654435761) >>> 0; return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
export const pt = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];

export const NEAR = 72, AWAY = 330, STEP = 340; // 맞닿은 거리 · 처음 나타나는 거리 · 한 걸음(ms)
export const FALL = 760, STICK = 980; // 말에서 떨어져 땅에 닿기까지 · 날아간 무기가 땅에 꽂히기까지(ms)
// ── 시각표에서 셈하는 것들 ──
// 멈칫·느린 동작을 뺀 시간: 말이 달리는 걸음과 천의 흔들림은 이 시간을 따름
export const warp = (PL, t) => { let o = t; for (const [a, b, k] of PL.warp) if (t > a) o -= (Math.min(t, b) - a) * (1 - k); return o; };
// 맞부딪히는 곳까지 남은 거리 (지나치면 음수)
export function gap(PL, side, t) {
  let x = AWAY;
  for (const r of PL.runs) {
    if (t < r.a) return x;
    if (t < r.c) { const k = (t - r.a) / (r.c - r.a); return mix(x, NEAR, r.slow ? (k < r.k0 ? 0.80 * (k / r.k0) ** 1.4 : k < r.k1 ? mix(0.80, 0.89, (k - r.k0) / (r.k1 - r.k0)) : mix(0.89, 1, ((k - r.k1) / (1 - r.k1)) ** 1.3)) : k ** (r.first ? 1.12 : 1.45)); }
    if (t < r.r0) { const u = t - r.c; return NEAR + (r.lead === side ? -5 : 7) * io(u / 160); } // 맞붙어 힘겨루기
    if (r.ko) return NEAR; const w = (t - r.r0) / (r.r1 - r.r0); if (w < 1) return mix(NEAR, r.back[side], 1 - (1 - w) ** 2.4); x = r.back[side];
  }
  return x;
}

// ── 들판 빛깔: 땅 생김새·철·날씨 ──
export function fieldOf(p = {}) {
  const { land = 'plain', season = '여름', wx = 'clear', snow = 0, wet = 0 } = p, m = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  let sky = { 봄: [70, 140, 204], 여름: [36, 104, 186], 가을: [58, 88, 158], 겨울: [84, 112, 152] }[season] || [44, 108, 184], glow = { 봄: [255, 226, 196], 여름: [255, 214, 142], 가을: [255, 178, 98], 겨울: [240, 218, 204] }[season] || [255, 206, 138];
  let gr = { 봄: [122, 142, 70], 여름: [104, 126, 58], 가을: [172, 132, 62], 겨울: [140, 122, 90] }[season] || [112, 128, 62], kd = 0.1, mt = 92, dust = [222, 192, 144];
  if (land === 'desert') { gr = [212, 164, 98]; kd = 0.3; mt = 58; glow = m(glow, [255, 220, 150], 0.6); dust = [232, 196, 140]; } else if (land === 'tundra') { gr = m(gr, [132, 136, 120], 0.7); dust = [196, 188, 170]; } else if (land === 'forest') { gr = m(gr, [66, 92, 46], 0.62); mt = 104; glow = m(glow, [214, 226, 160], 0.3); } else if (land === 'hills') { gr = m(gr, [140, 116, 78], 0.4); mt = 118; } else if (land === 'mountain') { gr = m(gr, [126, 112, 96], 0.7); mt = 168; } else if (land === 'sea') { gr = [198, 176, 132]; kd = 0.85; mt = 50; }
  if (snow > 0.25) { const k = cl((snow - 0.15) * 1.6); gr = m(gr, [214, 222, 234], k); glow = m(glow, [232, 232, 238], k * 0.7); sky = m(sky, [104, 124, 150], k * 0.6); dust = m(dust, [240, 244, 250], k); if (k > 0.5 && land !== 'sea') kd = 0.6; }
  if (wet > 0.3) { gr = gr.map((v) => v * 0.82); dust = m(dust, [150, 128, 100], 0.6); }
  if (wx === 'rain') { sky = [58, 68, 84]; glow = [148, 156, 162]; gr = gr.map((v) => v * 0.78); } else if (wx === 'snow') { sky = [110, 122, 142]; glow = [214, 218, 226]; } else if (wx === 'wind') { sky = m(sky, [122, 122, 118], 0.4); }
  const c = (v) => [v[0], v[1], v[2], 1]; return { sky: c(sky), glow, gr: c(gr), kd, mt, dust: c(dust), dark: c(dust.map((v) => v * 0.56)), tuft: kd < 0.2 ? gr : m(gr, [150, 126, 78], 0.6), wx, sd: Math.floor(((p.seed || 0) % 97) + 3) };
}

export function bakeField(g, S, L, dpr) { const q = Math.min(3.9, Math.max(1.6, Math.max(L.u * 1.06, L.ui) * dpr)); S.F = fieldOf(S.place); S.parts = riderSheet(g, `${S.id}|${q.toFixed(2)}|${g.boot}`, S.who, q, S.F.tuft); S.F.glow4 = [...S.F.glow, 1]; }

// ── 무기 놀림: [손 자리, 무기 각] 뒤로 당김 → 맞는 순간 → 휘두른 끝 ──
const SWING = { over: [[-13, -46], -148, [19, -36], 10, [15, -8], 66], rise: [[-17, -8], 148, [19, -34], -8, [4, -50], -104], jab: [[-22, -22], -5, [17, -31], -4, [19, -27], 5] };
const styleOf = (wp, b) => (['spear', 'snake', 'trident'].includes(wp) ? (b.ko || (b.crit && b.seed % 3) ? 'over' : 'jab') : b.ko ? 'over' : b.seed % 2 ? 'over' : 'rise');
const g2 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)], ang = (a, b, t) => a + (b - a) * t;

// 한 사람의 자세
function actor(PL, S, i, t, X, o) {
  const s = i ? -1 : 1, side = i ^ PL.me, long = S.parts[i].wp.long, tw = warp(PL, t), p = tw / STEP + i * 0.37, m = { lean: 15, hd: -6, grip: long ? [4, -15] : [15, -25], wa: long ? -9 : -38, two: 0, cape: 0.12 };
  let run = null; for (const r of PL.runs) if (t >= r.a - 1) run = r; let Q = gallop(p), plant = false, x = gap(PL, side, t);
  if (run && !(run.ko && t >= run.c)) {
    const u = t - run.c;
    if (u > -100 && t < run.r0) { const k = u < 0 ? 0.52 * io((u + 100) / 100) : 0.52 + 0.10 * Math.sin(tw * 0.02 + i * 2); Q = blendPose(gallop(warp(PL, run.c) / STEP + i * 0.37 + Math.min(0, u) / STEP), rear(tw + i * 300), k); plant = k > 0.2; }
    else if (t >= run.r0 && t < run.r1) { // 튕겨 나감: 앞발을 들었다 → 땅을 긁으며 버팀 → 다시 달릴 채비
      const w = (t - run.r0) / (run.r1 - run.r0), up = run.lead === side ? 0.55 : 0.95, k = w < 0.18 ? mix(0.55, up, w / 0.18) : up * (1 - io((w - 0.18) / 0.34)); const B = blendPose(brace(), rear(tw + i * 300), k); Q = w > 0.72 ? blendPose(B, gallop(p), io((w - 0.72) / 0.28)) : B; plant = w < 0.86; m.lean = mix(15, 2, cl((1 - w) * 2)); if (long) { m.wa = -9 - 34 * Math.sin(Math.PI * cl(w)); m.grip = [2, -20]; }
    }
  }
  let fl = 0, atk = null, act = null;
  for (const b of PL.blows) {
    const u = t - b.at, by = b.by === side, W = b.W, D = b.D;
    if (by) {
      if (u < -(W + D) || u > b.F + 460) continue; const z = SWING[(b.style = b.style || styleOf(S.who[i].wp, b))], R0 = [...m.grip], w0 = m.wa; atk = u; act = b;
      if (u < -D) { const k = io((u + W + D) / (W * 0.75)); m.grip = g2(R0, z[0], k); m.wa = ang(w0, z[1], k); m.lean -= 20 * k; m.two = b.style === 'jab' ? 0 : 0.0; }
      else if (u < 0) { const k = 1 + u / D; m.grip = g2(z[0], z[2], k ** 1.2); m.wa = ang(z[1], z[3], k ** 1.6); m.lean += mix(-20, 14, k); }
      else if (u < b.F) { m.grip = z[2]; m.wa = z[3]; m.lean += 14; }
      else { const k = u - b.F, e = out(k / 140), r = io((k - 150) / 300); m.grip = g2(g2(z[2], z[4], e), R0, r); m.wa = ang(ang(z[3], z[5], e), w0, r); m.lean += mix(14, 0, r); }
    } else {
      if (u < (b.ko ? -420 : -120) || u > b.F + 520) continue; const big = b.crit || b.ko;
      if (b.ko && u < 0) { const z = SWING[long ? 'over' : 'rise'], k = io((u + 420) / 330); m.grip = g2(m.grip, z[0], k); m.wa = ang(m.wa, z[1] * 0.86, k); m.lean -= 14 * k; }
      else if (u < 0) { if (atk == null) { const k = io((u + 120) / 110); m.grip = g2(m.grip, [14, -34], k); m.wa = ang(m.wa, long ? -64 : -78, k); m.two = k; m.lean -= 6 * k; } } // 막으려 무기를 세움
      else { const k = u < b.F ? out(u / 45) : 1 - io((u - b.F) / 420); m.lean -= (big ? 46 : 20 + b.dmg * 0.4) * k; m.hd -= (big ? 24 : 12) * k; if (atk == null || atk > 120) { m.grip = g2(m.grip, [8, -38], k); m.wa = ang(m.wa, -96, k * 0.8); } fl = Math.max(fl, b.ko ? 0 : cl(1 - (u - 26) / (big ? 100 : 62)) * (big ? 1 : 0.85)); }
    }
  }
  return { i, s, x: -s * x, y: s * Math.max(0, x) * o.slope + (i ? -7 : 9), Q, plant, man: m, fl, atk, act, tw };
}

// ── 그리기 ──
const SHAD = (g, K, S, x, y, sc, al, w = 1) => { const b = S.parts[0].shadow; g.add(mul(K, at(x, y, 0, sc * w, sc)), b.b[0], b.b[1], b.b[2] - b.b[0], b.b[3] - b.b[1], 23, WHITE, al, { uv: b.uv }, null, 0); };
const PUFF = (g, K, F, x, y, z, a, sd, k) => g.add(mul(K, at(x, y)), -z, -z * 0.8, z * 2, z * 1.6, 22, F.dark, a, { col2: F.dust, uv: [sd % 13, k, 0, 0] }, null, 0);
function mount(g, K, S, R, o, now) {
  const J = solve(R.Q, R.plant), M = mul(K, at(R.x, R.y, 0, R.s * R.sc, R.sc)), P = S.parts[R.i], h = drawHorse(g, M, P, R.Q, J, o.col === WHITE ? { ...o, f: o.f * 0.38 } : o, now), r = Math.atan2(h.saddle[1], h.saddle[0]) / D2R; if (!R.man) return { M };
  return { M, ...drawMan(g, M, P, { ...R.man, x: h.saddle[4], y: h.saddle[5], lean: R.man.lean + r * 0.62, leg: -(R.man.lean + r * 0.62) + r * 0.85 }, o, now, h.bit) };
}
const ground = (g, K, L, F, al, o) => { const k = 1 / 1.64, X = o.half * 1.64, top = o.up * 1.64, bot = o.down * 1.64, h = (top + bot) / 2; g.add(mul(K, at(0, 0, 0, k)), -X, -top, X * 2, h * 2, 30, F.sky, al, { col2: F.gr, uv: [top - h - o.hz * 1.64, o.scroll * 1.64, o.flash || 0, o.speed || 0], r: [F.glow[0] / 255, F.glow[1] / 255, F.glow[2] / 255, o.dim || 0], bw: o.hz * 1.64, tex: F.mt * (o.mk || 1), sf: F.sd + F.kd }, null, 0); };
const army = (g, K, S, i, x, y, sc, al, o) => { const b = S.parts[i].army; g.add(mul(K, at(x, y, 0, sc)), b.b[0], b.b[1], b.b[2] - b.b[0], b.b[3] - b.b[1], 23, o.col || S.F.glow4, al, { uv: b.uv, bw: o.f ?? 0.22 }, null, 0); };
// 비·눈
function sky(g, W, H, F, t, al, n) { if (F.wx !== 'rain' && F.wx !== 'snow') return; const r = rnd(77), sn = F.wx === 'snow'; for (let i = 0; i < n; i++) { const a = r(), b = r(), v = 0.6 + r() * 0.7, y = ((b + (t / (sn ? 5200 : 640)) * v) % 1) * (H + 60) - 30, x = ((a + (sn ? Math.sin(t * 0.001 + i) * 0.03 : -t * 0.00012 * v)) % 1 + 1) % 1 * (W + 40) - 20, z = sn ? 1.2 + v * 1.3 : 0.55 + v * 0.35, l = sn ? z : 13 + v * 15; g.add(at(x, y, sn ? 0 : 0.24), -z, -l, z * 2, l * 2, 23, sn ? WHITE : [206, 220, 236, 1], al * (sn ? 0.75 : 0.34), { uv: NO, bw: 2 }, null, 0); } }

// 소개: 화면을 비스듬히 갈라 두 장수가 저마다 달려옴
export function drawIntro(g, S, L, W, H, t, al, o) {
  const { q, RM, still } = o, PL = S.plan, F = S.F, shut = t < 190 ? (1 - (t / 190) ** 2) * (W + H) * 0.5 + 1 : 0, go = cl((t - (PL.T1 - 230)) / 230), tw = t; let shx = 0, shy = 0;
  if (t > 150 && t < 460 && !still) { const k = cl(1 - (t - 190) / 270) ** 2; if (t >= 190) { shx = Math.sin(t * 0.12) * 9 * k; shy = Math.cos(t * 0.1) * 9 * k; } }
  const C = L.cut, N = C.n, d0 = N[0] * C.x + N[1] * C.y;
  for (const i of [1, 0]) {
    const s = i ? -1 : 1, B = L.pane[i], z = L.ui * (1 + 0.05 * out((t - 190) / 900) + 0.16 * go * go), sp = 1.05 * STEP * 0.9, dist = (tw / STEP) * sp + go * go * 160, x = B.x + s * (mix(-0.9, 0, out((t - 40 - i * 60) / 420)) * W * 0.7 + go ** 3 * W * 0.75) + shx, y = B.y + shy, K = at(x, y, 0, z), KB = at(B.x + shx, y, 0, z);
    g.half(i ? [N[0], N[1], d0 + shut] : [-N[0], -N[1], -d0 + shut]);
    ground(g, KB, L, F, al, { half: (W * 1.1) / z, up: (H * 1.1) / z, down: (H * 0.4) / z, hz: 64, scroll: s * dist, speed: RM ? 0.2 : 0.62, mk: 0.9 });
    { const w = 236 * 0.74, n = Math.ceil(W / z / w) + 2, off = (dist * 0.30) % w; for (let k = -n; k <= n; k++) army(g, KB, S, i, k * w - s * off, -56 + Math.sin(t * 0.007 + k * 2) * 0.8, 0.74, al, { f: 0.20 }); }
    if (!RM) { const r = rnd(i * 31 + 5); for (let k = 0; k < (q > 1 ? 7 : 14); k++) { const yy = -20 - r() * 190, v = 1.5 + r() * 1.6, l = 60 + r() * 120, w = 420, xx = s * (w / 2 - ((r() * w + t * v) % w)); g.add(mul(KB, at(xx, yy)), -l / 2, -0.9, l, 1.8, 18, WHITE, al * (0.10 + r() * 0.20), { col2: [255, 255, 255, 0.4], uv: [1.05, 0, k, 0], sf: 0.3 }, null, 0); } } // 바람 줄기
    const p = tw / STEP + i * 0.37, long = S.parts[i].wp.long, up = io((t - (PL.T1 - 420)) / 260), R = { i, s, x: 0, y: 0, sc: 1, Q: gallop(p), plant: false, man: { lean: 15 + 6 * go, hd: -6, grip: long ? g2([4, -15], [13, -46], up) : g2([15, -25], [-8, -50], up), wa: long ? mix(-9, -52, up) : mix(-38, -128, up), two: 0, cape: 0.12 } };
    SHAD(g, K, S, 0, 1, 1, al * 0.8); for (let k = 0; k < (q > 1 ? 4 : 8); k++) { const b = Math.floor(t / 62) - k, age = (t - b * 62) / 520, a = rnd(b * 13 + i * 7 + 3); if (age > 1 || age < 0) continue; PUFF(g, K, F, -s * (30 + a() * 30 + age * 210), -4 - a() * 6 - age * 20, 11 + age * 34, al * 0.85 * (1 - age) ** 1.1 * cl(age * 8), b * 3.7 + i, age * 0.5); }
    mount(g, K, S, R, { al }, tw);
    for (let k = 0; k < (q > 1 ? 2 : 4); k++) { const b = Math.floor(t / 90) - k, age = (t - b * 90) / 400, a = rnd(b * 17 + i * 5 + 9); if (age > 1 || age < 0) continue; PUFF(g, K, F, -s * (-34 + a() * 70 + age * 260), 4 - age * 12, 8 + age * 24, al * 0.7 * (1 - age) * cl(age * 8), b * 2.3 + i, age * 0.6); }
  }
  g.half(null); const a = Math.atan2(N[0], -N[1]), len = (W + H) * 1.2, br = (t < 190 ? 0.8 : 1 + 1.4 * cl(1 - (t - 190) / 240) + go * 2.2), M = (k) => at(C.x + N[0] * k + shx, C.y + N[1] * k + shy, a);
  for (const k of shut ? [shut, -shut] : [0]) { g.add(M(k), -len / 2, -14 * br, len, 28 * br, 12, [255, 176, 70, 1], al * 0.75, { col2: [0, 0, 0, 0.2], sf: 3 }, null, 0); g.add(M(k), -len / 2, -2.6 * br, len, 5.2 * br, 12, [255, 246, 220, 1], al, { col2: [0, 0, 0, 0.9], sf: 0.5 }, null, 0); }
  return { shx, shy };
}

// 들판: 달려들어 부딪힘
export function drawField(g, S, L, W, H, t, al, o) {
  const PL = S.plan, F = S.F, { q, RM, still, blows, slot, kt, KF, tie, winner, loser } = o, tw = warp(PL, t), kf = kt - KF;
  // 카메라: 멀리서 둘을 다 담다가 부딪힐 때 확 당겨짐
  let zo = L.zo, fx = 0, fy = L.fy, z = zo, shx = 0, shy = 0, dim = 0, lines = 0, flash = 0, roll = 0, slowK = 0; let run = null; for (const r of PL.runs) if (t >= r.a - 1) run = r;
  if (run) {
    const zi = run.ko ? L.zi * 1.06 : L.zi;
    if (t < run.c) { const k = (t - run.a) / (run.c - run.a); if (run.slow) { slowK = io((k - run.k0) / 0.12) * (1 - io((k - run.k1) / (1 - run.k1))); z = mix(zo, mix(zo, zi, 0.72), io((k - run.k0 * 0.5) / (run.k0 * 0.7))); z = mix(z, zi * 1.12, cl((k - run.k1) / (1 - run.k1)) ** 2); dim = Math.max(dim, 0.62 * slowK); } else z = mix(zo, zi, cl((k - 0.35) / 0.65) ** 2.2); }
    else if (t < run.r0) z = zi; else if (!run.ko) { const w = (t - run.r0) / (run.r1 - run.r0); z = mix(zi, zo, io(w * 1.9)); }
  }
  if (kt >= 0) { const wx = tie ? 0 : winner ? -L.ex : L.ex, k = io((kf - 200) / 620); z = mix(L.zi * 1.12, mix(L.zi, L.zo, 0.55), io(kf / 240)); z = mix(z, L.zi * L.ze * (tie ? 0.9 : 1), io((kf - 640) / 620)); fx = mix(0, wx, k); fy = mix(L.fy, -(L.ge - L.cy) / (L.zi * L.ze * L.u), io((kf - 420) / 640)); }
  if (RM) z = mix(z, L.zi * 0.8, 0.6);
  for (const b of blows) {
    const u = t - b.at, big = b.ko || b.crit;
    if (b.slow && !b.ko && u < 0 && u > -(b.slow + b.D + 60)) { const k = io((u + b.slow + b.D + 60) / (b.slow * 0.7)); slowK = Math.max(slowK, k); dim = Math.max(dim, 0.55 * k); if (!RM) { z = Math.max(z, L.zi * (1 + 0.10 * k)); fx = mix(fx, (slot(b.by) ? 1 : -1) * 26, k); } }
    if (u >= 0 && u < 620) { const k = u < b.F ? 1 : cl(1 - (u - b.F) / 280); if (!RM && !b.ko) z += L.zi * (big ? 0.17 : 0.05 + b.dmg * 0.0016) * k * k; const A = (b.ko ? 17 : b.crit ? 14 : 5 + b.dmg * 0.2) * cl(1 - u / (big ? 520 : 300)) ** 1.6 * (still ? 0 : 1); shx += Math.sin(u * 0.105 + b.seed) * A + Math.sin(u * 0.137) * A * 0.5; shy += Math.cos(u * 0.151) * A * 0.75; roll += Math.sin(u * 0.09 + b.seed) * A * 0.0012; if (big) { lines = Math.max(lines, cl(1 - (u - b.F) / 220)); dim = Math.max(dim, u < b.F ? 0.5 : 0.5 * cl(1 - (u - b.F) / 300)); } if (!still && b.crit && !b.ko) flash = Math.max(flash, 0.36 * cl(1 - u / 90)); }
  }
  const st = t - PL.show; if (st > 0 && st < 320 && !still) { const k = (1 - st / 320) ** 2; shx += Math.sin(st * 0.13) * 11 * k; shy += Math.cos(st * 0.11) * 11 * k; }
  if (!PL.quick && t < PL.T1 + 130 && !still) flash = Math.max(flash, cl(1 - (t - PL.T1) / 130) * 0.9);
  const frame = kt >= 0 && kt < 75 && !still ? 1 : kt >= 75 && kt < KF + 50 && !still ? -0.9 : flash, blk = frame > 0.9 && kt >= 0 ? 1 : 0, ink = frame < -0.5;
  const K = mul(at(W / 2 + shx, L.cy + shy, roll, z * L.u), [1, 0, 0, 1, -fx, -fy]), wh = W / 2 / (zo * L.u) + 60;
  // 뒤: 하늘·산·땅, 늘어선 두 나라 군사
  ground(g, K, L, F, al, { half: wh * 1.5, up: (H * 1.1) / (zo * L.u), down: (H * 0.9) / (zo * L.u), hz: L.hz, scroll: 0, speed: 0.10 + (lines ? 0.6 : 0) + slowK * 0.3, dim: dim * 0.8, flash: frame });
  if (!blk) for (const i of [0, 1]) { const s = i ? 1 : -1, sc = 0.80, w = 236 * sc, n = Math.ceil(wh / w) + 1; for (let k = 0; k < n; k++) army(g, K, S, i, s * (34 + w * k) - (i ? 0 : w), -L.hz + 13 - Math.abs(Math.sin(t * (kt > KF && i === winner ? 0.012 : 0.004) + k * 2.1 + i)) * (kt > KF && i === winner ? 5 : 1), sc, al, { f: ink ? 0.8 : 0.14 + dim * 0.5, col: ink || dim > 0.2 ? [22, 16, 20, 1] : null }); }
  if (!blk && !ink) { const r = rnd(F.sd * 5 + 2); for (let k = 0; k < (q > 1 ? 14 : 34); k++) { const y = -L.hz * 0.62 + r() ** 1.25 * L.hz * 3.2, x = (r() * 2 - 1) * wh, sc = Math.max(0.3, 1 + y / L.hz * 0.8) * (0.7 + r() * 0.5), b = S.parts[0].tuft; if (Math.abs(y) < 14) continue; g.add(mul(K, at(x, y, Math.sin(t * 0.002 + k) * 0.05, (k % 2 ? -1 : 1) * sc, sc)), b.b[0], b.b[1], b.b[2] - b.b[0], b.b[3] - b.b[1], 23, [0, 0, 0, 1], al, { uv: b.uv, bw: dim * 0.5 }, null, 0); } }
  if (lines && q < 2) { const c = pt(K, 0, -120); g.add(ID, 0, 0, W, H, 19, blk ? INK : WHITE, 0.55 * lines * al, { col2: NO, uv: [c[0] - W / 2, c[1] - H / 2, 150 * L.u, Math.floor(t / 45)], tex: 90 }, null, 0); }
  // 두 장수
  const A = [0, 1].map((i) => actor(PL, S, i, t, 0, L)); for (const R of A) R.sc = 1 + R.y * 0.0011;
  const gone = kt >= 0;
  if (gone) for (const R of A) {
    const i = R.i, lost = tie || i === loser, k = Math.max(0, kf), hold = kt < KF; R.x = -R.s * NEAR; R.y = i ? -7 : 9; if (hold) { R.Q = gallop(0.86 + i * 0.1); R.plant = false; continue; }
    if (lost) { const run2 = k < 200 ? 0.5 * (k / 200) * k * 0.5 : k * 0.62 - 74; R.x += R.s * run2 * 0.95; R.y += R.s < 0 ? -k * 0.012 : k * 0.012; R.Q = k < 260 ? blendPose(rear(k), gallop(k / STEP), io((k - 60) / 200)) : gallop(k / STEP); R.fall = k; R.bare = true; }
    else { // 이긴 쪽: 지나치며 고삐를 당겨 말을 세우고, 앞발을 들며 무기를 치켜듦
      const e = out(k / 620); R.x = -R.s * mix(NEAR, L.ew, e); const up = io((k - 480) / 260) * (1 - io((k - 1500) / 420)), sk = io((k - 120) / 240); R.Q = blendPose(blendPose(blendPose(gallop(0.86 + k / STEP), brace(), sk), stand(t), io((k - 1500) / 420)), rear(t), up); R.plant = sk > 0.5; const w = io((k - 420) / 280), m = R.man, long = S.parts[i].wp.long; m.lean = mix(m.lean, 2 - 10 * up, w); m.hd = mix(m.hd, -4, w); m.grip = g2(m.grip, [21, -45], w); m.wa = ang(m.wa, long ? -70 : -62, w); m.cape = 0.12 + 0.2 * w; }
  }
  const ord = [...A].sort((a, b) => a.y - b.y), tint = blk ? { f: 1, col: INK } : {};
  // 발굽 먼지
  const gapT = q > 1 ? 110 : 66, dust = (R) => { const i = R.i; for (let k = 0; k < 640 / gapT; k++) { const b = (Math.floor(t / gapT) - k) * gapT, age = (t - b) / 640; if (age > 1 || age < 0 || b < PL.T1 - 200) continue; const v = Math.abs(gap(PL, i ^ PL.me, b) - gap(PL, i ^ PL.me, b - 24)) / 24; if (b > PL.ko || v < 0.12) continue; const a = rnd(b * 0.13 + i * 7 + 3), X = gap(PL, i ^ PL.me, b), y = R.s * Math.max(0, X) * L.slope + (i ? -7 : 9); PUFF(g, K, F, -R.s * (X + 30 + a() * 26 + age * 26), y - 4 - a() * 5 - age * 22, 11 + age * 36 * (0.7 + v * 0.5), al * 0.85 * (1 - age) ** 1.1 * cl(age * 7), b * 0.11 + i, age * 0.52); } };
  const o0 = { al, ...tint }, tips = [];
  for (const R of ord) {
    const i = R.i; if (!blk && !ink) dust(R); SHAD(g, K, S, R.x, R.y + 1, R.sc, al * (blk ? 0 : 0.85));
    const fl = R.fl > 0.04 && !blk ? { f: cl(R.fl), col: WHITE } : {}, op = { ...o0, ...fl }, u = R.atk, b = R.act, man = R.man;
    if (R.bare) { const r2 = { ...R, man: null }; mount(g, K, S, r2, op, tw); continue; }
    // 휘두르는 무기의 자국
    const T = mount(g, K, S, R, op, tw); tips[i] = T;
    if (b && u > -b.D && u < b.F + 200 && b.style !== 'jab') { const zz = SWING[b.style], a0 = zz[1], a1 = zz[5], md = (a0 + a1) / 2, sw = Math.abs(a1 - a0) / 2, cur = Math.abs(man.wa - a0) / (sw * 2), len = S.parts[i].wp.wl * (S.parts[i].wp.long ? 0.66 : 0.95), M = mul(mul(T.M, at(T.grip[0], T.grip[1])), at(0, 0, md * D2R, 1, a1 > a0 ? 1 : -1)); g.add(M, -len, -len, len * 2, len * 2, 17, b.ko || b.crit ? [255, 150, 60, 1] : [255, 210, 140, 1], al * (blk ? 0 : 1) * cl(1 - (u - b.F) / 190), { col2: [0, 0, 0, 0.9], uv: [Math.max(cur, 0.02) / 1.35 + cl((u - b.F * 0.4) / 220) * 0.5, sw * D2R * 1.04, b.seed, b.ko || b.crit ? 0.42 : 0.32], tex: 0.8 }, null, 0); }
    else if (b && u > -b.D && u < b.F + 150) { const L2 = 150, M = mul(T.M, at(T.grip[0], T.grip[1], man.wa * D2R)); for (const [dy, a] of [[0, 1], [-6, 0.5], [7, 0.45]]) g.add(M, -30, dy - 5, L2, 10, 18, [255, 214, 150, 1], al * a * (blk ? 0 : 1) * cl(1 - (u - b.F) / 150), { col2: [255, 255, 255, 0.8], uv: [cl((u + b.D) / b.D) * 1.05, cl(u / 200), b.seed + dy, 2], sf: 0.3 }, null, 0); }
  }
  // 말에서 떨어지는 쪽
  const downs = []; if (gone && kf >= 0) for (const R of A) if (R.bare) {
    const i = R.i, s = R.s, k = kf, T1 = FALL, T2 = FALL + 200, x0 = -s * NEAR, x1 = -s * (tie ? 112 : L.el), y1 = (i ? -7 : 9) + (tie ? 0 : i ? 2 : 6), h0 = 118, a = cl(k / T1), b = cl((k - T1) / (T2 - T1)), x = k < T1 ? mix(x0, x1 + s * 22, a ** 0.72) : mix(x1 + s * 22, x1, out(b)), h = k < T1 ? h0 * (1 - a) + 4 * 92 * a * (1 - a) : 4 * 12 * b * (1 - b), rot = -s * (k < T1 ? mix(0, 2.5 * Math.PI, a ** 0.9) : 2.5 * Math.PI + Math.sin(b * Math.PI) * 0.12), sc = 1 + y1 * 0.0011;
    downs[i] = { x, y: y1 - h }; SHAD(g, K, S, x, y1 + 1, sc * 0.62, al * mix(0.4, 0.85, a));
    const M = mul(K, at(x, y1 - h - 9 * io(a * 1.1), rot, s * sc, sc)), fl = k < 170 ? { f: cl(0.85 - k / 200), col: WHITE } : {}, wob = Math.sin(k * 0.02) * (1 - a); drawMan(g, M, S.parts[i], { x: 0, y: 10, lean: -8 + wob * 20, hd: -16 + wob * 16, grip: g2([12, -52], [-26, -40], io(a)), wa: 0, two: 0, cape: mix(0.9, -1.4, a), leg: -46 + wob * 30, legs: 6 - wob * 26, drop: true }, { ...o0, ...fl }, tw, null);
    { // 손에서 날아간 무기: 빙글빙글 돌다 땅에 거꾸로 꽂혀 파르르 떪
      const b0 = S.parts[i].wp, l = b0.wl, w1 = cl(k / STICK), xe = -s * (tie ? 34 : L.ep), ye = y1 - 10, end = Math.PI * 4.5 + 0.16, wr = w1 < 1 ? mix(0.4, end, w1) : end + 0.09 * Math.sin((k - STICK) * 0.06) * cl(1 - (k - STICK) / 420) ** 2, wx = mix(x0 + s * 10, xe, w1), wy = ye - (w1 < 1 ? mix(128, 0, w1 ** 1.5) + 4 * 150 * w1 * (1 - w1) : 0), sc2 = 1 + ye * 0.0011;
      const M2 = mul(K, at(wx, wy, s * wr, s * sc2, sc2)); if (w1 === 1) SHAD(g, K, S, wx, ye + 1, 0.22, al * 0.8); g.add(M2, -l * mix(0.45, 0.86, io(w1 * 1.3 - 0.3)), -l * 0.1, l, l * 0.2, 23, tint.col || WHITE, al, { uv: b0.uv, bw: tint.f || 0 }, null, 0);
      if (k > STICK && k < STICK + 520) { const e = (k - STICK) / 520; for (let n = 0; n < 3; n++) PUFF(g, K, F, xe + (n - 1) * 14 * out(e), ye - 3 - 12 * out(e), 7 + 13 * out(e), al * 0.6 * (1 - e), n + 5, e * 0.6); }
    }
    if (k > T1 && k < T1 + 700) { const e = (k - T1) / 700; for (let n = 0; n < (q > 1 ? 4 : 9); n++) { const r = rnd(n * 7 + i * 3 + 1), dx = (r() - 0.5) * 2; PUFF(g, K, F, x1 + s * 22 + dx * (30 + 80 * out(e)), y1 - 4 - (6 + r() * 22) * out(e), 12 + 26 * out(e) * (0.6 + r() * 0.6), al * 0.75 * (1 - e) ** 1.2, n + 3, e * 0.6); } g.add(mul(K, at(x1 + s * 22, y1)), -120 * out(e), -30 * out(e), 240 * out(e), 60 * out(e), 24, F.dark, al * (1 - e) * 0.7, { bw: 0.35, col2: F.dust, uv: [i + 4, 0, 0, 0] }, null, 0); }
  }
  sky(g, W, H, F, t, al * (blk ? 0 : 1), q > 1 ? 24 : 60);
  fx3(g, K, S, L, t, al, { ...o, A, blk, tips });
  return { K, shx, shy, blk, ink, frame, A, z, downs };
}

// ── 맞는 순간의 빛: 별·칼자국·불똥·파편·먼지 고리 ──
function fx3(g, K, S, L, t, al, { q, RM, blows, slot, A, blk, tips }) {
  const PL = S.plan;
  for (const r of PL.runs) { const u = t - r.c; if (u < 0 || u > 520 || blk) continue; const e = u / 520, z = 60 + 130 * out(e); g.add(mul(K, at(0, 4)), -z, -z * 0.26, z * 2, z * 0.52, 24, S.F.dark, al * (1 - e) * 0.85, { bw: 0.34, col2: S.F.dust, uv: [r.c % 7, 0, 0, 0] }, null, 0); for (let n = 0; n < (q > 1 ? 3 : 8); n++) { const a = rnd(n * 5 + r.c * 0.01 + 2), d = (n % 2 ? 1 : -1) * (14 + a() * 70) * out(e); PUFF(g, K, S.F, d, 2 - (4 + a() * 26) * out(e), 9 + 22 * out(e), al * 0.62 * (1 - e) ** 1.2, n + 1, e * 0.65); } }
  for (const b of blows) {
    const u = t - b.at, big = b.ko || b.crit; if (u < 0 || u > 1100) continue; const v = slot(b.v), s = v ? -1 : 1, w = u - b.F, rr = rnd(b.seed * 97 + 11), px = -s * (big ? NEAR - 22 : NEAR - 40), py = (v ? -7 : 9) - (b.style === 'rise' ? 116 : 130), Z = 190, sz = Z * (b.ko ? 1.35 : b.crit ? 1.15 : 0.44 + b.dmg * 0.012), hold = w < 0 ? 1 : cl(1 - w / 110), gold = v ? [255, 170, 64, 1] : [255, 96, 60, 1], tan = (v ? 0.62 : -0.62) + (b.seed % 3 - 1) * 0.35;
    if (hold > 0 && !blk) { const z = sz * (0.86 + 0.14 * out(u / 40) + (w > 0 ? w / 110 * 0.35 : 0)); g.add(mul(K, at(px, py, rr() * 6)), -z / 2, -z / 2, z, z, 20, gold, al * hold, { col2: [0, 0, 0, 0.9], uv: [b.seed + 0.37, big ? 17 : 13, big ? 0.17 : 0.2] }, null, 0); }
    { const len = Z * (b.ko ? 3.4 : b.crit ? 1.9 : 1.0), th = Z * (b.ko ? 0.08 : b.crit ? 0.065 : 0.042), hd = cl(u / 45) * 1.05, tl = w < 40 ? 0 : cl((w - 40) / (b.ko ? 420 : 190)) * 1.05; if (tl < 1.05) g.add(mul(K, at(px, py, tan)), -len / 2, -th, len, th * 2, 18, gold, al, { col2: blk ? [255, 40, 20, 1] : WHITE, uv: [hd, tl, b.seed, big ? 5 : 3], sf: 0.36 }, null, 0); }
    if (w <= -20) continue; const e = Math.max(0, w) / 1000, n = Math.round((b.ko ? 56 : b.crit ? 44 : 14 + b.dmg * 0.5) * (q > 1 ? 0.4 : q ? 0.75 : 1) * (RM ? 0.3 : 1));
    if (big && w < 520) { const k = cl(w / 520), z = Z * (0.35 + 1.1 * out(k)); g.add(mul(K, at(px, py)), -z, -z * 0.92, z * 2, z * 1.84, 10, gold, al * (1 - k) ** 1.5 * 0.85, { bw: 0.11 * (1 - k * 0.7), col2: NO }, null, 0); }
    for (let i = 0; i < n; i++) { const a0 = (rr() < 0.5 ? 0 : Math.PI) + tan + (rr() - 0.5) * (big ? 1.7 : 1.3), sp = Z * (big ? 2.7 : 1.9) * (0.3 + rr()), life = 0.24 + rr() * (b.ko ? 0.75 : 0.42), z = 0.9 + rr() * 1.6; if (e > life) continue; const f = Math.exp(-e * 5.2), dr = (1 - f) / 5.2, vx = Math.cos(a0) * sp * f, vy = Math.sin(a0) * sp * f + 560 * e, vl = Math.hypot(vx, vy), ln = cl(vl * 0.034, 2, Z * 0.2), k = 1 - e / life, M = mul(K, at(px + Math.cos(a0) * sp * dr, py + Math.sin(a0) * sp * dr + 280 * e * e, Math.atan2(vy, vx))); g.add(M, -ln, -z, ln * 1.3, z * 2, 9, i % 3 ? [255, 214, 130, 1] : gold, al * k, { col2: NO, sf: 0.8 }, null, 0); }
    if (big && !RM) for (let i = 0; i < (q > 1 ? 5 : 11); i++) { const a0 = rr() * 6.28, sp = Z * (0.7 + rr() * 1.7), z = 3.5 + rr() * 7, sh = [rr(), rr(), rr(), 0], life = 0.55 + rr() * 0.4; if (e > life) continue; const dr = (1 - Math.exp(-e * 3)) / 3 + 0.05; g.add(mul(K, at(px + Math.cos(a0) * sp * dr, py + Math.sin(a0) * sp * dr * 0.85 + 380 * e * e - Z * 0.3 * dr, a0 + e * (rr() * 26 - 13), 1, 0.55 + 0.45 * Math.cos(e * 17 + i))), -z, -z, z * 2, z * 2, 25, [58, 48, 40, 1], al * cl((life - e) * 5) * cl(e * 26), { col2: [226, 206, 160, 1], uv: sh }, null, 0); }
  }
  // 힘을 모을 때 날 끝이 번쩍
  for (const b of blows) if (b.slow) { const u = t - b.at + b.D + b.slow * 0.72; if (u < 0 || u > 260) continue; const T = tips[slot(b.by)]; if (!T?.tip) continue; const p = pt(T.M, T.tip[0], T.tip[1]), z = 82 * L.u * Math.sin(Math.PI * cl(u / 260 * 1.1)); g.add(at(p[0], p[1]), -z, -z, z * 2, z * 2, 26, [190, 220, 255, 1], al, { col2: NO }, null, 0); }
}

// 일기토 들판: 말 달려와 부딪히고, 튕겨 나갔다 다시 달려들고, 진 쪽이 말에서 떨어짐. 지금 시각 하나로 자리·자세·카메라를 모두 셈함
// 해가 낮게 걸린 벌판에서 해를 등지고 싸움. 자리는 말 등 높이를 100으로 치는 들판 단위. 맞부딪히는 곳이 (0,0), 내 장수는 왼쪽 앞, 상대는 오른쪽 뒤에서 달려옴
import { riderSheet, gallop, rear, brace, stand, blendPose, solve, drawHorse, drawMan, mul, at } from './rider.js';
import { flat } from './bend.js';

const NO = [0, 0, 0, 0], WHITE = [255, 255, 255, 1], INK = [0, 0, 0, 1], ID = [1, 0, 0, 1, 0, 0], D2R = Math.PI / 180;
const cl = (t, a = 0, b = 1) => Math.max(a, Math.min(b, t)), out = (t) => 1 - (1 - cl(t)) ** 3, io = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const rnd = (seed) => { let h = (seed * 2654435761) >>> 0; return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
export const pt = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];

export const NEAR = 64, AWAY = 340, STEP = 340; // 맞닿은 거리 · 처음 나타나는 거리 · 한 걸음(ms)
export const FALL = 640, STICK = 900; // 말에서 떨어져 땅에 닿기까지 · 날아간 무기가 땅에 꽂히기까지(ms)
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

// ── 들판 빛깔: 해가 낮게 걸린 때. 땅 생김새·철·날씨에 따라 가라앉은 색 ──
export function fieldOf(p = {}) {
  const { land = 'plain', season = '여름', wx = 'clear', snow = 0, wet = 0 } = p, m = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  let [sky, glow, sun, gr] = { 봄: [[80, 88, 106], [236, 186, 142], [255, 208, 160], [92, 88, 58]], 여름: [[60, 60, 80], [238, 162, 96], [255, 190, 122], [88, 78, 48]], 가을: [[64, 48, 58], [232, 130, 72], [255, 168, 98], [106, 76, 44]], 겨울: [[82, 92, 108], [224, 198, 172], [255, 220, 186], [100, 92, 82]] }[season] || [[60, 60, 80], [238, 162, 96], [255, 190, 122], [88, 78, 48]], kd = 0.1, mt = 128, su = 1;
  if (land === 'desert') { gr = [150, 112, 70]; kd = 0.3; mt = 66; glow = m(glow, [244, 186, 116], 0.5); } else if (land === 'tundra') { gr = m(gr, [104, 104, 96], 0.7); mt = 104; } else if (land === 'forest') { gr = m(gr, [52, 60, 38], 0.6); sky = m(sky, [56, 66, 62], 0.4); mt = 120; } else if (land === 'hills') { gr = m(gr, [104, 84, 58], 0.4); mt = 150; } else if (land === 'mountain') { gr = m(gr, [92, 82, 74], 0.7); mt = 226; } else if (land === 'sea') { gr = [146, 124, 92]; kd = 0.85; mt = 56; }
  if (snow > 0.25) { const k = cl((snow - 0.15) * 1.6); gr = m(gr, [176, 178, 188], k); sky = m(sky, [92, 102, 120], k * 0.5); glow = m(glow, [226, 206, 192], k * 0.5); if (k > 0.5 && land !== 'sea') kd = 0.6; }
  if (wet > 0.3) gr = gr.map((v) => v * 0.78);
  if (wx === 'rain') { sky = [46, 52, 61]; glow = [126, 134, 139]; sun = [170, 186, 204]; su = 0; gr = m(gr, [70, 72, 70], 0.4).map((v) => v * 0.8); } else if (wx === 'snow') { sky = [98, 106, 118]; glow = [196, 200, 206]; sun = [226, 230, 238]; su = 0.10; } else if (wx === 'wind') { sky = m(sky, [112, 96, 80], 0.5); glow = m(glow, [214, 176, 130], 0.4); su = 0.7; }
  const c = (v) => [v[0], v[1], v[2], 1], dim = su < 0.2, dust = m(m(gr, [200, 164, 120], kd > 0.5 && kd < 0.7 ? 0.15 : 0.55), glow, wet > 0.3 || wx === 'rain' ? 0.12 : 0.42);
  return { sky: c(sky), glow, su, gr: [...gr, su], kd, mt, dust: c(dust), dark: c(m(dust.map((v) => v * 0.42), sky, 0.25)), reed: kd > 0.5 && kd < 0.7 ? [120, 108, 92] : m(gr, [128, 100, 62], 0.55), haze: c(m(glow, sky, 0.42).map((v) => v * 0.72)), wx, sd: Math.floor(((p.seed || 0) % 97) + 3), glow4: c(glow),
    sunc: [...sun, dim ? 0.55 : 1.15], amb: m(m(sky, [128, 130, 142], 0.5), glow, 0.12).map((v) => v * (dim ? 1.18 : 1.06)), gnd: m(gr, [96, 76, 60], 0.45).map((v) => v * 0.95), shade: m(gr.map((v) => v * 0.23), [16, 13, 19], kd > 0.5 && kd < 0.7 ? 0.1 : 0.2) };
}

// 그림 굽기: 자리만 먼저 잡고, S.bake(ms)를 프레임마다 불러 조금씩 구움
export function bakeField(g, S, L, dpr, lv) { const q = Math.min([4.8, 3.8, 2.8][lv], Math.max(2, Math.max(L.u * L.zi, L.ui * 0.8) * dpr)), F = (S.F = fieldOf(S.place)), k = riderSheet(g, `${S.id}|${q.toFixed(2)}|${g.boot}`, S.who, q, F.reed); S.parts = k.parts; S.bake = k.step; S.baked = k.done; S.gr = null; }

// ── 무기 놀림: [손 자리, 무기 각] 뒤로 당김 → 맞는 순간 → 휘두른 끝 ──
const SWING = { over: [[-15, -64], -152, [27, -46], 9, [22, -12], 58], rise: [[-17, -7], 146, [27, -42], -8, [6, -68], -100], jab: [[-20, -22], -4, [33, -34], -3, [30, -28], 4] };
const styleOf = (wp, b) => (['spear', 'snake', 'trident'].includes(wp) ? (b.ko || (b.crit && b.seed % 3) ? 'over' : 'jab') : b.ko ? 'over' : b.seed % 2 ? 'over' : 'rise');
const g2 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)], ang = (a, b, t) => a + (b - a) * t;

const wayY = (i, x, L) => (i ? -1 : 1) * Math.max(0, x) * L.slope + (i ? -6 : 8), depth = (y) => 1 + y * 0.0034; // 달려오는 길의 앞뒤 자리 · 멀수록 작게
// 한 사람의 자세
function actor(PL, S, i, t, X, o) {
  const s = i ? -1 : 1, side = i ^ PL.me, long = S.parts[i].wp.long, tw = warp(PL, t), p = tw / STEP + i * 0.37, m = { lean: 17, hd: -8, grip: long ? [8, -14] : [17, -24], wa: long ? -7 : -42, two: 0, cape: 0.10 };
  let run = null; for (const r of PL.runs) if (t >= r.a - 1) run = r; let Q = gallop(p), plant = false, x = gap(PL, side, t);
  if (run && !(run.ko && t >= run.c)) {
    const u = t - run.c;
    if (u > -100 && t < run.r0) { const k = u < 0 ? 0.52 * io((u + 100) / 100) : 0.52 + 0.10 * Math.sin(tw * 0.02 + i * 2); Q = blendPose(gallop(warp(PL, run.c) / STEP + i * 0.37 + Math.min(0, u) / STEP), rear(tw + i * 300), k); plant = k > 0.2; }
    else if (t >= run.r0 && t < run.r1) { // 튕겨 나감: 앞발을 들었다 → 땅을 긁으며 버팀 → 다시 달릴 채비
      const w = (t - run.r0) / (run.r1 - run.r0), up = run.lead === side ? 0.55 : 0.95, k = w < 0.18 ? mix(0.55, up, w / 0.18) : up * (1 - io((w - 0.18) / 0.34)); const B = blendPose(brace(), rear(tw + i * 300), k); Q = w > 0.72 ? blendPose(B, gallop(p), io((w - 0.72) / 0.28)) : B; plant = w < 0.86; m.lean = mix(17, 2, cl((1 - w) * 2)); if (long) { m.wa = -7 - 34 * Math.sin(Math.PI * cl(w)); m.grip = [6, -20]; }
    }
  }
  let fl = 0, atk = null, act = null;
  for (const b of PL.blows) {
    const u = t - b.at, by = b.by === side, W = b.W, D = b.D;
    if (by) {
      if (u < -(W + D) || u > b.F + 460) continue; const z = SWING[(b.style = b.style || styleOf(S.who[i].wp, b))], R0 = [...m.grip], w0 = m.wa; atk = u; act = b;
      if (u < -D) { const k = io((u + W + D) / (W * 0.75)); m.grip = g2(R0, z[0], k); m.wa = ang(w0, z[1], k); m.lean -= 20 * k; m.two = b.style === 'jab' ? 0 : 0.0; }
      else if (u < 0) { const k = 1 + u / D; m.grip = g2(z[0], z[2], k ** 1.2); m.wa = ang(z[1], z[3], k ** 1.6); m.lean += mix(-20, 14, k); m.bl = (z[3] - z[1]) * 1.6 * k ** 0.6 / D * 24; }
      else if (u < b.F) { m.grip = z[2]; m.wa = z[3]; m.lean += 14; }
      else { const k = u - b.F, e = out(k / 140), r = io((k - 150) / 300); m.grip = g2(g2(z[2], z[4], e), R0, r); m.wa = ang(ang(z[3], z[5], e), w0, r); m.lean += mix(14, 0, r); if (k < 140) m.bl = (z[5] - z[3]) * 3 * (1 - k / 140) ** 2 / 140 * 24; }
    } else {
      if (u < (b.ko ? -420 : -120) || u > b.F + 520) continue; const big = b.crit || b.ko;
      if (b.ko && u < 0) { const z = SWING[long ? 'over' : 'rise'], k = io((u + 420) / 330); m.grip = g2(m.grip, z[0], k); m.wa = ang(m.wa, z[1] * 0.86, k); m.lean -= 14 * k; }
      else if (u < 0) { if (atk == null) { const k = io((u + 120) / 110); m.grip = g2(m.grip, [20, -36], k); m.wa = ang(m.wa, long ? -62 : -76, k); m.two = k * 0.8; m.lean -= 6 * k; } } // 막으려 무기를 세움
      else { const k = u < b.F ? out(u / 45) : 1 - io((u - b.F) / 420); m.lean -= (big ? 46 : 20 + b.dmg * 0.4) * k; m.hd -= (big ? 24 : 12) * k; if (atk == null || atk > 120) { m.grip = g2(m.grip, [12, -46], k); m.wa = ang(m.wa, -96, k * 0.8); } fl = Math.max(fl, b.ko ? 0 : cl(1 - (u - 26) / (big ? 100 : 62)) * (big ? 1 : 0.85)); }
    }
  }
  return { i, s, x: -s * x, y: wayY(i, x, o), Q, plant, man: m, fl, atk, act, tw };
}

// ── 그리기 ──
// 빛: 해는 맞부딪히는 곳 뒤에 있으니 두 장수 모두 앞에서 비스듬히 받고, 해 쪽 가장자리가 빛남. fl: 불똥 빛
const lit = (g, F, X, w, fl, cast) => { const dx = cl(-X / 80, -1, 1) || 0.02, dy = -0.6, l = Math.hypot(dx, dy); g.lit({ sun: [dx / l, dy / l, -0.24, w], sunc: F.sunc, sky: F.amb, gnd: F.gnd, flash: fl, cast }); };
const spr = (g, M, b, al, o) => g.add(M, b.b[0], b.b[1], b.b[2] - b.b[0], b.b[3] - b.b[1], 23, o?.col || WHITE, al, { uv: b.uv, bw: o?.f || 0 }, null, 0);
const SHAD = (g, K, S, x, y, sc, al, w = 1) => spr(g, mul(K, at(x, y, 0, sc * w, sc)), S.parts[0].shadow, al);
const PUFF = (g, K, F, x, y, z, a, sd, k) => g.add(mul(K, at(x, y)), -z, -z * 0.8, z * 2, z * 1.6, 22, F.dark, a, { col2: F.dust, uv: [sd % 13, k, 0, 0] }, null, 0);
function mount(g, K, S, R, o, now, M = mul(K, at(R.x, R.y, 0, R.s * R.sc, R.sc))) {
  const P = S.parts[R.i], h = drawHorse(g, M, P, R.Q, solve(R.Q, R.plant), o, now); if (!R.man) return { M };
  const r = Math.atan2(h.saddle[1], h.saddle[0]) / D2R; return { M, ...drawMan(g, M, P, { ...R.man, base: h.saddle, lean: R.man.lean + r * 0.62 }, o, now, h.bit) };
}
// 해를 등지고 앞으로 길게 눕는 그림자
const LAY = (K, R, x, y) => { const k = cl(R.x * 0.0078, -1, 1); return mul(K, [R.s * R.sc, 0, -k * R.sc, -0.44 * R.sc, x, y]); };
const shade = (g, K, S, R, al, now) => { if (S.F.su < 0.2) return; { const p = pt(K, R.x, R.y); lit(g, S.F, R.x, 1, [0, p[1], Math.hypot(K[0], K[1]) * 88 * R.sc, 1], S.F.shade); } mount(g, K, S, R, { al: al * 0.9, lite: true }, now, LAY(K, R, R.x, R.y)); };
const ground = (g, K, F, al, o) => { const k = 1 / 1.64, X = o.half * 1.64, top = o.up * 1.64, bot = o.down * 1.64, h = (top + bot) / 2; g.add(mul(K, at(o.x || 0, 0, 0, k)), -X, -top, X * 2, h * 2, 30, F.sky, al, { col2: F.gr, uv: [top - h - o.hz * 1.64, o.scroll * 1.64, o.flash || 0, o.speed || 0], r: [F.glow[0] / 255, F.glow[1] / 255, F.glow[2] / 255, o.dim || 0], bw: o.hz * 1.64, tex: F.mt * (o.mk || 1), sf: F.sd + F.kd }, null, 0); };
const army = (g, K, S, i, x, y, sc, al, o) => spr(g, mul(K, at(x, y, 0, sc)), S.parts[i].army, al, o);
// 마른 풀: 멀리 있는 것은 작고 흐리게, 카메라 가까운 것은 크고 어둡게. front 0 말 뒤, 1 말 앞
function grass(g, K, S, L, wh, t, al, q, front, rim) {
  const F = S.F; if (F.kd > 0.7) return; if (!S.gr) { const r = rnd(F.sd * 5 + 2), n = F.kd > 0.2 ? 24 : 54; S.gr = Array.from({ length: n }, () => { const v = r(), y = -L.hz * 0.62 + v ** 1.25 * L.hz * 3.6; return { x: (r() * 2 - 1) * 1.15, y, s: 0.10 + 0.62 * Math.max(0, (y + L.hz) / L.hz - 0.3) * (0.7 + r() * 0.6), f: r() < 0.5 ? -1 : 1, h: 0.75 + r() * 0.5, p: r() * 6 }; }).filter((a) => a.y < -16 || a.y > 22).sort((a, b) => a.y - b.y); }
  const k0 = S.gr.length; for (const [lo, hi, m] of front ? [[14, 62, 0.62], [62, 999, 0.40]] : [[-999, -30, 0.95], [-30, 14, 0.8]]) { let on = false; for (let k = 0; k < k0; k++) { const a = S.gr[k]; if (a.y < lo || a.y >= hi || (q > 1 && k % 2)) continue; if (!on) { lit(g, { ...F, amb: F.amb.map((v) => v * m), gnd: F.gnd.map((v) => v * m) }, 40, rim * 0.6); on = true; } flat(g, mul(K, at(a.x * wh, a.y, Math.sin(t * 0.0017 + a.p) * 0.05, a.f * a.s, a.s * a.h)), S.parts[0].reed, al, 1, 0.45); } }
}
// 비·눈
function sky(g, W, H, F, t, al, n) {
  if (F.wx !== 'rain' && F.wx !== 'snow') return; const r = rnd(77), sn = F.wx === 'snow';
  for (let i = 0; i < n; i++) {
    const a = r(), b = r(), v = 0.6 + r() * 0.7, y = ((b + (t / (sn ? 5200 : 520)) * v) % 1) * (H + 80) - 40, x = ((a + (sn ? Math.sin(t * 0.001 + i) * 0.03 : -t * 0.00014 * v)) % 1 + 1) % 1 * (W + 40) - 20;
    if (!sn) { const z = 0.4 + v * 0.3, l = 18 + v * 24; g.add(at(x, y, 0.20), -z, -l, z * 2, l * 2, 23, [178, 194, 210, 1], al * 0.26, { uv: NO, bw: 2 }, null, 0); }
    else if (i % 7) { const z = 0.7 + (v - 0.6) * 1.9; g.add(at(x, y), -z, -z, z * 2, z * 2, 0, [238, 240, 246, 1], al * (0.45 + (v - 0.6) * 0.5), { r: [z, z, z, z] }, null, 0); }
    else { const z = 7 + (v - 0.6) * 12; g.add(at(x, (y * 1.35) % (H + 40)), -z, -z, z * 2, z * 2, 9, [232, 236, 244, 1], al * 0.30, { uv: [1, 0, 0, 0] }, null, 0); } // 눈앞을 스치는 흐릿한 눈송이
  }
}
// 바람에 흘러가는 먼지 띠
const haze = (g, W, y, h, F, t, al, n, sd) => { for (let k = 0; k < n; k++) { const v = 0.018 + (k % 3) * 0.009, w = W * (0.62 + (k % 2) * 0.3), x = ((k * 0.37 + sd + t * v / W) % 1) * (W + w * 2) - w; g.add(at(x, y + ((k * 53) % 40 - 20) * 0.6), -w, -h, w * 2, h * 2, 22, F.haze, al, { col2: F.glow4, uv: [k * 3.1 + sd, 0.34, 0, 0] }, null, 0); } };

// 소개: 화면을 비스듬히 갈라 두 장수의 상반신을 가까이서 보여 줌
export function drawIntro(g, S, L, W, H, t, al, o) {
  const { q, RM } = o, PL = S.plan, F = S.F, shut = t < 260 ? (1 - out(t / 260)) * (W + H) * 0.5 : 0, go = cl((t - (PL.T1 - 260)) / 260), C = L.cut, N = C.n, d0 = N[0] * C.x + N[1] * C.y, w = L.ui * 0.9;
  const side = [1, 0].map((i) => {
    const s = i ? -1 : 1, B = L.pane[i], z = L.ui * (1 + (RM ? 0 : 0.055 * cl(t / PL.T1) + 0.10 * go * go)), dist = (t / STEP) * 320, bob = 0, X = s * (mix(-0.30, 0, out((t - 30) / 620)) * W + go ** 3 * W * 0.8), x = B.x + X - s * L.fx * z, y = B.y + 132 * z + bob, K = at(x, y, 0, z), KB = at(B.x - s * L.fx * z + X * 0.25, y, 0, z); return { i, s, z, dist, y, K, KB, cut: i ? [N[0], N[1], d0 + shut] : [-N[0], -N[1], -d0 + shut] };
  });
  g.back(o.bk, al, (al) => { for (const { i, s, z, dist, y, KB, cut } of side) {
    g.half(cut); ground(g, KB, F, al, { x: s * 92, half: (W * 1.5) / z, up: (y + 40) / z, down: Math.max(40, H - y + 40) / z, hz: 74, scroll: s * dist * 0.8, speed: RM ? 0.2 : 0.8, mk: 0.8, dim: 0.14 });
    if (q < 2) { const aw = 300 * 0.62, n = Math.ceil(W / z / aw) + 2, off = (dist * 0.22) % aw; for (let k = -n; k <= n; k++) army(g, KB, S, i, k * aw - s * off, -70, 0.62, al, { f: 0.34, col: F.haze }); }
  } });
  for (const { i, s, K, cut } of side) {
    g.half(cut); const tw = t, long = S.parts[i].wp.long, up = io((t - (PL.T1 - 430)) / 300), R = { i, s, x: 0, y: 0, sc: 1, Q: gallop(tw / STEP + i * 0.37), plant: false, man: { lean: 13 + 6 * go, hd: -6, grip: long ? g2([8, -14], [14, -40], up) : g2([20, -18], [-6, -52], up), wa: long ? mix(-7, -46, up) : mix(-20, -120, up), two: 0, cape: 0.10 } };
    for (let k = 0; k < (q > 1 ? 3 : 7); k++) { const b = Math.floor(t / 84) - k, age = (t - b * 84) / 620, a = rnd(b * 13 + i * 7 + 3); if (age > 1 || age < 0) continue; PUFF(g, K, F, -s * (10 + a() * 40 + age * 190), -46 - a() * 40 - age * 30, 26 + age * 46, al * 0.34 * (1 - age) * cl(age * 6), b * 3.7 + i, 0.2 + age * 0.4); }
    lit(g, F, -s * 90, w); mount(g, K, S, R, { al, q }, tw);
    for (let k = 0; k < (q > 1 ? 1 : 3); k++) { const b = Math.floor(t / 150) - k, age = (t - b * 150) / 480, a = rnd(b * 17 + i * 5 + 9); if (age > 1 || age < 0) continue; PUFF(g, K, F, -s * (-90 + a() * 60 + age * 300), -62 + a() * 12 - age * 10, 20 + age * 40, al * 0.30 * (1 - age) * cl(age * 6), b * 2.3 + i, 0.2 + age * 0.5); }
  }
  g.half(null); const a = Math.atan2(N[0], -N[1]), len = (W + H) * 1.2, M = (k) => at(C.x + N[0] * k, C.y + N[1] * k, a);
  for (const k of shut ? [shut, -shut] : [0]) g.add(M(k), -len / 2, -2.2, len, 4.4, 0, [10, 7, 6, 1], al, {}, null, 0); // 가르는 검은 틈
  return { shx: 0, shy: 0 };
}

// 들판: 달려들어 부딪힘
export function drawField(g, S, L, W, H, t, al, o) {
  const PL = S.plan, F = S.F, { q, RM, still, blows, slot, kt, KF, tie, winner, loser } = o, tw = warp(PL, t), kf = kt - KF;
  // 카메라: 멀리서 둘을 다 담다가 부딪힐 때 다가감
  let zo = L.zo, fx = 0, fy = L.fy, z = zo, shx = 0, shy = 0, dim = 0, roll = 0, slowK = 0, hot = 0, hx = 0, hy = -132; let run = null; for (const r of PL.runs) if (t >= r.a - 1) run = r;
  if (run) {
    const zi = run.ko ? L.zi * 1.06 : L.zi;
    if (t < run.c) { const k = (t - run.a) / (run.c - run.a); if (run.slow) { slowK = io((k - run.k0) / 0.12) * (1 - io((k - run.k1) / (1 - run.k1))); z = mix(zo, mix(zo, zi, 0.62), io((k - run.k0 * 0.4) / (run.k0 * 0.8))); z = mix(z, zi * 1.06, cl((k - run.k1) / (1 - run.k1)) ** 2); dim = Math.max(dim, 0.26 * slowK); } else z = mix(zo, zi, cl((k - 0.3) / 0.7) ** 2); }
    else if (t < run.r0) z = zi; else if (!run.ko) { const w = (t - run.r0) / (run.r1 - run.r0); z = mix(zi, zo, io(w * 1.6)); }
  }
  if (kt >= 0) { const wx = tie ? 0 : winner ? -L.ex : L.ex, k = io((kf - 160) / 760); z = mix(L.zi * 1.06, mix(L.zi, L.zo, 0.5), io(kf / 320)); z = mix(z, L.zi * L.ze * (tie ? 0.9 : 1), io((kf - 560) / 800)); fx = mix(0, wx, k); fy = mix(L.fy, -(L.ge - L.cy) / (L.zi * L.ze * L.u), io((kf - 360) / 760)); }
  if (RM) z = mix(z, L.zi * 0.8, 0.6);
  for (const b of blows) {
    const u = t - b.at, big = b.ko || b.crit, v = slot(b.v), sv = v ? -1 : 1;
    if (b.slow && !b.ko && u < 0 && u > -(b.slow + b.D + 60)) { const k = io((u + b.slow + b.D + 60) / (b.slow * 0.7)); slowK = Math.max(slowK, k); dim = Math.max(dim, 0.22 * k); if (!RM) { z = Math.max(z, L.zi * (1 + 0.07 * k)); fx = mix(fx, (slot(b.by) ? 1 : -1) * 20, k); } }
    if (u >= 0 && u < 620) { const k = u < b.F ? 1 : cl(1 - (u - b.F) / 320); if (!RM && !b.ko) z += L.zi * (big ? 0.09 : 0.03 + b.dmg * 0.0008) * k * k; const A = (b.ko ? 13 : b.crit ? 11 : 4 + b.dmg * 0.15) * cl(1 - u / (big ? 460 : 260)) ** 1.6 * (still ? 0 : 1); shx += Math.sin(u * 0.105 + b.seed) * A + Math.sin(u * 0.137) * A * 0.5; shy += Math.cos(u * 0.151) * A * 0.75; roll += Math.sin(u * 0.09 + b.seed) * A * 0.0009; if (big) dim = Math.max(dim, 0.34 * (u < b.F ? 1 : cl(1 - (u - b.F) / 300))); const h = (big ? 0.95 : 0.55) * (u < b.F * 0.6 ? 1 : Math.exp(-(u - b.F * 0.6) / 85)); if (h > hot) { hot = h; hx = -sv * (big ? NEAR - 30 : NEAR - 52); hy = -134; } }
  }
  const frame = kt >= 0 && kt < 50 && !still ? 0.85 : kt >= 50 && kt < KF + 40 && !still ? -0.94 : 0, ink = frame < -0.5 || (kt >= 0 && kt < 50 && !still), blk = ink ? 1 : 0;
  const K = mul(at(W / 2 + shx, L.cy + shy, roll, z * L.u), [1, 0, 0, 1, -fx, -fy]), wh = W / 2 / (zo * L.u) + 60, tint = blk ? [9, 4, 4, 1] : null;
  // 뒤: 해·산·땅, 늘어선 두 나라 군사
  g.back(o.bk, al, (al) => {
  ground(g, K, F, al, { half: wh * 1.5, up: (H * 1.1) / (zo * L.u), down: (H * 0.9) / (zo * L.u), hz: L.hz, scroll: 0, speed: 0.10 + slowK * 0.3, dim: blk ? 0 : dim * 0.8, flash: frame });
  { const sc = 0.5, w = 300 * sc, n = Math.ceil(wh / w) + 1; for (const i of [0, 1]) for (let k = 0; k < n; k++) army(g, K, S, i, (i ? 1 : -1) * (46 + w * k) - (i ? 0 : w), -L.hz + 4 - Math.abs(Math.sin(t * (kt > KF && i === winner ? 0.010 : 0.002) + k * 2.1 + i)) * (kt > KF && i === winner ? 2.4 : 0.4), sc, al, { f: ink ? 0.9 : 0.30 + dim * 0.4, col: ink ? [20, 4, 4, 1] : F.haze }); }
  if (!ink && !RM) haze(g, W, pt(K, 0, -L.hz + 8)[1], 34 * z * L.u, F, t, al * 0.30, q > 1 ? 2 : 4, F.sd * 0.13);
  });
  // 두 장수
  const A = [0, 1].map((i) => actor(PL, S, i, t, 0, L)), gone = kt >= 0; for (const R of A) R.sc = depth(R.y);
  if (gone) for (const R of A) {
    const i = R.i, lost = tie || i === loser, k = Math.max(0, kf); R.x = -R.s * NEAR; R.y = wayY(i, 0, L); R.sc = depth(R.y); if (kt < KF) { R.Q = gallop(0.86 + i * 0.1); R.plant = false; continue; }
    if (lost) { const run2 = k < 200 ? 0.25 * k * (k / 200) : k * 0.56 - 62; R.x += R.s * run2 * 0.95; R.y += (R.s < 0 ? -1 : 1) * k * 0.008; R.sc = depth(R.y); R.Q = k < 260 ? blendPose(rear(k), gallop(k / STEP), io((k - 60) / 200)) : gallop(k / STEP); R.fall = k; R.bare = true; }
    else { // 이긴 쪽: 지나치며 고삐를 당겨 말을 세우고, 앞발을 들며 무기를 치켜듦
      const e = out(k / 760); R.x = -R.s * mix(NEAR, L.ew, e); const up = io((k - 560) / 320) * (1 - io((k - 1500) / 520)), sk = io((k - 140) / 280); R.Q = blendPose(blendPose(blendPose(gallop(0.86 + k / STEP), brace(), sk), stand(t), io((k - 1500) / 520)), rear(t), up * 0.92); R.plant = sk > 0.5; const w = io((k - 460) / 380), m = R.man, long = S.parts[i].wp.long; m.lean = mix(m.lean, 3 - 8 * up, w); m.hd = mix(m.hd, -3, w); m.grip = g2(m.grip, [22, -52], w); m.wa = ang(m.wa, long ? -66 : -58, w); m.bl = 0; m.cape = 0.10 + 0.14 * w; }
  }
  const ord = [...A].sort((a, b) => a.y - b.y), rim = cl(z * L.u * 1.05, 0.9, 3.4), sun = pt(K, hx, hy), fire = hot > 0.02 && !ink ? [sun[0], sun[1], 62 * z * L.u, hot] : null, o0 = { al, tint, q };
  if (!ink) grass(g, K, S, L, wh, t, al, q, 0, rim);
  // 누운 그림자 먼저 (사람과 말 위에 겹치지 않게)
  for (const R of ord) SHAD(g, K, S, R.x, R.y + 1, R.sc, al * (ink ? 0.5 : F.su < 0.2 ? 0.8 : 0.62)); if (!ink && q < 2) for (const R of ord) shade(g, K, S, R.bare ? { ...R, man: null } : R, al, tw);
  // 발굽 먼지
  const gapT = q > 1 ? 110 : 58, dust = (R, front) => { const i = R.i; for (let k = 0; k < 760 / gapT; k++) { const n = Math.floor(t / gapT) - k, b = n * gapT, age = (t - b) / 760; if (age > 1 || age < 0 || b < PL.T1 - 200 || (n % 3 === 0) !== front) continue; const X = gap(PL, i ^ PL.me, b), v = Math.abs(X - gap(PL, i ^ PL.me, b - 24)) / 24; if (b > PL.ko || v < 0.12) continue; const a = rnd(b * 0.13 + i * 7 + 3), y = wayY(i, X, L), sc = depth(y); PUFF(g, K, F, -R.s * (X + 20 + a() * 46 + age * 34), y - (2 + a() * 8 + age * 34) * sc, (13 + age * 58 * (0.7 + v * 0.4)) * sc, al * (front ? 0.46 : 0.80) * (1 - age) ** 1.1 * cl(age * 7), b * 0.11 + i, 0.02 + age * 0.42); } };
  // 손에서 떨어져 나간 무기: 한 바퀴 돌아 땅에 비스듬히 꽂힘 (처음엔 사람 앞에, 꽂힐 때는 뒤에)
  const flung = (R) => {
      const i = R.i, s = R.s, k = kf, x0 = -s * NEAR, y1 = wayY(i, 0, L) + (tie ? 0 : i ? 3 : 6), b0 = S.parts[i].wp, l = b0.wl, w1 = cl(k / STICK), xe = -s * (tie ? 30 : L.ep), ye = y1 - 30, end = Math.PI * 2.5 + 0.22, wr = w1 < 1 ? mix(0.5, end, w1 ** 0.9) : end + 0.06 * Math.sin((k - STICK) * 0.055) * cl(1 - (k - STICK) / 460) ** 2, wx = mix(x0 + s * 14, xe, w1), wy = ye - (w1 < 1 ? mix(126, 0, w1 ** 1.6) + 4 * 118 * w1 * (1 - w1) : 0), sw = depth(ye), c = mix(0.42, 0.88, io(w1 * 1.3 - 0.3)); lit(g, F, wx, rim, null); if (w1 === 1) SHAD(g, K, S, wx, ye + 1, 0.2, al * 0.7);
      flat(g, mul(K, at(wx, wy, s * wr, s * sw, sw)), { uv: b0.uv, b: [-l * c, b0.b[1], l * (1 - c), b0.b[3]] }, al, 1.1, 1, tint); if (k > STICK && k < STICK + 520 && !ink) { const e = (k - STICK) / 520; for (let n = 0; n < 3; n++) PUFF(g, K, F, xe + (n - 1) * 10 * out(e), ye - 3 - 10 * out(e), 6 + 12 * out(e), al * 0.45 * (1 - e), n + 5, 0.1 + e * 0.6); }
  };
  if (gone && kf >= STICK * 0.5) for (const R of A) if (R.bare) flung(R);
  const tips = []; for (const R of ord) {
    if (!ink) dust(R, false); lit(g, F, R.x, rim, fire); const add = R.fl > 0.04 && !ink ? [255, 214, 170, cl(R.fl) * 0.09] : null;
    if (R.bare) mount(g, K, S, { ...R, man: null }, { ...o0, add }, tw); else tips[R.i] = mount(g, K, S, R, { ...o0, add }, tw); if (!ink) dust(R, true);
  }
  // 말에서 떨어지는 쪽: 안장에서 뒤로 밀려나 등부터 떨어지고, 흙먼지를 일으키며 미끄러져 멈춤
  const downs = []; if (gone && kf >= 0) for (const R of A) if (R.bare) {
    const i = R.i, s = R.s, k = kf, a = cl(k / FALL), b = cl((k - FALL) / 420), x0 = -s * NEAR, x1 = -s * (tie ? 104 : L.el), xm = x1 + s * 34, y1 = wayY(i, 0, L) + (tie ? 0 : i ? 3 : 6), sc = depth(y1), x = a < 1 ? mix(x0, xm, a ** 0.8) : mix(xm, x1, out(b)), h = a < 1 ? mix(105, 15, a * a) + 4 * 26 * a * (1 - a) : 15 + 4 * 5 * cl(b * 2.4) * (1 - cl(b * 2.4)), rot = -s * (a < 1 ? 1.62 * io(a * 1.02) : 1.62 - 0.05 * Math.sin(b * Math.PI)), wob = Math.sin(k * 0.016) * (1 - a);
    downs[i] = { x, y: y1 - h }; if (F.su >= 0.2 && !ink) SHAD(g, K, S, x, y1 + 2, sc * 0.62, al * mix(0.3, 0.8, a));
    lit(g, F, x, rim, null);
    if (kf < STICK * 0.5) flung(R);
    drawMan(g, mul(K, at(x, y1 - h * sc, 0, s * sc, sc)), S.parts[i], { base: at(0, 0, s * rot), lean: s * rot / D2R + (a < 1 ? -10 + wob * 16 : 6), hd: mix(-18, 12, b) + wob * 12, grip: g2([10, -50], [-22, -30], io(a)), wa: 0, two: 0, cape: mix(0.4, -0.35, a), leg: mix(-22, 24, io(a)) + wob * 16, legs: mix(8, -18, io(a)), drop: true, limp: io(a) }, { ...o0 }, tw * mix(1, 0.15, b), null);
    if (k > FALL - 20 && k < FALL + 1000) { const e = (k - FALL + 20) / 1000; for (let n = 0; n < (q > 1 ? 5 : 12); n++) { const r = rnd(n * 7 + i * 3 + 1), dx = (r() - 0.5) * 2; PUFF(g, K, F, mix(xm, x1, r()) + dx * (24 + 74 * out(e)), y1 - 3 - (5 + r() * 30) * out(e), 12 + 34 * out(e) * (0.6 + r() * 0.6), al * 0.55 * (1 - e) ** 1.3, n + 3, 0.1 + e * 0.55); } }
  }
  if (!ink) grass(g, K, S, L, wh, t, al, q, 1, rim);
  sky(g, W, H, F, t, al * (ink ? 0.4 : 1), q > 1 ? 26 : 70); fx3(g, K, S, L, t, al, { ...o, A, ink, tips });
  return { K, shx, shy, blk: ink, ink, frame, A, z, downs };
}

// ── 부딪히는 순간: 쇠와 쇠가 긁히는 불똥, 눈부심, 튀는 흙과 갑옷 조각 ──
function fx3(g, K, S, L, t, al, { q, RM, blows, slot, ink, tips }) {
  const PL = S.plan, F = S.F;
  if (!ink) for (const r of PL.runs) { const u = t - r.c; if (u < 0 || u > 700) continue; const e = u / 700; for (let n = 0; n < (q > 1 ? 4 : 10); n++) { const a = rnd(n * 5 + r.c * 0.01 + 2), d = (n % 2 ? 1 : -1) * (8 + a() * 44 + (10 + a() * 62) * out(e)); PUFF(g, K, F, d, 6 - a() * 6 - (2 + a() * 30) * out(e), 9 + a() * 8 + 34 * out(e), al * 0.44 * cl(u / 90) * (1 - e) ** 1.2, n + 1, 0.22 + e * 0.5); } }
  for (const b of blows) {
    const u = t - b.at, big = b.ko || b.crit; if (u < 0 || u > 1300) continue; const v = slot(b.v), s = v ? -1 : 1, w = u - b.F, rr = rnd(b.seed * 97 + 11), px = -s * (big ? NEAR - 30 : NEAR - 52), py = (v ? -6 : 8) - (b.style === 'rise' ? 122 : 138), tan = (v ? 0.62 : -0.62) + (b.seed % 3 - 1) * 0.35, e = (Math.min(u, b.F) * 0.16 + Math.max(0, u - b.F)) / 1000;
    // 눈부심: 작고 짧게
    { const k = w < 0 ? 1 : cl(1 - w / 120), z = (big ? 74 : 44) * (0.85 + 0.3 * out(u / 60)); if (k > 0) { g.add(mul(K, at(px, py)), -z, -z, z * 2, z * 2, 9, [255, 176, 96, 1], al * k * 0.55, { col2: NO, sf: 1.6 }, null, 0); { const l = b.ko ? 210 : big ? 84 : 46, h = b.ko ? 3.4 : 2.0; g.add(mul(K, at(px, py, tan)), -l, -h, l * 2, h * 2, 18, [255, 196, 130, 1], al * k * (b.ko ? 1 : 0.8), { col2: [255, 246, 230, 0.9], uv: [1.05, 0, b.seed, 0], sf: 0.34 }, null, 0); } } }
    const n = Math.round((b.ko ? 64 : b.crit ? 54 : 20 + b.dmg * 0.6) * (q > 1 ? 0.4 : q ? 0.75 : 1) * (RM ? 0.3 : 1));
    for (let i = 0; i < n; i++) { const a0 = (rr() < 0.62 ? 0 : Math.PI) + tan + (rr() - 0.5) * (big ? 1.5 : 1.1), sp = (big ? 430 : 300) * (0.15 + rr() ** 1.6), life = 0.22 + rr() * (big ? 0.80 : 0.5), z = 0.42 + rr() * 0.75; if (e > life) continue; const f = Math.exp(-e * 4.2), dr = (1 - f) / 4.2, vx = Math.cos(a0) * sp * f, vy = Math.sin(a0) * sp * f + 620 * e, vl = Math.hypot(vx, vy), ln = cl(vl * 0.030, 1.2, 26), k = 1 - e / life, r0 = 3 + (i * 7.3 % 1) * 26 + (i % 5) * 3, X = px + Math.cos(a0) * (sp * dr + r0), Y = py + Math.sin(a0) * (sp * dr + r0) + 310 * e * e; if (Y > 6) continue; const hot = k > 0.66 ? [255, 236, 198, 1] : k > 0.36 ? [255, 176, 88, 1] : [222, 96, 40, 1]; g.add(mul(K, at(X, Y, Math.atan2(vy, vx))), -ln, -z, ln * 1.25, z * 2, 9, hot, al * Math.min(1, k * 1.8), { col2: NO, sf: 0.6 }, null, 0); }
    if (big && !RM) { const e2 = Math.max(0, w) / 1000; for (let i = 0; i < (q > 1 ? 5 : 12); i++) { const a0 = -1.57 + (rr() - 0.5) * 2.6, sp = 90 + rr() * 210, z = 0.7 + rr() * 1.9, sh = [rr(), rr(), rr(), 0], life = 0.7 + rr() * 0.5; if (e2 > life || w < 0) continue; const X = px + Math.cos(a0) * sp * e2, Y = py + Math.sin(a0) * sp * e2 + 330 * e2 * e2; if (Y > 8) continue; g.add(mul(K, at(X, Y, a0 + e2 * (rr() * 30 - 15), 1, 0.5 + 0.5 * Math.cos(e2 * 19 + i))), -z, -z, z * 2, z * 2, 25, [26, 21, 19, 1], al * cl((life - e2) * 5), { col2: [128, 106, 82, 1], uv: sh }, null, 0); } }
  }
  // 힘을 모을 때 날 끝이 해를 받아 번뜩임
  for (const b of blows) if (b.slow) { const u = t - b.at + b.D + b.slow * 0.72; if (u < 0 || u > 280) continue; const T = tips[slot(b.by)]; if (!T?.tip) continue; const p = pt(T.M, T.tip[0], T.tip[1]), z = 52 * L.u * L.zi * Math.sin(Math.PI * cl(u / 280 * 1.1)); g.add(at(p[0], p[1], 0.3), -z, -z, z * 2, z * 2, 26, [255, 226, 186, 1], al * 0.9, { col2: NO }, null, 0); }
}

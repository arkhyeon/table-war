// 소리 재료: 파일 없이 셈으로 만드는 악기와 소음 (뒤에서 도는 일꾼 worker.js가 부름 — 화면이 끊기지 않게)
// 폰 스피커는 300Hz 아래를 거의 못 내므로, 큰북 같은 낮은 소리에도 가운데 음(300~3000Hz)을 꼭 섞음
export const SR = 44100;
export const TAU = Math.PI * 2;
export const rng = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const hz = (m) => 440 * 2 ** ((m - 69) / 12); // 음 번호(가운데 도 60) → 진동수
export const make = (dur, sr = SR) => new Float32Array(Math.max(1, Math.floor(dur * sr)));

// ── 거르개 ──
export function biquad(type, f, q, sr, gain = 0) {
  const w = TAU * Math.min(f, sr * 0.47) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (gain / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = b1; a2 = 1 - al / A; } // pk: 한 곳만 올리거나 내림
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let z1 = 0, z2 = 0;
  return (x) => { const y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; };
}
export function filt(x, type, f, q, sr = SR, gain = 0) { const h = biquad(type, f, q, sr, gain); for (let i = 0; i < x.length; i++) x[i] = h(x[i]); return x; }
// 움직이는 거르개(바람·칼 휘두름): f(t) 진동수, 좁을수록 휘파람처럼
export function sweep(x, mode, ff, q, sr = SR) {
  let lp = 0, bp = 0; const k = 1 / q;
  for (let i = 0; i < x.length; i++) { const g = Math.tan(Math.PI * Math.min(0.45, ff(i / sr) / sr)), a = 1 / (1 + g * (g + k)); const v = x[i], b1 = a * (bp + g * (v - lp)), l1 = lp + g * b1; bp = 2 * b1 - bp; lp = 2 * l1 - lp; x[i] = mode === 'lp' ? l1 : mode === 'hp' ? v - k * b1 - l1 : b1 * k; }
  return x;
}
export function noise(dur, env, R, sr = SR) { const x = make(dur, sr); for (let i = 0; i < x.length; i++) x[i] = (R() * 2 - 1) * env(i / sr); return x; }
// 갈색 소음(낮은 웅웅거림)
export function brown(dur, R, sr = SR) { const x = make(dur, sr); let y = 0; for (let i = 0; i < x.length; i++) { y = y * 0.995 + (R() * 2 - 1) * 0.08; x[i] = y; } return x; }
export const mix = (out, x, at = 0, g = 1, sr = SR) => { const o = Math.round(at * sr), n = Math.min(x.length, out.length - o); for (let i = Math.max(0, -o); i < n; i++) out[o + i] += x[i] * g; return out; };
export const decay = (t60, a = 0.001) => (t) => (t < a ? t / a : 10 ** (-3 * (t - a) / t60)); // 얼른 났다가 t60초에 걸쳐 사라짐
export const hump = (dur, k = 1) => (t) => (t >= dur ? 0 : Math.sin(Math.PI * (t / dur) ** k)); // 부풀었다 꺼짐
// 크기 맞추기: 귀에 잘 들리는 대역으로 보고 가장 큰 순간(50ms)을 같게, 뾰족한 곳은 부드럽게 눌러 찢어지지 않게
export function level(x, target = 0.2, sr = SR, fade = 0.02) {
  const h = biquad('hp', 260, 0.7, sr), w = Math.max(1, Math.floor(sr * 0.05)); let e = 0, m = 0; const q = new Float32Array(w);
  for (let i = 0; i < x.length; i++) { const y = h(x[i]), s = (y * y + x[i] * x[i] * 0.12) / w, k = i % w; e += s - q[k]; q[k] = s; if (e > m) m = e; }
  const g = target / Math.sqrt(m + 1e-12), nf = Math.floor(fade * sr);
  for (let i = 0; i < x.length; i++) { let y = x[i] * g; const a = Math.abs(y); if (a > 0.7) y = Math.sign(y) * (0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); if (i > x.length - nf) y *= (x.length - i) / nf; x[i] = y; }
  return x;
}

// 빠르기를 낮춰 메모리를 아낌: 새 빠르기로 담을 수 없는 높은 소리는 깎고 옮겨 담음
export function thin(x, from, to) {
  const W = 14, r = from / to, c = 0.94 / r, n = Math.floor(x.length / r), y = new Float32Array(n), P = 160, S = Math.ceil(W * r), N = 2 * S + 1;
  const h = (d) => { const u = d / (S + 1); if (Math.abs(u) >= 1) return 0; const s = Math.PI * d * c; return (Math.abs(s) < 1e-6 ? 1 : Math.sin(s) / s) * c * (0.42 + 0.5 * Math.cos(Math.PI * u) + 0.08 * Math.cos(2 * Math.PI * u)); };
  const T = Array.from({ length: P + 1 }, (_, p) => Float32Array.from({ length: N }, (_, k) => h(k - S - p / P)));
  for (let i = 0; i < n; i++) { const q = i * r, a = Math.floor(q), f = T[Math.round((q - a) * P)]; let s = 0; for (let k = 0; k < N; k++) { const j = a + k - S; if (j >= 0 && j < x.length) s += x[j] * f[k]; } y[i] = s; }
  return y;
}

// ── 뜯는 줄(가야금·쟁·비파·류트·우드): 줄 위를 오가는 파동을 그대로 셈함 ──
// t60 낮은 음이 사라지는 시간 · hf 날카로운 소리가 사라지는 시간 · pos 뜯는 자리 · hard 손톱(높음)/살(낮음) · twang 세게 뜯을 때 음이 살짝 높았다 내려옴
export function pluck({ f, dur = 3, sr = SR, t60 = 5, hf = 0.5, pos = 0.14, hard = 3000, det = 1.3, twang = 12, tau = 0.07, body = [], dry = 0.7, thump = 0.35, grit = 0.15, buzz = 0 }, R) {
  const n = Math.floor(dur * sr), out = new Float32Array(n);
  for (let s = 0; s < 2; s++) {
    const ff = f * 2 ** ((s ? det : -det) / 1200), T = s ? t60 * 0.7 : t60, w0 = TAU * ff / sr, wh = TAU * Math.min(5000, sr * 0.4) / sr;
    const g0 = 10 ** (-3 / (ff * T)), rat = Math.min(0.99999, 10 ** (-3 / (ff * hf)) / g0), mag = (a, w) => 1 - 2 * a * Math.cos(w) + a * a;
    let lo = 0, hi = 0.97; for (let k = 0; k < 26; k++) { const a = (lo + hi) / 2; if (Math.sqrt(mag(a, w0) / mag(a, wh)) > rat) lo = a; else hi = a; }
    const a = (lo + hi) / 2, g = g0 * Math.sqrt(mag(a, w0)) / (1 - a), D0 = sr / ff - Math.atan2(a * Math.sin(w0), 1 - a * Math.cos(w0)) / w0;
    const L = Math.ceil(D0) + 8, buf = new Float32Array(L), m = Math.ceil(D0) + Math.floor(sr * 0.006), ex = new Float32Array(m), c = 1 - Math.exp(-TAU * hard / sr), pk = Math.max(1, Math.round(pos * D0));
    let l1 = 0, l2 = 0; for (let i = 0; i < m; i++) { const e = (i === 0 ? 1 / c : 0) + grit * (R() * 2 - 1) * Math.exp(-i / (sr * 0.0025)) * 0.5; l1 += c * (e - l1); l2 += c * (l1 - l2); ex[i] = l2; }
    for (let i = m - 1; i >= pk; i--) ex[i] -= ex[i - pk] * 0.92;
    let y1 = 0, wp = 0; const am = s ? 0.62 : 1;
    for (let i = 0; i < n; i++) {
      let d = D0 * (1 - twang * 0.000578 * Math.exp(-i / (sr * tau))); if (buzz) d -= buzz * Math.max(0, y1) * D0 * 0.02;
      const rp = wp - d + L * 2, r0 = Math.floor(rp), fr = rp - r0, xm = buf[(r0 - 1) % L], x0 = buf[r0 % L], x1 = buf[(r0 + 1) % L], x2 = buf[(r0 + 2) % L];
      const c1 = 0.5 * (x1 - xm), c2 = xm - 2.5 * x0 + 2 * x1 - 0.5 * x2, c3 = 0.5 * (x2 - xm) + 1.5 * (x0 - x1), v = ((c3 * fr + c2) * fr + c1) * fr + x0;
      y1 = g * (1 - a) * v + a * y1; const w = y1 + (i < m ? ex[i] : 0); buf[wp] = w; if (++wp === L) wp = 0; out[i] += w * am;
    }
  }
  filt(out, 'hp', Math.min(90, f * 0.6), 0.7, sr);
  if (body.length) { const src = out.slice(), k = c => 1 - Math.exp(-TAU * c / sr), lk = k(1300); let lp = 0; for (let i = 0; i < Math.min(n, sr * 0.09); i++) { lp += lk * ((R() * 2 - 1) * Math.exp(-i / (sr * 0.011)) - lp); src[i] += lp * thump * 3; } for (let i = 0; i < n; i++) out[i] *= dry; for (const [bf, bg, bq] of body) { const h = biquad('bp', bf, bq, sr); for (let i = 0; i < n; i++) out[i] += h(src[i]) * bg; } }
  return out;
}

// ── 부는 악기·켜는 악기·나팔: 배음을 하나씩 쌓음. 되풀이 구간은 이음매가 없게 딱 맞춤 ──
// amp(n, 진동수, 세기 0~1) 배음 크기 · vib [빠르기, 깊이(센트)] · air 숨·활 소리 · scoop 첫머리에 아래서 올라오는 정도(센트)
export function tone({ f, sr = SR, N = 20, atk = 0.08, ls = 0.6, lp = 1, vib = [5.4, 14], vibOn = 0.32, amp, trem = 0.08, shim = 0.1, jit = 3, scoop = 35, air = 0.04, airF = 2, airQ = 0.8, chiff = 0.2, sing = 1, swell = 0, wobN = 7 }, R) {
  const m = Math.round(lp * f), Lp = m / f, k = Math.max(1, Math.round(vib[0] * Lp)), vr = k / Lp, n = Math.floor((ls + Lp) * sr) + 8, out = new Float32Array(n);
  N = Math.min(N, Math.floor(sr * 0.45 / f));
  const wob = (deg) => { const p = Array.from({ length: deg }, (_, j) => [TAU * (j + 1) / Lp, R() * TAU, (R() * 0.6 + 0.4) / Math.sqrt(j + 1)]); return (t) => { let s = 0; for (const [w, ph, a] of p) s += a * Math.sin(w * t + ph); return s / Math.sqrt(deg); }; };
  const jt = wob(wobN), sh = Array.from({ length: N }, () => wob(wobN)), B = 64, A0 = new Float32Array(N), A1 = new Float32Array(N), ph0 = R() * TAU; let ph = R() * TAU;
  const env = (t) => (1 - Math.exp(-t / (atk * 0.4))) * (swell ? 1 - swell * Math.exp(-t / 0.16) : 1 + 0.12 * Math.exp(-((t - atk * 1.6) ** 2) / (2 * (atk * 0.8) ** 2))); // swell: 활은 천천히 부풀고, 부는 악기는 첫머리가 살짝 셈
  const cent = (t) => vib[1] * Math.min(1, Math.max(0, (t - vibOn * 0.4) / vibOn)) * Math.sin(TAU * vr * t + ph0) + jit * jt(t) * Math.min(1, t / 0.2) - scoop * Math.exp(-t / (atk * 0.55));
  // 배음 크기는 그 순간의 진동수로 (음을 떨면 배음마다 몸통 울림을 다르게 타서 살아 있는 소리가 됨)
  const at = (t, A) => { const e = Math.min(1.1, env(t)), v = Math.min(1, Math.max(0, (t - vibOn * 0.4) / vibOn)), tr = 1 + trem * v * Math.sin(TAU * vr * t + ph0 + 0.6), fi = f * (1 + cent(t) * 0.000578); for (let j = 0; j < N; j++) A[j] = e * tr * amp(j + 1, fi * (j + 1), Math.min(1, e)) * Math.max(0.1, 1 + shim * sh[j](t)); };
  at(0, A1);
  const nz = biquad('bp', Math.min(sr * 0.4, f * airF), airQ, sr), nz2 = biquad('hp', 700, 0.7, sr), no = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr, b = i % B; if (b === 0) { A0.set(A1); at((i + B) / sr, A1); }
    const cents = cent(t);
    ph += TAU * f * (1 + cents * 0.000578) / sr; if (ph > TAU * 1024) ph -= TAU * 1024;
    const s1 = Math.sin(ph), c2 = 2 * Math.cos(ph), w = b / B; let p = 0, q = s1, y = 0;
    for (let j = 0; j < N; j++) { y += q * (A0[j] + (A1[j] - A0[j]) * w); const z = c2 * q - p; p = q; q = z; }
    out[i] = y * sing; const e = Math.min(1, env(t)); no[i] = nz2(nz(R() * 2 - 1)) * (air * e * (0.7 + 0.45 * s1) + chiff * Math.exp(-(((t - atk * 0.35) / (atk * 0.3)) ** 2)));
  }
  const a = Math.floor(ls * sr), l = Math.round(Lp * sr), xf = Math.min(a, Math.floor(0.12 * sr)); for (let i = 0; i < xf; i++) { const u = i / xf, p = a + l - xf + i; if (p < n) no[p] = no[p] * Math.cos(u * Math.PI / 2) + no[a - xf + i] * Math.sin(u * Math.PI / 2); } // 숨소리도 이어 붙임
  for (let i = a + l; i < n; i++) { out[i] = out[i - l]; no[i] = no[i - l]; } for (let i = 0; i < n; i++) out[i] += no[i] * 4;
  return { x: out, loop: [ls, ls + Lp] };
}

// 악기 몸통: 넓은 봉우리 몇 개 + 좁은 울림 수십 개 (바이올린·해금은 음마다 음색이 조금씩 다름). 진동수 → 크기
export function shell(seed, wide, { n = 34, lo = 180, hi = 7000, depth = 6, slope = -6, knee = 3000, fall = -12 } = {}) {
  const R = rng(seed), P = Array.from({ length: n }, (_, i) => [lo * (hi / lo) ** ((i + R()) / n), (R() - 0.42) * 2 * depth, 0.035 + 0.05 * R()]), T = new Float32Array(512);
  for (let i = 0; i < 512; i++) { const f = 60 * 2 ** (i / 64); let d = f > knee ? fall * Math.log2(f / knee) : 0; for (const [c, w, h] of wide) d += h * Math.exp(-((Math.log2(f / c) / w) ** 2)); for (const [c, h, w] of P) d += h * Math.exp(-((Math.log2(f / c) / w) ** 2)); T[i] = 10 ** (d / 20); }
  return (f, k) => { const p = Math.min(510.9, Math.max(0, Math.log2(f / 60) * 64)), i = Math.floor(p); return (T[i] + (T[i + 1] - T[i]) * (p - i)) * k ** (slope / 6.02); };
}

// ── 여럿이 함께: 현악 합주·합창. 톱니파 여러 줄을 조금씩 어긋나게 겹침 (통째로 되풀이되게 맞춤) ──
export function crowdTone({ f, sr = 22050, n: V = 8, spread = 9, vib = [5.3, 9], lp: len = 2.6, color, slope = 0, am = 0.2, air = 0, body = 0, seed = 5 }, R) {
  const N = Math.floor(len * sr), out = new Float32Array(N), T = N / sr;
  for (let v = 0; v < V; v++) {
    const c = Math.round(f * 2 ** ((spread * (2 * (v + 0.5) / V - 1) + (R() - 0.5) * 4) / 1200) * T), k = Math.round((vib[0] * (0.85 + 0.3 * R())) * T), d = vib[1] * (0.6 + 0.8 * R()) * 0.000578, p1 = R() * TAU, p2 = R() * TAU, p3 = R() * TAU, k3 = 1 + Math.floor(R() * 5 * T), dr = 5 * 0.000578, g = 0.7 + 0.6 * R(); let ph = R();
    for (let i = 0; i < N; i++) { const t = i / N, dt = c / N * (1 + d * Math.sin(TAU * k * t + p1) + dr * Math.sin(TAU * t + p2)); ph += dt; if (ph >= 1) ph -= 1; let y = 2 * ph - 1; if (ph < dt) { const u = ph / dt; y -= u + u - u * u - 1; } else if (ph > 1 - dt) { const u = (ph - 1) / dt; y -= u * u + u + u + 1; } out[i] += y * g * (1 + am * Math.sin(TAU * k3 * t + p3)); }
  }
  // 되풀이 이음매에서 거르개가 튀지 않게 두 바퀴 돌리고 둘째 바퀴만 씀
  const run = (h) => { for (let i = 0; i < N; i++) h(out[i]); for (let i = 0; i < N; i++) out[i] = h(out[i]); };
  if (air) { const h = biquad('bp', 3600, 0.5, sr); for (let i = 0; i < N; i++) out[i] += h(R() * 2 - 1) * air * V * 0.6; } // 활 긋는 소리·숨
  if (slope) run(biquad('lp', slope, 0.6, sr));
  if (body) { const q = rng(seed); for (let i = 0; i < 14; i++) run(biquad('pk', 220 * 2 ** (i * 0.36 + q() * 0.3), 4 + 5 * q(), sr, (q() - 0.45) * 2 * body)); } // 몸통의 좁은 울림들
  if (color.par) { const src = out.slice(); out.fill(0); for (const [ff, g, q] of color.par) { const h = biquad('bp', ff, q, sr); for (let i = 0; i < N; i++) h(src[i]); for (let i = 0; i < N; i++) out[i] += h(src[i]) * g; } }
  for (const [ff, g, q] of color.eq || []) run(biquad('pk', ff, q, sr, g));
  run(biquad('hp', Math.min(120, f * 0.7), 0.7, sr));
  return { x: out, loop: [0, T] };
}

// ── 치는 것: 울림 하나하나(진동수·크기·사라지는 시간)를 더함. bloom 뒤늦게 피어나는 시간(징·심벌) ──
export function modal(list, dur, sr = SR, { drop = 0, dropT = 0.03, bend = 0, bendT = 0.4 } = {}) {
  const out = make(dur, sr), n = out.length, B = 32;
  for (const [f, a, t60, bloom = 0, ph0 = 0] of list) {
    if (f > sr * 0.46) continue; let ph = ph0; const k = Math.log(1000) / t60, nn = Math.min(n, Math.floor(t60 * 1.35 * sr));
    let e1 = bloom ? 0 : a, w = 0;
    for (let i = 0; i < nn; i++) {
      if (i % B === 0) { const t = (i + B) / sr, p = i / sr; w = TAU * f * (1 + drop * Math.exp(-p / dropT) + bend * (bendT < 0 ? 1 - Math.exp(p / bendT) : Math.exp(-p / bendT))) / sr; const e2 = a * Math.exp(-k * t) * (bloom ? 1 - Math.exp(-t / bloom) : 1), e0 = e1; e1 = e2; for (let j = 0; j < B && i + j < nn; j++) { ph += w; out[i + j] += Math.sin(ph) * (e0 + (e2 - e0) * j / B); } i += B - 1; }
    }
  }
  return out;
}
// 북: 가죽 울림(원판 진동 비율) + 채가 닿는 소리 + 통 울림. drive 두텁게 — 낮은 북도 폰에서 들리게 함
const SKIN = [[1, 1, 1], [1.594, 0.75, 0.62], [2.136, 0.55, 0.45], [2.296, 0.5, 0.42], [2.653, 0.42, 0.34], [2.918, 0.36, 0.3], [3.156, 0.3, 0.26], [3.6, 0.24, 0.2], [4.06, 0.2, 0.17], [4.83, 0.14, 0.13], [5.54, 0.1, 0.1]];
export function drum({ f, dur = 1.6, t60 = 1.3, drop = 0.3, dropT = 0.028, up = 1, stick = [1800, 0.8, 0.5, 0.02], skin = [500, 0.7, 0.5, 0.09], shell = [], drive = 1.6, sr = SR }, R) {
  const x = modal(SKIN.map(([r, a, t], i) => [f * r * (1 + (R() - 0.5) * 0.02), a * (i ? up : 1) * (0.8 + 0.4 * R()), t60 * t]), dur, sr, { drop, dropT });
  for (const [ff, q, a, t] of [stick, skin]) if (a) { const z = noise(Math.min(dur, t * 6), (s) => Math.exp(-s / t), R, sr); filt(z, 'bp', ff, q, sr); mix(x, z, 0, a * 2.2, sr); }
  if (shell.length) { const src = x.slice(); for (const [ff, q, a] of shell) { const h = biquad('bp', ff, q, sr); for (let i = 0; i < x.length; i++) x[i] += h(src[i]) * a; } }
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * drive * 0.6);
  return x;
}

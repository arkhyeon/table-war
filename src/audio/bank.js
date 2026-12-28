// 악기·효과음 목록: 이름 → 만드는 법. 음 있는 악기는 몇 음마다 하나씩 만들어 두고 사이 음은 빠르기를 살짝 바꿔 냄
import { SR, TAU, rng, hz, make, biquad, filt, sweep, noise, brown, mix, decay, hump, level, thin, pluck, tone, crowdTone, modal, drum, shell } from './dsp.js';

const H = SR / 2, L = 32000; // 어두운 소리는 낮은 빠르기로 (메모리 아낌). sr: 처음부터 그 빠르기로 만듦 · to: 다 만든 뒤 옮겨 담음
const bow = (m, R, S, o) => tone({ f: hz(m), sr: L, N: 26, ls: 0.7, amp: (n, f, e) => S(f, n) * e ** (0.1 * n), ...o }, R);
const lin = (m, a, b, x, y) => x + (y - x) * Math.min(1, Math.max(0, (m - a) / (b - a))); // 음 번호에 따라 고르게 바뀜
const span = (a, b, k) => { const r = []; for (let m = a; m <= b; m += k) r.push(m); return r; };
const bump = (f, list) => { let g = 1; for (const [c, w, h] of list) g += h * Math.exp(-((Math.log2(f / c) / w) ** 2)); return Math.max(0, g); }; // 악기 몸통이 키우는 음 높이대

const DB = (d) => 10 ** (d / 20);
const ERHU = shell(8, [[1100, 0.4, 4.3], [2700, 0.45, 9]], { slope: -5.6, knee: 3100, fall: -9.5, depth: 11 });
const VIOL = shell(889, [[500, 0.5, 0.6], [1100, 0.4, 4], [2700, 0.45, 9]], { slope: -4, knee: 3580, fall: -9.9, depth: 11 });
const MORIN = shell(889, [[1100, 0.4, 2.5], [2700, 0.45, 9]], { slope: -4, knee: 3930, fall: -11.5, depth: 11 });
const HORN = shell(41, [[420, 0.7, 9], [1100, 0.5, 2]], { slope: -6, knee: 1500, fall: -13, depth: 2.5, n: 16 });
const INST = {
  // ── 뜯는 악기 ──
  zheng: { to: L, z: span(50, 86, 4), g: 0.2, mk: (m, R) => pluck({ f: hz(m), dur: lin(m, 50, 86, 3, 1.6), t60: lin(m, 50, 86, 6.5, 2.2), hf: lin(m, 50, 86, 0.5, 0.26), pos: 0.11, hard: 3400, det: 1.1, twang: 13, body: [[190, 0.5, 8], [290, 0.5, 9], [430, 0.45, 8], [640, 0.4, 7], [1050, 0.35, 6], [1900, 0.25, 3]], dry: 0.65, thump: 0.3 }, R) },
  gaya: { to: L, z: span(50, 82, 4), g: 0.2, mk: (m, R) => pluck({ f: hz(m), dur: lin(m, 50, 82, 2.3, 1.2), t60: lin(m, 50, 82, 3, 1.1), hf: lin(m, 50, 82, 0.17, 0.11), pos: 0.19, hard: 1700, det: 0.8, twang: 24, tau: 0.09, body: [[170, 0.7, 7], [330, 0.6, 7], [520, 0.55, 7], [900, 0.35, 5]], dry: 0.6, thump: 0.6, grit: 0.25 }, R) },
  pipa: { to: L, z: span(50, 82, 4), g: 0.2, mk: (m, R) => pluck({ f: hz(m), dur: lin(m, 50, 82, 1.3, 0.7), t60: lin(m, 50, 82, 1.9, 0.7), hf: lin(m, 50, 82, 0.24, 0.16), pos: 0.08, hard: 5200, det: 1.2, twang: 16, tau: 0.04, body: [[300, 0.5, 6], [460, 0.6, 6], [760, 0.6, 6], [1250, 0.5, 4], [2400, 0.35, 3]], dry: 0.5, thump: 0.55, grit: 0.3 }, R) },
  oud: { to: H, z: span(43, 75, 4), g: 0.2, mk: (m, R) => pluck({ f: hz(m), dur: lin(m, 43, 75, 1.9, 1), t60: lin(m, 43, 75, 2.3, 0.9), hf: lin(m, 43, 75, 0.15, 0.1), pos: 0.13, hard: 2400, det: 3.2, twang: 10, body: [[115, 0.6, 5], [210, 0.8, 7], [380, 0.65, 7], [620, 0.5, 6], [1150, 0.3, 4]], dry: 0.5, thump: 0.5, grit: 0.25 }, R) },
  lute: { to: L, z: span(48, 84, 4), g: 0.2, mk: (m, R) => pluck({ f: hz(m), dur: lin(m, 48, 84, 2.4, 1.3), t60: lin(m, 48, 84, 3.6, 1.5), hf: lin(m, 48, 84, 0.26, 0.17), pos: 0.17, hard: 2100, det: 1.6, twang: 7, body: [[130, 0.45, 5], [240, 0.6, 7], [410, 0.5, 7], [700, 0.35, 5], [1500, 0.2, 3]], dry: 0.7, thump: 0.28, grit: 0.12 }, R) },
  sitar: { to: L, z: span(50, 78, 4), g: 0.2, mk: (m, R) => pluck({ f: hz(m), dur: lin(m, 50, 78, 2.8, 1.7), t60: lin(m, 50, 78, 5, 2.4), hf: lin(m, 50, 78, 1.1, 0.6), pos: 0.07, hard: 5200, det: 0.9, twang: 18, tau: 0.12, buzz: 0.9, body: [[240, 0.5, 7], [520, 0.5, 6], [1100, 0.5, 4], [2600, 0.5, 2.5]], dry: 0.55, thump: 0.25 }, R) },
  kora: { to: L, z: span(50, 82, 4), g: 0.2, mk: (m, R) => pluck({ f: hz(m), dur: lin(m, 50, 82, 1.9, 1.1), t60: lin(m, 50, 82, 2.6, 1.2), hf: lin(m, 50, 82, 0.3, 0.2), pos: 0.22, hard: 2700, det: 0.7, twang: 9, body: [[150, 0.7, 4], [260, 0.7, 5], [480, 0.5, 5], [1300, 0.35, 3]], dry: 0.6, thump: 0.5, grit: 0.2 }, R) },
  // 나무 건반(발라폰): 막대 울림 비율 1 : 3.93 : 9.24, 통에 붙은 막이 살짝 떨림
  bala: { to: L, z: span(50, 82, 4), g: 0.2, mk: (m, R) => { const f = hz(m), d = lin(m, 50, 82, 0.9, 0.45), x = modal([[f, 1, d], [f * 1.004, 0.35, d * 0.8], [f * 3.93, 0.3, d * 0.28], [f * 9.24, 0.12, d * 0.1]], 1, SR); mix(x, filt(noise(0.05, decay(0.025), R), 'bp', 1500, 0.8), 0, 0.5); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * 1.6); return x; } },
  bell: { to: L, z: span(62, 90, 5), g: 0.16, mk: (m) => { const f = hz(m), d = lin(m, 62, 90, 3, 1.6), l = []; for (const [r, a, t] of [[0.5, 0.18, 1], [1, 1, 1], [1.483, 0.5, 0.6], [2.01, 0.45, 0.55], [2.71, 0.3, 0.4], [3.03, 0.2, 0.35], [4.21, 0.16, 0.22], [5.43, 0.12, 0.16], [6.8, 0.07, 0.1]]) l.push([f * r, a * 0.6, d * t], [f * r * 1.0013, a * 0.4, d * t * 0.9]); return modal(l, d * 0.95); } },
  // ── 부는·켜는 악기 (길게 끌 수 있음) ──
  dizi: { to: H, z: span(69, 90, 3), sr: L, g: 0.17, mk: (m, R) => tone({ f: hz(m), sr: L, N: 14, atk: 0.05, vib: [5.6, 16], shim: 0.26, amp: (n, f, e) => DB([0, -10, -8, -19, -21, -25, -24, -28, -30, -34, -37, -40, -43, -46][n - 1]) * e ** (0.4 * (n - 1)), air: 0.05, airF: 2.6, chiff: 0.22, scoop: 40, jit: 4 }, R) },
  dae: { to: H, z: span(57, 84, 3), sr: L, g: 0.17, mk: (m, R) => tone({ f: hz(m), sr: L, N: 12, atk: 0.08, vib: [4.9, 26], vibOn: 0.42, ls: 0.75, lp: 1.02, trem: 0.14, shim: 0.26, amp: (n, f, e) => DB([0, -17, -16, -24, -29, -29, -32, -38, -40, -43, -44, -46][n - 1]) * e ** (0.5 * (n - 1)), air: 0.1, airF: 1.7, chiff: 0.42, scoop: 60, jit: 5 }, R) },
  rec: { to: H, z: span(65, 89, 4), sr: L, g: 0.16, mk: (m, R) => tone({ f: hz(m), sr: L, N: 7, atk: 0.04, vib: [5, 7], shim: 0.2, amp: (n, f, e) => DB([0, -24, -18, -34, -36, -44, -48][n - 1]) * e ** (0.4 * (n - 1)), air: 0.035, airF: 2.4, chiff: 0.16, scoop: 22, jit: 2.5 }, R) },
  // 켜는 악기: 설정은 여러 벌을 만들어 소리 알아맞히는 모델이 「바이올린·현악기」로 가장 또렷이 듣는 것으로 고름
  erhu: { z: span(57, 85, 4), sr: L, g: 0.16, mk: (m, R) => bow(m, R, ERHU, { atk: 0.07, swell: 0.57, shim: 0.24, jit: 9, air: 0.073, airF: 4.3, airQ: 0.54, vib: [6.1, 23], trem: 0.1, chiff: 0.2, wobN: 6, scoop: 45 }) },
  viol: { z: span(50, 82, 4), sr: L, g: 0.16, mk: (m, R) => bow(m, R, VIOL, { atk: 0.13, swell: 0.6, shim: 0.31, jit: 6.7, air: 0.068, airF: 3.2, airQ: 0.31, vib: [6.1, 17], trem: 0.15, chiff: 0.18, wobN: 5, scoop: 40 }) },
  morin: { z: span(45, 73, 4), sr: L, g: 0.17, mk: (m, R) => bow(m, R, MORIN, { atk: 0.16, swell: 0.56, shim: 0.39, jit: 7.5, air: 0.053, airF: 2.3, airQ: 0.3, vib: [6, 20], trem: 0.15, chiff: 0.2, wobN: 5, scoop: 49 }) },
  // 뿔나팔·나발: 세게 불수록 밝아짐, 셋이 함께
  horn: { to: H, z: span(45, 77, 4), g: 0.2, mk: (m, R) => { const l = [-4, 1, 5].map((c, i) => tone({ f: hz(m) * 2 ** (c / 1200), N: 18, atk: 0.07 + i * 0.012, vib: [4.8, 3], ls: 0.6, trem: 0.02, shim: 0.22, amp: (n, f, e) => HORN(f, n) * e ** (0.34 * n), air: 0.01, chiff: 0.05, scoop: 34, jit: 4 }, R)); return stack(l); } },
  // ── 여럿이 함께 ──
  str: { z: span(38, 78, 5), sr: H, g: 0.13, mk: (m, R) => crowdTone({ f: hz(m), n: 7, spread: 10.8, vib: [5.4, 6], slope: 3800, am: 0.03, air: 0.01, body: 9, seed: 933, color: { eq: [[320, -3, 0.9], [1100, -5, 0.8], [2600, 4.3, 0.9]] } }, R) },
  choir: { z: span(45, 75, 5), sr: H, g: 0.14, mk: (m, R) => crowdTone({ f: hz(m), n: 9, spread: 13, vib: [5.1, 24], lp: 2.8, slope: 3000, color: { par: m < 60 ? [[430, 1, 5], [820, 0.55, 7], [2500, 0.12, 9], [3100, 0.08, 9]] : [[520, 1, 4], [950, 0.6, 7], [2800, 0.14, 10], [3500, 0.08, 10]] } }, R) },
  // 짧게 긋는 낮은 현 (긴장·전투의 다그닥거리는 바탕)
  spic: { to: L, z: span(38, 66, 4), alt: 2, g: 0.2, mk: (m, R) => { const f = hz(m), x = make(0.42), S = crowdTone({ f, sr: SR, n: 6, spread: 8, lp: 0.5, vib: [5, 3], slope: 5200, color: { eq: [[300, 3, 0.9], [900, 2, 0.8], [2400, 3, 0.9]] } }, R).x, l = biquad('lp', 2600, 0.6, SR); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = S[i] * Math.min(1, t / 0.009) * (Math.exp(-t / 0.075) + 0.22 * Math.exp(-t / 0.2)); x[i] = x[i] * Math.min(1, 0.35 + Math.exp(-t / 0.05)) + l(x[i]) * 0.6; } mix(x, filt(noise(0.05, decay(0.035, 0.004), R), 'bp', 2300, 0.8), 0, 1.6); return x; } },
  timp: { to: H, z: [38, 43, 48], g: 0.22, mk: (m, R) => drum({ f: hz(m), dur: 1.8, t60: 2.4, drop: 0.05, up: 0.9, stick: [900, 0.7, 0.4, 0.012], skin: [350, 0.6, 0.4, 0.05], drive: 1.5 }, R) },
};
// ── 치는 악기와 효과음 (음 높이가 하나뿐인 것). n: 비슷한 소리 몇 벌 (같은 소리가 되풀이되어 기계처럼 들리지 않게)
const metal = (R, lo, hi, n, t, k = 0.5, bl = 0) => Array.from({ length: n }, (_, i) => { const f = lo * (hi / lo) ** ((i + R()) / n); return [f, (0.4 + 0.6 * R()) * (lo / f) ** k, t * (0.35 + 0.9 * R()) * (lo / f) ** 0.45, bl * (0.4 + R()) * (f / lo) ** 0.5, R() * TAU]; });
const HIT = {
  // 가죽 울림보다 채·가죽 소음과 윗울림을 넉넉히 (기계 북이 아니라 진짜 북처럼, 폰에서도 들리게)
  buk: { to: H, n: 3, g: 0.34, mk: (R) => drum({ f: 72 + R() * 3, dur: 1.5, t60: 1.5, drop: 0.45, dropT: 0.022, up: 1.9, stick: [900, 0.7, 0.8, 0.012], skin: [470, 0.6, 1.9, 0.095], shell: [[185, 3, 0.7], [390, 3, 0.8], [640, 3, 0.5]], drive: 2.1 }, R) },
  bukS: { to: H, n: 2, g: 0.2, mk: (R) => drum({ f: 70 + R() * 3, dur: 1.4, t60: 1.4, drop: 0.25, up: 1.4, stick: [600, 0.6, 0.3, 0.014], skin: [380, 0.6, 1.2, 0.1], shell: [[185, 3, 0.6], [390, 3, 0.6]], drive: 1.6 }, R) },
  tom: { to: H, n: 3, g: 0.28, mk: (R) => drum({ f: 122 + R() * 5, dur: 0.8, t60: 0.73, drop: 0.5, dropT: 0.02, up: 2, stick: [1500, 0.7, 0.8, 0.01], skin: [560, 0.6, 1.8, 0.08], shell: [[196, 3, 0.7], [608, 3, 0.65]], drive: 2.1 }, R) },
  kung: { to: H, n: 2, g: 0.25, mk: (R) => drum({ f: 104 + R() * 4, dur: 0.7, t60: 0.5, drop: 0.2, dropT: 0.03, up: 1.6, stick: [700, 0.6, 0.4, 0.012], skin: [430, 0.6, 1.5, 0.06], shell: [[210, 4, 0.7], [470, 3, 0.5]], drive: 1.7 }, R) },
  deok: { n: 3, g: 0.2, mk: (R) => drum({ f: 340 + R() * 14, dur: 0.3, t60: 0.2, drop: 0.12, up: 1.6, stick: [3400, 0.7, 1.4, 0.007], skin: [1500, 0.6, 1.7, 0.03], shell: [[820, 4, 0.6]], drive: 1.8 }, R) },
  dum: { to: H, n: 2, g: 0.26, mk: (R) => drum({ f: 98 + R() * 3, dur: 0.8, t60: 0.62, drop: 0.3, up: 1.5, stick: [1000, 0.6, 0.45, 0.01], skin: [480, 0.6, 1.4, 0.06], shell: [[190, 4, 0.8], [560, 4, 0.5]], drive: 1.8 }, R) },
  tek: { n: 3, g: 0.18, mk: (R) => drum({ f: 400 + R() * 20, dur: 0.28, t60: 0.17, drop: 0.08, up: 1.6, stick: [4200, 0.7, 1.4, 0.007], skin: [2100, 0.6, 1.6, 0.026], drive: 1.7 }, R) },
  ge: { to: H, n: 2, g: 0.25, mk: (R) => { const x = modal([[88, 1, 0.9], [176, 0.55, 0.6], [264, 0.3, 0.4]], 0.9, SR, { bend: 0.45, bendT: -0.35 }); mix(x, filt(noise(0.08, decay(0.05), R), 'bp', 480, 0.7), 0, 1.2); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * 1.5); return x; } },
  na: { n: 2, g: 0.18, mk: (R) => { const f = 293.7, x = modal([[f, 0.5, 0.5], [f * 2, 1, 0.55], [f * 3, 0.65, 0.4], [f * 4.02, 0.3, 0.25], [f * 5.1, 0.2, 0.15]], 0.6); mix(x, filt(noise(0.03, decay(0.018), R), 'bp', 3800, 0.8), 0, 1.4); return x; } },
  dj: { to: L, n: 2, g: 0.2, mk: (R) => drum({ f: 215 + R() * 8, dur: 0.45, t60: 0.36, drop: 0.1, up: 1, stick: [2600, 0.7, 0.7, 0.007], skin: [1100, 0.7, 0.8, 0.028], shell: [[430, 4, 0.5]], drive: 1.7 }, R) },
  rim: { n: 3, g: 0.15, mk: (R) => { const f = 1050 + R() * 60, x = modal([[f, 1, 0.07], [f * 1.73, 0.6, 0.05], [f * 2.6, 0.4, 0.04], [410, 0.5, 0.06]], 0.16); mix(x, filt(noise(0.02, decay(0.012), R), 'bp', 3600, 0.9), 0, 1.2); return x; } },
  wood: { to: H, n: 2, g: 0.15, mk: (R) => { const f = 505 + R() * 16, x = modal([[f, 1, 0.3], [f * 2.115, 0.42, 0.18], [f * 3.775, 0.14, 0.12], [816, 0.16, 0.24]], 0.36); mix(x, filt(noise(0.04, decay(0.02), R), 'bp', 2790, 0.7), 0, 1.4); return x; } },
  shk: { n: 3, g: 0.07, mk: (R) => filt(noise(0.14, (t) => Math.min(1, t / 0.018) * Math.exp(-t / 0.03), R), 'bp', 6200, 0.7) },
  jgl: { n: 2, g: 0.07, mk: (R) => { const x = make(0.4); for (let i = 0; i < 9; i++) mix(x, modal(metal(R, 4200, 9800, 5, 0.16, 0.1), 0.25), R() ** 2 * 0.09, 0.25 + 0.3 * R()); return x; } },
  // 징: 때리면 낮게 웅- 하고 잠깐 뒤 피어나며 음이 물결침 · 꽹과리: 작고 높음 · 바라(심벌) · 큰 징(고비)
  jing: { n: 1, g: 0.25, sr: L, mk: (R) => { const f = 196, l = []; for (const [r, a, t, b] of [[1, 1, 3.2, 0.02], [1.006, 0.7, 3, 0.05], [1.52, 0.35, 2, 0.05], [2.02, 0.6, 2.2, 0.06], [2.035, 0.4, 2, 0.08], [2.74, 0.34, 1.5, 0.08], [3.05, 0.4, 1.4, 0.1], [4.12, 0.3, 1.1, 0.12], [5.3, 0.22, 0.9, 0.13], [6.42, 0.16, 0.7, 0.15], [8.1, 0.1, 0.5, 0.15]]) l.push([f * r, a, t, b, R() * TAU]); const x = modal([...l, ...metal(R, 700, 3600, 22, 0.9, 0.9, 0.07).map((q) => [q[0], q[1] * 0.2, q[2], q[3], q[4]])], 3.2, L, { bend: -0.028, bendT: 0.35 }); mix(x, filt(noise(0.12, decay(0.08), R, L), 'bp', 420, 0.7, L), 0, 1, L); return x; } },
  tam: { n: 1, s: 107, g: 0.26, sr: L, mk: (R) => { const x = modal([...metal(R, 118, 820, 35, 4, 0, 0.06), ...metal(R, 820, 5600, 116, 3.4, 0.8, 0.19).map((q) => [q[0], q[1] * 2.2, ...q.slice(2)])], 4, L); mix(x, filt(noise(0.45, decay(0.32), R, L), 'bp', 1800, 0.5, L), 0, 5, L); return x; } },
  ggw: { to: L, n: 2, ss: [109, 113], g: 0.13, mk: (R) => modal([...metal(R, 620, 1500, 8, 0.55, 0.2), ...metal(R, 1500, 7000, 26, 0.4, 0.35, 0.004)], 0.55) },
  bara: { to: L, n: 1, g: 0.13, mk: (R) => { const x = modal(metal(R, 480, 13500, 120, 1.1, 0.24, 0.02), 1.6), z = filt(noise(1.5, (t) => Math.min(1, t / 0.004) * Math.exp(-t / 0.24), R), 'hp', 4200, 0.6); mix(x, z, 0, 4); return x; } },
  swell: { n: 1, g: 0.12, sr: L, mk: (R) => { const n = make(1.9, L), x = modal(metal(R, 500, 8000, 70, 60, 0.15), 1.9, L), z = filt(noise(1.9, () => 1, R, L), 'hp', 2600, 0.6, L); for (let i = 0; i < n.length; i++) { const t = i / L; n[i] = (x[i] * 0.5 + z[i] * 1.6) * (t < 1.75 ? (t / 1.75) ** 2.6 : 1 - (t - 1.75) / 0.15); } return n; } },
  // ── 누르는 소리 ──
  tap: { n: 2, g: 0.075, mk: (R) => knock(R, 760 + R() * 30, 0.05, 2600, 0.8) },
  back: { to: H, n: 1, g: 0.075, mk: (R) => knock(R, 470, 0.07, 1500, 0.7) },
  ok: { n: 1, g: 0.11, mk: (R) => { const x = make(0.9); mix(x, knock(R, 560, 0.1, 2200, 1), 0, 0.9); mix(x, modal([[1174.7, 0.5, 0.75], [1176.3, 0.3, 0.7], [1742, 0.2, 0.4], [2361, 0.18, 0.35], [3560, 0.08, 0.2]], 0.85), 0.012, 0.7); return x; } },
  no: { to: H, n: 1, g: 0.11, mk: (R) => { const x = make(0.4); mix(x, knock(R, 250, 0.11, 900, 1), 0); mix(x, knock(R, 222, 0.12, 800, 1), 0.12); return x; } },
  tick: { n: 1, g: 0.045, mk: (R) => knock(R, 1500, 0.02, 4200, 1) },
  open: { n: 2, g: 0.075, mk: (R) => paper(R, 0.3, 1900, 4600, 26) },
  close: { n: 1, g: 0.06, mk: (R) => paper(R, 0.2, 4200, 1700, 16) },
  page: { n: 2, g: 0.09, mk: (R) => { const x = paper(R, 0.22, 2600, 5200, 12); mix(x, filt(noise(0.03, decay(0.02), R), 'bp', 2400, 0.7), 0.17, 1.6); return x; } },
  stamp: { to: H, n: 1, g: 0.22, mk: (R) => { const x = drum({ f: 130, dur: 0.5, t60: 0.28, drop: 0.5, up: 1.4, stick: [900, 0.6, 0.9, 0.012], skin: [420, 0.6, 1.8, 0.05], drive: 1.8 }, R); mix(x, paper(R, 0.18, 1500, 2600, 14), 0.03, 0.5); return x; } },
  coin: { to: L, n: 3, g: 0.1, mk: (R) => { const x = make(0.95); for (let i = 0; i < 9; i++) { const f = 5000 + 1900 * R(), t = 0.005 + i * 0.05 + 0.048 * R(); mix(x, modal([[f, 1, 0.21], [f * 1.61, 0.87, 0.18], [f * 2.15, 0.35, 0.13], [f * 0.52, 0.3, 0.12]], 0.4), t, 0.3 + 0.7 * R()); mix(x, filt(noise(0.012, decay(0.007), R), 'bp', 6300, 0.8), t, 1.9); } return x; } },
  grain: { to: L, n: 1, g: 0.09, mk: (R) => { const x = make(0.8); for (let i = 0; i < 260; i++) { const t = 0.02 + 0.7 * R() ** 0.8; mix(x, filt(noise(0.008, decay(0.006), R), 'bp', 2200 + 3400 * R(), 1.4), t, (0.3 + 0.7 * R()) * Math.sin(Math.PI * Math.min(1, t / 0.75))); } return x; } },
  // ── 명령 ──
  // 망치·말발굽·발소리·함성: 설정은 여러 벌을 만들어 소리 알아맞히는 모델이 가장 그렇게 듣는 것으로 고름
  hammer: { to: H, n: 3, g: 0.18, mk: (R) => { const f = 594 * (1 + 0.04 * (R() - 0.5)), x = modal([[f, 1, 0.063], [f * 1.63, 0.7, 0.05], [f * 2.41, 0.45, 0.038], [f * 3.6, 0.25, 0.025], [115, 0.37, 0.09]], 0.3); mix(x, filt(noise(0.14, decay(0.084), R), 'bp', 1633, 0.6), 0, 4.4); return x; } },
  draw: { to: L, n: 1, g: 0.12, mk: (R) => { const x = sweep(noise(0.42, (t) => Math.min(1, t / 0.05) * (t < 0.3 ? 0.5 + t : 0.8 * Math.exp(-(t - 0.3) / 0.03)), R), 'bp', (t) => 2600 + 9000 * t, 5), o = make(1); mix(o, x, 0, 1); mix(o, modal(metal(R, 2300, 9000, 12, 0.7, 0.1, 0.02), 0.7), 0.27, 0.16); return o; } },
  conch: { n: 1, g: 0.22, sr: L, mk: (R) => { const r = tone({ f: 146.8, sr: L, N: 22, atk: 0.16, vib: [4.4, 6], ls: 1.2, lp: 0.8, trem: 0.05, shim: 0.25, amp: (n, f, e) => HORN(f, n) * e ** (0.5 * n) * 1.2, air: 0.05, airF: 4, chiff: 0.1, scoop: 160, jit: 9 }, R).x, o = make(1.9, L); for (let i = 0; i < r.length && i < o.length; i++) { const t = i / L; o[i] = r[i] * (t > 1.35 ? Math.exp(-(t - 1.35) / 0.12) : 1); } return o; } },
  roll: { to: H, n: 1, g: 0.25, mk: (R) => { const x = make(1.3); let t = 0; for (let i = 0; i < 12; i++) { const u = i / 11; mix(x, drum({ f: 96 * (1 + 0.04 * R()), dur: 0.6, t60: 0.8, drop: 0.4, up: 2, stick: [1500, 0.7, 1.2, 0.009], skin: [407, 0.6, 2.1, 0.054], shell: [[196, 3, 0.7], [608, 3, 0.5]], drive: 1.8 }, R), t, 0.45 + 0.55 * u); t += 0.072 - 0.022 * u; } return x; } },
  steps: { to: H, n: 2, g: 0.12, mk: (R) => { const x = make(1.5); for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) { const t = 0.01 + k * 0.5 + R() * 0.055, g = 0.4 + 0.25 * R(); mix(x, filt(noise(0.16, decay(0.094), R), 'lp', 1155, 0.7), t, g * 2.4); mix(x, modal([[80 + 40 * R(), 1.04, 0.08], [170 + 60 * R(), 0.62, 0.06]], 0.12), t, g); mix(x, filt(noise(0.012, decay(0.006), R), 'bp', 3000, 0.7), t, g * 0.28); const z = noise(0.2, hump(0.19, 0.6), R); for (let j = 0; j < z.length; j++) z[j] *= 0.3 + 0.7 * (R() < 0.25 ? 1 : 0.2); mix(x, filt(z, 'bp', 1217, 0.6), t + 0.084, g * 0.34); } return x; } },
  gallop: { to: H, n: 2, g: 0.17, mk: (R) => { const x = make(1.5); for (let h = 0; h < 2; h++) for (let c = 0; c < 5; c++) { const t = 0.01 + h * 0.11 + c * 0.27 + (R() - 0.5) * 0.02, f = 1166 * (c % 2 ? 0.896 : 1) * (h ? 0.93 : 1) * (0.95 + 0.1 * R()), g = (0.7 + 0.5 * R()) * (h ? 0.5 : 1); mix(x, modal([[f, 1, 0.064], [f * 2.09, 0.344, 0.045], [f * 2.9, 0.138, 0.025]], 0.14, SR, { drop: 0.34, dropT: 0.029 }), t, g); mix(x, filt(noise(0.08, decay(0.058), R), 'bp', 1760, 0.7), t, g * 1.89); } return x; } },
  // ── 싸움 ──
  clash: { to: L, n: 4, g: 0.17, mk: (R, v) => { const k = 0.9 + 0.12 * v, x = modal([...metal(R, 1550 * k, 9600, 17, 0.54, 0), ...metal(R, 731 * k, 1830 * k, 4, 0.27, 0.3)], 0.9); mix(x, filt(noise(0.11, decay(0.073), R), 'bp', 2000, 0.6), 0, 2.8); mix(x, sweep(noise(0.11, hump(0.11, 0.5), R), 'bp', (t) => 3000 + 36000 * t, 3), 0.02, 0.9); return x; } },
  crit: { to: L, n: 1, s: 101, g: 0.3, mk: (R) => { const x = make(1.5); mix(x, modal([...metal(R, 900, 9000, 26, 1, 0.1), ...metal(R, 420, 1200, 6, 0.6, 0.3)], 1.3), 0.02, 0.5); mix(x, filt(noise(0.2, decay(0.14), R), 'bp', 1500, 0.5), 0.015, 3); mix(x, drum({ f: 74, dur: 1.2, t60: 1.1, drop: 0.7, up: 1.9, stick: [900, 0.7, 0.8, 0.012], skin: [470, 0.6, 1.9, 0.1], shell: [[390, 3, 0.8]], drive: 2.2 }, R), 0, 0.9); return x; } },
  swing: { to: L, n: 2, g: 0.1, mk: (R) => sweep(noise(0.26, hump(0.26, 0.7), R), 'bp', (t) => 700 + 9000 * Math.sin(Math.PI * Math.min(1, t / 0.24)) ** 2 * 0.3, 1.6) },
  hit: { to: H, n: 3, g: 0.19, mk: (R) => { const x = drum({ f: 108 + 14 * R(), dur: 0.35, t60: 0.2, drop: 0.6, up: 1.3, stick: [1300, 0.6, 0.8, 0.012], skin: [430, 0.5, 2, 0.045], drive: 2 }, R); mix(x, filt(noise(0.09, decay(0.06), R), 'bp', 2100, 0.6), 0.004, 0.8); return x; } },
  wall: { to: H, n: 2, g: 0.24, mk: (R) => { const x = make(1.3); mix(x, drum({ f: 74, dur: 0.9, t60: 0.6, drop: 0.5, up: 1.7, stick: [700, 0.5, 1.2, 0.02], skin: [330, 0.5, 2.6, 0.12], drive: 2.2 }, R), 0, 0.9); for (let i = 0; i < 46; i++) { const t = 0.03 + 0.9 * R() ** 1.7; mix(x, filt(noise(0.05, decay(0.012 + 0.03 * R()), R), 'bp', 400 + 2600 * R() ** 1.4, 1.2), t, 1.5 * (1 - t) * (0.3 + 0.7 * R())); } return x; } },
  // 달려드는 말 한 걸음(다-그-닥): 땅을 차는 둔한 소리 위에 발굽의 딱딱한 소리. 일기토에서 그림의 걸음에 맞춰 하나씩 냄
  hoof: { to: H, n: 3, g: 0.2, mk: (R, v) => { const x = make(0.42); [[0.004, 0.72, 1.04], [0.078 + 0.008 * R(), 0.62, 0.92], [0.162 + 0.008 * R(), 1, 0.82]].forEach(([t, g, k]) => { const f = 620 * k * (0.95 + 0.1 * R()) * (1 + 0.05 * v); mix(x, modal([[f, 1, 0.045], [f * 1.94, 0.42, 0.03], [f * 2.86, 0.2, 0.018]], 0.12, SR, { drop: 0.3, dropT: 0.02 }), t, g * 0.8); mix(x, drum({ f: 74 * k, dur: 0.16, t60: 0.09, drop: 1.1, dropT: 0.02, up: 1.3, stick: [1100, 0.7, 1.2, 0.006], skin: [300, 0.6, 1.8, 0.03], drive: 2 }, R), t, g * 0.75); mix(x, filt(noise(0.07, decay(0.03), R), 'bp', 1350 * k, 0.7), t, g * 1.3); mix(x, filt(noise(0.1, hump(0.1, 0.7), R), 'bp', 2600, 0.8), t + 0.02, g * 0.22); }); return x; } },
  skid: { to: H, n: 2, g: 0.13, mk: (R) => { const x = make(0.5), z = noise(0.46, hump(0.46, 0.35), R); for (let j = 0; j < z.length; j++) z[j] *= 0.45 + 0.55 * (R() < 0.3 ? 1 : 0.25); mix(x, filt(z, 'bp', 900, 0.7), 0, 1.5); for (let i = 0; i < 14; i++) { const t = 0.02 + 0.36 * R(); mix(x, filt(noise(0.04, decay(0.012 + 0.02 * R()), R), 'bp', 700 + 2000 * R(), 1.2), t, 0.9 * (1 - t) * R()); } return x; } },
  // 타격: thud 묵직한 부딪힘(폰에서도 들리게 가운데 소리를 섞음) · crunch 갑옷·방패 부서짐 · rubble 돌 무너짐 · shing 칼날 번뜩임 · whoosh 크게 휘두름
  thud: { to: H, n: 3, g: 0.3, mk: (R) => { const x = drum({ f: 62 + 5 * R(), dur: 0.62, t60: 0.36, drop: 1.5, dropT: 0.028, up: 1.7, stick: [1500, 0.6, 1.5, 0.007], skin: [360, 0.5, 3, 0.05], drive: 2.9 }, R); mix(x, filt(noise(0.1, decay(0.07), R), 'bp', 720, 0.6), 0, 2.4); mix(x, filt(noise(0.012, decay(0.007), R), 'bp', 2600, 0.5), 0, 2.2); return x; } },
  crunch: { to: L, n: 3, g: 0.17, mk: (R) => { const x = make(0.42); let t = 0; for (let i = 0; i < 10; i++) { const g = (1 - i / 11) * (0.6 + 0.6 * R()); mix(x, filt(noise(0.05, decay(0.012 + 0.03 * R()), R), 'bp', 700 + 2900 * R(), 0.9), t, 2.2 * g); if (i % 3 === 0) mix(x, modal([[330 + 240 * R(), 1, 0.06], [920 + 500 * R(), 0.6, 0.04]], 0.09), t, 0.55 * g); t += 0.006 + 0.03 * R() * (1 + i * 0.25); } return x; } },
  rubble: { to: H, n: 2, g: 0.14, mk: (R) => { const x = make(1.2); for (let i = 0; i < 40; i++) { const t = 0.02 + 1.0 * R() ** 1.5, g = (1.15 - t) * (0.3 + 0.7 * R()); mix(x, filt(noise(0.05, decay(0.014 + 0.03 * R()), R), 'bp', 380 + 2300 * R() ** 1.5, 1.3), t, 1.6 * g); if (i % 4 === 0) mix(x, modal([[260 + 380 * R(), 1, 0.05], [840 + 600 * R(), 0.5, 0.03]], 0.08), t, 0.5 * g); } return x; } },
  shing: { to: L, n: 1, g: 0.1, mk: (R) => { const x = modal(metal(R, 3100, 9800, 15, 0.8, 0.1, 0.02), 0.8); for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, i / SR / 0.05); mix(x, sweep(noise(0.2, hump(0.2, 0.8), R), 'bp', (t) => 4200 + 22000 * t, 5), 0, 0.8); return x; } },
  whoosh: { to: L, n: 3, g: 0.14, mk: (R, v) => { const d = 0.3 + 0.03 * v, x = sweep(noise(d, hump(d, 1.5), R), 'bp', (t) => 320 + (1500 + 260 * v) * Math.sin(Math.PI * Math.min(1, t / d) ** 1.3) ** 2, 1.4); mix(x, sweep(noise(d, hump(d, 1.8), R), 'bp', (t) => 1500 + 5200 * (t / d) ** 2, 2.2), 0, 0.35); return x; } },
  arrow: { to: L, n: 2, g: 0.13, mk: (R) => { const x = make(0.95); for (let i = 0; i < 6; i++) { const t = i * 0.035 + R() * 0.05, d = 0.2 + 0.08 * R(); mix(x, sweep(noise(d, hump(d, 0.6), R), 'bp', (u) => 5200 - 11000 * u, 4), t, 0.7); const h = t + d; mix(x, modal([[240 + 90 * R(), 1, 0.07], [610 + 200 * R(), 0.7, 0.05]], 0.1), h, 0.35); mix(x, filt(noise(0.03, decay(0.018), R), 'bp', 1500, 0.7), h, 0.9); } return x; } },
  fire: { n: 1, g: 0.18, sr: L, mk: (R) => { const x = sweep(noise(1.7, (t) => Math.min(1, t / 0.18) * Math.exp(-t / 0.55), R, L), 'lp', (t) => 260 + 2200 * Math.exp(-((t - 0.2) ** 2) / 0.05) + 300 * Math.exp(-t), 0.8, L); for (let i = 0; i < 40; i++) mix(x, filt(noise(0.012, decay(0.006), R, L), 'bp', 1400 + 4200 * R(), 1, L), 0.1 + 1.4 * R(), 0.5 + 1.2 * R() ** 3, L); return x; } },
  crowd: { n: 2, g: 0.15, sr: H, mk: (R) => yell(R, 1.7, 30, 0.22, 0.75) },
  cheer: { n: 1, g: 0.17, s: 103, sr: H, mk: (R) => yell(R, 2.7, 40, 0.47, 1.45) },
  hup: { n: 2, g: 0.13, sr: H, mk: (R) => yell(R, 0.75, 22, 0.05, 0.16) },
  thunder: { n: 1, s: 115, g: 0.24, sr: H, mk: (R) => { const d = 3.4, x = brown(d, R, H), z = sweep(noise(d, () => 1, R, H), 'lp', (t) => 1520 * Math.exp(-t * 0.8) + 120, 0.7, H), e = Array.from({ length: 14 }, () => [0.03 + 2 * R() ** 1.78, 0.4 + 0.8 * R(), 0.37 * (0.4 + R())]); for (let i = 0; i < x.length; i++) { const t = i / H; let a = 0; for (const [c, g, w] of e) if (t > c) a += g * Math.min(1, (t - c) / 0.02) * Math.exp(-(t - c) / w); x[i] = (x[i] * 2 + z[i]) * a; } filt(x, 'hp', 80, 0.7, H); mix(x, filt(noise(0.8, decay(0.54), R, H), 'bp', 2380, 0.5, H), 0.02, 1.6, H); return x; } },
  // ── 카드·반짝임 ──
  flip: { n: 2, g: 0.1, mk: (R) => { const x = make(0.22); mix(x, sweep(noise(0.09, hump(0.09, 0.8), R), 'bp', (t) => 1800 + 30000 * t, 1.2), 0, 1); mix(x, filt(noise(0.03, decay(0.018), R), 'bp', 3200, 0.7), 0.085, 2.4); return x; } },
  shine: { to: L, n: 1, g: 0.13, mk: () => { const x = make(2.1); [74, 78, 81, 86, 90, 93, 98].forEach((m, i) => { const f = hz(m); mix(x, modal([[f, 0.6, 1.3], [f * 1.002, 0.4, 1.2], [f * 2.76, 0.22, 0.5], [f * 5.4, 0.08, 0.2]], 1.4), i * 0.055, 0.9 - i * 0.07); }); return x; } },
  bird: { to: H, n: 4, g: 0.06, mk: (R, v) => { const x = make(1.1); let t = 0.02, ph = 0; const n = 3 + Math.floor(R() * 4), f0 = 2700 + 1500 * R(), up = R() < 0.5; for (let k = 0; k < n; k++) { const d = 0.05 + 0.07 * R(), a = Math.floor(t * SR), m = Math.floor(d * SR), f1 = f0 * (0.85 + 0.4 * R()), sw = (up ? 1 : -1) * (500 + 900 * R()); for (let i = 0; i < m && a + i < x.length; i++) { const u = i / m; ph += TAU * (f1 + sw * (u - 0.5) + (v % 2 ? 260 * Math.sin(TAU * 38 * u * d) : 0)) / SR; x[a + i] += Math.sin(ph) * Math.sin(Math.PI * u) ** 0.8; } t += d + 0.03 + 0.07 * R(); } return x; } },
};
// ── 자연 소리(되풀이) ──
const LOOP = {
  rain: { d: 5, g: 0.13, sr: L, mk: (d, R) => { const x = filt(filt(noise(d, () => 1, R, L), 'hp', 900, 0.6, L), 'lp', 7500, 0.6, L); for (let i = 0; i < x.length; i++) x[i] *= 0.45; for (let i = 0; i < 620; i++) mix(x, filt(noise(0.014, decay(0.005 + 0.007 * R()), R, L), 'bp', 1500 + 4500 * R(), 1.8, L), d * R(), 0.5 + 2 * R() ** 3, L); return x; } },
  wind: { d: 9, g: 0.1, sr: H, mk: (d, R) => { const a = wave(d, R, 5), b = wave(d, R, 7), x = sweep(noise(d, () => 1, R, H), 'bp', (t) => 480 * 2 ** (0.8 * a(t)), 2.6, H), y = sweep(noise(d, () => 1, R, H), 'bp', (t) => 980 * 2 ** (0.6 * a(t)), 7, H); for (let i = 0; i < x.length; i++) { const t = i / H; x[i] = x[i] * (0.5 + 0.45 * a(t)) + y[i] * 0.7 * Math.max(0, 0.25 + 0.7 * b(t)); } return x; } },
  sea: { d: 11, g: 0.1, sr: H, mk: (d, R) => { const a = wave(d, R, 5), b = wave(d, R, 6), x = sweep(noise(d, () => 1, R, H), 'bp', (t) => 200 * 2 ** (0.97 * a(t)) + 160, 0.6, H), y = sweep(noise(d, () => 1, R, H), 'bp', (t) => 700 * 2 ** (0.5 * b(t)), 1.6, H), z = brown(d, R, H); for (let i = 0; i < x.length; i++) { const t = i / H, s = Math.max(0, Math.sin(TAU * 2 * t / d)) ** 1.6; x[i] = x[i] * (0.7 + 0.3 * a(t)) + y[i] * (0.35 + 0.75 * s) + z[i] * 0.4; } return filt(x, 'hp', 150, 0.6, H); } },
  night: { d: 7, g: 0.05, sr: L, mk: (d, R) => { const x = make(d, L); for (let c = 0; c < 5; c++) { const f = 3920 + 1500 * (R() - 0.3), g = 0.2 + 0.8 * R(), pe = 0.46 * (0.8 + 0.6 * R()), rest = Math.floor(5 + 5 * R()); let n = Math.floor(R() * rest); for (let t = R() * pe; t < d - 0.4; t += pe * (1 + 0.19 * (R() - 0.5))) { if (++n % rest === 0) { t += 0.7 + R(); continue; } for (let k = 0; k < 2 + Math.round(R()); k++) { const a = Math.floor((t + k * 0.0238) * L), m = Math.floor(0.0119 * L); let ph = 0; for (let i = 0; i < m && a + i < x.length; i++) { ph += TAU * f * (1 + 0.012 * Math.sin(Math.PI * i / m)) / L; x[a + i] += Math.sin(ph) * Math.sin(Math.PI * i / m) ** 0.7 * g * (0.7 + 0.15 * k); } } } } return x; } },
  torch: { d: 6, g: 0.08, sr: L, mk: (d, R) => { const am = wave(d, R, 9), x = sweep(brown(d, R, L), 'bp', () => 160, 0.75, L); for (let i = 0; i < x.length; i++) x[i] *= 0.4 * (0.7 + 0.3 * am(i / L)); mix(x, filt(noise(d, (t) => 0.6 + 0.4 * am(t), R, L), 'bp', 3500, 0.5, L), 0, 0.12, L); for (let i = 0; i < 130; i++) mix(x, filt(noise(0.03, decay(0.011), R, L), 'bp', 1550 + 2600 * R(), 1, L), R() * (d - 0.05), 5.5 * (0.15 + R() ** 2.4), L); return x; } },
};
// 한 바퀴 돌아 제자리로 오는 물결 (되풀이 소리의 세기 변화)
function wave(d, R, n) { const p = Array.from({ length: n }, (_, i) => [TAU * (i + 1) / d, R() * TAU, 1 / Math.sqrt(i + 1)]), k = 1.6 / Math.sqrt(n); return (t) => { let y = 0; for (const [w, h, a] of p) y += a * Math.sin(w * t + h); return Math.max(-1, Math.min(1, y * k)); }; }
// 나무 두드리는 소리 · 종이 스치는 소리 · 여럿이 지르는 소리(와―: 우→아로 입이 벌어짐)
function knock(R, f, t, nf, g) { const x = modal([[f, 1, t], [f * 2.1, 0.42, t * 0.6], [f * 3.78, 0.14, t * 0.4]], Math.max(0.05, t * 1.6)); mix(x, filt(noise(0.02, decay(0.009), R), 'bp', nf, 0.7), 0, g); return x; }
function paper(R, d, a, b, n) { const x = sweep(noise(d, hump(d, 0.7), R), 'bp', (t) => a * (b / a) ** (t / d), 0.8); for (let i = 0; i < x.length; i++) x[i] *= 0.5; for (let i = 0; i < n; i++) { const t = d * R() * 0.92; mix(x, filt(noise(0.014, decay(0.007), R), 'bp', (a + b) / 2 * (0.6 + 0.9 * R()), 1), t, 0.9 * Math.sin(Math.PI * t / d) * (0.3 + R())); } return x; }
function yell(R, dur, V, sp, hold) {
  const out = make(dur, H);
  for (let v = 0; v < V; v++) {
    const t0 = 0.01 + sp * R() ** 1.4, h = hold * (0.6 + 0.8 * R()), f0 = 429 * 2 ** (1.24 * (R() - 0.5)), k = 0.88 + 0.26 * R(), n0 = Math.floor(t0 * H), x = new Float32Array(Math.max(1, Math.min(out.length, Math.floor((t0 + h + 0.5) * H)) - n0)), g = 0.5 + 0.7 * R(); let ph = R(), jv = 0, jt = 0, av = 1, at = 1;
    for (let i = 0; i < x.length; i++) {
      const t = i / H; if (i % 256 === 0) { if (R() < 0.13) jt = (R() - 0.5) * 1.4; if (R() < 0.08) at = 1 - 0.32 * R(); } jv += (jt - jv) * 0.0015; av += (at - av) * 0.002; // 목소리가 조금씩 흔들림
      const dt = f0 * 2 ** ((5.96 * Math.min(1, t / 0.18) - 5 * Math.max(0, (t - h) / 0.4) + jv) / 12) / H; ph += dt; if (ph >= 1) ph -= 1; let y = 2 * ph - 1; if (ph < dt) { const u = ph / dt; y -= u + u - u * u - 1; } else if (ph > 1 - dt) { const u = (ph - 1) / dt; y -= u * u + u + u + 1; }
      x[i] = (y + (R() * 2 - 1) * 0.28) * Math.min(1, t / 0.07) * (t > h ? Math.max(0, 1 - (t - h) / 0.45) : 1) * av * g;
    }
    for (const [ff, bw, a] of [[730, 163, 1], [1280, 201, 0.8], [2950, 327, 0.64], [3600, 440, 0.32]]) { const b = biquad('bp', ff * k, ff / bw, H); for (let i = 0; i < x.length; i++) out[n0 + i] += b(x[i]) * a; } // 입 모양: 「와아」
  }
  return filt(out, 'hp', 220, 0.6, H);
}
export const isLoop = (k) => !!LOOP[k];
export const LOOPS = Object.keys(LOOP);
export function bakeLoop(k) {
  const { d, g, sr, mk } = LOOP[k], R = rng(k.length * 977 + k.charCodeAt(0)), xf = 0.5, x = level(mk(d + xf, R), g, sr, 0), n = Math.floor(d * sr), m = Math.floor(xf * sr);
  for (let i = 0; i < m; i++) { const u = i / m * Math.PI / 2; x[i] = x[i] * Math.sin(u) + (x[n + i] || 0) * Math.cos(u); } // 끝을 처음에 겹쳐 이음매 없앰
  return { sr, x: x.slice(0, n) };
}
export const isHit = (k) => !!HIT[k];
export const HITS = Object.keys(HIT);
export function bakeHit(k, seeds) { // seeds: 시험할 때만
  const d = HIT[k], sr = d.sr || SR, out = []; let s = d.s ?? 3; if (d.s === undefined) for (const c of k) s = (s * 33 + c.charCodeAt(0)) | 0; // s: 여러 벌 가운데 가장 그럴듯하게 들린 씨앗
  if (seeds) return { sr, list: seeds.map((q, v) => level(d.mk(rng(q), v % d.n), d.g, sr, d.fade ?? 0.03)) };
  for (let v = 0; v < d.n; v++) { const x = level(d.mk(rng((d.ss ? d.ss[v] : s + v * 7919)), v), d.g, sr, d.fade ?? 0.03); out.push(d.to ? thin(x, sr, d.to) : x); }
  return { sr: d.to || sr, list: out };
}

// 여럿을 하나로 (되풀이 길이는 첫째 것에 맞춤)
function stack(l) { const n = Math.min(...l.map((q) => q.x.length)), x = new Float32Array(n), [a, b] = l[0].loop, i0 = Math.floor(a * SR), L = Math.round((b - a) * SR), xf = Math.floor(0.15 * SR); for (const q of l) for (let i = 0; i < n; i++) x[i] += q.x[i]; for (let i = 0; i < xf; i++) { const u = i / xf, p = i0 + L - xf + i; if (p < n) x[p] = x[p] * (1 - u) + x[i0 - xf + i] * u; } for (let i = i0 + L; i < n; i++) x[i] = x[i - L]; return { x, loop: [a, a + L / SR] }; }

export const isInst = (k) => !!INST[k];
export const INSTS = Object.keys(INST);
export const ZONES = Object.fromEntries(INSTS.map((k) => [k, INST[k].z])); // 만들어 두는 음 자리
export const LONG = new Set(INSTS.filter((k) => ['dizi', 'dae', 'rec', 'erhu', 'viol', 'morin', 'horn', 'str', 'choir'].includes(k))); // 길게 끌 수 있는 악기
// 음 자리 하나 만들기: { sr, list: [{ x, loop }] }
export function bakeZone(k, i) {
  const d = INST[k], sr = d.sr || SR, m = d.z[i]; let s = 7; for (const c of k) s = (s * 31 + c.charCodeAt(0)) | 0; const list = [];
  for (let v = 0; v < (d.alt || 1); v++) { const r = d.mk(m, rng(s + i * 97 + v * 1009)), x = r.x || r; level(x, d.g, sr, r.loop ? 0 : 0.05); list.push({ x: d.to ? thin(x, sr, d.to) : x, loop: r.loop || null }); }
  return { sr: d.to || sr, list };
}
export function bakeInst(k) { return { sr: INST[k].to || INST[k].sr || SR, alt: INST[k].alt || 1, zones: INST[k].z.flatMap((m, i) => bakeZone(k, i).list.map((q, v) => ({ m, ...q, v }))) }; }
// 큰 전각 안 같은 울림(좌우 따로): 처음 몇 번 튕긴 소리 + 점점 어두워지며 사라지는 꼬리
export function bakeRoom(sr) {
  const out = []; let e = 0;
  for (let c = 0; c < 2; c++) {
    const R = rng(4211 + c * 77), x = make(2.1, sr), n = x.length; let a = 0, b = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, k = 1 - Math.exp(-TAU * (7600 * Math.exp(-t * 2.1) + 1100) / sr); a += k * ((R() * 2 - 1) - a); b += k * (a - b); x[i] = b * Math.min(1, t / 0.03) * 10 ** (-3 * t / 1.95) * (1 - (i / n) ** 6); }
    for (const [t, g] of [[0.013, 0.9], [0.019, -0.7], [0.027, 0.6], [0.037, -0.5], [0.049, 0.42], [0.063, 0.3]]) x[Math.floor((t + c * 0.0021 + R() * 0.0016) * sr)] += g * 1.6;
    filt(filt(x, 'hp', 210, 0.6, sr), 'lp', 7200, 0.6, sr); for (let i = 0; i < n; i++) e += x[i] * x[i]; out.push(x);
  }
  const g = 1 / Math.sqrt(e / 2); for (const x of out) for (let i = 0; i < x.length; i++) x[i] *= g; // 울림 전체의 세기를 1로
  return { sr, stereo: out };
}
// 일꾼이 받는 일 이름: «i:erhu:3» 악기 음 자리 · «h:buk» 치는 소리 · «l:rain» 되풀이 소리 · «r:48000» 울림
export function bake(job) {
  const [t, k, i] = job.split(':');
  if (t === 'i') return bakeZone(k, +i);
  if (t === 'h') { const r = bakeHit(k); return { sr: r.sr, list: r.list.map((x) => ({ x, loop: null })) }; }
  if (t === 'l') { const r = bakeLoop(k); return { sr: r.sr, list: [{ x: r.x, loop: [0, r.x.length / r.sr] }] }; }
  return bakeRoom(+k);
}

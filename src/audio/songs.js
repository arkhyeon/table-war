// 곡: 모두 이 게임을 위해 새로 지은 것. 글자로 적은 악보를 music.js가 연주함
// 선율: 음이름+옥타브_길이(칸) · «.»은 쉼 · ~ 앞 음에서 미끄러져 옴 · ' 앞에 짧은 꾸밈음 · ! 세게 · 마디는 |로 나눔
// 화음: 마디마다 하나 (둘이면 «Gm+C»처럼 +로 반씩) · 5는 뿌리와 다섯째 음만
// 악기 자리: LEAD·LEAD2(선율) PLUCK(뜯음) RIFF(빠른 뜯음)은 지역마다 다른 악기로 바뀜
const L = (i, n, v = 1, o = {}) => ({ k: 'mel', i, n, v, ...o }); // 선율
const P = (i, pat, base, v = 1, o = {}) => ({ k: 'arp', i, pat, base, v, ...o }); // 화음을 펼쳐 뜯기 (숫자 = 아래에서 몇째 화음 음)
const S = (i, base, v = 1, o = {}) => ({ k: 'pad', i, base, v, ...o }); // 길게 깔리는 화음
const B = (i, pat, base, v = 1, o = {}) => ({ k: 'bass', i, pat, base, v, ...o }); // R 뿌리 5 다섯째 8 옥타브 위 b 반음 위 7 온음 아래 3 셋째
const D = (pats, v = 1, o = {}) => ({ k: 'drum', pats, v, ...o }); // X 세게 x 보통 o 여리게 (마디 수만큼 이어 쓰면 차례로)
const H = (i, at, v = 1, o = {}) => ({ k: 'hit', i, at, v, ...o }); // 한 번만: at = [마디, 칸] 여럿
const R = (i, at, from, to, v = 1, o = {}) => ({ k: 'run', i, at, from, to, v, ...o }); // 주르륵 훑기

const sec = (bars, ch, v, o = {}) => ({ bars, ch, v, ...o });

// ── 천하 (첫 화면 · 이긴 뒤): 라단조, 너르고 묵직하게 ──
const T_A = "d5_6 c5_2 a4_8|g4_6 a4_2 ~c5_8|'d5_6 f5_2 d5_4 c5_4|a4_12 ._4|d5_6 c5_2 a4_4 c5_4|d5_6 f5_2 ~g5_8|f5_4 d5_4 c5_4 a4_2 c5_2|'d5_12 ._4";
const T_B = "f5_6 g5_2 a5_8|g5_4 a5_2 g5_2 f5_4 d5_4|f5_6 d5_2 c5_8|d5_12 c5_2 d5_2|f5_6 g5_2 a5_4 c6_4|!d6_6 c6_2 a5_8|g5_4 f5_2 g5_2 a5_4 g5_2 f5_2|d5_14 ._2";
const T_Bh = "f4_6 g4_2 a4_8|g4_4 a4_2 g4_2 f4_4 d4_4|f4_6 d4_2 c4_8|d4_12 c4_2 d4_2|f4_6 g4_2 a4_4 c5_4|!d5_6 c5_2 a4_8|g4_4 f4_2 g4_2 a4_4 g4_2 f4_2|d4_14 ._2";
const T_AC = 'Dm C Bb F Dm Bb+C Gm+C Dm', T_BC = 'Bb+F C+Bb F Dm Bb+F Dm+F Gm+C Dm';
const title = {
  bpm: 70, beats: 4, div: 4, rest: 7,
  s: {
    I: sec(4, 'D5 D5 D5 D5', [S('str', 38, 0.55, { fade: 1 }), H('tam', [[0, 0]], 0.55), H('buk', [[0, 0], [2, 0]], 0.6), H('bukS', [[1, 8], [3, 0], [3, 8]], 0.7), R('zheng', [[0, 8]], 86, 50, 0.5), L('dae', '._16|._8 a4_6 c5_2|d5_10 ~f5_2 d5_2 c5_2|a4_12 ._4', 0.7), H('swell', [[3, 4]], 0.4)]),
    A: sec(8, T_AC, [L('erhu', T_A, 0.95), S('str', 50, 0.5), B('str', 'R---------------', 38, 0.5), P('zheng', '0...2...3...4...', 50, 0.5), H('bell', [[0, 0, 81], [4, 0, 81]], 0.35), H('bukS', [[0, 0], [4, 0]], 0.6), R('zheng', [[7, 8]], 62, 86, 0.32)]),
    A2: sec(8, T_AC, [L('erhu', T_A, 0.9), L('dizi', "._16|._16|._16|._4 a5_2 c6_2 d6_6 c6_2|a5_12 ._4|._16|._16|._4 f5_2 a5_2 c6_4 d6_4", 0.5), S('str', 50, 0.6), S('choir', 50, 0.3), B('str', 'R-------5-------', 38, 0.55), P('zheng', '0.2.3.4.5.4.3.2.', 50, 0.5), D({ bukS: 'X.......x.......', kung: '............o.o.' }, 0.7), H('swell', [[7, 4]], 0.6)]),
    B: sec(8, T_BC, [L('horn', T_Bh, 0.95), L('str', T_B, 0.85, { atk: 0.12 }), S('choir', 53, 0.6), S('str', 50, 0.5), B('str', 'R-------R---5---', 38, 0.6), P('zheng', '0235432502354325', 50, 0.4), D({ buk: 'X.....x.X...x...X.....x.X.x.x.xx', tom: '....o.......o.....o...o.....xxxx' }, 0.8), H('tam', [[0, 0]], 0.6), H('bara', [[0, 0], [4, 0]], 0.4), H('bell', [[3, 0, 86], [7, 0, 86]], 0.3)]),
    O: sec(4, 'Bb+F C D5 D5', [L('dae', 'd5_6 c5_2 a4_8|g4_4 a4_4 c5_8|d5_16|._16', 0.7), S('str', 50, 0.45), B('str', 'R---------------', 38, 0.45), P('zheng', '0.2.3.4.5...4...', 50, 0.42), H('bukS', [[0, 0], [2, 0]], 0.6), H('bell', [[2, 0, 81], [3, 0, 74]], 0.35)]),
  },
  form: ['I', 'A', 'A2', 'B', 'O', 'A2', 'B', 'O'],
};

// ── 봄 들녘 (동아시아 평온 1): 라장조 다섯 음, 산들바람 ──
const E_A = "a5_4 b5_2 a5_2 'f#5_4 e5_4|d5_6 e5_2 f#5_8|a5_4 b5_4 ~d6_4 b5_4|a5_12 ._4|b5_4 d6_2 b5_2 a5_4 f#5_4|e5_6 f#5_2 a5_8|f#5_4 e5_4 d5_4 e5_4|d5_12 ._4";
const E_B = "d6_6 b5_2 a5_4 b5_4|a5_6 f#5_2 e5_4 d5_4|e5_4 f#5_4 a5_4 b5_4|a5_12 b5_2 d6_2|~e6_6 d6_2 b5_4 d6_4|a5_6 b5_2 a5_4 f#5_4|e5_4 f#5_2 a5_2 f#5_4 e5_4|d5_12 ._4";
const E_AC = 'D Bm G A5 Bm Em G+Asus D', E_BC = 'G D Esus Asus G D Esus+Asus D';
const spring = {
  bpm: 78, beats: 4, div: 4, rest: 11,
  s: {
    I: sec(2, 'D G+Asus', [P('PLUCK', '0.2.3.4.5...4.3.', 50, 0.6), S('str', 50, 0.24, { fade: 1 }), H('bell', [[0, 0, 81]], 0.25)]),
    A: sec(8, E_AC, [L('LEAD', E_A, 0.8), P('PLUCK', '0...2.3.4...3.2.', 50, 0.62), S('str', 50, 0.29)]),
    A2: sec(8, E_AC, [L('LEAD', E_A, 0.82), P('PLUCK', '0.2.3.4.5.4.3.2.', 50, 0.6), S('str', 50, 0.34), B('str', 'R-------5-------', 38, 0.36), D({ kung: 'x.......o.......', deok: '......o.....o.oo', wood: '....o.......o...' }, 1), L('LEAD2', '._16|._8 a4_4 b4_4|d5_8 b4_8|e5_12 d5_4|~d5_8 b4_8|b4_8 d5_8|b4_8 a4_8|f#4_12 ._4', 0.38)]),
    B: sec(8, E_BC, [L('LEAD2', E_B.replace(/6_/g, '5+').replace(/5_/g, '4_').replace(/5\+/g, '5_'), 0.85), P('PLUCK', '0.3.4.3.5.4.3.2.', 50, 0.56), S('str', 50, 0.37), S('choir', 55, 0.11), B('str', 'R-------5-------', 38, 0.4), D({ kung: 'x.....o.o.......', deok: '....o.......o...', shk: 'o.o.o.o.o.o.o.o.' }, 0.95), H('bell', [[0, 0, 86], [4, 0, 83]], 0.22)]),
    A3: sec(8, E_AC, [L('LEAD', E_A, 0.85), L('LEAD2', 'f#4_8 a4_8|b4_8 d5_8|d5_8 b4_8|e4_12 ._4|d5_8 f#4_8|b4_8 e4_8|b4_8 a4_8|f#4_12 ._4', 0.45), P('PLUCK', '0.2.3.4.5.4.3.2.', 50, 0.6), S('str', 50, 0.37), B('str', 'R-------5-------', 38, 0.42), D({ kung: 'x.......o.......', deok: '......o.....o.oo', wood: '....o.......o...', shk: 'o.o.o.o.o.o.o.o.' }, 1)]),
    O: sec(3, 'G+Asus D D', [P('PLUCK', '0.2.3.4.5...4...', 50, 0.55), S('str', 50, 0.27), R('PLUCK', [[1, 0]], 50, 86, 0.3), H('bell', [[1, 8, 81]], 0.25)]),
  },
  form: ['I', 'A', 'A2', 'B', 'A3', 'O'],
};

// ── 강나루 (어디서나 쓰는 평온 2): 나단조, 배가 흔들리듯 여섯 박 ──
const R_A = "f#5_6 e5_2 ~d5_4|b4_6 d5_6|a4_4 b4_2 d5_6|~e5_10 ._2|'f#5_6 a5_4 f#5_2|b5_6 a5_2 f#5_4|e5_4 d5_2 b4_4 d5_2|b4_10 ._2";
const R_B = "b5_6 ~a5_6|f#5_4 e5_2 f#5_6|a5_4 f#5_2 e5_4 d5_2|b4_10 ._2|d5_4 e5_2 f#5_6|a5_4 b5_2 ~d6_6|b5_2 a5_2 f#5_2 e5_4 d5_2|b4_10 ._2";
const river = {
  bpm: 50, beats: 2, div: 6, rest: 12,
  s: {
    I: sec(4, 'Bm G D A', [P('PLUCK', '0.2.3.4.3.2.', 47, 0.6), S('str', 50, 0.25, { fade: 1 })]),
    A: sec(8, 'Bm G D A Bm G Em Bm', [L('LEAD2', R_A, 0.85), P('PLUCK', '0.2.3.4.3.2.', 47, 0.56), S('str', 50, 0.30)]),
    B: sec(8, 'G A Bm Bm G D Em Bm', [L('LEAD', R_B, 0.75), P('PLUCK', '0.2.3.5.4.3.', 47, 0.56), S('str', 50, 0.35), B('str', 'R-----5-----', 35, 0.42), D({ bukS: 'o...........', shk: 'o...o.o...o.' }, 1.1)]),
    A2: sec(8, 'Bm G D A Bm G Em Bm', [L('LEAD2', R_A, 0.9), L('LEAD', '._12|._12|._12|._2 a5_2 b5_2 e6_6|d6_10 ._2|._12|._12|._2 f#5_2 a5_2 b5_6', 0.42), P('PLUCK', '0.2.3.4.5.4.', 47, 0.54), S('str', 50, 0.36), S('choir', 54, 0.12), B('str', 'R-----5-----', 35, 0.42), D({ bukS: 'o...........', shk: 'o...o.o...o.' }, 1.1)]),
    O: sec(3, 'G Em Bm', [P('PLUCK', '0.2.3.4.3.2.', 47, 0.5), S('str', 50, 0.28), H('bell', [[2, 0, 78]], 0.25)]),
  },
  form: ['I', 'A', 'B', 'A2', 'O'],
};

// ── 고요한 밤 (어디서나 쓰는 평온 3): 느리고 빈 데가 많게 ──
const night = {
  bpm: 58, beats: 4, div: 4, rest: 14,
  s: {
    A: sec(8, 'D G Bm A G D Em A', [S('str', 50, 0.36, { fade: 1 }), S('choir', 54, 0.14), P('PLUCK', '0.....3...4.....|....5.....3.....', 50, 0.62), H('bell', [[0, 4, 81], [2, 8, 78], [4, 4, 83], [6, 8, 76]], 0.35), L('LEAD', '._16|._16|._8 f#5_4 e5_4|~a4_16|._16|._8 a4_4 b4_4|d5_8 e5_8|~e5_12 ._4', 0.62)]),
    B: sec(8, 'Bm G D A Bm G Em+A D', [S('str', 50, 0.40), B('str', 'R---------------', 38, 0.45), P('PLUCK', '0.2.3...4...3...', 50, 0.55), L('LEAD2', "f#4_8 b4_6 a4_2|g4_8 b4_8|~a4_12 f#4_4|e4_16|f#4_8 b4_4 d5_4|~d5_8 b4_8|a4_4 g4_4 f#4_4 e4_4|d4_14 ._2", 0.78), H('bell', [[0, 0, 78], [4, 0, 83]], 0.28)]),
  },
  form: ['A', 'B', 'A'],
};

// ── 굿거리 (한국): 덩·기덕·쿵·더러러러 장단에 가야금과 대금 ──
const K_A = "g5_6 a5_4 g5_2 'e5_4 d5_2 e5_6|g5_10 a5_2 ~b5_12|b5_6 a5_4 b5_2 d6_4 b5_2 a5_6|~a5_18 ._6|g5_4 a5_2 'b5_6 a5_4 g5_2 e5_6|g5_4 e5_2 d5_6 e5_4 g5_2 e5_6|d5_6 e5_4 g5_2 a5_4 b5_2 a5_6|'g5_18 ._6";
const K_B = "d6_6 ~e6_4 d6_2 b5_4 a5_2 b5_6|d6_4 b5_2 a5_6 g5_6 e5_6|g5_4 a5_2 b5_6 d6_4 b5_2 a5_6|'a5_18 ._6|b5_6 d6_4 b5_2 a5_4 g5_2 a5_6|g5_4 e5_2 g5_6 e5_4 d5_2 e5_6|d5_4 e5_2 g5_4 a5_2 b5_4 a5_2 g5_4 a5_2|'g5_18 ._6";
const GUT = { kung: 'X.....x.....x.....x.....', deok: 'X..ox.....oox..ox.....oo' }; // 여섯 칸이 한 박
const korea = {
  bpm: 62, beats: 4, div: 6, rest: 10,
  s: {
    I: sec(2, 'G D5', [D(GUT, 0.74), P('gaya', '0.....2...3.4.....3...2.', 43, 0.75), H('jing', [[0, 0]], 0.3)]),
    A: sec(8, 'G Em G D5 Em C D5 G', [L('dae', K_A, 0.9), P('gaya', '0.....2...3.4.....3...2.', 43, 0.72), D(GUT, 0.74), S('str', 50, 0.2)]),
    B: sec(8, 'Em C G D5 Em C D5 G', [L('dizi', K_B, 0.62), P('gaya', '0...2.3...4.5...4.3...2.', 43, 0.7), D(GUT, 0.8), S('str', 50, 0.26), B('str', 'R-----------5-----------', 38, 0.3), H('jing', [[0, 0]], 0.28)]),
    C: sec(8, 'G Em G D5 Em C D5 G', [L('gaya', K_A.replace(/5_/g, '4_').replace(/6_/g, '5_'), 1), L('erhu', "._24|._24|._24|._6 a4_4 b4_2 d5_12|~e5_12 d5_12|~e5_12 g4_12|a4_12 d5_12|~d5_18 ._6", 0.42), D(GUT, 0.74), S('str', 50, 0.24), B('str', 'R-----------5-----------', 38, 0.3)]),
    O: sec(2, 'D5 G', [P('gaya', '0.....2...3.4.....5.....', 43, 0.65), D({ kung: 'X.....x.....x...........' }, 0.7), H('jing', [[1, 0]], 0.3)]),
  },
  form: ['I', 'A', 'B', 'C', 'A', 'O'],
};

// ── 달빛 뜰 (일본): 라 미♭ 솔 라 시♭, 여백 많은 고토와 퉁소 ──
const J_A = "d5_4 eb5_2 d5_2 bb4_4 a4_4|g4_4 a4_4 bb4_2 a4_6|d5_4 g5_4 a5_2 g5_2 eb5_4|d5_12 ._4|a5_4 bb5_2 a5_2 g5_4 eb5_4|d5_2 eb5_2 d5_4 bb4_4 a4_4|g4_2 a4_2 bb4_4 d5_2 bb4_2 a4_4|a4_4 d5_8 ._4";
const japan = {
  bpm: 62, beats: 4, div: 4, rest: 12,
  s: {
    I: sec(2, 'D5 D5', [R('zheng', [[0, 0]], 86, 50, 0.45, { sc: [0, 1, 5, 7, 8] }), S('str', 50, 0.24, { fade: 1 }), H('wood', [[1, 8], [1, 12], [1, 14]], 0.4)]),
    A: sec(8, 'D5 G5 G5 D5 G5 D5 G5 D5', [L('zheng', J_A, 0.95), B('zheng', 'R.......5.......', 38, 0.6), S('str', 50, 0.24)]),
    B: sec(8, 'D5 G5 G5 D5 Gm Eb Gm D5', [L('dae', "a5_12 g5_2 a5_2|~bb5_8 a5_4 g5_4|eb5_6 d5_2 ~d5_8|a4_12 ._4|bb4_4 d5_4 g5_6 a5_2|bb5_6 a5_2 g5_4 eb5_4|d5_4 bb4_4 a4_4 g4_4|~a4_14 ._2", 0.8), P('zheng', '0.....2...3.....', 50, 0.55), S('str', 50, 0.32), H('bukS', [[0, 0], [4, 0]], 0.5), H('bell', [[3, 8, 86]], 0.25)]),
    A2: sec(8, 'D5 G5 G5 D5 G5 D5 G5 D5', [L('zheng', J_A, 0.95), L('dae', '._16|._8 d5_8|~d5_16|._16|._16|._8 g5_4 a5_4|~bb5_8 a5_8|._16', 0.42), B('zheng', 'R.......5.......', 38, 0.6), S('str', 50, 0.3), D({ wood: '....o.......o.oo', bukS: 'o...............' }, 0.9)]),
  },
  form: ['I', 'A', 'B', 'A2'],
};

// ── 말발굽과 바람 (초원·티베트·마자르) ──
const M_A = "d4_8 ~a4_6 g4_2|a4_12 c5_2 a4_2|g4_6 f4_2 g4_4 a4_4|~d4_16|d5_8 c5_4 a4_4|c5_6 a4_2 ~g4_8|f4_4 g4_2 a4_2 g4_4 f4_4|'d4_16";
const M_B = "a5_8 g5_2 a5_2 c6_4|~d6_12 c6_2 a5_2|g5_6 a5_2 g5_4 f5_4|~d5_16|f5_6 g5_2 a5_8|c6_6 a5_2 g5_8|f5_4 g5_2 f5_2 d5_4 c5_4|~d5_16";
const steppe = {
  bpm: 92, beats: 4, div: 4, rest: 10,
  s: {
    I: sec(4, 'D5 D5 D5 D5', [S('morin', 38, 0.3, { fade: 1 }), D({ dum: '................X..oX..ox..oX..o', tek: '................' }, 0.4), P('pipa', '0.22', 50, 0.4)]),
    A: sec(8, 'D5 D5 C5 D5 D5 F C5 D5', [L('morin', M_A, 1), P('pipa', '0.220.230.220.23', 50, 0.46), D({ dum: 'X..ox..oX..ox..o', shk: 'o.oo' }, 0.52), S('str', 50, 0.2)]),
    B: sec(8, 'D5 D5 C5 D5 F F Bb+C5 D5', [L('dae', M_B, 0.8), L('morin', "d4_16|~a4_16|g4_16|~a4_16|f4_16|~c5_16|bb4_8 g4_8|~a4_16", 0.42), P('pipa', '0.220.230.220.23', 50, 0.46), D({ dum: 'X..oX..oX..ox.xo', shk: 'o.oo', bukS: 'x...............' }, 0.56), S('str', 50, 0.3)]),
    A2: sec(8, 'D5 D5 C5 D5 D5 F C5 D5', [L('morin', M_A, 1), S('choir', 50, 0.3), P('pipa', '0.220.230.220.23', 50, 0.46), D({ dum: 'X..oX..oX..ox.xo', shk: 'o.oo', bukS: 'x.......o.......' }, 0.56), S('str', 50, 0.32), B('str', 'R---------------', 38, 0.36)]),
    O: sec(2, 'D5 D5', [S('morin', 38, 0.35), D({ dum: 'X..ox..oX.......' }, 0.4)]),
  },
  form: ['I', 'A', 'B', 'A2', 'O'],
};

// ── 사막의 별 (중동·페르시아·튀르크·북아프리카·비잔틴): 히자즈 음계와 우드 ──
const O_A = "d4_4 eb4_2 f#4_2 g4_4 a4_4|bb4_3 a4_1 g4_2 f#4_2 g4_2 a4_6|bb4_4 c5_2 bb4_2 a4_2 g4_2 a4_4|g4_2 'f#4_10 ._4|a4_4 bb4_2 a4_2 g4_2 f#4_2 g4_4|eb4_4 g4_2 eb4_2 d4_2 c4_2 d4_4|c4_2 d4_2 eb4_2 g4_2 f#4_2 eb4_2 f#4_4|'d4_12 ._4";
const O_B = "d5_8 c5_2 d5_2 ~eb5_4|d5_10 c5_2 bb4_2 a4_2|bb4_4 a4_2 g4_2 bb4_4 c5_4|~a4_12 ._4|g5_6 f5_2 eb5_4 d5_4|~d5_6 c5_2 bb4_4 a4_4|g4_2 a4_2 bb4_2 c5_2 a4_4 f#4_4|'d5_14 ._2";
const MAQ = { dum: 'X.......x.......', tek: '..x...x.....x.oo', shk: 'o.o.o.o.o.o.o.o.' };
const orient = {
  bpm: 84, beats: 4, div: 4, rest: 11,
  s: {
    I: sec(2, 'D5 D5', [S('str', 38, 0.3, { fade: 1 }), L('oud', "d4_2 eb4_2 f#4_2 g4_2 a4_8|bb4_2 a4_2 g4_2 f#4_2 'd4_8", 0.9)]),
    A: sec(8, 'D5 D5 G5 D5 D5 C5 C5+D5 D5', [L('oud', O_A, 1), B('oud', 'R...........5...', 38, 0.5), D(MAQ, 0.66), S('str', 50, 0.2)]),
    B: sec(8, 'G5 D5 G5 D5 Eb G5 C5+D5 D5', [L('dae', O_B, 0.85), P('oud', '0..2..3.4..3..2.', 45, 0.85), D(MAQ, 0.72), S('str', 50, 0.36), B('str', 'R-------5-------', 38, 0.34)]),
    A2: sec(8, 'D5 D5 G5 D5 D5 C5 C5+D5 D5', [L('oud', O_A, 0.95), L('viol', O_A.replace(/5_/g, '6_').replace(/4_/g, '5_'), 0.4), D({ ...MAQ, tek: '..x...xo..o.x.oo' }, 0.72), S('str', 50, 0.36), B('str', 'R-------5-------', 38, 0.34)]),
    O: sec(2, 'D5 D5', [L('oud', "a4_2 g4_2 f#4_2 eb4_2 'd4_8|._16", 0.8), D({ dum: 'X...............' }, 0.45), S('str', 38, 0.3)]),
  },
  form: ['I', 'A', 'B', 'A2', 'O'],
};

// ── 강가의 사원 (인도·동남아시아): 끝없이 울리는 으뜸음 위의 시타르와 대나무 피리 ──
const N_A = "f#4_4 a4_2 f#4_2 e4_4 d4_4|e4_2 f#4_2 ~a4_4 b4_2 a4_2 f#4_4|a4_2 b4_2 d5_4 b4_2 a4_2 f#4_2 e4_2|'f#4_10 e4_2 d4_4|a4_4 b4_2 d5_2 ~e5_4 d5_4|f#5_2 e5_2 d5_4 b4_4 a4_4|b4_2 a4_2 f#4_2 a4_2 f#4_2 e4_2 d4_2 e4_2|'d4_12 ._4";
const N_B = "a5_12 b5_2 a5_2|f#5_4 ~a5_4 f#5_2 e5_6|d5_4 e5_2 f#5_2 a5_4 g#5_2 a5_2|~f#5_12 ._4|d6_8 b5_4 a5_4|b5_2 a5_2 f#5_4 e5_4 f#5_4|a5_2 f#5_2 e5_2 d5_2 b4_4 e5_4|~d5_14 ._2";
const TAB = { ge: 'X.....x...x.....', na: 'x.o.x.o.x.o.x.oo' };
const india = {
  bpm: 80, beats: 4, div: 4, rest: 11,
  s: {
    I: sec(2, 'D5 D5', [P('sitar', '2...3...3...0...', 50, 0.42), S('str', 38, 0.3, { fade: 1 }), R('sitar', [[1, 8]], 50, 74, 0.35, { sc: [0, 2, 4, 6, 7, 9, 11] })]),
    A: sec(8, 'D5 D5 D5 D5 D5 D5 D5 D5', [L('sitar', N_A, 1), P('sitar', '2...3...3...0...', 38, 0.3), D(TAB, 0.52), S('str', 38, 0.26)]),
    B: sec(8, 'D5 D5 D5 D5 G D5 Em D5', [L('dae', N_B, 0.8), P('sitar', '2...3...3...0...', 50, 0.4), D(TAB, 0.56), S('str', 50, 0.32)]),
    A2: sec(8, 'D5 D5 D5 D5 G D5 Em+A5 D5', [L('sitar', N_A, 1), L('dae', "._16|._16|._8 d5_4 e5_4|~f#5_16|._16|a5_16|~b5_8 a5_8|~d5_12 ._4", 0.42), D({ ge: 'X.....x...x...x.', na: 'x.oox.o.x.oox.oo' }, 0.56), S('str', 50, 0.34), H('jgl', [[0, 0], [2, 0], [4, 0], [6, 0]], 0.5)]),
  },
  form: ['I', 'A', 'B', 'A2'],
};

// ── 성벽 너머 (유럽): 도리아 음계, 류트와 리코더의 여섯 박 ──
const W_A = "d5_4 e5_2 f5_4 e5_2|e5_4 d5_2 c5_6|d5_4 e5_2 f5_4 g5_2|a5_10 ._2|a5_4 g5_2 f5_4 g5_2|e5_4 f5_2 g5_6|f5_2 e5_2 d5_2 e5_4 c5_2|'d5_10 ._2";
const W_B = "c6_6 a5_4 c6_2|b5_4 a5_2 g5_6|a5_4 g5_2 f5_4 e5_2|e5_10 ._2|f5_4 g5_2 a5_4 b5_2|c6_4 b5_2 g5_6|f5_2 g5_2 f5_2 e5_4 c5_2|'d5_10 ._2";
const west = {
  bpm: 58, beats: 2, div: 6, rest: 10,
  s: {
    I: sec(4, 'Dm C Dm Am', [P('lute', '0.2.3.4.3.2.', 50, 0.65), S('viol', 50, 0.16, { fade: 1 })]),
    A: sec(8, 'Dm C Dm Am F C Dm+Am Dm', [L('rec', W_A, 0.8), P('lute', '0.2.3.4.3.2.', 50, 0.62)]),
    A2: sec(8, 'Dm C Dm Am F C Dm+Am Dm', [L('rec', W_A, 0.8), L('viol', 'f4_12|e4_12|f4_6 d4_6|e4_10 ._2|c5_6 a4_6|g4_6 e4_6|a4_6 g4_6|f4_10 ._2', 0.5), P('lute', '0.2.3.5.4.3.', 50, 0.6), D({ dum: 'x.....o.....', jgl: '......o...o.' }, 0.7)]),
    B: sec(8, 'F G Dm Am F C Dm+Am Dm', [L('viol', W_B.replace(/5_/g, '4_').replace(/6_/g, '5_'), 0.95), L('rec', '._12|._12|._12|._2 a5_2 b5_2 c6_6|a5_10 ._2|._12|._12|._2 f5_2 a5_2 d6_6', 0.45), P('lute', '0.2.3.5.4.3.', 50, 0.6), S('str', 50, 0.26), D({ dum: 'x.....o...o.', jgl: '......o...o.' }, 0.76)]),
    A3: sec(8, 'Dm C Dm Am F C Dm+Am Dm', [L('rec', W_A, 0.85), L('viol', 'a4_12|g4_12|a4_6 f4_6|c5_10 ._2|c5_6 a4_6|g4_6 e4_6|a4_6 g4_6|f4_10 ._2', 0.5), P('lute', '0.2.3.5.4.3.', 50, 0.6), S('str', 50, 0.3), B('str', 'R-----------', 38, 0.3), D({ dum: 'x.....o...o.', jgl: '......o...o.' }, 0.76)]),
    O: sec(2, 'Am Dm', [P('lute', '0.2.3.4.5...', 50, 0.58), S('viol', 50, 0.18)]),
  },
  form: ['I', 'A', 'A2', 'B', 'A3', 'O'],
};

// ── 대초원의 아침 (아프리카): 코라와 발라폰, 열두 박 장단 ──
const F_A = "a4_6 b4_4 a4_2 f#4_6 e4_6|f#4_4 a4_8 ._12|a4_6 b4_4 d5_2 b4_6 a4_6|b4_4 'a4_8 ._12|d5_6 e5_4 d5_2 b4_6 a4_6|b4_4 d5_8 ._12|a4_4 f#4_2 e4_6 f#4_4 e4_2 d4_6|'d4_12 ._12";
const DJ = { dj: 'X...o.x...o.X...o.x.o.o.', dum: 'X.......x...X.....x.....', shk: 'o.oo.oo.oo.o' };
const africa = {
  bpm: 84, beats: 4, div: 6, rest: 9,
  s: {
    I: sec(2, 'D D', [P('kora', '0.2.4.3.2.4.0.3.5.4.3.2.', 50, 0.62), D({ shk: 'o.oo.oo.oo.o' }, 0.5)]),
    A: sec(8, 'D D G D Bm G A5 D', [L('bala', F_A, 0.95), P('kora', '0.2.4.3.2.4.0.3.5.4.3.2.', 50, 0.58), D(DJ, 0.54)]),
    B: sec(8, 'G D G A5 G D Em+A5 D', [L('dae', "d5_12 b4_6 d5_6|~e5_18 d5_6|b4_12 a4_6 b4_6|~a4_18 ._6|d5_12 e5_6 f#5_6|~a5_12 f#5_12|e5_6 d5_6 b4_6 e5_6|~d5_18 ._6", 0.8), S('choir', 54, 0.26), P('kora', '0.2.4.3.2.4.0.3.5.4.3.2.', 50, 0.55), D(DJ, 0.6), B('str', 'R-----------5-----------', 38, 0.3)]),
    A2: sec(8, 'D D G D Bm G A5 D', [L('bala', F_A, 0.95), L('kora', F_A.replace(/5_/g, '6_').replace(/4_/g, '5_'), 0.42), P('kora', '0.2.4.3.2.4.0.3.5.4.3.2.', 50, 0.5), S('choir', 54, 0.2), D(DJ, 0.6)]),
    O: sec(1, 'D', [P('kora', '0.2.4.3.5.......', 50, 0.55), D({ dj: 'X.......................' }, 0.4)]),
  },
  form: ['I', 'A', 'B', 'A2', 'O'],
};

// ── 먹구름 (긴장): 낮은 현이 걷고, 북이 가슴 뛰듯. lv 1은 적이 바짝 왔을 때만 ──
const tension = {
  bpm: 94, beats: 4, div: 4, rest: 0,
  s: {
    A: sec(8, 'D5 D5 D5 Eb D5 D5 Gm D5', [B('spic', 'R.R.R.3.R.R.R.b.', 38, 0.62), D({ bukS: 'X..x............', rim: '..........o...o.' }, 0.62), S('str', 50, 0.34, { trem: 1 }), H('tam', [[0, 0]], 0.3), D({ tom: '........x..x..x.' }, 0.45, { lv: 1 })]),
    B: sec(8, 'D5 D5 Bb C D5 Gm Eb D5', [B('spic', 'R.R.R.3.R.R.R.b.', 38, 0.64), L('LEAD2', "a4_12 bb4_2 a4_2|~g4_8 f4_4 eb4_4|f4_12 ~d4_4|e4_16|a4_12 c5_2 bb4_2|~a4_8 g4_8|g4_6 f4_2 eb4_8|~d4_14 ._2", 0.72), D({ bukS: 'X..x....x..x....', rim: '......o...o...o.' }, 0.64), S('str', 50, 0.4, { trem: 1 }), D({ tom: '....x..x..x.x.xx' }, 0.45, { lv: 1 }), H('swell', [[7, 4]], 0.4)]),
    C: sec(8, 'D5 D5 Bb C D5 Gm Eb D5', [B('spic', 'RRR.R.3.RRR.R.b.', 38, 0.62), L('horn', 'd3_12 f3_4|~a3_16|bb3_8 a3_4 f3_4|~g3_16|a3_12 c4_4|bb3_8 g3_8|~bb3_6 a3_2 g3_8|~a3_14 ._2', 0.7), D({ buk: 'X..x....x..x....', tom: '..........x.x.xx' }, 0.55), S('str', 50, 0.42, { trem: 1 }), S('choir', 50, 0.2), H('tam', [[0, 0]], 0.35)]),
  },
  form: ['A', 'B', 'C'],
};

// ── 그림자 (긴장 2): 느린 심장 소리 위로 피리 한 줄기 ──
const shadow = {
  bpm: 82, beats: 4, div: 4, rest: 0,
  s: {
    A: sec(8, 'G5 G5 Ab G5 G5 Cm Ab G5', [D({ bukS: 'X.x.....X.x.....', wood: '......o.......oo' }, 0.6), S('str', 50, 0.36, { trem: 1 }), B('str', 'R---------------', 38, 0.5), L('LEAD', "d5_10 ~eb5_2 d5_4|~c5_6 bb4_2 ~g4_8|._16|._16|d5_8 ~f5_4 d5_4|~eb5_12 c5_4|~c5_6 ab4_2 bb4_4 c5_4|~d5_14 ._2", 0.62), H('jing', [[0, 0], [4, 0]], 0.3), D({ kung: '......x...x.x.x.' }, 0.5, { lv: 1 })]),
    B: sec(8, 'G5 F Eb D5 G5 Cm Ab D5', [B('spic', 'R...R.R.R...R.b.', 43, 0.62), D({ bukS: 'X.x...x.X.x.....', rim: '....o.....o...o.' }, 0.62), L('LEAD2', "g4_8 ~bb4_8|a4_12 f4_4|~g4_12 bb4_4|~a4_16|bb4_8 ~d5_8|~c5_12 eb5_4|~eb5_8 c5_8|~d5_16", 0.72), S('str', 50, 0.4, { trem: 1 }), S('choir', 50, 0.22), H('swell', [[7, 4]], 0.42), D({ tom: '....x..x....x.xx' }, 0.42, { lv: 1 })]),
  },
  form: ['A', 'B'],
};

// ── 돌격 (전투): 천하의 선율을 나팔이 빠르게. lv 1은 날이 흐르며 싸울 때만 (명령을 고르는 동안은 바탕만) ──
const BT = 'd4_12 c4_4|~a3_16|g3_12 a3_4|~c4_16|d4_12 f4_4|d4_8 c4_8|~a3_16|._16|d4_12 c4_4|a3_8 c4_8|d4_12 f4_4|~g4_16|f4_8 d4_8|c4_8 a3_4 c4_4|!d4_16|._16';
const BT2 = 'f4_12 g4_4|~a4_16|g4_8 f4_8|~d4_16|f4_12 d4_4|c4_16|~d4_16|._8 c4_4 d4_4|f4_12 g4_4|a4_8 c5_8|!d5_12 c5_4|~a4_16|g4_8 f4_8|a4_8 g4_4 f4_4|~d4_16|._16';
const BC = 'D5 D5 C C Bb Bb F F D5 D5 Bb C Gm C D5 D5', BC2 = 'Bb F C5 C5 F F D5 D5 Bb F C5 F Gm F D5 D5';
const WAR = { buk: 'X..x..X...x.X...X..x..X.X.x.X.x.', tom: '..x.xx..x.x..xxx..x.xx..x.xxx.xx' };
const battle = {
  bpm: 136, beats: 4, div: 4, rest: 0,
  s: {
    I: sec(2, 'D5 D5', [D({ buk: 'X...X...X.X.X.XXX..x..X...x.X...', tom: '..............xx..x.xx..x.x.xxxx' }, 0.85), H('tam', [[0, 0]], 0.55), H('ggw', [[0, 0]], 0.35), B('spic', '................R.R.RRR.R.R.R3b.', 38, 0.6)]),
    A: sec(16, BC, [B('spic', 'RRRRRRR3RRRRR3b.', 38, 0.62), D(WAR, 0.62, { lv: 1 }), D({ bukS: 'X.....x.x...x...' }, 0.62, { only: 0 }), P('RIFF', '0.030.020.040.32', 50, 0.5, { lv: 1 }), L('horn', BT, 1.25, { lv: 1 }), S('str', 50, 0.34, { trem: 1 }), H('bara', [[0, 0], [8, 0]], 0.42, { lv: 1 }), H('swell', [[7, 4], [15, 4]], 0.45, { lv: 1 })]),
    B: sec(16, BC2, [B('spic', 'RRR5RRR3RRR5R3b.', 38, 0.62), D(WAR, 0.66, { lv: 1 }), D({ bukS: 'X.....x.x...x...' }, 0.62, { only: 0 }), L('horn', BT2, 1.2, { lv: 1 }), L('str', BT2.replace(/4_/g, '5_').replace(/c5_8\|!d5/, 'c6_8|!d6').replace(/\|!d6_12 c5/, '|!d6_12 c6'), 0.95, { lv: 1, atk: 0.07 }), S('choir', 50, 0.42, { lv: 1 }), S('str', 50, 0.36, { trem: 1 }), P('RIFF', '0.030.020.040.32', 50, 0.42, { lv: 1 }), H('bara', [[0, 0], [8, 0]], 0.45, { lv: 1 }), H('tam', [[0, 0]], 0.4, { lv: 1 })]),
    C: sec(8, 'D5 D5 D5 Eb D5 D5 Gm A', [B('spic', 'R.R.R.3.R.R.R.b.', 38, 0.6), D({ buk: 'X.....X.....X...', kung: '...x....x..x..x.', wood: '..o...o...o...o.' }, 0.62), L('LEAD2', "a4_8 ~d5_8|c5_4 bb4_4 a4_8|f4_8 ~a4_8|g4_12 ._4|a4_8 ~d5_8|f5_4 e5_4 d5_8|bb4_6 a4_2 g4_8|~a4_14 ._2", 0.8), S('str', 50, 0.34, { trem: 1 }), H('swell', [[7, 4]], 0.55), D({ tom: '................................................................................................................x.x.x.x.xxxxxxxx' }, 0.7, { lv: 1 })]),
  },
  form: ['I', 'A', 'B', 'C'], loop: 1,
};

// ── 말발굽 (전투 2): 셋잇단으로 내달리는 기병대. 사단조 ──
const GA = 'd4_6 g4_3 a4_3|bb4_9 a4_3|c5_6 a4_3 f4_3|~a4_12|g4_6 bb4_6|a4_3 ~c5_9|!d5_12|._12|d4_6 g4_3 a4_3|bb4_9 c5_3|d5_6 f5_6|~c5_12|bb4_6 g4_6|a4_6 f4_3 a4_3|!g4_12|._12';
const GB = 'd5_9 c5_3|c5_6 a4_6|bb4_9 a4_3|~g4_12|g4_6 bb4_6|d5_6 f5_6|~c5_12|._6 a4_3 c5_3|d5_9 f5_3|c5_6 f5_6|!g5_9 f5_3|~eb5_9 d5_3|c5_6 eb5_6|c5_6 a4_3 c5_3|!d5_12|._12';
const RUN = { buk: 'X..x..X..x.xX..x..X.xX.x', tom: '..x..x..xx.x..x..x..xxxx' };
const charge = {
  bpm: 132, beats: 4, div: 3, rest: 0,
  s: {
    I: sec(2, 'G5 G5', [D({ buk: 'X.....X.....X..X..X.xXxx', tom: '...............x..x.xxxx' }, 0.85), H('tam', [[0, 0]], 0.5), H('conch', [[0, 0]], 0.4), B('spic', '............R.RR.RR.RR.R', 43, 0.6)]),
    A: sec(16, 'G5 G5 F F Eb F G5 G5 G5 G5 Bb F Eb F G5 G5', [B('spic', 'R.RR.RR.RR.5', 43, 0.64), D(RUN, 0.64, { lv: 1 }), D({ bukS: 'X..x..X..x..' }, 0.6, { only: 0 }), P('RIFF', '0.23.20.23.4', 50, 0.46, { lv: 1 }), L('horn', GA, 1.2, { lv: 1 }), S('str', 50, 0.36, { trem: 1 }), H('bara', [[0, 0], [8, 0]], 0.42, { lv: 1 }), H('swell', [[7, 2], [15, 2]], 0.45, { lv: 1 })]),
    B: sec(16, 'Bb F Gm Gm Eb Bb F F Bb F Gm Eb Cm F G5 G5', [B('spic', 'R.RR.R5.55.3', 43, 0.62), D(RUN, 0.68, { lv: 1 }), D({ bukS: 'X..x..X..x..' }, 0.6, { only: 0 }), L('horn', GB, 1.1, { lv: 1 }), L('LEAD2', GB, 0.7, { lv: 1 }), L('str', GB, 0.7, { lv: 1, atk: 0.06 }), S('choir', 50, 0.42, { lv: 1 }), S('str', 50, 0.36, { trem: 1 }), P('RIFF', '0.23.20.23.4', 50, 0.4, { lv: 1 }), H('bara', [[0, 0], [8, 0]], 0.45, { lv: 1 }), H('tam', [[0, 0]], 0.4, { lv: 1 })]),
    C: sec(8, 'G5 G5 Eb F G5 G5 Eb D5', [B('spic', 'R..R.RR..R.b', 43, 0.6), D({ buk: 'X.....X..x..', kung: '..x..x..x.xx' }, 0.6), P('RIFF', '0..2..3..2..', 50, 0.42), L('LEAD2', "d5_6 ~g5_6|f5_3 d5_3 c5_6|bb4_6 g4_6|~a4_12|d5_6 ~g5_6|bb5_6 a5_3 g5_3|g5_6 eb5_6|~d5_12", 0.8), S('str', 50, 0.34, { trem: 1 }), H('swell', [[7, 2]], 0.55), D({ tom: '....................................................................................x..x..x.xxxx' }, 0.7, { lv: 1 })]),
  },
  form: ['I', 'A', 'B', 'C'], loop: 1,
};

// ── 고비: 반음 위에서 짓누르는 화음, 합창과 큰 징 ──
const crisis = {
  bpm: 142, beats: 4, div: 4, rest: 0,
  s: {
    I: sec(4, 'D5 D5 Eb D5', [H('tam', [[0, 0]], 0.8), D({ buk: 'X...............X...............X.......X.......X...X...X.X.XXXX' }, 0.9), S('choir', 50, 0.5), S('str', 38, 0.5, { trem: 1 }), H('conch', [[1, 0]], 0.5), H('swell', [[3, 4]], 0.5)]),
    A: sec(16, 'D5 Eb Eb D5 D5 Gm Eb D5 Gm Gm Eb Eb Bb C Eb D5', [B('spic', 'RRbRRbRRRRbRR3b.', 38, 0.64), D({ buk: 'X..X..X...X.X...X..X..X.X.X.X.XX', tom: '.xx.xx.xx.x..xx..xx.xx.xx.xxx.xx' }, 0.6, { lv: 1 }), D({ bukS: 'X..x..X...x.x...' }, 0.66, { only: 0 }), L('choir', 'd4_16|~eb4_16|eb4_12 d4_4|~d4_16|a4_16|bb4_12 a4_4|g4_12 eb4_4|~d4_16|bb4_16|~a4_8 g4_8|g4_16|~bb4_16|d5_16|c5_12 bb4_4|bb4_8 g4_8|~a4_16', 1.15, { atk: 0.05 }), L('horn', '._16|._16|._8 g3_4 bb3_4|~a3_16|._16|._16|._8 bb3_4 g3_4|~a3_16|d4_12 bb3_4|~g3_16|eb4_12 bb3_4|~g3_16|f4_12 d4_4|e4_16|eb4_12 g4_4|~a4_16', 1.15, { lv: 1 }), P('RIFF', '0.020.300.020.23', 50, 0.44, { lv: 1 }), S('str', 50, 0.36, { trem: 1 }), H('bara', [[0, 0], [8, 0]], 0.42, { lv: 1 }), H('tam', [[8, 0]], 0.5)]),
    B: sec(8, 'D5 Eb D5 Eb Gm Eb C D5', [B('spic', 'RRRRRRR3RRRRR3b.', 38, 0.62), D({ buk: 'X..x..X...x.X...X..x..X.X.x.X.x.', tom: '..x.xx..x.x..xxx..x.xx..x.xxx.xx' }, 0.72, { lv: 1 }), D({ bukS: 'X..x..X...x.x...' }, 0.66, { only: 0 }), L('erhu', "a5_8 ~d5_8|eb5_6 d5_2 bb4_8|a4_8 ~d5_8|g5_6 f5_2 ~eb5_8|d5_8 bb4_8|g5_8 bb5_8|~g5_6 e5_2 c5_8|~a5_14 ._2", 0.72), S('choir', 50, 0.44), S('str', 50, 0.36, { trem: 1 }), H('swell', [[7, 4]], 0.55)]),
  },
  form: ['I', 'A', 'B'], loop: 1,
};

// ── 끝맺음 곡 ──
const win = {
  bpm: 84, beats: 4, div: 4, rest: 3, once: 1,
  s: { A: sec(8, 'Bb+F C D D Bb+F C D D', [L('horn', 'f4_6 g4_2 a4_4 bb4_4|c5_6 bb4_2 c5_4 e5_4|!d5_16|._4 a4_2 a4_2 d5_4 f#5_4|f4_6 g4_2 a4_4 bb4_4|c5_6 bb4_2 c5_4 e5_4|!d5_16|~d5_16', 1), L('str', 'f5_6 g5_2 a5_4 bb5_4|c6_6 bb5_2 c6_4 e6_4|d6_16|._4 a5_2 a5_2 d6_4 f#6_4|f5_6 g5_2 a5_4 bb5_4|c6_6 bb5_2 c6_4 e6_4|d6_16|~d6_16', 0.7, { atk: 0.06 }), S('choir', 54, 0.6), S('str', 50, 0.55), B('str', 'R-------R-------', 38, 0.6), P('zheng', '0234543202345432', 50, 0.42), D({ buk: 'X.....x.X...x.xx', tom: '........x...xxxx' }, 0.8), H('tam', [[0, 0], [2, 0], [6, 0]], 0.5), H('bara', [[0, 0], [2, 0], [4, 0], [6, 0]], 0.5), H('bell', [[2, 0, 86], [3, 0, 90], [6, 0, 86], [6, 8, 90]], 0.4), R('zheng', [[1, 8], [5, 8]], 62, 86, 0.42)]) },
  form: ['A'],
};
const lose = {
  bpm: 56, beats: 4, div: 4, rest: 4, once: 1,
  s: { A: sec(6, 'Dm Bb Gm Dm Gm+C5 D5', [L('erhu', "a4_8 ~d5_6 c5_2|~bb4_8 a4_4 f4_4|g4_8 bb4_4 ~a4_4|~f4_12 ._4|g4_6 a4_2 f4_4 ~e4_4|~d4_16", 0.95), S('str', 50, 0.5, { fade: 1 }), B('str', 'R---------------', 38, 0.5), H('bukS', [[0, 0], [1, 0], [2, 0], [3, 0], [5, 0]], 0.7), H('jing', [[0, 0], [5, 0]], 0.42), P('zheng', '0.......3.......', 50, 0.4)]) },
  form: ['A'],
};

export const SONGS = { title, spring, river, night, korea, japan, steppe, orient, india, west, africa, tension, shadow, battle, charge, crisis, win, lose };
export const TURN = { tension: ['tension', 'shadow'], battle: ['battle', 'charge'] }; // 같은 분위기라도 번갈아 트는 곡

// 문화권마다 악기 자리와 평온할 때 도는 곡
const reg = (LEAD, LEAD2, PLUCK, RIFF, calm) => ({ LEAD, LEAD2, PLUCK, RIFF, calm });
const REG = {
  east: reg('dizi', 'erhu', 'zheng', 'pipa', ['spring', 'river', 'night']),
  korea: reg('dae', 'erhu', 'gaya', 'pipa', ['korea', 'spring', 'river', 'night']),
  japan: reg('dae', 'erhu', 'zheng', 'pipa', ['japan', 'river', 'night']),
  steppe: reg('dae', 'morin', 'pipa', 'pipa', ['steppe', 'night', 'river']),
  orient: reg('dae', 'viol', 'oud', 'oud', ['orient', 'river', 'night']),
  india: reg('dae', 'viol', 'sitar', 'sitar', ['india', 'river', 'night']),
  west: reg('rec', 'viol', 'lute', 'lute', ['west', 'river', 'night']),
  africa: reg('dae', 'viol', 'kora', 'kora', ['africa', 'river', 'night']),
};
const OF = { china: 'east', tk: 'east', korea: 'korea', japan: 'japan', steppe: 'steppe', tibet: 'steppe', magyar: 'steppe', jurchen: 'steppe', persia: 'orient', arab: 'orient', turk: 'orient', byzantine: 'orient', north_african: 'orient', india: 'india', southeast_asian: 'india', west_african: 'africa', east_african: 'africa', americas: 'steppe' };
export const regionOf = (pool = '') => OF[pool] || (/^tk/.test(pool) ? (/xianbei/.test(pool) ? 'steppe' : 'east') : pool ? 'west' : 'east'); // 나라의 인재 갈래(pools) 이름으로 고름. tk…는 삼국지
export const REGION = REG;

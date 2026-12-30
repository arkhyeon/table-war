// 효과음과 자연 소리: 이름 하나에 여러 재료를 겹쳐 냄
import { ask, got, ready, jobOf } from './store.js';

const h = (...l) => l; // [재료, 늦춤(초), 크기, 좌우, 빠르기] · 재료가 «@악기»면 [@악기, 늦춤, 크기, 음, 길이]
// v 크기 · p: 0 자잘함 1 보통 2 중요(장면 중에도 냄) 3 아주 중요 · gap 같은 소리 사이 최소 시간 · duck 배경음악을 잠깐 낮춤 [크기, 되돌아오는 시간] · w 울림
const FX = {
  // 화면
  tap: { v: 3.2, l: [h('tap', 0, 1)], gap: 0.03, w: 0.04 }, ok: { v: 1.35, l: [h('ok', 0, 1)], gap: 0.05, w: 0.14 }, back: { v: 3.0, l: [h('back', 0, 1)], gap: 0.05, w: 0.05 }, tick: { v: 2.0, l: [h('tick', 0, 1)], gap: 0.04, w: 0 }, no: { v: 1.1, l: [h('no', 0, 1, 0, 1.75)], gap: 0.15, w: 0.06 },
  open: { v: 0.47, l: [h('open', 0, 1)], gap: 0.1, w: 0.08 }, close: { v: 0.45, l: [h('close', 0, 1)], gap: 0.1, w: 0.06 }, page: { v: 0.5, l: [h('page', 0, 1)], gap: 0.08, w: 0.08 },
  select: { v: 2.4, l: [h('tap', 0, 0.9, 0, 1.18), h('tick', 0.03, 0.9)], gap: 0.05, w: 0.08 }, city: { v: 2.6, l: [h('wood', 0, 0.5, 0, 1.12), h('tap', 0, 0.8)], gap: 0.08, w: 0.16 },
  day: { l: [h('kung', 0, 0.55, 0, 1.12), h('tap', 0, 2.2, 0, 0.8)], gap: 0.06, w: 0.12 }, // 하루 넘기기: 가장 자주 누르므로 짧고 부드러운 북 한 번
  // 명령
  sortie: { v: 0.7, l: [h('conch', 0, 0.72), h('bukS', 0.02, 0.8), h('buk', 0.46, 0.55), h('steps', 0.5, 0.6)], p: 1, w: 0.3, duck: [0.6, 1.1] },
  march: { v: 1, l: [h('kung', 0, 0.62), h('steps', 0.05, 0.72)], p: 1, w: 0.14 }, walk: { v: 1.6, l: [h('steps', 0, 0.42)], gap: 1.6, w: 0.08 }, ride: { l: [h('gallop', 0, 0.75)], p: 1, w: 0.14 },
  charge: { v: 0.7, l: [h('draw', 0, 0.95), h('buk', 0.16, 0.55), h('hup', 0.2, 0.55)], p: 1, w: 0.2 },
  draft: { v: 0.8, l: [h('roll', 0, 0.6), h('hup', 0.95, 0.75)], p: 1, w: 0.2 },
  build: { l: [h('hammer', 0, 0.8), h('hammer', 0.3, 0.62), h('hammer', 0.62, 0.74)], p: 1, w: 0.18 },
  coin: { v: 0.7, l: [h('coin', 0, 1)], p: 1, w: 0.1 }, grain: { v: 0.7, l: [h('grain', 0, 1), h('tap', 0.62, 0.5, 0, 0.7)], p: 1, w: 0.08 },
  stamp: { v: 0.63, l: [h('page', 0, 0.7), h('stamp', 0.17, 0.9)], p: 1, w: 0.12 }, pact: { v: 0.63, l: [h('page', 0, 0.7), h('stamp', 0.17, 0.9), h('ok', 0.42, 0.8)], p: 1, w: 0.18 },
  join: { l: [h('ok', 0, 0.9), h('hup', 0.12, 0.45)], p: 1, w: 0.18 }, free: { v: 0.7, l: [h('page', 0, 0.8), h('back', 0.12, 0.8)], p: 1, w: 0.1 }, exec: { v: 0.7, l: [h('swing', 0, 0.9), h('bukS', 0.2, 1)], p: 1, w: 0.26 },
  dice: { v: 1.1, l: [h('wood', 0, 0.5, -0.2, 1.9), h('tap', 0.07, 1.5, 0.2, 1.5), h('wood', 0.14, 0.42, 0.1, 2.15), h('tap', 0.23, 1.2, -0.1, 1.75), h('wood', 0.33, 0.34, 0, 2.3), h('tap', 0.46, 1, 0.1, 1.9), h('tap', 0.6, 0.8, 0, 2.1)], p: 2, gap: 0.1, w: 0.12 },
  // 보물 상자: 덜컹임 · 터지듯 열림
  rattle: { v: 0.95, l: [h('wood', 0, 0.6, -0.1, 0.8), h('coin', 0.03, 0.35), h('wood', 0.12, 0.7, 0.1, 0.86), h('coin', 0.15, 0.4, 0, 1.1)], p: 2, gap: 0.1, w: 0.16 }, burst: { v: 0.85, l: [h('thud', 0, 0.8, 0, 1.1), h('shine', 0, 1), h('coin', 0.05, 0.9), h('shine', 0.16, 0.8, 0, 1.25), h('jing', 0, 0.35, 0, 1.5)], p: 3, w: 0.36, duck: [0.5, 1.2] }, dud: { v: 0.8, l: [h('page', 0, 0.7), h('wood', 0.05, 0.4, 0, 0.6)], p: 1, w: 0.1 },
  flip: { v: 0.9, l: [h('flip', 0, 1)], p: 1, gap: 0.05, w: 0.1 }, card: { v: 0.8, l: [h('flip', 0, 0.9), h('shine', 0.06, 0.8)], p: 2, w: 0.3 }, shine: { v: 0.7, l: [h('shine', 0, 0.9)], p: 1, w: 0.3 },
  // 모집: 카드팩이 떨어짐 · 빛깔이 바뀜(보라·빨강) · 찢어짐 · 80대 카드 · 90대 등장 장면(전조 → 들이닥침 → 이름) — 들이닥치는 소리는 등장 방식(game/herocut.js)마다 다름
  packIn: { v: 0.85, l: [h('thud', 0, 0.75, 0, 1.12), h('page', 0, 0.8), h('coin', 0.05, 0.35)], p: 2, gap: 0.2, w: 0.2 }, packShake: { v: 0.8, l: [h('page', 0, 0.55, -0.1, 1.2), h('wood', 0.02, 0.35, 0, 1.3), h('page', 0.11, 0.6, 0.1, 1.3)], p: 2, gap: 0.08, w: 0.14 },
  hint: { v: 0.75, l: [h('shine', 0, 0.95, 0, 1.12), h('jing', 0, 0.22, 0, 1.6)], p: 2, gap: 0.1, w: 0.34 }, hot: { v: 0.85, l: [h('shine', 0, 1, 0, 1.3), h('ggw', 0, 0.6), h('thud', 0, 0.9), h('jing', 0, 0.5, 0, 1.2)], p: 3, gap: 0.1, w: 0.38, duck: [0.4, 1.4] },
  tear: { v: 0.9, l: [h('page', 0, 1, 0, 0.78), h('swing', 0.02, 0.9), h('whoosh', 0, 0.6, 0, 1.25)], p: 3, gap: 0.2, w: 0.22 }, great: { v: 0.8, l: [h('flip', 0, 0.9), h('shine', 0.03, 1, 0, 1.1), h('buk', 0.02, 0.6), h('jing', 0.03, 0.3, 0, 1.5)], p: 2, gap: 0.08, w: 0.34 },
  omen: { v: 0.8, l: [h('tam', 0, 0.55, 0, 0.8), h('buk', 0, 0.9, 0, 0.72), h('whoosh', 0.1, 0.45, 0, 0.62), h('buk', 0.56, 0.5, 0, 0.72), h('buk', 0.94, 0.72, 0, 0.8)], p: 3, gap: 0.3, w: 0.4, duck: [0.22, 3] },
  hero: { v: 0.8, l: [h('buk', 0, 0.8), h('cheer', 0.16, 0.6), h('@horn', 0.06, 0.85, 62, 0.2), h('@horn', 0.28, 0.9, 69, 0.2), h('@horn', 0.5, 1, 74, 1.1), h('@horn', 0.5, 0.7, 66, 1.1)], p: 3, gap: 0.3, w: 0.36, duck: [0.3, 2] }, num: { v: 1.1, l: [h('tick', 0, 1), h('tap', 0, 0.7, 0, 1.3)], p: 2, gap: 0.03, w: 0.1 },
  inSlash: { v: 0.9, l: [h('swing', 0, 1), h('swing', 0.1, 0.9, 0.3, 1.1), h('crit', 0.2, 1), h('clash', 0.2, 0.8), h('thud', 0.2, 0.9)], p: 3, w: 0.32 }, inBolt: { v: 0.95, l: [h('thunder', 0, 1), h('crit', 0.23, 0.6, 0, 0.8), h('thud', 0.23, 1.2, 0, 0.8), h('thunder', 0.23, 0.8, 0, 1.25)], p: 3, w: 0.42 }, inBurn: { v: 0.9, l: [h('fire', 0, 1.1), h('whoosh', 0.1, 1, 0, 0.7), h('thud', 0.42, 1, 0, 0.85), h('fire', 0.42, 0.8, 0, 1.2)], p: 3, w: 0.3 },
  inGate: { v: 0.9, l: [h('wall', 0, 0.9, 0, 0.7), h('thud', 0, 1.1, 0, 0.7), h('jing', 0.43, 0.8), h('rubble', 0.43, 0.5), h('ggw', 0.43, 0.5)], p: 3, w: 0.42 }, inWave: { v: 0.9, l: [h('whoosh', 0, 1, -0.3, 0.55), h('whoosh', 0.16, 1, 0.3, 0.7), h('rubble', 0.3, 0.5, 0, 0.6), h('thud', 0.4, 0.9, 0, 0.8), h('shine', 0.44, 0.5)], p: 3, w: 0.36 }, inInk: { v: 0.85, l: [h('swing', 0, 0.8, 0, 0.6), h('page', 0.1, 0.7, 0, 0.7), h('tam', 0.55, 0.9), h('buk', 0.55, 0.9, 0, 0.8)], p: 3, w: 0.44 },
  inFall: { v: 0.95, l: [h('whoosh', 0, 1, 0, 0.75), h('thud', 0.29, 1.5, 0, 0.72), h('crunch', 0.29, 1, 0, 0.8), h('rubble', 0.32, 1), h('buk', 0.29, 1)], p: 3, w: 0.36 }, inCharge: { v: 0.9, l: [h('gallop', 0, 1), h('whoosh', 0.08, 0.9), h('thud', 0.26, 1.1, 0, 0.95), h('clash', 0.26, 0.9), h('hup', 0.3, 0.8)], p: 3, w: 0.28 }, inArrows: { v: 0.9, l: [h('arrow', 0, 1, -0.3), h('arrow', 0.12, 1, 0.3, 1.1), h('arrow', 0.24, 1, 0, 0.95), h('hit', 0.34, 0.8), h('hit', 0.44, 0.9, 0.2, 1.1), h('thud', 0.5, 1), h('crit', 0.5, 0.6)], p: 3, w: 0.3 },
  inCannon: { v: 0.95, l: [h('thunder', 0, 0.8, -0.4, 1.35), h('thud', 0, 1, -0.3, 0.8), h('thunder', 0.21, 0.8, 0.4, 1.25), h('thud', 0.21, 1, 0.3, 0.8), h('thunder', 0.43, 1, 0, 1), h('thud', 0.43, 1.5, 0, 0.66), h('crunch', 0.43, 0.9, 0, 0.7)], p: 3, w: 0.42 }, inStars: { v: 0.85, l: [h('shine', 0, 0.5, -0.3, 1.5), h('shine', 0.2, 0.6, 0.3, 1.35), h('shine', 0.4, 0.7, -0.1, 1.2), h('jing', 0.62, 0.9, 0, 1.3), h('shine', 0.62, 1), h('thud', 0.62, 0.6)], p: 3, w: 0.46 }, inBloom: { v: 0.85, l: [h('shine', 0, 0.8, 0, 0.9), h('whoosh', 0, 0.6, 0, 1.3), h('jgl', 0.2, 0.9), h('shine', 0.24, 1, 0, 1.2), h('jing', 0.24, 0.4, 0, 1.5)], p: 3, w: 0.46 },
  inFrost: { v: 0.9, l: [h('crunch', 0, 0.7, 0, 1.6), h('crunch', 0.18, 0.8, 0.2, 1.75), h('crunch', 0.38, 1, 0, 1.35), h('shing', 0.4, 0.9, 0, 1.2), h('shine', 0.4, 0.8, 0, 1.4), h('thud', 0.4, 0.7)], p: 3, w: 0.42 }, inSeal: { v: 0.95, l: [h('whoosh', 0, 0.7), h('stamp', 0.2, 1.4, 0, 0.8), h('thud', 0.22, 1.3, 0, 0.8), h('jing', 0.24, 0.6), h('buk', 0.22, 0.9)], p: 3, w: 0.36 }, inSun: { v: 0.85, l: [h('jing', 0, 0.8), h('@horn', 0, 0.6, 62, 0.8), h('@horn', 0.2, 0.7, 69, 0.8), h('shine', 0.6, 1, 0, 0.9), h('tam', 0.6, 0.6)], p: 3, w: 0.46 }, inMist: { v: 0.85, l: [h('whoosh', 0, 0.9, -0.3, 0.5), h('whoosh', 0.3, 0.9, 0.3, 0.6), h('jgl', 0.5, 0.6, 0, 0.8), h('tam', 0.56, 0.7, 0, 0.8), h('shing', 0.6, 0.5)], p: 3, w: 0.5 },
  // 날이 흐르는 동안
  gong: { v: 0.7, l: [h('jing', 0, 0.8), h('jing', 0.004, 0.45, 0, 1.52), h('page', 0.06, 0.55)], p: 2, w: 0.26, duck: [0.65, 0.9] },
  clash: { l: [h('clash', 0, 0.8), h('hit', 0.05, 0.5), h('clash', 0.13, 0.5)], w: 0.18 }, crowd: { l: [h('crowd', 0, 0.6), h('clash', 0.05, 0.5)], w: 0.24 },
  hit: { v: 1.4, l: [h('hit', 0, 0.85)], w: 0.14 }, heavy: { l: [h('hit', 0, 0.9), h('buk', 0.02, 0.5)], p: 1, w: 0.2 }, wall: { l: [h('wall', 0, 0.9)], w: 0.2 }, arrow: { v: 0.8, l: [h('arrow', 0, 0.9)], w: 0.14 }, fire: { v: 0.7, l: [h('fire', 0, 1)], p: 1, w: 0.2 }, swing: { l: [h('swing', 0, 0.9)], w: 0.1 },
  // 부딪히는 순간에 맞춰 냄(늦춤 0): 잔 부딪힘 · 센 부딪힘 · 성벽 들이받기 · 투석기 돌
  bump: { v: 0.95, l: [h('thud', 0, 0.66, 0, 1.22), h('clash', 0, 0.62), h('hit', 0, 0.55)], p: 1, gap: 0.05, w: 0.16 }, smash: { v: 0.95, l: [h('thud', 0, 1.1), h('crunch', 0, 0.95), h('clash', 0, 0.85), h('clash', 0.1, 0.4)], p: 2, gap: 0.08, w: 0.24, duck: [0.6, 0.5] },
  ram: { v: 0.9, l: [h('thud', 0, 0.9), h('wall', 0, 0.7), h('rubble', 0.05, 0.6)], p: 1, gap: 0.08, w: 0.2 }, stoneHit: { v: 0.95, l: [h('thud', 0, 1.1, 0, 0.84), h('wall', 0, 0.9, 0, 0.9), h('crunch', 0, 0.6, 0, 0.8), h('rubble', 0.05, 0.95)], p: 2, gap: 0.1, w: 0.26, duck: [0.65, 0.5] },
  windup: { v: 0.75, l: [h('whoosh', 0, 0.7, 0, 0.85), h('ggw', 0, 0.4)], p: 1, gap: 0.1, w: 0.2 },
  tactic: { v: 0.7, l: [h('swing', 0, 0.8), h('buk', 0.18, 0.7), h('ggw', 0.18, 0.35)], p: 1, w: 0.24 },
  capture: { v: 0.85, l: [h('buk', 0, 0.95), h('tam', 0, 0.6), h('cheer', 0.22, 0.85), h('@horn', 0.1, 0.85, 62, 0.22), h('@horn', 0.34, 0.9, 69, 0.22), h('@horn', 0.58, 1, 74, 1), h('@horn', 0.58, 0.7, 66, 1)], p: 3, w: 0.34, duck: [0.4, 1.9] },
  lose: { v: 0.85, l: [h('buk', 0, 0.95), h('wall', 0.04, 0.9), h('fire', 0.25, 0.7), h('@horn', 0.2, 0.9, 62, 0.42), h('@horn', 0.66, 0.9, 58, 0.42), h('@horn', 1.12, 1, 55, 1.2)], p: 3, w: 0.36, duck: [0.35, 2.2] },
  boss: { v: 0.85, l: [h('tam', 0, 0.8), h('buk', 0, 1), h('buk', 0.24, 0.8), h('cheer', 0.4, 0.95), h('@horn', 0.24, 0.9, 69, 0.2), h('@horn', 0.48, 0.95, 74, 0.2), h('@horn', 0.72, 1.05, 78, 1.2), h('@horn', 0.72, 0.8, 69, 1.2)], p: 3, w: 0.36, duck: [0.35, 2.2] },
  alarm: { l: [0, 0.13, 0.26, 0.39, 0.52].map((t, i) => h('ggw', t, i % 2 ? 0.55 : 0.8)), p: 2, gap: 3, w: 0.2, duck: [0.7, 0.8] },
  event: { v: 0.7, l: [h('open', 0, 0.9), h('jing', 0.05, 0.3, 0, 1.33)], p: 1, w: 0.24 }, news: { v: 0.5, l: [h('page', 0, 0.8), h('wood', 0.1, 0.4, 0, 1.3)], p: 0, w: 0.12 }, envoy: { v: 0.63, l: [h('page', 0, 0.8), h('jgl', 0.1, 0.9), h('jgl', 0.34, 0.7)], p: 1, w: 0.2 },
  // 장면
  duelOpen: { v: 0.8, l: [h('buk', 0, 1, 0, 0.72), h('tam', 0.01, 0.45), h('buk', 0.46, 0.55, 0, 0.72)], p: 3, w: 0.36, duck: [0.35, 1.5] }, // 막이 내림
  duel: { v: 0.85, l: [h('tam', 0, 0.5), h('draw', 0.12, 0.8), h('draw', 0.34, 0.6, 0.4), h('buk', 0, 0.7)], p: 3, w: 0.3, duck: [0.45, 1.4] },
  glint: { v: 0.75, l: [h('shing', 0, 1)], p: 3, gap: 0.2, w: 0.3 }, duelSwing: { v: 0.5, l: [h('whoosh', 0, 0.95), h('swing', 0.03, 0.45)], p: 3, gap: 0.06, w: 0.14 },
  duelHit: { v: 1.15, l: [h('clash', 0, 1), h('thud', 0, 0.8, 0, 1.1), h('hit', 0, 0.5), h('clash', 0.11, 0.35)], p: 3, gap: 0.06, w: 0.22 }, duelCrit: { v: 0.9, l: [h('crit', 0, 0.95), h('thud', 0, 1.15), h('crunch', 0, 1)], p: 3, gap: 0.1, w: 0.3, duck: [0.45, 0.9] },
  duelKo: { v: 0.95, l: [h('thud', 0, 1.35, 0, 0.8), h('crit', 0, 1, 0, 0.88), h('crunch', 0, 1.1, 0, 0.9), h('buk', 0, 0.9, 0, 0.82), h('tam', 0.02, 0.5), h('clash', 0.14, 0.4)], p: 3, gap: 0.2, w: 0.42, duck: [0.2, 1.8] },
  hoof: { v: 0.66, l: [h('hoof', 0, 1)], p: 3, gap: 0.12, w: 0.08 }, hoof2: { v: 0.66, l: [h('hoof', 0, 1, 0, 0.9)], p: 3, gap: 0.12, w: 0.08 }, skid: { v: 0.62, l: [h('skid', 0, 1)], p: 3, gap: 0.2, w: 0.1 },
  duelFall: { v: 0.95, l: [h('thud', 0, 1.1, 0, 0.9), h('crunch', 0, 0.8, 0, 0.85), h('rubble', 0.04, 0.55), h('thud', 0.19, 0.4, 0, 1.2)], p: 3, gap: 0.3, w: 0.24 }, stick: { v: 1.15, l: [h('hit', 0, 0.75, 0, 0.8), h('shing', 0.01, 0.45, 0, 0.8)], p: 3, gap: 0.3, w: 0.2 }, // 말에서 떨어짐 · 무기가 땅에 꽂힘
  duelWin: { v: 0.8, l: [h('buk', 0, 0.9), h('buk', 0.2, 0.8), h('cheer', 0.3, 0.85), h('@horn', 0.22, 0.85, 69, 0.2), h('@horn', 0.45, 0.95, 74, 0.9)], p: 3, w: 0.34, duck: [0.4, 1.6] },
  duelLose: { v: 0.8, l: [h('bukS', 0, 1), h('bukS', 0.42, 0.8), h('@horn', 0.08, 0.7, 57, 0.4), h('@horn', 0.5, 0.7, 53, 1)], p: 3, w: 0.36, duck: [0.45, 1.5] },
  cutin: { v: 0.8, l: [h('swing', 0, 1), h('swing', 0.14, 0.7, 0.4), h('buk', 0.36, 1), h('tam', 0.36, 0.5), h('ggw', 0.36, 0.45), h('hup', 0.4, 0.8)], p: 3, w: 0.32, duck: [0.35, 1.5] },
  crisis: { v: 0.85, l: [h('tam', 0, 1), h('buk', 0, 1), h('thunder', 0.1, 0.9), h('buk', 0.55, 0.9), h('buk', 1.1, 1), h('@horn', 0.1, 0.9, 50, 1.6), h('@horn', 0.1, 0.7, 51, 1.6)], p: 3, w: 0.4, duck: [0.3, 2.4] },
};
const UI = ['tap', 'ok', 'back', 'tick', 'no', 'open', 'close', 'page', 'day'], hits = (ks) => [...new Set(ks.flatMap((k) => FX[k].l.map((x) => (x[0][0] === '@' ? jobOf(x[0].slice(1), x[3]) : `h:${x[0]}`))))];
export const uiJobs = () => hits(UI);
export const gameJobs = () => hits(Object.keys(FX));
export const firstJobs = () => hits(['flip', 'card', 'city', 'select', 'event', 'envoy', 'march', 'sortie']); // 게임에 들어가자마자 나는 소리
export const FXS = Object.keys(FX);

export function makeSfx(rig) {
  const { ctx } = rig, last = {}; let recent = [], hold = 0;
  const strips = new Map(), wets = new Map(), pick = {};
  const lane = (pan) => { const k = Math.round(pan * 8); let n = strips.get(k); if (!n) { n = k ? rig.pan(k / 8, rig.sfx.dry) : rig.sfx.dry; strips.set(k, n); } return n; };
  const wet = (w) => { const k = Math.round(w * 20); let n = wets.get(k); if (!n) { n = ctx.createGain(); n.gain.value = k / 20; n.connect(rig.sfx.wet); wets.set(k, n); } return n; };
  const one = (job, t, g, pan, rate, w, len = 0) => {
    const r = got(job); if (!r?.list.length) return; let i = Math.floor(Math.random() * r.list.length); if (r.list.length > 1 && i === pick[job]) i = (i + 1) % r.list.length; pick[job] = i; const z = r.list[i]; if (!z.buf) return;
    const s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = z.buf; s.playbackRate.value = rate; s.connect(a); a.connect(lane(pan)); if (w > 0.02) a.connect(wet(w));
    a.gain.value = g; s.onended = () => { s.disconnect(); a.disconnect(); };
    if (len) { if (z.loop) { s.loop = true; s.loopStart = z.loop[0]; s.loopEnd = z.loop[1]; } a.gain.setValueAtTime(g, t + len); a.gain.setTargetAtTime(0, t + len, 0.09); s.start(t); s.stop(t + len + 0.6); } else s.start(t);
  };
  // o: g 크기 · pan 좌우 · rate 빠르기 · wait 늦춤(초)
  const play = (kind, o = {}) => {
    const f = FX[kind]; if (!f || ctx.state !== 'running' && !rig.offline) return false;
    const now = ctx.currentTime, p = f.p || 0, jobs = hits([kind]), miss = jobs.filter((j) => !ready(j)); if (miss.length) { ask(miss, 0); if (miss.length > jobs.length / 2) { const n = o.late || 0; if (p && n < 6) setTimeout(() => play(kind, { ...o, late: n + 1 }), 100); return false; } } // 재료가 아직이면 0.6초까지는 기다렸다가 냄
    const at = now + (o.wait || 0); if (at < hold && p < 2) return false;
    if (last[kind] !== undefined && Math.abs(at - last[kind]) < (f.gap ?? 0.25)) return false; // 늦춰 낼 소리는 날 때끼리 견줌
    if (!UI.includes(kind)) { recent = recent.filter((x) => now - x < 1); if (recent.length >= 5 && p < 2) return false; recent.push(now); }
    last[kind] = at; const t0 = at + 0.004, g = (o.g ?? 1) * (f.v ?? 1), pan = Math.max(-0.85, Math.min(0.85, o.pan || 0)), v = (UI.includes(kind) ? 0.02 : 0.035);
    if (f.duck) rig.music.duck(f.duck[0], t0, f.duck[1]);
    for (const x of f.l) {
      if (x[0][0] === '@') { const k = x[0].slice(1), job = jobOf(k, x[3]), z = got(job)?.list[0]; if (z) one(job, t0 + x[1], x[2] * g * 1.5, pan * 0.5, 2 ** ((x[3] - z.m) / 12), (f.w || 0) + 0.1, x[4]); }
      else one(`h:${x[0]}`, t0 + x[1], x[2] * g * (1 + (Math.random() * 2 - 1) * 0.06), Math.max(-1, Math.min(1, pan + (x[3] || 0))), (x[4] || 1) * (o.rate || 1) * (1 + (Math.random() * 2 - 1) * v), f.w || 0);
    }
    return true;
  };
  return { play, jobs: (kind) => hits([kind]) /* 시험용 */, hold(sec) { hold = Math.max(hold, ctx.currentTime + sec); } };
}

// ── 자연 소리: 지금 보는 땅과 날씨에 맞춰 서서히 바뀜 ──
const LOOPS = { rain: 0.72, wind: 0.8, sea: 0.85, night: 0.8, torch: 0.9 };
export function makeAmb(rig) {
  const { ctx } = rig, on = {}; let goal = {}, nextBird = 0, nextThunder = 0;
  const lane = {};
  return {
    set(g) { goal = g; for (const k in g) if (LOOPS[k] && g[k] > 0.02) ask([`l:${k}`], 4); if (g.birds) ask(['h:bird'], 4); },
    tick() {
      if (ctx.state !== 'running' && !rig.offline) return; const now = ctx.currentTime;
      for (const k in LOOPS) {
        const want = (goal[k] || 0) * LOOPS[k]; let c = on[k];
        if (!c && want > 0.02) { const z = got(`l:${k}`)?.list[0]; if (!z?.buf) continue; const g = ctx.createGain(); g.gain.value = 0; const l = [0, 1].map((side) => { const s = ctx.createBufferSource(); s.buffer = z.buf; s.loop = true; s.loopStart = 0; s.loopEnd = z.loop[1]; s.playbackRate.value = side ? 0.94 : 1; s.connect(rig.pan(side ? 0.6 : -0.6, g)); s.start(now, side ? z.loop[1] * 0.47 : 0); return s; }); g.connect(rig.amb.dry); c = on[k] = { g, l, v: 0 }; }
        if (c && Math.abs(c.v - want) > 0.01) { c.v = want; c.g.gain.cancelScheduledValues(now); c.g.gain.setTargetAtTime(want * 0.62, now, want > 0 ? 0.9 : 0.7); c.off = want ? 0 : now + 5; }
        if (c?.off && now > c.off) { c.l.forEach((s) => s.stop()); c.g.disconnect(); delete on[k]; }
      }
      const say = (job, g, p, w) => { const r = got(job); if (!r?.list.length) return; const z = r.list[Math.floor(Math.random() * r.list.length)], s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = z.buf; s.playbackRate.value = 0.9 + Math.random() * 0.25; a.gain.value = g; s.connect(a); const n = lane[Math.round(p * 4)] ||= rig.pan(Math.round(p * 4) / 4, rig.amb.dry); a.connect(n); const q = lane.w ||= (() => { const x = ctx.createGain(); x.gain.value = 0.5; x.connect(rig.amb.wet); return x; })(); if (w) a.connect(q); s.onended = () => { s.disconnect(); a.disconnect(); }; s.start(now + 0.02); };
      if (goal.birds && now > nextBird) { if (nextBird) say('h:bird', goal.birds * (0.35 + Math.random() * 0.65), Math.random() * 1.6 - 0.8, true); nextBird = now + (nextBird && Math.random() < 0.35 ? 0.9 + Math.random() : 5 + Math.random() * 11); }
      if (goal.storm && now > nextThunder) { ask(['h:thunder'], 5); if (nextThunder) say('h:thunder', goal.storm * (0.35 + Math.random() * 0.4), Math.random() - 0.5, true); nextThunder = now + 14 + Math.random() * 26; }
    },
    get state() { return { goal, on: Object.fromEntries(Object.entries(on).map(([k, c]) => [k, +c.v.toFixed(2)])) }; },
  };
}

// ───────── 육각 전장 모드: 계절·날씨, 고유 전법, 일기토, 역사 사건·무작위 사건 ─────────
import { makeRng } from './rng.js';
import { fmtTroops, fmtGold } from './format.js';
import { t14 } from './hex14traits.js';
import { rm } from './hex14mod.js';
import { T } from './rules.js';
import { log, gensOf, enemy, districtTiles, DAYS } from './hex14.js';
import { HURT, jail, wound } from './hex14fate.js';
import { makePact, powerOf } from './hex14gov.js';

// ── 계절·날씨: 턴(10일)마다 정함 ──
// 겨울(12~2월) 북쪽엔 눈 → 이동 느림, 장마(6~7월) 비 → 강 건너기 힘듦·불 약함, 바람 → 불 강함
export const WEATHER = { clear: ['☀️', '맑음'], rain: ['🌧️', '비'], snow: ['❄️', '눈'], wind: ['🌬️', '바람'] };
const WIND_NAME = ['동풍', '동남풍', '남서풍', '서풍', '서북풍', '북동풍'];
export const monthOf = (s) => Math.floor((s.turn - 1) / 3) % 12; // 0 = 1월
// 지역 날씨: 지도를 구역(가로 8 × 세로 5)으로 나눠 구역마다 위도·계절에 맞게 따로 굴림 — 온 세상이 같은 날씨가 아니게
export const WX_C = 8, WX_R = 5;
function climateRoll(rng, m0, lat) {
  const m = lat < 0 ? (m0 + 6) % 12 : m0; // 남반구는 계절이 반대
  const a = Math.abs(lat), r = rng();
  const winter = m === 11 || m <= 1, rainy = m === 5 || m === 6, shoulder = m === 2 || m === 10;
  if (a < 15) return r < (rainy ? 0.55 : 0.35) ? 'rain' : r < (rainy ? 0.62 : 0.45) ? 'wind' : 'clear'; // 열대: 눈 없음, 비 잦음
  if (a < 28) return rainy ? (r < 0.5 ? 'rain' : r < 0.6 ? 'wind' : 'clear') : r < 0.15 ? 'rain' : r < 0.3 ? 'wind' : 'clear'; // 아열대: 눈 없음
  if (a < 48) return winter ? (r < 0.45 ? 'snow' : r < 0.55 ? 'wind' : 'clear') : rainy ? (r < 0.55 ? 'rain' : r < 0.65 ? 'wind' : 'clear') : r < 0.15 ? 'wind' : r < 0.27 ? 'rain' : 'clear';
  return winter ? (r < 0.7 ? 'snow' : r < 0.8 ? 'wind' : 'clear') : shoulder ? (r < 0.35 ? 'snow' : r < 0.5 ? 'wind' : 'clear') : r < 0.2 ? 'rain' : r < 0.35 ? 'wind' : 'clear'; // 한대: 눈 길고 잦음
}
const latOfZone = (grid, zx, zy) => (grid?.latAt ? grid.latAt(((zx + 0.5) / WX_C) * grid.W, ((zy + 0.5) / WX_R) * grid.H) : 45 - zy * 8);
// 칸 → 구역 (구역 경계가 반듯한 네모가 되지 않게 살짝 물결치게)
export function zoneAt(grid, x, y) {
  const u = x / grid.W, v = y / grid.H;
  const jx = Math.sin(v * 13 + u * 5) * 0.28 + Math.sin(v * 37 + u * 23) * 0.12, jy = Math.sin(u * 17 + v * 3) * 0.28 + Math.sin(u * 41 + v * 29) * 0.12;
  const zx = Math.max(0, Math.min(WX_C - 1, Math.floor(u * WX_C + jx))), zy = Math.max(0, Math.min(WX_R - 1, Math.floor(v * WX_R + jy)));
  return zy * WX_C + zx;
}
export const zoneOf = (grid, tile) => zoneAt(grid, ...grid.center(tile));
// 그 칸 둘레에서 같은 날씨인 비율 (0~1) — 구역 경계를 부드럽게 칠하려고
// 칸마다 둘레 9곳이 어느 구역인지는 늘 같으니 지도마다 한 번만 셈
const sampleCache = new WeakMap();
const OFFS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
function samplesOf(grid) {
  let z = sampleCache.get(grid);
  if (z) return z;
  z = new Uint8Array(grid.N * 9);
  const rx = (grid.W / WX_C) * 0.32, ry = (grid.H / WX_R) * 0.32;
  // 구역 번호를 128×80 격자점에 미리 구해 두고 가장 가까운 점으로 찾음 (칸마다 삼각함수 36번 → 0번). 화면 칠하기에만 쓰여 조금 어긋나도 티 안 남
  const LX = 128, LY = 80, lat = new Uint8Array(LX * LY);
  for (let b = 0; b < LY; b++) for (let a2 = 0; a2 < LX; a2++) lat[b * LX + a2] = zoneAt(grid, ((a2 + 0.5) / LX) * grid.W, ((b + 0.5) / LY) * grid.H);
  const turnX = (x) => (grid.wrap ? ((x % grid.period) + grid.period) % grid.period : x); // 둥근 세계 지도는 이음매 너머까지 봄 (눈·비가 이음매에서 칼로 자른 듯 끊기지 않게)
  const look = (x, y) => lat[Math.max(0, Math.min(LY - 1, Math.floor((y / grid.H) * LY))) * LX + Math.max(0, Math.min(LX - 1, Math.floor((turnX(x) / grid.W) * LX)))];
  for (let i = 0; i < grid.N; i++) { const [x, y] = grid.center(i); for (let k = 0; k < 9; k++) z[i * 9 + k] = look(x + OFFS[k][0] * rx, y + OFFS[k][1] * ry); }
  sampleCache.set(grid, z);
  return z;
}
// 미리 데워 두기: 칸마다 날씨 표본 구역을 로딩 중에 만들어 둠
export const warmWeather = (grid) => { samplesOf(grid); };
export function weatherShare(s, grid, tile, kind) {
  if (!s.wx) return s.weather?.kind === kind ? 1 : 0;
  const z = samplesOf(grid), o = tile * 9;
  let n = 0;
  for (let k = 0; k < 9; k++) if (s.wx[z[o + k]] === kind) n++;
  return n / 9;
}
const zonesOf = (s, grid, turn) => { const z = [], m = Math.floor((turn - 1) / 3) % 12; for (let zy = 0; zy < WX_R; zy++) for (let zx = 0; zx < WX_C; zx++) z.push(climateRoll(makeRng(`wx:${s.seed}:${turn}:${zx}:${zy}`), (m + 12) % 12, latOfZone(grid, zx, zy))); return z; };
export function rollWeather(s, grid) {
  const m = monthOf(s), z = zonesOf(s, grid, s.turn);
  if (s.coldTill >= s.turn) for (let k = 0; k < z.length; k++) if (z[k] !== 'snow' && Math.abs(latOfZone(grid, k % WX_C, (k / WX_C) | 0)) > 18) z[k] = 'snow'; // 대한파: 온 땅에 눈
  s.wx = z; stepGround(s, grid, z);
  // 위쪽 표시줄 날씨 = 내 도읍(관전이면 지도 가운데) 날씨
  const cap = s.castles?.find((c) => c.owner === s.playerId && c.capital) || s.castles?.find((c) => c.owner === s.playerId);
  const kind = grid && cap ? z[zoneOf(grid, cap.tile)] : z[Math.floor(WX_R / 2) * WX_C + Math.floor(WX_C / 2)];
  const rng = makeRng(`wx:${s.seed}:${s.turn}`);
  s.weather = { kind, wind: Math.floor(rng() * 6), winter: m === 11 || m <= 1 };
}
// ── 땅의 상태: 구역마다 쌓인 눈(sn)과 젖음(wt) 0~100. sn0·wt0은 이번 턴이 시작될 때 값 — 열흘에 걸쳐 바뀜 ──
// 눈은 오면 쌓이고 날이 풀리면 녹아 땅을 적심. 비는 땅을 적시고 개면 마름
const thaw = (m0, lat) => { const m = lat < 0 ? (m0 + 6) % 12 : m0, a = Math.abs(lat); return m === 11 || m <= 1 ? (a >= 48 ? 4 : 10) : m === 2 || m === 10 ? (a >= 48 ? 22 : 45) : 100; };
function groundStep(sn, wt, kind, m, lat) {
  const melt = kind === 'snow' ? 0 : Math.min(sn, thaw(m, lat) + (kind === 'rain' ? 35 : 0)), s2 = Math.min(100, sn - melt + (kind === 'snow' ? 55 : 0));
  return [s2, Math.min(100, Math.round((kind === 'rain' ? Math.min(100, wt + 75) : wt * (kind === 'wind' ? 0.15 : 0.35)) + melt * 0.6))];
}
function stepGround(s, grid, z) {
  let g = s.gnd; const n = WX_C * WX_R, lat = (k) => latOfZone(grid, k % WX_C, (k / WX_C) | 0);
  if (!g || g.t < s.turn - 1) { // 처음이거나 옛 저장: 지난 아홉 턴의 날씨를 되짚어 셈 (날씨는 씨앗과 턴에서 정해지므로 똑같이 나옴)
    g = { t: s.turn - 1, sn: Array(n).fill(0), wt: Array(n).fill(0) };
    for (let t = s.turn - 9; t < s.turn; t++) { const m = (((Math.floor((t - 1) / 3) % 12) + 12) % 12), w = zonesOf(s, grid, t); for (let k = 0; k < n; k++) [g.sn[k], g.wt[k]] = groundStep(g.sn[k], g.wt[k], w[k], m, lat(k)); }
  }
  const m = monthOf(s), sn = [], wt = []; for (let k = 0; k < n; k++) [sn[k], wt[k]] = groundStep(g.sn[k], g.wt[k], z[k], m, lat(k));
  s.gnd = { t: s.turn, sn0: g.sn, wt0: g.wt, sn, wt };
}
// 지도 위 한 점이 걸친 네 구역과 비중 (경계가 스르르 이어지게), 눈이 쌓일 만큼 추운 위도인지(0~1)
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function zoneMix(grid, x, y) {
  const u = x / (grid.wrap ? grid.period : grid.W), v = y / grid.H, jx = Math.sin(v * 13 + u * 5) * 0.28 + Math.sin(v * 37 + u * 23) * 0.12, jy = Math.sin(u * 17 + v * 3) * 0.28 + Math.sin(u * 41 + v * 29) * 0.12;
  const a = u * WX_C + jx - 0.5, b = Math.max(0, Math.min(WX_R - 1, v * WX_R + jy - 0.5)), i = Math.floor(a), j = Math.min(WX_R - 2, Math.floor(b)), f = smooth(0.15, 0.85, a - i), g = smooth(0.15, 0.85, b - j);
  const X = (k) => (grid.wrap ? ((k % WX_C) + WX_C) % WX_C : Math.max(0, Math.min(WX_C - 1, k))), lat = grid.latAt ? grid.latAt(x, y) : 49 - v * 40;
  return { z: [j * WX_C + X(i), j * WX_C + X(i + 1), (j + 1) * WX_C + X(i), (j + 1) * WX_C + X(i + 1)], w: [(1 - f) * (1 - g), f * (1 - g), (1 - f) * g, f * g], cold: smooth(22, 31, Math.abs(lat)), lat };
}
export const groundDay = (s) => Math.max(0, Math.min(1, (s.day || 0) / 10)); // 이번 턴 안에서 얼마나 지났나
// 그 칸에 쌓인 눈·젖음 (0~1): 화면에 하얗게·짙게 보이는 만큼
const mixCache = new WeakMap(); // 지도마다 칸 → 걸친 구역과 비중 (한 번 본 칸은 다시 셈하지 않음)
export const ensureGround = (s, grid) => { if (!s.gnd && s.wx && grid) stepGround(s, grid, s.wx); return s.gnd; }; // 옛 저장: 턴 가운데서 열어도 바로 땅 상태가 있게 (씨앗과 턴에서 정해지는 값이라 언제 셈해도 같음)
export function groundAt(s, grid, tile) {
  const G = s.gnd || ensureGround(s, grid); if (!G || !grid || !(tile >= 0)) return { snow: 0, wet: 0 };
  let C = mixCache.get(grid); if (!C) mixCache.set(grid, (C = new Map())); let q = C.get(tile); if (!q) C.set(tile, (q = zoneMix(grid, ...grid.center(tile))));
  const d = groundDay(s); let sn = 0, wt = 0;
  for (let k = 0; k < 4; k++) { const z = q.z[k], w = q.w[k]; sn += (G.sn0[z] + (G.sn[z] - G.sn0[z]) * d) * w; wt += (G.wt0[z] + (G.wt[z] - G.wt0[z]) * d) * w; }
  return { snow: (sn * q.cold) / 100, wet: wt / 100 };
}
export const FROZEN = 0.6; // 눈이 이만큼 쌓이면 강이 얼어 그냥 걸어서 건넘
// 그 칸의 날씨
export const weatherAt = (s, grid, tile) => (s.wx && grid && tile !== undefined && tile >= 0 ? s.wx[zoneOf(grid, tile)] : s.weather?.kind) || 'clear';
export const weatherText = (s) => { const w = s.weather || { kind: 'clear' }; return `${WEATHER[w.kind][0]} ${WEATHER[w.kind][1]}${w.kind === 'wind' ? `(${WIND_NAME[w.wind]})` : ''}`; };
// 땅 상태를 말로: [짧은 말, 이동에 미치는 까닭]
export function groundWords(s, grid, tile) {
  const g = groundAt(s, grid, tile), r = grid.river[tile], o = [];
  if (r) o.push(g.snow >= FROZEN ? '얼어붙은 강 (이동 제한 없음)' : g.wet >= 0.5 ? '불어난 강 (이동력 추가 소모)' : '강');
  if (g.snow >= 0.6) o.push('깊은 눈'); else if (g.snow >= 0.25) o.push('쌓인 눈'); else if (g.snow >= 0.06) o.push('살짝 덮인 눈');
  if (g.wet >= 0.5) o.push('질척한 땅'); else if (g.wet >= 0.2) o.push('젖은 땅');
  return o;
}
// 불(화계·화공) 배율
export const fireMult = (s, grid, tile) => { const k = grid ? weatherAt(s, grid, tile) : s.weather?.kind, g = grid ? groundAt(s, grid, tile) : { snow: 0, wet: 0 }; return ({ wind: 1.6, rain: 0.5, snow: 0.7 })[k] * (k !== 'rain' && g.wet > 0.5 ? 0.8 : 1) || (g.wet > 0.5 || g.snow > 0.5 ? 0.75 : 1); };

// ── 고유 전법: 이름난 장수만 쓰는 전법 ──
// kind: 무력 — atk(큰 피해) · shout(주변 적 사기↓·발 묶음) / 통솔 — guard(사흘 동안 받는 피해 −40%) / 지력 — fire(불, 옆 적까지·날씨 영향) · scare(적 사기 크게↓)
export const UNIQUE = {
  관우: ['청룡언월', 'atk', 3.0, 15], 장비: ['장판교 일갈', 'shout', 1.6, 22], 조운: ['단기돌파', 'atk', 2.6, 12], 마초: ['금마돌격', 'atk', 2.7, 12],
  황충: ['백보천양', 'atk', 2.5, 8], 여포: ['무쌍', 'atk', 3.2, 18], 장료: ['위진합비', 'atk', 2.6, 18], 허저: ['나의투구', 'atk', 2.4, 10],
  전위: ['쌍철극', 'atk', 2.5, 10], 손책: ['소패왕', 'atk', 2.5, 12], 감녕: ['백기야습', 'atk', 2.3, 16], 태사자: ['신궁', 'atk', 2.3, 8],
  하후돈: ['발시담목', 'atk', 2.4, 14], 하후연: ['신속', 'atk', 2.2, 8], 위연: ['자오곡', 'atk', 2.3, 10], 서황: ['장구직입', 'atk', 2.3, 10],
  제갈량: ['팔진', 'guard', 1.6, 10], 사마의: ['신산', 'scare', 1.8, 28], 주유: ['적벽화공', 'fire', 2.6, 8], 육손: ['이릉화공', 'fire', 2.4, 8],
  방통: ['연환계', 'fire', 2.3, 8], 곽가: ['유책', 'scare', 1.6, 24], 순욱: ['왕좌지재', 'guard', 1.4, 8], 가후: ['이간', 'scare', 1.5, 26],
  조조: ['난세의 간웅', 'scare', 2.0, 24], 손권: ['강동의 주인', 'guard', 1.5, 8], 유비: ['인덕', 'guard', 1.4, 6], 원소: ['사세삼공', 'atk', 1.8, 8],
  여몽: ['백의도강', 'atk', 2.2, 12], 노숙: ['연합', 'guard', 1.3, 6], 등애: ['음평 기습', 'atk', 2.4, 15], 강유: ['일신시담', 'atk', 2.4, 12],
  // 세계 시나리오의 이름난 장수
  한니발: ['칸나에 포위', 'atk', 3.0, 25], 스키피오: ['자마의 계략', 'atk', 2.4, 15], 나폴레옹: ['아우스터리츠', 'atk', 2.8, 22], 넬슨: ['트라팔가르', 'atk', 2.6, 15],
  웰링턴: ['역사면 방어', 'guard', 1.6, 8], 쿠투조프: ['초토화', 'scare', 1.6, 26], 칭기즈칸: ['기마 포위', 'atk', 2.8, 20], 수부타이: ['우회 기동', 'atk', 2.6, 18],
  '오다 노부나가': ['삼단 철포', 'atk', 2.6, 15], '다케다 신겐': ['풍림화산', 'atk', 2.5, 15], '우에스기 겐신': ['차륜진', 'atk', 2.6, 15], 이순신: ['학익진', 'atk', 3.0, 25],
  을지문덕: ['살수 수공', 'atk', 2.8, 20], 연개소문: ['비도술', 'atk', 2.3, 12], 이세민: ['현무문', 'atk', 2.4, 12], 이정: ['육화진', 'guard', 1.5, 8],
  살라딘: ['하틴의 갈증', 'scare', 1.8, 26], 리처드: ['사자심왕', 'atk', 2.6, 15], 잔다르크: ['오를레앙의 깃발', 'scare', 1.6, 24], 티무르: ['절름발이 정복자', 'atk', 2.6, 18],
};
export const uniqueOf = (g) => UNIQUE[g.name] || null;

// ── 능력마다 맡은 일 ── 무력 = 세게 들이침(돌격·일제사격) · 통솔 = 덜 맞고 버팀(방원진·독려) · 지력 = 계략(화계·수공·낙석·기습, 성에서는 땅굴·화공)
// 전법은 능력마다 따로 나오고 따로 쉼(사흘). 능력이 70은 되어야 나오고, 높을수록 잦음 (70 → 하루 10%, 100 → 40%)
const BASIC = { war: ['돌격', 'atk', 2, 6], lead: ['방원진', 'guard', 1, 3], intel: ['화계', 'fire', 1.6, 4] };
// 기록에 적을 그림
export const TAC_ICON = { atk: '⚔️', shout: '⚔️', guard: '🛡️', cheer: '🛡️', fire: '🔥', water: '🌊', rock: '⛰️', snow: '❄️', scare: '🧠', dig: '🕳️' };
export const slotOf = (kind) => (kind === 'atk' || kind === 'shout' ? 'war' : kind === 'guard' || kind === 'cheer' ? 'lead' : 'intel');
export const tacRate = (v) => (v < 70 ? 0 : Math.min(0.4, (v - 60) / 100));
export const ace = (gs, k) => gs.reduce((m, g) => (g[k] > (m?.[k] ?? 0) ? g : m), null); // 그 능력이 가장 높은 장수
// 계략의 피해 = √(내 병사 × 적 병사) × PLOT × 전법 배율 × 지력 비. 내 병사 수가 아니라 두 군대의 크기로 정해져, 병사가 적어도 큰 군대에 통함 (서로 1만이면 화계 한 번 ≈ 하루 싸움만큼)
export const PLOT = 0.018;
export const GUARD = 0.4, DIG = 0.08; // 방원진을 친 동안 덜 맞는 몫 · 땅굴 한 번에 무너지는 성벽 (서로 지력이 같을 때)
export const plotPow = (a, d) => Math.max(0.5, Math.min(2, a / d)); // 지력 비 (40 + 지력, 책략 특성 포함)
export const plotDmg = (n, m, mult, pow) => Math.sqrt(Math.max(0, n) * Math.max(0, m)) * PLOT * mult * pow;
// 간파: 받는 쪽의 지력 75 이상 장수가 돌격과 계략을 꿰뚫음 (우리 부대에 지력 높은 장수가 있으면 덜 들킴). 진을 치거나 북돋우는 통솔의 전법은 막지 못함
export const seeRate = (sage, mine) => (sage >= 75 ? Math.max(0, Math.min(0.5, (sage - mine) / 100 + 0.1)) : 0);
// 같은 장수라도 형세에 맞는 전법을 고름: 평지의 돌격과 험한 땅의 일제사격, 사기가 꺾였을 때의 독려, 비 온 강가의 수공, 눈밭의 야습, 산의 낙석
function basicOf(s, u, g, k, grid, tgt) {
  if (!grid || !tgt) return BASIC[k];
  const tr = grid.terrain[tgt.tile], flat = tr === T.PLAINS || tr === T.DESERT || tr === T.TUNDRA;
  if (k === 'war') return !flat ? ['일제사격', 'atk', 1.9, 5] : t14([g], '기마') ? ['기마돌격', 'atk', 2.2, 8] : BASIC.war;
  if (k === 'lead') return u.morale < 45 ? ['독려', 'cheer', 1, 0] : BASIC.lead;
  if (rm(s, u.nation, 'fire')) return BASIC.intel;
  const e = groundAt(s, grid, tgt.tile), hill = tr === T.HILLS || tr === T.MOUNTAIN, river = grid.river[tgt.tile] || grid.nb[tgt.tile].some((j) => grid.river[j]);
  if (e.snow >= 0.55) return ['설야 기습', 'snow', 1.8, 5];
  if (river && e.wet >= 0.3) return ['수공', 'water', 2.1, 4];
  if (hill && fireMult(s, grid, tgt.tile) < 1.1) return ['낙석', 'rock', 1.9, 3];
  return BASIC.intel;
}
// 오늘 부대 u가 쓸 전법 하나: 고유 전법이 있으면 먼저(25%), 없으면 무력·통솔·지력마다 가장 높은 장수가 한 번씩 (둘 넘게 나오면 능력이 높은 쪽)
export function tacticOf(s, u, rng, grid, tgt) {
  let best = null; const gs = gensOf(s, u.gens), rest = u.cds || {}, more = 1 + rm(s, u.nation, 'tac'), hot = rm(s, u.nation, 'fire') ? 1.5 : 1;
  for (const g of gs) { const un = uniqueOf(g), k = un && slotOf(un[1]); if (un && !(rest[k] > 0) && rng() < 0.25) return { g, k, name: un[0], kind: un[1], mult: un[2], morale: un[3], unique: true }; }
  for (const k of ['war', 'lead', 'intel']) {
    if (rest[k] > 0) continue; const g = ace(gs, k), v = g?.[k] || 0;
    if (rng() < tacRate(v) * more * (k === 'intel' ? hot : 1) && (!best || v > best.v)) { const [name, kind, mult, morale] = basicOf(s, u, g, k, grid, tgt); best = { g, k, v, name, kind, mult, morale }; }
  }
  return best;
}
// 하루 평균으로 친 전법 (승산을 어림할 때): strike = 치는 힘의 배율 · hold = 맞는 피해의 배율 · plot = 계략 피해(√(병사×병사)에 곱함) · scare = 하루에 꺾는 사기
export function tacMean(s, grid, x, y, a, d) {
  const gs = gensOf(s, x.gens), o = { strike: 1, hold: 1, plot: 0, scare: 0 }; if (!gs.length) return o;
  const veil = rm(s, x.nation, 'veil'), more = 1 + rm(s, x.nation, 'tac'), hot = rm(s, x.nation, 'fire'), see = veil ? 0 : seeRate(ace(gensOf(s, y.gens), 'intel')?.intel || 0, ace(gs, 'intel').intel), f0 = fireMult(s, grid, y.tile), pow = plotPow(a.wit, d.wit);
  for (const k of ['war', 'lead', 'intel']) {
    const g = ace(gs, k), un = gs.map(uniqueOf).find((z) => z && slotOf(z[1]) === k), q = un ? 0.25 : 0, p = Math.min(1, tacRate(g[k]) * more * (k === 'intel' && hot ? 1.5 : 1)), all = q + (1 - q) * p; if (!all) continue;
    const r = (k === 'lead' ? 1 : 1 - see) / (2 + q / all + 1 / all);
    for (const [w, t, own] of [[q / all, un, 1], [1 - q / all, basicOf(s, x, g, k, grid, y)]]) {
      if (!w) continue; const n = r * w; o.scare += n * t[3] * (veil ? 2 : 1) * (k === 'intel' ? pow : 1);
      if (k === 'war') o.strike += n * (t[2] - 1); else if (t[1] === 'guard') o.hold -= n * GUARD * (own ? 3 : 2);
      else if (k === 'intel') o.plot += n * PLOT * t[2] * (t[1] === 'scare' ? 0.5 : 1) * pow * (t[1] === 'fire' ? (hot ? Math.max(1, f0) * (1 + hot) : f0) * (1 + t14([g], '화공') / 2) : 1);
    }
  }
  return o;
}
// ── 함께 나갈 장수 고르기 ── 무력(공격)·통솔(방어)·지력(계략)이 서로 채워질수록 셈
// might: 세 능력이 모두 70인 장수 하나를 1로 친 부대의 힘 (같은 힘을 내는 병사 수로 재어 맞춤: 하나만 100이면 1.2, 셋이 나눠 맡으면 2.1)
const often = (v) => { const p = tacRate(v); return p ? 1 / (2 + 1 / p) : 0; };
export function might(gs) {
  if (!gs.length) return 0; const v = (k) => gs.reduce((a, g) => Math.max(a, g[k] || 0), 0), w = v('war'), l = v('lead'), i = v('intel'), aid = 1 + 0.08 * Math.min(2, gs.length - 1) + (gs.length > 1 ? t14(gs, '보좌') : 0);
  const atk = (((40 + w) / 110) * (aid + t14(gs, '명장') + t14(gs, '맹장')) * (1 + often(w))) / (1 - t14(gs, '위압')), def = (((40 + l) / 110) * aid * (1 + t14(gs, '매복'))) / (1 - 2 * GUARD * often(l));
  return Math.sqrt((atk * def) / 1.16) * (1 + (1.34 * often(i) * (40 + i) * (1 + t14(gs, '책략'))) / 110) * Math.pow((40 + i) / 110, 0.1) / 1.11;
}
// 가장 센 장수부터, 그다음은 더했을 때 부대가 가장 세지는 장수 순으로 (have: 이미 고른 장수)
export function lineUp(list, have = []) {
  const L = list.slice(), out = []; while (L.length && have.length + out.length < 3) { let b = 0, bv = -1; L.forEach((g, i) => { const v = might([...have, ...out, g]); if (v > bv) { bv = v; b = i; } }); out.push(L.splice(b, 1)[0]); }
  return [...out, ...L.map((g) => [might([g]), g]).sort((a, b) => b[0] - a[0]).map((x) => x[1])];
}
// 성을 칠 때의 계략: 성벽이 있으면 땅굴(비 온 강가면 물길을 돌리는 수공), 무너졌으면 화공 (불 고유 전법이 있으면 그것)
export function siegePlot(s, u, rng, grid, c) {
  if (u.cds?.intel > 0) return null; const gs = gensOf(s, u.gens), g = ace(gs, 'intel'), hot = rm(s, u.nation, 'fire') ? 1.5 : 1;
  if (!g || rng() >= tacRate(g.intel) * (1 + rm(s, u.nation, 'tac')) * (c.dur > 0 ? 1 : hot)) return null;
  if (c.dur > 0) return { g, ...(wetRiver(s, grid, c.tile) ? { name: '수공', kind: 'water', wall: 1.4 } : { name: '땅굴', kind: 'dig', wall: 1 }) };
  const un = gs.map(uniqueOf).find((x) => x?.[1] === 'fire'); return { g, name: un?.[0] || '화공', kind: 'fire', mult: un?.[2] || 1.6, unique: !!un };
}
const wetRiver = (s, grid, t) => groundAt(s, grid, t).wet >= 0.3 && (grid.river[t] || grid.nb[t].some((j) => grid.river[j]));

// ── 일기토: 무력 75 이상 대장끼리 붙으면 가끔. 내 장수가 걸리면 싸울지 먼저 물음 (승낙 · 거절) ──
export const REFUSE = { own: 40, foe: 25, flee: 0.12 }; // 내빼면: 우리 사기 − · 적 사기 + · 달아나는 병사. 지는 것(−30 · +20 · 8%)보다 더 아픔 (장수는 무사함)
// 내빼는 대신 꾀로 빠져나올 확률: 우리 부대에서 지력이 가장 높은 이의 (지력 − 55) × 2% (70이면 30%, 90이면 70%). 적에게 눈 밝은 이가 있으면 간파당하는 만큼 깎임
export function duelSlip(s, q = duelCase(s)) {
  const g = ace(gensOf(s, q.mu.gens), 'intel'), sage = ace(gensOf(s, q.fu.gens), 'intel'), see = sage ? seeRate(sage.intel, g.intel) : 0;
  return { g, sage: see > 0 ? sage : null, p: Math.max(0, Math.min(0.9, (g.intel - 55) / 50)) * (1 - see) };
}
export const duelPow = (s, g, nid) => g.war + t14([g], '맹장') * 60 + t14([g], '무쌍') + rm(s, nid, 'duel'); // 무력 + 특성(맹장·무쌍) + 카드 「패왕」
// 다섯 합까지: 무력 + 운으로 체력을 깎음. 차이 10이면 아래쪽이 여덟 번에 한 번, 20이면 스무 번에 한 번쯤 이김
function duelRounds(pa, pb, rng) {
  let ha = 100, hb = 100; const rounds = [];
  for (let r = 0; r < 5 && ha > 0 && hb > 0; r++) {
    const da = Math.round(Math.max(4, (pa - pb) * 0.16 + 14 + rng() * 28)), db = Math.round(Math.max(4, (pb - pa) * 0.16 + 14 + rng() * 28));
    hb = Math.max(0, hb - da); ha = Math.max(0, ha - db); rounds.push([ha, hb]);
  }
  return rounds;
}
export function maybeDuel(s, u, t, rng) {
  if (u.scout || t.scout || u.siteBack || t.siteBack) return null; // 살피러 다니는 몇 안 되는 무리와는 겨루지 않음
  if (s.duelDone?.[`${u.id}-${t.id}`] || s.duelDone?.[`${t.id}-${u.id}`]) return null;
  const top = (x) => gensOf(s, x.gens).sort((p, q) => q.war - p.war)[0], a = top(u), b = top(t);
  if (!a || !b || a.war < 75 || b.war < 75 || rng() > (rm(s, u.nation, 'duel') || rm(s, t.nation, 'duel') ? 0.18 : 0.06)) return null;
  const ask = !s.spectator && !s.tutGame && (u.nation === s.playerId || t.nation === s.playerId); if (ask && (s.duelAsk || s.day >= DAYS)) return null; // 한 번에 하나씩, 턴의 마지막 날에는 묻지 않음 (다음 턴에 다시 만남)
  (s.duelDone ||= {})[`${u.id}-${t.id}`] = 1;
  if (ask) { s.duelAsk = { u: u.id, t: t.id, a: a.id, b: b.id, tile: t.tile }; return null; }
  return duel(s, u, t, a, b, rng);
}
function duel(s, u, t, a, b, rng) {
  const rounds = duelRounds(duelPow(s, a, u.nation), duelPow(s, b, t.nation), rng), [ha, hb] = rounds[rounds.length - 1], base = { a: a.name, b: b.name, aw: a.war, bw: b.war, an: u.nation, bn: t.nation, rounds, tile: t.tile };
  s.duels ||= [];
  // 둘 다 쓰러지면 무승부: 둘 다 물러나고 양쪽 사기만 조금 꺾임
  if (ha <= 0 && hb <= 0) {
    u.morale -= 10; t.morale -= 10;
    const d = { ...base, winner: null, fate: ' 양쪽 모두 낙마 — 무승부!' }; s.duels.push(d);
    log(s, `⚔️ 일기토! ${a.name} 대 ${b.name} — 무승부.`, 'battle', [u.nation, t.nation]);
    return d;
  }
  const winA = ha === hb ? duelPow(s, a, u.nation) >= duelPow(s, b, t.nation) : ha > hb, [W, Lo, wu, lu] = winA ? [a, b, u, t] : [b, a, t, u];
  // 이긴 쪽: 사기 크게 오르고 진 쪽 병사가 겁먹고 흩어짐, 이긴 장수는 무력이 자라기도 함
  lu.morale -= 30; wu.morale = Math.min(100, wu.morale + 20);
  const flee = Math.round(lu.troops * (rm(s, wu.nation, 'duel') ? 0.25 : 0.08)); lu.troops -= flee;
  let fate = ` ${Lo.name}의 병사 ${flee.toLocaleString()}명 이탈.`;
  if (!W.band && W.war < 100 && rng() < 0.3) { W.war += 1; fate += ` ${W.name} 무력 +1!`; }
  // 진 장수: 크게 지면 넷에 한 번 사로잡히고 넷에 한 번 크게 다침, 아슬아슬하게 져도 가끔 다침 (「무쌍」과 고비의 적장은 말고). 도적 두목은 목이 베임
  const big = Math.abs(ha - hb) > 45, x = rng(), off = () => { lu.gens = lu.gens.filter((id) => id !== Lo.id); Lo.unit = null; if (!lu.gens.length) lu.morale = 0; };
  if (s.nations[Lo.nation]?.outlaw) { if (big && x < 0.25) { off(); Lo.status = 'gone'; fate += ` ${Lo.name}이(가) 참수되었습니다!`; } }
  else if (!t14([Lo], '무쌍') && !Lo.boss) {
    if (big && x < 0.25 && !s.nations[W.nation]?.outlaw) { off(); jail(s, Lo, W.nation, { tile: wu.tile }); fate += ` ${Lo.name}이(가) 포로가 되었습니다!`; }
    else if (x > 1 - (big ? HURT.duelBig : HURT.duel)) { off(); wound(s, Lo, `일기토에서 ${W.name}에게 중상을 입어`); fate += ` ${Lo.name}이(가) 중상을 입었습니다!`; }
  }
  const d = { ...base, winner: W.name, fate }; s.duels.push(d);
  log(s, `⚔️ 일기토! ${a.name} 대 ${b.name} — ${W.name}의 승리.${fate}`, 'battle', [u.nation, t.nation]);
  return d;
}
// 묻는 중인 일기토: 두 부대와 장수 (그새 사라졌으면 null). me·foe는 내 쪽·적 쪽
export function duelCase(s) {
  const q = s.duelAsk, u = q && s.units.find((x) => x.id === q.u && !x.dead), t = q && s.units.find((x) => x.id === q.t && !x.dead), a = q && s.generals[q.a], b = q && s.generals[q.b];
  if (!u || !t || u.routed || t.routed || a?.unit !== u.id || b?.unit !== t.id) return null;
  const mine = u.nation === s.playerId; return { u, t, a, b, me: mine ? a : b, foe: mine ? b : a, mu: mine ? u : t, fu: mine ? t : u };
}
// 이길·비길·질 확률(%)과, 져서 장수를 잃을(사로잡히거나 크게 다칠) 확률(%)
export function duelOdds(s) {
  const q = duelCase(s); if (!q) return null; const pa = duelPow(s, q.me, q.mu.nation), pb = duelPow(s, q.foe, q.fu.nation), rng = makeRng(`odds:${s.seed}:${q.me.id}:${q.foe.id}`), N = 4000, safe = t14([q.me], '무쌍'), W = { win: 0, draw: 0, lose: 0, risk: 0 };
  for (let i = 0; i < N; i++) { const L = duelRounds(pa, pb, rng), [x, y] = L[L.length - 1]; if (x <= 0 && y <= 0) W.draw += 1; else if (x === y ? pa >= pb : x > y) W.win += 1; else { W.lose += 1; if (!safe) W.risk += Math.abs(x - y) > 45 ? (s.nations[q.foe.nation]?.outlaw ? 0 : 0.25) + HURT.duelBig : HURT.duel; } }
  const pc = (v) => Math.round((v / N) * 100), win = pc(W.win), lose = pc(W.lose); return { win, lose, draw: 100 - win - lose, risk: pc(W.risk) };
}
// 알아서 정할 때: 똑같은 두 군대로 재 본 값(이기면 +34 · 지면 −42 · 내빼다 들키면 −52, 장수를 잃을 위험 1%마다 −0.4)으로 나은 쪽
export const duelWise = (s) => { const o = duelOdds(s); return !!o && (34 * o.win - 42 * o.lose) / 100 - o.risk * 0.4 >= -52 * (1 - duelSlip(s).p); };
export function answerDuel(s, yes = duelWise(s)) {
  const q = duelCase(s); s.duelAsk = null; if (!q) return null;
  if (yes) { const d = duel(s, q.u, q.t, q.a, q.b, makeRng(`duel:${s.seed}:${s.turn}:${s.day}:${q.u.id}:${q.t.id}`)); if (d.winner === q.me.name) { s.tally ||= {}; s.tally.duel = (s.tally.duel || 0) + 1; } return d; }
  const w = duelSlip(s, q), who = { refused: true, me: q.me.name, foe: q.foe.name, wit: w.g.name, ids: [q.mu.nation, q.fu.nation] };
  if (makeRng(`slip:${s.seed}:${s.turn}:${s.day}:${q.u.id}:${q.t.id}`)() < w.p) {
    log(s, `🧠 ${w.g.name}의 계략으로 ${w.g === q.me ? '' : `${q.me.name}이(가) `}${q.foe.name}의 일기토를 회피했습니다. 피해 없음.`, 'battle', who.ids);
    return { ...who, slip: true };
  }
  const flee = Math.round(q.mu.troops * REFUSE.flee); q.mu.troops -= flee; q.mu.morale = Math.max(0, q.mu.morale - REFUSE.own); q.fu.morale = Math.min(100, q.fu.morale + REFUSE.foe);
  log(s, `🏳️ ${q.me.name}이(가) ${q.foe.name}의 일기토를 거절했습니다! 아군 사기 −${REFUSE.own} · 적 사기 +${REFUSE.foe}, 병사 ${flee.toLocaleString()}명 이탈.`, 'battle', who.ids);
  return { ...who, flee };
}

// ── 사건: 삼국지는 역사 사건, 그 밖은 무작위 사건 ──
const TK = (s) => /^threekingdoms/.test(s.scenarioId);
const findGen = (s, name) => Object.values(s.generals).find((g) => g.name === name);
const nationNamed = (s, name) => s.nations.find((n) => n.alive && n.name === name);
// 그 나라를 지금 다스리는 군주 / 그 사람이 지금 그 나라 군주로 있는지 (사로잡혀 군주가 바뀐 판에서 역사 사건이 엉뚱한 말을 하지 않게)
const rulerOf = (s, nid) => Object.values(s.generals).find((g) => g.nation === nid && g.ruler && g.status === 'active');
const rules = (s, n, name) => !!n && rulerOf(s, n.id)?.name === name;
const serves = (s, n, name) => !!n && Object.values(s.generals).some((g) => g.name === name && g.nation === n.id && g.status === 'active');
const turnAt = (s, y, m, part = 0) => (y - (s.startYear ?? 200)) * 36 + (m - 1) * 3 + part + 1;
const capitalOf = (s, nid) => s.castles.find((c) => c.owner === nid && c.capital) || s.castles.find((c) => c.owner === nid && c.kind !== 'pass');

function pushEvent(s, ev) {
  s.eventsQ = s.eventsQ || [];
  s.eventsQ.push(ev);
  log(s, `📜 ${ev.title}: ${ev.text}`, 'event', ev.nations || []);
}

const HISTORY = [
  {
    id: 'sunce', at: (s) => turnAt(s, 200, 4),
    run(s, grid) {
      const g = findGen(s, '손책');
      if (!g || g.status !== 'active') return false;
      g.status = 'gone'; g.castle = null;
      if (g.unit) { const u = s.units.find((x) => x.id === g.unit); if (u) { u.gens = u.gens.filter((id) => id !== g.id); if (!u.gens.length) u.morale = 0; } }
      const r = g.ruler ? null : rulerOf(s, g.nation), quan = r?.name === '손권';
      pushEvent(s, { title: '소패왕의 죽음', text: `손책이 사냥길에 자객의 화살을 맞고 세상을 떠났습니다.${quan ? ' 강동은 손권이 이어받습니다.' : r ? ` ${r.name}이(가) 장례를 치르고 군을 추스릅니다.` : ''}`, faces: ['손책', r?.name].filter(Boolean), nations: [g.nation] });
      return true;
    },
  },
  {
    id: 'guandu', at: (s) => turnAt(s, 200, 10),
    run(s, grid) {
      const cao = nationNamed(s, '조조'), yuan = nationNamed(s, '원소');
      if (!cao || !yuan || !enemy(s, cao.id, yuan.id)) return false;
      const xu = findGen(s, '허유');
      if (xu && xu.nation === yuan.id && xu.status === 'active') Object.assign(xu, { nation: cao.id, castle: capitalOf(s, cao.id)?.id ?? xu.castle, unit: null });
      yuan.food = Math.round((yuan.food || 0) * 0.5);
      for (const u of s.units) if (u.nation === yuan.id) u.morale = Math.max(0, u.morale - 20);
      pushEvent(s, { title: '관도대전 — 오소 습격', text: `원소군의 모사 허유가 ${rules(s, cao, '조조') ? '조조' : '조조군'}에게 투항해 오소의 군량고를 알려 주었습니다. 원소군 병량이 절반으로 줄고 사기가 꺾였습니다.`, faces: ['허유', rulerOf(s, cao.id)?.name || '조조'], nations: [cao.id, yuan.id] });
      return true;
    },
  },
  {
    id: 'yuanshao', at: (s) => turnAt(s, 202, 5),
    run(s, grid) {
      const g = findGen(s, '원소');
      if (!g || g.status !== 'active' || !g.ruler) return false;
      for (const u of s.units) if (u.nation === g.nation) u.morale = Math.max(0, u.morale - 15);
      pushEvent(s, { title: '원소의 병환', text: '관도의 패배 뒤 원소가 병으로 자리에 누웠습니다. 아들들이 서로 뒤를 잇겠다고 다투어 군의 사기가 꺾였습니다.', faces: ['원소'], nations: [g.nation] });
      return true;
    },
  },
  {
    id: 'zhuge', at: (s) => turnAt(s, 207, 1),
    run(s, grid) {
      const liu = nationNamed(s, '유비'), z = findGen(s, '제갈량');
      if (!z || z.status !== 'free' || !rules(s, liu, '유비')) return false;
      const at = capitalOf(s, liu.id);
      if (!at) return false;
      Object.assign(z, { status: 'active', nation: liu.id, castle: at.id });
      pushEvent(s, { title: '삼고초려', text: '유비가 융중의 초가를 세 번 찾아가 제갈량을 군사로 맞아들였습니다. 「천하삼분지계」', faces: ['유비', '제갈량'], nations: [liu.id] });
      return true;
    },
  },
  {
    id: 'liubiao', at: (s) => turnAt(s, 208, 8),
    run(s, grid) {
      const lb = nationNamed(s, '유표'), cao = nationNamed(s, '조조');
      const g = findGen(s, '유표');
      if (!lb || !g || g.status !== 'active' || !cao || g.nation !== lb.id || !g.ruler || (lb.id === s.playerId && !s.spectator) || powerOf(s, cao.id) <= powerOf(s, lb.id) * 2) return false;
      // 유종이 조조에게 항복: 형주가 통째로 넘어감 (유표는 물러나 은거)
      g.status = 'gone'; g.castle = null;
      for (const c of s.castles) if (c.owner === lb.id) { c.owner = cao.id; c.capital = false; for (const t of districtTiles(s)[c.id] || []) if (s.owner[t] === lb.id) s.owner[t] = cao.id; s.owner[c.tile] = cao.id; }
      for (const x of Object.values(s.generals)) if (x.nation === lb.id && x.status === 'active') x.nation = cao.id;
      for (const u of s.units) if (u.nation === lb.id) u.nation = cao.id;
      lb.alive = false;
      pushEvent(s, { title: '유종의 항복', text: '병석의 유표가 자리에서 물러나자, 뒤를 이은 유종이 싸우지도 않고 형주를 조조에게 바쳤습니다.', faces: ['유표', '조조'], nations: [lb.id, cao.id] });
      return true;
    },
  },
  {
    id: 'chibi', at: (s) => turnAt(s, 208, 11),
    run(s, grid) {
      const cao = nationNamed(s, '조조'), sun = nationNamed(s, '손권');
      if (!cao || !sun || !serves(s, sun, '주유')) return false;
      const liu = nationNamed(s, '유비'), kong = serves(s, liu, '제갈량') || serves(s, sun, '제갈량');
      if (liu && !s.pacts?.some((p) => (p.a === sun.id && p.b === liu.id) || (p.a === liu.id && p.b === sun.id))) makePact(s, sun.id, liu.id, 'ally');
      // 동남풍: 강·물 위의 조조군이 불탐
      let burnt = 0;
      for (const u of s.units) if (u.nation === cao.id && (grid.sea?.[u.tile] || grid.river[u.tile])) { const x = Math.round(u.troops * 0.4); u.troops -= x; u.morale = Math.max(0, u.morale - 30); burnt += x; }
      s.weather = { kind: 'wind', wind: 1, winter: false };
      pushEvent(s, { title: '적벽대전 — 동남풍', text: `${kong ? '제갈량이 동남풍을 빌리고 ' : '동남풍이 불자 '}주유의 화공이 조조군의 선단을 불살랐습니다.${burnt ? ` 조조군 ${fmtTroops(burnt)}이(가) 불에 탔습니다.` : ''}${liu ? ' 손권군과 유비군이 손을 잡았습니다.' : ''}`, faces: ['주유', kong && '제갈량', rulerOf(s, cao.id)?.name].filter(Boolean), nations: [cao.id, sun.id] });
      return true;
    },
  },
];

const RANDOM = [
  ['풍년', 0.3, (s, n, rng) => { const x = Math.round((n.food || 0) * 0.2 + 10000); n.food += x; return `들판이 황금빛입니다. 병량 +${fmtTroops(x)}`; }],
  ['메뚜기 떼', 0.2, (s, n) => { const x = Math.round((n.food || 0) * 0.15); n.food -= x; return `메뚜기 떼가 곡식을 갉아먹었습니다. 병량 -${fmtTroops(x)}`; }],
  ['역병', 0.2, (s, n, rng) => { const c = rng.pick(s.castles.filter((x) => x.owner === n.id && x.kind !== 'pass')); if (!c) return null; const cl = c.bld?.clinic || 0; if (cl >= 3) return `${c.name}에 역병이 돌 뻔했지만 의원들이 막아 냈습니다.`; const x = Math.round(c.troops * (cl ? 0.07 : 0.15)); c.troops -= x; c.pop = Math.round(c.pop * 0.95); return `${c.name}에 역병이 돌아 병사 ${fmtTroops(x)}이(가) 쓰러졌습니다.`; }],
  ['큰 상단', 0.2, (s, n) => { n.gold += 20000; return `서역 상단이 들러 세금을 냈습니다. 금 +${fmtGold(20000)}`; }],
  ['의병', 0.1, (s, n, rng) => { const c = rng.pick(s.castles.filter((x) => x.owner === n.id && x.kind !== 'pass')); if (!c) return null; const x = Math.round(c.pop * 60); c.troops += x; return `${c.name}에서 백성들이 의병으로 모였습니다. 병력 +${fmtTroops(x)}`; }],
];

export function eventsTurn(s, grid) {
  s.evDone = s.evDone || {};
  // 역사 사건: 그 날짜부터 1년 안에 조건이 맞으면 일어남 (안 맞으면 지나감)
  if (TK(s)) for (const ev of HISTORY) {
    const at = ev.at(s);
    if (s.evDone[ev.id] || s.turn < at || at < 1) continue;
    if (ev.run(s, grid) || s.turn > at + 36) s.evDone[ev.id] = true;
  }
  const rng = makeRng(`ev:${s.seed}:${s.turn}`);
  outlaws(s, grid, rng);
  revolts(s, grid, rng);
  for (const n of s.nations) {
    if (!n.alive || n.horde || rng() > 0.03 || (n.id === s.playerId && !s.spectator)) continue; // 내 나라에는 고를 거리가 있는 「사건」이 대신 옴 (hex14affairs)
    let r = rng(), pick = RANDOM[0];
    for (const e of RANDOM) { if ((r -= e[1]) <= 0) { pick = e; break; } }
    pick[2](s, n, rng);
  }
}

// 도적·해적: 관할 땅이 넓은데 수비가 얇은 변방 도시는 도적이 땅을 휩쓸고, 조선소 없는 항구는 해적에게 털림
function outlaws(s, grid, rng) {
  const dt = districtTiles(s);
  const sizes = s.castles.filter((c) => c.kind === 'city').map((c) => dt[c.id].length).sort((a, b) => a - b);
  const med = sizes[sizes.length >> 1] || 1;
  for (const c of s.castles) {
    if (c.owner === null || c.kind !== 'city' || !s.nations[c.owner]?.alive) continue;
    const n = s.nations[c.owner], tiles = dt[c.id];
    const big = tiles.length / med;
    // 넓을수록·수비병이 적을수록 잦음 (수비병 1만 넘으면 거의 안 옴)
    if (big > 1.3 && rng() < 0.012 * big * Math.max(0.1, 1 - c.troops / 12000)) {
      const mine = tiles.filter((t) => s.owner[t] === c.owner && t !== c.tile).sort((a, b) => grid.dist(b, c.tile) - grid.dist(a, c.tile));
      const k = Math.floor(mine.length * 0.25);
      if (k >= 3) {
        for (const t of mine.slice(0, k)) s.owner[t] = -1;
        const text = `${c.name} 변두리에 도적 떼가 들끓어 관할 땅 ${k}칸을 잃었습니다. (수비병을 늘리면 덜 옵니다)`;
        if (c.owner === s.playerId && !s.spectator) pushEvent(s, { title: '도적 출몰', text, nations: [c.owner] });
        else log(s, `🗡️ ${text}`, 'info', [c.owner]);
      }
    }
    if (c.port && !(c.bld?.shipyard) && rng() < 0.008) {
      const x = Math.min(8000, Math.round(n.gold * 0.06));
      if (x >= 500) {
        n.gold -= x;
        const text = `해적이 ${c.name} 항구를 약탈해 금 ${fmtGold(x)}을(를) 가져갔습니다. (조선소가 있으면 방지)`;
        if (c.owner === s.playerId && !s.spectator) pushEvent(s, { title: '해적', text, nations: [c.owner] });
        else log(s, `🏴‍☠️ ${text}`, 'info', [c.owner]);
      }
    }
  }
}

// 반란: 너무 커진 나라는 도읍에서 먼 변방 도시가 가끔 떨어져 나감 (수비가 얇은 성부터. 장수나 병사 2만이 지키는 성과 「구휼」을 편 나라는 안 일어남)
// 이번 턴에 흔들리는 성 (없으면 null)
export function shaky(s, grid, n, rng) {
  if (!n?.alive || n.horde || n.policies?.includes('relief')) return null;
  const total = s.castles.filter((c) => c.kind === 'city').length || 1, mine = s.castles.filter((c) => c.owner === n.id && c.kind === 'city'), share = mine.length / total;
  if (mine.length < 15 || share < 0.18 || rng() > Math.min(0.1, (mine.length - 12) * 0.003 + (share - 0.12) * 0.25)) return null;
  const cap = mine.find((c) => c.capital) || mine[0];
  const c = mine.filter((x) => x !== cap && !manned(s, x) && !s.units.some((u) => u.nation !== n.id && grid.dist(u.tile, x.tile) <= 2))
    .map((x) => [x, grid.dist(x.tile, cap.tile) / (1 + x.troops / 15000)]).sort((a, b) => b[1] - a[1])[0]?.[0];
  return c && c.troops <= 20000 ? c : null; // 수비가 두터우면 반란이 못 일어남
}
const manned = (s, c) => Object.values(s.generals).some((g) => g.castle === c.id && g.status === 'active');
export const held = (s, c) => c.troops > 20000 || manned(s, c);
// 성이 떨어져 나감: 절반은 가까운 이웃 나라(약조 없는)로 귀순, 아니면 반란군(중립)
export function breakAway(s, grid, n, c, rng) {
  const near = s.castles.filter((x) => x.owner !== null && x.owner !== n.id && s.nations[x.owner]?.alive && !s.nations[x.owner].horde && enemy(s, n.id, x.owner) && grid.dist(x.tile, c.tile) <= 10 * grid.k).sort((a, b) => grid.dist(a.tile, c.tile) - grid.dist(b.tile, c.tile))[0];
  const to = near && rng() < 0.5 ? near.owner : null;
  c.owner = to;
  c.bandit = to === null ? '반란군' : null;
  c.troops = Math.max(6000, Math.round(c.troops * 0.9));
  for (const t of districtTiles(s)[c.id]) if (s.owner[t] === n.id) s.owner[t] = to === null ? -1 : to;
  s.owner[c.tile] = to === null ? -1 : to;
  return `세력이 너무 커져 변방이 흔들립니다. ${c.name}에서 반란이 일어나 ${to === null ? '떨어져 나갔습니다' : `${s.nations[to].name}에 귀순했습니다`}!`;
}
// 다른 나라의 반란. 내 나라는 먼저 「흔들리는 변방」 사건으로 물어봄 (hex14affairs.js)
function revolts(s, grid, rng) {
  for (const n of s.nations) {
    if (n.id === s.playerId && !s.spectator) continue;
    const c = shaky(s, grid, n, rng);
    if (c) log(s, `🔥 ${n.name}: ${breakAway(s, grid, n, c, rng)}`, 'bad', [n.id]);
  }
}

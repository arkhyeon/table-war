// ───────── 어느 자리·어느 시대에 어떤 모양의 성인가 ─────────
// 모양 이름은 citystyle.js 참고 ('cn' = 중국식, citysprite.js)
const at = (L, x) => { if (x <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (x <= L[i][0]) { const [a, b] = L[i - 1], [c, d] = L[i]; return b + ((d - b) * (x - a)) / (c - a); } return L[L.length - 1][1]; };
// 경계선 [경도, 위도]: 초원과 농사짓는 땅(장성) · 압록강과 두만강 · 히말라야 · 안남 산맥(그 아래가 동남아)
const GREAT_WALL = [[75, 44], [88, 44.2], [94, 42.5], [98, 40.3], [101, 39.4], [103.5, 38.9], [106, 39.2], [107.5, 38.4], [110, 39.3], [112, 40.5], [115, 41.2], [118, 41.3], [120, 41.9], [122, 42.8], [125, 44], [135, 46]];
const YALU = [[124.2, 40.05], [124.7, 40.45], [126.5, 41.75], [128.1, 42], [129.7, 42.6], [130.8, 42.75]], HIMALAYA = [[73, 34.6], [78, 31.6], [81, 30.3], [85, 28.4], [88, 27.9], [92, 27.7], [97, 28.2]], ANNAM = [[98, 21.6], [102.3, 22.2], [103.2, 21.2], [104.3, 19.6], [105.3, 18.3], [106.6, 17.1], [108, 15.8], [109.5, 15.4]];

function east(lon, lat, y) {
  // 일본과 류큐 (옛날에는 목책 두른 마을, 홋카이도는 아이누 마을)
  if ((lat >= 30 && lat < 34.8 && lon >= 128.9) || (lat >= 34.8 && lat < 37.2 && lon >= 131) || (lat >= 37.2 && lat < 41.6 && lon >= 136) || (lat >= 41.2 && lat < 46 && lon >= 139.3) || (lat >= 24 && lat < 30 && lon >= 123.6 && lon < 132)) return y < 500 || (lat >= 41.6 && y < 1600) ? 'nm' : 'jp';
  // 한반도, 고구려·발해 때는 만주까지
  if (lat >= 33 && lon >= 124.2 && lon < 131 && lat < at(YALU, lon)) return 'kr';
  if (lat >= 39.5 && lat < (y < 690 ? 44.2 : 45) && lon < (y < 690 ? 129.3 : 135) && y > -50 && y < 930 && lon >= (y >= 340 && y < 690 ? 122.2 : 124.9)) return 'kr';
  // 만주 숲(읍루·말갈·여진): 통나무 성, 금·청 때는 중국식
  const JIN = (y >= 1115 && y < 1234) || y >= 1636; if (lon >= (lat < 43 ? 125.2 : 124.4) && lat > at(YALU, lon)) return JIN ? 'cn' : 'no';
  // 초원: 장성 너머
  if (lon >= 105.5 && lon < 113 && lat < 41.4 && ((y > -215 && y < 310) || (y >= 600 && y < 1030))) return 'cn'; // 오르도스: 한나라·당나라가 성을 쌓았을 때
  if (lat > at(GREAT_WALL, lon)) return JIN && lon >= 122 ? 'cn' : 'st';
  // 오아시스 길, 티베트·강족
  if (lon < 94 && lat >= 36.2) return y < 960 ? 'io' : 'is';
  if (lon < 102.2 && lat > at(HIMALAYA, lon) && (lat < 36.2 || (lat < 37.7 && lon < 100.6) || (lat < 38.6 && lon < 98.4))) return 'tb';
  if (lat < at(HIMALAYA, lon) + 1 && (lon < 92.5 || (lon < 96 && lat > 24.5))) return y < 1200 || lat < 18 ? 'in' : 'il';
  // 남중(운남)·대만·동남아
  if (lon < 105.2 && lat < 27.4 && lat >= 21.3) return y < 700 ? 'nm' : lon < 98 ? 'se' : 'cn';
  if (lon >= 119.8 && lon < 122.2 && lat < 25.4 && lat >= 21.5) return y < 1660 ? 'nm' : 'cn';
  if (lat < at(ANNAM, lon) || (lon < 98 && lat < 27)) { if (lon >= 116.5 && lat > 4.5) return y < 1570 ? 'nm' : 'md'; return y < 700 || lon >= 128 ? 'nm' : 'se'; }
  return 'cn';
}

function africa(lon, lat, y) {
  const isl = y >= 650;
  if (lat >= 21.8 && lon >= 24.5 && lon < 36) return isl ? 'is' : lat > 30.9 && y >= -330 ? 'ro' : 'eg'; // 이집트
  if (lat >= 14.5 && lon >= 29 && lon < 38.6) return y < 1300 ? 'eg' : 'is'; // 누비아
  if (lat >= 19 || (lat >= 17.4 && lon >= 15)) return isl ? 'is' : lat > 30 ? 'ro' : 'io'; // 마그레브·사하라
  if (lon >= 38.4 && lat < 5 && lat > -21 && y >= 900 && lon < 42) return 'is'; // 스와힐리 해안
  if (lon >= 43 && lat >= 8) return isl ? 'is' : 'af';
  if (lat < -30 && y >= 1650) return 'bf';
  return 'af';
}

function orient(lon, lat, y) { // 아라비아·페르시아·레반트·소아시아·캅카스
  const old = y < 700 ? 'io' : 'is';
  if (lon < 43.9 && lat >= 36 && lat < 42.3 && !(lon > 36.6 && lat < 37.4)) { // 소아시아
    if (lat > 40.5 && Math.hypot(lon - 28.9, lat - 41.1) < 1.15) return y < 330 ? 'ro' : y < 1453 ? 'by' : 'ot';
    if (y < -330) return lon < 30 ? 'ro' : 'io'; if (y < 330) return 'ro'; if (y < 1071 || (lon > 38 && lat > 40.4 && y < 1461)) return 'by';
    return y < 1300 ? (lon < 30.4 ? 'by' : 'is') : 'ot';
  }
  if (lat >= 40.3 && lon >= 40 && lon < 50.5) return lon > 46.6 && y >= 700 ? 'is' : y < 330 ? 'io' : y < 1800 ? 'by' : 'rr'; // 캅카스
  if (lon < 37.6 && lat >= 30.8) return y < -330 ? 'io' : y < 330 ? 'ro' : y < 640 ? 'by' : 'is'; // 레반트
  if (lon >= 68 && lat < 34.6 && lat < 29 + (lon - 66) * 0.9) return y < 1200 || lat < 18 ? 'in' : 'il';
  return old;
}

function europe(lon, lat, y) {
  const late = y >= 1600;
  const NO = y >= 1000 ? 'nc' : 'no';
  if (lon < -12 && lat > 59) return NO; // 아이슬란드·그린란드
  // 초원과 동슬라브
  if (lon >= (lat < 48.6 ? 29.5 : 28.6) && lat >= 44.4 && lat < 49.4 && !(lon < 31.8 && lat > 48.6)) { if (lat < 46.6 && lon < 37 && y > -600 && y < 300) return 'ro'; return y < 1780 ? 'st' : 'rr'; }
  if (lon >= 45 && lat < 56 && y >= 1240 && y < 1552) return 'st';
  if (lon >= (lat > 59.6 ? 29.9 : 27.4) && lat >= 49 || lon >= 30 && lat >= 44) return y < 850 ? 'no' : y < 1480 || lon < 31 ? 'ru' : 'rr';
  if (lon >= 23.4 && lat >= 50 && lat < 54 && y >= 900 && y < 1600) return 'ru';
  // 북유럽
  if (lat >= 57.6 && lon >= 3.5 && (lat >= 59.3 || lon < 21) || lat >= 54.7 && lon >= 7.5 && lon < 16) return y < 1250 || lat >= (late ? 61 : 60.2) ? NO : late ? 'bf' : 'eu';
  // 이베리아
  if (lat < 43.9 && lon < (lat > 41.4 ? 3.4 : 0.9) && !(lat > 42.9 && lon > -1.6)) return y < -200 ? (lon > -2.5 ? 'ro' : 'ce') : y < 480 ? 'ro' : y >= 711 && ((y < 1085 && lat < 41) || (y < 1240 && lat < 39) || (y < 1492 && lat < 37.6 && lon > -5.6)) ? 'is' : 'md';
  // 이탈리아와 달마티아, 지중해 섬
  if (lat < 46.6 && lon >= 6.7 && lon < 13.8 || lat < 42.4 && lon < 18.7 || lat < 45.4 && lon >= 13.8 && lon < 18.7 && lat < 46.4 - (lon - 13.8) * 0.68) return y < -200 && lat > 44.3 ? 'ce' : y < 500 ? 'ro' : lat > 45.9 && late ? 'bf' : 'md';
  // 발칸
  if (lon >= 17.4 && lat < 45.4) {
    if (y < 330) return lat < 42.6 ? 'ro' : y < 50 ? 'ce' : 'ro'; if (y < 1360) return 'by';
    if (lat > 40.5 && Math.hypot(lon - 28.9, lat - 41.1) < 1.15) return y < 1453 ? 'by' : 'ot'; return y < 1453 ? (lon > 25.4 && lat < 42.4 ? 'ot' : 'by') : 'ot';
  }
  if (lon >= 16.2 && lat < 48.6) return y < 100 ? 'ce' : y < 900 ? 'no' : y < 1000 ? 'st' : lon > 25.6 && lat < 48 ? 'by' : late ? 'bf' : 'eu'; // 헝가리·왈라키아
  // 남프랑스
  if (lat < 44.6) return y < -120 && !(lon > 4.5 && lat < 43.8) ? 'ce' : y < 500 ? 'ro' : 'md';
  // 브리튼·아일랜드
  if (lon < 1.9 && lat >= 49.9 || lon < -4.9) return y < 43 ? 'ce' : y < 410 ? (lat < 55 && lon > -4 ? 'ro' : 'ce') : y < 1066 || (lat > 57 && y < 1300) ? NO : late ? 'bf' : 'eu';
  // 갈리아 → 프랑스·저지대
  if (lon < 6.6) return y < -50 ? 'ce' : y < 750 ? 'ro' : late ? 'bf' : 'eu';
  // 게르마니아·폴란드·발트: 북쪽은 붉은 벽돌 성
  if (y < (lon < 15 ? 800 : 1000)) return y < 100 && lat < 51 ? 'ce' : 'no';
  return late ? 'bf' : y >= 1150 && lat >= 52.3 ? 'eb' : 'eu';
}

function america(lon, lat, y) {
  if (lat >= 59 && lon > -56) return y >= 985 && y < 1450 ? 'nc' : 'na';
  if (lat >= 24) return y < 1600 ? 'na' : lat < 38 && lon < -97 ? 'md' : lon > -100 ? 'bf' : 'na';
  if (lat >= 9 && lon > -82.5) return y < 1510 ? 'nm' : 'md';
  if (lat < -36) return y < 1750 ? 'na' : 'md';
  if (lon > -62 && y < 1550) return 'nm';
  return y < 1530 ? 'am' : 'md';
}

// 위도·경도와 시나리오가 시작하는 해 → 모양
export function styleAt(lon, lat, year) {
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  if (lon < -28 && !(lat > 60 && lon > -25)) return america(lon, lat, year);
  if (lat < -10 && lon >= 110) return year >= 1788 && lon > 140 && lon < 160 && lat < -25 ? 'bf' : 'nm';
  if (lon >= 75 || (lon >= 60 && lat > 46)) return lon < 100 && lat > 50 ? (year < 1600 ? 'st' : 'ru') : lat > 50 ? (year < 1600 ? 'st' : 'ru') : east(lon, lat, year);
  if (lon >= 50 && lat >= 44.4 && lat < 52) return year < 1780 ? 'st' : 'rr';
  if (lon >= 73.4 && lat >= 36.4) return year < 960 ? 'io' : 'is';
  // 아프리카: 지중해·홍해 아래
  if (lon < 60 && (lat < 12 || (lon < 11.4 && lat < (lon < -1 ? 36 : 37.5)) || (lon < 34.3 && lat < (lon < 20 ? 34 : 33.2) && !(lon > 32.6 && lat > 31)) || (lon < 43 && lat < 21.8 && lon < 34 + (21.8 - lat) * 0.92))) return africa(lon, lat, year);
  if (lon >= 34.3 && lat < 44.4 || (lon >= 26 && lat < 42.3 && lat >= 34.4 && !(lon < 29.6 && lat > 40.9 - (lon - 26) * 0.02 && lon < 28.2)) || (lon >= 32 && lat < 36)) return orient(lon, lat, year);
  return europe(lon, lat, year);
}

// 난세처럼 땅이 지어낸 지도: 그 땅에 처음 살던 사람들의 모양
const BY_CIV = { china: 'cn', tk: 'cn', korea: 'kr', japan: 'jp', steppe: 'st', tibet: 'tb', persia: 'is', india: 'in', arab: 'is', turk: 'ot', byzantine: 'by', rome: 'ro', frank: 'eu', english: 'eu', german: 'eb', iberian: 'md', italian: 'md', slavic: 'ru', magyar: 'eu', nordic: 'no', west_african: 'af', east_african: 'af', north_african: 'is', southeast_asian: 'se', americas: 'am' };
const civOf = (n) => n?.civ || n?.pools?.find((p) => BY_CIV[p]) || null;
// 새 게임: 지어낸 지도의 성마다 가까운 나라의 사람들을 적어 둠 (진짜 지도는 자리만 보면 되므로 적지 않음)
export function settle(world, grid, castles, nations) {
  if (world.geo) return; const seats = castles.filter((c) => c.owner !== null && c.owner !== undefined && civOf(nations[c.owner])).map((c) => [c, civOf(nations[c.owner])]); if (!seats.length) return;
  for (const c of castles) if (!c.civ) { const own = c.owner !== null && c.owner !== undefined ? civOf(nations[c.owner]) : null; c.civ = own || seats.reduce((a, b) => (grid.dist(b[0].tile, c.tile) < grid.dist(a[0].tile, c.tile) ? b : a))[1]; }
}
export const styleOf = (world, grid, year, c) => { if (!world.geo) return BY_CIV[c.civ] || 'cn'; const [lon, lat] = world.geo.toLL(...grid.center(c.tile)); return styleAt(lon, lat, year); };

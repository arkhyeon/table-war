// ───────── 장수 초상: 이름으로 늘 같은 얼굴(얼굴색·눈썹·수염·투구/관모)을 그림 ─────────
// 무관은 투구, 문관은 관모, 유명 인물은 전해지는 모습대로
const hashStr = (s, k = 0) => { let h = 2166136261 ^ k; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16; return ((h >>> 0) % 10000) / 10000; };

// 전해지는 모습: skin 얼굴색, beard 수염(none/stub/goatee/full/long/wild), beardCol, hat(helmet/scholar/hood/crown/band/pheasant), hatCol, age(young/old)
const FAMOUS = {
  관우: { skin: '#b2543c', beard: 'long', beardCol: '#16100e', hat: 'wrap', hatCol: '#2e7d4f', shape: 'long', ey: 'phoenix', bw: 'blade', cloth: '#2f5a42' },
  장비: { beard: 'wild', beardCol: '#111', hat: 'helmet', hatCol: '#3a3a3a', brow: 'wild', skin: '#c99a72', shape: 'round', ey: 'big', bw: 'angry', ns: 'broad', turn: 0.4, hv: 0 },
  유비: { beard: 'goatee', hat: 'crown', hatCol: '#d9b44a', shape: 'oval', ey: 'droop', bw: 'arch', ears: 1.35, mt: 'smile', cloth: '#3c5a36' },
  조조: { beard: 'stub', hat: 'crown', hatCol: '#222', shape: 'wedge', ey: 'slit', bw: 'thin', ns: 'hook', mt: 'smile', turn: -0.9, cloth: '#5c1a1c' },
  손권: { beard: 'full', beardCol: '#3d201b', hat: 'crown', hatCol: '#c0392b', shape: 'square', ey: 'big', bw: 'flat', mt: 'wide', cloth: '#6b2020' },
  손책: { beard: 'none', hat: 'helmet', hatCol: '#c0392b', age: 'young', shape: 'heart', ey: 'fierce', bw: 'blade', mt: 'smile', hv: 1 },
  원소: { beard: 'goatee', hat: 'crown', hatCol: '#d4af37', shape: 'long', ey: 'calm', bw: 'arch', ns: 'straight', turn: 0.9, cloth: '#6b4a22' },
  제갈량: { beard: 'goatee', hat: 'hood', hatCol: '#2b2b2b', shape: 'long', ey: 'calm', bw: 'arch', ns: 'straight', mt: 'small', turn: 0.6, cloth: '#d0c6b0' },
  방통: { beard: 'stub', hat: 'hood', hatCol: '#4a3b2a', skin: '#b98d64', shape: 'heavy', ey: 'small', bw: 'short', ns: 'bulb', mt: 'thick' },
  사마의: { beard: 'goatee', hat: 'scholar', hatCol: '#222', shape: 'gaunt', ey: 'slit', bw: 'blade', ns: 'hook', mt: 'frown', turn: 1, hv: 0 },
  조운: { beard: 'none', hat: 'helmet', hatCol: '#e8e8e8', age: 'young', shape: 'oval', ey: 'phoenix', bw: 'flat', ns: 'straight', mt: 'firm', turn: -0.6, hv: 0 },
  마초: { beard: 'none', hat: 'helmet', hatCol: '#d8d8e0', age: 'young', shape: 'heart', ey: 'big', bw: 'blade', ns: 'straight', turn: 0.8, hv: 1 },
  황충: { beard: 'long', beardCol: '#eeeeee', hat: 'helmet', hatCol: '#8a6d1e', age: 'old', shape: 'gaunt', ey: 'narrow', bw: 'bushy', ns: 'hook', turn: -0.5, hv: 0 },
  여포: { beard: 'none', hat: 'pheasant', hatCol: '#a32020', age: 'young', shape: 'square', ey: 'fierce', bw: 'angry', ns: 'straight', mt: 'frown', turn: -0.8 },
  허저: { beard: 'stub', hat: 'band', hatCol: '#5a3a1a', skin: '#c08b5c', shape: 'heavy', ey: 'small', bw: 'flat', ns: 'broad', mt: 'wide' },
  전위: { beard: 'wild', beardCol: '#222', hat: 'band', hatCol: '#333', skin: '#a8754e', shape: 'square', ey: 'round', bw: 'bushy', ns: 'broad', mt: 'frown', turn: 0.7 },
  하후돈: { beard: 'full', hat: 'helmet', hatCol: '#3d4f8a', patch: true, shape: 'wedge', ey: 'fierce', bw: 'angry', ns: 'straight', turn: 0.5, hv: 0 },
  주유: { beard: 'none', hat: 'scholar', hatCol: '#c0392b', age: 'young', shape: 'heart', ey: 'calm', bw: 'thin', ns: 'small', mt: 'smile', turn: -0.9, hv: 1 },
  육손: { beard: 'none', hat: 'scholar', hatCol: '#2e6b4f', age: 'young', shape: 'oval', ey: 'round', bw: 'arch', ns: 'small', mt: 'small', turn: 0.8, hv: 2 },
  감녕: { beard: 'stub', hat: 'band', hatCol: '#b8860b', shape: 'wedge', ey: 'fierce', bw: 'short', mt: 'smile', turn: -0.7 },
  태사자: { beard: 'goatee', hat: 'helmet', hatCol: '#6b8e23', shape: 'long', ey: 'big', bw: 'flat', turn: 0.5, hv: 2 },
  여몽: { beard: 'full', hat: 'helmet', hatCol: '#8b0000', shape: 'round', ey: 'narrow', bw: 'flat', ns: 'broad', hv: 0 },
  장료: { beard: 'goatee', hat: 'helmet', hatCol: '#6a5acd', shape: 'square', ey: 'phoenix', bw: 'blade', turn: -0.6, hv: 1 },
  서황: { beard: 'full', hat: 'helmet', hatCol: '#556b2f', shape: 'heavy', ey: 'narrow', bw: 'bushy', ns: 'bulb', turn: 0.6, hv: 2 },
  위연: { beard: 'wild', beardCol: '#222', hat: 'helmet', hatCol: '#7b3f00', skin: '#b7865a', shape: 'gaunt', ey: 'fierce', bw: 'angry', ns: 'hook', mt: 'frown', turn: 0.8, hv: 3 },
  곽가: { beard: 'none', hat: 'scholar', hatCol: '#333', age: 'young', shape: 'gaunt', ey: 'droop', bw: 'thin', ns: 'straight', mt: 'smile', turn: -0.8, hv: 2 },
  순욱: { beard: 'long', beardCol: '#222', hat: 'scholar', hatCol: '#222', shape: 'oval', ey: 'calm', bw: 'flat', ns: 'long', turn: 0.4, hv: 1 },
  가후: { beard: 'goatee', beardCol: '#999', hat: 'scholar', hatCol: '#333', age: 'old', shape: 'gaunt', ey: 'slit', bw: 'sad', ns: 'hook', mt: 'smile', turn: -1, hv: 0 },
  노숙: { beard: 'full', hat: 'scholar', hatCol: '#2b4c7e', shape: 'round', ey: 'droop', bw: 'arch', ns: 'bulb', mt: 'smile', hv: 0 },
  맹획: { beard: 'wild', hat: 'band', hatCol: '#8b4513', skin: '#8d5a3b', shape: 'heavy', ey: 'big', bw: 'bushy', ns: 'broad', mt: 'thick' },
  축융: { beard: 'none', hat: 'band', hatCol: '#a02050', skin: '#c99a72', shape: 'heart', ey: 'phoenix', bw: 'blade', mt: 'thick', turn: 0.7 },
  안량: { beard: 'full', hat: 'helmet', hatCol: '#556', shape: 'square', ey: 'round', bw: 'angry', ns: 'broad', turn: -0.4, hv: 1 },
  문추: { beard: 'wild', hat: 'helmet', hatCol: '#665', shape: 'heavy', ey: 'fierce', bw: 'bushy', ns: 'bulb', turn: 0.8, hv: 2 },
  장합: { beard: 'goatee', hat: 'helmet', hatCol: '#4a6b8a', shape: 'long', ey: 'narrow', bw: 'blade', ns: 'hook', turn: 0.7, hv: 0 },
};
const SKINS = ['#f3d3b0', '#ecc299', '#e0b084', '#d4a070', '#c68f60', '#b57c50', '#d99c78'];
const HELMS = ['#7a1f1f', '#3d4f8a', '#556b2f', '#5a5a5a', '#8a6d1e', '#4a2a5a', '#2f4f4f'];

// 출신 갈래: 장수 명단(pool)으로 얼굴·머리·모자 모양을 정함 (아시아인이 아닌 장수가 아시아 관모를 쓰지 않게)
const STOCK = {
  euro: ['rome', 'frank', 'english', 'german', 'iberian', 'italian', 'slavic', 'magyar', 'nordic', 'byzantine', 'scottish', 'balkan', 'dutch'],
  mideast: ['persia', 'arab', 'turk', 'north_african'],
  india: ['india'],
  africa: ['west_african', 'east_african'],
  americas: ['americas'],
  steppe: ['steppe', 'jurchen', 'tibet'],
};
const STOCK_OF = Object.fromEntries(Object.entries(STOCK).flatMap(([k, v]) => v.map((p) => [p, k])));
export const stockOf = (g) => STOCK_OF[g.pool || String(g.id || '').split(':')[0]] || 'east';
const LOOKS = {
  euro: { skins: ['#f6dcc6', '#f0cfb2', '#e9c4a4', '#dfb592'], hair: ['#3b2a1e', '#6b4a2b', '#a87b4a', '#d6b46a', '#8a3b1e', '#1d1712'], helm: ['#8c8f96', '#6d7179', '#a3a7ad'], cloth: ['#2b4c7e', '#7a1f1f', '#3d5a3a', '#5a3d6b', '#6b5a2a'] },
  mideast: { skins: ['#d9aa7e', '#cf9c6e', '#c48f62', '#b98457'], hair: ['#120e0a', '#1d1712', '#2b1e14'], turban: ['#f2efe6', '#2e6b4f', '#7a1f1f', '#e0c068', '#2b4c7e'] },
  india: { skins: ['#b98457', '#a8744a', '#9a6a42', '#8c5e38'], hair: ['#120e0a', '#1d1712'], turban: ['#e07b24', '#c0392b', '#f2efe6', '#d9b44a', '#7a3b8f'] },
  africa: { skins: ['#7a4e2e', '#6a4226', '#5c3820', '#8a5a36'], hair: ['#0e0b08', '#1a1410'], band: ['#d9b44a', '#c0392b', '#2e6b4f', '#e07b24'] },
  americas: { skins: ['#c08356', '#b5764a', '#a86c42'], hair: ['#0e0b08', '#1a1410'], band: ['#c0392b', '#2e6b4f', '#d9b44a', '#2b7a9a'] },
  steppe: { skins: ['#e2b48a', '#d6a679', '#c99a6c'], hair: ['#1d1712', '#120e0a'], fur: ['#6b4a2b', '#4a3420', '#8a6a44', '#3a2a1a'] },
};

const military = (g) => g.war >= g.intel || g.war >= 70;
const WOMEN = /여왕|여제|축융|초선|손상향|히미코|잔 다르크|이사벨|엘리자베스|안나 콤네나|라크슈미|마르그레테|카히나|쯩 자매|측천무후|클레오파트라|예카테리나|테레지아/;
const woman = (n) => WOMEN.test(n || '');
export function lookOf(g) { const L = rawLook(g); return woman(g.name) ? { ...L, female: true, beard: 'none', brow: 'thin' } : L.age === 'young' ? { ...L, beard: 'none' } : L; }
function rawLook(g) {
  const h = (k) => hashStr(g.name, k);
  const st = stockOf(g), L = LOOKS[st];
  const pick = (arr, k) => arr[Math.floor(h(k) * arr.length)];
  if (L && !FAMOUS[g.name]) {
    const hair = pick(L.hair, 3);
    const base = { skin: pick(L.skins, 1), beard: ['none', 'stub', 'goatee', 'full', 'long'][Math.floor(h(2) * 5)], beardCol: hair, hairCol: hair, brow: g.war >= 85 ? 'wild' : 'thin', eyes: h(6) < 0.5 ? 'sharp' : 'calm', stock: st };
    if (st === 'euro') return { ...base, eyes: 'round', beard: ['none', 'stub', 'full', 'goatee', 'none'][Math.floor(h(2) * 5)], hat: / \d+세$|대제$|대왕$|^존 왕|여왕$/.test(g.name) ? 'king' : military(g) ? ['knight', 'kettle', 'coif', 'knight', 'bare', 'kettle', 'coif'][Math.floor(h(4) * 7)] : h(4) < 0.5 ? 'bare' : 'beret', hatCol: military(g) ? pick(L.helm, 5) : pick(L.cloth, 5), cloth: pick(L.cloth, 7) };
    if (st === 'mideast' || st === 'india') return { ...base, beard: ['full', 'long', 'goatee', 'full', 'stub'][Math.floor(h(2) * 5)], hat: military(g) && h(4) < 0.4 ? 'spike' : 'turban', tv: Math.floor(h(33) * 3), hatCol: pick(L.turban, 5) };
    if (st === 'africa') return { ...base, beard: ['none', 'stub', 'goatee', 'none'][Math.floor(h(2) * 4)], hat: h(4) < 0.5 ? 'band' : 'cap', hatCol: pick(L.band, 5) };
    if (st === 'americas') return { ...base, beard: 'none', hat: 'feather', hatCol: pick(L.band, 5) };
    if (st === 'steppe') return { ...base, beard: ['stub', 'goatee', 'none', 'full'][Math.floor(h(2) * 4)], hat: 'fur', hatCol: pick(L.fur, 5) };
  }
  const base = {
    skin: SKINS[Math.floor(h(1) * SKINS.length)],
    beard: ['none', 'stub', 'goatee', 'full', 'long'][Math.floor(h(2) * 5)],
    beardCol: '#1d1712',
    hat: military(g) ? (h(4) < 0.75 ? 'helmet' : 'band') : h(4) < 0.6 ? 'scholar' : 'hood',
    hatCol: military(g) ? HELMS[Math.floor(h(5) * HELMS.length)] : ['#222', '#2b4c7e', '#4a3b2a', '#5a1e1e'][Math.floor(h(5) * 4)],
    brow: g.war >= 85 ? 'wild' : 'thin',
    eyes: h(6) < 0.5 ? 'sharp' : 'calm',
  };
  return { ...base, ...(FAMOUS[g.name] ? { beardCol: '#1d1712', famous: true, ...FAMOUS[g.name] } : {}) };
}

// ───────── 채색 초상화 붓 (240×240 화폭 기준) ─────────
const TAU = Math.PI * 2, INK = (a = 1) => `rgba(38,20,14,${a})`;
const rgbOf = (h) => { if (h.length === 4) h = '#' + [...h.slice(1)].map((c) => c + c).join(''); const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const tone = (v, k = 1, a = 1) => `rgba(${v.map((x) => Math.min(255, (x * k) | 0)).join(',')},${a})`;
const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function rngOf(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
// 얼굴 골격 비틀기: 같은 붓질이라도 점의 자리를 장수의 골격대로 옮겨 그림 (warp가 있을 때만)
let warp = null;
const P2 = typeof CanvasRenderingContext2D === 'undefined' ? null : CanvasRenderingContext2D.prototype;
function bend(c, f) {
  warp = f; if (!f) { for (const k of ['moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'ellipse']) delete c[k]; return; }
  c.moveTo = (x, y) => { const p = f(x, y); P2.moveTo.call(c, p[0], p[1]); }; c.lineTo = (x, y) => { const p = f(x, y); P2.lineTo.call(c, p[0], p[1]); };
  c.quadraticCurveTo = (a, b, x, y) => { const p = f(a, b), q = f(x, y); P2.quadraticCurveTo.call(c, p[0], p[1], q[0], q[1]); };
  c.bezierCurveTo = (a, b, d, e, x, y) => { const p = f(a, b), q = f(d, e), t = f(x, y); P2.bezierCurveTo.call(c, p[0], p[1], q[0], q[1], t[0], t[1]); };
  c.arc = (x, y, ...o) => { const p = f(x, y); P2.arc.call(c, p[0], p[1], ...o); }; c.ellipse = (x, y, ...o) => { const p = f(x, y); P2.ellipse.call(c, p[0], p[1], ...o); };
}
const table = (T) => (y) => { let i = 0; while (i < T.length - 2 && y > T[i + 1][0]) i++; const [a, u] = T[i], [b, v] = T[i + 1], t = Math.max(0, Math.min(1, (y - a) / (b - a))); return u + (v - u) * t * t * (3 - 2 * t); };
// 붓질: 점들을 부드럽게 잇고 끝으로 갈수록 가늘어지는 획
function br(c, pts, w0, w1, col, mid = 1) {
  const P = [], N = pts.length - 1;
  for (let i = 0; i < N; i++) { const a = pts[i ? i - 1 : 0], b = pts[i], d = pts[i + 1], e = pts[Math.min(N, i + 2)]; for (let k = 0; k < 6; k++) { const t = k / 6, t2 = t * t, t3 = t2 * t, f = (j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t3); P.push([f(0), f(1)]); } }
  P.push(pts[N]); const A = [], B = [], m = Math.max(w0, w1) * 0.5 * mid;
  P.forEach((p, i) => { const q = P[Math.min(P.length - 1, i + 1)], o = P[i ? i - 1 : 0], x = o[1] - q[1], y = q[0] - o[0], l = Math.hypot(x, y) || 1, t = i / (P.length - 1), w = (w0 + (w1 - w0) * t + Math.sin(t * Math.PI) * m) / 2 / l; A.push([p[0] + x * w, p[1] + y * w]); B.push([p[0] - x * w, p[1] - y * w]); });
  c.fillStyle = col; c.beginPath(); A.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); for (let i = B.length - 1; i >= 0; i--) c.lineTo(B[i][0], B[i][1]); c.fill();
}
// 번진 얼룩: 아이폰 사파리는 캔버스 흐림(filter)이 없어서 번짐 색으로 만듦
function blob(c, x, y, rx, ry, col, bl, rot = 0) {
  const X = rx + bl * 1.5, Y = ry + bl * 1.5, g = c.createRadialGradient(0, 0, 0, 0, 0, 1), k = Math.max(0, 1 - (bl * 2.6) / Math.min(X, Y));
  const [, v, a] = col.match(/^rgba\((.*),([^,]*)\)$/), at = (q) => `rgba(${v},${a * q})`; g.addColorStop(0, col); g.addColorStop(k, col); g.addColorStop(k + (1 - k) * 0.35, at(0.72)); g.addColorStop(k + (1 - k) * 0.7, at(0.22)); g.addColorStop(1, at(0));
  if (warp) [x, y] = warp(x, y);
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(X, Y); c.fillStyle = g; c.beginPath(); P2.arc.call(c, 0, 0, 1, 0, TAU); c.fill(); c.restore();
}
let grain = null;
function grainOf() { if (!grain) { const r = rngOf('비단'); grain = document.createElement('canvas'); grain.width = grain.height = 120; const x = grain.getContext('2d'), d = x.createImageData(120, 120); for (let i = 0; i < 14400; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = r() * 255; d.data[i * 4 + 3] = 18; } x.putImageData(d, 0, 0); } return grain; }
const ROBES = ['#5c1a1c', '#22406b', '#2f5a42', '#4a2f5c', '#6b4a22', '#3a3f4a', '#7a5a2a', '#d0c6b0'];
// 얼굴 골격: [눈 옆 폭, 광대 폭, 턱 폭, 턱끝 폭, 턱 길이, 볼 꺼짐]
const SHAPE = { oval: [1, 1, 0.97, 1, 0, 0], square: [1.03, 1.05, 1.17, 1.4, -1, 0.1], long: [0.95, 0.93, 0.93, 1.05, 11, 0.25], round: [1.05, 1.12, 1.1, 1.1, -8, 0], gaunt: [1.03, 1, 0.82, 0.95, 6, 0.9], heart: [1.04, 1.03, 0.87, 0.75, 2, 0.1], heavy: [1.05, 1.14, 1.22, 1.35, 3, 0], wedge: [1.06, 1.08, 0.92, 1.25, 4, 0.5] };
// 눈: [꼬리 높이, 뜬 정도, 크기]
const EYES = { phoenix: [-3.8, 3.2, 1.08], narrow: [-1.5, 2.6, 1], calm: [-0.8, 4, 1], fierce: [-3, 4.4, 1.05], round: [0.2, 4.8, 0.98], droop: [2.4, 3.6, 1.02], big: [-1, 5.6, 1.14], slit: [-3, 1.9, 1.1], small: [-0.5, 3.2, 0.8] };
// 눈썹: [안쪽 높이, 바깥 높이, 휨, 굵기, 털 수, 길이]
const BROWS = { angry: [104.5, 95, 1, 5.5, 48, 27], blade: [102, 92, 1, 3, 40, 27], flat: [100, 99, 0.6, 4.6, 44, 25], arch: [102, 99, 5.5, 2, 30, 26], sad: [98, 102.5, 2, 3, 32, 24], short: [101, 98, 1.5, 5, 30, 17], thin: [101.5, 98, 3, 1.2, 24, 25], bushy: [101, 97, 2, 7, 58, 29] };
// 코: [폭, 길이, 매부리, 콧방울]
const NOSES = { straight: [0.92, 0, 0, 0], broad: [1.45, 1, 0, 1], hook: [1.05, 3.5, 1, 0.2], small: [0.8, -3.5, 0, 0], bulb: [1.25, 2, 0, 1.5], long: [0.95, 4.5, 0.4, 0] };
// 입: [폭, 꼬리, 두께, 높이]
const MOUTHS = { firm: [1, 0.4, 0, 0], wide: [1.3, -0.8, 0.6, 0.5], small: [0.76, 0, 0.8, -1], frown: [1.08, 2.4, -0.5, 0.5], smile: [1.12, -2.4, 0.3, 0], thick: [1.05, 0.4, 2.6, 0.5] };
const METAL = new Set(['helmet', 'pheasant', 'knight', 'spike', 'kettle', 'coif']), MAIL = new Set(['knight', 'spike', 'kettle', 'coif']);
const ORIENT = new Set(['east', 'steppe']);

// 초상 한 장 그리기 (가운데 x,y, 반지름 r). ring은 나라 색
export function drawPortrait(ctx, x, y, r, g, ring = '#fff', tiny = false) {
  const c = ctx, L = lookOf(g), R = rngOf(g.name), h = (k) => hashStr(g.name, k), st = L.stock || 'east';
  const wide = r > 150, Z = tiny ? 68 : wide ? 112 : 86, CY = tiny ? 113 : wide ? 119 : 110, k0 = r / Z, few = r < 70 ? 0.62 : 1; // 작은 그림은 얼굴이 크게 보이도록 바짝 당기고, 큰 그림은 어깨까지
  c.save(); c.translate(x, y); c.scale(k0, k0); c.translate(-120, -CY); c.lineJoin = 'round';
  c.save(); c.beginPath(); c.arc(120, CY, Z, 0, TAU); c.clip();
  const big = (Z + 2) * 2, x0 = 120 - Z - 2, y0 = CY - Z - 2;
  const bg = c.createRadialGradient(94, 74, 8, 120, CY, Z * 1.2); const bk = tiny ? ['#e6d3a4', '#c9ae78', '#9c8050'] : wide ? ['#8a7350', '#4b3b28', '#1c140d'] : ['#a88d62', '#6d583b', '#33261a']; bg.addColorStop(0, bk[0]); bg.addColorStop(0.55, bk[1]); bg.addColorStop(1, bk[2]); c.fillStyle = bg; c.fillRect(x0, y0, big, big);
  // 생김새: 이름마다 조금씩 다름
  const sk = rgbOf(L.skin), hc = mixc(rgbOf(L.hatCol || '#4a3b2a'), [84, 70, 56], 0.22), fem = L.female, old = L.age === 'old' || (!L.age && !L.famous && !fem && h(21) < 0.16), hair0 = old ? [200, 192, 178] : rgbOf(L.hairCol || '#1c1411'), bc = old ? [214, 208, 196] : rgbOf(L.beardCol || '#1d1712');
  const lum = sk[0] * 0.3 + sk[1] * 0.59 + sk[2] * 0.11, dark = lum < 120, metal = METAL.has(L.hat), orient = ORIENT.has(st);
  const of = (T, k, names) => { const a = names || Object.keys(T); return a[Math.floor(h(k) * a.length)]; }, soft = fem || L.age === 'young', fierce = L.brow === 'wild';
  const shape = L.shape || of(SHAPE, 23, fem ? ['oval', 'heart', 'round', 'long'] : st === 'steppe' ? ['round', 'square', 'heavy', 'wedge', 'round', 'gaunt'] : null), [sw0, sw1, sw2, sw3, chinY, hollow] = SHAPE[shape];
  const eye = L.ey || of(EYES, 28, fem ? ['calm', 'big', 'phoenix', 'round'] : st === 'euro' ? ['round', 'droop', 'big', 'small', 'narrow', 'fierce'] : fierce ? ['fierce', 'big', 'phoenix', 'fierce', 'slit', 'round'] : ['phoenix', 'narrow', 'calm', 'droop', 'slit', 'small', 'round', 'big', 'calm']);
  const bw = BROWS[L.bw || of(BROWS, 26, fem ? ['arch', 'thin', 'blade'] : fierce ? ['angry', 'bushy', 'blade', 'angry', 'short', 'flat'] : null)], ns = NOSES[L.ns || of(NOSES, 24, fem ? ['straight', 'small'] : st === 'africa' ? ['broad', 'bulb', 'broad', 'straight'] : st === 'euro' || st === 'mideast' ? ['hook', 'long', 'straight', 'hook', 'bulb', 'straight'] : null)], mt = MOUTHS[L.mt || of(MOUTHS, 27, fem ? ['small', 'smile', 'thick'] : fierce ? ['frown', 'wide', 'firm', 'thick'] : null)];
  const w = (fem ? 0.9 : 0.95 + h(22) * 0.08), nose = ns[0] * (0.94 + h(35) * 0.12), jit = (k, a) => (h(k) - 0.5) * 2 * a, turn = L.turn ?? (h(36) < 0.18 ? 0 : (h(37) < 0.5 ? -1 : 1) * (0.35 + h(38) * 0.65)), tilt = jit(39, 0.045);
  const eyeY = jit(25, 2.6), noseY = eyeY * 0.5 + ns[1] + jit(40, 1.2), mouthY = noseY * 0.7 + mt[3] + jit(41, 1.6), eyeGap = jit(42, 2.4), kChin = chinY + jit(30, 2.5) + Math.max(0, mouthY) * 0.8;
  const YS = table([[90, 0], [102, eyeY + jit(43, 1.5)], [113, eyeY], [137, noseY], [150, mouthY], [168, kChin], [240, kChin]]), WS = table([[88, 1], [108, sw0], [126, sw1], [148, sw2], [166, sw3], [205, 1]]);
  const ct = Math.cos(tilt), sn = Math.sin(tilt), skew = (px, py) => { const u = (px - 120) / 46, d = Math.abs(u) < 1 ? Math.cos((u * Math.PI) / 2) : 0; const nx = (px - 120) * WS(py) + turn * 7.5 * d * (py < 60 ? 0.6 : 1), ny = py + YS(py) - 160; return [120 + nx * ct - ny * sn, 160 + nx * sn + ny * ct]; };
  const robe = rgbOf(L.cloth || (metal || st !== 'east' ? L.hatCol || '#5a4a3a' : ROBES[Math.floor(h(44) * ROBES.length)]));
  const X = (v) => 120 + v * w, out = (lw = 1.5) => { c.strokeStyle = INK(0.9); c.lineWidth = lw; c.stroke(); }, gold = '#cfa24e', gold2 = '#7c561f';
  const path = (f, fill, line = true) => { c.beginPath(); f(); c.closePath(); c.fillStyle = fill; c.fill(); if (line) out(line === true ? 1.5 : line); };
  const goldBar = () => { const q = c.createLinearGradient(78, 0, 162, 0); q.addColorStop(0, gold); q.addColorStop(0.3, '#f2d58c'); q.addColorStop(1, gold2); return q; };
  const cloth = (v, a, b) => { const q = c.createLinearGradient(80, 40, 162, 90); q.addColorStop(0, tone(v, a)); q.addColorStop(0.45, tone(v)); q.addColorStop(1, tone(v, b)); return q; };
  const strand = (v, lo = 0.7, up = 0.9, a = 0.8) => tone(v, lo + R() * up, a), light = (v) => v[0] + v[1] + v[2] > 420;
  // 뒷머리 (긴 머리)
  const longHair = fem || L.hat === 'feather' || (st === 'euro' && !MAIL.has(L.hat) && h(29) < 0.45);
  if (longHair) { path(() => { c.moveTo(X(-34), 70); c.bezierCurveTo(X(-54), 100, X(-50), 150, X(-46), fem ? 196 : 172); c.lineTo(X(46), fem ? 196 : 172); c.bezierCurveTo(X(50), 150, X(54), 100, X(34), 70); }, tone(hair0, 0.75), 1.2); for (const s of [-1, 1]) for (let i = 0; i < 26 * few; i++) { const t = R(); br(c, [[X(s * (32 + t * 8)), 84], [X(s * (38 + t * 12)), 120], [X(s * (34 + t * 13)), (fem ? 194 : 170) - R() * 8]], 1.4, 0.4, strand(hair0, 0.6, 1.1), 0.4); } }
  // 어깨와 옷
  const sg = c.createLinearGradient(20, 170, 220, 230); sg.addColorStop(0, tone(robe, 1.3)); sg.addColorStop(0.6, tone(robe, 0.85)); sg.addColorStop(1, tone(robe, 0.45));
  c.beginPath(); c.moveTo(96, 166); c.bezierCurveTo(80, 182, 34, 184, 14, 214); c.lineTo(6, 250); c.lineTo(234, 250); c.lineTo(226, 214); c.bezierCurveTo(206, 184, 160, 182, 144, 166); c.closePath(); c.fillStyle = sg; c.fill(); c.save(); c.clip();
  if (metal && MAIL.has(L.hat)) { // 사슬 갑옷
    c.fillStyle = '#6c6a66'; c.globalAlpha = 0.85; c.fillRect(0, 160, 240, 60); c.globalAlpha = 1;
    for (let yy = 170; yy < 204; yy += 4.6) for (let xx = 30 + ((yy * 10) % 2 ? 0 : 3); xx < 212; xx += 6) { c.beginPath(); c.arc(xx + (((yy - 170) / 4.6) & 1) * 3, yy, 2.6, 0.2, Math.PI - 0.2); c.strokeStyle = xx < 120 ? 'rgba(214,208,196,.75)' : 'rgba(120,114,104,.7)'; c.lineWidth = 1.1; c.stroke(); }
    path(() => { c.moveTo(70, 184); c.quadraticCurveTo(120, 214, 170, 184); c.lineTo(180, 250); c.lineTo(60, 250); }, sg); br(c, [[70, 184], [120, 206], [170, 184]], 2.5, 2.5, gold, 0);
  } else if (metal) { // 비늘 갑옷
    for (let yy = 175; yy < 236; yy += 11) for (let xx = 4 + (((yy - 175) / 11) % 2) * 7; xx < 240; xx += 14) { const l = 1.35 - (xx / 240) * 0.85; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + 12, yy); c.lineTo(xx + 12, yy + 8); c.quadraticCurveTo(xx + 6, yy + 14, xx, yy + 8); c.closePath(); c.fillStyle = `rgba(${(128 * l) | 0},${(108 * l) | 0},${(72 * l) | 0},.9)`; c.fill(); c.strokeStyle = INK(0.7); c.lineWidth = 0.9; c.stroke(); c.strokeStyle = 'rgba(255,240,200,.28)'; c.beginPath(); c.moveTo(xx + 1, yy + 1); c.lineTo(xx + 11, yy + 1); c.stroke(); }
    for (const s of [-1, 1]) { const S = (v) => 120 + s * v; path(() => { c.moveTo(S(34), 176); c.quadraticCurveTo(S(76), 174, S(108), 212); c.lineTo(S(112), 234); c.quadraticCurveTo(S(76), 202, S(36), 194); }, tone(hc, s < 0 ? 1.25 : 0.7), false); br(c, [[S(34), 176], [S(76), 179], [S(108), 212]], 2, 3, 'rgba(206,164,84,.95)'); br(c, [[S(36), 195], [S(78), 205], [S(112), 235]], 2, 2.5, 'rgba(150,108,46,.95)'); }
  } else for (const [a, b, e] of [[60, 188, 44], [44, 194, 24], [178, 190, 198], [194, 198, 216]]) br(c, [[a, b], [(a + e) / 2 + 3, b + 22], [e, 250]], 1, 4, INK(0.4));
  blob(c, 120, 176, 44, 14, 'rgba(10,6,4,.55)', 7); c.restore();
  // 목과 깃
  path(() => { c.moveTo(101, 140); c.lineTo(98, 178); c.quadraticCurveTo(120, 200, 142, 178); c.lineTo(139, 140); }, tone(sk, 0.72), false);
  if (orient) {
    const col = (a, b, q, cc) => path(() => { c.moveTo(...a); c.lineTo(...b); c.lineTo(b[0] + q[0], b[1] + q[1]); c.lineTo(a[0] + q[0], a[1] + q[1]); }, cc, 1.2);
    col([143, 164], [104, 220], [13, 6], 'rgb(181,171,152)'); col([97, 164], [138, 224], [-13, 6], 'rgb(235,225,202)'); col([90, 168], [126, 234], [-11, 6], tone(metal ? hc : robe, 0.6));
    if (st === 'steppe') for (const s of [-1, 1]) for (let i = 0; i < 46 * few; i++) { const t = R(); br(c, [[120 + s * (22 + t * 44), 168 + t * 16], [120 + s * (26 + t * 46) + R() * 5, 176 + t * 18]], 2.4, 0.4, strand(hc, 0.6, 1)); }
  } else if (metal) { path(() => { c.moveTo(X(-34), 140); c.quadraticCurveTo(X(-40), 176, 78, 188); c.quadraticCurveTo(120, 206, 162, 188); c.quadraticCurveTo(X(40), 176, X(34), 140); c.quadraticCurveTo(120, 190, X(-34), 140); }, '#5d5b57'); }
  else if (st === 'euro') { path(() => { c.moveTo(92, 170); c.quadraticCurveTo(120, 188, 148, 170); c.lineTo(158, 180); c.quadraticCurveTo(120, 206, 82, 180); }, '#dcd2bc', 1.2); br(c, [[82, 181], [120, 201], [158, 181]], 2, 2, gold, 0); }
  else { br(c, [[90, 176], [120, 196], [150, 176]], 4, 4, gold2, 0); br(c, [[90, 175], [120, 194], [150, 175]], 2, 2, '#f0d08a', 0); if (st !== 'mideast') for (let i = 0; i < 9; i++) { const t = i / 8, u = 1 - t; c.beginPath(); c.arc(92 * u + 148 * t, 180 + Math.sin(t * Math.PI) * 14, 3, 0, TAU); c.fillStyle = i % 2 ? '#a8261c' : st === 'americas' ? '#3b9a8c' : '#e0b45a'; c.fill(); out(0.8); } }
  // 귀·얼굴 (여기부터 골격대로)
  bend(c, skew);
  if (!longHair) for (const s of [-1, 1]) { c.beginPath(); c.ellipse(X(s * 37), 119 + ((L.ears || 1) - 1) * 12, 6 * (L.ears || 1), 13 * (L.ears || 1), s * 0.12, 0, TAU); c.fillStyle = tone(sk, s < 0 ? 0.95 : 0.68); c.fill(); br(c, [[X(s * 39), 108], [X(s * 43), 117], [X(s * 38), 131]], 1, 1.2, INK(0.7)); }
  const jaw = 0, jx = 29, cy = 168;
  c.beginPath(); c.moveTo(X(-36), 96); c.bezierCurveTo(X(-39), 118, X(-37 - jaw * 0.3), 134, X(-jx), 148); c.bezierCurveTo(X(-21 - jaw * 0.6), 160, X(-11), cy, X(1), cy); c.bezierCurveTo(X(13), cy, X(22 + jaw * 0.6), 160, X(jx), 148); c.bezierCurveTo(X(37 + jaw * 0.3), 134, X(39), 118, X(36), 96); c.bezierCurveTo(X(34), 60, X(-34), 60, X(-36), 96); c.closePath();
  const fg = c.createLinearGradient(84, 90, 158, 140); fg.addColorStop(0, tone(sk, 1.1)); fg.addColorStop(0.5, tone(sk)); fg.addColorStop(1, tone(sk, 0.64)); c.fillStyle = fg; c.fill(); c.save(); c.clip();
  const sh = (a) => tone([sk[0] * 0.5, sk[1] * 0.36, sk[2] * 0.32], 1, a * (fem ? 0.65 : 1)), lit = (a) => `rgba(255,240,212,${dark ? a * 0.55 : a})`;
  blob(c, X(35), 128, 11, 38, sh(0.65), 7); blob(c, X(-38), 132, 6, 30, sh(0.4), 5); blob(c, 120, 86, 42, 10, sh(0.75), 6);
  for (const s of [-1, 1]) { blob(c, X(s * 16), 108, 11, 5.5, sh(0.6), 3.5); blob(c, X(s * 25), 139, 6, 13, sh(Math.min(1, (s < 0 ? 0.35 : 0.55) * (old ? 1.3 : 1) * (soft ? 0.55 : 0.8 + hollow))), 5, s * 0.5); blob(c, X(s * 21), 126, 8, 4, `rgba(214,92,62,${fem ? 0.32 : dark ? 0.1 : 0.2})`, 4); }
  blob(c, X(5), 124, 3.5, 13, sh(0.55), 2.5); blob(c, 120, 157, 9, 2.5, sh(0.55), 2.5); blob(c, 120, 139, 8, 2, sh(0.6), 1.8); blob(c, X(-2), 122, 2.2, 13, lit(0.5), 2); blob(c, X(-20), 124, 6, 3.5, lit(0.35), 3); blob(c, X(-6), 94, 14, 4, lit(0.25), 4); blob(c, X(-2), 163, 7, 3, lit(0.22), 2.5);
  if (L.beard === 'stub') { blob(c, 120, 158, 24, 12, tone(bc, 1, 0.42), 6); }
  c.restore();
  br(c, [[X(-36), 98], [X(-38), 122], [X(-jx), 148], [X(-13), cy - 3], [X(0), cy]], 1.4, 1.2, INK(0.85), 0.8); br(c, [[X(36), 98], [X(38), 122], [X(jx), 148], [X(13), cy - 3], [X(0), cy]], 1.8, 1.2, INK(0.9), 1);
  // 눈
  const [E0, E1, eS] = EYES[eye], EY = 112, hE = E1 * (fem ? 1.15 : 1), iris = st === 'euro' ? ['#4a6f86', '#4d6b48', '#3a2314'][Math.floor(h(31) * 3)] : '#2a170d', brow = old ? [206, 200, 188] : L.hairCol ? mixc(hair0, [38, 20, 14], 0.35) : [38, 20, 14];
  for (const s of [-1, 1]) {
    const e = (k) => X(s * (17 + (k - 17) * eS + eyeGap)), o = EY + E0;
    if (L.patch && s < 0) { c.beginPath(); c.moveTo(e(6), 106); c.quadraticCurveTo(e(17), 99, e(29), 106); c.quadraticCurveTo(e(28), 121, e(17), 124); c.quadraticCurveTo(e(7), 120, e(6), 106); const p = c.createLinearGradient(90, 100, 115, 124); p.addColorStop(0, '#4a3a2c'); p.addColorStop(1, '#120c08'); c.fillStyle = p; c.fill(); c.strokeStyle = 'rgba(180,140,80,.6)'; c.lineWidth = 0.9; c.stroke(); br(c, [[e(6), 106], [e(-14), 92], [e(-34), 84]], 2.4, 2.4, '#17100b', 0); br(c, [[e(29), 107], [e(37), 112]], 2.4, 2.4, '#17100b', 0); continue; }
    c.save(); c.beginPath(); c.moveTo(e(8), EY + 1.5); c.quadraticCurveTo(e(16), EY - hE - 1, e(27), o); c.quadraticCurveTo(e(18), EY + hE, e(8), EY + 1.5); c.closePath(); c.fillStyle = '#dccbb2'; c.fill(); c.clip(); c.beginPath(); c.arc(e(17), EY - 0.3, 3.7, 0, TAU); c.fillStyle = iris; c.fill(); c.beginPath(); c.arc(e(17), EY - 0.3, 1.9, 0, TAU); c.fillStyle = '#070403'; c.fill(); c.fillStyle = 'rgba(20,8,4,.4)'; { const q = skew(e(17), EY); c.fillRect(q[0] - 20, q[1] - hE - 3, 40, hE * 0.7 + 1); } c.restore();
    c.beginPath(); c.arc(e(17) - 1.3, EY - 1.7, 0.95, 0, TAU); c.fillStyle = 'rgba(255,250,235,.95)'; c.fill();
    br(c, [[e(7), EY + 2.2], [e(12), EY - hE * 0.6], [e(18), EY - hE * 0.75], [e(25), o - 0.5], [e(31), o - (fem ? 3.6 : 2.2)]], 1.2, 0.5, INK(1), fem ? 2.1 : 1.6); br(c, [[e(10), EY + 2.3], [e(18), EY + hE * 0.75], [e(26), o + 1]], 0.5, 0.7, INK(0.6), 0.5); br(c, [[e(9), EY - hE - 1.5], [e(17), EY - hE - 3.7], [e(28), o - 4]], 0.5, 0.6, INK(0.5), 0.5);
    if (!fem) br(c, [[e(11), EY + 7], [e(18), EY + 9], [e(25), EY + 7]], 0.3, 0.4, INK(0.32), 0.8);
    if (old) { br(c, [[e(10), EY + 10], [e(18), EY + 13], [e(26), EY + 10]], 0.4, 0.4, INK(0.4), 0.8); for (const d of [-3, 1, 5]) br(c, [[e(30), EY + d * 0.6], [e(36), EY + d * 1.5]], 0.7, 0.3, INK(0.4), 0); }
    if (eye === 'droop' || eye === 'slit') br(c, [[e(8), EY - hE - 2.5], [e(18), EY - hE - 4], [e(29), o - 2]], 0.6, 1.1, INK(0.55), 0.8); // 두꺼운 눈꺼풀
    const n = Math.round(bw[4] * (few < 1 ? 0.75 : 1)); // 눈썹은 털 한 올씩
    for (let i = 0; i < n; i++) { const t = i / n, bx = 6 + eyeGap * 0.6 + t * (bw[5] - 1), by = bw[0] + (bw[1] - bw[0]) * t - Math.sin(t * 3) * bw[2] + (R() - 0.5) * bw[3] * (1 - t * 0.55), up = (bw[0] - bw[1]) * 0.3; br(c, [[X(s * bx), by + 1.4], [X(s * (bx + 3)), by - 0.6], [X(s * (bx + 7)), by - up - 0.6]], few < 1 ? 1.4 : 1.1, 0.2, tone(brow, 1, 0.85), 0.4); }
  }
  if (!soft && (bw === BROWS.angry || bw === BROWS.bushy || eye === 'narrow')) for (const s of [-1, 1]) br(c, [[X(s * 3), 99], [X(s * 3.5), 107]], 0.8, 0.5, INK(0.55), 0.6);
  // 코·주름·입
  const sd = turn > 0.15 ? 1 : -1, hk = ns[2] * 3.5, al = ns[3]; // 콧대는 고개를 돌린 쪽에
  br(c, [[X(sd * 5), 107], [X(sd * (3.6 + hk * 0.5)), 116], [X(sd * (5 * nose + hk)), 125], [X(sd * 9 * nose), 133], [X(sd * 7 * nose), 137.5]], 0.4, 1.2, INK(0.62), 0.4); br(c, [[X(-sd * 8.6 * nose), 131.5], [X(-sd * 9.4 * nose), 136], [X(-sd * 5), 138]], 0.9, 0.7, INK(0.6), 0.5); br(c, [[X(-4 * nose), 138], [X(0), 140 + al * 0.6], [X(4.6 * nose), 138]], 0.9, 0.9, INK(0.75), 0.6);
  for (const q of [-1, 1]) br(c, [[X(q * 2.4 * nose), 137.4], [X(q * 5 * nose), 136.6]], 1.3, 0.7, INK(0.6), 0.3); if (al) { blob(c, X(-1), 134, 4 * nose, 3, 'rgba(206,92,64,.28)', 2); blob(c, X(-2), 131.5, 1.8, 1.4, lit(0.55), 1.2); } if (hk) blob(c, X(-sd), 121, 2.4, 3, lit(0.4), 1.6);
  if (!soft && (old || hollow > 0.4 || h(49) < 0.45)) for (const s of [-1, 1]) br(c, [[X(s * 11 * nose), 133], [X(s * 17), 142], [X(s * 18), 151]], 0.5, 0.4, INK(old || hollow > 0.4 ? 0.6 : 0.34), 0.9);
  if (!soft && hollow > 0.4) for (const s of [-1, 1]) br(c, [[X(s * 33), 127], [X(s * 27), 135], [X(s * 23), 146]], 0.3, 0.8, INK(0.3), 1); // 꺼진 볼
  if (shape === 'heavy') br(c, [[X(-15), 164], [X(0), 171.5], [X(15), 164]], 0.4, 0.4, INK(0.45), 1.2); if (shape === 'square' && !fem) br(c, [[X(0), 159], [X(0.5), 164]], 0.9, 0.4, INK(0.35), 0.4);
  if (old) for (const yy of [84, 89, 94]) br(c, [[X(-20), yy + 1], [X(0), yy - 1], [X(20), yy + 1]], 0.3, 0.4, INK(0.4), 1);
  const lw = ((st === 'africa' ? 12.5 : 11) - (fem ? 1.5 : 0)) * mt[0], full = (st === 'africa' ? 2 : fem ? 1.4 : 0) + mt[2], mo = mt[1]; c.beginPath(); c.moveTo(X(-lw), 149 + mo); c.quadraticCurveTo(X(-4), 145 - full, X(0), 147 - full * 0.6); c.quadraticCurveTo(X(4), 145 - full, X(lw), 149 + mo); c.quadraticCurveTo(X(0), 155.5 + full - mo * 0.6, X(-lw), 149 + mo); c.fillStyle = fem ? 'rgba(168,44,40,.85)' : dark ? 'rgba(92,40,34,.75)' : 'rgba(140,58,44,.72)'; c.fill();
  br(c, [[X(-lw - 1.5), 149 + mo], [X(-5), 148.6], [X(0), 149.3], [X(5), 148.6], [X(lw + 1.5), 149 + mo]], 0.6, 0.6, INK(0.95), 1.4);
  // 수염은 올올이
  const pale = light(bc), hair = (a, b, d, e, q, al = 0.8, ww = 1.2) => { const k = 0.7 + R() * 0.9; br(c, [[a, b], [(a + d) / 2 + q, (b + e) / 2], [d, e]], few < 1 ? ww * 1.35 : ww, 0.2, tone(bc, pale ? Math.min(1.15, k) : k, al), 0.5); };
  const mus = (len, drop, n = 26) => { for (const s of [-1, 1]) for (let i = 0; i < n * few; i++) { const t = R(); hair(X(s * (1 + t * 9)), 144 + R() * 1.5, X(s * (9 + t * len)), 146 + drop * (0.5 + t * 0.6) + R() * 3, s * 3, 0.85); } };
  const chin = (ww, yy, len, n, sp) => { for (let i = 0; i < n * few; i++) { const u = R() * 2 - 1; hair(X(u * ww), yy - u * u * (ww > 20 ? 26 : 4) + R() * 4, X(u * ww * sp + (R() - 0.5) * 5), yy + len * (1 - u * u * 0.45) * (0.75 + R() * 0.3), u * 4, 0.75, 1.5); } };
  const under = (yy, a, b, q) => blob(c, 120, yy, a, b, tone(bc, 1, q), 6);
  const tips = (u) => { for (const s of [-1, 1]) for (let i = 0; i < 16 * few; i++) { const t = R(); br(c, [[X(s * (2 + t * 8)), 144 + t], [X(s * 15), 147 + t * 2], [X(s * (21 + t * 2)), 142 - u - t * 2]], few < 1 ? 1.5 : 1.1, 0.3, strand(bc, 0.7, 0.6, 0.85), 0.5); } }; // 끝이 올라간 콧수염
  const mk = Math.floor(h(50) * 4), jawline = (n) => { for (const s of [-1, 1]) for (let i = 0; i < n * few; i++) { const t = R(), a = X(s * (35 - t * 14)), b = 120 + t * 40; hair(a, b, X(s * (34 - t * 15)), b + 9 + R() * 4, s, 0.7, 1.3); } };
  if (L.beard === 'stub') { if (mk === 0) mus(9, 3, 20); else if (mk === 1) tips(1); else if (mk === 2) { jawline(60); mus(7, 2, 14); } else chin(6, 162, 9, 40, 0.7); }
  if (L.beard === 'goatee') { if (mk === 0) { mus(12, 6); chin(7, 161, 22, 70, 0.5); } else if (mk === 1) { mus(13, 17); chin(9, 161, 32, 90, 0.55); } else if (mk === 2) { tips(3); chin(8, 160, 16, 70, 0.3); } else { mus(10, 24, 16); chin(5, 162, 40, 46, 0.6); for (const s of [-1, 1]) for (let i = 0; i < 18 * few; i++) hair(X(s * (27 + R() * 4)), 146 + R() * 5, X(s * (24 + R() * 5)), 178 + R() * 10, s * 2, 0.75, 1.3); } }
  if (L.beard === 'full') { under(163, 27, 10, 0.6); chin(33, 160, mk === 1 ? 13 : 21, 400, mk === 2 ? 1.05 : 0.88); if (mk === 3) tips(2); else mus(13, 7); }
  if (L.beard === 'long') { under(178, 20, 26, 0.65); if (mk === 1 && !L.famous) { chin(20, 162, 62, 260, 0.35); mus(12, 10); } else if (mk === 2 && !L.famous) { chin(31, 161, 42, 340, 0.8); tips(1); } else { chin(29, 162, 58, 320, 0.62); mus(16, 26); } }
  if (L.beard === 'wild') { under(164, 32, 14, 0.7); chin(36, 160, 30, 430, 1.22); mus(20, 4, 34); }
  if (['full', 'long', 'wild'].includes(L.beard)) br(c, [[X(-7), 152], [X(0), 153.5], [X(7), 152]], 1, 1, 'rgba(150,66,50,.7)', 1);
  // 옆머리
  for (const s of [-1, 1]) for (let i = 0; i < 26 * few; i++) { const t = R(); br(c, [[X(s * (30 + t * 8)), 80 + R() * 6], [X(s * (35 + t * 3)), 98], [X(s * (34 + t * 4)), 108 + R() * 11]], 1.4, 0.2, strand(hair0, 0.75, old ? 0.35 : 0.5), 0.3); }
  if (military(g) && !fem && !L.famous && h(45) < 0.16) { const q = h(46) < 0.5 ? -1 : 1; br(c, [[X(q * 27), 100], [X(q * 24), 116], [X(q * 19), 136]], 1.6, 0.8, 'rgba(120,48,38,.7)', 0.4); br(c, [[X(q * 27) - 1, 100], [X(q * 24) - 1, 116], [X(q * 19) - 1, 136]], 0.6, 0.4, 'rgba(255,214,190,.55)', 0.4); } // 칼자국
  if (!old && h(47) < 0.1) { c.beginPath(); c.arc(X(h(48) < 0.5 ? -20 : 14), h(48) < 0.5 ? 138 : 155, 1.3, 0, TAU); c.fillStyle = 'rgba(40,18,12,.85)'; c.fill(); } // 점
  drawHat();
  if (tiny) { // 지도 위: 아주 작아도 눈·눈썹·입이 읽히게 굵게 덧그리고 살빛을 밝힘
    c.globalCompositeOperation = 'soft-light'; blob(c, 118, 122, 34, 40, 'rgba(255,236,205,.75)', 9); c.globalCompositeOperation = 'source-over';
    for (const s of [-1, 1]) { if (L.patch && s < 0) continue; const bb = tone(old ? [232, 226, 214] : [22, 12, 9], 1, 0.9); br(c, [[X(s * 7), bw[0]], [X(s * 18), (bw[0] + bw[1]) / 2 - bw[2] * 0.7], [X(s * 31), bw[1]]], 4.4, 1.8, bb, 0.6); br(c, [[X(s * 9), EY + 1], [X(s * 17), EY - 2.4], [X(s * 28), EY + E0 * 0.6]], 3.2, 1.8, INK(0.95), 0.8); c.beginPath(); c.arc(X(s * 17.5), EY, 3.3, 0, TAU); c.fillStyle = '#120805'; c.fill(); }
    if (!['full', 'long', 'wild'].includes(L.beard)) br(c, [[X(-lw), 149 + mo], [X(0), 150], [X(lw), 149 + mo]], 1.6, 1.6, 'rgba(96,26,20,.9)', 0.6);
  }
  bend(c, null);
  // 비단 결과 어스름
  c.globalCompositeOperation = 'overlay'; c.drawImage(grainOf(), x0, y0, big, big); c.globalCompositeOperation = 'source-over';
  const v = c.createRadialGradient(112, 98, Z * 0.53, 120, CY, Z); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, wide ? 'rgba(8,4,2,.6)' : tiny ? 'rgba(8,4,2,.08)' : 'rgba(8,4,2,.3)'); c.fillStyle = v; c.fillRect(x0, y0, big, big); c.restore();
  // 테두리: 나라 색 바탕에 빛을 얹음
  const plain = ring === '#fff', T = tiny ? 11 : 8; c.beginPath(); c.arc(120, CY, Z - T / 2, 0, TAU); c.lineWidth = T; c.strokeStyle = plain ? '#b98a3c' : ring; c.stroke();
  const f = c.createLinearGradient(0, CY - Z, 0, CY + Z); f.addColorStop(0, 'rgba(255,244,205,.62)'); f.addColorStop(0.45, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(20,8,0,.5)'); c.strokeStyle = f; c.stroke();
  c.lineWidth = 1.6; c.strokeStyle = '#1a0f06'; c.beginPath(); c.arc(120, CY, Z - T, 0, TAU); c.stroke(); c.beginPath(); c.arc(120, CY, Z - 0.6, 0, TAU); c.stroke(); c.restore();

  function hairCap(up = 55) { path(() => { c.moveTo(X(-39), 96); c.bezierCurveTo(X(-41), 64, X(-24), up, 120, up - 1); c.bezierCurveTo(X(24), up, X(41), 64, X(39), 96); c.quadraticCurveTo(X(30), 78, 120, 79); c.quadraticCurveTo(X(-30), 78, X(-39), 96); }, tone(hair0, 0.8), 1.2); for (let i = 0; i < 60 * few; i++) { const t = R() * 2 - 1; br(c, [[X(t * 37), 88 - Math.cos(t * 1.4) * 9], [X(t * 30), 70 - Math.cos(t) * 4], [X(t * 9), up + 3]], 1, 0.6, strand(hair0, 0.7, 1.3, 0.7), 0.3); } }
  function band(col, a = 92, th = 9) { path(() => { c.moveTo(X(-40), a); c.quadraticCurveTo(120, a - 17, X(40), a); c.lineTo(X(39), a - th); c.quadraticCurveTo(120, a - 17 - th, X(-39), a - th); }, col); }
  function gem(col, yy = 76) { c.beginPath(); c.ellipse(120, yy, 5, 6, 0, 0, TAU); c.fillStyle = col; c.fill(); out(); c.beginPath(); c.arc(118.4, yy - 2, 1.3, 0, TAU); c.fillStyle = 'rgba(255,245,225,.8)'; c.fill(); }
  function drawHat() {
    const H = L.hat;
    const pool = String(g.pool || g.id || '').split(':')[0], V = L.hv ?? (pool === 'japan' ? 8 : pool === 'korea' ? [9, 9, 0, 2][Math.floor(h(51) * 4)] : Math.floor(h(51) * 5));
    const dome = (top, fill) => path(() => { c.moveTo(X(-41), 90); c.bezierCurveTo(X(-42), 52, X(-20), top + 2, 120, top); c.bezierCurveTo(X(20), top + 2, X(42), 52, X(41), 90); c.quadraticCurveTo(120, 76, X(-41), 90); }, fill);
    const tuft = (n, x0, y0, dx, dy, sp, col) => { for (let i = 0; i < n * few; i++) { const t = R() - 0.5; br(c, [[x0 + t * 3, y0], [x0 + dx * 0.5 + t * sp, y0 + dy * 0.62], [x0 + dx + t * sp * 1.6, y0 + dy + R() * 5]], 1.7, 0.3, col(), 0.4); } }, red = () => `rgba(${(150 + R() * 60) | 0},34,26,.8)`, white = () => `rgba(${(200 + R() * 40) | 0},${(190 + R() * 36) | 0},168,.85)`;
    if (H === 'helmet' && V === 8) { // 일본 투구: 넓은 목가리개와 앞장식
      for (const s of [-1, 1]) for (let k = 3; k >= 0; k--) path(() => { c.moveTo(X(s * 36), 84 + k * 9); c.quadraticCurveTo(X(s * (52 + k * 2)), 90 + k * 10, X(s * (58 + k * 4)), 106 + k * 11); c.lineTo(X(s * (50 + k * 3)), 114 + k * 11); c.quadraticCurveTo(X(s * 44), 104 + k * 9, X(s * 35), 98 + k * 9); }, tone(k % 2 ? mixc(hc, [30, 24, 22], 0.4) : hc, s < 0 ? 1 : 0.55), 1);
      const m = mixc(hc, [38, 34, 36], 0.6); dome(38, cloth(m, 1.9, 0.5)); for (let k = -4; k <= 4; k++) br(c, [[120 + k, 40], [X(k * 6), 58], [X(k * 9.4), 84]], 0.8, 1, 'rgba(214,176,98,.55)', 0.2);
      path(() => { c.moveTo(X(-46), 96); c.quadraticCurveTo(120, 72, X(46), 96); c.lineTo(X(40), 82); c.quadraticCurveTo(120, 63, X(-40), 82); }, tone(m, 0.9)); br(c, [[X(-45), 95], [120, 78.5], [X(45), 95]], 1.4, 1.4, gold, 0);
      const f = Math.floor(h(52) * 4), q = goldBar(); if (f === 0) path(() => { c.moveTo(114, 74); c.bezierCurveTo(X(-20), 64, X(-36), 50, X(-36), 28); c.bezierCurveTo(X(-28), 48, X(-14), 60, 120, 62); c.bezierCurveTo(X(14), 60, X(28), 48, X(36), 28); c.bezierCurveTo(X(36), 50, X(20), 64, 126, 74); }, q); else if (f === 1) path(() => { c.moveTo(X(-34), 46); c.bezierCurveTo(X(-26), 72, X(26), 72, X(34), 46); c.bezierCurveTo(X(22), 62, X(-22), 62, X(-34), 46); }, q); else if (f === 2) { c.beginPath(); c.arc(120, 58, 11, 0, TAU); c.fillStyle = '#b4281e'; c.fill(); out(); c.beginPath(); c.arc(120, 58, 13, 0, TAU); c.strokeStyle = gold; c.lineWidth = 2; c.stroke(); } else for (const s of [-1, 1]) br(c, [[X(s * 8), 74], [X(s * 14), 54], [X(s * 34), 44], [X(s * 38), 30]], 6, 1, '#d9b45e', 0.4); return;
    }
    if (H === 'helmet' && V === 9) { // 고려·조선 첨주: 뾰족한 투구, 챙, 징 박힌 드림
      for (const s of [-1, 1]) { path(() => { c.moveTo(X(s * 34), 86); c.quadraticCurveTo(X(s * 48), 104, X(s * 47), 150); c.quadraticCurveTo(X(s * 42), 160, X(s * 33), 154); c.quadraticCurveTo(X(s * 40), 122, X(s * 33), 94); }, tone(hc, s < 0 ? 1 : 0.55)); br(c, [[X(s * 47), 112], [X(s * 47), 150], [X(s * 34), 154]], 2, 2, 'rgba(96,66,40,.9)', 0); for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(X(s * (41.5 + (k % 2) * 2)), 104 + k * 10, 1.5, 0, TAU); c.fillStyle = '#ecd08a'; c.fill(); } }
      br(c, [[120, 44], [120, 22]], 3, 2, gold2, 0); tuft(46, 120, 27, 0, 16, 12, red); dome(40, cloth(mixc(hc, [92, 88, 84], 0.5), 1.6, 0.45)); for (const k of [-1, 0, 1]) br(c, [[120 + k * 3, 42], [X(k * 18), 60], [X(k * 26), 82]], 2.4, 3, 'rgba(212,166,84,.9)', 0); blob(c, X(-16), 58, 4, 12, 'rgba(255,245,215,.4)', 4, 0.5);
      path(() => { c.moveTo(X(-43), 95); c.quadraticCurveTo(120, 78, X(43), 95); c.quadraticCurveTo(X(30), 80, 120, 71); c.quadraticCurveTo(X(-30), 80, X(-43), 95); }, tone(mixc(hc, [40, 34, 30], 0.6), 1.1)); band(goldBar(), 84, 5); return;
    }
    if (H === 'helmet' && V === 2) { // 찰갑 투구: 쇳조각을 엮고 흰 술을 세움
      for (const s of [-1, 1]) { path(() => { c.moveTo(X(s * 34), 84); c.quadraticCurveTo(X(s * 48), 106, X(s * 49), 146); c.lineTo(X(s * 37), 152); c.quadraticCurveTo(X(s * 41), 120, X(s * 34), 94); }, s < 0 ? '#8b7f6c' : '#4c4439'); for (let k = 0; k < 6; k++) br(c, [[X(s * 36), 98 + k * 9], [X(s * 48), 96 + k * 9]], 0.9, 0.9, INK(0.7), 0); br(c, [[X(s * 49), 146], [X(s * 37), 152]], 3, 3, tone(hc), 0); }
      br(c, [[120, 40], [120, 28]], 3, 2.4, gold2, 0); tuft(44, 120, 31, 0, 13, 14, h(52) < 0.5 ? white : red); dome(38, cloth([128, 118, 100], 1.4, 0.45)); for (let k = -5; k <= 5; k++) br(c, [[120 + k, 40], [X(k * 5.4), 56], [X(k * 7.8), 82 - Math.cos(k / 3.4) * 4]], 0.9, 1.1, INK(0.6), 0.2); for (const yy of [56, 68]) br(c, [[X(-33 + (68 - yy) * 0.3), yy + 5], [120, yy - 6], [X(33 - (68 - yy) * 0.3), yy + 5]], 0.8, 0.8, INK(0.5), 0); band(tone(hc, 1.1), 93, 10); gem('#d9b44a', 76); return;
    }
    if (H === 'helmet' && V === 3) { // 챙 넓은 철립
      tuft(40, 120, 42, 26, 8, 14, red); path(() => { c.moveTo(X(-34), 76); c.bezierCurveTo(X(-34), 48, X(-16), 40, 120, 39); c.bezierCurveTo(X(16), 40, X(34), 48, X(34), 76); c.quadraticCurveTo(120, 66, X(-34), 76); }, cloth(hc, 1.6, 0.5)); path(() => { c.moveTo(X(-58), 94); c.bezierCurveTo(X(-46), 74, X(-30), 66, 120, 64); c.bezierCurveTo(X(30), 66, X(46), 74, X(58), 94); c.bezierCurveTo(X(34), 82, X(-34), 82, X(-58), 94); }, cloth(mixc(hc, [60, 54, 48], 0.5), 1.5, 0.45)); br(c, [[X(-34), 72], [120, 62], [X(34), 72]], 3, 3, gold, 0); br(c, [[X(-58), 94], [X(-20), 84], [X(20), 84], [X(58), 94]], 1.4, 1.4, 'rgba(214,170,90,.8)', 0); for (const s of [-1, 1]) br(c, [[X(s * 37), 88], [X(s * 38), 130], [X(s * 14), 170]], 1.2, 1.2, '#8f2a20', 0.2); return;
    }
    if (H === 'scholar' && (V === 1 || V === 4)) { // 진현관: 앞이 높고 줄이 선 관
      hairCap(62); const d = mixc(hc, [40, 36, 40], 0.5); path(() => { c.moveTo(X(-26), 76); c.lineTo(X(-21), 34); c.quadraticCurveTo(120, 28, X(21), 34); c.lineTo(X(26), 76); c.quadraticCurveTo(120, 66, X(-26), 76); }, cloth(d, 1.8, 0.6)); for (const k of [-2, -1, 0, 1, 2]) br(c, [[X(k * 8), 34], [X(k * 9.4), 70]], 2, 2, k % 2 ? 'rgba(20,14,12,.7)' : 'rgba(206,164,84,.85)', 0); band(tone(d, 0.8), 88, 8); for (const s of [-1, 1]) br(c, [[X(s * 36), 84], [X(s * 40), 130], [X(s * 12), 172]], 1.6, 1.4, tone(hc, 0.9), 0.2); return;
    }
    if (H === 'scholar' && V === 9) { // 갓
      const d = [30, 26, 26]; hairCap(60); path(() => { c.moveTo(X(-22), 76); c.lineTo(X(-19), 38); c.quadraticCurveTo(120, 32, X(19), 38); c.lineTo(X(22), 76); }, tone(d, 1.3, 0.9)); path(() => { c.moveTo(X(-70), 80); c.quadraticCurveTo(120, 58, X(70), 80); c.quadraticCurveTo(120, 88, X(-70), 80); }, tone(d, 1.1, 0.92)); br(c, [[X(-22), 72], [120, 68], [X(22), 72]], 2.6, 2.6, tone(hc, 1.3), 0); for (let k = 0; k < 13; k++) for (const s of [-1, 1]) { const t = k / 12; c.beginPath(); c.arc(X(s * (38 - t * t * 24)), 84 + t * 92, 1.7, 0, TAU); c.fillStyle = k % 3 ? '#2a1c14' : '#c98a3a'; c.fill(); } return;
    }
    if (H === 'scholar' && V === 2) { // 부드러운 복건
      const d = mixc(hc, [66, 60, 70], 0.4); path(() => { c.moveTo(X(-39), 92); c.bezierCurveTo(X(-46), 58, X(-22), 46, X(-8), 44); c.bezierCurveTo(X(-10), 30, X(24), 28, X(20), 46); c.bezierCurveTo(X(36), 52, X(43), 66, X(39), 92); c.quadraticCurveTo(120, 74, X(-39), 92); }, cloth(d, 1.7, 0.55)); for (const k of [-24, -10, 6, 20]) br(c, [[X(4), 47], [X(k * 0.8), 58], [X(k * 1.3), 78]], 0.6, 1.6, INK(0.4), 0.6); br(c, [[X(-8), 47], [X(6), 50], [X(20), 47]], 2, 2, tone(hc, 1.2), 0); band(tone(d, 0.62), 92, 8); return;
    }
    if (H === 'band' && !L.famous && st === 'east' && !fem && V % 3 === 1) { // 풀어헤친 머리
      hairCap(56); for (const s of [-1, 1]) for (let i = 0; i < 70 * few; i++) { const t = R(); br(c, [[X(s * t * 24), 60 + t * 6], [X(s * (36 + t * 10)), 92 + t * 8], [X(s * (38 + t * 13)), 136 + R() * 34]], 2.2, 0.4, strand(hair0, 0.6, 1.1, 0.9), 0.5); } band(cloth(hc, 1.35, 0.6), 90, 7); return;
    }
    if (H === 'band' && !L.famous && st === 'east' && !fem && V % 3 === 2) { // 두건
      path(() => { c.moveTo(X(-40), 92); c.bezierCurveTo(X(-43), 58, X(-24), 46, 120, 45); c.bezierCurveTo(X(24), 46, X(43), 58, X(40), 92); c.quadraticCurveTo(120, 74, X(-40), 92); }, cloth(hc, 1.5, 0.5)); for (const k of [-26, -12, 10, 26]) br(c, [[X(k * 0.4), 48], [X(k), 62], [X(k * 1.3), 82]], 0.6, 1.8, INK(0.35), 0.6); band(cloth(mixc(hc, [30, 22, 18], 0.4), 1.3, 0.6), 92, 9); path(() => { c.moveTo(X(-4), 72); c.bezierCurveTo(X(-26), 58, X(-24), 82, X(-4), 78); c.lineTo(X(4), 78); c.bezierCurveTo(X(24), 84, X(26), 58, X(4), 72); }, tone(hc, 1.1), 1.2); return;
    }
    if (H === 'helmet' || H === 'pheasant') {
      if (H === 'pheasant') for (const s of [-1, 1]) { const pt = [[120 + s * 12, 48], [120 + s * 34, 24], [120 + s * 62, 26], [120 + s * 80, 66]]; br(c, pt, 3, 6, '#7a3a18', 0.3); br(c, pt, 1, 2, '#e0a64c', 0.3); }
      else { br(c, [[120, 38], [122, 30], [132, 26]], 3, 1, gold2); for (let i = 0; i < 40 * few; i++) br(c, [[122, 32], [136 + R() * 8, 25 + R() * 8], [146 + R() * 16, 38 + R() * 22]], 1.7, 0.3, `rgba(${(150 + R() * 60) | 0},34,26,.75)`, 0.4); }
      for (const s of [-1, 1]) { path(() => { c.moveTo(X(s * 36), 84); c.quadraticCurveTo(X(s * 50), 108, X(s * 52), 140); c.lineTo(X(s * 39), 150); c.quadraticCurveTo(X(s * 42), 118, X(s * 34), 94); }, tone(hc, s < 0 ? 0.95 : 0.5)); for (let k = 0; k < 4; k++) br(c, [[X(s * (37 + k * 1.2)), 100 + k * 12], [X(s * (46 + k * 1.7)), 98 + k * 12]], 1, 1, gold2, 0); }
      path(() => { c.moveTo(X(-41), 90); c.bezierCurveTo(X(-42), 52, X(-18), 36, 120, 34); c.bezierCurveTo(X(18), 36, X(42), 52, X(41), 90); c.quadraticCurveTo(120, 76, X(-41), 90); }, cloth(hc, 1.6, 0.45));
      for (const k of [-24, -12, 12, 24]) br(c, [[120 + k * 0.25, 37], [X(k), 56], [X(k * 1.25), 82]], 0.8, 1, INK(0.45), 0.3); blob(c, X(-16), 56, 5, 14, 'rgba(255,245,215,.42)', 4, 0.5);
      const q = goldBar(); band(q, 93, 10); if (H === 'helmet' && V === 1) for (const s of [-1, 1]) path(() => { c.moveTo(X(s * 10), 78); c.quadraticCurveTo(X(s * 30), 70, X(s * 44), 40); c.quadraticCurveTo(X(s * 46), 58, X(s * 42), 66); c.lineTo(X(s * 48), 62); c.quadraticCurveTo(X(s * 46), 76, X(s * 40), 80); c.quadraticCurveTo(X(s * 24), 86, X(s * 10), 84); }, q, 1.2); path(() => { c.moveTo(120, 46); c.bezierCurveTo(110, 58, 106, 66, 112, 80); c.lineTo(120, 86); c.lineTo(128, 80); c.bezierCurveTo(134, 66, 130, 58, 120, 46); }, q); c.beginPath(); c.arc(120, 70, 4, 0, TAU); c.fillStyle = '#a8261c'; c.fill(); out();
    } else if (H === 'wrap') {
      path(() => { c.moveTo(X(-39), 90); c.bezierCurveTo(X(-44), 58, X(-26), 36, X(-4), 34); c.bezierCurveTo(X(24), 28, X(46), 54, X(40), 90); c.quadraticCurveTo(120, 74, X(-39), 90); }, cloth(hc, 1.5, 0.45)); for (const k of [-26, -14, 0, 14, 26]) br(c, [[X(k * 0.5 + 6), 38], [X(k), 58], [X(k * 1.2), 80]], 0.6, 2, INK(0.4), 0.6);
      path(() => { c.moveTo(X(36), 76); c.bezierCurveTo(X(58), 92, X(52), 130, X(66), 168); c.lineTo(X(50), 172); c.bezierCurveTo(X(42), 132, X(44), 108, X(34), 88); }, tone(hc, 0.6)); band(goldBar()); gem('#3f8f68');
    } else if (H === 'hood') {
      for (const s of [-1, 1]) path(() => { c.moveTo(X(s * 32), 82); c.quadraticCurveTo(X(s * 52), 112, X(s * 47), 168); c.lineTo(X(s * 38), 164); c.quadraticCurveTo(X(s * 40), 118, X(s * 30), 92); }, tone(hc, s < 0 ? 0.95 : 0.6));
      path(() => { c.moveTo(X(-38), 90); c.bezierCurveTo(X(-42), 60, X(-38), 42, X(-30), 36); c.quadraticCurveTo(120, 27, X(30), 36); c.bezierCurveTo(X(38), 42, X(42), 60, X(38), 90); c.quadraticCurveTo(120, 74, X(-38), 90); }, cloth(mixc(hc, [70, 78, 100], 0.35), 1.6, 0.6)); for (const k of [-22, -11, 0, 11, 22]) br(c, [[X(k), 34], [X(k * 1.15), 54], [X(k * 1.3), 78]], 1, 1.2, INK(0.55), 0);
      band(tone(hc, 0.6), 91, 8); path(() => c.rect(113, 68, 14, 12), '#a9c9ae');
    } else if (H === 'scholar') { // 양쪽 날개가 달린 관모
      const d = mixc(hc, [46, 44, 54], 0.45); for (const s of [-1, 1]) path(() => { c.moveTo(X(s * 30), 66); c.quadraticCurveTo(X(s * 58), 54, X(s * 76), 62); c.quadraticCurveTo(X(s * 80), 70, X(s * 70), 74); c.quadraticCurveTo(X(s * 52), 70, X(s * 30), 78); }, tone(d, s < 0 ? 1.1 : 0.65));
      path(() => { c.moveTo(X(-27), 66); c.bezierCurveTo(X(-28), 44, X(-20), 36, 120, 35); c.bezierCurveTo(X(20), 36, X(28), 44, X(27), 66); }, cloth(d, 1.5, 0.6)); path(() => { c.moveTo(X(-39), 92); c.bezierCurveTo(X(-41), 66, X(-26), 58, 120, 57); c.bezierCurveTo(X(26), 58, X(41), 66, X(39), 92); c.quadraticCurveTo(120, 74, X(-39), 92); }, cloth(d, 1.7, 0.55)); blob(c, X(-17), 68, 6, 6, 'rgba(255,245,225,.22)', 4); br(c, [[X(-38), 88], [120, 71], [X(38), 88]], 1.4, 1.4, 'rgba(206,164,84,.7)', 0);
    } else if (H === 'crown') {
      hairCap(); const q = goldBar(); path(() => { c.moveTo(103, 62); c.lineTo(99, 36); c.quadraticCurveTo(120, 27, 141, 36); c.lineTo(137, 62); c.quadraticCurveTo(120, 56, 103, 62); }, q); for (const xx of [110, 120, 130]) br(c, [[xx, 34], [xx, 57]], 1, 1, INK(0.5), 0); br(c, [[76, 49], [164, 45]], 3, 2, gold, 0.2); c.beginPath(); c.arc(120, 47, 3.8, 0, TAU); c.fillStyle = '#8f2a20'; c.fill(); out();
    } else if (H === 'knight' || H === 'spike') { // 쇠투구
      const m = H === 'spike' ? [150, 148, 146] : hc;
      if (H === 'spike') { path(() => { c.moveTo(114, 44); c.lineTo(119, 26); c.lineTo(121, 26); c.lineTo(126, 44); }, goldBar()); }
      for (const s of [-1, 1]) path(() => { c.moveTo(X(s * 34), 84); c.quadraticCurveTo(X(s * 45), 112, X(s * 41), 150); c.lineTo(X(s * 31), 150); c.quadraticCurveTo(X(s * 37), 120, X(s * 33), 92); }, s < 0 ? '#7d7a74' : '#474541');
      path(() => { c.moveTo(X(-41), 92); c.bezierCurveTo(X(-42), 56, X(-20), 40, 120, 38); c.bezierCurveTo(X(20), 40, X(42), 56, X(41), 92); c.quadraticCurveTo(120, 78, X(-41), 92); }, cloth(m, 1.5, 0.4)); blob(c, X(-17), 60, 5, 14, 'rgba(255,255,250,.5)', 4, 0.5); br(c, [[120, 39], [120, 60], [120, 78]], 3, 3, tone(m, 0.6, 0.8), 0);
      band(H === 'spike' ? tone(hc) : tone(m, 0.75), 94, 9); for (const k of [-32, -20, -8, 8, 20, 32]) { c.beginPath(); c.arc(X(k), 87 - Math.cos(k / 26) * 9, 1.6, 0, TAU); c.fillStyle = '#e6d2a0'; c.fill(); }
      if (H === 'knight') path(() => { c.moveTo(115, 78); c.lineTo(125, 78); c.lineTo(123.5, 126); c.lineTo(116.5, 126); }, tone(m, 0.95));
    } else if (H === 'kettle' || H === 'coif') { // 챙투구 · 사슬두건
      const mail = (yy, a) => { for (let k = -a; k <= a; k += 5) { c.beginPath(); c.arc(X(k), yy - Math.cos(k / 30) * 6, 2.3, 0.2, Math.PI - 0.2); c.strokeStyle = k < 0 ? 'rgba(214,208,196,.8)' : 'rgba(150,144,132,.7)'; c.lineWidth = 1; c.stroke(); } };
      for (const s of [-1, 1]) { path(() => { c.moveTo(X(s * 30), 76); c.quadraticCurveTo(X(s * 48), 104, X(s * 43), 156); c.lineTo(X(s * 27), 156); c.quadraticCurveTo(X(s * 37), 126, X(s * 32), 92); }, s < 0 ? '#827e77' : '#4a4844'); for (let k = 0; k < 11; k++) for (const u of [37, 42]) { c.beginPath(); c.arc(X(s * u), 94 + k * 5.4 + (u === 42 ? 2.7 : 0), 2.1, 0.2, Math.PI - 0.2); c.strokeStyle = s < 0 ? 'rgba(220,214,202,.75)' : 'rgba(150,144,132,.6)'; c.lineWidth = 0.9; c.stroke(); } }
      path(() => { c.moveTo(X(-40), 94); c.bezierCurveTo(X(-42), 58, X(-22), 44, 120, 43); c.bezierCurveTo(X(22), 44, X(42), 58, X(40), 94); c.quadraticCurveTo(120, 76, X(-40), 94); }, cloth([112, 108, 102], 1.35, 0.5)); for (const [yy, a] of [[60, 20], [66, 28], [72, 32], [78, 36], [84, 37], [90, 38]]) mail(yy, a);
      if (H === 'coif') { band(goldBar(), 80, 5); gem(['#a8261c', '#2b4c7e', '#2e6b4f'][Math.floor(h(33) * 3)], 62); }
      else { path(() => { c.moveTo(X(-33), 74); c.bezierCurveTo(X(-33), 46, X(-16), 37, 120, 36); c.bezierCurveTo(X(16), 37, X(33), 46, X(33), 74); }, cloth(hc, 1.6, 0.45)); path(() => { c.moveTo(X(-57), 86); c.quadraticCurveTo(X(-40), 68, X(-30), 67); c.quadraticCurveTo(120, 60, X(30), 67); c.quadraticCurveTo(X(40), 68, X(57), 86); c.quadraticCurveTo(120, 68, X(-57), 86); }, cloth(hc, 1.35, 0.5)); br(c, [[120, 37], [120, 50], [120, 63]], 2.6, 2.6, tone(hc, 0.6, 0.8), 0); blob(c, X(-14), 54, 5, 9, 'rgba(255,255,250,.45)', 4, 0.5); }
    } else if (H === 'king') { // 왕관
      hairCap(50); const q = goldBar(); path(() => { c.moveTo(X(-37), 82); c.lineTo(X(-41), 48); c.lineTo(X(-27), 62); c.lineTo(X(-20), 38); c.lineTo(X(-9), 58); c.lineTo(120, 32); c.lineTo(X(9), 58); c.lineTo(X(20), 38); c.lineTo(X(27), 62); c.lineTo(X(41), 48); c.lineTo(X(37), 82); c.quadraticCurveTo(120, 64, X(-37), 82); }, q); br(c, [[X(-37), 79], [120, 62], [X(37), 79]], 2, 2, 'rgba(110,70,24,.8)', 0); for (const [u, yy] of [[-41, 47], [-20, 37], [0, 31], [20, 37], [41, 47]]) { c.beginPath(); c.arc(X(u), yy, 2.8, 0, TAU); c.fillStyle = '#efe6d2'; c.fill(); out(0.9); } for (const [u, yy, col] of [[-22, 67, '#2b5a8e'], [0, 61, '#a8261c'], [22, 67, '#2e7a55']]) { c.beginPath(); c.ellipse(X(u), yy, 3.4, 4, 0, 0, TAU); c.fillStyle = col; c.fill(); out(1); }
    } else if (H === 'turban') {
      path(() => { c.moveTo(X(-39), 92); c.bezierCurveTo(X(-60), 66, X(-40), 36, 120, 36); c.bezierCurveTo(X(40), 36, X(60), 66, X(39), 92); c.quadraticCurveTo(120, 74, X(-39), 92); }, cloth(hc, 1.35, 0.5)); for (let i = 0; i < 6; i++) { br(c, [[X(-46 + i * 3), 78 - i * 7], [X(-8 + i * 4), 60 - i * 3.5], [X(43 - i * 1.5), 84 - i * 6]], 1, 1.4, INK(0.42), 0.8); br(c, [[X(-44 + i * 3), 81 - i * 7], [X(-8 + i * 4), 63 - i * 3.5], [X(41 - i * 1.5), 87 - i * 6]], 0.8, 0.8, 'rgba(255,248,225,.28)', 0.8); }
      if (L.tv !== 1) br(c, [[120, 58], [118, 44], [126, 32]], 2, 5, L.tv ? '#3a7a86' : '#efe6d0', 0.6); if (L.tv === 1) path(() => { c.moveTo(X(34), 84); c.quadraticCurveTo(X(54), 112, X(46), 158); c.lineTo(X(36), 156); c.quadraticCurveTo(X(42), 116, X(32), 92); }, tone(hc, 0.6)); else gem(L.tv ? '#2e8a6a' : '#a8261c', 64);
    } else if (H === 'fur') {
      path(() => { c.moveTo(X(-34), 78); c.bezierCurveTo(X(-32), 48, X(-10), 38, 120, 36); c.bezierCurveTo(X(10), 38, X(32), 48, X(34), 78); }, cloth(rgbOf(['#7a2420', '#2c4a72', '#6b4a22'][Math.floor(h(33) * 3)]), 1.4, 0.5)); c.beginPath(); c.arc(120, 37, 4, 0, TAU); c.fillStyle = goldBar(); c.fill(); out();
      path(() => { c.moveTo(X(-41), 94); c.quadraticCurveTo(X(-48), 72, X(-34), 70); c.quadraticCurveTo(120, 58, X(34), 70); c.quadraticCurveTo(X(48), 72, X(41), 94); c.quadraticCurveTo(120, 76, X(-41), 94); }, tone(hc, 0.85)); for (let i = 0; i < 190 * few; i++) { const t = R() * 2 - 1, yy = 66 + t * t * 8 + R() * 18; br(c, [[X(t * 42), yy], [X(t * 46), yy + 7]], 1.9, 0.3, strand(hc, 0.6, 1.1), 0.3); }
      for (const s of [-1, 1]) for (let i = 0; i < 60 * few; i++) { const t = R(); br(c, [[X(s * (36 + R() * 9)), 84 + t * 38], [X(s * (38 + R() * 10)), 92 + t * 40]], 2.2, 0.3, strand(hc, s < 0 ? 0.7 : 0.45, 0.8), 0.3); }
    } else if (H === 'feather') {
      const fc = ['#a8322a', '#d9b44a', '#e9e2cf', '#2e6b4f', '#2b7a9a']; for (let k = -3; k <= 3; k++) { const a = k * 0.24, dx = Math.sin(a), dy = -Math.cos(a), b0 = [120 + dx * 34, 92 + dy * 34], b1 = [120 + dx * (70 - Math.abs(k) * 3), 92 + dy * (62 - Math.abs(k) * 2)]; br(c, [b0, [(b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2], b1], 5, 3, fc[(k + 3) % 5], 1.9); br(c, [b0, b1], 0.9, 0.5, INK(0.6), 0); }
      hairCap(58); band(tone(hc), 91, 9); for (let k = -3; k <= 3; k++) path(() => { const xx = X(k * 10), yy = 80 - Math.cos(k / 2.6) * 8 + 4.5; c.moveTo(xx, yy - 4); c.lineTo(xx + 4, yy); c.lineTo(xx, yy + 4); c.lineTo(xx - 4, yy); }, k % 2 ? '#f0dca8' : '#a8261c', 0.8);
    } else if (H === 'cap') {
      path(() => { c.moveTo(X(-39), 92); c.bezierCurveTo(X(-38), 58, X(-26), 44, 120, 43); c.bezierCurveTo(X(26), 44, X(38), 58, X(39), 92); c.quadraticCurveTo(120, 75, X(-39), 92); }, cloth(hc, 1.4, 0.5)); for (let k = -3; k <= 3; k++) path(() => { const xx = X(k * 10.5), yy = 68 - Math.cos(k / 2.6) * 5; c.moveTo(xx - 5, yy + 6); c.lineTo(xx, yy - 5); c.lineTo(xx + 5, yy + 6); }, k % 2 ? '#2a1c12' : '#efd9a0', 0.8); band(goldBar(), 92, 6);
    } else if (H === 'beret') {
      hairCap(58); path(() => { c.moveTo(X(-42), 78); c.bezierCurveTo(X(-50), 52, X(-10), 38, X(22), 42); c.bezierCurveTo(X(62), 46, X(60), 72, X(44), 80); c.quadraticCurveTo(120, 62, X(-42), 78); }, cloth(hc, 1.5, 0.45)); for (const k of [-24, -4, 18, 34]) br(c, [[X(8), 46], [X(k), 56], [X(k * 1.2), 70]], 0.6, 1.4, INK(0.35), 0.6); band(tone(hc, 0.55), 83, 6); br(c, [[X(26), 70], [X(44), 48], [X(62), 50]], 2, 4, '#e9e0c9', 1.4); c.beginPath(); c.arc(X(25), 71, 3.4, 0, TAU); c.fillStyle = goldBar(); c.fill(); out(1);
    } else if (H === 'bare') {
      hairCap(54); if (fem || h(34) < 0.35) { band(goldBar(), 86, 5); gem('#8f2a20', 68); } else for (const s of [-1, 1]) for (let i = 0; i < 14 * few; i++) { const t = R(); br(c, [[X(s * t * 5), 60], [X(s * (18 + t * 12)), 70], [X(s * (32 + t * 7)), 92 + t * 14]], 2, 0.6, strand(hair0, 0.7, 1.2, 0.9), 0.6); }
    } else { // 상투와 머리띠
      if (st === 'africa') hairCap(56); else { hairCap(57); c.beginPath(); c.ellipse(120, 46, 12, 13, 0, 0, TAU); c.fillStyle = tone(hair0, 0.9); c.fill(); out(); for (let i = -3; i <= 3; i++) br(c, [[120 + i * 3, 58], [120 + i * 3.4, 46], [120 + i * 1.6, 34]], 0.8, 0.6, tone(hair0, old ? 0.6 : 1.7, 0.6), 0.4); br(c, [[108, 56], [120, 59], [132, 56]], 3.4, 3.4, tone(hc, 1.1), 0); }
      if (st === 'east') path(() => { c.moveTo(X(37), 82); c.bezierCurveTo(X(52), 94, X(48), 112, X(58), 132); c.lineTo(X(49), 136); c.bezierCurveTo(X(43), 116, X(46), 100, X(36), 90); }, tone(hc, 0.6)); band(cloth(hc, 1.35, 0.6), 92, 10); if (st !== 'east' || fem) gem('#d9b44a', 74);
    }
  }
}

// 얼굴 하나에 붓질이 수백 번이라 한 번에 한 장씩 틈틈이 그리고, 다 되면 알려 줌 (그동안은 빈 액자)
const done = new Map(), wait = new Map(), who = new Map(), blank = new Map(), subs = new Set(), CAP = 420;
export const onPortrait = (f) => { subs.add(f); return () => subs.delete(f); };
let busy = 0;
const pump = () => { // 한 번에 8ms 남짓만 쓰고 화면에 양보
  busy = 0; const t = performance.now();
  for (const [key, j] of wait) { wait.delete(key); const cv = document.createElement('canvas'); cv.width = cv.height = j.px; try { drawPortrait(cv.getContext('2d'), j.px / 2, j.px / 2, j.px / 2 - 1, j.g, j.ring, j.px === MAP); } catch (e) { console.error(e); } done.set(key, cv); if (done.size > CAP) done.delete(done.keys().next().value); if (performance.now() - t > 8) break; }
  for (const f of subs) f(); if (wait.size) busy = setTimeout(pump, 12);
};
const MAP = 88, face = (g, ring, px) => {
  const key = `${g.name}|${g.pool || ''}|${ring}|${px}`, cv = done.get(key);
  if (cv) { done.delete(key); done.set(key, cv); return cv; } // 최근 쓴 것을 뒤로
  if (!wait.has(key)) wait.set(key, { g, ring, px }); if (!busy) busy = setTimeout(pump, 0); return null;
};
function frame(ring) { let cv = blank.get(ring); if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); c.beginPath(); c.arc(32, 32, 29, 0, TAU); c.fillStyle = '#3a2d20'; c.fill(); c.lineWidth = 4; c.strokeStyle = ring; c.stroke(); blank.set(ring, cv); } return cv; }
export const portraitCanvas = (g, ring = '#fff', px = MAP) => face(g, ring, px) || frame(ring);
// 화면 그림(<img>)용 이름표. 실제 그림은 gl/paint.js가 portraitImage로 받아 감
export function portraitURL(g, ring = '#fff', big = false) { const s = `face:${g.name}|${g.pool || ''}|${ring || '#fff'}|${big ? 360 : 128}`; if (!who.has(s)) who.set(s, { g: { name: g.name, id: g.id, pool: g.pool, war: g.war, intel: g.intel }, ring: ring || '#fff', px: big ? 360 : 128 }); return s; }
export const portraitImage = (s) => { const j = who.get(s); return j ? face(j.g, j.ring, j.px) : null; };

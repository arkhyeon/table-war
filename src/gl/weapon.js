// 일기토의 무기: 장수와 출신에 맞는 무기를 골라 가로로 눕혀 그림 (왼쪽이 자루 끝, 오른쪽이 날 끝 · 화폭 1000×200, 가운데 줄 y=100)
import { stockOf, faceOf } from '../game/portrait.js';

const KNOWN = { 관우: 'glaive', 장비: 'snake', 여포: 'halberd', 조운: 'spear', 마초: 'spear', 황충: 'dao', 전위: 'mace', 서황: 'axe', 허저: 'dao', 방덕: 'glaive', 위연: 'glaive', 감녕: 'dao', 손책: 'spear', 태사자: 'spear', 장료: 'glaive', 하후돈: 'spear', 안량: 'glaive', 문추: 'spear', 화웅: 'glaive', 기령: 'trident', 유비: 'sword', 조조: 'sword', 손견: 'dao', 황개: 'mace', 축융: 'spear', 맹획: 'axe', 을지문덕: 'sword', 연개소문: 'dao', 이순신: 'dao', 척준경: 'axe' };
const BY = { japan: ['katana', 'katana', 'spear'], china: ['spear', 'glaive', 'dao', 'sword', 'halberd'], korea: ['dao', 'spear', 'glaive', 'sword'], southeast_asian: ['dao', 'spear'], rome: ['sword', 'spear', 'long'] };
const STOCK = { modern: ['scimitar', 'scimitar', 'long'], sea: ['dao', 'spear', 'scimitar'], viet: ['dao', 'spear', 'glaive'], egypt: ['spear', 'axe'], euro: ['long', 'long', 'axe', 'spear'], mideast: ['scimitar', 'scimitar', 'spear', 'mace'], india: ['scimitar', 'mace', 'spear'], africa: ['spear', 'spear', 'axe'], americas: ['club', 'club', 'spear'], steppe: ['scimitar', 'spear', 'mace'], east: ['spear', 'glaive', 'dao', 'halberd', 'sword', 'axe'] };
const hash = (s) => { let h = 7; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h; };
export const weaponOf = (g0) => { const g = faceOf(g0), n = String(g.name || '').replace(/^비장 /, ''); if (KNOWN[n]) return KNOWN[n]; const p = g.pool || String(g.id || '').split(':')[0], L = BY[p] || STOCK[stockOf(g)] || STOCK.east; return L[hash(n) % L.length]; };
export const LONG = new Set(['glaive', 'snake', 'halberd', 'spear', 'trident', 'axe', 'mace']); // 긴 자루

const INK = 'rgba(16,10,8,.72)'; // 가는 어두운 가장자리
export function drawWeapon(x, w, h, kind, dye = '#a8261c') {
  x.save(); x.scale(w / 1000, h / 200); x.lineJoin = 'round'; x.lineCap = 'round';
  const steel = (y0, y1, dark = 0) => { const q = x.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, dark ? '#8b9098' : '#c6ccd3'); q.addColorStop(0.42, dark ? '#666c75' : '#9aa2ac'); q.addColorStop(0.5, '#555c67'); q.addColorStop(1, dark ? '#3b4049' : '#7c858f'); return q; };
  const gold = (y0, y1) => { const q = x.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, '#c9a765'); q.addColorStop(0.45, '#8f6a36'); q.addColorStop(1, '#4b311a'); return q; };
  const shape = (f, fill, lw = 1.8) => { x.beginPath(); f(); x.closePath(); x.fillStyle = fill; x.fill(); if (lw) { x.strokeStyle = INK; x.lineWidth = lw; x.stroke(); } };
  const bar = (a, b, t, fill, lw = 1.8) => shape(() => x.rect(a, 100 - t / 2, b - a, t), fill, lw);
  const shaft = (a, b, col = ['#5e3e2b', '#3d261b', '#1c110c']) => { const q = x.createLinearGradient(0, 92, 0, 109); q.addColorStop(0, col[0]); q.addColorStop(0.5, col[1]); q.addColorStop(1, col[2]); bar(a, b, 16, q); for (const k of [0.02, 0.32, 0.36]) bar(a + (b - a) * k, a + (b - a) * k + 9, 21, gold(90, 110), 1); };
  const cloth = (a, len, col = dye) => { for (let i = 0; i < 26; i++) { const r = ((i * 37) % 23) / 23, s = ((i * 53) % 29) / 29; x.beginPath(); x.moveTo(a, 100 + (r - 0.5) * 12); x.quadraticCurveTo(a - len * 0.4, 104 + (r - 0.5) * 34 + s * 6, a - len * (0.55 + 0.45 * s), 118 + (r - 0.5) * 52); x.strokeStyle = i % 3 ? col : INK; x.globalAlpha = 0.55 + s * 0.45; x.lineWidth = 2.6; x.stroke(); } x.globalAlpha = 1; };
  const shine = (pts, a = 0.75, lw = 5) => { a *= 0.6; lw *= 0.6; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = lw; x.stroke(); };
  const pommel = (a) => { shape(() => x.arc(a, 100, 15, 0, 7), gold(84, 116)); shape(() => x.arc(a, 100, 6, 0, 7), INK, 0); };
  if (kind === 'spear' || kind === 'trident') {
    shaft(20, 790); cloth(800, 120);
    if (kind === 'trident') { shape(() => { x.moveTo(806, 90); x.quadraticCurveTo(812, 40, 880, 34); x.lineTo(960, 40); x.quadraticCurveTo(880, 52, 846, 90); x.lineTo(985, 100); x.lineTo(846, 110); x.quadraticCurveTo(880, 148, 960, 160); x.lineTo(880, 166); x.quadraticCurveTo(812, 160, 806, 110); }, steel(34, 166)); }
    else { shape(() => { x.moveTo(818, 92); x.quadraticCurveTo(846, 62, 880, 66); x.lineTo(992, 100); x.lineTo(880, 134); x.quadraticCurveTo(846, 138, 818, 108); }, steel(64, 136)); shine([[830, 92], [884, 80], [974, 99]]); }
    bar(786, 820, 28, gold(86, 114));
  } else if (kind === 'glaive') { // 청룡언월도
    shaft(20, 660); cloth(676, 110);
    shape(() => { x.moveTo(690, 118); x.quadraticCurveTo(660, 60, 700, 40); x.quadraticCurveTo(716, 64, 742, 66); x.quadraticCurveTo(770, 36, 812, 44); x.lineTo(804, 66); x.quadraticCurveTo(900, 62, 992, 22); x.quadraticCurveTo(964, 128, 850, 156); x.quadraticCurveTo(752, 176, 690, 118); }, steel(26, 172)); 
    x.beginPath(); x.moveTo(706, 124); x.quadraticCurveTo(780, 158, 860, 136); x.quadraticCurveTo(944, 112, 982, 34); x.strokeStyle = 'rgba(236,240,244,.8)'; x.lineWidth = 3; x.stroke(); shine([[740, 84], [800, 86], [900, 74]], 0.35, 4);
    bar(652, 700, 40, gold(80, 120)); shape(() => x.arc(690, 100, 17, 0, 7), dye);
  } else if (kind === 'halberd') { // 방천화극
    shaft(20, 740); cloth(752, 120);
    shape(() => { x.moveTo(800, 78); x.quadraticCurveTo(812, 30, 900, 14); x.quadraticCurveTo(856, 44, 852, 80); }, steel(14, 90)); shape(() => { x.moveTo(790, 120); x.quadraticCurveTo(780, 188, 900, 190); x.quadraticCurveTo(838, 164, 844, 120); }, steel(112, 192));
    bar(806, 836, 60, steel(70, 130, 1)); shape(() => { x.moveTo(770, 86); x.lineTo(880, 74); x.lineTo(994, 100); x.lineTo(880, 126); x.lineTo(770, 114); }, steel(72, 128)); shine([[790, 92], [880, 82], [976, 98]]); bar(738, 776, 36, gold(82, 118));
  } else if (kind === 'snake') { // 장팔사모
    shaft(20, 660); cloth(672, 110); const top = [], bot = []; for (let i = 0; i <= 30; i++) { const t = i / 30, X = 690 + t * 262, y = 100 + Math.sin(t * Math.PI * 4) * 17, k = 21 - t * 4; top.push([X, y - k]); bot.push([X, y + k]); }
    shape(() => { top.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.lineTo(996, 74); x.lineTo(964, 100); x.lineTo(996, 126); bot.reverse().forEach((p) => x.lineTo(...p)); }, steel(66, 134)); shine(top.map(([a, b]) => [a, b + 14]), 0.8, 4); bar(652, 696, 38, gold(81, 119));
  } else if (kind === 'axe') {
    shaft(20, 900); shape(() => { x.moveTo(790, 92); x.quadraticCurveTo(806, 40, 770, 8); x.quadraticCurveTo(880, -6, 948, 24); x.quadraticCurveTo(902, 50, 890, 92); }, steel(0, 96)); x.beginPath(); x.moveTo(778, 12); x.quadraticCurveTo(880, 0, 940, 26); x.strokeStyle = 'rgba(236,240,244,.8)'; x.lineWidth = 3; x.stroke();
    shape(() => { x.moveTo(806, 108); x.lineTo(816, 158); x.lineTo(868, 158); x.lineTo(876, 108); }, steel(108, 160, 1)); bar(786, 896, 36, gold(82, 118)); cloth(790, 90); shape(() => { x.moveTo(896, 86); x.lineTo(984, 100); x.lineTo(896, 114); }, steel(86, 114));
  } else if (kind === 'mace') {
    shaft(20, 760); bar(748, 786, 40, gold(80, 120)); cloth(756, 90);
    for (const [a, r] of [[822, 30], [872, 40], [922, 36]]) shape(() => { for (let i = 0; i < 16; i++) { const q = i / 16 * Math.PI * 2, k = r * (i % 2 ? 0.86 : 1.28); x.lineTo(a + Math.cos(q) * k * 0.8, 100 + Math.sin(q) * k); } }, steel(52, 148, 1)); shine([[806, 78], [872, 66], [926, 72]], 0.6, 6); shape(() => { x.moveTo(950, 84); x.lineTo(994, 100); x.lineTo(950, 116); }, steel(84, 116));
  } else if (kind === 'club') { // 흑요석 날을 박은 나무칼
    shaft(60, 330, ['#a9744a', '#7a4a28', '#3a2010']); const q = x.createLinearGradient(0, 60, 0, 140); q.addColorStop(0, '#c08a58'); q.addColorStop(0.5, '#8c5a32'); q.addColorStop(1, '#4a2c16');
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) shape(() => { const a = 380 + i * 64; x.moveTo(a, 100 + s * 34); x.lineTo(a + 26, 100 + s * 66); x.lineTo(a + 54, 100 + s * 34); }, s < 0 ? '#59616e' : '#2a2e36', 4);
    shape(() => { x.moveTo(320, 84); x.quadraticCurveTo(350, 58, 400, 60); x.lineTo(950, 60); x.quadraticCurveTo(985, 100, 950, 140); x.lineTo(400, 140); x.quadraticCurveTo(350, 142, 320, 116); }, q); for (const a of [470, 640, 810]) shape(() => { x.moveTo(a, 78); x.lineTo(a + 30, 100); x.lineTo(a, 122); x.lineTo(a - 30, 100); }, dye, 4);
  } else {
    // 칼 종류: 자루 + 막이 + 날
    const curve = { dao: 26, katana: 30, scimitar: 47, sword: 0, long: 0 }[kind] ?? 0, fat = { dao: 30, katana: 17, scimitar: 25, sword: 21, long: 24 }[kind] ?? 22, G0 = 250, tip = 990;
    const mid = (t) => 100 + (kind === 'scimitar' ? 34 : 18) * (curve ? 1 : 0) - curve * 1.7 * t * t, wd = (t) => fat * (kind === 'dao' ? 0.8 + 0.42 * t : kind === 'scimitar' ? 0.8 + 0.5 * Math.sin(t * 2.6) : 1 - 0.18 * t);
    const T = [], B = []; for (let i = 0; i <= 26; i++) { const t = i / 26, X = G0 + 30 + (tip - G0 - 90) * t; T.push([X, mid(t) - wd(t)]); B.push([X, mid(t) + wd(t)]); }
    const end = curve ? [tip, mid(1.06) - wd(1) * 0.9] : [tip, 100];
    shape(() => { T.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.lineTo(...end); B.slice().reverse().forEach((p) => x.lineTo(...p)); }, steel(mid(0.5) - fat, mid(0.5) + fat));
    if (curve) { x.beginPath(); B.forEach((p, i) => (i ? x.lineTo(p[0], p[1] - 5) : x.moveTo(p[0], p[1] - 5))); x.lineTo(end[0] - 8, end[1] + 4); x.strokeStyle = 'rgba(236,240,244,.8)'; x.lineWidth = 3; x.stroke(); shine(T.map(([a, b]) => [a, b + 9]), 0.35, 4); } else { shine([[G0 + 40, 100], [tip - 40, 100]], 0.55, 5); shine(T.map(([a, b]) => [a, b + 6]), 0.7, 4); }
    const wrap = kind === 'long' ? ['#6b4a2b', '#3a2414', '#1c100a'] : kind === 'katana' ? ['#3a4a6b', '#1e2740', '#0c101c'] : ['#8c4a2c', '#5a2416', '#2c100a'], q = x.createLinearGradient(0, 84, 0, 116); wrap.forEach((v, i) => q.addColorStop(i / 2, v));
    bar(40, G0 + 6, 30, q); for (let a = 62; a < G0 - 10; a += 30) { x.beginPath(); x.moveTo(a, 86); x.lineTo(a + 20, 114); x.moveTo(a + 20, 86); x.lineTo(a, 114); x.strokeStyle = kind === 'katana' ? 'rgba(236,226,200,.8)' : 'rgba(214,164,84,.7)'; x.lineWidth = 5; x.stroke(); }
    if (kind === 'long') { bar(G0 - 2, G0 + 26, 130, gold(35, 165)); shape(() => x.arc(28, 100, 24, 0, 7), gold(76, 124)); } else if (kind === 'katana') { shape(() => x.ellipse(G0 + 14, 100, 13, 36, 0, 0, 7), gold(64, 136)); bar(20, 44, 32, gold(84, 116)); } else if (kind === 'sword') { shape(() => { x.moveTo(G0 - 8, 100); x.lineTo(G0 + 2, 58); x.lineTo(G0 + 32, 70); x.lineTo(G0 + 32, 130); x.lineTo(G0 + 2, 142); }, gold(58, 142)); pommel(28); cloth(26, 26); } else { shape(() => x.ellipse(G0 + 14, 100, 15, 40, 0, 0, 7), gold(60, 140)); pommel(26); cloth(30, 30); }
  }
  x.restore();
}

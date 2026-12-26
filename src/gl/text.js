// 글자: 재기와 줄 나누기 (그리기는 paint.js가 글자 그림판에서 꺼내 씀)
import { iconOf, ICON_W } from './icons.js';
export const FONT = "'Pretendard', 'Noto Sans KR', system-ui, -apple-system, 'Segoe UI', sans-serif";
const mc = document.createElement('canvas').getContext('2d');
export const fontStr = (fs, fw, it, ff) => `${it ? 'italic ' : ''}${ff ? 400 : fw} ${fs}px ${ff ? "'TW Title', Georgia, 'Noto Serif', serif, " : ''}${FONT}`;
export const resetFonts = () => fonts.clear();
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;
const segCache = new Map();
export function graphemes(t) {
  let r = segCache.get(t); if (r) return r;
  r = /^[\x00-\x7f가-힣·…—−]*$/.test(t) ? [...t] : seg ? [...seg.segment(t)].map((x) => x.segment) : t.match(/\p{RI}\p{RI}|\p{Emoji}(?:\p{EMod}|\uFE0F\u20E3?)?(?:\u200D\p{Emoji}(?:\p{EMod}|\uFE0F)?)*|./gsu) || [];
  if (segCache.size > 5000) segCache.clear(); segCache.set(t, r); return r;
}
const fonts = new Map();
export const fnt = (c) => fontOf(c.fs, c.fw, c.it, c.ff);
export function fontOf(fs, fw, it, ff) {
  const k = `${fs}|${fw}|${it ? 1 : 0}|${ff ? 1 : 0}`; let f = fonts.get(k);
  if (!f) { mc.font = fontStr(fs, fw, it, ff); const m = mc.measureText('가g'); f = { k, fs, fw, it, ff, font: mc.font, asc: m.fontBoundingBoxAscent || fs * 0.93, desc: m.fontBoundingBoxDescent || fs * 0.24, w: new Map() }; fonts.set(k, f); }
  return f;
}
export function gw(f, g) { let w = f.w.get(g); if (w === undefined) { if (iconOf(g)) { f.w.set(g, (w = f.fs * ICON_W)); return w; } mc.font = f.font; w = mc.measureText(g).width; f.w.set(g, w); } return w; }
export const textW = (f, t, sp = 0) => { let w = 0; for (const g of graphemes(t)) w += gw(f, g) + sp; return w; };
// 글자 갈래 → 줄을 나눌 수 있는 자리
const kindCache = new Map();
function kind(g) {
  let k = kindCache.get(g); if (k) return k;
  k = /^\s/.test(g) ? 'sp' : /^[가-힣ᄀ-ᇿㄱ-ㆎ]/.test(g) ? 'h' : /^[)\]}」』】〉》’”]/.test(g) ? 'cl' : /^[,.!?;:、。…]/.test(g) ? 'ex' : /^[([{「『【〈《‘“]/.test(g) ? 'op' : /^[%°]/.test(g) ? 'po' : /^[+−$₩±]/.test(g) ? 'pr' : /^\d/.test(g) && !/\uFE0F/.test(g) ? 'nu' : g === '/' ? 'sy' : g === '-' ? 'hy' : g === '—' ? 'b2' : /^(\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{RI})/u.test(g) || (/^\p{Extended_Pictographic}/u.test(g) && (/\uFE0F/.test(g) || /^\p{Emoji_Presentation}/u.test(g) || g.codePointAt(0) > 0x1f000)) ? 'id' : 'al';
  kindCache.set(g, k); return k;
}
export function canBreak(a, b, wb) { // a와 b 사이에서 줄을 바꿔도 되는가
  const x = kind(a), y = kind(b);
  if (y === 'sp') return false; if (x === 'sp') return true;
  if (wb === 'break-all') return y !== 'cl' && y !== 'ex' && x !== 'op';
  if (y === 'cl' || y === 'ex' || y === 'sy' || y === 'hy' || x === 'op') return false;
  if (x === 'b2' || y === 'b2') return !(x === 'b2' && y === 'b2');
  if (y === 'po') return false; if (x === 'pr') return false;
  if (x === 'hy') return y !== 'nu'; if (x === 'sy') return y !== 'nu';
  const I = (k) => k === 'id' || k === 'h', A = (k) => k === 'al' || k === 'nu' || k === 'po';
  if (wb === 'keep-all' && (x === 'h' || x === 'cl' || A(x)) && (y === 'h' || A(y))) return false; // 「(수비 2만)을」처럼 괄호 뒤 조사도 붙여 둠
  if (I(x) || I(y)) return true;
  if (x === 'cl' || x === 'ex') return I(y) || (x === 'cl' && y === 'op');
  return false;
}

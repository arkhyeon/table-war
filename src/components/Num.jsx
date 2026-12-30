// 숫자의 높낮이를 색으로: 등급 이름(「전설」 같은 말) 대신 능력치 숫자에 빛깔을 입힘
//   능력치 60 아래 회색 · 60대 흰색 · 70대 파랑 · 80대 보라 · 90부터 빨강 · 100부터 금색(한계 돌파)   (게임 안 어디서나 같은 뜻)
export const tier = (v) => (v >= 100 ? 5 : v >= 90 ? 4 : v >= 80 ? 3 : v >= 70 ? 2 : v >= 60 ? 1 : 0);
export const Val = ({ v }) => <b className={`v${tier(v)}`}>{v}</b>;
export const RIM = ['#7d7466', '#a8977a', '#6db7ff', '#c79bff', '#ff6a55', '#ffd34d']; // 초상 테두리: 가장 높은 능력의 빛깔
export const Stars = ({ n, of = 5, cls = '' }) => <span className={'stars ' + cls} aria-label={`별 ${n}개`}>{'★'.repeat(n)}<i>{'★'.repeat(of - n)}</i></span>; // 승급한 별
// 카드와 보물의 글: 그 안의 숫자에만 색. k: 0 빛깔 없음 · 2 파랑 · 4 빨강 (귀할수록 뜨거운 색)
const NUM = /([+−×÷]?\d[\d.,]*(?:만 \d+천|%p|%|만|천|배|칸|턴|장|명|곳|일)?)/;
export const Lit = ({ t, k }) => (k ? t.split(NUM).map((x, i) => (i % 2 ? <b key={i} className={`v${k}`}>{x}</b> : x)) : t);
export const heat = (rare) => (rare >= 3 ? 4 : rare === 2 ? 2 : 0); // 카드·보물의 세 층 → 색

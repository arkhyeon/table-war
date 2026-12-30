// ───────── 줄을 보기 좋게 나누기 ─────────
// 왼쪽부터 꽉 채우기만 하면 「…금 / 3천」 「…둘 / 섬」처럼 숫자와 말이 갈리거나 낱말 하나만 다음 줄로 떨어짐.
// 그래서 줄 수는 그대로 두고, 나눌 수 있는 모든 자리에 값을 매겨 가장 덜 어색한 자리를 고름 (작은 값이 좋음)
//   · 가운데로 맞춘 글: 줄 길이가 서로 비슷하게   · 왼쪽으로 맞춘 글: 되도록 채우되, 마지막 줄에 낱말 하나만 남지 않게
//   · 문장이 끝난 자리 > 쉼표·괄호 뒤 > 보통 자리 > 붙여 읽는 말 사이(숫자와 단위, 「할 수 있다」, 「한 턴」, 「더 많이」)
const END = /[.!?…。]["'」』)”’]*$/, PAUSE = /[,·:;—→)」』\]]$/;
const JOSA = '(?:이|가|은|는|을|를|도|만|에|의|로|과|와|나|이나|에서|에게|까지|부터|마다|보다|처럼|밖에|이면|면|입니다|이에요|예요|임|이고|이라|인)?[.,!?…)」]*$';
const DEP = new RegExp('^(?:수|것|게|걸|건|거|때|줄|뿐|만큼|적|지|데|쪽|채|척|듯|바|중|뒤|동안|대로|때문|덕분|정도|이상|이하|쯤|씩|더|덜|때문에|더해|넘게|넘는|남짓|가운데)' + JOSA); // 앞말에 기대는 말
const UNIT = new RegExp('^(?:번|회|곳|명|턴|장|개|칸|배|일|달|해|날|합|채|척|자루|마리|단계|나라|세력|부대|무리)' + JOSA), COUNT = /(?:\d[\d.,]*[%천만억]?|한|두|세|네|몇|여러|다섯|여섯|열)$/; // 셈말과 그 앞의 수
const AUX = /^(?:있|없|않|아니|아닌|못하|못해|말아|마세|주세|줍니|줘요|됩니|돼요|합니다|해요|하세|봅니|보세)/; // 도움 움직씨
const HARD = /^[「『(“‘]*(?:한|두|세|네|첫|이|그|저|새|옛|더|덜|안|못|꼭|막|곧|잘|둘|셋|넷|각|매|온|맨|약|총|단|큰|센|먼|몇|수|가장|턴마다|제|채)$/; // 뒷말을 꾸미는 짧은 말
const SOFT = /^[「『(“‘]*(?:내|우리|적|다른|모든|바로|다시|아주|너무|여러|작은|높은|많은|같은|모두|서로|함께|절반|먼저|이미|아직|조금|거의)$/;
const NUM = /\d[\d.,]*[%천만억]?\S{0,3}$/, LEAD = /^[「(]*[+−×÷±~\d]/, ICON = /^\p{Extended_Pictographic}/u;
// 꾸미는 꼴(「약조한 나라」 「칠 때」)과 목적어(「성을 지킴」)는 뒷말과 붙여 읽고, 「…는 · …면 · …고 · …에」 뒤에서는 한 숨 쉼
const tie = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; if (c < 0 || c > 11171) return 0; const z = w[w.length - 1]; if ('을를'.includes(z)) return 0.06; if (z === '의') return 0.1; if ('은는면고며서니도에만'.includes(z)) return -0.03; const f = c % 28; return f === 4 || f === 8 ? 0.1 : 0; };
const len = (w) => w.replace(/[^\p{L}\p{N}]/gu, '').length;
const memo = new Map();
// 낱말 a와 b 사이에서 줄을 바꾸는 값
export function gapCost(a, b) {
  const k = a + '\u0001' + b; let v = memo.get(k); if (v !== undefined) return v;
  const la = len(a), lb = len(b), end = END.test(a), pause = PAUSE.test(a);
  if (end) v = -0.14;
  else if (pause) v = /[,·]$/.test(a) && lb <= 1 ? 0.12 : -0.05;
  else if (ICON.test(a) && !la) v = 0.6; // 그림 글자만 줄 끝에 남지 않게
  else if (LEAD.test(b)) v = la <= 3 ? 0.42 : 0.16; // 「금 3천」 「피해 +45%」
  else if (NUM.test(a) && lb <= 2) v = 0.4; // 「1만 5천」 「40%가 더」
  else if (HARD.test(a) || DEP.test(b) || (UNIT.test(b) && COUNT.test(a))) v = 0.4;
  else if (AUX.test(b)) v = 0.3;
  else if (SOFT.test(a)) v = 0.14;
  else v = tie(a);
  if (/^[(「『]/.test(b) && !end) v -= 0.04;
  if (memo.size > 6000) memo.clear(); memo.set(k, v); return v;
}
// its[a..b): 한 문단의 조각들({ t, g, w, sp }), cuts: 줄을 바꿀 수 있는 자리(다음 줄이 시작되는 번호), n: 꽉 채워 나눴을 때의 줄 수
// → 고른 자리들 (n-1개), 나눌 길이 없으면 null
const done = new Map(); // 같은 글·같은 너비면 다시 셈하지 않음
export function tidy(its, a, b, cuts, iw, n, center) {
  let h = 7, sum = 0; for (let i = a; i < b; i++) { const it = its[i]; h = (Math.imul(h, 31) + (it.g ? it.g.charCodeAt(0) + it.g.length * 7 : it.t.charCodeAt(0))) | 0; sum += it.w || 0; }
  const k = `${h}|${sum.toFixed(1)}|${b - a}|${iw.toFixed(1)}|${n}|${center ? 1 : 0}`; let r = done.get(k);
  if (r === undefined) { r = split(its, a, b, cuts, iw, n, center)?.map((x) => x - a) || null; if (done.size > 4000) done.clear(); done.set(k, r); }
  return r && r.map((x) => x + a);
}
function split(its, a, b, cuts, iw, n, center) {
  const P = [a, ...cuts, b], m = P.length; if (n < 2 || m <= n || m > 320 || n > 48) return null;
  const words = [], full = [], vis = []; // 조각마다: 낱말 · 너비(끝의 빈칸까지) · 너비(끝의 빈칸 빼고)
  for (let i = 0; i + 1 < m; i++) {
    let w = 0, tail = 0, s = ''; for (let q = P[i]; q < P[i + 1]; q++) { const it = its[q]; if (it.t === 'abs') continue; w += it.w || 0; if (it.sp) tail += it.w; else { if (it.t === 'g') { s += it.g; tail = 0; } else if (it.t === 'box') { s += '□'; tail = 0; } else tail += it.t === 'close' ? 0 : it.w || 0; } }
    words.push(s); full.push(w); vis.push(w - tail);
  }
  const all = full.reduce((x, y) => x + y, 0), aim = all / n, C = Array.from({ length: n + 1 }, () => Array(m).fill(Infinity)), F = Array.from({ length: n + 1 }, () => Array(m).fill(-1)); C[0][0] = 0;
  const gap = words.map((w, i) => (i ? gapCost(words[i - 1], w) : 0));
  for (let l = 1; l <= n; l++) for (let j = l; j < m; j++) {
    if (l === n && j !== m - 1) continue; let w = 0;
    for (let i = j - 1; i >= l - 1; i--) {
      const lw = w + (i === j - 1 ? vis[i] : full[i]); if (i === j - 1) w = vis[i]; else w = lw; if (w > iw + 0.01) break;
      const from = C[l - 1][i]; if (from === Infinity) continue;
      const last = l === n, one = i === j - 1; let c;
      if (center) { c = ((w - aim) / iw) ** 2 * 1.4; if (last && w > aim * 1.25) c += 0.02; }
      else c = last ? Math.max(0, 0.34 - w / iw) ** 2 * 3 : ((iw - w) / iw) ** 2;
      if (one && last && len(words[i]) <= 3) c += 0.12; // 짧은 낱말 하나만 남는 마지막 줄
      c += from + (j < m - 1 ? gap[j] : 0); if (c < C[l][j] - 1e-9) { C[l][j] = c; F[l][j] = i; }
    }
  }
  if (C[n][m - 1] === Infinity) return null;
  const out = []; for (let l = n, j = m - 1; l > 1; l--) { j = F[l][j]; out.unshift(P[j]); } return out;
}

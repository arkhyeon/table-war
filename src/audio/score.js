// 악보 읽기: songs.js의 글자 악보 → 마디마다 낼 소리 목록 (소리 내는 일은 music.js). 화면·소리 기능이 없어도 돌아가서 시험하기 쉬움
import { SONGS, REGION, regionOf } from './songs.js';
export { regionOf };
import { ZONES } from './bank.js';

const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function pitch(s) { const m = /^([a-g])([#b]?)(\d)$/.exec(s); return m ? PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1) : null; }
// 화음 이름 → { root, pcs(뿌리부터 쌓은 음), bass }
export function chord(s) {
  const m = /^([A-G])([#b]?)(m7|maj7|m|7|5|sus)?(?:\/([A-G])([#b]?))?$/.exec(s); if (!m) throw new Error('화음 ' + s);
  const p = (l, a) => (PC[l.toLowerCase()] + (a === '#' ? 1 : a === 'b' ? 11 : 0)) % 12, r = p(m[1], m[2]), q = m[3] || '';
  const iv = q === '5' ? [0, 7] : q === 'sus' ? [0, 5, 7] : q === 'm' ? [0, 3, 7] : q === 'm7' ? [0, 3, 7, 10] : q === '7' ? [0, 4, 7, 10] : q === 'maj7' ? [0, 4, 7, 11] : [0, 4, 7];
  return { root: r, pcs: iv.map((i) => (r + i) % 12), bass: m[4] ? p(m[4], m[5]) : r, third: q === '5' || q === 'sus' ? null : (r + iv[1]) % 12 };
}
// 아래에서부터 화음 음을 쌓음 (맨 아래 옥타브는 셋째 음을 빼서 탁하지 않게)
export function stack(c, base, n = 9) { const l = []; for (let m = base; l.length < n && m < base + 60; m++) { const p = ((m % 12) + 12) % 12; if (!c.pcs.includes(p)) continue; if (p === c.third && m < base + 11 && l.length < 3) continue; if (!l.length && p !== c.bass && m < base + 12) continue; l.push(m); } return l; }
const low = (pc, base) => { let m = base - (((base % 12) - pc + 12) % 12); if (m < base - 6) m += 12; return m; }; // base 가까이의 그 음
export function melody(str) { // 마디 배열: [{ at, len, m, sl, gr, ac }]
  return str.split('|').map((bar) => { let at = 0; const l = []; for (const tk of bar.trim().split(/\s+/)) { const m = /^([~'!]*)(\.|[a-g][#b]?\d)_(\d+)$/.exec(tk); if (!m) throw new Error('음 ' + tk); const len = +m[3]; if (m[2] !== '.') l.push({ at, len, m: pitch(m[2]), sl: m[1].includes('~'), gr: m[1].includes("'"), ac: m[1].includes('!') }); at += len; } l.len = at; return l; });
}
// 가락 전체를 옥타브로 옮겨 그 악기가 편히 내는 자리에 맞춤
function fit(i, ms) { const z = ZONES[i]; if (!z || !ms.length) return 0; const lo = z[0] - 3, hi = z[z.length - 1] + 3, bad = (d) => ms.reduce((q, m) => q + Math.max(0, lo - m - d) + Math.max(0, m + d - hi), 0); return [0, 12, -12, 24].reduce((b, d) => (bad(d) < bad(b) - 0.5 ? d : b), 0); }
const VEL = { X: 1, x: 0.68, o: 0.4 };
const near = (c, last, base) => { // 앞 화음에서 가장 조금 움직이는 자리 (세 음 + 뿌리)
  const cand = stack({ ...c, third: null }, base - 5, 12).filter((m) => m <= base + 17), n = Math.min(c.pcs.length === 2 ? 3 : 4, cand.length); let best = null, bs = 1e9;
  for (let i = 0; i + n <= cand.length; i++) { const v = cand.slice(i, i + n), s = (last ? v.reduce((q, m, k) => q + Math.abs(m - (last[k] ?? m)), 0) : Math.abs(v[0] - base) * 2) + (new Set(v.map((m) => m % 12)).size < c.pcs.length ? 9 : 0); if (s < bs) { bs = s; best = v; } }
  return best;
};
// 마디마다 있어야 할 재료 이름 (music.js가 미리 만들게 시킴)
const zone = (k, m) => { const z = ZONES[k]; let b = 0; for (let i = 1; i < z.length; i++) if (Math.abs(z[i] - m) < Math.abs(z[b] - m)) b = i; return b; };
export const jobFor = (e) => (e.t === 'd' ? `h:${e.i}` : `i:${e.i}:${zone(e.i, e.m)}`);
function needs(bars) { const all = new Set(); for (const b of bars) { b.need = [...new Set(b.ev.map((e) => (e.job = jobFor(e))))]; b.need.forEach((j) => all.add(j)); } return [...all]; }
const cache = {};
// 한 곡을 마디로 펼침: { step(칸 길이 초), len(마디 칸), bars: [{ ev: [...], first }], insts, hits }
export function compile(id, region = 'east') {
  const key = id + '|' + region; if (cache[key]) return cache[key];
  const g = SONGS[id], reg = REGION[region] || REGION.east, W = g.beats * g.div, step = 60 / g.bpm / g.div, name = (i) => reg[i] || i, insts = new Set(), hits = new Set(), bars = [];
  const SEC = {};
  for (const [k, q] of Object.entries(g.s)) {
    const ch = q.ch.split(' ').map((s) => s.split('+').map(chord)), out = Array.from({ length: q.bars }, () => []), at = (b, s) => { const l = ch[b % ch.length]; return l[Math.min(l.length - 1, Math.floor(s / (W / l.length)))]; };
    if (ch.length !== q.bars) throw new Error(`${id} ${k} 화음 ${ch.length}≠${q.bars}`);
    for (const v of q.v) {
      const i = v.i && name(v.i), lv = { lv: v.lv || 0, only: v.only }; if (i && v.k !== 'hit') insts.add(i);
      if (v.k === 'mel') { const M = melody(v.n); if (M.length !== q.bars) throw new Error(`${id} ${k} ${v.i} 마디 ${M.length}≠${q.bars}`); let prev = null; const up = fit(i, M.flat().map((x) => x.m)); M.forEach((bar, b) => { if (bar.len !== W) throw new Error(`${id} ${k} ${v.i} ${b + 1}마디 길이 ${bar.len}≠${W}`); bar.forEach((x) => { const arc = 0.86 + 0.14 * Math.sin(Math.PI * ((b % 4) + x.at / W) / 4); out[b].push({ t: 'n', i, s: x.at, d: x.len, m: x.m + up, v: v.v * arc * (x.ac ? 1.18 : 1) * (x.at % g.div ? 0.92 : 1), sl: x.sl && prev != null ? prev + up : null, gr: x.gr, lead: 1, atk: v.atk, ...lv }); prev = x.m; }); }); }
      else if (v.k === 'arp') { const ps = v.pat.split('|'), z = ZONES[i], up = z && v.base + 12 < z[0] ? 12 : 0; for (let b = 0; b < q.bars; b++) { const pat = ps[b % ps.length]; for (let s = 0; s < W; s++) { const c = pat[s % pat.length]; if (c === '.' || c === '-') continue; const st = stack(at(b, s), v.base + up), m = st[Math.min(st.length - 1, +c)], w = W / ch[b].length; out[b].push({ t: 'n', i, s, d: w * (Math.floor(s / w) + 1) - s, m, arp: 1, v: v.v * (s === 0 ? 1.08 : s % g.div === 0 ? 0.94 : 0.8), ...lv }); } } }
      else if (v.k === 'pad') { let last = null; for (let b = 0; b < q.bars; b++) { const l = ch[b]; l.forEach((c, j) => { last = near(c, last, v.base); const w = W / l.length; last.forEach((m, x) => out[b].push({ t: 'p', i, s: j * w, d: w, m, v: v.v * (x === 0 ? 0.9 : 0.75), fade: v.fade && b === 0 && j === 0, trem: v.trem, side: x % 2 ? 1 : -1, ...lv })); }); } }
      else if (v.k === 'bass') { for (let b = 0; b < q.bars; b++) for (let s = 0; s < W; s++) { const c = v.pat[s % v.pat.length]; if (c === '.' || c === '-') continue; const h = at(b, s), r = low(h.bass, v.base), m = c === 'R' ? r : c === '5' ? low(h.pcs[h.pcs.length > 2 ? 2 : 1], v.base + 7) : c === '8' ? r + 12 : c === 'b' ? r + 1 : c === '7' ? r - 2 : r + (h.third == null || (h.third - h.root + 12) % 12 === 3 ? 3 : 4); let d = 1; while (s + d < W && v.pat[(s + d) % v.pat.length] === '-') d++; out[b].push({ t: d > 3 ? 'p' : 'n', i, s, d, m, v: v.v * (s % g.div === 0 ? 1 : 0.78), side: 0, ...lv }); } }
      else if (v.k === 'drum') { for (const [d, pat] of Object.entries(v.pats)) { hits.add(d); for (let b = 0; b < q.bars; b++) for (let s = 0; s < W; s++) { const a = VEL[pat[(b * W + s) % pat.length]]; if (a) out[b].push({ t: 'd', i: d, s, v: v.v * a, ...lv }); } } }
      else if (v.k === 'hit') { const h = v.i === 'bell'; (h ? insts : hits).add(v.i); for (const [b, s, m] of v.at) out[b].push(h ? { t: 'n', i: 'bell', s, d: W, m: m || 81, v: v.v, ...lv } : { t: 'd', i: v.i, s, v: v.v, ...lv }); }
      else if (v.k === 'run') { for (const [b, s] of v.at) { const sc = v.sc || (ch.some((l) => l.some((c) => c.third != null && (c.third - c.root + 12) % 12 === 3 && c.root === 2)) || id === 'title' ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9]), lo = Math.min(v.from, v.to), hi = Math.max(v.from, v.to), l = []; for (let m = lo; m <= hi; m++) if (sc.includes((((m - 2) % 12) + 12) % 12)) l.push(m); if (v.to < v.from) l.reverse(); l.forEach((m, x) => out[b].push({ t: 'n', i, s: s + x * 0.42 * (1 + 0.5 * (1 - x / l.length)), d: W, m, v: v.v * (0.55 + 0.45 * Math.sin(Math.PI * (x + 1) / (l.length + 1))), run: 1, ...lv })); } }
    }
    for (const b of out) b.sort((a, c) => a.s - c.s || 0);
    SEC[k] = out;
  }
  g.form.forEach((k, n) => SEC[k].forEach((ev, b) => bars.push({ ev, first: b === 0, sec: k, n })));
  return (cache[key] = { id, step, len: W, div: g.div, bars, need: needs(bars), insts: [...insts], hits: [...hits], rest: g.rest, once: !!g.once, loop: g.loop || 0, loopAt: g.loop ? g.s[g.form[0]].bars : 0 });
}

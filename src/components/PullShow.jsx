// 모집 결과 보여 주기: 카드팩을 뜯고 → 카드를 한 장씩 뒤집고 → 능력 90대 장수는 화면 가득한 등장 장면(gl/herofx.js) → 모아 보기
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, document } from '../gl/host.js';
import { view } from '../gl/css.js';
import { burst, ringFx, beam, shakeScreen } from '../gl/fx.js';
import { CUT, OPEN, toneOf, lookOfPack } from '../gl/herofx.js';
import { cutOf } from '../game/herocut.js';
import { portraitURL } from '../game/portrait.js';
import { STATS, KINDS, kindOf } from '../game/band.js';
import { personOf } from '../game/recruit.js';
import { NATS, ERAS, packOf, shortName } from '../game/packs.js';
import { fixJosa } from '../game/josa.js';
import { sfx, holdSfx } from '../audio.js';
import { buzz, BUZZ } from '../haptics.js';
import { Val, tier, RIM, Stars } from './Num.jsx';
import { Trait, lab } from './Band.jsx';

const topOf = (m) => STATS.reduce((a, k) => (m[k] > m[a] ? k : a), 'war');
export const homeOf = (p) => [NATS[p.nat], ...[...p.era].map((e) => ERAS[e]).filter((n) => n !== NATS[p.nat])].slice(0, 2).join(' · ');
export const packScene = (id, best, n) => { const p = packOf(id), [, , who] = lookOfPack(id), q = personOf(who); return { kind: 'pack', id, name: p.name, best, n, man: q.man, t0: null }; };
// r: drawMen이 돌려준 것 하나 · m: 장수단에 있는 그 사람(승급했으면 오른 능력치). 얼굴과 이름은 늘 본디 모습으로
export function cutScene(r, m) {
  const p = r.p, man = p.man, now = m || man, t = topOf(now), C = cutOf(p.name, STATS.indexOf(topOf(p.full))), best = tier(Math.max(...STATS.map((s) => now[s])));
  return { kind: 'cut', name: p.name, man, alias: C.alias, motif: C.motif, toneId: C.tone, tone: toneOf(C.tone), dust: C.dust, way: C.way, home: homeOf(p), stat: STATS.map((s) => [lab[s], now[s], tier(now[s])]), star: r.star || r.up || 1, up: !!r.up, fresh: !!r.fresh, rim: RIM[Math.max(4, best)], top: t, t0: null };
}
// 등장 방식마다: 들이닥치기 몇 ms 전에 소리를 시작하나 · 진동
const LEAD = { slash: 200, bolt: 230, burn: 420, gate: 430, wave: 400, ink: 550, fall: 290, charge: 260, arrows: 500, cannon: 430, stars: 620, bloom: 240, frost: 390, seal: 220, sun: 600, mist: 580 }, HARD = new Set(['fall', 'cannon', 'seal', 'bolt', 'charge', 'slash']);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
function cutCues(S) {
  const H = CUT.HIT, L = [[0, () => sfx('omen')], [H - (LEAD[S.way] || 200), () => sfx(`in${cap(S.way)}`)], [H, () => buzz(HARD.has(S.way) ? BUZZ.ko : BUZZ.crit)], [H + 200, () => sfx('hero')], [H + 560 + (S.star - 1) * 70 + (S.up ? 360 : 0) + 110, () => { if (S.up) { sfx('great'); buzz(BUZZ.hit); } else sfx('shine'); }]];
  S.stat.forEach((_, i) => L.push([H + 780 + i * 100, () => sfx('num')])); return L;
}
const packCues = (S) => [[180, () => { sfx('packIn'); buzz(BUZZ.tick); }], [460, () => sfx('packShake')], ...(S.best > 0 ? [[OPEN.HINT, () => { sfx('hint'); buzz(BUZZ.hit); }]] : []), ...(S.best > 1 ? [[OPEN.HOT, () => { sfx('hot'); buzz(BUZZ.crit); }]] : []), [880, () => sfx('packShake')], [OPEN.TEAR, () => sfx('tear')], [OPEN.BURST, () => { sfx('burst'); buzz(BUZZ.hit); }]];

// 화면 가득한 장면 하나를 시각표대로 틂. 누르면: 드러나기 앞이면 드러나는 때로, 드러난 뒤면 닫힘
export function Scene({ S, onDone }) {
  const pack = S.kind === 'pack', END = pack ? OPEN.END + 160 : CUT.HOLD + CUT.OUT, end = useRef(onDone); end.current = onDone;
  const run = useMemo(() => ({ ids: [] }), [S]);
  useEffect(() => {
    const C = pack ? packCues(S) : cutCues(S); let over = false; const fin = () => { if (!over) { over = true; end.current(); } };
    run.play = () => { run.ids.forEach(clearTimeout); const t = performance.now() - S.t0; run.ids = C.filter(([w]) => w >= t - 4).map(([w, f]) => setTimeout(f, Math.max(0, w - t))); run.ids.push(setTimeout(fin, Math.max(0, END - t))); };
    window.__scene = S; S.onStart = () => { if (!pack) holdSfx(3.4); if (run.want) { run.want = false; run.jump(); } else run.play(); };
    run.jump = () => { const now = performance.now(), t = S.t0 == null ? -1 : now - S.t0; if (t < 0) { run.want = true; return; } if (pack) { fin(); return; } if (t < CUT.HIT - 120) S.t0 = now - (CUT.HIT - 90); else if (t > CUT.HIT + 620 && t < CUT.HOLD) S.t0 = now - CUT.HOLD; else return; run.play(); };
    if (S.t0 != null) run.play(); const safe = setTimeout(fin, END + 4000); // 그림이 끝내 준비되지 않아도 넘어감
    return () => { over = true; clearTimeout(safe); run.ids.forEach(clearTimeout); S.onStart = null; };
  }, [S]); // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(<div className="duel show" scene={S} role="img" aria-label={pack ? `${S.name} 카드팩 개봉` : `${S.name} 등장`} onClick={() => run.jump?.()} />, document.body);
}

const PURPLE = [200, 156, 255, 1], RED = [255, 110, 78, 1];
export default function PullShow({ R, n, id, band, book, onClose, onMan, more }) {
  const calm = view.reduce, one = R.length === 1, best = Math.max(...R.map((r) => r.g)), manOf = (r) => band.men.find((m) => m.k === r.k);
  const [step, setStep] = useState(calm ? 'cards' : 'pack'), [face, setFace] = useState(() => R.map(() => 0)), [cut, setCut] = useState(null), st = useRef({ tm: [], face: R.map(() => 0), quick: false }), box = useRef(null); // face: 0 뒷면 · 1 도는 중 · 2 앞면
  const scene = useMemo(() => packScene(id, best, R.length), [R]), done = face.every((f) => f === 2) && cut == null;
  const wait = (ms, f) => { st.current.tm.push(setTimeout(f, ms)); }, stop = () => { st.current.tm.forEach(clearTimeout); st.current.tm = []; };
  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const put = (i, v) => { st.current.face = st.current.face.map((f, k) => (k === i ? v : f)); setFace(st.current.face); };
  const spot = (i) => () => { const q = box.current?.querySelectorAll('.dr-card')[i]?.getBoundingClientRect(); return q ? [q.left + q.width / 2, q.top + q.height / 2] : null; };
  const flip = (i, quiet) => { put(i, 1); if (!quiet) sfx('flip'); wait(130, () => { put(i, 2); const r = R[i]; if (r.g === 1) { sfx('great'); buzz(BUZZ.hit); beam(spot(i), { col: PURPLE, w: one ? 120 : 52, h: one ? 420 : 230, dur: 900, layer: 'over' }); ringFx(spot(i), { r: one ? 230 : 118, col: PURPLE, layer: 'over', dur: 640 }); burst(spot(i), { n: one ? 44 : 22, col: PURPLE, col2: [120, 190, 255, 1], speed: one ? 190 : 120, size: 6, dur: 900, layer: 'over' }); shakeScreen(one ? 6 : 3, 240); } else if (!quiet) sfx(r.up ? 'shine' : 'pick'); }); };
  // 차례대로 뒤집기. 90대 앞에서는 카드가 들썩인 다음 등장 장면으로
  const next = () => {
    const F = st.current.face, i = F.findIndex((f) => !f); if (i < 0) return; const r = R[i], fast = st.current.quick;
    if (r.hi) { put(i, 0.5); sfx('packShake'); if (!fast) { ringFx(spot(i), { r: one ? 200 : 100, col: RED, layer: 'over', dur: 560 }); burst(spot(i), { n: 18, col: RED, col2: [255, 214, 120, 1], speed: 90, size: 6, dur: 700, layer: 'over' }); } wait(fast ? 60 : 620, () => setCut(i)); return; }
    if (fast) { F.forEach((f, k) => { if (!f && !R[k].hi) put(k, 2); }); sfx('flip'); wait(160, next); return; }
    flip(i); wait(r.g === 1 ? 640 : one ? 400 : 210, next);
  };
  const start = () => { setStep('cards'); wait(calm ? 0 : one ? 420 : 380, next); };
  useEffect(() => { if (calm) start(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const shut = () => { const i = cut; put(i, 2); setCut(null); sfx('card'); ringFx(spot(i), { r: one ? 240 : 130, col: [255, 206, 120, 1], layer: 'over', dur: 620, wait: 60 }); wait(st.current.quick ? 200 : 460, next); };
  const tap = () => { if (done || step !== 'cards' || cut != null || st.current.quick) return; st.current.quick = true; stop(); st.current.face = st.current.face.map((f) => (f === 1 ? 2 : f === 0.5 ? 0 : f)); setFace(st.current.face); next(); }; // 누르면 나머지를 한꺼번에 (90대 등장 장면은 이어서)
  const all = () => { stop(); setCut(null); st.current.face = R.map(() => 2); setFace(st.current.face); sfx('card'); };
  const [, turn] = useState(0); useEffect(() => { const f = () => turn((v) => v + 1); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  const W = window.innerWidth, H = window.innerHeight, wide = !one && W > H && H < 620, bw = one ? 372 : wide ? 660 : 376, bh = one ? 560 : wide ? 400 : 560, fit = Math.min(1.25, (W - 10) / bw, (H - 20) / bh), left = R.filter((r, i) => r.hi && face[i] < 2).length, C = cut != null ? cutScene(R[cut], manOf(R[cut])) : null, S = useMemo(() => C, [cut]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {createPortal(
        <div className="modal-bg ch-bg dr-bg" role="dialog" aria-modal="true" aria-label="모집 결과" onClick={tap}>
          {step === 'cards' && <div className={'dr-fit' + (one ? ' one' : '') + (wide ? ' wide' : '')} ref={box} style={{ width: bw, ...(Math.abs(fit - 1) > 0.01 ? { transform: `scale(${Math.round(fit * 1000) / 1000})` } : {}) }}>
            <div className="dr-cards">{R.map((r, i) => <Card key={i} r={r} m={manOf(r)} f={face[i]} one={one} i={i} onClick={(e) => { e.stopPropagation(); if (done && !one) onMan(r.k); else tap(); }} />)}</div>
            <div className="dr-low">{done ? <><small className="ch-tip">{book ? `도감을 채워 💠 옥 ${book}개를 받았습니다` : one ? '' : '카드를 누르면 장수 정보가 열립니다'}</small><div className="ch-btns" onClick={(e) => e.stopPropagation()}>{more}<button className="primary" onClick={onClose}>확인</button></div></> : <><small className="ch-tip">화면을 누르면 한 번에 공개</small>{left > 0 && <div className="ch-btns" onClick={(e) => e.stopPropagation()}><button className="sm" onClick={all}>모두 건너뛰기</button></div>}</>}</div>
          </div>}
        </div>, document.body)}
      {step === 'pack' && <Scene S={scene} onDone={start} />}
      {S && <Scene key={cut} S={S} onDone={shut} />}
    </>);
}
// 카드 한 장. f: 0 뒷면 · 0.5 들썩임(90대) · 1 도는 중 · 2 앞면. m: 장수단에 있는 그 사람
export function Card({ r, m: now, f, one, i, onClick }) {
  const p = r.p, m = now || p.man, t = topOf(m), g = Math.max(1, tier(m[t])), C = r.hi && cutOf(p.name, STATS.indexOf(topOf(p.full))), w = one ? 196 : 86, h = one ? 356 : 126;
  return (
    <button className={`dr-card f${f === 0.5 ? 'x' : f}` + (f === 2 ? ` r${g}` : r.hi ? ' hot' : r.g === 1 ? ' warm' : '')} style={{ animationDelay: `${i * 0.035}s` }} onClick={onClick} aria-label={f === 2 ? p.name : '뒷면'}>
      {f === 2 && r.g > 0 && <img src={`art:rays|${r.hi ? 4 : 3}`} alt="" className="dr-halo" width={one ? 440 : 176} height={one ? 440 : 176} />}
      {f < 2 ? <img src={`art:back|${r.hi ? 4 : r.g === 1 ? 3 : 0}`} alt="" className="dr-back" width={w} height={h} /> : <span className="dr-front">
        {C && <img src={`art:mark|${C.motif}|${C.tone}`} alt="" className="dr-mark" width={one ? 224 : 98} height={one ? 224 : 98} />}
        <img src={portraitURL(p.man, RIM[g])} alt="" className={C ? 'in' : ''} width={C ? (one ? 102 : 46) : one ? 150 : 70} height={C ? (one ? 102 : 46) : one ? 150 : 70} />
        <b className={(one ? p.name : shortName(p.name, 5)).length > (one ? 9 : 5) ? 'lo' : ''}>{one ? p.name : shortName(p.name, 5)}</b>
        {one ? <><small className="hl">{C ? C.alias : homeOf(p)}</small><span className="ch-st">{STATS.map((s) => <i key={s}>{lab[s]}<Val v={m[s]} /></i>)}</span><span className="ch-tr">{(m.tr || []).slice(0, 2).map((q) => <Trait key={q[0]} t={q} />)}</span><small className="muted">{KINDS[kindOf(m)][0]} · {homeOf(p)}</small></> : <small>{lab[t]} <Val v={m[t]} /></small>}
        {r.up ? <em className="up">★{r.up}</em> : r.fresh ? <em>NEW</em> : null}
        {one && r.up ? <span className="dr-up"><Stars n={r.up} />{fixJosa('승급')}</span> : null}</span>}
    </button>);
}

// 옥(판 밖 재화) 화면: 가진 옥 단추 · 값 치르는 단추 · 옥 쓰는 창
import { useState } from 'react';
import { portraitURL } from '../game/portrait.js';
import { STATS, KINDS, kindOf, worth, restLeft, healNow, againChest, askMan } from '../game/band.js';
import { ITEMS } from '../game/itemdata.js';
import { JADE, healCost, askPrice } from '../game/jade.js';
import { fixJosa } from '../game/josa.js';
import { saveBand } from '../storage.js';
import { useJade, waysFor } from '../purse.js';
import { uiConfirm } from '../dialog.js';
import { toast } from '../toast.js';
import { sfx } from '../audio.js';
import { Val, tier } from './Num.jsx';
import { Sheet, mmss, useRest, lab, Trait } from './Band.jsx';

const pct = (v) => (v >= 0.1 ? Math.round(v * 100) : v >= 0.01 ? (v * 100).toFixed(1) : (v * 100).toFixed(2)) + '%';
export const JadePill = ({ onClick }) => <button className="sm jade-pill" onClick={onClick} aria-label="옥 쓰기">💠 <b>{useJade().toLocaleString()}</b></button>;
// 값 치르는 단추 (치르는 길마다 하나). 모자라면 꺼짐
export function Pay({ kind, cost, why, label, onPaid, ask, cls = '', disabled = false }) {
  useJade(); const [busy, setBusy] = useState(false);
  return waysFor(kind, cost, why).map((w) => <button key={w.by} className={'pay ' + cls} disabled={disabled || busy || !w.ok} onClick={async (e) => { e.stopPropagation(); if (ask && !(await uiConfirm(ask, { ok: `💠 ${cost} 쓰기` }))) return; setBusy(true); const ok = await w.run(); setBusy(false); if (ok) onPaid(w.by); else sfx('no'); }}>{label && <span>{label}</span>}<b>💠 {cost}</b></button>);
}
// 다친 사람 모두 바로 낫기
export function HealAll({ band, setBand, cls }) {
  useRest(band); const L = band.men.filter((m) => restLeft(m) > 0), cost = L.reduce((a, m) => a + healCost(restLeft(m)), 0); if (!L.length) return null;
  return <Pay kind="heal" cost={cost} why="바로 낫기" cls={cls} label={`🩹 ${L.length > 1 ? `${L.length}명 ` : ''}바로 낫기`} onPaid={() => { const b = JSON.parse(JSON.stringify(band)); L.forEach((m) => healNow(b, m.k)); saveBand(b); setBand(b); sfx('shine'); toast(fixJosa(`${L.map((m) => m.name).join('·')}이(가) 자리를 털고 일어났어요`)); }} />;
}

// ── 옥 쓰는 창 ──
export function JadeSheet({ band, setBand, onClose }) {
  const n = useJade(), z = band.last, hurt = band.men.some((m) => restLeft(m) > 0); useRest(band);
  const act = (f) => { const b = JSON.parse(JSON.stringify(band)); const r = f(b); saveBand(b); setBand(b); return r; };
  const men = (z?.men || []).slice().sort((a, b) => worth(b) - worth(a)), sm = men.reduce((a, m) => a + m.odds, 0) || 1, si = (z?.items || []).reduce((a, x) => a + x.odds, 0) || 1, C = z && againChest({ ...band, chest: null }, true); // C: 열어 보기 전의 상자 (확률을 보여 주려고)
  return (
    <Sheet title={`💠 옥 ${n.toLocaleString()}개`} cls="jd" onClose={onClose}>
      {hurt && <section><h4>다친 사람</h4>{band.men.filter((m) => restLeft(m) > 0).map((m) => <div key={m.k} className="jd-row"><img src={portraitURL(m, '#6d655a')} alt="" width={46} height={46} /><span className="jd-t"><b>{m.name}</b><small>🩹 {mmss(restLeft(m))} 뒤에 나아요</small></span><Pay kind="heal" cost={healCost(restLeft(m))} why="바로 낫기" label="바로 낫기" onPaid={() => { act((b) => healNow(b, m.k)); sfx('shine'); }} /></div>)}</section>}
      {z && (men.length > 0 || z.items.length > 0) ? <>
        <section><h4>상자 한 번 더 <small className="muted">{z.at || `난세 ${z.lv}단계`}</small></h4>
          <div className="jd-row"><img src="art:chest|0|0" alt="" width={64} height={58} /><span className="jd-t"><b>{z.more > 0 ? '한 장은 꽝이 아니에요' : '이번 판은 다 썼어요'}</b><small>{z.more > 0 ? '카드 석 장을 다시 받아요' : '다음 판이 끝나면 또 열 수 있어요'}</small></span>{z.more > 0 ? <Pay kind="again" cost={JADE.again} why="상자 한 번 더" label="열기" onPaid={() => { act((b) => againChest(b)); onClose(); }} /> : null}</div>
          <details className="jd-odds"><summary>확률 보기</summary><small>카드 한 장마다 장수 {pct(C.p[0])} · 보물 {pct(C.p[1])} · 꽝 {pct(1 - C.p[0] - C.p[1])}. 석 장 가운데 한 장은 장수나 보물이 꼭 나와요.</small>{men.map((m) => <span key={m.name}><small>{m.name}</small><small>{pct((C.p[0] * m.odds) / sm)}</small></span>)}{z.items.map((x) => <span key={x.k}><small>{ITEMS[x.k].name}</small><small>{pct((C.p[1] * x.odds) / si)}</small></span>)}</details></section>
        {men.length > 0 && <section><h4>모셔 오기 <small className="muted">{z.ask > 0 ? '지난 판에서 만난 사람 가운데 한 명' : '한 판에 한 명까지예요'}</small></h4>
          {men.map((m) => <div key={m.name} className="jd-row"><img src={portraitURL(m, ['#a8977a', '#a8977a', '#6db7ff', '#c79bff', '#ff6a55'][tier(Math.max(...STATS.map((s) => m[s] || 0)))])} alt="" width={50} height={50} /><span className="jd-t"><span><b>{m.name}</b><small className="hl">{KINDS[kindOf(m)][0]}</small>{(m.tr || []).slice(0, 1).map((t) => <Trait key={t[0]} t={[t[0], Math.min(2, t[1])]} />)}</span><span className="bd-st">{STATS.map((s) => <i key={s}>{lab[s][0]}<Val v={m[s]} /></i>)}</span></span>
            <Pay kind="ask" cost={askPrice(m)} why={`${m.name} 모셔 오기`} disabled={!(z.ask > 0)} ask={fixJosa(`${m.name}을(를) 장수단으로 모셔 올까요?\n옥 ${askPrice(m)}개를 씁니다. 지금 ${n}개가 있어요.`)} onPaid={() => { act((b) => askMan(b, m.name)); sfx('join'); toast(fixJosa(`🎉 ${m.name}이(가) 장수단에 들어왔어요`)); }} /></div>)}</section>}
      </> : <p className="muted jd-none">판을 한 번 끝내면 그 판에서 만난 사람들이 여기에 와요. 옥으로 상자를 한 번 더 열거나, 마음에 든 한 사람을 모셔 올 수 있어요.</p>}
      <section className="jd-how"><h4>옥은 이렇게 모여요</h4><small>판이 끝날 때 — 이기면 더 많이</small><small>난세 단계를 처음 이기면 +{JADE.stage}</small><small>새 싸움터를 이기면 +{JADE.field}, 한 단계의 다섯 곳을 다 이기면 +{JADE.all} 더</small><small>업적 하나마다 +{JADE.medal}</small><small>오늘의 첫 판 +{JADE.today}</small><small>상자에서 꽝이 나오면 한 장에 +{JADE.blank}</small></section>
    </Sheet>);
}

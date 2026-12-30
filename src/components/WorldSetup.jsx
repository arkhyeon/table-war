import { useState } from 'react';
import { worldGame, WORLD_ERAS, WORLD_DIFF } from '../game/worldStart.js';
import { WORLD, CARD_EVERY } from '../game/hex14rogue.js';
import { loadSlot, GLOBE, loadBand } from '../storage.js';
import { uiConfirm } from '../dialog.js';
import { pref, setPref } from '../prefs.js';
import { describe } from './SaveSlots.jsx';
import { CardIcon } from './RogueHud.jsx';
import { BandMake, BandPanel, useRest } from './Band.jsx';
import { outMen } from '../game/band.js';
import Chest from './Chest.jsx';

// 세계 정복: 장수단이 없으면 먼저 만들고, 있으면 시대 → 난이도 → 지도에서 성 고르기 (WorldPick.jsx)
export default function WorldSetup(props) {
  const [band, setBand] = useState(loadBand), { run, onResume } = props;
  const on = run && <button className="primary home-btn home-go rs-run" onClick={onResume}><span><b>하던 정복 이어하기</b><small>{describe(run, true).title.replace('🌍 ', '')} — {describe(run, true).sub}</small></span><i>▶</i></button>;
  if (!band?.men?.length) return <BandMake top={on} onDone={setBand} onClose={props.onClose} />;
  return <Pick {...props} top={on} band={band} setBand={setBand} />;
}

const RULES = [['🏯', '이기는 길', `세계의 성 ${Math.round(WORLD.city * 100)}%를 모으면 남은 나라가 모두 뭉쳐 덤벼요. 그 맹주의 도읍을 빼앗으면 세계 통일!`], ['🏳️', '도읍', '도읍을 빼앗으면 그 나라의 나머지 성과 장수까지 따라 항복해요. 큰 나라는 절반씩'], ['🃏', '난세처럼', `천명 카드(${CARD_EVERY}순마다)·고비·기연이 그대로 있어요`], ['⏳', '길이', '순 제한이 없어요. 보통 80~120순쯤 걸리고, 저절로 저장돼요']];
const LV = { easy: ['🌱', '#4f7a34'], normal: ['⚔️', '#7d6036'], hard: ['🔥', '#8e2f1c'] };
function Pick({ onStart, onClose, setBusy, top, band, setBand, run }) {
  useRest(band); const none = !outMen(band).length;
  const [era, setEra] = useState(() => { const v = pref('worldEra', ''); return WORLD_ERAS[v] ? v : Object.keys(WORLD_ERAS)[0]; }), [diff, setDiff] = useState(() => { const v = pref('worldDiff', 'normal'); return WORLD_DIFF[v] ? v : 'normal'; }), [fog, setFog] = useState(() => pref('worldFog', true));
  const go = async () => {
    if (run && loadSlot(GLOBE) && !(await uiConfirm('하던 세계 정복이 있습니다. 새 성에서 시작하면 사라집니다.', { ok: '새로 시작' }))) return;
    setPref('worldEra', era); setPref('worldDiff', diff); setPref('worldFog', fog); setBusy(true);
    setTimeout(() => { try { const g = worldGame({ id: era, seed: Math.random().toString(36).slice(2, 8), diff, fog, name: (outMen(band).find((m) => m.me) || outMen(band)[0]).name }); onStart(g.world, g.scn, g.s); } catch (e) { console.error(e); setBusy(false); } }, 60);
  };
  return (
    <div className="rogue-setup world-setup">
      <div className="row setup-top"><h2>🌍 세계 정복</h2><button onClick={onClose}>← 처음으로</button></div>
      <p className="rs-say">세계 지도에서 성 하나를 골라, 내 장수단만으로 온 세계를 하나로 만듭니다.</p>
      {top}
      <BandPanel band={band} setBand={setBand} onReset={() => setBand(null)} />
      {band.chest && <Chest band={band} setBand={setBand} onClose={() => {}} />}
      <h4>시대</h4>
      <div className="ws-era">{Object.entries(WORLD_ERAS).map(([id, [when, say]]) => <button key={id} className={'rs-opt' + (era === id ? ' sel' : '')} aria-pressed={era === id} onClick={() => setEra(id)}><b>{when}</b><small>{say.replaceAll('·', ' · ')}</small></button>)}</div>
      <h4>난이도</h4>
      <div className="rs-org">{Object.entries(WORLD_DIFF).map(([k, d]) => <button key={k} className={'rs-opt cd-row' + (diff === k ? ' sel' : '')} aria-pressed={diff === k} onClick={() => setDiff(k)}><CardIcon c={{ icon: LV[k][0] }} bg={LV[k][1]} /><span><b>{d.name}</b><small>{d.desc}</small></span></button>)}</div>
      <h4>지도</h4>
      <div className="rs-org">{[[true, '🌫️', '안개', '#3d5674', '내 성과 부대 둘레만 보여요. 세계를 밝혀 가며 나아가요'], [false, '🗺️', '모두 공개', '#4f7a34', '온 세계와 적 병력이 처음부터 다 보여요']].map(([v, icon, nm, bg, d]) => <button key={nm} className={'rs-opt cd-row' + (fog === v ? ' sel' : '')} aria-pressed={fog === v} onClick={() => setFog(v)}><CardIcon c={{ icon }} bg={bg} /><span><b>{nm}</b><small>{d}</small></span></button>)}</div>
      <h4>이렇게 해요</h4>
      <div className="rs-info">{RULES.map(([ic, k, v]) => <span key={k}><i>{ic}</i><b>{k}</b><small>{v}</small></span>)}</div>
      <div className="rs-go"><button className="primary" disabled={none} onClick={go}>{none ? '장수단이 모두 쉬는 중' : '시작할 성 고르러 가기 ▶'}</button></div>
    </div>
  );
}

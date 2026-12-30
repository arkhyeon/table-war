import { useState } from 'react';
import { worldGame, WORLD_ERAS, WORLD_DIFF } from '../game/worldStart.js';
import { WORLD, CARD_EVERY } from '../game/hex14rogue.js';
import { loadSlot, GLOBE, loadBand } from '../storage.js';
import { uiConfirm } from '../dialog.js';
import { pref, setPref } from '../prefs.js';
import { describe } from './SaveSlots.jsx';
import { CardIcon } from './RogueHud.jsx';
import { BandMake, useRest } from './Band.jsx';
import { BandPanel } from './BandHall.jsx';
import { load } from '../loading.js';
import { toast } from '../toast.js';
import { outMen } from '../game/band.js';
import Chest from './Chest.jsx';

// 세계 정복: 장수단이 없으면 먼저 만들고, 있으면 시대 → 난이도 → 지도에서 성 고르기 (WorldPick.jsx)
export default function WorldSetup(props) {
  const [band, setBand] = useState(loadBand), { run, onResume } = props;
  const on = run && <button className="primary home-btn home-go rs-run" onClick={onResume}><span><b>정복 이어하기</b><small>{describe(run, true).title.replace('🌍 ', '')} — {describe(run, true).sub}</small></span><i>▶</i></button>;
  if (!band?.men?.length) return <BandMake done="결성 완료" onDone={setBand} onClose={props.onClose} />;
  return <Pick {...props} top={on} band={band} setBand={setBand} />;
}

const RULES = [['🏯', '승리 조건', `세계의 성 ${Math.round(WORLD.city * 100)}%를 점령하면 남은 세력이 연합합니다. 맹주의 도읍을 함락하면 세계 통일!`], ['🏳️', '도읍 함락', '도읍을 잃은 세력은 남은 성과 장수까지 항복합니다. 대국은 절반씩 넘어옵니다'], ['🛡', '수호성', '도읍은 가장 가까운 성 3곳이 지킵니다. 수호성부터 함락하세요'], ['🃏', '천명', `천명 카드(${CARD_EVERY}턴마다)·고비·기연 등장`], ['⏳', '플레이 시간', '턴 제한 없음 · 보통 80~120턴 · 자동 저장']];
const LV = { easy: ['🌱', '#4f7a34'], normal: ['⚔️', '#7d6036'], hard: ['🔥', '#8e2f1c'] };
function Pick({ onStart, onClose, top, band, setBand, run }) {
  useRest(band); const none = !outMen(band).length;
  const [era, setEra] = useState(() => { const v = pref('worldEra', ''); return WORLD_ERAS[v] ? v : Object.keys(WORLD_ERAS)[0]; }), [diff, setDiff] = useState(() => { const v = pref('worldDiff', 'normal'); return WORLD_DIFF[v] ? v : 'normal'; }), [fog, setFog] = useState(() => pref('worldFog', true));
  const go = async () => {
    if (run && loadSlot(GLOBE) && !(await uiConfirm('진행 중인 세계 정복이 있습니다.\n새로 시작하면 기록이 사라집니다.', { ok: '새로 시작' }))) return;
    setPref('worldEra', era); setPref('worldDiff', diff); setPref('worldFog', fog);
    load('세계 정복', [
      ['세계를 펼치는 중', 6, () => worldGame({ id: era, seed: Math.random().toString(36).slice(2, 8), diff, fog, name: (outMen(band).find((m) => m.me) || outMen(band)[0]).name })],
      ['전장으로 향하는 중', 0.4, (g) => onStart(g.world, g.scn, g.s)],
    ], { sub: `${WORLD_ERAS[era][0]} · ${WORLD_DIFF[diff].name}` }).catch((e) => { console.error(e); toast('게임을 시작하지 못했습니다. 다시 시도하세요.'); });
  };
  return (
    <div className="rogue-setup world-setup">
      <div className="row setup-top"><h2>세계 정복</h2><button onClick={onClose}>← 처음으로</button></div>
      <p className="rs-say">세계 지도에서 거점을 선택하고, 장수단을 이끌어 세계를 통일하세요.</p>
      {top}
      <BandPanel band={band} setBand={setBand} />
      {band.chest && <Chest band={band} setBand={setBand} onClose={() => {}} />}
      <h4>시대</h4>
      <div className="ws-era">{Object.entries(WORLD_ERAS).map(([id, [when, say]]) => <button key={id} className={'rs-opt' + (era === id ? ' sel' : '')} aria-pressed={era === id} onClick={() => setEra(id)}><b>{when}</b><small>{say.replaceAll('·', ' · ')}</small></button>)}</div>
      <h4>난이도</h4>
      <div className="rs-org">{Object.entries(WORLD_DIFF).map(([k, d]) => <button key={k} className={'rs-opt cd-row' + (diff === k ? ' sel' : '')} aria-pressed={diff === k} onClick={() => setDiff(k)}><CardIcon c={{ icon: LV[k][0] }} bg={LV[k][1]} /><span><b>{d.name}</b><small>{d.desc}</small></span></button>)}</div>
      <h4>전장의 안개</h4>
      <div className="rs-org">{[[true, '🌫️', '켜기', '#3d5674', '내 성과 부대 주변만 시야 확보'], [false, '🗺️', '끄기', '#4f7a34', '세계 지도와 적 병력 공개']].map(([v, icon, nm, bg, d]) => <button key={nm} className={'rs-opt cd-row' + (fog === v ? ' sel' : '')} aria-pressed={fog === v} onClick={() => setFog(v)}><CardIcon c={{ icon }} bg={bg} /><span><b>{nm}</b><small>{d}</small></span></button>)}</div>
      <h4>규칙</h4>
      <div className="rs-info">{RULES.map(([ic, k, v]) => <span key={k}><i>{ic}</i><b>{k}</b><small>{v}</small></span>)}</div>
      <div className="rs-go"><button className="primary" disabled={none} onClick={go}>{none ? '출전 가능한 장수 없음' : '거점 선택 ▶'}</button></div>
    </div>
  );
}

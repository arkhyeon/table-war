import { uiConfirm, uiAlert } from '../dialog.js';
import { useEffect, useState } from 'react';
import { SLOT_COUNT, ROGUE, GLOBE, loadSlot, writeSlot, deleteSlot } from '../storage.js';
import { cloud, cloudList, cloudLoad, cloudSave, cloudDelete } from '../cloud.js';
import { getScenario } from '../game/scenarios.js';
import { fmtYear, yearOf } from '../game/weather.js';
import { dateOf } from '../game/hex14.js';
import { runEnd } from '../game/hex14rogue.js';
import { FIELDS, aim, byCities } from '../game/hex14field.js';
import { WORLD_DIFF } from '../game/worldStart.js';

// 저장 목록: 0번은 자동 저장, 1~3번은 수동 슬롯
const whenOf = (t) => (t ? new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
export function describe(d, short) { // short: 저장한 때는 빼고
  if (!d?.state) return null;
  const st = d.state;
  const me = st.nations?.[st.playerId];
  const when = short ? '' : whenOf(d.savedAt);
  const title = `${me?.name || '?'} · ${getScenario(d.scenarioId)?.name || d.scenarioId}`;
  // 육각 전장 저장: 지역 대신 도시 수로 표시
  if (st.mode === 'hex14') {
    const cities = (st.castles || []).filter((c) => c.kind !== 'pass');
    const mine = cities.filter((c) => c.owner === st.playerId).length;
    if (st.rogue?.world) return { title: `🌍 ${me?.name || '?'} · 세계 정복 (${WORLD_DIFF[st.opts?.difficulty]?.name || '보통'})`, sub: `${dateOf(st, st.startYear)} · 성 ${mine}/${st.rogue.goal}${st.over ? ' · 끝남' : ''}${when ? ` · ${when}` : ''}` };
    if (st.rogue) return { title: `🎲 ${me?.name || '?'} · 난세 ${st.rogue.lv}단계${st.rogue.field ? ` ${FIELDS[st.rogue.field].name}` : ''}`, sub: `${Math.min(st.turn, runEnd(st))}/${runEnd(st)}턴 · ${!st.rogue.unify && !byCities(st) ? `성 ${mine}곳${st.rogue.field === 'seal' ? ` · 옥새 ${aim(st).have}/${st.rogue.need}턴` : ''}` : `성 ${mine}/${st.rogue.goal}`}${st.over ? ' · 끝남' : ''}${when ? ` · ${when}` : ''}` };
    return { title: `🏯 ${title}`, sub: `${dateOf(st, st.startYear)} · 도시 ${mine}/${cities.length}${st.over ? ' · 종료됨' : ''}${when ? ` · ${when}` : ''}` };
  }
  const regions = st.regions || [];
  const land = regions.filter((r) => !r.sea).length;
  const mine = regions.filter((r) => !r.sea && r.owner === st.playerId).length;
  return {
    title,
    sub: `${st.turn}턴 (${fmtYear(yearOf(st.turn, getScenario(d.scenarioId)?.startYear ?? 1))}) · 영토 ${mine}/${land}곳${st.gameOver ? ' · 종료됨' : ''}${when ? ` · ${when}` : ''}`,
  };
}

export default function SaveSlots({ current, onLoad, onSaved }) {
  const [, bump] = useState(0);
  const [cloudMeta, setCloudMeta] = useState({}); // 클라우드 저장 요약
  const [busy, setBusy] = useState(false);
  const refresh = () => cloudList(SLOT_COUNT).then(setCloudMeta);
  useEffect(() => { refresh(); }, []);
  const ids = [0, ...[ROGUE, GLOBE].filter((k) => loadSlot(k)), ...Array.from({ length: SLOT_COUNT }, (_, i) => i + 1)];
  return (
    <div className="slots">
      {ids.map((k) => {
        const d = loadSlot(k);
        const cm = cloudMeta[k];
        // 브라우저 저장과 클라우드 저장 중 더 최근 것
        const useCloud = cm && (!d || (cm.savedAt || 0) > (d.savedAt || 0));
        const info = useCloud ? cm.info : describe(d, true), at = useCloud ? '' : whenOf(d?.savedAt);
        const has = !!d || !!cm;
        return (
          <div key={k} className={'slot' + (current && k > 0 && has ? ' wide' : '')}>
            <div className="info">
              <b>{k === 0 ? '⏱️ 자동 저장' : k === ROGUE ? '🎲 난세 도전' : k === GLOBE ? '🌍 세계 정복' : `💾 슬롯 ${k}`}{useCloud ? ' ☁️' : ''}{at && <i>{at}</i>}</b>
              <small>{info ? <>{info.title.replace(/^(🎲|🌍) /u, '')}<br />{info.sub}</> : has ? '저장됨' : '비어 있음'}</small>
            </div>
            {current && k > 0 && (
              <button
                className="sm"
                onClick={async () => {
                  if (has && !(await uiConfirm(`슬롯 ${k}에 덮어쓰시겠습니까?`))) return;
                  const ok = await writeSlot(k, current);
                  cloudSave(k, current, describe({ ...current, savedAt: Date.now() }));
                  bump((v) => v + 1);
                  setTimeout(refresh, 1500);
                  onSaved?.(ok ? `슬롯 ${k}에 저장했습니다.` : (await cloud()) ? '이 기기 저장 공간이 부족해 클라우드에만 저장합니다.' : '저장 공간이 부족해 저장하지 못했습니다. 기기의 저장 공간을 확인하세요.', !ok);
                }}
              >
                저장
              </button>
            )}
            {has && (
              <button
                className="sm primary"
                disabled={busy}
                onClick={async () => {
                  if (!useCloud) return onLoad(d);
                  setBusy(true);
                  const cd = await cloudLoad(k).catch(() => null);
                  setBusy(false);
                  if (cd) onLoad(cd);
                  else if (d) onLoad(d);
                  else uiAlert('클라우드 저장을 불러오지 못했습니다. 잠시 후 다시 시도하세요.');
                }}
              >
                {busy ? '불러오는 중…' : '불러오기'}
              </button>
            )}
            {has && k !== 0 && (
              <button
                className="sm"
                title="슬롯 비우기"
                onClick={async () => {
                  if (!(await uiConfirm(k === ROGUE ? '진행 중인 난세 도전을 삭제하시겠습니까?' : k === GLOBE ? '진행 중인 세계 정복을 삭제하시겠습니까?' : `슬롯 ${k}를 삭제하시겠습니까?`))) return;
                  deleteSlot(k);
                  if (typeof k === 'number') await cloudDelete(k);
                  bump((v) => v + 1);
                  refresh();
                }}
              >
                🗑️
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

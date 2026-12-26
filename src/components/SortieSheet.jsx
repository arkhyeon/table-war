import { useEffect, useMemo, useState } from 'react';
import CModal from './CModal.jsx';
import Slider from './Slider.jsx';
import { sortie, orderNew, commandCap, gensOf, fogOn, sightOf, troopsHidden, enemy, findPath, siegeCost } from '../game/hex14.js';
import { ROLES, jobGen } from '../game/hex14gov.js';
import { foeDistances, pathDays } from '../game/hex14reach.js';
import { siegeOdds, foeOdds, wouldBe, bestGens, party, holdBack, knownGuard, RANK, GRADES } from '../game/hex14odds.js';
import { document } from '../gl/host.js';
import { canScout, scoutAim, startScout, SCOUT_LIGHT } from '../game/hex14scout.js';
import { fmtTroops, fmtGold } from '../game/format.js';
import { fixJosa } from '../game/josa.js';
import { pref, setPref } from '../prefs.js';

// 출진 창: 장수 목록만 밀리고, 목표·병력·단추는 늘 아래에 남음.
// 목표(가까운 적 성·부대)를 고르면 지금 고른 장수·병력으로 쳤을 때의 승산이 바로 보이고, 출진하자마자 그리로 감
const K = 1000, low = (v) => Math.max(0, Math.floor(v / K) * K);
export default function SortieSheet({ open, onClose, castle, game, grid, pid, gens, row, act, toast, onDone, aim0 = null }) {
  const [ids, setIds] = useState([]), [amt, setAmt] = useState(0), [aim, setAim] = useState(null), [top, setTop] = useState([]), [march, setMarch] = useState(() => pref('march', false)), [engPick, setEngPick] = useState(null); // march: 연속 진격으로 내보냄 (마지막에 고른 대로 기억) · top: 알아서 골라 준 장수 — 목록 맨 위로 (하나씩 눌러 고칠 때는 줄이 뛰지 않게 그대로)
  const see = useMemo(() => { const v = fogOn(game) || troopsHidden(game) ? sightOf(game, grid) : null; return (t) => !v || !!v[t]; }, [game, grid]);
  // 둘레의 위험: 6칸 안을 돌아다니는 적 부대 + 8칸 안 적 성 가운데 가장 센 곳 (보이는 것만)
  const danger = useMemo(() => {
    const foes = game.units.filter((u) => enemy(game, pid, u.nation) && see(u.tile) && grid.dist(u.tile, castle.tile) <= 6).reduce((a, u) => a + u.troops, 0);
    const big = game.castles.filter((c) => c.owner !== pid && c.owner !== null && c.owner >= 0 && enemy(game, pid, c.owner) && see(c.tile) && grid.dist(c.tile, castle.tile) <= 8 * (grid.k || 1)).reduce((a, c) => Math.max(a, c.troops), 0);
    return { foes, big };
  }, [game, grid, pid, castle, see]);
  const cap = commandCap(game, ids), max = low(Math.min(cap, castle.troops - 500)), n = Math.min(amt, max);
  // 기본 병력: 둘레의 적만큼은 성에 남기되 절반까지만 (장수를 바꿔 골라도 성이 비지 않게). 다 데려가려면 「최대」
  const safe = (g) => low(Math.min(commandCap(game, g), castle.troops - Math.max(500, Math.min(castle.troops * 0.5, Math.max(castle.troops * 0.2, danger.foes, danger.big * 0.3)))));
  const jobOf = (g) => Object.keys(ROLES).find((r) => jobGen(game, castle, r)?.id === g.id);
  const pick = (g) => { setIds(g); setAmt(safe(g)); };
  const best = (k) => bestGens(game, castle, k);
  useEffect(() => { if (!open) return; const g = best(aim0 ? 3 : 1); setIds(g); setTop(g); setAmt(aim0 ? low(Math.min(commandCap(game, g), aim0.n || castle.troops - holdBack(game, grid, castle, aim0.kind === 'unit' ? aim0.id : null))) : safe(g)); setAim(aim0); setEngPick(null); }, [open, castle.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // 칠 만한 곳: 가까운 적 성 다섯과 바로 앞의 적 부대, 그리고 보름 안에 닿는 다른 내 성을 에워싼 적(구원)
  const is0 = (x) => x.kind === aim0?.kind && x.id === aim0.id;
  const foes = useMemo(() => {
    if (!open || !ids.length) return [];
    const u = { ...wouldBe(game, castle, ids, 5000), id: -1, path: [] }, know = (t) => see(t) || !!game.seen?.[t];
    const l = foeDistances(game, grid, u, { R: 24 * (grid.k || 1), max: 14, see, known: know }).filter((x) => x.days !== null);
    for (const x of l) if (x.kind === 'unit') x.at = game.castles.find((c) => c.owner === pid && c.id !== castle.id && grid.dist(c.tile, x.tile) <= 1)?.name;
    const out = [...l.filter((x) => x.kind === 'unit' && (x.n <= 5 || (x.at && x.days <= 15))).slice(0, 3), ...l.filter((x) => x.kind === 'castle').slice(0, 5)];
    if (aim0 && !out.some((x) => x.kind === aim0.kind && x.id === aim0.id)) { const c = aim0.kind === 'castle' ? game.castles[aim0.id] : game.units.find((x) => x.id === aim0.id), p = c && findPath(game, grid, castle.tile, c.tile, pid, !!castle.port); if (p) out.unshift({ kind: aim0.kind, id: aim0.id, tile: c.tile, n: grid.dist(castle.tile, c.tile), days: pathDays(game, grid, u, p) }); }
    return aim0 ? out.sort((a, b) => is0(b) - is0(a)) : out; // 미리 고른 목표는 맨 앞에
  }, [open, ids.join(), game, grid, castle]); // eslint-disable-line react-hooks/exhaustive-deps
  const eyes = useMemo(() => open && canScout(game) && scoutAim(game, grid, { ...wouldBe(game, castle, [], K), id: -1 })?.kind === 'look', [open, game, grid, castle]); // 아직 못 본 땅이 있을 때만 「정찰」
  if (!open) return null;
  const me = { ...wouldBe(game, castle, ids, n), id: -1 };
  // 같은 성으로 이미 간 부대가 있으면 함께 셈
  const odds1 = (x, siege) => { if (n < K) return null; if (x.kind === 'unit') return foeOdds(game, grid, me, game.units.find((u) => u.id === x.id)); const c = game.castles[x.id], us = party(game, grid, siege ? { ...me, siege: true } : me, c), o = siegeOdds(game, grid, us, c); return o && { ...o, pals: us.length - 1 }; };
  // 공성병기: 성벽이 남은 성이면 함께 셈. 그래야 이길 만해지면 저절로 켬 (눌러서 끌 수 있음)
  const cost = siegeCost(game, pid), engOk = (x) => x?.kind === 'castle' && game.nations[pid].gold >= cost && (knownGuard(game, grid, game.castles[x.id], pid)?.dur || 0) > 300;
  const engOf = (x, a) => { if (!engOk(x)) return false; if (engPick !== null && x.kind === aim?.kind && x.id === aim.id) return engPick; const b = a && odds1(x, true); return !!b && (RANK[b.g] > RANK[a.g] || (b.days !== null && a.days !== null && b.days <= a.days * 0.6 && b.loss < a.loss - cost / 10)); };
  const oddsOf = (x) => { const a = odds1(x, false), eng = engOf(x, a), o = eng ? odds1(x, true) : a; return o && { ...o, eng }; };
  const nameOf = (x) => { if (x.kind === 'castle') return game.castles[x.id].name; const u = game.units.find((q) => q.id === x.id); return `${gensOf(game, u.gens)[0]?.name || (u.outlaw ? u.outlaw : '적')} 부대`; };
  const look = aim?.kind === 'scout' && eyes, cur = aim && foes.find((x) => x.kind === aim.kind && x.id === aim.id), od = cur && oddsOf(cur), left = castle.troops - n, weak = danger.foes > 0 && left < danger.foes, thin = cur && (left < 1500 || (left < 5000 && left + 500 < holdBack(game, grid, castle, cur.kind === 'unit' ? cur.id : null)));
  const aimName = cur ? nameOf(cur).replace(/ 부대$/, '') : '';
  const many = game.castles.filter((c) => c.owner === pid).length >= 3, on3 = many && march && cur?.kind === 'castle'; // 성이 셋은 되어야 의미가 있음
  const go = () => {
    let u = null;
    const r = act((s) => {
      const q = sortie(s, grid, castle.id, ids, n, false, cur ? cur.tile : null); if (!q.ok) return q; u = q.unit;
      if (look) { const o = startScout(s, grid, q.unit); return { ...q, went: o.ok, msg: o.msg }; }
      if (cur) { const o = orderNew(s, grid, q.unit, cur.kind, cur.id); if (on3) q.unit.march = 1; if (od?.eng) q.unit.eng = 2; return { ...q, went: o.ok, msg: o.ok ? `${gensOf(s, ids)[0].name} 부대 ${fmtTroops(q.unit.troops)} → ${nameOf(cur)} 공격 · ${cur.days <= 1 ? '바로 앞' : `${cur.days}일 뒤`}` : '' }; }
      return { ...q, msg: '' };
    });
    if (r?.ok) { onDone(u, !!r.went); if (!r.went) toast('부대가 나왔습니다. 지도에서 갈 곳이나 칠 곳을 누르세요.'); }
  };
  const foot = (
    <div className="so-foot">
      {(foes.length > 0 || eyes) && (
        <div className="so-aims" role="listbox" aria-label="목표">
          <button className={'so-aim' + (cur || look ? '' : ' on')} onClick={() => setAim(null)}><b>지도에서 고르기</b><small>나간 뒤 정함</small></button>
          {foes.map((x) => { const o = oddsOf(x), g = o && GRADES[o.g]; return (
            <button key={x.kind + x.id} className={'so-aim' + (cur === x ? ' on' : '')} onClick={() => { setAim({ kind: x.kind, id: x.id }); if (cur !== x) setEngPick(null); }}>
              <b>{x.kind === 'unit' ? '⚔️' : '🏯'} {nameOf(x)}</b><small>{x.days <= 1 ? '바로 앞' : x.at ? `${x.at} 앞 ${x.days}일` : `${x.days}일 거리`}{g ? <> · <i style={{ color: g.c }}>{g.t}</i>{o.eng ? ' ⚙️' : ''}</> : x.kind === 'castle' ? ' · 수비 모름' : ''}</small>
            </button>); })}
          {eyes && <button className={'so-aim' + (look ? ' on' : '')} onClick={() => { setAim({ kind: 'scout' }); if (!look) { const g = gens.filter((x) => !jobOf(x) && !x.ruler).sort((a, b) => a.war + a.lead - b.war - b.lead)[0]; if (g) setIds([g.id]); setAmt(K); setTimeout(() => document.querySelector('.cmodal .pick-row.on')?.scrollIntoView({ block: 'nearest' }), 60); } }}><b>🧭 정찰</b><small>안개 밝히기</small></button>}
        </div>
      )}
      <div className={'so-line' + (cur && od ? '' : weak ? ' bad' : '')}>
        {look ? <span>{n > SCOUT_LIGHT ? `${fmtTroops(SCOUT_LIGHT)} 이하로 보내면 1.5배 빨리 다녀요` : '스스로 다니며 지도를 밝혀요. 센 적은 피하고, 다 보면 돌아옵니다'}</span>
          : cur && od ? <span><b style={{ color: GRADES[od.g].c }}>{GRADES[od.g].t}</b> — {od.days === null ? (cur.kind === 'castle' ? `이 병력으로는 빼앗기 어려워요${od.need ? ` (${fmtTroops(od.need)}이면 유리)` : ''}` : '이 병력으로는 지기 쉬워요') : `${cur.kind === 'castle' ? '빼앗는 데' : '이기는 데'} 약 ${od.days}일, 병사 ${fmtTroops(Math.round(od.loss / 100) * 100)}쯤 잃음${od.g === 'good' ? '' : od.need > n ? ` · ${fmtTroops(od.need)}이면 넉넉함` : od.near ? ' · 구하러 올 적이 가까움' : ''}`}{od.pals ? ` · 먼저 간 ${od.pals}부대와 함께` : ''}{thin ? <> · <b className="bad">성이 비어 위험</b></> : ''}{od.sure === false && game.turn - od.turn >= 2 ? ` · ${game.turn - od.turn}순 전에 본 성이라 수비를 넉넉히 셈` : ''}</span>
          : weak ? <span>⚠️ 남는 수비 {fmtTroops(left)} — 근처 적 부대 {fmtTroops(danger.foes)}보다 적어 성을 빼앗길 수 있어요</span>
              : <span>{n > safe(ids) ? (left < 3000 ? '성이 거의 비어요. 적이 오면 위험해요' : '성에 남는 병력이 적어요') : '성을 지킬 병력은 남겨 뒀어요'}</span>}
      </div>
      {cur && engOk(cur) && <button className={'so-eng' + (od?.eng ? ' on' : '')} aria-pressed={!!od?.eng} title="성 앞에 닿으면 공성병기를 만들어 성벽을 다섯 배로 깎습니다. 그때 금이 나가요" onClick={() => setEngPick(!od?.eng)}><i>{od?.eng ? '✓' : ''}</i><b>⚙️ 공성병기로 치기</b><small>성벽 피해 5배 · 금 {fmtGold(cost)}</small></button>}
      <div className="so-num"><span>병력 <b>{fmtTroops(n)}</b><small> / 한도 {fmtTroops(cap)}</small></span><span className={(cur ? thin : weak) ? 'bad' : ''}>남는 수비 <b>{fmtTroops(left)}</b></span></div>
      <Slider min={0} max={max} step={K} value={n} onChange={(v) => setAmt(low(v))} style={{ width: '100%' }} />
      <div className="so-btns">
        <button disabled={max < 2 * K} onClick={() => setAmt(low(max / 2))}>절반</button>
        <button disabled={max < K} onClick={() => setAmt(max)}>최대</button>
        {many && cur?.kind === 'castle' && <button className={'so-march' + (march ? ' on' : '')} aria-pressed={march} aria-label="연속 진격" title="연속 진격: 성을 빼앗으면 지킬 병사를 남기고, 이길 만한 다음 성으로 스스로 나아갑니다" onClick={() => { setPref('march', !march); setMarch(!march); toast(march ? '빼앗은 성에 들어가 지킵니다' : '🔁 연속 진격 — 빼앗으면 지킬 병사를 남기고 다음 성으로 나아갑니다'); }}>🔁</button>}
        <button className="primary sortie-go" disabled={!ids.length || n < K} onClick={go}>{look ? '🧭 정찰 보내기' : <>⚔️ {!cur || aimName.length > (window.innerWidth < 340 ? 3 : many ? 5 : 11) ? '출진' : aimName.length > 6 ? `${aimName} 치기` : <>{aimName}<small> 치기</small></>}</>}</button>
      </div>
    </div>
  );
  return (
    <CModal open={open} title={<>⚔️ {castle.name} 출진</>} onClose={onClose} foot={foot}>
      <div className="so-head"><span>함께 나갈 장수 <b className="hl">{ids.length}</b>/3명</span><button className="xs" title="맡은 일이 없는 장수 가운데 무력·통솔이 높은 3명 (성을 지킬 병력은 남김)" onClick={() => { const g = best(3); setTop(g); pick(g); }}>강한 {Math.min(3, gens.length)}명</button></div>
      {[...gens].sort((a, b) => top.includes(b.id) - top.includes(a.id)).map((g) => (
        <label key={g.id} className={'pick-row' + (ids.includes(g.id) ? ' on' : '')}>
          <input type="checkbox" checked={ids.includes(g.id)} onChange={(e) => {
            if (!e.target.checked) return pick(ids.filter((x) => x !== g.id));
            if (ids.length >= 3) return toast('한 부대에는 장수 3명까지예요. 다른 장수를 먼저 빼 주세요.');
            pick([...ids, g.id]);
          }} />{row(g)}
        </label>
      ))}
    </CModal>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import CModal from './CModal.jsx';
import Roles, { usedBy } from './Roles.jsx';
import Slider from './Slider.jsx';
import { sortie, orderNew, commandCap, gensOf, fogOn, sightOf, troopsHidden, enemy, findPath, siegeCost, unitStats, draft14, draftMax14, draftLeft14, draftCost } from '../game/hex14.js';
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
// 병사가 모자라면 이 창에서 바로 징병: 뽑은 병사는 함께 나가고(한도를 넘는 몫은 성에 남음), 금은 출진 단추를 누를 때 나감
const K = 1000, low = (v) => Math.max(0, Math.floor(v / K) * K), up = (v) => Math.ceil(v / K) * K, some = (v) => Math.max(Math.min(v, 5 * K), low(v / 2)); // some: 처음 권하는 징병 — 뽑을 수 있는 만큼의 절반 (5천은 되게)
export default function SortieSheet({ open, onClose, castle, game, grid, pid, gens, row, act, toast, onDone, aim0 = null }) {
  const [ids, setIds] = useState([]), [own, setOwn] = useState(0), [dr, setDr] = useState(0), [aim, setAim] = useState(null), [top, setTop] = useState([]), [march, setMarch] = useState(() => pref('march', false)), [engPick, setEngPick] = useState(null), back = useRef(null); // march: 연속 진격으로 내보냄 (마지막에 고른 대로 기억) · top: 알아서 골라 준 장수 — 목록 맨 위로 (하나씩 눌러 고칠 때는 줄이 뛰지 않게 그대로) · own: 성에 있던 병사 가운데 데려갈 몫, dr: 여기서 새로 뽑을 병사
  const see = useMemo(() => { const v = fogOn(game) || troopsHidden(game) ? sightOf(game, grid) : null; return (t) => !v || !!v[t]; }, [game, grid]);
  // 둘레의 위험: 6칸 안을 돌아다니는 적 부대 + 8칸 안 적 성 가운데 가장 센 곳 (보이는 것만)
  const danger = useMemo(() => {
    const foes = game.units.filter((u) => enemy(game, pid, u.nation) && see(u.tile) && grid.dist(u.tile, castle.tile) <= 6).reduce((a, u) => a + u.troops, 0);
    const big = game.castles.filter((c) => c.owner !== pid && c.owner !== null && c.owner >= 0 && enemy(game, pid, c.owner) && see(c.tile) && grid.dist(c.tile, castle.tile) <= 8 * (grid.k || 1)).reduce((a, c) => Math.max(a, c.troops), 0);
    return { foes, big };
  }, [game, grid, pid, castle, see]);
  // 기본 병력: 둘레의 적만큼은 성에 남기되 절반까지만 (장수를 바꿔 골라도 성이 비지 않게). 다 데려가려면 「최대」
  const safe = (g) => low(Math.min(commandCap(game, g), castle.troops - Math.max(500, Math.min(castle.troops * 0.5, Math.max(castle.troops * 0.2, danger.foes, danger.big * 0.3)))));
  const jobOf = (g) => Object.keys(ROLES).find((r) => jobGen(game, castle, r)?.id === g.id);
  const pick = (g) => { setIds(g); setOwn(safe(g)); };
  const best = (k) => bestGens(game, castle, k);
  useEffect(() => { if (!open) return; const g = best(aim0 ? 3 : 1), dm0 = low(draftMax14(game, castle)); setIds(g); setTop(g); setOwn(aim0 ? low(Math.min(commandCap(game, g), aim0.n || castle.troops - holdBack(game, grid, castle, aim0.kind === 'unit' ? aim0.id : null))) : safe(g)); setAim(aim0); setEngPick(null); setDr(castle.troops - 500 < K && castle.kind !== 'pass' ? Math.min(some(dm0), up(commandCap(game, g) + 500 - castle.troops)) : 0); }, [open, castle.id]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const cost = siegeCost(game, pid, ids), gold = game.nations[pid].gold, engOk = (x) => x?.kind === 'castle' && gold >= cost && (knownGuard(game, grid, game.castles[x.id], pid)?.dur || 0) > 300;
  const pals = foes.length ? [] : [...new Set(game.castles.filter((c) => c.owner !== null && c.owner !== pid && c.owner >= 0 && see(c.tile) && !enemy(game, pid, c.owner)).sort((a, b) => grid.dist(a.tile, castle.tile) - grid.dist(b.tile, castle.tile)).map((c) => game.nations[c.owner].name))].slice(0, 3); // 칠 곳이 하나도 없을 때: 약조한 이웃들
  const look = aim?.kind === 'scout' && eyes, cur = aim && foes.find((x) => x.kind === aim.kind && x.id === aim.id);
  // 징병: 목표에 공성병기를 쓸 수 있으면 그 금은 남기고 셈
  const dcost = draftCost(castle, game), dm = castle.kind === 'pass' ? 0 : low(Math.min(draftMax14(game, castle), (gold - (engOk(cur) ? cost : 0)) / dcost)), d = Math.min(dr, dm);
  const cap = commandCap(game, ids), max = low(Math.min(cap, castle.troops + d - 500)), n = Math.max(0, Math.min(own + d, max)), setAmt = (v) => setOwn(v - d);
  const me = { ...wouldBe(game, castle, ids, n), id: -1 };
  // 같은 성으로 이미 간 부대가 있으면 함께 셈
  const odds1 = (x, siege) => { if (n < K) return null; if (x.kind === 'unit') return foeOdds(game, grid, me, game.units.find((u) => u.id === x.id)); const c = game.castles[x.id], us = party(game, grid, siege ? { ...me, siege: true } : me, c), o = siegeOdds(game, grid, us, c); return o && { ...o, pals: us.length - 1 }; };
  // 공성병기: 성벽이 남은 성이면 함께 셈. 그래야 이길 만해지면 저절로 켬 (눌러서 끌 수 있음)
  const engOf = (x, a) => { if (!engOk(x)) return false; if (engPick !== null && x.kind === aim?.kind && x.id === aim.id) return engPick; const b = a && odds1(x, true); return !!b && (RANK[b.g] > RANK[a.g] || (b.days !== null && a.days !== null && b.days <= a.days * 0.6 && b.loss < a.loss - cost / 10)); };
  const oddsOf = (x) => { const a = odds1(x, false), eng = engOf(x, a), o = eng ? odds1(x, true) : a; return o && { ...o, eng }; };
  const nameOf = (x) => { if (x.kind === 'castle') return game.castles[x.id].name; const u = game.units.find((q) => q.id === x.id); return `${gensOf(game, u.gens)[0]?.name || (u.outlaw ? u.outlaw : '적')} 부대`; };
  const od = cur && oddsOf(cur), left = castle.troops + d - n, weak = danger.foes > 0 && left < danger.foes, thin = cur && (left < 1500 || (left < 5000 && left + 500 < holdBack(game, grid, castle, cur.kind === 'unit' ? cur.id : null)));
  // 「징병」을 켜면: 목표가 있으면 유리해질 만큼, 없으면 뽑을 수 있는 만큼의 절반(지휘 한도까지). 성 수비 공백하면 지킬 몫도 더 뽑음 — 이미 고른 병력은 줄이지 않음 (근처 적이 우리 온 병력보다 많으면 0으로 떨어지던 것)
  const guard = Math.max(500, weak ? danger.foes : 0, thin ? Math.min(5000, holdBack(game, grid, castle, cur.kind === 'unit' ? cur.id : null)) : 0);
  const draftOn = () => { const goal = Math.min(low(cap), cur && od?.need > n ? up(od.need) : n + some(dm)), more = Math.max(0, goal - n), D = Math.max(K, Math.min(dm, up(more + Math.max(0, guard - left)) || 5 * K)), to = n + Math.min(more, D) - D; back.current = [own, to]; setDr(D); setOwn(to); };
  const draftOff = () => { const b = back.current; back.current = null; setDr(0); if (b && b[1] === own) setOwn(b[0]); }; // 켰다가 바로 끄면 켜기 전 병력으로
  const wish = !d && cur && od?.need > n && od.need <= Math.min(cap, castle.troops + dm - 500) && up(od.need - n) <= dm ? up(od.need - n) : 0; // 이만큼 징병 시 유리해짐
  const aimName = cur ? nameOf(cur).replace(/ 부대$/, '') : '';
  const many = game.castles.filter((c) => c.owner === pid).length >= 3, on3 = many && march && cur?.kind === 'castle'; // 성이 셋은 되어야 의미가 있음
  const go = () => {
    let u = null;
    const r = act((s) => {
      if (d) { const x = draft14(s, castle.id, d); if (!x.ok) return x; }
      const q = sortie(s, grid, castle.id, ids, n, false, cur ? cur.tile : null); if (!q.ok) return q; u = q.unit; const dm1 = d ? `💂 ${fmtTroops(d)} 징병(금 -${fmtGold(d * dcost)}) · ` : '';
      if (look) { const o = startScout(s, grid, q.unit); return { ...q, went: o.ok, msg: dm1 + o.msg }; }
      if (cur) { const o = orderNew(s, grid, q.unit, cur.kind, cur.id); if (on3) q.unit.march = 1; if (od?.eng) q.unit.eng = 2; return { ...q, went: o.ok, msg: o.ok ? `${dm1}${gensOf(s, q.unit.gens)[0].name} 부대 ${fmtTroops(q.unit.troops)} → ${nameOf(cur)} 공격 · ${cur.days <= 1 ? '바로 앞' : `${cur.days}일 뒤`}` : '' }; }
      return { ...q, msg: '' };
    });
    if (r?.ok) { onDone(u, !!r.went); if (!r.went) toast(`${d ? `💂 ${fmtTroops(d)} 징병 · ` : ''}부대가 나왔습니다. 지도에서 이동·공격할 곳을 선택하세요.`); }
  };
  const foot = (
    <div className="so-foot">
      {(foes.length > 0 || eyes) && (
        <div className="so-aims" role="listbox" aria-label="목표">
          <button className={'so-aim' + (cur || look ? '' : ' on')} onClick={() => setAim(null)}><b>지도에서 선택</b><small>출진 후 지정</small></button>
          {foes.map((x) => { const o = oddsOf(x), g = o && GRADES[o.g]; return (
            <button key={x.kind + x.id} className={'so-aim' + (cur === x ? ' on' : '')} onClick={() => { setAim({ kind: x.kind, id: x.id }); if (cur !== x) setEngPick(null); }}>
              <b>{x.kind === 'unit' ? '⚔️' : '🏯'} {nameOf(x)}</b><small>{x.days <= 1 ? '바로 앞' : x.at ? `${x.at} 앞 ${x.days}일` : `${x.days}일 거리`}{g ? <> · <i style={{ color: g.c }}>{g.t}</i>{o.eng ? ' ⚙️' : ''}</> : x.kind === 'castle' && n >= K ? ' · 수비 불명' : ''}</small>
            </button>); })}
          {eyes && <button className={'so-aim' + (look ? ' on' : '')} onClick={() => { setAim({ kind: 'scout' }); if (!look) { const g = gens.filter((x) => !jobOf(x) && !x.ruler).sort((a, b) => a.war + a.lead - b.war - b.lead)[0]; if (g) setIds([g.id]); setDr(0); setOwn(K); setTimeout(() => document.querySelector('.cmodal .pick-row.on')?.scrollIntoView({ block: 'nearest' }), 60); } }}><b>🧭 정찰</b><small>안개 제거</small></button>}
        </div>
      )}
      {(cur || look || weak || !d) && <div className={'so-line' + (cur && od ? '' : weak && n >= K ? ' bad' : '')}>
        {look ? <span>{n > SCOUT_LIGHT ? `${fmtTroops(SCOUT_LIGHT)} 이하면 이동 속도 1.5배` : '자동으로 지도를 밝힙니다. 강한 적은 피하고, 정찰을 마치면 귀환합니다'}</span>
          : cur && od ? <span><b style={{ color: GRADES[od.g].c }}>{GRADES[od.g].t}</b> — {od.days === null ? (cur.kind === 'castle' ? `점령하기 어렵습니다${od.need ? ` (${fmtTroops(od.need)}이면 유리)` : ''}` : '승산이 낮습니다') : `예상 ${cur.kind === 'castle' ? '공성' : '전투'} ${od.days}일 · 예상 피해 ${fmtTroops(Math.round(od.loss / 100) * 100)}`}{od.hit ? <> · <b className="bad">{game.castles[od.hit.id].name} {fmtTroops(od.hit.n)} 협공 위험</b></> : ''}{od.days === null ? '' : `${od.g === 'good' ? '' : od.need > n ? ` · ${fmtTroops(od.need)}이면 안전` : od.near ? ' · 적 지원군 접근' : ''}`}{od.pals ? ` · 선발 ${od.pals}부대와 합동` : ''}{thin ? <> · <b className="bad">성 수비 공백</b></> : ''}{od.far ? <> · <b className="bad">보급 한계 초과(병력 −1.5%/일)</b></> : ''}{od.sure === false && game.turn - od.turn >= 2 ? ` · ${game.turn - od.turn}턴 전 정보라 수비를 높게 계산` : ''}</span>
          : weak && n >= K ? <span>⚠️ 남는 수비 {fmtTroops(left)} — 근처 적 부대 {fmtTroops(danger.foes)}보다 적어 함락 위험</span>
              : !foes.length && n >= K && pals.length ? <span>{fixJosa(`주변에 공격할 적이 없습니다. ${pals.join('·')}은(는) 조약을 맺은 세력입니다`)}</span>
              : <span>{n < K ? (max >= K ? '아래에서 출진 병력을 정하세요' : dm >= K ? '성의 병력이 부족합니다. 「징병」을 켜면 바로 충원해 출진합니다' : draftLeft14(game, castle) >= K ? '병력도 징병할 금도 부족합니다' : '병력이 부족합니다') : n > safe(ids) ? (left < 3000 ? '성이 거의 비게 됩니다. 적의 습격에 취약합니다' : '남는 수비 병력이 적습니다') : '수비에 필요한 병력은 남겨 두었습니다'}</span>}
      </div>}
      {((cur && engOk(cur)) || dm >= K) && <div className="so-togs">
        {dm >= K && <button className={'so-eng so-dr' + (d ? ' on' : wish ? ' hint' : '')} aria-pressed={!!d} title={`이 성에서 징병해 함께 출진합니다. 1천 명에 금 ${fmtGold(K * dcost)}, 뽑은 만큼 인구 감소. 금은 출진할 때 소모됩니다`} onClick={() => (d ? draftOff() : draftOn())}><i>{d ? '✓' : ''}</i><span><b>💂 {d ? `${fmtTroops(d)} 징병` : '징병'}</b><small>{d ? `금 ${fmtGold(d * dcost)}` : wish ? `${fmtTroops(wish)} 징병 시 유리` : `${fmtTroops(dm)}까지`}</small></span></button>}
        {cur && engOk(cur) && <button className={'so-eng' + (od?.eng ? ' on' : '')} aria-pressed={!!od?.eng} title="성 앞에 도착하면 공성병기를 제작해 성벽 피해가 5배가 됩니다. 그때 금이 소모됩니다" onClick={() => setEngPick(!od?.eng)}><i>{od?.eng ? '✓' : ''}</i><span><b>⚙️ 공성병기</b><small>성벽 5배 · 금 {fmtGold(cost)}</small></span></button>}
      </div>}
      {d > 0 && <div className="so-drs"><small>징병</small><Slider min={K} max={dm} step={K} value={d} onChange={(v) => setDr(Math.max(K, low(v)))} style={{ flex: 1 }} /><button className="xs" disabled={d >= dm} onClick={() => setDr(dm)}>최대</button></div>}
      <div className="so-num"><span title="지휘 한도는 통솔로 정해집니다: 최고 통솔 장수 5천 + 통솔×500, 나머지는 절반씩">병력 <b>{fmtTroops(n)}</b><small> / 한도 {fmtTroops(cap)}</small></span><span className={(cur ? thin : weak) ? 'bad' : ''}>남는 수비 <b>{fmtTroops(left)}</b></span></div>
      <Slider min={0} max={max} step={K} value={n} onChange={(v) => setAmt(low(v))} style={{ width: '100%' }} />
      <div className="so-btns">
        <button disabled={max < 2 * K} onClick={() => setAmt(low(max / 2))}>절반</button>
        <button disabled={max < K} onClick={() => setAmt(max)}>최대</button>
        {many && cur?.kind === 'castle' && <button className={'so-march' + (march ? ' on' : '')} aria-pressed={march} aria-label="연속 진격" title="연속 진격: 점령 후 수비 병력을 남기고 승산 있는 다음 성으로 자동 진격합니다" onClick={() => { setPref('march', !march); setMarch(!march); toast(march ? '점령한 성에 입성해 수비합니다' : '🔁 연속 진격 — 점령 후 다음 성으로 자동 진격합니다'); }}>🔁</button>}
        <button className="primary sortie-go" disabled={!ids.length || n < K} onClick={go}>{look ? '🧭 정찰 출발' : <>{d ? '💂' : ''}⚔️ {!cur || aimName.length > (window.innerWidth < 340 ? 3 : many ? 5 : 11) ? '출진' : aimName.length > 6 ? `${aimName} 공격` : <>{aimName}<small> 공격</small></>}</>}</button>
      </div>
    </div>
  );
  const used = usedBy(gensOf(game, ids)); // 고른 장수들 가운데 어느 능력을 누가 맡나
  return (
    <CModal open={open} title={<>⚔️ {castle.name} 출진</>} onClose={onClose} foot={foot}>
      <div className="so-head"><span>출진 장수 <b className="hl">{ids.length}</b>/3명</span>{gens.length > 1 && <button className="xs" title="무력·통솔·지력이 서로 보완되는 3명을 편성합니다. 내정 담당이 아닌 장수를 우선하며, 수비 병력은 남깁니다" onClick={() => { const g = best(3); setTop(g); pick(g); }}>추천 편성</button>}</div>
      {ids.length > 0 && <Roles gens={gensOf(game, ids)} v={unitStats(game, me)} />}
      {[...gens].sort((a, b) => top.includes(b.id) - top.includes(a.id)).map((g) => (
        <label key={g.id} className={'pick-row' + (ids.includes(g.id) ? ' on' : '')}>
          <input type="checkbox" checked={ids.includes(g.id)} onChange={(e) => {
            if (!e.target.checked) return pick(ids.filter((x) => x !== g.id));
            if (ids.length >= 3) return toast('한 부대에는 장수 3명까지 편성할 수 있습니다. 다른 장수를 먼저 제외하세요.');
            pick([...ids, g.id]);
          }} />{row(g, ids.length > 1 && ids.includes(g.id) ? used : null)}
        </label>
      ))}
    </CModal>
  );
}

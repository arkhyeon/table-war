// 곡 고르기와 이어 틀기: 지금 분위기(첫 화면·평온·긴장·전투·고비)에 맞는 곡을 마디에 맞춰 바꿈
import { compile } from './score.js';
import { REGION, TURN } from './songs.js';
import { ask, ready } from './store.js';

const AHEAD = 1.3; // 이만큼 앞을 미리 예약 (화면 계산이 1초쯤 걸려도 음악이 끊기지 않음)
const RANK = { calm: 0, tension: 1, shadow: 1, battle: 2, charge: 2, crisis: 3 };

export function makeMusic(rig) {
  const { ctx } = rig;
  let region = 'east', want = 'title', cur = null, order = [], rest = 0, hot = 0, quiet = false, once = null, old = [];
  const seat = {}; // 긴장·전투 곡이 멈춘 자리: 다시 틀 때 첫머리로 돌아가지 않고 다음 대목부터
  const now = () => ctx.currentTime;
  const load = (g, pri) => { const first = new Set(g.bars.slice(0, 4).flatMap((b) => b.need)); ask([...first], pri); ask(g.need, pri + 1); };
  const canStart = (g) => g.bars[0].need.every(ready) && g.bars[1 % g.bars.length].need.filter(ready).length >= g.bars[1 % g.bars.length].need.length * 0.7;
  const drop = (at, dur) => { if (!cur) return; const d = cur.deck; if (RANK[cur.id]) seat[cur.id] = cur.bar; d.fade(at, dur); old.push({ d, t: at + dur + 0.4 }); cur = null; };
  const begin = (id, at) => { const g = compile(id, region); let bar = seat[id] || 0; while (bar < g.bars.length && !g.bars[bar].first) bar++; if (bar >= g.bars.length) bar = g.loopAt; cur = { id, g, deck: rig.deck(), bar, sb: 0, pos: 0, t: at, lv: hot > now() ? 1 : 0, loops: 0 }; };
  const nextCalm = () => { if (!order.length) { const l = [...REGION[region].calm]; order = [l.shift(), ...l.sort(() => Math.random() - 0.5)]; if (nextCalm.last === order[0]) order.push(order.shift()); } const id = order.shift(); nextCalm.last = id; return id; };
  // 지금 분위기의 곡 이름 (평온은 여러 곡을 돌아가며)
  let calmId = null; const turn = { tension: Math.floor(Math.random() * 2), battle: 1 }; // 긴장·전투는 두 곡을 번갈아
  const songFor = (m) => (m === 'title' ? 'title' : m === 'calm' ? (calmId ||= nextCalm()) : TURN[m] ? TURN[m][turn[m] % TURN[m].length] : m);
  const tick = () => {
    const n = now(); old = old.filter((o) => (o.t > n ? true : (o.d.kill(), false)));
    if (ctx.state !== 'running' && !rig.offline) return;
    // 끝맺음 곡(승리·패배)이 먼저
    if (once) { const g = compile(once.id, region); if (canStart(g)) { const at = n + 0.12; drop(at, 0.5); begin(once.id, at); cur.end = once.then; once = null; } else load(g, 0); }
    const goal = quiet ? null : songFor(want);
    if (cur && !cur.g.once && goal !== cur.id) { // 분위기가 바뀜: 다음 박(급할 때)이나 다음 마디에 넘어감
      const g = goal && compile(goal, region);
      if (!g) drop(n + 0.05, 1.2);
      else if (canStart(g)) { const up = (RANK[want] ?? 0) > (RANK[cur.id] ?? 0); if (up || cur.pos === 0) { const at = Math.max(n + 0.06, cur.t); drop(at, up ? 0.5 : 2.4); begin(goal, at + (up ? 0 : 0.8)); } }
      else load(g, 0);
    }
    if (!cur && goal && n >= rest) { const g = compile(goal, region); if (canStart(g)) begin(goal, n + 0.15); else load(g, 1); }
    while (cur && cur.t < n + AHEAD) {
      if (cur.t < n + 0.02) cur.t = n + 0.1; // 늦었으면 밀린 음을 한꺼번에 쏟지 않고 뒤로 미룸
      const { g } = cur, b = g.bars[cur.bar], end = cur.pos + g.div;
      if (cur.pos === 0) { cur.sb = b.first ? 0 : cur.sb + 1; if (hot > cur.t) cur.lv = 1; else if (cur.sb % 4 === 0) cur.lv = 0; const k = g.bars[(cur.bar + 1) % g.bars.length]; ask(k.need, 0); }
      for (const e of b.ev) { if (e.s < cur.pos || (e.s >= end && end < g.len)) continue; if ((e.lv && !cur.lv) || (e.only === 0 && cur.lv)) continue; cur.deck.play(e, cur.t + (e.s - cur.pos) * g.step, g.step); }
      cur.t += g.div * g.step; cur.pos = end;
      if (cur.pos >= g.len) {
        cur.pos = 0; cur.bar += 1;
        if (cur.bar >= g.bars.length) {
          if (g.once) { const f = cur.end; old.push({ d: cur.deck, t: cur.t + 5 }); rest = cur.t + g.rest; cur = null; f?.(); }
          else if (g.loop || !g.rest) { cur.bar = g.loopAt; cur.loops += 1; if (cur.loops >= 2 && TURN[want]?.includes(cur.id)) turn[want] += 1; } // 싸움이 길어지면 두 바퀴 뒤 다른 곡으로
          else { old.push({ d: cur.deck, t: cur.t + 6 }); rest = cur.t + g.rest * (0.7 + Math.random() * 0.6); calmId = null; cur = null; }
        }
      }
    }
  };
  return {
    tick,
    setRegion(r) { if (r === region) return; region = r; order = []; for (const k in seat) delete seat[k]; calmId = null; nextCalm.last = null; if (cur && RANK[cur.id] === undefined && cur.id !== 'title' && want === 'calm') drop(now() + 0.05, 1.5); },
    set(m) { if (m === want) return; if (m === 'calm' && (RANK[want] ?? 0) >= 1) rest = 0; if (want === 'calm' && cur?.bar > 7) calmId = null; // 한참 들은 곡이면 다음엔 다른 곡
      if (want === 'title') { rest = now() + 1.2; drop(now() + 0.05, 1.8); } want = m; if (TURN[m] && !TURN[m].includes(cur?.id)) turn[m] += 1; },
    // 날이 흐르는 동안은 북과 나팔까지 온 힘으로, 멈추면 네 마디 가락을 마치고 바탕만
    heat(sec) { hot = Math.max(hot, now() + sec); },
    cool() { hot = 0; },
    quiet(v) { quiet = v; },
    play(id, then) { once = { id, then }; load(compile(id, region), 0); },
    prepare(ids, pri = 7) { for (const id of ids) load(compile(id, region), pri); },
    need(ids) { return ids.flatMap((id) => compile(id, region).need); },
    stop() { drop(now() + 0.02, 0.3); },
    get state() { return { region, want, song: cur?.id || null, bar: cur?.bar, sec: cur && cur.g.bars[cur.bar]?.sec, lv: cur?.lv, voices: (cur?.deck.voices || 0) + old.reduce((q, o) => q + o.d.voices, 0), rest: +(rest - now()).toFixed(1) }; },
  };
}

// ───────── 장수의 앞날: 돌아옴 · 포로 · 심한 부상 · 처형 ─────────
// 싸움에서 바로 죽지는 않음. 부대가 전멸하거나 머물던 성을 잃으면 저마다 셋 가운데 하나
//   · 돌아옴: 가까운 우리 성으로
//   · 포로: 잡은 나라가 세 번까지 달래 봄. 넘어가면 그 나라 장수, 끝내 거절하면 처형. 그 전에 몸값을 내거나 갇힌 성을 빼앗으면 돌아옴
//   · 심한 부상: 목숨은 건졌지만 이 판에서는 더 싸우지 못함 (판이 아주 긴 세계 정복에서는 한 해 HEAL 뒤에 나아 돌아옴)
// 내 장수단(난세)은 남의 사람이 되지 않고, 처형될 처지가 되어도 이 판에서만 빠짐 (판이 끝나면 몇 분 쉬고 돌아옴 — band.js)
// 나이나 병으로는 죽지 않음
import { log } from './hex14.js';
import { fmtGold } from './format.js';
import { addRel, isRuler, recruit, release } from './hex14gov.js';

export const JAIL = { rout: 0.3, city: 0.4 }; // 포로가 될 확률 (적장의 「추격」·카드 「항장 우대」가 더해짐)
export const HURT = { rout: 0.1, city: 0.1, bandit: 0.2, wall: 0.1, duel: 0.07, duelBig: 0.25 }; // 크게 다칠 확률 (bandit 도적에게 전멸 · wall 성만 치다 전멸)
export const HEAL = 36; // 세계 정복: 크게 다친 장수가 돌아올 때까지
export const healIn = (s, g) => (s.rogue?.world && g.status === 'hurt' ? Math.max(1, (g.outAt || 0) + HEAL - s.turn) : 0); // 남은 순 (0: 이 판에서는 못 돌아옴)
export const TRIES = 3; // 달래는 횟수. 이만큼 거절하면 처형
export const WOO = 0.3; // 컴퓨터가 한 번 달랠 때 넘어갈 확률 (제 나라가 망했으면 더 잘 넘어감)

const cityN = (s, nid) => s.castles.reduce((a, c) => a + (c.owner === nid && c.kind !== 'pass' ? 1 : 0), 0);
const homeOf = (s, nid) => s.castles.find((c) => c.owner === nid && c.capital) || s.castles.find((c) => c.owner === nid);

// 심한 부상: 이 판에서 빠짐. why: 어쩌다 다쳤는지
export function wound(s, g, why = '크게 다쳐') {
  Object.assign(g, { status: 'hurt', castle: null, unit: null, captor: null, heldAt: null, held: 0, outAt: s.turn });
  const mine = g.nation === s.playerId && !s.spectator;
  log(s, `🩹 ${mine ? '' : `${s.nations[g.nation]?.name || ''}의 `}${g.name}이(가) ${why} ${s.rogue?.world ? `한 해(${HEAL}순) 동안 싸우지 못합니다` : '이번 판에서는 더 싸우지 못합니다'}.`, mine ? 'bad' : 'battle', [g.nation]);
}
export function jail(s, g, nid, { tile = null, at = null } = {}) {
  Object.assign(g, { status: 'prisoner', castle: null, unit: null, captor: nid, capTile: tile, heldAt: at, held: 0, no: 0 });
}
// 부대가 전멸하거나 성을 잃은 장수 하나의 앞날. foe: 잡을 수 있는 나라(없으면 null) · home: 돌아갈 성 · more: 더해지는 포로 확률
export function fall(s, g, { kind = 'rout', foe = null, home = null, tile = null, at = null, more = 0, rng, bandit = false }) {
  const x = rng(), h = HURT[foe === null && kind === 'rout' ? (bandit ? 'bandit' : 'wall') : kind];
  g.unit = null;
  if (x < h && home) { wound(s, g); return 'hurt'; }
  if (foe !== null && (!home || x < Math.min(0.95, h + JAIL[kind] + more))) { jail(s, g, foe, { tile, at }); return 'prisoner'; }
  if (home) { g.castle = home.id; return 'home'; }
  Object.assign(g, { status: 'free', nation: null, castle: null }); return 'free';
}
// 세 번 거절: 처형 (내 장수단은 이 판에서 빠질 뿐)
export function doom(s, g) {
  if (g.band) { wound(s, g, '옥에서 끝내 버티다 크게 다쳐'); return; }
  const by = g.captor, own = g.nation, me = s.playerId, my = !s.spectator && (own === me || by === me);
  Object.assign(g, { status: 'gone', cut: 1, castle: null, captor: null });
  log(s, `🗡️ ${s.nations[own]?.name ? `${s.nations[own].name}의 ` : ''}${g.name}이(가) 끝내 뜻을 굽히지 않아 ${s.nations[by]?.name || ''}에서 처형되었습니다.`, my && own === me ? 'bad' : 'battle', [own, by]);
}
// 몸값: 능력치 합 × 60 (군주 1.5배), 성이 많은 나라일수록 비싸게 부름
export const backPrice = (s, g) => Math.max(5000, Math.round(((g.war + g.lead + g.intel + g.pol) * 60 * (g.ruler || g.exRuler ? 1.5 : 1) * (1 + cityN(s, g.nation) / 20)) / 1000) * 1000);
export const lost = (s, nid) => Object.values(s.generals).filter((g) => g.nation === nid && g.status === 'prisoner' && g.captor !== nid).sort((a, b) => (b.ruler || b.exRuler ? 1 : 0) - (a.ruler || a.exRuler ? 1 : 0) || (b.held || 0) - (a.held || 0));
export const hurtOf = (s, nid) => Object.values(s.generals).filter((g) => g.nation === nid && g.status === 'hurt');
export const daysLeft = (g) => Math.max(1, TRIES + 1 - (g.held || 0)); // 처형까지 남은 순
export function buyBack(s, gid, nid = s.playerId) {
  const g = s.generals[gid], n = s.nations[nid], price = g ? backPrice(s, g) : 0;
  if (!g || g.status !== 'prisoner' || g.nation !== nid) return { ok: false, msg: '사로잡힌 장수가 아닙니다.' };
  if (n.gold < price) return { ok: false, msg: `금이 모자랍니다 (몸값 ${fmtGold(price)}).` };
  const c = homeOf(s, nid); if (!c) return { ok: false, msg: '돌아올 성이 없습니다.' };
  n.gold -= price; if (s.nations[g.captor]) s.nations[g.captor].gold += price;
  const by = s.nations[g.captor]?.name; freed(g, c);
  log(s, `💰 몸값 금 ${fmtGold(price)}을(를) 내고 ${by ? `${by}에 잡혀 있던 ` : ''}${g.name}을(를) 데려왔습니다.`, 'diplo', [nid]);
  return { ok: true, msg: `${g.name}이(가) ${c.name}(으)로 돌아왔습니다 (금 −${fmtGold(price)}).` };
}
// 내가 잡은 포로를 몸값을 받고 돌려보냄 (값은 정해져 있고, 그 나라에 금이 있으면 언제나 냄)
export const sellPrice = (s, g) => { const n = s.nations[g.nation]; if (!n?.alive || n.outlaw) return 0; const p = Math.min(backPrice(s, g), Math.floor((n.gold * 0.6) / 1000) * 1000); return p >= 3000 ? p : 0; };
export function sellBack(s, gid) {
  const g = s.generals[gid], price = g?.status === 'prisoner' && g.captor === s.playerId ? sellPrice(s, g) : 0, c = price && homeOf(s, g.nation); if (!c) return { ok: false, msg: '지금은 몸값을 받을 수 없습니다.' };
  const n = s.nations[g.nation]; n.gold -= price; s.nations[s.playerId].gold += price; freed(g, c); addRel(s, s.playerId, g.nation, 3);
  log(s, `💰 ${n.name}이(가) 몸값 금 ${fmtGold(price)}을(를) 내고 ${g.name}을(를) 데려갔습니다.`, 'diplo', [s.playerId, g.nation]);
  return { ok: true, msg: `몸값 금 ${fmtGold(price)}을(를) 받고 ${g.name}을(를) 돌려보냈습니다.` };
}
export const freed = (g, c) => Object.assign(g, { status: 'active', castle: c?.id ?? null, unit: null, captor: null, heldAt: null, held: 0, no: 0 });
// 갇힌 성을 빼앗으면 우리 장수가 풀려남
export function rescue(s, c, nid) {
  for (const g of Object.values(s.generals)) if (g.status === 'prisoner' && g.nation === nid && g.heldAt === c.id) { freed(g, c); log(s, `🔓 ${c.name}에 갇혀 있던 ${g.name}을(를) 구해 냈습니다!`, 'info', [nid]); }
}
// 순마다: 포로들
export function jailTurn(s, rng) {
  for (const g of Object.values(s.generals)) {
    if (g.status === 'hurt' && s.rogue?.world && s.turn - (g.outAt || 0) >= HEAL && s.nations[g.nation]?.alive) { const c = homeOf(s, g.nation); if (c) { freed(g, c); if (g.nation === s.playerId) log(s, `🩹 크게 다쳤던 ${g.name}이(가) 다 나아 ${c.name}(으)로 돌아왔습니다!`, 'info', [g.nation]); } }
    if (g.status !== 'prisoner') continue;
    g.held = (g.held || 0) + 1;
    const cap = s.nations[g.captor], own = s.nations[g.nation];
    if (!cap?.alive) { release(s, g.id, g.captor); continue; }
    if (g.captor === s.playerId && !s.spectator) { // 내가 잡은 포로: 등용은 autoRecruit이 순마다 한 번씩 권함. 군주는 권할 수 없으니 순마다 한 번 거절한 셈
      if (isRuler(g)) g.no = (g.no || 0) + 1;
      if ((g.no || 0) >= TRIES) { if (own?.alive) addRel(s, s.playerId, g.nation, -10); doom(s, g); }
      continue;
    }
    if (g.held < 2) continue; // 잡힌 순에는 아직 손대지 않음 (몸값을 낼 틈)
    if (own?.alive && !own.outlaw && (g.nation !== s.playerId || s.spectator)) { const p = backPrice(s, g); if (own.gold >= p * 1.3 && rng() < 0.2) { own.gold -= p; cap.gold += p; freed(g, homeOf(s, g.nation)); continue; } } // 컴퓨터끼리도 몸값을 내고 데려감
    if (!isRuler(g) && !g.band && rng() < (own?.alive ? WOO : 0.5)) {
      const mine = g.nation === s.playerId && !s.spectator; recruit(s, g.id, cap.id, () => 0);
      if (mine && g.nation !== s.playerId) log(s, `💔 사로잡혀 있던 ${g.name}이(가) ${cap.name}의 장수가 되었습니다.`, 'bad', [s.playerId]);
      continue;
    }
    g.no = (g.no || 0) + 1;
    if (g.no >= TRIES) doom(s, g);
  }
}

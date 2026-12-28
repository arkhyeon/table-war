// ───────── 새로 찾아오는 인재: 카드(빈객·삼고초려)와 사건이 함께 씀 ─────────
import { POOLS } from './generals.js';
import { EXTRA, fitsNation } from './hex14roster.js';

const NAMES = ['백운', '조휘', '서린', '곽진', '윤회', '장헌', '유경', '한서', '석륜', '문태', '노엄', '진무', '하송', '위강', '방욱', '채연', '마균', '두원', '소하진', '황보연', '사마운', '공손학', '제갈현', '하후경', '맹달수', '전위청', '고정', '여산', '강무', '신평'];
const MILT = ['맹장', '돌격', '기마', '공성', '무쌍', '신속', '천기', '보좌'], CIVT = ['책략', '화공', '의술', '수성', '매복', '정치', '인덕', '건축'];
const any = (rng, L) => L[Math.floor(rng() * L.length)];

// 이름: 그 나라 문화권에서 아직 안 나온 사람 → 이 판에 있는 다른 문화권 → 지어낸 이름
export function freshName(s, nid, rng) {
  const used = new Set(Object.values(s.generals).map((g) => g.name)), of = (ks) => ks.flatMap((k) => [...(POOLS[k] || []), ...(EXTRA[k] || [])]).filter((d) => !used.has(d.name) && fitsNation(s, d.name, nid));
  const own = s.nations[nid].pools || [], tk = own.some((k) => k.startsWith('tk'));
  const L = [own, tk ? ['tk_free'] : [], [...new Set(s.nations.flatMap((n) => n.pools || []))]].map(of).find((l) => l.length);
  if (L) { const d = any(rng, L); return { name: d.name, pool: d.pool }; }
  const N = NAMES.filter((x) => !used.has(x)); return { name: N.length ? any(rng, N) : '무명객', pool: own[0] };
}

// 장수 한 명이 c 성으로 옴. mil: 무장이면 true·문관이면 false. lo~lo+span: 잘하는 능력치. 재야에 있던 이가 오기도 함
export function hire(s, nid, c, rng, { mil = rng() < 0.6, lo = 68, span = 16, free = 0.6 } = {}) {
  const up = (v) => Math.min(100, Math.max(v || 0, lo + Math.floor(rng() * span))), low = () => 40 + Math.floor(rng() * 25), fit = (g) => (mil ? g.war + g.lead : g.intel + g.pol);
  const old = rng() < free ? Object.values(s.generals).filter((g) => g.status === 'free' && !g.exRuler && !g.ruler && !g.boss).sort((a, b) => fit(b) - fit(a))[0] : null;
  if (old) { Object.assign(old, { nation: nid, status: 'active', castle: c.id, unit: null, captor: null }); if (mil) { old.war = up(old.war); old.lead = up(old.lead); } else { old.intel = up(old.intel); old.pol = up(old.pol); } return old; }
  const { name, pool } = freshName(s, nid, rng), id = `h${s.turn}_${nid}_${Math.floor(rng() * 1e8)}`;
  s.generals[id] = { id, name, pool, war: mil ? up(0) : low(), lead: mil ? up(0) : low(), intel: mil ? low() : up(0), pol: mil ? low() : up(0), traits: [[any(rng, mil ? MILT : CIVT), lo >= 80 ? 2 : 1]], nation: nid, castle: c.id, unit: null, status: 'active', age: 22 + Math.floor(rng() * 20) };
  return s.generals[id];
}

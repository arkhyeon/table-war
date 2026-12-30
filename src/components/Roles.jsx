import { tacRate, ace, uniqueOf, slotOf } from '../game/hex14extra.js';
import { commandCap } from '../game/hex14.js';
import { GARRISON } from '../game/hex14traits.js';
import { fmtTroops } from '../game/format.js';
import { Val } from './Num.jsx';

// 장수 능력 네 가지는 저마다 맡은 일이 다름: 무력 = 공격 · 통솔 = 방어와 성벽 깎기 · 지력 = 계략 · 정치 = 살림
// 화면에는 능력 70인 장수 한 명을 100으로 적음
const ROLE = [['war', 'atk', '⚔️', '공격', '무', '돌격'], ['lead', 'def', '🛡️', '방어', '통', '방원진'], ['intel', 'wit', '🧠', '계략', '지', '화계']];
const per = (v) => `${Math.round(tacRate(v) * 100)}%`, n100 = (v) => Math.round(v / 1.1);
const DO = {
  war: ['들판의 적과 성의 수비병을 많이 쓰러뜨립니다', '성에서 쏘는 화살이 셉니다'],
  lead: ['병사를 덜 잃고, 성벽을 빨리 무너뜨립니다', '수비병이 잘 버팁니다'],
  intel: ['계략으로 큰 군대도 태우고, 성에는 땅굴을 팝니다', '적의 땅굴·불·돌격을 간파하고, 밤에 적진을 덮칩니다(야습)'],
};
// 어느 능력을 누가 맡나 (장수 목록에서 그 능력에 밑줄)
export const usedBy = (gens, castle = false) => Object.fromEntries(ROLE.map(([k]) => { const g = ace(gens, k); return [k, g && !(castle && g[k] < GARRISON[k]) ? g.id : null]; }));
const AT = { war: ['🏹', '화살'], lead: ['🛡️', '수비'], intel: ['🧠', '계략'] }; // 성에서는 무력이 화살, 통솔이 수비병
// 부대나 성의 세 힘. v: { atk, def, wit } (unitStats 그대로), castle: 성을 지킬 때
export default function Roles({ gens, v, castle = false }) {
  return <div className="roles">{ROLE.map(([k, f, icon, name, ab, tac]) => {
    const g0 = ace(gens, k), g = castle && g0 && g0[k] < GARRISON[k] ? null : g0, n = n100(v[f]), r = g ? tacRate(g[k]) : 0, un = g && uniqueOf(g), own = un && slotOf(un[1]) === k ? un[0] : null;
    const say = castle ? (k === 'intel' && r ? ` · 「야습」 하루 ${per(g[k])}` : '') : r || own ? ` · 「${own || tac}」${r ? ` 하루 ${per(g[k])}` : ''}` : k === 'intel' ? ' · 계략은 지력 70부터' : '';
    if (castle) [icon, name] = AT[k];
    return <span key={k} className={n >= 115 ? 'hi' : n < 92 ? 'lo' : ''} role="button" tabIndex={0} data-tip={`${icon} ${name} ${n} (100이 보통)\n${g ? `${g.name}의 ${{ war: '무력', lead: '통솔', intel: '지력' }[k]} ${g[k]}${say}` : castle ? `나은 장수가 없어 성 관리(${GARRISON[k]})가 맡습니다` : '맡은 장수가 없어 약합니다'}\n${DO[k][castle ? 1 : 0]}`}><b>{icon} {name} <i>{n}</i></b><small>{g ? <>{ab}<Val v={g[k]} /> {g.name}</> : castle ? `${ab}${GARRISON[k]} 성 관리` : '장수 없음'}</small></span>;
  })}</div>;
}
// 장수 한 명의 네 능력이 어디에 얼마나 쓰이나 (능력치를 누르면)
export const abilityTip = (s, g) => [
  ...ROLE.map(([k, , icon, name, , tac]) => `${icon} ${{ war: '무력', lead: '통솔', intel: '지력' }[k]} ${g[k]} — ${name} ${n100(40 + g[k])}${tacRate(g[k]) ? ` · ${tac} ${per(g[k])}` : k === 'intel' ? ' (계략은 70부터)' : ''}`),
  `🏛️ 정치 ${g.pol} — 상업·농업 +${Math.round(g.pol * 0.5)}%`,
  `병사 ${fmtTroops(commandCap(s, [g.id]))}까지 거느림`,
  '(100이 보통 · %는 하루에 나올 확률)',
].join('\n');

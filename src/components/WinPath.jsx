import { useMemo } from 'react';
import { finalReady, bloc, own } from '../game/hex14final.js';
import { rivals, bossNeed, bossPick, ripe, BOSS_FROM, WEAK } from '../game/hex14boss.js';
import { lordOf } from '../game/hex14vassal.js';
import { fixJosa } from '../game/josa.js';

const Row = ({ ok, children }) => <span className={ok ? 'ok' : ''}><i>{ok ? '✅' : ''}</i>{children}</span>;
const Box = ({ sum, open, children }) => <details className="sec wp" open={open}><summary className="sec-h">🏆 이기는 길 <small className="muted">{sum}</small></summary>{children}</details>;

// 이기는 길 (세력 탭 맨 위): 지금 무엇을 채우면 마지막 싸움이 오는지. 통일 모드에서만
export default function WinPath({ game, grid }) {
  const pick = useMemo(() => (game.rogue || game.spectator || game.over || game.final || game.opts?.finalWar === false || lordOf(game, game.playerId) !== null ? null : bossPick(game, grid)), [game, grid]); // 지금 칠 만한 나라 (너무 멀면 없음)
  if (game.rogue || game.spectator || game.tutGame || game.over || game.final || (game.keepPlaying && !game.keepPlaying.boss)) return null;
  const pid = game.playerId, all = game.castles.filter((c) => c.kind !== 'pass').length, n = bloc(game).reduce((a, id) => a + own(game, id), 0), lord = lordOf(game, pid);
  const open = game.turn <= 2;
  if (game.opts?.finalWar === false) return <Box open={open} sum={`도시 ${n}/${Math.ceil(all * 0.8)}`}><div className="wp-c"><b>👑 천하통일</b><small>속국까지 합쳐 도시 80%를 차지하면 이겨요</small><div className="wp-l"><Row ok={n >= all * 0.8}>도시 <b>{n}</b>/{Math.ceil(all * 0.8)}</Row></div></div></Box>;
  const { L, mine, all: sum } = rivals(game), top = L[0], pct = (v) => Math.round(v * 100), rest = sum - mine;
  const need = bossNeed(game), share = top ? top.p / Math.max(1, sum) : 0, want = ripe(Math.max(BOSS_FROM, game.turn)), rival = top && top.p >= mine * 0.6, wait = Math.max(BOSS_FROM, game.bossRest || 0) - game.turn, even = top && mine >= top.p * 0.85;
  return (
    <Box open={open} sum={lord !== null ? '먼저 독립하기' : rival ? `도시 ${n}/${need}${wait > 0 ? ` · ${wait}순 뒤부터` : ''}` : `도시 ${n}/${Math.ceil(all * 0.5)}`}>
      {lord !== null && <div className="wp-c"><b>👑 먼저 독립하기</b><small>{fixJosa(`지금은 ${game.nations[lord].name}의 속국이라 천하의 주인이 될 수 없어요. 힘을 길러 외교 창에서 독립하세요`)}</small></div>}
      {rival && <div className="wp-c">
        <b>⚔️ {even ? '맞수와의 결전' : '토벌 연합의 맹주'}</b>
        <small>{fixJosa(even ? `때가 되면 ${game.nations[top.id].name}과(와) 천하를 걸고 겨뤄요. 도읍을 빼앗으면 이겨요` : `때가 되면 이웃들이 우리를 맹주로 모셔 가장 센 ${game.nations[top.id].name}을(를) 함께 쳐요. 도읍을 빼앗으면 이겨요`)}</small>
        <div className="wp-l">
          <Row ok={wait <= 0}>{wait > 0 ? <><b>{wait}</b>순 뒤부터</> : '때가 됨'}</Row>
          <Row ok={n >= need}>도시 <b>{n}</b>/{need}</Row>
          {!even && <Row ok={mine >= top.p * WEAK}>{fixJosa(`우리 힘이 ${game.nations[top.id].name}의`)} <b>{pct(mine / top.p)}</b>/{pct(WEAK)}%</Row>}
          {n >= need && share >= want && (even || mine >= top.p * WEAK) && <Row ok={!!pick}>{pick ? (wait > 0 ? '칠 길이 있음' : '이번 순이 끝나면 사신이 와요') : fixJosa(`${game.nations[top.id].name}의 큰 성이 우리 땅에서 너무 멂`)}</Row>}
          <Row ok={share >= want}>{fixJosa(`${game.nations[top.id].name}이(가) 천하 병력의`)} <b>{pct(share)}</b>/{pct(want)}%</Row>
        </div>
      </div>}
      <div className="wp-c">
        <b>👑 천하 결전</b><small>대세가 기울면 남은 나라가 모두 뭉쳐 덤벼요. 맹주의 도읍을 빼앗으면 천하통일</small>
        <div className="wp-l"><Row ok={n >= all * 0.5 || (finalReady(game) && n >= all * 0.36)}>도시 <b>{n}</b>/{Math.ceil(all * 0.5)}</Row><Row ok={mine >= rest}>나머지를 합친 힘의 <b>{pct(mine / Math.max(1, rest))}</b>/100%</Row></div>
      </div>
    </Box>
  );
}

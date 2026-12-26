import { useMemo } from 'react';
import { finalState, bloc, own, LEAD } from '../game/hex14final.js';
import { rivals, bossNeed, bossPick, palsFor, ripe, BOSS_FROM, WEAK, EVEN, DUO } from '../game/hex14boss.js';
import { lordOf } from '../game/hex14vassal.js';
import { fixJosa } from '../game/josa.js';

const Row = ({ ok, children }) => <span className={ok ? 'ok' : ''}><i>{ok ? '✅' : ''}</i>{children}</span>;
const low = (v, need, d) => { const x = 10 ** d, r = Math.round(v * x) / x; return v < need && r >= need ? Math.floor(v * x) / x : r; }; // 아직 모자란데 반올림으로 채운 듯 보이지 않게
const Box = ({ sum, open, children }) => <details className="sec wp" open={open}><summary className="sec-h">🏆 이기는 길 <small className="muted">{sum}</small></summary>{children}</details>;

// 이기는 길 (세력 탭 맨 위): 지금 무엇을 채우면 마지막 싸움이 오는지. 통일 모드에서만
export default function WinPath({ game, grid }) {
  const pick = useMemo(() => (game.rogue || game.spectator || game.over || game.final || game.opts?.finalWar === false || lordOf(game, game.playerId) !== null ? null : bossPick(game, grid)), [game, grid]); // 지금 칠 만한 나라 (너무 멀면 없음)
  if (game.rogue || game.spectator || game.tutGame || game.over || game.final || (game.keepPlaying && !game.keepPlaying.boss)) return null;
  const pid = game.playerId, all = game.castles.filter((c) => c.kind !== 'pass').length, n = bloc(game).reduce((a, id) => a + own(game, id), 0), lord = lordOf(game, pid);
  const open = game.turn <= 2;
  if (game.opts?.finalWar === false) return <Box open={open} sum={`도시 ${n}/${Math.ceil(all * 0.8)}`}><div className="wp-c"><b>👑 천하통일</b><small>속국까지 합쳐 도시 80%를 차지하면 이겨요</small><div className="wp-l"><Row ok={n >= all * 0.8}>도시 <b>{n}</b>/{Math.ceil(all * 0.8)}</Row></div></div></Box>;
  const { L, mine, all: sum } = rivals(game), top = L[0], pct = (v) => Math.round(v * 100);
  const need = bossNeed(game), share = top ? top.p / Math.max(1, sum) : 0, want = ripe(Math.max(BOSS_FROM, game.turn)), rival = top && top.p >= mine * 0.6, wait = Math.max(BOSS_FROM, game.bossRest || 0) - game.turn, alone = rival && mine < top.p * EVEN && !palsFor(game, grid, top.id, L).length, even = top && (alone || mine >= top.p * EVEN), least = alone ? DUO : WEAK;
  const F = finalState(game), solo = F && !rival && (F.r < 1.05 || n < all * 0.36); // 홀로 앞서지만 아직 천하를 반쯤 쥐지는 못함: 독주 조건을 보여 줌
  return (
    <Box open={open} sum={lord !== null ? '먼저 독립하기' : rival ? `도시 ${n}/${need}${wait > 0 ? ` · ${wait}순 뒤부터` : ''}` : `도시 ${solo ? F.solo : n}/${Math.ceil(all * (solo ? LEAD.city : 0.5))}`}>
      {lord !== null && <div className="wp-c"><b>👑 먼저 독립하기</b><small>{fixJosa(`지금은 ${game.nations[lord].name}의 속국이라 천하의 주인이 될 수 없어요. 힘을 길러 외교 창에서 독립하세요`)}</small></div>}
      {rival && <div className="wp-c">
        <b>⚔️ {even ? '맞수와의 결전' : '토벌 연합의 맹주'}</b>
        <small>{fixJosa(even ? `때가 되면 ${game.nations[top.id].name}과(와) 천하를 걸고 겨뤄요. 도읍을 빼앗으면 이겨요` : `때가 되면 이웃들이 우리를 맹주로 모셔 가장 센 ${game.nations[top.id].name}을(를) 함께 쳐요. 도읍을 빼앗으면 이겨요`)}</small>
        <div className="wp-l">
          <Row ok={wait <= 0}>{wait > 0 ? <><b>{wait}</b>순 뒤부터</> : '때가 됨'}</Row>
          <Row ok={n >= need}>도시 <b>{n}</b>/{need}</Row>
          {(!even || alone) && <Row ok={mine >= top.p * least}>{fixJosa(`우리 힘이 ${game.nations[top.id].name}의`)} <b>{pct(low(mine / top.p, least, 2))}</b>/{pct(least)}%</Row>}
          {n >= need && share >= want && mine >= top.p * least && <Row ok={!!pick}>{pick ? (wait > 0 ? '칠 길이 있음' : '이번 순이 끝나면 사신이 와요') : fixJosa(`${game.nations[top.id].name}의 큰 성이 우리 땅에서 너무 멂`)}</Row>}
          <Row ok={share >= want}>{fixJosa(`${game.nations[top.id].name}이(가) 천하 병력의`)} <b>{pct(share)}</b>/{pct(want)}%</Row>
        </div>
      </div>}
      <div className="wp-c">
        <b>👑 천하 결전</b><small>{solo ? '우리가 홀로 크게 앞서면' : '대세가 기울면'} 남은 나라가 모두 뭉쳐 덤벼요. 맹주의 도읍을 빼앗으면 천하통일</small>
        {F && (solo ? <div className="wp-l">
          <Row ok={game.turn >= LEAD.turn}>{game.turn < LEAD.turn ? <><b>{LEAD.turn - game.turn}</b>순 뒤부터</> : '한 해가 지남'}</Row>
          <Row ok={F.solo >= all * LEAD.city}>{F.solo < n ? '속국 빼고 ' : ''}도시 <b>{F.solo}</b>/{Math.ceil(all * LEAD.city)}</Row>
          <Row ok={F.times >= LEAD.times}>{fixJosa(`둘째 ${F.next.name}보다 힘이`)} <b>{low(F.times, LEAD.times, 1)}</b>/{LEAD.times}배</Row>
          <Row ok={F.r >= LEAD.rest}>나머지를 합친 힘의 <b>{pct(low(F.r, LEAD.rest, 2))}</b>/{pct(LEAD.rest)}%</Row>
        </div> : <div className="wp-l"><Row ok={n >= all * 0.5 || (F.r >= 1.2 && n >= all * 0.36)}>도시 <b>{n}</b>/{Math.ceil(all * 0.5)}</Row><Row ok={F.r >= 1.05}>나머지를 합친 힘의 <b>{pct(low(F.r, 1.05, 2))}</b>/105%</Row></div>)}
      </div>
    </Box>
  );
}

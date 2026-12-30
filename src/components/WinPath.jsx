import { useMemo } from 'react';
import { finalState, bloc, own, LEAD } from '../game/hex14final.js';
import { rivals, bossNeed, bossPick, palsFor, ripe, BOSS_FROM, WEAK, EVEN, DUO } from '../game/hex14boss.js';
import { lordOf } from '../game/hex14vassal.js';
import { fixJosa } from '../game/josa.js';

const Row = ({ ok, children }) => <span className={ok ? 'ok' : ''}><i>{ok ? '✅' : ''}</i>{children}</span>;
const low = (v, need, d) => { const x = 10 ** d, r = Math.round(v * x) / x; return v < need && r >= need ? Math.floor(v * x) / x : r; }; // 아직 모자란데 반올림으로 채운 듯 보이지 않게
const Box = ({ sum, open, children }) => <details className="sec wp" open={open}><summary className="sec-h">🏆 승리 조건 <small className="muted">{sum}</small></summary>{children}</details>;

// 이기는 길 (세력 탭 맨 위): 지금 무엇을 채우면 마지막 싸움이 오는지. 통일 모드에서만
export default function WinPath({ game, grid }) {
  const pick = useMemo(() => (game.rogue || game.spectator || game.over || game.final || game.opts?.finalWar === false || lordOf(game, game.playerId) !== null ? null : bossPick(game, grid)), [game, grid]); // 지금 칠 만한 나라 (너무 멀면 없음)
  if (game.rogue || game.spectator || game.tutGame || game.over || game.final || (game.keepPlaying && !game.keepPlaying.boss)) return null;
  const pid = game.playerId, all = game.castles.filter((c) => c.kind !== 'pass').length, n = bloc(game).reduce((a, id) => a + own(game, id), 0), lord = lordOf(game, pid);
  const open = game.turn <= 2;
  if (game.opts?.finalWar === false) return <Box open={open} sum={`도시 ${n}/${Math.ceil(all * 0.8)}`}><div className="wp-c"><b>👑 천하통일</b><small>속국을 포함해 도시 80%를 점령하면 승리</small><div className="wp-l"><Row ok={n >= all * 0.8}>도시 <b>{n}</b>/{Math.ceil(all * 0.8)}</Row></div></div></Box>;
  const { L, mine, all: sum } = rivals(game), top = L[0], pct = (v) => Math.round(v * 100);
  const need = bossNeed(game), share = top ? top.p / Math.max(1, sum) : 0, want = ripe(Math.max(BOSS_FROM, game.turn)), rival = top && top.p >= mine * 0.6, wait = Math.max(BOSS_FROM, game.bossRest || 0) - game.turn, alone = rival && mine < top.p * EVEN && !palsFor(game, grid, top.id, L).length, even = top && (alone || mine >= top.p * EVEN), least = alone ? DUO : WEAK;
  const F = finalState(game), solo = F && !rival && (F.r < 1.05 || n < all * 0.36); // 홀로 앞서지만 아직 천하를 반쯤 쥐지는 못함: 독주 조건을 보여 줌
  return (
    <Box open={open} sum={lord !== null ? '독립 필요' : rival ? `도시 ${n}/${need}${wait > 0 ? ` · ${wait}턴 뒤부터` : ''}` : `도시 ${solo ? F.solo : n}/${Math.ceil(all * (solo ? LEAD.city : 0.5))}`}>
      {lord !== null && <div className="wp-c"><b>👑 독립 필요</b><small>{fixJosa(`지금은 ${game.nations[lord].name}의 속국이라 천하통일에 도전할 수 없습니다. 힘을 길러 외교 창에서 독립하세요`)}</small></div>}
      {rival && <div className="wp-c">
        <b>⚔️ {even ? '맞수와의 결전' : '토벌 연합의 맹주'}</b>
        <small>{fixJosa(even ? `때가 되면 ${game.nations[top.id].name}과(와) 천하를 걸고 결전을 벌입니다. 적 도읍을 점령하면 승리` : `때가 되면 이웃 세력들이 우리를 맹주로 추대해 최강 세력 ${game.nations[top.id].name}을(를) 토벌합니다. 적 도읍을 점령하면 승리`)}</small>
        <div className="wp-l">
          <Row ok={wait <= 0}>{wait > 0 ? <><b>{wait}</b>턴 뒤부터</> : '시기 도래'}</Row>
          <Row ok={n >= need}>도시 <b>{n}</b>/{need}</Row>
          {(!even || alone) && <Row ok={mine >= top.p * least}>{fixJosa(`${game.nations[top.id].name} 대비 국력`)} <b>{pct(low(mine / top.p, least, 2))}</b>/{pct(least)}%</Row>}
          {n >= need && share >= want && mine >= top.p * least && <Row ok={!!pick}>{pick ? (wait > 0 ? '공격로 확보' : '이번 턴이 끝나면 사신 도착') : fixJosa(`${game.nations[top.id].name}의 주요 성까지 거리가 너무 멂`)}</Row>}
          <Row ok={share >= want}>{fixJosa(`${game.nations[top.id].name}의 천하 병력 비중`)} <b>{pct(share)}</b>/{pct(want)}%</Row>
        </div>
      </div>}
      <div className="wp-c">
        <b>👑 천하 결전</b><small>{solo ? '우리가 압도적으로 앞서면' : '대세가 기울면'} 남은 세력이 모두 연합합니다. 맹주의 도읍을 점령하면 천하통일</small>
        {F && (solo ? <div className="wp-l">
          <Row ok={game.turn >= LEAD.turn}>{game.turn < LEAD.turn ? <><b>{LEAD.turn - game.turn}</b>턴 뒤부터</> : '1년 경과'}</Row>
          <Row ok={F.solo >= all * LEAD.city}>{F.solo < n ? '속국 제외 ' : ''}도시 <b>{F.solo}</b>/{Math.ceil(all * LEAD.city)}</Row>
          <Row ok={F.times >= LEAD.times}>{fixJosa(`2위 ${F.next.name} 대비 국력`)} <b>{low(F.times, LEAD.times, 1)}</b>/{LEAD.times}배</Row>
          <Row ok={F.r >= LEAD.rest}>나머지 세력 총합 대비 <b>{pct(low(F.r, LEAD.rest, 2))}</b>/{pct(LEAD.rest)}%</Row>
        </div> : <div className="wp-l"><Row ok={n >= all * 0.5 || (F.r >= 1.2 && n >= all * 0.36)}>도시 <b>{n}</b>/{Math.ceil(all * 0.5)}</Row><Row ok={F.r >= 1.05}>나머지 세력 총합 대비 <b>{pct(low(F.r, 1.05, 2))}</b>/105%</Row></div>)}
      </div>
    </Box>
  );
}

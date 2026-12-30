import { bloc, blocPower } from '../game/hex14final.js';
import { powerOf } from '../game/hex14gov.js';
import { fmtTroops } from '../game/format.js';
import { fixJosa } from '../game/josa.js';

// 천하 결전·토벌 연합 상태 줄: 남은 턴 · 빼앗을 성. 누르면 자세히 (난세 도전의 상태 줄과 같은 자리·같은 모양)
export default function FinalHud({ game, Modal, open, setOpen, onFocus, onAssault, ring = [] }) { // ring: 그 도읍을 아직 지키는 수호성
  const f = game.final, cap = game.castles[f.cap], head = game.nations[f.head], me = game.nations[game.playerId], war = f.stage === 'war', left = Math.max(0, f.until - game.turn), wait = Math.max(0, f.at - game.turn);
  const own = (id) => game.castles.filter((c) => c.owner === id && c.kind !== 'pass').length, B = !!f.boss, pals = B ? f.allies : [];
  const ours = open ? blocPower(game, bloc(game)) : 0, foes = open ? blocPower(game, f.ids) : 0, help = open ? blocPower(game, pals) : 0;
  const name = !B ? '천하 결전' : f.even ? `${head.name}과(와)의 결전` : `${head.name} 토벌 연합`, word = B && !f.even ? '토벌' : '결전', more = f.at + 6 * (Math.floor((game.turn - f.at) / 6) + 1), need = f.took <= (f.tookAt || 0);
  const list = (ids) => ids.slice().sort((a, b) => (b === f.head) - (a === f.head) || powerOf(game, b) - powerOf(game, a)).map((id) => <span key={id}><i className="chip" style={{ background: game.nations[id].color }} /><b>{id === f.head ? '👑 ' : ''}{game.nations[id].name}</b>{f.front?.includes(id) && <em>⚔️ 함께 침</em>}<small>{own(id)}도시 · {fmtTroops(powerOf(game, id))}</small></span>);
  return (
    <>
      <div className={'rg-hud' + (game.rogue ? ' two' : '')}>
        <button className="rg-pill fin-pill" onClick={() => setOpen(true)} aria-label={fixJosa(`${name} 자세히`)}>
          <span className="bad">⚔️ {war ? <>{word} <b>{left}</b>턴 남음</> : <><b>{wait}</b>턴 뒤 {word}</>}</span>
          <span>👑 <b>{cap.name}</b></span>
        </button>
      </div>
      <Modal open={open} title={fixJosa(`⚔️ ${name}`)} onClose={() => setOpen(false)}>
        {B ? <div className="rg-cr now"><b>👑 {fixJosa(`${cap.name}을(를) 점령하면 천하통일`)}</b><small>{fixJosa(`${f.hq ? `${head.name}이(가) 군사를 모은 본진입니다` : `${head.name}의 도읍입니다`}. 맹주인 우리가 직접 점령해야 합니다. 함락되면 ${head.name}이(가) 항복합니다.`)}</small></div>
          : <div className="rg-cr now"><b>👑 {fixJosa(`${cap.name}을(를) 점령하면 천하통일`)}</b><small>{fixJosa(`${f.hq ? `맹주 ${head.name}이(가) 연합군을 모은 본진입니다` : `맹주 ${head.name}의 도읍입니다`}. 함락되면 남은 세력이 모두 항복합니다.`)}</small></div>}
        {ring.length > 0 && <div className="rg-line">🛡 수호성 <b>{ring.map((c) => c.name).join('·')}</b> — 도읍이 받는 공성 피해 <b>−{ring.length * 25}%</b>. 수호성부터 함락하세요.</div>}
        <div className="fin-vs">
          <span><small>우리{bloc(game).length > 1 ? '와 속국' : ''}</small><b>{fmtTroops(ours)}</b>{help > 0 && <small className="pal">연합 {fmtTroops(help)}</small>}</span>
          <i>{help > 0 ? <><u style={{ width: `${(ours / Math.max(1, ours + help + foes)) * 100}%`, background: me.color }} /><u className="pal" style={{ width: `${(help / Math.max(1, ours + help + foes)) * 100}%` }} /></> : <u style={{ width: `${(ours / Math.max(1, ours + foes)) * 100}%`, background: me.color }} />}</i>
          <span className="r"><small>{B ? head.name : `연합 ${f.ids.length}개 세력`}</small><b>{fmtTroops(foes)}</b></span>
        </div>
        {B ? <div className="rg-line">{war ? <>⏳ <b>{left}턴</b> 안에 점령하지 못하면 {f.even ? '두 세력이 지쳐 물러서고' : '연합이 흩어지고'}, 게임은 계속됩니다. 반년 뒤 다시 기회가 옵니다.</> : <>⏳ <b>{wait}턴 뒤</b> {f.even ? '결전 시작' : '원군 도착과 함께 결전 시작'}. 전선 성에 병력을 모으고, 공성병기 제작비(부대당 금 5천)를 준비하세요.</>}</div>
          : <div className="rg-line">{war ? <>⏳ <b>{left}턴</b> 안에 점령하지 못하면 연합이 흩어지고 작은 세력들은 항복합니다.</> : <>⏳ <b>{wait}턴 뒤</b> 연합군이 총공격합니다. 전선 성에 병력을 모으세요.</>}</div>}
        {war && pals.length > 0 && more < f.until && <div className="rg-line">🤝 <b>{more - game.turn}턴 뒤</b> {need ? fixJosa(`원군 추가 도착 — 그 전에 ${head.name}의 성을 하나 이상 점령해야 합니다.`) : <span className="ok">원군 추가 도착 (성 {f.took - (f.tookAt || 0)}곳 점령)</span>}</div>}
        <div className="fin-btns"><button onClick={() => { setOpen(false); onFocus(cap.tile); }}>📍 {cap.name} 보기</button><button className="primary" onClick={() => { setOpen(false); onAssault(); }}>🔥 총공격 준비</button></div>
        {B ? <>
          {pals.length > 0 && <><div className="rg-h">함께하는 세력 <small className="muted">모두 {fmtTroops(help)}</small></div><div className="fin-list">{list(pals)}</div></>}
          <small className="muted">{fixJosa(pals.length ? `연합 세력과는 서로 공격할 수 없습니다. ${war ? `「함께 침」은 ${head.name}과(와) 인접해 직접 싸우는 세력입니다. ` : ''}우리가 조약을 깨면 연합에서 이탈합니다.` : '다른 세력은 이 결전에 참전하지 않습니다.')}</small>
        </> : <>
          <div className="rg-h">연합에 든 세력</div>
          <div className="fin-list">{list(f.ids)}</div>
          <small className="muted">{war ? `연합 세력은 사신을 받지 않습니다. 대신 ${cap.name}만 점령하면 즉시 종결됩니다.` : '지금 정전·동맹을 맺은 작은 세력은 연합에서 빠집니다. 힘이 우리 절반을 넘는 세력은 응하지 않습니다.'}</small>
        </>}
      </Modal>
    </>
  );
}

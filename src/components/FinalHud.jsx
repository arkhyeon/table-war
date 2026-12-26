import { bloc, blocPower } from '../game/hex14final.js';
import { powerOf } from '../game/hex14gov.js';
import { fmtTroops } from '../game/format.js';
import { fixJosa } from '../game/josa.js';

// 천하 결전 상태 줄: 남은 순 · 맹주의 도읍. 누르면 자세히 (난세 도전의 상태 줄과 같은 자리·같은 모양)
export default function FinalHud({ game, Modal, open, setOpen, onFocus, onAssault }) {
  const f = game.final, cap = game.castles[f.cap], head = game.nations[f.head], me = game.nations[game.playerId], war = f.stage === 'war', left = Math.max(0, f.until - game.turn);
  const own = (id) => game.castles.filter((c) => c.owner === id && c.kind !== 'pass').length;
  const ours = open ? blocPower(game, bloc(game)) : 0, foes = open ? blocPower(game, f.ids) : 0;
  return (
    <>
      <div className="rg-hud">
        <button className="rg-pill fin-pill" onClick={() => setOpen(true)} aria-label="천하 결전 자세히">
          <span className="bad">⚔️ {war ? <>결전 <b>{left}</b>순 남음</> : <><b>{Math.max(0, f.at - game.turn)}</b>순 뒤 결전</>}</span>
          <span>👑 <b>{cap.name}</b></span>
        </button>
      </div>
      <Modal open={open} title="⚔️ 천하 결전" onClose={() => setOpen(false)}>
        <div className="rg-cr now"><b>👑 {fixJosa(`${cap.name}을(를) 빼앗으면 천하통일`)}</b><small>{fixJosa(`${f.hq ? `맹주 ${head.name}이(가) 연합군을 모은 본진입니다` : `맹주 ${head.name}의 도읍입니다`}. 떨어지면 남은 나라가 모두 항복해요.`)}</small></div>
        <div className="fin-vs">
          <span><small>우리{bloc(game).length > 1 ? '와 속국' : ''}</small><b>{fmtTroops(ours)}</b></span>
          <i><u style={{ width: `${(ours / Math.max(1, ours + foes)) * 100}%`, background: me.color }} /></i>
          <span className="r"><small>연합 {f.ids.length}나라</small><b>{fmtTroops(foes)}</b></span>
        </div>
        <div className="rg-line">{war ? <>⏳ <b>{left}순</b> 안에 못 빼앗으면 연합이 흩어지고, 작은 나라들은 항복해요.</> : <>⏳ <b>{Math.max(0, f.at - game.turn)}순 뒤</b> 한꺼번에 쳐들어와요. 전선 성에 병력을 모아 두세요.</>}</div>
        <div className="fin-btns"><button onClick={() => { setOpen(false); onFocus(cap.tile); }}>📍 {cap.name} 보기</button><button className="primary" onClick={() => { setOpen(false); onAssault(); }}>🔥 총공격 준비</button></div>
        <div className="rg-h">연합에 든 나라</div>
        <div className="fin-list">{f.ids.slice().sort((a, b) => (b === f.head) - (a === f.head) || powerOf(game, b) - powerOf(game, a)).map((id) => <span key={id}><i className="chip" style={{ background: game.nations[id].color }} /><b>{id === f.head ? '👑 ' : ''}{game.nations[id].name}</b><small>{own(id)}도시 · {fmtTroops(powerOf(game, id))}</small></span>)}</div>
        <small className="muted">{war ? `연합에 든 나라는 사신을 받지 않아요. 대신 ${cap.name}만 빼앗으면 한 번에 끝나요.` : '지금 정전이나 동맹을 맺은 작은 나라는 연합에서 빠져요. 힘이 우리 절반을 넘는 큰 나라는 듣지 않아요.'}</small>
      </Modal>
    </>
  );
}

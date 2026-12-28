// 무슨 소리를 낼지 고르기: 명령 앞뒤의 판을 견주거나, 누른 단추가 어떤 것인지 보고 정함 (소리 내는 일은 하지 않음)
const troops = (s, pid) => s.castles.reduce((q, c) => q + (c.owner === pid ? c.troops : 0), 0);
const orderKey = (u) => (u ? `${u.order?.kind || ''}${u.order?.id ?? ''}|${u.path?.length ? u.path[u.path.length - 1] : ''}|${u.queue?.length || 0}` : '');

// 명령 뒤에 낼 소리: a 전 · b 뒤 · msg 그 명령의 알림글
export function cueOf(a, b, pid, msg = '') {
  if (/항복했습니다/.test(msg)) return 'capture';
  if (/속국이 되었습니다/.test(msg)) return 'pact';
  if (/^독립!/.test(msg)) return 'sortie';
  if (/^몸값 금 .*받고/.test(msg)) return 'coin';
  if (/거절했습니다|받아 주지 않/.test(msg) && (a.inbox || []).length === (b.inbox || []).length) return 'no'; // 상대가 퇴짜를 놓음
  if ((b.traitOffers || []).length < (a.traitOffers || []).length) return /고르지 않|그대로/.test(msg) ? 'back' : 'shine';
  const A = new Map(a.units.filter((u) => u.nation === pid).map((u) => [u.id, u])), mine = b.units.filter((u) => u.nation === pid), fresh = mine.filter((u) => !A.has(u.id));
  const hostile = (u) => { const o = u.order; if (!o) return false; if (o.kind === 'castle') return b.castles[o.id]?.owner !== pid; if (o.kind === 'unit') return b.units.find((x) => x.id === o.id)?.nation !== pid; return o.kind === 'fort' && b.forts?.find((x) => x.id === o.id)?.owner !== pid; };
  if (fresh.length) return fresh.some((u) => u.scout) ? 'ride' : a.castles.some((c, i) => c.owner === pid && (b.castles[i]?.troops < c.troops || b.castles[i]?.pop < c.pop)) ? 'sortie' : 'march';
  if (b.castles.length > a.castles.length || (b.forts?.length || 0) > (a.forts?.length || 0)) return 'build';
  if (b.castles.some((c, i) => c.owner === pid && c.build && c.build.type !== a.castles[i]?.build?.type)) return 'build';
  if (/헐었습니다/.test(msg)) return 'wall';
  const na = a.nations[pid], nb = b.nations[pid];
  if (!na || !nb) return 'tap';
  if ((b.pacts || []).length > (a.pacts || []).length) return 'pact';
  if ((b.inbox || []).length < (a.inbox || []).length || (b.pacts || []).length < (a.pacts || []).length) return 'stamp';
  if ((nb.policies || []).length !== (na.policies || []).length) return 'stamp';
  if (a.rogue && JSON.stringify(a.rogue.cards) !== JSON.stringify(b.rogue?.cards)) return 'card';
  if (a.rogue && (b.rogue?.reroll || 0) < (a.rogue.reroll || 0)) return 'flip';
  if ((b.convoys || []).length > (a.convoys || []).length) return 'march';
  for (const id in b.generals) { const x = a.generals[id], y = b.generals[id]; if (!x || (x.status === y.status && x.nation === y.nation)) continue; return y.nation === pid && y.status === 'active' ? 'join' : y.status === 'gone' ? 'exec' : 'free'; }
  for (const u of mine) { const p = A.get(u.id); if (orderKey(p) !== orderKey(u)) return hostile(u) ? 'charge' : u.scout && !p.scout ? 'ride' : !u.order && !u.path?.length ? 'back' : 'march'; if (!!u.siege !== !!p.siege) return 'build'; }
  if (mine.length < A.size) return 'march'; // 입성
  if (troops(b, pid) >= troops(a, pid) + 100 && nb.gold < na.gold) return 'draft';
  if (nb.food > na.food && nb.gold < na.gold) return 'grain';
  if (nb.gold !== na.gold) return 'coin';
  return 'ok';
}

// 단추 종류: 큰 결정(ok) · 물러남(back) · 그 밖(tap). data-snd로 따로 정할 수 있음 ('' 이면 조용히)
const BACK = /^(✕|×|닫기|취소|그만두기|나중에|아니요|← )/;
export function pressCue(n) {
  for (let k = n; k; k = k.parent) {
    const q = k.attrs?.['data-snd'] ?? k.props?.['data-snd']; if (q !== undefined) return q || null;
    if (k.tag === 'button') { const c = ` ${k.className || ''} `, t = (k.attrs?.['aria-label'] || k.textContent || '').trim(); return / cmodal-x /.test(c) || BACK.test(t) ? 'back' : / primary /.test(c) ? 'ok' : 'tap'; }
    if (k.tag === 'input' || k.tag === 'select' || k.tag === 'label' || k.tag === 'summary' || k.tag === 'a') return k.tag === 'label' && !k.querySelector?.('input, select') ? null : 'tap';
  }
  return null;
}

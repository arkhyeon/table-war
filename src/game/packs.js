// ───────── 나라와 시대: 모집 카드팩 · 도감 · 인연이 함께 쓰는 갈래 ─────────
// 나라(NATS): 사람마다 하나. 장수 명단(pool)으로 정해지고, 한 명단에 여러 나라가 섞인 것만 이름으로 따로 적음
// 시대(ERAS): 사람마다 없거나 하나, 많으면 둘. 새 인물은 heroes.js에, 판의 장수들은 아래 WHEN에 적음
import { HEROES } from './heroes.js';

export const NATS = {
  korea: '한국', china: '중국', japan: '일본', steppe: '몽골·초원', viet: '베트남', siam: '태국', jawa: '인도네시아', pinoy: '필리핀', indochina: '미얀마·말레이', india: '인도', mideast: '튀르키예·중동',
  greece: '그리스', italy: '이탈리아', france: '프랑스', britain: '영국', germany: '독일·오스트리아', iberia: '스페인·포르투갈', eastern: '러시아·동유럽', northern: '북유럽·네덜란드', america: '미국', latin: '중남미', africa: '아프리카',
};
export const LANDS = [['동북아시아', ['korea', 'china', 'japan', 'steppe']], ['동남아시아', ['viet', 'siam', 'jawa', 'pinoy', 'indochina']], ['인도·중동·아프리카', ['india', 'mideast', 'africa']], ['유럽', ['france', 'britain', 'germany', 'italy', 'iberia', 'greece', 'eastern', 'northern']], ['아메리카', ['america', 'latin']]];
export const ERAS = { T: '삼국지', I: '임진왜란', N: '나폴레옹 전쟁', S: '일본 전국시대', C: '전국시대·초한지', K: '한국 삼국시대', M: '몽골 제국', G: '그리스·로마', X: '십자군·기사', O: '대항해시대', L: '자유와 독립' };

const POOL_NAT = {
  korea: 'korea', china: 'china', japan: 'japan', steppe: 'steppe', jurchen: 'steppe', tibet: 'steppe', southeast_asian: 'indochina', india: 'india', persia: 'mideast', arab: 'mideast', turk: 'mideast', byzantine: 'greece', rome: 'italy', italian: 'italy', frank: 'france', english: 'britain', scottish: 'britain', german: 'germany', iberian: 'iberia', slavic: 'eastern', magyar: 'eastern', balkan: 'eastern', nordic: 'northern', dutch: 'northern', americas: 'latin', west_african: 'africa', east_african: 'africa', north_african: 'africa',
  viet: 'viet', siam: 'siam', jawa: 'jawa', pinoy: 'pinoy', burma: 'indochina', malay: 'indochina', usa18: 'america', usa19: 'america', native: 'america', latin18: 'latin', haiti: 'latin', euro18: 'france', egypt: 'africa',
};
const NAME_NAT = { 쩐흥다오: 'viet', 리트엉끼엣: 'viet', 레러이: 'viet', 람캄행: 'siam', '얀 지슈카': 'eastern' };
export const natOfPool = (pool = '') => (pool.startsWith('tk') ? 'china' : POOL_NAT[pool] || 'china');
export const natByName = (name, pool) => NAME_NAT[name] || natOfPool(pool);

// 판의 장수 명단에 있던 사람들의 시대 (삼국지 명단은 모두 T, 일본 명단은 따로 적지 않으면 S)
const WHEN = {
  C: '한신 백기 왕전',
  K: '광개토대왕 을지문덕 연개소문 김유신 김춘추 을파소 계백 흑치상지 대조영 온달 장수왕 양만춘 명림답부 근초고왕 관창 김서현 장보고 걸사비우',
  I: '이순신 유성룡 권율 정기룡 곽재우 김시민 이억기 송상현 정발 신립 도요토미_히데요시 가토_기요마사 고니시_유키나가 와키자카_야스하루 시마즈_요시히로 도도_다카토라 구키_요시타카 우키타_히데이에 고바야카와_다카카게 이시다_미쓰나리 구로다_간베에 후쿠시마_마사노리 오타니_요시쓰구',
  M: '칭기즈_칸 수부타이 야율초재 제베 무칼리 쿠빌라이 바투 보오르추 훌라구 잘랄_앗딘_밍부르누 테무르_말리크 쿠투즈 바이바르스 쩐흥다오 호조_도키무네 알렉산드르_넵스키 문천상 알라_웃딘_할지 제봉응아',
  G: '알렉산드로스 페리클레스 레오니다스 에파미논다스 테미스토클레스 피로스 율리우스_카이사르 아우구스투스 스키피오_아프리카누스 아그리파 가이우스_마리우스 트라야누스 폼페이우스 게르마니쿠스 플라비우스_아에티우스 스틸리코 아틸라 한니발_바르카 하밀카르_바르카 하스드루발 마시니사 유구르타 키루스_2세 다리우스_1세 수레나 찬드라굽타_마우리아',
  X: '리처드_1세 살라흐_앗딘 고드프루아_드_부용 프리드리히_바르바로사 프리드리히_2세 루이_9세 필리프_2세 누르_앗딘 바이바르스 쿠투즈 알렉시오스_1세 안나_콤네나 엘_시드 엔리코_단돌로 헤르만_폰_잘차 울리히_폰_융잉엔 하인리히_사자공 에드워드_1세 에드워드_흑태자 헨리_5세 존_탤벗 윌리엄_1세 롤랑 베르트랑_뒤_게클랭 라_이르 잔_다르크 바야르 페르난도_3세 알폰소_6세 로버트_브루스 제임스_더글러스 알렉산드르_넵스키',
  O: '엔히크_항해왕자 아폰수_드_알부케르크 바스쿠_다가마 에르난_코르테스 이사벨_1세 프랜시스_드레이크 돈_후안_데_아우스트리아 안드레아_도리아 하이레딘_바르바로사 쉴레이만_1세 마르턴_트롬프 미힐_더_라위터르 피트_헤인 정성공 척계광 구키_요시타카 쿠아우테목 알레산드로_파르네세 바인나웅',
  L: '윌리엄_월리스 로버트_브루스 앤드루_머리 레러이 스칸데르베그 구스타브_바사 빌럼_1세 마우리츠_판_나사우 라크슈미_바이 쉬바지 사모리_투레 메넬리크_2세 카히나 루미냐위 엥겔브렉트 은징가_여왕 테워드로스_2세',
}, NOT_S = new Set(['쇼토쿠 태자', '미나모토노 요시쓰네', '구스노키 마사시게', '미나모토노 요리토모', '다이라노 기요모리', '호조 도키무네']);
const ERA_OF = {}; for (const [e, L] of Object.entries(WHEN)) for (const w of L.split(' ')) { const n = w.replace(/_/g, ' '); ERA_OF[n] = (ERA_OF[n] || '') + e; }
export const eraOfOld = (name, pool) => (pool.startsWith('tk') ? 'T' : (pool === 'japan' && !NOT_S.has(name) ? 'S' : '') + (ERA_OF[name] || '')).slice(0, 2);

// 새 인물을 한 사람씩: { name, war, lead, intel, pol, tr: [[특성, 등급]…], nat, era, pool }
export function* heroes() {
  for (const [nat, [pool, raw]] of Object.entries(HEROES)) for (const line of raw.trim().split('\n')) { const [name, war, lead, intel, pol, tr, era, own] = line.split('|'); yield { name, war: +war, lead: +lead, intel: +intel, pol: +pol, tr: tr.split(' ').map((t) => [t.slice(0, -1), +t.slice(-1)]), nat, era: era.trim(), pool: own || pool }; }
}

// ── 카드팩 ── 전체 하나 · 시대마다 · 나라마다. 나라 팩 「중국」에는 삼국지 사람을 섞지 않음 (이백 명이 넘어 다른 시대 사람이 묻힘)
export const PACKS = [{ id: 'all', name: '전체' }, ...Object.entries(ERAS).map(([id, name]) => ({ id, name, kind: 'era' })), ...LANDS.flatMap(([land, L]) => L.map((id) => ({ id, name: NATS[id], kind: 'nat', land })))];
// 좁은 칸에 쓰는 짧은 이름: 「도쿠가와 이에야스」→「이에야스」, 「구스타브 2세 아돌프」→「아돌프」, 「메흐메트 2세」·「표트르 대제」처럼 끝이 칭호면 그 앞의 이름
const TITLE = /^(\d+세|대왕|대제|대공|공작|후작|백작|왕|여왕|황제|여제|태자|왕자|부인|술탄|칸|샤|파샤|장군|사령관|소위|형제|왕비|노인|추장)$/;
const SHORT = { '크레이지 호스': '크레이지 호스', '레드 클라우드': '레드 클라우드', '자이 싱 1세': '자이 싱', '라크슈미 바이': '라크슈미', '하리 싱 날와': '하리 싱', '라지아 술타나': '라지아', '로트프 알리 칸': '로트프 알리', '무함마드 알리 파샤': '무함마드 알리', '하이데르 알리': '하이데르', '야로슬라프 현공': '야로슬라프', '미하이 용감공': '미하이', '엔히크 항해왕자': '엔히크', '순디아타 케이타': '순디아타', '아스키아 무함마드': '아스키아', '아므다 시온 1세': '아므다 시온', '스키피오 아프리카누스': '스키피오', '한니발 바르카': '한니발', '하밀카르 바르카': '하밀카르', '로렌초 데 메디치': '로렌초', '잘랄 앗딘 밍부르누': '잘랄 앗딘', '투팍 아마루 2세': '투팍 아마루', '돈 후안 데 아우스트리아': '돈 후안', '레오폴트 다운': '레오폴트', '에길 스칼라그림손': '에길', '외젠 드 보아르네': '외젠', '체사레 보르자': '체사레', '우스만 단 포디오': '우스만' };
export function shortName(name, max = 6) { if (name.length <= max) return name; if (SHORT[name]) return SHORT[name]; const w = name.split(' '); if (w.length < 2) return name; if (w[1] === '이븐') return w[0]; let i = w.length - 1; while (i > 0 && TITLE.test(w[i])) i--; return w[i]; }
export const packOf = (id) => PACKS.find((p) => p.id === id) || PACKS[0];
export const inPack = (p, id) => (id === 'all' ? true : id.length === 1 ? p.era.includes(id) : p.nat === id && !(id === 'china' && p.era.includes('T')));

// 보물 표 (다른 파일을 부르지 않는 순수 자료: 특성 셈이 맨 먼저 읽음)
// west: 서쪽 세계 판에서의 이름 · fit: 이 능력이 가장 높은 장수에게 어울림 · add: 능력치 · tr: 특성 [이름, 등급] · own: 처음 지닌 인물(그 판에 있으면)
export const ITEMS = {
  redhare: { icon: '🐎', name: '적토마', west: '부케팔로스', fit: 'war', add: { war: 3 }, tr: [['기마', 3], ['신속', 3]], note: '하루에 천 리를 달린다는 말', own: ['여포'] },
  halberd: { icon: '🔱', name: '방천화극', west: '롱기누스의 창', fit: 'war', add: { war: 6 }, tr: [['무쌍', 3], ['추격', 2]], note: '맞설 이가 없던 창', own: [] },
  crescent: { icon: '🪓', name: '청룡언월도', west: '엑스칼리버', fit: 'war', add: { war: 8 }, tr: [['맹장', 2]], note: '여든두 근 나가는 큰 칼', own: ['관우'] },
  serpent: { icon: '🐍', name: '장팔사모', west: '듀랑달', fit: 'war', add: { war: 6 }, tr: [['위압', 2]], note: '뱀처럼 굽은 긴 창', own: ['장비'] },
  seven: { icon: '🗡️', name: '칠성보도', west: '다마스쿠스 검', fit: 'war', add: { war: 5 }, tr: [['돌격', 3]], note: '일곱 별을 새긴 칼', own: [] },
  heaven: { icon: '⚔️', name: '의천검', west: '왕의 검', fit: 'lead', add: { lead: 5, war: 3 }, tr: [['명장', 2]], note: '하늘에 기댄다는 이름의 칼', own: ['조조'] },
  bow: { icon: '🏹', name: '양유기의 활', west: '오디세우스의 활', fit: 'lead', add: { lead: 4 }, tr: [['궁술', 3], ['명장', 1]], note: '백 걸음 밖 버들잎을 꿰뚫던 활', own: ['황충'] },
  armor: { icon: '🛡️', name: '명광개', west: '용비늘 갑옷', fit: 'lead', add: { lead: 4 }, tr: [['노련', 3]], note: '햇빛에 번쩍이는 갑옷', own: [] },
  banner: { icon: '🚩', name: '대장군 깃발', west: '독수리 군기', fit: 'lead', add: { lead: 5 }, tr: [['고무', 3]], note: '보기만 해도 힘이 솟는 깃발', own: [] },
  stone: { icon: '⚙️', name: '벽력거 그림', west: '공성탑 설계도', fit: 'lead', add: { intel: 4 }, tr: [['공성', 3]], note: '성벽을 무너뜨리는 수레의 설계도', own: [] },
  atlas: { icon: '🗺️', name: '산하지리도', west: '프톨레마이오스 지도', fit: 'lead', add: { lead: 3 }, tr: [['산악', 2], ['도하', 2], ['풍토', 2]], note: '산과 물길을 낱낱이 그린 지도', own: [] },
  dilu: { icon: '🐴', name: '적로마', west: '천마의 후예', fit: 'lead', add: { lead: 3 }, tr: [['신속', 2], ['도하', 3]], note: '넓은 여울을 뛰어넘은 말', own: ['유비'] },
  suntzu: { icon: '📖', name: '손자병법', west: '군사학 논고', fit: 'intel', add: { intel: 8 }, tr: [['책략', 3]], note: '싸우지 않고 이기는 법을 적은 책', own: ['손권', '주유'] },
  mengde: { icon: '📚', name: '맹덕신서', west: '갈리아 전기', fit: 'lead', add: { lead: 7, intel: 4 }, tr: [['책략', 1], ['고무', 1]], note: '평생의 싸움을 적어 둔 책', own: [] },
  taiping: { icon: '📜', name: '태평요술서', west: '그리스의 불 비법', fit: 'intel', add: { intel: 6 }, tr: [['화공', 3]], note: '바람과 불을 부른다는 책', own: ['장각'] },
  fan: { icon: '🪶', name: '백우선', west: '현자의 지팡이', fit: 'intel', add: { intel: 7 }, tr: [['매복', 3]], note: '흔들면 꾀가 솟는 흰 깃 부채', own: ['제갈량'] },
  qingnang: { icon: '💊', name: '청낭서', west: '히포크라테스 전집', fit: 'intel', add: { intel: 4 }, tr: [['의술', 3]], note: '죽을 병도 고친다는 의서', own: ['화타'] },
  seal: { icon: '👑', name: '전국옥새', west: '황제의 홀', fit: 'pol', add: { pol: 6 }, tr: [['외교', 3], ['상업', 3]], note: '천명을 받았다는 증표', own: ['손견', '손책', '원술'] },
  farmbook: { icon: '🌾', name: '제민요술', west: '농업론', fit: 'pol', add: { pol: 6 }, tr: [['정치', 3], ['농정', 3]], note: '백성을 배불리는 법을 적은 책', own: [] },
  luban: { icon: '🔨', name: '노반서', west: '건축십서', fit: 'pol', add: { pol: 5 }, tr: [['건축', 3], ['축성', 3]], note: '솜씨 좋은 목수가 남긴 책', own: [] },
};

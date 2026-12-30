// ───────── 능력 90대 장수가 나올 때의 연출: 한 사람 한 사람 다름 (그리기는 gl/herofx.js · gl/motif.js) ─────────
// 이름|별호(먼저 보여 주고 누구인지 맞혀 보게)|문양|빛깔|흩날리는 것|나타나는 방식
const RAW = `
조조|난세의 간웅|dragon|black|ember|seal
장료|합비를 뒤흔든 기병|spears|blue|smoke|charge
허저|호랑이 같은 장사|tiger|bronze|sand|fall
전위|악래라 불린 쌍철극|halberd|black|ember|slash
순욱|왕을 도울 재주|scales|ivory|plum|seal
순유|열두 가지 기책|scroll|navy|ink|ink
곽가|하늘이 시샘한 귀재|moon|ice|snow|frost
가후|빈틈없는 책사|cobra|violet|smoke|mist
전풍|하북의 곧은 책사|bamboo|silver|leaf|ink
주유|적벽을 불태운 대도독|sails|fire|ember|burn
감녕|비단 돛의 방울 소리|anchor|red|drop|wave
육손|이릉을 삼킨 불길|flame|red|maple|burn
관우|청룡언월도, 무성|glaive|green|leaf|slash
장비|장판교를 울린 호통|serpent|black|smoke|bolt
황충|정군산의 노장|bow|gold|maple|arrows
마초|서량의 금마초|horse|silver|sand|charge
방덕|관을 메고 나선 장수|stone|silver|snow|fall
사마의|때를 기다린 늑대|wolf|violet|smoke|mist
조운|상산의 조자룡|dragon|silver|snow|charge
장완|제갈량의 뒤를 이은 승상|palace|green|leaf|gate
고옹|말없이 나라를 지킨 승상|crane|ivory|feather|seal
여포|천하무쌍의 비장|halberd|red|ember|fall
제갈량|천하를 셋으로 나눈 와룡|fan|ivory|feather|stars
방통|봉추, 연환의 계책|phoenix|fire|feather|burn
등애|음평을 넘은 장수|mountain|ice|snow|frost
이정|대당의 군신|banner|gold|sand|charge
설인귀|흰 갑옷의 맹장|bow|ivory|feather|arrows
울지경덕|대문을 지키는 신장|castle|black|ember|gate
방현령|정관을 연 재상|scroll|ivory|page|ink
위징|황제의 거울|scales|silver|page|seal
악비|등에 새긴 진충보국|eagle|fire|ember|charge
곽자의|당을 다시 세운 장수|banner|red|maple|charge
백기|장평의 살신|swords|black|smoke|slash
한신|국사무쌍, 배수의 진|wave|navy|drop|wave
왕전|초나라를 꺾은 노장|castle|bronze|sand|gate
척계광|왜구를 물리친 원앙진|spears|red|feather|arrows
곽거병|흉노를 쫓은 젊은 장군|horse|gold|sand|charge
위청|사막을 건넌 대장군|cloud|gold|sand|mist
서달|명나라 첫째가는 공신|banner|violet|maple|gate
상우춘|십만을 가르는 선봉|spears|black|sand|fall
항우|산을 뽑는 힘, 서초패왕|mountain|black|ember|fall
장량|천 리 밖을 내다본 책사|cloud|ivory|feather|mist
소하|달빛 아래 한신을 쫓은 재상|moon|gold|page|ink
범증|패왕의 아부|scroll|wine|smoke|ink
진평|여섯 번의 기책|moon|violet|ink|mist
이목|북방을 지킨 조나라의 방패|castle|blue|snow|gate
악의|일흔 성을 무너뜨린 장수|castle|red|smoke|burn
손무|손자병법|scroll|gold|page|seal
손빈|마릉의 복병|pine|black|leaf|arrows
오기|오자병법, 불패의 장수|swords|red|sand|slash
이사|통일 진의 설계자|ink|black|ink|seal
상앙|변법의 개혁가|stone|black|page|seal
진시황|천하를 하나로 묶은 시황제|dragon|gold|gold|gate
이세민|천책상장, 정관의 치|dragon|red|maple|sun
측천무후|단 하나의 여황제|phoenix|gold|gold|bloom
유백온|홍무제의 책사|stars|navy|star|stars
을지문덕|살수를 뒤엎은 명장|wave|blue|drop|wave
연개소문|다섯 자루 칼의 대막리지|swords|navy|smoke|slash
계백|황산벌의 오천 결사|spears|wine|maple|charge
김유신|별빛 내린 칼, 삼국 통일|swords|gold|star|stars
김춘추|통일의 길을 연 외교관|palace|gold|feather|gate
강감찬|별이 떨어진 곳에서 난 장군|stars|gold|star|stars
이성계|조선을 연 신궁|bow|red|leaf|arrows
이순신|불패의 성웅, 거북선|turtle|teal|drop|cannon
척준경|고려 제일의 무인|glaive|blue|ember|slash
광개토대왕|만주를 달린 태왕|sun|red|feather|charge
을파소|백성을 먹인 진대법|pine|green|leaf|seal
유성룡|징비록을 남긴 재상|ink|blue|page|ink
세종대왕|백성을 위한 스물여덟 글자|hangul|gold|page|sun
장영실|자격루를 만든 장인|gear|gold|drop|stars
정약용|목민심서, 거중기의 학자|scroll|green|leaf|ink
쇼토쿠 태자|화합을 으뜸으로 삼은 태자|lotus|violet|feather|sun
미나모토노 요시쓰네|절벽을 내려온 기습|cherry|ivory|cherry|charge
오다 노부나가|천하포무|flame|black|ember|burn
도요토미 히데요시|맨손으로 오른 천하인|blossom|gold|gold|gate
도쿠가와 이에야스|때를 기다린 패자|pine|gold|leaf|mist
다케다 신겐|풍림화산|mountain|red|maple|burn
우에스기 겐신|에치고의 용|dragon|ice|snow|frost
사나다 유키무라|오사카의 붉은 갑옷|spears|fire|ember|charge
혼다 다다카쓰|상처 하나 없는 맹장|spears|bronze|leaf|fall
구로다 간베에|물로 성을 가둔 책사|wave|violet|drop|wave
다케나카 한베에|열여섯으로 성을 빼앗은 책사|moon|blue|cherry|mist
시마즈 요시히로|적진을 뚫고 돌아간 귀신|katana|red|ember|charge
모리 모토나리|부러지지 않는 세 화살|bow|navy|star|arrows
사나다 마사유키|대군을 두 번 물린 지략가|castle|teal|leaf|gate
미야모토 무사시|이도류의 검객|katana|silver|ink|slash
무사시보 벤케이|다리 위에 선 채 떠난 승병|glaive|violet|cherry|arrows
칭기즈 칸|초원을 하나로 묶은 칸|wolf|blue|sand|charge
수부타이|유럽까지 달린 맹장|horse|black|snow|charge
제베|화살촉이라 불린 사내|bow|black|sand|arrows
무칼리|칸이 중원을 맡긴 국왕|banner|ivory|feather|gate
야율초재|초원을 설득한 재상|stars|violet|star|stars
아틸라|신의 채찍|horse|fire|ember|burn
톤유쿠크|돌에 남긴 돌궐의 지혜|stone|blue|sand|seal
퀼 테긴|늑대 깃발의 용사|wolf|teal|snow|charge
티무르|사마르칸트의 정복자|sun|teal|sand|gate
가르 통첸|토번의 명재상|lotus|gold|snow|bloom
완안아골타|금나라를 세운 해동청|eagle|ice|snow|frost
누르하치|여덟 깃발의 창시자|banner|blue|snow|gate
키루스 2세|페르시아를 연 대왕|eagle|ivory|feather|sun
다리우스 1세|왕의 길을 놓은 대왕|lion|blue|gold|gate
수레나|카레의 화살비|bow|fire|sand|arrows
잘랄 앗딘 밍부르누|절벽에서 강으로 뛰어든 왕|horse|blue|drop|wave
나디르 샤|공작 옥좌의 정복자|peacock|teal|feather|gate
할리드 이븐 왈리드|신의 검|sabers|silver|sand|slash
살라흐 앗딘|예루살렘을 되찾은 술탄|eagle|green|sand|gate
바이바르스|아인잘루트의 표범|leopard|gold|sand|charge
우마르|정의로운 칼리파|scales|green|sand|sun
이븐 할둔|역사의 이치를 찾은 학자|book|teal|page|ink
알프 아르슬란|만지케르트의 사자|lion|fire|sand|charge
메흐메트 2세|난공불락을 무너뜨린 술탄|cannon|gold|smoke|cannon
셀림 1세|단호한 술탄|sabers|red|smoke|slash
쉴레이만 1세|장엄한 입법자|moon|red|star|gate
이븐 시나|의학의 왕|book|green|leaf|bloom
가즈나의 마흐무드|열일곱 번의 원정|elephant|black|sand|charge
호스로 1세|불멸의 영혼|flame|gold|gold|sun
차나키야|제국을 빚은 실리론|cobra|green|page|ink
아소카|칼을 내려놓은 대왕|wheel|blue|feather|bloom
사무드라굽타|인도의 정복왕|garuda|gold|gold|sun
프리트비라지 차우한|소리만 듣고 쏜 화살|bow|wine|maple|arrows
라나 상가|여든 상처의 왕|sabers|wine|ember|slash
아크바르|무굴의 대제|elephant|gold|gold|gate
라자라자 1세|바다를 건넌 촐라의 왕|tiger|fire|drop|wave
셰르 샤|호랑이를 잡은 왕|tiger|navy|sand|slash
바지라오 1세|패배를 모른 페슈와|banner|fire|ember|charge
벨리사리우스|로마를 되찾은 장군|laurel|wine|feather|charge
나르세스|일흔에 개선한 명장|spears|violet|sand|arrows
바실리오스 2세|불가리아를 꺾은 황제|eagle|violet|ember|fall
유스티니아누스 1세|로마법을 모은 황제|scales|gold|gold|sun
게오르기오스 마니아케스|비잔티움의 거인|swords|fire|ember|fall
안나 콤네나|황제의 딸, 역사를 쓰다|rose|violet|page|ink
알렉산드로스|세계의 끝을 향한 대왕|sun|gold|gold|charge
레오니다스|테르모필라이의 삼백|spears|gold|ember|arrows
테미스토클레스|살라미스의 지략|sails|blue|drop|wave
페리클레스|아테네의 황금기|laurel|gold|feather|sun
에파미논다스|레욱트라의 사선진|spears|green|sand|charge
피로스|상처뿐인 승리|elephant|silver|sand|charge
필리포스 2세|마케도니아 장창의 왕|spears|teal|feather|gate
아르키메데스|유레카|gear|teal|drop|sun
율리우스 카이사르|루비콘을 건넌 자|laurel|red|maple|wave
스키피오 아프리카누스|한니발을 꺾은 자|laurel|silver|sand|charge
아그리파|악티움의 승리자|anchor|navy|drop|wave
가이우스 마리우스|군단을 다시 세운 집정관|eagle|bronze|sand|gate
트라야누스|로마를 가장 넓힌 황제|laurel|violet|gold|sun
아우구스투스|로마의 첫 황제|laurel|ivory|feather|gate
플라비우스 아에티우스|마지막 로마인|swords|bronze|ember|slash
엔리코 단돌로|눈먼 도제|lion|wine|drop|wave
마키아벨리|군주론|book|red|page|ink
로렌초 데 메디치|피렌체를 꽃피운 주인|lily|red|gold|bloom
조반니 델레 반데 네레|검은 띠의 용병대장|banner|black|smoke|charge
알레산드로 파르네세|플랑드르의 명장|lily|navy|feather|gate
콘스탄티누스 1세|새 로마를 세운 황제|sun|violet|gold|sun
스파르타쿠스|사슬을 끊은 검투사|chain|red|ember|slash
레오나르도 다빈치|하늘을 꿈꾼 천재|gear|bronze|feather|ink
카보우르|통일 이탈리아의 설계자|compass|green|page|seal
샤를 마르텔|투르의 망치|axes|blue|ember|fall
카롤루스 대제|유럽의 아버지|crown|blue|gold|sun
롤랑|뒤랑달의 기사|swords|ivory|feather|slash
리슐리외|붉은 추기경|scales|red|smoke|mist
튀렌|프랑스의 대원수|cannon|blue|smoke|charge
바야르|두려움도 흠도 없는 기사|lily|silver|feather|charge
나폴레옹|아우스터리츠의 태양|eagle|gold|gold|cannon
다부|철의 원수|cannon|silver|smoke|cannon
란|가장 앞에 선 원수|castle|fire|ember|cannon
뮈라|가장 화려한 기병|sabers|violet|feather|charge
네|용자 중의 용자|muskets|fire|ember|cannon
마세나|승리의 총아|laurel|blue|smoke|cannon
탈레랑|빈 회의의 여우|scales|violet|page|mist
콩데 공|로크루아의 대공|lily|gold|gold|charge
보방|별 모양 요새의 장인|castle|ivory|sand|gate
콜베르|태양왕의 금고|sails|gold|coin|gate
리처드 1세|사자심왕|lion|red|gold|charge
에드워드 흑태자|푸아티에의 흑태자|lion|black|feather|arrows
헨리 5세|아쟁쿠르의 왕|bow|blue|maple|arrows
토머스 크롬웰|헨리 8세의 오른팔|rose|wine|ink|seal
올리버 크롬웰|철기군의 호국경|horse|bronze|smoke|charge
윌리엄 월리스|스털링 다리의 용사|swords|green|leaf|slash
웰링턴|워털루의 철의 공작|muskets|red|smoke|cannon
넬슨|트라팔가르의 제독|helm|navy|drop|cannon
말버러 공작|블레넘의 승리자|rose|red|smoke|charge
엘리자베스 1세|바다를 연 여왕|rose|gold|plum|bloom
윌리엄 마셜|가장 위대한 기사|lion|green|leaf|charge
프리드리히 바르바로사|붉은 수염 황제|eagle|red|ember|gate
프리드리히 2세|세계의 경이|eagle|navy|star|stars
발렌슈타인|별을 믿은 총사령관|stars|red|star|stars
괴츠 폰 베를리힝겐|무쇠 손의 기사|gear|silver|ember|fall
클라우제비츠|전쟁론|book|black|page|cannon
카를 대공|나폴레옹을 처음 꺾은 대공|muskets|ivory|smoke|charge
메테르니히|빈 체제의 설계자|compass|violet|page|seal
프리드리히 대왕|로이텐의 대왕|eagle|black|smoke|cannon
마리아 테레지아|제국을 지킨 여제|crown|teal|gold|bloom
오이겐 공|젠타의 영웅|lion|ivory|smoke|wave
비스마르크|철과 피의 재상|gear|black|ember|fall
몰트케|침묵의 참모총장|compass|silver|smoke|mist
얀 지슈카|수레 요새의 외눈 장군|wheel|bronze|smoke|cannon
알렉산드르 넵스키|얼음 위의 싸움|snow|ice|snow|frost
스뱌토슬라프 1세|표범처럼 달린 대공|leopard|silver|snow|charge
야로슬라프 현공|황금 문의 지혜로운 대공|castle|gold|page|gate
비타우타스|그룬발트의 대공|horse|red|sand|charge
얀 3세 소비에스키|빈을 구한 날개 기병|eagle|silver|feather|charge
슈테판 대공|몰다비아의 수호자|bull|gold|sand|gate
이반 3세|몽골의 멍에를 벗긴 대공|bear|red|snow|frost
후냐디 야노시|베오그라드의 수호자|swords|silver|ember|gate
키니지 팔|맷돌을 든 장사|stone|bronze|ember|fall
스칸데르베그|알바니아의 독수리|eagle|wine|feather|charge
마르코 크랄예비치|서사시의 영웅|horse|wine|plum|charge
수보로프|패배를 모른 원수|muskets|green|snow|charge
예카테리나 2세|계몽의 여제|crown|violet|gold|bloom
표트르 대제|바다로 창을 낸 차르|helm|gold|drop|wave
호드키에비치|키르홀름의 기병|spears|navy|feather|charge
엘 시드|발렌시아의 투사|sabers|gold|ember|charge
곤살로 데 코르도바|위대한 대장|muskets|gold|smoke|cannon
이사벨 1세|신대륙을 연 여왕|compass|red|drop|wave
라그나르 로드브로크|전설의 바이킹|axes|red|drop|wave
하랄 하르드라다|마지막 바이킹 왕|axes|black|ember|fall
구스타브 2세 아돌프|북방의 사자|lion|ice|snow|frost
마르그레테 1세|칼마르의 여왕|crown|ice|snow|frost
비요른 철갑|무쇠 옆구리|axes|silver|snow|charge
마우리츠 판 나사우|연속 사격의 선구자|muskets|navy|smoke|cannon
요한 판 올덴바르네벨트|공화국의 설계자|sails|ivory|coin|seal
순디아타 케이타|말리의 사자왕|lion|gold|sand|sun
만사 무사|황금의 왕|crown|gold|coin|sun
순니 알리|송가이의 정복왕|sails|green|sand|wave
아미나 여왕|하우사의 여전사|horse|green|sand|charge
사모리 투레|와술루의 항전왕|muskets|bronze|smoke|burn
아므다 시온 1세|시온의 기둥|crown|green|feather|gate
아흐마드 그란|왼손의 정복자|sabers|green|sand|burn
샤카 줄루|쇠뿔의 진|bull|bronze|sand|charge
메넬리크 2세|아두와의 승리자|lion|violet|ember|cannon
한니발 바르카|알프스를 넘은 코끼리|elephant|ice|snow|charge
하밀카르 바르카|번개의 가문|bolt|gold|spark|bolt
유수프 이븐 타슈핀|사막에서 온 푸른 두건|sun|fire|sand|mist
클레오파트라|나일의 마지막 여왕|cobra|gold|gold|bloom
람세스 2세|카데시의 건축왕|cobra|blue|sand|sun
투트모세 3세|메기도의 파라오|cobra|red|sand|charge
자야바르만 7세|앙코르의 미소|stone|green|leaf|gate
바인나웅|흰 코끼리의 정복왕|elephant|ivory|gold|charge
알라웅파야|마을에서 일어난 왕|peacock|gold|ember|burn
항 투아|크리스 단검의 용사|sabers|blue|drop|slash
쩐흥다오|바익당강의 말뚝|wave|green|drop|wave
리트엉끼엣|남쪽 나라의 산과 강|mountain|green|leaf|ink
응우옌짜이|평오대고를 쓴 책사|lotus|pink|page|ink
꽝쭝|설날의 번개 진군|dragon|fire|plum|bolt
레탄똥|대월의 황금기|dragon|green|gold|sun
파차쿠티|세상을 뒤집은 잉카|mountain|fire|gold|sun
투팍 유판키|안데스 끝까지 간 잉카|feather|gold|feather|charge
틀라카엘렐|태양을 섬긴 설계자|aztec|gold|ember|sun
네사우알코요틀|굶주린 코요테, 시인 왕|aztec|teal|plum|bloom
시몬 볼리바르|해방자|chain|blue|ember|charge
산 마르틴|안데스를 넘은 해방자|mountain|blue|snow|charge
나레수안|코끼리 결투의 왕|elephant|red|sand|charge
탁신|시암을 되찾은 왕|garuda|red|ember|burn
가자마다|팔라파의 맹세|garuda|bronze|leaf|seal
라푸라푸|막탄의 바다를 지킨 족장|wave|teal|sand|wave
호세 리살|펜으로 싸운 영웅|book|gold|page|ink
조지 워싱턴|델라웨어를 건넌 장군|stars|blue|snow|wave
벤저민 프랭클린|번개를 붙잡은 사람|bolt|blue|spark|bolt
에이브러햄 링컨|노예를 해방한 대통령|torch|gold|star|stars
율리시스 그랜트|무조건 항복|cannon|navy|smoke|cannon
크레이지 호스|리틀 빅혼의 전사|feather|red|feather|bolt
`;
// 빛깔: [가장 밝은 곳, 바탕, 그늘, 금테, 번지는 빛]
export const TONES = {
  gold: ['#ffeeb4', '#d9a03a', '#5c3710', '#ffe3a0', '#ffb94a'], red: ['#ffb8a0', '#cf3b2c', '#4d0f0b', '#ffd6a2', '#ff5a38'], blue: ['#c4e4ff', '#3d86d0', '#11305c', '#dcecff', '#4aa4ff'], green: ['#c6f3cf', '#3d9c62', '#0f3b26', '#e4ffe6', '#4fe08c'], violet: ['#e8d0ff', '#8c57cf', '#2c1555', '#f2e2ff', '#b073ff'],
  silver: ['#ffffff', '#b2bccb', '#3c4656', '#ffffff', '#cfe0ff'], black: ['#ffdf9a', '#544a52', '#171318', '#e8b85c', '#ff9a3c'], bronze: ['#ffd9ae', '#b0733c', '#43230e', '#ffe0ba', '#ff9d4f'], ice: ['#ffffff', '#8fd0ee', '#1f4a66', '#f0fcff', '#a4ecff'], fire: ['#fff0a8', '#ff8a2c', '#8c1f0c', '#fff2c0', '#ff7a22'],
  pink: ['#ffe4ee', '#e8799f', '#5c1a36', '#fff0f5', '#ff8fb8'], teal: ['#c8fff2', '#2aa79b', '#0a3c3c', '#ddfff8', '#38e6d0'], ivory: ['#ffffff', '#ecdcb8', '#7a623a', '#fff6dc', '#ffe9b8'], navy: ['#c8d4ff', '#3c4fa8', '#0e1640', '#f0d896', '#6f8cff'], wine: ['#ffc4c8', '#9c2743', '#36091a', '#ffd8b8', '#ff4a70'],
};
const CUTS = new Map(RAW.trim().split('\n').map((l) => { const [name, alias, motif, tone, dust, way] = l.split('|'); return [name, { alias, motif, tone, dust, way }]; }));
// 여기 없는 사람(나중에 더 넣은 장수)은 이름에서 정해지는 모습으로
const ANY = [['swords', 'spears', 'lion', 'tiger', 'horse', 'axes'], ['banner', 'eagle', 'castle', 'dragon', 'wolf', 'laurel'], ['moon', 'scroll', 'ink', 'compass', 'stars', 'cobra'], ['scales', 'lotus', 'crown', 'book', 'sun', 'pine']], DUST = ['ember', 'feather', 'star', 'gold', 'snow', 'smoke'], WAY = ['slash', 'charge', 'mist', 'sun', 'stars', 'fall'];
export function cutOf(name, best = 0) { const c = CUTS.get(name); if (c) return c; let h = 7; for (const x of name) h = (h * 31 + x.codePointAt(0)) >>> 0; const T = Object.keys(TONES), L = ANY[best] || ANY[0]; return { alias: ['이름을 떨친 맹장', '대군을 이끈 명장', '한 시대의 책사', '나라를 일으킨 명신'][best] || '이름난 영웅', motif: L[h % L.length], tone: T[(h >>> 4) % T.length], dust: DUST[(h >>> 9) % DUST.length], way: WAY[(h >>> 13) % WAY.length] }; }
export const cutNames = () => [...CUTS.keys()];

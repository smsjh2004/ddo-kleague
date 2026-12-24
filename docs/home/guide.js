// The manual at the end of ddojik.com: five tabs, each with a phone to press.
// The words on the left and the phone share one state, so pressing either one
// moves the other. Everything here is example data and nothing is saved.
(function () {
  // 2026년 7월 일정: 날짜, 0 K리그1 1 K리그2 2 코리아컵, 홈, 원정, 시간, 구장
  let JULY = [
    [4,0,'대전 하나 시티즌','부천 FC 1995','19:30','대전월드컵경기장'],
    [4,0,'전북 현대 모터스','강원 FC','19:30','전주월드컵경기장'],
    [4,0,'FC 안양','포항 스틸러스','19:30','안양종합운동장'],
    [4,1,'수원삼성블루윙즈','성남 FC','19:30','수원월드컵경기장'],
    [4,1,'안산 그리너스 FC','수원 FC','19:30','안산와~스타디움'],
    [4,1,'충북 청주 FC','대구 FC','19:30','청주종합운동장'],
    [4,1,'파주 프런티어 FC','용인 FC','19:30','파주스타디움'],
    [4,2,'진천 HR FC','시흥시민축구단','19:00','진천종합운동장'],
    [4,2,'울산시민축구단','춘천시민축구단','19:00','울산종합운동장'],
    [4,2,'FC 목포','안성시민축구단','19:00','목포국제축구센터'],
    [4,2,'부산교통공사 축구단','기장군민축구단','19:00','구덕운동장'],
    [4,2,'진주시민축구단','세종 SA FC','19:00','진주종합경기장'],
    [4,2,'경주 한국수력원자력','서산 파이오니아 FC','19:00','경주시민운동장'],
    [4,2,'울산남구 ULSAN FC','양평 FC','19:00','미정'],
    [4,2,'평택 시티즌 FC','여주 FC','19:00','소사벌레포츠타운'],
    [4,2,'함안군민축구단','당진시민축구단','19:00','함안종합운동장'],
    [4,2,'남양주시민축구단','서울 중랑 축구단','19:00','남양주체육문화센터 주경기장'],
    [4,2,'양천 TNT FC','평창 유나이티드 FC','19:00','미정'],
    [4,2,'창원 FC','금산 인삼 FC','19:00','창원축구센터 주경기장'],
    [4,2,'포천시민축구단','대전 코레일 FC','19:00','포천종합운동장'],
    [4,2,'거제시민축구단','인천서구 서곶 SM FC','19:00','거제종합운동장'],
    [4,2,'FC 강릉','제천시민축구단','19:00','강릉종합운동장'],
    [5,0,'광주 FC','울산 HD FC','19:30','광주월드컵경기장'],
    [5,0,'김천 상무 FC','제주 SK FC','19:30','김천종합운동장'],
    [5,0,'FC 서울','인천 유나이티드 FC','19:30','서울월드컵경기장'],
    [5,1,'경남 FC','천안 시티 FC','19:30','창원축구센터'],
    [5,1,'김해 FC 2008','서울 이랜드 FC','19:30','김해종합운동장'],
    [5,1,'전남 드래곤즈','부산아이파크','19:30','광양전용구장'],
    [10,1,'수원 FC','전남 드래곤즈','19:30','수원종합운동장'],
    [10,1,'천안 시티 FC','김해 FC 2008','19:30','천안종합운동장'],
    [11,0,'광주 FC','포항 스틸러스','19:30','광주월드컵경기장'],
    [11,0,'김천 상무 FC','부천 FC 1995','19:30','김천종합운동장'],
    [11,0,'울산 HD FC','전북 현대 모터스','19:30','울산문수축구경기장'],
    [11,1,'대구 FC','성남 FC','19:30','대구iM뱅크파크'],
    [11,1,'안산 그리너스 FC','수원삼성블루윙즈','19:30','안산와~스타디움'],
    [11,1,'용인 FC','충북 청주 FC','19:30','용인미르스타디움'],
    [11,1,'화성 FC','파주 프런티어 FC','19:30','화성종합경기타운'],
    [12,0,'인천 유나이티드 FC','FC 안양','19:30','인천축구전용경기장'],
    [12,0,'제주 SK FC','대전 하나 시티즌','19:30','제주월드컵경기장'],
    [12,0,'FC 서울','강원 FC','19:30','서울월드컵경기장'],
    [12,1,'충남아산 FC','경남 FC','19:30','이순신종합운동장'],
    [15,2,'전남 드래곤즈','충남아산 FC','19:00','광양전용구장'],
    [15,2,'대구 FC','시흥시민축구단','19:00','대구iM뱅크파크'],
    [15,2,'울산시민축구단','서울 이랜드 FC','19:00','울산종합운동장'],
    [15,2,'천안 시티 FC','FC 목포','19:00','천안종합운동장'],
    [15,2,'부산교통공사 축구단','수원삼성블루윙즈','19:00','구덕운동장'],
    [15,2,'안산 그리너스 FC','진주시민축구단','19:00','안산와~스타디움'],
    [15,2,'충북 청주 FC','경주 한국수력원자력','19:00','청주종합운동장'],
    [15,2,'화성 FC','양평 FC','19:00','화성종합경기타운'],
    [15,2,'경남 FC','여주 FC','19:00','창원축구센터'],
    [15,2,'용인 FC','당진시민축구단','19:00','용인미르스타디움'],
    [15,2,'수원 FC','평창 유나이티드 FC','19:00','수원종합운동장'],
    [15,2,'창원 FC','김해 FC 2008','19:00','창원축구센터 주경기장'],
    [15,2,'성남 FC','포천시민축구단','19:00','탄천종합운동장'],
    [15,2,'부산아이파크','거제시민축구단','19:00','부산구덕운동장'],
    [15,2,'파주 프런티어 FC','FC 강릉','19:00','파주스타디움'],
    [18,0,'강원 FC','김천 상무 FC','19:30','강릉하이원아레나'],
    [18,0,'대전 하나 시티즌','울산 HD FC','19:30','대전월드컵경기장'],
    [18,0,'인천 유나이티드 FC','전북 현대 모터스','19:30','인천축구전용경기장'],
    [18,0,'제주 SK FC','포항 스틸러스','19:30','제주월드컵경기장'],
    [18,1,'성남 FC','부산아이파크','19:30','탄천종합운동장'],
    [18,1,'수원 FC','서울 이랜드 FC','19:30','수원종합운동장'],
    [18,1,'전남 드래곤즈','충남아산 FC','19:30','광양전용구장'],
    [19,0,'부천 FC 1995','FC 서울','19:30','부천종합운동장'],
    [19,0,'FC 안양','광주 FC','19:30','안양종합운동장'],
    [19,1,'경남 FC','안산 그리너스 FC','19:30','창원축구센터'],
    [19,1,'수원삼성블루윙즈','파주 프런티어 FC','19:30','수원월드컵경기장'],
    [19,1,'용인 FC','화성 FC','19:30','용인미르스타디움'],
    [19,1,'충북 청주 FC','천안 시티 FC','19:30','청주종합운동장'],
    [21,0,'울산 HD FC','인천 유나이티드 FC','19:30','울산문수축구경기장'],
    [21,0,'전북 현대 모터스','대전 하나 시티즌','19:30','전주월드컵경기장'],
    [21,0,'제주 SK FC','강원 FC','19:30','제주월드컵경기장'],
    [22,0,'광주 FC','김천 상무 FC','19:30','광주월드컵경기장'],
    [22,0,'부천 FC 1995','FC 안양','19:30','부천종합운동장'],
    [22,0,'FC 서울','포항 스틸러스','19:30','서울월드컵경기장'],
    [24,1,'김해 FC 2008','충북 청주 FC','19:30','김해종합운동장'],
    [24,1,'서울 이랜드 FC','천안 시티 FC','19:30','목동종합운동장'],
    [25,0,'김천 상무 FC','대전 하나 시티즌','19:30','김천종합운동장'],
    [25,0,'포항 스틸러스','전북 현대 모터스','19:30','포항스틸야드'],
    [25,1,'대구 FC','수원 FC','19:30','대구iM뱅크파크'],
    [25,1,'부산아이파크','수원삼성블루윙즈','19:30','부산구덕운동장'],
    [25,1,'전남 드래곤즈','경남 FC','19:30','광양전용구장'],
    [25,1,'화성 FC','충남아산 FC','19:30','화성종합경기타운'],
    [26,0,'광주 FC','제주 SK FC','19:30','광주월드컵경기장'],
    [26,0,'인천 유나이티드 FC','부천 FC 1995','19:30','인천축구전용경기장'],
    [26,0,'FC 서울','울산 HD FC','19:30','서울월드컵경기장'],
    [26,0,'FC 안양','강원 FC','19:30','안양종합운동장'],
    [26,1,'파주 프런티어 FC','안산 그리너스 FC','19:30','파주스타디움'],
    [29,2,'충남아산 FC','시흥시민축구단','19:00','이순신종합운동장'],
    [29,2,'울산시민축구단','울산 HD FC','19:00','울산종합운동장'],
    [29,2,'광주 FC','천안 시티 FC','19:00','광주월드컵경기장'],
    [29,2,'부산교통공사 축구단','진주시민축구단','19:00','양산종합운동장'],
    [29,2,'충북 청주 FC','FC 안양','19:30','청주종합운동장'],
    [29,2,'제주 SK FC','화성 FC','19:30','제주월드컵경기장'],
    [29,2,'여주 FC','당진시민축구단','19:00','이천종합운동장'],
    [29,2,'김천 상무 FC','수원 FC','19:00','김천종합운동장'],
    [29,2,'김해 FC 2008','성남 FC','20:00','김해종합운동장'],
    [29,2,'부산아이파크','FC 서울','19:00','부산구덕운동장'],
    [29,2,'부천 FC 1995','파주 프런티어 FC','19:00','부천종합운동장'],
  ];
  let COLORS = {
    '대전 하나 시티즌': ['#005A5B', '#7A1B3B'],
    '부천 FC 1995': ['#DF0024', '#000000'],
    '전북 현대 모터스': ['#A3D900', '#0A1A3A'],
    '강원 FC': ['#FF6B00', '#227A43'],
    'FC 안양': ['#502D7E', '#D4AF37'],
    '포항 스틸러스': ['#000000', '#E30613'],
    '수원삼성블루윙즈': ['#0047A0', '#FFFFFF'],
    '성남 FC': ['#000000', '#FFFFFF'],
    '안산 그리너스 FC': ['#009640', '#FFD400'],
    '수원 FC': ['#0F2A54', '#E30613'],
    '충북 청주 FC': ['#0F1D36', '#00A896'],
    '대구 FC': ['#6BABDF', '#1D264F'],
    '파주 프런티어 FC': ['#243C96', '#EE92B8'],
    '용인 FC': ['#A6093D', '#5BC2E7'],
    '광주 FC': ['#FFD700', '#D61A21'],
    '울산 HD FC': ['#002D62', '#FDB813'],
    '김천 상무 FC': ['#C8102E', '#132247'],
    '제주 SK FC': ['#FF6600', '#E30613'],
    'FC 서울': ['#000000', '#E30613'],
    '인천 유나이티드 FC': ['#005EA6', '#000000'],
    '경남 FC': ['#E30613', '#000000'],
    '천안 시티 FC': ['#69B3E7', '#1A2B4C'],
    '김해 FC 2008': ['#D90000', '#C9A227'],
    '서울 이랜드 FC': ['#0D1C3A', '#C5A059'],
    '전남 드래곤즈': ['#FFD400', '#231F20'],
    '부산아이파크': ['#EC1C24', '#54585A'],
    '화성 FC': ['#F26522', '#000080'],
    '충남아산 FC': ['#FFD400', '#061C3F'],
  };
  let ME = '화성 FC';
  let WEEK = '일월화수목금토';
  let CATS = [['티켓', '#FFA07A'], ['식음료', '#EE3224'], ['교통', '#64748B'], ['굿즈', '#FBC02D'], ['기타', '#94A3B8']];
  let ANIMALS = [['tiger', '호랑이'], ['eagle', '독수리'], ['bear', '반달곰'], ['seal', '물범'], ['magpie', '까치'], ['squirrel', '다람쥐'], ['dragon', '용'], ['hedgehog', '고슴도치'], ['leopard', '표범']];
  let KITS = [['홈 유니폼', '#F26522', 0], ['원정 유니폼', '#E9ECF2', 300], ['서드 유니폼', '#000080', 500]];
  let GROUNDS = ['부산', '목동', '제주', '아산', '천안', '성남', '경남', '파주', '용인'];
  let LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  let ICONS = {
    cal: '<rect x="3.500" y="5" width="17" height="15.500" rx="2.500"/><path d="M3.500 10h17M8 3v4M16 3v4"/>',
    log: '<path d="M12 6.500C10 5 7 4.500 3.500 4.500v14c3.500 0 6.500.5 8.500 2 2-1.500 5-2 8.500-2v-14C17 4.500 14 5 12 6.500zM12 6.500v14"/>',
    ana: '<path d="M5 20v-6M10 20V5M15 20v-9M20 20V8"/>',
    wal: '<rect x="3" y="6.500" width="18" height="13" rx="2.500"/><path d="M5 6.500L16 4v2.500M16.500 13h.01"/>',
    my: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.6-4 3.700-6 7.500-6s6.900 2 7.500 6z"/>'
  };
  let TABS = [['cal', '일정'], ['log', '일지'], ['ana', '분석'], ['wal', '지출'], ['my', '마이']];

  // The words. Each point has the screen it is about.
  let GUIDE = {
    cal: { title: '경기 일정을 보고<br>바로 기록해요', points: [
      ['scope', '내 팀, 전체', '내 팀 경기만 보거나, 전체에서 K리그1, K리그2, 코리아컵을 골라 봐요.', function () { st.all = true; st.day = 19; }],
      ['day', '날짜', '경기가 있는 날을 누르면 그날 경기만 모여요.', function () { st.all = false; st.day = 25; }],
      ['write', '일지 쓰기', '경기를 누르고 일지 쓰기를 누르면 날짜와 상대, 구장이 채워져요.', function () { st.all = false; st.day = 19; st.over = 'match'; st.pick = 19; }],
      ['done', '직관 기록', '일지를 쓴 날은 초록색으로 남아요. 경기를 누르면 그날의 일지가 열려요.', function () { st.all = false; st.day = 0; }]
    ] },
    log: { title: '다녀온 경기를<br>일지로 남겨요', points: [
      ['new', '일지 쓰기', '스코어부터 별점, 소감, 날씨, 함께 간 사람까지 세 단계로 적어요.', function () { open(19); }],
      ['mode', '보기', '티켓, 사진 크게, 간단모드 중에 골라요.', function () { st.over = 'filter'; }],
      ['filter', '경기 결과', '승리, 무승부, 패배한 경기만 모아 봐요.', function () { st.over = 'filter'; }],
      ['detail', '일지 상세', '일지를 누르면 사진과 소감이 나와요. 더보기를 누르면 날씨, 함께 간 사람, 쓴 돈이 펼쳐져요.', function () { st.over = 'detail'; st.pick = 29; st.more = false; }]
    ] },
    ana: { title: '기록이 쌓이면<br>승률이 보여요', points: [
      ['scope2', '전체, 내 팀', '전체에는 관전한 다른 팀 경기도 함께 나와요.', function () { st.mine = !st.mine; }],
      ['rate', '직관 승률', '승, 무, 패와 홈, 원정 승률을 봐요.', function () {}],
      ['mate', '직관 메이트, 날씨', '누구와 갔을 때, 어떤 날씨에 많이 이겼는지 비교해요.', function () {}],
      ['versus', '상대 전적, 경기장', '어느 팀에 강한지, 어느 구장에서 잘 이기는지 확인해요.', function () { st.over = 'versus'; }],
      ['months', '월별 직관 횟수', '막대를 누르면 그달에 다녀온 경기 수가 나와요.', function () {}]
    ] },
    wal: { title: '직관에 쓴 돈을<br>달마다 모아요', points: [
      ['turn', '월별 지출', '화살표를 눌러 달마다 쓴 돈을 비교해요.', function () { st.half = 0; st.m = 6; }],
      ['split', '항목', '티켓, 식음료, 교통, 굿즈, 기타로 나눠서 보여줘요.', function () { st.half = 0; st.m = 7; }],
      ['add', '지출 추가', '경기를 고르고 항목과 금액을 적으면 합계에 더해져요.', function () { st.half = 0; st.m = 7; st.over = 'add'; }],
      ['rows', '내역', '언제 어디에 썼는지 하나씩 확인해요.', function () { st.half = 1; st.m = 7; }]
    ] },
    my: { title: '캐릭터와 굿즈,<br>친구가 모여 있어요', points: [
      ['closet', '옷장', '직관 포인트로 캐릭터와 유니폼, 머플러를 사서 입혀요.', function () { st.sub = 'closet'; }],
      ['ach', '업적', '첫 직관, 직관 10경기처럼 목표를 채우면 포인트를 받아요.', function () { st.sub = 'ach'; }],
      ['friends', '친구', '친구코드로 친구를 추가하고 서로의 직관일지를 봐요.', function () { st.sub = 'friends'; }],
      ['goods', '굿즈 보관함', '가진 굿즈를 등록해요. 입고 간 날의 승률도 나와요.', function () { st.sub = 'goods'; }],
      ['bingo', '원정 구장 도장깨기', '다녀온 원정 구장에 도장이 찍히고, 한 줄을 채우면 빙고예요.', function () { st.sub = 'bingo'; }]
    ] }
  };

  let LOGS = [
    { d: 29, home: '제주 SK FC', away: ME, s: [3, 3], star: 5, img: 'jeju', thumb: 't2', text: '26년도에 가장 재밌게 봤던 경기<br>비록 승부차기 끝에 졌지만 너무 재밌었다', sky: '맑음', who: '친구' },
    { d: 25, home: ME, away: '충남아산 FC', s: [3, 2], star: 5, thumb: 't3', text: '세 골이나 본 날', sky: '맑음', who: '친구' },
    { d: 15, home: ME, away: '양평 FC', s: [4, 3], star: 5, thumb: 't4', text: '일곱 골이 터진 코리아컵', sky: '흐림', who: '혼관' },
    { d: 11, home: ME, away: '파주 프런티어 FC', s: [1, 2], star: 1, thumb: 't5', text: '다음엔 이기자', sky: '비', who: '가족' }
  ];
  // Month, day, category, won
  let SPENT = [[6, 20, 0, 12000], [6, 20, 1, 9000], [7, 11, 0, 12000], [7, 11, 1, 9000], [7, 15, 0, 10000], [7, 25, 0, 12000], [7, 25, 3, 35000], [7, 29, 0, 15000], [7, 29, 2, 86000], [7, 29, 1, 21000], [8, 29, 0, 12000], [8, 29, 1, 14000]];

  let st = {
    tab: 'cal', row: 'scope', hint: 'day', over: '', pick: 0, more: false,
    all: false, league: 0, day: 0, mode: 0, result: '전체', mine: false, bar: 6,
    half: 0, m: 7, cat: 0, won: 10000, sub: '', animal: 'tiger', kit: 0, back: false,
    owned: [0], pets: ['tiger', 'eagle'], points: 1550, stamps: [0, 1, 2, 4, 5, 6, 7], copied: false, form: null
  };

  let root = document.getElementById('guide');
  let screen = root.querySelector('.screen');
  let play = root.querySelector('.play');
  let title = root.querySelector('.lesson h2');
  let points = root.querySelector('.points');
  let top = document.getElementById('top');
  let tabs = Array.prototype.slice.call(top.querySelectorAll('[role="tab"]'));
  let art = {};
  let shown = '';

  // ---------- Small pieces ----------
  function won(n) { return n.toLocaleString('ko-KR') + '원'; }
  function dow(d) { return WEEK[(d + 2) % 7]; }
  function short(name) { return name.replace(/ (FC 1995|FC 2008|프런티어 FC|SK FC|HD FC|FC|하나 시티즌|스틸러스|현대 모터스|드래곤즈|유나이티드)$/, '').replace(/^FC /, ''); }
  function badge(name) { let c = COLORS[name] || ['#C9CDD3', '#7A7F87']; return '<em style="--l:' + c[0] + ';--r:' + c[1] + '"></em>'; }
  function has(d) { return LOGS.filter(function (l) { return l.d === d; })[0]; }
  function other(l) { return l.home === ME ? l.away : l.home; }
  function outcome(l) { let mine = l.home === ME ? 0 : 1, gap = l.s[mine] - l.s[1 - mine]; return gap > 0 ? '승' : gap < 0 ? '패' : '무'; }
  function sum(rows) { return rows.reduce(function (a, r) { return a + r[3]; }, 0); }
  function svg(paths) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>'; }
  // A button: what it does, with what, and which point it belongs to.
  function b(act, value, point, inside, cls, extra) {
    return '<button type="button" data-a="' + act + '" data-v="' + value + '"' + (point ? ' data-r="' + point + '"' : '') + (cls ? ' class="' + cls + '"' : '') + (extra ? ' ' + extra : '') + '>' + inside + '</button>';
  }
  function choice(act, value, now, point, label, cls) { return b(act, value, point, label, (cls || '') + (value === now ? ' on' : ''), 'aria-pressed="' + (value === now) + '"'); }
  function bar(name, left, right) { return '<div class="bar">' + (left || '') + '<span>' + name + '</span>' + (right || '<span></span>') + '</div>'; }
  // The small photos are only sharp on a ticket.
  function photo(l, onTicket) { const file = onTicket ? l.thumb : l.img; return file ? '<img src="home/' + file + '.webp" alt="">' : '<span class="noimg">' + badge(other(l)) + '</span>'; }
  function shirt(color) { return '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M17 6l-13 7 4 10 6-2v21h20V21l6 2 4-10-13-7c-2 5-12 5-14 0z" fill="' + color + '" stroke="#262626" stroke-width="2.500" stroke-linejoin="round"/></svg>'; }
  function stamp() { return '<svg viewBox="0 0 100 100" fill="none" stroke="#D92D20" aria-hidden="true"><circle cx="50" cy="50" r="46" stroke-width="5"/><circle cx="50" cy="50" r="37" stroke-width="2.500"/><g fill="#D92D20" stroke="none" font-size="22" font-weight="700" text-anchor="middle"><text x="50" y="47">직관</text><text x="50" y="70">완료</text></g></svg>'; }

  // ---------- 일정 ----------
  function calendar() {
    let games = JULY.filter(function (g) { return st.all ? !st.league || g[1] === st.league - 1 : g[2] === ME || g[3] === ME; });
    let cells = '<u>일</u><u>월</u><u>화</u><u>수</u><u>목</u><u>금</u><u>토</u><i></i><i></i><i></i>';
    for (let d = 1; d <= 31; d++) {
      let on = games.filter(function (g) { return g[0] === d; }), g = on[0];
      let went = has(d) && !st.all;
      if (!g) cells += '<span><b>' + d + '</b></span>';
      else cells += b('day', d, went ? 'done' : 'day', '<b>' + d + '</b>' + (st.all ? on.length + '경기' : badge(g[2] === ME ? g[3] : g[2]) + (g[2] === ME ? '홈' : '원정')), (went ? 'went' : '') + (st.day === d ? ' on' : ''), 'aria-label="7월 ' + d + '일"');
    }
    let list = games.filter(function (g) { return !st.day || g[0] === st.day; });
    if (st.all && !st.day) list = list.slice(0, 6);
    return bar('경기 일정') + '<div class="sheetbody">' +
      '<div class="pick">' + choice('all', 0, +st.all, 'scope', '내 팀') + choice('all', 1, +st.all, 'scope', '전체') + '</div>' +
      (st.all ? '<div class="chips">' + ['전체', 'K리그1', 'K리그2', '코리아컵'].map(function (n, i) { return choice('league', i, st.league, 'scope', n); }).join('') + '</div>' : '') +
      '<div class="when">7월 <small>2026</small></div><div class="days">' + cells + '</div>' +
      '<div class="list">' + (st.day ? '7월 ' + st.day + '일 (' + dow(st.day) + ')' : '7월 일정') + '</div>' +
      (list.length ? '<div class="games">' + list.map(function (g) { return game(g); }).join('') + '</div>' : '<p class="none">경기가 없어요</p>') + '</div>';
  }
  function game(g) {
    let mine = g[2] === ME || g[3] === ME, foe = g[2] === ME ? g[3] : g[2], done = mine && has(g[0]);
    let name = st.all ? short(g[2]) + ' vs ' + short(g[3]) : foe + ' <small>' + (g[2] === ME ? '홈' : '원정') + '</small>';
    let inside = '<div>' + g[0] + '<small>' + dow(g[0]) + '</small></div>' + badge(st.all ? g[2] : foe) + '<p>' + name + '<br><small>' + g[5] + ' · ' + g[4] + '</small></p>' + (done ? '<strong>기록 완료</strong>' : mine ? '<strong class="todo">기록하기</strong>' : '');
    return mine ? b(done ? 'read' : 'match', g[0], done ? 'done' : 'write', inside, 'game') : '<div class="game">' + inside + '</div>';
  }
  function matchSheet() {
    let g = JULY.filter(function (x) { return x[0] === st.pick && (x[2] === ME || x[3] === ME); })[0];
    return '<h3>' + g[2] + '<br>' + g[3] + '</h3><p>7월 ' + g[0] + '일 (' + dow(g[0]) + ') ' + g[4] + '<br>' + g[5] + '</p>' + b('write', g[0], 'write', '일지 쓰기', 'go');
  }

  // ---------- 일지 ----------
  function logs() {
    let list = LOGS.filter(function (l) { return st.result === '전체' || { 승리: '승', 무승부: '무', 패배: '패' }[st.result] === outcome(l); });
    let n = { 승: 0, 무: 0, 패: 0 };
    list.forEach(function (l) { n[outcome(l)]++; });
    return bar('직관 일지', b('over', 'filter', 'mode', '필터'), b('write', 19, 'new', '쓰기')) + '<div class="sheetbody">' +
      '<div class="month">7월 <small>' + ['승', '무', '패'].filter(function (k) { return n[k]; }).map(function (k) { return n[k] + k; }).join(' ') + '</small></div>' +
      (list.length ? list.map(row).join('') : '<p class="none">일지가 없어요</p>') + '</div>';
  }
  function row(l) {
    let o = outcome(l), name = short(l.home) + ' vs ' + short(l.away), score = l.s.join(' : ');
    if (st.mode === 1) return b('read', l.d, 'detail', photo(l) + '<span class="cap"><span><small>7월 ' + l.d + '일 (' + dow(l.d) + ')</small>' + name + '</span><b>' + score + '</b></span>', 'big');
    if (st.mode === 2) return b('read', l.d, 'detail', '<small>7. ' + l.d + '</small><i class="res ' + { 승: 'w', 무: '', 패: 'l' }[o] + '">' + o + '</i>' + name + '<b>' + score + '</b>', 'thin');
    return b('read', l.d, 'detail', '<div class="day">' + l.d + '<small>' + dow(l.d) + '</small></div><div class="info">' + name + '<b>' + score + '</b><small>' + ground(l) + '</small></div><div class="mark"><i class="' + (o === '승' ? '' : 'off') + '">' + o + '</i>' + '★★★★★'.slice(0, l.star) + '</div>' + photo(l, true), 'ticket');
  }
  function ground(l) { return JULY.filter(function (g) { return g[0] === l.d && g[2] === l.home; })[0][5]; }
  function filterSheet() {
    return '<h3>필터</h3><label>보기</label><div class="chips">' + ['티켓', '사진 크게', '간단모드'].map(function (n, i) { return choice('mode', i, st.mode, 'mode', n); }).join('') + '</div>' +
      '<label>경기 결과</label><div class="chips">' + ['전체', '승리', '무승부', '패배'].map(function (n) { return choice('result', n, st.result, 'filter', n); }).join('') + '</div>' + b('close', '', '', '적용', 'go');
  }
  function detail() {
    let l = has(st.pick), paid = sum(SPENT.filter(function (r) { return r[0] === 7 && r[1] === l.d; }));
    let o = { 승: '승리', 무: '무승부', 패: '패배' }[outcome(l)];
    return b('close', '', '', '‹', 'shut', 'aria-label="뒤로"') + '<div class="shot">' + photo(l) + '<div class="score"><small>2026.07.' + l.d + ' (' + dow(l.d) + ') · ' + ground(l) + '</small><div>' +
      [l.home, l.away].map(function (n) { let c = COLORS[n] || ['#C9CDD3', '#7A7F87']; return '<span style="--l:' + c[0] + ';--r:' + c[1] + '">' + n + '</span>'; }).join('') + '</div>' + o + '<b>' + l.s.join(':') + '</b></div></div>' +
      '<div class="wrote"><div>또직관<span>' + '★★★★★'.slice(0, l.star) + '</span></div>' + l.text + '<br>' +
      (st.more ? '<dl class="facts"><dt>날씨</dt><dd>' + l.sky + '</dd><dt>함께 간 사람</dt><dd>' + l.who + '</dd><dt>쓴 돈</dt><dd>' + won(paid) + '</dd></dl>' : b('more', '', 'detail', '더보기', 'open')) + '</div>';
  }

  // The three steps of a new diary
  function open(d) {
    if (has(d)) { st.over = 'detail'; st.pick = d; st.more = false; return; }
    st.over = 'form';
    st.form = { d: d, step: 0, s: [0, 0], star: 5, sky: '맑음', who: '친구', ref: 80 };
  }
  function form() {
    let f = st.form, g = JULY.filter(function (x) { return x[0] === f.d && (x[2] === ME || x[3] === ME); })[0], page;
    if (f.step === 0) {
      page = '<div class="board1">' + [0, 1].map(function (i) {
        return '<div><p>' + badge(g[2 + i]) + short(g[2 + i]) + '</p><div class="count2">' + b('goal', i + '-', 'new', '−', '', 'aria-label="' + short(g[2 + i]) + ' 점수 내리기"') + '<span>' + f.s[i] + '</span>' + b('goal', i + '+', 'new', '+', '', 'aria-label="' + short(g[2 + i]) + ' 점수 올리기"') + '</div></div>';
      }).join(':') + '</div><label>날짜</label><div class="field">2026-07-' + f.d + '</div><label>경기장</label><div class="field">' + g[5] + '</div>';
    } else if (f.step === 1) {
      page = '<div class="stars">' + [1, 2, 3, 4, 5].map(function (n) { return b('star', n, 'new', '★', n <= f.star ? 'on' : '', 'aria-label="별점 ' + n + '점"'); }).join('') + '</div>' +
        '<label>사진 0/1</label><div class="shotbox">' + svg('<path d="M4 8h3.500l1.500-3h6l1.500 3H20a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.500" r="3.500"/>') + '</div><label>소감</label><div class="field tall">처음 가 본 용인 원정!</div>';
    } else {
      page = '<label>날씨</label><div class="opts">' + ['맑음', '흐림', '비', '눈'].map(function (n) { return choice('sky', n, f.sky, 'new', n); }).join('') + '</div>' +
        '<label>함께 간 사람</label><div class="opts">' + ['혼관', '친구', '가족', '연인', '기타'].map(function (n) { return choice('who', n, f.who, 'new', n); }).join('') + '</div>' +
        '<label for="ref">심판 판정 <span>' + f.ref + '</span>점</label><input id="ref" type="range" min="0" max="100" step="5" value="' + f.ref + '"><div class="ends"><span>최악</span><span>보통</span><span>최고</span></div>';
    }
    return bar('직관 일지') + '<div class="steps">' + ['경기', '직관', '그날 기록'].map(function (n, i) { return '<div><i style="--on:' + (i <= f.step ? 1 : 0) + '"></i>' + n + '</div>'; }).join('') + '</div><div class="page">' + page +
      '<div class="pair">' + b('step', -1, '', f.step ? '이전' : '취소', 'go back') + (f.step < 2 ? b('step', 1, 'new', '다음', 'go') : b('save', '', 'new', '저장', 'go red')) + '</div></div>';
  }

  // ---------- 분석 ----------
  function analysis() {
    let line = function (r) { return '<div class="line"><span>' + r[0] + '</span><u style="--v:' + r[1] + '"></u><b>' + r[1] + '%</b></div>'; };
    let months = [[3, 3], [4, 2], [5, 4], [6, 1], [7, 4], [8, 3], [9, 2], [10, 4], [11, 2], [12, 1]];
    return bar('직관 분석') + '<div class="sheetbody"><div class="pick">' + choice('mine', 0, +st.mine, 'scope2', '전체') + choice('mine', 1, +st.mine, 'scope2', '내 팀') + '</div>' +
      '<div class="card" data-card="rate"><div class="rate"><svg viewBox="0 0 92 92" fill="none" stroke-width="10" aria-hidden="true"><circle cx="46" cy="46" r="41" stroke="#EDF0F3"/><circle cx="46" cy="46" r="41" stroke="#001C48" stroke-linecap="round" stroke-dasharray="118.500 257.600" transform="rotate(-90 46 46)"/><text x="46" y="52" fill="#001C48" stroke="none" font-size="17" font-weight="700" text-anchor="middle">46%</text></svg>' +
      '<div>직관 승률<b>' + (st.mine ? 26 : 30) + '경기</b><p><i style="flex:12;background:#001C48"></i><i style="flex:8;background:#98A2B3"></i><i style="flex:6;background:#E02B20"></i></p>12승 · 8무 · 6패' + (st.mine ? '' : ' · 관전 4') + '</div></div>' +
      '<div class="tiles" style="margin-bottom:0;padding-bottom:0;border:0"><div>홈<b>69%</b><small>9승 2무 2패</small></div><div>원정<b>23%</b><small>3승 6무 4패</small></div><div>방문 구장<b>13곳</b></div></div></div>' +
      '<div class="card" data-card="mate"><strong>직관 메이트</strong>' + [['연인', 100], ['친구', 50], ['혼관', 38], ['가족', 33]].map(line).join('') + '</div>' +
      '<div class="card"><strong>날씨별 승률</strong>' + [['맑음', 50], ['흐림', 43], ['비', 33]].map(line).join('') + '</div>' +
      b('over', 'versus', 'versus', '상대 전적<span>›</span>', 'more') + b('over', 'grounds', 'versus', '경기장별 승률<span>›</span>', 'more') +
      '<div class="card" data-card="months"><strong>월별 직관 횟수</strong><div class="bars">' + months.map(function (m) { return b('bar', m[0], 'months', (st.bar === m[0] ? m[1] + '회' : '') + '<i style="height:' + m[1] * 15 + 'px"></i>' + m[0] + '월', st.bar === m[0] ? 'on' : '', 'aria-label="' + m[0] + '월 ' + m[1] + '회"'); }).join('') + '</div></div></div>';
  }
  function tableSheet(name, rows) {
    return '<h3>' + name + '</h3>' + rows.map(function (r) { return '<div class="line" style="grid-template-columns:104px 1fr 40px"><span>' + r[0] + '</span><u style="--v:' + r[1] + '"></u><b>' + r[1] + '%</b></div>'; }).join('') + b('close', '', '', '닫기', 'go');
  }

  // ---------- 지출 ----------
  function wallet() {
    let rows = SPENT.filter(function (r) { return r[0] === st.m; }), total = sum(rows);
    let turn = '<div class="when row cash"><span>2026년 ' + st.m + '월</span><span class="nudge">' + b('turn', -1, 'turn', '‹', '', 'aria-label="이전 달"' + (st.m === 6 ? ' disabled' : '')) + ' ' + b('turn', 1, 'turn', '›', '', 'aria-label="다음 달"' + (st.m === 8 ? ' disabled' : '')) + '</span></div>';
    let days = rows.map(function (r) { return r[1]; }).filter(function (d, i, a) { return a.indexOf(d) === i; }).sort(function (a, b2) { return b2 - a; });
    let matches = SPENT.map(function (r) { return r[0] + '.' + r[1]; }).filter(function (d, i, a) { return a.indexOf(d) === i; }).length;
    let head = bar('나의 지출') + '<div class="sheetbody"><div class="halves">' + choice('half', 0, st.half, 'split', '요약') + choice('half', 1, st.half, 'rows', '내역') + '</div>' + turn;
    if (st.half) return head + '<div class="games" data-card="rows">' + rows.slice().sort(function (a, c) { return c[1] - a[1]; }).map(function (r) { return '<div class="game"><div>' + r[1] + '</div><p>' + CATS[r[2]][0] + '<br><small>' + versus(r) + '</small></p><b>' + won(r[3]) + '</b></div>'; }).join('') + '</div></div>';
    return head + '<div class="purse" data-card="split">' + st.m + '월 직관에 쓴 돈<b>' + won(total) + '</b><p>' + CATS.map(function (c, i) { let v = sum(rows.filter(function (r) { return r[2] === i; })); return v ? '<i style="flex:' + v + ';background:' + c[1] + '"></i>' : ''; }).join('') + '</p><ul>' +
      CATS.map(function (c, i) { let v = sum(rows.filter(function (r) { return r[2] === i; })); return i < 4 || v ? '<li style="--c:' + c[1] + '">' + c[0] + ' ' + won(v) + '</li>' : ''; }).join('') + '</ul><div><span>누적 지출<b>' + won(sum(SPENT)) + '</b></span><span>경기당 평균<b>' + won(Math.round(sum(SPENT) / matches)) + '</b></span></div></div>' +
      b('over', 'add', 'add', '+ 지출 추가', 'plus') +
      '<div class="list">경기별 지출</div><div class="games">' + days.map(function (d) { let on = rows.filter(function (r) { return r[1] === d; }); return '<div class="game"><div>' + d + '</div><p>' + versus(on[0]) + '<br><small>' + on.map(function (r) { return CATS[r[2]][0]; }).filter(function (n, i, a) { return a.indexOf(n) === i; }).join(' · ') + '</small></p><b>' + won(sum(on)) + '</b></div>'; }).join('') + '</div></div>';
  }
  function versus(r) {
    if (r[0] === 6) return '화성 vs 수원';
    if (r[0] === 8) return '화성 vs 청주';
    let l = has(r[1]);
    return l ? short(l.home) + ' vs ' + short(l.away) : '';
  }
  function addSheet() {
    let l = LOGS[0];
    return '<h3>지출 추가</h3><label>경기</label><div class="field">7월 ' + l.d + '일 ' + short(l.home) + ' vs ' + short(l.away) + '</div><label>항목</label><div class="chips">' + CATS.map(function (c, i) { return choice('cat', i, st.cat, 'add', c[0]); }).join('') + '</div>' +
      '<label>금액</label><div class="chips">' + [5000, 10000, 20000, 50000].map(function (n) { return choice('won', n, st.won, 'add', won(n)); }).join('') + '</div><div class="pair">' + b('close', '', '', '취소', 'go back') + b('pay', '', 'add', '저장', 'go') + '</div>';
  }

  // ---------- 마이 ----------
  function figure(key, color, size) {
    let file = key + (size && st.back ? '-back' : ''), text = art[file];
    if (!size) return '<img src="home/' + key + '.svg" alt="">';
    if (!text) {
      fetch('home/' + file + '.svg').then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) { if (t) { art[file] = t; render(); } }, function () {});
      return '<img src="home/' + file + '.svg" alt="">';
    }
    // The shirt is the first rectangle in the drawing.
    return text.replace(/(<rect x="-20"[^>]*fill=")#[0-9A-Fa-f]{6}/, '$1' + color);
  }
  function lines() { return LINES.filter(function (l) { return l.every(function (i) { return st.stamps.indexOf(i) >= 0; }); }).length; }
  function mine() {
    if (st.sub) return bar({ closet: '옷장', ach: '업적', friends: '친구', goods: '굿즈 보관함', bingo: '원정 구장 도장깨기' }[st.sub], b('sub', '', '', '‹', '', 'aria-label="뒤로"')) + '<div class="sheetbody">' + { closet: closet, ach: achievements, friends: friends, goods: goods, bingo: bingo }[st.sub]() + '</div>';
    let tile = function (key, name, text) { return b('sub', key, key, name + '<small>' + text + '</small><i>›</i>', 'tile'); };
    return bar('마이페이지') + '<div class="sheetbody"><div class="who"><img src="home/t5.webp" alt=""><div><b>또직관</b>화성 FC 팬</div></div>' +
      '<div class="card me"><div>' + figure(st.animal, '', 0) + '</div><div><strong>Lv.9 레전드</strong><span class="p">' + st.points.toLocaleString('ko-KR') + 'P</span></div>' + b('sub', 'closet', 'closet', '옷장', 'go') + '</div>' +
      tile('ach', '업적', '3 / 6') + tile('friends', '친구', '2명') + tile('goods', '굿즈 보관함', '3개') + tile('bingo', '원정 구장 도장깨기', lines() + '빙고') + '</div>';
  }
  function closet() {
    return '<div class="dress"><span class="p">' + st.points.toLocaleString('ko-KR') + 'P</span>' + b('back', '', 'closet', figure(st.animal, KITS[st.kit][1], 1), '', 'aria-label="등번호 보기"') + '</div>' +
      '<div class="list">유니폼</div><div class="shelf">' + KITS.map(function (k, i) { return choice('kit', i, st.kit, 'closet', shirt(k[1]) + k[0] + '<small>' + (st.kit === i ? '착용 중' : st.owned.indexOf(i) >= 0 ? '보유' : k[2] + 'P') + '</small>'); }).join('') + '</div>' +
      '<div class="list">캐릭터</div><div class="shelf">' + ANIMALS.map(function (a) { return choice('animal', a[0], st.animal, 'closet', figure(a[0], '', 0) + a[1] + '<small>' + (st.animal === a[0] ? '사용 중' : st.pets.indexOf(a[0]) >= 0 ? '보유' : '1,000P') + '</small>'); }).join('') + '</div>';
  }
  function achievements() {
    return '<div class="list">달성 <small>3 / 6</small></div><div class="shelf">' + ACHIEVED.map(function (a, i) { return '<div class="' + (i > 2 ? 'no' : '') + '"><em>' + a[0] + '</em>' + a[1] + '<small>' + (i > 2 ? '' : '50P') + '</small></div>'; }).join('') + '</div>';
  }
  function friends() {
    return '<div class="code"><div>내 친구코드<b>DDO2026</b></div>' + b('copy', '', 'friends', st.copied ? '복사됨' : '코드 복사') + '</div>' +
      [['eagle', '원정버스', 'jeju', '제주 원정 다녀왔어요'], ['bear', '골대뒤', '', '오늘도 목이 쉬었어요']].map(function (f) { return '<div class="post"><div><img src="home/' + f[0] + '.svg" alt="">' + f[1] + '</div>' + (f[2] ? '<img src="home/' + f[2] + '.webp" alt="">' : '') + '<p>' + f[3] + '</p></div>'; }).join('');
  }
  function goods() {
    return '<div class="list">내 굿즈 <small>3개</small></div><div class="shelf">' + [['#F26522', '홈 유니폼', 62], ['#E9ECF2', '원정 유니폼', 25], ['#000080', '트레이닝복', 40]].map(function (g) { return '<div>' + shirt(g[0]) + g[1] + '<small>착용 승률 ' + g[2] + '%</small></div>'; }).join('') + '</div>';
  }
  function bingo() {
    return '<div class="lined"><b>' + lines() + '</b>빙고</div><div class="board">' + GROUNDS.map(function (n, i) { return b('stamp', i, 'bingo', n + stamp(), 'cell', 'aria-pressed="' + (st.stamps.indexOf(i) >= 0) + '"'); }).join('') + '</div>';
  }
  const ACHIEVED = [['🎉', '첫 직관'], ['📚', '직관 10경기'], ['📖', '직관 30경기'], ['🔒', '직관 50경기'], ['🔒', '직관 100경기'], ['🔒', '전 구장 방문']];

  // ---------- What a press does ----------
  let ACT = {
    tab: function (v) { choose(v); },
    all: function (v) { st.all = v === '1'; st.day = st.all ? 19 : 0; },
    league: function (v) { st.league = +v; },
    day: function (v) { st.day = st.day === +v ? 0 : +v; },
    match: function (v) { st.over = 'match'; st.pick = +v; },
    write: function (v) { open(+v); },
    read: function (v) { st.over = 'detail'; st.pick = +v; st.more = false; },
    more: function () { st.more = true; },
    over: function (v) { st.over = v; },
    close: function () { st.over = ''; },
    mode: function (v) { st.mode = +v; },
    result: function (v) { st.result = v; },
    goal: function (v) { let i = +v[0]; st.form.s[i] = Math.max(0, Math.min(9, st.form.s[i] + (v[1] === '+' ? 1 : -1))); },
    star: function (v) { st.form.star = +v; },
    sky: function (v) { st.form.sky = v; },
    who: function (v) { st.form.who = v; },
    step: function (v) { st.form.step += +v; if (st.form.step < 0) st.over = ''; },
    save: function () {
      let f = st.form, g = JULY.filter(function (x) { return x[0] === f.d && (x[2] === ME || x[3] === ME); })[0];
      LOGS.push({ d: f.d, home: g[2], away: g[3], s: f.s, star: f.star, text: '처음 가 본 용인 원정!', sky: f.sky, who: f.who });
      LOGS.sort(function (a, c) { return c.d - a.d; });
      if (st.stamps.indexOf(8) < 0) st.stamps.push(8);
      st.over = 'slam';
      setTimeout(function () {
        if (st.over !== 'slam') return;
        st.over = ''; st.day = 0; st.mode = 0; st.result = '전체';
        if (st.tab === 'cal') st.row = 'done';
        render();
      }, 1100);
    },
    mine: function (v) { st.mine = v === '1'; },
    bar: function (v) { st.bar = +v; },
    half: function (v) { st.half = +v; },
    turn: function (v) { st.m = Math.max(6, Math.min(8, st.m + +v)); },
    cat: function (v) { st.cat = +v; },
    won: function (v) { st.won = +v; },
    pay: function () { SPENT.push([7, LOGS[0].d, st.cat, st.won]); st.over = ''; st.m = 7; },
    sub: function (v) { st.sub = v; },
    back: function () { st.back = !st.back; },
    kit: function (v) { if (buy(st.owned, +v, KITS[+v][2])) st.kit = +v; st.back = false; },
    animal: function (v) { if (buy(st.pets, v, 1000)) st.animal = v; st.back = false; },
    copy: function () { st.copied = true; },
    stamp: function (v) { let i = st.stamps.indexOf(+v); if (i < 0) st.stamps.push(+v); else st.stamps.splice(i, 1); }
  };
  function buy(list, item, price) {
    if (list.indexOf(item) >= 0) return true;
    if (st.points < price) return false;
    st.points -= price;
    list.push(item);
    return true;
  }

  // ---------- Drawing ----------
  let SCREENS = { cal: calendar, log: logs, ana: analysis, wal: wallet, my: mine };
  let OVERS = {
    match: matchSheet, filter: filterSheet, add: addSheet,
    versus: function () { return tableSheet('상대 전적', [['충북 청주 FC', 100], ['파주 프런티어', 67], ['충남아산 FC', 50], ['용인 FC', 50], ['제주 SK FC', 0]]); },
    grounds: function () { return tableSheet('경기장별 승률', [['화성종합', 69], ['탄천종합', 50], ['용인미르', 50], ['제주월드컵', 0]]); }
  };
  function overlay() {
    if (!st.over) return '';
    if (st.over === 'slam') return '<div class="slam">' + stamp() + '</div>';
    let same = shown === st.over ? ' still' : '';
    if (st.over === 'detail') return '<div class="full' + same + '">' + detail() + '</div>';
    if (st.over === 'form') return '<div class="full' + same + '" style="background:#F4F6FA">' + form() + '</div>';
    return '<div class="cover' + same + '"><div class="pop">' + OVERS[st.over]() + '</div></div>';
  }
  function render(reset) {
    let body = screen.querySelector('.sheetbody'), y = body && !reset ? body.scrollTop : 0;
    let on = document.activeElement, back = on && screen.contains(on) && on.dataset.a ? '[data-a="' + on.dataset.a + '"][data-v="' + on.dataset.v + '"]' : '';
    screen.innerHTML = SCREENS[st.tab]() + '<div class="tabs">' + TABS.map(function (t) { return b('tab', t[0], '', svg(ICONS[t[0]]) + t[1], t[0] === st.tab ? 'on' : ''); }).join('') + '</div>' + overlay() + '<div class="cam"></div>';
    shown = st.over;
    body = screen.querySelector('.sheetbody');
    if (body) body.scrollTop = y;
    let layer = screen.querySelector('.cover, .full') || screen;
    if (back && layer.querySelector(back)) layer.querySelector(back).focus({ preventScroll: true });
    let next = st.hint && layer.querySelector('[data-r="' + st.hint + '"]:not(.on)');
    if (next) (next.matches('.days button') ? next.querySelector('b') : next).classList.add('tapme');
    Array.prototype.forEach.call(points.children, function (p) { p.setAttribute('aria-pressed', p.dataset.p === st.row); });
  }
  // Brings the part a point is about into sight.
  function reach(key) {
    let body = screen.querySelector('.sheetbody'), at = screen.querySelector('[data-card="' + key + '"]') || (st.over ? null : body && body.querySelector('[data-r="' + key + '"]'));
    if (!body || !at || !body.contains(at)) return;
    let y = 0, el = at;
    while (el && el !== body) { y += el.offsetTop; el = el.offsetParent; }
    if (y < body.scrollTop || y + at.offsetHeight > body.scrollTop + body.clientHeight) body.scrollTop = Math.max(0, y - 14);
    if (at.dataset.card) at.classList.add('hit');
  }

  function choose(tab) {
    st.tab = tab; st.over = ''; st.sub = '';
    if (tab === 'cal') { st.all = false; st.day = 0; }
    let g = GUIDE[tab];
    st.row = st.hint = g.points[0][0];
    title.innerHTML = g.title;
    points.innerHTML = g.points.map(function (p) { return '<button type="button" data-p="' + p[0] + '"><b>' + p[1] + '</b>' + p[2] + '</button>'; }).join('');
    tabs.forEach(function (t) { let on = t.dataset.tab === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    render(true);
  }

  screen.addEventListener('click', function (e) {
    let el = e.target.closest('[data-a]');
    if (!el) { if (e.target.classList.contains('cover')) { st.over = ''; render(); } return; }
    let key = el.dataset.r, sub = st.sub;
    st.hint = '';
    if (key) st.row = key;
    ACT[el.dataset.a](el.dataset.v);
    render(st.sub !== sub);
  });
  screen.addEventListener('input', function (e) {
    st.form.ref = +e.target.value;
    e.target.previousElementSibling.querySelector('span').textContent = e.target.value;
  });
  points.addEventListener('click', function (e) {
    let el = e.target.closest('[data-p]');
    if (!el) return;
    st.over = ''; st.sub = '';
    st.row = st.hint = el.dataset.p;
    GUIDE[st.tab].points.filter(function (p) { return p[0] === st.row; })[0][3]();
    render(true);
    reach(st.row);
    // Under the phone on a small screen: go back up to it.
    if (window.innerWidth <= 900) window.scrollTo({ top: root.offsetTop, behavior: 'smooth' });
  });
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { choose(t.dataset.tab); if (window.scrollY > root.offsetTop + 2) window.scrollTo({ top: root.offsetTop, behavior: 'smooth' }); });
    t.addEventListener('keydown', function (e) {
      let to = tabs[(i + { ArrowRight: 1, ArrowLeft: -1 }[e.key] + tabs.length) % tabs.length];
      if (to) { to.focus(); choose(to.dataset.tab); }
    });
  });

  root.querySelector('footer').addEventListener('click', function (e) {
    if (!e.target.dataset.tab) return;
    choose(e.target.dataset.tab);
    window.scrollTo({ top: root.offsetTop, behavior: 'smooth' });
  });

  function size() {
    let small = window.innerWidth <= 900, h = window.innerHeight;
    play.style.setProperty('--z', small ? Math.min(1, (window.innerWidth - 40) / 382, Math.max(0.66, (h - 236) / 822)) : Math.min(0.98, (h - 112) / 822));
  }
  function seen() { top.classList.toggle('in', window.scrollY > root.offsetTop - window.innerHeight * 0.35); }
  window.addEventListener('resize', function () { size(); seen(); });
  window.addEventListener('scroll', seen, { passive: true });
  size();
  choose('cal');
  seen();
})();

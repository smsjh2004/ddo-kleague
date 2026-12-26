// The numbers behind the card. Nothing here touches the page, so the tests can run it.
export const YEAR = '2026';

// Name, short name, the two shirt colours and the division in 2026, as in constants/TeamData.js.
export const TEAMS = {
  gangwon_fc: ['강원 FC', '강원', '#FF6B00', '#227A43', 1],
  gwangju_fc: ['광주 FC', '광주', '#FFD700', '#D61A21', 1],
  gimcheon_sangmu_fc: ['김천 상무 FC', '김천', '#C8102E', '#132247', 1],
  daejeon_hana_citizen: ['대전 하나 시티즌', '대전', '#005A5B', '#7A1B3B', 1],
  bucheon_fc_1995: ['부천 FC 1995', '부천', '#DF0024', '#000000', 1],
  fc_seoul: ['FC 서울', '서울', '#000000', '#E30613', 1],
  fc_anyang: ['FC 안양', '안양', '#502D7E', '#D4AF37', 1],
  ulsan_hd_fc: ['울산 HD FC', '울산', '#002D62', '#FDB813', 1],
  incheon_united_fc: ['인천 유나이티드 FC', '인천', '#005EA6', '#000000', 1],
  jeonbuk_hyundai_motors: ['전북 현대 모터스', '전북', '#A3D900', '#0A1A3A', 1],
  jeju_sk_fc: ['제주 SK FC', '제주', '#FF6600', '#E30613', 1],
  pohang_steelers: ['포항 스틸러스', '포항', '#000000', '#E30613', 1],
  gyeongnam_fc: ['경남 FC', '경남', '#E30613', '#000000', 2],
  gimhae_city_fc: ['김해 FC 2008', '김해', '#D90000', '#C9A227', 2],
  gimpo_fc: ['김포 FC', '김포', '#004D40', '#C5A059', 2],
  daegu_fc: ['대구 FC', '대구', '#6BABDF', '#1D264F', 2],
  busan_ipark: ['부산아이파크', '부산', '#EC1C24', '#54585A', 2],
  seoul_eland_fc: ['서울 이랜드 FC', '서울E', '#0D1C3A', '#C5A059', 2],
  seongnam_fc: ['성남 FC', '성남', '#000000', '#FFFFFF', 2],
  suwon_samsung_bluewings: ['수원삼성블루윙즈', '수원', '#0047A0', '#FFFFFF', 2],
  suwon_fc: ['수원 FC', '수원FC', '#0F2A54', '#E30613', 2],
  ansan_greeners_fc: ['안산 그리너스 FC', '안산', '#009640', '#FFD400', 2],
  yongin_citizen_fc: ['용인 FC', '용인', '#A6093D', '#5BC2E7', 2],
  jeonnam_dragons: ['전남 드래곤즈', '전남', '#FFD400', '#231F20', 2],
  cheonan_city_fc: ['천안 시티 FC', '천안', '#69B3E7', '#1A2B4C', 2],
  chungnam_asan_fc: ['충남아산 FC', '아산', '#FFD400', '#061C3F', 2],
  chungbuk_cheongju_fc: ['충북 청주 FC', '청주', '#0F1D36', '#00A896', 2],
  paju_citizen_fc: ['파주 프런티어 FC', '파주', '#243C96', '#EE92B8', 2],
  hwaseong_fc: ['화성 FC', '화성', '#F26522', '#000080', 2],
};

const SHORT = Object.fromEntries(Object.values(TEAMS).map(([name, short]) => [name, short]));
export const shortOf = (name) => SHORT[name] ?? name;

// Every finished match of one team in the year, oldest first.
export function seasonOf(games, team) {
  return games
    .filter((g) => g.date.startsWith(YEAR) && g.homeScore !== null && g.awayScore !== null && (g.home === team || g.away === team))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .map((g) => {
      const home = g.home === team;
      const [us, them] = home ? [g.homeScore, g.awayScore] : [g.awayScore, g.homeScore];
      return { ...g, atHome: home, rival: home ? g.away : g.home, us, them, result: us > them ? '승' : us < them ? '패' : '무' };
    });
}

// The app counts a win rate the same way: wins out of all matches, draws included.
const rate = (list) => (list.length ? Math.round((list.filter((g) => g.result === '승').length / list.length) * 100) : null);

export function countUp(season, picked) {
  const went = season.filter((g) => picked.has(g.id));
  const count = (result) => went.filter((g) => g.result === result).length;
  return {
    games: went.length,
    wins: count('승'),
    draws: count('무'),
    losses: count('패'),
    rate: rate(went),
    without: rate(season.filter((g) => !picked.has(g.id))),
    grounds: new Set(went.map((g) => g.stadium)).size,
    goals: went.reduce((sum, g) => sum + g.us, 0),
  };
}

// The big line on the card. A handful of matches proves nothing, so it only counts them.
export function verdict({ games, rate: mine, without }) {
  if (without === null) return ['전 경기를', '직관했다'];
  if (games < 3) return ['2026년에', `${games}번 갔다`];
  if (mine - without >= 5) return ['내가 가면', '이긴다'];
  if (without - mine >= 5) return ['내가 가면', '못 이긴다'];
  return ['내가 가도', '똑같다'];
}

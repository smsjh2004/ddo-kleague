// Clubs of each division, by season. Add the next season here once promotion
// and relegation are settled; every screen follows from this table.
export const SEASON_TEAMS = {
  2025: {
    K1: [
      '강원 FC',
      '광주 FC',
      '김천 상무 FC',
      '대전 하나 시티즌',
      'FC 서울',
      'FC 안양',
      '울산 HD FC',
      '전북 현대 모터스',
      '제주 SK FC',
      '포항 스틸러스',
      '대구 FC',
      '수원 FC',
    ],
    K2: [
      '수원삼성블루윙즈',
      '부산아이파크',
      '서울 이랜드 FC',
      '화성 FC',
      '김포 FC',
      '충남아산 FC',
      '천안 시티 FC',
      '성남 FC',
      '경남 FC',
      '안산 그리너스 FC',
      '전남 드래곤즈',
      '충북 청주 FC',
      '부천 FC 1995',
      '인천 유나이티드 FC',
    ],
  },
  2026: {
    K1: [
      '강원 FC',
      '광주 FC',
      '김천 상무 FC',
      '대전 하나 시티즌',
      '부천 FC 1995',
      'FC 서울',
      'FC 안양',
      '울산 HD FC',
      '인천 유나이티드 FC',
      '전북 현대 모터스',
      '제주 SK FC',
      '포항 스틸러스',
    ],
    K2: [
      '수원삼성블루윙즈',
      '부산아이파크',
      '서울 이랜드 FC',
      '대구 FC',
      '화성 FC',
      '김포 FC',
      '수원 FC',
      '충남아산 FC',
      '천안 시티 FC',
      '성남 FC',
      '경남 FC',
      '파주 프런티어 FC',
      '용인 FC',
      '안산 그리너스 FC',
      '전남 드래곤즈',
      '김해 FC 2008',
      '충북 청주 FC',
    ],
  },
  2027: {
    K1: [
      '강원 FC',
      '광주 FC',
      '대전 하나 시티즌',
      '부천 FC 1995',
      'FC 서울',
      'FC 안양',
      '울산 HD FC',
      '인천 유나이티드 FC',
      '전북 현대 모터스',
      '제주 SK FC',
      '포항 스틸러스',
      '수원삼성블루윙즈',
      '수원 FC',
      '대구 FC',
    ],
    // Sangmu left Gimcheon and is run by the league from 2027. Its new name was
    // not announced as of 2026-12-23, so the old one stays: diaries and the
    // fan's own team are stored by name.
    K2: [
      '부산아이파크',
      '서울 이랜드 FC',
      '화성 FC',
      '김포 FC',
      '충남아산 FC',
      '천안 시티 FC',
      '성남 FC',
      '경남 FC',
      '파주 프런티어 FC',
      '용인 FC',
      '안산 그리너스 FC',
      '전남 드래곤즈',
      '김해 FC 2008',
      '충북 청주 FC',
      '김천 상무 FC',
    ],
  },
};

export const SEASONS = Object.keys(SEASON_TEAMS).map(Number).sort((a, b) => b - a); // newest first
export const LATEST_SEASON = SEASONS[0];

// The clubs a fan picks from today (sign-up, profile, bingo).
export const LEAGUE_TEAMS = SEASON_TEAMS[LATEST_SEASON];

// K League runs within one calendar year, so a game's year is its season.
export function seasonOf(date) {
  const year = Number(String(date || '').slice(0, 4));
  return year >= 1983 ? year : null;
}

// Clubs for a season; one outside the table uses the closest season in it.
export function teamsOf(season) {
  const oldest = SEASONS[SEASONS.length - 1];
  return SEASON_TEAMS[Math.min(LATEST_SEASON, Math.max(oldest, season || LATEST_SEASON))];
}

export function leagueOf(team, date) {
  const { K1, K2 } = teamsOf(seasonOf(date));
  return K1.includes(team) ? 'K1' : K2.includes(team) ? 'K2' : null;
}

// The AFC Champions League's two tiers, ACLE and ACL2, as the schedule names them.
export const isAfcGame = (league) => /^ACL/.test(league || '');

// K3 and K4 clubs, by season (대한축구협회, 2026-01-27). 전북 현대 N팀 also plays in
// K3, but a reserve side cannot enter the cup. Names as the schedule writes them.
const LOWER_TEAMS = {
  2025: {
    K3: [
      '경주 한국수력원자력', '김해 FC 2008', '대전 코레일 FC', 'FC 목포', '부산교통공사 축구단', '시흥시민축구단', '양평 FC',
      '여주 FC', '울산시민축구단', '창원 FC', '춘천시민축구단', '파주 프런티어 FC', '포천시민축구단', 'FC 강릉',
    ],
    K4: [
      '거제시민축구단', '기장군민축구단', '남양주시민축구단', '당진시민축구단', '서울 중랑 축구단', '세종 SA FC', '연천 FC',
      '진주시민축구단', '평창 유나이티드 FC', '평택 시티즌 FC',
    ],
  },
  2026: {
    K3: [
      '경주 한국수력원자력', '당진시민축구단', '대전 코레일 FC', 'FC 목포', '부산교통공사 축구단', '시흥시민축구단', '양평 FC',
      '여주 FC', '울산시민축구단', '창원 FC', '춘천시민축구단', '포천시민축구단', 'FC 강릉',
    ],
    K4: [
      '거제시민축구단', '금산 인삼 FC', '기장군민축구단', '남양주시민축구단', '서산 파이오니아 FC', '서울 중랑 축구단', '세종 SA FC',
      '제천시민축구단', '진주시민축구단', '진천 HR FC', '평창 유나이티드 FC', '평택 시티즌 FC', '함안군민축구단',
    ],
  },
};
const LEAGUE_LABELS = { K1: 'K리그1', K2: 'K리그2', K3: 'K3리그', K4: 'K4리그', etc: '그 외' };

function divisionOf(team, date) {
  const lower = LOWER_TEAMS[seasonOf(date)] || LOWER_TEAMS[2026];
  return leagueOf(team, date) || Object.keys(lower).find((k) => lower[k].includes(team)) || 'etc';
}

// Every club in these games under its league, K1 first; empty leagues are left out.
// Clubs from abroad belong to none of them.
export function teamsByLeague(matches) {
  const found = new Map();
  matches.forEach((m) => [m.home.trim(), m.away.trim()].forEach((team) => {
    if (team === '미정' || found.has(team) || (isAfcGame(m.league) && !leagueOf(team, m.date))) return;
    found.set(team, divisionOf(team, m.date));
  }));
  return Object.entries(LEAGUE_LABELS).map(([key, label]) => ({
    key,
    label,
    teams: [...found.keys()].filter((team) => found.get(team) === key)
      .sort((a, b) => regionName(a).localeCompare(regionName(b), 'ko')),
  })).filter((g) => g.teams.length > 0);
}

// Seasons that have at least one dated entry, newest first.
export function seasonsIn(entries) {
  return [...new Set((entries || []).map((e) => seasonOf(e.date)).filter(Boolean))].sort((a, b) => b - a);
}

// Home ground on a given date, or '' when the club has none (Sangmu from 2027).
export function homeStadium(team, date) {
  if (team === '김천 상무 FC' && (seasonOf(date) || LATEST_SEASON) >= 2027) return '';
  return TEAM_STADIUMS[team] || '';
}

export const TEAM_STADIUMS = {
  "강원 FC": "강릉하이원아레나",
  "광주 FC": "광주월드컵경기장",
  "김천 상무 FC": "김천종합운동장",
  "대전 하나 시티즌": "대전월드컵경기장",
  "부천 FC 1995": "부천종합운동장",
  "FC 서울": "서울월드컵경기장",
  "FC 안양": "안양종합운동장",
  "울산 HD FC": "울산문수축구경기장",
  "인천 유나이티드 FC": "인천축구전용경기장",
  "전북 현대 모터스": "전주월드컵경기장",
  "제주 SK FC": "제주월드컵경기장",
  "포항 스틸러스": "포항스틸야드",
  "수원삼성블루윙즈": "수원월드컵경기장",
  "부산아이파크": "부산구덕운동장",
  "서울 이랜드 FC": "목동종합운동장",
  "대구 FC": "대구iM뱅크파크",
  "화성 FC": "화성종합경기타운",
  "김포 FC": "김포솔터축구장",
  "수원 FC": "수원종합운동장",
  "충남아산 FC": "이순신종합운동장",
  "천안 시티 FC": "천안종합운동장",
  "성남 FC": "탄천종합운동장",
  "경남 FC": "창원축구센터",
  "파주 프런티어 FC": "파주스타디움",
  "용인 FC": "용인미르스타디움",
  "안산 그리너스 FC": "안산와~스타디움",
  "전남 드래곤즈": "광양전용구장",
  "김해 FC 2008": "김해종합운동장",
  "충북 청주 FC": "청주종합운동장"
};

export const TEAM_COLORS = {
  "suwon_samsung_bluewings": {
    "name": "수원삼성블루윙즈",
    "colors": ["#0047A0", "#FFFFFF", "#E31B23"]
  },
  "busan_ipark": {
    "name": "부산아이파크",
    "colors": ["#EC1C24", "#54585A"]
  },
  "seoul_eland_fc": {
    "name": "서울 이랜드 FC",
    "colors": ["#0D1C3A", "#C5A059"]
  },
  "daegu_fc": {
    "name": "대구 FC",
    "colors": ["#6BABDF", "#1D264F"]
  },
  "hwaseong_fc": {
    "name": "화성 FC",
    "colors": ["#F26522", "#000080"]
  },
  "gimpo_fc": {
    "name": "김포 FC",
    "colors": ["#004D40", "#C5A059"]
  },
  "suwon_fc": {
    "name": "수원 FC",
    "colors": ["#0F2A54", "#E30613"]
  },
  "chungnam_asan_fc": {
    "name": "충남아산 FC",
    "colors": ["#FFD400", "#061C3F"]
  },
  "cheonan_city_fc": {
    "name": "천안 시티 FC",
    "colors": ["#69B3E7", "#1A2B4C"]
  },
  "seongnam_fc": {
    "name": "성남 FC",
    "colors": ["#000000", "#FFFFFF"]
  },
  "gyeongnam_fc": {
    "name": "경남 FC",
    "colors": ["#E30613", "#000000"]
  },
  "paju_citizen_fc": {
    "name": "파주 프런티어 FC",
    "colors": ["#243C96", "#EE92B8"]
  },
  "yongin_citizen_fc": {
    "name": "용인 FC",
    "colors": ["#A6093D", "#5BC2E7"]
  },
  "chungbuk_cheongju_fc": {
    "name": "충북 청주 FC",
    "colors": ["#0F1D36", "#00A896"]
  },
  "ansan_greeners_fc": {
    "name": "안산 그리너스 FC",
    "colors": ["#009640", "#FFD400"]
  },
  "jeonnam_dragons": {
    "name": "전남 드래곤즈",
    "colors": ["#FFD400", "#231F20"]
  },
  "gimhae_city_fc": {
    "name": "김해 FC 2008",
    "colors": ["#D90000", "#C9A227"]
  },
  "gangwon_fc": {
    "name": "강원 FC",
    "colors": ["#FF6B00", "#227A43"]
  },
  "gwangju_fc": {
    "name": "광주 FC",
    "colors": ["#FFD700", "#D61A21"]
  },
  "gimcheon_sangmu_fc": {
    "name": "김천 상무 FC",
    "colors": ["#C8102E", "#132247"]
  },
  "daejeon_hana_citizen": {
    "name": "대전 하나 시티즌",
    "colors": ["#005A5B", "#7A1B3B"]
  },
  "bucheon_fc_1995": {
    "name": "부천 FC 1995",
    "colors": ["#DF0024", "#000000"]
  },
  "fc_seoul": {
    "name": "FC 서울",
    "colors": ["#000000", "#E30613"]
  },
  "fc_anyang": {
    "name": "FC 안양",
    "colors": ["#502D7E", "#D4AF37"]
  },
  "ulsan_hd_fc": {
    "name": "울산 HD FC",
    "colors": ["#002D62", "#FDB813"]
  },
  "incheon_united_fc": {
    "name": "인천 유나이티드 FC",
    "colors": ["#005EA6", "#000000"]
  },
  "jeonbuk_hyundai_motors": {
    "name": "전북 현대 모터스",
    "colors": ["#A3D900", "#0A1A3A"]
  },
  "jeju_sk_fc": {
    "name": "제주 SK FC",
    "colors": ["#FF6600", "#E30613"]
  },
  "pohang_steelers": {
    "name": "포항 스틸러스",
    "colors": ["#000000", "#E30613"]
  }
};

// One name per ground. Schedules and older diaries space the names differently
// ("광양 전용 구장"), which would count one ground as two.
const squash = (name) => (name || '').replace(/\s+/g, '').toLowerCase();
const STADIUM_NAMES = new Map(Object.values(TEAM_STADIUMS).map((name) => [squash(name), name]));
STADIUM_NAMES.set('대구im뱅크park', TEAM_STADIUMS['대구 FC']);
STADIUM_NAMES.set('청주종합경기장', TEAM_STADIUMS['충북 청주 FC']);

// Stand-ins for "no ground": the schedule writes 미정, and older versions saved
// a diary without a ground as K리그 경기장. Neither is a place anyone visited.
const NO_STADIUM = new Set(['미정', 'k리그경기장']);

export function stadiumName(name) {
  const key = squash(name);
  if (NO_STADIUM.has(key)) return '';
  return STADIUM_NAMES.get(key) || (name || '').trim();
}

// Clubs by region, for tight rows. Where two clubs share a city, the second
// one keeps the mark fans use for it.
const REGION_NAMES = {
  '강원 FC': '강원', '광주 FC': '광주', '김천 상무 FC': '김천', '대전 하나 시티즌': '대전',
  '부천 FC 1995': '부천', 'FC 서울': '서울', 'FC 안양': '안양', '울산 HD FC': '울산',
  '인천 유나이티드 FC': '인천', '전북 현대 모터스': '전북', '제주 SK FC': '제주', '포항 스틸러스': '포항',
  '수원삼성블루윙즈': '수원', '수원 FC': '수원FC', '대구 FC': '대구', '부산아이파크': '부산',
  '서울 이랜드 FC': '서울E', '화성 FC': '화성', '김포 FC': '김포', '충남아산 FC': '아산',
  '천안 시티 FC': '천안', '성남 FC': '성남', '경남 FC': '경남', '파주 프런티어 FC': '파주',
  '용인 FC': '용인', '안산 그리너스 FC': '안산', '전남 드래곤즈': '전남', '김해 FC 2008': '김해',
  '충북 청주 FC': '청주',
  // 코리아컵 clubs that share a city with one above.
  '울산시민축구단': '울산시민', '부산교통공사 축구단': '부산교통', '대전 코레일 FC': '코레일', '서울 중랑 축구단': '중랑',
  '청주 쇼킹 FC': '청주쇼킹', '광주 효창 FC': '광주효창', '대구 청솔 FC': '대구청솔', '서울 건융 FC': '서울건융', '김해 재믹스 FC': '재믹스',
};

export function regionName(team) {
  const name = (team || '').trim();
  if (REGION_NAMES[name]) return REGION_NAMES[name];
  const [first] = name.replace(/^FC\s+/, '').split(/\s+/);
  return first.replace(/(시민|군민)?축구단$/, '').slice(0, 4) || name.slice(0, 4);
}

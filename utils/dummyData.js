import schedule from '../docs/schedule.json';
import { getTodayString } from './date';

// Development-only sample data: diary logs and expenses for one team, built
// from the bundled schedule so dates, opponents and stadiums are real.
// Deterministic (seeded) so screenshots stay the same between runs.

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const WEATHER = ['☀️맑음', '☀️맑음', '☁️흐림', '🌧️비'];
const COMPANIONS = ['혼관', '친구', '연인', '가족', '친구'];
const REVIEWS = [
  '후반 막판 결승골, 소리 질렀다',
  '원정석 분위기 최고',
  '비 맞으면서도 끝까지 응원',
  '수비가 아쉬웠던 경기',
  '오랜만에 시원한 승리',
  '',
];

export function buildDummyData(team = '화성 FC', count = 14) {
  const rand = seeded(20261130);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const between = (min, max, step = 1000) => Math.round((min + rand() * (max - min)) / step) * step;

  const today = getTodayString();
  const past = schedule.games
    .filter((m) => m.date < today && (m.home.trim() === team || m.away.trim() === team))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  // Spread the picks across the season, always including the first and the
  // most recent match so the current month has data.
  const n = Math.min(count, past.length);
  const matches = n <= 1 ? past.slice(-n) : [...new Set(Array.from({ length: n }, (_, i) => Math.round((i * (past.length - 1)) / (n - 1))))].map((idx) => past[idx]);

  const logs = [];
  const expenses = [];
  matches.forEach((m, i) => {
    const isHome = m.home.trim() === team;
    const mine = Math.floor(rand() * 4);
    const theirs = Math.floor(rand() * 3);
    const id = `dummy-log-${m.id}`;
    logs.push({
      id,
      homeTeam: m.home,
      awayTeam: m.away,
      homeScore: String(isHome ? mine : theirs),
      awayScore: String(isHome ? theirs : mine),
      date: m.date,
      stadium: m.stadium,
      rating: 2 + Math.floor(rand() * 4),
      photos: [],
      photo: null,
      review: pick(REVIEWS),
      companion: pick(COMPANIONS),
      companionFriendIds: [],
      weather: pick(WEATHER),
      refereeScore: between(30, 95, 5),
    });

    const title = `${m.home} vs ${m.away}`;
    const add = (category, amount, memo = '') => expenses.push({
      id: `dummy-exp-${m.id}-${category}`,
      matchId: id,
      matchTitle: title,
      date: m.date,
      category,
      amount,
      memo,
      goodsId: null,
    });
    add('ticket', isHome ? between(12000, 18000) : between(15000, 25000), isHome ? '홈 응원석' : '원정석');
    add('food', between(8000, 22000), pick(['치킨', '핫도그', '맥주', '']));
    add('transport', isHome ? between(3000, 8000) : between(18000, 45000), isHome ? '' : pick(['KTX', '고속버스', '자차']));
    if (i % 4 === 1) add('goods', between(35000, 89000, 1000), pick(['유니폼', '머플러', '응원봉']));
  });

  return { logs: logs.reverse(), expenses: expenses.reverse() };
}

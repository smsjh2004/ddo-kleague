// Adds one season's K League 1/2 fixtures to docs/schedule.json, with the
// play-offs and the super cup, or refreshes them (moved dates, postponed games,
// final scores). Other seasons, 코리아컵 and AFC games stay as they are: the site
// does not have those two, so they are entered by hand. Run it again late in the
// season: K League 1's last five rounds and the play-offs come out only then.
//
//   node scripts/update-schedule.js 2027
//
// GitHub runs it with --auto (.github/workflows/schedule.yml): this year, and next
// year from December. Between the daily runs it only asks the site when a game
// should be over and has no score. Apps fetch the file from ddojik.com.
//
// Diaries point at games by date and teams, but dismissed reminders use the id,
// so a game keeps its id across runs and new games always get unused ones.
const fs = require('fs');
const path = require('path');

const SCHEDULE_PATH = path.join(__dirname, '../docs/schedule.json');
const SCHEDULE_URL = 'https://www.kleague.com/getScheduleList.do';

// kleague.com club codes. The site may give Sangmu (K35) a new code in 2027;
// an unknown code stops the run instead of dropping games.
const TEAM_ID_MAP = {
  K01: '울산 HD FC', K02: '수원삼성블루윙즈', K03: '포항 스틸러스', K04: '제주 SK FC',
  K05: '전북 현대 모터스', K06: '부산아이파크', K07: '전남 드래곤즈', K08: '성남 FC',
  K09: 'FC 서울', K10: '대전 하나 시티즌', K17: '대구 FC', K18: '인천 유나이티드 FC',
  K20: '경남 FC', K21: '강원 FC', K22: '광주 FC', K26: '부천 FC 1995',
  K27: 'FC 안양', K29: '수원 FC', K31: '서울 이랜드 FC', K32: '안산 그리너스 FC',
  K34: '충남아산 FC', K35: '김천 상무 FC', K36: '김포 FC', K37: '충북 청주 FC',
  K38: '천안 시티 FC', K39: '화성 FC', K40: '파주 프런티어 FC', K41: '김해 FC 2008',
  K42: '용인 FC',
};

// Grounds a club borrowed. Every other game is at the home ground.
const OTHER_GROUNDS = {
  'Sangju Civic': '상주시민운동장', 'Suncheon Palma': '순천팔마종합운동장', 'Chuncheon Songam': '춘천송암스포츠타운',
};

// What competitionOf can return: only these games are replaced by a run.
const SITE_LEAGUES = new Set(['K1', 'K2', '승강PO', '슈퍼컵']);

// The site files these two under a division number.
function competitionOf(row) {
  if (row.leagueId === 7) return '슈퍼컵';
  return (row.meetName || '').includes('승강') ? '승강PO' : `K${row.leagueId}`;
}

async function fetchMonth(year, month, leagueId) {
  const response = await fetch(SCHEDULE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8', accept: 'application/json' },
    body: JSON.stringify({ year: String(year), month: String(month).padStart(2, '0'), leagueId }),
  });
  if (!response.ok) throw new Error(`${year}-${month} K${leagueId}: HTTP ${response.status}`);
  return (await response.json()).data?.scheduleList || [];
}

// Pure merge, so it can be tested without the network.
function mergeSeason(schedule, rows, year, stadiumOf) {
  const inSeason = (m) => m.date.startsWith(`${year}-`) && SITE_LEAGUES.has(m.league);
  // The same pairing is played at the same ground more than once a season, so
  // games are matched in date order within a pairing.
  const pairing = (m) => `${m.league}|${m.home}|${m.away}`;
  const oldIds = new Map();
  schedule.filter(inSeason).sort((a, b) => a.date.localeCompare(b.date)).forEach((m) => {
    oldIds.set(pairing(m), [...(oldIds.get(pairing(m)) || []), m.id]);
  });
  let nextId = Math.max(0, ...schedule.map((m) => m.id)) + 1;

  const fresh = rows.map((r) => {
    const home = TEAM_ID_MAP[r.homeTeam];
    const away = TEAM_ID_MAP[r.awayTeam];
    if (!home || !away) throw new Error(`Unknown club code: ${r.homeTeam} / ${r.awayTeam} (${r.gameDate})`);
    const played = r.endYn === 'Y' && Number.isInteger(r.homeGoal) && Number.isInteger(r.awayGoal);
    const score = { homeScore: played ? r.homeGoal : null, awayScore: played ? r.awayGoal : null };
    return { date: r.gameDate.replace(/\./g, '-'), time: r.gameTime || '', league: competitionOf(r), home, away, ground: OTHER_GROUNDS[r.fieldName], score };
  }).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time) || a.home.localeCompare(b.home, 'ko'));

  const season = fresh.map(({ ground, score, ...m }) => {
    const ids = oldIds.get(pairing(m));
    const id = ids?.length ? ids.shift() : nextId++;
    return { id, ...m, stadium: ground || stadiumOf(m.home, m.date) || '미정', ...score };
  });
  return [...schedule.filter((m) => !inSeason(m)), ...season];
}

// The site can answer with half a season. Publishing that would take games away
// from every phone, so a run that loses games or scores stops instead.
function checkSeason(before, after, year) {
  const season = (list) => list.filter((m) => m.date.startsWith(`${year}-`) && SITE_LEAGUES.has(m.league));
  const [old, now] = [season(before), season(after)];
  if (now.length < old.length) throw new Error(`${year}: ${old.length} games became ${now.length}. Nothing was saved.`);
  const scored = new Set(now.filter((m) => m.homeScore !== null).map((m) => m.id));
  const lost = old.find((m) => m.homeScore !== null && !scored.has(m.id));
  if (lost) throw new Error(`${lost.date} ${lost.home} - ${lost.away} lost its score. Nothing was saved.`);
}

const DAY_MS = 24 * 60 * 60 * 1000;
const GAME_MS = 105 * 60 * 1000;
// Whether a game of the last week should be over but has no score yet.
function scoreIsDue(schedule, now) {
  return schedule.some((m) => {
    if (!SITE_LEAGUES.has(m.league) || m.homeScore !== null) return false;
    const over = Date.parse(`${m.date}T${m.time || '14:00'}:00+09:00`) + GAME_MS;
    return over <= now && now - over < 7 * DAY_MS;
  });
}

// This year in Korea, and the next one once its fixtures may be out.
function seasonsToCheck(now) {
  const korea = new Date(now + 9 * 60 * 60 * 1000);
  const year = korea.getUTCFullYear();
  return korea.getUTCMonth() === 11 ? [year, year + 1] : [year];
}

async function fetchSeason(year) {
  const rows = [];
  for (let month = 2; month <= 12; month += 1) {
    // One month at a time, both divisions together: quick without flooding the site.
    const both = await Promise.all([1, 2].map((leagueId) => fetchMonth(year, month, leagueId)));
    rows.push(...both.flat());
  }
  return rows;
}

async function main() {
  const auto = process.argv[2] === '--auto';
  const now = Date.now();
  const years = auto ? seasonsToCheck(now) : [Number(process.argv[2])];
  if (!years.every((year) => Number.isInteger(year) && year >= 2025)) throw new Error('Usage: node scripts/update-schedule.js <year> | --auto');
  const { homeStadium } = await import('../constants/TeamData.js');
  const { isScheduleFile } = await import('../utils/scheduleFile.js');
  const { games } = JSON.parse(fs.readFileSync(SCHEDULE_PATH, 'utf8'));
  if (auto && process.env.DAILY !== 'true' && !scoreIsDue(games, now)) {
    console.log('No game is waiting for a score.');
    return;
  }

  let next = games;
  for (const year of years) {
    const merged = mergeSeason(next, await fetchSeason(year), year, homeStadium);
    checkSeason(next, merged, year);
    next = merged;
  }
  // Always in date order, so only a real change makes a new file.
  next = [...next].sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time) || x.id - y.id);
  if (JSON.stringify(next) === JSON.stringify(games)) {
    console.log(`${years.join(', ')}: nothing changed.`);
    return;
  }
  const file = { updatedAt: new Date(now).toISOString(), games: next };
  if (!isScheduleFile(file)) throw new Error('A game came out malformed. Nothing was saved.');
  fs.writeFileSync(SCHEDULE_PATH, `${JSON.stringify(file, null, 2)}\n`, 'utf8');
  console.log(`${years.join(', ')}: total ${games.length} -> ${next.length}.`);
}

module.exports = { mergeSeason, checkSeason, scoreIsDue, seasonsToCheck };
if (require.main === module) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}

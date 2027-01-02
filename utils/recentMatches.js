import { stadiumName } from '../constants/TeamData.js';

// Links the schedule to the diary. A diary log stores no schedule id, so a
// log belongs to a match when the date and both teams agree (either order,
// as older logs may have home and away swapped).

const hasScore = (m) => m.homeScore !== null && m.homeScore !== undefined
  && m.awayScore !== null && m.awayScore !== undefined;

export function sameMatch(log, match) {
  if (!log || !match || log.date !== match.date) return false;
  return (log.homeTeam === match.home && log.awayTeam === match.away)
    || (log.homeTeam === match.away && log.awayTeam === match.home);
}

export function findLogForMatch(logs, match) {
  return (logs || []).find((l) => sameMatch(l, match)) || null;
}

// A match is over once its date has passed, or today when a final score is in.
export function isMatchOver(match, today) {
  return match.date < today || (match.date === today && hasScore(match));
}

function daysBefore(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - n));
  return t.toISOString().slice(0, 10);
}

// The fan's own team's finished matches from the last `days` days that have
// no diary yet, newest first.
export function recentUnloggedMatches(schedule, logs, myTeam, today, { days = 21, limit = 3 } = {}) {
  const team = (myTeam || '').trim();
  if (!team || !Array.isArray(schedule)) return [];
  const from = daysBefore(today, days);
  return schedule
    .filter((m) => (m.home === team || m.away === team)
      && m.date >= from
      && isMatchOver(m, today)
      && !findLogForMatch(logs, m))
    .sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')))
    .slice(0, limit);
}

// Every match on one day, in kickoff order.
export function matchesOn(schedule, day) {
  if (!Array.isArray(schedule)) return [];
  return schedule
    .filter((m) => m.date === day)
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
}

// Diary games that are not on the schedule (typed in by hand, or from a season
// without one), shaped like schedule rows. `logId` marks them.
export function offScheduleMatches(schedule, logs) {
  const byDate = new Map();
  (schedule || []).forEach((m) => {
    if (!byDate.has(m.date)) byDate.set(m.date, []);
    byDate.get(m.date).push(m);
  });
  const score = (value) => (value === '' || value === undefined ? null : value);
  return (logs || [])
    .filter((log) => log.date && log.homeTeam && !(byDate.get(log.date) || []).some((m) => sameMatch(log, m)))
    .map((log) => ({
      id: `log-${log.id}`,
      logId: log.id,
      date: log.date,
      time: '',
      league: '',
      home: log.homeTeam,
      away: log.awayTeam || '',
      stadium: stadiumName(log.stadium),
      homeScore: score(log.homeScore),
      awayScore: score(log.awayScore),
    }));
}

// What the write form needs from a schedule row.
export function toAutofill(match) {
  return {
    date: match.date,
    stadium: stadiumName(match.stadium),
    homeTeam: match.home,
    awayTeam: match.away,
    homeScore: hasScore(match) ? match.homeScore : null,
    awayScore: hasScore(match) ? match.awayScore : null,
    league: match.league,
  };
}

// The team's finished games with a score, oldest first: what a fan can write
// down in one go.
export function finishedGames(schedule, team, today) {
  const mine = (team || '').trim();
  if (!mine) return [];
  return (schedule || [])
    .filter((m) => (m.home.trim() === mine || m.away.trim() === mine) && hasScore(m) && isMatchOver(m, today))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// A diary that only says the fan was there. What they did not tell stays empty,
// so it never counts as going alone or as a sunny day.
export function attendedLog(match, id) {
  const { league, ...game } = toAutofill(match);
  return {
    ...game,
    id,
    rating: null,
    photos: [],
    photo: null,
    review: '',
    companion: '',
    companionFriendIds: [],
    weather: '',
    refereeScore: null,
    refereeName: '',
  };
}

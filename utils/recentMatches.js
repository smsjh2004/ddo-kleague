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

// Home team of each diary day whose game is not on the schedule, by date, so the
// calendar can still mark it. The first such log of a day wins.
export function offScheduleHomeTeams(schedule, logs) {
  const marks = new Map();
  (logs || []).forEach((log) => {
    if (!log.homeTeam || marks.has(log.date)) return;
    if (!(schedule || []).some((m) => sameMatch(log, m))) marks.set(log.date, log.homeTeam);
  });
  return marks;
}

// What the write form needs from a schedule row.
export function toAutofill(match) {
  return {
    date: match.date,
    stadium: match.stadium || '',
    homeTeam: match.home,
    awayTeam: match.away,
    homeScore: hasScore(match) ? match.homeScore : null,
    awayScore: hasScore(match) ? match.awayScore : null,
    league: match.league,
  };
}

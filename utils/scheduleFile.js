// The schedule file, docs/schedule.json: { updatedAt, games }. It ships inside
// the app and is also a page of ddojik.com, so installed apps can fetch a newer
// one. Used by the app and by scripts/update-schedule.js.
const isScore = (v) => v === null || Number.isInteger(v);

const isGame = (m) => !!m && Number.isInteger(m.id)
  && /^\d{4}-\d{2}-\d{2}$/.test(m.date) && /^(\d{2}:\d{2})?$/.test(m.time)
  && ['league', 'home', 'away', 'stadium'].every((key) => typeof m[key] === 'string' && m[key])
  && isScore(m.homeScore) && isScore(m.awayScore);

export const isScheduleFile = (file) => !!file
  && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(file.updatedAt)
  && Array.isArray(file.games) && file.games.length > 0 && file.games.every(isGame);

// Keeps the same object when the other one is not newer, so nothing redraws.
export const newerFile = (current, other) => (isScheduleFile(other) && other.updatedAt > current.updatedAt ? other : current);

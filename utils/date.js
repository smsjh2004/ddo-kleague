// "YYYY-MM-DD" for the real current date, in local time (not UTC, so it
// doesn't shift a day depending on the user's timezone).
export function getTodayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Month-grid cell math shared by every calendar/date-picker UI: which weekday
// the 1st falls on, how many days are in this month and the previous one
// (for the leading trailing-cell row), and the "YYYY-MM" prefix used to build
// each cell's full date string.
export function buildMonthGrid(year, month) {
  const firstDayIndex = new Date(year, month, 1).getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const prevLastDate = new Date(year, month, 0).getDate();
  const monthStr = `${year}-${(month + 1).toString().padStart(2, '0')}`;
  return { firstDayIndex, lastDate, prevLastDate, monthStr };
}

// Start and end of a "YYYY-MM-DD" in local time, in milliseconds.
export function dayRange(value) {
  const [year, month, day] = value.split('-').map(Number);
  return { start: new Date(year, month - 1, day).getTime(), end: new Date(year, month - 1, day + 1).getTime() };
}

// How long ago a "YYYY-MM-DD" was, in as few words as a feed needs. Counts
// calendar days, so yesterday evening is 어제 even a few hours later.
export function daysAgoLabel(value, today = getTodayString()) {
  const days = Math.round((Date.parse(today) - Date.parse(value)) / 86400000);
  if (Number.isNaN(days)) return value || '';
  const [year, month, day] = value.split('-').map(Number);
  if (days < 0 || days >= 28) {
    return year === Number(today.slice(0, 4)) ? `${month}월 ${day}일` : `${year}년 ${month}월 ${day}일`;
  }
  if (days === 0) return '오늘';
  if (days === 1) return '어제';
  return days < 7 ? `${days}일 전` : `${Math.floor(days / 7)}주 전`;
}

// Layout rules for the first-visit coach marks. Pure, so they can be tested
// in node. Rects are window coordinates: { x, y, width, height }.

export const COACH_SEEN_KEY = 'kleague_coach_seen';

const HOLE_PAD = 6;
const GAP = 12;
const EDGE = 16;

// The highlighted hole: the target plus a little padding, kept on screen.
// A target taller than the room left on screen is cut at the screen edge.
export function holeFor(rect, screen) {
  if (!rect || !(rect.width > 0) || !(rect.height > 0)) return null;
  const x = Math.max(4, rect.x - HOLE_PAD);
  const y = Math.max(4, rect.y - HOLE_PAD);
  const right = Math.min(screen.width - 4, rect.x + rect.width + HOLE_PAD);
  const bottom = Math.min(screen.height - 4, rect.y + rect.height + HOLE_PAD);
  if (right - x < 8 || bottom - y < 8) return null;
  return { x, y, width: right - x, height: bottom - y };
}

// Where the speech bubble goes: under the hole when it fits, else above it,
// else over the hole's lower part. Without a hole it sits in the middle.
export function bubbleFor(hole, screen, bubble) {
  const width = Math.min(screen.width - EDGE * 2, 340);
  const height = bubble?.height || 150;
  if (!hole) {
    return { left: (screen.width - width) / 2, top: Math.max(EDGE, (screen.height - height) / 2), width, arrow: null };
  }
  const centre = hole.x + hole.width / 2;
  const left = Math.min(screen.width - EDGE - width, Math.max(EDGE, centre - width / 2));
  const arrowX = Math.min(width - 24, Math.max(24, centre - left));
  const below = hole.y + hole.height + GAP;
  if (below + height <= screen.height - EDGE) return { left, top: below, width, arrow: 'up', arrowX };
  const above = hole.y - GAP - height;
  if (above >= EDGE) return { left, top: above, width, arrow: 'down', arrowX };
  return { left, top: Math.max(EDGE, screen.height - EDGE - height - 24), width, arrow: null };
}

export const hasSeen = (seen, id) => !!(seen && typeof seen === 'object' && seen[id]);
export const markSeen = (seen, id) => ({ ...(seen && typeof seen === 'object' ? seen : {}), [id]: true });

// The month to show while explaining the match list when the visible month
// has no matches (off-season sign-ups): August or September, whichever has
// more of the matches the screen would list, in the latest season that has
// them. Returns { year, month } (month 0-11) or null.
export function busyMonth(matches, keep = () => true, months = [8, 9]) {
  const counts = new Map();
  for (const m of matches || []) {
    const mm = Number(String(m.date).slice(5, 7));
    if (!months.includes(mm) || !keep(m)) continue;
    const key = String(m.date).slice(0, 7);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const latest = [...counts.keys()].reduce((y, key) => (key.slice(0, 4) > y ? key.slice(0, 4) : y), '');
  let best = null;
  for (const [key, n] of counts) {
    if (key.slice(0, 4) !== latest) continue;
    if (!best || n > best.n || (n === best.n && key > best.key)) best = { key, n };
  }
  if (!best) return null;
  return { year: Number(best.key.slice(0, 4)), month: Number(best.key.slice(5, 7)) - 1 };
}

export const SAMPLE_LOG_ID = 'coach-sample-log';

// A pretend diary entry shown only while the diary guide runs for someone
// with no entries yet. Uses a real finished match of their team when there is
// one, so the card looks like theirs.
export function sampleLog(schedule, team, photoUri, today) {
  const clean = String(team || '').trim();
  const mine = (m) => !clean || m.home.trim() === clean || m.away.trim() === clean;
  const played = [...(schedule || [])]
    .filter((m) => m.date < today && mine(m))
    .sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  const m = played[played.length - 1];
  // No score in the data: let the user's team win 2:1.
  const teamIsHome = !m || !clean || m.home.trim() === clean;
  const scored = m && m.homeScore != null && m.awayScore != null;
  const base = m
    ? {
      homeTeam: m.home,
      awayTeam: m.away,
      homeScore: String(scored ? m.homeScore : teamIsHome ? 2 : 1),
      awayScore: String(scored ? m.awayScore : teamIsHome ? 1 : 2),
      date: m.date,
      stadium: m.stadium,
    }
    : { homeTeam: clean || '김포 FC', awayTeam: clean === '화성 FC' ? '김포 FC' : '화성 FC', homeScore: '2', awayScore: '1', date: today, stadium: '' };
  return {
    id: SAMPLE_LOG_ID,
    ...base,
    rating: 5,
    photos: photoUri ? [photoUri] : [],
    photo: photoUri || null,
    review: '첫 직관! 응원 소리에 소름 돋았다',
    companion: '친구',
    companionFriendIds: [],
    weather: '☀️맑음',
    refereeScore: 70,
  };
}

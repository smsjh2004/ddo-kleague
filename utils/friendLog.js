import { stadiumName } from '../constants/TeamData.js';

// A friend's diary_logs row (snake_case) in the shape the app's own logs have.
// `author` comes only with the feed.
export function friendLogOf(row) {
  const photos = row.photo_urls?.length > 0 ? row.photo_urls : (row.photo_url ? [row.photo_url] : []);
  return {
    id: row.id,
    homeTeam: row.home_team,
    awayTeam: row.away_team,
    homeScore: row.home_score,
    awayScore: row.away_score,
    date: row.match_date,
    stadium: stadiumName(row.stadium),
    rating: row.rating,
    weather: row.weather,
    companion: row.companion,
    refereeScore: row.referee_score,
    review: row.review || '',
    photo: photos[0] || null,
    photos,
    author: row.author,
  };
}

// The other person in each of my accepted friendships.
export function friendsOf(rows, userId) {
  return rows.map((r) => (r.requester_id === userId ? r.addressee : r.requester)).filter(Boolean);
}

// How two people are linked, from their friendships rows:
// 'friend' | 'sent' (I asked) | 'received' (they asked) | 'none'.
export function relationOf(rows, userId) {
  if (rows.some((r) => r.status === 'accepted')) return 'friend';
  if (rows.some((r) => r.requester_id !== userId)) return 'received';
  return rows.length > 0 ? 'sent' : 'none';
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// The app's imports have no file extension; Metro adds it, Node does not.
registerHooks({
  resolve: (spec, ctx, next) => next(/^\.\.?\/.*\/[^.]+$/.test(spec) ? `${spec}.js` : spec, ctx),
});
const { calculateOutcome, getAchievementTitle, getAchievements, recordOf, WATCHED } = await import('../utils/achievements.js');

const me = '화성 FC';
const game = (date, homeTeam, homeScore, awayScore, awayTeam) => ({ date, homeTeam, awayTeam, homeScore, awayScore, stadium: '' });
const win = (date) => game(date, me, 1, 0, '김포 FC');
const other = (date) => game(date, 'FC 서울', 3, 0, '울산 HD FC');

test('another club\'s game or a missing score is no result', () => {
  assert.equal(calculateOutcome(other('2026-05-01'), me), WATCHED);
  assert.equal(calculateOutcome(game('2026-05-01', me, null, null, '김포 FC'), me), WATCHED);
  assert.equal(calculateOutcome(game('2026-05-01', me, 0, 0, '김포 FC'), me), '무');
  assert.equal(calculateOutcome(game('2026-05-01', '김포 FC', 0, 2, me), me), '승');
});

test('watched games stay out of the rate, the title and the streaks', () => {
  const logs = [win('2026-04-01'), other('2026-04-08'), win('2026-04-15'), other('2026-04-20'), win('2026-04-22')];
  assert.deepEqual(recordOf(logs, me), { wins: 3, draws: 0, losses: 0, watched: 2, played: 3, winRate: 100 });
  assert.equal(getAchievementTitle(logs, me).text, '걸어다니는 승리요정');
  assert.equal(getAchievementTitle([other('2026-04-08')], me).text, '새싹 직관러');
  const unlocked = (list) => getAchievements(list, me).filter((a) => a.unlocked).map((a) => a.id);
  assert.ok(unlocked(logs).includes('three_streak'), unlocked(logs).join());
  assert.ok(!unlocked([other('2026-04-01'), other('2026-04-02'), other('2026-04-03')]).includes('three_streak'));
});

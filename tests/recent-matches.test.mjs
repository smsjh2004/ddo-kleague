import test from 'node:test';
import assert from 'node:assert/strict';
import { sameMatch, findLogForMatch, isMatchOver, recentUnloggedMatches, matchesOn, toAutofill, offScheduleMatches, lastPlayedMonth } from '../utils/recentMatches.js';

const m = (id, date, home, away, extra = {}) => ({ id, date, time: '14:00', home, away, stadium: 'S', homeScore: null, awayScore: null, ...extra });
const schedule = [
  m(1, '2026-11-29', '김포 FC', '화성 FC'),
  m(2, '2026-11-22', '화성 FC', '부천 FC 1995'),
  m(3, '2026-11-15', '화성 FC', '천안 시티 FC'),
  m(4, '2026-11-08', '안산 그리너스 FC', '화성 FC'),
  m(5, '2026-10-01', '화성 FC', '경남 FC'),
  m(6, '2026-11-29', '수원 FC', '부산 아이파크'),
  m(7, '2026-12-01', '화성 FC', '전남 드래곤즈', { homeScore: 2, awayScore: 1 }),
  m(8, '2026-12-01', '서울 이랜드 FC', '화성 FC', { time: '19:00' }),
];

test('a log matches its game in either team order', () => {
  assert.ok(sameMatch({ date: '2026-11-29', homeTeam: '김포 FC', awayTeam: '화성 FC' }, schedule[0]));
  assert.ok(sameMatch({ date: '2026-11-29', homeTeam: '화성 FC', awayTeam: '김포 FC' }, schedule[0]));
  assert.ok(!sameMatch({ date: '2026-11-28', homeTeam: '김포 FC', awayTeam: '화성 FC' }, schedule[0]));
  assert.equal(findLogForMatch([], schedule[0]), null);
});

test('today counts as over only with a final score', () => {
  assert.ok(isMatchOver(schedule[0], '2026-12-01'));
  assert.ok(isMatchOver(schedule[6], '2026-12-01'));
  assert.ok(!isMatchOver(schedule[7], '2026-12-01'));
});

test('recent unlogged games are my team only, newest first, at most three', () => {
  const logs = [{ date: '2026-11-22', homeTeam: '화성 FC', awayTeam: '부천 FC 1995' }];
  const got = recentUnloggedMatches(schedule, logs, '화성 FC', '2026-12-01');
  assert.deepEqual(got.map((x) => x.id), [7, 1, 3]);
});

test('games older than the window or with no team are left out', () => {
  assert.deepEqual(recentUnloggedMatches(schedule, [], '화성 FC', '2026-12-20').map((x) => x.id), [8, 7, 1]);
  assert.deepEqual(recentUnloggedMatches(schedule, [], '', '2026-12-01'), []);
  assert.deepEqual(recentUnloggedMatches(null, [], '화성 FC', '2026-12-01'), []);
});

test('a day lists every game by kickoff', () => {
  assert.deepEqual(matchesOn(schedule, '2026-12-01').map((x) => x.id), [7, 8]);
});

test('autofill leaves a missing score empty, not zero', () => {
  assert.equal(toAutofill(schedule[0]).homeScore, null);
  assert.equal(toAutofill(schedule[6]).homeScore, 2);
  assert.equal(toAutofill(schedule[6]).homeTeam, '화성 FC');
});

test('diary games missing from the schedule become rows of their own', () => {
  const got = offScheduleMatches(schedule, [
    { id: 'a', date: '2026-11-29', homeTeam: '화성 FC', awayTeam: '김포 FC' },
    { id: 'b', date: '2026-12-01', homeTeam: '수원 삼성', awayTeam: '화성 FC', homeScore: 0, awayScore: '' },
    { id: 'c', date: '2026-12-02', homeTeam: '' },
  ]);
  assert.deepEqual(got.map((x) => [x.logId, x.home, x.homeScore, x.awayScore]), [['b', '수원 삼성', 0, null]]);
  assert.deepEqual(offScheduleMatches(null, null), []);
});

test('the past season opens on the last month with several games of my team', () => {
  const game = (date, home, away) => ({ date, home, away });
  const games = [game('2026-11-08', '화성 FC', '수원 삼성'), game('2026-12-02', '전북 현대', '울산 HD'), game('2027-02-27', '화성 FC', '수원 삼성')];
  assert.equal(lastPlayedMonth(games, '화성 FC', 2027), '2026-11');
  assert.equal(lastPlayedMonth(games, '', 2027), '2026-12');
  const busy = ['2026-11-01', '2026-11-08', '2026-11-22', '2026-12-02'].map((date) => game(date, '화성 FC', '수원 삼성'));
  assert.equal(lastPlayedMonth(busy, '화성 FC', 2027), '2026-11');
  assert.equal(lastPlayedMonth([], '화성 FC', 2027), null);
});

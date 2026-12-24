import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// The app's imports have no file extension; Metro adds it, Node does not.
registerHooks({
  resolve: (spec, ctx, next) => next(/^\.\.?\/.*\/[^.]+$/.test(spec) ? `${spec}.js` : spec, ctx),
});
const { getAchievements } = await import('../utils/achievements.js');
const { bingoBoardCount, getBingoGrid } = await import('../constants/stadiumBingo.js');
const { companionName, restoreCompanions } = await import('../utils/companions.js');
const { expenseFromForm } = await import('../utils/expense.js');

const form = { log: undefined, matchId: '', date: '2026-08-03', category: 'food', amount: '5000', memo: ' 치킨 ', newId: 'new' };

test('editing an expense without a match keeps its date, title and goods', () => {
  const editing = { id: 'e1', matchId: null, matchTitle: '원정 버스', date: '2026-08-03', goodsId: 'g1' };
  const saved = expenseFromForm({ ...form, editing });
  assert.deepEqual([saved.id, saved.date, saved.matchTitle, saved.goodsId, saved.memo], ['e1', '2026-08-03', '원정 버스', 'g1', '치킨']);
});

test('a linked match decides the date, and a dropped link drops its title', () => {
  const log = { id: 'l1', date: '2026-05-01', homeTeam: 'A', awayTeam: 'B' };
  const linked = expenseFromForm({ ...form, log, matchId: 'l1' });
  assert.deepEqual([linked.id, linked.date, linked.matchTitle, linked.matchId], ['new', '2026-05-01', 'A VS B', 'l1']);
  const unlinked = expenseFromForm({ ...form, editing: { ...linked } });
  assert.deepEqual([unlinked.matchTitle, unlinked.matchId, unlinked.date], ['K리그 직관', null, '2026-08-03']);
});

const friends = [{ id: 'f1', nickname: '민수' }, { id: 'f2', nickname: '지영' }];
const names = (rows) => rows.map((r) => companionName(r, friends)).join(', ');
const ids = (rows) => rows.filter((r) => r.mode === 'friend').map((r) => r.friendId);

test('editing a diary keeps typed companion names beside friends', () => {
  const rows = restoreCompanions('아빠, 민수, 삼촌, 지영', ['f1', 'f2'], friends);
  assert.equal(names(rows), '아빠, 민수, 삼촌, 지영');
  assert.deepEqual(ids(rows), ['f1', 'f2']);
});

test('a former friend keeps the written name, a renamed one shows the new name', () => {
  const gone = restoreCompanions('민수, 철수', ['f1', 'f9'], friends);
  assert.equal(names(gone), '민수, 철수');
  assert.deepEqual(ids(gone), ['f1', 'f9']);
  assert.equal(names(restoreCompanions('옛이름', ['f1'], friends)), '민수');
  // Not clear which name was the friend's: nothing written is dropped.
  assert.equal(names(restoreCompanions('옛이름, 아빠', ['f1'], friends)), '옛이름, 아빠, 민수');
});

test('the bingo boards end once every stadium has been on one', () => {
  for (const division of ['k1', 'k2']) {
    const seen = new Set();
    for (let r = 0; r < bingoBoardCount(division, '화성 FC'); r += 1) getBingoGrid(division, '화성 FC', r).forEach((s) => seen.add(s.key));
    const more = getBingoGrid(division, '화성 FC', bingoBoardCount(division, '화성 FC'));
    assert.ok(more.every((s) => seen.has(s.key)));
    assert.equal(bingoBoardCount(division, '화성 FC'), 2);
  }
});

const me = '화성 FC';
const game = (day, homeTeam, homeScore, awayScore, awayTeam, extra) => ({ date: `2026-05-${String(day).padStart(2, '0')}`, homeTeam, awayTeam, homeScore, awayScore, stadium: '', ...extra });
const unlocked = (logs) => getAchievements(logs, me).filter((a) => a.unlocked).map((a) => a.id);
const watched = (day) => game(day, 'FC 서울', 1, 0, '울산 HD FC');
const five = [1, 2, 3, 4, 5];

test('watched games neither unlock nor block win-rate and away achievements', () => {
  const onlyWatched = unlocked(five.map(watched));
  ['perfect_loserate', 'perfect_winrate', 'away_first', 'away_5'].forEach((id) => assert.ok(!onlyWatched.includes(id), id));
  assert.ok(unlocked([...five.map((d) => game(d, me, 1, 0, '김포 FC')), watched(6)]).includes('perfect_winrate'));
  assert.ok(unlocked([...five.map((d) => game(d, me, 0, 1, '김포 FC')), watched(6)]).includes('perfect_loserate'));
  const away = unlocked([...[1, 2, 3].map((d) => game(d, '김포 FC', 0, 1, me)), watched(6)]);
  assert.ok(away.includes('perfect_away') && away.includes('away_first'));
});

test('the photographer achievement fits the one-photo limit', () => {
  const withPhoto = (n) => Array.from({ length: n }, (_, i) => game(i + 1, me, 1, 0, '김포 FC', { photos: ['a.jpg'] }));
  assert.ok(!unlocked(withPhoto(9)).includes('photographer'));
  assert.ok(unlocked(withPhoto(10)).includes('photographer'));
});

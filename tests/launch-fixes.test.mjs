import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// The app's imports have no file extension; Metro adds it, Node does not.
registerHooks({
  resolve: (spec, ctx, next) => next(/^\.\.?\/.*\/[^.]+$/.test(spec) ? `${spec}.js` : spec, ctx),
});
const { SEASON_TEAMS, regionName, stadiumName } = await import('../constants/TeamData.js');
const { bingoBoardCount, completedBingoBoards, getBingoGrid, totalBingoLines } = await import('../constants/stadiumBingo.js');
const { companionRecords, companionsOf } = await import('../utils/companions.js');
const { MAX_AMOUNT, amountInput } = await import('../utils/expense.js');
const { describeError } = await import('../utils/apiError.js');
const { adsAllowed, setAdFree } = await import('../utils/adFree.js');
const { earnings } = await import('../utils/characterPoints.js');
const { calculateOutcome, getAchievements } = await import('../utils/achievements.js');
const { friendsOf } = await import('../utils/friendLog.js');
const schedule = JSON.parse(readFileSync(new URL('../docs/schedule.json', import.meta.url))).games;

test('every club has a short region name, and no two clubs share one', () => {
  const clubs = [...new Set(Object.values(SEASON_TEAMS).flatMap(({ K1, K2 }) => [...K1, ...K2]))];
  const names = clubs.map(regionName);
  assert.equal(new Set(names).size, clubs.length);
  assert.ok(names.every((n) => n.length >= 2 && n.length <= 4), names.join());
  assert.deepEqual(['김해 FC 2008', '파주 프런티어 FC', '화성 FC'].map(regionName), ['김해', '파주', '화성']);
  assert.deepEqual(['여주 FC', '당진시민축구단', 'FC 목포', '울산시민축구단'].map(regionName), ['여주', '당진', '목포', '울산시민']);
});

test('a diary without a ground is no stadium visit', () => {
  assert.deepEqual(['', null, '미정', 'K리그 경기장'].map(stadiumName), ['', '', '', '']);
  const log = (stadium) => ({ id: stadium, date: '2026-05-01', homeTeam: 'FC 서울', awayTeam: stadium, stadium });
  const visits = (list) => earnings(list.map(log), '2026-06-01').rows.find((r) => r.key === 'newStadium').count;
  assert.equal(visits(['', 'K리그 경기장', '미정']), 0);
  assert.equal(visits(['K리그 경기장', '서울 월드컵 경기장']), 1);
});

test('the cup rounds that were played have their teams and grounds', () => {
  const cup = schedule.filter((m) => m.league === '코리아컵');
  assert.equal(cup.filter((m) => m.home === '미정' || m.away === '미정').length, 0);
  const third = cup.filter((m) => m.date === '2026-07-29');
  const last16 = cup.filter((m) => m.date === '2026-08-19');
  assert.deepEqual([third.length, last16.length], [12, 8]);
  [third, last16].forEach((round) => {
    assert.equal(new Set(round.flatMap((m) => [m.home, m.away])).size, round.length * 2);
    assert.ok(round.every((m) => m.stadium !== '미정'));
  });
});

test('companions are counted person by person, and going alone is nobody', () => {
  const logs = [
    { companion: '민수, 지영', o: '승' }, { companion: '지영,민수', o: '패' }, { companion: '민수, 민수', o: '승' },
    { companion: '혼관', o: '승' }, { companion: '혼관', o: '무' }, { companion: '', o: '패' },
  ];
  const { mates, alone } = companionRecords(logs, (l) => l.o);
  assert.deepEqual(mates.map((m) => [m.name, m.total, m.wins]), [['민수', 3, 2], ['지영', 2, 1]]);
  assert.deepEqual([alone.total, alone.wins, alone.draws], [2, 1, 1]);
  assert.deepEqual(companionsOf({ companion: null }), []);
  assert.equal(companionRecords([], () => '승').alone, null);
});

test('an amount stops at ten million won', () => {
  const said = [];
  const alert = (title) => said.push(title);
  assert.equal(amountInput('10,000,000', '1000000', alert), String(MAX_AMOUNT));
  assert.equal(amountInput('0', '', alert), '0');
  assert.equal(amountInput('05', '0', alert), '5');
  assert.equal(amountInput('', '5', alert), '');
  assert.equal(said.length, 0);
  assert.equal(amountInput('10000001', '1000000', alert), '1000000');
  assert.equal(said.length, 1);
});

test('a failed call names its cause', () => {
  const kind = (e) => describeError(e).kind;
  assert.equal(kind(new TypeError('Network request failed')), 'offline');
  assert.equal(kind({ message: 'TypeError: Network request failed', code: '' }), 'offline');
  assert.equal(kind({ message: '서버 연결이 지연되고 있습니다.', code: '' }), 'timeout');
  assert.equal(kind({ message: 'JWT expired', code: 'PGRST301' }), 'login');
  assert.equal(kind({ message: 'new row violates row-level security policy', code: '42501' }), 'denied');
  assert.deepEqual([kind({ message: 'boom', code: '57014' }), describeError({ message: 'boom', code: '57014' }).code], ['server', '57014']);
});

test('no ad is allowed while ads are removed', () => {
  const now = 1000;
  setAdFree({ premium: false, adFreeUntil: 0 });
  assert.equal(adsAllowed(now), true);
  setAdFree({ premium: false, adFreeUntil: 2000 });
  assert.deepEqual([adsAllowed(now), adsAllowed(1999), adsAllowed(2000)], [false, false, true]);
  setAdFree({ premium: true, adFreeUntil: 0 });
  assert.equal(adsAllowed(Number.MAX_SAFE_INTEGER), false);
  setAdFree({ premium: false, adFreeUntil: 0 });
});

test('full bingo boards are read from the diary, dated by their last stadium', () => {
  const team = 'FC 서울';
  const boards = bingoBoardCount('k1', team);
  const all = Array.from({ length: boards }, (_, r) => getBingoGrid('k1', team, r)).flat();
  const visit = (s, i) => ({ id: s.key + i, date: `2026-03-${String(i + 1).padStart(2, '0')}`, stadium: s.match[0] });
  const first = all.slice(0, 9).map(visit);
  const [board] = completedBingoBoards(first, 'k1', team);
  assert.deepEqual([board.round, board.completedAt, board.teams.length], [0, '2026-03-09', 9]);
  assert.equal(completedBingoBoards([...first, { ...first[0], date: '2026-09-01' }], 'k1', team)[0].completedAt, '2026-03-09');
  assert.equal(completedBingoBoards(first.slice(1), 'k1', team).length, 0);
  assert.equal(completedBingoBoards(all.map(visit), 'k1', team).length, boards);
  assert.equal(completedBingoBoards(null, 'k2', team).length, 0);
  assert.ok(totalBingoLines(first, team) >= 8);
});

test('a first goods item can unlock an achievement', () => {
  const unlocked = (goods) => getAchievements([], 'FC 서울', goods, []).filter((a) => a.unlocked).map((a) => a.id);
  assert.ok(unlocked([{ id: 'g1' }]).length > unlocked([]).length);
});

test('the other person of each friendship, whichever side asked', () => {
  const rows = [
    { requester_id: 'me', requester: { id: 'me' }, addressee: { id: 'a' } },
    { requester_id: 'b', requester: { id: 'b' }, addressee: { id: 'me' } },
    { requester_id: 'me', requester: { id: 'me' }, addressee: null },
  ];
  assert.deepEqual(friendsOf(rows, 'me').map((f) => f.id), ['a', 'b']);
  assert.equal(calculateOutcome({ homeTeam: 'A', awayTeam: 'B', homeScore: 1, awayScore: 0 }, 'C'), '관전');
});

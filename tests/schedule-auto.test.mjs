import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isScheduleFile, newerFile } from '../utils/scheduleFile.js';

const { checkSeason, scoreIsDue, seasonsToCheck } = createRequire(import.meta.url)('../scripts/update-schedule.js');
const file = JSON.parse(readFileSync(new URL('../docs/schedule.json', import.meta.url)));
const game = (extra) => ({ id: 1, date: '2027-03-06', time: '14:00', league: 'K1', home: 'FC 서울', away: '광주 FC', stadium: '서울 월드컵 경기장', homeScore: null, awayScore: null, ...extra });
const of = (updatedAt, ...games) => ({ updatedAt, games });

test('the schedule in the app is a valid file', () => assert.ok(isScheduleFile(file)));

test('a broken or empty download is refused', () => {
  const at = '2027-03-06T07:00:00Z';
  assert.ok(isScheduleFile(of(at, game())));
  for (const bad of [null, '<html>', [], {}, of(at), of('soon', game()), of(at, game({ home: '' })), of(at, game({ date: '2027.03.06' })), of(at, game({ homeScore: '1' })), of(at, null)]) {
    assert.equal(isScheduleFile(bad), false, JSON.stringify(bad));
  }
});

test('only a newer schedule replaces the current one', () => {
  const [older, newer] = [of('2027-03-06T07:00:00Z', game()), of('2027-03-06T07:30:00.000Z', game({ homeScore: 1, awayScore: 0 }))];
  assert.equal(newerFile(older, newer), newer);
  assert.equal(newerFile(newer, older), newer);
  assert.equal(newerFile(older, { ...older }), older);
  assert.equal(newerFile(older, null), older);
});

test('a run that loses games or scores stops', () => {
  const played = game({ homeScore: 2, awayScore: 1 });
  const other = game({ id: 2, date: '2027-04-06' });
  assert.throws(() => checkSeason([played, other], [played], 2027), /2 games became 1/);
  assert.throws(() => checkSeason([played, other], [game(), other], 2027), /lost its score/);
  checkSeason([game(), other], [played, other], 2027);
  checkSeason([game({ date: '2026-03-06' })], [], 2027);
});

test('the site is asked only when a score should be out', () => {
  const at = (text) => Date.parse(`${text}+09:00`);
  assert.equal(scoreIsDue([game()], at('2027-03-06T15:30:00')), false);
  assert.equal(scoreIsDue([game()], at('2027-03-06T15:50:00')), true);
  assert.equal(scoreIsDue([game({ homeScore: 0, awayScore: 0 })], at('2027-03-06T15:50:00')), false);
  assert.equal(scoreIsDue([game()], at('2027-03-20T15:50:00')), false);
  assert.equal(scoreIsDue([game({ league: '코리아컵' })], at('2027-03-06T15:50:00')), false);
});

test('December also looks for next year, by Korean time', () => {
  assert.deepEqual(seasonsToCheck(Date.parse('2026-11-30T16:00:00Z')), [2026, 2027]);
  assert.deepEqual(seasonsToCheck(Date.parse('2026-12-31T16:00:00Z')), [2027]);
});

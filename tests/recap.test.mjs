import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { countUp, seasonOf, TEAMS, verdict } from '../docs/recap/count.js';

const { games } = JSON.parse(readFileSync(new URL('../docs/schedule.json', import.meta.url), 'utf8'));
const source = readFileSync(new URL('../constants/TeamData.js', import.meta.url), 'utf8');

test('the recap page has the clubs and colours of the app', () => {
  const clubs = JSON.parse(source.match(/export const TEAM_COLORS = (\{[\s\S]*?\n\});/)[1]);
  assert.deepEqual(Object.keys(TEAMS).sort(), Object.keys(clubs).sort());
  for (const [id, { name, colors }] of Object.entries(clubs)) assert.deepEqual([TEAMS[id][0], TEAMS[id][2], TEAMS[id][3]], [name, ...colors.slice(0, 2)], id);
  const season = source.slice(source.indexOf('\n  2026: {'));
  const first = season.slice(season.indexOf('K1: ['), season.indexOf('K2: ['));
  for (const [name, , , , division] of Object.values(TEAMS)) assert.equal(first.includes(`'${name}'`) ? 1 : 2, division, name);
});

test('every club has a finished 2026 season to choose from', () => {
  for (const [name] of Object.values(TEAMS)) assert.ok(seasonOf(games, name).length >= 30, name);
});

test('results are read from the side of the club, and draws count in the rate', () => {
  const game = (id, home, away, homeScore, awayScore, stadium = 'A') => ({ id, date: '2026-03-01', time: '14:00', home, away, homeScore, awayScore, stadium });
  const season = seasonOf([
    game(1, '화성 FC', '용인 FC', 2, 1), game(2, '용인 FC', '화성 FC', 0, 3, 'B'), game(3, '화성 FC', '수원 FC', 1, 1),
    game(4, '화성 FC', '수원 FC', 0, 1), game(5, '화성 FC', '수원 FC', null, null), game(6, '수원 FC', '용인 FC', 1, 0),
  ], '화성 FC');
  assert.deepEqual(season.map((g) => g.result), ['승', '승', '무', '패']);
  assert.deepEqual(countUp(season, new Set([1, 2, 3])), { games: 3, wins: 2, draws: 1, losses: 0, rate: 67, without: 0, grounds: 2, goals: 6 });
  assert.equal(countUp(season, new Set([1, 2, 3, 4])).without, null);
});

test('the big line follows the numbers, and stays out of it after a match or two', () => {
  assert.equal(verdict({ games: 9, rate: 60, without: 30 })[1], '이긴다');
  assert.equal(verdict({ games: 9, rate: 20, without: 40 })[1], '못 이긴다');
  assert.equal(verdict({ games: 9, rate: 40, without: 38 })[1], '똑같다');
  assert.equal(verdict({ games: 2, rate: 100, without: 30 })[1], '2번 갔다');
  assert.equal(verdict({ games: 35, rate: 40, without: null })[1], '직관했다');
});

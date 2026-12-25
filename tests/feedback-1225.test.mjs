import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { teamsByLeague } from '../constants/TeamData.js';
import { WEATHERS, isOwnWeather, ownWeather, weatherCells } from '../utils/weather.js';

const schedule = JSON.parse(readFileSync(new URL('../docs/schedule.json', import.meta.url))).games;

test('the cup filter lists every K3 and K4 club that can enter, K1 first', () => {
  const cup = (year) => teamsByLeague(schedule.filter((m) => m.league === '코리아컵' && m.date.startsWith(year)));
  const groups = cup('2026');
  assert.deepEqual(groups.map((g) => g.label), ['K리그1', 'K리그2', 'K3리그', 'K4리그', '그 외']);
  // 14 K3 clubs less 전북 현대 N팀, a reserve side.
  assert.deepEqual(groups.map((g) => g.teams.length), [12, 17, 13, 13, 8]);
  assert.deepEqual(cup('2025').map((g) => g.teams.length), [12, 14, 14, 10, 8]);
});

test('a league tab lists only its own clubs', () => {
  assert.deepEqual(teamsByLeague(schedule.filter((m) => m.league === 'K2')).map((g) => g.key), ['K2']);
});

test('typed weather is saved as typed, and a usual one as usual', () => {
  assert.equal(ownWeather(' 안개 '), '안개');
  assert.equal(ownWeather('비'), '🌧️비');
  assert.equal(ownWeather(''), '기타');
  assert.ok(isOwnWeather('안개') && !isOwnWeather('🌧️비') && !isOwnWeather(undefined));
});

test('typed weather counts together as 기타', () => {
  const usual = WEATHERS.map((name) => ({ name, wins: 0, draws: 0, losses: 0, total: 0, winRate: 0 }));
  assert.equal(weatherCells(usual).length, 4);
  const cells = weatherCells([...usual, { name: '안개', wins: 1, draws: 0, losses: 0, total: 1 }, { name: '태풍', wins: 0, draws: 0, losses: 1, total: 1 }]);
  assert.deepEqual(cells.at(-1), { name: '기타', wins: 1, draws: 0, losses: 1, total: 2, winRate: 50 });
});

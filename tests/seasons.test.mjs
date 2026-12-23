import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  LEAGUE_TEAMS, SEASONS, SEASON_TEAMS, TEAM_COLORS, TEAM_STADIUMS, homeStadium, leagueOf, seasonOf, seasonsIn, stadiumName, teamsOf,
} from '../constants/TeamData.js';
import { getBingoGrid, totalBingoLines } from '../constants/stadiumBingo.js';

const { mergeSeason } = createRequire(import.meta.url)('../scripts/update-schedule.js');

test('each season has the right number of clubs, once each', () => {
  const sizes = { 2025: [12, 14], 2026: [12, 17], 2027: [14, 15] };
  for (const season of SEASONS) {
    const { K1, K2 } = SEASON_TEAMS[season];
    assert.deepEqual([K1.length, K2.length], sizes[season]);
    const all = [...K1, ...K2];
    assert.equal(new Set(all).size, all.length);
    all.forEach((t) => {
      assert.ok(TEAM_STADIUMS[t], t);
      assert.ok(Object.values(TEAM_COLORS).some((c) => c.name === t), t);
    });
  }
});

test('2027 promotion and relegation', () => {
  ['수원삼성블루윙즈', '수원 FC', '대구 FC'].forEach((t) => assert.ok(LEAGUE_TEAMS.K1.includes(t)));
  assert.ok(LEAGUE_TEAMS.K2.includes('김천 상무 FC'));
});

test('a club is shown in the division it played in that season', () => {
  assert.equal(leagueOf('대구 FC', '2025-05-01'), 'K1');
  assert.equal(leagueOf('대구 FC', '2026-05-01'), 'K2');
  assert.equal(leagueOf('대구 FC', '2027-05-01'), 'K1');
  assert.equal(leagueOf('용인 FC', '2025-05-01'), null);
});

test('dates outside the table use the closest season', () => {
  assert.equal(teamsOf(2019), SEASON_TEAMS[2025]);
  assert.equal(teamsOf(2040), LEAGUE_TEAMS);
  assert.equal(teamsOf(null), LEAGUE_TEAMS);
  assert.equal(seasonOf(''), null);
  assert.deepEqual(seasonsIn([{ date: '2025-03-01' }, { date: '2027-03-01' }, { date: '2025-04-01' }, {}]), [2027, 2025]);
});

test('Sangmu has a home ground only until 2026', () => {
  assert.equal(homeStadium('김천 상무 FC', '2026-05-01'), '김천종합운동장');
  assert.equal(homeStadium('김천 상무 FC', '2027-05-01'), '');
});

test('no bingo board repeats a stadium', () => {
  for (const team of ['', ...LEAGUE_TEAMS.K1, ...LEAGUE_TEAMS.K2]) {
    for (const division of ['k1', 'k2']) {
      for (const round of [0, 1, 2]) {
        const keys = getBingoGrid(division, team, round).map((s) => s.key);
        assert.equal(new Set(keys).size, 9, `${team} ${division} ${round}`);
      }
    }
  }
});

test('all bingo lines stay under the 36 the server allows', () => {
  const logs = Object.values(TEAM_STADIUMS).map((stadium) => ({ stadium }));
  const max = Math.max(...['', ...LEAGUE_TEAMS.K1, ...LEAGUE_TEAMS.K2].map((t) => totalBingoLines(logs, t)));
  assert.ok(max > 0 && max <= 36, String(max));
});

test('adding a season keeps old games and ids', () => {
  const row = (gameDate, homeTeam, awayTeam) => ({ gameDate, gameTime: '14:00', leagueId: 1, homeTeam, awayTeam });
  const old = [{ id: 1, date: '2026-03-01', league: 'K1', home: 'FC 서울', away: '광주 FC' }, { id: 2, date: '2026-05-01', league: '코리아컵', home: '미정', away: '미정' }];
  const first = mergeSeason(old, [row('2027.03.01', 'K02', 'K09'), row('2027.08.01', 'K02', 'K09')], 2027, homeStadium);
  assert.deepEqual(first.map((m) => m.id), [1, 2, 3, 4]);
  assert.equal(first[2].stadium, '수원월드컵경기장');
  // The first game moves by a day: same id.
  const again = mergeSeason(first, [row('2027.03.02', 'K02', 'K09'), row('2027.08.01', 'K02', 'K09')], 2027, homeStadium);
  assert.deepEqual(again.map((m) => [m.id, m.date]), [[1, '2026-03-01'], [2, '2026-05-01'], [3, '2027-03-02'], [4, '2027-08-01']]);
  assert.throws(() => mergeSeason(old, [row('2027.03.01', 'K99', 'K09')], 2027, homeStadium), /K99/);
});

test('one ground has one name, however it was typed', async () => {
  const { readFileSync } = await import('node:fs');
  const schedule = JSON.parse(readFileSync(new URL('../constants/schedule.json', import.meta.url)));
  schedule.filter((m) => m.league !== '코리아컵').forEach((m) => assert.equal(m.stadium, homeStadium(m.home, m.date)));
  assert.equal(stadiumName('광양 전용 구장'), '광양전용구장');
  assert.equal(stadiumName('대구iM뱅크PARK'), '대구iM뱅크파크');
  assert.equal(stadiumName(' 동네 구장 '), '동네 구장');
  const { earnings } = await import('../utils/characterPoints.js');
  const at = (date, stadium) => ({ date, stadium, homeTeam: '전남 드래곤즈', awayTeam: date, homeScore: 1, awayScore: 0 });
  const rows = earnings([at('2026-04-01', '광양 전용 구장'), at('2026-05-01', '광양전용구장')], '2026-06-01', 0).rows;
  assert.equal(rows.find((r) => r.key === 'newStadium').count, 1);
});

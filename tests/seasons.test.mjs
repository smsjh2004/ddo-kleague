import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  LEAGUE_TEAMS, SEASONS, SEASON_TEAMS, TEAM_COLORS, TEAM_STADIUMS, homeStadium, isAfcGame, leagueOf, seasonOf, seasonsIn, stadiumName, teamsByLeague, teamsOf,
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

test('play-offs, the super cup and borrowed grounds keep their own names', () => {
  const row = (leagueId, extra) => ({ gameDate: '2026.12.09', gameTime: '19:00', leagueId, homeTeam: 'K07', awayTeam: 'K22', ...extra });
  const rows = [row(1, { meetName: '하나은행 K리그 승강 PO 2026' }), row(7), row(2, { fieldName: 'Suncheon Palma' })];
  const cup = { id: 9, date: '2026-07-01', league: '코리아컵', home: 'x', away: 'y' };
  const once = mergeSeason([cup], rows, 2026, homeStadium);
  assert.deepEqual(once.map((m) => [m.league, m.stadium]), [['코리아컵', undefined], ['승강PO', '광양전용구장'], ['슈퍼컵', '광양전용구장'], ['K2', '순천팔마종합운동장']]);
  assert.deepEqual(mergeSeason(once, rows, 2026, homeStadium), once);
});

test('the 2026 season is complete', async () => {
  const { readFileSync } = await import('node:fs');
  const schedule = JSON.parse(readFileSync(new URL('../docs/schedule.json', import.meta.url))).games;
  assert.equal(new Set(schedule.map((m) => m.id)).size, schedule.length);
  const k1 = schedule.filter((m) => m.league === 'K1' && seasonOf(m.date) === 2026);
  SEASON_TEAMS[2026].K1.forEach((t) => assert.equal(k1.filter((m) => m.home === t || m.away === t).length, 38, t));
  assert.deepEqual(schedule.filter((m) => seasonOf(m.date) === 2026 && (m.homeScore === null || m.awayScore === null)), []);
});

test('2025 is complete, with every final score', async () => {
  const { readFileSync } = await import('node:fs');
  const schedule = JSON.parse(readFileSync(new URL('../docs/schedule.json', import.meta.url))).games;
  const games = schedule.filter((m) => seasonOf(m.date) === 2025);
  const count = (league) => games.filter((m) => m.league === league).length;
  assert.deepEqual(['K1', 'K2', '승강PO', '코리아컵'].map(count), [228, 275, 4, 59]);
  // The one game without a score: 산둥 타이산 withdrew and AFC voided the result.
  assert.deepEqual(games.filter((m) => m.homeScore === null || m.awayScore === null).map((m) => [m.date, m.home]), [['2025-02-11', '산둥 타이산']]);
  const points = (team) => games.filter((m) => m.league === 'K1').reduce((sum, m) => {
    const diff = m.home === team ? m.homeScore - m.awayScore : m.away === team ? m.awayScore - m.homeScore : -1;
    return sum + (diff > 0 ? 3 : diff === 0 ? 1 : 0);
  }, 0);
  assert.deepEqual(['전북 현대 모터스', '대전 하나 시티즌', '대구 FC'].map(points), [79, 65, 34]);
});

test('AFC games always have a K League club, and only those clubs are filters', async () => {
  const { readFileSync } = await import('node:fs');
  const schedule = JSON.parse(readFileSync(new URL('../docs/schedule.json', import.meta.url))).games;
  const afc = schedule.filter((m) => isAfcGame(m.league));
  assert.deepEqual([2025, 2026, 2027].map((y) => afc.filter((m) => seasonOf(m.date) === y).length), [36, 43, 6]);
  afc.forEach((m) => assert.ok(leagueOf(m.home, m.date) || leagueOf(m.away, m.date), `${m.date} ${m.home}`));
  const clubs = teamsByLeague(afc.filter((m) => seasonOf(m.date) === 2026)).flatMap((g) => g.teams);
  assert.deepEqual([...clubs].sort(), ['FC 서울', '강원 FC', '대전 하나 시티즌', '울산 HD FC', '전북 현대 모터스', '포항 스틸러스'].sort());
});

test('a run leaves cup and AFC games alone and stores final scores', () => {
  const old = [{ id: 1, date: '2025-09-16', league: 'ACLE', home: '강원 FC', away: '상하이 선화' }, { id: 2, date: '2025-05-14', league: '코리아컵', home: 'x', away: 'y' }];
  const row = { gameDate: '2025.03.01', gameTime: '14:00', leagueId: 1, homeTeam: 'K21', awayTeam: 'K05', fieldName: 'Chuncheon Songam', endYn: 'Y', homeGoal: 1, awayGoal: 0 };
  const next = mergeSeason(old, [row, { ...row, gameDate: '2025.09.01', endYn: 'N', homeGoal: 0 }], 2025, homeStadium);
  assert.deepEqual(next.slice(0, 2), old);
  assert.deepEqual(next.slice(2).map((m) => [m.stadium, m.homeScore, m.awayScore]), [['춘천송암스포츠타운', 1, 0], ['춘천송암스포츠타운', null, null]]);
});

test('one ground has one name, however it was typed', async () => {
  const { readFileSync } = await import('node:fs');
  const schedule = JSON.parse(readFileSync(new URL('../docs/schedule.json', import.meta.url))).games;
  const borrowed = ['상주시민운동장', '순천팔마종합운동장', '춘천송암스포츠타운'];
  schedule.filter((m) => m.league !== '코리아컵' && !isAfcGame(m.league) && !borrowed.includes(m.stadium))
    .forEach((m) => assert.equal(m.stadium, homeStadium(m.home, m.date)));
  assert.equal(stadiumName('광양 전용 구장'), '광양전용구장');
  assert.equal(stadiumName('대구iM뱅크PARK'), '대구iM뱅크파크');
  assert.equal(stadiumName(' 동네 구장 '), '동네 구장');
  const { earnings } = await import('../utils/characterPoints.js');
  const at = (date, stadium) => ({ date, stadium, homeTeam: '전남 드래곤즈', awayTeam: date, homeScore: 1, awayScore: 0 });
  const rows = earnings([at('2026-04-01', '광양 전용 구장'), at('2026-05-01', '광양전용구장')], '2026-06-01', 0).rows;
  assert.equal(rows.find((r) => r.key === 'newStadium').count, 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { holeFor, bubbleFor, hasSeen, markSeen } from '../utils/coachMarks.js';

const screen = { width: 400, height: 800 };

test('hole pads the target and stays on screen', () => {
  assert.deepEqual(holeFor({ x: 20, y: 100, width: 100, height: 40 }, screen), { x: 14, y: 94, width: 112, height: 52 });
  const tall = holeFor({ x: 0, y: 600, width: 400, height: 900 }, screen);
  assert.equal(tall.y + tall.height, 796);
  assert.equal(tall.x, 4);
});

test('no hole for a missing or empty target', () => {
  assert.equal(holeFor(null, screen), null);
  assert.equal(holeFor({ x: 10, y: 10, width: 0, height: 20 }, screen), null);
  assert.equal(holeFor({ x: 10, y: 900, width: 50, height: 20 }, screen), null);
});

test('bubble goes under, then above, then over the hole', () => {
  const b = { height: 150 };
  assert.equal(bubbleFor({ x: 10, y: 100, width: 100, height: 50 }, screen, b).arrow, 'up');
  const above = bubbleFor({ x: 10, y: 600, width: 100, height: 100 }, screen, b);
  assert.equal(above.arrow, 'down');
  assert.equal(above.top, 600 - 12 - 150);
  const over = bubbleFor({ x: 10, y: 50, width: 380, height: 700 }, screen, b);
  assert.equal(over.arrow, null);
  assert.ok(over.top + 150 <= 800);
});

test('bubble stays inside the screen sideways and points at the target', () => {
  const b = bubbleFor({ x: 360, y: 100, width: 30, height: 30 }, screen, { height: 150 });
  assert.ok(b.left >= 16 && b.left + b.width <= 384);
  assert.ok(b.arrowX >= 24 && b.arrowX <= b.width - 24);
  const centred = bubbleFor(null, screen, { height: 150 });
  assert.equal(centred.arrow, null);
});

test('seen map keeps other screens', () => {
  const seen = markSeen({ schedule: true }, 'mypage');
  assert.ok(hasSeen(seen, 'schedule') && hasSeen(seen, 'mypage'));
  assert.equal(hasSeen(null, 'record'), false);
  assert.deepEqual(markSeen('broken', 'record'), { record: true });
});

test('busy month picks August or September of the latest season', async () => {
  const { busyMonth } = await import('../utils/coachMarks.js');
  const m = (date, home = 'A', away = 'B') => ({ date, home, away });
  const list = [m('2025-09-01'), m('2025-09-02'), m('2025-09-03'), m('2026-08-01'), m('2026-09-01'), m('2026-09-02'), m('2026-07-01'), m('2026-07-02'), m('2026-07-03')];
  assert.deepEqual(busyMonth(list), { year: 2026, month: 8 });
  assert.deepEqual(busyMonth(list, (x) => x.date !== '2026-09-02' && x.date !== '2026-09-01'), { year: 2026, month: 7 });
  assert.equal(busyMonth([m('2026-03-01')]), null);
});

test('sample log uses the team\'s latest finished match', async () => {
  const { sampleLog, SAMPLE_LOG_ID } = await import('../utils/coachMarks.js');
  const schedule = [
    { date: '2026-05-01', home: '화성 FC', away: '김포 FC', homeScore: 1, awayScore: 0, stadium: '화성종합경기타운' },
    { date: '2026-06-01', home: '수원 FC', away: '화성 FC', homeScore: 2, awayScore: 2, stadium: '수원종합운동장' },
    { date: '2026-12-20', home: '화성 FC', away: '부산', homeScore: null, awayScore: null, stadium: 'x' },
  ];
  const s = sampleLog(schedule, '화성 FC', 'file:///a.jpg', '2026-12-08');
  assert.equal(s.id, SAMPLE_LOG_ID);
  assert.equal(s.date, '2026-06-01');
  assert.equal(s.homeScore, '2');
  assert.deepEqual(s.photos, ['file:///a.jpg']);
  const none = sampleLog([], '', null, '2026-12-08');
  assert.equal(none.date, '2026-12-08');
  assert.deepEqual(none.photos, []);
  const unscored = sampleLog([{ date: '2026-07-01', home: '수원 FC', away: '화성 FC', homeScore: null, awayScore: null, stadium: 's' }], '화성 FC', null, '2026-12-08');
  assert.deepEqual([unscored.homeScore, unscored.awayScore], ['1', '2']);
  const self = sampleLog([], '화성 FC', null, '2026-12-08');
  assert.notEqual(self.homeTeam, self.awayTeam);
});

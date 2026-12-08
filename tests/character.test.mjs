import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countedLogs, earnings, earningsGained, levelFor, moodFor, defaultAnimal,
  closetCatalog, normalizeCloset, balanceOf, itemStatus, buyItem, toggleEquip, lookFor, POINTS,
} from '../utils/characterPoints.js';
import { characterSvg, jerseyIconSvg, ANIMAL_KEYS } from '../utils/characterArt.js';

const TODAY = '2026-06-01';
const log = (id, date, home, away, hs, as, extra = {}) => ({ id, date, homeTeam: home, awayTeam: away, homeScore: String(hs), awayScore: String(as), stadium: `${home} 구장`, photos: [], review: '', ...extra });
const outcome = (l, my) => {
  const h = +l.homeScore, a = +l.awayScore;
  if (h === a) return '무';
  const iAmHome = l.homeTeam === my;
  return (h > a) === iAmHome ? '승' : '패';
};

test('counts one entry per match and skips future dates', () => {
  const logs = [
    log(1, '2026-05-01', 'A', 'B', 1, 0),
    log(2, '2026-05-01', 'B', 'A', 1, 0), // same match, teams swapped
    log(3, '2026-07-01', 'A', 'C', 1, 0), // not played yet
    log(4, '2026-05-10', 'C', 'A', 0, 0),
  ];
  assert.deepEqual(countedLogs(logs, TODAY).map((l) => l.id), [1, 4]);
});

test('earnings add diary, detail, new stadium and achievement points', () => {
  const logs = [
    log(1, '2026-05-01', 'A', 'B', 1, 0, { review: '좋았다' }),
    log(2, '2026-05-08', 'A', 'C', 1, 0, { photos: ['x.jpg'] }),
    log(3, '2026-05-15', 'D', 'A', 1, 0),
  ];
  const e = earnings(logs, TODAY, 2);
  const by = Object.fromEntries(e.rows.map((r) => [r.key, r.amount]));
  assert.equal(by.diary, 3 * POINTS.diary);
  assert.equal(by.detail, 2 * POINTS.detail);
  assert.equal(by.newStadium, 2 * POINTS.newStadium); // A 구장, D 구장
  assert.equal(by.achievement, 2 * POINTS.achievement);
  assert.equal(e.xp, 3);
  assert.equal(e.total, 300 + 60 + 200 + 100);
});

test('earningsGained lists only what went up', () => {
  const before = earnings([log(1, '2026-05-01', 'A', 'B', 1, 0)], TODAY, 0);
  const after = earnings([log(1, '2026-05-01', 'A', 'B', 1, 0), log(2, '2026-05-02', 'C', 'A', 0, 1, { review: 'x' })], TODAY, 1);
  const g = earningsGained(before, after);
  assert.deepEqual(g.rows.map((r) => [r.key, r.amount]), [['diary', 100], ['detail', 30], ['newStadium', 100], ['achievement', 50]]);
  assert.equal(g.total, 280);
});

test('editing an entry without new info gains nothing', () => {
  const a = earnings([log(1, '2026-05-01', 'A', 'B', 1, 0)], TODAY, 0);
  assert.equal(earningsGained(a, a).total, 0);
});

test('levels follow the xp table', () => {
  assert.equal(levelFor(0).level, 1);
  assert.equal(levelFor(1).level, 2);
  const l4 = levelFor(6);
  assert.equal(l4.level, 4);
  assert.equal(l4.toNext, 2);
  assert.ok(l4.progress > 0 && l4.progress < 1);
  assert.equal(levelFor(99).next, null);
});

test('mood comes from the latest match; three losses bring rain', () => {
  const my = 'A';
  assert.equal(moodFor([], my, TODAY, outcome).mood, 'idle');
  const win = [log(1, '2026-05-01', 'A', 'B', 2, 0)];
  assert.equal(moodFor(win, my, TODAY, outcome).mood, 'win');
  const losses = [log(1, '2026-05-01', 'A', 'B', 0, 1), log(2, '2026-05-02', 'A', 'C', 0, 1), log(3, '2026-05-03', 'A', 'D', 0, 2)];
  const m = moodFor(losses, my, TODAY, outcome);
  assert.equal(m.mood, 'lose');
  assert.equal(m.rain, true);
  assert.equal(moodFor(losses.slice(1), my, TODAY, outcome).rain, false);
});

test('default animal follows the club, tiger otherwise', () => {
  assert.equal(defaultAnimal('울산 HD FC'), 'tiger');
  assert.equal(defaultAnimal('인천 유나이티드 FC'), 'seal');
  assert.equal(defaultAnimal('FC 서울'), 'tiger');
  assert.equal(defaultAnimal(''), 'tiger');
});

test('buying spends points, wears the item and respects locks', () => {
  const cat = closetCatalog(['#002D62', '#FDB813']);
  const away = cat.find((i) => i.id === 'jersey_away');
  const sash = cat.find((i) => i.id === 'jersey_sash');
  let c = normalizeCloset(null);
  assert.equal(itemStatus(away, c, 100, 1), 'short');
  const r = buyItem(c, away, 400, 1);
  assert.ok(r.ok);
  c = r.closet;
  assert.equal(c.spent, 300);
  assert.equal(c.equipped.jersey, 'jersey_away');
  assert.equal(balanceOf(400, c), 100);
  assert.equal(itemStatus(sash, c, 1000, 5), 'locked');
  assert.equal(itemStatus(sash, c, 0, 6), 'buyable'); // free level reward
  assert.equal(buyItem(c, away, 1000, 1).ok, false); // already owned
});

test('toggling takes accessories off but keeps a jersey on', () => {
  const cat = closetCatalog(['#002D62', '#FDB813']);
  const scarf = cat.find((i) => i.id === 'scarf_team');
  const home = cat.find((i) => i.id === 'jersey_home');
  let c = buyItem(normalizeCloset(null), scarf, 500, 1).closet;
  assert.equal(c.equipped.scarf, 'scarf_team');
  c = toggleEquip(c, scarf);
  assert.equal(c.equipped.scarf, null);
  assert.equal(toggleEquip(c, home).equipped.jersey, 'jersey_home');
});

test('balance never goes below zero after deleting entries', () => {
  assert.equal(balanceOf(100, { spent: 300 }), 0);
});

test('normalizeCloset repairs bad saved data', () => {
  const c = normalizeCloset({ owned: 'x', spent: -5, equipped: { hat: 'hat_team' } });
  assert.deepEqual(c.owned, ['jersey_home']);
  assert.equal(c.spent, 0);
  assert.equal(c.equipped.jersey, 'jersey_home');
  assert.equal(c.equipped.hat, 'hat_team');
});

test('lookFor builds drawing options from the closet', () => {
  const cat = closetCatalog(['#002D62', '#FDB813']);
  const look = lookFor({ ...normalizeCloset(null), equipped: { jersey: 'jersey_stripes', scarf: 'scarf_team', hat: null, bg: 'bg_stadium' } }, cat, '인천 유나이티드 FC');
  assert.equal(look.animal, 'seal');
  assert.equal(look.jersey.pattern, 'stripes');
  assert.deepEqual(look.scarf, ['#002D62', '#FDB813']);
  assert.equal(look.bg, 'stadium');
});

test('every animal draws for every mood with unique clip ids', () => {
  for (const animal of ANIMAL_KEYS) {
    for (const mood of ['idle', 'win', 'draw', 'lose']) {
      const svg = characterSvg({ animal, mood, rain: mood === 'lose', jersey: { colors: ['#000', '#fff', '#f00'], pattern: 'hoops' }, scarf: ['#000', '#fff'], hat: ['#000', '#fff'], bg: 'night', idPrefix: 'x' });
      assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
      assert.ok(!svg.includes('undefined') && !svg.includes('NaN'), `${animal}/${mood}`);
    }
  }
  assert.ok(jerseyIconSvg({ colors: ['#000', '#fff'], pattern: 'sash' }).includes('clipPath'));
});

test('merging two closets keeps every purchase and the newer outfit', async () => {
  const { mergeCloset, closetFromRow, sameCloset } = await import('../utils/characterPoints.js');
  const phone = { ...normalizeCloset(null), owned: ['jersey_home', 'hat_team'], equipped: { jersey: 'jersey_home', scarf: null, hat: 'hat_team', bg: null }, spent: 200, updatedAt: 100, animal: 'seal' };
  const server = closetFromRow({ user_id: 'u', animal: 'eagle', owned: ['jersey_home', 'jersey_away'], equipped: { jersey: 'jersey_away', scarf: null, hat: null, bg: null }, spent: 300, updated_at: new Date(200).toISOString() });
  const m = mergeCloset(phone, server);
  assert.deepEqual([...m.owned].sort(), ['hat_team', 'jersey_away', 'jersey_home']);
  assert.equal(m.spent, 300);
  assert.equal(m.animal, 'eagle');
  assert.equal(m.equipped.jersey, 'jersey_away');
  assert.ok(sameCloset(mergeCloset(m, server), m));
  assert.equal(closetFromRow(null), null);
});

test('a worn item that is not owned falls back after merging', async () => {
  const { mergeCloset } = await import('../utils/characterPoints.js');
  const a = { ...normalizeCloset(null), equipped: { jersey: 'jersey_sash', scarf: 'scarf_team', hat: null, bg: null }, updatedAt: 5 };
  const m = mergeCloset(a, normalizeCloset(null));
  assert.equal(m.equipped.jersey, 'jersey_home');
  assert.equal(m.equipped.scarf, null);
});

test('marking is bought once, then cleaned and shown on the look', async () => {
  const { buyMarking, setMarking, cleanMarking, MARKING } = await import('../utils/characterPoints.js');
  const cat = closetCatalog(['#002D62', '#FDB813']);
  let c = normalizeCloset(null);
  assert.equal(setMarking(c, { name: '주민규', number: 9 }), c); // not bought yet
  assert.equal(buyMarking(c, 100).ok, false);
  c = buyMarking(c, 1000).closet;
  assert.equal(c.spent, MARKING.price);
  c = setMarking(c, { name: ' 주민규<b> ', number: '009' });
  assert.deepEqual(c.marking, { name: '주민규b', number: '9' });
  assert.deepEqual(cleanMarking({ name: '아주아주긴이름입니다', number: '123' }), { name: '아주아주긴이', number: '12' });
  const stick = cat.find((i) => i.id === 'cheer_stick');
  const band = cat.find((i) => i.id === 'hat_band');
  c = buyItem(buyItem(c, stick, 5000, 1).closet, band, 5000, 1).closet;
  const look = lookFor(c, cat, '');
  assert.deepEqual(look.marking, { name: '주민규b', number: '9' });
  assert.equal(look.cheer.type, 'stick');
  assert.equal(look.hatStyle, 'band');
});

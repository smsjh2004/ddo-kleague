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
  assert.equal(defaultAnimal('강원 FC'), 'bear');
  assert.equal(defaultAnimal('대구 FC'), 'hedgehog');
  assert.equal(defaultAnimal('서울 이랜드 FC'), 'leopard');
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
  assert.deepEqual([...m.owned].sort(), ['animal_eagle', 'hat_team', 'jersey_away', 'jersey_home']);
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

test('each new marking costs points, then is cleaned and shown on the look', async () => {
  const { registerMarking, setMarking, cleanMarking, MARKING } = await import('../utils/characterPoints.js');
  const cat = closetCatalog(['#002D62', '#FDB813']);
  let c = normalizeCloset(null);
  assert.equal(setMarking(c, { name: '주민규', number: 9 }), c); // not paid for
  assert.equal(registerMarking(c, { name: '주민규', number: 9 }, 100).reason, 'short');
  assert.equal(registerMarking(c, { name: ' ', number: '' }, 1000).reason, 'blank');
  const r = registerMarking(c, { name: ' 주민규<b> ', number: '009' }, 1000);
  assert.equal(r.paid, MARKING.price);
  c = r.closet;
  assert.equal(c.spent, MARKING.price);
  assert.deepEqual(c.marking, { name: '주민규b', number: '9' });
  assert.deepEqual(cleanMarking({ name: '아주아주긴이름입니다', number: '123' }), { name: '아주아주긴이', number: '12' });
  const stick = cat.find((i) => i.id === 'cheer_stick');
  const band = cat.find((i) => i.id === 'hat_band');
  c = buyItem(buyItem(c, stick, 5000, 1).closet, band, 5000, 1).closet;
  const look = lookFor(c, cat, '');
  assert.deepEqual(look.marking, { name: '주민규b', number: '9' });
  assert.equal(look.cheer.type, 'stick');
  assert.equal(look.hatStyle, 'band');
  // a marking typed into the state without paying is not drawn
  assert.deepEqual(lookFor({ ...c, marking: { name: '공짜', number: '1' } }, cat, '').marking, { name: '', number: '' });
});

test('goods, bingo lines and ads add points', async () => {
  const { earnings, POINTS } = await import('../utils/characterPoints.js');
  const base = earnings([], '2026-12-08', 0).total;
  const more = earnings([], '2026-12-08', 0, { goods: 2, bingoLines: 1, adPoints: 100 });
  assert.equal(more.total - base, 2 * POINTS.goods + POINTS.bingoLine + 100);
  assert.equal(more.xp, 0);
});

test('paid markings stay and can be worn again for free', async () => {
  const cp = await import('../utils/characterPoints.js');
  let c = cp.normalizeCloset(null);
  c = cp.registerMarking(c, { name: '손흥민', number: '7' }, 5000).closet;
  c = cp.registerMarking(c, { name: '이강인', number: '18' }, 5000).closet;
  assert.equal(c.spent, 2 * cp.MARKING.price);
  const again = cp.registerMarking(c, { name: '손흥민', number: '7' }, 0);
  assert.equal(again.paid, 0);
  c = again.closet;
  assert.equal(c.spent, 2 * cp.MARKING.price);
  assert.deepEqual(c.savedMarkings, [{ name: '손흥민', number: '7' }, { name: '이강인', number: '18' }]);
  c = cp.setMarking(c, c.savedMarkings[1]);
  assert.ok(cp.isWornMarking(c, { name: '이강인', number: '18' }));
  c = cp.setMarking(c, { name: '', number: '' }); // take it off
  assert.deepEqual(c.marking, { name: '', number: '' });
  assert.equal(c.savedMarkings.length, 2);
  for (let i = 0; i < 60; i += 1) c = cp.registerMarking(c, { name: `p${i}`, number: String(i % 100) }, 1e9).closet;
  assert.equal(c.savedMarkings.length, cp.MAX_SAVED_MARKINGS);
  assert.equal(c.savedMarkings[0].name, 'p59');
});

test('the old one-off marking unlock keeps what was paid for', async () => {
  const cp = await import('../utils/characterPoints.js');
  // wearing a marking from the old unlock: it counts as paid
  const old = cp.normalizeCloset({ owned: ['jersey_home', 'marking'], marking: { name: 'Petrov', number: '9' } });
  assert.deepEqual(old.savedMarkings, [{ name: 'Petrov', number: '9' }]);
  assert.equal(cp.markingPrice(old), cp.MARKING.price);
  // unlocked but never saved one: the first is free
  const empty = cp.normalizeCloset({ owned: ['jersey_home', 'marking'] });
  assert.equal(cp.markingPrice(empty), 0);
  const r = cp.registerMarking(empty, { name: 'Son', number: '7' }, 0);
  assert.ok(r.ok);
  assert.equal(r.closet.spent, 0);
  assert.equal(cp.markingPrice(r.closet), cp.MARKING.price);
});

test('saved markings survive a merge from both copies', async () => {
  const cp = await import('../utils/characterPoints.js');
  const a = { ...cp.normalizeCloset({ savedMarkings: [{ name: 'A', number: '1' }] }), updatedAt: 1 };
  const b = { ...cp.normalizeCloset({ savedMarkings: [{ name: 'B', number: '2' }] }), updatedAt: 2 };
  assert.deepEqual(cp.mergeCloset(a, b).savedMarkings.map((m) => m.name), ['B', 'A']);
  assert.deepEqual(cp.closetFromRow({ user_id: 'u', marking: { name: 'C', number: '3', saved: [{ name: 'C', number: '3' }] } }).savedMarkings, [{ name: 'C', number: '3' }]);
});

test('ad rewards: five a day, 30 to 100 points each, merge keeps the total', async () => {
  const cp = await import('../utils/characterPoints.js');
  assert.equal(cp.adRewardAmount(0), 30);
  assert.equal(cp.adRewardAmount(0.999), 100);
  assert.equal(cp.adRewardAmount(0.5), 70);
  for (let i = 0; i < 50; i += 1) {
    const v = cp.adRewardAmount();
    assert.ok(v >= 30 && v <= 100 && v % 10 === 0, String(v));
  }
  let c = cp.normalizeCloset(null);
  let total = 0;
  for (let i = 0; i < 5; i += 1) {
    const r = cp.claimAd(c, '2026-12-08', i / 5);
    total += r.amount;
    c = r.closet;
  }
  assert.equal(cp.adsLeft(c, '2026-12-08'), 0);
  assert.equal(cp.claimAd(c, '2026-12-08').ok, false);
  assert.equal(c.ad.points, total);
  assert.equal(c.ad.watched, 5);
  assert.equal(cp.adsLeft(c, '2026-12-09'), 5);
  const next = cp.claimAd(c, '2026-12-09', 0).closet;
  assert.deepEqual(next.ad, { points: total + 30, watched: 6, day: '2026-12-09', count: 1 });
  assert.deepEqual(cp.mergeAd(c.ad, next.ad), next.ad);
  // Old rows had no `watched`: each ad then paid 50.
  assert.deepEqual(cp.cleanAd({ points: 150, day: '2026-12-08', count: 3 }), { points: 150, watched: 3, day: '2026-12-08', count: 3 });
  assert.equal(cp.sameCloset(c, next), false);
  const rows = cp.earnings([], '2026-12-09', 0, { adPoints: 250, adWatched: 4 }).rows;
  assert.deepEqual(rows.find((r) => r.key === 'ad'), { key: 'ad', label: '광고 보고 받기', count: 4, amount: 250 });
});

test('bingo lines count each board once', async () => {
  const { totalBingoLines, getBingoGrid } = await import('../constants/stadiumBingo.js');
  assert.equal(totalBingoLines([], '화성 FC'), 0);
  const row = getBingoGrid('k1', '화성 FC', 0).slice(0, 3).map((s) => ({ stadium: s.match[0] }));
  assert.equal(totalBingoLines(row, '화성 FC'), 1);
});

test('back view shows the marking name over the number', async () => {
  const { characterBackSvg, hasBackView, jerseyBackSvg } = await import('../utils/characterArt.js');
  const jersey = { colors: ['#1E4E9C', '#FFFFFF'], pattern: 'stripes' };
  const svg = characterBackSvg({ animal: 'tiger', jersey, marking: { name: 'Petrov', number: '9' } });
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('>PETROV<') && svg.includes('>9<'));
  assert.ok(svg.indexOf('>PETROV<') < svg.indexOf('>9<'));
  // no marking: a plain back, no text
  assert.ok(!characterBackSvg({ animal: 'tiger', jersey }).includes('<text'));
  // names are escaped
  assert.ok(characterBackSvg({ animal: 'tiger', jersey, marking: { name: '<b>', number: '' } }).includes('&lt;B&gt;'));
  // every animal has a back view; unknown ones fall back to the shirt alone
  for (const animal of ['tiger', 'eagle', 'seal', 'magpie', 'squirrel', 'dragon', 'bear', 'hedgehog', 'leopard']) {
    assert.equal(hasBackView(animal), true);
    const back = characterBackSvg({ animal, jersey, marking: { name: 'Son', number: '7' }, scarf: ['#f00'], hat: ['#00f'] });
    assert.ok(back.includes('>SON<') && back.includes('>7<'), animal);
  }
  assert.equal(characterBackSvg({ animal: 'unicorn', jersey }), null);
  assert.ok(jerseyBackSvg(jersey, { name: '이승우', number: '10' }).includes('>10<'));
});

test('every animal in the picker has a drawing, a back view and its own lines', async () => {
  const { ANIMALS, speechFor } = await import('../utils/characterPoints.js');
  const { hasBackView } = await import('../utils/characterArt.js');
  assert.deepEqual(ANIMALS.map((a) => a.key).sort(), [...ANIMAL_KEYS].sort());
  for (const { key } of ANIMALS) {
    assert.ok(hasBackView(key), key);
    if (key !== 'tiger') assert.notEqual(speechFor(key, 'win'), speechFor('tiger', 'win'), key);
  }
});

test('animals: tiger and the club animal are free, the rest are bought once', async () => {
  const cp = await import('../utils/characterPoints.js');
  const c = cp.normalizeCloset(null);
  const team = '대구 FC';
  assert.equal(cp.animalStatus(c, 'tiger', 0, team), 'free');
  assert.equal(cp.animalStatus(c, 'hedgehog', 0, team), 'free');
  assert.equal(cp.animalStatus(c, 'bear', 0, team), 'short');
  assert.equal(cp.animalStatus(c, 'bear', cp.ANIMAL_PRICE, team), 'buyable');
  // A locked animal cannot be picked.
  assert.equal(cp.chooseAnimal(c, 'bear', team), c);
  assert.equal(cp.chooseAnimal(c, 'hedgehog', team).animal, 'hedgehog');
  assert.equal(cp.buyAnimal(c, 'bear', 999, team).ok, false);
  const r = cp.buyAnimal(c, 'bear', 5000, team);
  assert.equal(r.status, 'bought');
  assert.equal(r.closet.animal, 'bear');
  assert.equal(r.closet.spent, cp.ANIMAL_PRICE);
  assert.ok(r.closet.owned.includes('animal_bear'));
  assert.equal(cp.animalStatus(r.closet, 'bear', 0, team), 'owned');
  // Buying again only switches; no second charge.
  const again = cp.buyAnimal({ ...r.closet, animal: 'tiger' }, 'bear', 5000, team);
  assert.equal(again.closet.spent, cp.ANIMAL_PRICE);
  assert.equal(again.closet.animal, 'bear');
  assert.equal(cp.buyAnimal(c, 'unicorn', 5000, team).ok, false);
  // Bought animals survive a merge with an older server copy.
  const server = cp.closetFromRow({ user_id: 'u', animal: null, owned: ['jersey_home'], equipped: {}, spent: 0, updated_at: new Date(1).toISOString() });
  assert.ok(cp.mergeCloset(r.closet, server).owned.includes('animal_bear'));
});

test('the animal already in use before prices stays unlocked', async () => {
  const cp = await import('../utils/characterPoints.js');
  const c = cp.normalizeCloset({ animal: 'leopard', owned: ['jersey_home'] });
  assert.ok(c.owned.includes('animal_leopard'));
  assert.equal(cp.animalStatus(c, 'leopard', 0, '울산 HD FC'), 'owned');
  assert.equal(cp.normalizeCloset({ animal: null }).owned.some((x) => x.startsWith('animal_')), false);
});

test('purchases made offline on two phones are both charged after a merge', async () => {
  const cp = await import('../utils/characterPoints.js');
  const team = '울산 HD FC';
  const catalog = cp.closetCatalog(['#1E4E9C', '#F6C343']);
  const jersey = catalog.find((i) => i.id === 'jersey_third');
  // Both phones start from the same synced copy with 200P already spent.
  const start = cp.closetFromRow({ user_id: 'u', animal: 'tiger', owned: ['jersey_home', 'hat_team'], equipped: {}, spent: 200, updated_at: new Date(1).toISOString() });
  assert.deepEqual(start.purchases, { [cp.BEFORE_KEY]: 200 });
  const a = cp.buyAnimal(start, 'bear', 5000, team).closet;
  const b = cp.buyItem(start, jersey, 5000, 1).closet;
  assert.equal(a.spent, 200 + cp.ANIMAL_PRICE);
  assert.equal(b.spent, 200 + jersey.price);
  const m = cp.mergeCloset(a, b);
  assert.equal(m.spent, 200 + cp.ANIMAL_PRICE + jersey.price);
  assert.equal(cp.mergeCloset(b, a).spent, m.spent);
  // Merging again changes nothing (no double charge).
  assert.equal(cp.mergeCloset(m, a).spent, m.spent);
  assert.ok(cp.sameCloset(cp.mergeCloset(m, b), m));
  // A new marking is a ledger entry too; wearing it again is free.
  const r = cp.registerMarking({ ...m, savedMarkings: [{ name: 'X', number: '1' }] }, { name: '이동경', number: '10' }, 5000);
  assert.equal(r.closet.purchases[cp.markingKey({ name: '이동경', number: '10' })], cp.MARKING.price);
  assert.equal(r.closet.spent, m.spent + cp.MARKING.price);
});

test('the purchase ledger survives storage and rejects junk', async () => {
  const cp = await import('../utils/characterPoints.js');
  const c = cp.normalizeCloset({ spent: 100, purchases: { _before: 100, hat_team: 200, bad: -5, x: 'a' } });
  assert.deepEqual(c.purchases, { _before: 100, hat_team: 200 });
  assert.equal(c.spent, 300);
  assert.deepEqual(cp.normalizeCloset(null).purchases, {});
  assert.equal(cp.normalizeCloset({}).spent, 0);
});

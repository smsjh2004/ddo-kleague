import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultCard, normalizeCard, addItem, moveItem, transformItem, raiseItem, removeItem, nextMood, MAX_STICKERS } from '../utils/stickerCard.js';
import { DECOR, ticketSvg, dateStampSvg, memoSvg, tapeSvg } from '../utils/stickerArt.js';

const log = { id: 'l1', date: '2026-05-17', homeTeam: '울산 HD FC', awayTeam: 'FC 서울', homeScore: '2', awayScore: '1', stadium: '문수축구경기장', photos: ['a.jpg'] };

test('a new card uses the photo and places the match stickers', () => {
  const c = defaultCard(log, 'win');
  assert.equal(c.frame, 'polaroid');
  assert.equal(c.photo, 0);
  assert.deepEqual(c.items.map((i) => i.type), ['ticket', 'date', 'character', 'heart', 'memo']);
  assert.equal(c.items.find((i) => i.type === 'character').mood, 'win');
  assert.equal(defaultCard({ ...log, photos: [], stadium: '' }, 'idle').frame, 'grid');
});

test('stickers move inside the card and keep sane sizes', () => {
  let c = defaultCard(log, 'idle');
  const id = c.items[0].id;
  c = moveItem(c, id, 5, -5);
  assert.deepEqual([c.items[0].x, c.items[0].y], [1, 0]);
  c = transformItem(c, id, 100, 370);
  assert.equal(c.items[0].scale, 4);
  assert.equal(c.items[0].rot, (-6 + 370) % 360);
  c = raiseItem(c, id);
  assert.equal(Math.max(...c.items.map((i) => i.z)), c.items[0].z);
  assert.equal(removeItem(c, id).items.length, c.items.length - 1);
});

test('the sticker count is capped', () => {
  let c = { frame: 'grid', photo: -1, items: [] };
  for (let i = 0; i < MAX_STICKERS + 5; i++) c = addItem(c, { type: 'star' });
  assert.equal(c.items.length, MAX_STICKERS);
});

test('broken saved cards are repaired', () => {
  const c = normalizeCard({ frame: 'nope', photo: 7, items: [{ type: 'star', x: 2, y: -1, scale: 99 }, null, { type: 'x' }] }, log, 'idle');
  assert.equal(c.frame, 'polaroid');
  assert.equal(c.photo, -1);
  assert.equal(c.items.length, 1);
  assert.deepEqual([c.items[0].x, c.items[0].y, c.items[0].scale], [1, 0, 4]);
  assert.equal(normalizeCard(null, log, 'idle').items.length, 5);
  assert.equal(nextMood('lose'), 'idle');
});

test('every sticker draws and escapes user text', () => {
  for (const d of DECOR) assert.ok(d.svg().startsWith('<svg'), d.key);
  assert.ok(ticketSvg(log).includes('울산 vs 서울'));
  assert.ok(dateStampSvg(log.date).includes('05.17'));
  assert.ok(memoSvg('<b>&').includes('&lt;b&gt;&amp;'));
  assert.ok(!tapeSvg().includes('undefined'));
});

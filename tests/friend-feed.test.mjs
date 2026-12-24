import test from 'node:test';
import assert from 'node:assert/strict';
import { daysAgoLabel } from '../utils/date.js';
import { friendLogOf, relationOf } from '../utils/friendLog.js';

test('feed dates are short and count calendar days', () => {
  const at = (value) => daysAgoLabel(value, '2027-03-10');
  assert.equal(at('2027-03-10'), '오늘');
  assert.equal(at('2027-03-09'), '어제');
  assert.equal(at('2027-03-04'), '6일 전');
  assert.equal(at('2027-03-03'), '1주 전');
  assert.equal(at('2027-02-11'), '3주 전');
  assert.equal(at('2027-02-10'), '2월 10일');
  assert.equal(at('2026-11-21'), '2026년 11월 21일');
  assert.equal(at('2027-03-12'), '3월 12일');
  assert.equal(daysAgoLabel(null), '');
});

test('a friend log keeps every photo, and old rows keep their one', () => {
  assert.deepEqual(friendLogOf({ photo_url: 'a', photo_urls: ['a', 'b'] }).photos, ['a', 'b']);
  assert.deepEqual(friendLogOf({ photo_url: 'a', photo_urls: null }).photos, ['a']);
  const none = friendLogOf({ photo_url: null });
  assert.deepEqual([none.photo, none.photos], [null, []]);
});

test('a searched person shows how we are already linked', () => {
  const row = (requester_id, status) => ({ requester_id, status });
  assert.equal(relationOf([], 'me'), 'none');
  assert.equal(relationOf([row('me', 'pending')], 'me'), 'sent');
  assert.equal(relationOf([row('them', 'pending')], 'me'), 'received');
  assert.equal(relationOf([row('me', 'accepted')], 'me'), 'friend');
  assert.equal(relationOf([row('them', 'accepted')], 'me'), 'friend');
  // Both asked at the same moment and one was accepted.
  assert.equal(relationOf([row('me', 'pending'), row('them', 'accepted')], 'me'), 'friend');
});

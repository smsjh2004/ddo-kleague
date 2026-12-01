import test from 'node:test';
import assert from 'node:assert/strict';
import { toStored, fileName, signDeep, storeAll, isLocalUri } from '../utils/photoRefs.js';

const signed = 'https://x.supabase.co/storage/v1/object/sign/photos/u/logs/1/a.jpg?token=abc';

test('a signed URL is written back as its storage ref', () => {
  assert.equal(toStored(signed), 'storage:u/logs/1/a.jpg');
  assert.equal(toStored('https://k.kakaocdn.net/p.jpg'), 'https://k.kakaocdn.net/p.jpg');
  assert.equal(toStored(null), null);
});

test('only device files count as local', () => {
  assert.ok(isLocalUri('file:///data/a.jpg'));
  assert.ok(isLocalUri('content://media/1'));
  assert.ok(!isLocalUri(signed));
  assert.ok(!isLocalUri('storage:u/a.jpg'));
});

test('the same local file always gets the same safe name', () => {
  assert.equal(fileName('file:///c/ImagePicker/AB-12_x.jpeg'), 'AB-12_x.jpg');
  assert.equal(fileName('file:///c/%EC%82%AC%EC%A7%84.png'), 'photo.jpg');
});

test('refs anywhere in a response are signed, once per path', async () => {
  const asked = [];
  const out = await signDeep(
    [{ photo_url: 'storage:a', photo_urls: ['storage:a', 'storage:b'], author: { avatar_url: 'storage:c' }, n: 1, x: null }],
    async (paths) => { asked.push(...paths); return { a: 'A', c: 'C' }; },
  );
  assert.deepEqual(asked, ['a', 'b', 'c']);
  assert.deepEqual(out, [{ photo_url: 'A', photo_urls: ['A', 'storage:b'], author: { avatar_url: 'C' }, n: 1, x: null }]);
});

test('a signing failure leaves the data as it was', async () => {
  const data = { photo_url: 'storage:a' };
  assert.deepEqual(await signDeep(data, async () => { throw new Error('offline'); }), data);
});

test('a failed upload keeps that photo and still stores the others', async () => {
  const { stored, error } = await storeAll(
    ['file:///ok.jpg', 'file:///bad.jpg', signed, 'file:///elsewhere.jpg'],
    async (uri) => {
      if (uri.includes('bad')) throw new Error('offline');
      return uri.includes('elsewhere') ? null : 'storage:ok';
    },
  );
  assert.deepEqual(stored, ['storage:ok', 'file:///bad.jpg', 'storage:u/logs/1/a.jpg', 'file:///elsewhere.jpg']);
  assert.equal(error.message, 'offline');
});

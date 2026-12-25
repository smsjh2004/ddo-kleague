import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { newId } from '../utils/ids.js';
import { createTurns } from '../utils/modalTurns.js';
import { currentLocalUri } from '../utils/photoRefs.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

test('ids made in the same millisecond differ, and keep their prefix', () => {
  const ids = Array.from({ length: 5000 }, () => newId('exp-'));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => /^exp-\d+-[a-z0-9]{10}$/.test(id)));
});

test('no screen makes a row id from the time alone', () => {
  for (const file of readdirSync(new URL('../screens', import.meta.url))) {
    assert.doesNotMatch(read(`screens/${file}`), /(\bid|newId): [^\n]*Date\.now\(\)(\.toString\(\)|,| \+ '-' \+ i)/, file);
  }
});

test('modals of one screen open one after another', async () => {
  const enter = createTurns(20);
  const log = [];
  const leaveA = enter(() => log.push('a'));
  const leaveB = enter(() => log.push('b'));
  enter(() => log.push('c'));
  assert.deepEqual(log, ['a']);
  leaveB(); // closed before it ever opened
  leaveA();
  leaveA(); // twice does nothing more
  assert.deepEqual(log, ['a']); // still closing
  await wait(40);
  assert.deepEqual(log, ['a', 'c']);
});

test('a modal opens at once when nothing is up', async () => {
  const enter = createTurns(10);
  const log = [];
  enter(() => log.push('a'))();
  await wait(30);
  enter(() => log.push('b'));
  assert.deepEqual(log, ['a', 'b']);
});

test('a kept photo is found again after iOS moves the app folder', () => {
  const now = 'file:///var/mobile/Containers/Data/Application/NEW/Documents/';
  const old = 'file:///var/mobile/Containers/Data/Application/OLD/Documents/photos/a_1.jpg';
  assert.equal(currentLocalUri(old, now), `${now}photos/a_1.jpg`);
  assert.equal(currentLocalUri(`${now}photos/a_1.jpg`, now), `${now}photos/a_1.jpg`);
  for (const other of ['file:///data/user/0/com.x/files/photos/a.jpg', 'content://media/1', 'storage:u/logs/1/a.jpg', null]) {
    assert.equal(currentLocalUri(other, now), other);
  }
});

test('text inputs stay above the iOS keyboard', () => {
  assert.doesNotMatch(read('components/KeyboardSpace.js'), /=== 'android'/);
  for (const name of ['DiaryWrite', 'Friends', 'Onboarding', 'ProfileEdit', 'Closet']) {
    assert.match(read(`screens/${name}Screen.js`), /<ScrollView automaticallyAdjustKeyboardInsets /, name);
  }
});

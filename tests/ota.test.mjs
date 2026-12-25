import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nativeHash, versions } from '../scripts/native-lock.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('native code changes come with a new runtime version', () => {
  const { app, android, lock } = versions();
  assert.equal(app, lock.runtimeVersion);
  assert.equal(android, lock.runtimeVersion);
  assert.equal(nativeHash(), lock.hash, 'Native code changed: run `npm run native:bump`, then make a store build.');
});

test('store and test builds listen to their own update channel', () => {
  const { build } = JSON.parse(read('eas.json'));
  assert.equal(build.preview.channel, 'preview');
  assert.equal(build.production.channel, 'production');
  const url = JSON.parse(read('app.json')).expo.updates.url;
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.ok(manifest.includes(`EXPO_UPDATE_URL" android:value="${url}"`));
  assert.ok(manifest.includes('expo.modules.updates.ENABLED" android:value="true"'));
});

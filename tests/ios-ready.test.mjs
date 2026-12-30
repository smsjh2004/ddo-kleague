import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateKeyPairSync, verify } from 'node:crypto';
import { usesApple } from '../utils/appleAccount.js';
import { clientSecret, revokeApple } from '../supabase/functions/delete-account/apple.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const { expo } = JSON.parse(read('app.json'));

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const config = {
  teamId: 'TEAM', keyId: 'KEY', clientId: 'com.kleaguediary.app',
  privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }),
};

test('the Apple client secret is a valid ES256 token, also from a one-line key', async () => {
  for (const key of [config.privateKey, config.privateKey.replace(/\n/g, '\\n')]) {
    const [head, body, signature] = (await clientSecret({ ...config, privateKey: key }, 1000000)).split('.');
    const part = (value) => JSON.parse(Buffer.from(value, 'base64url'));
    assert.deepEqual(part(head), { alg: 'ES256', kid: 'KEY' });
    assert.deepEqual(part(body), { iss: 'TEAM', iat: 1000, exp: 1300, aud: 'https://appleid.apple.com', sub: 'com.kleaguediary.app' });
    assert.ok(verify('sha256', Buffer.from(`${head}.${body}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
  }
});

test('leaving exchanges the code once and revokes the token it gives', async () => {
  const calls = [];
  await revokeApple('one-time', config, async (url, { body }) => {
    calls.push([url, body.get('code') || body.get('token')]);
    return Response.json({ refresh_token: 'refresh' });
  });
  assert.deepEqual(calls, [['https://appleid.apple.com/auth/token', 'one-time'], ['https://appleid.apple.com/auth/revoke', 'refresh']]);
  await assert.rejects(revokeApple('used', config, async () => new Response('{}', { status: 400 })), /answered 400/);
});

test('the account is deleted before Apple is asked, and Apple cannot fail it', () => {
  const source = read('supabase/functions/delete-account/index.ts');
  assert.ok(source.indexOf('deleteUser(user.id)') < source.indexOf('await revokeApple('));
  assert.match(source.slice(source.indexOf('await revokeApple(')), /catch \(e\) \{\n\s+console\.error/);
  assert.ok(source.includes(`APPLE_CLIENT_ID = '${expo.ios.bundleIdentifier}'`));
});

test('only accounts with an Apple login are asked to confirm with Apple', () => {
  assert.equal(usesApple({ app_metadata: { provider: 'apple' } }), true);
  assert.equal(usesApple({ app_metadata: { provider: 'kakao', providers: ['kakao', 'apple'] } }), true);
  assert.equal(usesApple({ app_metadata: { provider: 'kakao', providers: ['kakao'] } }), false);
  assert.equal(usesApple(undefined), false);
});

test('Android and web never load the Apple package', () => {
  assert.doesNotMatch(read('utils/appleAuth.js'), /^import/m);
  const names = (file) => [...read(file).matchAll(/^export (?:async )?(?:const|function) (\w+)/gm)].map((m) => m[1]).sort();
  assert.deepEqual(names('utils/appleAuth.js'), names('utils/appleAuth.ios.js'));
});

test('the iOS ad app and ad units are both test ids or both real', () => {
  const plugin = expo.plugins.find((p) => p[0] === 'react-native-google-mobile-ads/app.plugin.js')[1];
  const testApp = plugin.iosAppId.startsWith('ca-app-pub-3940256099942544~');
  assert.equal(/^ {2}ios: TEST_UNITS,$/m.test(read('utils/ads.js')), testApp);
});

test('every ad id belongs to one AdMob account, and Android has the same app id in both places', () => {
  const plugin = expo.plugins.find((p) => p[0] === 'react-native-google-mobile-ads/app.plugin.js')[1];
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.ok(manifest.includes(`android:value="${plugin.androidAppId}"`));
  const units = read('utils/ads.js').match(/ca-app-pub-\d+\/\d+/g);
  assert.equal(new Set(units).size, 6);
  const accounts = [plugin.androidAppId, plugin.iosAppId, ...units].map((id) => id.match(/pub-(\d+)/)[1]);
  assert.equal(new Set(accounts).size, 1);
});

test('iPhone hides the premium row while premium does not work yet', () => {
  assert.match(read('screens/SettingsScreen.js'), /\{\(PREMIUM_ENABLED \|\| Platform\.OS !== 'ios'\) && \(\n\s+<>\n\s+<Text[^\n]+프리미엄</);
});

test('the App Store text fits, names both logins and no other store', () => {
  const { apple } = JSON.parse(read('store/app-store.json'));
  const ko = apple.info.ko;
  assert.equal(apple.version, expo.version);
  assert.ok(ko.title.length <= 30 && ko.subtitle.length <= 30 && ko.keywords.join(',').length <= 100);
  assert.match(ko.description, /카카오나 Apple/);
  assert.match(ko.description, /비공식 팬 앱/);
  assert.doesNotMatch(JSON.stringify(ko), /Google|Android|안드로이드/);
});

// The iPhone keyboard rewrites a word when the field loses focus: the nickname "Ts" became "Take".
test('fields for names and codes keep what was typed', () => {
  let found = 0;
  for (const file of ['Closet', 'DiaryWrite', 'Friends', 'Onboarding', 'ProfileEdit'].map((n) => `screens/${n}Screen.js`).concat('screens/GoodsModal.js')) {
    for (const [input] of read(file).matchAll(/<TextInput[\s\S]*?\n\s*\/>/g)) {
      if (!/(placeholder|accessibilityLabel)="[^"]*(이름|닉네임|친구코드|경기장)"/.test(input)) continue;
      found += 1;
      assert.match(input, /autoCorrect=\{false\}/, `${file}: ${input.slice(0, 200)}`);
    }
  }
  assert.equal(found, 9);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('every login the screen offers has a sign-in call and a consent button', () => {
  const screen = read('screens/LoginScreen.js');
  const offered = [...screen.matchAll(/ask\('(\w+)'\)/g)].map((m) => m[1]).sort();
  assert.deepEqual(offered, ['apple', 'google', 'kakao']);
  const calls = screen.match(/const SIGN_IN = \{(.+)\}/)[1];
  const consent = read('components/ConsentSheet.js').match(/const LOGINS = \{([\s\S]+?)\n\};/)[1];
  offered.forEach((key) => {
    assert.match(calls, new RegExp(`\\b${key}:`));
    assert.match(consent, new RegExp(`\\b${key}:`));
  });
});

test('Google and Kakao share one login path, each with its own provider', () => {
  const source = read('utils/auth.js');
  assert.match(source, /signInWithKakao = .+openWebLogin\('kakao'\)/);
  assert.match(source, /signInWithGoogle = .+openWebLogin\('google'\)/);
});

test('the terms and the privacy policy name every login', () => {
  for (const file of ['서비스이용약관', '개인정보처리방침']) assert.match(read(`legal/${file}.md`), /카카오, Google 또는 Apple/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { build } = createRequire(import.meta.url)('../scripts/build-legal.js');
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('the app and web copies match legal/*.md (npm run legal)', () => {
  Object.entries(build()).forEach(([file, text]) => assert.equal(read(file), text, file));
});

test('the consent version is the effective date of both documents', () => {
  const version = read('utils/consent.js').match(/LEGAL_VERSION = '(.+)'/)[1];
  const [y, m, d] = version.split('-').map(Number);
  ['개인정보처리방침', '서비스이용약관'].forEach((name) => assert.ok(read(`legal/${name}.md`).includes(`${y}년 ${m}월 ${d}일`), name));
});

test('notices are complete and newest first', () => {
  const list = JSON.parse(read('docs/notices.json'));
  list.forEach((n) => ['id', 'date', 'title', 'body'].forEach((k) => assert.ok(n[k])));
  assert.deepEqual(list.map((n) => n.date), list.map((n) => n.date).sort().reverse());
});

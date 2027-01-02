import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { noticeBlocks } from '../utils/noticeText.js';
import { installedNotices, skipUpdateNews, tellUpdateNews } from '../utils/updateNews.js';

const notice = (id, update) => ({ id, date: '2027-01-02', title: id, body: `${id} 내용`, ...(update && { update }) });
const V1 = [notice('terms'), notice('v1', true)];
const V2 = [notice('v2', true), ...V1];

function phone() {
  const saved = {};
  const alerts = [];
  let opened = 0;
  const store = { getItem: async (key, fallback) => saved[key] ?? fallback, setItem: async (key, value) => { saved[key] = value; } };
  return {
    alerts,
    opened: () => opened,
    signedOut: (bundled) => skipUpdateNews(bundled, store),
    open: (bundled) => tellUpdateNews(bundled, store, (...args) => alerts.push(args), () => { opened++; }),
  };
}

test('each update is told once', async () => {
  const p = phone();
  assert.equal(await p.open(V1), true);
  assert.equal(await p.open(V1), false);
  assert.equal(await p.open(V2), true);
  assert.equal(await p.open(V2), false);
  assert.equal(p.alerts.length, 2);
});

test('a new install is not told about an update until the next one', async () => {
  const p = phone();
  await p.signedOut(V1);
  assert.equal(await p.open(V1), false);
  assert.equal(await p.open(V2), true);
});

test('only 공지사항 보기 opens the notices', async () => {
  const p = phone();
  await p.open(V1);
  const [read, close] = p.alerts[0][2];
  close.onPress?.();
  assert.equal(p.opened(), 0);
  read.onPress();
  assert.equal(p.opened(), 1);
});

test('an ordinary notice opens no dialog', async () => {
  assert.equal(await phone().open([notice('terms')]), false);
});

test('an update not installed yet is left out of the notices', () => {
  const web = [notice('v3', true), notice('terms2'), ...V2];
  assert.deepEqual(installedNotices(web, V2).map((n) => n.id), ['terms2', 'v2', 'terms', 'v1']);
});

test('a notice splits into paragraphs and headed lists', () => {
  assert.deepEqual(noticeBlocks('안내예요.\n\n바뀌는 내용\n- 하나\n- 둘\n\n끝이에요.'), [
    { text: '안내예요.' }, { heading: '바뀌는 내용', items: ['하나', '둘'] }, { text: '끝이에요.' },
  ]);
});

test('every change in an update notice has a kind', () => {
  const list = JSON.parse(readFileSync(new URL('../docs/notices.json', import.meta.url), 'utf8'));
  const updates = list.filter((n) => n.update);
  assert.ok(updates.length > 0);
  const kinds = ['새 기능', '개선', '수정'];
  updates.forEach((n) => noticeBlocks(n.body).forEach((block) => assert.ok(kinds.includes(block.heading), `${n.id}: ${block.heading || block.text}`)));
});

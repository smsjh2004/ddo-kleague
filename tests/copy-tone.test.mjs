import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const files = ['App.js', ...['screens', 'components', 'utils', 'hooks', 'constants'].flatMap((dir) => (
  readdirSync(new URL(dir, root), { recursive: true }).filter((f) => f.endsWith('.js') && f !== 'legal.js').map((f) => `${dir}/${f}`)
))];

const RULES = [
  [/습니다|습니까|하시겠/, '해요체로 써요'],
  [/[가-힣](주세요|보세요)/, "'주세요', '보세요' 앞을 띄어 써요"],
  [/K리그 [12]/, 'K리그1, K리그2로 붙여 써요'],
];

test('the app speaks in one tone', () => {
  const found = files.flatMap((file) => readFileSync(new URL(file, root), 'utf8').split('\n').flatMap((line, i) => (
    RULES.filter(([pattern]) => pattern.test(line)).map(([, why]) => `${file}:${i + 1} ${why}`)
  )));
  assert.deepEqual(found, []);
});

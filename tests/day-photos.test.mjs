import test from 'node:test';
import assert from 'node:assert/strict';
import { dayRange } from '../utils/date.js';

test('a day runs from local midnight to the next one', () => {
  const { start, end } = dayRange('2025-03-31');
  assert.equal(start, new Date(2025, 2, 31).getTime());
  assert.equal(end, new Date(2025, 3, 1).getTime());
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { flipPlan } from '../utils/stampFlip.js';

test('tickets are stamped in order, each turn no slower than the one before', () => {
  for (const n of [1, 2, 6, 11, 40, 60]) {
    const { turns, end } = flipPlan(n);
    assert.equal(turns.length, n);
    turns.forEach((t, i) => {
      assert.ok(t.start < t.land && t.land < t.leave, `${n}: turn ${i}`);
      if (i > 0) assert.ok(t.length <= turns[i - 1].length && t.start > turns[i - 1].land, `${n}: turn ${i} follows`);
    });
    assert.ok(end > turns[n - 1].land && end < 6500, `${n} ends at ${end}`);
  }
});

test('more games go faster', () => {
  const average = (n) => flipPlan(n).turns.reduce((sum, t) => sum + t.length, 0) / n;
  assert.ok(average(3) > average(8) && average(8) > average(20) && average(20) > average(40));
});

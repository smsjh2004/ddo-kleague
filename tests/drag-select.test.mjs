import test from 'node:test';
import assert from 'node:assert/strict';
import { edgeSpeed, pickRange, rowAt } from '../utils/dragSelect.js';

const rows = [{ id: 'a', top: 40 }, { id: 'b', top: 104 }, { id: 'c', top: 213 }, { id: 'd', top: 277 }];

test('the row under the finger, also past either end', () => {
  assert.deepEqual([-50, 41, 103, 104, 200, 213, 9999].map((y) => rowAt(rows, y)), [0, 0, 0, 1, 1, 2, 3]);
});

test('dragging picks every row on the way and gives them back on the way back', () => {
  const base = new Set(['d', 'x']);
  assert.deepEqual([...pickRange(base, rows, 0, 2, true)].sort(), ['a', 'b', 'c', 'd', 'x']);
  assert.deepEqual([...pickRange(base, rows, 0, 0, true)].sort(), ['a', 'd', 'x']);
  assert.deepEqual([...pickRange(base, rows, 3, 1, true)].sort(), ['b', 'c', 'd', 'x']);
  assert.deepEqual([...base], ['d', 'x']);
});

test('starting on a picked row clears instead', () => {
  assert.deepEqual([...pickRange(new Set(['a', 'b', 'd']), rows, 0, 2, false)], ['d']);
});

test('the list scrolls only near its edges', () => {
  assert.equal(edgeSpeed(300, 600), 0);
  assert.ok(edgeSpeed(20, 600) < edgeSpeed(80, 600) && edgeSpeed(80, 600) < 0);
  assert.ok(edgeSpeed(590, 600) > edgeSpeed(520, 600) && edgeSpeed(520, 600) > 0);
  assert.equal(edgeSpeed(900, 600), edgeSpeed(600, 600));
});

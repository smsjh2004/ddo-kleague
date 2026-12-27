import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createOutbox } from '../utils/outbox.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
console.warn = () => {};

test('a tap in a sheet header is not taken for a drag', () => {
  const source = read('hooks/useSwipeDismissModal.js');
  const rule = source.match(/onMoveShouldSetPanResponder: (\(.*?\) => .*),\r?\n/)[1];
  const drags = new Function(`return ${rule}`)();
  assert.equal(drags(null, { dx: 1, dy: 3 }), false);
  assert.equal(drags(null, { dx: 30, dy: 12 }), false);
  assert.equal(drags(null, { dx: 2, dy: 12 }), true);
});

test('평가 안 함 is saved as no score, and no score opens as 평가 안 함', () => {
  const source = read('screens/DiaryWriteScreen.js');
  assert.match(source, /refereeScore: refereeSkipped \? null : refereeScore/);
  assert.match(source, /setRefereeSkipped\(editLogData\.refereeScore === null\)/);
  assert.match(source, /setRefereeScore\(editLogData\.refereeScore \?\? 50\)/);
});

test('a name the server has no column for waits, and holds nothing else up', async () => {
  let column = false;
  const sent = [];
  const box = createOutbox({
    load: async () => [],
    save: async () => {},
    send: async (op) => {
      if (op.item.refereeName && !column) throw Object.assign(new Error('no column'), { code: '42703' });
      sent.push(op.id);
    },
  });
  await box.push({ type: 'upsertLog', id: '1', item: { id: '1', refereeName: '김심판' } }, { type: 'upsertLog', id: '2', item: { id: '2' } });
  await box.flush();
  assert.deepEqual(sent, ['2']);
  assert.equal(box.pending().length, 1);
  column = true;
  await box.flush();
  assert.deepEqual(sent, ['2', '1']);
  assert.equal(box.pending().length, 0);
});

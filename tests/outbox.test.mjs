import test from 'node:test';
import assert from 'node:assert/strict';
import { createOutbox, addOp, applyOps } from '../utils/outbox.js';

console.warn = () => {};

const log = (id, extra = {}) => ({ type: 'upsertLog', id, item: { id, ...extra } });
const expense = (id, matchId) => ({ type: 'upsertExpense', id, item: { id, matchId } });
const offline = () => Object.assign(new Error('Network request failed'), { code: '' });

// A device (disk survives restarts) and a server that can be unreachable.
function world() {
  const state = { online: true, disk: [], sent: [], reject: new Set() };
  state.open = () => createOutbox({
    load: async () => structuredClone(state.disk),
    save: async (ops) => { state.disk = structuredClone(ops); },
    send: async (op) => {
      if (!state.online) throw offline();
      if (state.reject.has(op.id)) throw Object.assign(new Error('rejected'), { code: '23503' });
      state.sent.push(`${op.type}:${op.id}`);
    },
  });
  return state;
}

test('an offline entry survives an app restart and an empty server list', async () => {
  const w = world();
  w.online = false;
  const first = w.open();
  await first.push(log('1', { review: 'at the stadium' }));
  await first.flush();
  await first.stop();

  const second = w.open();
  await second.flush();
  assert.deepEqual(applyOps('logs', [], second.pending()), [{ id: '1', review: 'at the stadium' }]);

  w.online = true;
  await second.flush();
  assert.deepEqual(w.sent, ['upsertLog:1']);
  assert.deepEqual(second.pending(), []);
  assert.deepEqual(w.disk, []);
});

test('the change is on the device before push resolves', async () => {
  const w = world();
  w.online = false;
  const box = w.open();
  await box.push(log('1'));
  assert.equal(w.disk.length, 1);
});

test('a rejected row is kept and does not block the rest', async () => {
  const w = world();
  w.reject.add('bad');
  const box = w.open();
  await box.push(log('bad'), log('good'));
  await box.flush();
  assert.deepEqual(w.sent, ['upsertLog:good']);
  assert.deepEqual(box.pending().map((o) => o.id), ['bad']);
});

test('being offline stops at the first op so order is preserved', async () => {
  const w = world();
  w.online = false;
  const box = w.open();
  await box.push(log('1'), expense('e', '1'));
  await box.flush();
  w.online = true;
  await box.flush();
  assert.deepEqual(w.sent, ['upsertLog:1', 'upsertExpense:e']);
});

test('an edit made while the older version is being sent is not dropped', async () => {
  let release;
  const sent = [];
  const box = createOutbox({
    load: async () => [],
    save: async () => {},
    send: (op) => new Promise((resolve) => {
      sent.push(op.item.v);
      if (op.item.v === 1) release = resolve;
      else resolve();
    }),
  });
  await box.push(log('1', { v: 1 }));
  while (!release) await new Promise((r) => setImmediate(r));
  await box.push(log('1', { v: 2 }));
  release();
  await box.flush();
  assert.deepEqual(sent, [1, 2]);
  assert.deepEqual(box.pending(), []);
});

test('editing a waiting log keeps it ahead of the expense that needs it', () => {
  const queue = [log('1'), expense('e', '1'), log('1', { v: 2 })].reduce(addOp, []);
  assert.deepEqual(queue.map((o) => o.type), ['upsertLog', 'upsertExpense']);
  assert.equal(queue[0].item.v, 2);
});

test('deleting a log drops the waiting writes that depend on it', () => {
  const queue = [
    log('1'), expense('e', '1'), { type: 'logLinks', id: '1', goodsIds: ['g'] }, { type: 'deleteLog', id: '1' },
  ].reduce(addOp, []);
  assert.deepEqual(queue.map((o) => o.type), ['deleteLog']);
});

test('deleting goods detaches them from waiting writes', () => {
  const queue = [
    { type: 'upsertExpense', id: 'e', item: { id: 'e', goodsId: 'g' } },
    { type: 'logLinks', id: '1', goodsIds: ['g', 'h'] },
    { type: 'deleteGoods', id: 'g' },
  ].reduce(addOp, []);
  assert.equal(queue[0].item.goodsId, null);
  assert.deepEqual(queue[1].goodsIds, ['h']);
});

test('waiting deletes stay applied over a stale server list', () => {
  const ops = [{ type: 'deleteLog', id: '1' }];
  assert.deepEqual(applyOps('logs', [{ id: '1' }, { id: '2' }], ops), [{ id: '2' }]);
  assert.deepEqual(applyOps('expenses', [{ id: 'e', matchId: '1' }], ops), []);
});

test('a stopped outbox sends nothing more', async () => {
  const w = world();
  w.online = false;
  const box = w.open();
  await box.push(log('1'));
  await box.stop();
  w.online = true;
  await box.flush();
  await box.push(log('2'));
  assert.deepEqual(w.sent, []);
  assert.deepEqual(w.disk.map((o) => o.id), ['1']);
});

test('an edit made just before stop is still stored', async () => {
  const w = world();
  w.online = false;
  const box = w.open();
  const pushed = box.push(log('1'));
  await Promise.all([pushed, box.stop()]);
  assert.deepEqual(w.disk.map((o) => o.id), ['1']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditLog, upsertById, removeWhere } from '../utils/localEdits.js';

test('edits made during a read survive its late result', () => {
  const log = createEditLog();
  log.add('logs', upsertById({ id: 'new' }));
  log.add('logs', removeWhere((row) => row.id === 'gone'));
  assert.deepEqual(log.replay('logs', [{ id: 'server' }, { id: 'gone' }]), [{ id: 'new' }, { id: 'server' }]);
});

test('an edit to one list leaves other server results untouched', () => {
  const log = createEditLog();
  log.add('logs', upsertById({ id: 'new' }));
  const goods = [{ id: 'g' }];
  assert.deepEqual(log.replay('goods', goods), goods);
});

test('replaying an upsert already on the server does not duplicate it', () => {
  const log = createEditLog();
  log.add('logs', upsertById({ id: 'a', rating: 5 }));
  assert.deepEqual(log.replay('logs', [{ id: 'a', rating: 1 }]), [{ id: 'a', rating: 5 }]);
});

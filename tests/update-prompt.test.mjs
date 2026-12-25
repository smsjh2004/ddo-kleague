import test from 'node:test';
import assert from 'node:assert/strict';
import { promptUpdate } from '../utils/updatePrompt.js';

const DAY = 24 * 60 * 60 * 1000;

function phone() {
  const saved = {};
  const alerts = [];
  let opened = 0;
  return {
    alerts,
    opened: () => opened,
    launch: (version, now) => promptUpdate({
      newVersion: async () => version,
      storage: { getItem: async (key, fallback) => saved[key] ?? fallback, setItem: async (key, value) => { saved[key] = value; } },
      showAlert: (...args) => alerts.push(args),
      openStore: () => { opened++; },
      now,
    }),
  };
}

test('nothing is asked while the store has nothing newer', async () => {
  const p = phone();
  await p.launch(0, 1);
  assert.equal(p.alerts.length, 0);
});

test('one version is asked about once in three days, a newer one at once', async () => {
  const p = phone();
  const start = 100 * DAY;
  await p.launch(12, start);
  await p.launch(12, start + 2 * DAY);
  assert.equal(p.alerts.length, 1);
  await p.launch(12, start + 3 * DAY);
  assert.equal(p.alerts.length, 2);
  await p.launch(13, start + 3 * DAY + 1);
  assert.equal(p.alerts.length, 3);
});

test('only 업데이트 opens the store', async () => {
  const p = phone();
  await p.launch(12, 1);
  const [later, update] = p.alerts[0][2];
  later.onPress?.();
  assert.equal(p.opened(), 0);
  update.onPress();
  assert.equal(p.opened(), 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { onError, reportError, installGlobalErrorHandler } from '../utils/reportError.js';

test('errors reach every sink, and a broken sink does not stop the rest', () => {
  const seen = [];
  const offA = onError(() => { throw new Error('sink broke'); });
  const offB = onError((e, ctx) => seen.push([e.message, ctx.where]));
  reportError(new Error('boom'), { where: 'test' });
  offA(); offB();
  reportError(new Error('after'), {});
  assert.deepEqual(seen, [['boom', 'test']]);
});

test('the global handler reports, then hands on to the previous one', () => {
  const calls = [];
  let handler = (e, fatal) => calls.push(['previous', e.message, fatal]);
  globalThis.ErrorUtils = { getGlobalHandler: () => handler, setGlobalHandler: (h) => { handler = h; } };
  const off = onError((e, ctx) => calls.push(['sink', e.message, ctx.fatal]));
  installGlobalErrorHandler();
  handler(new Error('crash'), true);
  off();
  delete globalThis.ErrorUtils;
  assert.deepEqual(calls, [['sink', 'crash', true], ['previous', 'crash', true]]);
});

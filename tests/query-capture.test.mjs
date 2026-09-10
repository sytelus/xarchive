import test from 'node:test';
import assert from 'node:assert/strict';
import { captureQueryIdsViaTab } from '../lib/query-ids.js';

test('capture tries History first and falls back to the legacy route, closing both tabs', async t => {
  const previous = globalThis.chrome;
  t.after(() => { globalThis.chrome = previous; });
  let now = 1000;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'setTimeout', callback => { now += 5000; callback(); });
  const opened = [], closed = [];
  globalThis.chrome = {
    tabs: {
      create: async ({ url }) => { opened.push(url); return { id: opened.length }; },
      remove: async id => { closed.push(id); },
    },
    storage: { local: { get: async key => ({ [key]: {
      queryId_Bookmarks: opened.length === 1 ? 'stale' : 'fresh',
      queryCapturedAt_Bookmarks: opened.length === 1 ? 0 : now,
    } }) } },
  };
  assert.deepEqual(await captureQueryIdsViaTab('42'), { Bookmarks: 'fresh' });
  assert.deepEqual(opened, ['https://x.com/i/history', 'https://x.com/i/bookmarks']);
  assert.deepEqual(closed, [1, 2]);
});

test('stopping discovery does not open a fallback tab', async t => {
  const previous = globalThis.chrome;
  t.after(() => { globalThis.chrome = previous; });
  globalThis.chrome = { tabs: { create: async () => assert.fail('must not open tab') } };
  assert.equal(await captureQueryIdsViaTab('42', null, { shouldStop: () => true }), null);
});

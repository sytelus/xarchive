import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

test('only X page requests capture settings and omitted settings clear stale values', async () => {
  let listener;
  const writes = [];
  const context = vm.createContext({ URL, Date,
    getSessionUserId: async () => '42',
    updateCredentials: async (uid, patch) => { writes.push({ uid, patch }); },
    chrome: {
      webRequest: { onSendHeaders: { addListener: fn => { listener = fn; } } },
      action: { onClicked: { addListener() {} } },
      runtime: { onInstalled: { addListener() {} } },
    },
  });
  vm.runInContext(readFileSync(new URL('../background.js', import.meta.url), 'utf8').replace(/^import .*;$/m, ''), context);
  const params = new URLSearchParams({ variables: '{"count":20,"custom":true}', features: '{"flag":true}', fieldToggles: '{"article":true}' });
  const request = { initiator: 'https://x.com', url: `https://x.com/i/api/graphql/current/Bookmarks?${params}` };
  listener({ ...request, initiator: 'chrome-extension://self' });
  await Promise.resolve();
  assert.equal(writes.length, 0);
  listener(request);
  await Promise.resolve();
  assert.equal(writes[0].uid, '42');
  assert.equal(writes[0].patch.variables_Bookmarks, params.get('variables'));
  assert.equal(writes[0].patch.fieldToggles_Bookmarks, params.get('fieldToggles'));
  listener({ ...request, url: 'https://x.com/i/api/graphql/new/Bookmarks' });
  await Promise.resolve();
  assert.equal(writes[1].patch.queryId_Bookmarks, 'new');
  for (const name of ['variables', 'features', 'fieldToggles']) assert.equal(writes[1].patch[`${name}_Bookmarks`], null);
});

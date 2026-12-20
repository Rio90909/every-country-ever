import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resetAllData, EARTHQUEST_DATA_KEYS, EARTHQUEST_INDEXED_DB } from '../pwa/resetApp.ts';

function fakeStorage(keys: string[], removed: string[]) {
  return { length: keys.length, key: (i: number) => keys[i] ?? null, removeItem: (k: string) => removed.push(k) };
}

test('V7.52 Reset All deletes all EarthQuest local/session data, IDB, cache, SW, reloads', async () => {
  const localRemoved: string[] = []; const sessionRemoved: string[] = [];
  let dbDeleted = ''; let reloaded = false;
  const result = await resetAllData({
    storage: fakeStorage(['earthquest_progress_v1','earthquest_future_setting','other-site-key'], localRemoved),
    sessionStorage: fakeStorage(['earthquest_temp','other'], sessionRemoved),
    indexedDB: { deleteDatabase: (name: string) => { dbDeleted = name; const req: any = {}; queueMicrotask(() => req.onsuccess?.()); return req; } },
    caches: { keys: async () => ['old-1','old-2'], delete: async () => true },
    serviceWorker: { getRegistrations: async () => [{ unregister: async () => true }] },
    reload: () => { reloaded = true; },
  });
  for (const key of EARTHQUEST_DATA_KEYS) assert.ok(localRemoved.includes(key), key);
  assert.ok(localRemoved.includes('earthquest_future_setting'));
  assert.ok(!localRemoved.includes('other-site-key'));
  assert.ok(sessionRemoved.includes('earthquest_temp'));
  assert.equal(dbDeleted, EARTHQUEST_INDEXED_DB);
  assert.equal(result.indexedDbDeleted, true);
  assert.equal(result.cachesDeleted, 2); assert.equal(result.workersRemoved, 1);
  assert.equal(reloaded, true);
});

test('V7.52 Settings UI separate double-confirm Reset All, badge once', () => {
  const ui = readFileSync(new URL('../components/OfflineStatus.tsx', import.meta.url), 'utf8');
  assert.match(ui, /Settings — Reset All Data/);
  assert.match(ui, /different from Reset App above/);
  assert.match(ui, /cannot be undone\. Export a backup first/);
  assert.match(ui, /I understand — continue/);
  assert.match(ui, /Final confirmation: delete everything/);
  assert.match(ui, /Yes, delete all data and reset/);
  assert.equal(ui.split('data-testid="settings-reset-all"').length - 1, 1);
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(hud.split('V7.52 Settings Reset').length - 1, 1);
});

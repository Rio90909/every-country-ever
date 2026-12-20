import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resetAppCache, resetProgressOnly, PROGRESS_KEYS } from '../pwa/resetApp.ts';

test('V7.43 reset clears caches+SW, preserves progress', async () => {
  const removed: string[] = []; let reloaded = false;
  const r = await resetAppCache({
    caches: { keys: async () => ['old-chunk-1', 'old-chunk-2'], delete: async () => true },
    serviceWorker: { getRegistrations: async () => [{ unregister: async () => true }] },
    storage: { removeItem: (k) => removed.push(k) },
    reload: () => { reloaded = true; },
  });
  assert.equal(r.cachesDeleted, 2); assert.equal(r.workersRemoved, 1);
  assert.deepEqual(removed, []); assert.equal(reloaded, true);
});

test('V7.43 progress reset only explicit keys', async () => {
  const removed: string[] = [];
  await resetProgressOnly({
    caches: { keys: async () => [], delete: async () => true },
    serviceWorker: { getRegistrations: async () => [] },
    storage: { removeItem: (k) => removed.push(k) }, reload: () => {},
  });
  assert.deepEqual(removed, [...PROGRESS_KEYS]);
});

test('V7.43 UI reset button + badge', () => {
  const ui = readFileSync(new URL('../components/OfflineStatus.tsx', import.meta.url), 'utf8');
  assert.match(ui, /Reset App \(clean cache\)/);
  assert.match(ui, /progress.*safe|kept safe/i);
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.match(hud, /V7.52 Settings Reset/);
});

// V7.43 Reset App: clean old cache chunks, keep progress safe.
export const PROGRESS_KEYS = ['earthquest_progress_v1', 'earthquest-visited-ids'] as const;

export interface ResetStorage {
  removeItem(key: string): void;
  readonly length?: number;
  key?(index: number): string | null;
}

export interface ResetDeps {
  caches?: { keys(): Promise<string[]>; delete(name: string): Promise<boolean> };
  serviceWorker?: { getRegistrations(): Promise<Array<{ unregister(): Promise<boolean> }>> };
  storage?: ResetStorage;
  sessionStorage?: ResetStorage;
  indexedDB?: { deleteDatabase(name: string): { onsuccess: (() => void) | null; onerror: (() => void) | null; onblocked: (() => void) | null } };
  reload?: () => void;
}

export const EARTHQUEST_DATA_KEYS = [
  ...PROGRESS_KEYS,
  'earthquest_import_recovery_v1',
  'earthquest_layers_v1',
  'earthquest_preferences_v1',
  'earthquest-journeys-done',
  'earthquest_damaged_v1',
  'earthquest_before_undo_v1',
  '__earthquest_probe__',
] as const;
export const EARTHQUEST_INDEXED_DB = 'earthquest_content_packs_v1';

function clearEarthQuestStorage(storage?: ResetStorage): number {
  if (!storage) return 0;
  const keys = new Set<string>(EARTHQUEST_DATA_KEYS);
  if (storage.key && typeof storage.length === 'number') {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && (key.startsWith('earthquest') || key.startsWith('__earthquest'))) keys.add(key);
    }
  }
  for (const key of keys) storage.removeItem(key);
  return keys.size;
}

function deleteIndexedDb(deps: ResetDeps): Promise<boolean> {
  const idb = deps.indexedDB ?? (typeof indexedDB !== 'undefined' ? indexedDB : undefined);
  if (!idb?.deleteDatabase) return Promise.resolve(false);
  return new Promise((resolve) => {
    let done = false;
    const finish = (value: boolean) => { if (!done) { done = true; resolve(value); } };
    try {
      const request = idb.deleteDatabase(EARTHQUEST_INDEXED_DB);
      request.onsuccess = () => finish(true);
      request.onerror = () => finish(false);
      request.onblocked = () => finish(false);
      setTimeout(() => finish(false), 3000);
    } catch { finish(false); }
  });
}

export async function resetAppCache(deps: ResetDeps = {}): Promise<{ cachesDeleted: number; workersRemoved: number }> {
  const cacheApi = deps.caches ?? (typeof caches !== 'undefined' ? caches : undefined);
  const sw = deps.serviceWorker ?? (typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined);
  let cachesDeleted = 0;
  if (cacheApi) {
    for (const name of await cacheApi.keys()) {
      if (await cacheApi.delete(name)) cachesDeleted++;
    }
  }
  let workersRemoved = 0;
  if (sw?.getRegistrations) {
    for (const reg of await sw.getRegistrations()) {
      if (await reg.unregister()) workersRemoved++;
    }
  }
  // Progress/learned/visited/backup keys in localStorage are NOT touched.
  if (deps.reload) deps.reload();
  else if (typeof location !== 'undefined') location.replace(`${location.pathname}?reset=${Date.now()}`);
  return { cachesDeleted, workersRemoved };
}

export async function resetProgressOnly(deps: ResetDeps = {}): Promise<void> {
  const storage = deps.storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  for (const key of PROGRESS_KEYS) storage?.removeItem(key);
  await resetAppCache(deps);
}


/** V7.52 Settings Reset: delete ALL local EarthQuest data, then reload fresh. */
export async function resetAllData(deps: ResetDeps = {}): Promise<{ localKeysRemoved: number; sessionKeysRemoved: number; indexedDbDeleted: boolean; cachesDeleted: number; workersRemoved: number }> {
  const local = deps.storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  const session = deps.sessionStorage ?? (typeof sessionStorage !== 'undefined' ? sessionStorage : undefined);
  const localKeysRemoved = clearEarthQuestStorage(local);
  const sessionKeysRemoved = clearEarthQuestStorage(session);
  const indexedDbDeleted = await deleteIndexedDb(deps);
  const result = await resetAppCache({
    caches: deps.caches,
    serviceWorker: deps.serviceWorker,
    reload: deps.reload ?? (() => {
      if (typeof location !== 'undefined') location.replace(`${location.pathname}?resetAll=${Date.now()}`);
    }),
  });
  return { localKeysRemoved, sessionKeysRemoved, indexedDbDeleted, ...result };
}

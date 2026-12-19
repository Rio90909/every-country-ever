// V7.43 Reset App: clean old cache chunks, keep progress safe.
export const PROGRESS_KEYS = ['earthquest_progress_v1', 'earthquest-visited-ids'] as const;

export interface ResetDeps {
  caches?: { keys(): Promise<string[]>; delete(name: string): Promise<boolean> };
  serviceWorker?: { getRegistrations(): Promise<Array<{ unregister(): Promise<boolean> }>> };
  storage?: { removeItem(key: string): void };
  reload?: () => void;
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

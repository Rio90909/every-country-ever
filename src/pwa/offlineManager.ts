import { ContentPackMetadata } from '../types/content';

export interface StorageEstimateSnapshot {
  supported: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
  persisted: boolean | null;
}

export interface OfflineCoreVerification {
  supported: boolean;
  ready: boolean;
  cacheName: string | null;
  cachedCount: number;
  expectedCount: number;
  missingAssets: string[];
}

export const PACKS_DB_NAME = 'earthquest_content_packs_v1';
export const PACKS_DB_VERSION = 1;
export const PACKS_STORE_NAME = 'packs';

export const STARTER_PAKISTAN_PACK_METADATA: ContentPackMetadata = {
  id: 'country-pakistan',
  version: 1,
  schemaVersion: 1,
  placeId: 'pakistan',
  contentType: 'country-reference',
  sizeBytes: 0,
  assets: [],
  installed: false,
};

export function formatBytesCompact(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) {
    return 'Unavailable';
  }
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export async function getStorageEstimateSnapshot(): Promise<StorageEstimateSnapshot> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return { supported: false, usageBytes: null, quotaBytes: null, persisted: null };
  }

  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let persisted: boolean | null = null;

  try {
    if (typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      usageBytes = typeof est.usage === 'number' && Number.isFinite(est.usage) ? est.usage : null;
      quotaBytes = typeof est.quota === 'number' && Number.isFinite(est.quota) ? est.quota : null;
    }
  } catch {
    // Graceful fallback when storage estimate throws or is blocked
  }

  try {
    if (typeof navigator.storage.persisted === 'function') {
      persisted = await navigator.storage.persisted();
    }
  } catch {
    persisted = null;
  }

  return {
    supported: usageBytes !== null || quotaBytes !== null || persisted !== null,
    usageBytes,
    quotaBytes,
    persisted,
  };
}

export async function requestPersistentBrowserStorage(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.persist !== 'function'
  ) {
    return 'unsupported';
  }
  try {
    const granted = await navigator.storage.persist();
    return granted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

export async function verifyOfflineCoreCache(
  registration: ServiceWorkerRegistration | null,
  repair = false,
): Promise<OfflineCoreVerification> {
  const unavailable = {
    supported: false,
    ready: false,
    cacheName: null,
    cachedCount: 0,
    expectedCount: 0,
    missingAssets: [],
  };
  const worker = registration?.active;
  if (!worker || worker.state !== 'activated') return unavailable;
  try {
    return await new Promise((resolve) => {
      const channel = new MessageChannel();
      const finish = (result: OfflineCoreVerification) => {
        clearTimeout(timer);
        channel.port1.close();
        resolve(result);
      };
      const timer = setTimeout(() => finish(unavailable), repair ? 60000 : 15000);
      channel.port1.onmessage = ({ data }) => {
        if (
          registration?.active !== worker ||
          !data?.buildId ||
          !data.cacheName?.endsWith('-' + data.buildId) ||
          !(data.expectedCount > 0) ||
          !Array.isArray(data.missingAssets)
        )
          return finish(unavailable);
        finish({
          ...data,
          supported: true,
          ready:
            data.ready === true &&
            data.cachedCount === data.expectedCount &&
            data.missingAssets.length === 0,
        });
      };
      worker.postMessage({ type: repair ? 'REPAIR_CORE' : 'CHECK_OFFLINE_READY' }, [channel.port2]);
    });
  } catch {
    return unavailable;
  }
}

export function isIndexedDbAvailable(): boolean {
  return typeof window !== 'undefined' && 'indexedDB' in window;
}

/**
 * Optional versioned pack metadata table for future downloadable packs.
 * Never removes learning progress when cleared or empty.
 */
export async function listInstalledContentPacks(): Promise<ContentPackMetadata[]> {
  if (!isIndexedDbAvailable()) return [];
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(PACKS_DB_NAME, PACKS_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(PACKS_STORE_NAME)) {
          db.createObjectStore(PACKS_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(PACKS_STORE_NAME, 'readonly');
          const store = tx.objectStore(PACKS_STORE_NAME);
          const getAll = store.getAll();
          getAll.onsuccess = () => {
            db.close();
            resolve(Array.isArray(getAll.result) ? getAll.result : []);
          };
          getAll.onerror = () => {
            db.close();
            resolve([]);
          };
        } catch {
          resolve([]);
        }
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

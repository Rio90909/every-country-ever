import { safeGetItem, safeSetItem } from './safeStorage';

export const VISITED_STORAGE_KEY = 'earthquest-visited-ids';

/** V7.38 C1: a damaged visited record must never blank the app. Only an
 * array of known string place IDs survives; anything else becomes []. */
export function sanitizeVisitedIds(raw: unknown, validIds: Iterable<string>): string[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set(validIds);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || !valid.has(item) || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

export function parseVisitedIds(rawText: string | null, validIds: Iterable<string>): string[] {
  if (!rawText) return [];
  try {
    return sanitizeVisitedIds(JSON.parse(rawText), validIds);
  } catch {
    return [];
  }
}

export function loadVisitedIds(
  validIds: Iterable<string>,
  read: (key: string) => { ok: boolean; value: string | null } = safeGetItem,
): string[] {
  try {
    const res = read(VISITED_STORAGE_KEY);
    if (!res.ok) return [];
    return parseVisitedIds(res.value, validIds);
  } catch {
    return [];
  }
}

export function saveVisitedIds(
  ids: string[],
  validIds: Iterable<string>,
  write: (key: string, value: string) => { ok: boolean } = safeSetItem,
): boolean {
  try {
    return write(VISITED_STORAGE_KEY, JSON.stringify(sanitizeVisitedIds(ids, validIds))).ok;
  } catch {
    return false;
  }
}

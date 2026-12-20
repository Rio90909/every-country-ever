import { Place, UserProgress } from '../types/earthquest';
import { safeGetItem, safeRemoveItem, safeSetItem } from './safeStorage';
import {
  validateProgress,
  decodeProgress,
  isPlainObject,
  isValidIsoDateString,
} from './progressValidation';
import { COUNTRIES } from '../data/countries';
import { sanitizeVisitedIds } from './visitedPlaces';
import { sanitizeWeakFacts } from './weakFacts';
import { HIDDEN_PLACES, SPECIAL_PLACES } from '../data/hiddenPlaces';
const catalogue = [...COUNTRIES, ...HIDDEN_PLACES, ...SPECIAL_PLACES];
import {
  saveProgressResult,
  applyDailyRollover,
  getTodayKey,
  RECOVERY_KEY,
  STORAGE_KEY,
} from './storage';

export const MAX_BACKUP_BYTES = 1_048_576; // 1 MB limit
export const CURRENT_BACKUP_SCHEMA_VERSION = 1;
export const EARTHQUEST_APP_VERSION = '7.49'; // V7.44: real app version, was stale '5.1'

export interface EarthQuestBackupPayload {
  app: 'EarthQuest';
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  progress: UserProgress;
  visitedIds: string[]; // V7.38 visited places travel with the backup
}

export interface BackupValidationSuccess {
  ok: true;
  payload: EarthQuestBackupPayload;
  summary: {
    learnedCount: number;
    visitedCount: number;
    weakCount: number;
    totalPlaces: number;
    exportedAt: string;
    formattedDate: string;
  };
}

export interface BackupValidationFailure {
  ok: false;
  error: string;
}

export type BackupValidationResult = BackupValidationSuccess | BackupValidationFailure;

export interface ImportApplyResult {
  ok: boolean;
  progress?: UserProgress;
  error?: string;
  warning?: string;
  hasRecoverySnapshot: boolean;
}

export function formatBackupDate(isoString: string): string {
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return 'Unknown date';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(ts));
}

export function buildExportBackupObject(
  progress: UserProgress,
  now: Date = new Date(),
  visitedIds: string[] = [],
): EarthQuestBackupPayload {
  const totalAnswered = Math.max(0, Math.trunc(progress.totalAnswered));
  const totalCorrect = Math.min(Math.max(0, Math.trunc(progress.totalCorrect)), totalAnswered);
  const currentStreak = Math.max(0, Math.trunc(progress.currentStreak));
  const bestStreak = Math.max(Math.max(0, Math.trunc(progress.bestStreak)), currentStreak);
  const dailyIds = Array.from(new Set(progress.dailyIds));
  const dailySet = new Set(dailyIds);
  const dailyCompletedIds = Array.from(new Set(progress.dailyCompletedIds)).filter((id) =>
    dailySet.has(id),
  );

  return {
    app: 'EarthQuest',
    schemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
    appVersion: EARTHQUEST_APP_VERSION,
    exportedAt: now.toISOString(),
    progress: {
      learnedIds: Array.from(new Set(progress.learnedIds)),
      weakIds: Array.from(new Set(progress.weakIds)),
      weakFacts: sanitizeWeakFacts(progress.weakFacts, new Set(catalogue.map((p) => p.id))),
      highScore: Math.max(0, Math.trunc(progress.highScore)),
      totalCorrect,
      totalAnswered,
      currentStreak,
      bestStreak,
      dailyDate: progress.dailyDate,
      dailyIds,
      dailyCompletedIds,
    },
    visitedIds: sanitizeVisitedIds(visitedIds, catalogue.map((place) => place.id)),
  };
}

export function buildExportFilename(now: Date = new Date()): string {
  return `earthquest-progress-${getTodayKey(now)}.json`;
}

export function serializeBackupJson(
  progress: UserProgress,
  now: Date = new Date(),
  visitedIds: string[] = [],
): string {
  return JSON.stringify(buildExportBackupObject(progress, now, visitedIds), null, 2);
}

/**
 * Triggers a client-side file download via Blob + ObjectURL.
 */
export function triggerJsonDownload(jsonText: string, filename: string): { downloaded: boolean } {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return { downloaded: false };
  }

  let url: string | null = null;
  try {
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    const revokeTarget = url;
    window.setTimeout(() => {
      try {
        URL.revokeObjectURL(revokeTarget);
      } catch {
        // Ignore cleanup errors
      }
    }, 1500);
    return { downloaded: true };
  } catch {
    if (url) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore
      }
    }
    return { downloaded: false };
  }
}

export function parseAndValidateBackup(
  rawText: string,
  allPlaces: Place[],
  byteLength?: number,
): BackupValidationResult {
  const actualBytes =
    typeof byteLength === 'number'
      ? byteLength
      : typeof TextEncoder !== 'undefined'
        ? new TextEncoder().encode(rawText).length
        : rawText.length * 2;

  if (actualBytes > MAX_BACKUP_BYTES) {
    return { ok: false, error: 'This backup file is too large. Maximum supported size is 1 MB.' };
  }

  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return { ok: false, error: 'This backup is damaged or incomplete.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'This backup is damaged or incomplete.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'This is not an EarthQuest backup.' };
  }

  if (parsed.app !== 'EarthQuest') {
    return { ok: false, error: 'This is not an EarthQuest backup.' };
  }

  if (typeof parsed.schemaVersion !== 'number' || !Number.isInteger(parsed.schemaVersion)) {
    return { ok: false, error: 'This backup is damaged or incomplete.' };
  }

  if (parsed.schemaVersion > CURRENT_BACKUP_SCHEMA_VERSION) {
    return { ok: false, error: 'This backup uses a newer version of EarthQuest.' };
  }

  if (parsed.schemaVersion < 1) {
    return { ok: false, error: 'This backup is damaged or incomplete.' };
  }

  if (!isValidIsoDateString(parsed.exportedAt)) {
    return { ok: false, error: 'This backup is damaged or incomplete.' };
  }

  if (typeof parsed.appVersion !== 'string' || parsed.appVersion.length > 32) {
    return { ok: false, error: 'This backup is damaged or incomplete.' };
  }

  const prog = parsed.progress;
  if (!isPlainObject(prog)) {
    return { ok: false, error: 'This backup is damaged or incomplete.' };
  }

  const checked = validateProgress(prog, allPlaces);
  if (!checked.ok) return checked;
  const cleanProgress = checked.progress;
  // Older backups have no visitedIds; damaged ones sanitize to known IDs only.
  const visitedIds = sanitizeVisitedIds(parsed.visitedIds, allPlaces.map((place) => place.id));
  return {
    ok: true,
    payload: {
      app: 'EarthQuest',
      schemaVersion: parsed.schemaVersion,
      appVersion: parsed.appVersion,
      exportedAt: parsed.exportedAt,
      progress: cleanProgress,
      visitedIds,
    },
    summary: {
      learnedCount: cleanProgress.learnedIds.length,
      visitedCount: visitedIds.length,
      weakCount: cleanProgress.weakIds.length,
      totalPlaces: allPlaces.length,
      exportedAt: parsed.exportedAt,
      formattedDate: formatBackupDate(parsed.exportedAt),
    },
  };
}

export function hasRecoverySnapshot(): boolean {
  const res = safeGetItem(RECOVERY_KEY);
  return res.ok && Boolean(res.value);
}

export function applyProgressImportWithRecovery(
  currentProgress: UserProgress,
  importedProgress: UserProgress,
  allPlaces?: Place[],
  todayKey: string = getTodayKey(),
): ImportApplyResult {
  const raw = safeGetItem(STORAGE_KEY);
  const fail = (error: string): ImportApplyResult => ({
    ok: false,
    error,
    hasRecoverySnapshot: hasRecoverySnapshot(),
  });
  if (!raw.ok) return fail('Storage unavailable.');
  const places = allPlaces ?? catalogue;
  const checked = validateProgress(importedProgress, places);
  if (!checked.ok) return fail(checked.error);
  const next = applyDailyRollover(checked.progress, places, todayKey);
  const previous = raw.value ?? JSON.stringify(currentProgress);
  const damaged = !decodeProgress(previous, places).progress;
  // Never make a damaged record the only undo target. Archive its exact text separately.
  if (damaged && !verifiedWrite(DAMAGED_KEY, previous))
    return fail('Could not preserve the damaged save. Free space and retry.');
  const priorUndo = safeGetItem(RECOVERY_KEY);
  if (!priorUndo.ok) return fail('Cannot read undo history.');
  const snapshot = damaged ? JSON.stringify(currentProgress) : previous;
  if (!verifiedWrite(RECOVERY_KEY, snapshot))
    return fail('Could not verify a safety copy. Check available space.');
  const result = saveProgressResult(next, places);
  if (!result.ok) {
    if (result.errorKind === 'unknown') safeSetItem(STORAGE_KEY, previous);
    if (safeGetItem(STORAGE_KEY).value === raw.value) {
      if (priorUndo.value === null) safeRemoveItem(RECOVERY_KEY);
      else safeSetItem(RECOVERY_KEY, priorUndo.value);
    }
    return fail('Replacement unverified. Check storage space and export before retrying.');
  }
  return { ok: true, progress: next, hasRecoverySnapshot: true };
}
export const DAMAGED_KEY = 'earthquest_damaged_v1';
function verifiedWrite(key: string, value: string) {
  return safeSetItem(key, value).ok && safeGetItem(key).value === value;
}
export function undoLastProgressImport(allPlaces: Place[], todayKey = getTodayKey()): ImportApplyResult {
  const raw = safeGetItem(RECOVERY_KEY).value;
  const original = safeGetItem(STORAGE_KEY);
  const target = raw && decodeProgress(raw, allPlaces).progress;
  if (
    !target ||
    !original.ok ||
    original.value === null ||
    !verifiedWrite('earthquest_before_undo_v1', original.value)
  )
    return {
      ok: false,
      error: 'Cannot verify undo or preserve the current save.',
      hasRecoverySnapshot: hasRecoverySnapshot(),
    };
  const restored = applyDailyRollover(target, allPlaces, todayKey);
  const result = saveProgressResult(restored, allPlaces);
  if (!result.ok) {
    if (result.errorKind === 'unknown') safeSetItem(STORAGE_KEY, original.value);
    return { ok: false, error: 'Undo could not be verified.', hasRecoverySnapshot: true };
  }
  const cleared = safeRemoveItem(RECOVERY_KEY).ok;
  return {
    ok: true,
    progress: restored,
    hasRecoverySnapshot: !cleared,
    warning: cleared ? undefined : 'Could not clear undo snapshot.',
  };
}

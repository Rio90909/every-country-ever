import { Place, UserProgress } from '../types/earthquest';
import { selectDailyChallengeIds } from './quizEngine';
import { decodeProgress, validateProgress } from './progressValidation';
import { safeGetItem, safeSetItem, StorageWriteResult } from './safeStorage';

export const STORAGE_KEY = 'earthquest_progress_v1';
export const RECOVERY_KEY = 'earthquest_import_recovery_v1';
export const LAYERS_STORAGE_KEY = 'earthquest_layers_v1';
export const PREFERENCES_STORAGE_KEY = 'earthquest_preferences_v1';

export type ProgressStorageStatus =
  'missing' | 'recognized-legacy' | 'valid' | 'corrupted' | 'unavailable';

export interface LoadProgressStateResult {
  progress: UserProgress;
  status: ProgressStorageStatus;
  revision?: string | null;
  rolledOver?: boolean;
  reason?: 'malformed-json' | 'invalid-structure';
  rawCorruptedValue?: string;
}

export function getTodayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialProgress(
  allPlaces: Place[],
  todayKey: string = getTodayKey(),
): UserProgress {
  return {
    learnedIds: [],
    weakIds: [],
    weakFacts: [],
    highScore: 0,
    totalCorrect: 0,
    totalAnswered: 0,
    currentStreak: 0,
    bestStreak: 0,
    dailyDate: todayKey,
    dailyIds: selectDailyChallengeIds(allPlaces, todayKey, [], 10),
    dailyCompletedIds: [],
  };
}

export function applyDailyRollover(
  progress: UserProgress,
  allPlaces: Place[],
  todayKey: string = getTodayKey(),
): UserProgress {
  if (progress.dailyDate === todayKey && progress.dailyIds.length) return progress;
  return {
    ...progress,
    dailyDate: todayKey,
    dailyIds: selectDailyChallengeIds(allPlaces, todayKey, progress.learnedIds, 10),
    dailyCompletedIds: [],
  };
}

export function loadProgressWithStatus(
  allPlaces: Place[],
  todayKey: string = getTodayKey(),
): LoadProgressStateResult {
  const fallback = () => createInitialProgress(allPlaces, todayKey);
  const read = safeGetItem(STORAGE_KEY);

  if (!read.ok) {
    return { progress: fallback(), status: 'unavailable' };
  }

  const revision = read.value;
  if (revision === null) return { progress: fallback(), status: 'missing', revision };
  const decoded = decodeProgress(revision, allPlaces);
  if (!decoded.progress)
    return {
      progress: fallback(),
      status: 'corrupted',
      reason: decoded.status,
      rawCorruptedValue: revision,
      revision,
    };
  return {
    progress: applyDailyRollover(decoded.progress, allPlaces, todayKey),
    status: decoded.status,
    revision,
    rolledOver: decoded.progress.dailyDate !== todayKey,
  };
}
export function loadProgress(allPlaces: Place[], todayKey: string = getTodayKey()): UserProgress {
  return loadProgressWithStatus(allPlaces, todayKey).progress;
}

// Low-level commit. Browser callers hold the origin-wide progress lock.
export function saveProgressResult(progress: UserProgress, places?: Place[]): StorageWriteResult {
  if (places && !validateProgress(progress, places).ok) return { ok: false, errorKind: 'unknown' };
  const raw = JSON.stringify(progress);
  const write = safeSetItem(STORAGE_KEY, raw);
  if (!write.ok) return write;
  const verify = safeGetItem(STORAGE_KEY);
  return verify.ok && verify.value === raw && (!places || decodeProgress(raw, places).progress)
    ? { ok: true }
    : { ok: false, errorKind: 'unknown' };
}

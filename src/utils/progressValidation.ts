import type { Place, UserProgress } from '../types/earthquest';
import { sanitizeWeakFacts } from './weakFacts';
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isSafeNonNegativeInt(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isFinite(value) && Number.isSafeInteger(value) && value >= 0
  );
}

export function isValidIsoDateString(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 8 || value.length > 64) return false;
  return isValidDayKey(value.slice(0, 10)) && !Number.isNaN(Date.parse(value));
}

function isValidDayKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function validatePlaceIdArray(
  raw: unknown,
  fieldLabel: string,
  validIds: Set<string>,
): { ok: true; ids: string[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'This backup is damaged or incomplete.' };
  }
  const seen = new Set<string>();
  const deduped: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || item.trim().length === 0 || item.length > 80) {
      return { ok: false, error: 'This backup is damaged or incomplete.' };
    }
    if (!validIds.has(item)) {
      return {
        ok: false,
        error: `This backup contains an unknown country ID (${item}) in ${fieldLabel} and cannot be imported.`,
      };
    }
    if (!seen.has(item)) {
      seen.add(item);
      deduped.push(item);
    }
  }
  return { ok: true, ids: deduped };
}

// V1 omitted currentStreak only. Schema 1 allows shorter Daily sets.
export function validateProgress(
  prog: unknown,
  allPlaces: Place[],
  legacy = false,
): { ok: true; progress: UserProgress; legacy: boolean } | { ok: false; error: string } {
  if (!isPlainObject(prog)) return { ok: false, error: 'Invalid progress object.' };
  const fields =
    'learnedIds weakIds weakFacts highScore totalCorrect totalAnswered currentStreak bestStreak dailyDate dailyIds dailyCompletedIds'.split(
      ' ',
    );
  if (Object.keys(prog).some((k) => !fields.includes(k)))
    return { ok: false, error: 'Unrecognized learning fields. Original preserved.' };
  const omitted = legacy && !Object.hasOwn(prog, 'currentStreak');
  const currentStreak = omitted ? 0 : prog.currentStreak;
  const validIds = new Set(allPlaces.map((p) => p.id));

  const learnedRes = validatePlaceIdArray(prog.learnedIds, 'learned places', validIds);
  if (!learnedRes.ok) return { ok: false, error: learnedRes.error };

  const weakRes = validatePlaceIdArray(prog.weakIds, 'weak places', validIds);
  if (!weakRes.ok) return { ok: false, error: weakRes.error };

  const dailyIdsRes = validatePlaceIdArray(prog.dailyIds, 'Daily 10', validIds);
  if (!dailyIdsRes.ok) return { ok: false, error: dailyIdsRes.error };

  if ((prog.dailyIds as unknown[]).length > 10) {
    return { ok: false, error: 'This backup is damaged or incomplete.' };
  }

  const dailyCompletedRes = validatePlaceIdArray(
    prog.dailyCompletedIds,
    'Daily 10 completed items',
    validIds,
  );
  if (!dailyCompletedRes.ok) return { ok: false, error: dailyCompletedRes.error };

  const dailyIdSet = new Set(dailyIdsRes.ids);
  for (const completedId of dailyCompletedRes.ids) {
    if (!dailyIdSet.has(completedId)) {
      return { ok: false, error: 'This backup is damaged or incomplete.' };
    }
  }

  if (
    !isSafeNonNegativeInt(prog.highScore) ||
    !isSafeNonNegativeInt(prog.totalCorrect) ||
    !isSafeNonNegativeInt(prog.totalAnswered) ||
    !isSafeNonNegativeInt(currentStreak) ||
    !isSafeNonNegativeInt(prog.bestStreak)
  ) {
    return { ok: false, error: 'This backup is damaged or incomplete.' };
  }

  // V4 regression guards: reject impossible statistical counters
  if (prog.totalCorrect > prog.totalAnswered) {
    return { ok: false, error: 'This backup contains impossible answer statistics and was rejected.' };
  }
  if (currentStreak > prog.bestStreak) {
    return { ok: false, error: 'This backup contains impossible streak statistics and was rejected.' };
  }

  if (!isValidDayKey(prog.dailyDate)) {
    return { ok: false, error: 'This backup is damaged or incomplete.' };
  }

  // V7.44: damaged fact entries drop individually; a fact about a place
  // also keeps that place in the weak list so the two never disagree.
  const weakFacts = sanitizeWeakFacts(prog.weakFacts, validIds);
  const weakIds = Array.from(new Set([...weakRes.ids, ...weakFacts.map((f) => f.placeId)]));
  const cleanProgress: UserProgress = {
    learnedIds: learnedRes.ids,
    weakIds,
    weakFacts,
    highScore: prog.highScore,
    totalCorrect: prog.totalCorrect,
    totalAnswered: prog.totalAnswered,
    currentStreak: currentStreak,
    bestStreak: prog.bestStreak,
    dailyDate: prog.dailyDate,
    dailyIds: dailyIdsRes.ids,
    dailyCompletedIds: dailyCompletedRes.ids,
  };

  return { ok: true, progress: cleanProgress, legacy: omitted };
}
export function decodeProgress(raw: string, places: Place[]) {
  try {
    const result = validateProgress(JSON.parse(raw), places, true);
    if (!result.ok) return { status: 'invalid-structure' as const };
    return {
      status: result.legacy ? ('recognized-legacy' as const) : ('valid' as const),
      progress: result.progress,
    };
  } catch {
    return { status: 'malformed-json' as const };
  }
}

import type { QuizMode, WeakFact } from '../types/earthquest';

// V7.45 Hidden Land: a weak place alone does not say WHAT was missed.
// Each WeakFact stores the exact relation (mode + other place) and the
// reteach sentence, so Review Queue and the next quiz — even after the app
// is closed and reopened — reteach and retest the same fact, not a random
// new question about that place. Facts live inside the existing progress
// record (earthquest_progress_v1) as an optional field: old saves and old
// backups without weakFacts still load, and damaged fact entries are
// dropped one by one instead of blanking the whole progress.

export const WEAK_FACT_MODES: QuizMode[] = [
  'flag', 'capital', 'country', 'shape', 'spelling',
  'bigger', 'neighbours', 'border', 'flagcolors',
];

export const MAX_WEAK_FACTS = 200;

const TOPIC_LABELS: Record<string, string> = {
  flag: 'Flag',
  capital: 'Capital',
  country: 'Capital → country',
  shape: 'Shape',
  spelling: 'Spelling',
  bigger: 'True size',
  neighbours: 'Neighbours',
  border: 'Border trail',
  flagcolors: 'Flag colours',
};

export function weakFactTopicLabel(mode: string): string {
  return TOPIC_LABELS[mode] ?? 'Quiz';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanId(value: unknown, validIds: Set<string>): string | undefined {
  return typeof value === 'string' && validIds.has(value) ? value : undefined;
}

/** Keep only well-formed facts about known places; dedupe by key; cap size.
 *  Never throws and never rejects the surrounding progress. */
export function sanitizeWeakFacts(raw: unknown, validIds: Set<string>): WeakFact[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const facts: WeakFact[] = [];
  for (const item of raw) {
    if (facts.length >= MAX_WEAK_FACTS) break;
    if (!isRecord(item)) continue;
    const placeId = cleanId(item.placeId, validIds);
    const mode = typeof item.mode === 'string' && WEAK_FACT_MODES.includes(item.mode as QuizMode)
      ? (item.mode as QuizMode)
      : undefined;
    const key = typeof item.key === 'string' && item.key.length > 0 && item.key.length <= 160
      ? item.key
      : undefined;
    const reteachFact = typeof item.reteachFact === 'string' && item.reteachFact.length > 0 && item.reteachFact.length <= 300
      ? item.reteachFact
      : undefined;
    if (!placeId || !mode || !key || !reteachFact || seen.has(key)) continue;
    seen.add(key);
    facts.push({
      key,
      placeId,
      mode,
      relationId: cleanId(item.relationId, validIds),
      compareId: cleanId(item.compareId, validIds),
      reteachFact,
    });
  }
  return facts;
}

/** Add or refresh one missed fact (newest first, deduped by key). */
export function upsertWeakFact(facts: WeakFact[] | undefined, fact: WeakFact): WeakFact[] {
  return [fact, ...(facts ?? []).filter((f) => f.key !== fact.key)].slice(0, MAX_WEAK_FACTS);
}

export function clearWeakFact(facts: WeakFact[] | undefined, key: string): WeakFact[] {
  return (facts ?? []).filter((f) => f.key !== key);
}

export function clearWeakFactsForPlace(facts: WeakFact[] | undefined, placeId: string): WeakFact[] {
  return (facts ?? []).filter((f) => f.placeId !== placeId);
}

export function weakFactsForPlace(facts: WeakFact[] | undefined, placeId: string): WeakFact[] {
  return (facts ?? []).filter((f) => f.placeId === placeId);
}

/**
 * One quiz answer applied to weak state. Wrong: remember the exact fact and
 * mark the place weak. Correct: clear only that exact fact; the place stays
 * weak while other missed facts about it remain, and a correct answer on a
 * different topic never erases a fact that was not retested. Legacy weak
 * places with no stored fact clear on any correct answer about them.
 */
export function applyAnswerToWeakState(
  weakIds: string[],
  weakFacts: WeakFact[] | undefined,
  answer: { isCorrect: boolean; placeId: string; fact: WeakFact },
): { weakIds: string[]; weakFacts: WeakFact[] } {
  const facts = weakFacts ?? [];
  if (!answer.isCorrect) {
    return {
      weakIds: weakIds.includes(answer.placeId) ? weakIds : [...weakIds, answer.placeId],
      weakFacts: upsertWeakFact(facts, answer.fact),
    };
  }
  const nextFacts = clearWeakFact(facts, answer.fact.key);
  const stillWeak = nextFacts.some((f) => f.placeId === answer.placeId);
  return {
    weakIds: stillWeak ? weakIds : weakIds.filter((id) => id !== answer.placeId),
    weakFacts: nextFacts,
  };
}

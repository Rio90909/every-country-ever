import { flagText } from './customFlags';
import { isFlagQuizEligible } from '../data/flagMetadata';
import { getFlagColors } from '../data/flagColors';
import { getBorderDistance, getNeighbourPlaces, getPlaceAreaKm2, isBiggerQuizEligible, isNeighboursQuizEligible, isShapeQuizEligible } from '../data/geoIndex';
import { ContinentFilter, Difficulty, Place, QuizMode, QuizQuestion, WeakFact } from '../types/earthquest';

/** Border Trails routes are short learning hops: never 1 (too trivial),
 *  never more than 3 borders (too long to hold in mind / reteach). */
export const BORDER_TRAIL_MIN_BORDERS = 2;
export const BORDER_TRAIL_MAX_BORDERS = 3;

/** Stable identity of the exact fact/relation a question tests. Two
 *  questions about the same correct place but a different anchor, route
 *  or size pair are different missed facts and must not merge. */
export function reviewKeyForQuestion(question: QuizQuestion): string {
  if (question.reviewKey) return question.reviewKey;
  const other = question.relationPlace ?? question.comparePlace;
  if (question.mode === 'neighbours' && other) return `neighbours:${other.id}>${question.correctId}`;
  if (question.mode === 'border' && other && question.comparePlace) {
    return `border:${other.id}>${question.comparePlace.id} via ${question.correctId}`;
  }
  if (question.mode === 'bigger' && question.comparePlace) {
    return `bigger:${question.correctId}>${question.comparePlace.id}`;
  }
  return `${question.mode}:${question.correctId}`;
}

/** Plain sentence reteaching the original missed fact/relation. */
export function reteachFactForQuestion(question: QuizQuestion): string {
  if (question.reteachFact) return question.reteachFact;
  const place = question.place;
  const other = question.relationPlace ?? question.comparePlace;
  switch (question.mode) {
    case 'capital': return `The capital of ${place.name} is ${place.capital}.`;
    case 'country': return `${place.capital} is the capital of ${place.name}.`;
    case 'flag': return `This flag belongs to ${place.name}.`;
    case 'shape': return `That outline is ${place.name}.`;
    case 'spelling': return `${place.name} is spelled ${place.name.split('').join('-')}.`;
    case 'flagcolors': return `The flag of ${place.name} has ${(getFlagColors(place.id) ?? []).join(' + ')}.`;
    case 'neighbours': return other ? `${place.name} shares a land border with ${other.name}.` : `${place.name} is the neighbour to remember.`;
    case 'border':
      return other && question.comparePlace
        ? `From ${other.name}, go to ${place.name} next on a shortest land route to ${question.comparePlace.name}.`
        : `${place.name} is the next step to remember.`;
    case 'bigger':
      return question.comparePlace
        ? `${place.name} is bigger than ${question.comparePlace.name}.`
        : `${place.name} is the bigger place.`;
    default: return `Remember ${place.name} (${place.capital}).`;
  }
}

/** V7.44: store the exact missed fact so it survives closing the app. */
export function weakFactFromQuestion(question: QuizQuestion): WeakFact {
  return {
    key: reviewKeyForQuestion(question),
    placeId: question.place.id,
    mode: question.mode,
    relationId: question.relationPlace?.id,
    compareId: question.comparePlace?.id,
    reteachFact: reteachFactForQuestion(question),
  };
}

/** V7.44: rebuild the same missed fact/relation in a later session. */
export function createQuestionFromWeakFact(
  fact: WeakFact,
  allPlaces: Place[],
  rng: () => number = Math.random,
): QuizQuestion | null {
  const place = allPlaces.find((p) => p.id === fact.placeId);
  if (!place) return null;
  const byId = (id?: string) => allPlaces.find((p) => p.id === id);
  return createReviewQuestion(
    {
      id: `stored-${fact.key}`,
      place,
      mode: fact.mode,
      prompt: '',
      options: [place],
      correctId: place.id,
      isReview: true,
      relationPlace: byId(fact.relationId),
      comparePlace: byId(fact.compareId),
      reviewKey: fact.key,
      reteachFact: fact.reteachFact,
    },
    allPlaces,
    rng,
  );
}

function withReviewIdentity(question: QuizQuestion): QuizQuestion {
  return { ...question, reviewKey: reviewKeyForQuestion(question), reteachFact: reteachFactForQuestion(question) };
}

export function filterPlaces(
  places: Place[],
  searchQuery: string,
  continent: ContinentFilter,
): Place[] {
  const q = searchQuery.trim().toLowerCase();
  return places.filter((p) => {
    const matchesContinent =
      continent === 'All' ||
      p.continent === continent ||
      p.continent.split('/').map((c) => c.trim()).includes(continent);
    if (!matchesContinent) return false;
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.capital.toLowerCase().includes(q) ||
      p.continent.toLowerCase().includes(q) ||
      p.language.toLowerCase().includes(q) ||
      p.status.toLowerCase().includes(q)
    );
  });
}

export function shuffleWithRng<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getDifficultyPool(places: Place[], difficulty: Difficulty): Place[] {
  if (difficulty === 'easy') {
    const easy = places.filter((p) => p.difficulty === 'easy');
    return easy.length >= 4 ? easy : places;
  }
  if (difficulty === 'medium') {
    const med = places.filter((p) => p.difficulty === 'easy' || p.difficulty === 'medium');
    return med.length >= 4 ? med : places;
  }
  return places;
}

export function createQuestionForPlace(
  target: Place,
  allPlaces: Place[],
  mode: QuizMode,
  isReview = false,
  rng: () => number = Math.random,
): QuizQuestion {
  if (mode === 'bigger') {
    return createBiggerQuestion(target, allPlaces, isReview, rng);
  }
  if (mode === 'neighbours') {
    return createNeighboursQuestion(target, allPlaces, isReview, rng);
  }
  if (mode === 'border') {
    return createBorderQuestion(target, allPlaces, isReview, rng);
  }
  if (mode === 'flagcolors') {
    return createFlagColorsQuestion(target, allPlaces, isReview, rng);
  }
  const eligible =
    mode === 'flag'
      ? allPlaces.filter((p) => isFlagQuizEligible(p.id) && p.flag !== target.flag)
      : allPlaces.filter((p) => p.capital !== 'None');
  const sameContinent = eligible.filter((p) => p.id !== target.id && p.continent === target.continent);
  const others = eligible.filter((p) => p.id !== target.id && p.continent !== target.continent);
  if (mode === 'spelling') {
    // Prefer names that look/sound close, so spelling really has to be heard.
    const close = (p: Place) =>
      p.name[0]?.toLowerCase() === target.name[0]?.toLowerCase() ||
      Math.abs(p.name.length - target.name.length) <= 2;
    sameContinent.sort((a, b) => Number(close(b)) - Number(close(a)));
    others.sort((a, b) => Number(close(b)) - Number(close(a)));
  }
  const orderedPool = [
    ...shuffleWithRng(sameContinent, rng),
    ...shuffleWithRng(others, rng),
  ];

  const distractors: Place[] = [];
  const usedVisualClues = new Set<string>(mode === 'flag' ? [target.flag] : []);
  for (const candidate of orderedPool) {
    if (distractors.length >= 3) break;
    if (mode === 'flag' && usedVisualClues.has(candidate.flag)) continue;
    if (mode === 'flag') usedVisualClues.add(candidate.flag);
    distractors.push(candidate);
  }

  const options = shuffleWithRng([target, ...distractors], rng);

  let prompt = '';
  if (mode === 'flag') {
    prompt = 'Which country or place matches this flag?';
  } else if (mode === 'capital') {
    prompt = `What is the capital of ${target.name}?`;
  } else if (mode === 'shape') {
    prompt = 'Which country or place has this shape?';
  } else if (mode === 'spelling') {
    prompt = 'Listen to the name, then choose the correct spelling.';
  } else {
    prompt = `Which country has the capital ${target.capital}?`;
  }

  return withReviewIdentity({
    id: `${target.id}-${mode}-${isReview ? 'rev' : 'std'}-${Math.floor(rng() * 1e6)}`,
    place: target,
    mode,
    prompt,
    options,
    correctId: target.id,
    isReview,
  });
}


/**
 * True-size game: the correct answer is whichever of the two places is
 * really larger, using area computed from the bundled map polygons.
 * The pair is chosen with a clear size gap so the answer is never a
 * coin-flip between near-equal countries.
 */
function createBiggerQuestion(
  target: Place,
  allPlaces: Place[],
  isReview: boolean,
  rng: () => number,
): QuizQuestion {
  const targetArea = getPlaceAreaKm2(target.id);
  const candidates = allPlaces.filter(
    (p) => p.id !== target.id && isBiggerQuizEligible(p.id),
  );
  const scored = candidates
    .map((p) => {
      const area = getPlaceAreaKm2(p.id) ?? 0;
      const ratio = targetArea && area ? Math.max(targetArea, area) / Math.min(targetArea, area) : 0;
      return { place: p, area, ratio };
    })
    .filter((c) => c.ratio >= 1.35);
  const fair = scored.filter((c) => c.ratio <= 60);
  const pool = shuffleWithRng(fair.length ? fair : scored, rng);
  const compare = pool[0]?.place ?? candidates[0] ?? target;
  const compareArea = getPlaceAreaKm2(compare.id) ?? 0;
  const larger = (targetArea ?? 0) >= compareArea ? target : compare;
  const smaller = larger.id === target.id ? compare : target;
  return withReviewIdentity({
    id: `${larger.id}-bigger-${isReview ? 'rev' : 'std'}-${Math.floor(rng() * 1e6)}`,
    place: larger,
    mode: 'bigger',
    prompt: 'Which one is really bigger in true size?',
    options: shuffleWithRng([larger, smaller], rng),
    correctId: larger.id,
    isReview,
    comparePlace: smaller,
    relationPlace: smaller,
  });
}

function createNeighboursQuestion(target: Place, allPlaces: Place[], isReview: boolean, rng: () => number): QuizQuestion {
  const neighbours = getNeighbourPlaces(target.id).filter((p) => allPlaces.some((a) => a.id === p.id));
  const correct = shuffleWithRng(neighbours, rng)[0] ?? target;
  const neighbourIds = new Set(neighbours.map((p) => p.id));
  const distractors = shuffleWithRng(allPlaces.filter((p) => p.id !== target.id && p.id !== correct.id && !neighbourIds.has(p.id) && p.continent === target.continent), rng).slice(0, 3);
  const fallback = shuffleWithRng(allPlaces.filter((p) => p.id !== target.id && p.id !== correct.id && !neighbourIds.has(p.id) && !distractors.includes(p)), rng);
  while (distractors.length < 3 && fallback.length) distractors.push(fallback.pop()!);
  return withReviewIdentity({
    id: `${target.id}-neighbours-${isReview ? 'rev' : 'std'}-${Math.floor(rng() * 1e6)}`,
    place: correct,
    mode: 'neighbours',
    prompt: `Which country shares a land border with ${flagText(target)}${target.name}?`,
    options: shuffleWithRng([correct, ...distractors], rng),
    correctId: correct.id,
    isReview,
    comparePlace: target,
    relationPlace: target,
  });
}

/** One shortest land route start -> ... -> destination, or null.
 *  Each step must be a real 1-border step under getBorderDistance, so an
 *  overseas-territory geometry touch (France/Brazil) is never a trail step. */
export function shortestBorderRoute(startId: string, destinationId: string): string[] | null {
  const total = getBorderDistance(startId, destinationId);
  if (total === null) return null;
  const route = [startId];
  let currentId = startId;
  for (let remaining = total; remaining > 0; remaining--) {
    const next = getNeighbourPlaces(currentId)
      .filter((n) => getBorderDistance(currentId, n.id) === 1 && getBorderDistance(n.id, destinationId) === remaining - 1)
      .sort((a, b) => a.name.localeCompare(b.name))[0];
    if (!next) return null;
    route.push(next.id);
    currentId = next.id;
  }
  return route;
}

function borderQuestion(
  start: Place,
  destination: Place,
  correct: Place,
  allPlaces: Place[],
  isReview: boolean,
  rng: () => number,
): QuizQuestion | null {
  const distance = getBorderDistance(start.id, destination.id);
  if (distance === null || distance < BORDER_TRAIL_MIN_BORDERS || distance > BORDER_TRAIL_MAX_BORDERS) return null;
  // Every valid shortest first step (real 1-border steps only) is excluded
  // from distractors, so the question can never have two correct answers.
  const validNext = getNeighbourPlaces(start.id).filter(
    (n) => getBorderDistance(start.id, n.id) === 1 && getBorderDistance(n.id, destination.id) === distance - 1,
  );
  if (!validNext.some((n) => n.id === correct.id)) return null;
  const validIds = new Set(validNext.map((n) => n.id));
  const distractors = shuffleWithRng(
    allPlaces.filter((p) => p.id !== start.id && p.id !== destination.id && !validIds.has(p.id)),
    rng,
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  const routeIds = shortestBorderRoute(start.id, destination.id);
  const nameOf = (id: string) => allPlaces.find((p) => p.id === id)?.name ?? id;
  // Reteach the exact route through the chosen correct step, not just any route.
  const tail = routeIds && routeIds[1] === correct.id ? routeIds : null;
  const reteachFact = tail
    ? `Shortest route: ${tail.map(nameOf).join(' \u2192 ')} (${distance} borders).`
    : `From ${start.name}, go to ${correct.name} next on a shortest ${distance}-border land route to ${destination.name}.`;
  return withReviewIdentity({
    id: `${start.id}-border-${isReview ? 'rev' : 'std'}-${Math.floor(rng() * 1e6)}`,
    place: correct,
    mode: 'border',
    prompt: `Border Trails: travel ${flagText(start)}${start.name} \u2192 ${flagText(destination)}${destination.name} (${distance} borders). Which country is a correct next step on a shortest land-border route?`,
    options: shuffleWithRng([correct, ...distractors], rng),
    correctId: correct.id,
    isReview,
    comparePlace: destination,
    relationPlace: start,
    reteachFact,
  });
}

function createBorderQuestion(target: Place, allPlaces: Place[], isReview: boolean, rng: () => number): QuizQuestion {
  // Border Trails: only valid routes 2-3 borders away, never start=destination.
  const destinations = shuffleWithRng(allPlaces.filter((p) => {
    if (p.id === target.id) return false;
    const d = getBorderDistance(target.id, p.id);
    return d !== null && d >= BORDER_TRAIL_MIN_BORDERS && d <= BORDER_TRAIL_MAX_BORDERS;
  }), rng);
  for (const destination of destinations) {
    const distance = getBorderDistance(target.id, destination.id) ?? 0;
    const validNext = getNeighbourPlaces(target.id).filter(
      (n) => getBorderDistance(target.id, n.id) === 1 && getBorderDistance(n.id, destination.id) === distance - 1,
    );
    if (!validNext.length) continue;
    const question = borderQuestion(target, destination, shuffleWithRng(validNext, rng)[0], allPlaces, isReview, rng);
    if (question) return question;
  }
  // No route within the limit for this start in this pool: fall back to a
  // Neighbours question (its own identity) rather than invent a long route.
  return createNeighboursQuestion(target, allPlaces, isReview, rng);
}

/**
 * Review Queue identity: rebuild the SAME missed fact/relation, not a new
 * question about the correct place. Neighbours keeps its anchor, Border
 * Trails keeps start + destination + correct next step, Bigger keeps the
 * exact pair; single-place modes keep that place and mode. Distractors are
 * fresh so the answer still has to be recalled, not position-memorised.
 */
export function createReviewQuestion(
  original: QuizQuestion,
  allPlaces: Place[],
  rng: () => number = Math.random,
): QuizQuestion {
  const reviewKey = reviewKeyForQuestion(original);
  const reteachFact = reteachFactForQuestion(original);
  const finish = (q: QuizQuestion): QuizQuestion => ({ ...q, isReview: true, reviewKey, reteachFact });

  if (original.mode === 'neighbours') {
    const anchor = original.relationPlace ?? original.comparePlace;
    if (anchor) {
      const neighbourIds = new Set(getNeighbourPlaces(anchor.id).map((n) => n.id));
      if (neighbourIds.has(original.correctId)) {
        const distractors = shuffleWithRng(
          allPlaces.filter((p) => p.id !== anchor.id && p.id !== original.correctId && !neighbourIds.has(p.id)),
          rng,
        ).slice(0, 3);
        if (distractors.length === 3) {
          return finish({
            id: `${anchor.id}-neighbours-rev-${Math.floor(rng() * 1e6)}`,
            place: original.place,
            mode: 'neighbours',
            prompt: `Which country shares a land border with ${flagText(anchor)}${anchor.name}?`,
            options: shuffleWithRng([original.place, ...distractors], rng),
            correctId: original.correctId,
            isReview: true,
            comparePlace: anchor,
            relationPlace: anchor,
          });
        }
      }
    }
  }
  if (original.mode === 'border') {
    const start = original.relationPlace;
    const destination = original.comparePlace;
    if (start && destination) {
      const question = borderQuestion(start, destination, original.place, allPlaces, true, rng);
      if (question) return finish(question);
    }
  }
  if (original.mode === 'bigger' && original.comparePlace) {
    return finish({
      id: `${original.place.id}-bigger-rev-${Math.floor(rng() * 1e6)}`,
      place: original.place,
      mode: 'bigger',
      prompt: 'Which one is really bigger in true size?',
      options: shuffleWithRng([original.place, original.comparePlace], rng),
      correctId: original.correctId,
      isReview: true,
      comparePlace: original.comparePlace,
      relationPlace: original.comparePlace,
    });
  }
  // Single-place modes (and legacy questions without relation data):
  // same place, same mode.
  return finish(createQuestionForPlace(original.place, allPlaces, original.mode, true, rng));
}

function createFlagColorsQuestion(target: Place, allPlaces: Place[], isReview: boolean, rng: () => number): QuizQuestion {
  const colorKey = (id: string) => [...(getFlagColors(id) ?? [])].sort().join('|');
  const targetColors = colorKey(target.id);
  const seenColorSets = new Set([targetColors]);
  const distractors: Place[] = [];
  for (const candidate of shuffleWithRng(allPlaces.filter((p) => p.id !== target.id && getFlagColors(p.id)), rng)) {
    const key = colorKey(candidate.id);
    if (seenColorSets.has(key)) continue;
    seenColorSets.add(key);
    distractors.push(candidate);
    if (distractors.length >= 3) break;
  }
  return withReviewIdentity({
    id: `${target.id}-flagcolors-${isReview ? 'rev' : 'std'}-${Math.floor(rng() * 1e6)}`,
    place: target,
    mode: 'flagcolors',
    prompt: `Paint the Flag: which colours are in the flag of ${target.name}?`,
    options: shuffleWithRng([target, ...distractors], rng),
    correctId: target.id,
    isReview,
  });
}

const BORDER_TRAIL_ELIGIBLE = new Map<string, boolean>();
/** A Border Trails start needs a real destination within the limit.
 *  Leaf pairs (Dominican Republic <-> Haiti) have a neighbour but no
 *  2-border destination, so they must never be chosen as a trail start. */
export function hasBorderTrail(placeId: string): boolean {
  const cached = BORDER_TRAIL_ELIGIBLE.get(placeId);
  if (cached !== undefined) return cached;
  const eligible = getNeighbourPlaces(placeId).some(
    (next) =>
      getBorderDistance(placeId, next.id) === 1 &&
      getNeighbourPlaces(next.id).some(
        (destination) =>
          destination.id !== placeId &&
          getBorderDistance(placeId, destination.id) === BORDER_TRAIL_MIN_BORDERS,
      ),
  );
  BORDER_TRAIL_ELIGIBLE.set(placeId, eligible);
  return eligible;
}

export function isQuizModeEligible(place: Place, mode: QuizMode): boolean {
  if (mode === 'flag') return isFlagQuizEligible(place.id);
  if (mode === 'shape') return isShapeQuizEligible(place.id);
  if (mode === 'bigger') return isBiggerQuizEligible(place.id);
  if (mode === 'neighbours') return isNeighboursQuizEligible(place.id);
  if (mode === 'border') return hasBorderTrail(place.id);
  if (mode === 'flagcolors') return Boolean(getFlagColors(place.id));
  return place.capital !== 'None';
}

export function buildQuizDeck(
  places: Place[],
  difficulty: Difficulty,
  mode: QuizMode,
  weakIds: string[],
  count = 8,
  rng: () => number = Math.random,
  weakFacts: WeakFact[] = [],
): QuizQuestion[] {
  const modePlaces =
    mode === 'mixed'
      ? places.filter((p) => p.capital !== 'None')
      : places.filter((p) => isQuizModeEligible(p, mode));
  const pool = getDifficultyPool(modePlaces, difficulty);
  const weakSet = new Set(weakIds);
  const weakCandidates = shuffleWithRng(
    pool.filter((p) => weakSet.has(p.id)),
    rng,
  );
  const freshCandidates = shuffleWithRng(
    pool.filter((p) => !weakSet.has(p.id)),
    rng,
  );

  const chosen = [...weakCandidates, ...freshCandidates].slice(0, Math.min(count, pool.length));
  // V7.44: a weak place with a stored missed fact is retested on that
  // exact fact when this deck's mode allows it (always in Mixed).
  const factQuestion = (place: Place): QuizQuestion | null => {
    const fact = weakFacts.find((f) => f.placeId === place.id && (mode === 'mixed' || f.mode === mode));
    return fact ? createQuestionFromWeakFact(fact, places, rng) : null;
  };
  if (mode !== 'mixed') {
    return chosen.map((place) => factQuestion(place) ?? createQuestionForPlace(place, modePlaces, mode, weakSet.has(place.id), rng));
  }
  // Mixed Games rotates every game type. Shape/bigger need map geometry,
  // so swap in an eligible unused place when the drawn one has none.
  const rotation: QuizMode[] = ['flag', 'capital', 'shape', 'spelling', 'bigger', 'neighbours', 'border', 'flagcolors', 'country'];
  const usedIds = new Set(chosen.map((p) => p.id));
  return chosen.map((place, i) => {
    const stored = factQuestion(place);
    if (stored) return stored;
    const questionMode = rotation[i % rotation.length];
    let target = place;
    if (!isQuizModeEligible(target, questionMode)) {
      const swap = shuffleWithRng(
        places.filter((p) => !usedIds.has(p.id) && isQuizModeEligible(p, questionMode)),
        rng,
      )[0];
      if (swap) {
        usedIds.delete(place.id);
        usedIds.add(swap.id);
        target = swap;
      }
    }
    const effectiveMode = isQuizModeEligible(target, questionMode) ? questionMode : 'capital';
    return createQuestionForPlace(target, places, effectiveMode, weakSet.has(target.id), rng);
  });
}

export interface QuizSessionState {
  deck: QuizQuestion[];
  currentIndex: number;
  score: number;
  streak: number;
  bestSessionStreak: number;
  correctCount: number;
  answeredCount: number;
  wrongPlaceIds: string[];
  finished: boolean;
}

export function createQuizSession(deck: QuizQuestion[]): QuizSessionState {
  return {
    deck,
    currentIndex: 0,
    score: 0,
    streak: 0,
    bestSessionStreak: 0,
    correctCount: 0,
    answeredCount: 0,
    wrongPlaceIds: [],
    finished: deck.length === 0,
  };
}

/**
 * Applies a player's answer, calculates streak-weighted points from the
 * authoritative current streak (preventing stale session streaks when switching
 * between normal Quiz and Pakistan Challenge), and schedules wrong answers to repeat.
 */
export function submitQuizAnswer(
  session: QuizSessionState,
  selectedId: string,
  allPlaces: Place[],
  rng: () => number = Math.random,
  authoritativeStreak?: number,
): { nextSession: QuizSessionState; isCorrect: boolean } {
  const current = session.deck[session.currentIndex];
  if (!current || session.finished) {
    return { nextSession: session, isCorrect: false };
  }

  const baseStreak =
    typeof authoritativeStreak === 'number' && Number.isFinite(authoritativeStreak)
      ? Math.max(0, Math.trunc(authoritativeStreak))
      : session.streak;

  const isCorrect = selectedId === current.correctId;
  const nextStreak = isCorrect ? baseStreak + 1 : 0;
  const pointsEarned = isCorrect ? 10 + Math.min(baseStreak, 5) * 2 : 0;
  const nextDeck = [...session.deck];
  const nextWrongIds = [...session.wrongPlaceIds];

  if (!isCorrect) {
    if (!nextWrongIds.includes(current.place.id)) {
      nextWrongIds.push(current.place.id);
    }
    // Dedupe by the exact missed relation, not just the correct place:
    // missing two different relations about one place queues both reviews.
    const missedKey = reviewKeyForQuestion(current);
    const existingReviewsForRelation = nextDeck
      .slice(session.currentIndex + 1)
      .filter((q) => q.isReview && reviewKeyForQuestion(q) === missedKey).length;
    if (existingReviewsForRelation === 0 && nextDeck.length < 18) {
      const insertAt = Math.min(session.currentIndex + 3, nextDeck.length);
      nextDeck.splice(insertAt, 0, createReviewQuestion(current, allPlaces, rng));
    }
  }

  return {
    isCorrect,
    nextSession: {
      ...session,
      deck: nextDeck,
      score: session.score + pointsEarned,
      streak: nextStreak,
      bestSessionStreak: Math.max(session.bestSessionStreak, nextStreak),
      correctCount: session.correctCount + (isCorrect ? 1 : 0),
      answeredCount: session.answeredCount + 1,
      wrongPlaceIds: nextWrongIds,
    },
  };
}

export function advanceQuizQuestion(session: QuizSessionState): QuizSessionState {
  const nextIndex = session.currentIndex + 1;
  if (nextIndex >= session.deck.length) {
    return { ...session, finished: true };
  }
  return { ...session, currentIndex: nextIndex };
}


/** V7.36 Custom Quiz: Rio picks continent, topics, count, weak-only.
 *  Targets come only from the chosen pool; wrong answers may come from
 *  anywhere so small continents (Oceania, Antarctica) still get 4 options. */
export interface CustomQuizOptions {
  continent: ContinentFilter;
  topics: QuizMode[];
  difficulty: Difficulty;
  count: number;
  weakOnly: boolean;
}

export function customQuizPool(places: Place[], options: CustomQuizOptions, weakIds: string[]): Place[] {
  const topics = options.topics.filter((t) => t !== 'mixed');
  if (!topics.length) return [];
  const weakSet = new Set(weakIds);
  const inContinent = filterPlaces(places, '', options.continent);
  const eligible = inContinent.filter((place) => topics.some((t) => isQuizModeEligible(place, t)));
  const byDifficulty = getDifficultyPool(eligible, options.difficulty);
  // getDifficultyPool falls back to its input when too few; keep that honest pool.
  const pool = options.weakOnly ? byDifficulty.filter((place) => weakSet.has(place.id)) : byDifficulty;
  return pool;
}

export function buildCustomQuizDeck(
  places: Place[],
  options: CustomQuizOptions,
  weakIds: string[],
  rng: () => number = Math.random,
  weakFacts: WeakFact[] = [],
): QuizQuestion[] {
  const topics = options.topics.filter((t) => t !== 'mixed');
  const pool = customQuizPool(places, options, weakIds);
  if (!topics.length || !pool.length) return [];
  const weakSet = new Set(weakIds);
  const ordered = [
    ...shuffleWithRng(pool.filter((p) => weakSet.has(p.id)), rng),
    ...shuffleWithRng(pool.filter((p) => !weakSet.has(p.id)), rng),
  ];
  const chosen = ordered.slice(0, Math.min(Math.max(1, options.count), pool.length));
  const topicOrder = shuffleWithRng(topics, rng);
  return chosen.map((place, i) => {
    // V7.44: retest the exact missed fact when its topic was chosen.
    const fact = weakFacts.find((f) => f.placeId === place.id && (topics as QuizMode[]).includes(f.mode));
    const stored = fact ? createQuestionFromWeakFact(fact, places, rng) : null;
    if (stored) return stored;
    // Rotate chosen topics; if this place cannot do that topic, use the
    // first chosen topic it can do (pool guarantees at least one).
    let topic = topicOrder[i % topicOrder.length];
    if (!isQuizModeEligible(place, topic)) {
      topic = topics.find((t) => isQuizModeEligible(place, t)) ?? 'capital';
    }
    return createQuestionForPlace(place, places, topic, weakSet.has(place.id), rng);
  });
}

export function selectDailyChallengeIds(
  places: Place[],
  dateKey: string,
  learnedIds: string[],
  count = 10,
): string[] {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const rng = () => {
    hash = (hash + 0x6d2b79f5) | 0;
    let t = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const learnedSet = new Set(learnedIds);
  const unlearned = shuffleWithRng(
    places.filter((p) => !learnedSet.has(p.id)),
    rng,
  );
  const learned = shuffleWithRng(
    places.filter((p) => learnedSet.has(p.id)),
    rng,
  );

  return [...unlearned, ...learned].slice(0, Math.min(count, places.length)).map((p) => p.id);
}

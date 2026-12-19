import { flagText } from './customFlags';
import { isFlagQuizEligible } from '../data/flagMetadata';
import { getFlagColors } from '../data/flagColors';
import { getBorderDistance, getNeighbourPlaces, getPlaceAreaKm2, isBiggerQuizEligible, isNeighboursQuizEligible, isShapeQuizEligible } from '../data/geoIndex';
import { ContinentFilter, Difficulty, Place, QuizMode, QuizQuestion } from '../types/earthquest';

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

  return {
    id: `${target.id}-${mode}-${isReview ? 'rev' : 'std'}-${Math.floor(rng() * 1e6)}`,
    place: target,
    mode,
    prompt,
    options,
    correctId: target.id,
    isReview,
  };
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
  return {
    id: `${larger.id}-bigger-${isReview ? 'rev' : 'std'}-${Math.floor(rng() * 1e6)}`,
    place: larger,
    mode: 'bigger',
    prompt: 'Which one is really bigger in true size?',
    options: shuffleWithRng([larger, smaller], rng),
    correctId: larger.id,
    isReview,
    comparePlace: smaller,
  };
}

function createNeighboursQuestion(target: Place, allPlaces: Place[], isReview: boolean, rng: () => number): QuizQuestion {
  const neighbours = getNeighbourPlaces(target.id).filter((p) => allPlaces.some((a) => a.id === p.id));
  const correct = shuffleWithRng(neighbours, rng)[0] ?? target;
  const neighbourIds = new Set(neighbours.map((p) => p.id));
  const distractors = shuffleWithRng(allPlaces.filter((p) => p.id !== target.id && p.id !== correct.id && !neighbourIds.has(p.id) && p.continent === target.continent), rng).slice(0, 3);
  const fallback = shuffleWithRng(allPlaces.filter((p) => p.id !== target.id && p.id !== correct.id && !neighbourIds.has(p.id) && !distractors.includes(p)), rng);
  while (distractors.length < 3 && fallback.length) distractors.push(fallback.pop()!);
  return {
    id: `${target.id}-neighbours-${isReview ? 'rev' : 'std'}-${Math.floor(rng() * 1e6)}`,
    place: correct,
    mode: 'neighbours',
    prompt: `Which country shares a land border with ${flagText(target)}${target.name}?`,
    options: shuffleWithRng([correct, ...distractors], rng),
    correctId: correct.id,
    isReview,
    comparePlace: target,
  };
}

function createBorderQuestion(target: Place, allPlaces: Place[], isReview: boolean, rng: () => number): QuizQuestion {
  // Border Trails: only valid routes 2-4 borders away, never start=destination,
  // and every other shortest first step is excluded from distractors.
  const destinations = shuffleWithRng(allPlaces.filter((p) => {
    if (p.id === target.id) return false;
    const d = getBorderDistance(target.id, p.id);
    return d !== null && d >= 2 && d <= 4;
  }), rng);
  for (const destination of destinations) {
    const destinationDistance = getBorderDistance(target.id, destination.id) ?? 0;
    const neighbours = getNeighbourPlaces(target.id);
    const validNext = neighbours.filter((p) => getBorderDistance(p.id, destination.id) === destinationDistance - 1);
    if (!validNext.length) continue;
    const correct = shuffleWithRng(validNext, rng)[0];
    const validIds = new Set(validNext.map((p) => p.id));
    const wrong = shuffleWithRng(allPlaces.filter((p) => p.id !== target.id && p.id !== destination.id && !validIds.has(p.id)), rng);
    const distractors = wrong.slice(0, 3);
    if (distractors.length < 3) continue;
    return {
      id: `${target.id}-border-${isReview ? 'rev' : 'std'}-${Math.floor(rng() * 1e6)}`,
      place: correct,
      mode: 'border',
      prompt: `Border Trails: travel ${flagText(target)}${target.name} → ${flagText(destination)}${destination.name}. Which country is a correct next step on a shortest land-border route?`,
      options: shuffleWithRng([correct, ...distractors], rng),
      correctId: correct.id,
      isReview,
      comparePlace: destination,
    };
  }
  // No valid route for this start (e.g. island pair): fall back to Neighbours question.
  return createNeighboursQuestion(target, allPlaces, isReview, rng);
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
  return {
    id: `${target.id}-flagcolors-${isReview ? 'rev' : 'std'}-${Math.floor(rng() * 1e6)}`,
    place: target,
    mode: 'flagcolors',
    prompt: `Paint the Flag: which colours are in the flag of ${target.name}?`,
    options: shuffleWithRng([target, ...distractors], rng),
    correctId: target.id,
    isReview,
  };
}

export function isQuizModeEligible(place: Place, mode: QuizMode): boolean {
  if (mode === 'flag') return isFlagQuizEligible(place.id);
  if (mode === 'shape') return isShapeQuizEligible(place.id);
  if (mode === 'bigger') return isBiggerQuizEligible(place.id);
  if (mode === 'neighbours' || mode === 'border') return isNeighboursQuizEligible(place.id);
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
  if (mode !== 'mixed') {
    return chosen.map((place) => createQuestionForPlace(place, modePlaces, mode, weakSet.has(place.id), rng));
  }
  // Mixed Games rotates every game type. Shape/bigger need map geometry,
  // so swap in an eligible unused place when the drawn one has none.
  const rotation: QuizMode[] = ['flag', 'capital', 'shape', 'spelling', 'bigger', 'neighbours', 'border', 'flagcolors', 'country'];
  const usedIds = new Set(chosen.map((p) => p.id));
  return chosen.map((place, i) => {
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
    const existingReviewsForPlace = nextDeck
      .slice(session.currentIndex + 1)
      .filter((q) => q.place.id === current.place.id && q.isReview).length;
    if (existingReviewsForPlace === 0 && nextDeck.length < 18) {
      const insertAt = Math.min(session.currentIndex + 3, nextDeck.length);
      const reviewCard = createQuestionForPlace(
        current.place,
        allPlaces,
        current.mode,
        true,
        rng,
      );
      nextDeck.splice(insertAt, 0, reviewCard);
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

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL_PLACES } from './placeRegistry';
import { getBorderDistance, getNeighbourPlaces, isNeighboursQuizEligible } from '../data/geoIndex';
import {
  BORDER_TRAIL_MAX_BORDERS,
  BORDER_TRAIL_MIN_BORDERS,
  buildQuizDeck,
  createQuestionForPlace,
  createQuizSession,
  createReviewQuestion,
  hasBorderTrail,
  isQuizModeEligible,
  reteachFactForQuestion,
  reviewKeyForQuestion,
  shortestBorderRoute,
  submitQuizAnswer,
} from './quizEngine';
import type { QuizQuestion } from '../types/earthquest';

function seededRng(seed = 42) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
const byId = (id: string) => {
  const place = ALL_PLACES.find((p) => p.id === id);
  assert.ok(place, `missing place ${id}`);
  return place;
};
const wrongOptionId = (q: QuizQuestion) => {
  const wrong = q.options.find((o) => o.id !== q.correctId);
  assert.ok(wrong);
  return wrong.id;
};

test('review queue reteaches the exact missed neighbours relation', () => {
  const rng = seededRng(11);
  const q = createQuestionForPlace(byId('pakistan'), ALL_PLACES, 'neighbours', false, rng);
  assert.equal(q.relationPlace?.id, 'pakistan');
  assert.ok(getNeighbourPlaces('pakistan').some((n) => n.id === q.correctId));
  assert.ok(reteachFactForQuestion(q).includes('shares a land border with Pakistan'));

  const { nextSession, isCorrect } = submitQuizAnswer(createQuizSession([q]), wrongOptionId(q), ALL_PLACES, rng);
  assert.equal(isCorrect, false);
  const review = nextSession.deck.find((d) => d.isReview);
  assert.ok(review, 'missed question must queue a review');
  // Same anchor + same correct neighbour, not a new question about the answer.
  assert.equal(review.mode, 'neighbours');
  assert.equal(review.relationPlace?.id, 'pakistan');
  assert.equal(review.correctId, q.correctId);
  assert.equal(reviewKeyForQuestion(review), reviewKeyForQuestion(q));
  assert.equal(reteachFactForQuestion(review), reteachFactForQuestion(q));
  assert.ok(review.prompt.includes('Pakistan'));
  assert.equal(review.options.filter((o) => o.id === review.correctId).length, 1);
});

test('review queue preserves border start, destination and correct next step', () => {
  const rng = seededRng(23);
  let q = createQuestionForPlace(byId('pakistan'), ALL_PLACES, 'border', false, rng);
  for (let i = 0; i < 20 && q.mode !== 'border'; i++) {
    q = createQuestionForPlace(byId('pakistan'), ALL_PLACES, 'border', false, rng);
  }
  assert.equal(q.mode, 'border');
  assert.equal(q.relationPlace?.id, 'pakistan');
  assert.ok(q.comparePlace, 'destination missing');
  const review = createReviewQuestion(q, ALL_PLACES, rng);
  assert.equal(review.mode, 'border');
  assert.equal(review.relationPlace?.id, 'pakistan');
  assert.equal(review.comparePlace?.id, q.comparePlace!.id);
  assert.equal(review.correctId, q.correctId);
  assert.equal(reviewKeyForQuestion(review), reviewKeyForQuestion(q));
  assert.ok(reteachFactForQuestion(review).includes('Pakistan'));
  assert.ok(reteachFactForQuestion(review).includes(q.comparePlace!.name));
});

test('review queue preserves the exact bigger pair and capital fact', () => {
  const rng = seededRng(31);
  const bigger = createQuestionForPlace(byId('pakistan'), ALL_PLACES, 'bigger', false, rng);
  const biggerReview = createReviewQuestion(bigger, ALL_PLACES, rng);
  assert.deepEqual(
    biggerReview.options.map((o) => o.id).sort(),
    bigger.options.map((o) => o.id).sort(),
  );
  assert.equal(biggerReview.correctId, bigger.correctId);
  assert.equal(reviewKeyForQuestion(biggerReview), reviewKeyForQuestion(bigger));
  assert.ok(reteachFactForQuestion(bigger).includes('is bigger than'));

  const capital = createQuestionForPlace(byId('pakistan'), ALL_PLACES, 'capital', false, rng);
  const capitalReview = createReviewQuestion(capital, ALL_PLACES, rng);
  assert.equal(capitalReview.place.id, 'pakistan');
  assert.equal(capitalReview.mode, 'capital');
  assert.ok(reteachFactForQuestion(capital).includes(byId('pakistan').capital));
});

test('different missed relations about one place are not deduped together', () => {
  const rng = seededRng(47);
  const india = byId('india');
  const manual = (anchorId: string): QuizQuestion => ({
    id: `manual-${anchorId}`,
    place: india,
    mode: 'neighbours',
    prompt: `Which country shares a land border with ${byId(anchorId).name}?`,
    options: [india, byId('japan'), byId('brazil'), byId('canada')],
    correctId: 'india',
    comparePlace: byId(anchorId),
    relationPlace: byId(anchorId),
  });
  const missed = manual('pakistan');
  const otherRelationReview = { ...createReviewQuestion(manual('nepal'), ALL_PLACES, rng) };
  assert.notEqual(reviewKeyForQuestion(missed), reviewKeyForQuestion(otherRelationReview));
  const { nextSession } = submitQuizAnswer(
    createQuizSession([missed, otherRelationReview]),
    'japan',
    ALL_PLACES,
    rng,
  );
  const reviews = nextSession.deck.filter((d) => d.isReview);
  assert.equal(reviews.length, 2, 'both distinct relations must stay queued');
  assert.ok(reviews.some((r) => reviewKeyForQuestion(r) === reviewKeyForQuestion(missed)));
});

test('border trails are limited to 2-3 borders and never impossible', () => {
  assert.equal(BORDER_TRAIL_MIN_BORDERS, 2);
  assert.equal(BORDER_TRAIL_MAX_BORDERS, 3);
  // No overseas-territory jump is a trail step.
  assert.equal(shortestBorderRoute('france', 'brazil'), null);
  const route = shortestBorderRoute('pakistan', 'nepal');
  assert.ok(route);
  assert.equal(route.length, 3);
  assert.equal(route[0], 'pakistan');
  assert.equal(route[2], 'nepal');
  for (let i = 0; i + 1 < route.length; i++) {
    assert.equal(getBorderDistance(route[i], route[i + 1]), 1);
  }

  const rng = seededRng(2026);
  for (let deckIndex = 0; deckIndex < 20; deckIndex++) {
    const deck = buildQuizDeck(ALL_PLACES, 'hard', 'border', [], 8, rng);
    for (const q of deck) {
      assert.equal(q.mode, 'border', 'eligible starts must get a real trail, not a fallback');
      assert.ok(q.relationPlace && q.comparePlace);
      const distance = getBorderDistance(q.relationPlace!.id, q.comparePlace!.id);
      assert.ok(distance !== null && distance >= 2 && distance <= BORDER_TRAIL_MAX_BORDERS,
        `route ${q.relationPlace!.id}->${q.comparePlace!.id} is ${distance} borders`);
      assert.equal(getBorderDistance(q.relationPlace!.id, q.correctId), 1, 'correct step must border the start');
      assert.equal(getBorderDistance(q.correctId, q.comparePlace!.id), distance! - 1);
      for (const option of q.options) {
        if (option.id === q.correctId) continue;
        const alsoValid: boolean =
          getBorderDistance(q.relationPlace!.id, option.id) === 1 &&
          getBorderDistance(option.id, q.comparePlace!.id) === distance! - 1;
        assert.equal(alsoValid, false, `${option.id} is a second correct next step`);
      }
    }
  }
});

test('every border-eligible start has a trail within the limit', () => {
  const rng = seededRng(99);
  // Leaf pair: neighbours yes, impossible trail start no.
  assert.equal(isNeighboursQuizEligible('dominican_republic'), true);
  assert.equal(hasBorderTrail('dominican_republic'), false);
  assert.equal(hasBorderTrail('haiti'), false);
  assert.equal(isQuizModeEligible(byId('dominican_republic'), 'border'), false);
  assert.equal(isQuizModeEligible(byId('dominican_republic'), 'neighbours'), true);
  const eligible = ALL_PLACES.filter((p) => hasBorderTrail(p.id));
  assert.ok(eligible.length > 150);
  for (const place of eligible) {
    const q = createQuestionForPlace(place, ALL_PLACES, 'border', false, rng);
    assert.equal(q.mode, 'border', `${place.id} fell back instead of a 2-3 border trail`);
    assert.equal(q.relationPlace?.id, place.id);
  }
});

test('quiz/learn buttons touched are at least 44px; onboarding/privacy wired', () => {
  const quiz = readFileSync(new URL('../components/QuizView.tsx', import.meta.url), 'utf8');
  assert.ok(!quiz.includes('min-h-[34px]') && !quiz.includes('min-h-[40px]'), 'quiz has a sub-44px button');
  assert.ok(quiz.includes('Remember: {reteachFactForQuestion(current)}'), 'feedback must reteach the missed fact');

  const learn = readFileSync(new URL('../components/LearnView.tsx', import.meta.url), 'utf8');
  assert.ok(learn.includes('<OnboardingPrivacy />'), 'onboarding/privacy must be wired into Learn');
  assert.ok(learn.includes('min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-400'), 'Drill in Quiz must be 44px');

  const card = readFileSync(new URL('../components/OnboardingPrivacy.tsx', import.meta.url), 'utf8');
  assert.ok(card.includes('min-h-[44px]'));
  assert.ok(card.includes('saved in this browser on your phone'));
  assert.ok(card.includes('does not need an account'));
  assert.ok(card.includes('Review Queue'));
});

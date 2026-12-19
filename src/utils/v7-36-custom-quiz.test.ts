import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL_PLACES } from './placeRegistry';
import { buildCustomQuizDeck, customQuizPool } from './quizEngine';

const read = (p: string) => readFileSync(p, 'utf8');
// Deterministic rng so the deck is stable in tests.
const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

test('V7.36 custom quiz: continent + topics + count honoured', () => {
  const deck = buildCustomQuizDeck(
    ALL_PLACES,
    { continent: 'Oceania', topics: ['flag', 'capital'], difficulty: 'hard', count: 10, weakOnly: false },
    [],
    seeded(7),
  );
  assert.equal(deck.length, 10);
  for (const q of deck) {
    assert.ok(q.mode === 'flag' || q.mode === 'capital', `topic ${q.mode}`);
    assert.equal(q.place.continent, 'Oceania', `${q.place.name} in Oceania`);
    assert.ok(q.options.some((o) => o.id === q.correctId), 'correct option present');
    assert.equal(new Set(q.options.map((o) => o.id)).size, q.options.length, 'no duplicate options');
  }
  assert.equal(new Set(deck.map((q) => q.place.id)).size, deck.length, 'no repeated place');
});

test('V7.36 custom quiz: count caps at pool, weak-only, empty choices honest', () => {
  const oceaniaPool = customQuizPool(ALL_PLACES, { continent: 'Oceania', topics: ['capital'], difficulty: 'hard', count: 20, weakOnly: false }, []);
  const capped = buildCustomQuizDeck(
    ALL_PLACES,
    { continent: 'Oceania', topics: ['capital'], difficulty: 'hard', count: 20, weakOnly: false },
    [],
    seeded(3),
  );
  assert.equal(capped.length, Math.min(20, oceaniaPool.length), 'count caps at pool size');
  // Antarctica has no capital, so capital topic honestly matches nothing there.
  assert.equal(customQuizPool(ALL_PLACES, { continent: 'Antarctica', topics: ['capital'], difficulty: 'hard', count: 5, weakOnly: false }, []).length, 0);

  const weak = ['pakistan', 'japan', 'france'];
  const weakDeck = buildCustomQuizDeck(
    ALL_PLACES,
    { continent: 'All', topics: ['capital'], difficulty: 'hard', count: 10, weakOnly: true },
    weak,
    seeded(5),
  );
  assert.equal(weakDeck.length, 3);
  assert.ok(weakDeck.every((q) => weak.includes(q.place.id)), 'weak-only targets');

  assert.equal(customQuizPool(ALL_PLACES, { continent: 'All', topics: [], difficulty: 'hard', count: 10, weakOnly: false }, []).length, 0);
  assert.equal(buildCustomQuizDeck(ALL_PLACES, { continent: 'All', topics: ['flag'], difficulty: 'hard', count: 10, weakOnly: true }, [], seeded(1)).length, 0);
});

test('V7.36 custom quiz: builder UI wired, one badge, no duplicate builder', () => {
  const quiz = read('src/components/QuizView.tsx');
  assert.equal(quiz.split('Build My Own Quiz').length - 1, 1);
  assert.match(quiz, /Start My Custom Quiz/);
  assert.match(quiz, /Only my weak countries/);
  assert.match(quiz, /onPlayAgainQuiz/);
  const app = read('src/App.tsx');
  assert.match(app, /buildCustomQuizDeck/);
  assert.match(app, /handlePlayAgainQuiz/);
  assert.equal(read('src/components/TopHud.tsx').split('V7.37 True Size Optional').length - 1, 1);
});

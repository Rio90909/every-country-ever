import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COUNTRIES } from '../data/countries.ts';
import { HIDDEN_PLACES, SPECIAL_PLACES } from '../data/hiddenPlaces.ts';
import {
  buildCustomQuizDeck,
  buildQuizDeck,
  createQuestionForPlace,
  createQuestionFromWeakFact,
  weakFactFromQuestion,
} from './quizEngine.ts';
import { applyAnswerToWeakState, sanitizeWeakFacts } from './weakFacts.ts';
import { validateProgress } from './progressValidation.ts';
import { buildExportBackupObject, EARTHQUEST_APP_VERSION } from './progressBackup.ts';

const ALL = [...COUNTRIES, ...HIDDEN_PLACES, ...SPECIAL_PLACES];
const byId = (id: string) => ALL.find((p) => p.id === id)!;
const rng = () => 0.42;

test('V7.44 missed neighbours fact is stored with its exact anchor', () => {
  const q = createQuestionForPlace(byId('pakistan'), ALL, 'neighbours', false, rng);
  const fact = weakFactFromQuestion(q);
  assert.equal(fact.mode, 'neighbours');
  assert.equal(fact.placeId, q.place.id);
  assert.ok(fact.relationId, 'anchor kept');
  assert.match(fact.reteachFact, /shares a land border with/);
  // Rebuilt in a "later session" from the stored fact alone: same relation.
  const rebuilt = createQuestionFromWeakFact(fact, ALL, rng)!;
  assert.equal(rebuilt.reviewKey, fact.key);
  assert.equal(rebuilt.correctId, q.correctId);
  assert.equal(rebuilt.relationPlace?.id, fact.relationId);
  assert.equal(rebuilt.reteachFact, fact.reteachFact);
});

test('V7.44 correct on another topic does not erase the missed fact', () => {
  const capitalFact = weakFactFromQuestion(
    createQuestionForPlace(byId('japan'), ALL, 'capital', false, rng),
  );
  let state = applyAnswerToWeakState([], [], { isCorrect: false, placeId: 'japan', fact: capitalFact });
  assert.deepEqual(state.weakIds, ['japan']);
  assert.equal(state.weakFacts.length, 1);
  // Correct flag answer about Japan: capital fact must survive.
  const flagFact = weakFactFromQuestion(
    createQuestionForPlace(byId('japan'), ALL, 'flag', false, rng),
  );
  state = applyAnswerToWeakState(state.weakIds, state.weakFacts, {
    isCorrect: true, placeId: 'japan', fact: flagFact,
  });
  assert.deepEqual(state.weakIds, ['japan'], 'still weak: capital not retested');
  assert.equal(state.weakFacts[0].key, capitalFact.key);
  // Correct on the exact missed fact clears place and fact.
  state = applyAnswerToWeakState(state.weakIds, state.weakFacts, {
    isCorrect: true, placeId: 'japan', fact: capitalFact,
  });
  assert.deepEqual(state.weakIds, []);
  assert.deepEqual(state.weakFacts, []);
});

test('V7.44 damaged facts drop one by one, old saves without facts load', () => {
  const valid = new Set(ALL.map((p) => p.id));
  const good = weakFactFromQuestion(createQuestionForPlace(byId('france'), ALL, 'capital', false, rng));
  const cleaned = sanitizeWeakFacts(
    [good, { key: 'x', placeId: 'nope', mode: 'capital', reteachFact: 'y' }, 'junk', null,
     { ...good }, { key: 'k2', placeId: 'france', mode: 'bogus', reteachFact: 'y' }],
    valid,
  );
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].key, good.key);

  const base = {
    learnedIds: [], weakIds: ['france'], highScore: 0, totalCorrect: 0,
    totalAnswered: 0, currentStreak: 0, bestStreak: 0,
    dailyDate: '2026-12-19', dailyIds: [], dailyCompletedIds: [],
  };
  const oldSave = validateProgress(base, ALL); // no weakFacts field at all
  assert.ok(oldSave.ok);
  if (oldSave.ok) assert.deepEqual(oldSave.progress.weakFacts, []);
  const damaged = validateProgress({ ...base, weakFacts: 'broken' }, ALL);
  assert.ok(damaged.ok, 'damaged optional facts cannot blank progress');
  const withFact = validateProgress({ ...base, weakIds: [], weakFacts: [good] }, ALL);
  assert.ok(withFact.ok);
  if (withFact.ok) {
    assert.deepEqual(withFact.progress.weakIds, ['france'], 'fact keeps place weak');
    assert.equal(withFact.progress.weakFacts?.length, 1);
  }
});

test('V7.44 decks retest the exact missed fact (mixed + custom)', () => {
  const fact = weakFactFromQuestion(
    createQuestionForPlace(byId('egypt'), ALL, 'capital', false, rng),
  );
  const mixed = buildQuizDeck(ALL, 'hard', 'mixed', ['egypt'], 8, rng, [fact]);
  const egyptQ = mixed.find((q) => q.place.id === 'egypt');
  assert.ok(egyptQ, 'weak place in deck');
  assert.equal(egyptQ!.mode, 'capital');
  assert.equal(egyptQ!.reviewKey, fact.key);

  const custom = buildCustomQuizDeck(
    ALL,
    { continent: 'All', topics: ['capital', 'flag'], difficulty: 'hard', count: 5, weakOnly: true },
    ['egypt'], rng, [fact],
  );
  assert.equal(custom.length, 1);
  assert.equal(custom[0].reviewKey, fact.key);
});

test('V7.44 export carries facts and the real app version', () => {
  assert.equal(EARTHQUEST_APP_VERSION, '7.52');
  const fact = weakFactFromQuestion(
    createQuestionForPlace(byId('brazil'), ALL, 'capital', false, rng),
  );
  const backup = buildExportBackupObject({
    learnedIds: [], weakIds: ['brazil'], weakFacts: [fact], highScore: 0,
    totalCorrect: 0, totalAnswered: 0, currentStreak: 0, bestStreak: 0,
    dailyDate: '2026-12-19', dailyIds: [], dailyCompletedIds: [],
  });
  assert.equal(backup.appVersion, '7.52');
  assert.equal(backup.progress.weakFacts?.length, 1);
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(hud.split('V7.52 Settings Reset').length - 1, 1, 'exactly one badge');
});

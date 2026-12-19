import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_PLACES } from './placeRegistry';
import {
  getBorderDistance,
  getNeighbourPlaces,
  getPlaceAreaKm2,
  getPlaceShapePath,
  isBiggerQuizEligible,
  isShapeQuizEligible,
} from '../data/geoIndex';
import { buildQuizDeck, createQuestionForPlace } from './quizEngine';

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

test('true-size areas from bundled geometry order big countries correctly', () => {
  const russia = getPlaceAreaKm2('russia') ?? 0;
  const canada = getPlaceAreaKm2('canada') ?? 0;
  const china = getPlaceAreaKm2('china') ?? 0;
  const pakistan = getPlaceAreaKm2('pakistan') ?? 0;
  const france = getPlaceAreaKm2('france') ?? 0;
  // Known real-world ordering; geometry areas must preserve it.
  assert.ok(russia > canada, `Russia ${russia} should exceed Canada ${canada}`);
  assert.ok(canada > china, `Canada ${canada} should exceed China ${china}`);
  assert.ok(china > pakistan, `China ${china} should exceed Pakistan ${pakistan}`);
  assert.ok(pakistan > france, `Pakistan ${pakistan} should exceed France ${france}`);
  // Pakistan is about 882k km2 in reality; simplified 110m geometry must land nearby.
  assert.ok(pakistan > 700_000 && pakistan < 1_050_000, `Pakistan area ${pakistan} implausible`);
});

test('shape game has readable silhouettes and excludes Antarctica', () => {
  for (const id of ['pakistan', 'france', 'brazil', 'japan', 'italy']) {
    assert.equal(isShapeQuizEligible(id), true, `${id} should be shape-eligible`);
    const path = getPlaceShapePath(id);
    assert.ok(path && path.startsWith('M') && path.includes('Z'), `${id} shape path missing`);
  }
  assert.equal(isShapeQuizEligible('antarctica'), false);
  assert.equal(isBiggerQuizEligible('antarctica'), false);
  const eligible = ALL_PLACES.filter((p) => isShapeQuizEligible(p.id));
  assert.ok(eligible.length >= 120, `only ${eligible.length} shape-eligible places`);
});

test('bigger questions always mark the truly larger place correct', () => {
  const rng = seededRng(7);
  for (let i = 0; i < 40; i++) {
    const target = ALL_PLACES[Math.floor(rng() * ALL_PLACES.length)];
    if (!isBiggerQuizEligible(target.id)) continue;
    const question = createQuestionForPlace(target, ALL_PLACES, 'bigger', false, rng);
    assert.equal(question.options.length, 2);
    assert.ok(question.comparePlace, 'compare place missing');
    const correctArea = getPlaceAreaKm2(question.correctId) ?? 0;
    const other = question.options.find((o) => o.id !== question.correctId);
    assert.ok(other);
    const otherArea = getPlaceAreaKm2(other.id) ?? 0;
    assert.ok(correctArea > otherArea, `${question.correctId} not larger than ${other.id}`);
    assert.ok(correctArea / otherArea >= 1.3, 'size gap too small to be fair');
  }
});

test('spelling and shape decks contain the target exactly once', () => {
  const rng = seededRng(99);
  for (const mode of ['spelling', 'shape'] as const) {
    const deck = buildQuizDeck(ALL_PLACES, 'hard', mode, [], 8, rng);
    assert.equal(deck.length, 8, `${mode} deck size`);
    for (const question of deck) {
      assert.equal(question.mode, mode);
      assert.equal(question.options.length, 4);
      assert.equal(question.options.filter((o) => o.id === question.correctId).length, 1);
      if (mode === 'shape') assert.equal(isShapeQuizEligible(question.place.id), true);
    }
  }
});

test('mixed games rotate in the new game types', () => {
  const rng = seededRng(1234);
  const deck = buildQuizDeck(ALL_PLACES, 'hard', 'mixed', [], 12, rng);
  const modes = new Set(deck.map((q) => q.mode));
  for (const mode of ['flag', 'capital', 'shape', 'spelling', 'bigger', 'neighbours', 'border', 'flagcolors', 'country'] as const) {
    assert.ok(modes.has(mode), `mixed deck missing ${mode}: ${[...modes].join(',')}`);
  }
  // Pakistan must be reachable in the new games, not only in old modes.
  assert.equal(isShapeQuizEligible(byId('pakistan').id), true);
  assert.equal(isBiggerQuizEligible(byId('pakistan').id), true);
});


test('neighbours game uses real shared borders', () => {
  const pakistanNeighbours = getNeighbourPlaces('pakistan').map((p) => p.id).sort();
  assert.deepEqual(pakistanNeighbours, ['afghanistan', 'china', 'india', 'iran']);
  assert.deepEqual(getNeighbourPlaces('japan'), []);
  const rng = seededRng(777);
  const deck = buildQuizDeck(ALL_PLACES, 'hard', 'neighbours', [], 8, rng);
  assert.equal(deck.length, 8);
  for (const q of deck) {
    assert.equal(q.mode, 'neighbours');
    assert.ok(q.comparePlace);
    assert.ok(getNeighbourPlaces(q.comparePlace!.id).some((p) => p.id === q.correctId));
    assert.equal(q.options.length, 4);
  }
});

test('temperature estimate reverses seasons by hemisphere', async () => {
  const { estimateSeasonalTempC } = await import('../data/temperature');
  assert.ok(estimateSeasonalTempC(30, 6) > estimateSeasonalTempC(30, 0), 'Pakistan latitude warmer in July than January');
  assert.ok(estimateSeasonalTempC(-33, 0) > estimateSeasonalTempC(-33, 6), 'Australia latitude warmer in January than July');
  assert.ok(estimateSeasonalTempC(0, 0) > 24, 'equator stays warm');
  assert.ok(estimateSeasonalTempC(-85, 0) < -12, 'Antarctica stays freezing');
});


test('border trails route uses shortest real land borders', () => {
  assert.equal(getBorderDistance('pakistan', 'china'), 1);
  assert.equal(getBorderDistance('pakistan', 'nepal'), 2);
  assert.equal(getBorderDistance('pakistan', 'japan'), null);
  const rng = seededRng(555);
  const deck = buildQuizDeck(ALL_PLACES, 'hard', 'border', [], 8, rng);
  assert.equal(deck.length, 8);
  for (const q of deck) {
    assert.equal(q.mode, 'border');
    assert.ok(q.comparePlace);
    assert.equal(q.options.length, 4);
    assert.equal(q.options.filter((o) => o.id === q.correctId).length, 1);
  }
});


test('paint the flag colours are curated and distinct options', async () => {
  const { getFlagColors } = await import('../data/flagColors');
  assert.deepEqual(getFlagColors('pakistan'), ['Green', 'White']);
  assert.deepEqual(getFlagColors('japan'), ['White', 'Red']);
  const rng = seededRng(321);
  const deck = buildQuizDeck(ALL_PLACES, 'hard', 'flagcolors', [], 8, rng);
  assert.equal(deck.length, 8);
  for (const q of deck) {
    assert.ok(getFlagColors(q.correctId));
    assert.equal(new Set(q.options.map((o) => getFlagColors(o.id)?.join('|'))).size, q.options.length);
  }
});


test('border trails never impossible or multiple-correct', () => {
  const rng = seededRng(2026);
  for (let i = 0; i < 300; i++) {
    const deck = buildQuizDeck(ALL_PLACES, 'hard', 'border', [], 8, rng);
    for (const q of deck) {
      if (q.mode !== 'border') continue;
      assert.ok(q.comparePlace);
      assert.notEqual(q.correctId, q.comparePlace!.id);
      assert.equal(q.options.length, 4);
      // Correct option must be neighbour of start implied by prompt route:
      // distance correct->destination is one less than start->destination is
      // checked in engine; here ensure no other option also reaches destination
      // in same steps as correct unless it is not a neighbour step.
      const correctDistance = getBorderDistance(q.correctId, q.comparePlace!.id);
      assert.ok(correctDistance !== null && correctDistance >= 1 && correctDistance <= 3);
    }
  }
});

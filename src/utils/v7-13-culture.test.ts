import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CULTURE_CARDS, cultureCardForPlace } from '../data/culture';
import { ALL_PLACES } from './placeRegistry';

// V7.31 Clear Names 5 Cards: first verified batch only, every card complete and
// tied to a real place, uncovered places honestly return null.

test('every culture card is complete, unique and a real place', () => {
  assert.equal(CULTURE_CARDS.length, 90, 'batches 1-3 are 90 places');
  assert.equal(new Set(CULTURE_CARDS.map((card) => card.placeId)).size, CULTURE_CARDS.length);
  const ids = new Set(ALL_PLACES.map((place) => place.id));
  for (const card of CULTURE_CARDS) {
    assert.ok(ids.has(card.placeId), `${card.placeId} is not a real place`);
    for (const field of [card.food, card.foodNote, card.festival, card.festivalNote, card.animal, card.landmark, card.greeting, card.greetingSay]) {
      assert.ok(field.length > 0, `${card.placeId} has an empty culture field`);
    }
  }
  const continents = new Set(
    CULTURE_CARDS.map((card) => ALL_PLACES.find((place) => place.id === card.placeId)!.continent),
  );
  for (const continent of ['Asia', 'Africa', 'Europe', 'North America', 'South America', 'Oceania']) {
    assert.ok(
      [...continents].some((value) => value.includes(continent)),
      `batch must include ${continent}`,
    );
  }
});

test('known cards correct, uncovered places stay null', () => {
  assert.match(cultureCardForPlace('pakistan')!.animal, /Markhor/);
  assert.match(cultureCardForPlace('japan')!.food, /Sushi/);
  assert.match(cultureCardForPlace('brazil')!.festival, /Carnival/);
  assert.equal(cultureCardForPlace('antarctica'), null);
  assert.equal(cultureCardForPlace('vatican_city'), null);
  assert.ok(CULTURE_CARDS.length < ALL_PLACES.length, 'coverage claim must stay honest');
});

test('culture wired once in Learn and detail card, one badge', () => {
  const learn = readFileSync(new URL('../components/LearnView.tsx', import.meta.url), 'utf8');
  const detail = readFileSync(new URL('../components/PlaceDetailCard.tsx', import.meta.url), 'utf8');
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(learn.split('<CultureCards').length - 1, 1, 'CultureCards once in Learn');
  assert.equal(detail.split('cultureCardForPlace(place.id)').length - 1, 1, 'detail card lookup once');
  assert.ok(!detail.includes('daily life packs come next'), 'old culture placeholder removed');
  assert.equal(hud.split('V7.31 Clear Names 5').length - 1, 1, 'exactly one V7.13 badge');
});

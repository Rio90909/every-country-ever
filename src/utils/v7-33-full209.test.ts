import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL_PLACES } from './placeRegistry';
import { CULTURE_CARDS, cultureCardForPlace } from '../data/culture';
import { PHRASE_PACKS, phrasePackForLanguage } from '../data/phrasebook';
import { PLACE_DETAIL, mostExpensive } from '../data/placeDetail';
import { getNeighbourPlaces } from '../data/geoIndex';

test('culture 209/209, zero duplicates, every card complete', () => {
  assert.equal(ALL_PLACES.length, 209);
  assert.equal(CULTURE_CARDS.length, 209);
  assert.equal(new Set(CULTURE_CARDS.map((c) => c.placeId)).size, 209);
  for (const place of ALL_PLACES) {
    const card = cultureCardForPlace(place.id);
    assert.ok(card, place.id);
    for (const k of ['food', 'foodNote', 'festival', 'festivalNote', 'animal', 'landmark', 'greeting', 'greetingSay'] as const)
      assert.ok(card![k].trim().length > 1, `${place.id}.${k}`);
  }
  assert.match(cultureCardForPlace('antarctica')!.food, /No native food/);
});

test('phrasebook 209/209 places, every pack complete', () => {
  assert.equal(new Set(PHRASE_PACKS.map((p) => p.id)).size, PHRASE_PACKS.length);
  for (const pack of PHRASE_PACKS) {
    assert.equal(pack.numbers.length, 10, pack.id);
    for (const phrase of [pack.hello, pack.thanks, pack.goodbye, ...pack.numbers])
      assert.ok(phrase.text && phrase.say, pack.id);
  }
  for (const place of ALL_PLACES)
    assert.ok(phrasePackForLanguage(place.language), `${place.id}: ${place.language}`);
  assert.equal(phrasePackForLanguage('Scientific Stations (Multilingual)')?.id, 'antarctica-stations');
});

test('basic data complete 209/209, zero duplicate ids/names', () => {
  assert.equal(new Set(ALL_PLACES.map((p) => p.id)).size, 209);
  assert.equal(new Set(ALL_PLACES.map((p) => p.name)).size, 209);
  for (const p of ALL_PLACES) {
    for (const v of [p.name, p.flag, p.capital, p.continent, p.language, p.currency, p.population, p.funFact, p.status])
      assert.ok(v && v.trim().length > 0, p.id);
    assert.ok(p.lat >= -90 && p.lat <= 90 && p.lng >= -180 && p.lng <= 180, p.id);
  }
  const byId = new Map(ALL_PLACES.map((p) => [p.id, p]));
  assert.equal(byId.get('bulgaria')!.currency, 'Euro (€)');
  assert.equal(byId.get('equatorial_guinea')!.capital, 'Ciudad de la Paz');
});

test('proper detail: population 208/209 + Antarctica honest, area 209, leaders 208', () => {
  assert.equal(Object.keys(PLACE_DETAIL).length, 209);
  const withPop = ALL_PLACES.filter((p) => PLACE_DETAIL[p.id]?.population !== null);
  assert.equal(withPop.length, 208);
  assert.equal(PLACE_DETAIL.antarctica.population, null);
  assert.equal(ALL_PLACES.filter((p) => PLACE_DETAIL[p.id]?.areaKm2 !== null).length, 209);
  assert.equal(ALL_PLACES.filter((p) => PLACE_DETAIL[p.id]?.leader).length, 208);
  for (const p of ALL_PLACES) {
    const d = PLACE_DETAIL[p.id];
    assert.ok(d && d.government && d.statusNote, p.id);
    if (d.population !== null) assert.ok(d.population > 0 && d.populationYear, p.id);
  }
  assert.ok(PLACE_DETAIL.pakistan.population! > 200_000_000);
});

test('most expensive ranking from verified price levels only', () => {
  const withPrice = Object.values(PLACE_DETAIL).filter((d) => d.priceLevel !== null).length;
  assert.equal(withPrice, 193);
  const top = mostExpensive(20);
  assert.equal(top.length, 20);
  assert.equal(top[0].id, 'iceland');
  for (let i = 1; i < top.length; i++)
    assert.ok(top[i - 1].detail.priceLevel! >= top[i].detail.priceLevel!);
  assert.equal(PLACE_DETAIL.usa.priceLevel, 1);
});

test('neighbours function answers for every place', () => {
  for (const p of ALL_PLACES) assert.ok(Array.isArray(getNeighbourPlaces(p.id)), p.id);
  assert.ok(getNeighbourPlaces('pakistan').some((n) => n.id === 'india'));
});

test('wired once: Most Expensive, Proper Details, one badge', () => {
  const learn = readFileSync(new URL('../components/LearnView.tsx', import.meta.url), 'utf8');
  const detail = readFileSync(new URL('../components/PlaceDetailCard.tsx', import.meta.url), 'utf8');
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(learn.split('<MostExpensive').length - 1, 1);
  assert.equal(detail.split('Proper Details — snapshot checked').length - 1, 1); // V7.40 leaders snapshot, not live
  assert.equal(hud.split('V7.52 Settings Reset').length - 1, 1);
  assert.ok(!hud.includes('V7.32'));
});

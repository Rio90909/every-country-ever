import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getBorderDistance, getNeighbourPlaces, isNeighboursQuizEligible } from '../data/geoIndex';
import { TEMPERATURE_BINS, temperatureColor } from '../data/temperature';
import { ALL_PLACES } from './placeRegistry';

const ids = (placeId: string) => getNeighbourPlaces(placeId).map((p) => p.id).sort();

// V7.9: simplified geometry missed every European microstate, so the app
// wrongly said "No land neighbours" for places enclosed by a real country.
test('microstates have their real land neighbours, both ways', () => {
  assert.deepEqual(ids('vatican_city'), ['italy']);
  assert.deepEqual(ids('san_marino'), ['italy']);
  assert.deepEqual(ids('monaco'), ['france']);
  assert.deepEqual(ids('andorra'), ['france', 'spain']);
  assert.deepEqual(ids('liechtenstein'), ['austria', 'switzerland']);
  assert.ok(ids('italy').includes('vatican_city') && ids('italy').includes('san_marino'));
  assert.ok(ids('france').includes('monaco') && ids('france').includes('andorra'));
  assert.ok(ids('spain').includes('andorra'));
  assert.ok(ids('switzerland').includes('liechtenstein'));
  assert.ok(ids('austria').includes('liechtenstein'));
  for (const id of ['vatican_city', 'san_marino', 'monaco', 'andorra', 'liechtenstein']) {
    assert.equal(isNeighboursQuizEligible(id), true, `${id} should join the Neighbours game`);
  }
});

test('hidden and territory places get real neighbours too', () => {
  assert.deepEqual(ids('gibraltar'), ['spain']);
  assert.deepEqual(ids('hong_kong'), ['china']);
  assert.deepEqual(ids('french_guiana'), ['brazil', 'suriname']);
  assert.deepEqual(ids('transnistria'), ['moldova', 'ukraine']);
  assert.ok(ids('spain').includes('morocco'), 'Ceuta/Melilla land border with Morocco');
  // Border Trails can now walk out of a microstate.
  assert.equal(getBorderDistance('vatican_city', 'france'), 2);
  assert.equal(getBorderDistance('andorra', 'portugal'), 2);
});

test('neighbour lists stay symmetric and duplicate-free for all 209 places', () => {
  for (const place of ALL_PLACES) {
    const neighbours = getNeighbourPlaces(place.id);
    assert.equal(new Set(neighbours.map((n) => n.id)).size, neighbours.length, `${place.id} has a duplicate neighbour`);
    for (const neighbour of neighbours) {
      assert.ok(
        getNeighbourPlaces(neighbour.id).some((n) => n.id === place.id),
        `${place.id} lists ${neighbour.id} but not back`,
      );
    }
  }
});

test('temperature legend covers every colour the globe can paint', () => {
  const legendColors = new Set(TEMPERATURE_BINS.map((bin) => bin.color));
  for (let temp = -40; temp <= 45; temp++) {
    assert.ok(legendColors.has(temperatureColor(temp)), `no legend entry for ${temp}C colour ${temperatureColor(temp)}`);
  }
});

test('review queue reteaches the fact before drilling', () => {
  const learn = readFileSync(new URL('../components/LearnView.tsx', import.meta.url), 'utf8');
  assert.ok(learn.includes('Remember: {place.funFact}'), 'weak cards must show the fact to relearn');
  assert.ok(learn.includes('No land neighbours (island or ocean place)'));
});

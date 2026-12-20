import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANDMARKS, searchLandmarks } from '../data/landmarks';
import { PLACE_DETAIL } from '../data/placeDetail';

// V7.52 Settings Reset: 24 -> 50, shared search, explorer filter, open-country.
test('V7.46 fifty landmarks, unique ids, real places, sane coords', () => {
  assert.equal(LANDMARKS.length, 50);
  assert.equal(new Set(LANDMARKS.map((l) => l.id)).size, 50);
  assert.equal(new Set(LANDMARKS.map((l) => l.name)).size, 50);
  for (const l of LANDMARKS) {
    assert.ok(PLACE_DETAIL[l.placeId], `${l.id} placeId ${l.placeId} exists`);
    assert.ok(l.lat >= -90 && l.lat <= 90 && l.lng >= -180 && l.lng <= 180, l.id);
    assert.ok(l.fact.length > 10 && l.city.length > 0, l.id);
  }
});

test('V7.46 landmark search matches name, city, fact and country', () => {
  const names = new Map(Object.keys(PLACE_DETAIL).map((id) => [id, id.replace(/_/g, ' ')]));
  assert.equal(searchLandmarks('eiffel', names)[0]?.id, 'eiffel-tower');
  assert.equal(searchLandmarks('athens', names)[0]?.id, 'acropolis');
  assert.ok(searchLandmarks('waterfall', names).length >= 3);
  assert.ok(searchLandmarks('myanmar', names).length >= 2);
  assert.deepEqual(searchLandmarks('zzzznope', names), []);
  assert.deepEqual(searchLandmarks('  ', names), []);
  assert.ok(searchLandmarks('a', names, 5).length <= 5);
});

test('V7.46 badge once and explorer wiring present', () => {
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(hud.split('V7.52 Settings Reset').length - 1, 1);
  const explore = readFileSync(new URL('../components/ExploreView.tsx', import.meta.url), 'utf8');
  assert.ok(explore.includes('Landmark Results'));
  assert.ok(explore.includes('Search landmarks'));
  assert.ok(explore.includes('visibleLandmarks.map'));
});

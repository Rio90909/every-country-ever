import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CULTURE_CARDS, cultureCardForPlace } from '../data/culture';
import { ALL_PLACES } from './placeRegistry';

// V7.31 Clear Names 5 batch 2: 30 more verified places (60 total), no duplicates,
// uncovered places still honestly return null.

test('batch 2 cards present and correct', () => {
  assert.equal(CULTURE_CARDS.length, 90);
  assert.match(cultureCardForPlace('vietnam')!.food, /Phở/);
  assert.match(cultureCardForPlace('malaysia')!.animal, /Malayan tiger/);
  assert.match(cultureCardForPlace('senegal')!.food, /Thiéboudienne/);
  assert.match(cultureCardForPlace('papua_new_guinea')!.festival, /Goroka/);
  assert.match(cultureCardForPlace('uae')!.landmark, /Burj Khalifa/);
  assert.equal(cultureCardForPlace('antarctica'), null);
  assert.ok(CULTURE_CARDS.length < ALL_PLACES.length, 'coverage claim stays honest');
});

test('no duplicate placeIds after batch 2', () => {
  assert.equal(new Set(CULTURE_CARDS.map((c) => c.placeId)).size, CULTURE_CARDS.length);
});

test('exactly one V7.14 badge, no old badge', () => {
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(hud.split('V7.31 Clear Names 5').length - 1, 1);
  assert.ok(!hud.includes('V7.13'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JOURNEYS } from '../data/journeys';
import { ALL_PLACES } from './placeRegistry';

// V7.11 Guided Travel Journeys: every stop must be a real place, routes
// must not repeat a stop, and the quiz data must come from place records.

test('every journey stop is a real place with capital and fact', () => {
  const byId = new Map(ALL_PLACES.map((place) => [place.id, place]));
  assert.ok(JOURNEYS.length >= 6, 'need at least 6 journeys');
  for (const journey of JOURNEYS) {
    assert.equal(journey.stops.length, 5, `${journey.id} should have 5 stops`);
    const ids = journey.stops.map((stop) => stop.placeId);
    assert.equal(new Set(ids).size, ids.length, `${journey.id} repeats a stop`);
    for (const stop of journey.stops) {
      const place = byId.get(stop.placeId);
      assert.ok(place, `${journey.id} stop ${stop.placeId} is not a real place`);
      assert.ok(place.capital && place.funFact && place.flag, `${stop.placeId} missing card data`);
      assert.ok(stop.story.length > 10, `${stop.placeId} missing story line`);
    }
  }
});

test('journey ids are unique and hidden trail uses hidden places', () => {
  assert.equal(new Set(JOURNEYS.map((journey) => journey.id)).size, JOURNEYS.length);
  const hidden = JOURNEYS.find((journey) => journey.id === 'hidden-trail');
  assert.ok(hidden);
  const byId = new Map(ALL_PLACES.map((place) => [place.id, place]));
  for (const stop of hidden.stops) {
    assert.notEqual(byId.get(stop.placeId)?.isUnRecognized195, true, `${stop.placeId} should be hidden`);
  }
});

test('journeys wired once in Learn with globe fly-to and one badge', () => {
  const component = readFileSync(new URL('../components/GuidedJourneys.tsx', import.meta.url), 'utf8');
  const learn = readFileSync(new URL('../components/LearnView.tsx', import.meta.url), 'utf8');
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(learn.split('<GuidedJourneys').length - 1, 1, 'GuidedJourneys must appear once in Learn');
  assert.ok(component.includes('onFocusGlobe'), 'globe fly-to missing');
  assert.ok(component.includes('final quiz'), 'end quiz missing');
  assert.ok(component.includes('earthquest-journeys-done'), 'finished journeys must be remembered');
  assert.equal(hud.split('V7.35 Custom Flags Everywhere').length - 1, 1, 'exactly one V7.11 badge');
  assert.ok(!hud.includes('V7.10'), 'old badge must be gone');
});

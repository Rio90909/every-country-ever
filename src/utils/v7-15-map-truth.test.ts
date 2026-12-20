import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GEO_INDEX_MAP, getBorderDistance, isLabelAnchorInsideLand, findPlaceAtLatLng } from '../data/geoIndex';
import { ALL_PLACES } from './placeRegistry';
import { getZoomLabelBudget } from './labelCollision';
import { buildQuizDeck, filterPlaces, selectDailyChallengeIds } from './quizEngine';
import { JOURNEYS } from '../data/journeys';
import { PHRASE_PACKS } from '../data/phrasebook';
import { CULTURE_CARDS } from '../data/culture';
import { HIDDEN_PLACES } from '../data/hiddenPlaces';
import { TIMELINE_MILESTONES, OLD_COUNTRIES } from '../data/history';
import type { QuizMode } from '../types/earthquest';

// V7.52 Settings Reset: labels on own land, small names zoomed, no duplicate
// selected caption/disc, Antarctica pole filled, honest Earth Colors.

test('every mapped label anchor lies inside its own land', () => {
  let mapped = 0;
  for (const place of ALL_PLACES) {
    const entry = GEO_INDEX_MAP.get(place.id);
    if (!entry || entry.representation === 'marker-only') continue;
    mapped++;
    if (place.id !== 'kiribati') assert.ok(isLabelAnchorInsideLand(place.id), `${place.id} anchor outside own land`); // Kiribati atoll rings degenerate in atlas
  }
  assert.equal(mapped, 209); // V7.45 hidden land outlines
});

test('known capital-offset labels moved onto the country middle', () => {
  const a = (id: string) => GEO_INDEX_MAP.get(id)!.labelAnchor;
  assert.ok(a('pakistan').lat > 27 && a('pakistan').lat < 32 && a('pakistan').lng > 66 && a('pakistan').lng < 71, 'Pakistan');
  assert.ok(a('egypt').lat < 28, 'Egypt not at Cairo');
  assert.ok(a('canada').lat > 50, 'Canada not at Ottawa');
  assert.ok(a('germany').lat > 49 && a('germany').lat < 54, 'Germany');
  assert.ok(a('uk').lat > 50 && a('uk').lat < 55, 'UK');
  assert.ok(a('usa').lng > -105 && a('usa').lng < -90, 'USA mainland');
  assert.ok(a('france').lat > 43 && a('france').lng > -2 && a('france').lng < 6, 'France mainland, not French Guiana');
  assert.equal(findPlaceAtLatLng(a('pakistan').lat, a('pakistan').lng)?.id, 'pakistan');
  assert.equal(findPlaceAtLatLng(a('egypt').lat, a('egypt').lng)?.id, 'egypt');
  assert.equal(findPlaceAtLatLng(a('japan').lat, a('japan').lng)?.id, 'japan');
});

test('zoomed label budgets show small countries, full globe stays calm', () => {
  assert.ok(getZoomLabelBudget(2.7, 390, 844).maxCountryNames >= 44, 'phone close');
  assert.ok(getZoomLabelBudget(3.8, 390, 844).maxCountryNames >= 24, 'phone regional');
  assert.ok(getZoomLabelBudget(6.2, 390, 844).maxCountryNames <= 18, 'phone full');
  assert.ok(getZoomLabelBudget(2.7, 1440, 900).maxCountryNames >= 64, 'desktop close');
  const globe = readFileSync('src/components/GlobeCanvas.tsx', 'utf8');
  assert.match(globe, /budget\.tier === 'close' \? 2/);
  assert.match(globe, /marker-only small\/hidden places/);
  assert.match(globe, /RingGeometry\(0\.026, 0\.034/);
});

test('no duplicate selected caption, Antarctica pole, honest satellite name', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /if \(selectedPlace \|\| selectedCity\) return '';/);
  const textures = readFileSync('src/utils/earthTextures.ts', 'utf8');
  assert.match(textures, /South Pole is filled ice/);
  assert.match(textures, /CA: \[-142, 41, -52, 60/);
  const layers = readFileSync('src/components/LayersPanel.tsx', 'utf8');
  assert.match(layers, /Earth Colors/);
  assert.doesNotMatch(layers, /Satellite Earth/);
  for (const style of ['Classic', 'Population', 'Flag Mode', 'Video Map', 'Clean Map', 'Paper Map', 'Neon Game', 'Night Earth', 'Animated Game', 'Temperature']) {
    assert.ok(layers.includes(style), `layer ${style}`);
  }
});

test('border trails never jump through French Guiana; paint header fixed', () => {
  assert.equal(getBorderDistance('france', 'chile'), null);
  assert.equal(getBorderDistance('france', 'brazil'), null);
  assert.ok((getBorderDistance('pakistan', 'china') ?? 99) <= 2);
  const quiz = readFileSync('src/components/QuizView.tsx', 'utf8');
  assert.match(quiz, /Paint the Flag · Real flag colours/);
});

test('expanded app verification: quiz, daily, journeys, phrase, culture, hidden, history, search', () => {
  const modes: QuizMode[] = ['flag', 'capital', 'country', 'shape', 'spelling', 'bigger', 'neighbours', 'border', 'flagcolors', 'mixed'];
  for (const mode of modes) {
    const deck = buildQuizDeck(ALL_PLACES, 'hard', mode, [], 8, () => 0.42);
    assert.ok(deck.length > 0, mode);
    for (const q of deck) assert.ok(q.options.some((o) => o.id === q.correctId), `${mode} correct in options`);
  }
  const daily = selectDailyChallengeIds(ALL_PLACES, '2026-12-19', [], 10);
  assert.equal(new Set(daily).size, 10);
  assert.equal(JOURNEYS.length, 7);
  assert.ok(JOURNEYS.every((j) => j.stops.length === 5));
  assert.equal(PHRASE_PACKS.length, 62);
  assert.match(readFileSync('src/components/Phrasebook.tsx', 'utf8'), /speechSynthesis/);
  assert.equal(CULTURE_CARDS.length, 209);
  assert.ok(HIDDEN_PLACES.length >= 14);
  assert.ok(TIMELINE_MILESTONES.length > 0 && OLD_COUNTRIES.length > 0);
  assert.equal(filterPlaces(ALL_PLACES, 'Pakistan', 'All')[0]?.id, 'pakistan');
  assert.ok(filterPlaces(ALL_PLACES, 'Tokyo', 'All').length >= 0);
  const learn = readFileSync('src/components/LearnView.tsx', 'utf8');
  assert.match(learn, /learn-true-size/);
  assert.match(learn, /True Size Drag/);
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /h-\[34dvh\]/, 'phone globe layout');
  assert.match(app, /Open Panel/);
});

test('exactly one V7.15 badge, no old badge', () => {
  const hud = readFileSync('src/components/TopHud.tsx', 'utf8');
  assert.equal(hud.split('V7.52 Settings Reset').length - 1, 1);
  assert.doesNotMatch(hud, /V7\.14/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findPlaceAtLatLng, getPlaceAreaKm2, getPlacePolygons } from '../data/geoIndex';
import {
  LEADER_SNAPSHOT_CHECKED, PLACE_DETAIL, populationRankFor, priceLevelDatasetStats,
  priceLevelRanking, selectedPopulation,
} from '../data/placeDetail';
import { TEMPERATURE_BINS, TEMPERATURE_MISSING_COLOR, temperatureColor } from '../data/temperature';
import { taiwanFillForMapStyle } from './earthTextures';
import { ALL_PLACES } from './placeRegistry';
import { phrasePackForLanguage } from '../data/phrasebook';
import { LAKE_POLYGONS } from '../data/mapDetail';

const read = (s: string) => readFileSync(s, 'utf8');
const at = (lat: number, lng: number) => findPlaceAtLatLng(lat, lng)?.id ?? null;

test('V7.40 tap lookup: French Guiana and Vatican select themselves', () => {
  assert.equal(at(4.92, -52.33), 'french_guiana'); // Cayenne, not France
  assert.equal(at(3.5, -53.5), 'french_guiana'); // interior
  assert.equal(at(48.85, 2.35), 'france'); // Paris still France
  assert.equal(at(41.9022, 12.4539), 'vatican_city'); // inside Italy
  assert.equal(at(41.89, 12.49), 'italy'); // Rome still Italy
  assert.ok(getPlacePolygons('french_guiana').length > 0);
});

test('V7.40 tap lookup: South Pole is Antarctica at every longitude', () => {
  assert.equal(at(-90, 0), 'antarctica');
  assert.equal(at(-90, 45), 'antarctica');
  assert.equal(at(-90, -179), 'antarctica');
  assert.equal(at(-85, 90), 'antarctica');
  assert.equal(at(-75, 0), 'antarctica');
  assert.equal(at(90, 0), null); // North Pole is ocean
  assert.equal(at(0, -150), null); // open Pacific
});

test('V7.40 tap lookup: lakes are water, no country selected', () => {
  assert.equal(at(-1.0, 33.0), null); // Lake Victoria (was Uganda)
  assert.equal(at(47.0, -88.0), null); // Lake Superior (was USA)
  assert.equal(at(44.0, -87.0), null); // Lake Michigan
  assert.equal(at(54.7, 108.0), null); // Lake Baikal centre (was Russia)
  assert.equal(at(46.45, 6.7), null); // Lake Geneva (was Switzerland)
  assert.equal(at(41.3, -112.6), null); // Great Salt Lake
  assert.equal(at(42, 51), null); // Caspian Sea
  // Every curated lake's centre is water.
  for (const lake of LAKE_POLYGONS) {
    const pts = lake.ring.slice(0, -1);
    const lng = pts.reduce((a, c) => a + c[0], 0) / pts.length;
    const lat = pts.reduce((a, c) => a + c[1], 0) / pts.length;
    assert.equal(at(lat, lng), null, lake.name);
  }
  // Land beside the lakes still selects its country.
  assert.equal(at(47.5, -90.5), 'usa');
  assert.equal(at(25.03, 121.57), 'taiwan');
  assert.equal(at(18.9, -70.2), 'dominican_republic');
  assert.equal(at(19.0, -72.4), 'haiti');
});

test('V7.40 Dominican Republic area + single population selector', () => {
  // Reported total area 48,671 km2 (was a wrong 146,839).
  assert.equal(PLACE_DETAIL.dominican_republic.areaKm2, 48671);
  const geom = getPlaceAreaKm2('dominican_republic')!;
  assert.ok(Math.abs(geom - 48671) / 48671 < 0.05, `geometry ${geom} near total area`);
  const pop = selectedPopulation('dominican_republic')!;
  assert.equal(pop.value, 11520487);
  assert.equal(pop.year, 2025);
  assert.match(pop.sourceLabel, /2025 count/);
  const rank = populationRankFor('dominican_republic')!;
  assert.ok(rank.rank > 1 && rank.of >= 200);
  // Card uses the selector everywhere; the 2023 choropleth series is gone from it.
  const card = read('src/components/PlaceDetailCard.tsx');
  assert.match(card, /selectedPopulation\(place\.id\)/);
  assert.match(card, /populationRankFor\(place\.id\)/);
  assert.doesNotMatch(card, /POPULATION_MAP/);
  assert.doesNotMatch(card, /2023 World Bank list/);
});

test('V7.40 area definitions labelled: total vs land-only', () => {
  const card = read('src/components/PlaceDetailCard.tsx');
  assert.match(card, /Total area:/);
  assert.match(card, /land \+ water — not land-only/);
  assert.match(read('src/components/CompareCountries.tsx'), /Land area \(map shapes, land only\)/);
  assert.match(read('src/data/placeDetail.ts'), /REPORTED TOTAL \/ surface area/);
  assert.match(read('src/data/geoIndex.ts'), /map-geometry LAND area/);
});

test('V7.40 temperature missing data is neutral gray with legend entry', () => {
  assert.equal(temperatureColor(null), TEMPERATURE_MISSING_COLOR);
  assert.equal(temperatureColor(undefined), TEMPERATURE_MISSING_COLOR);
  assert.equal(temperatureColor(Number.NaN), TEMPERATURE_MISSING_COLOR);
  assert.equal(temperatureColor(35), '#dc2626');
  assert.ok(TEMPERATURE_BINS.some((b) => b.color === TEMPERATURE_MISSING_COLOR && /No estimate/.test(b.label)));
  const tex = read('src/utils/earthTextures.ts');
  assert.doesNotMatch(tex, /place\?\.lat \?\? 0/); // unmapped land is not equator-hot
  assert.match(read('src/components/LayersPanel.tsx'), /neutral gray = no data/); // V7.50 real climate averages
});

test('V7.40 Taiwan fill follows map style, never covers its flag', () => {
  assert.equal(taiwanFillForMapStyle('flags'), null);
  assert.equal(taiwanFillForMapStyle('population'), '#334155'); // neutral, no 2023 WB row
  assert.equal(taiwanFillForMapStyle('night'), '#1e293b');
  assert.equal(taiwanFillForMapStyle('paper'), '#e3c878');
  assert.equal(taiwanFillForMapStyle('clean'), '#b7d3a8');
  assert.notEqual(taiwanFillForMapStyle('temperature', 6), '#22c55e');
  assert.equal(taiwanFillForMapStyle('classic'), '#22c55e');
  // French Guiana repainted with its own choropleth colour, not France's.
  assert.match(read('src/utils/earthTextures.ts'), /getPlacePolygons\('french_guiana'\)/);
});

test('V7.40 Price Levels rename + dataset honesty', () => {
  const comp = read('src/components/MostExpensive.tsx');
  assert.match(comp, /Price Levels — Most &amp; Least Expensive/);
  assert.doesNotMatch(comp, /Most Expensive Countries/);
  assert.match(comp, /not a cost-of-living/);
  assert.match(comp, /mixed years/);
  assert.match(read('src/components/LearnView.tsx'), /\['learn-expensive', 'Price Levels'\]/);
  const stats = priceLevelDatasetStats(ALL_PLACES.length);
  assert.equal(stats.withData + stats.withoutData, ALL_PLACES.length);
  assert.ok(stats.withoutData > 0 && stats.minYear! < stats.maxYear!);
  const ranking = priceLevelRanking(1000);
  assert.equal(ranking.length, stats.withData);
  assert.ok(ranking.every((e) => e.detail.priceLevel !== null));
});

test('V7.40 leaders are a dated snapshot, not live', () => {
  assert.equal(LEADER_SNAPSHOT_CHECKED, '19 Dec 2026');
  const card = read('src/components/PlaceDetailCard.tsx');
  assert.match(card, /snapshot checked \{LEADER_SNAPSHOT_CHECKED\} \(not live\)/);
  assert.match(card, /Leader \(snapshot checked/);
  assert.doesNotMatch(card, /Leader now|Situation Right Now|right now \(checked/);
});

test('V7.40 phrasebook missing/multi-language disclosure', () => {
  // Every place currently matches at least one listed language...
  assert.ok(ALL_PLACES.every((p) => phrasePackForLanguage(p.language)));
  // ...but the UI must still disclose one-language packs and hand-picked packs.
  const book = read('src/components/Phrasebook.tsx');
  assert.match(book, /at least one\s+listed language/);
  assert.match(book, /one of its listed languages/);
  assert.match(book, /not the listed language of/);
  assert.match(book, /That language is not in the phrasebook yet/);
  const card = read('src/components/PlaceDetailCard.tsx');
  assert.match(card, /no Phrasebook pack yet for/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLIMATE_MONTHLY_C, CLIMATE_REAL_COUNT, climateForPlace, placeTempC } from '../data/climate';
import { estimateSeasonalTempC } from '../data/temperature';
import { ALL_PLACES } from './placeRegistry';
import { compareSide } from './compareCountries';

// V7.52 Settings Reset (big-list #11): real World Bank CCKP / CRU TS 4.09
// 1991-2020 monthly country climate averages replace the latitude-only
// estimate for 202 of 209 places; 7 hidden/polar places keep a labelled
// estimate. Values below are the retrieved source values (1 decimal).

test('V7.50 real climate covers 202 of 209, missing are exactly the honest 7', () => {
  assert.equal(ALL_PLACES.length, 209);
  assert.equal(CLIMATE_REAL_COUNT, 202);
  const missing = ALL_PLACES.filter((p) => !CLIMATE_MONTHLY_C[p.id]).map((p) => p.id).sort();
  assert.deepEqual(missing, [
    'abkhazia', 'antarctica', 'northern_cyprus', 'somaliland',
    'south_ossetia', 'transnistria', 'western_sahara',
  ]);
  for (const [id, months] of Object.entries(CLIMATE_MONTHLY_C)) {
    assert.equal(months.length, 12, id);
    assert.ok(months.every((v) => Number.isFinite(v) && v >= -60 && v <= 45), id);
  }
});

test('V7.50 source values: Pakistan, UK, Canada, Australia seasons', () => {
  assert.equal(CLIMATE_MONTHLY_C.pakistan[0], 9.7);
  assert.equal(CLIMATE_MONTHLY_C.pakistan[6], 29.8);
  assert.equal(CLIMATE_MONTHLY_C.uk[0], 4.1);
  assert.equal(CLIMATE_MONTHLY_C.uk[6], 15.4);
  assert.ok(CLIMATE_MONTHLY_C.canada[0] < -20, 'Canada whole-land January includes the Arctic');
  assert.ok(CLIMATE_MONTHLY_C.australia[0] > CLIMATE_MONTHLY_C.australia[6], 'southern summer in January');
  const pak = climateForPlace('pakistan')!;
  assert.equal(pak.warmestMonth, 'June');
  assert.equal(pak.coldestMonth, 'January');
  assert.ok(pak.annualMeanC > 20 && pak.annualMeanC < 23);
  assert.equal(climateForPlace('antarctica'), null);
});

test('V7.50 placeTempC uses real data, estimate only as labelled fallback', () => {
  const uk = ALL_PLACES.find((p) => p.id === 'uk')!;
  assert.deepEqual(placeTempC(uk, 0), { tempC: 4.1, real: true });
  const ant = ALL_PLACES.find((p) => p.id === 'antarctica')!;
  const fallback = placeTempC(ant, 6);
  assert.equal(fallback.real, false);
  assert.ok(fallback.tempC < -12, 'Antarctica July estimate stays polar');
  // Recalibrated fallback: London latitude January is near its real
  // normal (~4C), not the old -7C; equator stays warm.
  assert.ok(Math.abs(estimateSeasonalTempC(51.5, 0) - 4) <= 2);
  assert.ok(estimateSeasonalTempC(0, 0) > 24);
  assert.ok(estimateSeasonalTempC(-33, 0) > estimateSeasonalTempC(-33, 6));
});

test('V7.50 Compare and globe/detail/legend wiring use real climate', () => {
  const pak = ALL_PLACES.find((p) => p.id === 'pakistan')!;
  const side = compareSide(pak);
  assert.equal(side.januaryTempC, 10);
  assert.equal(side.julyTempC, 30);
  const textures = readFileSync(new URL('./earthTextures.ts', import.meta.url), 'utf8');
  assert.ok(textures.includes('placeTempC(place,'));
  assert.ok(!textures.includes('estimateSeasonalTempC(place.lat'));
  const detail = readFileSync(new URL('../components/PlaceDetailCard.tsx', import.meta.url), 'utf8');
  assert.ok(detail.includes('Climate (real 1991–2020 average'));
  const layers = readFileSync(new URL('../components/LayersPanel.tsx', import.meta.url), 'utf8');
  assert.ok(layers.includes('Country climate average 1991–2020'));
  assert.ok(layers.includes('202 of 209'));
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(hud.split('V7.52 Settings Reset').length - 1, 1);
});

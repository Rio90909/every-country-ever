import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  auditGeoIndex, findPlaceAtLatLng, GEO_INDEX,
  getPlaceAreaKm2, getPlaceShapePath, isLabelAnchorInsideLand,
} from '../data/geoIndex';

// V7.52 Settings Reset: Abkhazia, South Ossetia and Transnistria were the
// last marker-only places; tapping their land selected Georgia/Moldova.
const at = (lat: number, lng: number) => findPlaceAtLatLng(lat, lng)?.id ?? null;

test('V7.45 all 209 places have mapped land, none marker-only', () => {
  const a = auditGeoIndex();
  assert.equal(a.totalMappedGeometries, 209);
  assert.equal(a.markerOnlyCount, 0);
  for (const id of ['abkhazia', 'south_ossetia', 'transnistria']) {
    assert.notEqual(GEO_INDEX.find((x) => x.placeId === id)?.representation, 'marker-only', id);
    assert.equal(isLabelAnchorInsideLand(id), true, `${id} anchor inside own land`);
    assert.ok(getPlaceShapePath(id), `${id} has a shape silhouette`);
  }
});

test('V7.45 tapping hidden land selects the hidden place, not the claimant', () => {
  assert.equal(at(43.03, 41.06), 'abkhazia'); // Sukhumi
  assert.equal(at(43.30, 40.30), 'abkhazia'); // Gagra coast
  assert.equal(at(42.225, 43.97), 'south_ossetia'); // Tskhinvali
  assert.equal(at(42.39, 43.93), 'south_ossetia'); // Java
  assert.equal(at(46.84, 29.64), 'transnistria'); // Tiraspol
  assert.equal(at(47.77, 29.00), 'transnistria'); // Ribnita
  assert.equal(at(46.83, 29.48), 'transnistria'); // Bender west-bank bulge
});

test('V7.45 nearby claimant land still selects the claimant', () => {
  assert.equal(at(41.72, 44.78), 'georgia'); // Tbilisi
  assert.equal(at(42.51, 41.87), 'georgia'); // Zugdidi, east of the Inguri
  assert.equal(at(47.01, 28.86), 'moldova'); // Chisinau
  assert.equal(at(46.90, 29.30), 'moldova'); // west of Bender bulge
});

test('V7.45 outline areas stay near reported areas (simplified, not survey)', () => {
  const reported: Record<string, number> = {
    abkhazia: 8665, south_ossetia: 3900, transnistria: 4163,
  };
  for (const [id, km2] of Object.entries(reported)) {
    const area = getPlaceAreaKm2(id);
    assert.ok(area && area > km2 * 0.75 && area < km2 * 1.25, `${id} area ${area} vs ${km2}`);
  }
});

test('V7.45 badge appears exactly once', () => {
  const hud = readFileSync('src/components/TopHud.tsx', 'utf8');
  assert.equal(hud.split('V7.52 Settings Reset').length - 1, 1);
});

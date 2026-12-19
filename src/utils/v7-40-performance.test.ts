import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  computeLabelAnchor,
  findPlaceAtLatLng,
  getBorderDistance,
  getNeighbourPlaces,
  getTapIndexStats,
  isLabelAnchorInsideLand,
} from '../data/geoIndex';
import { ALL_PLACES } from './placeRegistry';
import { latLngCacheStats, latLngToVector3, latLngToVector3Into } from './geoMath';
import { chooseEarthTextureWidth } from './earthTextures';

const read = (s: string) => readFileSync(s, 'utf8');
const byId = (id: string) => ALL_PLACES.find((p) => p.id === id)!;

test('V7.40 tap bbox index: same answers, incl antimeridian and ocean', () => {
  assert.equal(findPlaceAtLatLng(30, 70)?.id, 'pakistan');
  assert.equal(findPlaceAtLatLng(48, 2)?.id, 'france');
  assert.equal(findPlaceAtLatLng(-25, 135)?.id, 'australia');
  assert.equal(findPlaceAtLatLng(35, 138)?.id, 'japan');
  assert.equal(findPlaceAtLatLng(41.9, 12.45)?.id, 'vatican_city');
  // Russia across the antimeridian, both longitude spellings
  assert.equal(findPlaceAtLatLng(66, -170)?.id, 'russia');
  assert.equal(findPlaceAtLatLng(66, 190)?.id, 'russia');
  assert.equal(findPlaceAtLatLng(0, -150), null); // Pacific
  assert.equal(findPlaceAtLatLng(0, 0), null); // Gulf of Guinea
  assert.equal(findPlaceAtLatLng(NaN, 0), null);
  assert.equal(findPlaceAtLatLng(0, Infinity), null);
  const stats = getTapIndexStats();
  assert.ok(stats.entries >= 200, `entries ${stats.entries}`);
  assert.ok(stats.polygons >= 3000, `polygons ${stats.polygons}`);
  const geo = read('src/data/geoIndex.ts');
  assert.match(geo, /TapPolygon/);
  assert.match(geo, /lat < poly\.minLat \|\| lat > poly\.maxLat/);
});

test('V7.40 anchors cached: identical frozen result, no recompute', () => {
  const pak = byId('pakistan');
  const a = computeLabelAnchor(pak);
  const b = computeLabelAnchor(pak);
  assert.equal(a, b); // same cached object
  assert.ok(Object.isFrozen(a));
  assert.ok(isLabelAnchorInsideLand('pakistan'));
  assert.equal(isLabelAnchorInsideLand('pakistan'), true); // cached path
  assert.equal(isLabelAnchorInsideLand('no_such_place'), false);
});

test('V7.40 neighbours: bbox candidates keep exact results and symmetry', () => {
  assert.deepEqual(
    getNeighbourPlaces('pakistan').map((p) => p.id).sort(),
    ['afghanistan', 'china', 'india', 'iran'],
  );
  assert.deepEqual(getNeighbourPlaces('japan'), []);
  // curated microstate pairs still applied both ways
  assert.ok(getNeighbourPlaces('vatican_city').some((p) => p.id === 'italy'));
  assert.ok(getNeighbourPlaces('italy').some((p) => p.id === 'vatican_city'));
  // false strait pair stays out
  assert.ok(!getNeighbourPlaces('india').some((p) => p.id === 'sri_lanka'));
  let total = 0;
  for (const place of ALL_PLACES) {
    const neighbours = getNeighbourPlaces(place.id);
    total += neighbours.length;
    for (const n of neighbours) {
      assert.ok(
        getNeighbourPlaces(n.id).some((m) => m.id === place.id),
        `${place.id} -> ${n.id} not symmetric`,
      );
    }
  }
  assert.equal(total, 658); // unchanged from the global point-index version
  const geo = read('src/data/geoIndex.ts');
  assert.doesNotMatch(geo, /POINT_PLACES/);
  assert.match(geo, /shared >= 2/);
});

test('V7.40 border distance cached and symmetric', () => {
  assert.equal(getBorderDistance('pakistan', 'china'), 1);
  assert.equal(getBorderDistance('china', 'pakistan'), 1);
  assert.equal(getBorderDistance('pakistan', 'nepal'), 2);
  assert.equal(getBorderDistance('nepal', 'pakistan'), 2);
  assert.equal(getBorderDistance('pakistan', 'japan'), null);
  assert.equal(getBorderDistance('japan', 'pakistan'), null);
  assert.equal(getBorderDistance('pakistan', 'pakistan'), 0);
});

test('V7.40 latLng conversion cache: same math, fresh objects, bounded', () => {
  const v1 = latLngToVector3(30, 70, 2);
  const v2 = latLngToVector3(30, 70, 2);
  assert.deepEqual(v1, v2);
  assert.notEqual(v1, v2); // caller may mutate its copy
  assert.ok(Math.abs(Math.hypot(v1.x, v1.y, v1.z) - 2) < 1e-9);
  const out = { x: 0, y: 0, z: 0 };
  assert.equal(latLngToVector3Into(30, 70, 2, out), out);
  assert.deepEqual(out, v1);
  // north pole is +Y regardless of longitude
  const pole = latLngToVector3(90, 123, 1.5);
  assert.ok(Math.abs(pole.y - 1.5) < 1e-9 && Math.abs(pole.x) < 1e-9);
  const stats = latLngCacheStats();
  assert.ok(stats.size > 0 && stats.size <= stats.max);
});

test('V7.40 adaptive texture width: hard cap 4096, low-end 2048', () => {
  // desktop: was 8192, now capped
  assert.equal(chooseEarthTextureWidth({ isSoftwareGl: false, viewportWidth: 1920, hardwareConcurrency: 16, deviceMemoryGb: 16 }), 4096);
  // phone (Tecno-class: 8 cores / 8GB) keeps 4096 quality
  assert.equal(chooseEarthTextureWidth({ isSoftwareGl: false, viewportWidth: 412, hardwareConcurrency: 8, deviceMemoryGb: 8 }), 4096);
  // unknown signals never downgrade (Safari has no deviceMemory)
  assert.equal(chooseEarthTextureWidth({ isSoftwareGl: false, viewportWidth: 1440 }), 4096);
  assert.equal(chooseEarthTextureWidth({ isSoftwareGl: false }), 4096);
  // software GL and clearly low-end drop to 2048
  assert.equal(chooseEarthTextureWidth({ isSoftwareGl: true, viewportWidth: 1920 }), 2048);
  assert.equal(chooseEarthTextureWidth({ isSoftwareGl: false, viewportWidth: 360, hardwareConcurrency: 4, deviceMemoryGb: 4 }), 2048);
  assert.equal(chooseEarthTextureWidth({ isSoftwareGl: false, viewportWidth: 1920, deviceMemoryGb: 2 }), 2048);
  assert.equal(chooseEarthTextureWidth({ isSoftwareGl: false, viewportWidth: 1920, hardwareConcurrency: 2 }), 2048);
  const tex = read('src/utils/earthTextures.ts');
  assert.doesNotMatch(tex, /desktop \? 8192/);
  assert.match(tex, /chooseEarthTextureWidth\(/);
});

test('V7.40 idle render stop + wake paths (GlobeCanvas tick section)', () => {
  const globe = read('src/components/GlobeCanvas.tsx');
  assert.match(globe, /idleFrames >= 3/);
  assert.match(globe, /const cameraChanged = controls\.update\(\)/);
  assert.match(globe, /motion \|\| cameraChanged \|\| controlsInteracting \|\| activePointerCount > 0/);
  // wake: render requests, controls, pointer, rotate toggle
  assert.match(globe, /if \(!isSoftwareGl\) \{ startGpuLoopIfNeeded\(\); return; \}/);
  assert.match(globe, /controlsInteracting = true/);
  assert.match(globe, /turning Rotate on must wake/);
  // motion sources keep the loop alive: flight + autoRotate/video
  assert.match(globe, /motion = controls\.autoRotate/);
});

test('V7.40 pinch never selects (GlobeCanvas pointer section)', () => {
  const globe = read('src/components/GlobeCanvas.tsx');
  assert.match(globe, /pinchGesture = true; \/\/ V7\.40 pinch never selects/);
  assert.match(globe, /if \(wasPinch\) return; \/\/ lifting fingers after pinch-zoom is not a tap/);
  assert.match(globe, /addEventListener\('pointercancel', handlePointerCancel\)/);
  assert.match(globe, /removeEventListener\('pointercancel', handlePointerCancel\)/);
  // tap origin only set by the first finger, not overwritten by the second
  assert.match(globe, /if \(activePointers\.size === 1\) \{\s+pointerDownX = e\.clientX;/);
});

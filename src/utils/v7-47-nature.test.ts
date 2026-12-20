import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NATURE_FEATURES, searchNature } from '../data/nature';

// V7.52 Settings Reset Explorer: 40 rivers/mountains/deserts/oceans, search, wiring.
test('V7.47 forty nature features, ten per kind, unique, sane coords', () => {
  assert.equal(NATURE_FEATURES.length, 40);
  assert.equal(new Set(NATURE_FEATURES.map((f) => f.id)).size, 40);
  assert.equal(new Set(NATURE_FEATURES.map((f) => f.name)).size, 40);
  for (const kind of ['river', 'mountains', 'desert', 'ocean'] as const) {
    assert.equal(NATURE_FEATURES.filter((f) => f.kind === kind).length, 10, kind);
  }
  for (const f of NATURE_FEATURES) {
    assert.ok(f.lat >= -90 && f.lat <= 90 && f.lng >= -180 && f.lng <= 180, f.id);
    assert.ok(f.fact.length > 20 && f.region.length > 0, f.id);
  }
  // All five oceans present, in size order in the data.
  const oceans = NATURE_FEATURES.filter((f) => f.kind === 'ocean').slice(0, 5).map((f) => f.id);
  assert.deepEqual(oceans, ['pacific-ocean', 'atlantic-ocean', 'indian-ocean', 'southern-ocean', 'arctic-ocean']);
});

test('V7.47 nature search matches name, kind, region and fact', () => {
  assert.equal(searchNature('nile')[0]?.id, 'nile');
  assert.equal(searchNature('indus')[0]?.id, 'indus');
  assert.ok(searchNature('desert', 40).length >= 10);
  assert.ok(searchNature('pakistan', 40).length >= 3);
  assert.deepEqual(searchNature('zzzznope'), []);
  assert.deepEqual(searchNature('  '), []);
  assert.ok(searchNature('a', 5).length <= 5);
});

test('V7.47 badge once and explorer wiring present', () => {
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(hud.split('V7.52 Settings Reset').length - 1, 1);
  const explore = readFileSync(new URL('../components/ExploreView.tsx', import.meta.url), 'utf8');
  assert.ok(explore.includes('Nature Results'));
  assert.ok(explore.includes('Nature Explorer'));
  assert.ok(explore.includes('visibleNature.map'));
  assert.ok(explore.includes('nature-detail-card'));
});

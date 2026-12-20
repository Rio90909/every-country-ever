import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL_PLACES } from './placeRegistry';
import { compareSide, compareVerdicts, parsePopulationApprox } from './compareCountries';

const place = (id: string) => {
  const found = ALL_PLACES.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
};

test('population parser handles K M B and honest unknowns', () => {
  assert.equal(parsePopulationApprox('~335M'), 335_000_000);
  assert.equal(parsePopulationApprox('~1.41B'), 1_410_000_000);
  assert.equal(parsePopulationApprox('~382K'), 382_000);
  assert.equal(parsePopulationApprox('None permanent (~1,000 in winter, up to ~5,000 in summer)'), null);
});

test('compare sides use real place data, neighbours and estimates', () => {
  const pakistan = compareSide(place('pakistan'));
  const india = compareSide(place('india'));
  assert.ok(pakistan.areaKm2 && pakistan.areaKm2 > 500_000);
  assert.ok(india.areaKm2 && india.areaKm2 > pakistan.areaKm2);
  assert.ok(pakistan.neighbours.some((n) => n.id === 'india'));
  assert.ok(!india.neighbours.some((n) => n.id === 'sri_lanka'), 'Palk Strait is sea, not a land border');
  assert.ok(pakistan.hello && pakistan.hello.length > 0);
  assert.ok(pakistan.famousFood && pakistan.famousLandmark);
  const verdicts = compareVerdicts(pakistan, india).join(' ');
  assert.match(verdicts, /India is about .* bigger in land area than Pakistan/);
  assert.match(verdicts, /share a land border/);
  assert.match(verdicts, /Both are in Asia/);
});

test('compare verdicts stay honest for islands and same place', () => {
  const japan = compareSide(place('japan'));
  const uk = compareSide(place('uk'));
  assert.equal(japan.neighbours.length, 0);
  assert.match(compareVerdicts(japan, uk).join(' '), /no land-border-only route/);
  assert.deepEqual(compareVerdicts(japan, japan), [
    'Pick two different places to compare them.',
  ]);
  const antarctica = compareSide(place('antarctica'));
  assert.equal(antarctica.populationApprox, null);
});

test('compare UI wired once with badge and honest labels', () => {
  const learn = readFileSync('src/components/LearnView.tsx', 'utf8');
  assert.equal(learn.split('id="learn-compare"').length - 1, 1);
  assert.equal(learn.split('<CompareCountries').length - 1, 1);
  const ui = readFileSync('src/components/CompareCountries.tsx', 'utf8');
  assert.match(ui, /Compare Countries/);
  assert.match(ui, /real 1991–2020 country climate average \(whole land, not live weather\)/); // V7.50
  assert.match(ui, /Culture card not yet/);
  const hud = readFileSync('src/components/TopHud.tsx', 'utf8');
  assert.equal(hud.split('V7.52 Settings Reset').length - 1, 1);
  assert.doesNotMatch(hud, /V7\.26/);
});

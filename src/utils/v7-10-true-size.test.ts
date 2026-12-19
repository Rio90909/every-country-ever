import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getTrueSizeOutline, trueSizeRatio } from '../data/geoIndex';
import { ALL_PLACES } from './placeRegistry';

// V7.10 True Size drag-compare: both outlines share one scale, so the
// drawing itself must keep real relative size, not just the numbers.

test('true-size outlines keep real relative size (Pakistan vs UK)', () => {
  const pakistan = getTrueSizeOutline('pakistan');
  const uk = getTrueSizeOutline('uk');
  assert.ok(pakistan && uk);
  // Pakistan really is about 3.5x the UK; the drawn outline must agree.
  const ratio = trueSizeRatio('pakistan', 'uk') ?? 0;
  assert.ok(ratio > 3.2 && ratio < 3.9, `Pakistan/UK ratio ${ratio}`);
  assert.ok(pakistan.width > uk.width * 1.4, 'Pakistan outline should be much wider than UK');
  assert.ok(pakistan.height > uk.height, 'Pakistan outline should be taller than UK');
});

test('famous map lies are corrected (Greenland is smaller than India)', () => {
  const greenland = getTrueSizeOutline('greenland');
  const india = getTrueSizeOutline('india');
  assert.ok(greenland && india);
  assert.ok(india.areaKm2 > greenland.areaKm2, 'India must be bigger than Greenland');
  assert.ok(india.width > greenland.width, 'India outline must be wider than Greenland');
});

test('far overseas pieces do not shrink the main land', () => {
  const france = getTrueSizeOutline('france');
  const usa = getTrueSizeOutline('usa');
  assert.ok(france && usa);
  // French Guiana and Alaska/Hawaii are left out of the drawing...
  assert.ok(france.droppedPieces >= 1, 'France should drop French Guiana from drawing');
  assert.ok(usa.droppedPieces >= 1, 'USA should drop far pieces from drawing');
  assert.ok(france.height < 14, `France drawn height ${france.height} should stay mainland-sized`);
  assert.ok(usa.height < 30, `USA drawn height ${usa.height} should stay mainland-sized`);
  // ...but the reported area still counts the full land.
  assert.ok(france.areaKm2 > 540_000, 'France area counts mainland+territories, Guiana separate place');
  assert.ok(usa.areaKm2 > 9_000_000, 'USA full area must still count Alaska/Hawaii');
});

test('every eligible place has a drawable outline, pole and microstates excluded', () => {
  assert.equal(getTrueSizeOutline('antarctica'), null);
  assert.equal(getTrueSizeOutline('vatican_city'), null);
  const eligible = ALL_PLACES.filter((place) => getTrueSizeOutline(place.id) !== null);
  assert.ok(eligible.length >= 170, `only ${eligible.length} places comparable`);
  for (const place of eligible) {
    const outline = getTrueSizeOutline(place.id);
    assert.ok(outline && outline.width > 0 && outline.height > 0 && outline.rings.length > 0, place.id);
  }
});

test('drag-compare is wired once, touch-draggable, one badge', () => {
  const component = readFileSync(new URL('../components/TrueSizeCompare.tsx', import.meta.url), 'utf8');
  const learn = readFileSync(new URL('../components/LearnView.tsx', import.meta.url), 'utf8');
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(learn.split('<TrueSizeCompare').length - 1, 1, 'TrueSizeCompare must appear once in Learn');
  assert.ok(component.includes('onPointerDown') && component.includes('onPointerMove'), 'drag handlers missing');
  assert.ok(component.includes('touch-none'), 'touch drag must not scroll the page');
  assert.ok(component.includes('same true scale'), 'shared-scale explanation missing');
  assert.equal(hud.split('V7.35 Custom Flags Everywhere').length - 1, 1, 'exactly one current badge');
  assert.ok(!hud.includes('V7.10'), 'old badge must be gone');
});

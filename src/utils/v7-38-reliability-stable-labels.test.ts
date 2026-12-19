import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadVisitedIds, parseVisitedIds, sanitizeVisitedIds, saveVisitedIds } from './visitedPlaces';
import { buildExportBackupObject, parseAndValidateBackup } from './progressBackup';
import { COUNTRIES } from '../data/countries';
import { HIDDEN_PLACES, SPECIAL_PLACES } from '../data/hiddenPlaces';
import { getZoomLabelBudget, resolveScreenLabels } from './labelCollision';

const ALL = [...COUNTRIES, ...HIDDEN_PLACES, ...SPECIAL_PLACES];
const VALID = ALL.map((p) => p.id);
const read = (s: string) => readFileSync(s, 'utf8');

test('V7.38 C1 damaged visited record never blanks app', () => {
  for (const raw of ['{}', 'null', '42', '"pakistan"', 'not json', '[1,null,{}]', '']) {
    assert.deepEqual(parseVisitedIds(raw, VALID), [], raw);
  }
  assert.deepEqual(sanitizeVisitedIds({}, VALID), []);
  assert.deepEqual(sanitizeVisitedIds(null, VALID), []);
  assert.deepEqual(sanitizeVisitedIds(42, VALID), []);
  assert.deepEqual(
    sanitizeVisitedIds(['pakistan', 'pakistan', 'nope', 7, null, 'india'], VALID),
    ['pakistan', 'india'],
  );
  // blocked storage
  assert.deepEqual(loadVisitedIds(VALID, () => ({ ok: false, value: null })), []);
  assert.deepEqual(loadVisitedIds(VALID, () => { throw new Error('blocked'); }), []);
  assert.equal(saveVisitedIds(['pakistan', 'nope'], VALID, () => ({ ok: false })), false);
  assert.equal(saveVisitedIds(['pakistan'], VALID, () => { throw new Error('blocked'); }), false);
  const app = read('src/App.tsx');
  assert.match(app, /loadVisitedIds\(validPlaceIds\)/);
  assert.doesNotMatch(app, /JSON\.parse\(localStorage\.getItem\('earthquest-visited-ids'\)/);
});

test('V7.38 C2 PWA update cannot destroy quiz/journey session', () => {
  const offline = read('src/hooks/useOfflineStatus.ts');
  assert.doesNotMatch(offline, /postMessage\(\{ type: 'SKIP_WAITING' \}\)/);
  assert.doesNotMatch(offline, /location\.reload/);
  assert.doesNotMatch(offline, /applyUpdateNow/);
  const app = read('src/App.tsx');
  assert.match(app, /close and reopen EarthQuest/i);
  assert.match(app, /dismissUpdateNotice/);
  assert.doesNotMatch(app, /Update when ready/);
  const card = read('src/components/OfflineStatus.tsx');
  assert.match(card, /Nothing will reload during a quiz or journey/);
  assert.match(card, /dismissUpdateNotice/);
});

test('V7.38 stable labels reproject every frame, collision ~10x/s, idle none', () => {
  const globe = read('src/components/GlobeCanvas.tsx');
  assert.match(globe, /reprojectCachedLabels/);
  assert.match(globe, /COLLISION_INTERVAL_MS = 100/);
  assert.match(globe, /if \(!force && !moved\) return; \/\/ V7\.38 idle/);
  assert.match(globe, /final settle selection/);
  assert.doesNotMatch(globe, /namesMoving \? 90 : 450/);
  assert.doesNotMatch(globe, /forceCountry|forceCity/);
  assert.doesNotMatch(globe, /true-size-ghost-overlay|Greenland ghost/);
  // fullscreen respects toggles
  const app = read('src/App.tsx');
  assert.doesNotMatch(app, /borders: true, countryNames: true, flags: true/);
  // calmer phone budgets
  assert.equal(getZoomLabelBudget(6.2, 390, 844).maxCountryNames, 10);
  assert.equal(getZoomLabelBudget(3.8, 390, 844).maxCountryNames, 24);
  assert.equal(getZoomLabelBudget(2.7, 390, 844).maxCountryNames, 44);
  // bounded edge clamp: far off-screen label is dropped, not dragged in
  const budget = getZoomLabelBudget(3.8, 390, 844);
  const far = resolveScreenLabels(
    [{ id: 'x', kind: 'combined', text: 'Farland', x: -300, y: 400, anchorX: -300, anchorY: 400, anchorLat: 0, anchorLng: 0, boxWidth: 90, boxHeight: 20, priority: 900 }],
    budget, [], 390, 844, new Set(),
  );
  assert.equal(far.length, 0);
  const near = resolveScreenLabels(
    [{ id: 'y', kind: 'combined', text: 'Nearland', x: 35, y: 400, anchorX: 35, anchorY: 400, anchorLat: 1, anchorLng: 2, boxWidth: 90, boxHeight: 20, priority: 900 }],
    budget, [], 390, 844, new Set(),
  );
  assert.equal(near.length, 1);
  assert.equal(near[0].anchorLat, 1);
  // continent subtle + correct measurement fonts
  assert.match(read('src/utils/layerRenderer.ts'), /800 14px/);
  assert.match(globe, /700 12\.5px/);
});

test('V7.38 learned vs visited separate, visited in backup', () => {
  const app = read('src/App.tsx');
  assert.match(app, /learnedCount=\{progress\.learnedIds\.length\}/);
  assert.match(app, /visitedCount=\{visitedIds\.length\}/);
  assert.doesNotMatch(app, /visited\/learned union/);
  const progress = {
    learnedIds: ['pakistan'], weakIds: [], highScore: 10, totalCorrect: 1, totalAnswered: 2,
    currentStreak: 1, bestStreak: 2, dailyDate: '2026-12-19', dailyIds: [], dailyCompletedIds: [],
  };
  const backup = buildExportBackupObject(progress, new Date('2026-12-19T00:00:00Z'), ['india', 'india', 'nope']);
  assert.deepEqual(backup.visitedIds, ['india']);
  const parsed = parseAndValidateBackup(JSON.stringify(backup), ALL);
  assert.ok(parsed.ok);
  if (parsed.ok) {
    assert.deepEqual(parsed.payload.visitedIds, ['india']);
    assert.equal(parsed.summary.visitedCount, 1);
    assert.equal(parsed.summary.learnedCount, 1);
  }
  // old backup without visitedIds still imports
  const old = { ...backup } as Record<string, unknown>;
  delete old.visitedIds;
  const parsedOld = parseAndValidateBackup(JSON.stringify(old), ALL);
  assert.ok(parsedOld.ok);
  if (parsedOld.ok) assert.deepEqual(parsedOld.payload.visitedIds, []);
  const hud = read('src/components/TopHud.tsx');
  assert.equal(hud.split('V7.41 Mode Fixes').length - 1, 1);
});

test('V7.40 flags inside land only, badges default off, names separate', () => {
  const tex = read('src/utils/earthTextures.ts');
  assert.match(tex, /flags only inside own land borders/);
  assert.match(tex, /ctx\.clip\(item\.path, 'evenodd'\)/);
  assert.match(tex, /cover\(sw \/ Math\.max\(1, sh\)\)/);
  assert.doesNotMatch(tex, /drawImage\(FLAG_SHEET, sx, sy, sw, sh, item\.x, item\.y, item\.width, item\.height\)/);
  const layers = read('src/hooks/useGlobeLayers.ts');
  assert.match(layers, /flags: false, \/\/ V7\.40 flag badges default OFF/);
  assert.match(layers, /countryNames: true/);
  const panel = read('src/components/LayersPanel.tsx');
  assert.doesNotMatch(panel, /mapStyle: 'flags', borders: true, flags: true/);
});

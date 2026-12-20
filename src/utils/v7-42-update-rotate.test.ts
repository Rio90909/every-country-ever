import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { activateWaitingWorker, decideUpdateAction } from '../pwa/updateActivation';
import { shouldAutoRotate, softwareFrameShouldContinue } from './rotateLoop';
const read = (p: string) => readFileSync(p, 'utf8');

test('V7.42 update decision: busy defers, free activates, no waiting reloads', () => {
  assert.equal(decideUpdateAction(true, true), 'defer');
  assert.equal(decideUpdateAction(true, false), 'defer');
  assert.equal(decideUpdateAction(false, true), 'activate');
  assert.equal(decideUpdateAction(false, false), 'reload');
});

test('V7.42 activateWaitingWorker posts SKIP_WAITING and reloads exactly once', () => {
  const messages: unknown[] = [];
  let handler: (() => void) | null = null;
  let timerFn: (() => void) | null = null;
  let reloads = 0;
  activateWaitingWorker(
    { postMessage: (m) => messages.push(m) },
    {
      onControllerChange: (h) => { handler = h; },
      reload: () => { reloads += 1; },
      setTimer: (fn) => { timerFn = fn; return 1; },
    },
  );
  assert.deepEqual(messages, [{ type: 'SKIP_WAITING' }]);
  handler!();
  timerFn!(); // fallback must not double-reload
  assert.equal(reloads, 1);
  // fallback alone also switches version if controllerchange never fires
  let reloads2 = 0; let timer2: (() => void) | null = null;
  activateWaitingWorker({ postMessage: () => {} }, {
    onControllerChange: () => {}, reload: () => { reloads2 += 1; },
    setTimer: (fn) => { timer2 = fn; return 1; },
  });
  timer2!();
  assert.equal(reloads2, 1);
});

test('V7.42 rotate logic: selection never cancels, software frames continue', () => {
  assert.equal(shouldAutoRotate({ rotateEnabled: true, videoMotion: false, reducedMotion: false, activeFlight: false }), true);
  assert.equal(shouldAutoRotate({ rotateEnabled: false, videoMotion: true, reducedMotion: false, activeFlight: false }), true);
  assert.equal(shouldAutoRotate({ rotateEnabled: true, videoMotion: false, reducedMotion: true, activeFlight: false }), false);
  assert.equal(shouldAutoRotate({ rotateEnabled: true, videoMotion: false, reducedMotion: false, activeFlight: true }), false);
  assert.equal(softwareFrameShouldContinue({ rotating: true, activeFlight: false, flightPaused: false, dirty: false }), true);
  assert.equal(softwareFrameShouldContinue({ rotating: false, activeFlight: false, flightPaused: false, dirty: false }), false);
  const globe = read('src/components/GlobeCanvas.tsx');
  assert.match(globe, /softwareFrameShouldContinue/);
  assert.doesNotMatch(globe, /!selectedIdRef\.current && !selectedCityIdRef\.current && !highlightedIdRef\.current/);
  const app = read('src/App.tsx');
  assert.doesNotMatch(app, /autoRotateEnabled=\{rotateOn && activeTab === 'explore' && !selectedPlace/);
});

test('V7.42 V7.41 fixes present in code + badge once', () => {
  assert.match(read('src/components/LayersPanel.tsx'), /mapStyle: 'flags', borders: true, countryNames: false, flags: false/);
  assert.match(read('src/data/geoIndex.ts'), /INLAND_ANCHORS/);
  assert.match(read('src/components/QuizView.tsx'), /speechFallback/);
  assert.match(read('src/components/ExploreView.tsx'), /landmark-detail-card/);
  assert.equal(read('src/components/TopHud.tsx').split('V7.52 Settings Reset').length - 1, 1);
  const worker = read('src/pwa/worker.js');
  assert.match(worker, /SKIP_WAITING/);
  assert.match(worker, /clients\.claim/);
});

test('V7.42 tiny flag badges stable while rotating (hysteresis keeps accepted)', async () => {
  const { resolveScreenLabels, getZoomLabelBudget } = await import('./labelCollision');
  const budget = getZoomLabelBudget(3.0, 800, 600);
  const mk = (id: string, text: string, priority: number) => ({
    id, kind: 'combined' as const, text, x: 400, y: 300, anchorX: 400, anchorY: 300,
    boxWidth: 110, boxHeight: 22, priority, allowShift: false,
  });
  const prev = new Set(['place:a:combined']);
  const rotating = resolveScreenLabels([mk('place:a:combined', 'Alpha', 500), mk('place:b:combined', 'Beta', 900)], budget, [], 800, 600, prev, 8, 600);
  assert.ok(rotating.some((l) => l.id === 'place:a:combined'), 'accepted badge must not disappear while rotating');
  const globe = read('src/components/GlobeCanvas.tsx');
  assert.match(globe, /rotating \? 600 : 60/);
  assert.match(globe, /reprojectCachedLabels/);
});

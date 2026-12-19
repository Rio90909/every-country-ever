import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_GLOBE_LAYERS, sanitizeGlobeLayersState } from '../hooks/useGlobeLayers';

test('V7.37 True Size ghost overlay optional, default off, never persisted on, close button', () => {
  assert.equal(DEFAULT_GLOBE_LAYERS.trueSize, false);
  // in-session explicit toggle still works through sanitize
  assert.equal(sanitizeGlobeLayersState({ trueSize: true }).trueSize, true);
  const hook = readFileSync('src/hooks/useGlobeLayers.ts', 'utf8');
  assert.match(hook, /trueSize: false \}; \/\/ V7\.37 True Size optional: never restore/);
  assert.match(hook, /\{ \.\.\.layers, trueSize: false \}/); // save persists off
  const globe = readFileSync('src/components/GlobeCanvas.tsx', 'utf8');
  assert.equal(globe.split('true-size-ghost-overlay').length - 1, 1); // no duplicate overlay
  assert.match(globe, /layers\.trueSize && <div data-testid="true-size-ghost-overlay"/);
  assert.match(globe, /aria-label="Close True Size ghost overlay"/);
  assert.match(globe, /onCloseTrueSize\?\.\(\)/);
  assert.doesNotMatch(globe, /true-size-ghost-overlay" className="pointer-events-none/);
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /onCloseTrueSize=\{\(\) => updateLayers\(\(prev\) => \(\{ \.\.\.prev, trueSize: false \}\)\)\}/);
  const hud = readFileSync('src/components/TopHud.tsx', 'utf8');
  assert.equal(hud.split('V7.37 True Size Optional').length - 1, 1);
});

import { getZoomLabelBudget, resolveScreenLabels } from './labelCollision';
test('V7.37 label stability: phone budget, hysteresis, dedupe, capped shift', () => {
  assert.equal(getZoomLabelBudget(6.2, 390, 844).maxCountryNames, 12);
  assert.equal(getZoomLabelBudget(3.8, 390, 844).maxCountryNames, 30);
  const budget = getZoomLabelBudget(3.8, 390, 844);
  const cand = (id: string, text: string, x: number, y: number, priority: number) => ({ id, kind: 'combined' as const, text, x, y, anchorX: x, anchorY: y, boxWidth: 90, boxHeight: 20, priority, allowShift: true });
  const first = resolveScreenLabels([cand('a','Alpha',100,100,300), cand('b','Beta',100,100,290), cand('a2','Alpha',250,300,400)], budget, [], 390, 844, new Set());
  assert.equal(first.filter(l => l.text === 'Alpha').length, 1); // no duplicates
  // slight priority jitter must not swap the previously accepted set (hysteresis)
  const prev = new Set(first.map(l => l.id));
  const second = resolveScreenLabels([cand('a','Alpha',100,100,285), cand('b','Beta',100,100,305)], budget, [], 390, 844, prev);
  assert.ok(second.some(l => l.id === 'a'));
  for (const l of [...first, ...second]) assert.ok(Math.hypot(l.x - l.anchorX, l.y - l.anchorY) <= 70, 'shift capped near land');
  const globe = readFileSync('src/components/GlobeCanvas.tsx', 'utf8');
  assert.match(globe, /tiny island labels only at closer zoom/);
  assert.match(globe, /allowShift: camDist < 3\.35/);
  assert.match(globe, /namesMoving \? 90 : 450/);
});

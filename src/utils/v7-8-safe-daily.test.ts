import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// V7.8 guards for the two GPT-review blockers fixed this round. These read
// source because the behaviour lives in React components / browser APIs
// that the node test runner cannot render.
const learn = readFileSync(new URL('../components/LearnView.tsx', import.meta.url), 'utf8');
const offline = readFileSync(new URL('../hooks/useOfflineStatus.ts', import.meta.url), 'utf8');

test('Daily tab renders Daily 10 first, all places only behind Show all', () => {
  assert.ok(learn.includes('showAllDaily'), 'Show-all toggle state missing');
  assert.ok(
    learn.includes(': dailyPlaces).map('),
    'Daily list must default to dailyPlaces, not all 209 cards',
  );
  assert.ok(
    !learn.includes('{allPlaces.map((place, index)'),
    'Daily tab must not render all places by default',
  );
  // Non-daily cards must use the learned toggle, never the daily handler
  // that silently ignores places outside today's Daily 10.
  assert.ok(learn.includes('isDailyPlace ? onCompleteDailyPlace(place.id) : onToggleLearned(place.id)'));
});

test('PWA update never force-reloads on a timer', () => {
  assert.ok(!offline.includes('setTimeout(()=>location.reload()'), 'forced 800ms reload is back');
  assert.ok(!/setTimeout\([^)]*location\.reload/.test(offline), 'timer reload found');
  assert.ok(offline.includes('applyUpdate'), 'V7.42 update tap activates safely');
  assert.ok(offline.includes('decideUpdateAction(busyRef.current'), 'V7.42 reload only after user tap and not busy');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// V7.52 Settings Reset: guide, privacy, honest-data and fair-use sections in Learn.
const card = readFileSync(new URL('../components/OnboardingPrivacy.tsx', import.meta.url), 'utf8');
const learn = readFileSync(new URL('../components/LearnView.tsx', import.meta.url), 'utf8');
const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');

test('V7.49 about sections cover guide, privacy, honest data, fair use', () => {
  for (const title of ['What EarthQuest is', 'Your privacy', 'Honest data', 'Using EarthQuest fairly']) {
    assert.ok(card.includes(title), title);
  }
  assert.ok(card.includes('209 countries'));
  assert.ok(card.includes('Review Queue'));
  assert.ok(card.includes('does not need an account'));
  assert.ok(card.includes('saved in this browser on your phone'));
});

test('V7.49 estimates and snapshots are never claimed live', () => {
  assert.ok(card.includes('not live weather'));
  assert.ok(card.includes('not live news'));
  assert.ok(card.includes('checked 19 December 2026'));
  assert.ok(card.includes('not a political claim'));
  assert.ok(card.includes('simplified learning outlines'));
  assert.ok(!/live weather forecast|real-time leaders|official borders/i.test(card));
});

test('V7.49 badge once and About jump nav wired', () => {
  assert.equal(hud.split('V7.52 Settings Reset').length - 1, 1);
  assert.ok(learn.includes('id="learn-about"'));
  assert.ok(learn.includes("['learn-about', 'About']"));
  assert.ok(card.includes('min-h-[44px]'));
});

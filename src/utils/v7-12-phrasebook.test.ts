import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PHRASE_PACKS, phrasePackForLanguage } from '../data/phrasebook';
import { ALL_PLACES } from './placeRegistry';

// V7.29 Clear Names 3: every pack complete, places matched only by the
// language in their own record, uncovered places honestly return null.

test('every phrase pack is complete with numbers 1-10', () => {
  assert.ok(PHRASE_PACKS.length >= 12, 'need at least 12 languages');
  assert.equal(new Set(PHRASE_PACKS.map((pack) => pack.id)).size, PHRASE_PACKS.length);
  for (const pack of PHRASE_PACKS) {
    for (const phrase of [pack.hello, pack.thanks, pack.goodbye]) {
      assert.ok(phrase.text.length > 0 && phrase.say.length > 0, `${pack.id} phrase incomplete`);
    }
    assert.equal(pack.numbers.length, 10, `${pack.id} must count 1-10`);
    for (const number of pack.numbers) {
      assert.ok(number.text.length > 0 && number.say.length > 0, `${pack.id} number incomplete`);
    }
    assert.ok(pack.speechLang.includes('-'), `${pack.id} needs a speech language code`);
    assert.ok(pack.match.length > 0, `${pack.id} needs match names`);
  }
});

test('places match by their own language, uncovered stay null', () => {
  const byId = new Map(ALL_PLACES.map((place) => [place.id, place]));
  assert.equal(phrasePackForLanguage(byId.get('pakistan')!.language)?.id, 'urdu');
  assert.equal(phrasePackForLanguage(byId.get('spain')!.language)?.id, 'spanish');
  assert.equal(phrasePackForLanguage(byId.get('japan')!.language)?.id, 'japanese');
  assert.equal(phrasePackForLanguage(byId.get('china')!.language)?.id, 'mandarin');
  assert.equal(phrasePackForLanguage(byId.get('antarctica')!.language), null);
  const covered = ALL_PLACES.filter((place) => phrasePackForLanguage(place.language)).length;
  assert.ok(covered >= 100, `phrasebook should cover 100+ places, got ${covered}`);
  assert.ok(covered < ALL_PLACES.length, 'coverage claim must stay honest, not all 209');
});

test('phrasebook wired once in Learn with listen buttons and one badge', () => {
  const component = readFileSync(new URL('../components/Phrasebook.tsx', import.meta.url), 'utf8');
  const learn = readFileSync(new URL('../components/LearnView.tsx', import.meta.url), 'utf8');
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(learn.split('<Phrasebook').length - 1, 1, 'Phrasebook must appear once in Learn');
  assert.ok(component.includes('speechSynthesis'), 'listen buttons missing');
  assert.ok(component.includes('not in the phrasebook yet'), 'honest uncovered message missing');
  assert.equal(hud.split('V7.29 Clear Names 3').length - 1, 1, 'exactly one V7.12 badge');
  assert.ok(!hud.includes('V7.11'), 'old badge must be gone');
});

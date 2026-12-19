import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CUSTOM_FLAG_IDS, drawCustomFlagCanvas, flagText } from './customFlags';
import { ALL_PLACES } from './placeRegistry';

const read = (p: string) => readFileSync(p, 'utf8');
const FIVE = ['somaliland', 'northern_cyprus', 'abkhazia', 'south_ossetia', 'transnistria'];

test('V7.35 custom flags everywhere: strip, globe chip, flag mode, prompts', () => {
  assert.deepEqual([...CUSTOM_FLAG_IDS].sort(), [...FIVE].sort());
  for (const id of FIVE) {
    const place = ALL_PLACES.find((p) => p.id === id)!;
    // Pure-text prompts: stripe squares, never blank, never parent flag.
    assert.ok(flagText(place).trim().length > 0, `${id} not blank`);
    assert.ok(!flagText(place).includes(place.flag), `${id} no parent flag`);
  }
  // Hidden names strip renders real PlaceFlag SVG per place, no text join.
  const hidden = read('src/components/HiddenWorldView.tsx');
  assert.match(hidden, /Hidden names to memorize/);
  assert.match(hidden, /<PlaceFlag place=\{place\} \/> \{place\.name\}/);
  assert.doesNotMatch(hidden, /flagText/);
  // Globe labels carry customFlagId chip; renderer draws it (combined+flag).
  const globe = read('src/components/GlobeCanvas.tsx');
  assert.match(globe, /customFlagId = allowFlag && CUSTOM_FLAG_IDS\.has\(place\.id\)/);
  assert.match(globe, /customFlagId,/);
  const renderer = read('src/utils/layerRenderer.ts');
  assert.match(renderer, /drawCustomFlagCanvas\(ctx, label\.customFlagId/);
  assert.match(read('src/utils/labelCollision.ts'), /customFlagId: item\.customFlagId/);
  assert.match(read('src/types/layers.ts'), /customFlagId\?: string/);
  // Flag Mode texture fills custom flag, not neutral/parent.
  assert.match(read('src/utils/earthTextures.ts'), /CUSTOM_FLAG_IDS\.has\(item\.id\)/);
  // Quiz JSX spots use PlaceFlag (capital hint + bigger options).
  const quiz = read('src/components/QuizView.tsx');
  assert.doesNotMatch(quiz, /flagText/);
  assert.match(quiz, /<PlaceFlag place=\{opt\} \/>/);
  // Canvas drawer actually paints each of the five (mock ctx records fills).
  for (const id of FIVE) {
    const fills: string[] = [];
    const ctx: any = {
      save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
      arc() {}, moveTo() {}, lineTo() {}, closePath() {}, strokeRect() {},
      fill() { fills.push(this.fillStyle); },
      fillRect() { fills.push(this.fillStyle); },
      fillText() { fills.push(this.fillStyle); },
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '',
      textAlign: '', textBaseline: '',
    };
    assert.equal(drawCustomFlagCanvas(ctx, id, 0, 0, 18, 12), true, id);
    assert.ok(new Set(fills).size >= 2, `${id} multi-colour chip: ${fills}`);
  }
  assert.equal(
    drawCustomFlagCanvas({} as CanvasRenderingContext2D, 'pakistan', 0, 0, 18, 12),
    false,
  );
  assert.equal(read('src/components/TopHud.tsx').split('V7.35 Custom Flags Everywhere').length - 1, 1);
});

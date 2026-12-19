import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CUSTOM_FLAG_IDS, flagText } from './customFlags';
import { ALL_PLACES } from './placeRegistry';
import { getFlagColors } from '../data/flagColors';

const read = (p: string) => readFileSync(p, 'utf8');
const FIVE = ['somaliland', 'northern_cyprus', 'abkhazia', 'south_ossetia', 'transnistria'];

test('V7.34 custom flags: five places, no parent flag in text contexts', () => {
  assert.deepEqual([...CUSTOM_FLAG_IDS].sort(), [...FIVE].sort());
  for (const id of FIVE) {
    const place = ALL_PLACES.find((p) => p.id === id)!;
    assert.ok(place, id);
    assert.ok(flagText(place).trim() && !flagText(place).includes(place.flag), `${id} stripes, not blank/parent`); // V7.35
    assert.ok(getFlagColors(id)?.length, `${id} flag colours`);
  }
  const pakistan = ALL_PLACES.find((p) => p.id === 'pakistan')!;
  assert.equal(flagText(pakistan), `${pakistan.flag} `);
  const art = read('src/components/PlaceFlag.tsx');
  for (const id of FIVE) assert.match(art, new RegExp(`case '${id}'`));
  // No component renders a raw place.flag any more (Pakistan journey is its own data).
  for (const f of readdirSync('src/components').filter((x) => x.endsWith('.tsx'))) {
    if (f === 'PlaceFlag.tsx' || f === 'PakistanJourneyUI.tsx') continue;
    const s = read(`src/components/${f}`);
    assert.doesNotMatch(s, /\{[\w.[\]]+\.flag\}/, f);
    assert.doesNotMatch(s, /\$\{[\w.[\]]+\.flag\}/, f);
  }
  assert.doesNotMatch(read('src/utils/quizEngine.ts'), /\$\{target\.flag\}/);
});

test('V7.34 Antarctica researcher wording consistent everywhere', () => {
  const hidden = read('src/data/hiddenPlaces.ts');
  const card = read('src/components/PlaceDetailCard.tsx');
  assert.match(hidden, /~1,000 in winter, up to ~5,000 in summer/);
  assert.match(card, /about 1,000 in winter, up to 5,000 in summer/);
  assert.doesNotMatch(hidden + card, /1,000–4,000/);
});

test('V7.34 smoothness: lazy tab views + detail card, map quality kept', () => {
  const app = read('src/App.tsx');
  for (const name of ['QuizView', 'HiddenWorldView', 'HistoryView', 'LearnView', 'PakistanJourneyUI'])
    assert.match(app, new RegExp(`const ${name} = lazy\\(`), name);
  assert.doesNotMatch(app, /import \{ LearnView \}/);
  for (const f of ['src/components/ExploreView.tsx', 'src/components/HiddenWorldView.tsx'])
    assert.match(read(f), /const PlaceDetailCard = lazy\(/, f);
  // Quality not traded for MB: 10m geometry still bundled.
  assert.match(read('src/components/GlobeCanvas.tsx'), /countries-10m/);
  assert.match(read('src/utils/earthTextures.ts'), /countries-10m/);
  // PWA offline manifest includes lazy chunks, not only entry.
  assert.match(read('vite.config.ts'), /assets\\\/\[\\w-\]\+\\\.\(js\|css\)/);
  assert.equal(read('src/components/TopHud.tsx').split('V7.35 Custom Flags Everywhere').length - 1, 1);
});

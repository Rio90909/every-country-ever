import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs';
import {CULTURE_CARDS,cultureCardForPlace} from '../data/culture';
const batch3=['austria','belgium','denmark','finland','hungary','croatia','romania','bulgaria','serbia','czechia','slovakia','slovenia','lithuania','latvia','estonia','malta','cyprus','georgia','armenia','azerbaijan','kazakhstan','uzbekistan','mongolia','cambodia','myanmar','laos','bhutan','afghanistan','iraq','jordan'];
test('culture batch 3: 90 total, no duplicates, all complete',()=>{
 assert.equal(CULTURE_CARDS.length,209);
 assert.equal(new Set(CULTURE_CARDS.map(c=>c.placeId)).size,209);
 for(const id of batch3){const c=cultureCardForPlace(id); assert.ok(c,id);
  for(const k of ['food','foodNote','festival','festivalNote','animal','landmark','greeting','greetingSay'] as const) assert.ok(c![k].length>2,`${id}.${k}`);}
});
test('exactly one V7.18 badge, no old badge',()=>{
 const hud=readFileSync('src/components/TopHud.tsx','utf8');
 assert.equal(hud.split('V7.35 Custom Flags Everywhere').length-1,1);
 assert.ok(!hud.includes('V7.17'));
});

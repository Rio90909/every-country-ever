import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveScreenLabels, getZoomLabelBudget, ScreenLabelCandidate } from './labelCollision';
import { GEO_INDEX_MAP } from '../data/geoIndex';

const cand=(id:string,text:string,x:number,y:number,priority=400,kind:any='combined',extra:any={}):ScreenLabelCandidate=>({id,kind,text,x,y,anchorX:x,anchorY:y,boxWidth:90,boxHeight:20,priority,allowShift:true,...extra});

test('close labels shift instead of vanishing; Singapore deduped',()=>{
  const budget=getZoomLabelBudget(2.7,1440,900);
  assert.ok(budget.maxCountryNames>=84);
  const labels=resolveScreenLabels([
    cand('place:uk','United Kingdom',700,400,600),
    cand('city:london','London',700,400,350,'city',{cityImportance:98}),
    cand('place:israel','Israel',720,410,590),
    cand('place:singapore','Singapore',300,300,580),
    cand('city:singapore','Singapore',300,288,350,'city',{cityImportance:95}),
  ],budget,[],1440,900,new Set(),2);
  const texts=labels.map(l=>l.text);
  assert.ok(texts.includes('United Kingdom')&&texts.includes('Israel'));
  assert.equal(texts.filter(t=>t==='Singapore').length,1);
});
test('small offsets and ring-only selected, no bottom duplicate',()=>{
  for(const id of ['kuwait','bahrain','timor_leste','liechtenstein','vatican_city']) assert.ok(GEO_INDEX_MAP.get(id)?.smallIslandOffset,id);
  const globe=readFileSync('src/components/GlobeCanvas.tsx','utf8');
  assert.match(globe,/beaconGroup\.add\(beaconRing\); \/\/ V7\.16 ring only/);
  assert.doesNotMatch(globe,/beaconGroup\.add\(beaconStem/);
  assert.match(globe,/selectedOffset/);
  assert.match(globe,/controls\.enableDamping = false;[\s\S]*DEFAULT_FULL_VIEW_TARGET/);
  const app=readFileSync('src/App.tsx','utf8');
  assert.doesNotMatch(app,/if \(focusTarget\?\.label\) return focusTarget\.label/);
});
test('Canada Arctic clean, phrasebook voices fallback, scroll cutoff',()=>{
  assert.match(readFileSync('src/utils/earthTextures.ts','utf8'),/CA: \[-142, 41, -52, 60/);
  const phrase=readFileSync('src/components/Phrasebook.tsx','utf8');
  assert.match(phrase,/voiceschanged/); assert.match(phrase,/getVoices\(\)/); assert.match(phrase,/speechStatus/); assert.match(phrase,/synth\.resume\(\)/);
  assert.match(readFileSync('src/index.css','utf8'),/scroll-padding-top: 76px/);
});
test('exactly one V7.16 badge',()=>{
  const hud=readFileSync('src/components/TopHud.tsx','utf8');
  assert.equal(hud.split('V7.35 Custom Flags Everywhere').length-1,1);
  assert.doesNotMatch(hud,/V7\.15/);
});

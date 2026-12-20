import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeLabelAnchor, isLabelAnchorInsideLand } from '../data/geoIndex';
import { ALL_PLACES } from './placeRegistry';
import { resolveScreenLabels, getZoomLabelBudget } from './labelCollision';
import { buildQuizDeck } from './quizEngine';
const read=(p:string)=>readFileSync(p,'utf8');
test('V7.41 flag mode badges off, landmark card, cutoffs, count',()=>{
 const layers=read('src/components/LayersPanel.tsx');
 assert.match(layers,/mapStyle: 'flags', borders: true, countryNames: false, flags: false/);
 assert.match(layers,/Scroll for more/); assert.match(layers,/overflow-y-auto/);
 const explore=read('src/components/ExploreView.tsx');
 assert.match(explore,/landmark-detail-card/); assert.match(explore,/setSelectedLandmark\(landmark\)/);
 const quiz=read('src/components/QuizView.tsx');
 assert.match(quiz,/8 questions per round/);
 assert.match(quiz,/speechFallback/); assert.match(quiz,/synth\.resume/);
 assert.doesNotMatch(quiz,/speakText\(activeQuestion\.place\.name/);
 const hud=read('src/components/TopHud.tsx');
 assert.equal(hud.split('V7.52 Settings Reset').length-1,1);
});
test('V7.41 inland anchors inside land for Europe/coast labels',()=>{
 for(const id of ['norway','denmark','netherlands','uk','spain','andorra','senegal','liberia']){
   assert.equal(isLabelAnchorInsideLand(id),true,id);
   const p=ALL_PLACES.find(x=>x.id===id)!; const a=computeLabelAnchor(p);
   assert.ok(Number.isFinite(a.lat)&&Number.isFinite(a.lng),id);
 }
});
test('V7.41 label shifts capped near anchor',()=>{
 const budget=getZoomLabelBudget(3.0,390,700);
 const out=resolveScreenLabels([{id:'place:netherlands:country-name',kind:'country-name',text:'Netherlands',x:200,y:350,anchorX:200,anchorY:350,boxWidth:90,boxHeight:20,priority:1000,allowShift:true},
 {id:'place:denmark:country-name',kind:'country-name',text:'Denmark',x:205,y:352,anchorX:205,anchorY:352,boxWidth:80,boxHeight:20,priority:900,allowShift:true}],budget,[],390,700,new Set());
 for(const l of out) assert.ok(Math.hypot(l.x-l.anchorX,l.y-l.anchorY)<=42,`${l.text} shifted too far`);
});
test('V7.41 standard quiz deck is 8',()=>{
 const deck=buildQuizDeck(ALL_PLACES,'easy','flag',[],8,()=>0.42);
 assert.equal(deck.length,8);
});

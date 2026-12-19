import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {LAKE_POLYGONS} from '../data/mapDetail';
const read=(p:string)=>readFileSync(p,'utf8');
test('inset opaque outline labels lakes Antarctica dev text persistence badge',()=>{
 const g=read('src/components/GlobeCanvas.tsx');
 assert.match(g,/opaque inset country outline fill all/);assert.match(g,/bg-slate-950 p-2/);assert.doesNotMatch(g,/bg-slate-950\/92/);
 assert.match(g,/lake label anchors on water/);
 const sup=LAKE_POLYGONS.find(l=>l.name==='Lake Superior')!,hur=LAKE_POLYGONS.find(l=>l.name==='Lake Huron')!;
 assert.ok(sup.labelLat!>46.7&&sup.labelLng!>-89&&sup.labelLng!<-87);
 assert.ok(hur.labelLat!>44.3&&hur.labelLat!<45.2);
 assert.ok(sup.ring.length>=17);
 const t=read('src/utils/earthTextures.ts');assert.match(t,/Antarctica coast smooth bays/);assert.match(t,/lng\+=2/);
 const ui=read('src/components/ExploreView.tsx')+read('src/components/LayersPanel.tsx');
 assert.doesNotMatch(ui,/Cities layer active|Starter Cities|V7 Landmark|Independent of 209/);
 assert.match(ui,/Landmark Explorer/);assert.match(ui,/cities shown on the map/);
 assert.match(read('src/App.tsx'),/inset persistence: zoom\/focus keeps selected/);
 assert.equal(read('src/components/TopHud.tsx').split('V7.29 Clear Names 3').length-1,1);
});

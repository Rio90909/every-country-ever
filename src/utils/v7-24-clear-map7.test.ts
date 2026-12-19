import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {SMALL_ISLAND_LAND,LAKE_POLYGONS,VATICAN_OUTLINE} from '../data/mapDetail';
import {STARTER_CITIES} from '../data/cities';
const read=(f:string)=>readFileSync(f,'utf8');
test('dot scale inset labels Canada lakes Geneva Vatican TrueSize edge badge',()=>{
 const sey=SMALL_ISLAND_LAND.filter(d=>d.placeId==='seychelles');assert.ok(Math.max(...sey.map(d=>d.r))<=.10);assert.ok(new Set(sey.map(d=>d.r)).size>2,'not equal circles');
 const mal=SMALL_ISLAND_LAND.filter(d=>d.placeId==='maldives');assert.ok(Math.max(...mal.map(d=>d.r))<=.075);
 for(const n of ['Lake Superior','Lake Michigan','Lake Huron','Lake Erie','Lake Ontario']){const l=LAKE_POLYGONS.find(x=>x.name===n)!;assert.ok(l.ring.length>=11,n);const lng=l.ring.map(r=>r[0]),lat=l.ring.map(r=>r[1]);assert.ok(Math.max(...lng)-Math.min(...lng)>1.5,n+' width');assert.ok(Math.max(...lat)-Math.min(...lat)>.5,n+' height');}
 assert.ok(STARTER_CITIES.some(c=>c.name==='Geneva'&&c.placeId==='switzerland'&&/Lake Geneva/.test(c.fact)));
 assert.ok(LAKE_POLYGONS.some(l=>l.name==='Lake Geneva'));
 assert.ok(VATICAN_OUTLINE.length>=11,'irregular Vatican outline');
 const g=read('src/components/GlobeCanvas.tsx');assert.match(g,/Canada\/Taiwan force max/);assert.match(g,/forceCountry \? 3000/);assert.match(g,/Enlarged view/);assert.match(g,/true-size-ghost-overlay/);assert.doesNotMatch(g,/r=\{15\}/);
 const layers=read('src/components/LayersPanel.tsx');assert.match(layers,/Video preserves/);assert.match(layers,/True Size ghost overlay, keep current style/);assert.doesNotMatch(layers,/trueSize: !prev.trueSize, mapStyle/);
 const ex=read('src/components/ExploreView.tsx');assert.match(ex,/Lake Results/);assert.match(ex,/searchedLakes/);
 const tex=read('src/utils/earthTextures.ts');assert.match(tex,/dot scale by place/);
 const hud=read('src/components/TopHud.tsx');assert.equal(hud.split('V7.35 Custom Flags Everywhere').length-1,1);
});

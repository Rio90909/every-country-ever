import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {LAKE_POLYGONS,SMALL_ISLAND_LAND} from '../data/mapDetail';
const read=(p:string)=>readFileSync(p,'utf8');
test('Bahamas larger inset outlines full labels Great Lakes Antarctica aligned badge',()=>{
 const g=read('src/components/GlobeCanvas.tsx');
 assert.match(g,/Bahamas larger inset island outlines labels/);assert.match(g,/w-72/);assert.match(g,/<ellipse/);assert.match(g,/inset labels two columns no overlap truncation/);assert.doesNotMatch(g,/Nassau \(New Prov\.\)/);
 assert.equal(SMALL_ISLAND_LAND.filter(d=>d.placeId==='bahamas').length,8);
 const lakes=Object.fromEntries(LAKE_POLYGONS.map(l=>[l.name,l]));
 assert.ok(lakes['Lake Huron'].labelLat!<lakes['Lake Superior'].labelLat!-1.5,'Huron south of Superior');
 assert.ok(Math.max(...lakes['Lake Huron'].ring.map(r=>r[1]))<Math.min(...lakes['Lake Superior'].ring.map(r=>r[1]))+0.1,'Huron not NW above Superior');
 assert.ok(lakes['Lake Ontario'].ring.length>=13&&lakes['Lake Ontario'].labelLng!>-79&&lakes['Lake Ontario'].labelLng!<-76.5);
 assert.ok(Math.max(...lakes['Lake Erie'].ring.map(r=>r[0]))<Math.min(...lakes['Lake Ontario'].ring.map(r=>r[0]))+3.2);
 for(const n of ['Lake Superior','Lake Michigan','Lake Huron','Lake Erie','Lake Ontario'])assert.ok(lakes[n].ring.length>=14,n);
 const t=read('src/utils/earthTextures.ts');assert.match(t,/Antarctica one aligned atlas outline/);assert.doesNotMatch(t,/Antarctica coast smooth bays/);assert.doesNotMatch(t,/Math\.sin\(lng\*Math\.PI\/43\)/);
 assert.equal(read('src/components/TopHud.tsx').split('V7.35 Custom Flags Everywhere').length-1,1);
});

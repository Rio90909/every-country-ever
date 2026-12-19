import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {BAHAMAS_ISLAND_OUTLINES,LAKE_POLYGONS,SMALL_ISLAND_LAND} from '../data/mapDetail';import {getZoomLabelBudget,resolveScreenLabels} from './labelCollision';
const read=(p:string)=>readFileSync(p,'utf8');
test('Bahamas inset real outlines labels spread badge',()=>{
 const g=read('src/components/GlobeCanvas.tsx');
 assert.match(g,/Bahamas inset real outlines stronger ellipses smaller transparent labels spread/);
 assert.match(g,/BAHAMAS_ISLAND_OUTLINES\[d\.name\]/);assert.match(g,/insetH=place\.id==='bahamas'\?252/);assert.match(g,/place\.id==='bahamas'\?27:19/);
 for(const d of SMALL_ISLAND_LAND.filter(x=>x.placeId==='bahamas'))assert.ok(BAHAMAS_ISLAND_OUTLINES[d.name]?.length>=8,d.name);
 assert.equal(read('src/components/TopHud.tsx').split('V7.35 Custom Flags Everywhere').length-1,1);
});
test('Great Lakes labels Superior north Huron south no inversion',()=>{
 const lakes=Object.fromEntries(LAKE_POLYGONS.map(l=>[l.name,l]));
 assert.ok(lakes['Lake Superior'].labelLat!>lakes['Lake Huron'].labelLat!+2);
 assert.ok(lakes['Lake Huron'].labelLat!>lakes['Lake Ontario'].labelLat!);
 const g=read('src/components/GlobeCanvas.tsx');assert.match(g,/no shift inversion/);assert.match(g,/allowShift:!\['Lake Superior'/);
 const out=resolveScreenLabels([
  {id:'lake:Lake Superior',kind:'city',text:'Lake Superior',x:400,y:180,anchorX:400,anchorY:194,boxWidth:122,boxHeight:22,priority:2217,allowShift:false,cityImportance:100},
  {id:'lake:Lake Huron',kind:'city',text:'Lake Huron',x:430,y:260,anchorX:430,anchorY:274,boxWidth:122,boxHeight:22,priority:2104,allowShift:false,cityImportance:100},
 ],getZoomLabelBudget(4.2,1000,700),[],1000,700,new Set(),4);
 assert.equal(out.length,2);assert.ok(out.find(l=>l.text.includes('Superior'))!.y<out.find(l=>l.text.includes('Huron'))!.y);
});

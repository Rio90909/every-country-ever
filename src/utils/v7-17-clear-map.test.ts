import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs';
import {auditGeoIndex,GEO_INDEX} from '../data/geoIndex';
test('10m geometry coverage 206/209, only disputed marker-only',()=>{
 const a=auditGeoIndex(); assert.equal(a.totalMappedGeometries,206); assert.equal(a.markerOnlyCount,3);
 assert.deepEqual(GEO_INDEX.filter(x=>x.representation==='marker-only').map(x=>x.placeId).sort(),['abkhazia','south_ossetia','transnistria']);
 for(const id of ['vatican_city','singapore','maldives','seychelles','tuvalu','gibraltar','bahrain','barbados','french_guiana','hong_kong']) assert.notEqual(GEO_INDEX.find(x=>x.placeId===id)?.representation,'marker-only',id);
});
test('clear map heavy: 10m everywhere, blue water, 4096 texture, ring only, video motion',()=>{
 for(const f of ['src/components/GlobeCanvas.tsx','src/data/geoIndex.ts','src/utils/earthTextures.ts']) assert.match(readFileSync(f,'utf8'),/countries-10m\.json/);
 const tex=readFileSync('src/utils/earthTextures.ts','utf8');
 assert.match(tex,/V7\.17 water is blue/); assert.match(tex,/4096/); assert.doesNotMatch(tex,/#04101f|#09152b/);
 const globe=readFileSync('src/components/GlobeCanvas.tsx','utf8');
 assert.match(globe,/isSelected \? 0 :/); assert.match(globe,/selection never cancels Rotate Earth/);
 const hud=readFileSync('src/components/TopHud.tsx','utf8'); assert.match(hud,/V7\.42 Update\+Rotate/);
});
test('Vatican territory and Antarctica solid ice geometry',()=>{
 const v=GEO_INDEX.find(x=>x.placeId==='vatican_city')!; assert.equal(v.representation,'polygon');
 assert.ok(Math.abs(v.labelAnchor.lat-41.9022)<0.01 && Math.abs(v.labelAnchor.lng-12.4539)<0.01);
 const globe=readFileSync('src/components/GlobeCanvas.tsx','utf8');
 assert.match(globe,/V7.17 Vatican real outline exaggerated/); assert.match(globe,/vaticanBorderMesh\.visible/);
 const a=GEO_INDEX.find(x=>x.placeId==='antarctica')!; assert.notEqual(a.representation,'marker-only');
 const tex=readFileSync('src/utils/earthTextures.ts','utf8'); assert.match(tex,/Antarctic ice sheet/); assert.match(tex,/South Pole is filled ice/);
});

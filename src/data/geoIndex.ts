import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-10m.json';
import { Place } from '../types/earthquest';
import { GeoIndexAuditReport, GeoIndexEntry, GeoRepresentationType } from '../types/layers';
import { ALL_PLACES } from '../utils/placeRegistry';
import { POPULATION_MAP } from './population';

// Explicit reviewed overrides where world-atlas feature names differ from EarthQuest place IDs.
const ATLAS_NAME_TO_PLACE_ID: Record<string, string> = {
  'W. Sahara': 'western_sahara',
  'United States of America': 'usa',
  'Dem. Rep. Congo': 'congo_dr',
  'Dominican Rep.': 'dominican_republic',
  'Central African Rep.': 'central_african_republic',
  Congo: 'congo_republic',
  'Eq. Guinea': 'equatorial_guinea',
  'Solomon Is.': 'solomon_islands',
  'N. Cyprus': 'northern_cyprus',
  'Bosnia and Herz.': 'bosnia_and_herzegovina',
  Macedonia: 'north_macedonia',
  'S. Sudan': 'south_sudan',
  'Vatican': 'vatican_city',
  'Antigua and Barb.': 'antigua_and_barbuda',
  'St. Kitts and Nevis': 'saint_kitts_and_nevis',
  'Saint Lucia': 'saint_lucia',
  'St. Vin. and Gren.': 'saint_vincent_and_the_grenadines',
  'São Tomé and Principe': 'sao_tome_and_principe',
  'Marshall Is.': 'marshall_islands',
  'eSwatini': 'eswatini',
  'Czech Rep.': 'czechia',
  'Korea': 'south_korea',
  'Dem. Rep. Korea': 'north_korea',
  'United Arab Emirates': 'uae',
  'Fr. Guiana': 'french_guiana',
};

// Small islands / territories where an offset leader label improves readability.
const SMALL_ISLAND_OFFSETS: Record<string, { dx: number; dy: number }> = {
  malta: { dx: 14, dy: -10 },
  singapore: { dx: 34, dy: 18 },
  bahrain: { dx: 24, dy: -18 },
  kuwait: { dx: 20, dy: -16 },
  timor_leste: { dx: 0, dy: -22 },
  liechtenstein: { dx: 46, dy: -20 },
  vatican_city: { dx: 54, dy: -34 }, // V7.19 leader pill NE over Rome land, pin exact
  qatar: { dx: 16, dy: 6 },
  maldives: { dx: 16, dy: 8 },
  mauritius: { dx: 16, dy: 8 },
  seychelles: { dx: 16, dy: -8 },
  comoros: { dx: 16, dy: 8 },
  sao_tome_and_principe: { dx: -40, dy: 8 },
  cabo_verde: { dx: -40, dy: -8 },
  barbados: { dx: 16, dy: -8 },
  grenada: { dx: 16, dy: 10 },
  saint_lucia: { dx: 16, dy: -6 },
  saint_vincent_and_the_grenadines: { dx: 16, dy: 6 },
  dominica: { dx: 16, dy: -10 },
  antigua_and_barbuda: { dx: 16, dy: -12 },
  saint_kitts_and_nevis: { dx: 16, dy: -14 },
  bahamas: { dx: 18, dy: -12 },
  fiji: { dx: 16, dy: 8 },
  tonga: { dx: 16, dy: 8 },
  samoa: { dx: 16, dy: -8 },
  vanuatu: { dx: 16, dy: 8 },
  kiribati: { dx: 16, dy: -8 },
  nauru: { dx: 16, dy: -8 },
  tuvalu: { dx: 16, dy: 8 },
  palau: { dx: 16, dy: -8 },
  micronesia: { dx: 16, dy: -10 },
  marshall_islands: { dx: 16, dy: -10 },
  cyprus: { dx: 14, dy: -10 },
  hong_kong: { dx: 16, dy: 10 },
  taiwan: { dx: 16, dy: 6 },
};

const topology = worldAtlas as unknown as Topology<{
  countries: GeometryCollection<{ name?: string }>;
}>;
const ATLAS_FEATURES = feature(topology, topology.objects.countries).features;

const PLACE_BY_LOWER_NAME = new Map<string, Place>(
  ALL_PLACES.map((p) => [p.name.toLowerCase(), p]),
);

// Bundled Natural Earth polygons per place, used for the shape game and for
// true-size area comparison. Coordinates are [longitude, latitude] degrees.
const GEOMETRY_BY_PLACE_ID = new Map<string, number[][][][]>();

const MATCHED_ATLAS_BY_PLACE_ID = new Map<
  string,
  { atlasIds: string[]; atlasNames: string[]; representation: GeoRepresentationType }
>();

for (const feat of ATLAS_FEATURES) {
  if (!feat.geometry) continue;
  const rawName = typeof feat.properties?.name === 'string' ? feat.properties.name : '';
  const overrideId = ATLAS_NAME_TO_PLACE_ID[rawName];
  const matchedPlace = overrideId
    ? ALL_PLACES.find((p) => p.id === overrideId)
    : PLACE_BY_LOWER_NAME.get(rawName.toLowerCase());
  if (!matchedPlace) continue;

  const polygons =
    feat.geometry.type === 'Polygon'
      ? [feat.geometry.coordinates as number[][][]]
      : feat.geometry.type === 'MultiPolygon'
        ? (feat.geometry.coordinates as number[][][][])
        : [];
  if (polygons.length) {
    // V7.17: 10m France includes French Guiana; split its South America
    // polygon to french_guiana so coverage is real, France stays mainland.
    const guiana = matchedPlace.id === 'france' ? polygons.filter((poly) => {
      const ring = poly[0] ?? []; if (!ring.length) return false;
      const lng = ring.reduce((a,c)=>a+c[0],0)/ring.length;
      const lat = ring.reduce((a,c)=>a+c[1],0)/ring.length;
      return lng > -62 && lng < -50 && lat > 0 && lat < 8;
    }) : [];
    const own = guiana.length ? polygons.filter((poly)=>!guiana.includes(poly)) : polygons;
    const existingPolygons = GEOMETRY_BY_PLACE_ID.get(matchedPlace.id) ?? [];
    existingPolygons.push(...own);
    GEOMETRY_BY_PLACE_ID.set(matchedPlace.id, existingPolygons);
    if (guiana.length) {
      GEOMETRY_BY_PLACE_ID.set('french_guiana', [...(GEOMETRY_BY_PLACE_ID.get('french_guiana') ?? []), ...guiana]);
      MATCHED_ATLAS_BY_PLACE_ID.set('french_guiana', { atlasIds: [], atlasNames: ['French Guiana (10m France split)'], representation: 'reviewed-name-exception' });
    }
  }

  const hasNumericId = feat.id != null && String(feat.id).trim().length > 0;
  const representation: GeoRepresentationType = !hasNumericId
    ? 'reviewed-name-exception'
    : feat.geometry.type === 'MultiPolygon'
      ? 'multipolygon'
      : 'polygon';

  const existing = MATCHED_ATLAS_BY_PLACE_ID.get(matchedPlace.id);
  const atlasIdList = hasNumericId ? [String(feat.id)] : [];
  const atlasNameList = rawName ? [rawName] : [];

  if (existing) {
    for (const id of atlasIdList) {
      if (!existing.atlasIds.includes(id)) existing.atlasIds.push(id);
    }
    for (const nm of atlasNameList) {
      if (!existing.atlasNames.includes(nm)) existing.atlasNames.push(nm);
    }
  } else {
    MATCHED_ATLAS_BY_PLACE_ID.set(matchedPlace.id, {
      atlasIds: atlasIdList,
      atlasNames: atlasNameList,
      representation,
    });
  }
}

// V7.17 Vatican: 10m atlas polygon is a degenerate quantized line, so use
// a simplified real territory outline inside Rome for anchor/shape/outline.
GEOMETRY_BY_PLACE_ID.set('vatican_city', [[[[12.4415,41.9055],[12.4460,41.9075],[12.4515,41.9085],[12.4565,41.9065],[12.4590,41.9035],[12.4575,41.9005],[12.4540,41.8985],[12.4490,41.8975],[12.4445,41.8990],[12.4410,41.9020],[12.4415,41.9055]]]]); // V7.24 Vatican irregular outline inset
// V7.15 Map Truth: label anchors must sit inside the country's own land,
// not on its capital (place.lat/lng are capital-ish for many places, which
// put e.g. the Egypt label near Cairo and Canada's near Ottawa).
// For mapped places we take the largest polygon and search a coarse grid
// inside it for the point farthest from the border (polylabel-style), so
// the name sits on the widest part of the land. Marker-only places keep
// their coordinates; Antarctica keeps its pole-centred anchor.
function wrapLngDelta(delta: number): number {
  return ((delta + 540) % 360) - 180;
}
function ringPlanarArea(ring: number[][], refLng: number, xScale: number): number {
  let twice = 0;
  for (let i = 0; i < ring.length; i++) {
    const [lng1, lat1] = ring[i];
    const [lng2, lat2] = ring[(i + 1) % ring.length];
    twice += (refLng + wrapLngDelta(lng1 - refLng)) * xScale * lat2
      - (refLng + wrapLngDelta(lng2 - refLng)) * xScale * lat1;
  }
  return Math.abs(twice) / 2;
}
function pointInRing(ring: number[][], lat: number, lng: number, refLng: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = refLng + wrapLngDelta(ring[i][0] - refLng);
    const yi = ring[i][1];
    const xj = refLng + wrapLngDelta(ring[j][0] - refLng);
    const yj = ring[j][1];
    if (yi > lat !== yj > lat) {
      const xAtLat = ((xj - xi) * (lat - yi)) / (yj - yi || 1e-9) + xi;
      if (lng < xAtLat) inside = !inside;
    }
  }
  return inside;
}
function distToRing(ring: number[][], lat: number, lng: number, refLng: number, xScale: number): number {
  const px = lng * xScale;
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const ax = (refLng + wrapLngDelta(ring[i][0] - refLng)) * xScale;
    const ay = ring[i][1];
    const next = ring[(i + 1) % ring.length];
    const bx = (refLng + wrapLngDelta(next[0] - refLng)) * xScale;
    const by = next[1];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (lat - ay) * dy) / len2)) : 0;
    const ex = ax + t * dx - px;
    const ey = ay + t * dy - lat;
    const d = ex * ex + ey * ey;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
export function computeLabelAnchor(place: Place): { lat: number; lng: number } {
  if (place.id==='vatican_city') return {lat:41.9022,lng:12.4539}; // V7.19 exact pin
  const fallback = { lat: place.lat, lng: place.lng };
  if (place.id === 'antarctica') return fallback;
  const polygons = GEOMETRY_BY_PLACE_ID.get(place.id);
  if (!polygons?.length) return fallback;
  // Largest polygon by planar area (longitude shrunk by cos latitude).
  let largest: number[][][] | null = null;
  let largestArea = -1;
  for (const rings of polygons) {
    const outer = rings[0];
    if (!outer || outer.length < 3) continue;
    const meanLat = outer.reduce((sum, pt) => sum + pt[1], 0) / outer.length;
    const xScale = Math.max(0.15, Math.cos((meanLat * Math.PI) / 180));
    const area = ringPlanarArea(outer, place.lng, xScale);
    if (area > largestArea) { largestArea = area; largest = rings; }
  }
  if (!largest) return fallback;
  const fullOuter = largest[0];
  // V7.17 performance: anchor search on sampled ring (max ~500 pts);
  // full 10m geometry still used for map, area and shape.
  const stride = Math.max(1, Math.floor(fullOuter.length / 500));
  const outer = stride === 1 ? fullOuter : fullOuter.filter((_,i)=>i%stride===0);
  const refLng = place.lng;
  let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
  for (const [lng, lat] of outer) {
    const x = refLng + wrapLngDelta(lng - refLng);
    minLng = Math.min(minLng, x); maxLng = Math.max(maxLng, x);
    minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
  }
  const centreLat = (minLat + maxLat) / 2;
  const xScale = Math.max(0.15, Math.cos((centreLat * Math.PI) / 180));
  const inside = (lat: number, lng: number) =>
    pointInRing(outer, lat, lng, refLng)
    && !largest!.slice(1).some((hole) => pointInRing(hole, lat, lng, refLng));
  // Candidates: bbox centre + coarse grid; keep the interior point with
  // the most clearance from every border, lightly preferring the centre
  // so long thin countries label near their middle, not at one end.
  let best: { lat: number; lng: number; score: number } | null = null;
  const consider = (lat: number, lng: number) => {
    if (!inside(lat, lng)) return;
    const clearance = Math.min(
      distToRing(outer, lat, lng, refLng, xScale),
      ...largest!.slice(1).map((hole) => distToRing(hole, lat, lng, refLng, xScale)),
    );
    const centrePenalty = Math.hypot((lng - (minLng + maxLng) / 2) * xScale, lat - centreLat) * 0.18;
    const score = clearance - centrePenalty;
    if (!best || score > best.score) best = { lat, lng, score };
  };
  consider(centreLat, (minLng + maxLng) / 2);
  // Tiny territories (Vatican): vertex centroid + inset vertices guarantee
  // an interior anchor even when bbox centre falls outside the shape.
  const vLat = outer.reduce((a,c)=>a+c[1],0)/outer.length;
  const vLng = outer.reduce((a,c)=>a+refLng+wrapLngDelta(c[0]-refLng),0)/outer.length;
  consider(vLat, vLng);
  for (const [lng,lat] of outer) consider(lat+(vLat-lat)*0.25, refLng+wrapLngDelta(lng-refLng)+(vLng-(refLng+wrapLngDelta(lng-refLng)))*0.25);
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      consider(minLat + ((maxLat - minLat) * i) / steps, minLng + ((maxLng - minLng) * j) / steps);
    }
  }
  // Verify against full ring; sampled anchor can miss tiny islands.
  const fullInside = (lat:number,lng:number)=>pointInRing(fullOuter,lat,lng,refLng) && !largest!.slice(1).some((hole)=>pointInRing(hole,lat,lng,refLng));
  if (!best || !fullInside((best as {lat:number}).lat,(best as {lng:number}).lng)) {
    const fLat = fullOuter.reduce((a,c)=>a+c[1],0)/fullOuter.length;
    const fLng = fullOuter.reduce((a,c)=>a+refLng+wrapLngDelta(c[0]-refLng),0)/fullOuter.length;
    const cands:[number,number][]=[[fLat,fLng]];
    for (const [lng,lat] of fullOuter) { const x=refLng+wrapLngDelta(lng-refLng); cands.push([lat+(fLat-lat)*0.35,x+(fLng-x)*0.35]); }
    let ok=cands.find(([lat,lng])=>fullInside(lat,lng));
    if (!ok) {
      outerLoop: for (const rings of polygons) {
        const ring=rings[0]; if(!ring?.length) continue;
        const cLat=ring.reduce((a,c)=>a+c[1],0)/ring.length;
        const cLng=ring.reduce((a,c)=>a+refLng+wrapLngDelta(c[0]-refLng),0)/ring.length;
        const insideRing=(lat:number,lng:number)=>pointInRing(ring,lat,lng,refLng)&&!rings.slice(1).some(h=>pointInRing(h,lat,lng,refLng));
        const tries:[number,number][]=[[cLat,cLng]];
        for(const [lng,lat] of ring){const x=refLng+wrapLngDelta(lng-refLng); tries.push([lat+(cLat-lat)*0.35,x+(cLng-x)*0.35]);}
        const found=tries.find(([lat,lng])=>insideRing(lat,lng));
        if(found){ok=found; break outerLoop;}
      }
    }
    if (ok) best={lat:ok[0],lng:ok[1],score:0};
  }
  if (!best) return fallback;
  const chosen: { lat: number; lng: number } = best;
  return { lat: chosen.lat, lng: ((chosen.lng + 540) % 360) - 180 };
}
/** True when the place's label anchor lies inside its own mapped land. */
export function isLabelAnchorInsideLand(placeId: string): boolean {
  const place = ALL_PLACES.find((p) => p.id === placeId);
  if (!place) return false;
  if (placeId === 'antarctica') return true;
  const polygons = GEOMETRY_BY_PLACE_ID.get(placeId);
  if (!polygons?.length) return false;
  const anchor = computeLabelAnchor(place);
  return polygons.some((rings) =>
    pointInRing(rings[0], anchor.lat, anchor.lng, place.lng)
    && !rings.slice(1).some((hole) => pointInRing(hole, anchor.lat, anchor.lng, place.lng)));
}

function toEntry(place: Place): GeoIndexEntry {
  const matched = MATCHED_ATLAS_BY_PLACE_ID.get(place.id);
  const pop = POPULATION_MAP.get(place.id);
  const anchor = computeLabelAnchor(place);

  return {
    placeId: place.id,
    atlasIds: matched ? matched.atlasIds : [],
    atlasNames: matched ? matched.atlasNames : [place.name],
    iso2: null,
    iso3: pop?.iso3 ?? null,
    representation: matched ? matched.representation : 'marker-only',
    labelAnchor: anchor,
    overview: anchor,
    smallIslandOffset: SMALL_ISLAND_OFFSETS[place.id],
  };
}

export const GEO_INDEX: GeoIndexEntry[] = ALL_PLACES.map(toEntry);

export const GEO_INDEX_MAP: Map<string, GeoIndexEntry> = new Map(
  GEO_INDEX.map((entry) => [entry.placeId, entry]),
);

export function auditGeoIndex(places: Place[] = ALL_PLACES): GeoIndexAuditReport {
  const ids = new Set<string>();
  const atlasOwners = new Map<string, string>();
  const duplicateAtlasAssignments: string[] = [];

  let mappedPolygonCount = 0;
  let mappedMultiPolygonCount = 0;
  let reviewedNameExceptionCount = 0;
  let markerOnlyCount = 0;
  let ambiguousCount = 0;
  let missingGeometryCount = 0;

  for (const place of places) {
    ids.add(place.id);
    const entry = GEO_INDEX_MAP.get(place.id);
    if (!entry) {
      missingGeometryCount += 1;
      continue;
    }

    switch (entry.representation) {
      case 'polygon':
        mappedPolygonCount += 1;
        break;
      case 'multipolygon':
        mappedMultiPolygonCount += 1;
        break;
      case 'reviewed-name-exception':
        reviewedNameExceptionCount += 1;
        break;
      case 'marker-only':
        markerOnlyCount += 1;
        break;
      case 'ambiguous-geometry':
        ambiguousCount += 1;
        break;
      case 'missing-geometry':
        missingGeometryCount += 1;
        break;
    }

    for (const atlasId of entry.atlasIds) {
      const owner = atlasOwners.get(atlasId);
      if (owner && owner !== place.id && !duplicateAtlasAssignments.includes(atlasId)) {
        duplicateAtlasAssignments.push(atlasId);
      }
      atlasOwners.set(atlasId, place.id);
    }
  }

  const assignedSet = new Set<string>(atlasOwners.keys());
  const unassignedAtlasGeometries = ATLAS_FEATURES.filter((f) => f.id != null)
    .map((f) => String(f.id))
    .filter((id) => !assignedSet.has(id))
    .sort();

  const totalMappedGeometries =
    mappedPolygonCount + mappedMultiPolygonCount + reviewedNameExceptionCount;

  return {
    totalPlaceCount: places.length,
    uniquePlaceIds: ids.size,
    mappedPolygonCount,
    mappedMultiPolygonCount,
    reviewedNameExceptionCount,
    totalMappedGeometries,
    markerOnlyCount,
    ambiguousCount,
    missingGeometryCount,
    duplicateAtlasAssignments,
    unassignedAtlasGeometries,
  };
}


function ringContains(ring: number[][], lat: number, lng: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const crosses = yi > lat !== yj > lat;
    if (crosses) {
      const xAtLat = ((xj - xi) * (lat - yi)) / (yj - yi || 1e-9) + xi;
      if (lng < xAtLat) inside = !inside;
    }
  }
  return inside;
}

function polygonContains(rings: number[][][], lat: number, lng: number): boolean {
  if (!rings.length || !ringContains(rings[0], lat, lng)) return false;
  return !rings.slice(1).some((hole) => ringContains(hole, lat, lng));
}

export function findPlaceAtLatLng(lat: number, lng: number): Place | null {
  const normalizedLng = ((lng + 540) % 360) - 180;
  for (const feat of ATLAS_FEATURES) {
    if (!feat.geometry) continue;
    const rawName = typeof feat.properties?.name === 'string' ? feat.properties.name : '';
    const overrideId = ATLAS_NAME_TO_PLACE_ID[rawName];
    const place = overrideId
      ? ALL_PLACES.find((p) => p.id === overrideId)
      : PLACE_BY_LOWER_NAME.get(rawName.toLowerCase());
    if (!place) continue;
    const polygons = feat.geometry.type === 'Polygon'
      ? [feat.geometry.coordinates as number[][][]]
      : feat.geometry.type === 'MultiPolygon'
        ? (feat.geometry.coordinates as number[][][][])
        : [];
    if ([normalizedLng, normalizedLng + 360, normalizedLng - 360].some((lngTry) => polygons.some((rings) => polygonContains(rings, lat, lngTry)))) return place;
  }
  return null;
}

const EARTH_RADIUS_KM = 6371;
const DEG = Math.PI / 180;

function wrapDeltaLng(delta: number): number {
  return ((delta + 540) % 360) - 180;
}

/** Spherical ring area (Chamberlain-Duquette), km2. Holes subtract via caller sign handling. */
function ringAreaKm2(ring: number[][]): number {
  let total = 0;
  for (let i = 0; i < ring.length; i++) {
    const [lng1, lat1] = ring[i];
    const [lng2, lat2] = ring[(i + 1) % ring.length];
    total += wrapDeltaLng(lng2 - lng1) * DEG * (2 + Math.sin(lat1 * DEG) + Math.sin(lat2 * DEG));
  }
  return Math.abs((total * EARTH_RADIUS_KM * EARTH_RADIUS_KM) / 2);
}

const AREA_CACHE = new Map<string, number | null>();

/**
 * True land area in km2 computed from the bundled Natural Earth 110m
 * polygons. This is a close map-geometry area (coastline simplified at
 * 110m), good for honest size comparison; it is not an official statistic.
 * Returns null when the place has no bundled polygon.
 */
export function getPlaceAreaKm2(placeId: string): number | null {
  if (AREA_CACHE.has(placeId)) return AREA_CACHE.get(placeId) ?? null;
  const polygons = GEOMETRY_BY_PLACE_ID.get(placeId);
  let area: number | null = null;
  if (polygons?.length) {
    area = 0;
    for (const rings of polygons) {
      rings.forEach((ring, index) => {
        area = (area ?? 0) + (index === 0 ? ringAreaKm2(ring) : -ringAreaKm2(ring));
      });
    }
    if (!(area > 0)) area = null;
  }
  AREA_CACHE.set(placeId, area);
  return area;
}

/** Places with a readable silhouette for the shape game. Antarctica is excluded: its polygon wraps the pole. */
export function isShapeQuizEligible(placeId: string): boolean {
  if (placeId === 'antarctica') return false;
  const area = getPlaceAreaKm2(placeId);
  return area !== null && area >= 8000;
}

/** Places usable in the true-size bigger game. */
export function isBiggerQuizEligible(placeId: string): boolean {
  if (placeId === 'antarctica') return false;
  const area = getPlaceAreaKm2(placeId);
  return area !== null && area >= 1000;
}

const SHAPE_PATH_CACHE = new Map<string, string | null>();

/**
 * SVG path (viewBox 0 0 200 140) of the place silhouette, longitude
 * unwrapped around the place centre so Russia/Fiji do not split, and
 * x scaled by cos(latitude) so the shape keeps true proportions.
 */
export function getPlaceShapePath(placeId: string): string | null {
  if (SHAPE_PATH_CACHE.has(placeId)) return SHAPE_PATH_CACHE.get(placeId) ?? null;
  const polygons = GEOMETRY_BY_PLACE_ID.get(placeId);
  const place = ALL_PLACES.find((p) => p.id === placeId);
  let path: string | null = null;
  if (polygons?.length && place) {
    const centerLng = place.lng;
    const xScale = Math.max(0.2, Math.cos(place.lat * DEG));
    const projected: { x: number; y: number }[][] = [];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const rings of polygons) {
      for (const ring of rings) {
        const points = ring.map(([lng, lat]) => {
          const x = wrapDeltaLng(lng - centerLng) * xScale;
          const y = -lat;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          return { x, y };
        });
        if (points.length >= 3) projected.push(points);
      }
    }
    const spanX = Math.max(maxX - minX, 0.001);
    const spanY = Math.max(maxY - minY, 0.001);
    const scale = Math.min(188 / spanX, 128 / spanY);
    const offsetX = (200 - spanX * scale) / 2;
    const offsetY = (140 - spanY * scale) / 2;
    path = projected
      .map((points) =>
        points
          .map((pt, i) => `${i === 0 ? 'M' : 'L'}${(offsetX + (pt.x - minX) * scale).toFixed(1)},${(offsetY + (pt.y - minY) * scale).toFixed(1)}`)
          .join('') + 'Z',
      )
      .join('');
    if (!path) path = null;
  }
  SHAPE_PATH_CACHE.set(placeId, path);
  return path;
}


export interface TrueSizeOutline {
  /** Rings in true-degree units (1 unit = 1 degree of latitude, ~111 km),
   *  centred on 0,0. Longitude is scaled by cos(centre latitude) so two
   *  outlines drawn with the same scale keep their real relative size. */
  rings: { x: number; y: number }[][];
  width: number;
  height: number;
  /** Full geometry area (all pieces, including far overseas pieces). */
  areaKm2: number;
  /** Far overseas pieces left out of the drawing so scale stays readable. */
  droppedPieces: number;
}

const TRUE_SIZE_CACHE = new Map<string, TrueSizeOutline | null>();

function polygonCentroid(rings: number[][][]): { lng: number; lat: number } {
  const ring = rings[0] ?? [];
  if (!ring.length) return { lng: 0, lat: 0 };
  const refLng = ring[0][0];
  let sumLng = 0;
  let sumLat = 0;
  for (const [lng, lat] of ring) {
    sumLng += refLng + wrapDeltaLng(lng - refLng);
    sumLat += lat;
  }
  return { lng: sumLng / ring.length, lat: sumLat / ring.length };
}

/**
 * Outline for the True Size drag-compare. Far overseas pieces (French
 * Guiana for France, Alaska/Hawaii for the USA) are left out of the
 * drawing — otherwise one distant piece shrinks the main land to a dot —
 * but the reported area still counts the full geometry, and the UI says
 * so. Antarctica is excluded: its polygon wraps the pole.
 */
export function getTrueSizeOutline(placeId: string): TrueSizeOutline | null {
  if (TRUE_SIZE_CACHE.has(placeId)) return TRUE_SIZE_CACHE.get(placeId) ?? null;
  let outline: TrueSizeOutline | null = null;
  const polygons = GEOMETRY_BY_PLACE_ID.get(placeId);
  const areaKm2 = getPlaceAreaKm2(placeId);
  if (placeId !== 'antarctica' && polygons?.length && areaKm2 !== null && areaKm2 >= 1000) {
    const withMeta = polygons.map((rings) => ({
      rings,
      centroid: polygonCentroid(rings),
      area: rings.reduce(
        (sum, ring, index) => sum + (index === 0 ? ringAreaKm2(ring) : -ringAreaKm2(ring)),
        0,
      ),
    }));
    const largest = withMeta.reduce((best, item) => (item.area > best.area ? item : best));
    const kept = withMeta.filter(
      (item) =>
        item === largest ||
        (Math.abs(wrapDeltaLng(item.centroid.lng - largest.centroid.lng)) <= 40 &&
          Math.abs(item.centroid.lat - largest.centroid.lat) <= 32),
    );
    const droppedPieces = withMeta.length - kept.length;
    // Centre latitude of the kept land decides the longitude shrink, so
    // the drawing keeps real proportions at that latitude.
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const item of kept) {
      for (const ring of item.rings) {
        for (const [, lat] of ring) {
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
        }
      }
    }
    const centreLat = (minLat + maxLat) / 2;
    const xScale = Math.max(0.15, Math.cos(centreLat * DEG));
    const refLng = largest.centroid.lng;
    const projected: { x: number; y: number }[][] = [];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const item of kept) {
      for (const ring of item.rings) {
        const points = ring.map(([lng, lat]) => {
          const x = wrapDeltaLng(lng - refLng) * xScale;
          const y = -(lat - centreLat);
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          return { x, y };
        });
        if (points.length >= 3) projected.push(points);
      }
    }
    if (projected.length && maxX > minX && maxY > minY) {
      const centreX = (minX + maxX) / 2;
      const centreY = (minY + maxY) / 2;
      outline = {
        rings: projected.map((points) =>
          points.map((pt) => ({ x: pt.x - centreX, y: pt.y - centreY })),
        ),
        width: maxX - minX,
        height: maxY - minY,
        areaKm2,
        droppedPieces,
      };
    }
  }
  TRUE_SIZE_CACHE.set(placeId, outline);
  return outline;
}

/** How many times bigger the larger of two places is, or null if unknown. */
export function trueSizeRatio(aId: string, bId: string): number | null {
  const a = getPlaceAreaKm2(aId);
  const b = getPlaceAreaKm2(bId);
  if (a === null || b === null || a <= 0 || b <= 0) return null;
  return Math.max(a, b) / Math.min(a, b);
}

const NEIGHBOUR_CACHE = new Map<string, Place[]>();
/**
 * Reviewed land-border pairs the simplified 110m geometry misses because the
 * place is too small to share boundary points (European microstates) or is a
 * hidden/territory place without its own polygon. Verified 2026-12-19:
 * Vatican City and San Marino are enclosed by Italy; Monaco borders France;
 * Andorra sits between France and Spain; Liechtenstein between Switzerland
 * and Austria. Pairs are applied both ways so lists stay symmetric.
 */
const CURATED_LAND_NEIGHBOUR_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['vatican_city', 'italy'],
  ['san_marino', 'italy'],
  ['monaco', 'france'],
  ['andorra', 'france'],
  ['andorra', 'spain'],
  ['liechtenstein', 'switzerland'],
  ['liechtenstein', 'austria'],
  ['gibraltar', 'spain'],
  ['hong_kong', 'china'],
  ['french_guiana', 'brazil'],
  ['french_guiana', 'suriname'],
  ['abkhazia', 'georgia'],
  ['abkhazia', 'russia'],
  ['south_ossetia', 'georgia'],
  ['south_ossetia', 'russia'],
  ['transnistria', 'moldova'],
  ['transnistria', 'ukraine'],
  // Spain's Ceuta and Melilla enclaves share a real land border with Morocco.
  ['spain', 'morocco'],
];
function curatedNeighbourIds(placeId: string): string[] {
  const ids: string[] = [];
  for (const [a, b] of CURATED_LAND_NEIGHBOUR_PAIRS) {
    if (a === placeId) ids.push(b);
    else if (b === placeId) ids.push(a);
  }
  return ids;
}
/** Land neighbours from shared Natural Earth boundary points, plus reviewed pairs.
 * V7.17: point->places index built once (10m geometry is heavy). */
let POINT_PLACES: Map<string,string[]> | null = null;
function pointPlacesIndex() {
  if (POINT_PLACES) return POINT_PLACES;
  POINT_PLACES = new Map();
  for (const place of ALL_PLACES) {
    const polygons = GEOMETRY_BY_PLACE_ID.get(place.id); if (!polygons) continue;
    const seen = new Set<string>();
    for (const rings of polygons) for (const ring of rings) for (const [lng,lat] of ring) {
      const key = `${lng.toFixed(4)},${lat.toFixed(4)}`;
      if (seen.has(key)) continue; seen.add(key);
      const arr = POINT_PLACES.get(key); if (arr) arr.push(place.id); else POINT_PLACES.set(key,[place.id]);
    }
  }
  return POINT_PLACES;
}
export function getNeighbourPlaces(placeId: string): Place[] {
  if (NEIGHBOUR_CACHE.has(placeId)) return NEIGHBOUR_CACHE.get(placeId) ?? [];
  const own = GEOMETRY_BY_PLACE_ID.get(placeId);
  const counts = new Map<string,number>();
  if (own?.length) {
    const index = pointPlacesIndex(); const seen = new Set<string>();
    for (const rings of own) for (const ring of rings) for (const [lng,lat] of ring) {
      const key = `${lng.toFixed(4)},${lat.toFixed(4)}`;
      if (seen.has(key)) continue; seen.add(key);
      for (const id of index.get(key) ?? []) if (id !== placeId) counts.set(id,(counts.get(id)??0)+1);
    }
  }
  // V7.27: simplified polygons can touch across narrow sea straits; these
  // pairs have no land border (India-Sri Lanka is separated by the Palk Strait).
  const FALSE_LAND_NEIGHBOUR_PAIRS = new Set(['india|sri_lanka']);
  const neighbours = ALL_PLACES.filter((place)=> (counts.get(place.id)??0) >= 2 && !FALSE_LAND_NEIGHBOUR_PAIRS.has([placeId, place.id].sort().join('|')));
  for (const id of curatedNeighbourIds(placeId)) {
    const place = ALL_PLACES.find((candidate) => candidate.id === id);
    if (place && !neighbours.some((n) => n.id === id)) neighbours.push(place);
  }
  NEIGHBOUR_CACHE.set(placeId, neighbours);
  return neighbours;
}
export function isNeighboursQuizEligible(placeId: string): boolean {
  return placeId !== 'antarctica' && getNeighbourPlaces(placeId).length > 0;
}


/** Shortest land-border route length between two places, or null if no land route. */
// Border Trails must not jump continents through an overseas territory:
// France's geometry includes French Guiana, which is its own EarthQuest
// place, so France-Brazil / France-Suriname are not trail steps.
const OVERSEAS_TRAIL_JUMPS = new Set(['brazil|france', 'france|suriname']);
function isOverseasTrailJump(a: string, b: string): boolean {
  return OVERSEAS_TRAIL_JUMPS.has([a, b].sort().join('|'));
}
export function getBorderDistance(fromId: string, toId: string): number | null {
  if (fromId === toId) return 0;
  const seen = new Set([fromId]);
  let frontier = [fromId];
  for (let distance = 1; distance <= 12; distance++) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const neighbour of getNeighbourPlaces(id)) {
        if (isOverseasTrailJump(id, neighbour.id)) continue;
        if (neighbour.id === toId) return distance;
        if (!seen.has(neighbour.id)) { seen.add(neighbour.id); next.push(neighbour.id); }
      }
    }
    if (!next.length) return null;
    frontier = next;
  }
  return null;
}

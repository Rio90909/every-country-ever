import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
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
};

// Small islands / territories where an offset leader label improves readability.
const SMALL_ISLAND_OFFSETS: Record<string, { dx: number; dy: number }> = {
  malta: { dx: 14, dy: -10 },
  singapore: { dx: 16, dy: 10 },
  bahrain: { dx: 16, dy: -8 },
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
    const existingPolygons = GEOMETRY_BY_PLACE_ID.get(matchedPlace.id) ?? [];
    existingPolygons.push(...polygons);
    GEOMETRY_BY_PLACE_ID.set(matchedPlace.id, existingPolygons);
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

function toEntry(place: Place): GeoIndexEntry {
  const matched = MATCHED_ATLAS_BY_PLACE_ID.get(place.id);
  const pop = POPULATION_MAP.get(place.id);

  return {
    placeId: place.id,
    atlasIds: matched ? matched.atlasIds : [],
    atlasNames: matched ? matched.atlasNames : [place.name],
    iso2: null,
    iso3: pop?.iso3 ?? null,
    representation: matched ? matched.representation : 'marker-only',
    labelAnchor: { lat: place.lat, lng: place.lng },
    overview: { lat: place.lat, lng: place.lng },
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


const NEIGHBOUR_CACHE = new Map<string, Place[]>();
/** Land neighbours from shared Natural Earth boundary points in bundled geometry. */
export function getNeighbourPlaces(placeId: string): Place[] {
  if (NEIGHBOUR_CACHE.has(placeId)) return NEIGHBOUR_CACHE.get(placeId) ?? [];
  const own = GEOMETRY_BY_PLACE_ID.get(placeId);
  if (!own?.length) { NEIGHBOUR_CACHE.set(placeId, []); return []; }
  const ownPoints = new Set<string>();
  for (const rings of own) for (const ring of rings) for (const [lng, lat] of ring) ownPoints.add(`${lng.toFixed(4)},${lat.toFixed(4)}`);
  const neighbours: Place[] = [];
  for (const place of ALL_PLACES) {
    if (place.id === placeId) continue;
    const polygons = GEOMETRY_BY_PLACE_ID.get(place.id);
    if (!polygons?.length) continue;
    let shared = 0;
    const seen = new Set<string>();
    for (const rings of polygons) for (const ring of rings) for (const [lng, lat] of ring) {
      const key = `${lng.toFixed(4)},${lat.toFixed(4)}`;
      if (ownPoints.has(key) && !seen.has(key)) { seen.add(key); shared++; if (shared >= 2) break; }
    }
    if (shared >= 2) neighbours.push(place);
  }
  NEIGHBOUR_CACHE.set(placeId, neighbours);
  return neighbours;
}
export function isNeighboursQuizEligible(placeId: string): boolean {
  return placeId !== 'antarctica' && getNeighbourPlaces(placeId).length > 0;
}


/** Shortest land-border route length between two places, or null if no land route. */
export function getBorderDistance(fromId: string, toId: string): number | null {
  if (fromId === toId) return 0;
  const seen = new Set([fromId]);
  let frontier = [fromId];
  for (let distance = 1; distance <= 12; distance++) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const neighbour of getNeighbourPlaces(id)) {
        if (neighbour.id === toId) return distance;
        if (!seen.has(neighbour.id)) { seen.add(neighbour.id); next.push(neighbour.id); }
      }
    }
    if (!next.length) return null;
    frontier = next;
  }
  return null;
}

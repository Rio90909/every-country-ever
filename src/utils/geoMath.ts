import { TimelineMilestone } from '../types/earthquest';

const DEG_TO_RAD = Math.PI / 180;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function computeLatLng(lat: number, lng: number, radius: number): Vec3 {
  const phi = (90 - lat) * DEG_TO_RAD;
  const theta = (lng + 180) * DEG_TO_RAD;
  const sinPhi = Math.sin(phi);
  return {
    x: -radius * sinPhi * Math.cos(theta),
    y: radius * Math.cos(phi),
    z: radius * sinPhi * Math.sin(theta),
  };
}

// V7.40 perf: label/marker hot paths convert the same static lat/lng at the
// same few radii every frame (209 anchors + cities). Cache the trig result
// in nested numeric-key maps (no string keys); callers still get a fresh
// object they may mutate. Bounded: arbitrary coordinates (flights, taps)
// cannot grow it forever — it clears past the cap and refills.
const LATLNG_CACHE_MAX = 8192;
const latLngCache = new Map<number, Map<number, Map<number, Vec3>>>();
let latLngCacheSize = 0;

/** Test/diagnostic hook: current cached conversion count. */
export function latLngCacheStats(): { size: number; max: number } {
  return { size: latLngCacheSize, max: LATLNG_CACHE_MAX };
}

/**
 * Converts latitude/longitude (degrees) to 3D Cartesian coordinates
 * aligned exactly with Three.js SphereGeometry + equirectangular CanvasTexture.
 */
function cachedLatLng(lat: number, lng: number, radius: number): Vec3 {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(radius)) {
    return computeLatLng(lat, lng, radius);
  }
  let byLat = latLngCache.get(radius);
  if (!byLat) { byLat = new Map(); latLngCache.set(radius, byLat); }
  let byLng = byLat.get(lat);
  if (!byLng) { byLng = new Map(); byLat.set(lat, byLng); }
  let hit = byLng.get(lng);
  if (!hit) {
    if (latLngCacheSize >= LATLNG_CACHE_MAX) {
      latLngCache.clear();
      latLngCacheSize = 0;
      byLat = new Map(); latLngCache.set(radius, byLat);
      byLng = new Map(); byLat.set(lat, byLng);
    }
    hit = computeLatLng(lat, lng, radius);
    byLng.set(lng, hit);
    latLngCacheSize += 1;
  }
  return hit;
}

export function latLngToVector3(lat: number, lng: number, radius: number): Vec3 {
  const hit = cachedLatLng(lat, lng, radius);
  return { x: hit.x, y: hit.y, z: hit.z };
}

/**
 * Allocation-free variant for per-frame loops: writes into `out`.
 * Same math and cache as latLngToVector3.
 */
export function latLngToVector3Into(lat: number, lng: number, radius: number, out: Vec3): Vec3 {
  const v = cachedLatLng(lat, lng, radius);
  out.x = v.x; out.y = v.y; out.z = v.z;
  return out;
}

/**
 * Finds the nearest historical milestone for a given timeline year (1026 - 2026).
 */
export function getMilestoneForYear(
  year: number,
  milestones: TimelineMilestone[],
): TimelineMilestone {
  if (milestones.length === 0) {
    throw new Error('Milestones list cannot be empty');
  }

  let closest = milestones[0];
  let bestDiff = Math.abs(year - closest.year);

  for (let i = 1; i < milestones.length; i++) {
    const diff = Math.abs(year - milestones[i].year);
    if (diff < bestDiff) {
      bestDiff = diff;
      closest = milestones[i];
    }
  }

  return closest;
}

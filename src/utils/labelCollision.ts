import { ProjectedLabel, Rect2D } from '../types/layers';
import { rectsIntersect } from './labelProjection';

export type ZoomTier = 'full' | 'regional' | 'close';

export interface LabelBudgetLimits {
  tier: ZoomTier;
  maxCountryNames: number;
  maxFlags: number;
  maxCities: number;
  maxTotalCombined: number;
  minCityImportance: number;
}

export interface ScreenLabelCandidate {
  id: string;
  kind: ProjectedLabel['kind'];
  text: string;
  flag?: string;
  customFlagId?: string;
  x: number;
  y: number;
  anchorX: number;
  anchorY: number;
  boxWidth: number;
  boxHeight: number;
  priority: number;
  selected?: boolean;
  isIslandLeader?: boolean;
  allowShift?: boolean;
  cityImportance?: number;
}

export function getZoomTierFromCameraDistance(
  cameraDistance: number,
  minDistance = 2.65,
  maxDistance = 8.4,
): ZoomTier {
  const clamped = Math.min(maxDistance, Math.max(minDistance, cameraDistance));
  if (clamped >= 4.45) return 'full';
  if (clamped >= 3.35) return 'regional';
  return 'close';
}

export function getZoomLabelBudget(
  cameraDistance: number,
  viewportWidth: number,
  viewportHeight: number,
): LabelBudgetLimits {
  const tier = getZoomTierFromCameraDistance(cameraDistance);
  const compactViewport = viewportWidth < 480 || viewportHeight < 280;

  if (compactViewport) {
    if (tier === 'full') {
      return {
        tier,
        maxCountryNames: 12, // V7.37 phone full-globe calm, big countries first
        maxFlags: 12,
        maxCities: 0, // Selected city handled explicitly with priority
        maxTotalCombined: 14,
        minCityImportance: 95,
      };
    }
    if (tier === 'regional') {
      return {
        tier,
        maxCountryNames: 30, // V7.37 phone regional stable, less clutter
        maxFlags: 30,
        maxCities: 5,
        maxTotalCombined: 34,
        minCityImportance: 88,
      };
    }
    return {
      tier,
      maxCountryNames: 58,
      maxFlags: 58,
      maxCities: 32, // V7.25 Canada max city labels
      maxTotalCombined: 96,
      minCityImportance: 60, // V7.22 max city labels
    };
  }

  // Desktop viewport supports crisp, well-spaced labels without crowding dense regions like Europe
  if (tier === 'full') {
    return {
      tier,
      maxCountryNames: 28,
      maxFlags: 28,
      maxCities: 2,
      maxTotalCombined: 32,
      minCityImportance: 96,
    };
  }
  if (tier === 'regional') {
    return {
      tier,
      maxCountryNames: 48,
      maxFlags: 48,
      maxCities: 6,
      maxTotalCombined: 54,
      minCityImportance: 86,
    };
  }
  return {
    tier,
    maxCountryNames: 84,
    maxFlags: 84,
    maxCities: 40, // V7.25 Canada max city labels
    maxTotalCombined: 128,
    minCityImportance: 60, // V7.22 Toronto/Ottawa/Washington
  };
}

/**
 * Resolves visible label candidates with deterministic priority, padded AABB collision
 * avoidance (6 CSS px padding), reserved HUD zone exclusion, hysteresis bonus,
 * and strict zoom-calibrated density caps.
 */
export function resolveScreenLabels(
  candidates: ScreenLabelCandidate[],
  budget: LabelBudgetLimits,
  reservedRects: Rect2D[],
  viewportWidth: number,
  viewportHeight: number,
  previousAcceptedIds: Set<string>,
  collisionPadding = 6,
): ProjectedLabel[] {
  // V7.16: same-name city + country (Singapore) must not stack two pills.
  const countryNames = new Set(candidates.filter(c=>c.kind!=='city').map(c=>c.text.trim().toLowerCase()));
  const deduped = candidates.filter(c=>!(c.kind==='city' && !c.selected && countryNames.has(c.text.trim().toLowerCase())));
  const seenText=new Set<string>(); const unique=deduped.filter(c=>{const k=c.kind==='city'?c.id:c.text.trim().toLowerCase(); if(seenText.has(k))return false; seenText.add(k); return true;}); // V7.37 no duplicate labels
  const scored = unique
    .map((c) => ({
      ...c,
      effectivePriority: c.priority + (previousAcceptedIds.has(c.id) ? 60 : 0), // V7.37 strong hysteresis, no flicker/reordering
    }))
    .sort((a, b) => b.effectivePriority - a.effectivePriority);

  const accepted: ProjectedLabel[] = [];
  const occupied: Rect2D[] = [];

  let countryCount = 0;
  let flagCount = 0;
  let cityCount = 0;

  for (const item of scored) {
    if (accepted.length >= budget.maxTotalCombined && !item.selected) {
      continue;
    }

    if (item.kind === 'city') {
      const imp = item.cityImportance ?? 80;
      if (!item.selected && (cityCount >= budget.maxCities || imp < budget.minCityImportance)) {
        continue;
      }
    } else if (item.kind === 'flag') {
      if (!item.selected && flagCount >= budget.maxFlags) continue;
    } else if (item.kind === 'combined') {
      if (!item.selected && countryCount >= budget.maxCountryNames) {
        continue;
      }
    } else {
      if (!item.selected && countryCount >= budget.maxCountryNames) continue;
    }

    // V7.16: if the exact anchor pill collides / hits HUD / panel edge,
    // small and close-zoom labels try nearby leader positions instead of
    // vanishing (Israel, Vatican, UK at max zoom, Netherlands...).
    const inwardX=item.x<viewportWidth/2?58:-58; const inwardY=item.y<viewportHeight/2?24:-24; const shifts: [number,number][] = item.allowShift || item.isIslandLeader || item.selected
      ? [[0,0],[inwardX,inwardY],[0,-24],[0,24],[-58,0],[58,0],[-58,-24],[58,-24],[-58,24],[58,24],[0,-46],[0,46]] // V7.37 shifts capped near own land, never far over ocean
      : [[0,0]];
    let placed: {x:number;y:number;rect:Rect2D}|null=null;
    for (const [dx,dy] of shifts) {
      const x=Math.min(Math.max(item.x+dx,item.boxWidth/2+36),Math.max(item.boxWidth/2+36,viewportWidth-item.boxWidth/2-36));
      const y=Math.min(Math.max(item.y+dy,item.boxHeight/2+36),Math.max(item.boxHeight/2+36,viewportHeight-item.boxHeight/2-36));
      const rect:Rect2D={x:x-item.boxWidth/2,y:y-item.boxHeight/2,width:item.boxWidth,height:item.boxHeight};
      if (reservedRects.some((r) => rectsIntersect(rect, r, 2))) continue;
      if (occupied.some((r) => rectsIntersect(rect, r, collisionPadding))) continue;
      placed={x,y,rect}; break;
    }
    if (!placed && item.selected){const x=Math.min(Math.max(item.x,item.boxWidth/2+36),Math.max(item.boxWidth/2+36,viewportWidth-item.boxWidth/2-36));const y=Math.min(Math.max(item.y,item.boxHeight/2+36),Math.max(item.boxHeight/2+36,viewportHeight-item.boxHeight/2-36));placed={x,y,rect:{x:x-item.boxWidth/2,y:y-item.boxHeight/2,width:item.boxWidth,height:item.boxHeight}};} // V7.22 selected city/country always, edge reserved
    if (!placed) continue;
    const rect=placed.rect;

    occupied.push(rect);
    if (item.kind === 'city') cityCount++;
    else if (item.kind === 'flag') flagCount++;
    else if (item.kind === 'combined') {
      countryCount++;
    } else {
      countryCount++;
    }

    accepted.push({
      id: item.id,
      kind: item.kind,
      text: item.text,
      flag: item.flag,
      customFlagId: item.customFlagId,
      x: placed.x,
      y: placed.y,
      anchorX: item.anchorX,
      anchorY: item.anchorY,
      priority: item.effectivePriority,
      selected: item.selected,
      isIslandLeader: item.isIslandLeader || Math.hypot(placed.x-item.anchorX,placed.y-item.anchorY)>26,
    });
  }

  return accepted;
}

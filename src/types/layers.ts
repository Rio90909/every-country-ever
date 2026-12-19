import { ContinentFilter } from './earthquest';

export type MapStyleMode = 'classic' | 'population' | 'flags' | 'video' | 'satellite' | 'clean' | 'night' | 'neon' | 'paper' | 'animated' | 'temperature';
export type LearningFilterMode = 'all' | 'learned' | 'weak';

export interface GlobeLayersState {
  schemaVersion: 1;
  mapContext: 'modern-world';
  mapStyle: MapStyleMode;
  borders: boolean;
  countryNames: boolean;
  flags: boolean;
  cities: boolean;
  trueSize?: boolean;
  highlightSelected?: boolean; // V7.25 highlight on/off
  detailLakesIslands?: boolean;
  movingEarth?: boolean; // V7.25 Moving Earth optional, default still
  namesMoving?: boolean; // V7.25 Names Moving/Fixed printed
  continentLabels?: boolean; // V7.25 printed continent labels
  seasonMonth?: number;
  continent: ContinentFilter;
  learningFilter: LearningFilterMode;
}

export type GeoRepresentationType =
  | 'polygon'
  | 'multipolygon'
  | 'marker-only'
  | 'missing-geometry'
  | 'ambiguous-geometry'
  | 'reviewed-name-exception';

export interface GeoIndexEntry {
  placeId: string;
  atlasIds: string[];
  atlasNames?: string[];
  iso2: string | null;
  iso3: string | null;
  representation: GeoRepresentationType;
  labelAnchor: { lat: number; lng: number };
  overview: { lat: number; lng: number };
  smallIslandOffset?: { dx: number; dy: number };
  note?: string;
}

export interface GeoIndexAuditReport {
  totalPlaceCount: number;
  uniquePlaceIds: number;
  mappedPolygonCount: number;
  mappedMultiPolygonCount: number;
  reviewedNameExceptionCount: number;
  totalMappedGeometries: number;
  markerOnlyCount: number;
  ambiguousCount: number;
  missingGeometryCount: number;
  duplicateAtlasAssignments: string[];
  unassignedAtlasGeometries: string[];
}

export interface ProjectedLabel {
  id: string;
  kind: 'country-name' | 'flag' | 'combined' | 'city';
  text: string;
  flag?: string;
  customFlagId?: string; // V7.35 canvas-drawn custom flag (no emoji)
  x: number;
  y: number;
  anchorX: number;
  anchorY: number;
  priority: number;
  selected?: boolean;
  isIslandLeader?: boolean;
  anchorLat?: number; // V7.38 reproject accepted labels every moving frame
  anchorLng?: number;
  boxWidth?: number;
  boxHeight?: number;
}

export interface Rect2D {
  x: number;
  y: number;
  width: number;
  height: number;
}

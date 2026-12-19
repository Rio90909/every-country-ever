import { useCallback, useEffect, useState } from 'react';
import { ContinentFilter } from '../types/earthquest';
import { GlobeLayersState, LearningFilterMode, MapStyleMode } from '../types/layers';
import { safeGetItem, safeSetItem } from '../utils/safeStorage';
import { LAYERS_STORAGE_KEY, PREFERENCES_STORAGE_KEY } from '../utils/storage';

const VALID_CONTINENTS: ContinentFilter[] = [
  'All',
  'Asia',
  'Europe',
  'Africa',
  'North America',
  'South America',
  'Oceania',
  'Antarctica',
];

export const DEFAULT_GLOBE_LAYERS: GlobeLayersState = {
  schemaVersion: 1,
  mapContext: 'modern-world',
  mapStyle: 'classic',
  borders: true,
  countryNames: true,
  flags: true,
  cities: false,
  trueSize: false,
  highlightSelected: true,
  detailLakesIslands: true,
  movingEarth: false, // V7.25 default still, click Rotate if want moving
  namesMoving: false,
  continentLabels: true,
  seasonMonth: new Date().getMonth(),
  continent: 'All',
  learningFilter: 'all',
};

export interface AppPreferencesState {
  schemaVersion: 1;
  reducedMotionOverride: boolean | null;
}

export const DEFAULT_APP_PREFERENCES: AppPreferencesState = {
  schemaVersion: 1,
  reducedMotionOverride: null,
};

export function sanitizeGlobeLayersState(raw: unknown): GlobeLayersState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_GLOBE_LAYERS };
  }
  const obj = raw as Partial<GlobeLayersState>;
  const mapStyle: MapStyleMode = obj.mapStyle === 'population' || obj.mapStyle === 'flags' || obj.mapStyle === 'video' || obj.mapStyle === 'satellite' || obj.mapStyle === 'clean' || obj.mapStyle === 'night' || obj.mapStyle === 'neon' || obj.mapStyle === 'paper' || obj.mapStyle === 'animated' || obj.mapStyle === 'temperature' ? obj.mapStyle : 'classic';
  const learningFilter: LearningFilterMode =
    obj.learningFilter === 'learned' || obj.learningFilter === 'weak' ? obj.learningFilter : 'all';
  const continent: ContinentFilter = VALID_CONTINENTS.includes(obj.continent as ContinentFilter)
    ? (obj.continent as ContinentFilter)
    : 'All';

  return {
    schemaVersion: 1,
    mapContext: 'modern-world',
    mapStyle,
    borders: typeof obj.borders === 'boolean' ? obj.borders : true,
    countryNames: typeof obj.countryNames === 'boolean' ? obj.countryNames : true,
    flags: typeof obj.flags === 'boolean' ? obj.flags : true,
    cities: typeof obj.cities === 'boolean' ? obj.cities : false,
    trueSize: typeof obj.trueSize === 'boolean' ? obj.trueSize : false,
    highlightSelected: typeof obj.highlightSelected === 'boolean' ? obj.highlightSelected : true, // V7.25 persisted highlight choice
    detailLakesIslands: typeof obj.detailLakesIslands === 'boolean' ? obj.detailLakesIslands : true,
    movingEarth: typeof obj.movingEarth === 'boolean' ? obj.movingEarth : false, // V7.25 persisted Moving Earth choice
    namesMoving: typeof obj.namesMoving === 'boolean' ? obj.namesMoving : false, // V7.25 persisted Names Fixed choice
    continentLabels: typeof obj.continentLabels === 'boolean' ? obj.continentLabels : true,
    seasonMonth: typeof obj.seasonMonth === 'number' && obj.seasonMonth >= 0 && obj.seasonMonth <= 11 ? Math.round(obj.seasonMonth) : new Date().getMonth(),
    continent,
    learningFilter,
  };
}

export function loadGlobeLayersFromStorage(): GlobeLayersState {
  const res = safeGetItem(LAYERS_STORAGE_KEY);
  if (!res.ok || !res.value) return { ...DEFAULT_GLOBE_LAYERS };
  try {
    return { ...sanitizeGlobeLayersState(JSON.parse(res.value)), trueSize: false }; // V7.37 True Size optional: never restore ghost overlay on load
  } catch {
    return { ...DEFAULT_GLOBE_LAYERS };
  }
}

export function saveGlobeLayersToStorage(layers: GlobeLayersState): boolean {
  try {
    return safeSetItem(LAYERS_STORAGE_KEY, JSON.stringify({ ...layers, trueSize: false })).ok; // V7.37 persists off; explicit toggle only per session
  } catch {
    return false;
  }
}

export function ensureDefaultPreferencesStored(): void {
  const existing = safeGetItem(PREFERENCES_STORAGE_KEY);
  if (existing.ok && !existing.value) {
    safeSetItem(PREFERENCES_STORAGE_KEY, JSON.stringify(DEFAULT_APP_PREFERENCES));
  }
}

export function useGlobeLayers() {
  const [layers, setLayers] = useState<GlobeLayersState>(() => loadGlobeLayersFromStorage());

  useEffect(() => {
    ensureDefaultPreferencesStored();
  }, []);

  const updateLayers = useCallback((updater: (prev: GlobeLayersState) => GlobeLayersState) => {
    setLayers((prev) => {
      const next = sanitizeGlobeLayersState(updater(prev));
      saveGlobeLayersToStorage(next);
      return next;
    });
  }, []);

  const resetLayers = useCallback(() => {
    const fresh = { ...DEFAULT_GLOBE_LAYERS };
    setLayers(fresh);
    saveGlobeLayersToStorage(fresh);
  }, []);

  return {
    layers,
    updateLayers,
    resetLayers,
  };
}

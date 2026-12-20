import { PlaceFlag } from './PlaceFlag';
import { useMemo, useRef, useState, Suspense, lazy } from 'react';
import { Building2, CheckCircle2, Compass, Layers, Maximize, Play, Search, X } from 'lucide-react';
import { STARTER_CITIES } from '../data/cities';
import { LANDMARKS, searchLandmarks } from '../data/landmarks';
import { NATURE_FEATURES, NATURE_KIND_LABEL, searchNature, NatureKind } from '../data/nature'; // V7.47
import { POPULATION_BINS, POPULATION_SERIES_META } from '../data/population';
import { CityRecord } from '../types/content';
import { ContinentFilter, Place } from '../types/earthquest';
import { GlobeLayersState } from '../types/layers';
import { CameraViewMode } from '../utils/globeCameraController';
import { filterPlaces } from '../utils/quizEngine';
import { LAKE_POLYGONS } from '../data/mapDetail'; // V7.24 lake search
import { CityDetailCard } from './CityDetailCard';
import { LayersPanel } from './LayersPanel';

// V7.34: detail card pulls culture/phrasebook/placeDetail data; load on select.
const PlaceDetailCard = lazy(() => import('./PlaceDetailCard').then((m) => ({ default: m.PlaceDetailCard })));

interface ExploreViewProps {
  places: Place[];
  selectedPlace: Place | null;
  selectedCity: CityRecord | null;
  learnedIds: string[];
  weakIds: string[];
  layers: GlobeLayersState;
  onUpdateLayers: (updater: (prev: GlobeLayersState) => GlobeLayersState) => void;
  onResetLayers: () => void;
  onSelectPlace: (place: Place | null) => void;
  onSelectCity: (city: CityRecord | null) => void;
  onToggleLearned: (id: string) => void;
  onFocusGlobe: (place: Place) => void;
  onFocusCoords: (
    lat: number,
    lng: number,
    label?: string,
    options?: { view?: CameraViewMode; durationMs?: number; markerMode?: 'beacon' | 'mountain' },
  ) => void;
  onStartPakistanJourney: () => void;
  onFullScreenGlobe: () => void;
}

const CONTINENTS: ContinentFilter[] = [
  'All',
  'Asia',
  'Europe',
  'Africa',
  'North America',
  'South America',
  'Oceania',
  'Antarctica',
];

export function ExploreView({
  places,
  selectedPlace,
  selectedCity,
  learnedIds,
  weakIds,
  layers,
  onUpdateLayers,
  onResetLayers,
  onSelectPlace,
  onSelectCity,
  onToggleLearned,
  onFocusGlobe,
  onFocusCoords,
  onStartPakistanJourney,
  onFullScreenGlobe,
}: ExploreViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [layersOpen, setLayersOpen] = useState(false);
  const [landmarkQuery, setLandmarkQuery] = useState(''); // V7.46 landmark explorer filter
  const [selectedLandmark, setSelectedLandmark] = useState<(typeof LANDMARKS)[number] | null>(null); // V7.41 landmark detail card visible on click
  const [natureKind, setNatureKind] = useState<NatureKind | 'all'>('all'); // V7.47
  const [selectedNature, setSelectedNature] = useState<(typeof NATURE_FEATURES)[number] | null>(null); // V7.47
  const layersTriggerRef = useRef<HTMLButtonElement>(null);

  const learnedSet = useMemo(() => new Set(learnedIds), [learnedIds]);
  const weakSet = useMemo(() => new Set(weakIds), [weakIds]);

  const layerFilteredPlaces = useMemo(() => {
    const byContinent = filterPlaces(places, searchQuery, layers.continent);
    if (layers.learningFilter === 'learned') {
      return byContinent.filter((p) => learnedSet.has(p.id));
    }
    if (layers.learningFilter === 'weak') {
      return byContinent.filter((p) => weakSet.has(p.id));
    }
    return byContinent;
  }, [places, searchQuery, layers.continent, layers.learningFilter, learnedSet, weakSet]);

  const searchedCities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return STARTER_CITIES.filter((city) => {
      const parent = places.find((place) => place.id === city.placeId);
      return [city.name, city.nativeName ?? '', city.fact, parent?.name ?? ''].some((value) => value.toLowerCase().includes(q));
    }).slice(0, 12);
  }, [places, searchQuery]);

  const searchedLakes = useMemo(() => { if(layers.detailLakesIslands===false) return []; const q=searchQuery.trim().toLowerCase(); if(!q) return []; return LAKE_POLYGONS.filter(l=>l.name.toLowerCase().includes(q)).map(l=>({name:l.name,lat:l.ring.reduce((a,r)=>a+r[1],0)/l.ring.length,lng:l.ring.reduce((a,r)=>a+r[0],0)/l.ring.length})).slice(0,8); },[searchQuery]); // V7.24 Geneva lake search
  const searchedLandmarks = useMemo(() => searchLandmarks(searchQuery, new Map(places.map((pl) => [pl.id, pl.name]))), [places, searchQuery]); // V7.46
  const visibleLandmarks = useMemo(() => landmarkQuery.trim() ? searchLandmarks(landmarkQuery, new Map(places.map((pl) => [pl.id, pl.name])), LANDMARKS.length) : LANDMARKS, [places, landmarkQuery]); // V7.46
  const searchedNature = useMemo(() => searchNature(searchQuery), [searchQuery]); // V7.47
  const visibleNature = useMemo(() => natureKind === 'all' ? NATURE_FEATURES : NATURE_FEATURES.filter((f) => f.kind === natureKind), [natureKind]); // V7.47
  const visibleCities = useMemo(() => {
    if (!layers.cities) return [];
    const allowedIds = new Set(layerFilteredPlaces.map((p) => p.id));
    return STARTER_CITIES.filter((c) => allowedIds.has(c.placeId));
  }, [layers.cities, layerFilteredPlaces]);

  const activeLayerCount =
    (layers.mapStyle === 'population' ? 1 : 0) +
    (!layers.borders ? 1 : 0) +
    (layers.countryNames ? 1 : 0) +
    (layers.flags ? 1 : 0) +
    (layers.cities ? 1 : 0) +
    (layers.learningFilter !== 'all' ? 1 : 0);

  return (
    <div className="flex flex-col gap-3">
      {/* Search Bar + Compact Layers Trigger */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-[1_1_100%]">
          <label htmlFor="explore-search" className="sr-only">
            Search countries, capitals, or languages
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="explore-search"
            type="text" inputMode="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search country, capital, city, or language..."
            className="min-h-[44px] w-full rounded-xl border border-slate-700/70 bg-[#0B1228] pl-10 pr-10 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 -translate-y-1/2 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <button onClick={onFullScreenGlobe} className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200" aria-label="Full screen"><Maximize className="h-4 w-4"/><span>Full Screen Globe</span></button>
        <button
          ref={layersTriggerRef}
          type="button"
          onClick={() => setLayersOpen((v) => !v)}
          aria-expanded={layersOpen}
          aria-label="Globe Layers"
          data-testid="layers-trigger-btn"
          className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
            layersOpen || activeLayerCount > 0
              ? 'border-sky-400/75 bg-sky-500/20 text-sky-200'
              : 'border-slate-700/80 bg-[#0B1228] text-slate-200 hover:border-slate-600'
          }`}
        >
          <Layers className="h-4 w-4" aria-hidden="true" />
          <span>Layers</span>
          {activeLayerCount > 0 && (
            <span className="rounded-md bg-sky-400 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-950">
              {activeLayerCount}
            </span>
          )}
        </button>
      </div>

      {/* Collapsible Layers Panel */}
      <LayersPanel
        open={layersOpen}
        layers={layers}
        totalPlacesCount={places.length}
        filteredPlacesCount={layerFilteredPlaces.length}
        starterCitiesCount={STARTER_CITIES.length}
        triggerRef={layersTriggerRef}
        onUpdateLayers={onUpdateLayers}
        onResetLayers={onResetLayers}
        onClose={() => setLayersOpen(false)}
      />

      {/* Compact Population Legend Ribbon when Population map style is active and Layers panel is closed */}
      {!layersOpen && layers.mapStyle === 'population' && (
        <div
          data-testid="compact-population-legend"
          className="rounded-xl border border-emerald-500/30 bg-[#081224] px-3 py-2 text-[11px]"
        >
          <div className="flex items-center justify-between gap-2 text-emerald-200 font-semibold">
            <span>Population 2023 (Total)</span>
            <span className="text-[10px] text-slate-400 font-normal">World Bank SP.POP.TOTL</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-slate-300">
            {POPULATION_BINS.map((bin) => (
              <span key={bin.id} className="inline-flex items-center gap-1">
                <span
                  className="h-2.5 w-2.5 rounded-sm border border-white/20"
                  style={{ backgroundColor: bin.color }}
                  aria-hidden="true"
                />
                <span>{bin.shortLabel}</span>
              </span>
            ))}
            <span className="inline-flex items-center gap-1">
              <span
                className="h-2.5 w-2.5 rounded-sm border border-white/20"
                style={{ backgroundColor: POPULATION_SERIES_META.missingColor }}
                aria-hidden="true"
              />
              <span>No verified data</span>
            </span>
          </div>
        </div>
      )}

      {/* Selected City Detail Card */}
      {selectedCity && (
        <CityDetailCard
          city={selectedCity}
          onLocateCity={(city) => {
            onFocusCoords(city.lat, city.lng, city.name, { view: 'city' });
          }}
          onSelectParentCountry={(parent) => {
            onSelectCity(null);
            onSelectPlace(parent);
            onFocusGlobe(parent);
          }}
          onClose={() => onSelectCity(null)}
        />
      )}

      {/* Selected Place Detail Card */}
      {selectedPlace && (
        <Suspense fallback={<p className="p-4 text-sm text-slate-300" role="status">Loading details…</p>}><PlaceDetailCard
          place={selectedPlace}
          isLearned={learnedSet.has(selectedPlace.id)}
          onToggleLearned={onToggleLearned}
          onClose={() => onSelectPlace(null)}
          onFocusGlobe={onFocusGlobe}
          onFocusCoords={onFocusCoords}
          onSelectCity={(city) => {
            onSelectCity(city);
          }}
          onStartPakistanJourney={onStartPakistanJourney}
        /></Suspense>
      )}

      {searchedLakes.length > 0 && (<div className="rounded-xl border border-sky-500/30 bg-[#07182B] p-2.5"><p className="text-xs font-semibold text-sky-200">Lake Results ({searchedLakes.length})</p><div className="mt-2 flex flex-wrap gap-1.5">{searchedLakes.map(lake=><button key={lake.name} type="button" onClick={()=>onFocusCoords(lake.lat,lake.lng,lake.name,{view:'city',markerMode:'beacon'})} className="min-h-[34px] rounded-lg border border-sky-500/35 bg-[#0D1E35] px-2.5 text-[11px] font-medium text-sky-100">{lake.name}</button>)}</div></div>)}
      {searchedCities.length > 0 && !selectedCity && (
        <div className="rounded-xl border border-emerald-500/30 bg-[#091527] p-2.5">
          <p className="text-xs font-semibold text-emerald-200">City Results ({searchedCities.length})</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {searchedCities.map((city) => (
              <button key={city.id} type="button" onClick={() => { onUpdateLayers((prev) => ({ ...prev, cities: true })); onSelectCity(city); onFocusCoords(city.lat, city.lng, city.name, { view: 'city' }); }} className="min-h-[34px] rounded-lg border border-emerald-500/35 bg-[#0D1E35] px-2.5 text-[11px] font-medium text-emerald-100 hover:border-emerald-400 hover:bg-emerald-500/20">{city.name}</button>
            ))}
          </div>
        </div>
      )}

      {searchedLandmarks.length > 0 && (
        <div className="rounded-xl border border-violet-500/30 bg-[#120B2A] p-2.5">
          <p className="text-xs font-semibold text-violet-200">Landmark Results ({searchedLandmarks.length})</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {searchedLandmarks.map((landmark) => (
              <button key={landmark.id} type="button" onClick={() => { setSelectedLandmark(landmark); onFocusCoords(landmark.lat, landmark.lng, landmark.name, { view: 'city', markerMode: 'beacon' }); }} className="min-h-[34px] rounded-lg border border-violet-500/35 bg-[#1B123D] px-2.5 text-[11px] font-medium text-violet-100 hover:border-violet-300">{landmark.name}</button>
            ))}
          </div>
        </div>
      )}

      <details className="rounded-xl border border-violet-500/30 bg-[#120B2A] p-2.5">
        <summary className="cursor-pointer text-xs font-semibold text-violet-200">Landmark Explorer ({LANDMARKS.length})</summary>
        <input value={landmarkQuery} onChange={(e) => setLandmarkQuery(e.target.value)} placeholder="Search landmarks, cities, countries…" aria-label="Search landmarks" className="mt-2 min-h-[40px] w-full rounded-lg border border-violet-500/35 bg-[#0B1228] px-3 text-xs text-white placeholder:text-slate-500" />
        {visibleLandmarks.length === 0 && <p className="mt-2 text-xs text-slate-400">No landmark matches that search yet.</p>}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {visibleLandmarks.map((landmark) => (
            <button key={landmark.id} type="button" title={`${landmark.city} - ${landmark.fact}`} onClick={() => { setSelectedLandmark(landmark); onFocusCoords(landmark.lat, landmark.lng, landmark.name, { view: 'city', markerMode: 'beacon' }); }} className="min-h-[34px] rounded-lg border border-violet-500/35 bg-[#1B123D] px-2.5 text-[11px] font-medium text-violet-100 hover:border-violet-300">{landmark.name}</button>
          ))}
        </div>
        {selectedLandmark && (
          <article data-testid="landmark-detail-card" className="mt-2.5 rounded-xl border border-violet-400/40 bg-[#0B1228] p-3">
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-sm font-bold text-white">{selectedLandmark.name}</h4>
              <button type="button" aria-label="Close landmark details" onClick={() => setSelectedLandmark(null)} className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-700 text-slate-300">×</button>
            </div>
            <p className="mt-1 text-xs font-semibold text-violet-200">{selectedLandmark.city} · {places.find((place) => place.id === selectedLandmark.placeId)?.name ?? selectedLandmark.placeId}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{selectedLandmark.fact}</p>
            <p className="mt-1 text-[11px] text-slate-400">{selectedLandmark.lat.toFixed(3)}°, {selectedLandmark.lng.toFixed(3)}°</p>
            {places.find((place) => place.id === selectedLandmark.placeId) && (
              <button type="button" onClick={() => { const place = places.find((pl) => pl.id === selectedLandmark.placeId); if (place) { onSelectPlace(place); onFocusGlobe(place); } }} className="mt-2 min-h-[40px] rounded-lg border border-violet-400/50 bg-violet-500/20 px-3 text-xs font-bold text-violet-100">Open {places.find((place) => place.id === selectedLandmark.placeId)?.name}</button>
            )}
          </article>
        )}
      </details>

      {searchedNature.length > 0 && (
        <div className="rounded-xl border border-teal-500/30 bg-[#06201F] p-2.5">
          <p className="text-xs font-semibold text-teal-200">Nature Results ({searchedNature.length})</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {searchedNature.map((f) => (
              <button key={f.id} type="button" onClick={() => { setSelectedNature(f); onFocusCoords(f.lat, f.lng, f.name, { view: 'city', markerMode: 'beacon' }); }} className="min-h-[34px] rounded-lg border border-teal-500/35 bg-[#0A2E2C] px-2.5 text-[11px] font-medium text-teal-100 hover:border-teal-300">{f.name}</button>
            ))}
          </div>
        </div>
      )}

      <details className="rounded-xl border border-teal-500/30 bg-[#06201F] p-2.5">
        <summary className="cursor-pointer text-xs font-semibold text-teal-200">Nature Explorer: Rivers, Mountains, Deserts, Oceans ({NATURE_FEATURES.length})</summary>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Nature kind filter">
          {(['all','river','mountains','desert','ocean'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={natureKind === k} onClick={() => setNatureKind(k)} className={natureKind === k ? 'min-h-[34px] rounded-lg bg-teal-400 px-2.5 text-[11px] font-bold text-slate-950' : 'min-h-[34px] rounded-lg border border-teal-500/35 bg-[#0A2E2C] px-2.5 text-[11px] font-medium text-teal-100'}>{k === 'all' ? 'All' : NATURE_KIND_LABEL[k]}</button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {visibleNature.map((f) => (
            <button key={f.id} type="button" title={`${f.region} - ${f.fact}`} onClick={() => { setSelectedNature(f); onFocusCoords(f.lat, f.lng, f.name, { view: 'city', markerMode: 'beacon' }); }} className="min-h-[34px] rounded-lg border border-teal-500/35 bg-[#0A2E2C] px-2.5 text-[11px] font-medium text-teal-100 hover:border-teal-300">{f.name}</button>
          ))}
        </div>
        {selectedNature && (
          <article data-testid="nature-detail-card" className="mt-2.5 rounded-xl border border-teal-400/40 bg-[#0B1228] p-3">
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-sm font-bold text-white">{selectedNature.name}</h4>
              <button type="button" aria-label="Close nature details" onClick={() => setSelectedNature(null)} className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-700 text-slate-300">×</button>
            </div>
            <p className="mt-1 text-xs font-semibold text-teal-200">{NATURE_KIND_LABEL[selectedNature.kind]} · {selectedNature.region}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{selectedNature.fact}</p>
            <p className="mt-1 text-[11px] text-slate-400">Pin is one learning point on it, not its full size: {selectedNature.lat.toFixed(2)}°, {selectedNature.lng.toFixed(2)}°</p>
          </article>
        )}
      </details>

      {/* Continent Filter Bar */}
      <div
        role="group"
        aria-label="Filter by continent"
        className="flex flex-wrap gap-1.5"
      >
        {CONTINENTS.map((c) => {
          const active = layers.continent === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => onUpdateLayers((prev) => ({ ...prev, continent: c }))}
              aria-pressed={active}
              className={`min-h-[38px] shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-sky-500 text-slate-950'
                  : 'border border-slate-800 bg-[#0C142B] text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              {c}
            </button>
          );
        })}
      </div>

      {/* Cities list */}
      {layers.cities && visibleCities.length > 0 && !selectedCity && (
        <div
          data-testid="starter-cities-list"
          className="rounded-xl border border-emerald-500/30 bg-[#091527] p-2.5"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-emerald-200">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cities ({visibleCities.length})</span>
            </span>
            <span className="text-[10px] text-slate-400">Tap a city to fly there</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {visibleCities.map((city) => (
              <button
                key={city.id}
                type="button"
                onClick={() => {
                  onSelectCity(city);
                  onFocusCoords(city.lat, city.lng, city.name, { view: 'city' });
                }}
                className="min-h-[34px] rounded-lg border border-emerald-500/35 bg-[#0D1E35] px-2.5 text-[11px] font-medium text-emerald-100 hover:border-emerald-400 hover:bg-emerald-500/20"
              >
                {city.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact Featured Journey Card */}
      {!selectedPlace && !selectedCity && !searchQuery && (layers.continent === 'All' || layers.continent === 'Asia') && (
        <button
          type="button"
          onClick={onStartPakistanJourney}
          data-testid="explore-pakistan-featured-card"
          className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-[#0B1B2B] px-3.5 py-2.5 text-left hover:border-emerald-400/70 hover:bg-[#0E2235] transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-2xl leading-none shrink-0" aria-hidden="true">
              🇵🇰
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Compass className="h-3.5 w-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                <span className="font-display text-sm font-bold text-white truncate">
                  Explore Pakistan
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                45s Earth Cinema · Islamabad, Lahore, K2 &amp; Faisal Mosque
              </p>
            </div>
          </div>
          <span className="flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-emerald-400 px-2.5 py-1 text-xs font-bold text-slate-950">
            <Play className="h-3 w-3" aria-hidden="true" />
            <span>Start</span>
          </span>
        </button>
      )}

      <div className="flex items-center justify-between text-xs text-slate-400 px-0.5 tabular-nums">
        <span>Showing {layerFilteredPlaces.length} {layerFilteredPlaces.length === 1 ? 'place' : 'places'}</span>
        <span>All countries in one line list, scroll down</span>
      </div>

      {/* Country List */}
      {layerFilteredPlaces.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1228] p-6 text-center">
          <p className="text-sm font-medium text-slate-200">
            No countries or places match current filters
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              onUpdateLayers((prev) => ({
                ...prev,
                continent: 'All',
                learningFilter: 'all',
              }));
            }}
            className="mt-3 min-h-[44px] rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-sky-300 hover:bg-slate-700"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-slate-800/80 rounded-2xl border border-slate-800/90 bg-[#0A1024] overflow-hidden">
          {layerFilteredPlaces.map((place) => {
            const isSelected = selectedPlace?.id === place.id;
            const isLearned = learnedSet.has(place.id);
            return (
              <button
                key={place.id}
                type="button"
                onClick={() => {
                  onSelectCity(null);
                  onSelectPlace(place);
                  onFocusGlobe(place);
                }}
                className={`flex min-h-[58px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                  isSelected
                    ? 'bg-sky-500/15'
                    : 'hover:bg-slate-800/50 active:bg-slate-800/80'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                    <PlaceFlag place={place} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-white truncate">{place.name}</span>
                      {place.status !== 'Recognized' && (
                        <span className="text-[11px] font-medium text-amber-300 shrink-0">
                          {place.status}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate">
                      {place.capital} · {place.continent}
                    </p>
                  </div>
                </div>
                {isLearned && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-label="Learned" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

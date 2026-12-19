import { useEffect, useRef } from 'react';
import { Globe2, Layers, RotateCcw, X } from 'lucide-react';
import { POPULATION_BINS, POPULATION_SERIES_META } from '../data/population';
import { MONTH_NAMES, TEMPERATURE_BINS } from '../data/temperature';
import { ContinentFilter } from '../types/earthquest';
import { GlobeLayersState, LearningFilterMode } from '../types/layers';

interface LayersPanelProps {
  open: boolean;
  layers: GlobeLayersState;
  totalPlacesCount: number;
  filteredPlacesCount: number;
  starterCitiesCount: number;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  onUpdateLayers: (updater: (prev: GlobeLayersState) => GlobeLayersState) => void;
  onResetLayers: () => void;
  onClose: () => void;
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

const LEARNING_FILTERS: { id: LearningFilterMode; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'learned', label: 'Learned' },
  { id: 'weak', label: 'Weak' },
];

export function LayersPanel({
  open,
  layers,
  totalPlacesCount,
  filteredPlacesCount,
  starterCitiesCount,
  triggerRef,
  onUpdateLayers,
  onResetLayers,
  onClose,
}: LayersPanelProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      window.setTimeout(() => closeButtonRef.current?.focus(), 0);
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      window.setTimeout(() => triggerRef.current?.focus(), 0);
    }
  }, [open, triggerRef]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const toggleOverlay = (key: 'borders' | 'countryNames' | 'flags' | 'cities') => {
    onUpdateLayers((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <section
      role="region"
      aria-label="Globe Layers and Filters"
      data-testid="layers-panel"
      className="rounded-2xl border border-sky-500/35 bg-[#0A1229] p-3.5 shadow-xl"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-sky-300 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-white">Globe Layers</h3>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Map context: <span className="text-sky-200 font-medium">Modern World</span>
          </p>
        </div>

        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close Layers panel"
          data-testid="layers-close-btn"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700/80 bg-[#0D1631] text-slate-300 hover:border-sky-400/60 hover:text-white shrink-0"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Map Style */}
      <div className="mt-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
          Map Style
        </p>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Map style">
          <button
            type="button"
            onClick={() => onUpdateLayers((prev) => ({ ...prev, mapStyle: 'classic' }))}
            aria-pressed={layers.mapStyle === 'classic'}
            data-testid="layer-style-classic"
            className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border px-1.5 text-[11px] font-semibold transition-colors ${
              layers.mapStyle === 'classic'
                ? 'border-sky-400 bg-sky-500 text-slate-950'
                : 'border-slate-800 bg-[#080E20] text-slate-200 hover:border-slate-700'
            }`}
          >
            <Globe2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Classic Earth</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateLayers((prev) => ({ ...prev, mapStyle: 'population' }))}
            aria-pressed={layers.mapStyle === 'population'}
            data-testid="layer-style-population"
            className={`min-h-[44px] flex items-center justify-center rounded-xl border px-1.5 text-[11px] font-semibold transition-colors ${
              layers.mapStyle === 'population'
                ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                : 'border-slate-800 bg-[#080E20] text-slate-200 hover:border-slate-700'
            }`}
          >
            <span>Population</span>
          </button>
          <button type="button" onClick={() => onUpdateLayers((prev) => ({ ...prev, mapStyle: 'flags', borders: true, flags: true }))} aria-pressed={layers.mapStyle === 'flags'} data-testid="layer-style-flags" className={`min-h-[44px] flex items-center justify-center rounded-xl border px-1.5 text-[11px] font-semibold ${layers.mapStyle === 'flags' ? 'border-amber-300 bg-amber-300 text-slate-950' : 'border-slate-800 bg-[#080E20] text-slate-200'}`}><span>Flag Mode</span></button><button type="button" onClick={() => onUpdateLayers((prev) => ({ ...prev, mapStyle: 'video' /* V7.24 Video preserves names/flags/cities layers */ }))} aria-pressed={layers.mapStyle === 'video'} className="min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold border-slate-800 bg-[#080E20] text-slate-200"><span>Video Map</span></button><button type="button" onClick={() => onUpdateLayers((prev) => ({ ...prev, mapStyle: 'satellite', borders: true, countryNames: true }))} aria-pressed={layers.mapStyle === 'satellite'} className={`min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold ${layers.mapStyle === 'satellite' ? 'border-emerald-300 bg-emerald-400 text-slate-950' : 'border-slate-800 bg-[#080E20] text-slate-200'}`}><span>Earth Colors</span></button><button type="button" onClick={() => onUpdateLayers((prev) => ({ ...prev, mapStyle: 'clean', borders: true, countryNames: true }))} className="min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold border-slate-800 bg-[#080E20] text-slate-200"><span>Clean Map</span></button><button type="button" onClick={() => onUpdateLayers((prev) => ({ ...prev, mapStyle: 'paper', borders: true, countryNames: true }))} className="min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold border-slate-800 bg-[#080E20] text-slate-200"><span>Paper Map</span></button><button type="button" onClick={() => onUpdateLayers((prev) => ({ ...prev, mapStyle: 'neon', borders: true, countryNames: true }))} className="min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold border-slate-800 bg-[#080E20] text-slate-200"><span>Neon Game</span></button><button type="button" onClick={() => onUpdateLayers((prev) => ({ ...prev, mapStyle: 'night', borders: true, countryNames: true }))} className="min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold border-slate-800 bg-[#080E20] text-slate-200"><span>Night Earth</span></button><button type="button" onClick={() => onUpdateLayers((prev) => ({ ...prev, mapStyle: 'animated', borders: true, countryNames: true, cities: true, flags: false }))} aria-pressed={layers.mapStyle === 'animated'} data-testid="layer-style-animated" className={`min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold ${layers.mapStyle === 'animated' ? 'border-fuchsia-300 bg-fuchsia-400 text-slate-950' : 'border-slate-800 bg-[#080E20] text-slate-200'}`}><span>Animated Game</span></button>
          <button type="button" onClick={() => onUpdateLayers((prev) => ({ ...prev, mapStyle: 'temperature', borders: true, countryNames: true }))} aria-pressed={layers.mapStyle === 'temperature'} data-testid="layer-style-temperature" className={`min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold ${layers.mapStyle === 'temperature' ? 'border-orange-300 bg-orange-400 text-slate-950' : 'border-slate-800 bg-[#080E20] text-slate-200'}`}><span>Temperature Mode</span></button>
        </div>
      </div>

      {layers.mapStyle === 'temperature' && (
        <div data-testid="temperature-legend" className="mt-2.5 rounded-xl border border-orange-500/30 bg-[#070E20] p-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-orange-200">Seasonal temperature estimate</span>
            <span className="text-slate-400">Not live weather</span>
          </div>
          <label className="mt-2 block text-[11px] text-slate-300">
            Season month
            <select value={layers.seasonMonth ?? new Date().getMonth()} onChange={(e) => onUpdateLayers((prev) => ({ ...prev, seasonMonth: Number(e.target.value) }))} className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#0B1228] px-3 text-sm text-white">
              {MONTH_NAMES.map((name, index) => <option key={name} value={index}>{name}</option>)}
            </select>
          </label>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] text-slate-200">
            {TEMPERATURE_BINS.map((bin) => (
              <div key={bin.label} className="flex items-center gap-1.5 min-w-0">
                <span className="h-3 w-3 rounded-sm border border-white/20 shrink-0" style={{ backgroundColor: bin.color }} aria-hidden="true" />
                <span className="leading-tight">{bin.label}</span>
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] text-slate-400">Red/orange = hot, yellow/green = warm/cool, blue/white = cold. North and south seasons reverse. Real weather also changes with mountains, ocean and wind.</p>
        </div>
      )}

      {/* Population Legend (visible whenever Population style active) */}
      {layers.mapStyle === 'population' && (
        <div
          data-testid="population-legend"
          className="mt-2.5 rounded-xl border border-emerald-500/30 bg-[#070E20] p-2.5"
        >
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-emerald-200">Total Population (2023)</span>
            <span className="text-slate-400">Not density</span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1.5 text-[11px] text-slate-200">
            {POPULATION_BINS.map((bin) => (
              <div key={bin.id} className="flex items-center gap-1.5 min-w-0">
                <span
                  className="h-3 w-3 rounded-sm border border-white/20 shrink-0"
                  style={{ backgroundColor: bin.color }}
                  aria-hidden="true"
                />
                <span className="leading-tight">{bin.label}</span>
              </div>
            ))}
            <div className="flex items-center gap-1.5 min-w-0 col-span-2">
              <span
                className="h-3 w-3 rounded-sm border border-white/20 shrink-0"
                style={{ backgroundColor: POPULATION_SERIES_META.missingColor }}
                aria-hidden="true"
              />
              <span>No verified data (neutral gray)</span>
            </div>
          </div>
          <p className="mt-1.5 text-[10px] text-slate-400">
            Source: {POPULATION_SERIES_META.publisher} ({POPULATION_SERIES_META.seriesId},{' '}
            {POPULATION_SERIES_META.year})
          </p>
        </div>
      )}

      {/* Overlays */}
      <div className="mt-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
          Overlays
        </p>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Globe overlay toggles">
          <button
            type="button"
            onClick={() => toggleOverlay('borders')}
            aria-pressed={layers.borders}
            data-testid="layer-toggle-borders"
            className={`min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold transition-colors ${
              layers.borders
                ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                : 'border-slate-800 bg-[#080E20] text-slate-400 hover:text-slate-200'
            }`}
          >
            Borders: {layers.borders ? 'On' : 'Off'}</button><button type="button" onClick={() => onUpdateLayers((prev) => ({ ...prev, trueSize: !prev.trueSize /* V7.24 True Size ghost overlay, keep current style/layers */ }))} className={`min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold ${layers.trueSize ? 'border-sky-400/70 bg-sky-500/20 text-sky-200' : 'border-slate-800 bg-[#080E20] text-slate-200'}`}>True Size: {layers.trueSize ? 'On' : 'Off'}</button>

          <button
            type="button"
            onClick={() => toggleOverlay('countryNames')}
            aria-pressed={layers.countryNames}
            data-testid="layer-toggle-names"
            className={`min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold transition-colors ${
              layers.countryNames
                ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                : 'border-slate-800 bg-[#080E20] text-slate-400 hover:text-slate-200'
            }`}
          >
            Country Names: {layers.countryNames ? 'On' : 'Off'} // V7.25 clear toggle names
          </button>

          <button
            type="button"
            onClick={() => toggleOverlay('flags')}
            aria-pressed={layers.flags}
            data-testid="layer-toggle-flags"
            className={`min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold transition-colors ${
              layers.flags
                ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                : 'border-slate-800 bg-[#080E20] text-slate-400 hover:text-slate-200'
            }`}
          >
            Flags: {layers.flags ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => toggleOverlay('cities')}
            aria-pressed={layers.cities}
            data-testid="layer-toggle-cities"
            className={`min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold transition-colors ${
              layers.cities
                ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-800 bg-[#080E20] text-slate-400 hover:text-slate-200'
            }`}
          >
            Cities: {layers.cities ? 'On' : 'Off'}
          </button>
        </div>

<button type="button" onClick={() => onUpdateLayers(prev=>({...prev,highlightSelected:prev.highlightSelected===false}))} aria-pressed={layers.highlightSelected!==false} data-testid="layer-toggle-highlight" className="min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold border-amber-400/70 bg-amber-500/20 text-amber-100">Highlight Selected: {layers.highlightSelected===false?'Off':'On'}</button><button type="button" onClick={() => onUpdateLayers(prev=>({...prev,detailLakesIslands:prev.detailLakesIslands===false}))} aria-pressed={layers.detailLakesIslands!==false} data-testid="layer-toggle-detail" className="min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold border-sky-400/70 bg-sky-500/20 text-sky-100">Lakes/Islands Detail: {layers.detailLakesIslands===false?'Off':'On'}</button><button type="button" onClick={() => onUpdateLayers(prev=>({...prev,movingEarth:!prev.movingEarth}))} aria-pressed={!!layers.movingEarth} data-testid="layer-toggle-moving-earth" className="min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold border-sky-400/70 bg-sky-500/20 text-sky-100">{layers.movingEarth?'Stop Rotate':'Rotate Earth'} · Moving Earth: {layers.movingEarth?'On':'Off (Still)'}</button><button type="button" onClick={() => onUpdateLayers(prev=>({...prev,namesMoving:!prev.namesMoving}))} aria-pressed={!!layers.namesMoving} data-testid="layer-toggle-names-moving" className="min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold border-sky-400/70 bg-sky-500/20 text-sky-100">Names: {layers.namesMoving?'Moving':'Fixed Printed'}</button><button type="button" onClick={() => onUpdateLayers(prev=>({...prev,continentLabels:prev.continentLabels===false}))} aria-pressed={layers.continentLabels!==false} data-testid="layer-toggle-continents" className="min-h-[44px] rounded-xl border px-1.5 text-[11px] font-semibold border-sky-400/70 bg-sky-500/20 text-sky-100">Continent Names: {layers.continentLabels===false?'Off':'On'}</button></div><p className="mt-1.5 text-[11px] text-slate-300">Highlight Off removes ring, inset and gold label border. Detail still opens when you tap a country.</p>{layers.cities && (
          <p className="mt-1.5 text-[11px] text-emerald-200/85">
            Cities layer active ({starterCitiesCount} reviewed cities, with Pakistan city pack growing first). Country count stays {totalPlacesCount}.
          </p>
        )}

      {/* Filters */}
      <div className="mt-3">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Learning Status
          </p>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
            {filteredPlacesCount}/{totalPlacesCount} places
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Learning progress filter">
          {LEARNING_FILTERS.map((item) => {
            const active = layers.learningFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  onUpdateLayers((prev) => ({
                    ...prev,
                    learningFilter: item.id,
                  }))
                }
                aria-pressed={active}
                data-testid={`layer-learning-${item.id}`}
                className={`min-h-[40px] rounded-xl border px-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-amber-400/70 bg-amber-400 text-slate-950'
                    : 'border-slate-800 bg-[#080E20] text-slate-300 hover:border-slate-700'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
          Continent Filter
        </p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Layer continent filter">
          {CONTINENTS.map((cont) => {
            const active = layers.continent === cont;
            return (
              <button
                key={cont}
                type="button"
                onClick={() =>
                  onUpdateLayers((prev) => ({
                    ...prev,
                    continent: cont,
                  }))
                }
                aria-pressed={active}
                className={`min-h-[36px] rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'border-sky-400 bg-sky-500 text-slate-950'
                    : 'border-slate-800 bg-[#080E20] text-slate-300 hover:border-slate-700'
                }`}
              >
                {cont}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="sticky bottom-0 mt-3 flex items-center gap-2 border-t border-slate-800/80 bg-[#0A1229] py-2">
        <button
          type="button"
          onClick={onResetLayers}
          data-testid="layers-reset-btn"
          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#0D1631] px-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Layers</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] rounded-xl bg-sky-500 px-4 text-xs font-bold text-slate-950 hover:bg-sky-400"
        >
          Done
        </button>
      </div>
    </section>
  );
}

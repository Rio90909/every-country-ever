import { PlaceFlag } from './PlaceFlag';
import { Check, Compass, MapPin, X } from 'lucide-react';
import { CityRecord } from '../types/content';
import { Place, RecognitionStatus } from '../types/earthquest';
import { CameraViewMode } from '../utils/globeCameraController';
import { PakistanReference } from './PakistanReference';
import { cultureCardForPlace } from '../data/culture';
import { LEADER_SNAPSHOT_CHECKED, placeDetailFor, populationRankFor, selectedPopulation } from '../data/placeDetail';
import { getNeighbourPlaces } from '../data/geoIndex';
import { phrasePackForLanguage } from '../data/phrasebook';
import { climateForPlace } from '../data/climate'; // V7.50 real climate averages

interface PlaceDetailCardProps {
  place: Place;
  isLearned: boolean;
  onToggleLearned: (id: string) => void;
  onClose: () => void;
  onFocusGlobe: (place: Place) => void;
  onFocusCoords?: (
    lat: number,
    lng: number,
    label?: string,
    options?: { view?: CameraViewMode; durationMs?: number; markerMode?: 'beacon' | 'mountain' },
  ) => void;
  onSelectCity?: (city: CityRecord) => void;
  onStartPakistanJourney?: () => void;
}

const STATUS_STYLES: Record<RecognitionStatus, string> = {
  Recognized: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  'Partly Recognized': 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  Territory: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  'Special Administrative Region': 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
  Disputed: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  'Special Continent': 'bg-indigo-500/15 text-indigo-300 border-indigo-500/35',
};

export function PlaceDetailCard({
  place,
  isLearned,
  onToggleLearned,
  onClose,
  onFocusGlobe,
  onFocusCoords,
  onSelectCity,
  onStartPakistanJourney,
}: PlaceDetailCardProps) {
  const detail = placeDetailFor(place.id);
  // Single population selector: number, year, source and rank all agree.
  const selectedPop = selectedPopulation(place.id);
  const popDisplay = selectedPop
    ? selectedPop.value.toLocaleString()
    : place.id === 'antarctica'
      ? place.population
      : 'No verified data';

  const culture = cultureCardForPlace(place.id);
  const neighbours = getNeighbourPlaces(place.id);
  const phrasePack = phrasePackForLanguage(place.language);
  const climate = climateForPlace(place.id);
  const populationRank = populationRankFor(place.id);
  const popSublabel = selectedPop
    ? selectedPop.sourceLabel
    : place.id === 'antarctica'
      ? 'No permanent population — research stations only (about 1,000 in winter, up to 5,000 in summer)'
      : 'No verified count';

  return (
    <div
      data-testid="place-detail-card"
      className="rounded-2xl border border-slate-700/60 bg-[#0D142B] p-4 shadow-xl"
    >
      <div className="sticky top-0 z-20 -mx-4 -mt-4 flex items-start justify-between gap-3 bg-[#0A1024] px-4 pt-4 pb-3 shadow-lg /* V7.22 sticky opaque no overlap */">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-4xl leading-none select-none shrink-0" role="img" aria-label={`${place.name} flag`}>
            <PlaceFlag place={place} />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-xl font-bold text-white truncate">{place.name}</h3>
            <p className="text-xs text-slate-400">
              {place.continent} · <span className={STATUS_STYLES[place.status] + ' inline-block rounded px-1.5 py-0.5 text-[11px] font-medium border'}>{place.status}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${place.name} details`}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white transition-colors shrink-0"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <button onClick={()=>{const u=new SpeechSynthesisUtterance(place.name+'. Capital '+place.capital);u.lang='en-US';speechSynthesis.speak(u)}} className="mt-3 rounded-xl bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950">Pronounce Country</button><p className="mt-2 text-xs text-slate-300">Say it slowly: <strong className="text-white">{place.name.replace(/([aeiouy]+)/gi, '$1-').replace(/-$/,'')}</strong> · Short spelling: {place.name.split('').join('-')}</p><dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800/90 pt-3.5 text-sm">
        <div>
          <dt className="text-xs text-slate-400">Capital</dt>
          <dd className="font-medium text-white mt-0.5">{place.capital}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-400">Population</dt>
          <dd className="font-mono font-medium text-white tabular-nums mt-0.5">{popDisplay}</dd>
          <dd className="text-[10px] text-slate-400 mt-0.5 leading-snug">{popSublabel}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-400">Language</dt>
          <dd className="font-medium text-slate-200 mt-0.5">{place.language}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-400">Position</dt>
          <dd className="font-medium text-slate-200 mt-0.5">{Math.abs(place.lat).toFixed(1)}° {place.lat >= 0 ? 'N' : 'S'}, {Math.abs(place.lng).toFixed(1)}° {place.lng >= 0 ? 'E' : 'W'}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-400">Currency</dt>
          <dd className="font-medium text-slate-200 mt-0.5">{place.currency}</dd>
        </div>
      </dl>

      {place.funFact && (
        <div className="mt-3.5 rounded-xl border border-sky-500/25 bg-sky-500/10 p-3 text-xs leading-relaxed text-sky-100">
          <p className="font-semibold text-sky-300 mb-0.5">Quick Fact</p>
          <p>{place.funFact}</p>
        </div>
      )}

      {detail && (
        <section aria-label="Proper details" className="mt-3.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-50">
          <p className="font-semibold text-emerald-300 mb-1">Proper Details — snapshot checked {LEADER_SNAPSHOT_CHECKED} (not live)</p>
          <ul className="list-disc space-y-1 pl-4">
            <li>👥 Population: <strong className="text-white">{selectedPop ? `${selectedPop.value.toLocaleString()} people (${selectedPop.year})` : 'No permanent population — scientists at research stations only'}</strong></li>
            <li>📐 Total area: <strong className="text-white">{detail.areaKm2 !== null ? `${detail.areaKm2.toLocaleString()} km²` : 'No verified area'}</strong> (reported surface area, land + water — not land-only; Compare/True Size show land area from map shapes)</li>
            <li>💰 Expensive or cheap: <strong className="text-white">{detail.priceLevel !== null ? `price level ${detail.priceLevel.toFixed(2)} (USA = 1.00, ${detail.priceYear}) — ${detail.priceLevel > 1 ? 'more expensive than the USA' : detail.priceLevel < 0.5 ? 'much cheaper than the USA' : 'cheaper than the USA'}` : 'no verified price-level data for this place'}</strong></li>
            <li>🏛️ Leader (snapshot checked {LEADER_SNAPSHOT_CHECKED}, not live — leaders can change): <strong className="text-white">{detail.leader ? `${detail.leader} (${detail.leaderTitle})` : 'No leader — no government'}</strong></li>
            <li>⚖️ Government: <strong className="text-white">{detail.government}</strong></li>
            <li>🌍 Status: <strong className="text-white">{detail.statusNote}</strong></li>
            <li>🌡️ Climate (real 1991–2020 average over the whole country, World Bank/CRU — not live weather): <strong className="text-white">{climate ? `year average ${climate.annualMeanC}°C · warmest ${climate.warmestMonth} ${climate.warmestC}°C · coldest ${climate.coldestMonth} ${climate.coldestC}°C · Jan ${climate.monthlyC[0]}°C · Jul ${climate.monthlyC[6]}°C` : 'no verified climate average for this place yet — Temperature Mode shows a labelled estimate'}</strong></li>
            <li>🧭 Land neighbours: <strong className="text-white">{neighbours.length ? neighbours.map((n) => n.name).join(', ') : 'None — island or no land border'}</strong></li>
            {phrasePack ? <li>🗣️ Learn the language: <strong className="text-white">{phrasePack.name}</strong> — hello “{phrasePack.hello.text}” (say {phrasePack.hello.say}) in the Phrasebook{place.language.includes(',') ? ` (one of the languages listed for ${place.name}: ${place.language})` : ''}</li> : <li>🗣️ Learn the language: <strong className="text-white">no Phrasebook pack yet for {place.language}</strong> — nothing wrong is shown instead</li>}
          </ul>
        </section>
      )}

      <details className="mt-3.5 rounded-xl border border-slate-700 bg-slate-900/60 p-3 text-xs leading-relaxed text-slate-200"><summary className="cursor-pointer font-bold text-white">Learn Everything About {place.name}</summary><div className="mt-3 space-y-3"><section><h4 className="font-bold text-sky-300">Leaders and Politicians</h4><p>{detail?.leader ? `${detail.leader} was the ${detail.leaderTitle} in the snapshot checked ${LEADER_SNAPSHOT_CHECKED} (not live — leaders can change). Government: ${detail.government}.` : 'No leader and no government — research stations under the Antarctic Treaty.'}</p></section><section><h4 className="font-bold text-sky-300">Country History</h4><p>{place.funFact} Famous place: {culture?.landmark}. Full 1000-year history timeline is still being added place by place — nothing invented is shown.</p></section><section><h4 className="font-bold text-sky-300">People, Language and Culture</h4><p>Language: {place.language}. Capital: {place.capital}. Currency: {place.currency}.</p>{culture ? (<ul className="mt-1.5 list-disc space-y-1 pl-4"><li>🍽️ Famous food: <strong className="text-white">{culture.food}</strong> — {culture.foodNote}</li><li>🎉 Famous festival: <strong className="text-white">{culture.festival}</strong> — {culture.festivalNote}</li><li>🐾 Animal symbol: <strong className="text-white">{culture.animal}</strong></li><li>🏛️ Famous landmark: <strong className="text-white">{culture.landmark}</strong></li><li>👋 Greeting: <strong className="text-white">{culture.greeting}</strong> (say: {culture.greetingSay})</li></ul>) : (<p className="mt-1.5">Culture card loading…</p>)}</section><section><h4 className="font-bold text-sky-300">Small Facts and World Records</h4><p>{populationRank ? `Population rank: #${populationRank.rank} of ${populationRank.of} places with a count in EarthQuest (latest count per place, mostly 2025 — same count as above). ` : 'Population rank: no verified population count for this place yet. '}Hemisphere: {place.lat >= 0 ? 'Northern' : 'Southern'} and {place.lng >= 0 ? 'Eastern' : 'Western'}. </p><p>See Proper Details above for population, total area, price level, leader snapshot, government, status and neighbours. More records (rivers, mountains, sports, inventions) come in later verified packs.</p></section><section><h4 className="font-bold text-sky-300">Memory Hooks</h4><p>Flag <PlaceFlag place={place} /> · Name {place.name} · Capital {place.capital} · Continent {place.continent} · Language {place.language} · Currency {place.currency}. Position: {Math.abs(place.lat).toFixed(1)}° {place.lat >= 0 ? 'North' : 'South'}, {Math.abs(place.lng).toFixed(1)}° {place.lng >= 0 ? 'East' : 'West'}. Say the name, see the flag in the country center, tap Locate, then mark learned for your passport stamp.</p></section><section><h4 className="font-bold text-sky-300">Famous Places</h4><p>Capital: {place.capital}. Famous landmark: {culture?.landmark}. Famous food: {culture?.food}.</p></section></div></details>{place.whyHidden && (
        <div className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100">
          <p className="font-semibold text-amber-300 mb-1">Why it is {place.status.toLowerCase()}</p>
          <p>{place.whyHidden}</p>
          {place.sovereigntyNote && (
            <p className="mt-1.5 text-[11px] text-amber-200/80">{place.sovereigntyNote}</p>
          )}
        </div>
      )}

      {place.id === 'pakistan' && onStartPakistanJourney && (
        <button
          type="button"
          onClick={onStartPakistanJourney}
          data-testid="start-pakistan-journey-detail"
          className="mt-3.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2.5 text-sm font-bold text-emerald-200 hover:bg-emerald-500/30 transition-colors"
        >
          <Compass className="h-4 w-4 text-emerald-300" aria-hidden="true" />
          <span>Start Pakistan Journey</span>
        </button>
      )}

      <div className="mt-3.5 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onToggleLearned(place.id)}
          className={`flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
            isLearned
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
              : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
          }`}
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          <span>{isLearned ? 'Learned' : 'Mark Learned'}</span>
        </button>

        <button
          type="button"
          onClick={() => onFocusGlobe(place)}
          className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap"
        >
          <MapPin className="h-4 w-4 text-sky-400" aria-hidden="true" />
          <span>Locate</span>
        </button>
      </div>

      {place.id === 'pakistan' && (
        <PakistanReference onFocusCoords={onFocusCoords} onSelectCity={onSelectCity} />
      )}
    </div>
  );
}

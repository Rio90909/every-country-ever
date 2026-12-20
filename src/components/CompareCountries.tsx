import { PlaceFlag } from './PlaceFlag';
import { useMemo, useState } from 'react';
import { Place } from '../types/earthquest';
import { compareSide, compareVerdicts, CompareSide } from '../utils/compareCountries';

// Compare Countries (V7.27): pick any two of the 209 places and see them
// side by side — capital, continent, language, money, people, land area
// measured from the map shapes, neighbours, real 1991-2020 climate averages,
// hello, famous food and landmark. Missing data says "not yet" plainly.

const PRESETS: { label: string; a: string; b: string }[] = [
  { label: 'Pakistan vs India', a: 'pakistan', b: 'india' },
  { label: 'USA vs Canada', a: 'usa', b: 'canada' },
  { label: 'UK vs France', a: 'uk', b: 'france' },
  { label: 'Japan vs South Korea', a: 'japan', b: 'south_korea' },
];

function formatArea(side: CompareSide): string {
  return side.areaKm2
    ? `about ${Math.round(side.areaKm2).toLocaleString('en-US')} km²`
    : 'Not measured yet';
}

export function CompareCountries({ allPlaces }: { allPlaces: Place[] }) {
  const sorted = useMemo(
    () => [...allPlaces].sort((a, b) => a.name.localeCompare(b.name)),
    [allPlaces],
  );
  const [aId, setAId] = useState('pakistan');
  const [bId, setBId] = useState('india');
  const placeA = sorted.find((place) => place.id === aId) ?? sorted[0];
  const placeB = sorted.find((place) => place.id === bId) ?? sorted[1] ?? sorted[0];
  const sideA = useMemo(() => (placeA ? compareSide(placeA) : null), [placeA]);
  const sideB = useMemo(() => (placeB ? compareSide(placeB) : null), [placeB]);
  if (!sideA || !sideB) return null;

  const rows: { label: string; a: string; b: string }[] = [
    { label: '🏛️ Capital', a: sideA.place.capital, b: sideB.place.capital },
    { label: '🌍 Continent', a: sideA.place.continent, b: sideB.place.continent },
    { label: '🗣️ Language', a: sideA.place.language, b: sideB.place.language },
    { label: '💰 Money', a: sideA.place.currency, b: sideB.place.currency },
    { label: '👥 People (approx.)', a: sideA.place.population, b: sideB.place.population },
    { label: '📐 Land area (map shapes, land only)', a: formatArea(sideA), b: formatArea(sideB) },
    {
      label: '🧭 Land neighbours',
      a: sideA.neighbours.length
        ? `${sideA.neighbours.length}: ${sideA.neighbours.map((n) => n.name).join(', ')}`
        : 'None — island or ocean place',
      b: sideB.neighbours.length
        ? `${sideB.neighbours.length}: ${sideB.neighbours.map((n) => n.name).join(', ')}`
        : 'None — island or ocean place',
    },
    {
      label: '🌡️ Climate average 1991–2020',
      a: `Jan about ${sideA.januaryTempC}°C · Jul about ${sideA.julyTempC}°C`,
      b: `Jan about ${sideB.januaryTempC}°C · Jul about ${sideB.julyTempC}°C`,
    },
    { label: '👋 Hello', a: sideA.hello ?? 'Not in phrasebook yet', b: sideB.hello ?? 'Not in phrasebook yet' },
    { label: '🍽️ Famous food', a: sideA.famousFood ?? 'Culture card not yet', b: sideB.famousFood ?? 'Culture card not yet' },
    { label: '🏰 Famous landmark', a: sideA.famousLandmark ?? 'Culture card not yet', b: sideB.famousLandmark ?? 'Culture card not yet' },
  ];

  const picker = (
    label: string,
    value: string,
    onChange: (id: string) => void,
  ) => (
    <label className="block">
      <span className="text-[11px] font-bold uppercase tracking-wide text-teal-300">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-sm font-semibold text-white"
      >
        {sorted.map((place) => (
          <option key={place.id} value={place.id}>
            <PlaceFlag place={place} /> {place.name}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="rounded-2xl border border-teal-400/30 bg-teal-400/10 p-4">
      <h3 className="font-display text-lg font-bold text-white">⚖️ Compare Countries</h3>
      <p className="mt-1 text-xs text-slate-300">
        Pick any two places and see them side by side. Land area is measured from the map
        shapes, temperature is the real 1991–2020 country climate average (whole land, not live weather), and anything not in
        EarthQuest yet says so honestly.
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setAId(preset.a);
              setBId(preset.b);
            }}
            className="min-h-[38px] rounded-xl border border-teal-500/40 bg-teal-500/10 px-3 text-xs font-bold text-teal-200"
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setAId(bId);
            setBId(aId);
          }}
          className="min-h-[38px] rounded-xl border border-slate-600 bg-slate-900/70 px-3 text-xs font-bold text-slate-200"
        >
          ⇄ Swap
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {picker('First place', sideA.place.id, setAId)}
        {picker('Second place', sideB.place.id, setBId)}
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border border-slate-700 bg-slate-950/60">
        <div className="grid grid-cols-[86px_1fr_1fr] gap-2 border-b border-slate-800 bg-slate-900/80 p-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wide text-teal-300">Compare</span>
          <span className="text-sm font-bold text-white">
            <PlaceFlag place={sideA.place} /> {sideA.place.name}
          </span>
          <span className="text-sm font-bold text-white">
            <PlaceFlag place={sideB.place} /> {sideB.place.name}
          </span>
        </div>
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-[86px_1fr_1fr] gap-2 border-b border-slate-800/70 p-2.5 last:border-b-0"
          >
            <span className="text-[11px] font-bold uppercase tracking-wide text-teal-300">
              {row.label}
            </span>
            <span className="text-xs font-semibold text-slate-100">{row.a}</span>
            <span className="text-xs font-semibold text-slate-100">{row.b}</span>
          </div>
        ))}
      </div>

      <div className="mt-3 rounded-xl border border-teal-400/40 bg-teal-400/10 p-3">
        <p className="text-[11px] font-bold uppercase tracking-wide text-teal-300">
          What we learn
        </p>
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs font-semibold text-teal-50">
          {compareVerdicts(sideA, sideB).map((verdict) => (
            <li key={verdict}>{verdict}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

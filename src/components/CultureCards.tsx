import { useMemo, useState } from 'react';
import { CULTURE_CARDS, cultureCardForPlace } from '../data/culture';
import { Place } from '../types/earthquest';

// Culture Cards (V7.13): pick a place and see its famous food, festival,
// animal symbol, landmark and greeting. Only the first verified batch of
// places has cards; the rest say so plainly instead of showing invented
// facts. The same card also appears inside each place's detail card.

interface CultureCardsProps {
  allPlaces: Place[];
}

export function CultureCards({ allPlaces }: CultureCardsProps) {
  const sorted = useMemo(
    () => [...allPlaces].sort((a, b) => a.name.localeCompare(b.name)),
    [allPlaces],
  );
  const [placeId, setPlaceId] = useState('pakistan');
  const place = sorted.find((item) => item.id === placeId) ?? sorted[0];
  const card = place ? cultureCardForPlace(place.id) : null;

  const rows = card
    ? [
        { label: '🍽️ Famous food', value: card.food, note: card.foodNote },
        { label: '🎉 Famous festival', value: card.festival, note: card.festivalNote },
        { label: '🐾 Animal symbol', value: card.animal, note: '' },
        { label: '🏛️ Famous landmark', value: card.landmark, note: '' },
        { label: '👋 Greeting', value: card.greeting, note: `Say: ${card.greetingSay}` },
      ]
    : [];

  return (
    <div className="rounded-2xl border border-rose-400/30 bg-rose-400/10 p-4">
      <h3 className="font-display text-lg font-bold text-white">🎭 Culture Cards</h3>
      <p className="mt-1 text-xs text-slate-300">
        Food, festival, animal, landmark and greeting for a place. First verified batch:{' '}
        {CULTURE_CARDS.length} of {allPlaces.length} places — more batches come in later
        updates, and places without a card yet say so honestly.
      </p>

      <label className="mt-3 block text-[11px] font-bold uppercase tracking-wide text-rose-300">
        Choose a place
      </label>
      <select
        value={place?.id ?? ''}
        onChange={(event) => setPlaceId(event.target.value)}
        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-sm font-semibold text-white"
      >
        {sorted.map((item) => (
          <option key={item.id} value={item.id}>
            {item.flag} {item.name}
            {cultureCardForPlace(item.id) ? ' 🎭' : ''}
          </option>
        ))}
      </select>

      {place && !card && (
        <p className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 p-2.5 text-xs text-amber-100">
          {place.flag} {place.name} does not have a culture card yet, so nothing invented is
          shown here. Places with 🎭 in the list have a verified card.
        </p>
      )}

      {place && card && (
        <div className="mt-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
          <p className="text-sm font-bold text-white">
            {place.flag} {place.name} — culture card
          </p>
          <div className="mt-2 grid gap-2">
            {rows.map((row) => (
              <div
                key={row.label}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5"
              >
                <p className="text-[11px] font-bold uppercase tracking-wide text-rose-300">
                  {row.label}
                </p>
                <p className="text-sm font-bold text-white">{row.value}</p>
                {row.note && <p className="text-xs text-slate-300">{row.note}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

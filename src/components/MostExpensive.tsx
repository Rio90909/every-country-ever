import { PlaceFlag } from './PlaceFlag';
import { Place } from '../types/earthquest';
import { PLACE_DETAIL, mostExpensive } from '../data/placeDetail';

// Most Expensive (V7.33): price level = how expensive everyday prices are
// compared with the USA (USA = 1.00), World Bank PPP / market exchange
// ratio, mostly 2025. Places without verified data are listed honestly.
export function MostExpensive({ allPlaces }: { allPlaces: Place[] }) {
  const byId = new Map(allPlaces.map((p) => [p.id, p]));
  const top = mostExpensive(20);
  const cheapest = mostExpensive(1000).slice(-10).reverse();
  const withData = Object.values(PLACE_DETAIL).filter((d) => d.priceLevel !== null).length;
  const row = (id: string, rank: number) => {
    const place = byId.get(id);
    const d = PLACE_DETAIL[id];
    if (!place || !d) return null;
    return (
      <li key={id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
        <span className="text-sm font-semibold text-white">{rank}. <PlaceFlag place={place} /> {place.name}</span>
        <span className="text-xs font-bold text-amber-200">{d.priceLevel?.toFixed(2)} <span className="font-normal text-slate-400">({d.priceYear})</span></span>
      </li>
    );
  };
  return (
    <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4">
      <h3 className="font-display text-lg font-bold text-white">💰 Most Expensive Countries</h3>
      <p className="mt-1 text-xs text-slate-300">
        Price level compared with the USA (USA = 1.00). Higher means everyday things cost more.
        World Bank data, mostly 2025, for {withData} of {allPlaces.length} places — the rest have
        no verified price data, so nothing is invented for them.
      </p>
      <ol className="mt-3 space-y-1.5">{top.map((e, i) => row(e.id, i + 1))}</ol>
      <h4 className="mt-4 text-sm font-bold text-white">Cheapest 10</h4>
      <ol className="mt-2 space-y-1.5">{cheapest.map((e, i) => row(e.id, i + 1))}</ol>
    </div>
  );
}

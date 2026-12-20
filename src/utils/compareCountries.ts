import { Place } from '../types/earthquest';
import { getBorderDistance, getNeighbourPlaces, getPlaceAreaKm2 } from '../data/geoIndex';
import { placeTempC } from '../data/climate'; // V7.50 real climate averages
import { cultureCardForPlace } from '../data/culture';
import { phrasePackForLanguage } from '../data/phrasebook';

// Compare Countries (V7.27, big-list #13): side-by-side facts built only
// from data already verified inside EarthQuest — place fields, measured
// map geometry area, neighbour graph, real 1991-2020 country climate
// averages (estimate only where no real data), culture and phrasebook. Anything
// missing says so plainly instead of inventing a number.

export function parsePopulationApprox(value: string): number | null {
  const match = value.replace(/,/g, '').match(/([\d.]+)\s*([KMB])\b/i);
  if (!match) return null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount)) return null;
  const unit = match[2].toUpperCase();
  return amount * (unit === 'B' ? 1_000_000_000 : unit === 'M' ? 1_000_000 : 1_000);
}

export interface CompareSide {
  place: Place;
  areaKm2: number | null;
  populationApprox: number | null;
  neighbours: Place[];
  januaryTempC: number;
  julyTempC: number;
  hello: string | null;
  famousFood: string | null;
  famousLandmark: string | null;
}

export function compareSide(place: Place): CompareSide {
  const card = cultureCardForPlace(place.id);
  const pack = phrasePackForLanguage(place.language);
  return {
    place,
    areaKm2: getPlaceAreaKm2(place.id),
    populationApprox: parsePopulationApprox(place.population),
    neighbours: getNeighbourPlaces(place.id),
    januaryTempC: Math.round(placeTempC(place, 0).tempC),
    julyTempC: Math.round(placeTempC(place, 6).tempC),
    hello: pack ? `${pack.hello.text} (say: ${pack.hello.say})` : null,
    famousFood: card ? card.food : null,
    famousLandmark: card ? card.landmark : null,
  };
}

export function compareVerdicts(a: CompareSide, b: CompareSide): string[] {
  const verdicts: string[] = [];
  if (a.place.id === b.place.id) {
    return ['Pick two different places to compare them.'];
  }
  if (a.areaKm2 && b.areaKm2) {
    const bigger = a.areaKm2 >= b.areaKm2 ? a : b;
    const smaller = bigger === a ? b : a;
    const ratio = bigger.areaKm2! / smaller.areaKm2!;
    verdicts.push(
      ratio < 1.05
        ? `${a.place.name} and ${b.place.name} are almost the same land size.`
        : `${bigger.place.name} is about ${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}× bigger in land area than ${smaller.place.name}.`,
    );
  } else {
    verdicts.push('Land area is not measured for one of these places yet, so no size winner is claimed.');
  }
  if (a.populationApprox && b.populationApprox) {
    const more = a.populationApprox >= b.populationApprox ? a : b;
    const fewer = more === a ? b : a;
    verdicts.push(
      `${more.place.name} has more people (about ${more.place.population.replace('~', '')}) than ${fewer.place.name} (about ${fewer.place.population.replace('~', '')}).`,
    );
  }
  verdicts.push(
    a.place.continent === b.place.continent
      ? `Both are in ${a.place.continent}.`
      : `${a.place.name} is in ${a.place.continent}; ${b.place.name} is in ${b.place.continent}.`,
  );
  const sharedLanguage = a.place.language
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .some((lang) => b.place.language.toLowerCase().includes(lang));
  verdicts.push(
    sharedLanguage
      ? 'They share a language in their language list.'
      : 'Their listed languages are different.',
  );
  const distance = getBorderDistance(a.place.id, b.place.id);
  if (distance === 1) {
    verdicts.push('They share a land border — neighbours!');
  } else if (distance !== null && distance > 1) {
    verdicts.push(
      `Walking only across land borders, you cross ${distance} borders to travel from ${a.place.name} to ${b.place.name}.`,
    );
  } else {
    verdicts.push('There is no land-border-only route between them (sea or ocean is in the way).');
  }
  return verdicts;
}

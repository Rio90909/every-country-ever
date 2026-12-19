// V7.34: five hidden places have no Unicode flag emoji; they render custom
// SVG flags (components/PlaceFlag.tsx) and never a parent country's flag.
export const CUSTOM_FLAG_IDS = new Set([
  'somaliland',
  'northern_cyprus',
  'abkhazia',
  'south_ossetia',
  'transnistria',
]);

export interface FlagPlace {
  id: string;
  flag: string;
  name?: string;
}

/** Text contexts (canvas labels, joined strings): never a parent flag. */
export function flagText(place: FlagPlace): string {
  return CUSTOM_FLAG_IDS.has(place.id) ? '' : `${place.flag} `;
}

/**
 * Seasonal temperature estimate for learning, not live weather.
 * Fallback only for the 7 places with no real 1991-2020 country climate
 * average in climate.ts (V7.50). Model: latitude + month solar season,
 * calibrated so London/Reykjavik/Sydney-style latitudes land near their
 * real normals instead of far too cold. Northern and southern hemispheres
 * reverse, equator stays warm, poles stay cold. UI must label estimate.
 */
export const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export function estimateSeasonalTempC(lat: number, month: number): number {
  const m = Math.min(11, Math.max(0, Math.round(month)));
  // Solar declination peaks around June solstice, lowest December.
  const season = Math.cos(((m - 5.7) / 12) * Math.PI * 2); // +1 near June, -1 near December
  const hemisphereSeason = lat >= 0 ? season : -season;
  const base = 27.5 - Math.abs(lat) * 0.28;
  const seasonalSwing = Math.min(10, Math.abs(lat) * 0.18) * hemisphereSeason;
  const polarPenalty = Math.max(0, Math.abs(lat) - 60) * 0.9 + Math.max(0, Math.abs(lat) - 75) * 1.2;
  return Math.round(base + seasonalSwing - polarPenalty);
}
/** Neutral gray for land with no temperature estimate — never a hot/cold colour. */
export const TEMPERATURE_MISSING_COLOR = '#64748b';
export function temperatureColor(tempC: number | null | undefined): string {
  if (tempC === null || tempC === undefined || !Number.isFinite(tempC)) {
    return TEMPERATURE_MISSING_COLOR;
  }
  if (tempC >= 30) return '#dc2626';
  if (tempC >= 24) return '#f97316';
  if (tempC >= 17) return '#facc15';
  if (tempC >= 9) return '#84cc16';
  if (tempC >= 0) return '#38bdf8';
  if (tempC >= -12) return '#2563eb';
  return '#e0f2fe';
}
export const TEMPERATURE_BINS = [
  { label: '30°C+ very hot', color: '#dc2626' },
  { label: '24–29°C hot', color: '#f97316' },
  { label: '17–23°C warm', color: '#facc15' },
  { label: '9–16°C cool', color: '#84cc16' },
  { label: '0–8°C cold', color: '#38bdf8' },
  { label: '-12 to -1°C freezing', color: '#2563eb' },
  { label: 'Below -12°C polar cold', color: '#e0f2fe' },
  { label: 'No estimate (neutral gray)', color: TEMPERATURE_MISSING_COLOR },
];

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OLD_COUNTRIES, TIMELINE_MILESTONES, searchOldCountries } from '../data/history';

// V7.52 Settings Reset: old countries 10 -> 30, timeline 9 -> 19 milestones,
// old-country search. Dates web-checked 2026-12-20 (empire date lists).

test('V7.51 old countries: 30 unique, complete, sane years and coords', () => {
  assert.equal(OLD_COUNTRIES.length, 30);
  assert.equal(new Set(OLD_COUNTRIES.map((c) => c.id)).size, 30);
  assert.equal(new Set(OLD_COUNTRIES.map((c) => c.name)).size, 30);
  for (const c of OLD_COUNTRIES) {
    assert.ok(c.startYear < c.endYear, c.id);
    assert.ok(c.name && c.era && c.region && c.capital && c.fact.length > 30, c.id);
    assert.ok(Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180, c.id);
  }
  // All except the 2 ancient bonuses overlap Rio's last-1000-years window.
  const ancient = OLD_COUNTRIES.filter((c) => c.endYear < 1026).map((c) => c.id).sort();
  assert.deepEqual(ancient, ['akkadian', 'sumer']);
});

test('V7.51 known dates: Mongol, Inca, Qing, Austria-Hungary, South Vietnam', () => {
  const by = (id: string) => OLD_COUNTRIES.find((c) => c.id === id)!;
  assert.deepEqual([by('mongol').startYear, by('mongol').endYear], [1206, 1368]);
  assert.deepEqual([by('inca').startYear, by('inca').endYear], [1438, 1533]);
  assert.deepEqual([by('qing').startYear, by('qing').endYear], [1644, 1912]);
  assert.deepEqual([by('austria_hungary').startYear, by('austria_hungary').endYear], [1867, 1918]);
  assert.deepEqual([by('south_vietnam').startYear, by('south_vietnam').endYear], [1955, 1975]);
  assert.deepEqual([by('byzantine').startYear, by('byzantine').endYear], [330, 1453]);
});

test('V7.51 timeline: 19 milestones, sorted, inside 1026-2026', () => {
  assert.equal(TIMELINE_MILESTONES.length, 19);
  const years = TIMELINE_MILESTONES.map((m) => m.year);
  assert.deepEqual(years, [...years].sort((a, b) => a - b));
  assert.equal(new Set(years).size, 19);
  assert.ok(years[0] === 1026 && years[years.length - 1] === 2026);
  for (const y of [1279, 1347, 1507, 1804, 1868, 1885, 1918, 1945, 1960, 1989]) {
    assert.ok(years.includes(y), String(y));
  }
});

test('V7.51 search + wiring: name/region/capital, empty query, badge once', () => {
  assert.equal(searchOldCountries('').length, 30);
  assert.ok(searchOldCountries('mongol').some((c) => c.id === 'mongol'));
  assert.ok(searchOldCountries('africa').length >= 4);
  assert.ok(searchOldCountries('vienna').some((c) => c.id === 'austria_hungary'));
  assert.equal(searchOldCountries('zzzznope').length, 0);
  const view = readFileSync(new URL('../components/HistoryView.tsx', import.meta.url), 'utf8');
  assert.ok(view.includes('searchOldCountries(oldQuery)'));
  assert.ok(view.includes('TIMELINE_MILESTONES.map((m) => m.year)'));
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(hud.split('V7.52 Settings Reset').length - 1, 1);
});

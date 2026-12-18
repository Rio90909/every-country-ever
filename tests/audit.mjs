import { auditGeoIndex } from '../src/data/geoIndex.ts';
import { COUNTRIES } from '../src/data/countries.ts';
import { HIDDEN_PLACES, SPECIAL_PLACES } from '../src/data/hiddenPlaces.ts';
import { POPULATION_RECORDS as p } from '../src/data/population.ts';
import { STARTER_CITIES as c } from '../src/data/cities.ts';
import * as h from '../src/data/history.ts';
import { PAKISTAN_JOURNEY as j } from '../src/data/pakistanJourneyData.ts';
import atlas from 'world-atlas/countries-110m.json' with { type: 'json' };
console.log(
  auditGeoIndex(),
  COUNTRIES.length,
  HIDDEN_PLACES.length,
  SPECIAL_PLACES.map((x) => x.id),
  p.filter((x) => Number.isFinite(x.value)).length,
  p.length,
  c.length,
  c.filter((x) => x.placeId === 'pakistan').length,
  c.filter((x) => x.roles.includes('national-capital')).length,
  c.filter((x) => x.verification === 'verified').length,
  Object.values(h).map((x) => x.length),
  j.steps.length,
  j.questions.length,
  atlas.objects.countries.geometries.length,
);

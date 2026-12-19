// Guided Travel Journeys (V7.11): short routes Rio can walk stop by stop.
// Every stop is a real place id from the registry; the story line is travel
// narration only — capitals, languages, currencies and facts shown on the
// stop card come from the place data itself, never invented here.

export interface Journey {
  id: string;
  title: string;
  emoji: string;
  intro: string;
  stops: { placeId: string; story: string }[];
}

export const JOURNEYS: Journey[] = [
  {
    id: 'silk-road',
    title: 'Silk Road East',
    emoji: '🐫',
    intro: 'Follow the old trade road from Türkiye across Central Asia to China.',
    stops: [
      { placeId: 'turkey', story: 'We start where Europe meets Asia, the western gate of the Silk Road.' },
      { placeId: 'iran', story: 'East into Persia, land of ancient cities and caravan stops.' },
      { placeId: 'turkmenistan', story: 'Across the desert toward the old oasis towns.' },
      { placeId: 'uzbekistan', story: 'Samarkand and Bukhara — the heart of the Silk Road.' },
      { placeId: 'china', story: 'The road ends in China, where the silk first came from.' },
    ],
  },
  {
    id: 'europe-capitals',
    title: 'Europe Capitals Trail',
    emoji: '🏰',
    intro: 'Five famous capitals in one west-to-east walk across Europe.',
    stops: [
      { placeId: 'portugal', story: 'Begin by the Atlantic Ocean in Lisbon country.' },
      { placeId: 'spain', story: 'Cross into Spain, the next stop east.' },
      { placeId: 'france', story: 'Over the mountains into France.' },
      { placeId: 'germany', story: 'Continue east into Germany.' },
      { placeId: 'poland', story: 'Finish in Poland, gateway to Eastern Europe.' },
    ],
  },
  {
    id: 'africa-trail',
    title: 'Africa North to South',
    emoji: '🦁',
    intro: 'From the pyramids of Egypt down to the tip of South Africa.',
    stops: [
      { placeId: 'egypt', story: 'Start beside the River Nile and the pyramids.' },
      { placeId: 'kenya', story: 'Fly south to the savanna and safari country.' },
      { placeId: 'tanzania', story: 'Next door: Kilimanjaro and the Serengeti.' },
      { placeId: 'zambia', story: 'Victoria Falls country, deep in the south.' },
      { placeId: 'south_africa', story: 'End of the road at the southern tip of Africa.' },
    ],
  },
  {
    id: 'andes',
    title: 'Andes Mountain Journey',
    emoji: '⛰️',
    intro: 'Ride the longest mountain range on Earth, north to south.',
    stops: [
      { placeId: 'colombia', story: 'The Andes begin here in the north.' },
      { placeId: 'ecuador', story: 'Cross the equator high in the mountains.' },
      { placeId: 'peru', story: 'Machu Picchu hides in these peaks.' },
      { placeId: 'bolivia', story: 'The highest capital city in the world is here.' },
      { placeId: 'chile', story: 'The long thin country where the Andes run to the sea.' },
    ],
  },
  {
    id: 'asia-islands',
    title: 'Asia Island Hop',
    emoji: '🏝️',
    intro: 'Warm seas, islands and busy ports across Southeast Asia.',
    stops: [
      { placeId: 'thailand', story: 'Start in Thailand, famous for its islands and temples.' },
      { placeId: 'malaysia', story: 'South down the peninsula into Malaysia.' },
      { placeId: 'singapore', story: 'The tiny city-country at the tip.' },
      { placeId: 'indonesia', story: 'The biggest island country on Earth.' },
      { placeId: 'philippines', story: 'Finish among thousands of Philippine islands.' },
    ],
  },
  {
    id: 'oceania-voyage',
    title: 'Oceania Voyage',
    emoji: '⛵',
    intro: 'Sail the Pacific from Australia to New Zealand.',
    stops: [
      { placeId: 'australia', story: 'Begin in the land down under.' },
      { placeId: 'papua_new_guinea', story: 'North to one of the most diverse countries on Earth.' },
      { placeId: 'solomon_islands', story: 'East across the Pacific island chains.' },
      { placeId: 'fiji', story: 'Fiji, the friendly islands.' },
      { placeId: 'new_zealand', story: 'Finish in New Zealand, last big land of the voyage.' },
    ],
  },
  {
    id: 'hidden-trail',
    title: 'Hidden Places Trail',
    emoji: '🕵️',
    intro: 'Places most people cannot find on a map — Rio’s special trail.',
    stops: [
      { placeId: 'greenland', story: 'The giant ice island that is not its own country.' },
      { placeId: 'gibraltar', story: 'The famous rock at the gate of the Mediterranean.' },
      { placeId: 'northern_cyprus', story: 'The half of Cyprus few maps label clearly.' },
      { placeId: 'somaliland', story: 'A place that runs itself but the world has not recognised.' },
      { placeId: 'taiwan', story: 'Finish in Taiwan, known by everyone, recognised by few.' },
    ],
  },
];

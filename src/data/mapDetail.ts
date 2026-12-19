// V7.24 Clear Map 7 detail overlay.
// Curated simplified real-world lake outlines and small-island land points.
// These are visibility aids at globe scale: island dots are honestly
// exaggerated, lake polygons are simplified, coordinates are real places.
export const VATICAN_CENTER = { lat: 41.9022, lng: 12.4539 } as const;
export const VATICAN_OUTLINE: number[][] = [ // V7.24 irregular territory outline, not generic hexagon
  [12.4415,41.9055],[12.4460,41.9075],[12.4515,41.9085],[12.4565,41.9065],[12.4590,41.9035],[12.4575,41.9005],[12.4540,41.8985],[12.4490,41.8975],[12.4445,41.8990],[12.4410,41.9020],[12.4415,41.9055],
];

export interface LakePolygon { name: string; ring: number[][] }
// [lng,lat] simplified shorelines for lakes missing/understated in country
// polygons (country geometry often fills lakes as land).
export const LAKE_POLYGONS: LakePolygon[] = [
  {name:'Lake Victoria',ring:[[31.8,-0.2],[32.8,-0.1],[33.9,-0.4],[34.0,-1.2],[33.5,-2.2],[32.6,-2.9],[31.7,-2.7],[31.6,-1.4],[31.8,-0.2]]},
  {name:'Lake Geneva',ring:[[5.82,46.08],[6.15,46.28],[6.55,46.52],[7.02,46.72],[7.42,46.62],[7.28,46.38],[6.75,46.22],[6.12,45.98],[5.82,46.08]]}, // V7.22 Geneva enlarged crescent, correct SW-NE order
  {name:'Lake Superior',ring:[[-92.2,46.8],[-91.8,47.0],[-90.8,46.9],[-89.8,46.9],[-88.9,46.8],[-88.0,46.9],[-87.0,46.9],[-86.0,46.8],[-85.0,46.9],[-84.6,46.6],[-84.8,46.4],[-85.6,46.5],[-86.5,46.6],[-87.5,46.8],[-88.5,46.7],[-89.6,46.8],[-90.7,46.8],[-91.7,46.7],[-92.2,46.8]]}, // V7.23 Great Lakes polygon detail
  {name:'Lake Michigan',ring:[[-87.0,45.9],[-86.6,45.8],[-86.2,45.2],[-86.1,44.5],[-86.3,43.7],[-86.6,42.8],[-87.0,41.7],[-87.6,41.8],[-87.9,42.6],[-88.0,43.5],[-87.9,44.4],[-87.6,45.3],[-87.2,45.8],[-87.0,45.9]]},
  {name:'Lake Huron',ring:[[-84.6,46.4],[-83.8,46.3],[-82.8,46.1],[-82.0,45.8],[-81.6,45.2],[-81.8,44.6],[-82.1,43.9],[-82.4,43.0],[-82.9,43.2],[-83.5,43.8],[-84.0,44.5],[-84.4,45.3],[-84.6,46.0],[-84.6,46.4]]},
  {name:'Lake Erie',ring:[[-83.5,42.3],[-82.8,42.4],[-82.0,42.5],[-81.2,42.6],[-80.4,42.6],[-79.7,42.8],[-78.9,42.9],[-79.0,42.6],[-79.8,42.3],[-80.7,42.1],[-81.7,41.8],[-82.7,41.7],[-83.3,41.9],[-83.5,42.3]]}, // V7.23 Erie separate detailed, Niagara gap
  {name:'Lake Ontario',ring:[[-79.9,43.6],[-79.2,43.7],[-78.3,43.8],[-77.3,43.9],[-76.5,43.9],[-76.1,43.7],[-76.6,43.4],[-77.5,43.3],[-78.6,43.2],[-79.5,43.3],[-79.9,43.6]]}, // V7.23 Ontario separate detailed
  {name:'Lake Tanganyika',ring:[[29.2,-3.4],[29.6,-4.5],[29.7,-6.0],[29.5,-7.5],[29.8,-8.8],[30.3,-8.7],[30.1,-6.5],[29.8,-4.8],[29.2,-3.4]]},
  {name:'Lake Malawi',ring:[[34.2,-9.6],[34.8,-10.5],[35.0,-12.0],[34.9,-13.8],[34.6,-14.5],[34.4,-12.5],[34.1,-10.8],[34.2,-9.6]]},
  {name:'Lake Chad',ring:[[13.8,12.8],[14.8,12.9],[15.2,12.4],[14.6,11.9],[13.7,12.2],[13.8,12.8]]},
  {name:'Lake Baikal',ring:[[103.8,53.5],[105.5,54.0],[107.5,55.0],[109.5,56.5],[109.8,57.2],[108.0,55.8],[106.0,54.5],[104.5,53.2],[103.8,53.5]]},
  {name:'Great Bear Lake',ring:[[-121,66.3],[-118.5,66.6],[-116.5,66.0],[-118,65.3],[-120.5,65.4],[-121,66.3]]},
  {name:'Great Slave Lake',ring:[[-114.5,62.2],[-111.5,62.6],[-109.5,62.3],[-111,61.6],[-114,61.5],[-114.5,62.2]]},
  {name:'Lake Winnipeg',ring:[[-98.2,53.8],[-97.2,54.5],[-96.8,52.8],[-97.3,51.0],[-98.0,51.8],[-98.2,53.8]]},
  {name:'Lake Titicaca',ring:[[-70.0,-15.4],[-69.2,-15.6],[-69.0,-16.2],[-69.7,-16.5],[-70.1,-16.0],[-70.0,-15.4]]},
  {name:'Lake Balaton',ring:[[17.3,46.75],[18.0,46.9],[18.2,46.85],[17.7,46.75],[17.3,46.75]]},
  {name:'Lake Ohrid',ring:[[20.65,41.15],[20.85,41.15],[20.8,40.9],[20.65,40.95],[20.65,41.15]]},
  {name:'Lake Constance',ring:[[9.0,47.6],[9.6,47.65],[9.7,47.55],[9.2,47.5],[9.0,47.6]]},
  {name:'Lake Ladoga',ring:[[30.5,60.8],[31.8,61.3],[32.8,61.0],[31.5,60.2],[30.3,60.2],[30.5,60.8]]},
  {name:'Lake Onega',ring:[[34.5,62.0],[35.8,62.5],[36.3,61.8],[35.2,61.2],[34.4,61.5],[34.5,62.0]]},
  {name:'Lake Turkana',ring:[[36.2,5.0],[36.8,4.6],[36.9,3.8],[36.5,3.2],[36.1,4.0],[36.2,5.0]]},
  {name:'Lake Tana',ring:[[37.0,12.0],[37.5,12.0],[37.5,11.6],[37.0,11.6],[37.0,12.0]]},
  {name:'Great Salt Lake',ring:[[-113.0,41.7],[-112.2,41.8],[-112.1,40.9],[-112.9,40.9],[-113.0,41.7]]},
  {name:'Lake Eyre',ring:[[137.2,-28.4],[137.8,-28.6],[137.7,-29.3],[137.2,-29.2],[137.2,-28.4]]},
  {name:'Lake Taupo',ring:[[175.7,-38.7],[176.0,-38.75],[175.95,-38.95],[175.7,-38.9],[175.7,-38.7]]},
  {name:'Lake Nicaragua',ring:[[-85.8,11.8],[-84.8,11.9],[-84.7,11.1],[-85.6,11.0],[-85.8,11.8]]},
  {name:'Lake Maracaibo',ring:[[-71.8,10.6],[-71.2,10.5],[-71.4,9.4],[-71.9,9.5],[-71.8,10.6]]},
  {name:'Aral Sea remnant',ring:[[58.8,45.8],[60.5,46.2],[61.5,45.6],[60.0,45.0],[58.9,45.2],[58.8,45.8]]},
];

export interface IslandLandDot { placeId: string; name: string; lat: number; lng: number; r: number }
// Real island locations; r is degrees radius exaggerated for globe visibility.
export const SMALL_ISLAND_LAND: IslandLandDot[] = [
  // Seychelles
  {placeId:'seychelles',name:'Mahe',lat:-4.68,lng:55.48,r:.10},{placeId:'seychelles',name:'Praslin',lat:-4.33,lng:55.74,r:.075},{placeId:'seychelles',name:'La Digue',lat:-4.36,lng:55.83,r:.05},{placeId:'seychelles',name:'Aldabra',lat:-9.42,lng:46.42,r:.08},
  // Bahamas chain
  {placeId:'bahamas',name:'Grand Bahama',lat:26.65,lng:-78.55,r:.22},{placeId:'bahamas',name:'Abaco',lat:26.45,lng:-77.1,r:.2},{placeId:'bahamas',name:'New Providence',lat:25.05,lng:-77.35,r:.18},{placeId:'bahamas',name:'Eleuthera',lat:25.15,lng:-76.15,r:.18},{placeId:'bahamas',name:'Andros',lat:24.7,lng:-77.95,r:.24},{placeId:'bahamas',name:'Exuma',lat:23.6,lng:-75.9,r:.18},{placeId:'bahamas',name:'Long Island Bahamas',lat:23.25,lng:-75.15,r:.17},{placeId:'bahamas',name:'Inagua',lat:21.05,lng:-73.3,r:.18},
  // Lesser Antilles / Caribbean small
  {placeId:'antigua_and_barbuda',name:'Antigua',lat:17.12,lng:-61.8,r:.11},{placeId:'antigua_and_barbuda',name:'Barbuda',lat:17.63,lng:-61.82,r:.13},{placeId:'saint_kitts_and_nevis',name:'Saint Kitts',lat:17.33,lng:-62.75,r:.13},{placeId:'saint_kitts_and_nevis',name:'Nevis',lat:17.15,lng:-62.58,r:.11},{placeId:'dominica',name:'Dominica',lat:15.42,lng:-61.37,r:.10},{placeId:'saint_lucia',name:'Saint Lucia',lat:13.91,lng:-60.98,r:.10},{placeId:'barbados',name:'Barbados',lat:13.19,lng:-59.54,r:.10},{placeId:'saint_vincent_and_the_grenadines',name:'Saint Vincent',lat:13.25,lng:-61.2,r:.14},{placeId:'grenada',name:'Grenada',lat:12.12,lng:-61.68,r:.10},{placeId:'trinidad_and_tobago',name:'Tobago',lat:11.25,lng:-60.68,r:.13},
  // Pacific
  {placeId:'samoa',name:'Upolu',lat:-13.92,lng:-171.75,r:.2},{placeId:'samoa',name:'Savaii',lat:-13.62,lng:-172.42,r:.22},{placeId:'tonga',name:'Tongatapu',lat:-21.18,lng:-175.18,r:.17},{placeId:'tonga',name:'Vavau',lat:-18.65,lng:-173.98,r:.15},{placeId:'tonga',name:'Haapai',lat:-19.8,lng:-174.35,r:.14},{placeId:'fiji',name:'Viti Levu',lat:-17.8,lng:178.0,r:.26},{placeId:'fiji',name:'Vanua Levu',lat:-16.6,lng:179.3,r:.24},{placeId:'vanuatu',name:'Efate',lat:-17.7,lng:168.45,r:.18},{placeId:'vanuatu',name:'Espiritu Santo',lat:-15.4,lng:166.9,r:.22},{placeId:'solomon_islands',name:'Guadalcanal',lat:-9.6,lng:160.05,r:.24},{placeId:'solomon_islands',name:'Malaita',lat:-9.0,lng:161.0,r:.2},{placeId:'kiribati',name:'Tarawa',lat:1.43,lng:173.0,r:.16},{placeId:'nauru',name:'Nauru',lat:-0.52,lng:166.92,r:.16},{placeId:'tuvalu',name:'Funafuti',lat:-8.52,lng:179.2,r:.15},{placeId:'palau',name:'Babeldaob',lat:7.55,lng:134.58,r:.17},{placeId:'micronesia',name:'Pohnpei',lat:6.9,lng:158.22,r:.17},{placeId:'marshall_islands',name:'Majuro',lat:7.12,lng:171.27,r:.16},
  // Maldives atolls north-south chain
  {placeId:'maldives',name:'Haa Alifu',lat:6.9,lng:73.15,r:.07},{placeId:'maldives',name:'Male Atoll',lat:4.2,lng:73.5,r:.075},{placeId:'maldives',name:'Ari Atoll',lat:3.9,lng:72.85,r:.07},{placeId:'maldives',name:'Laamu',lat:1.9,lng:73.45,r:.065},{placeId:'maldives',name:'Addu',lat:-0.65,lng:73.15,r:.07},
  // Other speck states
  {placeId:'mauritius',name:'Mauritius',lat:-20.25,lng:57.55,r:.18},{placeId:'comoros',name:'Grande Comore',lat:-11.65,lng:43.87,r:.17},{placeId:'comoros',name:'Anjouan',lat:-12.2,lng:44.42,r:.15},{placeId:'sao_tome_and_principe',name:'Sao Tome',lat:0.25,lng:6.6,r:.16},{placeId:'sao_tome_and_principe',name:'Principe',lat:1.62,lng:7.42,r:.12},{placeId:'cabo_verde',name:'Santiago Cabo Verde',lat:15.1,lng:-23.62,r:.16},{placeId:'cabo_verde',name:'Sao Vicente',lat:16.85,lng:-24.98,r:.14},{placeId:'malta',name:'Malta',lat:35.9,lng:14.42,r:.15},{placeId:'malta',name:'Gozo',lat:36.05,lng:14.25,r:.11},{placeId:'singapore',name:'Singapore',lat:1.35,lng:103.82,r:.15},{placeId:'bahrain',name:'Bahrain',lat:26.07,lng:50.55,r:.15},{placeId:'qatar',name:'Qatar peninsula',lat:25.3,lng:51.2,r:.16},
];
export const MAP_DETAIL_COUNTS = { lakes: LAKE_POLYGONS.length, islandDots: SMALL_ISLAND_LAND.length } as const;

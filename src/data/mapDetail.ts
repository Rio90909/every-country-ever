// V7.26 Clear Names detail overlay: inset mapping, lakes, Taiwan, ice.
// Curated simplified real-world lake outlines and small-island land points.
// These are visibility aids at globe scale: island dots are honestly
// exaggerated, lake polygons are simplified, coordinates are real places.
export const VATICAN_CENTER = { lat: 41.9022, lng: 12.4539 } as const;
export const VATICAN_OUTLINE: number[][] = [ // V7.24 irregular territory outline, not generic hexagon
  [12.4415,41.9055],[12.4460,41.9075],[12.4515,41.9085],[12.4565,41.9065],[12.4590,41.9035],[12.4575,41.9005],[12.4540,41.8985],[12.4490,41.8975],[12.4445,41.8990],[12.4410,41.9020],[12.4415,41.9055],
];

export interface LakePolygon { name: string; ring: number[][]; labelLat?: number; labelLng?: number } // V7.29 lake label anchors
// [lng,lat] simplified shorelines for lakes missing/understated in country
// polygons (country geometry often fills lakes as land).
export const LAKE_POLYGONS: LakePolygon[] = [
  {name:'Lake Victoria',ring:[[31.8,-0.2],[32.8,-0.1],[33.9,-0.4],[34.0,-1.2],[33.5,-2.2],[32.6,-2.9],[31.7,-2.7],[31.6,-1.4],[31.8,-0.2]]},
  {name:'Lake Geneva',ring:[[5.98,46.20],[6.28,46.27],[6.52,46.38],[6.80,46.50],[7.08,46.60],[7.55,46.62],[7.28,46.53],[6.98,46.47],[6.68,46.36],[6.40,46.25],[6.16,46.14],[5.98,46.20]]}, // V7.26 Geneva true SW-NE crescent, not oversized France
  {name:'Lake Superior',labelLat:47.05,labelLng:-88.2,ring:[[-92.1,46.75],[-91.6,46.95],[-90.9,46.9],[-90.4,47.05],[-89.6,47.0],[-88.9,47.15],[-88.0,47.05],[-87.2,46.95],[-86.4,46.9],[-85.6,46.85],[-84.9,46.75],[-84.55,46.55],[-84.75,46.4],[-85.5,46.45],[-86.4,46.55],[-87.3,46.6],[-88.2,46.55],[-89.2,46.5],[-90.1,46.55],[-91.0,46.6],[-91.8,46.6],[-92.1,46.75]]}, // V7.30 Superior real shoreline Keweenaw south shore
  {name:'Lake Michigan',labelLat:44.0,labelLng:-87.0,ring:[[-87.0,45.85],[-86.7,45.75],[-86.45,45.35],[-86.25,44.9],[-86.3,44.35],[-86.5,43.8],[-86.75,43.2],[-87.0,42.55],[-87.25,41.75],[-87.65,41.65],[-87.9,42.2],[-88.05,42.9],[-88.0,43.7],[-87.9,44.45],[-87.7,45.1],[-87.35,45.6],[-87.0,45.85]]}, // V7.30 Michigan long north-south shape
  {name:'Lake Huron',labelLat:44.55,labelLng:-82.5,ring:[[-84.65,46.35],[-84.0,46.2],[-83.2,46.15],[-82.45,46.05],[-81.9,45.95],[-81.35,45.75],[-80.9,45.55],[-80.7,45.25],[-81.15,45.05],[-81.65,44.95],[-81.85,44.55],[-82.15,44.05],[-82.35,43.55],[-82.45,43.05],[-82.95,43.05],[-83.45,43.55],[-83.85,44.05],[-84.15,44.65],[-84.45,45.35],[-84.7,45.95],[-84.65,46.35]]}, // V7.30 Huron Georgian Bay east Saginaw west, south of Superior
  {name:'Lake Erie',labelLat:42.25,labelLng:-81.0,ring:[[-83.5,42.3],[-82.9,42.45],[-82.1,42.55],[-81.3,42.65],[-80.5,42.75],[-79.7,42.85],[-78.95,42.9],[-78.9,42.55],[-79.55,42.25],[-80.4,42.05],[-81.3,41.85],[-82.2,41.65],[-83.05,41.6],[-83.45,41.95],[-83.5,42.3]]}, // V7.30 Erie long shallow SW-NE
  {name:'Lake Ontario',labelLat:43.62,labelLng:-77.9,ring:[[-79.9,43.55],[-79.45,43.72],[-78.8,43.85],[-78.0,43.95],[-77.2,44.02],[-76.55,44.05],[-76.15,43.85],[-76.25,43.55],[-76.8,43.3],[-77.55,43.18],[-78.4,43.12],[-79.2,43.18],[-79.75,43.32],[-79.9,43.55]]}, // V7.30 Ontario oval east of Erie Niagara gap
  {name:'Lake Tanganyika',ring:[[29.2,-3.4],[29.6,-4.5],[29.7,-6.0],[29.5,-7.5],[29.8,-8.8],[30.3,-8.7],[30.1,-6.5],[29.8,-4.8],[29.2,-3.4]]},
  {name:'Lake Malawi',ring:[[34.2,-9.6],[34.8,-10.5],[35.0,-12.0],[34.9,-13.8],[34.6,-14.5],[34.4,-12.5],[34.1,-10.8],[34.2,-9.6]]},
  {name:'Lake Chad',ring:[[13.8,12.8],[14.8,12.9],[15.2,12.4],[14.6,11.9],[13.7,12.2],[13.8,12.8]]},
  {name:'Lake Baikal',ring:[[103.7,51.6],[104.5,52.8],[105.8,53.8],[107.5,54.8],[109.0,55.5],[109.8,55.8],[108.8,55.0],[107.2,53.9],[105.7,52.9],[104.3,51.9],[103.7,51.6]]}, // V7.40 real SW-NE crescent (51.6-55.8N), centre is water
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
  {placeId:'taiwan',name:'Taipei',lat:25.03,lng:121.57,r:.12},{placeId:'taiwan',name:'Taichung',lat:24.14,lng:120.68,r:.11},{placeId:'taiwan',name:'Kaohsiung',lat:22.62,lng:120.31,r:.11}, // V7.28 inset labels Taiwan
  {placeId:'vatican_city',name:"St Peter's",lat:41.9022,lng:12.4539,r:.05},{placeId:'vatican_city',name:'Sistine Chapel',lat:41.9029,lng:12.4545,r:.04},
  {placeId:'cuba',name:'Havana',lat:23.11,lng:-82.37,r:.14},{placeId:'cuba',name:'Santiago de Cuba',lat:20.02,lng:-75.83,r:.13},
  {placeId:'switzerland',name:'Zurich',lat:47.38,lng:8.54,r:.11},{placeId:'switzerland',name:'Geneva',lat:46.20,lng:6.14,r:.11},{placeId:'switzerland',name:'Bern',lat:46.95,lng:7.45,r:.10},
];
export const BAHAMAS_ISLAND_OUTLINES: Record<string, number[][]> = { // V7.31 Bahamas inset real island outlines stronger, not generic ellipses
 'Grand Bahama':[[-1,.05],[-.72,.22],[-.25,.3],[.35,.22],[.88,.08],[1,-.08],[.55,-.22],[-.1,-.18],[-.72,-.12],[-1,.05]],
 'Abaco':[[-.85,.28],[-.35,.38],[.25,.3],[.8,.38],[1,.12],[.55,-.05],[.2,-.32],[-.25,-.2],[-.7,-.28],[-.85,.28]],
 'New Providence':[[-1,.02],[-.55,.28],[.15,.34],[.82,.18],[1,-.08],[.45,-.3],[-.35,-.28],[-1,.02]],
 'Eleuthera':[[-.25,.95],[.08,.72],[.02,.35],[.28,.05],[.12,-.35],[.3,-.78],[.02,-1],[-.18,-.55],[-.05,-.1],[-.3,.35],[-.25,.95]],
 'Andros':[[-.75,.75],[-.2,.95],[.45,.72],[.72,.25],[.55,-.35],[.2,-.9],[-.35,-1],[-.72,-.45],[-.85,.15],[-.75,.75]],
 'Exuma':[[-.9,.55],[-.45,.35],[-.05,.18],[.4,-.05],[.85,-.38],[.95,-.62],[.55,-.55],[.05,-.25],[-.5,.05],[-.95,.28],[-.9,.55]],
 'Long Island Bahamas':[[-.2,.95],[.18,.7],[.05,.3],[.25,-.05],[.08,-.45],[.22,-.9],[-.08,-1],[-.22,-.5],[-.05,-.05],[-.28,.4],[-.2,.95]],
 'Inagua':[[-.9,.25],[-.35,.48],[.45,.42],[.95,.12],[.8,-.3],[.15,-.48],[-.65,-.35],[-.9,.25]],
};
export const MAP_DETAIL_COUNTS = { lakes: LAKE_POLYGONS.length, islandDots: SMALL_ISLAND_LAND.length } as const;

export const TAIWAN_OUTLINE: number[][] = [[120.05,23.55],[120.15,24.25],[120.75,24.95],[121.55,25.30],[122.0,25.05],[121.95,24.35],[121.65,23.55],[121.25,22.65],[120.85,21.95],[120.25,22.35],[120.05,23.55]]; // V7.25 Taiwan separate outline, not merged China
export const INSET_SCALE_KM: Record<string,number> = {seychelles:10,maldives:50,bahamas:100,vatican_city:0.2,taiwan:100,cuba:200,switzerland:50,saint_lucia:10,malta:10,singapore:10,bahrain:10,qatar:50}; // V7.28 inset scale by extent

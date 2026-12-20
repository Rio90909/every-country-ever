// V7.50 Climate Explorer: rivers, mountain ranges, deserts, oceans/seas.
// Pin = representative learning point on the feature, not its full extent.
// Lengths/areas are standard rounded reference figures (Britannica river
// table; CIA World Factbook ocean/range rankings, checked 2026-12-20).
export type NatureKind = 'river' | 'mountains' | 'desert' | 'ocean';
export interface NatureRecord { id: string; name: string; kind: NatureKind; region: string; lat: number; lng: number; fact: string; }
export const NATURE_KIND_LABEL: Record<NatureKind, string> = { river: 'River', mountains: 'Mountains', desert: 'Desert', ocean: 'Ocean / Sea' };
export const NATURE_FEATURES: NatureRecord[] = [
{id:'nile',name:'Nile River',kind:'river',region:'Africa',lat:26.0,lng:32.5,fact:'About 6,650 km, usually listed as the longest river on Earth; flows north through Egypt to the Mediterranean Sea.'},
{id:'amazon-river',name:'Amazon River',kind:'river',region:'South America',lat:-3.1,lng:-60.0,fact:'About 6,400 km and carries more water than any other river; crosses Brazil to the Atlantic Ocean.'},
{id:'yangtze',name:'Yangtze River',kind:'river',region:'China, Asia',lat:30.6,lng:114.3,fact:'About 6,300 km, the longest river in Asia, flowing across China to the East China Sea.'},
{id:'mississippi',name:'Mississippi River',kind:'river',region:'USA, North America',lat:35.1,lng:-90.0,fact:'With the Missouri it forms one of the longest river systems on Earth, ending in the Gulf of Mexico.'},
{id:'indus',name:'Indus River',kind:'river',region:'Pakistan, Asia',lat:27.5,lng:68.5,fact:'About 3,180 km from the Himalayas through Pakistan to the Arabian Sea; its valley held an ancient civilisation.'},
{id:'danube',name:'Danube River',kind:'river',region:'Europe',lat:48.2,lng:16.4,fact:'About 2,850 km through or beside ten European countries, more than any other river.'},
{id:'congo-river',name:'Congo River',kind:'river',region:'Africa',lat:-1.5,lng:23.0,fact:'Deepest river in the world and the second-largest by water flow, crossing the equator twice.'},
{id:'mekong',name:'Mekong River',kind:'river',region:'Southeast Asia',lat:15.0,lng:105.0,fact:'About 4,350 km from Tibet through six countries to the South China Sea in Vietnam.'},
{id:'volga',name:'Volga River',kind:'river',region:'Russia, Europe',lat:55.8,lng:49.0,fact:'About 3,530 km, the longest river in Europe, ending in the Caspian Sea.'},
{id:'murray',name:'Murray River',kind:'river',region:'Australia, Oceania',lat:-35.2,lng:142.0,fact:'The longest river in Australia, about 2,508 km along the New South Wales and Victoria border.'},
{id:'himalayas',name:'Himalayas',kind:'mountains',region:'Asia',lat:28.0,lng:84.0,fact:'Highest mountain range on Earth, home to Mount Everest (8,849 m) and many of the tallest peaks.'},
{id:'karakoram',name:'Karakoram',kind:'mountains',region:'Pakistan / China, Asia',lat:35.8,lng:76.5,fact:'Home to K2 (8,611 m), the second-highest mountain on Earth, and huge glaciers.'},
{id:'andes',name:'Andes',kind:'mountains',region:'South America',lat:-20.0,lng:-68.0,fact:'About 7,000 km, the longest continental mountain range on Earth, along the west of South America.'},
{id:'rockies',name:'Rocky Mountains',kind:'mountains',region:'North America',lat:44.0,lng:-110.0,fact:'About 4,830 km from Canada through the USA, with high snowy peaks and national parks.'},
{id:'alps',name:'Alps',kind:'mountains',region:'Europe',lat:46.5,lng:8.0,fact:'Famous European range; Mont Blanc (4,808 m) is its highest peak.'},
{id:'atlas',name:'Atlas Mountains',kind:'mountains',region:'North Africa',lat:31.5,lng:-6.0,fact:'About 2,500 km across Morocco, Algeria and Tunisia, between the Sahara and the Mediterranean.'},
{id:'urals',name:'Ural Mountains',kind:'mountains',region:'Russia / Kazakhstan',lat:58.0,lng:59.0,fact:'About 2,640 km; traditionally marks the border between Europe and Asia.'},
{id:'great-dividing-range',name:'Great Dividing Range',kind:'mountains',region:'Australia, Oceania',lat:-28.0,lng:152.0,fact:'About 3,700 km down eastern Australia, its third-longest land mountain range on Earth.'},
{id:'hindu-kush',name:'Hindu Kush',kind:'mountains',region:'Afghanistan / Pakistan, Asia',lat:35.5,lng:71.5,fact:'High rugged range where Afghanistan and Pakistan meet, with peaks above 7,000 m.'},
{id:'transantarctic',name:'Transantarctic Mountains',kind:'mountains',region:'Antarctica',lat:-82.0,lng:160.0,fact:'About 3,500 km of peaks crossing Antarctica, dividing East and West Antarctica.'},
{id:'sahara',name:'Sahara Desert',kind:'desert',region:'North Africa',lat:23.0,lng:10.0,fact:'Largest hot desert on Earth, about 9.2 million km2 across eleven African countries.'},
{id:'gobi',name:'Gobi Desert',kind:'desert',region:'Mongolia / China, Asia',lat:42.5,lng:103.0,fact:'Cold desert of rock and sand in Mongolia and northern China, famous for dinosaur fossils.'},
{id:'arabian-desert',name:'Arabian Desert',kind:'desert',region:'Arabian Peninsula, Asia',lat:22.0,lng:45.0,fact:'Huge desert covering most of the Arabian Peninsula, including the Empty Quarter sand sea.'},
{id:'kalahari',name:'Kalahari Desert',kind:'desert',region:'Southern Africa',lat:-24.0,lng:22.0,fact:'Sandy semi-desert across Botswana, Namibia and South Africa, home to meerkats.'},
{id:'atacama',name:'Atacama Desert',kind:'desert',region:'Chile, South America',lat:-24.0,lng:-69.0,fact:'Driest non-polar desert on Earth, in northern Chile beside the Andes.'},
{id:'thar',name:'Thar Desert',kind:'desert',region:'India / Pakistan, Asia',lat:27.0,lng:70.5,fact:'Great Indian Desert across Rajasthan and Sindh, one of the most populated deserts.'},
{id:'namib',name:'Namib Desert',kind:'desert',region:'Namibia, Africa',lat:-24.5,lng:15.5,fact:'Ancient coastal desert where huge red dunes meet the Atlantic Ocean.'},
{id:'great-victoria-desert',name:'Great Victoria Desert',kind:'desert',region:'Australia, Oceania',lat:-29.5,lng:126.0,fact:'Largest desert in Australia, a red sand plain with spinifex grass.'},
{id:'patagonian-desert',name:'Patagonian Desert',kind:'desert',region:'Argentina, South America',lat:-43.0,lng:-69.0,fact:'Cold windy desert in southern Argentina, the largest desert in the Americas.'},
{id:'antarctic-desert',name:'Antarctic Desert',kind:'desert',region:'Antarctica',lat:-82.0,lng:60.0,fact:'Largest desert on Earth overall: a polar ice desert of about 14 million km2.'},
{id:'pacific-ocean',name:'Pacific Ocean',kind:'ocean',region:'Between Asia, Oceania and the Americas',lat:0.0,lng:-160.0,fact:'Largest and deepest ocean; bigger than all land on Earth combined, with the Mariana Trench.'},
{id:'atlantic-ocean',name:'Atlantic Ocean',kind:'ocean',region:'Between the Americas, Europe and Africa',lat:15.0,lng:-35.0,fact:'Second-largest ocean, S-shaped, separating the Americas from Europe and Africa.'},
{id:'indian-ocean',name:'Indian Ocean',kind:'ocean',region:'Between Africa, Asia and Australia',lat:-20.0,lng:80.0,fact:'Third-largest ocean and the warmest, touching Pakistan, India, Africa and Australia.'},
{id:'southern-ocean',name:'Southern Ocean',kind:'ocean',region:'Around Antarctica',lat:-62.0,lng:90.0,fact:'Cold ocean ringing Antarctica, recognised as the fifth ocean.'},
{id:'arctic-ocean',name:'Arctic Ocean',kind:'ocean',region:'Around the North Pole',lat:85.0,lng:0.0,fact:'Smallest and shallowest ocean, largely covered by sea ice around the North Pole.'},
{id:'mediterranean-sea',name:'Mediterranean Sea',kind:'ocean',region:'Between Europe, Africa and Asia',lat:36.0,lng:18.0,fact:'Sea between Europe, Africa and Asia; the Nile and many ancient civilisations meet it.'},
{id:'caribbean-sea',name:'Caribbean Sea',kind:'ocean',region:'Central America',lat:15.0,lng:-76.0,fact:'Warm tropical sea of islands between North and South America.'},
{id:'arabian-sea',name:'Arabian Sea',kind:'ocean',region:'Between Arabia, Pakistan and India',lat:15.0,lng:62.0,fact:'Northern Indian Ocean sea touching Pakistan, India, Oman and Somalia; the Indus ends here.'},
{id:'south-china-sea',name:'South China Sea',kind:'ocean',region:'Southeast Asia',lat:13.0,lng:114.0,fact:'Busy sea between China, Vietnam, the Philippines and Malaysia, full of islands and trade routes.'},
{id:'caspian-sea',name:'Caspian Sea',kind:'ocean',region:'Between Europe and Asia',lat:42.0,lng:51.0,fact:'Largest inland body of water on Earth, bordered by five countries including Russia and Iran.'},
];
// V7.47: one shared nature search (name, kind, region, fact).
export function searchNature(query: string, limit = 12): NatureRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return NATURE_FEATURES.filter((f) =>
    [f.name, NATURE_KIND_LABEL[f.kind], f.kind, f.region, f.fact].some((v) => v.toLowerCase().includes(q)),
  ).slice(0, limit);
}

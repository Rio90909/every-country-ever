// Phrasebook (V7.12): hello / thank you / goodbye / numbers 1-10 for the
// languages EarthQuest places use most. Phrases are the standard polite
// forms checked against public phrase references (Omniglot useful phrases
// and travel phrase tables, searched 2026-12-19); `say` is a simple
// English-letter pronunciation guide, not exact phonetics. A place is
// matched by the language names already in its own record — nothing here
// invents a language for a place.

export interface Phrase {
  text: string;
  say: string;
}

export interface PhrasePack {
  id: string;
  name: string;
  speechLang: string;
  /** Language names as they appear in place records. */
  match: string[];
  hello: Phrase;
  thanks: Phrase;
  goodbye: Phrase;
  /** Numbers 1-10 in order. */
  numbers: Phrase[];
}

const nums = (pairs: [string, string][]): Phrase[] =>
  pairs.map(([text, say]) => ({ text, say }));

export const PHRASE_PACKS: PhrasePack[] = [
  {
    id: 'english', name: 'English', speechLang: 'en-US', match: ['English'],
    hello: { text: 'Hello', say: 'heh-LOH' },
    thanks: { text: 'Thank you', say: 'THANK yoo' },
    goodbye: { text: 'Goodbye', say: 'good-BY' },
    numbers: nums([['one','wun'],['two','too'],['three','three'],['four','for'],['five','fyv'],['six','siks'],['seven','SEV-en'],['eight','ayt'],['nine','nyn'],['ten','ten']]),
  },
  {
    id: 'urdu', name: 'Urdu', speechLang: 'ur-PK', match: ['Urdu'],
    hello: { text: 'السلام علیکم', say: 'Assalam-u-alaikum (ah-sah-LAAM oo ah-LIE-koom)' },
    thanks: { text: 'شکریہ', say: 'Shukriya (shook-REE-yah)' },
    goodbye: { text: 'خدا حافظ', say: 'Khuda hafiz (khoo-DAH HAH-fiz)' },
    numbers: nums([['ایک','ek'],['دو','do'],['تین','teen'],['چار','chaar'],['پانچ','paanch'],['چھ','chhe'],['سات','saat'],['آٹھ','aath'],['نو','nau'],['دس','das']]),
  },
  {
    id: 'spanish', name: 'Spanish', speechLang: 'es-ES', match: ['Spanish'],
    hello: { text: 'Hola', say: 'OH-lah' },
    thanks: { text: 'Gracias', say: 'GRAH-see-ahs' },
    goodbye: { text: 'Adiós', say: 'ah-dee-OHS' },
    numbers: nums([['uno','OO-noh'],['dos','dohs'],['tres','trehs'],['cuatro','KWAH-troh'],['cinco','SEEN-koh'],['seis','says'],['siete','see-EH-teh'],['ocho','OH-choh'],['nueve','noo-EH-veh'],['diez','dee-EHS']]),
  },
  {
    id: 'french', name: 'French', speechLang: 'fr-FR', match: ['French'],
    hello: { text: 'Bonjour', say: 'bohn-ZHOOR' },
    thanks: { text: 'Merci', say: 'mehr-SEE' },
    goodbye: { text: 'Au revoir', say: 'oh reh-VWAHR' },
    numbers: nums([['un','uh(n)'],['deux','duh'],['trois','twah'],['quatre','KAH-truh'],['cinq','sank'],['six','sees'],['sept','set'],['huit','weet'],['neuf','nuhf'],['dix','dees']]),
  },
  {
    id: 'arabic', name: 'Arabic', speechLang: 'ar-SA', match: ['Arabic'],
    hello: { text: 'مرحبا', say: 'Marhaba (mar-HAH-bah)' },
    thanks: { text: 'شكرا', say: 'Shukran (SHOOK-ran)' },
    goodbye: { text: 'مع السلامة', say: "Ma'a salama (mah-ah sah-LAH-mah)" },
    numbers: nums([['واحد','wahid'],['اثنان','ithnan'],['ثلاثة','thalatha'],['أربعة',"arba'a"],['خمسة','khamsa'],['ستة','sitta'],['سبعة',"sab'a"],['ثمانية','thamaniya'],['تسعة',"tis'a"],['عشرة',"'ashara"]]),
  },
  {
    id: 'portuguese', name: 'Portuguese', speechLang: 'pt-PT', match: ['Portuguese'],
    hello: { text: 'Olá', say: 'oh-LAH' },
    thanks: { text: 'Obrigado / Obrigada', say: 'oh-bree-GAH-doh / oh-bree-GAH-dah (man / woman)' },
    goodbye: { text: 'Adeus', say: 'ah-DAY-oosh' },
    numbers: nums([['um','oom'],['dois','doysh'],['três','traysh'],['quatro','KWAH-troo'],['cinco','SEEN-koo'],['seis','saysh'],['sete','SEH-teh'],['oito','OY-too'],['nove','NOH-veh'],['dez','desh']]),
  },
  {
    id: 'german', name: 'German', speechLang: 'de-DE', match: ['German'],
    hello: { text: 'Guten Tag', say: 'GOO-ten tahk' },
    thanks: { text: 'Danke', say: 'DAHN-keh' },
    goodbye: { text: 'Auf Wiedersehen', say: 'owf VEE-der-zayn' },
    numbers: nums([['eins','ynts'],['zwei','tsvy'],['drei','dry'],['vier','feer'],['fünf','fuenf'],['sechs','zeks'],['sieben','ZEE-ben'],['acht','akht'],['neun','noyn'],['zehn','tsayn']]),
  },
  {
    id: 'italian', name: 'Italian', speechLang: 'it-IT', match: ['Italian'],
    hello: { text: 'Ciao', say: 'chow' },
    thanks: { text: 'Grazie', say: 'GRAH-tsee-eh' },
    goodbye: { text: 'Arrivederci', say: 'ah-ree-veh-DEHR-chee' },
    numbers: nums([['uno','OO-noh'],['due','DOO-eh'],['tre','treh'],['quattro','KWAH-troh'],['cinque','CHEEN-kweh'],['sei','say'],['sette','SET-teh'],['otto','OT-toh'],['nove','NOH-veh'],['dieci','dee-EH-chee']]),
  },
  {
    id: 'hindi', name: 'Hindi', speechLang: 'hi-IN', match: ['Hindi'],
    hello: { text: 'नमस्ते', say: 'Namaste (nuh-muh-STAY)' },
    thanks: { text: 'धन्यवाद', say: 'Dhanyavaad (DHUN-yuh-vaad)' },
    goodbye: { text: 'अलविदा', say: 'Alvida (al-VEE-dah)' },
    numbers: nums([['एक','ek'],['दो','do'],['तीन','teen'],['चार','chaar'],['पाँच','paanch'],['छह','chhah'],['सात','saat'],['आठ','aath'],['नौ','nau'],['दस','das']]),
  },
  {
    id: 'mandarin', name: 'Mandarin Chinese', speechLang: 'zh-CN', match: ['Mandarin Chinese', 'Mandarin'],
    hello: { text: '你好', say: 'Nǐ hǎo (nee-HOW)' },
    thanks: { text: '谢谢', say: 'Xièxie (SHYEH-shyeh)' },
    goodbye: { text: '再见', say: 'Zàijiàn (zye-JYEN)' },
    numbers: nums([['一','yī (ee)'],['二','èr (ar)'],['三','sān (sahn)'],['四','sì (suh)'],['五','wǔ (woo)'],['六','liù (lyoh)'],['七','qī (chee)'],['八','bā (bah)'],['九','jiǔ (jyoh)'],['十','shí (shuh)']]),
  },
  {
    id: 'japanese', name: 'Japanese', speechLang: 'ja-JP', match: ['Japanese'],
    hello: { text: 'こんにちは', say: 'Konnichiwa (kon-NEE-chee-wah)' },
    thanks: { text: 'ありがとう', say: 'Arigatō (ah-ree-GAH-toh)' },
    goodbye: { text: 'さようなら', say: 'Sayōnara (sah-yoh-NAH-rah)' },
    numbers: nums([['一','ichi'],['二','ni'],['三','san'],['四','yon'],['五','go'],['六','roku'],['七','nana'],['八','hachi'],['九','kyū'],['十','jū']]),
  },
  {
    id: 'korean', name: 'Korean', speechLang: 'ko-KR', match: ['Korean'],
    hello: { text: '안녕하세요', say: 'Annyeonghaseyo (ahn-nyong-hah-SEH-yo)' },
    thanks: { text: '감사합니다', say: 'Gamsahamnida (gahm-sah-HAHM-nee-dah)' },
    goodbye: { text: '안녕히 가세요', say: 'Annyeonghi gaseyo (ahn-nyong-hee gah-SEH-yo)' },
    numbers: nums([['일','il'],['이','i'],['삼','sam'],['사','sa'],['오','o'],['육','yuk'],['칠','chil'],['팔','pal'],['구','gu'],['십','sip']]),
  },
  {
    id: 'russian', name: 'Russian', speechLang: 'ru-RU', match: ['Russian'],
    hello: { text: 'Здравствуйте', say: 'Zdravstvuyte (ZDRAH-stvooy-teh)' },
    thanks: { text: 'Спасибо', say: 'Spasibo (spah-SEE-boh)' },
    goodbye: { text: 'До свидания', say: 'Do svidaniya (dah svee-DAH-nee-yah)' },
    numbers: nums([['один','odin'],['два','dva'],['три','tri'],['четыре','chetyre'],['пять','pyat'],['шесть','shest'],['семь','sem'],['восемь','vosem'],['девять','devyat'],['десять','desyat']]),
  },
  {
    id: 'turkish', name: 'Turkish', speechLang: 'tr-TR', match: ['Turkish'],
    hello: { text: 'Merhaba', say: 'mehr-hah-BAH' },
    thanks: { text: 'Teşekkür ederim', say: 'teh-shek-KUER eh-deh-REEM' },
    goodbye: { text: 'Güle güle', say: 'gue-LEH gue-LEH' },
    numbers: nums([['bir','beer'],['iki','ee-KEE'],['üç','uech'],['dört','duert'],['beş','besh'],['altı','ahl-TUH'],['yedi','yeh-DEE'],['sekiz','seh-KEEZ'],['dokuz','doh-KOOZ'],['on','on']]),
  },
  {
    id: 'swahili', name: 'Swahili', speechLang: 'sw-KE', match: ['Swahili'],
    hello: { text: 'Jambo', say: 'JAHM-boh' },
    thanks: { text: 'Asante', say: 'ah-SAHN-teh' },
    goodbye: { text: 'Kwaheri', say: 'kwah-HEH-ree' },
    numbers: nums([['moja','MOH-jah'],['mbili','m-BEE-lee'],['tatu','TAH-too'],['nne','n-NEH'],['tano','TAH-noh'],['sita','SEE-tah'],['saba','SAH-bah'],['nane','NAH-neh'],['tisa','TEE-sah'],['kumi','KOO-mee']]),
  },
  {
    id: 'dutch', name: 'Dutch', speechLang: 'nl-NL', match: ['Dutch'],
    hello: { text: 'Hallo', say: 'HAH-loh' },
    thanks: { text: 'Dank je', say: 'dahnk yuh' },
    goodbye: { text: 'Tot ziens', say: 'tot zeens' },
    numbers: nums([['een','ayn'],['twee','tway'],['drie','dree'],['vier','veer'],['vijf','vayf'],['zes','zes'],['zeven','ZAY-ven'],['acht','akht'],['negen','NAY-ghen'],['tien','teen']]),
  },
];

/**
 * Find the phrase pack for a place from the language names in its own
 * record (first listed language that has a pack wins). Returns null when
 * none of the place's languages is in the phrasebook yet — the UI must
 * say so honestly instead of showing a wrong language.
 */
export function phrasePackForLanguage(languageField: string): PhrasePack | null {
  const names = languageField.split(',').map((part) => part.trim());
  for (const name of names) {
    const pack = PHRASE_PACKS.find((item) => item.match.includes(name));
    if (pack) return pack;
  }
  return null;
}

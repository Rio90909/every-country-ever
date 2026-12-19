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
{ id:'swedish', name:'Swedish', speechLang:'sv-SE', match:['Swedish'], hello:{text:'Hej',say:'hay'}, thanks:{text:'Tack',say:'tahk'}, goodbye:{text:'Hej då',say:'hay doh'}, numbers: nums([['ett','et'],['två','tvoh'],['tre','treh'],['fyra','FEER-ah'],['fem','fem'],['sex','seks'],['sju','shoo'],['åtta','OT-tah'],['nio','NEE-oh'],['tio','TEE-oh']]) },
{ id:'norwegian', name:'Norwegian', speechLang:'nb-NO', match:['Norwegian'], hello:{text:'Hei',say:'hay'}, thanks:{text:'Takk',say:'tahk'}, goodbye:{text:'Ha det bra',say:'hah deh brah'}, numbers: nums([['en','en'],['to','too'],['tre','treh'],['fire','FEER-eh'],['fem','fem'],['seks','seks'],['sju','shoo'],['åtte','OT-teh'],['ni','nee'],['ti','tee']]) },
{ id:'polish', name:'Polish', speechLang:'pl-PL', match:['Polish'], hello:{text:'Cześć',say:'cheshch'}, thanks:{text:'Dziękuję',say:'jen-KOO-yeh'}, goodbye:{text:'Do widzenia',say:'do vee-DZEN-yah'}, numbers: nums([['jeden','YEH-den'],['dwa','dvah'],['trzy','tshi'],['cztery','CHTEH-ri'],['pięć','pyench'],['sześć','sheshch'],['siedem','SHEH-dem'],['osiem','OH-shem'],['dziewięć','JEV-yench'],['dziesięć','JESH-yench']]) },
{ id:'greek', name:'Greek', speechLang:'el-GR', match:['Greek'], hello:{text:'Γεια σου',say:'YAH soo'}, thanks:{text:'Ευχαριστώ',say:'ef-hah-ree-STOH'}, goodbye:{text:'Αντίο',say:'ah-DEE-oh'}, numbers: nums([['ένα','EH-nah'],['δύο','DEE-oh'],['τρία','TREE-ah'],['τέσσερα','TES-seh-rah'],['πέντε','PEN-deh'],['έξι','EK-see'],['επτά','ep-TAH'],['οκτώ','ok-TOH'],['εννέα','en-NEH-ah'],['δέκα','DEH-kah']]) },
{ id:'ukrainian', name:'Ukrainian', speechLang:'uk-UA', match:['Ukrainian'], hello:{text:'Привіт',say:'pree-VEET'}, thanks:{text:'Дякую',say:'DYAH-koo-yoo'}, goodbye:{text:'До побачення',say:'do po-BAH-chen-nyah'}, numbers: nums([['один','o-DEEN'],['два','dvah'],['три','tri'],['чотири','cho-TI-ri'],['п’ять','pyat'],['шість','shist'],['сім','seem'],['вісім','VEE-seem'],['дев’ять','DEV-yat'],['десять','DEH-syat']]) },
{ id:'icelandic', name:'Icelandic', speechLang:'is-IS', match:['Icelandic'], hello:{text:'Halló',say:'HAHL-loh'}, thanks:{text:'Takk fyrir',say:'tahk FEE-rir'}, goodbye:{text:'Bless',say:'bleyss'}, numbers: nums([['einn','aytn'],['tveir','tvayr'],['þrír','threer'],['fjórir','FYOH-rir'],['fimm','fim'],['sex','seks'],['sjö','syuh'],['átta','OW-tah'],['níu','NEE-oo'],['tíu','TEE-oo']]) },
{ id:'croatian', name:'Croatian', speechLang:'hr-HR', match:['Croatian','Bosnian'], hello:{text:'Bok',say:'bok'}, thanks:{text:'Hvala',say:'HVAH-lah'}, goodbye:{text:'Doviđenja',say:'do-vee-JEN-yah'}, numbers: nums([['jedan','YEH-dahn'],['dva','dvah'],['tri','tree'],['četiri','CHEH-tee-ree'],['pet','pet'],['šest','shest'],['sedam','SEH-dahm'],['osam','OH-sahm'],['devet','DEH-vet'],['deset','DEH-set']]) },
{ id:'estonian', name:'Estonian', speechLang:'et-EE', match:['Estonian'], hello:{text:'Tere',say:'TEH-reh'}, thanks:{text:'Aitäh',say:'EYE-tah'}, goodbye:{text:'Head aega',say:'HEH-ahd EYE-gah'}, numbers: nums([['üks','ewks'],['kaks','kahks'],['kolm','kolm'],['neli','NEH-lee'],['viis','vees'],['kuus','koos'],['seitse','SAYT-seh'],['kaheksa','KAH-hek-sah'],['üheksa','EW-hek-sah'],['kümme','KEW-meh']]) },
{ id:'albanian', name:'Albanian', speechLang:'sq-AL', match:['Albanian'], hello:{text:'Përshëndetje',say:'per-shen-DEH-tyeh'}, thanks:{text:'Faleminderit',say:'fah-leh-meen-DEH-reet'}, goodbye:{text:'Mirupafshim',say:'mee-roo-PAHF-sheem'}, numbers: nums([['një','nyuh'],['dy','dee'],['tre','treh'],['katër','KAH-tuhr'],['pesë','PEH-suh'],['gjashtë','JAHSH-tuh'],['shtatë','SHTAH-tuh'],['tetë','TEH-tuh'],['nëntë','NEN-tuh'],['dhjetë','THYEH-tuh']]) },
{ id:'catalan', name:'Catalan', speechLang:'ca-ES', match:['Catalan'], hello:{text:'Hola',say:'OH-lah'}, thanks:{text:'Gràcies',say:'GRAH-see-es'}, goodbye:{text:'Adéu',say:'ah-DEH-oo'}, numbers: nums([['un','oon'],['dos','dos'],['tres','tres'],['quatre','KWAH-treh'],['cinc','seeng'],['sis','sees'],['set','set'],['vuit','bweet'],['nou','noh-oo'],['deu','DEH-oo']]) },
{ id:'bulgarian', name:'Bulgarian', speechLang:'bg-BG', match:['Bulgarian'], hello:{text:'Здравей',say:'zdrah-VAY'}, thanks:{text:'Благодаря',say:'blah-go-dah-RYAH'}, goodbye:{text:'Довиждане',say:'do-VEEZH-dah-neh'}, numbers: nums([['едно','ed-NO'],['две','dveh'],['три','tree'],['четири','CHEH-tee-ree'],['пет','pet'],['шест','shest'],['седем','SEH-dem'],['осем','OH-sem'],['девет','DEH-vet'],['десет','DEH-set']]) },
{ id:'czech', name:'Czech', speechLang:'cs-CZ', match:['Czech'], hello:{text:'Ahoj',say:'AH-hoy'}, thanks:{text:'Děkuji',say:'DYEH-koo-yi'}, goodbye:{text:'Nashledanou',say:'NAS-hleh-dah-noh'}, numbers: nums([['jeden','YEH-den'],['dva','dvah'],['tři','trzhee'],['čtyři','CHTI-rzhi'],['pět','pyet'],['šest','shest'],['sedm','SEH-dum'],['osm','OH-sum'],['devět','DEH-vyet'],['deset','DEH-set']]) },
{ id:'danish', name:'Danish', speechLang:'da-DK', match:['Danish'], hello:{text:'Hej',say:'hi'}, thanks:{text:'Tak',say:'tahk'}, goodbye:{text:'Farvel',say:'fahr-VEL'}, numbers: nums([['en','en'],['to','toh'],['tre','tray'],['fire','FEE-ah'],['fem','fem'],['seks','seks'],['syv','sew'],['otte','OH-teh'],['ni','nee'],['ti','tee']]) },
{ id:'finnish', name:'Finnish', speechLang:'fi-FI', match:['Finnish'], hello:{text:'Hei',say:'hay'}, thanks:{text:'Kiitos',say:'KEE-tos'}, goodbye:{text:'Näkemiin',say:'NA-keh-meen'}, numbers: nums([['yksi','EWK-see'],['kaksi','KAHK-see'],['kolme','KOL-meh'],['neljä','NEL-yah'],['viisi','VEE-see'],['kuusi','KOO-see'],['seitsemän','SAYT-seh-man'],['kahdeksan','KAH-hek-sahn'],['yhdeksän','EW-hek-san'],['kymmenen','KEW-meh-nen']]) },
{ id:'hungarian', name:'Hungarian', speechLang:'hu-HU', match:['Hungarian'], hello:{text:'Szia',say:'SEE-ah'}, thanks:{text:'Köszönöm',say:'KUH-suh-num'}, goodbye:{text:'Viszontlátásra',say:'VEE-sont-LAH-tahsh-rah'}, numbers: nums([['egy','edj'],['kettő','KET-tuh'],['három','HAH-rom'],['négy','naydj'],['öt','ut'],['hat','hot'],['hét','hayt'],['nyolc','nyolts'],['kilenc','KEE-lents'],['tíz','teez']]) },
{ id:'latvian', name:'Latvian', speechLang:'lv-LV', match:['Latvian'], hello:{text:'Sveiki',say:'SVAY-kee'}, thanks:{text:'Paldies',say:'PAHL-dee-es'}, goodbye:{text:'Uz redzēšanos',say:'ooz RED-zeh-shah-nos'}, numbers: nums([['viens','vee-ens'],['divi','DEE-vee'],['trīs','trees'],['četri','CHEH-tree'],['pieci','pee-EH-tsee'],['seši','SEH-shee'],['septiņi','SEP-tee-nyi'],['astoņi','AHS-to-nyi'],['deviņi','DEH-vee-nyi'],['desmit','DES-mit']]) },
{ id:'lithuanian', name:'Lithuanian', speechLang:'lt-LT', match:['Lithuanian'], hello:{text:'Labas',say:'LAH-bahs'}, thanks:{text:'Ačiū',say:'AH-choo'}, goodbye:{text:'Viso gero',say:'VEE-so GEH-ro'}, numbers: nums([['vienas','VYEH-nahs'],['du','doo'],['trys','trees'],['keturi','keh-TOO-ree'],['penki','PEN-kee'],['šeši','SHEH-shee'],['septyni','sep-TEE-nee'],['aštuoni','ahsh-TOO-nee'],['devyni','deh-VEE-nee'],['dešimt','DEH-shimt']]) },
{ id:'romanian', name:'Romanian', speechLang:'ro-RO', match:['Romanian'], hello:{text:'Salut',say:'sah-LOOT'}, thanks:{text:'Mulțumesc',say:'mool-tsoo-MESK'}, goodbye:{text:'La revedere',say:'lah re-veh-DEH-reh'}, numbers: nums([['unu','OO-noo'],['doi','doy'],['trei','tray'],['patru','PAH-troo'],['cinci','cheench'],['șase','SHAH-seh'],['șapte','SHAHP-teh'],['opt','opt'],['nouă','NOH-uh'],['zece','ZEH-cheh']]) },
{ id:'serbian', name:'Serbian', speechLang:'sr-RS', match:['Serbian','Montenegrin'], hello:{text:'Здраво',say:'ZDRAH-vo'}, thanks:{text:'Хвала',say:'HVAH-lah'}, goodbye:{text:'Довиђења',say:'do-vee-JEN-yah'}, numbers: nums([['један','YEH-dahn'],['два','dvah'],['три','tree'],['четири','CHEH-tee-ree'],['пет','pet'],['шест','shest'],['седам','SEH-dahm'],['осам','OH-sahm'],['девет','DEH-vet'],['десет','DEH-set']]) },
{ id:'macedonian', name:'Macedonian', speechLang:'mk-MK', match:['Macedonian'], hello:{text:'Здраво',say:'ZDRAH-vo'}, thanks:{text:'Благодарам',say:'blah-GO-dah-rahm'}, goodbye:{text:'Довидување',say:'do-vee-DOO-vah-nyeh'}, numbers: nums([['еден','EH-den'],['два','dvah'],['три','tree'],['четири','CHEH-tee-ree'],['пет','pet'],['шест','shest'],['седум','SEH-doom'],['осум','OH-soom'],['девет','DEH-vet'],['десет','DEH-set']]) },
{ id:'slovak', name:'Slovak', speechLang:'sk-SK', match:['Slovak'], hello:{text:'Ahoj',say:'AH-hoy'}, thanks:{text:'Ďakujem',say:'DYAH-koo-yem'}, goodbye:{text:'Dovidenia',say:'do-vee-DEH-nyah'}, numbers: nums([['jeden','YEH-den'],['dva','dvah'],['tri','tree'],['štyri','SHTEE-ree'],['päť','pat'],['šesť','shest'],['sedem','SEH-dem'],['osem','OH-sem'],['deväť','DEH-vat'],['desať','DEH-sat']]) },
{ id:'slovene', name:'Slovene', speechLang:'sl-SI', match:['Slovene','Slovenian'], hello:{text:'Živjo',say:'ZHEEV-yo'}, thanks:{text:'Hvala',say:'HVAH-lah'}, goodbye:{text:'Nasvidenje',say:'nahs-VEE-den-yeh'}, numbers: nums([['ena','EH-nah'],['dva','dvah'],['tri','tree'],['štiri','SHTEE-ree'],['pet','pet'],['šest','shest'],['sedem','SEH-dem'],['osem','OH-sem'],['devet','DEH-vet'],['deset','DEH-set']]) },
{ id:'amharic', name:'Amharic', speechLang:'am-ET', match:['Amharic'], hello:{text:'ሰላም',say:'seh-LAHM'}, thanks:{text:'አመሰግናለሁ',say:'ah-meh-seg-NAH-leh-hoo'}, goodbye:{text:'ደህና ሁኑ',say:'deh-NAH HOO-noo'}, numbers: nums([['አንድ','ahnd'],['ሁለት','HOO-let'],['ሶስት','sohst'],['አራት','ah-RAHT'],['አምስት','AHM-mist'],['ስድስት','SID-dist'],['ሰባት','seh-BAHT'],['ስምንት','SIM-mint'],['ዘጠኝ','ZEH-tegn'],['አስር','AH-sir']]) },
{ id:'indonesian', name:'Indonesian', speechLang:'id-ID', match:['Indonesian'], hello:{text:'Halo',say:'HAH-loh'}, thanks:{text:'Terima kasih',say:'teh-REE-mah KAH-seeh'}, goodbye:{text:'Selamat tinggal',say:'seh-LAH-maht TEENG-gahl'}, numbers: nums([['satu','SAH-too'],['dua','DOO-ah'],['tiga','TEE-gah'],['empat','EM-paht'],['lima','LEE-mah'],['enam','EH-nahm'],['tujuh','TOO-jooh'],['delapan','deh-LAH-pahn'],['sembilan','sem-BEE-lahn'],['sepuluh','seh-POO-looh']]) },
{ id:'malay', name:'Malay', speechLang:'ms-MY', match:['Malay'], hello:{text:'Helo',say:'HEH-loh'}, thanks:{text:'Terima kasih',say:'teh-REE-mah KAH-seeh'}, goodbye:{text:'Selamat tinggal',say:'seh-LAH-maht TEENG-gahl'}, numbers: nums([['satu','SAH-too'],['dua','DOO-ah'],['tiga','TEE-gah'],['empat','EM-paht'],['lima','LEE-mah'],['enam','EH-nahm'],['tujuh','TOO-jooh'],['lapan','LAH-pahn'],['sembilan','sem-BEE-lahn'],['sepuluh','seh-POO-looh']]) },
{ id:'thai', name:'Thai', speechLang:'th-TH', match:['Thai'], hello:{text:'สวัสดี',say:'sa-wat-DEE'}, thanks:{text:'ขอบคุณ',say:'khop-KHOON'}, goodbye:{text:'ลาก่อน',say:'lah-GON'}, numbers: nums([['หนึ่ง','neung'],['สอง','song'],['สาม','sahm'],['สี่','see'],['ห้า','hah'],['หก','hok'],['เจ็ด','jet'],['แปด','paet'],['เก้า','gao'],['สิบ','sip']]) },
{ id:'vietnamese', name:'Vietnamese', speechLang:'vi-VN', match:['Vietnamese'], hello:{text:'Xin chào',say:'seen CHOW'}, thanks:{text:'Cảm ơn',say:'kahm-ERN'}, goodbye:{text:'Tạm biệt',say:'tahm BYET'}, numbers: nums([['một','moht'],['hai','hai'],['ba','bah'],['bốn','bohn'],['năm','nahm'],['sáu','sow'],['bảy','bye'],['tám','tahm'],['chín','cheen'],['mười','moo-EE-uh']]) },
{ id:'persian', name:'Persian', speechLang:'fa-IR', match:['Persian','Farsi','Dari'], hello:{text:'سلام',say:'sa-LAHM'}, thanks:{text:'ممنون',say:'mam-NOON'}, goodbye:{text:'خداحافظ',say:'kho-dah-HAH-fez'}, numbers: nums([['یک','yek'],['دو','doh'],['سه','seh'],['چهار','cha-HAHR'],['پنج','panj'],['شش','shesh'],['هفت','haft'],['هشت','hasht'],['نه','noh'],['ده','dah']]) },
{ id:'bengali', name:'Bengali', speechLang:'bn-BD', match:['Bengali'], hello:{text:'হ্যালো',say:'HYAH-loh'}, thanks:{text:'ধন্যবাদ',say:'dhon-no-BAHD'}, goodbye:{text:'বিদায়',say:'bee-DAI'}, numbers: nums([['এক','ek'],['দুই','DOO-ee'],['তিন','teen'],['চার','chahr'],['পাঁচ','pahnch'],['ছয়','chhoy'],['সাত','saht'],['আট','aht'],['নয়','noy'],['দশ','dosh']]) },
{ id:'nepali', name:'Nepali', speechLang:'ne-NP', match:['Nepali'], hello:{text:'नमस्ते',say:'na-mas-TEH'}, thanks:{text:'धन्यवाद',say:'dhan-ya-BAHD'}, goodbye:{text:'बिदा',say:'bee-DAH'}, numbers: nums([['एक','ek'],['दुई','doo-EE'],['तीन','teen'],['चार','chahr'],['पाँच','pahnch'],['छ','chha'],['सात','saht'],['आठ','aht'],['नौ','now'],['दश','dash']]) },
{ id:'mongolian', name:'Mongolian', speechLang:'mn-MN', match:['Mongolian'], hello:{text:'Сайн байна уу',say:'sain BAI-na oo'}, thanks:{text:'Баярлалаа',say:'ba-yar-la-LAH'}, goodbye:{text:'Баяртай',say:'ba-YAR-tai'}, numbers: nums([['нэг','neg'],['хоёр','KHO-yor'],['гурав','GOO-rav'],['дөрөв','DUR-uv'],['тав','tav'],['зургаа','zur-GAH'],['долоо','do-LOH'],['найм','naim'],['ес','yus'],['арав','AH-rav']]) },
{ id:'dzongkha', name:'Dzongkha', speechLang:'dz-BT', match:['Dzongkha'], hello:{text:'སྐུ་གཟུགས་བཟང་པོ་ལགས',say:'koo-zoo-ZANG-po lah'}, thanks:{text:'བཀའ་དྲིན་ཆེ',say:'kah-drin-CHAY'}, goodbye:{text:'ལོག་ཤུལ་ལས་འབྱལ་གེ',say:'lok shool lay jel GAY'}, numbers: nums([['གཅིག','chee'],['གཉིས','nyee'],['གསུམ','soom'],['བཞི','zhee'],['ལྔ','ngah'],['དྲུག','droo'],['བདུན','dyoon'],['བརྒྱད','gay'],['དགུ','goo'],['བཅུ','choo']]) },
{ id:'pashto', name:'Pashto', speechLang:'ps-AF', match:['Pashto'], hello:{text:'سلام',say:'sa-LAHM'}, thanks:{text:'مننه',say:'ma-NA-na'}, goodbye:{text:'د خدای په امان',say:'da kho-DAI pa a-MAHN'}, numbers: nums([['یو','yaw'],['دوه','dwah'],['درې','dreh'],['څلور','tsa-LOR'],['پنځه','pin-DZA'],['شپږ','sh-PAHG'],['اووه','oo-WAH'],['اته','ah-TAH'],['نهه','na-HAH'],['لس','las']]) },
{ id:'armenian', name:'Armenian', speechLang:'hy-AM', match:['Armenian'], hello:{text:'Բարև',say:'bah-REV'}, thanks:{text:'Շնորհակալություն',say:'shnor-ha-ka-loo-TYOON'}, goodbye:{text:'Ցտեսություն',say:'ts-te-soo-TYOON'}, numbers: nums([['մեկ','mek'],['երկու','yer-KOO'],['երեք','ye-REK'],['չորս','chors'],['հինգ','hing'],['վեց','vets'],['յոթ','yot'],['ութ','oot'],['ինը','ee-NA'],['տասը','tah-SA']]) },
{ id:'azerbaijani', name:'Azerbaijani', speechLang:'az-AZ', match:['Azerbaijani'], hello:{text:'Salam',say:'sa-LAHM'}, thanks:{text:'Təşəkkür edirəm',say:'teh-shek-KUR eh-DEE-rem'}, goodbye:{text:'Sağ olun',say:'sahg oh-LOON'}, numbers: nums([['bir','beer'],['iki','ee-KEE'],['üç','ooch'],['dörd','durd'],['beş','besh'],['altı','ahl-TUH'],['yeddi','yed-DEE'],['səkkiz','sek-KEEZ'],['doqquz','dok-KOOZ'],['on','on']]) },
{ id:'khmer', name:'Khmer', speechLang:'km-KH', match:['Khmer'], hello:{text:'សួស្តី',say:'soo-uh-STEY'}, thanks:{text:'អរគុណ',say:'or-KOON'}, goodbye:{text:'ជំរាបលា',say:'chum-reap LEA'}, numbers: nums([['មួយ','MOO-ay'],['ពីរ','pee'],['បី','bay'],['បួន','BOO-uhn'],['ប្រាំ','prahm'],['ប្រាំមួយ','prahm MOO-ay'],['ប្រាំពីរ','prahm pee'],['ប្រាំបី','prahm bay'],['ប្រាំបួន','prahm BOO-uhn'],['ដប់','dop']]) },
{ id:'georgian', name:'Georgian', speechLang:'ka-GE', match:['Georgian'], hello:{text:'გამარჯობა',say:'ga-mar-JO-ba'}, thanks:{text:'გმადლობთ',say:'gmad-LOBT'}, goodbye:{text:'ნახვამდის',say:'nakh-VAM-dees'}, numbers: nums([['ერთი','er-TEE'],['ორი','OR-ee'],['სამი','SAH-mee'],['ოთხი','OT-khee'],['ხუთი','KHOO-tee'],['ექვსი','EK-vsee'],['შვიდი','SHVEE-dee'],['რვა','rva'],['ცხრა','tskhra'],['ათი','AH-tee']]) },
{ id:'lao', name:'Lao', speechLang:'lo-LA', match:['Lao'], hello:{text:'ສະບາຍດີ',say:'sa-BAI-dee'}, thanks:{text:'ຂອບໃຈ',say:'khop-JAI'}, goodbye:{text:'ລາກ່ອນ',say:'lah-GON'}, numbers: nums([['ໜຶ່ງ','neung'],['ສອງ','song'],['ສາມ','sahm'],['ສີ່','see'],['ຫ້າ','hah'],['ຫົກ','hok'],['ເຈັດ','jet'],['ແປດ','paet'],['ເກົ້າ','gao'],['ສິບ','sip']]) },
{ id:'dhivehi', name:'Dhivehi', speechLang:'dv-MV', match:['Dhivehi'], hello:{text:'އައްސަލާމު ޢަލައިކުމް',say:'as-sa-LAH-mu a-LAI-kum'}, thanks:{text:'ޝުކުރިއްޔާ',say:'shoo-koo-ree-YAH'}, goodbye:{text:'ވަކިވެލަން',say:'vah-kee-veh-LAHN'}, numbers: nums([['އެއް','eh'],['ދެ','dhe'],['ތިން','thin'],['ހަތަރު','hah-TAH-roo'],['ފަސް','fas'],['ހަ','ha'],['ހަތް','hath'],['އަށް','ash'],['ނުވަ','NOO-vah'],['ދިހަ','DHEE-hah']]) },
{ id:'burmese', name:'Burmese', speechLang:'my-MM', match:['Burmese'], hello:{text:'မင်္ဂလာပါ',say:'ming-ga-LAH-bah'}, thanks:{text:'ကျေးဇူးတင်ပါတယ်',say:'kyeh-ZOO tin-bah-DEH'}, goodbye:{text:'နှုတ်ဆက်ပါတယ်',say:'hnote-set-bah-DEH'}, numbers: nums([['တစ်','tit'],['နှစ်','hnit'],['သုံး','thoun'],['လေး','lay'],['ငါး','ngah'],['ခြောက်','chauk'],['ခုနှစ်','khun-HNIT'],['ရှစ်','shit'],['ကိုး','koh'],['ဆယ်','seh']]) },
{ id:'sinhala', name:'Sinhala', speechLang:'si-LK', match:['Sinhala'], hello:{text:'ආයුබෝවන්',say:'ah-yu-BOH-wan'}, thanks:{text:'ස්තූතියි',say:'stoo-TEE-yee'}, goodbye:{text:'ගිහින් එන්නම්',say:'gi-HIN en-NAHM'}, numbers: nums([['එක','EH-ka'],['දෙක','DEH-ka'],['තුන','TOO-na'],['හතර','HAH-ta-ra'],['පහ','PAH-ha'],['හය','HAH-ya'],['හත','HAH-ta'],['අට','AH-ta'],['නවය','NAH-va-ya'],['දහය','DAH-ha-ya']]) },
{ id:'tajik', name:'Tajik', speechLang:'tg-TJ', match:['Tajik'], hello:{text:'Салом',say:'sa-LOM'}, thanks:{text:'Ташаккур',say:'ta-SHAK-kur'}, goodbye:{text:'Хайр',say:'khair'}, numbers: nums([['як','yak'],['ду','doo'],['се','seh'],['чор','chor'],['панҷ','panj'],['шаш','shash'],['ҳафт','haft'],['ҳашт','hasht'],['нӯҳ','nooh'],['даҳ','dah']]) },
{ id:'turkmen', name:'Turkmen', speechLang:'tk-TM', match:['Turkmen'], hello:{text:'Salam',say:'sa-LAHM'}, thanks:{text:'Sag boluň',say:'sahg BOH-loong'}, goodbye:{text:'Hoş galyň',say:'hosh GAH-lyng'}, numbers: nums([['bir','beer'],['iki','ee-KEE'],['üç','ooch'],['dört','durt'],['bäş','bash'],['alty','AHL-ty'],['ýedi','YEH-dee'],['sekiz','seh-KEEZ'],['dokuz','DOH-kooz'],['on','on']]) },
{ id:'uzbek', name:'Uzbek', speechLang:'uz-UZ', match:['Uzbek'], hello:{text:'Salom',say:'sa-LOM'}, thanks:{text:'Rahmat',say:'rah-MAHT'}, goodbye:{text:'Xayr',say:'khair'}, numbers: nums([['bir','beer'],['ikki','IK-kee'],['uch','ooch'],['toʻrt','turt'],['besh','besh'],['olti','OL-tee'],['yetti','YET-tee'],['sakkiz','sak-KEEZ'],['toʻqqiz','tok-KEEZ'],['oʻn','on']]) },
{ id:'greenlandic', name:'Greenlandic', speechLang:'kl-GL', match:['Greenlandic'], hello:{text:'Kutaa',say:'koo-TAH'}, thanks:{text:'Qujanaq',say:'koo-YAH-nak'}, goodbye:{text:'Ajunnginniarna',say:'ah-yoon-ngin-nee-AR-na'}, numbers: nums([['ataaseq','ah-TAH-sek'],['marluk','MAR-look'],['pingasut','peen-GAH-soot'],['sisamat','see-SAH-maht'],['tallimat','TAHL-lee-maht'],['arfineq','ar-FEEN-ek'],['arfineq marluk','ar-FEEN-ek MAR-look'],['arfineq pingasut','ar-FEEN-ek peen-GAH-soot'],['qulingiluat','koo-ling-ee-LOO-aht'],['qulit','KOO-lit']]) },
{ id:'antarctica-stations', name:'Research-station English (Antarctica has no native language)', speechLang:'en-US', match:['Scientific Stations (Multilingual)'], hello:{text:'Hello from the research station',say:'heh-LOH'}, thanks:{text:'Thank you',say:'THANK yoo'}, goodbye:{text:'Goodbye — stay warm!',say:'good-BY'}, numbers: nums([['one','wun'],['two','too'],['three','three'],['four','for'],['five','fyv'],['six','siks'],['seven','SEV-en'],['eight','ayt'],['nine','nyn'],['ten','ten']]) },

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

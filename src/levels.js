// De tien levels: wat er rondloopt, hoe het huis eruitziet, welke opdracht je helpt en welk wapen je ermee verdient.
// Dit bestand wordt gebruikt door het spel én door de spelregels (ook in Node), dus zonder three.js.

// volgorde = nummer op de lijn; nooit herschikken, alleen achteraan toevoegen
export const WAPEN_IDS = ['knuppel', 'koevoet', 'bijl', 'schokstok', 'stroom', 'harpoen', 'hagel', 'zwaard', 'pook', 'flits', 'boog', 'ziel'];
export const SOORTEN = ['luis', 'spin', 'licht', 'pop', 'slager', 'schim', 'broed', 'krijs', 'dirigent', 'baas', 'jong'];
const w = id => WAPEN_IDS.indexOf(id);

// pijn = wat één klap van je 100 levenspunten afhaalt (alleen de Huisbaas velt je in één keer); hp = hoeveel hij aankan; zwak = wapens die anderhalve keer zo hard aankomen; bonus = deel van het doelbedrag dat je krijgt als je hem verslaat
export const WEZENS = {
  luis: { pijn: 34, naam: 'De Luisteraar', hp: 9, zwak: ['koevoet'] },
  spin: { pijn: 25, naam: 'De Spin', hp: 4, zwak: ['bijl', 'pook'] },
  licht: { pijn: 35, naam: 'De Lichtvreter', hp: 12, zwak: ['zwaard', 'pook'] },
  pop: { pijn: 40, naam: 'De Paspop', hp: 12, zwak: ['schokstok', 'stroom'] },
  slager: { pijn: 70, naam: 'De Slager', hp: 22, zwak: ['pook', 'zwaard'] },
  schim: { pijn: 40, naam: 'De Schim', hp: 13, zwak: ['zwaard', 'boog'] },
  broed: { pijn: 60, naam: 'De Broedmoeder', hp: 26, zwak: ['stroom', 'pook'] },
  krijs: { pijn: 45, naam: 'De Krijser', hp: 16, zwak: ['hagel', 'harpoen'] },
  dirigent: { pijn: 70, naam: 'De Dirigent', hp: 28, zwak: ['ziel', 'hagel'] },
  baas: { pijn: 100, naam: 'De Huisbaas', hp: 80, zwak: ['ziel'] },
  jong: { pijn: 12, naam: 'Spinnenjong', hp: .8, zwak: [] },
};

// tint = kleurzweem van het beeld, mist = hoe dik de nevel hangt, donker = lampen die niet meer branden, onrust = flikkerende lampen
export const LEVELS = [
  { naam: 'De eerste nacht', wezens: ['luis'], uitleg: 'Hij is blind, maar hoort alles. Loop zacht, hurk, en rust als hij dichtbij is.', opdracht: 'klok', wapen: w('koevoet'), tint: [1, 1, 1], mist: 0, donker: [], onrust: 0 },
  { naam: 'Acht poten', wezens: ['spin', 'spin'], uitleg: 'Ze hangen aan het plafond en springen als je beweegt. Kijk omhoog voor je een kamer in gaat.', opdracht: 'maal', wapen: w('bijl'), tint: [1.02, 1, .9], mist: .1, donker: ['LOG'], onrust: .1, webben: true },
  { naam: 'De Lichtvreter', wezens: ['licht'], uitleg: 'Hij eet licht. Je zaklamp lokt hem, brandende lampen ook. In het donker ziet hij je niet.', opdracht: 'beeld', wapen: w('zwaard'), tint: [.86, .94, 1.12], mist: .15, donker: ['OVL', 'EET'], onrust: .2 },
  { naam: 'Kijk niet weg', wezens: ['pop', 'pop'], uitleg: 'De paspoppen bewegen alleen als niemand kijkt. Blijf je kijken, dan verstarren ze even. Eén van hen is echt. Of twee.', opdracht: 'radio', wapen: w('schokstok'), tint: [1.05, .97, .95], mist: .05, donker: ['KIN'], onrust: .1, poppen: true },
  { naam: 'De Slager', wezens: ['slager'], uitleg: 'Hij ziet je, en stormt in een rechte lijn op je af. Spring opzij: dan knalt hij tegen de muur en is hij even versuft.', opdracht: 'oven', wapen: w('pook'), tint: [1.16, .92, .84], mist: .12, donker: ['KEU'], onrust: .25, bloed: true },
  { naam: 'De Schim', wezens: ['schim', 'luis'], uitleg: 'Je ziet hem niet. Let op zijn voetstappen en zijn adem. Alleen in het licht van je zaklamp krijgt hij vorm.', opdracht: 'ogen', wapen: w('flits'), tint: [.9, 1, 1.06], mist: .5, donker: ['HAL', 'LOG'], onrust: .2 },
  { naam: 'Het nest', wezens: ['broed'], uitleg: 'Zij blijft jongen krijgen zolang haar eieren heel zijn. Sla de eieren kapot voor je haar aanvalt.', opdracht: 'lied', wapen: w('stroom'), tint: [.98, 1.06, .86], mist: .25, donker: ['K1', 'BIB'], onrust: .3, webben: true, eieren: true },
  { naam: 'De Krijser', wezens: ['krijs', 'licht'], uitleg: 'Haar schreeuw dooft je zaklamp en maakt je benen zwaar. Breek de zichtlijn, of sla haar voor ze ademhaalt.', opdracht: 'graf', wapen: w('hagel'), tint: [.88, .92, 1.1], mist: .4, donker: ['HAL', 'SLP', 'BAD'], onrust: .5 },
  { naam: 'De Dirigent', wezens: ['dirigent', 'pop', 'spin'], uitleg: 'Hij hoort je hart. Klinkt er één lange toon, dan staat hij zo in jouw kamer. Ga dan naar een andere.', opdracht: 'hart', wapen: w('ziel'), tint: [1.08, .88, .96], mist: .3, donker: ['SAL', 'OVL', 'KEU', 'K2'], onrust: .6 },
  { naam: 'De Huisbaas', wezens: ['baas', 'luis'], uitleg: 'Zoek de drie stukken van de huissleutel. Met elk stuk wordt hij sneller. Open de voordeur, hou vol, en ontsnap.', opdracht: 'uit', wapen: -1, tint: [1.14, .84, .82], mist: .35, donker: ['SAL', 'KIN', 'BIB', 'K1'], onrust: .8, bloed: true, finale: true },
];
export const AANTAL_LEVELS = LEVELS.length;
export const PIJN_GEEST = 30;
export const level = nr => LEVELS[Math.max(1, Math.min(AANTAL_LEVELS, nr)) - 1];
export const HOOFD = LEVELS.map(l => l.opdracht);
// extra opdrachten die in elk level kunnen opduiken; [vanaf level, vast wapen of -1 voor iets kostbaars]
export const EXTRA = { put: [1, -1], graflicht: [2, -1], kluis: [1, -1], pop: [1, -1], speeldoos: [1, -1], kaarsen: [2, -1], sleutels: [2, -1], nest: [3, -1], bad: [4, w('harpoen')], portret: [5, w('boog')] };

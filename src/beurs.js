// Je spaarpot: geld, gekochte wapens, talenten, rang en wat je verzameld hebt. Blijft op dit toestel bewaard, over alle speelwijzen heen.
import { WAPEN_IDS } from './levels.js';
const n = id => WAPEN_IDS.indexOf(id), leeg = () => ({ geld: 0, xp: 0, w: [], x: {}, scherf: [], uit: {}, best: {}, dag: '' });
export const WINKEL = [
  { id: 'knuppel', prijs: 0, wat: 'Slaat iets omver. Gaat nooit stuk.' }, { id: 'koevoet', prijs: 200, wat: 'Anderhalf keer zo hard als de knuppel.' }, { id: 'bijl', prijs: 450, wat: 'Zwaar en traag, maar raak.' }, { id: 'flits', prijs: 700, wat: 'Verblindt van een afstand. Goed om weg te komen.' },
  { id: 'schokstok', prijs: 1000, wat: 'Legt een monster drie tellen stil.' }, { id: 'pook', prijs: 1400, wat: 'Zet een monster in brand.' }, { id: 'zwaard', prijs: 2000, wat: 'Snel, ver en scherp.' }, { id: 'boog', prijs: 2700, wat: 'Schiet stil en hard, van ver.' },
  { id: 'harpoen', prijs: 3500, wat: 'Schiet een monster door de kamer.' }, { id: 'hagel', prijs: 4500, wat: 'Van dichtbij blijft er weinig over.' }, { id: 'stroom', prijs: 6000, wat: 'Vijf tellen tegen de grond, van ver.' }, { id: 'ziel', prijs: 9000, wat: 'Het sterkste wapen van het huis.' },
].map(x => ({ ...x, n: n(x.id) }));
export const TALENT = [{ id: 'zolen', naam: 'Vilten zolen', prijs: 350, wat: 'Je stappen klinken veel zachter.' }, { id: 'oog', naam: 'Noors oog', prijs: 600, wat: 'Je ziet voorwerpen glinsteren zonder zaklamp.' }, { id: 'nacht', naam: 'Een extra nacht', prijs: 900, wat: 'Je hebt zes nachten in plaats van vijf om te ontsnappen.' }];
const RANG = ['Verdwaald', 'Bezoeker', 'Sluiper', 'Speurder', 'Sleuteldrager', 'Nachtwaker', 'Ontsnapper', 'Huiskenner', 'Uitdrijver', 'De tiende nacht'], GRENS = [0, 100, 300, 700, 1300, 2200, 3500, 5500, 8500, 13000];
export const SCHERVEN = ['De sleutelbos hangt nog bij haar thuis.', 'Ze had soep opgezet. Ze dacht: ik ben zo terug.', 'In de spiegel zwaaide ze. De spiegel zwaaide later.', 'Ze telde de treden. Elke nacht was er één meer.', 'Iemand had haar naam al in de muur gekrast. Oud hout, oude kras.', 'Ze hoorde haar moeder beneden. Haar moeder is al jaren dood.', 'Ze sliep in de kast, met de deur op een kier. Er sliep nog iemand.', 'Het huis leerde haar lach als laatste. Die klopt nog niet.', 'Er stonden negen paar schoenen in de hal. Het negende paar was van haar.', 'Ze vroeg: wie ben jij? Het zei: wie ben jij?', 'Ze heeft jouw nummer niet gedraaid. Dat deed haar hand.', 'Als je dit ziet, zit ze ook in jou. Neem haar mee naar buiten.'];
const vandaag = () => { const v = new Date(); return `${v.getFullYear()}-${v.getMonth() + 1}-${v.getDate()}`; };
class Beurs {
  constructor() { this.bij = new Set(); this.lees(); }
  lees() { try { this.d = { ...leeg(), ...JSON.parse(localStorage.getItem('beurs') || '{}') }; } catch { this.d = leeg(); } this.d.geld = Math.max(0, Math.round(+this.d.geld || 0)); this.d.xp = Math.max(0, +this.d.xp || 0); for (const k of ['w', 'scherf']) if (!Array.isArray(this.d[k])) this.d[k] = []; for (const k of ['x', 'uit', 'best']) if (!this.d[k] || typeof this.d[k] !== 'object') this.d[k] = {}; }
  bewaar() { try { localStorage.setItem('beurs', JSON.stringify(this.d)); } catch { } for (const f of this.bij) f(); }
  // geeft de naam van je nieuwe rang terug als je er een bij hebt
  erbij(geld, xp = 0) { const r = this.rang.i; this.d.geld += Math.round(geld); this.d.xp += Math.round(xp); this.bewaar(); return this.rang.i > r ? this.rang.naam : ''; }
  get rang() { let i = 0; while (i + 1 < RANG.length && this.d.xp >= GRENS[i + 1]) i++; const a = GRENS[i], b = GRENS[i + 1]; return { i, naam: RANG[i], volgende: RANG[i + 1] || '', deel: b ? (this.d.xp - a) / (b - a) : 1, nog: b ? b - this.d.xp : 0 }; }
  heeft(id) { const w = WINKEL.find(x => x.id === id); return w ? !w.prijs || this.d.w.includes(w.n) : !!this.d.x[id]; }
  koop(id) { const w = WINKEL.find(x => x.id === id), t = TALENT.find(x => x.id === id), p = (w || t)?.prijs; if (p === undefined || this.heeft(id) || this.d.geld < p) return false; this.d.geld -= p; if (w) this.d.w.push(w.n); else this.d.x[id] = 1; this.bewaar(); return true; }
  get wapens() { return [...new Set(this.d.w.filter(i => Number.isInteger(i) && i > 0 && i < WAPEN_IDS.length))]; }
  // het eerstvolgende waar je voor spaart
  // waar je voor spaart: het beste dat je nu kunt betalen, en anders het goedkoopste dat nog komt
  get doel() { const L = [...WINKEL, ...TALENT].filter(x => !this.heeft(x.id)).sort((a, b) => a.prijs - b.prijs); return L.filter(x => x.prijs <= this.d.geld).pop() || L[0] || null; }
  // de eerste ontsnapping van de dag levert extra op
  get dagKlaar() { return this.d.dag === vandaag(); } dagBonus() { if (this.dagKlaar) return 0; this.d.dag = vandaag(); return 250; }
}
export const beurs = new Beurs();

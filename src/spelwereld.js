// De spelregels en de gedeelde wereld: wie er is, hoe het huis erbij staat, de levels, beloningen en de ontsnapping.
// Draait in Node (de app en de link) én gewoon in de browser: van wie alleen speelt, of van wie een kamer maakt.
import { LEVELS, AANTAL_LEVELS, HOOFD, EXTRA, WEZENS, PIJN_GEEST, WAPEN_IDS, level } from './levels.js';
export const MAX = 8;
const eindig = (a, n) => Array.isArray(a) && a.length === n && a.every(x => Number.isFinite(x)), rond = x => Math.round(x * 1e4) / 1e4;
const GELUID = new Set(['zap', 'harpoen', 'kassa', 'slot', 'klok', 'snaar', 'bons', 'spoel', 'bel', 'klap', 'pak', 'gooi', 'kraak', 'knop', 'lucifer', 'stof', 'zit', 'taser', 'stroom', 'schot', 'zwaai', 'raakVlees', 'kluisOpen', 'kettingen', 'hoest', 'speeldoos', 'scheur', 'giechel', 'geestKrijs', 'spinSis', 'kaarsUit', 'sleutel', 'breek', 'krijsLang', 'brul', 'storm', 'vreet', 'slotOpen', 'steen', 'hartslag', 'noot', 'flitsKlik', 'graaf', 'dirigent', 'ei', 'sis', 'mPiep', 'krijs']);
const SCENE = 8000; // zo lang kun je bekijken hoe het afliep, voor je bijkomt of het level opnieuw begint
const inHuis = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) && p[1] > -3 && p[1] < 10 && (p[2] > -.5 ? p[0] > -.5 && p[0] < 13.5 && p[2] < 10.5 : p[0] > -9.5 && p[0] < 23.5 && p[2] > -30.5); // huis of tuin

// Een ronde: waardevolle spullen naar de kist brengen tot het doelbedrag gehaald is. Schade kost geld, breekbare dingen kunnen kapot.
class Ronde {
  constructor(w) { this.w = w; this.kandidaten = null; this.kist = null; this.nieuw(); }
  nieuw() { clearInterval(this.heelT); clearTimeout(this.stroomT); clearTimeout(this.uitT); clearTimeout(this.ademT); Object.assign(this, { verhaal: 0, klaarMis: new Set(), adem: 0, buiten: new Set(), zij: [], start: 0, kamer: new Map(), nr: 1, totaal: 0, fase: 'wacht', geld: 0, doel: 0, waarde: new Map(), basis: new Map(), kapot: new Set(), binnen: new Set(), neer: new Set(), hoe: new Map(), hp: new Map(), au: new Map(), monsters: 0, msoort: [], mst: null, laatsteSchade: new Map(), wapens: new Set([0]), pk: [], pid: 0, mis: [], mstand: {}, beloond: new Set(), stroom: 1 }); }
  hervat(b) { if (b.v) { this.verhaal = 1; this.wapens = new Set((Array.isArray(b.w) ? b.w : []).filter(i => Number.isInteger(i) && i >= 0 && i < WAPEN_IDS.length)); return; } const nr = Math.floor(+b.nr); if (nr >= 1 && nr <= AANTAL_LEVELS) this.nr = nr; if (Array.isArray(b.w)) for (const i of b.w) if (Number.isInteger(i) && i > 0 && i < WAPEN_IDS.length) this.wapens.add(i); this.totaal = Math.max(0, Math.min(1e6, Math.round(+b.g) || 0)); }
  stand() { return { zaad: this.zaad, zij: this.zij, nr: this.nr, doel: this.doel, geld: this.geld, totaal: this.totaal, fase: this.fase, waarde: [...this.waarde], basis: [...this.basis], kapot: [...this.kapot], binnen: [...this.binnen], neer: [...this.neer], hoe: [...this.hoe].filter(x => this.neer.has(x[0])), hp: [...this.hp], monsters: this.monsters, msoort: this.msoort, kist: this.kist, wapens: [...this.wapens], pk: this.pk, mis: this.mis, mstand: this.mstand, stroom: this.stroom, beloond: [...this.beloond], adem: this.adem, buiten: [...this.buiten] }; }
  heeft(i) { return this.wapens.has(i) || this.pk.some(k => k.w === i); }
  // een wapen van een vorig level dat je gemist hebt
  gemist() { for (let i = 0; i < this.nr - 1; i++) { const w = LEVELS[i].wapen; if (w > 0 && !this.heeft(w)) return w; } return -1; }
  legWapen(w, p, k) { const x = { pid: ++this.pid, w, p: p || null, k: k || null, z: Math.round(Math.random() * 1e6) / 1e6 }; this.pk.push(x); this.w.allen({ t: 'wapens', w: [...this.wapens], pk: this.pk, erbij: x.pid }); return x; }
  // Twee wapens per level liggen verstopt in een lade, kast, kluis of luik (in level 1 één ervan in de hal). bergplek.js kiest de plek. Het wapen van de opdracht van dit level hoort daar niet bij.
  legHuis(LV) { const id = n => WAPEN_IDS.indexOf(n), L = [['koevoet', 1], ['pook', 1], ['bijl', 1], ['schokstok', 2], ['zwaard', 3], ['harpoen', 3], ['flits', 4], ['boog', 5], ['stroom', 5], ['hagel', 6], ['ziel', 9]].filter(([n, v]) => this.nr >= v && !this.heeft(id(n)) && id(n) !== LV.wapen && !this.mis.some(m => (EXTRA[m]?.[1] ?? LEVELS[HOOFD.indexOf(m)]?.wapen) === id(n))).slice(0, 4), K = ['SAL', 'EET', 'KEU', 'BIB', 'SLP', 'KIN', 'LOG', 'BAD', 'K1', 'K2', 'ZOL'], trek = X => X.splice(Math.random() * X.length | 0, 1)[0]; for (let i = 0; i < 2 && L.length; i++) this.pk.push({ pid: ++this.pid, w: id(trek(L)[0]), p: null, k: this.nr === 1 && !i ? 'HAL' : trek(K), z: Math.round(Math.random() * 1e6) / 1e6 }); }
  stroomUit() { if (this.fase !== 'bezig' && this.fase !== 'gehaald') return; this.stroom = 0; this.mstand.generator = {}; this.w.allen({ t: 'stroom', aan: 0 }); }
  // Het verhaal: hetzelfde huis, maar niets komt vanzelf. verhaal.js bepaalt wat er ligt, wat er rondloopt en wanneer de stroom uitvalt.
  beginVerhaal() { const w = this.w; w.ding = new Map(); w.eig = new Map(); for (const k of ['waarde', 'basis', 'kapot', 'binnen', 'neer', 'hp', 'au', 'beloond']) this[k].clear(); this.verslagen = new Set(); clearInterval(this.heelT); this.heelT = setInterval(() => this.heel(), 1000); this.heelT.unref?.(); Object.assign(this, { geld: 0, doel: 0, mst: null, stroom: 1, mstand: {}, mis: [], zij: [], pk: [], adem: 1, zaad: 0, msoort: ['luis'], monsters: 1, fase: 'bezig', start: Date.now() }); w.allen({ t: 'ronde', ...this.stand(), wacht: 1e9, zelfde: 0 }); }
  leesVerhaal(m) {
    if (Array.isArray(m.waarde)) { const bij = m.waarde.filter(x => Array.isArray(x) && this.kandidaten.some(k => k[0] === x[0]) && x[1] > 0 && !this.kapot.has(x[0]) && !this.binnen.has(x[0])).slice(0, 20); for (const [k, v] of bij) { this.waarde.set(k, v); this.basis.set(k, v); } if (m.doel > 0) this.doel = m.doel; this.w.allen({ t: 'schaal', doel: this.doel, waarde: bij, msoort: this.msoort, n: 1, op: 0 }); }
    if (Number.isInteger(m.leg) && m.leg >= 0 && m.leg < WAPEN_IDS.length && inHuis(m.p)) this.legWapen(m.leg, m.p);
    if (m.uit) this.stroomUit();
  }
  begin(zelfde) { if (this.verhaal) return this.beginVerhaal(); // nieuw level: huis terug zoals het was, nieuwe waarden
    clearTimeout(this.uitT); clearTimeout(this.ademT); this.buiten.clear(); const LV = level(this.nr); this.adem = 2; this.verslagen = new Set(); clearTimeout(this.tv); clearTimeout(this.stroomT); const w = this.w; w.ding = new Map(); w.eig = new Map(); this.waarde.clear(); this.basis.clear(); this.kapot.clear(); this.binnen.clear(); this.neer.clear(); this.hp.clear(); this.au.clear(); clearInterval(this.heelT); this.heelT = setInterval(() => this.heel(), 1000); this.heelT.unref?.(); this.geld = 0; this.mst = null; this.stroom = 1; this.mstand = {}; this.beloond.clear(); if (!zelfde) this.zaad = Math.random();
    let z = this.zaad * 2147483646 + 1 | 0; const rnd = () => (z = z * 16807 % 2147483647) / 2147483647, L = [...this.kandidaten].sort(() => 0).map(x => [x, rnd()]).sort((a, b) => a[1] - b[1]).map(x => x[0]), n = Math.min(L.length, 9 + this.nr * 2); let som = 0; const trekW = b => Math.max(30, Math.round(b * (.7 + rnd() * .6) / 10) * 10);
    for (const [id, b] of L.slice(0, n)) { const v = trekW(b); this.waarde.set(id, v); this.basis.set(id, v); som += v; }
    // meer spelers = meer buit, een hoger doel en meer monsters; wat er extra bij kan komen ligt nu al vast
    this.rest = L.slice(n, n + 21).map(([id, b]) => [id, trekW(b)]); this.som = this.som1 = som; this.extraN = 0; const EX = ['luis', 'spin', 'licht', 'pop', 'slager', 'schim', 'krijs'].filter(s => LEVELS.findIndex(l => l.wezens.includes(s)) < this.nr - 1); this.extraM = [0, 1, 2].map(() => EX.length ? EX[rnd() * EX.length | 0] : 'luis');
    // zijopdrachten: twee per ronde, met een bonus
    const ZIJ = [['heel', 'Laat niets kapotgaan', 300 + this.nr * 100, 1], ['kelder', 'Haal 3 dingen uit de kelder', 250 + this.nr * 80, 3], ['zolder', 'Haal 2 dingen van de zolder', 250 + this.nr * 80, 2], ['monster', 'Versla of verdoof een monster', 400 + this.nr * 100, 1], ['snel', 'Haal het doel binnen 6 minuten', 350 + this.nr * 100, 1]].filter(z => z[0] === 'kelder' ? [...this.waarde.keys()].filter(k => this.kamer.get(k) === 'k').length >= 3 : z[0] === 'zolder' ? [...this.waarde.keys()].filter(k => this.kamer.get(k) === 'z').length >= 2 : true);
    this.zij = ZIJ.map(z => [z, rnd()]).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([z]) => ({ s: z[0], tekst: z[1], bonus: z[2], nodig: z[3], tel: 0, klaar: 0 })); this.start = Date.now();
    this.meet(); this.fase = 'bezig'; if (LV.finale) this.zij = []; this.monsters = this.msoort.length;
    // de hoofdopdracht van dit level, hoogstens twee gemiste van vorige levels, en twee extra
    if (!zelfde) { const over = HOOFD.slice(0, this.nr - 1).filter((m, i) => !this.klaarMis.has(m) && LEVELS[i].wapen > 0 && !this.heeft(LEVELS[i].wapen)).slice(-2);
      const extra = Object.keys(EXTRA).filter(m => this.nr >= EXTRA[m][0] && !(EXTRA[m][1] > 0 && this.heeft(EXTRA[m][1]))).map(m => [m, rnd() - (EXTRA[m][1] > 0 ? .5 : 0)]).sort((a, b) => a[1] - b[1]).slice(0, LV.finale ? 0 : 2).map(x => x[0]);
      this.mis = [LV.opdracht, ...over, ...extra]; }
    this.pk = this.pk.filter(x => x.p); this.legHuis(LV);
    // vanaf level 2 valt de stroom een keer uit
    if (this.nr >= 2 && !LV.finale && (this.nr === 2 || Math.random() < .5)) this.stroomT = setTimeout(() => this.stroomUit(), (60 + Math.random() * 90) * 1000);
    w.allen({ t: 'ronde', ...this.stand(), wacht: zelfde ? 20 : 30, zelfde: zelfde ? 1 : 0 });
  }
  // doelbedrag, buit en monsters volgens hoeveel spelers er zijn; geeft terug wat er aan buit bij kwam
  meet() {
    const LV = level(this.nr), n = Math.max(1, this.w.sp.size), bij = []; while (!LV.finale && this.extraN < (n - 1) * 3 && this.rest.length) { this.extraN++; const [k, v] = this.rest.shift(); if (this.waarde.has(k) || this.kapot.has(k)) continue; this.waarde.set(k, v); this.basis.set(k, v); this.som += v; bij.push([k, v]); }
    this.doel = LV.finale ? 0 : Math.max(100, Math.round(Math.min(this.som * .72, this.som1 * Math.min(.62, .46 + .018 * this.nr) * (1 + .28 * (n - 1))) / 50) * 50); this.msoort = [...LV.wezens, ...this.extraM.slice(0, n >= 7 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0)]; this.monsters = this.msoort.length; return bij;
  }
  schaal() { if (this.verhaal || this.fase !== 'bezig' || !this.rest) return; const oud = this.doel, m = this.msoort.join(), bij = this.meet(); if (oud === this.doel && m === this.msoort.join() && !bij.length) return; this.w.allen({ t: 'schaal', doel: this.doel, waarde: bij, msoort: this.msoort, n: this.w.sp.size, op: this.doel > oud ? 1 : 0 }); this.doelCheck(); }
  // levenspunten: 100 is heel. Wie een tijdje niet geraakt wordt, komt langzaam weer bij.
  leven(d, n, s) { n = Math.max(0, Math.min(100, Math.round(n))); if (n >= 100) this.hp.delete(d); else this.hp.set(d, n); this.w.allen({ t: 'leven', id: d, hp: n, s }); }
  heel() { if (this.fase !== 'bezig' && this.fase !== 'gehaald') return; const nu = Date.now(); for (const [d, n] of [...this.hp]) if (!this.w.sp.has(d)) this.hp.delete(d); else if (!this.neer.has(d) && nu - (this.au.get(d) || 0) > 9000) this.leven(d, n + 3); }
  geveld(d, s = 'val') { this.neer.add(d); this.hoe.set(d, s); this.hp.set(d, 0); this.w.allen({ t: 'neer', id: d, s }); this.check(); }
  op(d, door, n) { if (!this.neer.delete(d)) return; this.au.set(d, Date.now()); this.w.allen({ t: 'op', id: d, door }); this.leven(d, n); }
  lees(p, m) {
    const id = k => Number.isInteger(k) && k > 0 && k < 4000;
    if (m.t === 'kandidaten' && this.kandidaten && this.fase === 'wacht') { if (this.kandidaten.length) this.begin(); }
    else if (m.t === 'kandidaten' && !this.kandidaten && Array.isArray(m.d) && Array.isArray(m.kist) && m.kist.length === 6 && m.kist.every(Number.isFinite)) { this.kandidaten = m.d.filter(x => Array.isArray(x) && id(x[0]) && Number.isFinite(x[1]) && x[1] > 0 && x[1] < 5000).slice(0, 300); this.kamer = new Map(m.d.filter(x => x[3] === 'k' || x[3] === 'z').map(x => [x[0], x[3]])); this.breek = new Map(m.d.filter(x => Number.isFinite(x[2]) && x[2] > 0).map(x => [x[0], Math.max(1.5, x[2])])); this.grote = new Set(m.d.filter(x => x[4]).map(x => x[0])); this.kist = m.kist; if (this.fase === 'wacht' && this.kandidaten.length) this.begin(); }
    else if (m.t === 'schade' && this.fase !== 'verloren' && id(m.d) && Number.isFinite(m.k)) { const k = m.d, w = this.waarde.get(k); if (w === undefined || this.binnen.has(k) || this.kapot.has(k)) return; const nu = Date.now(); if (nu - (this.laatsteSchade.get(k) || 0) < 150) return; this.laatsteSchade.set(k, nu); const kr = Math.min(12, m.k); if (kr < 1.3) return; const br = this.breek.get(k), b = this.basis.get(k), zacht = br ? 3.4 / br : .6, weg = Math.max(10, Math.round(b * Math.min(.45, .07 * zacht * (kr - 1.1) ** 1.3) / 10) * 10), nw = w - weg;
      if ((br && kr > br) || nw < b * .12) { this.kapot.add(k); this.waarde.set(k, 0); this.w.allen({ t: 'kapot', d: k, v: w }); this.w.ding.delete(k); this.w.eig.delete(k); } else { this.waarde.set(k, nw); this.w.allen({ t: 'waarde', d: k, w: nw, v: weg }); } }
    else if (m.t === 'vh') { if (this.verhaal && this.kandidaten) this.leesVerhaal(m); }
    else if (m.t === 'fix' && id(m.d) && this.neer.has(m.d) && !this.neer.has(p.id) && Number.isInteger(m.n) && m.n > 0 && m.n < 9) this.w.allen({ t: 'fix', d: m.d, n: m.n, wie: p.id });
    else if (m.t === 'vrij') this.w.sp.get(this.w.leider)?.l.stuur(JSON.stringify({ t: 'vrij', wie: p.id }));
    else if (m.t === 'red' && id(m.d) && this.neer.has(m.d) && !this.neer.has(p.id)) this.op(m.d, p.id, 60);
    else if (m.t === 'pijn' && p.id === this.w.leider && id(m.d) && this.w.sp.has(m.d) && !this.neer.has(m.d) && (this.fase === 'bezig' || this.fase === 'gehaald') && !this.buiten.has(m.d)) { const v = m.s === 'geest' ? PIJN_GEEST : WEZENS[m.s]?.pijn; if (!v) return; this.au.set(m.d, Date.now()); const n = (this.hp.get(m.d) ?? 100) - v; if (n <= 0) this.geveld(m.d, m.s); else this.leven(m.d, n, m.s); }
    else if (m.t === 'neer' && p.id === this.w.leider && id(m.d) && this.w.sp.has(m.d) && !this.neer.has(m.d) && (this.fase === 'bezig' || this.fase === 'gehaald') && !this.buiten.has(m.d)) this.geveld(m.d);
    else if (m.t === 'mslag' && Number.isInteger(m.i) && m.i >= 0 && m.i < 14 && Number.isInteger(m.w) && this.wapens.has(m.w)) { const L = this.w.sp.get(this.w.leider); if (L && L !== p) L.l.stuur(JSON.stringify({ t: 'mslag', i: m.i, w: m.w, x: +m.x || 0, z: +m.z || 0, k: Math.max(.1, Math.min(1, +m.k || 1)), wie: p.id })); }
    else if (m.t === 'pak' && Number.isInteger(m.pid)) { const i = this.pk.findIndex(k => k.pid === m.pid); if (i < 0) return; const [k] = this.pk.splice(i, 1); this.wapens.add(k.w); this.w.allen({ t: 'wapens', w: [...this.wapens], pk: this.pk, nieuw: k.w, wie: p.naam, wieId: p.id }); }
    else if (m.t === 'mis' && typeof m.id === 'string' && (this.mis.includes(m.id) || m.id === 'generator' || m.id === 'eieren') && m.s && typeof m.s === 'object') { const j = JSON.stringify(m.s); if (j.length > 600) return; this.mstand[m.id] = m.s; this.w.allen({ t: 'mis', id: m.id, s: m.s, wie: p.id }, p); }
    else if (m.t === 'beloon' && typeof m.id === 'string' && (this.mis.includes(m.id) || (m.id === 'generator' && this.stroom === 0)) && !this.beloond.has(m.id) && inHuis(m.p) && (this.fase === 'bezig' || this.fase === 'gehaald')) { this.beloond.add(m.id); this.beloon(m.id, m.p, p); }
    else if (m.t === 'stroom' && m.aan && this.stroom === 0) { this.stroom = 1; this.w.allen({ t: 'stroom', aan: 1, wie: p.naam }); }
    else if (m.t === 'gs' && p.id === this.w.leider && Array.isArray(m.g) && m.g.length <= 6 && m.g.every(x => Array.isArray(x) && x.length === 5 && x.every(Number.isFinite))) this.w.allen({ t: 'gs', g: m.g }, p, true);
    else if (m.t === 'gweg' && Number.isInteger(m.i) && m.i >= 0 && m.i < 6) { const L = this.w.sp.get(this.w.leider); if (L && L !== p) L.l.stuur(JSON.stringify({ t: 'gweg', i: m.i, wie: p.id })); }
    else if (m.t === 'mweg' && p.id === this.w.leider) this.telZij('monster');
    else if (m.t === 'mdood' && p.id === this.w.leider && WEZENS[m.s] && m.s !== 'jong') { // een monster verslaan levert een deel van het doel op (één keer per soort per level)
      this.telZij('monster'); if (this.verslagen.has(m.s) || !this.doel) return this.w.allen({ t: 'verslagen', s: m.s, v: 0, geld: this.geld }); this.verslagen.add(m.s); const v = Math.round(this.doel * (level(this.nr).wezens[0] === m.s ? .25 : .12) / 10) * 10; this.geld += v; this.w.allen({ t: 'verslagen', s: m.s, v, geld: this.geld }); this.doelCheck(); }
    else if (m.t === 'buiten' && this.nr >= AANTAL_LEVELS && this.fase === 'bezig' && this.mstand.uit?.open && !this.neer.has(p.id) && !this.buiten.has(p.id)) { this.buiten.add(p.id); this.w.allen({ t: 'buiten', id: p.id }); if (this.buiten.size === 1) this.uitT = setTimeout(() => this.ontsnapt(), 30000); this.checkUit(); }
    else if (m.t === 'opnieuw' && this.fase === 'ontsnapt') { this.nieuw(); this.fase = 'bezig'; this.begin(); }
    else if (m.t === 'trek' && id(m.d) && Array.isArray(m.o) && Array.isArray(m.p) && [...m.o, ...m.p].length === 6 && [...m.o, ...m.p].every(x => Number.isFinite(x) && Math.abs(x) < 40)) this.w.allen({ t: 'trek', wie: p.id, d: m.d, o: m.o, p: m.p, los: m.los ? 1 : 0 }, p);
    else if (m.t === 'raak' && id(m.d) && this.w.sp.has(m.d) && [m.x, m.z, m.k].every(Number.isFinite)) this.w.sp.get(m.d).l.stuur(JSON.stringify({ t: 'raak', x: Math.max(-30, Math.min(30, m.x)), z: Math.max(-30, Math.min(30, m.z)), k: Math.min(60, Math.max(0, m.k)) }));
    else if (m.t === 'einde' && this.fase === 'gehaald') { this.totaal += this.geld; this.nr = Math.min(AANTAL_LEVELS, this.nr + 1); this.begin(); }
    else if (m.t === 'm' && p.id === this.w.leider && Array.isArray(m.s) && m.s.length <= 14 && m.s.every(x => Array.isArray(x) && (x.length === 8 || x.length === 9) && x.every(Number.isFinite))) { this.mst = m.s; this.w.allen({ t: 'm', s: m.s }, p, true); }
  }
  // beloning van een opdracht: een wapen dat nog niemand heeft, of een kostbaar voorwerp dat naar de kist moet
  beloon(id, plek, p) {
    if (this.verhaal) return;
    const i = HOOFD.indexOf(id), vast = i >= 0 ? LEVELS[i].wapen : EXTRA[id]?.[1] ?? -1; if (i >= 0) this.klaarMis.add(id);
    const g = this.gemist(), v = vast > 0 && !this.heeft(vast) ? vast : vast <= 0 && g > 0 && Math.random() < (id === 'generator' ? 1 : .5) ? g : -1;
    if (v > 0) { this.legWapen(v, plek); this.w.allen({ t: 'schat', id, wie: p.naam, wapen: v }); return; }
    const L = (this.kandidaten || []).filter(([k, b]) => !this.waarde.has(k) && !this.kapot.has(k) && !this.binnen.has(k) && !this.w.eig.has(k) && b >= 250); if (!L.length) return;
    const [k] = L[Math.floor(Math.random() * L.length)], w = Math.round((700 + Math.random() * 500 + this.nr * 150) / 10) * 10; this.waarde.set(k, w); this.basis.set(k, w); this.w.ding.set(k, [...plek, 0, 0, 0, 1]); this.w.eig.delete(k);
    this.w.allen({ t: 'schat', id, wie: p.naam, d: k, w, p: plek });
  }
  telZij(s) { const z = this.zij.find(z => z.s === s && !z.klaar); if (!z) return; z.tel++; if (z.tel >= z.nodig) { z.klaar = 1; this.geld += z.bonus; } this.w.allen({ t: 'zij', zij: this.zij, geld: this.geld }); }
  // speel je alleen, dan kom je in elk level twee keer zelf weer bij
  check() { if (this.fase !== 'bezig' && this.fase !== 'gehaald') return; const L = [...this.w.sp.values()].filter(q => !q.weg && !this.buiten.has(q.id)); if (this.w.sp.size === 1 && this.adem > 0 && L.length && this.neer.has(L[0].id)) { const id = L[0].id; if (!this.verhaal) this.adem--; this.w.allen({ t: 'adem', n: this.adem }); clearTimeout(this.ademT); this.ademT = setTimeout(() => { this.op(id, 0, 70); }, SCENE); return; }
    if (this.buiten.size) return this.checkUit(); if (L.length && L.every(q => this.neer.has(q.id))) { this.fase = 'verloren'; this.w.allen({ t: 'fase', fase: 'verloren' }); this.tv = setTimeout(() => this.w.sp.size && this.begin(true), SCENE + 1000); } }
  // level 10: iedereen die nog op zijn benen staat is buiten
  checkUit() { if (this.buiten.size && [...this.w.sp.values()].every(q => q.weg || this.buiten.has(q.id) || this.neer.has(q.id))) this.ontsnapt(); }
  ontsnapt() { if (this.fase === 'ontsnapt') return; clearTimeout(this.uitT); this.fase = 'ontsnapt'; const n = this.w.sp.size; this.w.allen({ t: 'fase', fase: 'ontsnapt', buiten: [...this.buiten], n, totaal: this.totaal }); }
  // kijken of een voorwerp in de kist ligt
  plek(k, q) { const K = this.kist, w = this.waarde.get(k); if (!K || w === undefined || this.binnen.has(k) || this.kapot.has(k) || this.fase === 'verloren' || this.fase === 'wacht' || this.fase === 'ontsnapt') return false; const g = this.grote?.has(k), b = g ? .5 : 0; /* grote dingen passen er niet helemaal in: tegen of op de kist is genoeg */ if (q[0] < K[0] - b || q[0] > K[1] + b || q[2] < K[2] - b || q[2] > K[3] + b || q[1] < K[4] || q[1] > K[5] + (g ? .65 : 0)) return false;
    this.binnen.add(k); this.geld += w; const vk = this.kamer.get(k); if (vk) this.telZij(vk === 'k' ? 'kelder' : 'zolder'); this.w.ding.delete(k); this.w.eig.delete(k); this.w.allen({ t: 'binnen', d: k, w, geld: this.geld }); this.doelCheck(); return true; }
  doelCheck() { if (!this.verhaal && this.fase === 'bezig' && this.doel && this.geld >= this.doel) { if (!this.kapot.size) this.telZij('heel'); if (Date.now() - this.start < 360000) this.telZij('snel'); this.fase = 'gehaald'; this.w.allen({ t: 'fase', fase: 'gehaald' }); } }
}

export class Wereld {
  constructor() { this.sp = new Map(); this.leeg(); this.r = new Ronde(this); this.leider = 0; this.tik = setInterval(() => this.stuurStanden(), 50); this.tik.unref?.(); this.pols = setInterval(() => { for (const p of this.sp.values()) { if (Date.now() - p.l.leeft > 45000) p.l.kap(); else p.l.ping(); } }, 10000); this.pols.unref?.(); }
  sluit() { clearInterval(this.tik); clearInterval(this.pols); this.r.nieuw(); clearTimeout(this.r.tv); }
  leeg() { this.club = null; this.ding = new Map(); this.eig = new Map(); this.doel = new Map(); this.lamp = new Map(); this.act = new Map(); }
  // l = een verbinding met stuur(tekst of object), bin(bytes), stop(), kap(), ping() en leeft; dat kan een WebSocket, een rechtstreekse lijn of je eigen venster zijn
  aansluiten(l) {
    let p = null, t0 = Date.now(), n = 0;
    l.bericht = (soort, d) => { const t = Date.now(); if (t - t0 > 1000) { t0 = t; n = 0; } if (++n > 400) return l.kap(); if (!p) { if (soort !== 1) return; const m = JSON.parse(d); if (m.t !== 'hoi') return; p = this.binnen(l, m); return; } if (soort === 2) this.stem(p, d); else this.lees(p, JSON.parse(d)); };
    l.dicht = () => { if (p) this.buiten(p); p = null; }; const w = setTimeout(() => p || l.kap(), 15000); w.unref?.();
  }
  allen(o, niet, mag) { const s = JSON.stringify(o); for (const p of this.sp.values()) if (p !== niet) p.l.stuur(s, mag); }
  binnen(l, m) {
    if (this.sp.size >= MAX) { l.stuur({ t: 'vol', max: MAX }); l.stop(); return null; }
    if (!this.sp.size && m.b && this.r.fase === 'wacht') this.r.hervat(m.b); // verder waar je gebleven was
    let id = 1; while (this.sp.has(id)) id++; const bezet = new Set([...this.sp.values()].map(p => p.kleur)); let kleur = Number.isInteger(m.kleur) && m.kleur >= 0 && m.kleur < 8 ? m.kleur : 0; for (let i = 0; i < 8 && bezet.has(kleur); i++) kleur = (kleur + 1) % 8; // iedereen een eigen kleur
    const p = { id, l, eerst: !this.sp.size, kleur, naam: String(m.naam || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, 16) || 'Robot ' + id, s: null, vers: false, mic: false, kl: (Array.isArray(m.kl) ? m.kl : []).slice(0, 3).map((x, i) => Number.isInteger(x) && x >= 0 && x < [7, 6, 4][i] ? x : 0) };
    l.stuur({ t: 'welkom', id, kleur, spelers: [...this.sp.values()].map(q => ({ id: q.id, naam: q.naam, kleur: q.kleur, mic: q.mic, s: q.s, kl: q.kl })), ronde: this.r.stand(), mst: this.r.mst, leider: this.leider, club: this.club, ding: [...this.ding].map(([k, v]) => [k, ...v]), eig: [...this.eig].map(([k, e]) => [k, e.wie, e.vast]), doel: [...this.doel], lamp: [...this.lamp], act: [...this.act] });
    this.sp.set(id, p); this.allen({ t: 'erbij', id, naam: p.naam, kleur, kl: p.kl }, p); this.kiesLeider(); this.r.schaal(); return p;
  }
  buiten(p) { this.sp.delete(p.id); this.geefDoor(p); this.allen({ t: 'weg', id: p.id }); this.r.neer.delete(p.id); this.r.hp.delete(p.id); if (!this.sp.size) { clearTimeout(this.r.tv); this.leeg(); this.r.nieuw(); this.leider = 0; return; } this.r.buiten.delete(p.id); this.kiesLeider(); this.r.schaal(); this.r.check(); }
  kiesLeider() { const L = [...this.sp.values()], q = L.find(x => !x.weg) || L[0], n = q ? q.id : 0; if (n !== this.leider) { this.leider = n; this.allen({ t: 'leider', id: n }); } } // de leider rekent de monsters uit
  // wat iemand in beweging had gaat naar een ander, zodat het gewoon verder valt
  geefDoor(p) { const L = []; for (const [k, e] of this.eig) if (e.wie === p.id) L.push(k); if (!L.length) return; const a = [...this.sp.values()].find(q => q !== p && !q.weg); for (const k of L) if (a) this.eig.set(k, { wie: a.id, vast: 0 }); else this.eig.delete(k); this.allen({ t: 'over', wie: a?.id || 0, d: L }); }
  lees(p, m) {
    const id = k => Number.isInteger(k) && k >= 0 && k < 4000;
    if (m.t === 's') { if (eindig(m.s, 14)) { p.s = m.s.map(rond); p.z = typeof m.z === 'string' ? m.z.slice(0, 24) : 0; p.vers = true; } }
    else if (m.t === 'o') {
      const uit = [], nee = []; if (!Array.isArray(m.d)) return; for (const o of m.d.slice(0, 200)) { if (!eindig(o, 9) || !id(o[0])) continue; const k = o[0], e = this.eig.get(k); if (e && e.wie !== p.id) { nee.push(k); continue; } const q = o.slice(1, 8).map(rond); if (Math.abs(q[0]) > 40 || Math.abs(q[1]) > 40 || Math.abs(q[2]) > 40 || this.r.binnen.has(k) || this.r.kapot.has(k)) continue; if (this.r.plek(k, q)) continue; this.ding.set(k, q); if (o[8] === 2) this.eig.delete(k); else this.eig.set(k, { wie: p.id, vast: o[8] === 1 ? 1 : 0 }); uit.push([k, ...q, o[8]]); }
      if (uit.length) this.allen({ t: 'o', wie: p.id, d: uit }, p); if (nee.length) p.l.stuur({ t: 'nee', d: nee });
    }
    else if (m.t === 'eis' && id(m.d)) { const e = this.eig.get(m.d); if (e && e.wie !== p.id && e.vast) return p.l.stuur({ t: 'nee', d: [m.d] }); this.eig.set(m.d, { wie: p.id, vast: m.vast ? 1 : 0 }); this.allen({ t: 'eig', d: m.d, wie: p.id, vast: m.vast ? 1 : 0 }); }
    else if (m.t === 'd' && Array.isArray(m.d)) { const n = m.n ? 1 : 0, L = m.d.filter(id).slice(0, 8); for (const k of L) this.doel.set(k, n); this.allen({ t: 'd', d: L, n }, p); }
    else if (m.t === 'l' && /^[A-Z0-9]{2,3}$/.test(m.r)) { const n = m.n ? 1 : 0; this.lamp.set(m.r, n); this.allen({ t: 'l', r: m.r, n }, p); }
    else if (m.t === 'a' && id(m.d)) { const n = m.n ? 1 : 0; this.act.set(m.d, n); this.allen({ t: 'a', d: m.d, n }, p); }
    else if (m.t === 'g' && GELUID.has(m.g) && eindig(m.p, 3) && Array.isArray(m.x)) this.allen({ t: 'g', g: m.g, p: m.p.map(rond), x: m.x.slice(0, 4).map(x => typeof x === 'number' && isFinite(x) ? Math.min(60, Math.max(0, x)) : x === 'metaal' || x === 'glas' || x === 'zacht' ? x : 'hout') }, p, true);
    else if (m.t === 'club' && p.eerst && /^[A-Z0-9]{5}$/.test(m.c) && typeof m.n === 'string') { this.club = { id: m.c, naam: m.n.slice(0, 16) }; this.allen({ t: 'club', c: this.club.id, n: this.club.naam }); }
    else if (m.t === 'mic') { p.mic = !!m.n; this.allen({ t: 'mic', id: p.id, n: p.mic }, p); }
    else if (m.t === 'kl') { p.kl = (Array.isArray(m.kl) ? m.kl : []).slice(0, 3).map((x, i) => Number.isInteger(x) && x >= 0 && x < [7, 6, 4][i] ? x : 0); this.allen({ t: 'kl', id: p.id, kl: p.kl }, p); }
    else if (m.t === 'slaap') { p.weg = !!m.n; if (p.weg) this.geefDoor(p); this.kiesLeider(); }
    else if (m.t === 'fout') { if ((p.fouten = (p.fouten || 0) + 1) > 30) return; this.foutlog?.(`${new Date().toISOString()} ${p.naam} (${p.id}): ${String(m.m).slice(0, 1500).replace(/[\u0000-\u0008\u000b-\u001f]/g, '')}\n`); }
    else this.r.lees(p, m);
  }
  stuurStanden() { const L = []; for (const p of this.sp.values()) if (p.vers) { p.vers = false; L.push([p.id, p.z || 0, ...p.s]); } if (!L.length) return; for (const p of this.sp.values()) { const M = L.filter(x => x[0] !== p.id); if (M.length) p.l.stuur({ t: 's', s: M }, true); } }
  stem(p, d) { if (d.length < 5 || d.length > 1500) return; const b = new Uint8Array(d.length + 1); b[0] = p.id; b.set(d, 1); for (const q of this.sp.values()) if (q !== p && !q.weg2) q.l.bin(b); }
}

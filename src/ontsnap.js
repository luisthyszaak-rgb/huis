// Ontsnappen: na het verhaal zit je vast achter vijf sloten. Niemand vertelt je wat je moet doen. Alles hangt met elkaar samen: wat je in de ene kamer vindt, opent iets in een andere.
// Waar alles ligt komt uit puzzel.js (elke keer anders, altijd oplosbaar). Je hebt een paar nachten; pakt het je, dan word je wakker en is er een nacht voorbij. Wat je opende blijft open.
import * as THREE from 'three';
import { ROOMS, roomAt } from './plan.js';
import { MOBIEL } from './touch.js';
import { Verhaal } from './verhaal.js';
import { VOORDEUR, $, euro } from './regie.js';
import { verdeel, SPUL, OPSLOT, KAST } from './puzzel.js';
import { beurs, SCHERVEN } from './beurs.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, DEUR = { BIB: 'bib', LOG: 'log', K2: 'k2', ZAK: 'zak' };
const opslag = { lees() { try { const s = JSON.parse(localStorage.getItem('ontsnap') || 'null'); return s && s.zaad && s.graad ? s : null; } catch { return null; } }, zet(v) { try { v ? localStorage.setItem('ontsnap', JSON.stringify(v)) : localStorage.removeItem('ontsnap'); } catch { } } };
export const GRADEN = [
  { naam: 'De eerste nacht', wat: 'Eén wezen dat alles hoort.', soorten: ['luis'], loon: 400, sfeer: { tint: [.86, .95, 1.1], mist: .1, donker: [], onrust: .25 } },
  { naam: 'De vijfde nacht', wat: 'Er ligt minder voor het grijpen, en er hangt iets aan het plafond.', soorten: ['luis', 'spin'], loon: 800, sfeer: { tint: [.96, .95, .86], mist: .12, donker: [], onrust: .5, webben: 1 } },
  { naam: 'De negende nacht', wat: 'Bijna niets ligt los. En hij heeft een mes.', soorten: ['slager', 'luis'], loon: 1500, sfeer: { tint: [1.12, .84, .78], mist: .14, donker: [], onrust: .9, bloed: 1 } },
];
// wat je merkt als je iets nog niet kunt openen. Bewust geen uitleg: je ziet alleen wat eraan mankeert
const OP = { bib: 'Op slot. In het slotplaatje is een boek gekrast', log: 'Op slot. Op de deur zit een blauw verfstreepje', k2: 'Het slot is open, maar de scharnieren zitten vastgeroest', zak: 'Er zit een ketting om de klink', tuin: 'Aan de andere kant is een muur gemetseld' };
const MIST = { speeldoos: 'Er zit een gaatje in de zijkant', bad: 'Het water is zwart. De kraan heeft geen wiel meer', kist: 'Een kistje met een heel klein slot', pop: 'Ze mist een hand', ketel: 'De kachel gloeit. Bovenop is een warme plaat' };
const FLUISTER = { speeldoos: 'Dat doosje speelde elke nacht. Tot iemand de sleutel meenam.', bad: 'Ik heb iets in het bad laten vallen. Het water loopt niet weg.', kist: 'Naast het bed stond een kistje. Van mij was het niet.', pop: 'Ze houdt haar mond pas open als ze heel is.', ketel: 'In de koude dagen vroor alles vast. Alleen beneden was het warm.', kluis: 'Ik heb het in de muren gekrast. Eerst één streepje, dan twee, dan drie.', cijfers: 'De televisie praatte in cijfers. Toen er nog stroom was.' };

export class Ontsnap extends Verhaal {
  static stand() { const s = opslag.lees(); return s ? { ...s, sloten: Object.values(s.slot || {}).filter(x => x >= 1).length } : null; }
  static vergeet() { opslag.zet(null); }
  get sfeer() { return GRADEN[this.s.graad - 1].sfeer; } get nachten() { return 5 + (beurs.heeft('nacht') ? 1 : 0); }
  start(graad = 1, verder = false) {
    const oud = verder && opslag.lees(); this.s = oud || { zaad: 1 + (R() * 2e9 | 0), graad, nacht: 1, zak: [], weg: [], kast: {}, slot: {}, kamer: [], buit: [], scherf: [], stroom: 0, tijd: 0, geld: 0 }; this.h = 'o' + this.s.graad; this.klaarV = false; this.inToen = null; this.uit = 0; this.aanzetten([0, ...beurs.wapens]); document.body.classList.add('ontsnap'); this.V = verdeel(this.s.zaad, this.s.graad);
    this.donker(this.s.nacht === 1 && !oud ? ['Je wordt wakker in een bed dat niet van jou is.', 'De voordeur heeft vijf sloten.', '‘Stil,’ zegt Noor in je hoofd. ‘Het hoort alles.’'] : [`Nacht ${this.s.nacht}.`, 'Je wordt weer wakker in hetzelfde bed.']);
  }
  stop() { if (this.aan) { this.bewaar_(); this.opruimen(); this.spel.stroom = 1; } super.stop(); document.body.classList.remove('ontsnap'); }
  bewaar_() { if (this.klaarV || !this.s) return; opslag.zet(this.s); }
  opruimen() { for (const b of this.boxen || []) { const i = this.player.boxes.indexOf(b); if (i >= 0) this.player.boxes.splice(i, 1); } this.boxen = []; for (const m of this.vlakken || []) { m.removeFromParent(); m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); } this.vlakken = []; if (this.mon.kaart) this.mon.kaart.dicht = null; const U = this.uitDeur; if (U) { U.nacht.visible = false; U.blad.mesh.visible = false; } }

  // ---- het huis klaarzetten ----
  ronde() {
    this.opruimen(); this.ruim(); this.redding = null; this.sluitAlles(); this.lampen([]); this.spel.stroom = this.s.stroom; this.zetTv(0); if (this.s.stroom) { this.lampen(['HAL', 'SAL', 'KEU', 'OVL']); this.zetTv(1); }
    const P = this.plek('SLP', 3.7, 6.6); this.player.zet(P.x, P.z, ROOMS.SLP.y, .6); if (!this.spel.zak) this.spel.zaklamp(true); this.voorproef(); this.bouw(); this.sluitKamers(); this.wap.toon(); this.toon(); this.speel(this.verloop()); this.gt = 0; this.mt = .5;
    this.wezens = GRADEN[this.s.graad - 1].soorten.map((soort, i) => ({ soort, wacht: (this.s.nacht === 1 ? 32 : 18) + i * 45, m: null }));
  }
  bouw() {
    const V_ = this.V, s = this.s, r = V_.rnd = maak(s.zaad), plek = k => { const q = this.mis.zoek(k, 0, 0, .24, r) || this.plek(k, (ROOMS[k].x0 + ROOMS[k].x1) / 2, (ROOMS[k].z0 + ROOMS[k].z1) / 2); return { ...q, kamer: k }; };
    this.kastP = {}; const vast = { speeldoos: ['KIN', 4.3, .7], kist: ['SLP', .7, 5.4], pop: ['LOG', 12.2, 4.6], ketel: ['K2', 8.7, 6.1], kluis: ['BIB', 12.3, 9.3] }, maat = { pop: [.22, .22, 1.7], ketel: [.26, .22, .95], kluis: [.27, .24, .56], kist: [.22, .16, .28] };
    for (const [n, [k, x, z]] of Object.entries(vast)) { const q = this.plek(k, x, z, .32); this.kastP[n] = { ...q, kamer: k }; if (maat[n]) { const [a, b, h] = maat[n], box = [q.x - a, q.x + a, q.z - b, q.z + b, q.h, q.h + h]; this.player.boxes.push(box); this.boxen.push(box); } this.zetKast(n); }
    this.zetBad(); this.zetMeter();
    for (const id of Object.keys(SPUL)) { const w = V_.waar[id], q = w.kamer ? plek(w.kamer) : null; if (s.weg.includes(id)) continue; if (q) this.leg(id, q); else if (s.kast[w.kast]) this.geef(w.kast, true); }
    for (const [i, b] of V_.buit.entries()) { const q = plek(b.kamer); if (!s.buit.includes(i)) this.zetDing({ model: this.maak(b.soort), p: V(q.x, q.h, q.z), kamer: b.kamer, ry: r() * 6, r: .32, glim: 1, tekst: () => `${euro(b.w)} pakken`, druk: () => { s.buit.push(i); this.verdien(b.w, 2); this.klank('kassa', null); } }); }
    const mis = SCHERVEN.map((_, i) => i).filter(i => !beurs.d.scherf.includes(i)); for (const [i, k] of V_.scherf.entries()) { const q = plek(k), nr = mis[i]; if (nr === undefined || s.scherf.includes(i)) continue; const m = this.maak('splinter'); this.zetDing({ model: m, p: V(q.x, q.h, q.z), kamer: k, r: .35, tekst: 'Een scherf van Noors herinnering', beeld: () => { m.gloed(.7 + Math.sin(this.st * 3) * .5); m.mesh.rotation.y += .01; }, druk: () => this.pakScherf(i, nr) }); }
    V_.merk.forEach((k, i) => this.kras(k, i, r)); this.zetSloten();
  }
  leg(id, q, dy = 0) { this.zetDing({ id, model: this.maak(id), p: V(q.x, q.h + dy, q.z), kamer: q.kamer, ry: (q.ry || 0) + .5, r: .34, max: 2.2, glim: 1, tekst: SPUL[id], druk: () => { this.s.zak.push(id); this.s.weg.push(id); this.klank('sleutel', null); this.verdien(0, 8); this.klus(); } }); }
  heeft(id) { return this.s.zak.includes(id); } gebruikt(id) { this.s.zak = this.s.zak.filter(x => x !== id); }
  klus() { this.bewaar_(); this.toon(); }
  verdien(geld, xp) { const s = this.s; s.geld += geld; const r = beurs.erbij(geld, xp); if (geld) this.net.melding('+ ' + euro(geld), 1.8); if (r) { this.net.melding(`Nieuwe rang: ${r}`, 5); this.klank('kassa', null); } this.klus(); }
  herrie(p, luid) { this.mon.hoor(p.toArray(), luid); }
  zegt(t, s = 3) { this.net.melding(t, s); }

  // ---- deuren die op slot zitten ----
  sluitKamers() { this.mon.weg(this.player.pos, V(6.2, 0, 8)); const K = this.mon.kaart, open = this.s.kamer; if (K) K.dicht = Uint8Array.from(K.knopen, k => { const r = roomAt(k.x, k.y + 1, k.z); return r === 'TUIN' || (OPSLOT[r] && !open.includes(r)) ? 1 : 0; }); }
  deurDicht(id) {
    if (id === 'tuin') { this.zegt(OP.tuin); return true; } const k = Object.keys(DEUR).find(k => DEUR[k] === id); if (!k || this.s.kamer.includes(k)) return false; const D = this.spel.deuren[id][0], p = D.c.clone(), i = OPSLOT[k];
    if (!this.heeft(i)) { this.klank(id === 'zak' ? 'kettingen' : id === 'k2' ? 'kraak' : 'slot', p, .4); this.herrie(p, 2); this.zegt(OP[id]); return true; }
    this.klank(id === 'zak' ? 'kettingen' : id === 'k2' ? 'sis' : 'slotOpen', p); if (i !== 'schaar') this.gebruikt(i); this.s.kamer.push(k); this.sluitKamers(); this.verdien(0, 25); return false;
  }

  // ---- toestellen ----
  zetKast(n) {
    const q = this.kastP[n], s = this.s, i = KAST[n][1], m = this.maak(n), p = V(q.x, q.h, q.z), top = { speeldoos: .16, kist: .2, pop: 1.15, ketel: .7, kluis: .4 }[n], punt = V(q.x, q.h + top, q.z); this.zetDing({ model: m, p, kamer: q.kamer, ry: q.ry, blijft: 1 });
    if (n === 'kluis') return this.zetKluis(q, m); if (n === 'ketel') this.dingen.at(-1).beeld = () => m.gloed(.7 + Math.sin(this.st * 9) * .12 + R() * .1); if (n === 'pop' && s.kast.pop) this.popHand(q);
    this.zetDing({ p: punt, r: n === 'pop' ? .45 : .32, max: 2.1, blijft: 1, aan: () => !s.kast[n] && !this.bezig, tekst: () => ({ speeldoos: 'Muziekdoos', kist: 'Kistje', pop: 'Paspop', ketel: 'Kachel' }[n]), druk: () => {
      if (!this.heeft(i)) { this.klank(n === 'kist' ? 'slot' : 'knop', punt); this.zegt(MIST[n]); return; } this.gebruikt(i); this.bezig = 1; this.klus();
      if (n === 'speeldoos') { this.klank('kraak', punt, .8, .1, 2); this.straks(.8, () => this.klank('speeldoos', punt, 2)); this.herrie(punt, 9); this.straks(4, () => this.herrie(punt, 9)); this.straks(7, () => this.klaarKast(n)); }
      else if (n === 'kist') { this.klank('slotOpen', punt); this.straks(.7, () => this.klaarKast(n)); }
      else if (n === 'pop') { this.popHand(q); this.klank('kraak', punt, 1, .15, .7); this.straks(1.2, () => { this.klank('kraak', punt, .6, .2, .5); this.flikker(1); }); this.straks(2.4, () => { this.klank('giechel', punt); this.klaarKast(n); this.zegt('Haar mond gaat open. Er valt iets uit.', 3); }); }
      else if (n === 'ketel') { this.klank('sis', punt); const ijs = this.zetDing({ model: this.maak('ijs'), p: V(q.x, q.h + .75, q.z), kamer: q.kamer }); let t = 0; ijs.beeld = dt => { t += dt; ijs.model.mesh.scale.setScalar(Math.max(.1, 1 - t / 6)); if (R() < dt * 9) this.fx?.pluim(V(q.x, q.h + .85, q.z), 1, { kleur: [.8, .85, .9, .2], snel: .5, grootte: .15, leven: 1.4 }); }; this.straks(5.4, () => { this.dingWeg(ijs); this.klaarKast(n); }); }
    } });
  }
  popHand(q) { const a = q.ry || 0, c = Math.cos(a), s = Math.sin(a), x = .27, z = .2; this.zetDing({ model: this.maak('hand'), p: V(q.x + c * x + s * z, q.h + .86, q.z - s * x + c * z), kamer: q.kamer, ry: a + Math.PI, blijft: 1 }); }
  klaarKast(n) { this.bezig = 0; this.s.kast[n] = 1; this.geef(n); this.verdien(0, 30); }
  // wat erin zat ligt ervoor
  geef(n, stil) { const id = Object.keys(this.V.waar).find(i => this.V.waar[i].kast === n); if (!id || this.s.weg.includes(id) || this.dingen.some(d => d.id === id && !d.weg)) return; const q = this.kastP[n]; if (n === 'bad') return this.leg(id, q, 0); const a = q.ry || 0; let f = null; for (const [d, e] of [[.5, 0], [.55, .6], [.55, -.6], [.5, 1.4], [.5, -1.4], [.6, 3]]) { const x = q.x + Math.sin(a + e) * d, z = q.z + Math.cos(a + e) * d, h = this.mis.vrij(x, z, q.h, .1); if (h !== null) { f = { x, z, h, ry: a, kamer: q.kamer }; break; } } this.leg(id, f || q); if (!stil) this.klank('klap', V(q.x, q.h, q.z), .3, 'metaal', .5); }
  zetBad() {
    const a = this.world.house.acts.find(a => a.type === 'bad'), s = this.s; if (!a) return; const c = a.box.getCenter(V()), g = a.box.getSize(V()), vol = a.box.max.y - .13, leeg = a.box.min.y + .14; this.kastP.bad = { x: c.x, z: c.z, h: leeg, ry: 0, kamer: 'BAD' }; if (s.kast.bad) return;
    const w = this.vlak(new THREE.CircleGeometry(.5, 28), 'BAD', { color: 0x06080a, opacity: .93 }); w.rotation.x = -Math.PI / 2; w.scale.set(g.x * .86, g.z * .86, 1); w.position.set(c.x, vol, c.z); let t = 0; const p = V(c.x, vol + .06, c.z);
    this.zetDing({ p, r: .55, max: 2.3, blijft: 1, aan: () => !s.kast.bad && !this.bezig, tekst: 'Het bad', beeld: dt => { if (R() < dt * .5 && this.kamer === 'BAD') this.klank('druppel', p); if (t) { t += dt; w.position.y = vol - (vol - leeg) * Math.min(1, t / 8); if (t > 8.2) { t = 0; w.visible = false; this.klaarKast('bad'); } } }, druk: () => { if (!this.heeft('hendel')) { this.klank('druppel', p); this.zegt(MIST.bad); return; } this.gebruikt('hendel'); this.bezig = 1; this.klus(); this.klank('kraak', p, .9, .14, 1.6); this.klank('spoel', p); this.herrie(p, 8); this.straks(4, () => { this.klank('spoel', p); this.herrie(p, 7); }); t = .01; } });
  }
  // de meterkast in de kelder: zonder zekering geen stroom, geen lampen, geen televisie en een voordeur die dicht blijft
  zetMeter() {
    const s = this.s, o = V(9.2, -1.35, 8.6), t = this.spel.straal(o, V(0, 0, 1), 3, null)?.t ?? 1.35, p = V(9.2, -1.65, 8.6 + t - .065); this.zetDing({ model: this.maak('kast'), p, kamer: 'K1', ry: Math.PI, blijft: 1 }); const q = V(9.2, -1.25, p.z - .1); if (s.stroom) this.zetDing({ model: this.maak('zekering'), p: V(9.2, -1.25, p.z - .11), kamer: 'K1', ry: Math.PI / 2, blijft: 1 });
    this.zetDing({ p: q, r: .4, max: 2.2, blijft: 1, aan: () => !s.stroom, tekst: 'Meterkast', druk: () => { if (!this.heeft('zekering')) { this.klank('knop', q); this.zegt('Er ontbreekt een zekering'); return; } this.gebruikt('zekering'); s.stroom = 1; this.spel.stroom = 1; this.klank('stroomAan', q); this.klank('zap', q); this.fx?.stroomVonken?.(q, 14); this.zetDing({ model: this.maak('zekering'), p: V(9.2, -1.25, p.z - .11), kamer: 'K1', ry: Math.PI / 2, blijft: 1 }); this.straks(.8, () => { this.lampen(['K1', 'HAL', 'SAL', 'KEU', 'OVL']); this.flikker(1.2); this.zetTv(1); }); this.verdien(0, 40); this.straks(3.5, () => this.zegt('Boven begint een televisie te praten', 3)); } });
    // de cijfers op de televisie: een voor een, dan even niets
    const tv = this.tv(), c = tv?.box ? tv.box.getCenter(V()) : V(4.74, 1.2, 9.22), b = this.bord(1, .3, .3, 'SAL', '#cfe6ff'); this.tvB = b; b.mesh.position.set(c.x - .3, c.y + .02, c.z); b.mesh.rotation.y = -Math.PI / 2; b.mesh.material.blending = THREE.AdditiveBlending; b.mesh.visible = false; let oud = '';
    this.zetDing({ p: c, blijft: 1, beeld: () => { const aan = s.stroom && this.tvAan(), n = Math.floor(this.st / 1.15) % 7, x = aan && n < 4 && this.st / 1.15 % 1 < .78 ? String(this.V.code[n]) : ''; if (x !== oud) { oud = x; b.zet([x]); b.mesh.visible = !!x; if (x && this.kamer === 'SAL') this.klank('knop', c); } } });
  }
  vlak(g, kamer, m) { const q = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...m })); this.world.groups[kamer].add(q); this.vlakken.push(q); return q; }
  // een bordje met cijfers
  bord(n, w, h, kamer, kleur, grond = '') { const c = document.createElement('canvas'); c.width = 96 * n; c.height = 96 * n * h / w; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const mesh = this.vlak(new THREE.PlaneGeometry(w, h), kamer, { map: t }), zet = L => { g.clearRect(0, 0, c.width, c.height); if (grond) { g.fillStyle = grond; g.fillRect(0, 0, c.width, c.height); } g.fillStyle = kleur; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.min(80, c.height * .84)}px ui-monospace,Consolas,monospace`; L.forEach((x, i) => g.fillText(x, 96 * (i + .5), c.height * .54)); t.needsUpdate = true; }; return { mesh, zet }; }
  // draaicijfers: elke druk is er één verder; staan ze goed, dan klikt het open
  draaiers(n, plek, goed, aan, klaar) { const st = Array(n).fill(0), pr = goed.length; for (let i = 0; i < pr; i++) this.zetDing({ p: plek(i), r: .055, max: 1.5, blijft: 1, aan, tekst: () => `Cijfer ${i + 1} staat op ${st[i]}`, druk: () => { st[i] = (st[i] + 1) % 10; this.klank('kluisKlik', plek(i)); klaar.bord?.zet(st.map(String)); if (st.every((x, j) => x === goed[j])) this.straks(.35, () => { if (aan()) klaar(); }); } }); }
  zetKluis(q) {
    const s = this.s, a = q.ry || 0, naar = (x, y, z) => V(q.x + Math.cos(a) * x + Math.sin(a) * z, q.h + y, q.z - Math.sin(a) * x + Math.cos(a) * z); if (s.kast.kluis) return; const b = this.bord(3, .33, .085, 'BIB', '#f0e2b8', '#15110c'); b.mesh.position.copy(naar(0, .44, .238)); b.mesh.rotation.y = a; b.zet(['0', '0', '0']); this.licht_(b.mesh);
    const klaar = () => { this.klank('kluisOpen', naar(0, .3, .2)); this.herrie(naar(0, .3, .2), 5); this.klaarKast('kluis'); }; klaar.bord = b; this.draaiers(3, i => naar((i - 1) * .12, .34, .26), this.V.kluis, () => !s.kast.kluis, klaar);
  }
  // cijfers die Noor in de muur kraste: één, twee of drie streepjes vertellen de volgorde
  kras(kamer, i, r) {
    let best = null; for (let n = 0; n < 60 && !best; n++) { const q = this.mis.zoek(kamer, 0, 0, .3, r), k = r() * 4 | 0; if (!q) continue; const d = V([1, -1, 0, 0][k], 0, [0, 0, 1, -1][k]), o = V(q.x, q.h + 1.35, q.z), h = this.spel.straal(o, d, 3.2, null), M = ROOMS[kamer]; if (!h || h.act || h.t < .45) continue; const p = o.clone().addScaledVector(d, h.t), rand = Math.min(Math.abs(p.x - M.x0), Math.abs(p.x - M.x1), Math.abs(p.z - M.z0), Math.abs(p.z - M.z1)); if (rand > .09) continue; const zij = V(d.z, 0, -d.x); if ([-.2, .2].some(e => { const h2 = this.spel.straal(o.clone().addScaledVector(zij, e), d, 3.4, null); return !h2 || Math.abs(h2.t - h.t) > .03; })) continue; best = { p: p.addScaledVector(d, -.014), d }; }
    if (!best) { const M = ROOMS[kamer], q = this.plek(kamer, (M.x0 + M.x1) / 2, (M.z0 + M.z1) / 2); best = { p: V(q.x, q.h + .012, q.z), d: V(0, -1, 0) }; }
    const c = document.createElement('canvas'); c.width = 256; c.height = 320; const g = c.getContext('2d'); g.strokeStyle = g.fillStyle = '#d9c9b0'; g.lineCap = 'round'; for (let k = 0; k <= i; k++) { g.lineWidth = 9; g.beginPath(); g.moveTo(128 + (k - i / 2) * 34 + 5, 22); g.lineTo(128 + (k - i / 2) * 34 - 5, 84); g.stroke(); } g.font = '700 210px "Segoe Print","Comic Sans MS",cursive'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(this.V.kluis[i], 128, 205); g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 90; k++) { g.lineWidth = 1 + (k % 3); g.beginPath(); const x = k * 53 % 256, y = k * 97 % 320; g.moveTo(x, y); g.lineTo(x + 26 - k % 50, y + 18); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = this.vlak(new THREE.PlaneGeometry(.36, .45), kamer, { map: t }); m.position.copy(best.p); if (best.d.y) m.rotation.x = -Math.PI / 2; else m.rotation.y = Math.atan2(-best.d.x, -best.d.z); this.licht_(m); (this.krassen ??= []).push(m); if (i === 0) this.krassen = [m];
  }
  licht_(m) { m.userData.licht = 1; }

  // ---- de voordeur ----
  zetSloten() {
    const s = this.s, t = this.spel.straal(V(6.1, 1.05, 9.2), V(0, 0, 1), 1.2, null)?.t ?? .77, z = 9.2 + t - .02, zet = (naam, x, y, dz = 0) => { const m = this.maak(naam), d = this.zetDing({ model: m, p: V(x, y, z - dz), kamer: 'HAL', ry: Math.PI, blijft: 1 }); return d; }; this.deurZ = z; const punt = (x, y, o) => this.zetDing({ p: V(x, y, z - .05), r: .2, max: 2, blijft: 1, ...o }); s.slot.planken ??= 0;
    this.planken = [.5, .82, 1.95].map((y, i) => { const d = zet('plank', 6.1, y, .03); d.model.mesh.rotation.z = [.05, -.08, .06][i]; d.model.mesh.updateMatrixWorld(); return d; }); for (let i = 0; i < Math.round((s.slot.planken || 0) * 3); i++) this.dingWeg(this.planken[i]);
    this.planken.forEach((d, i) => { if (d.weg) return; punt(6.1, d.p.y, { r: .3, houd: 1.6, aan: () => !d.weg && this.heeft('hamer'), tekst: 'Plank loswrikken', bezig: dt => { if (R() < dt * 5) this.klank('kraak', d.p, .4, .16, .8); }, druk: () => { this.dingWeg(d); this.klank('breek', d.p); this.klank('klap', d.p, 1, 'hout', 5); this.schud(.4); this.herrie(d.p, 9); s.slot.planken = this.planken.filter(x => x.weg).length / 3; if (s.slot.planken > .99) { s.slot.planken = 1; this.slotOpen(); } this.klus(); } }); punt(6.1, d.p.y, { r: .3, aan: () => !d.weg && !this.heeft('hamer'), tekst: 'Plank', druk: () => { this.klank('klop', d.p, 1); this.zegt('Dichtgespijkerd'); } }); });
    if (!s.slot.ketting) { const d = zet('ketting', 6.1, 1.42, .01), p = V(6.1, 1.3, z); punt(6.1, 1.3, { r: .24, houd: 2, aan: () => !s.slot.ketting && this.heeft('schaar'), tekst: 'Ketting doorknippen', bezig: dt => { if (R() < dt * 4) this.klank('kettingen', p); }, druk: () => { s.slot.ketting = 1; this.dingWeg(d); this.klank('breek', p); this.klank('kettingen', p); this.herrie(p, 8); this.slotOpen(); } }); punt(6.1, 1.3, { r: .24, aan: () => !s.slot.ketting && !this.heeft('schaar'), tekst: 'Ketting', druk: () => { this.klank('kettingen', p); this.herrie(p, 3); this.zegt('Te dik om los te trekken'); } }); }
    const st = zet('stroomslot', 6.42, 1.12), L = this.zetDing({ model: this.maak(s.slot.stroom ? 'groenlampje' : 'lampje'), p: V(6.42, 1.19, z - .035), kamer: 'HAL', blijft: 1 }); L.beeld = () => L.model.gloed(s.slot.stroom ? 1 : s.stroom ? .5 + (this.st % 1 < .5 ? 1 : 0) : 0); punt(6.42, 1.1, { r: .13, aan: () => !s.slot.stroom, tekst: 'Magneetslot', druk: () => { const p = st.p; if (!s.stroom) { this.klank('knop', p); this.zegt('Een knop, maar er gebeurt niets'); return; } s.slot.stroom = 1; this.klank('zap', p); this.klank('slotOpen', p); L.model.weg(); this.dingWeg(L); this.zetDing({ model: this.maak('groenlampje'), p: V(6.42, 1.19, z - .035), kamer: 'HAL', blijft: 1 }); this.slotOpen(); } });
    // het cijferslot hangt naast de deur
    const cx = 7.05, cz = 9.2 + (this.spel.straal(V(cx, 1.4, 9.2), V(0, 0, 1), 1.4, null)?.t ?? .8) - .02, cd = this.zetDing({ model: this.maak('cijferslot'), p: V(cx, 1.36, cz), kamer: 'HAL', ry: Math.PI, blijft: 1 }); cd.model.mesh.scale.setScalar(1.7); cd.model.mesh.updateMatrixWorld(); const b = this.bord(4, .36, .1, 'HAL', s.slot.cijfers ? '#8fd0ff' : '#ff9a5a', '#0b0a09'); b.mesh.position.set(cx, 1.62, cz - .012); b.mesh.rotation.y = Math.PI; b.zet((s.slot.cijfers ? this.V.code : [0, 0, 0, 0]).map(String));
    const klaar = () => { s.slot.cijfers = 1; this.klank('slotOpen', V(cx, 1.5, cz)); this.klank('zap', V(cx, 1.5, cz)); this.slotOpen(); }; klaar.bord = b; this.draaiers(4, i => V(cx + (1.5 - i) * .09, 1.6, cz - .03), this.V.code, () => !s.slot.cijfers, klaar);
    zet('sleutelgat', 5.74, 1.05); punt(5.74, 1.05, { r: .13, aan: () => !s.slot.gat, tekst: 'Sleutelgat', druk: () => { const p = V(5.74, 1.05, z); if (!this.heeft('voordeur')) { this.klank('slot', p); this.zegt('Een groot, oud slot'); return; } this.gebruikt('voordeur'); s.slot.gat = 1; this.klank('sleutel', p); this.klank('slotOpen', p); this.slotOpen(); } });
    punt(6.1, 1.1, { r: .5, houd: 3, aan: () => this.los === 5 && !this.uit, tekst: 'De voordeur opentrekken', bezig: dt => { if (R() < dt * 3) this.klank('kraak', V(6.1, 1.1, z), .8, .25, .5); this.schud(.1); }, druk: () => { this.uit = .001; this.klank('kluisOpen', V(6.1, 1, z)); this.klank('brul', V(6.4, 4, 5)); this.schud(1); this.herrie(V(6.1, 1, 9), 20); for (const m of this.mon.st) this.mon.stuur(m, 'HAL', 6.2, 8.4); } });
  }
  get los() { return ['planken', 'ketting', 'stroom', 'cijfers', 'gat'].filter(k => this.s.slot[k] >= 1).length; }
  slotOpen() { const n = this.los; this.verdien(25 * n, 60); this.flikker(1 + n * .3); this.straks(.8, () => { this.klank(n > 3 ? 'brul' : 'grom', V(6.4, 4, 4)); this.schud(.2 + n * .1); }); this.zegt(n < 5 ? `Nog ${5 - n} ${n === 4 ? 'slot' : 'sloten'}  ·  + ${euro(25 * n)}` : 'Het laatste slot valt open', 4); if (n === 2 || n === 4) this.straks(6 + R() * 8, () => { if (!this.jaagt() && !this.player.neer) this.schrik(R() < .5 ? 'noor' : 'jij', .22); }); }
  jaagt() { return this.mon.st.some(s => s.modus === 2 || s.modus === 8); }

  // ---- het verloop ----
  *verloop() { yield 2; this.kaart(); yield 5; if (this.s.nacht === 1 && !this.s.zak.length) { yield this.praat('Noor', 'Zachtjes lopen. Dan hoort het je niet.', null, { sterk: .45 }); } else this.fluister(); for (; ;) { yield 70 + R() * 60; const w = R(); if (this.jaagt()) continue; if (w < .3) this.stappenBoven(); else if (w < .55) this.klank(['fluister', 'giechel', 'huil', 'klop'][R() * 4 | 0], V(2 + R() * 9, this.player.pos.y + (R() < .5 ? 3.2 : 1), R() * 9)); else if (w < .8) this.flikker(1.4); else if (w < .9) this.schrik('noor', .16); else this.fluister(); } }
  // Noor weet nog flarden: een vaag beeld van iets dat nog dicht is, nooit wat je moet doen
  fluister() { const s = this.s, L = Object.keys(KAST).filter(k => !s.kast[k] && (!OPSLOT[KAST[k][0]] || s.kamer.includes(KAST[k][0]))); if (s.stroom && !s.slot.cijfers) L.push('cijfers'); const k = L[R() * L.length | 0]; if (k) this.praat('Noor', FLUISTER[k], null, { sterk: .4 }); }
  update(dt) {
    if (this.aan && !this.pauze && !this.zwart && this.s && this.player && !this.player.neer) { this.s.tijd += dt; this.wezens && this.jagers(dt); this.glans(dt); if ((this.mt -= dt) < 0) { this.mt = 20; this.bewaar_(); } if (this.uit) this.deurOpen(dt); } super.update(dt);
  }
  jagers(dt) {
    for (const w of this.wezens) { if (w.m && this.mon.st.includes(w.m)) { if ((w.t = (w.t ?? 40) - dt) < 0) { w.t = 45 + R() * 30; const s = w.m; if (!s.modus && s.soort !== 'spin' && this.kamer !== 'TUIN') this.mon.stuur(s, OPSLOT[this.kamer] && !this.s.kamer.includes(this.kamer) ? 'HAL' : this.kamer, this.player.pos.x, this.player.pos.z); } continue; } if (w.m) { w.m = null; w.wacht = 50; this.zegt('Het staat straks weer op', 3); }
      if ((w.wacht -= dt) > 0) continue; const K = ['HAL', 'KEU', 'EET', 'OVL', 'K1', 'ZOL', 'SAL', 'KIN'].map(k => ({ k, d: Math.hypot((ROOMS[k].x0 + ROOMS[k].x1) / 2 - this.player.pos.x, (ROOMS[k].y - this.player.pos.y) * 2.5, (ROOMS[k].z0 + ROOMS[k].z1) / 2 - this.player.pos.z) })).filter(x => x.k !== this.kamer && x.d > 6 && !(w.soort === 'spin' && ['HAL', 'OVL'].includes(x.k))), x = K[R() * K.length | 0]; if (!x) continue; const M = ROOMS[x.k]; w.m = this.mon.zet(w.soort, x.k, (M.x0 + M.x1) / 2, (M.z0 + M.z1) / 2); if (!w.eerst) { w.eerst = 1; this.klank('deur', w.m.pos, 1); this.straks(1, () => this.klank('monsterStap', w.m?.pos || VOORDEUR, 2)); } }
  }
  glans(dt) {
    if ((this.gt -= dt) > 0) return; this.gt = .3; const c = this.camera.position, oog = beurs.heeft('oog'), kijk = this.camera.getWorldDirection(V());
    for (const d of this.dingen) { if (!d.model || !this.world.groups[d.kamer]?.visible || d.p.distanceTo(c) > 14) continue; d.model.licht(d.p.x, d.p.y + .15, d.p.z, d.kamer); if (d.glim && (oog || this.spel.zak) && d.p.distanceTo(c) < (oog ? 13 : 7) && V().subVectors(d.p, c).normalize().dot(kijk) > (oog ? .5 : .86) && R() < .4) this.fx?.vonken(V(d.p.x + (R() - .5) * .08, d.p.y + .07, d.p.z + (R() - .5) * .08), 1, { kleur: [1.8, 1.5, .9], snel: .08, leven: .5, grootte: .008, zwaar: 0 }); }
    for (const m of this.vlakken) if (m.userData.licht && m.parent.visible) { const p = m.getWorldPosition(V()); m.material.color.setScalar(.035 + this.mis.helder(p.x, p.y, p.z) * .75); }
  }
  toon() {
    const O = this.opd, s = this.s; if (!s) return; O.el.textContent = `Nacht ${s.nacht} van ${this.nachten}`; O.el.classList.remove('klaar'); this.wap?.toon(); $('neer')?.classList.toggle('aan', !!this.player.neer); const regel = (t, k) => { const e = document.createElement('div'); e.textContent = t; e.className = k; return e; }, d = beurs.doel;
    $('zij').replaceChildren(regel(s.zak.length ? 'Op zak: ' + s.zak.map(i => SPUL[i].toLowerCase()).join(', ') : 'Je zakken zijn leeg', 'hoofd'), regel(`Spaarpot ${euro(beurs.d.geld)}` + (d ? d.prijs > beurs.d.geld ? `  ·  nog ${euro(d.prijs - beurs.d.geld)} voor ${NAAM(d.id)}` : `  ·  genoeg voor ${NAAM(d.id)}` : ''), 'extra'));
  }
  kaart() { const e = $('level'); e.replaceChildren(...[['small', GRADEN[this.s.graad - 1].naam], ['b', `Nacht ${this.s.nacht}`]].map(([t, s]) => { const x = document.createElement(t); x.textContent = s; return x; })); e.classList.add('aan'); clearTimeout(this.opd.lkT); this.opd.lkT = setTimeout(() => e.classList.remove('aan'), 4500); }
  pakScherf(i, nr) { this.s.scherf.push(i); if (!beurs.d.scherf.includes(nr)) beurs.d.scherf.push(nr); this.verdien(100, 60); $('wit').classList.add('aan'); this.klank('noot', null, 3); this.klank('fluister', this.achter(.4)); this.kleur = [.75, .9, 1.2]; this.straks(.35, () => $('wit').classList.remove('aan')); this.straks(1, () => { this.zeg(SCHERVEN[nr], 7, 'Noor'); this.zegt(`Scherf ${beurs.d.scherf.length} van ${SCHERVEN.length}  ·  + € 100`, 4); }); this.straks(6, () => { this.kleur = null; }); if (beurs.d.scherf.length === SCHERVEN.length) this.straks(8, () => { this.verdien(2000, 500); this.zegt('Je hebt alle scherven van Noor. + € 2.000', 6); }); }

  // ---- gepakt: een nacht verder ----
  weerBij() {
    if (!this.aan || this.klaarV) return; const s = this.s; this.net.melding('', 0); s.nacht++; this.wezens?.forEach((w, i) => { w.m = null; w.wacht = 25 + i * 45; }); this.mon.st = []; if (s.nacht > this.nachten) return this.verloren(); this.bewaar_(); const P = this.plek('SLP', 3.7, 6.6); this.player.zet(P.x, P.z, ROOMS.SLP.y, .6); this.sluitAlles(); this.toon(); const over = this.nachten - s.nacht;
    this.donker([`Nacht ${s.nacht}.`, over ? 'Alles wat je opende is nog open. Het bed is weer opgemaakt.' : 'Dit is de laatste.'], () => { this.kaart(); this.straks(5, () => this.fluister()); });
  }
  verloren() { this.klaarV = true; opslag.zet(null); const s = this.s; this.donker(['Je wordt niet meer wakker.', 'Beneden gaat een telefoon. Het huis neemt op, met jouw stem.', '‘Kom me halen.’'], () => this.uitgespeeld?.({ gewonnen: false, geld: s.geld, sloten: this.los, graad: s.graad })); }
  // ---- eruit ----
  deurOpen(dt) {
    const U = this.uitDeur ??= Object.values(this.mis.M).find(m => m.blad && m.nacht); this.uit = Math.min(1, this.uit + dt * .6); const h = this.uit * this.uit * (3 - 2 * this.uit), P = this.player; if (U) { U.nacht.visible = true; const m = U.blad; m.mesh.visible = true; if (m.mesh.parent !== this.world.groups.HAL) m.plaats(5.6, 0, 9.86, 0, 'HAL'); m.mesh.rotation.y = h * 1.45; m.mesh.updateMatrixWorld(); }
    if (this.uit > .1 && !this.kaal) { this.kaal = 1; for (const d of [...this.dingen]) if (d.model && d.kamer === 'HAL' && d.p.z > this.deurZ - .12 && Math.abs(d.p.x - 6.1) < .5) this.dingWeg(d); } if (R() < dt * 8) this.fx?.pluim(V(5.7 + R() * .8, .1 + R() * .4, 9.8), 1, { kleur: [.75, .82, .88, .12], snel: .3, richt: V(0, 0, -.6), leven: 3.5, grootte: .35 });
    if (this.uit > .6 && P.pos.y < 1 && Math.hypot(P.pos.x - 6.1, (P.pos.z - 9.9) * .8) < .85) this.gewonnen();
  }
  gewonnen() {
    if (this.klaarV) return; this.klaarV = true; this.kaal = 0; opslag.zet(null); const s = this.s, G = GRADEN[s.graad - 1], over = this.nachten - s.nacht, dag = beurs.dagBonus(), loon = G.loon + over * 100 + dag, eerst = !beurs.d.uit[s.graad]; beurs.d.uit[s.graad] = (beurs.d.uit[s.graad] || 0) + 1; const rec = beurs.d.best[s.graad]; if (!rec || s.tijd < rec) beurs.d.best[s.graad] = Math.round(s.tijd); const rang = beurs.erbij(loon, 200 * s.graad + over * 30); this.mon.st = []; this.player.bevroren = true; $('wit').classList.add('aan'); setTimeout(() => $('wit').classList.remove('aan'), 1200);
    this.donker(['Koude lucht. Gras onder je voeten.', 'Je kijkt niet om.', s.graad < 3 ? 'In je jaszak trilt een telefoon. Die van jou ligt nog binnen.' : '‘We zijn buiten,’ zegt Noor. En dan zegt ze niets meer.'], () => this.uitgespeeld?.({ gewonnen: true, geld: s.geld + loon, loon, over, dag, graad: s.graad, tijd: Math.round(s.tijd), record: !rec || s.tijd < rec, eerst, rang }));
  }
  afgelopen() { }
}
import { maakRnd as maak } from './puzzel.js';
import { WINKEL, TALENT } from './beurs.js';
import { WAPENS } from './wapen.js';
export const NAAM = id => { const t = TALENT.find(x => x.id === id); return t ? t.naam.toLowerCase() : 'de ' + (WAPENS[WINKEL.find(x => x.id === id).n]?.naam || id).toLowerCase(); };

// Het verhaal, voor wie alleen speelt: zes hoofdstukken waarin je Noor zoekt en ondertussen elke knop leert.
// Elk hoofdstuk is een lijst stappen. Een stap heeft: tekst (wat je moet doen), hoe (met welke knop), doel (waar), begin, elk (elk beeld), klaar (is het gelukt) en na.
// monster = wat er vanaf die stap rondloopt; dat komt ook terug als je bent neergegaan.
import * as THREE from 'three';
import { ROOMS, roomAt } from './plan.js';
import { MOBIEL } from './touch.js';
import { Lijf as Geest } from './geest.js';
const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), euro = n => '€ ' + Math.round(n).toLocaleString('nl-BE'), A = MOBIEL ? 1 : 0;
const opslag = { lees() { try { return JSON.parse(localStorage.getItem('verhaal') || 'null'); } catch { return null; } }, zet(v) { try { localStorage.setItem('verhaal', JSON.stringify(v)); } catch { } } };
// de knoppen, op de computer en op de telefoon
const KNOP = { lopen: ['Z Q S D om te lopen, je muis om te kijken', 'Linkerduim om te lopen, rechterduim om te kijken'], kijk: ['Beweeg je muis', 'Veeg met je rechterduim'], licht: ['Druk op F', 'Open de tas rechts en kies de zaklamp'], e: ['Kijk ernaar en druk op E', 'Kijk ernaar en tik op de E-knop'], hurk: ['Houd C ingedrukt', 'Tik op de knop met het pijltje omlaag'], pak: ['Kijk ernaar en druk op E om het te pakken', 'Kijk ernaar en tik op Pak'], gooi: ['Pak het met E. Houd daarna E even ingedrukt om te gooien', 'Tik op Pak en daarna op Gooi'], leg: ['Houd het boven de kist en druk op E', 'Houd het boven de kist en tik op Leg neer'], sla: ['Druk op Q', 'Tik op de grote rode knop'], ren: ['Houd Shift ingedrukt', 'Tik op Ren'], houd: ['Houd E ingedrukt', 'Houd de E-knop ingedrukt'] };
const hoe = k => KNOP[k][A];
export const AANTAL = 6;
const VOORDEUR = V(6.1, 1.15, 9.8), KIST = v => V((v.opd.kist[0] + v.opd.kist[1]) / 2, .4, (v.opd.kist[2] + v.opd.kist[3]) / 2);
const heelHuis = { tint: [.9, .97, 1.08], mist: .08, donker: [], onrust: .15 };

const HOOFDSTUKKEN = [
  { naam: 'Het telefoontje', sfeer: { ...heelHuis, donker: [] }, start: ['HAL', 6.1, 8.7, 0], bezit: [], stappen: [
    { tekst: 'Kijk om je heen', hoe: () => hoe('kijk'), begin(v) { v.klank('klap', VOORDEUR, 1, 'hout', 30); v.klank('slot', VOORDEUR); v.schud(.3); v.yaw0 = v.player.yaw; v.gedraaid = 0; v.zeg('De deur valt achter je in het slot.', 4); }, elk(v) { v.gedraaid += Math.abs(v.player.yaw - v.yaw0); v.yaw0 = v.player.yaw; }, klaar: v => v.st > 2 && v.gedraaid > 1.6 },
    { tekst: 'Loop de hal in', hoe: () => hoe('lopen'), doel: () => V(6.1, 1, 5), begin(v) { v.zeg('Noor? Ben je hier?', 3); }, klaar: v => v.player.pos.z < 5.8 },
    { tekst: 'Doe je zaklamp aan', hoe: () => hoe('licht'), begin(v) { v.stappenBoven(); v.straks(3.4, () => { v.spel.zetLamp('HAL', 0); v.klank('schrik', V(6.2, 3, 4)); v.zeg('Boven loopt iemand. En nu is het licht uit.', 5); }); }, klaar: v => v.st > 3.8 && v.spel.zak },
    { tekst: 'Er ligt een briefje op de grond. Lees het', hoe: () => hoe('e'), brief: ['HAL', 6, 2.6, 'Als je dit leest, ben jij nu ook binnen.\n\nDe voordeur gaat van deze kant niet meer open. Ik zoek een andere uitgang, langs de salon.\n\nMaak geen lawaai.\n\nNoor'] },
    { tekst: 'Open de deur naar de salon', hoe: () => hoe('e'), doel: () => V(5.12, 1.1, 7.75), klaar: v => v.open('sal') > .5, na(v) { v.straks(1.1, () => { v.zetTv(1); v.klank('schrik', V(4.7, 1.4, 9.2)); }); } },
    { tekst: 'De televisie staat aan. Zet hem uit', hoe: () => hoe('e'), doel: () => V(4.7, 1.4, 9.2), klaar: v => v.st > 2.5 && !v.tvAan() },
    { tekst: 'Er staat iemand in de deur. Kijk achter je', hoe: () => hoe('kijk'), doel: () => V(5.7, 1.3, 7.75), begin(v) { v.figuur(5.9, 0, 7.75, -Math.PI / 2); v.klank('fluister', V(5.8, 1.5, 7.75)); }, elk(v) { if (!v.gezien && (v.ziet(V(5.9, 1.4, 7.75), .93) || v.st > 14)) { v.gezien = v.st; v.klank('schrik', V(5.9, 1.4, 7.75)); v.schud(.25); v.straks(.9, () => v.figuurWeg()); } }, klaar: v => v.gezien && v.st > v.gezien + 2.6, na(v) { v.gezien = 0; v.zeg('Dat was Noor niet.', 4); } },
  ] },
  { naam: 'Hij hoort je', sfeer: { ...heelHuis, mist: .15 }, start: ['SAL', 3.4, 7.7, -Math.PI / 2], bezit: [], stappen: [
    { tekst: 'Noor was hier. Lees haar briefje', hoe: () => hoe('e'), brief: ['SAL', 3.2, 6.6, 'Er loopt iets rond in dit huis.\n\nHet is blind. Ik heb het zien staan met zijn hoofd tegen de muur, om te luisteren.\n\nLoop gebukt, dan hoort het je niet. Als het dichtbij is: niet bewegen.\n\nNoor'] },
    { tekst: 'Hurk', hoe: () => hoe('hurk'), begin(v) { v.klank('monsterStap', V(6.2, 0, 1.5), 1); v.straks(.8, () => v.klank('monsterStap', V(6.2, 0, 2), 1)); v.zeg('Daar komt iets aan.', 3); }, klaar: v => v.st > 1.2 && v.player.crouch > .8 },
    { tekst: 'Blijf gehurkt en beweeg niet', hoe: () => 'Hij is blind. Wie stil zit, hoort hij niet', blijft: 1, monster(v) { v.mon.zet('luis', 'HAL', 6.2, 1.2); v.ronde_ = [[6.1, 8.3], [6.1, 6.4]]; }, elk(v) { v.wandel(); }, klaar: v => v.st > 15 && !v.jaagt() },
    { tekst: 'Gooi iets weg om hem te lokken', hoe: () => hoe('gooi'), doel: v => v.spel.vast ? null : v.ding('Beker', 'SAL') || v.ding('Kopje', 'SAL') || v.ding('Kandelaar', 'SAL'), begin(v) { v.gegooid = 0; v.zeg('Hij gaat op elk geluid af. Ook op dat van jou.', 5); }, elk(v) { v.wandel(); }, klaar: v => v.gegooid && v.st > v.gegooid + 2.5 },
    { tekst: 'Sluip langs de eetkamer naar de keuken', hoe: () => 'Blijf gehurkt. Rennen hoort hij door het hele huis', doel: v => v.kamer === 'SAL' ? V(2.6, 1.1, 4.5) : v.kamer === 'EET' ? V(5.12, 1.1, 2.05) : V(8.6, 1.1, 1.7), begin(v) { v.zeg('Nu. Hij staat aan de andere kant.', 3); }, elk(v) { v.wandel(); }, klaar: v => v.kamer === 'KEU' && v.player.pos.x > 8.5, na(v) { v.sluit('keu'); v.klank('schrik', V(8, 1.2, 1.7)); v.schud(.35); v.straks(.6, () => { v.mon.st = []; v.stappenBoven(); }); v.zeg('De deur slaat vanzelf dicht. Zijn voetstappen gaan naar boven.', 5); } },
  ] },
  { naam: 'De tol', sfeer: { ...heelHuis, tint: [1.02, .99, .94] }, start: ['KEU', 9.3, 1.8, -Math.PI / 2], bezit: [], stappen: [
    { tekst: 'Lees het briefje in de keuken', hoe: () => hoe('e'), brief: ['KEU', 10.4, 2, 'Het huis wil betaald worden.\n\nBij de voordeur staat een houten kist. Leg er waardevolle spullen in, dan geeft het slot mee. Zo is de vorige ook buitengeraakt. Denk ik.\n\nLaat niets vallen. Wat kapot is, is niets waard.\n\nNoor'], na(v) { v.buit(); } },
    { tekst: 'Pak iets waar een prijs boven staat', hoe: () => hoe('pak'), doel: v => v.dichtsteBuit(), klaar: v => v.spel.vast && v.opd.waarde.get(v.spel.vast.act.id) > 0 },
    { tekst: 'Breng het heel naar de kist bij de voordeur', hoe: () => hoe('leg'), doel: v => v.spel.vast ? KIST(v) : v.dichtsteBuit(), klaar: v => v.opd.geld > 0, na(v) { v.straks(.8, () => { v.sluit('eet'); v.sluit('bib'); v.klank('schrik', V(7.8, 1.2, 8.3)); v.zeg('Ergens in huis slaat een deur dicht.', 4); }); } },
    { tekst: v => `Leg voor ${euro(v.opd.doel)} in de kist`, hoe: () => 'Vazen en glas breken snel. Metaal kan tegen een stootje', doel: v => v.spel.vast ? KIST(v) : v.dichtsteBuit(), elk(v) { if (!v.gezien && v.opd.geld > v.opd.doel * .5) { v.gezien = 1; v.figuur(6.2, 0, .7, 0); v.klank('giechel', V(6.2, 1.4, .7)); v.straks(5, () => v.figuurWeg()); } }, klaar: v => v.opd.geld >= v.opd.doel, na(v) { v.gezien = 0; v.zeg('Het slot klikt.', 3); v.klank('slotOpen', VOORDEUR); } },
    { tekst: 'Open de voordeur', hoe: () => hoe('e'), doel: () => VOORDEUR, begin(v) { v.voordeur = 0; v.punt = v.pnt.voeg({ p: VOORDEUR, r: .55, max: 2.2, tekst: () => ['E', 'De voordeur openen'], druk: () => { v.voordeur = v.st; v.pnt.weg(v.punt); v.klank('slot', VOORDEUR); v.straks(1.4, () => v.klank('klop', V(6.1, 1.4, 10.1), 3)); v.straks(3.4, () => { v.klank('fluister', V(6.1, 1.5, 9.9)); v.zeg('Achter de deur fluistert iemand: ‘Nog niet.’', 5); }); } }); }, klaar: v => v.voordeur && v.st > v.voordeur + 6.5 },
  ] },
  { naam: 'Zonder licht', sfeer: { ...heelHuis, tint: [.84, .94, 1.12], mist: .3 }, start: ['HAL', 6.1, 7.6, 0], bezit: [], stappen: [
    { tekst: 'Zoek de generator in de stookkelder', hoe: () => 'De kelderdeur zit onder de trap in de hal', doel: v => v.mis.M.generator.W?.(0, .4, 0), begin(v) { v.net.stuur({ t: 'vh', uit: 1 }); v.mis.geesten.volgende = 14; v.straks(6.5, () => v.zeg('Zonder stroom komen zij tevoorschijn. Houd je zaklamp aan.', 5)); }, klaar: v => v.kamer === 'K2' && v.mis.stroom === 0 },
    { tekst: 'Start de generator', hoe: () => (A ? 'Tik' : 'Druk') + ' op E voor de kap. ' + hoe('houd') + ' om de draden te herstellen. Trek dan drie keer aan het koord', doel: v => v.mis.M.generator.W?.(0, .4, 0), klaar: v => v.st > 1 && v.mis.stroom === 1, na(v) { v.figuurWeg(); } },
    { tekst: 'Er ligt nog een briefje', hoe: () => hoe('e'), brief: ['K2', 10.4, 5, 'Ik hoorde jou roepen vanuit de kelder. Ik ben naar beneden gegaan, maar er was niemand.\n\nDaarna riep je vanaf de zolder.\n\nIk denk dat het stemmen kan nadoen.\n\nNoor'], na(v) { v.straks(.5, () => { v.klank('fluister', v.achter(2)); v.zeg('Iemand fluistert je naam.', 4); }); } },
  ] },
  { naam: 'Terugslaan', sfeer: { ...heelHuis, donker: ['LOG', 'BIB'], webben: true, mist: .15 }, start: ['K1', 9.6, 8.6, Math.PI / 2], bezit: [], stappen: [
    { tekst: 'In de kelder ligt een knuppel. Pak hem', hoe: () => hoe('e'), begin(v) { if (v.wap.vrij.has(0)) return; const P = v.mis.zoek('K1', 7.6, 8.6, .3); v.knuppel = V(P.x, P.h + .1, P.z); v.net.stuur({ t: 'vh', leg: 0, p: [P.x, P.h + .01, P.z] }); }, doel: v => v.knuppel, klaar: v => v.wap.vrij.has(0) },
    { tekst: 'Oefen een slag', hoe: () => hoe('sla'), klaar: v => v.st > .6 && v.wap.anim, na(v) { v.klank('spinSis', V(6, -1, 8.5)); v.zeg('Boven je tikt iets op het plafond.', 3); } },
    { tekst: 'Sla de spin dood', hoe: () => hoe('sla') + '. Stap opzij als ze springt', monster(v) { const ver = Math.abs(v.player.pos.x - 6) > Math.abs(v.player.pos.x - 12) ? 6 : 12; v.mon.zet('spin', 'K1', ver, 8.5); }, doel: v => v.mon.st[0]?.pos, elk(v, dt) { const s = v.mon.st[0]; if ((v.lok = (v.lok || 0) - dt) < 0) { v.lok = 1.5; if (s && s.modus === 0 && s.pos.distanceTo(v.player.pos) > 4.5) v.mon.hoor([v.player.pos.x, v.player.pos.y + .5, v.player.pos.z], 6); } }, klaar: v => v.st > 1 && !v.mon.st.some(s => s.modus !== 4), na(v) { v.zeg('Een balk bovenaan toont je leven. Rust even uit, dan kom je langzaam bij.', 6); } },
    { tekst: 'Ga terug naar de hal', hoe: () => 'De trap is aan de kant van de voordeur', doel: () => V(6.2, 1, 5), klaar: v => v.kamer === 'HAL', na(v) { v.klank('giechel', V(7, 4, 2)); } },
  ] },
  { naam: 'Noor', sfeer: { tint: [1.06, .88, .88], mist: .35, donker: ['SAL', 'KEU'], onrust: .7, bloed: true }, start: ['HAL', 6.1, 7.8, 0], bezit: [0], stappen: [
    { tekst: 'Boven roept iemand je naam. Ga kijken', hoe: () => hoe('lopen'), doel: () => V(6.2, 4.2, 6.5), begin(v) { v.zeg('‘Ik ben hier! Boven!’ Het klinkt als Noor.', 5); v.klank('fluister', V(6.5, 4.5, 5)); v.figuur(6.4, 3.2, 8.2, Math.PI); }, elk(v) { if (!v.gezien && v.kamer === 'OVL' && v.player.pos.y > 2.9) { v.gezien = 1; v.klank('geestKrijs', V(6.4, 4.6, 8.2)); v.figuurWeg(); } }, klaar: v => v.kamer === 'OVL' && v.player.pos.y > 3, na(v) { v.gezien = 0; } },
    { tekst: 'Volg de stem naar de zolder', hoe: () => 'De tweede trap begint op de overloop', doel: () => V(5.4, 7.2, 5), begin(v) { v.muziek = 0; }, elk(v, dt) { if ((v.muziek -= dt) < 0) v.muziek = (v.klank('speeldoos', V(3, 7.4, 4)) || 4.6) + .4; }, klaar: v => v.kamer === 'ZOL' && v.player.pos.y > 6 },
    { tekst: 'Daar staat ze. Ga naar haar toe', hoe: () => hoe('lopen'), doel: v => v.player.pos.x > 6.5 ? V(2.9, 7.4, 4) : null, begin(v) { const P = v.mis.zoek('ZOL', 2.9, 4, .3) || { x: 2.9, z: 4, h: 6.2 }; v.plek = V(P.x, P.h, P.z); v.figuur(P.x, P.h, P.z, -Math.PI / 2); v.zeg('Noor?', 2.5); }, elk(v, dt) { if (!v.gezien && (v.muziek -= dt) < 0) v.muziek = (v.klank('speeldoos', v.plek) || 4.6) + .4; if (!v.gezien && Math.hypot(v.player.pos.x - v.plek.x, v.player.pos.z - v.plek.z) < 2.1) { v.gezien = v.st; const f = v.fig; f.yaw = Math.atan2(v.player.pos.x - f.pos.x, v.player.pos.z - f.pos.z); f.st = 1; v.klank('geestKrijs', f.pos); v.klank('schrik', f.pos); v.schud(1); v.straks(.8, () => v.figuurWeg()); } }, klaar: v => v.gezien && v.st > v.gezien + 2.4, na(v) { v.gezien = 0; } },
    { tekst: 'Ze liet iets achter. Lees het', hoe: () => hoe('e'), brief: ['ZOL', 2.9, 4, 'Ik ben eruit geraakt. Door de voordeur, negen dagen geleden.\n\nIk lig thuis in mijn eigen bed als je dit leest.\n\nWie heeft jou dan gebeld?'] },
    { tekst: 'Ren naar de voordeur', hoe: () => hoe('ren') + '. Niet omkijken', doel: () => VOORDEUR, begin(v) { v.zeg('‘Blijf hier. Ik heb zo lang op je gewacht.’', 5); v.klank('brul', V(1.6, 7, 1)); v.klank('schrik', v.achter(1)); v.schud(.8); v.spel.flikker = v.spel.t + 4; v.uit = 0; v.punt = v.pnt.voeg({ p: VOORDEUR, r: .6, max: 2.2, houd: 2.4, tekst: () => ['E', 'De voordeur openduwen'], bezig: () => { if (Math.random() < .06) v.klank('kraak', VOORDEUR, .3, .2, .7); }, klaar: () => { v.pnt.weg(v.punt); v.uit = 1; } }); },
      monster(v) { v.figuurWeg(); const p = v.player.pos, L = [[1.6, 1.2], [1.6, 6.8], [11.4, 1.2], [11.4, 6.8]].sort((a, b) => Math.hypot(b[0] - p.x, b[1] - p.z) - Math.hypot(a[0] - p.x, a[1] - p.z)).filter(q => Math.hypot(q[0] - p.x, q[1] - p.z) > 2.4 && (q[0] < 6) === (p.x < 6.8)); const q = L[0] || [11.4, 1.2]; v.mon.zet('luis', 'ZOL', ...q); v.lok = 2.2; },
      elk(v, dt) { if ((v.lok -= dt) < 0) { v.lok = .8; v.mon.hoor([v.player.pos.x, v.player.pos.y + .5, v.player.pos.z], 6); v.klank('hartslag', null, .8); } for (const [r, k] of [['OVL', 'a'], ['HAL', 'b']]) if (v.kamer === r && !v.gehad.has(k)) { v.gehad.add(k); v.spel.flikker = v.spel.t + 3; v.klank('schrik', v.achter(3)); if (r === 'HAL') for (const d of ['sal', 'eet', 'keu', 'bib']) v.sluit(d); } }, klaar: v => v.uit },
  ] },
];
const INTRO = ['Kwart voor drie in de nacht. Je telefoon trilt.', '‘Ik ben in dat oude huis aan de bosrand. De deur is dichtgevallen.’', '‘Kom me halen. En zeg niets tegen mama.’', 'Het is de stem van Noor, je zusje.'];
const SLOT = ['De deur valt achter je dicht. Je staat buiten.', 'Je telefoon trilt.', '‘Waar ben jij? Ik word wakker en je bed is leeg.’', 'Je draait je om. Achter het zolderraam brandt licht. Er zwaait iemand naar je.', 'Het is je eigen gezicht.'];

export class Verhaal {
  constructor(o) {
    Object.assign(this, o, { aan: false, h: 0, i: -1, st: 0, L: [], figuren: [], gehad: new Set(), kamer: 'HAL', zwart: null, tik: 0 }); const O = this.opd, t = O.tekst.bind(O), d = O.druk.bind(O);
    // een open briefje gaat voor alles: E legt het weg
    O.tekst = () => this.open_ ? ['E', 'Wegleggen'] : t(); O.druk = () => { if (!this.open_) return d(); if (performance.now() - this.open_ > 350) this.briefDicht(); return true; };
    const S = this.spel, g = S.gooi.bind(S); S.gooi = () => { if (S.vast && this.aan) this.gegooid = Math.max(.01, this.st); return g(); };
    $('brief').addEventListener('pointerdown', e => { e.stopPropagation(); if (this.open_ && performance.now() - this.open_ > 350) this.briefDicht(); });
    const door = () => { if (this.zwart && this.player.locked && performance.now() - this.zwart.t0 > 500) this.zwart.wacht = 0; }; addEventListener('pointerdown', door); addEventListener('keydown', e => { if (/^(KeyE|Space|Enter)$/.test(e.code)) door(); });
  }
  static stand() { const s = opslag.lees(); return s && Number.isInteger(s.h) ? { h: Math.max(0, Math.min(AANTAL - 1, s.h)), klaar: !!s.klaar, naam: HOOFDSTUKKEN[Math.max(0, Math.min(AANTAL - 1, s.h))].naam } : null; }
  get H() { return HOOFDSTUKKEN[this.h]; } get sfeer() { return this.H.sfeer; } get stap() { return this.H.stappen[this.i]; }
  get pauze() { return this.aan && !this.player.locked; }
  // ---- beginnen en stoppen ----
  start(h = 0) { this.h = h; this.i = -1; this.aan = true; this.opd.verhaal = this; this.klaarV = false; document.body.classList.add('verhaal'); this.net.begin = () => ({ v: 1, w: this.H.bezit }); if (h === 0) { this.donker(INTRO, () => { }); setTimeout(() => this.player.audio?.tril?.(null), 700); } }
  stop() { if (!this.aan) return; this.ruim(); this.aan = false; this.opd.verhaal = null; this.opd.el.textContent = ''; this.zwart = null; $('zwart').classList.remove('aan'); document.body.classList.remove('verhaal'); this.player.bevroren = false; for (const id of ['les', 'zeg', 'pijl']) $(id).classList.remove('aan'); }
  ruim() { this.briefDicht(true); this.L = []; for (const f of this.figuren) f.lijf.weg(); this.figuren = []; this.fig = null; if (this.blad) { this.blad.removeFromParent(); this.blad.material.map.dispose(); this.blad.material.dispose(); this.blad = null; } this.pnt.weg(this.bladPunt); this.pnt.weg(this.punt); this.gezien = 0; this.gehad.clear(); }
  // de spelregels zijn klaar: zet je op de plek van dit hoofdstuk
  ronde() { const [k, x, z, yaw] = this.H.start, P = this.mis.zoek(k, x, z, .25) || { x, z }; this.player.zet(P.x, P.z, ROOMS[k].y, yaw); if (this.h > 0 && !this.spel.zak) this.spel.zaklamp(true); if (this.h === 5) this.wap.toon(); this.hoofdstuk(); }
  hoofdstuk() { opslag.zet({ h: this.h, klaar: !!opslag.lees()?.klaar }); const L = this.L; this.ruim(); this.L = L; this.mon.st = []; /* wat nog moest gebeuren gaat door, maar monsters gaan niet mee naar het volgende hoofdstuk */ this.i = -1; this.toon(); if (!this.zwart) this.kaart(); this.volgende(); }
  kaart() { const e = $('level'); e.replaceChildren(...[['small', `Hoofdstuk ${this.h + 1} van ${AANTAL}`], ['b', this.H.naam]].map(([t, s]) => { const x = document.createElement(t); x.textContent = s; return x; })); e.classList.add('aan'); clearTimeout(this.opd.lkT); this.opd.lkT = setTimeout(() => e.classList.remove('aan'), 4500); }
  volgende() {
    this.i++; this.st = 0; const s = this.stap; if (!s) { if (this.h + 1 >= AANTAL) return this.einde(); this.h++; return this.hoofdstuk(); }
    this.veilig = this.player.pos.clone(); this.veiligY = this.player.yaw; if (s.brief) this.legBrief(...s.brief); s.begin?.(this); s.monster?.(this); this.les();
  }
  einde() { if (this.klaarV) return; this.klaarV = true; opslag.zet({ h: AANTAL - 1, klaar: true }); this.mon.st = []; this.ruim(); this.klank('klap', VOORDEUR, 1, 'hout', 30); this.straks(3, () => this.klank('tril', null)); this.donker(SLOT, () => this.uitgespeeld?.()); }
  // neergegaan: terug naar het begin van deze stap, en wat er rondloopt begint opnieuw
  weerBij() { if (!this.aan || !this.stap) return; this.player.zet(this.veilig.x, this.veilig.z, this.veilig.y, this.veiligY); this.mon.st = []; let k = this.i; while (k >= 0 && !this.H.stappen[k].monster) k--; if (k >= 0 && (k === this.i || this.H.stappen[k].blijft)) this.H.stappen[k].monster(this); this.st = 0; }

  // ---- elk beeld ----
  update(dt) {
    if (!this.aan || this.pauze) return; const Z = this.zwart; if (Z) return this.zwartVerder(dt);
    const p = this.player.pos; this.kamer = roomAt(p.x, p.y + 1, p.z); this.st += dt; for (const q of [...this.L]) if ((q.s -= dt) <= 0) { this.L.splice(this.L.indexOf(q), 1); q.f(); }
    for (const f of [...this.figuren]) { f.lijf.pose(dt, f, this.camera); if (f.st === 2 && (f.weg -= dt) < 0) { f.lijf.weg(); this.figuren.splice(this.figuren.indexOf(f), 1); if (this.fig === f) this.fig = null; } }
    if (this.blad) this.blad.material.color.setScalar(.1 + Math.min(1, this.mis.helder(this.blad.position.x, this.blad.position.y + .4, this.blad.position.z)) * .75);
    // geesten tijdens de stroomuitval: één keer uitleggen wat je doet
    if (!this.gehad.has('geest') && this.mis.geesten.st.some(g => g.st === 0 && g.pos.distanceTo(p) < 8)) { this.gehad.add('geest'); this.klank('schrik', this.mis.geesten.st[0].pos); this.zeg('Daar is er een. Schijn met je zaklamp in haar gezicht, dan verdwijnt ze.', 6); }
    const s = this.stap; if (!s || this.player.neer) return; if (this.h === 2 && this.i > 0 && this.i < 4) this.genoeg(); s.elk?.(this, dt); if (this.stap !== s) return; this.wijs(dt); const af = s.brief ? this.gelezen : s.klaar(this); if (af) { this.gelezen = false; $('les').classList.add('af'); clearTimeout(this.afT); this.afT = setTimeout(() => $('les').classList.remove('af'), 700); this.player.audio?.toon?.(this.player.audio.plek(null, .2), this.player.audio.c.currentTime, .5, 523, 523, .05); s.na?.(this); this.volgende(); }
  }

  // ---- hulpjes voor de stappen ----
  straks(s, f) { this.L.push({ s, f }); }
  klank(n, p, ...x) { return this.player.audio?.[n]?.(p?.toArray ? p.toArray() : p, ...x); }
  schud(k) { this.fx?.schud(k); }
  achter(d) { const p = this.player.pos, y = this.player.yaw; return V(p.x + Math.sin(y) * d, p.y + 1.5, p.z + Math.cos(y) * d); }
  open(id) { return this.world.openheid[id] || 0; }
  sluit(id) { const D = this.spel.deuren[id]; if (D?.[0]?.doel) { this.spel.schakel(D[0], 0); this.klank('dicht', D[0].c, 1.6); } }
  tv() { return this.world.house.acts.find(a => a.type === 'tv'); } tvAan() { return this.spel.stops.has(this.tv()); } zetTv(n) { this.spel.zetAan(this.tv(), n); }
  stappenBoven() { for (let i = 0; i < 6; i++) this.straks(.2 + i * .52, () => this.klank('monsterStap', V(6.4, 3.3, 7 - i * .9), 1)); }
  ziet(p, k = .9) { const c = this.camera, v = V().subVectors(p, c.position), d = v.length(); return v.dot(c.getWorldDirection(V())) / d > k && !this.spel.muur(c.position, p, Math.max(.3, d)); }
  figuur(x, y, z, yaw) { this.figuurWeg(); const f = this.fig = { pos: V(x, y, z), yaw, st: 0, weg: 1.6, lijf: new Geest(this.scene) }; this.figuren.push(f); return f; }
  figuurWeg() { if (this.fig) { this.fig.st = 2; this.fig = null; } }
  jaagt() { return this.mon.st.some(s => s.modus === 2 || s.modus === 8); }
  // de Luisteraar loopt heen en weer in het zuiden van de hal, tenzij hij iets hoort
  wandel() { const s = this.mon.st[0]; if (!s || s.modus || (s.pad && s.pi < s.pad.length)) return; this.mon.stuur(s, 'HAL', ...this.ronde_[this.tik++ % 2]); }
  ding(naam, kamer) { const d = this.spel.ding.find(d => d.p && d.act.naam === naam && d.kamer === kamer && !this.opd.weg.has(d.act.id)); return d?.p || null; }
  // de buit van hoofdstuk 3: een handvol dingen dicht bij elkaar, en altijd genoeg over om het te halen
  buit(extra = 0) { const W = [['Waterkoker', 'KEU', 110], ['Pan', 'KEU', 70], ['Schaal', 'KEU', 130], ['Beker', 'EET', 60], ['Kan', 'EET', 120], ['Beeldje', 'EET', 170], ['Kandelaar', 'HAL', 150], ['Koekenpan', 'KEU', 90], ['Kandelaar', 'SAL', 160], ['Pot', 'KEU', 80]], L = []; for (const [n, k, w] of W) { if (L.length >= (extra || 8)) break; const d = this.spel.ding.find(d => d.p && d.act.naam === n && d.room === k && !this.opd.weg.has(d.act.id) && !this.opd.waarde.has(d.act.id)); if (d) L.push([d.act.id, w]); } this.net.stuur({ t: 'vh', waarde: L, doel: 400 }); }
  genoeg() { if (this.st < 1 || this.bijT > performance.now()) return; this.bijT = performance.now() + 1500; const O = this.opd; if (!O.doel) return; let r = O.geld; for (const [k, w] of O.waarde) if (!O.weg.has(k)) r += w; if (r < O.doel) this.buit(3); }
  dichtsteBuit() { let b = null, bd = 1e9; const p = this.player.pos; for (const [k, w] of this.opd.waarde) { const d = this.net.acts.get(k)?.d; if (!w || !d?.p || this.opd.weg.has(k)) continue; const l = Math.hypot(d.p.x - p.x, (d.p.y - p.y) * 1.5, d.p.z - p.z) + (d.kamer === this.kamer ? 0 : 5); if (l < bd) { bd = l; b = d.p; } } return b; }

  // ---- briefjes ----
  legBrief(kamer, x, z, tekst) {
    const P = this.mis.zoek(kamer, x, z, .22) || { x, z, h: ROOMS[kamer].y }, c = document.createElement('canvas'); c.width = 256; c.height = 340; const g = c.getContext('2d'); g.fillStyle = '#d9cfb4'; g.fillRect(0, 0, 256, 340); g.strokeStyle = '#2a2622'; g.lineWidth = 2.2; let r = 7 + tekst.length; const n = () => (r = r * 16807 % 2147483647) / 2147483647; for (let y = 38; y < 300; y += 24) { if (n() < .12) continue; g.beginPath(); g.moveTo(24, y); for (let q = 24; q < 130 + n() * 100; q += 6) g.lineTo(q, y + (n() - .5) * 11); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = this.blad = new THREE.Mesh(new THREE.PlaneGeometry(.21, .28), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); m.rotation.set(-Math.PI / 2, 0, .4 + n()); m.position.set(P.x, P.h + .012, P.z); this.world.groups[kamer].add(m); this.gelezen = false;
    this.bladP = m.position.clone().setY(P.h + .06); this.bladPunt = this.pnt.voeg({ p: this.bladP, r: .4, max: 2.4, tekst: () => ['E', 'Het briefje lezen'], druk: () => { this.klank('scheur', m.position); $('brieftekst').textContent = tekst; $('briefhoe').textContent = A ? 'Tik om weg te leggen' : 'E om weg te leggen'; $('brief').classList.add('aan'); this.open_ = performance.now(); this.player.bevroren = true; } });
  }
  briefDicht(stil) { if (!this.open_) return; this.open_ = 0; $('brief').classList.remove('aan'); if (!this.zwart) this.player.bevroren = false; if (stil) return; this.gelezen = true; this.pnt.weg(this.bladPunt); if (this.blad) { this.blad.removeFromParent(); this.blad.material.map.dispose(); this.blad.material.dispose(); this.blad = null; } }

  // ---- in beeld ----
  toon() { const O = this.opd; O.el.textContent = `Hoofdstuk ${this.h + 1} van ${AANTAL}: ${this.H.naam}` + (this.h === 2 && O.doel ? `  ·  ${euro(O.geld)} van ${euro(O.doel)}` : ''); O.el.classList.remove('klaar'); $('zij')?.replaceChildren(); this.wap?.toon(); $('neer')?.classList.toggle('aan', !!this.player.neer); }
  les() { const s = this.stap, w = x => typeof x === 'function' ? x(this) : x || ''; $('lestekst').textContent = w(s.tekst); $('leshoe').textContent = w(s.hoe); $('les').classList.add('aan'); }
  zeg(t, s = 4) { const e = $('zeg'); e.textContent = t; e.classList.add('aan'); clearTimeout(this.zegT); this.zegT = setTimeout(() => e.classList.remove('aan'), s * 1000); }
  // een lichtje dat je de weg wijst: langs deuren en trappen, niet dwars door de muur
  wijs(dt) {
    const e = $('pijl'), s = this.stap, d = s.brief ? this.bladP : s.doel?.(this); if (!d || this.open_) { e.classList.remove('aan'); return; } const c = this.camera, cp = c.position;
    if ((this.wt = (this.wt || 0) - dt) < 0 || this.wd !== d && !(this.wp && this.wd?.distanceToSquared?.(d) < .04)) { this.wt = .3; this.wd = d.clone(); let p = d.clone(), ver = cp.distanceTo(d); if (ver > .6 && this.spel.muur(cp, d, ver)) { const K = this.mon.weg(this.player.pos, V(d.x, d.y - .9, d.z)); if (K?.length > 1) { ver = 0; for (let i = 1; i < K.length; i++) ver += Math.hypot(K[i].x - K[i - 1].x, K[i].y - K[i - 1].y, K[i].z - K[i - 1].z); let b = K[Math.min(2, K.length - 1)]; for (let i = Math.min(K.length - 1, 34); i > 1; i--) { const q = V(K[i].x, K[i].y + 1.05, K[i].z), l = cp.distanceTo(q); if (l < .6 || !this.spel.muur(cp, q, l)) { b = K[i]; break; } } p = V(b.x, b.y + 1.05, b.z); } } this.wp = p; this.wv = ver; }
    const q = V().copy(this.wp).project(c), w = innerWidth, h = innerHeight, achter = q.z > 1; let x = achter ? -q.x : q.x, y = achter ? -1 : q.y; const rand = achter || Math.abs(x) > .9 || Math.abs(y) > .8; if (achter && Math.abs(x) < .9) x = x < 0 ? -.9 : .9; x = Math.max(-.9, Math.min(.9, x)); y = Math.max(-.62, Math.min(.72, y));
    e.style.transform = `translate(${(x * .5 + .5) * w}px,${(-y * .5 + .5) * h}px)`; e.classList.toggle('rand', rand); e.classList.add('aan'); const t = `${Math.max(1, Math.round(this.wv))} m`; if ($('pijlver').textContent !== t) $('pijlver').textContent = t;
  }
  // zwart beeld met zinnen, aan het begin en het einde
  donker(R, na) { this.zwart = { R, n: -1, wacht: .4, na, t0: performance.now() }; this.player.bevroren = true; $('zwarttekst').replaceChildren(); $('zwart').classList.add('aan'); }
  zwartVerder(dt) {
    for (const q of [...this.L]) if ((q.s -= dt) <= 0) { this.L.splice(this.L.indexOf(q), 1); q.f(); }
    const Z = this.zwart; if ((Z.wacht -= dt) > 0) return; Z.n++; Z.t0 = performance.now(); if (Z.n < Z.R.length) { const p = document.createElement('p'); p.textContent = Z.R[Z.n]; $('zwarttekst').append(p); Z.wacht = 1.8 + Z.R[Z.n].length * .045; return; }
    this.zwart = null; this.player.bevroren = false; $('zwart').classList.remove('aan'); Z.na(); if (this.aan && !this.klaarV) { this.kaart(); this.st = 0; this.stap?.begin?.(this); }
  }
}

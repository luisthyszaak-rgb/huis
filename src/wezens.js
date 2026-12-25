// De lichamen van de monsters uit de hogere levels. Elk monster heeft zijn eigen bouw, houding en manier van bewegen.
// De voeten staan echt stil op de vloer zolang ze die raken; alleen de zwaaiende voet verplaatst.
import * as THREE from 'three';
import { Bouw, Model, cil, bol, blok, ring, kegel, cap, draai } from './vorm.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), klem = (x, a, b) => Math.max(a, Math.min(b, x)), H = Math.PI / 2;
const BOT = ['heup', 'romp', 'nek', 'kop', 'armL', 'armR', 'onderL', 'onderR', 'handL', 'handR', 'beenL', 'beenR', 'scheenL', 'scheenR', 'voetL', 'voetR'], ZIJ = [['L', 1], ['R', -1]];
export const pas = v => .7 + v * .16; // lengte van één stap bij snelheid v
// plek van de voet in een stap: [naar voren, omhoog]; eerste helft staat hij stil op de grond, tweede helft zwaait hij door
export function voetPas(p, L) { const u = ((p / Math.PI) % 2 + 2) % 2; if (u < 1) return [L / 2 * (1 - 2 * u), 0]; const w = u - 1, z = w * w * (3 - 2 * w); return [L / 2 * (2 * z - 1), Math.sin(w * Math.PI)]; }

const HUID = { bleek: [0x857f70, .55, 0, 0], grauw: [0x6d6a64, .6, 0, 0], inkt: [0x101014, .5, 0, 0], pop: [0xa08f76, .28, 0, 0], vet: [0x8d6456, .5, 0, 0], lijk: [0x788076, .5, 0, 0], jas: [0x0c0b0f, .75, 0, 0], schort: [0x33241a, .7, 0, 0], bloed: [0x4a0a06, .3, 0, 0], jurk: [0x85806f, .95, 0, 0], haar: [0x0a090a, .45, 0, 0], muil: [0x240303, .7, 0, 0], tand: [0xcfc09a, .4, 0, 0], lampje: [0xffc46a, .3, 0, 2.2], koud: [0x9fd0ff, .3, 0, 2.4], raam: [0xffa23c, .4, 0, 2.6], rookoog: [0xff3a1a, .3, 0, 2.6], dak: [0x2a1a15, .85, 0, 0], gevel: [0x7a7066, .85, 0, 0] };
// maten: heup = heuphoogte, been/arm = lengte van een half been of arm, breed = halve heupbreedte, sch = schouder in de romp, nek/kop = hoogte erboven, buk = voorover (rust, jacht)
const MAAT = {
  licht: { heup: 1.02, been: .54, arm: .56, breed: .11, sch: [.19, .52, .02], nek: .62, kop: .16, buk: [.3, .75], schaal: 1.06 },
  pop: { heup: .92, been: .47, arm: .31, breed: .095, sch: [.2, .47, 0], nek: .55, kop: .1, buk: [0, 0], schaal: 1 },
  slager: { heup: .84, been: .45, arm: .38, breed: .17, sch: [.34, .56, 0], nek: .66, kop: .08, buk: [.14, .4], schaal: 1.14 },
  schim: { heup: 1.05, been: .55, arm: .5, breed: .1, sch: [.2, .56, 0], nek: .64, kop: .14, buk: [.16, .5], schaal: 1.05 },
  krijs: { heup: .94, been: .5, arm: .42, breed: .09, sch: [.17, .46, 0], nek: .53, kop: .12, buk: [.1, .55], schaal: 1 },
  dirigent: { heup: 1.08, been: .56, arm: .46, breed: .1, sch: [.2, .56, 0], nek: .63, kop: .14, buk: [.04, .22], schaal: 1.08 },
  baas: { heup: 1.0, been: .54, arm: .56, breed: .16, sch: [.36, .66, .02], nek: .76, kop: .1, buk: [.24, .5], schaal: 1.12 },
};
const vormen = {};
function maak(soort) {
  if (vormen[soort]) return vormen[soort];
  const b = new Bouw(BOT), M = MAAT[soort], z = (bot, st, g, x = 0, y = 0, zz = 0, rx = 0, ry = 0, rz = 0, s = 1) => b.zet(g, HUID[st] || st, x, y, zz, rx, ry, rz, s, bot);
  let zaad = 7; const r = () => (zaad = zaad * 16807 % 2147483647) / 2147483647; // elke keer dezelfde vorm
  // armen en benen: st = stof, d = dikte
  const ledematen = (arm, been, da, db, { nagel = 'inkt', vingers = 4, lang = .1, schoen = null, gewricht = null } = {}) => {
    for (const [Z] of ZIJ) {
      z('arm' + Z, arm, cap(da, M.arm - da, 10), 0, -M.arm / 2, 0); z('onder' + Z, arm, draai([[.001, 0], [da * .95, -.02], [da * .85, -M.arm * .5], [da * .6, -M.arm], [.001, -M.arm - .01]].map(([a, c]) => [a, c]), 14), 0, 0, 0); z('onder' + Z, gewricht || arm, bol(da * (gewricht ? 1.12 : 1), 12));
      z('hand' + Z, arm, bol(da * 1.05, 12), 0, -.035, 0, 0, 0, 0, [.85, 1.25, .5]); for (let f = 0; f < vingers; f++) { const x = (f - (vingers - 1) / 2) * da * .52; z('hand' + Z, arm, cap(da * .24, lang * .55, 6), x, -.08 - lang * .28, .004, .12, 0, x * 3); z('hand' + Z, arm, cap(da * .2, lang * .5, 6), x * 1.25, -.085 - lang * .85, .022, .4, 0, x * 2); if (nagel) z('hand' + Z, nagel, kegel(da * .2, lang * .4, 6), x * 1.35, -.09 - lang * 1.3, .045, Math.PI - .5); }
      z('hand' + Z, arm, cap(da * .27, lang * .5, 6), (Z === 'L' ? -1 : 1) * da * 1.05, -.05, .02, .3, 0, (Z === 'L' ? -1 : 1) * .7);
      z('been' + Z, been, cap(db, M.been - db, 12), 0, -M.been / 2, 0); z('scheen' + Z, been, draai([[.001, 0], [db * .92, -.02], [db * .95, -M.been * .3], [db * .55, -M.been * .9], [.001, -M.been]], 14)); z('scheen' + Z, gewricht || been, bol(db * (gewricht ? 1.05 : .95), 12));
      const sch = schoen || been; z('voet' + Z, sch, bol(.055, 14), 0, .035, .055, 0, 0, 0, [.85, .62, 2]); z('voet' + Z, sch, bol(.048, 12), 0, .05, -.02, 0, 0, 0, [.9, .9, 1.1]); if (!schoen) for (let f = 0; f < 4; f++) z('voet' + Z, sch, cap(.011, .035, 5), (f - 1.5) * .022, .016, .155 - Math.abs(f - 1.5) * .008, H);
    }
  };
  const ribben = (st, n, y0, dy, br, di) => { for (let i = 0; i < n; i++) z('romp', st, ring(br * (.86 + .14 * Math.sin(i * .7)), .0095, 20, Math.PI * 1.25), 0, y0 + i * dy, .005, H + .14, 0, -Math.PI * .125, [1, di, 1]); };

  if (soort === 'licht') { // bleek en uitgemergeld, met motvoelsprieten; de opgegeten lampen gloeien nog na in zijn borst
    z('romp', 'bleek', draai([[.001, -.05], [.12, -.02], [.1, .14], [.085, .24], [.15, .4], [.165, .52], [.09, .6], [.05, .66]], 24), 0, 0, 0, 0, 0, 0, [1, 1, .72]); ribben('bleek', 6, .28, .045, .145, .72);
    for (const [x, y, zz, s] of [[.04, .4, .085, .03], [-.05, .33, .08, .026], [.02, .25, .07, .022], [-.03, .46, .09, .02], [.07, .3, .06, .018]]) { z('romp', 'lampje', bol(s, 14), x, y, zz); z('romp', 'messing', cil(s * .5, s * .5, s * .9, 10), x, y - s * 1.1, zz); }
    z('nek', 'bleek', cap(.04, .14, 10), 0, .08, 0); z('kop', 'bleek', bol(.1, 20), 0, .07, .02, 0, 0, 0, [.92, 1.12, 1]); z('kop', 'muil', bol(.055, 16), 0, .035, .085, 0, 0, 0, [.8, 1.35, .7]); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; z('kop', 'tand', kegel(.007, .035, 6), Math.cos(a) * .042, .035 + Math.sin(a) * .066, .115, -H + Math.sin(a) * .5, 0, Math.cos(a) * .5); }
    for (const s of [1, -1]) { z('kop', 'inkt', bol(.036, 16), s * .058, .115, .072, 0, 0, 0, [1, 1.15, .7]); z('kop', 'koud', bol(.008, 8), s * .062, .122, .098); const c = new THREE.QuadraticBezierCurve3(V(s * .03, .17, .03), V(s * .08, .34, .08), V(s * .2, .36, .02)); z('kop', 'grauw', new THREE.TubeGeometry(c, 12, .005, 5)); for (let i = 1; i < 11; i++) { const p = c.getPoint(i / 11); z('kop', 'grauw', cil(.0016, .0016, .09 * Math.sin(i / 11 * 2.8) + .02, 4), p.x, p.y, p.z, H, 0, 0); } }
    for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const l = .55 + r() * .4; z('romp', 'grauw', blok(.075, l, .003), s * (.05 + i * .02), .55 - l / 2, -.09 - i * .006, .1 + r() * .1, s * .3, s * (.05 + i * .035)); } // gerafelde vleugels als een sjaal
    ledematen('bleek', 'bleek', .031, .042, { lang: .17 });
  }
  if (soort === 'pop') { // etalagepop: glad, naden, kogelgewrichten, een barst waar een gezicht hoort
    z('romp', 'pop', draai([[.001, -.06], [.13, -.03], [.125, .06], [.1, .16], [.125, .3], [.155, .42], [.12, .49], [.05, .52]], 28), 0, 0, 0, 0, 0, 0, [1, 1, .66]); z('romp', 'donkerhout', cil(.103, .103, .006, 28), 0, .165, 0, 0, 0, 0, [1, 1, .68]);
    z('nek', 'pop', cil(.036, .042, .1, 16), 0, .03, 0); z('nek', 'donkerhout', cil(.0375, .0375, .005, 16), 0, .06, 0); z('kop', 'pop', draai([[.001, -.03], [.045, -.02], [.072, .045], [.09, .11], [.083, .17], [.045, .215], [.001, .222]], 28), 0, 0, .008, 0, 0, 0, [.92, 1, 1.05]);
    z('kop', 'pop', kegel(.012, .04, 10), 0, .095, .1, -.25); for (const s of [1, -1]) z('kop', [0xb9a98f, .4, 0, 0], bol(.02, 12), s * .034, .118, .082, 0, 0, 0, [1.1, .6, .4]); z('kop', 'muil', blok(.036, .004, .01), 0, .05, .083); // half afgewerkt gezicht
    for (const [x, y, l, h] of [[.03, .15, .07, .5], [.05, .115, .05, -.4], [.02, .175, .04, 1.1], [.058, .08, .04, .3]]) z('kop', 'inkt', blok(.0028, l, .012), x, y, .088 - x * .4, 0, x * 6, h);
    for (const s of [1, -1]) z('romp', 'donkerhout', bol(.047, 14), s * .185, .455, 0); ledematen('pop', 'pop', .037, .055, { nagel: null, lang: .075, schoen: 'pop', gewricht: 'donkerhout' });
  }
  if (soort === 'slager') { // zwaar lijf, leren schort, een varkenskop over zijn hoofd genaaid, hakmes in de vuist
    z('romp', 'vet', draai([[.001, -.12], [.24, -.08], [.31, .08], [.3, .24], [.31, .4], [.32, .54], [.2, .64], [.1, .68]], 30), 0, 0, 0, 0, 0, 0, [1, 1, .86]); z('romp', 'schort', draai([[.29, -.2], [.325, .05], [.318, .24], [.322, .42]], 20).rotateY(-1.15), 0, 0, .012, 0, 0, 0, [1, 1, .9]);
    { const g = new THREE.CylinderGeometry(.3, .36, .5, 22, 4, true, -1.1, 2.2); z('heup', 'schort', g, 0, -.3, .02, 0, 0, 0, [1, 1, .85]); } for (const s of [1, -1]) z('romp', 'leer', blok(.035, .3, .012), s * .13, .55, .215, -.5, 0, s * .12);
    for (let i = 0; i < 16; i++) z('romp', 'bloed', bol(.014 + r() * .03, 10), (r() - .5) * .34, -.05 + r() * .45, .278 - Math.abs(r() - .5) * .04, 0, 0, 0, [1, 1.3 + r(), .16]);
    z('nek', 'vet', cil(.11, .15, .12, 18), 0, .02, 0); z('kop', [0xb0756a, .5, 0, 0], bol(.15, 22), 0, .1, .02, 0, 0, 0, [1, 1.06, 1.06]); z('kop', [0xa0655c, .45, 0, 0], cil(.06, .075, .1, 18), 0, .065, .175, H); z('kop', [0x8a5048, .4, 0, 0], cil(.062, .062, .012, 18), 0, .065, .228, H); for (const s of [1, -1]) { z('kop', 'inkt', bol(.014, 10), s * .022, .066, .234, 0, 0, 0, [.7, 1.2, .4]); z('kop', 'inkt', bol(.022, 12), s * .062, .14, .14, 0, 0, 0, [1, .8, .7]); z('kop', 'rookoog', bol(.007, 8), s * .062, .14, .156); z('kop', [0xb0756a, .5, 0, 0], kegel(.05, .13, 10), s * .115, .22, .03, .5, 0, -s * .7, [1, 1, .35]); z('kop', 'tand', kegel(.011, .06, 8), s * .05, .035, .2, .3, 0, -s * .3); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; z('kop', 'zwart', cap(.003, .03, 4), Math.cos(a) * .125, .0 + Math.sin(a * 2) * .008, Math.sin(a) * .12 + .02, 0, 0, .3); }
    ledematen('vet', 'jas', .062, .095, { lang: .075, nagel: null, schoen: 'leer' }); z('handR', 'hout', cil(.017, .019, .15, 12), 0, -.075, .06, H); z('handR', 'ijzer', blok(.006, .15, .27), 0, -.12, .26); z('handR', 'chroom', blok(.003, .018, .27), 0, -.2, .26); for (let i = 0; i < 5; i++) z('handR', 'bloed', bol(.02 + r() * .02, 8), 0, -.12 - r() * .06, .18 + r() * .16, 0, 0, 0, [.22, 1, 1.2]);
  }
  if (soort === 'schim') { // een gewaad zonder gezicht
    z('romp', 'inkt', draai([[.16, -.12], [.14, .1], [.15, .3], [.19, .48], [.16, .58], [.07, .66]], 22), 0, 0, 0, 0, 0, 0, [1, 1, .75]); z('nek', 'inkt', cap(.05, .1, 10), 0, .06, 0); z('kop', 'inkt', draai([[.14, -.12], [.135, 0], [.13, .12], [.09, .22], [.03, .29], [.001, .31]], 24).rotateX(-.12), 0, 0, 0); z('kop', [0x000000, 1, 0, 0], bol(.1, 16), 0, .06, .045, 0, 0, 0, [.85, 1.25, .8]); for (const s of [1, -1]) z('kop', 'koud', bol(.009, 8), s * .033, .09, .122);
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, l = .65 + r() * .28; z('heup', 'inkt', blok(.062, l, .004), Math.cos(a) * .17, -l / 2 + .02, Math.sin(a) * .14, Math.sin(a) * -.12, -a + H, Math.cos(a) * .12); } ledematen('inkt', 'inkt', .03, .04, { lang: .15, nagel: 'grauw' });
  }
  if (soort === 'krijs') { // lang nat haar, een vuile jurk en een kaak die veel te ver open kan
    z('romp', 'jurk', draai([[.12, -.08], [.105, .1], [.115, .26], [.14, .4], [.1, .48], [.045, .52]], 22), 0, 0, 0, 0, 0, 0, [1, 1, .7]); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, l = .5 + r() * .22; z('heup', 'jurk', blok(.05, l, .003), Math.cos(a) * .13, -l / 2, Math.sin(a) * .1, Math.sin(a) * -.16, -a + H, Math.cos(a) * .17); }
    z('nek', 'lijk', cap(.034, .1, 10), 0, .05, 0); z('kop', 'lijk', bol(.088, 20), 0, .1, 0, 0, 0, 0, [.88, 1.08, 1]); z('kop', 'muil', bol(.05, 16), 0, .0, .055, 0, 0, 0, [.82, 1.75, .62]); z('kop', 'lijk', ring(.05, .01, 20), 0, .0, .068, 0, 0, 0, [.82, 1.75, 1]); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; z('kop', 'tand', kegel(.005, .022, 5), Math.cos(a) * .036, Math.sin(a) * .076, .083, 0, 0, a + H); }
    for (const s of [1, -1]) { z('kop', 'inkt', bol(.021, 12), s * .034, .12, .072, 0, 0, 0, [1, 1.2, .55]); z('kop', 'koud', bol(.0055, 8), s * .034, .12, .084); }
    for (let i = 0; i < 46; i++) { const a = Math.PI * (.12 + r() * 1.76) - H + Math.PI, l = .38 + r() * .3; z('kop', 'haar', cap(.0085, l, 4), Math.sin(a) * .083, .15 - l / 2, Math.cos(a) * .083, 0, 0, Math.sin(a) * .1); } z('kop', 'haar', bol(.095, 18), 0, .125, -.014, 0, 0, 0, [.95, 1, 1]);
    ledematen('lijk', 'lijk', .026, .036, { lang: .13 });
  }
  if (soort === 'dirigent') { // rokkostuum, een metronoom als hoofd, in zijn hand het stokje
    z('romp', 'jas', draai([[.13, -.08], [.115, .1], [.14, .3], [.175, .48], [.13, .58], [.05, .63]], 24), 0, 0, 0, 0, 0, 0, [1, 1, .7]); z('romp', 'wit', blok(.09, .4, .01), 0, .36, .105, -.09); for (let i = 0; i < 4; i++) z('romp', 'inkt', bol(.007, 8), 0, .24 + i * .075, .115 - i * .003); for (const s of [1, -1]) { z('romp', 'jas', blok(.07, .42, .012), s * .06, .35, .118, -.1, 0, s * .12); z('romp', 'inkt', kegel(.026, .055, 4), s * .028, .575, .1, 0, 0, s * H); z('heup', 'jas', blok(.13, .62, .012), s * .07, -.33, -.115, .09, 0, s * .03); }
    z('nek', 'lijk', cap(.032, .12, 10), 0, .06, 0); z('nek', 'wit', cil(.047, .052, .04, 18), 0, .015, 0); { const g = new THREE.CylinderGeometry(.045, .115, .34, 4, 1).rotateY(Math.PI / 4); z('kop', 'donkerhout', g, 0, .14, 0, 0, 0, 0, [1, 1, .85]); } z('kop', 'goud', blok(.1, .22, .004), 0, .13, .066, -.2); z('kop', 'goud', blok(.18, .02, .15), 0, -.03, 0); for (let i = 0; i < 8; i++) z('kop', 'inkt', blok(.03 + (i % 2) * .02, .0025, .003), 0, .05 + i * .021, .084 - i * .0043); z('kop', 'rookoog', bol(.009, 8), .026, .1, .082); z('kop', 'rookoog', bol(.009, 8), -.026, .1, .082);
    ledematen('jas', 'jas', .034, .046, { lang: .11, nagel: null, schoen: 'inkt' }); for (const [Z] of ZIJ) z('hand' + Z, 'wit', bol(.037, 12), 0, -.035, 0, 0, 0, 0, [.88, 1.25, .55]); z('handR', 'wit', cil(.002, .005, .38, 8), 0, -.1, .19, H + .12); z('handR', 'donkerhout', bol(.012, 10), 0, -.075, .01);
  }
  if (soort === 'baas') { // zo groot als een deur, in een pelsjas, met een poppenhuis als hoofd: de lichten branden
    z('romp', 'jas', draai([[.2, -.14], [.24, .06], [.26, .26], [.33, .5], [.36, .66], [.24, .76], [.1, .8]], 30), 0, 0, 0, 0, 0, 0, [1, 1, .72]); for (let i = 0; i < 90; i++) { const a = r() * 6.283, y = .56 + r() * .2; z('romp', 'dak', kegel(.012, .09, 4), Math.cos(a) * (.36 - (y - .56) * .6), y, Math.sin(a) * (.26 - (y - .56) * .45), Math.sin(a) * 1.3 + 2.6, 0, -Math.cos(a) * 1.3); }
    for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, l = .66 + r() * .16; z('heup', 'jas', blok(.092, l, .008), Math.cos(a) * .24, -l / 2, Math.sin(a) * .18, Math.sin(a) * -.1, -a + H, Math.cos(a) * .1); } z('romp', 'messing', ring(.075, .006, 22), .14, .02, .2, 0, .4, 0); for (let i = 0; i < 6; i++) { z('romp', 'messing', cil(.005, .005, .13, 6), .1 + i * .016, -.11, .21 + (i % 2) * .01, 0, 0, (i - 2.5) * .12); z('romp', 'messing', blok(.02, .02, .004), .1 + i * .016 + (i - 2.5) * .008, -.17, .21); }
    z('nek', 'lijk', cil(.07, .1, .16, 16), 0, .02, 0); z('kop', 'gevel', blok(.34, .3, .26), 0, .18, .02); for (const s of [1, -1]) z('kop', 'dak', blok(.27, .025, .32), s * .098, .405, .02, 0, 0, -s * .72); { const g = new THREE.CylinderGeometry(.175, .175, .255, 3, 1).rotateX(H).rotateZ(Math.PI); z('kop', 'gevel', g, 0, .372, .02, 0, 0, 0, [.97, .7, 1]); } z('kop', 'schort', blok(.05, .14, .05), .1, .47, -.03);
    for (const [x, y] of [[-.09, .235], [.09, .235]]) { z('kop', 'raam', blok(.075, .075, .006), x, y, .151); z('kop', 'dak', blok(.085, .008, .012), x, y, .154); z('kop', 'dak', blok(.008, .085, .012), x, y, .154); } z('kop', 'raam', cil(.028, .028, .006, 16), 0, .37, .149, H); z('kop', 'muil', blok(.085, .125, .008), 0, .095, .15); for (let i = 0; i < 5; i++) { z('kop', 'tand', kegel(.008, .035, 5), -.032 + i * .016, .143, .156, Math.PI); z('kop', 'tand', kegel(.008, .03, 5), -.032 + i * .016, .045, .156); }
    for (const s of [1, -1]) for (const [y, h] of [[.24, 0], [.12, 0]]) z('kop', 'raam', blok(.006, .06, .05), s * .171, y, .02 + h);
    ledematen('lijk', 'jas', .052, .07, { lang: .19, schoen: 'inkt' });
  }
  return vormen[soort] = b.geo();
}

const NEER = V(0, -1, 0), [A1, A2, A3, A4, A5, A6, A7, A8] = Array.from({ length: 8 }, () => V());
function tak(b1, b2, a, e, knik, l) { // twee even lange stukken van a naar e; te ver weg? dan komt het eind dichterbij, het bot rekt nooit uit
  const d = A1.subVectors(e, a); let L = d.length(); const max = 2 * l - .004; if (L > max) { e.copy(a).addScaledVector(d, max / L); L = max; d.subVectors(e, a); } L = Math.max(.02, L); d.multiplyScalar(1 / L);
  const h = Math.sqrt(Math.max(0, l * l - L * L / 4)), k = A2.copy(knik).addScaledVector(d, -knik.dot(d)).normalize(), m = A3.copy(a).addScaledVector(d, L / 2).addScaledVector(k, h);
  b1.position.copy(a); b1.quaternion.setFromUnitVectors(NEER, A4.subVectors(m, a).normalize()); b2.position.copy(m); b2.quaternion.setFromUnitVectors(NEER, A4.subVectors(e, m).normalize()); return b2.quaternion;
}
// houdingen van de paspop als iemand kijkt: [hand links, hand rechts, kop y, kop kantel, buk]
const POSES = [[[.28, .82, .1], [-.28, .82, .1], 0, 0, 0], [[.22, 1.25, .38], [-.3, .85, 0], .5, .15, .05], [[.2, 1.32, .42], [-.2, 1.32, .42], 0, -.3, .15], [[.34, 1.6, .12], [-.26, .9, .16], -.7, .2, 0], [[.12, 1.42, .2], [-.12, 1.42, .2], .1, .45, .1], [[.3, 1.1, .5], [-.3, 1.15, .5], 0, .1, .25]];

export class WezenLijf {
  constructor(scene, world, soort) {
    this.soort = soort; this.world = world; const M = this.M = MAAT[soort]; this.model = new Model(world, maak(soort), { skin: true, seed: .4 }); this.mat = this.model.mat; const B = this.bones = {}; for (const n of BOT) { B[n] = new THREE.Bone(); B[n].name = n; }
    const root = this.root = new THREE.Group(); root.userData.robot = true; scene.add(root); for (const n of BOT) if (!['romp', 'nek', 'kop'].includes(n)) root.add(B[n]); B.heup.add(B.romp); B.romp.add(B.nek); B.nek.add(B.kop); B.nek.position.y = M.nek; B.kop.position.y = M.kop; root.scale.setScalar(M.schaal);
    this.skel = new THREE.Skeleton(BOT.map(n => B[n]), BOT.map(() => new THREE.Matrix4())); const m = this.mesh = this.model.mesh; m.bind(this.skel, new THREE.Matrix4()); m.frustumCulled = false; root.add(m); this.t = Math.random() * 9; this.zicht = 1; this.W = {}; if (soort === 'schim') { this.mat.transparent = true; this.zicht = .05; }
  }
  // zachte overgang naar 0..1 voor een toestand
  naar(n, doel, dt, snel) { const v = this.W[n] = (this.W[n] || 0) + (doel - (this.W[n] || 0)) * (1 - Math.exp(-dt * snel)); return v; }
  pose(dt, s) {
    const B = this.bones, R = this.root, M = this.M, so = this.soort, t = this.t += dt, m = s.modus, g = s.gang || 0, ph = s.fase || 0, v = s.v || 0, L = pas(v) * klem(g * 1.3, 0, 1) / M.schaal;
    const j = this.naar('jaag', m === 2 || m === 10 || m === 12 ? 1 : 0, dt, 4), suf = this.naar('suf', m === 3 ? 1 : 0, dt, 7), pak = this.naar('pak', m === 8 ? 1 : 0, dt, 16), op = this.naar('op', m === 9 ? 1 : 0, dt, 6), los = this.naar('los', m === 10 ? 1 : 0, dt, 12), eet = this.naar('eet', m === 12 ? 1 : 0, dt, 4);
    const valt = m === 4 || m === 6; this.val = valt ? Math.min(1, (this.val || 0) + dt * 2) : Math.max(0, (this.val || 0) - dt * .9); const val = this.val * this.val * (3 - 2 * this.val); this.schokT = m === 6 ? (this.schokT || 0) + dt : 0; const schok = m === 5 || (m === 6 && this.schokT < 1.2), tr = schok ? 1 : 0, rn = k => (Math.random() - .5) * k * tr;
    R.position.copy(s.pos); R.rotation.set(-val * 1.5, s.yaw, rn(.12), 'YXZ'); R.position.x += rn(.05); R.position.z += rn(.05); R.position.y += val * .12 * M.schaal; const kn = this.knik; let ke = 0; if (kn && (kn.t -= dt) > 0) { ke = Math.sin(kn.t / .35 * Math.PI); R.position.x += kn.x * ke * .12; R.position.z += kn.z * ke * .12; }
    // ---- paspop: beweegt nooit terwijl je kijkt; telkens een andere houding ----
    if (so === 'pop' && !valt && !schok) { const P = POSES[(s.houding | 0) % POSES.length], stap = (s.houding | 0) % 2 ? .16 : -.12; B.heup.position.set(0, M.heup, 0); B.heup.rotation.set(0, 0, 0); B.romp.rotation.set(P[4] + suf * .4 - ke * .3, suf * Math.sin(t * 30) * .05, 0); B.nek.rotation.set(-P[4], P[2] * .4, 0); B.kop.rotation.set(0, P[2] * .6, P[3]); R.updateMatrixWorld(true);
      for (const [Z, sg] of ZIJ) { const F = A6.set(sg * M.breed, .045, sg * stap); tak(B['been' + Z], B['scheen' + Z], A5.set(sg * M.breed, M.heup - .03, 0), F, A7.set(0, 0, 1), M.been); B['voet' + Z].position.copy(F).y -= .045; B['voet' + Z].rotation.set(0, sg * .15, 0); const sch = A5.set(sg * M.sch[0], M.sch[1], M.sch[2]).applyMatrix4(B.romp.matrix).applyMatrix4(B.heup.matrix), h = P[Z === 'L' ? 0 : 1], hand = A6.set(h[0], h[1], h[2]).lerp(A8.set(sg * .14, 1.3, .55), pak); const q = tak(B['arm' + Z], B['onder' + Z], sch, hand, A7.set(sg * .4, -.4, -1), M.arm); B['hand' + Z].position.copy(hand); B['hand' + Z].quaternion.copy(q); } R.updateMatrixWorld(true); return; }
    const sluip = so === 'schim' || so === 'krijs' ? .02 : .045, stamp = so === 'slager' || so === 'baas' ? 1 : 0, hy = M.heup - .025 - j * .07 - op * .1 - Math.abs(Math.cos(ph)) * sluip * g + Math.sin(t * 1.4) * .006 - L * .1;
    B.heup.position.set(Math.sin(ph) * (.02 + stamp * .03) * g, hy, 0); B.heup.rotation.set(0, Math.cos(ph) * .14 * g, Math.sin(ph) * (.03 + stamp * .05) * g);
    const buk = M.buk[0] + (M.buk[1] - M.buk[0]) * j + suf * .5 + pak * .35 + los * (so === 'slager' || so === 'baas' ? .45 : so === 'krijs' ? -.35 : 0) - op * (so === 'slager' || so === 'baas' ? .3 : .22) - eet * .5 - ke * .45; // op = inademen of uithalen
    B.romp.rotation.set(buk + Math.sin(t * 1.4) * .02 + suf * Math.sin(t * 27) * .05 + rn(.3), -Math.cos(ph) * .2 * g + suf * Math.sin(t * 2) * .15, -Math.sin(ph) * .04 * g + rn(.3));
    // hoofd: kijkt naar wat hij volgt, met kleine schokjes
    const kd = this.kd ??= { y: 0, p: 0, tik: 0, dy: 0, dp: 0 }; if ((kd.tik -= dt) < 0) { kd.tik = .3 + Math.random() * 1.1; kd.dy = s.luister ? klem(s.luister.y, -1, 1) : (Math.random() - .5) * 1.3; kd.dp = (Math.random() - .5) * .25; } const kv = so === 'krijs' || so === 'schim' ? 5 : 11; kd.y += (kd.dy - kd.y) * (1 - Math.exp(-dt * kv)); kd.p += (kd.dp - kd.p) * (1 - Math.exp(-dt * kv));
    const metro = so === 'dirigent' ? Math.sin(t * (m === 9 ? 7 : 3.4)) * .28 : 0; B.nek.rotation.set(-buk * .55 - los * (so === 'krijs' ? .35 : 0) - eet * .5 + suf * .5, kd.y * .4, metro * .4 + suf * Math.sin(t * 21) * .15); B.kop.rotation.set(-buk * .3 + kd.p - op * .25 - los * .15 + rn(.5), kd.y * .6, metro + (so === 'krijs' ? Math.sin(t * 1.1) * .16 + los * Math.sin(t * 45) * .05 : Math.sin(t * .8) * .06) + rn(.5));
    R.updateMatrixWorld(true);
    for (const [Z, sg, p] of [['L', 1, ph], ['R', -1, ph + Math.PI]]) {
      const [vz, til] = voetPas(p, L), breed = M.breed + (stamp ? .03 : 0), heup = A5.set(sg * M.breed, 0, 0).applyMatrix4(B.heup.matrix), F = A6.set(sg * breed, .05 + til * (.1 + stamp * .06) * g, vz - .01); tak(B['been' + Z], B['scheen' + Z], heup, F, A7.set(sg * .12, 0, 1), M.been); B['voet' + Z].position.copy(F).y -= .05; B['voet' + Z].rotation.set(til * .55 * g * (vz < 0 ? 1 : -.5), sg * .12, 0);
      const zw = -vz * .75, sch = A5.set(sg * M.sch[0], M.sch[1], M.sch[2]).applyMatrix4(B.romp.matrix).applyMatrix4(B.heup.matrix), len = M.arm * 2, hand = A6, rust = A8.set(sg * (M.sch[0] + .06 + stamp * .06), sch.y - len * .93, sch.z + zw * .8 + .04); hand.copy(rust);
      const mik = (x, y, zz, k) => k > .002 && hand.lerp(A7.set(sg * x, y, zz), klem(k, 0, 1));
      if (so === 'licht') { mik(.26, sch.y - .1 + Math.sin(t * 5 + sg) * .05, sch.z + .55, j); mik(.13, sch.y + .3, sch.z + .3, eet); mik(.4, sch.y + .1, sch.z + .1, op); }
      if (so === 'slager') { if (Z === 'R') { mik(.42, sch.y + .3 + Math.sin(ph) * .04, sch.z + .05, Math.max(j, op)); mik(.1, sch.y - .5, sch.z + .6, pak); } else mik(.34, sch.y - .3, sch.z + .4, j); mik(.55, sch.y - .1, sch.z - .1, los * (Z === 'L' ? 1 : 0)); }
      if (so === 'schim') { mik(.2, sch.y - .2 + Math.sin(t * 2 + sg) * .04, sch.z + .42, .35 + j * .65); }
      if (so === 'krijs') { mik(.2, sch.y - .12, sch.z + .55 + Math.sin(t * 9 + sg * 2) * .05, j); mik(.62, sch.y + .22, sch.z + .02, op); mik(.42, sch.y - .5, sch.z - .28, los); }
      if (so === 'dirigent') { const k = t * (m === 9 ? 5 : 2.2); if (Z === 'R') mik(.22 + Math.sin(k) * .16, sch.y + .02 + Math.abs(Math.cos(k)) * .22 + op * .15, sch.z + .4, .55 + Math.max(j, op) * .45); else mik(.24, sch.y - .3 + op * .5, sch.z + .3, Math.max(j * .8, op)); }
      if (so === 'baas') { mik(.42, sch.y - .15 + Math.sin(ph + sg) * .05, sch.z + .6, j); mik(.66, sch.y + .4, sch.z + .05, op); mik(.4, sch.y - .35, sch.z + .55, los); }
      mik(so === 'slager' && Z === 'R' ? .1 : .13, sch.y - .05, sch.z + len * .85, so === 'slager' && Z === 'R' ? 0 : pak); if (valt) mik(sg > 0 ? .55 : .5, sch.y - .1, sch.z - .05, val); if (schok) hand.add(A7.set(rn(.2), rn(.2), rn(.2)));
      const q = tak(B['arm' + Z], B['onder' + Z], sch, hand, A7.set(sg * .7, -.25, -1), M.arm); B['hand' + Z].position.copy(hand); B['hand' + Z].quaternion.copy(q); if (so === 'dirigent' && Z === 'R') B['hand' + Z].rotateX(Math.sin(t * 4.4) * .25); else B['hand' + Z].rotateX(-.25 * (j + pak) + Math.sin(t * 2.3 + sg) * .08);
    }
    R.updateMatrixWorld(true);
    const glo = so === 'licht' ? .25 + (s.vol || 0) * .3 + Math.sin(t * 9) * .05 + eet * .6 : so === 'baas' ? .55 + Math.sin(t * 13) * Math.sin(t * 5.3) * .2 + op * .5 : .4 + (op + los) * .5; this.model.gloed(valt && m === 4 ? .05 : glo);
    if (so === 'schim') { const doel = m === 3 || m === 4 || m === 5 || m === 6 || m === 8 ? .95 : klem((s.beschenen || 0) * .9 + .035 + g * .02, 0, .95); this.zicht += (doel - this.zicht) * (1 - Math.exp(-dt * (doel > this.zicht ? 9 : 2.5))); this.mat.opacity = this.zicht; this.mesh.castShadow = this.zicht > .4; }
  }
  licht() { const p = this.root.position; return this.model.licht(p.x, p.y + 1.1, p.z); }
  weg() { this.root.removeFromParent(); this.mat.dispose(); }
}

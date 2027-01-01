// Wapens tegen de monsters. Je begint met een honkbalknuppel; de rest verdien je: elk level heeft een opdracht met een vast wapen.
// Q (of rechtsklik) gebruikt het wapen, de cijfers of het muiswiel kiezen er een.
// Alles zie je gebeuren: het wapen zwaait echt, stroom springt over, bloed spat, het monster trilt en valt.
import * as THREE from 'three';
import { Bouw, Model, cil, bol, blok, ring, kegel, cap, draai } from './vorm.js';
import { ROOMS, roomAt } from './plan.js';

// soort: slag (zwaaien), steek (prikken), schiet. slag = moment van de klap (deel van de beweging). schok = s trillen, lig = s liggen na de schok.
export const WAPENS = [
  { id: 'knuppel', naam: 'Honkbalknuppel', soort: 'slag', bereik: 2.0, wacht: .7, duur: .62, slag: .38, schade: 1, stun: .9, duw: 1.5, stof: 'hout' },
  { id: 'koevoet', slijt: 30, naam: 'Koevoet', soort: 'slag', bereik: 2.0, wacht: .85, duur: .72, slag: .42, schade: 1.5, stun: 1.1, duw: 1.2, stof: 'metaal' },
  { id: 'bijl', slijt: 14, naam: 'Bijl', soort: 'slag', bereik: 1.9, wacht: 1.2, duur: 1.0, slag: .5, schade: 2.5, stun: 1.5, duw: 1, stof: 'metaal' },
  { id: 'schokstok', slijt: 10, naam: 'Schokstok', soort: 'steek', bereik: 2.1, wacht: 2.4, duur: .55, slag: .3, schade: 1, stun: 3.6, schok: 3.4, duw: .3, stof: 'metaal' },
  { id: 'stroom', slijt: 8, naam: 'Stroomgeweer', soort: 'schiet', bereik: 10, wacht: 6, duur: 1.1, slag: .06, schade: 1, schok: 1.2, lig: 5 },
  { id: 'harpoen', slijt: 10, naam: 'Harpoen', soort: 'schiet', bereik: 14, wacht: 2.6, duur: 1.1, slag: .06, schade: 3, stun: 1.7, duw: 2.4 },
  { id: 'hagel', slijt: 10, naam: 'Hagelgeweer', soort: 'schiet', bereik: 12, wacht: 1.7, duur: 1.5, slag: .04, schade: 4, stun: 1.6, duw: 3 },
  { id: 'zwaard', slijt: 18, naam: 'Zwaard', soort: 'slag', bereik: 2.35, wacht: .75, duur: .66, slag: .42, schade: 3, stun: 1, duw: .9, stof: 'metaal' },
  { id: 'pook', slijt: 16, naam: 'Gloeiende pook', soort: 'steek', bereik: 2.2, wacht: 1.0, duur: .6, slag: .32, schade: 2, stun: 1.2, duw: .7, brand: 4, stof: 'metaal' },
  { id: 'flits', slijt: 10, naam: 'Flitslamp', soort: 'schiet', bereik: 9, wacht: 9, duur: .9, slag: .1, schade: .6, stun: 3.4, duw: .2 },
  { id: 'boog', slijt: 10, naam: 'Kruisboog', soort: 'schiet', bereik: 16, wacht: 2.4, duur: 1.6, slag: .04, schade: 5, stun: 1.2, duw: 1.6 },
  { id: 'ziel', slijt: 6, naam: 'Zielenlantaarn', soort: 'schiet', bereik: 12, wacht: 5, duur: 1.3, slag: .3, schade: 8, schok: 1, lig: 2.5 },
];
const lager = w => w.naam.toLowerCase();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), klem = (x, a, b) => Math.max(a, Math.min(b, x)), H = Math.PI / 2;
const zacht = t => t * t * (3 - 2 * t), uit = t => 1 - (1 - t) * (1 - t), inn = t => t * t * t;

// ---- de modellen: het handvat zit in de oorsprong, het wapen wijst langs +Y; bij geweren is +Z boven ----
function vorm(id) {
  const b = new Bouw(); let extra = null;
  if (id === 'knuppel') {
    b.zet(draai([[.001, -.135], [.024, -.13], [.026, -.118], [.016, -.104], [.0135, -.08], [.0135, .1], [.016, .2], [.022, .33], [.029, .46], [.033, .58], [.034, .66], [.031, .7], [.018, .716], [.001, .719]], 20), 'esdoorn');
    b.zet(cil(.0151, .0151, .19, 16), 'rubber', 0, 0); for (let i = 0; i < 9; i++) b.zet(ring(.0153, .0017, 16), 'zwart', 0, -.088 + i * .022, 0, H + .18);
    b.zet(cil(.0337, .0337, .006, 20), 'donkerhout', 0, .6); b.zet(cil(.0298, .0298, .004, 20), 'donkerhout', 0, .69);
  }
  if (id === 'koevoet') {
    b.zet(cil(.0105, .0105, .64, 6), 'verf', 0, .12); b.zet(ring(.046, .0105, 14, Math.PI * .95), 'verf', -.046, .44, 0); b.zet(cil(.0105, .009, .06, 6), 'verf', -.094, .425, 0, 0, 0, .25);
    for (const s of [1, -1]) b.zet(blok(.03, .022, .006), 'staal', -.104, .395, s * .0045, 0, 0, 1.2); b.zet(blok(.024, .045, .006), 'staal', .004, -.215, 0, 0, 0, .12);
  }
  if (id === 'bijl') {
    b.zet(draai([[.001, -.27], [.02, -.265], [.021, -.24], [.0165, -.21], [.015, .1], [.016, .34], [.018, .44], [.001, .445]], 16), 'hout');
    const s = new THREE.Shape(); s.moveTo(-.04, .405); s.lineTo(.02, .398); s.quadraticCurveTo(.07, .39, .118, .342); s.quadraticCurveTo(.146, .42, .118, .505); s.quadraticCurveTo(.07, .458, .02, .452); s.lineTo(-.04, .448); s.lineTo(-.04, .405);
    const kop = new THREE.ExtrudeGeometry(s, { depth: .022, bevelEnabled: true, bevelThickness: .004, bevelSize: .003, bevelSegments: 1, curveSegments: 8 }); kop.translate(0, 0, -.011); b.zet(kop, 'ijzer', 0, 0, 0, 0, H, 0);
    const e = new THREE.Shape(); e.moveTo(.104, .356); e.quadraticCurveTo(.111, .35, .118, .342); e.quadraticCurveTo(.146, .42, .118, .505); e.quadraticCurveTo(.111, .499, .104, .493); e.quadraticCurveTo(.128, .425, .104, .356); const rand = new THREE.ExtrudeGeometry(e, { depth: .006, bevelEnabled: false, curveSegments: 8 }); rand.translate(0, 0, -.003); b.zet(rand, 'chroom', 0, 0, 0, 0, H, 0);
  }
  if (id === 'schokstok') {
    b.zet(cil(.018, .019, .2, 16), 'rubber', 0, 0); for (let i = 0; i < 7; i++) b.zet(ring(.0185, .0025, 16), 'zwart', 0, -.08 + i * .026, 0, H); b.zet(cil(.021, .021, .24, 16), 'plastic', 0, .22); b.zet(cil(.0215, .0215, .012, 16), 'blauw', 0, .345);
    b.zet(cil(.023, .02, .03, 16), 'staal', 0, .365); for (const s of [1, -1]) { b.zet(cil(.003, .003, .035, 8), 'chroom', s * .011, .395); b.zet(bol(.004, 8), 'chroom', s * .011, .413); } b.zet(blok(.01, .02, .006), 'rood', 0, .13, .02);
  }
  if (id === 'stroom') {
    b.zet(blok(.034, .12, .046), 'geel', 0, .055, .0); b.zet(blok(.036, .05, .05), 'zwart', 0, .14, 0); for (const s of [1, -1]) b.zet(cil(.005, .005, .012, 10), 'ijzer', 0, .166, s * .012);
    b.zet(blok(.03, .038, .1), 'rubber', 0, -.005, -.06, -.22); b.zet(ring(.017, .003, 12, Math.PI), 'zwart', 0, .04, -.026, 0, H, 0); b.zet(blok(.004, .006, .016), 'zwart', 0, .035, -.03);
    b.zet(cil(.005, .005, .028, 10), 'zwart', 0, .13, -.031); b.zet(bol(.0035, 8), 'oranje', 0, .145, -.031); b.zet(bol(.004, 8), 'blauw', .012, -.002, .024); b.zet(blok(.002, .05, .02), 'zwart', .018, .06, 0);
  }
  if (id === 'harpoen') {
    b.zet(blok(.03, .55, .034), 'donkerhout', 0, .14, 0); b.zet(cil(.012, .012, .5, 12), 'staal', 0, .3, .024); b.zet(cil(.004, .004, .76, 8), 'chroom', 0, .42, .043); b.zet(kegel(.008, .05, 10), 'chroom', 0, .825, .043);
    for (const s of [1, -1]) { b.zet(blok(.003, .025, .003), 'chroom', s * .006, .79, .043, 0, 0, s * .5); b.zet(cap(.0045, .26, 6), 'rood', s * .02, .44, .03, 0, 0, s * .03); } b.zet(ring(.022, .005, 16), 'rood', 0, .57, .03, H);
    b.zet(blok(.028, .036, .095), 'rubber', 0, -.01, -.06, -.25); b.zet(ring(.017, .003, 12, Math.PI), 'zwart', 0, .04, -.024, 0, H, 0);
  }
  if (id === 'hagel') {
    b.zet(cil(.0115, .0115, .52, 14), 'ijzer', 0, .36, .016); b.zet(cil(.0095, .0095, .4, 12), 'ijzer', 0, .3, -.008); b.zet(blok(.034, .17, .052), 'ijzer', 0, .04, .004); b.zet(bol(.003, 8), 'messing', 0, .62, .03);
    b.zet(blok(.03, .3, .05), 'donkerhout', 0, -.2, -.03, .18); b.zet(blok(.032, .02, .07), 'rubber', 0, -.35, -.058, .18); b.zet(ring(.018, .003, 12, Math.PI), 'zwart', 0, .0, -.032, 0, H, 0); b.zet(blok(.004, .007, .018), 'zwart', 0, -.002, -.034);
    const e = new Bouw(); e.zet(cil(.017, .017, .13, 14), 'hout', 0, 0, -.004); for (let i = 0; i < 6; i++) e.zet(ring(.0172, .002, 14), 'donkerhout', 0, -.05 + i * .02, -.004, H); extra = e.geo(); // het pompstuk schuift
  }
  if (id === 'zwaard') { // uit het beeld op zolder: verweerd staal, een kruis als gevest
    const s = new THREE.Shape(); s.moveTo(-.021, 0); s.lineTo(-.018, .62); s.quadraticCurveTo(-.012, .7, 0, .74); s.quadraticCurveTo(.012, .7, .018, .62); s.lineTo(.021, 0); s.lineTo(-.021, 0); const g = new THREE.ExtrudeGeometry(s, { depth: .002, bevelEnabled: true, bevelThickness: .0035, bevelSize: .009, bevelOffset: -.009, bevelSegments: 1, curveSegments: 6 }); g.translate(0, .1, -.001); b.zet(g, 'staal', 0, 0, 0, 0, H, 0); b.zet(blok(.002, .5, .008), 'ijzer', 0, .36, 0);
    b.zet(blok(.02, .02, .2), 'messing', 0, .095, 0); for (const k of [1, -1]) b.zet(bol(.015, 12), 'messing', 0, .095, k * .1); b.zet(cil(.0135, .0145, .15, 14), 'leer', 0, .01, 0); for (let i = 0; i < 9; i++) b.zet(ring(.0147, .0016, 14), 'messing', 0, -.055 + i * .016, 0, H + .15); b.zet(bol(.021, 14), 'messing', 0, -.085, 0); b.zet(bol(.009, 10), 'rood', .016, -.085, 0);
  }
  if (id === 'pook') { b.zet(cil(.0065, .007, .66, 10), 'ijzer', 0, .2); b.zet(cil(.0075, .0066, .13, 10), [0xff5a18, .5, 0, 3], 0, .56); b.zet(kegel(.0078, .06, 10), [0xffa040, .5, 0, 3], 0, .65); b.zet(ring(.03, .006, 12, Math.PI * 1.2), [0xff5a18, .5, 0, 3], .028, .575, 0, 0, 0, -.6); b.zet(cil(.013, .013, .13, 12), 'donkerhout', 0, 0); b.zet(bol(.02, 12), 'messing', 0, -.085); b.zet(ring(.0135, .003, 12), 'messing', 0, .066, 0, H); }
  if (id === 'flits') { // een oude persflitser: schotel met lampje op een steel met batterijen
    b.zet(cil(.018, .018, .24, 16), 'chroom', 0, .02); for (let i = 0; i < 8; i++) b.zet(ring(.0183, .0022, 16), 'zwart', 0, -.07 + i * .018, 0, H); b.zet(blok(.03, .04, .04), 'zwart', 0, .15, 0); b.zet(draai([[.012, 0], [.03, .006], [.06, .024], [.085, .05], [.088, .052], [.083, .053], [.055, .03], [.02, .012], [.001, .01]], 28), 'chroom', 0, .16, .0); b.zet(bol(.017, 14), [0xdfeaff, .2, 0, 2.5], 0, .19, 0); b.zet(cil(.006, .006, .01, 10), 'rood', 0, .06, .02, H);
  }
  if (id === 'boog') { b.zet(blok(.028, .5, .034), 'donkerhout', 0, .1, 0); b.zet(blok(.026, .12, .07), 'donkerhout', 0, -.18, -.02, .2); b.zet(blok(.02, .3, .006), 'ijzer', 0, .19, .019); for (const s of [1, -1]) { const c = new THREE.QuadraticBezierCurve3(V(0, .33, .008), V(s * .12, .345, .008), V(s * .2, .27, .008)); b.zet(new THREE.TubeGeometry(c, 12, .008, 7), 'staal'); b.zet(cil(.0014, .0014, .235, 4), 'wit', s * .1, .19, .024, 0, 0, s * -.92); } b.zet(cil(.0035, .0035, .28, 8), 'hout', 0, .24, .028); b.zet(kegel(.007, .035, 8), 'staal', 0, .395, .028); for (const s of [1, -1]) b.zet(blok(.016, .05, .001), 'rood', 0, .12, .028, 0, s * .8, 0); b.zet(blok(.024, .035, .09), 'rubber', 0, -.02, -.055, -.25); b.zet(ring(.02, .003, 14), 'ijzer', 0, .365, 0, 0, 0, 0); }
  if (id === 'ziel') { // een mijnlamp met iets erin dat leeft
    b.zet(cil(.004, .004, .16, 8), 'ijzer', 0, .02); b.zet(ring(.05, .004, 20, Math.PI), 'ijzer', 0, .1, 0, 0, H, 0); b.zet(cil(.03, .045, .03, 20), 'messing', 0, .15); b.zet(cil(.045, .045, .022, 20), 'messing', 0, .3); b.zet(kegel(.043, .04, 20), 'messing', 0, .33); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.zet(cil(.0028, .0028, .14, 6), 'messing', Math.cos(a) * .042, .23, Math.sin(a) * .042); } b.zet(bol(.026, 18), [0x8fe8ff, .3, 0, 3.2], 0, .225, 0, 0, 0, 0, [1, 1.35, 1]); b.zet(bol(.012, 12), [0xe8ffff, .3, 0, 5], 0, .235, 0); b.zet(cil(.014, .014, .1, 12), 'leer', 0, -.03);
  }
  return { geo: b.geo(), extra };
}

// ---- bewegingen: sleutels [t, plek x y z, richting van het wapen x y z, rol, overgang] in camerarichting (x rechts, y boven, -z vooruit) ----
const K = (t, x, y, z, dx, dy, dz, r = 0, e = zacht) => ({ t, p: V(x, y, z), d: V(dx, dy, dz).normalize(), r, e });
const RUST = { slag: K(0, .29, -.3, -.44, .1, .66, -.74), steek: K(0, .22, -.22, -.4, -.08, .45, -.89), schiet: K(0, .18, -.2, -.36, -.05, .06, -1) };
const BEWEGING = {
  knuppel: [RUST.slag, K(.24, .33, -.05, -.26, .8, .45, .4, .4, uit), K(.34, .18, -.1, -.48, .45, .1, -.89, .2, inn), K(.42, -.02, -.12, -.55, -.35, 0, -.94, 0, t => t), K(.56, -.25, -.18, -.38, -.95, -.1, .25, -.3, uit), { ...RUST.slag, t: 1 }],
  koevoet: [RUST.slag, K(.26, .26, .1, -.3, .35, .8, .48, .2, uit), K(.38, .12, -.02, -.55, .05, .2, -.98, 0, inn), K(.46, 0, -.18, -.55, -.25, -.45, -.86, 0, t => t), K(.6, -.12, -.32, -.42, -.5, -.8, -.3, 0, uit), { ...RUST.slag, t: 1 }],
  bijl: [RUST.slag, K(.36, .17, .17, -.24, .08, .55, .83, -H, uit), K(.47, .1, .02, -.56, 0, .35, -.94, -H, inn), K(.53, .06, -.15, -.6, 0, -.55, -.83, -H, t => t), K(.68, .05, -.34, -.48, 0, -.95, -.3, -H, uit), { ...RUST.slag, t: 1 }],
  schokstok: [RUST.steek, K(.18, .25, -.2, -.26, -.05, .3, -.95, 0, uit), K(.3, .1, -.13, -.78, 0, .05, -1, 0, inn), K(.5, .1, -.13, -.74, 0, .05, -1), { ...RUST.steek, t: 1 }],
  stroom: [RUST.schiet, K(.05, .1, -.13, -.34, 0, .02, -1, 0, uit), K(.12, .1, -.11, -.27, 0, .3, -.95, 0, uit), K(.35, .1, -.13, -.33, 0, .04, -1), { ...RUST.schiet, t: 1 }],
  harpoen: [RUST.schiet, K(.05, .1, -.14, -.36, 0, .02, -1, 0, uit), K(.12, .1, -.12, -.3, 0, .2, -.98, 0, uit), K(.4, .1, -.14, -.35, 0, .03, -1), { ...RUST.schiet, t: 1 }],
  hagel: [RUST.schiet, K(.04, .1, -.13, -.33, 0, .02, -1, 0, uit), K(.12, .1, -.08, -.22, 0, .42, -.9, 0, uit), K(.3, .1, -.13, -.32, 0, .05, -1), K(.62, .12, -.15, -.33, .05, .1, -1), { ...RUST.schiet, t: 1 }],
  zwaard: [RUST.slag, K(.26, .34, .08, -.3, .55, .8, .2, .3, uit), K(.38, .14, .02, -.55, .2, .35, -.93, .1, inn), K(.46, -.08, -.14, -.56, -.6, -.25, -.76, 0, t => t), K(.62, -.3, -.3, -.36, -.93, -.35, .1, -.2, uit), { ...RUST.slag, t: 1 }],
  pook: [RUST.steek, K(.2, .24, -.14, -.2, -.05, .25, -.97, 0, uit), K(.32, .06, -.12, -.72, 0, .05, -1, 0, inn), K(.46, .04, -.14, -.68, -.1, .02, -1, .6), { ...RUST.steek, t: 1 }],
  flits: [K(0, .2, -.24, -.4, -.1, .8, -.6), K(.08, .08, -.12, -.42, 0, .25, -.97, 0, uit), K(.16, .09, -.1, -.36, 0, .4, -.92, 0, uit), K(.5, .1, -.14, -.4, 0, .4, -.92), K(1, .2, -.24, -.4, -.1, .8, -.6)],
  boog: [RUST.schiet, K(.04, .08, -.13, -.34, 0, .02, -1, 0, uit), K(.1, .08, -.11, -.27, 0, .16, -.98, 0, uit), K(.35, .12, -.3, -.3, -.2, -.75, -.6, 0), K(.7, .12, -.28, -.3, -.2, -.7, -.65, 0), { ...RUST.schiet, t: 1 }],
  ziel: [K(0, .2, -.12, -.42, 0, 1, -.12), K(.28, .08, .1, -.46, 0, 1, -.05, 0, uit), K(.36, .06, .06, -.6, 0, .9, -.45, 0, inn), K(.7, .08, .04, -.55, 0, .95, -.3), K(1, .2, -.12, -.42, 0, 1, -.12)],
};
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qr = new THREE.Quaternion();
function houding(id, t, uitP, uitQ) {
  const L = BEWEGING[id]; let i = 0; while (i < L.length - 2 && t > L[i + 1].t) i++; const a = L[i], b = L[i + 1], s = b.e(klem((t - a.t) / Math.max(1e-4, b.t - a.t), 0, 1));
  uitP.lerpVectors(a.p, b.p, s); qa.setFromUnitVectors(Y, a.d).multiply(qr.setFromAxisAngle(Y, a.r)); qb.setFromUnitVectors(Y, b.d).multiply(qr.setFromAxisAngle(Y, b.r)); uitQ.slerpQuaternions(qa, qb, s);
}

export class Wapens {
  constructor(o) {
    Object.assign(this, o, { keus: 0, klaar: 0, t: 0, anim: null, wissel: 0, vrij: new Set([0]), op: new Map(), pk: new Map(), draden: [], vast: [] }); this.opd.wapens = this; this.el = document.getElementById('wapen');
    this.vormen = WAPENS.map(w => vorm(w.id)); this.hand = this.vormen.map((v, i) => { const m = new Model(this.world, v.geo, { lak: 0x9a1c12, seed: i * .13 }); m.mesh.castShadow = false; m.mesh.renderOrder = 9; m.mesh.visible = false; m.mesh.frustumCulled = false; this.scene.add(m.mesh); if (v.extra) { m.pomp = new THREE.Mesh(v.extra, m.mat); m.pomp.position.set(0, .25, 0); m.pomp.renderOrder = 9; m.pomp.frustumCulled = false; m.mesh.add(m.pomp); } return m; });
    this.qLag = new THREE.Quaternion(); this.p = V(); this.q = new THREE.Quaternion();
    addEventListener('keydown', e => { if (!this.player.locked || e.repeat) return; const n = /^Digit([0-9])$/.exec(e.code); if (n) { const w = this.lijst()[(+n[1] + 9) % 10]; if (w !== undefined) this.kies(w); } if (e.code === 'KeyQ') this.slaan(); });
    addEventListener('pointerdown', e => { if (this.player.locked && e.button === 2 && e.pointerType !== 'touch') this.slaan(); });
    addEventListener('wheel', e => { if (!this.player.locked || this.spel.vast || Math.abs(e.deltaY) < 4) return; this.volgende(Math.sign(e.deltaY)); }, { passive: true });
    const o2 = this.opd.lees.bind(this.opd); this.opd.lees = m => { if (m.t === 'wapens') { const r = this.neem(m); this.net.bewaar?.(); return r; } if (m.t === 'ronde') this.neem(m); return o2(m); };
    const w2 = this.opd.welkom.bind(this.opd); this.opd.welkom = (R, m) => { if (R) this.neem(R); return w2(R, m); };
  }
  naam(i) { return WAPENS[i].naam; }
  soort() { return WAPENS[this.keus].soort; }
  // welke wapens er nog liggen en in welke kamer: komt in de lijst op het scherm
  liggen() { const L = [...this.pk.values()].map(k => `${lager(WAPENS[k.w])} (${(ROOMS[k.kamer]?.naam || 'huis').toLowerCase()}, ${k.waar})`); return L.length ? [{ hoofd: true, tekst: 'Wapens te vinden: ' + L.join(', ') }] : []; }
  mag(n) { return this.vrij.has(n) && this.rest(n) > 0; }
  // Slijtage: elk wapen behalve de knuppel gaat maar een aantal klappen of schoten mee. In het volgende level is het weer heel.
  rest(n) { const m = WAPENS[n]?.slijt; return m ? Math.max(0, m - (this.op.get(n) || 0)) : 1e9; }
  slijt(w) { if (!w.slijt) return; const n = WAPENS.indexOf(w); this.op.set(n, (this.op.get(n) || 0) + 1); const r = this.rest(n); if (r === 3) this.net.melding(`${w.naam}: nog 3 keer`, 2.5); if (!r) { this.net.melding(`${w.naam} is ${w.soort === 'schiet' ? 'leeg' : 'kapot'} tot het volgende level`, 4); this.player.audio?.klap?.(null, .8, w.stof || 'hout', 2); setTimeout(() => { if (!this.mag(n) && this.keus === n) { const b = this.lijst().at(-1) ?? 0; this.keus = b; this.wissel = 1; this.anim = null; this.toon(); } }, 700); } this.toon(); }
  lijst() { return [...this.vrij].filter(i => WAPENS[i] && this.rest(i) > 0).sort((a, b) => a - b); } // wat je hebt, in vaste volgorde: cijfer 1 is het eerste
  kies(n) { if (n === this.keus || !this.mag(n)) return; this.keus = n; this.wissel = 1; this.anim = null; this.player.audio?.pak(null); this.toon(); }
  volgende(r = 1) { for (let i = 1; i <= WAPENS.length; i++) { const n = (this.keus + r * i + WAPENS.length * 9) % WAPENS.length; if (this.mag(n)) return this.kies(n); } }
  toon() { if (!this.vrij.has(this.keus)) this.keus = 0; const w = WAPENS[this.keus]; if (this.el) this.el.textContent = !this.vrij.size ? '' : `${w.naam}` + (w.slijt ? `  ·  nog ${this.rest(this.keus)} keer` : '') + '  ·  Q' + (this.vrij.size > 1 ? `  ·  wapen ${this.lijst().indexOf(this.keus) + 1} van ${this.vrij.size}` : ''); }
  // ---- wat de server zegt: welke wapens vrij zijn, en welke er ergens in huis liggen ----
  neem(m) {
    if (m.t === 'ronde') { this.op.clear(); for (const [pid, k] of this.pk) { k.model.weg(); k.el.remove(); this.punten?.weg(k.punt); this.pk.delete(pid); } this.berg?.dicht(); } const oud = this.vrij.size; if (Array.isArray(m.wapens ?? m.w)) this.vrij = new Set(m.wapens ?? m.w); if (m.nieuw !== undefined && WAPENS[m.nieuw]) { const w = WAPENS[m.nieuw]; this.net.melding(`${m.wieId === this.net.id ? 'Je hebt nu' : m.wie + ' heeft nu'} een ${lager(w)}. ${this.opd.verhaal ? '' : `Iedereen kan het kiezen met ${this.lijst().indexOf(m.nieuw) + 1} of het muiswiel.`}`, 4); this.player.audio?.kassa?.(null); if (m.wieId === this.net.id) this.kies(m.nieuw); }
    const L = m.pk ?? m.pickups; if (Array.isArray(L)) { const ids = new Set(L.map(x => x.pid)); for (const [pid, k] of this.pk) if (!ids.has(pid)) { k.model.weg(); k.el.remove(); this.punten?.weg(k.punt); this.pk.delete(pid); } for (const x of L) if (!this.pk.has(x.pid)) this.legNeer(x, m.t === 'wapens' && m.erbij === x.pid); }
    if (this.vrij.size !== oud || !this.mag(this.keus)) this.toon(); else this.toon(); if (Array.isArray(L) && this.opd.fase !== 'wacht') setTimeout(() => this.opd.toon(), 0);
  }
  // een wapen ligt nooit zomaar op de grond: bij een beloning springt er een luikje open (x.p), anders zit het in een lade, kast, kluis of luik in kamer x.k
  legNeer(x, melden) {
    const geo = this.vormen[x.w].geo; if (!geo.boundingBox) geo.computeBoundingBox(); const L = x.p ? this.berg.luikje(V(...x.p), geo.boundingBox) : this.berg.kies(x.k, x.z, geo.boundingBox); if (!L) return; const p = L.midden.clone(), w = WAPENS[x.w], m = new Model(this.world, geo, { lak: 0x9a1c12, seed: x.pid * .7 }), r = L.kamer;
    m.plaats(p.x, p.y, p.z, 0, r); m.mesh.matrixAutoUpdate = false; m.mesh.matrix.copy(L.M); m.mesh.updateMatrixWorld(true); if (this.vormen[x.w].extra) { const e = new THREE.Mesh(this.vormen[x.w].extra, m.mat); e.position.set(0, .25, 0); m.mesh.add(e); }
    const e2 = document.createElement('div'); e2.className = 'prijs wapenkaart'; e2.style.opacity = 0; e2.textContent = w.naam; document.getElementById('prijzen')?.append(e2); const k = { ...x, p, kamer: r, el: e2, model: m, glans: Math.random() * 2, waar: L.waar, plek: L, p0: p.clone() }; k.punt = this.punten?.voeg({ p, r: .35, pak: true, streng: !L.berg, aan: () => !L.berg || L.berg.t > .45, tekst: () => ['E', w.naam + ' oppakken'], druk: () => this.net.stuur({ t: 'pak', pid: x.pid }) }); this.pk.set(x.pid, k);
    if (melden) this.net.melding(x.p ? `Er springt een geheim luikje open: een ${lager(w)}!` : `Er ligt ergens een ${lager(w)}…`, 4);
  }
  // ---- elk beeld ----
  update(dt) {
    this.t += dt; this.klaar -= dt; this.wissel = Math.max(0, this.wissel - dt * 3.5); const c = this.camera, P = this.player, w = WAPENS[this.keus], m = this.hand[this.keus];
    for (const [i, h] of this.hand.entries()) h.mesh.visible = i === this.keus && this.vrij.has(i) && !document.body.classList.contains('toen') && !P.neer && !P.toeschouwer && !this.spel.vast && !P.zit;
    this.berg?.update(dt); for (const k of this.pk.values()) { const D = k.plek.lade; if (D && D.t !== k.laT) { k.laT = D.t; k.model.mesh.matrix.multiplyMatrices(D.M, k.plek.M); k.model.mesh.updateMatrixWorld(true); k.p.copy(k.p0).applyMatrix4(D.M); } } // in een lade schuift het wapen mee
    for (const k of this.pk.values()) if (k.zicht && (k.glans -= dt) < 0) { k.glans = .35 + Math.random() * .4; if (k.p.distanceTo(c.position) < 12) this.fx.vonken(V(k.p.x + (Math.random() - .5) * .4, k.p.y + .08, k.p.z + (Math.random() - .5) * .4), 2, { kleur: [1.8, 1.3, .55], snel: .22, leven: 1.6, grootte: .008, zwaar: -.05 }); }
    this.kaartjes();
    this.updateDraden(dt);
    if (!m.mesh.visible) return;
    // de hand loopt een fractie achter je blik aan, zoals bij een echt gewicht in je hand
    if (this.qLag.lengthSq() < .5) this.qLag.copy(c.quaternion); this.qLag.slerp(c.quaternion, 1 - Math.exp(-dt * 22));
    const a = this.anim; if (a) { a.t += dt / w.duur; if (!a.geraakt && a.t >= w.slag) { a.geraakt = true; this.raak(w); } if (a.t >= 1) this.anim = null; }
    houding(w.id, this.anim ? Math.min(1, this.anim.t) : 0, this.p, this.q);
    const g = P.gait || 0, ren = klem((P.speed - 1.8) / 1, 0, 1), bob = Math.sin(P.phase || 0); this.p.x += bob * .012 * g + ren * .04; this.p.y += Math.abs(Math.cos(P.phase || 0)) * .014 * g - ren * .06 - this.wissel * .35 - P.crouch * .01; if (!this.anim) this.p.y += Math.sin(this.t * 1.3) * .003;
    if (ren && !this.anim) this.q.premultiply(qr.setFromAxisAngle(V(1, 0, 0), -ren * .5));
    m.mesh.position.copy(this.p).applyQuaternion(this.qLag).add(c.position); m.mesh.quaternion.copy(this.qLag).multiply(this.q); m.mesh.updateMatrixWorld(); m.licht(c.position.x, c.position.y - .2, c.position.z); m.mat.color.setScalar(this.spel.zak ? .07 : .5); /* zo dicht bij de zaklamp zou het wapen anders uitbleken */
    // details: de schokstok knettert als hij geladen is, het pompstuk schuift
    if (w.id === 'pook') { m.gloed(.5 + Math.sin(this.t * 7) * .12); if (Math.random() < dt * 5) this.fx.vonken(this.wereld(V(0, .6, 0)), 1, { kleur: [2, .8, .2], snel: .25, leven: .7, grootte: .005, zwaar: -.12 }); } if (w.id === 'flits') m.gloed(this.klaar > 0 ? .02 : .25); if (w.id === 'ziel') { m.gloed(this.klaar > 0 ? .15 : .8 + Math.sin(this.t * 3) * .25); if (this.klaar <= 0 && Math.random() < dt * 4) this.fx.vonken(this.wereld(V(0, .23, 0)), 1, { kleur: [.6, 1.4, 1.8], snel: .15, leven: 1.1, grootte: .006, zwaar: -.1 }); }
    if (w.id === 'schokstok' || w.id === 'stroom') { m.gloed(this.klaar > 0 ? .02 : .35 + Math.sin(this.t * 23) * .12); if (w.id === 'schokstok' && this.klaar <= 0 && Math.random() < dt * 2.5) { const a1 = this.wereld(V(.011, .413, 0)), a2 = this.wereld(V(-.011, .413, 0)); this.fx.boog(a1, a2, { leven: .07, dik: .003, kar: .5, sterk: .8 }); this.player.audio?.knetter?.(a1.toArray(), .15); } }
    if (m.pomp) { const at = this.anim ? this.anim.t : 1, s = at > .32 && at < .66 ? Math.sin((at - .32) / .34 * Math.PI) : 0; m.pomp.position.y = .25 - s * .075; if (this.anim && !this.anim.huls && at > .48) { this.anim.huls = true; this.huls(); } }
  }
  // naam boven een wapen dat in zicht ligt, zoals de prijs boven buit
  kaartjes() { const c = this.camera, v = V(), f = c.getWorldDirection(V()); this.kt = (this.kt || 0) + 1; for (const k of this.pk.values()) { v.copy(k.p).setY(k.p.y + .3).sub(c.position); const l = v.length(); if (this.kt % 10 === 0 || k.zicht === undefined) k.zicht = l < 5 && (k.plek.berg ? k.plek.berg.t > .45 && !this.spel.muur(c.position, k.p, Math.max(.3, l)) : this.spel.zietPunt(k.p)); const aan = k.zicht && l < 3 && l > 1.2 && v.dot(f) > .2 * l; k.el.style.opacity = aan ? Math.min(1, (3 - l) * 3) : 0; if (!aan) continue; v.copy(k.p).setY(k.p.y + .3).project(c); k.el.style.transform = `translate(${(v.x * .5 + .5) * innerWidth}px,${(-v.y * .5 + .5) * innerHeight}px) translate(-50%,-100%)`; } }
  wereld(lokaal) { return lokaal.applyMatrix4(this.hand[this.keus].mesh.matrixWorld); }
  // ---- aanvallen ----
  slaan() {
    if (!this.mag(this.keus) || this.player.neer || this.spel.vast || this.player.zit || this.klaar > 0 || this.anim || this.wissel > .3) return; const w = WAPENS[this.keus]; this.klaar = w.wacht; this.anim = { t: 0, geraakt: false }; if (w.soort === 'schiet') this.slijt(w);
    const g = this.player.audio, p = this.camera.position.toArray(); if (w.soort !== 'schiet') { setTimeout(() => g?.zwaai?.(p, w.id === 'bijl' ? 1.3 : w.id === 'schokstok' ? .6 : 1), w.duur * w.slag * 600); }
  }
  doelen() { return this.mon.doelen ? this.mon.doelen() : this.mon.st.map((s, i) => ({ i, p: V(s.pos.x, s.pos.y + 1.2, s.pos.z), r: .45 })).filter((d, i) => this.mon.st[i].modus !== 4); }
  // welk monster zit langs je blik (binnen bereik, geen muur ertussen)
  zoek(bereik, breed) {
    const c = this.camera.position, f = this.camera.getWorldDirection(V()); let best = null, bd = bereik; const muur = this.spel.straal(c, f, bereik, this.spel.vast?.lijf), mt = muur ? muur.t : bereik;
    for (const d of this.doelen()) { const v = V().subVectors(d.p, c), voor = v.dot(f); if (voor < 0 || voor > bd + d.r) continue; const zij = v.clone().addScaledVector(f, -voor).length(); if (zij > d.r + breed) continue; if (voor - d.r > mt + .05 && voor > 1) continue; if (voor > 1 && this.spel.muur(c, d.p, v.length())) continue; best = { ...d, voor, punt: c.clone().addScaledVector(f, Math.max(.2, voor - d.r * .6)) }; bd = voor; }
    return { doel: best, f, muur, c };
  }
  raak(w) {
    const g = this.player.audio, { doel, f, muur, c } = this.zoek(w.bereik, w.soort === 'slag' ? .35 : w.soort === 'steek' ? .2 : .05);
    if (w.soort === 'slag' || w.soort === 'steek') {
      if (doel) { this.treffer(doel, w, f); if (w.id === 'pook') { this.fx.vonken(doel.punt, 26, { kleur: [2.2, .9, .25], snel: 2.6, leven: .8 }); this.fx.pluim(doel.punt, 5, { kleur: [.25, .22, .2, .4], snel: .5, grootte: .1 }); this.fx.flits(doel.punt, [1.6, .7, .25], 1.4, .3); g?.sis?.(doel.punt.toArray()); this.net.geluid('sis', doel.punt.toArray()); } if (w.id === 'schokstok') { const tip = this.wereld(V(0, .413, 0)); for (let i = 0; i < 4; i++) this.fx.boog(tip, doel.punt.clone().add(V((Math.random() - .5) * .3, (Math.random() - .5) * .4, (Math.random() - .5) * .3)), { leven: .5, dik: .01, kar: .3 }); this.fx.flits(tip, [.5, .7, 1.4], 1.6, .5); this.fx.stroomVonken(doel.punt, 16); g?.zap(tip.toArray()); } return; }
      if (muur) { const p = c.clone().addScaledVector(f, muur.t), n = V(muur.n.x, muur.n.y, muur.n.z); if (w.stof === 'metaal') { this.fx.vonken(p, 10, { richt: n, snel: 2.2 }); this.fx.flits(p, [1, .7, .35], .25, .08); } this.fx.splinters(p, f, w.stof); g?.klap(p.toArray(), .8, w.stof, 3); this.net.geluid('klap', p.toArray(), .8, w.stof, 3); this.fx.schud(.25);
        if (w.id === 'schokstok') { const tip = this.wereld(V(0, .413, 0)); this.fx.boog(tip, p, { leven: .25, dik: .008 }); this.fx.stroomVonken(p, 10); g?.zap(p.toArray()); }
        const d = muur.act?.d; if (muur.act?.type === 'los' && d?.p && !this.spel.groot(muur.act) && this.spel.mag(d)) { this.spel.los(d); this.net.eis?.(d, 0); const ms = muur.act.massa || 1, s = Math.min(9, 4 / Math.sqrt(ms)) * ms; d.lijf.applyImpulseAtPoint({ x: f.x * s, y: s * .25, z: f.z * s }, { x: p.x, y: p.y, z: p.z }, true); } }
      return;
    }
    // schieten
    const loop = this.wereld(V(0, w.id === 'hagel' ? .63 : w.id === 'harpoen' ? .84 : .17, w.id === 'hagel' ? .016 : 0)), eind = doel ? doel.punt : muur ? c.clone().addScaledVector(f, muur.t) : c.clone().addScaledVector(f, w.bereik);
    if (w.id === 'flits') return this.flitser(f, c); if (w.id === 'boog') return this.kruisboog(eind, doel, f, muur); if (w.id === 'ziel') return this.zielstraal(eind, doel, f);
    if (w.id === 'stroom') return this.taser(loop, eind, doel, f, muur);
    if (w.id === 'harpoen') return this.harpoen(loop, eind, doel, f, muur);
    if (w.id === 'hagel') return this.hagel(loop, f, c);
  }
  // een monster geraakt: effect hier, de klap zelf rekent de leider uit
  treffer(doel, w, f, k = 1) {
    const g = this.player.audio, s = this.mon.st[doel.i]; if (!s) return; const wi = WAPENS.indexOf(w); this.net.stuur({ t: 'mslag', i: doel.i, w: wi, x: +f.x.toFixed(2), z: +f.z.toFixed(2), k: +k.toFixed(2) });
    if (w.soort !== 'schiet') this.slijt(w); if (this.mon.leider) this.mon.slag(doel.i, wi, f.x, f.z, this.net.id, k); this.mon.knik?.(doel.i, f, w.schade * k);
    if (!['stroom', 'schokstok', 'flits', 'ziel'].includes(w.id)) this.fx.bloed(doel.punt, f, Math.round(8 + w.schade * 6 * k)); g?.raakVlees?.(doel.punt.toArray(), Math.min(1.4, w.schade * k / 2)); this.fx.schud(.18 + w.schade * .08 * k);
  }
  taser(loop, eind, doel, f, muur) {
    const g = this.player.audio; g?.taser?.(loop.toArray()); this.net.geluid('taser', loop.toArray()); this.fx.flits(loop, [.6, .8, 1.4], 1, .12); this.fx.schud(.15);
    for (const s of [-1, 1]) { const naar = eind.clone().add(V(f.z * s * .07, s * .1, -f.x * s * .07)), pijl = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .03, 6).rotateX(H), new THREE.MeshBasicMaterial({ color: 0xd8c040 })), draad = this.fx.draad(0x2a2a2a), D = { draad, pijl, van: () => this.wereld(V(0, .166, s * .012)), tot: this.t + 2.2 }; this.draden.push(D);
      this.fx.kogel(pijl, loop, naar, 42, () => { D.vast = true; D.tot = this.t + (doel ? 1.5 : .8); if (doel) { if (s > 0) { this.treffer(doel, WAPENS[4], f); g?.stroom?.(naar.toArray(), 1.3); this.net.geluid('stroom', naar.toArray(), 1.3); } D.stroom = this.t + 1.3; } else { this.fx.stroomVonken(naar, 6); D.stroom = this.t + .25; } }); }
  }
  harpoen(loop, eind, doel, f, muur) {
    const g = this.player.audio; g?.harpoen(loop.toArray()); this.net.geluid('harpoen', loop.toArray()); this.fx.schud(.2); const pijl = new THREE.Group(), M = new THREE.MeshBasicMaterial({ color: 0x9a9a98 }); pijl.add(new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .7, 6).rotateX(H).translate(0, 0, -.3), M), new THREE.Mesh(new THREE.ConeGeometry(.009, .05, 8).rotateX(-H).translate(0, 0, .05), M));
    const draad = this.fx.draad(0x6a5a40), D = { draad, pijl, van: () => this.wereld(V(0, .3, .024)), tot: this.t + 4 }; this.draden.push(D);
    this.fx.kogel(pijl, loop, eind, 24, () => { D.vast = true; if (doel) { this.treffer(doel, WAPENS[5], f); const L = this.mon.lijven?.[doel.i]; if (L) { L.root.attach(pijl); D.tot = this.t + 3; D.weg = () => pijl.removeFromParent(); } } else { this.fx.splinters(eind, f, 'hout'); g?.klap(eind.toArray(), 1, 'hout', 4); D.tot = this.t + 5; } });
  }
  hagel(loop, f, c) {
    const g = this.player.audio, w = WAPENS[6]; g?.schot?.(loop.toArray()); this.net.geluid('schot', loop.toArray()); this.fx.flits(loop, [1.6, .9, .4], 3.5, .09); this.fx.schud(.7); this.fx.vonken(loop, 14, { kleur: [2, 1.2, .5], snel: 4, richt: f, leven: .12, grootte: .02, zwaar: 0 }); this.fx.pluim(loop, 6, { kleur: [.5, .48, .45, .3], richt: f, snel: .6, grootte: .07, leven: 1.8, groei: .5 });
    const raak = new Map(), r = V(), u = V(); r.crossVectors(f, Y).normalize(); u.crossVectors(r, f);
    for (let i = 0; i < 9; i++) { const d = f.clone().addScaledVector(r, (Math.random() - .5) * .12).addScaledVector(u, (Math.random() - .5) * .12).normalize(), h = this.spel.straal(c, d, w.bereik, null), lt = h ? h.t : w.bereik; let geraakt = null;
      for (const m of this.doelen()) { const v = V().subVectors(m.p, c), voor = v.dot(d); if (voor < 0 || voor > lt + m.r) continue; if (v.addScaledVector(d, -voor).length() < m.r) { geraakt = m; break; } }
      const eind = c.clone().addScaledVector(d, geraakt ? geraakt.p.distanceTo(c) - geraakt.r * .5 : lt); this.fx.vonk.zet(loop.clone(), d.clone().multiplyScalar(70), [1.8, 1.3, .6, 1], .012, Math.min(.2, eind.distanceTo(loop) / 70), 0);
      if (geraakt) raak.set(geraakt.i, { m: geraakt, n: (raak.get(geraakt.i)?.n || 0) + 1, p: eind }); else if (h) { const n = V(h.n.x, h.n.y, h.n.z); this.fx.splinters(eind, d, 'hout'); if (Math.random() < .5) this.fx.vonken(eind, 3, { richt: n, snel: 1.5, leven: .3 }); } }
    for (const { m, n, p } of raak.values()) { const afst = p.distanceTo(c), k = klem(n / 9 * (1.4 - afst / w.bereik), .15, 1); this.treffer({ ...m, punt: p }, w, f, k); }
  }
  // één felle flits: alles wat jouw kant op kijkt is even blind
  flitser(f, c) { const g = this.player.audio, p = this.wereld(V(0, .19, 0)), w = WAPENS[9]; g?.flitsKlik?.(p.toArray()); this.net.geluid('flitsKlik', p.toArray()); for (const [d, s] of [[.4, 9], [2, 5], [4.5, 3]]) this.fx.flits(c.clone().addScaledVector(f, d), [1.5, 1.6, 1.8], s, .28); this.fx.schud(.2); for (const d of this.doelen()) { const v = V().subVectors(d.p, c), l = v.length(); if (l > w.bereik || v.dot(f) / l < .72 || (l > 1 && this.spel.muur(c, d.p, l))) continue; this.treffer({ ...d, punt: d.p }, w, f, 1); } }
  // bijna geluidloos: daar komt niets op af
  kruisboog(eind, doel, f) { const g = this.player.audio, loop = this.wereld(V(0, .4, .028)); g?.harpoen?.(loop.toArray()); this.fx.schud(.12); const pijl = new THREE.Group(), M = new THREE.MeshBasicMaterial({ color: 0x5a4028 }); pijl.add(new THREE.Mesh(new THREE.CylinderGeometry(.0035, .0035, .28, 6).rotateX(H).translate(0, 0, -.12), M), new THREE.Mesh(new THREE.ConeGeometry(.007, .035, 8).rotateX(H).translate(0, 0, .03), new THREE.MeshBasicMaterial({ color: 0x77777a })));
    this.fx.kogel(pijl, loop, eind, 38, () => { const L = doel && this.mon.lijven?.[doel.i]; if (doel) this.treffer(doel, WAPENS[10], f); if (L) L.root.attach(pijl); else { this.fx.splinters(eind, f, 'hout'); g?.klap(eind.toArray(), .5, 'hout', 1); } setTimeout(() => pijl.removeFromParent(), 6000); }); }
  zielstraal(eind, doel, f) { const g = this.player.audio, van = this.wereld(V(0, .23, 0)); g?.geestKrijs?.(van.toArray()); this.net.geluid('geestKrijs', van.toArray()); for (let i = 0; i < 5; i++) this.fx.boog(van, eind.clone().add(V((Math.random() - .5) * .3, (Math.random() - .5) * .4, (Math.random() - .5) * .3)), { leven: .45 + i * .06, dik: .012, kar: .16, kleur: [.35, 1.2, 1.5], sterk: 1.4 }); this.fx.flits(van, [.5, 1.3, 1.6], 2.4, .5); this.fx.flits(eind, [.5, 1.3, 1.6], 2.6, .6); this.fx.vonken(eind, 24, { kleur: [.6, 1.6, 2], snel: 1.4, leven: 1.3, grootte: .01, zwaar: -.1 }); this.fx.schud(.45); if (doel) this.treffer(doel, WAPENS[11], f); }
  huls() { const m = this.hand[6].mesh, p = this.wereld(V(.02, .06, .02)), h = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .05, 8), new THREE.MeshBasicMaterial({ color: 0x7a1a12 })), r = V(1, 0, 0).applyQuaternion(m.quaternion); h.position.copy(p); this.scene.add(h); const v = r.multiplyScalar(1.6).add(V(0, 1.4, 0)), vl = this.player.pos.y; let t = 0, stuit = 0; const stap = () => { t += .016; v.y -= 9.8 * .016; h.position.addScaledVector(v, .016); h.rotation.x += .4; h.rotation.z += .25; if (h.position.y < vl + .01 && v.y < 0) { h.position.y = vl + .01; v.multiplyScalar(.3); v.y = -v.y; if (stuit++ < 2) this.player.audio?.klap(h.position.toArray(), .2, 'metaal', .05); } if (t < 6) requestAnimationFrame(stap); else h.removeFromParent(); }; requestAnimationFrame(stap); this.player.audio?.pomp?.(p.toArray()); }
  // draden van het stroomgeweer en de harpoen; stroom loopt langs de draad zolang de pijltjes vastzitten
  updateDraden(dt) {
    for (const D of [...this.draden]) { const a = D.van(), b = D.pijl.getWorldPosition(V()); D.draad.zet(a, b, D.vast ? .04 + a.distanceTo(b) * .02 : .01);
      if (D.stroom > this.t && Math.random() < .7) { this.fx.boog(a, b, { leven: .05, dik: .006, kar: .06, sterk: 1.2 }); if (Math.random() < .3) this.fx.stroomVonken(b, 3); this.fx.flits(b, [.4, .6, 1.2], .8, .06); }
      if (this.t > D.tot) { D.draad.lijn.removeFromParent(); this.fx.draden.splice(this.fx.draden.indexOf(D.draad), 1); D.weg ? D.weg() : D.pijl.removeFromParent(); this.draden.splice(this.draden.indexOf(D), 1); } }
  }
}

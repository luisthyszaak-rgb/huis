// Kleine 3D-modellen uit losse vormen (wapens, kluis, generator, kaarsen...), belicht zoals de rest van het huis.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { maakMat } from './robot.js';
import { kamerU, roomU, neemOver } from './shading.js';
import { roomAt } from './plan.js';

// stof: [kleur, ruwheid, metaal, gloed, lak]; lak = 1 laat verf afbladderen (kleur komt dan uit lakKleur)
export const STOF = {
  staal: [0x8d8a84, .32, 1, 0], ijzer: [0x3e3b38, .55, 1, 0], roest: [0x6a3a22, .85, .3, 0], chroom: [0xc8c8c8, .12, 1, 0], koper: [0xb07a40, .3, 1, 0], messing: [0xb89a50, .3, 1, 0],
  hout: [0x8a5e36, .62, 0, 0], donkerhout: [0x4a3020, .6, 0, 0], esdoorn: [0xc8a070, .45, 0, 0], leer: [0x3a2416, .55, 0, 0], rubber: [0x161515, .85, 0, 0], zwart: [0x131212, .6, 0, 0],
  plastic: [0x2a2a2c, .4, 0, 0], geel: [0xd8b020, .4, 0, 0], rood: [0x8a1a14, .45, 0, 0], verf: [0x8a1a14, .5, 0, 0, 1], wit: [0xd8d2c4, .7, 0, 0], was: [0xe8dcc0, .5, 0, 0], beige: [0xb8a888, .9, 0, 0],
  stof: [0x6a6258, .95, 0, 0], papier: [0xd6ccb4, .9, 0, 0], glas: [0x9ab0b8, .05, 0, 0], blauw: [0x6fb6ff, .2, 0, 2.5], oranje: [0xff9a40, .3, 0, 2], vlees: [0x8a5048, .6, 0, 0], porselein: [0xe0d8cc, .2, 0, 0],
  goud: [0xd4a840, .2, 1, 0], groen: [0x2c3a28, .6, 0, 0], web: [0xcfc8bc, .9, 0, 0], kous: [0x2a2422, .9, 0, 0],
};
const V = (x, y, z) => new THREE.Vector3(x, y, z), kleur = new THREE.Color();

// Verzamelt onderdelen; geo() maakt er één geometrie van met de kenmerken die het huis-materiaal nodig heeft.
export class Bouw {
  constructor(botten) { this.D = []; this.NR = botten ? Object.fromEntries(botten.map((b, i) => [b, i])) : null; }
  zet(g, stof, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, bot) {
    if (!g.index) g = mergeVertices(g); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
    g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? V(...s) : V(s, s, s)));
    const n = g.attributes.position.count, [k, r, m, gl, lak = 0] = Array.isArray(stof) ? stof : STOF[stof]; kleur.set(k);
    const K = new Float32Array(n * 4), S = new Float32Array(n * 3), A = new Float32Array(n).fill(1); for (let i = 0; i < n; i++) { K.set([kleur.r, kleur.g, kleur.b, lak], i * 4); S.set([r, m, gl], i * 3); }
    g.setAttribute('kl', new THREE.BufferAttribute(K, 4)); g.setAttribute('stof', new THREE.BufferAttribute(S, 3)); g.setAttribute('ao', new THREE.BufferAttribute(A, 1)); g.setAttribute('rest', g.attributes.position.clone());
    if (this.NR) { const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = this.NR[bot] ?? 0; sw[i * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    if (!(g.index.array instanceof Uint32Array)) g.setIndex(new THREE.BufferAttribute(Uint32Array.from(g.index.array), 1)); this.D.push(g); return this;
  }
  geo() { const g = mergeGeometries(this.D); g.computeBoundingSphere(); return g; }
}
// handige vormen
export const cil = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n), bol = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.ceil(n * .7)), blok = (x, y, z) => new THREE.BoxGeometry(x, y, z), ring = (r, d, n = 24, b = Math.PI * 2) => new THREE.TorusGeometry(r, d, 8, n, b), kegel = (r, h, n = 12) => new THREE.ConeGeometry(r, h, n), cap = (r, l, n = 10) => new THREE.CapsuleGeometry(r, l, 4, n);
export const draai = (p, n = 24) => new THREE.LatheGeometry(new THREE.SplineCurve(p.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(p.length * 5), n);

// Een model in het huis: krijgt het licht van de kamer waar het staat (lampen, maan, zaklamp).
export class Model {
  constructor(world, geo, { lak = 0x8a1a14, seed = Math.random(), skin = false } = {}) {
    this.world = world; this.U = Object.assign(kamerU(), { cube: { value: Array.from({ length: 6 }, () => V(.3, .3, .3)) } });
    this.mat = maakMat(this.U, { lakKleur: { value: new THREE.Color(lak) }, praat: this.uPraat = { value: .35 }, seed: { value: seed } }); this.mat.envMap = world.env.HAL.e;
    this.mesh = skin ? new THREE.SkinnedMesh(geo, this.mat) : new THREE.Mesh(geo, this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.cube = new Float32Array(18); this.kamer = '';
  }
  gloed(n) { this.uPraat.value = n; } // laat gloeiende delen (gloed > .3) sterker of zwakker oplichten
  licht(x, y, z, r = roomAt(x, y, z)) {
    this.world.lichtOp(x, y, z, this.cube, r); for (let i = 0; i < 6; i++) this.U.cube.value[i].set(this.cube[i * 3], this.cube[i * 3 + 1], this.cube[i * 3 + 2]); neemOver(this.U, roomU[r]);
    if (r !== this.kamer) { this.kamer = r; this.mat.envMap = this.world.env[r].e; this.mat.needsUpdate = false; } return r;
  }
  // in het huis zetten: hangt aan de kamergroep, dus wordt alleen getekend als je die kamer kunt zien
  plaats(x, y, z, ry = 0, kamer) { const r = kamer || roomAt(x, y + .3, z); this.mesh.position.set(x, y, z); this.mesh.rotation.set(0, ry, 0); this.world.groups[r].add(this.mesh); this.mesh.updateMatrixWorld(); this.licht(x, y + .3, z, r); return this; }
  weg() { this.mesh.removeFromParent(); }
}

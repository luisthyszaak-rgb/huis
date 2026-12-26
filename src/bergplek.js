// Waar wapens verstopt liggen: in een diepe lade, een keukenkast, een wapenkluis tegen de muur of onder een geheim luikje in de vloer.
// De plekken zijn bij iedere speler gelijk: ze worden één keer uitgerekend, zonder willekeur en voordat er iets beweegt.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Bouw, Model, cil, blok, ring } from './vorm.js';
import { ROOMS, PORTALS, floorAt } from './plan.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), H = Math.PI / 2, Y = V(0, 1, 0), VASTDEUR = (0xffff << 16) | 9;
const KL = { b: .54, h: 1.14, d: .34 }, LU = { b: 1.14, d: .42, h: .07 };
const KLUIZEN = ['HAL', 'K1', 'BAD'], LUIKEN = ['LOG', 'SAL', 'EET', 'BIB', 'KIN', 'ZOL', 'K2'];
const strook = (b, d, h, n, stof) => { const o = new Bouw(); for (let i = 0; i < n; i++) o.zet(blok(b, h, d / n - .006), stof, 0, h / 2, -d / 2 + d / n * (i + .5)); return o; };

// kluis of luik met een deur die opendraait
class Berg {
  constructor(B, soort, x, y, z, ry, kamer) {
    Object.assign(this, { B, soort, x, y, z, ry, kamer, t: 0, open: false, waar: soort === 'kluis' ? 'in een wapenkluis' : 'onder een luik' }); const b = new Bouw(), d = new Bouw();
    if (soort === 'kluis') {
      const { b: w, h, d: k } = KL, s = .022; for (const q of [-1, 1]) b.zet(blok(s, h, k), 'groen', q * (w - s) / 2, h / 2, 0); b.zet(blok(w, h, s), 'groen', 0, h / 2, -(k - s) / 2); b.zet(blok(w, s, k), 'groen', 0, h - s / 2, 0); b.zet(blok(w, .05, k), 'ijzer', 0, .025, 0); b.zet(blok(w - .05, h - .07, .006), 'zwart', 0, h / 2, -(k / 2 - .03)); b.zet(blok(w - .06, .03, .03), 'donkerhout', 0, h * .72, -(k / 2 - .05)); for (const q of [.2, h - .2]) b.zet(cil(.013, .013, .12, 10), 'ijzer', -w / 2 + .004, q, k / 2);
      const dw = w - .012, dh = h - .07; d.zet(blok(dw, dh, .03), 'groen', dw / 2, 0, .015); d.zet(blok(dw - .08, dh - .1, .006), 'ijzer', dw / 2, 0, .032); d.zet(cil(.045, .045, .022, 24), 'chroom', dw * .72, .12, .045, H); d.zet(ring(.07, .008, 24), 'messing', dw * .72, -.08, .06); for (const a of [0, 1, 2]) d.zet(cil(.006, .006, .14, 8), 'messing', dw * .72, -.08, .06, 0, 0, a * Math.PI / 3); d.zet(cil(.012, .012, .04, 10), 'messing', dw * .72, -.08, .045, H);
      this.as = 'y'; this.hoek = -1.9; this.sch = [-w / 2 + .006, .055 + dh / 2, k / 2]; this.punt_ = [.02, .6, k / 2 + .03];
    } else {
      const { b: w, d: k, h } = LU, s = .035; for (const q of [-1, 1]) { b.zet(blok(w, h, s), 'donkerhout', 0, h / 2, q * (k - s) / 2); b.zet(blok(s, h, k - 2 * s), 'donkerhout', q * (w - s) / 2, h / 2, 0); } b.zet(blok(w - .06, .006, k - .06), 'zwart', 0, .006, 0);
      const l = strook(w - .01, k - .01, .018, 4, 'hout'); for (const g of l.D) g.translate(0, 0, (k - .01) / 2); d.D.push(...l.D); for (const q of [-.38, .38]) d.zet(blok(.05, .006, k - .03), 'ijzer', q, .02, (k - .01) / 2); d.zet(ring(.032, .005, 20), 'ijzer', 0, .026, k - .07, H);
      this.as = 'x'; this.hoek = -1.85; this.sch = [0, h, -(k - .01) / 2]; this.punt_ = [0, h + .02, .05];
    }
    this.m = new Model(B.world, b.geo(), { seed: .37 }); this.m.plaats(x, y, z, ry, kamer); this.deur = new THREE.Mesh(d.geo(), this.m.mat); this.deur.castShadow = this.deur.receiveShadow = true; this.deur.position.set(...this.sch); this.m.mesh.add(this.deur); this.m.mesh.updateMatrixWorld(true);
    this.punt = B.punten.voeg({ p: this.W(...this.punt_), r: soort === 'kluis' ? .32 : .26, houd: soort === 'kluis' ? 1.1 : 0, tekst: () => ['E', soort === 'kluis' ? 'Wapenkluis openen' : 'Luik openen'], druk: () => this.zet(true), klaar: () => this.zet(true), aan: () => !this.open });
    if (soort === 'kluis') { const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), ex = (c * KL.b + s * KL.d) / 2, ez = (s * KL.b + c * KL.d) / 2; B.player.boxes.push([x - ex, x + ex, z - ez, z + ez, y, y + KL.h]); B.spel.W.createCollider(RAPIER.ColliderDesc.cuboid(ex, KL.h / 2, ez).setTranslation(x, y + KL.h / 2, z).setCollisionGroups((1 << 16) | (2 | 1 | 8)).setFriction(.7), B.spel.basis); }
  }
  W(x, y, z) { return V(x, y, z).applyMatrix4(this.m.mesh.matrixWorld); }
  zet(open, stil) { if (this.open === open) return; this.open = open; if (stil) { this.t = +open; this.draai(); return; } const p = [this.x, this.y + .4, this.z]; this.B.spel.klink(this.soort === 'kluis' ? 'kluisOpen' : 'kraak', p, ...(this.soort === 'kluis' ? [] : [.8, .5, .8])); }
  draai() { const t = this.t * this.t * (3 - 2 * this.t); this.deur.rotation[this.as] = this.hoek * t; this.deur.updateMatrixWorld(true); }
  update(dt) { const d = +this.open; if (this.t === d) return; this.t = d > this.t ? Math.min(1, this.t + dt * 1.3) : Math.max(0, this.t - dt * 2); this.draai(); }
  weg() { this.B.punten.weg(this.punt); this.m.weg(); }
  // hoe een wapen met deze maten erin ligt of staat
  houding(bb) {
    if (this.soort === 'kluis') return { q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-.05, this.ry + (bb.max.z - bb.min.z > .16 ? H : 0), 0, 'YXZ')), c: this.W(0, .06 + (bb.max.y - bb.min.y) / 2, -.02), mik: this.W(0, .06 + (bb.max.y - bb.min.y) * .6, KL.d / 2 - .02) };
    const p = plat(bb, this.ry); return { q: p.q, c: this.W(0, .012 + p.dik / 2, 0) };
  }
}
// plat op zijn dunste kant, met de lengte langs de richting yaw
function plat(bb, yaw) { const a = bb.max.x - bb.min.x, b = bb.max.z - bb.min.z; return { q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, -H, 'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(Y, a > b ? H : 0)), dik: Math.min(a, b), breed: Math.max(a, b) }; }

export class Bergplekken {
  constructor(o) { Object.assign(this, o, { L: [], los: new Set() }); this.meubels = this.kiesMeubels(); for (const k of KLUIZEN) this.bouw('kluis', k); for (const k of LUIKEN) this.bouw('luik', k); }
  straal(x, y, z, dx, dy, dz, max = 1.6) { const h = this.spel.W.castRay(new RAPIER.Ray({ x, y, z }, { x: dx, y: dy, z: dz }), max, true, undefined, VASTDEUR); return h ? h.timeOfImpact : max; }
  // lades en kasten waar een lang wapen in past; per kamer houden we er één of twee vrij voor wapens
  kiesMeubels() {
    const per = {}; for (const p of this.opd.plekken()) { const d = p.a.d, y = p.y + .05, b = [this.straal(p.x, y, p.z, -1, 0, 0), this.straal(p.x, y, p.z, 1, 0, 0), this.straal(p.x, y, p.z, 0, 0, -1), this.straal(p.x, y, p.z, 0, 0, 1)], lx = b[0] + b[1], lz = b[2] + b[3], lang = Math.max(lx, lz), hoog = this.straal(p.x, y, p.z, 0, 1, 0) + .05; if (lang < .88 || Math.min(lx, lz) < .3 || p.a.naam === 'Deksel' || p.a.naam === 'Ovendeur' || (p.a.type !== 'schuif' && hoog < .3 && p.y - ROOMS[p.a.room].y < 1)) continue; /* een laag vak zie je alleen op je knieën */ (per[p.a.room] ??= []).push({ p, d, lang, diep: Math.min(lx, lz), hoog, c: V(p.x + (b[1] - b[0]) / 2, p.y, p.z + (b[3] - b[2]) / 2), yaw: lx >= lz ? 0 : H, waar: p.a.type === 'schuif' ? 'in een lade' : 'in een kast' }); }
    for (const L of Object.values(per)) { const lang = L.filter(m => m.lang > 1.05); L.splice(0, L.length, ...(lang.length ? [lang[lang.length >> 1], ...(lang.length > 3 ? [lang[0]] : [])] : [L[L.length >> 1]])); for (const m of L) m.p.wapen = true; } return per;
  }
  // ruimte voor een blok van b bij d op de vloer: geen meubels, geen losse spullen, geen deuren in de buurt
  ruim(x, z, y, ex, ez, extra = 0) {
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const h = floorAt(x + i * ex, z + j * ez, y); if (h === null || Math.abs(h - y) > .02) return false; }
    for (const q of this.player.boxes) if (q[4] < y + 1.2 && q[5] > y + .02 && x + ex > q[0] && x - ex < q[1] && z + ez > q[2] && z - ez < q[3]) return false;
    for (const k of this.spel.ding) { if (!k.p) continue; const q = k.box; if (q.min.y < y + 1.2 && q.max.y > y - .1 && x + ex + .02 > q.min.x && x - ex - .02 < q.max.x && z + ez + .02 > q.min.z && z - ez - .02 < q.max.z) return false; }
    for (const { box: q } of PORTALS) if (q[2] < y + 2 && q[3] > y + .1 && x + ex + .55 + extra > q[0] && x - ex - .55 - extra < q[1] && z + ez + .55 + extra > q[4] && z - ez - .55 - extra < q[5]) return false;
    return true;
  }
  bouw(soort, kamer) {
    const R = ROOMS[kamer], K = []; if (soort === 'kluis') {
      // langs de muren schuiven tot de rug vlak tegen de muur past
      for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const lang = nx ? [R.z0, R.z1] : [R.x0, R.x1]; for (let s = lang[0] + .32; s < lang[1] - .32; s += .06) { const mx = nx ? (nx > 0 ? R.x0 : R.x1) : s, mz = nz ? (nz > 0 ? R.z0 : R.z1) : s, x = mx + nx * (KL.d / 2 + .03), z = mz + nz * (KL.d / 2 + .03), ex = nx ? KL.d / 2 : KL.b / 2, ez = nx ? KL.b / 2 : KL.d / 2; if (!this.ruim(x, z, R.y, ex, ez)) continue;
        let vlak = true; for (const u of [-.25, 0, .25]) for (const h of [.25, .7, 1.1]) { const r = this.straal(mx + nx * .6 + (nz ? u : 0), R.y + h, mz + nz * .6 + (nx ? u : 0), -nx, 0, -nz); if (Math.abs(r - .6) > .035) vlak = false; } if (!vlak) continue;
        const vx = x + nx * .62, vz = z + nz * .62; if (this.player.free(vx, vz, R.y) === null) continue; let hoek = 1e9; for (const e of lang) hoek = Math.min(hoek, Math.abs(s - e)); K.push([x, z, Math.atan2(nx, nz), hoek]); } }
      K.sort((a, b) => a[3] - b[3]);
    } else { const mx = (R.x0 + R.x1) / 2, mz = (R.z0 + R.z1) / 2; for (let x = R.x0 + .3; x < R.x1 - .3; x += .1) for (let z = R.z0 + .3; z < R.z1 - .3; z += .1) for (const ry of [0, H]) { const ex = (ry ? LU.d : LU.b) / 2, ez = (ry ? LU.b : LU.d) / 2; if (!this.ruim(x, z, R.y, ex, ez, .1) || this.player.free(x, z, R.y) === null) continue; K.push([x, z, ry, -Math.hypot(x - mx, z - mz)]); } K.sort((a, b) => a[3] - b[3]); }
    if (!K.length) { console.warn('geen plek voor', soort, kamer); return; } const [x, z, ry] = K[0]; this.L.push(new Berg(this, soort, x, R.y, z, ry, kamer));
  }
  // de plek van wapen w (met begrenzing bb) in een kamer; zaad 0..1 is voor iedereen gelijk
  kies(kamer, zaad, bb) {
    const l = bb.max.y - bb.min.y + .02, p = plat(bb, 0), M = (this.meubels[kamer] || []).filter(m => m.lang > l && m.diep > p.breed + .02 && m.hoog > p.dik + .02), O = [...M, ...this.L.filter(b => b.kamer === kamer)]; if (!O.length) return null; const o = O[Math.floor(zaad * 9973) % O.length]; return this.leg(o, bb);
  }
  leg(o, bb) {
    let h; if (o instanceof Berg) h = o.houding(bb); else { const p = plat(bb, o.yaw); h = { q: p.q, c: o.c.clone().setY(o.c.y + p.dik / 2 + .006) }; }
    const M = new THREE.Matrix4().compose(h.c.clone().sub(bb.getCenter(V()).applyQuaternion(h.q)), h.q, V(1, 1, 1)); return { M, midden: h.mik || h.c, waar: o.waar, berg: o instanceof Berg ? o : null, lade: !(o instanceof Berg) && o.d.act.type === 'schuif' ? o.d : null, kamer: o.kamer || o.p.a.room };
  }
  // beloning: vlak bij de plek van je opdracht springt een luikje open
  luikje(p, bb) {
    const vrij = (x, z, ry) => { let n = 0; const c = Math.cos(ry), s = Math.sin(ry); for (const i of [-1, 0, 1]) for (const j of [-1, 1]) { const u = i * LU.b / 2, w = j * LU.d / 2, px = x + u * c + w * s, pz = z - u * s + w * c, h = floorAt(px, pz, p.y, .3); if (h !== null && Math.abs(h - p.y) < .12 && !this.player.boxes.some(b => px > b[0] && px < b[1] && pz > b[2] && pz < b[3] && b[4] < p.y + 1 && b[5] > p.y + .1)) n++; } return n; };
    let best = [-1]; for (const r of [0, .15, .3, .5]) for (let i = 0; i < (r ? 8 : 1); i++) { const x = p.x + Math.cos(i * .785) * r, z = p.z + Math.sin(i * .785) * r; for (let k = 0; k < 4; k++) { const n = vrij(x, z, k * .785) - r; if (n > best[0] + .001) best = [n, x, z, k * .785]; } }
    const b = new Berg(this, 'luik', best[1], p.y, best[2], best[3], undefined); b.kamer = b.m.kamer; b.beloning = true; this.L.push(b); this.los.add(b); setTimeout(() => b.zet(true), 350); return this.leg(b, bb);
  }
  dicht() { for (const b of this.los) { b.weg(); this.L.splice(this.L.indexOf(b), 1); } this.los.clear(); for (const b of this.L) b.zet(false, true); }
  update(dt) { for (const b of this.L) b.update(dt); }
}

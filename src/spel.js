// Alles wat je met E kunt doen: deuren, kasten, lades, oppakken, omstoten, zitten, lampen, kranen, gordijnen, klokken.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { ROOMS, LAMPS, SUN, roomAt, floorAt } from './plan.js';
import { shared, neemOver } from './shading.js';
import { R as STRAAL } from './player.js';

const VAST = 1, LOS = 2, SPELER = 4, DEUR = 8, groep = (a, b) => (a << 16) | b, M4 = THREE.Matrix4, v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), m4 = new M4(), m5 = new M4(), EEN = new THREE.Vector3(1, 1, 1);
const $ = id => document.getElementById(id), klem = (x, a, b) => Math.max(a, Math.min(b, x)), zacht = t => t * t * (3 - 2 * t);

// punten en driehoeken van een geometrie in wereldmaten, grof gemaakt (fout < fout m)
function grof(geo, mat, fout) {
  const p = geo.attributes.position, n = p.count, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); if (mat) v.applyMatrix4(mat); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
  let I = geo.index ? Uint32Array.from(geo.index.array) : Uint32Array.from({ length: n }, (_, i) => i); if (I.length > 240 && fout) I = MeshoptSimplifier.simplify(I, P, 3, 0, fout, ['ErrorAbsolute'])[0];
  const map = new Int32Array(n).fill(-1), o = []; const J = new Uint32Array(I.length); for (let i = 0; i < I.length; i++) { const a = I[i]; if (map[a] < 0) { map[a] = o.length / 3; o.push(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]); } J[i] = map[a]; } return { P: new Float32Array(o), I: J };
}
const STOF = [[/kussen|deken|doek|teddy|knuffel|pop$/i, 'zacht'], [/pan|ketel|blik|kandelaar|lantaarn|emmer|wekker|bel|gereedschap|zaag|fiets|rolstoel|rek|sleutel|bord$|kist van metaal|vaas/i, 'metaal'], [/fles|glas|kop|thee|servies|porselein|spiegel|borstbeeld|schedel/i, 'glas']];
const stofVan = n => STOF.find(([r]) => r.test(n || ''))?.[1] || 'hout';

export class Spel {
  static async maak(...a) { await Promise.all([RAPIER.init(), MeshoptSimplifier.ready]); const s = new Spel(...a); await s.bouw(); return s; }
  constructor(scene, world, player, camera, renderer) { Object.assign(this, { scene, world, player, camera, renderer, ding: world.ding, van: new Map(), wakker: new Set(), draait: new Set(), vast: null, zak: false, t: 0, rest: 0, maanVuil: 0, hint: '', stops: new Map(), extern: new Set(), net: null }); }

  async bouw() {
    const { world } = this, W = this.W = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); W.timestep = 1 / 60; const basis = this.basis = W.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const tri = (P, I, act, lijf = basis, g = groep(VAST, LOS | VAST | DEUR)) => { if (I.length < 3) return null; const c = W.createCollider(RAPIER.ColliderDesc.trimesh(P, I).setCollisionGroups(g).setFriction(.7).setRestitution(.12), lijf); if (act) this.van.set(c.handle, act); return c; };
    // muren, vloeren en plafonds: dunne blokken achter het oppervlak, met de gaten eruit
    const e = new M4(); for (const c of world.house.charts) {
      const X = [0, c.w], Y = [0, c.h]; for (const h of c.holes) { X.push(klem(h[0], 0, c.w), klem(h[1], 0, c.w)); Y.push(klem(h[2], 0, c.h), klem(h[3], 0, c.h)); } const uniek = a => [...new Set(a.map(x => +x.toFixed(4)))].sort((a, b) => a - b), xs = uniek(X), ys = uniek(Y), D = Math.abs(c.n.y) > .9 ? .1 : .045; e.makeBasis(c.u, c.v, c.n); q.setFromRotationMatrix(e);
      for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) { const a = (xs[i] + xs[i + 1]) / 2, b = (ys[j] + ys[j + 1]) / 2; if (xs[i + 1] - xs[i] < .004 || ys[j + 1] - ys[j] < .004 || c.holes.some(h => a > h[0] && a < h[1] && b > h[2] && b < h[3])) continue; v.copy(c.o).addScaledVector(c.u, a).addScaledVector(c.v, b).addScaledVector(c.n, -D); W.createCollider(RAPIER.ColliderDesc.cuboid((xs[i + 1] - xs[i]) / 2, (ys[j + 1] - ys[j]) / 2, D).setTranslation(v.x, v.y, v.z).setRotation(q).setCollisionGroups(groep(VAST, LOS | VAST | DEUR)).setFriction(.75).setRestitution(.1), basis); }
    }
    // vaste meubels per kamer; vaste dingen waar je iets mee kunt krijgen een eigen botsvorm
    const bak = new Map(); let n = 0;
    for (const it of world.house.items) {
      if (it.act?.beweegt || it.mesh.material.name === 'web' || it.mesh.material.name === 'gloei') continue; if (it.geest && !it.act) continue;
      const g = grof(it.mesh.geometry, it.mesh.matrixWorld, .004), k = it.act ? it.act : it.room; if (!bak.has(k)) bak.set(k, { P: [], I: [], n: 0 }); const b = bak.get(k); b.P.push(g.P); b.I.push(g.I.map(i => i + b.n)); b.n += g.P.length / 3; if (++n % 400 === 0) await new Promise(r => setTimeout(r));
    }
    // tuin: grond en botsblokken
    { const G = world.tuin.grondfysica; tri(G.P, G.I); for (const [a, b, c, dd, e, f] of world.tuin.T.boxes) { const d = b > -.3 && a < 13.3 ? Math.min(dd, Math.max(-.28, c + .02)) : dd; /* tuinmuren stoppen aan de gevel: anders kun je op het aanrecht niets pakken */ W.createCollider(RAPIER.ColliderDesc.cuboid((b - a) / 2, (f - e) / 2, (d - c) / 2).setTranslation((a + b) / 2, (e + f) / 2, (c + d) / 2).setCollisionGroups(groep(VAST, LOS | VAST | DEUR)).setFriction(.75).setRestitution(.1), basis); } const K = world.tuin.kot; W.createCollider(RAPIER.ColliderDesc.cuboid((K.X1 - K.X0) / 2, .1, (K.Z1 - K.Z0) / 2).setTranslation((K.X0 + K.X1) / 2, -.145, (K.Z0 + K.Z1) / 2).setCollisionGroups(groep(VAST, LOS | VAST | DEUR)), basis); this.player.tuin(world.tuin.T.boxes, world.tuin.leefBoxen); }
    const plak = (L, T) => { const o = new T(L.reduce((s, a) => s + a.length, 0)); let i = 0; for (const a of L) { o.set(a, i); i += a.length; } return o; };
    for (const [k, b] of bak) tri(plak(b.P, Float32Array), plak(b.I, Uint32Array), typeof k === 'string' ? null : k);
    for (const a of world.house.acts) if (!a.beweegt) { const b = bak.get(a); if (b) { const B = new THREE.Box3(); for (const p of b.P) for (let i = 0; i < p.length; i += 3) B.expandByPoint(v.set(p[i], p[i + 1], p[i + 2])); a.box = B; } }
    bak.clear();
    // bewegende dingen
    for (const d of this.ding) {
      const a = d.act; a.d = d; d.M = new M4(); d.t = d.doel = 0; d.stof = stofVan(a.naam); const c = d.c = d.box.getCenter(new THREE.Vector3()); d.maat = d.box.getSize(new THREE.Vector3()); d.kamer = d.room; d.mv = 0;
      if (a.type === 'los') {
        const b = d.lijf = W.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(c.x, c.y, c.z).setLinearDamping(.12).setAngularDamping(.5).setCcdEnabled(!a.groot)); const groepen = [[]]; if (a.groot && a.zit) groepen.push([], []);
        const zh = a.zit ? a.zit[0][1] + ROOMS[d.room].y : 0; for (const m of d.meshes) { const p = m.geometry.attributes.position, s = Math.max(1, p.count / (a.groot ? 3000 : 1200) | 0); for (let i = 0; i < p.count; i += s) { const y = p.getY(i); (groepen.length === 1 ? groepen[0] : y > zh + .03 ? groepen[1] : y > zh - .12 ? groepen[2] : groepen[0]).push(p.getX(i) - c.x, y - c.y, p.getZ(i) - c.z); } }
        const ok = groepen.map(p => p.length > 11 && RAPIER.ColliderDesc.convexHull(new Float32Array(p))).filter(Boolean); if (!ok.length) ok.push(RAPIER.ColliderDesc.cuboid(Math.max(.004, d.maat.x / 2), Math.max(.004, d.maat.y / 2), Math.max(.004, d.maat.z / 2)));
        d.col = ok.map(k => { const col = W.createCollider(k.setMass((a.massa || 1) / ok.length).setContactSkin(a.groot ? 0 : .0015).setFriction(a.groot ? .55 : .65).setRestitution(d.stof === 'zacht' ? 0 : .18).setCollisionGroups(groep(LOS, VAST | LOS | SPELER | DEUR)), b); this.van.set(col.handle, a); return col; });
        d.p = c.clone(); d.q = new THREE.Quaternion(); d.vOud = new THREE.Vector3(); d.stil = 0;
      } else {
        a.P0i = a.P0.clone().invert(); a.P0.decompose(v, q, w); const b = d.lijf = W.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(v.x, v.y, v.z).setRotation(q));
        if (a.deur) { const B = new THREE.Box3(); for (const m of d.meshes) B.union(new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position.clone().applyMatrix4(a.P0i))); B.getCenter(v); d.col = [W.createCollider(RAPIER.ColliderDesc.cuboid((B.max.x - B.min.x) / 2, (B.max.y - B.min.y) / 2, .022).setTranslation(v.x, v.y, 0).setCollisionGroups(groep(DEUR, LOS | VAST)), b)]; this.van.set(d.col[0].handle, a); d.vlak = { x0: B.min.x, x1: B.max.x, y1: B.max.y }; }
        else d.col = d.meshes.map(m => { const g = grof(m.geometry, a.P0i, .003); return tri(g.P, g.I, a, b, groep(a.type === 'gordijn' ? 0x10 : DEUR, LOS | VAST)); }).filter(Boolean);
      }
    }
    this.deuren = {}; for (const d of this.ding) if (d.act.deur) (this.deuren[d.act.deur] ??= []).push(d);
    this.spooks = this.ding.filter(d => d.act.spook); for (const d of this.spooks) d.schom = .05;
    this.lijf = W.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 50, 0)); W.createCollider(RAPIER.ColliderDesc.capsule(.55, STRAAL - .03).setCollisionGroups(groep(SPELER, LOS)).setFriction(.2), this.lijf); W.step();
    const blok = this.ding.filter(d => d.act.deur || d.act.groot); this.player.los = blok.map(d => ({ raak: (x, z, h, r) => this.raakt(d, x, z, h, r) })); this.maakWater(); this.maakTv();
    addEventListener('keydown', e => { if (e.repeat || !this.player.locked) return; if (e.code === 'KeyE') { this.eSinds = performance.now(); this.eKlaar = false; } if (e.code === 'KeyF') this.zaklamp(!this.zak); });
    addEventListener('keyup', e => { if (e.code === 'KeyE' && this.eSinds) { if (!this.eKlaar) this.druk(); this.eSinds = 0; } });
    // muis: klikken en vasthouden pakt een ding, loslaten gooit het met de vaart van je zwaai
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || !this.player.locked || e.button !== 0 || this.player.neer) return; if (this.vast) { if (!this.muis) this.gooi(); return; } const f = this.richt(); if (!f || f.act.type !== 'los') return; if (this.groot(f.act)) this.sleepBegin(f.act.d, f.p); else { this.pak(f.act.d); this.muis = !!this.vast; } });
    addEventListener('pointerup', e => { if (e.pointerType === 'touch' || e.button !== 0) return; if (this.muis) { this.muis = false; this.laatLos(true); } if (this.sleep) this.sleepEind(); });
    for (const d of this.ding) if (d.room === 'TUIN') d.mv = 1; this.licht(new Set([...Object.keys(ROOMS), 'TUIN']), true);
  }

  // ---- botsen met jou ----
  raakt(d, x, z, h, r) {
    if (d === this.vast || d === this.negeer || (this.player.zit && this.player.zit.d === d)) return false; if (Math.abs(x - (d.p?.x ?? d.c.x)) > 2 || Math.abs(z - (d.p?.z ?? d.c.z)) > 2) return false;
    if (d.act.deur) { v.set(x, h, z).applyMatrix4(m4.copy(d.M).invert()).applyMatrix4(d.act.P0i); if (v.y > d.vlak.y1 || v.y < -1.6) return false; const dx = v.x - klem(v.x, d.vlak.x0, d.vlak.x1), dz = Math.max(0, Math.abs(v.z) - .025); return dx * dx + dz * dz < (r - .02) ** 2; }
    m4.copy(d.M).invert(); const b = d.box, rr = (r - .05) ** 2; for (const y of [.22, .5, .85, 1.25]) { v.set(x, h + y, z).applyMatrix4(m4); const dx = v.x - klem(v.x, b.min.x, b.max.x), dy = v.y - klem(v.y, b.min.y, b.max.y), dz = v.z - klem(v.z, b.min.z, b.max.z); if (dx * dx + dy * dy + dz * dz < rr) { d.duw = this.t; return true; } } return false;
  }
  // een deur die naar je toe draait duwt je rustig opzij; kun je nergens heen, dan blijft hij tegen je aan staan
  duwWeg(d) { // je stapt achteruit tot voorbij de punt van de deur, zodat de opening vrij komt
    const s = this.player; if (s.zit) return false; const P = m5.copy(d.M).multiply(d.act.P0), mid = (d.vlak.x0 + d.vlak.x1) / 2, zin = -Math.sign(d.act.hoek * (d.doel - d.t || 1) * mid), n = new THREE.Vector3(0, 0, zin).transformDirection(P), e = new THREE.Vector3(-Math.sign(mid), 0, 0).transformDirection(P); v.copy(s.pos).applyMatrix4(P.invert()); if (v.z * zin < -.02) return true; /* hij draait van je weg: sta je ertegenaan, dan mag hij gewoon open */
    const x0 = s.pos.x, y0 = s.pos.y, z0 = s.pos.z; for (const k of [-2, -1, -4, 0, .6]) { const a = (n.x + e.x * k) * .01, b = (n.z + e.z * k) * .01; for (let i = 0; i < 16; i++) { this.negeer = d; const h = s.free(s.pos.x + a, s.pos.z + b); this.negeer = null; if (h === null) break; s.pos.set(s.pos.x + a, h, s.pos.z + b); if (!this.raakt(d, s.pos.x, s.pos.z, s.pos.y, STRAAL + .03)) return true; } s.pos.set(x0, y0, z0); } return false; }
  // ---- richten ----
  straal(o, d, max, zonder) { const h = this.W.castRayAndGetNormal(new RAPIER.Ray(o, d), max, true, undefined, groep(0xffff, VAST | LOS | DEUR | 0x10), undefined, zonder); return h && { t: h.timeOfImpact, n: h.normal, act: this.van.get(h.collider.handle) }; }
  losTussen(a, b) { v.subVectors(b, a); const l = v.length(); v.divideScalar(l); const h = this.W.castRay(new RAPIER.Ray(a, { x: v.x, y: v.y, z: v.z }), l - .2, true, undefined, groep(0xffff, LOS)); return !!h; }
  muur(a, b, ver) { v.subVectors(b, a).divideScalar(ver); const h = this.W.castRay(new RAPIER.Ray(a, { x: v.x, y: v.y, z: v.z }), ver - .25, true, undefined, groep(0xffff, VAST | DEUR)); return !!h; } // zit er een muur of deur tussen?
  richt() {
    const o = this.camera.position, d = this.camera.getWorldDirection(new THREE.Vector3()), r = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0), u = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1); const ver = this.player.zit ? 1.7 : 2.25; let best = null;
    const kijk = (a, b) => { v.copy(d).addScaledVector(r, a).addScaledVector(u, b).normalize(); const h = this.straal(o, { x: v.x, y: v.y, z: v.z }, ver, this.vast?.lijf); return h && h.act && !this.niets(h.act) ? { act: h.act, p: [o.x + v.x * h.t, o.y + v.y * h.t, o.z + v.z * h.t] } : null; };
    best = kijk(0, 0); for (const s of [.022, .05]) { if (best) break; for (let i = 0; i < 8 && !best; i++) best = kijk(Math.cos(i * .785) * s, Math.sin(i * .785) * s); } return best;
  }
  niets(a) { return !TEKST[a.type] && !a.beweegt; }
  // ---- tekst bij wat je aankijkt ----
  tekst(f) {
    const O = this.opd?.tekst(); if (O) return O; if (f && this.opd?.deur(f.act)) return ['E', this.opd.deurTekst?.() || `Door naar level ${this.opd.nr + 1}`];
    if (this.vast) return ['E', 'Neerzetten', 'E ingedrukt of klik', 'Gooien']; if (this.player.zit && !f) return ['Z Q S D', 'Opstaan']; if (!f) return null; const a = f.act, d = a.d;
    if (a.type === 'los' && this.groot(a) && !a.zit && !this.gekanteld(d)) { const w = this.opd?.prijs(a); return ['Klik en houd vast', a.naam + (w ? ' (' + w + ')' : '') + ' dragen', 'E', a.groot ? 'Omstoten' : 'Oppakken']; }
    if (a.type === 'los') { if (a.groot) { if (this.gekanteld(d)) return ['E', a.naam + ' rechtzetten']; return a.zit ? ['E', 'Gaan zitten', 'E ingedrukt', 'Omstoten'] : ['E', a.naam + ' omstoten']; } { const w = this.opd?.prijs(a); return ['E', a.naam + (w ? ' (' + w + ', ' + this.opd.breekbaar(a) + ')' : this.opd?.waardeloos(a) ? ' (niets waard)' : '') + ' oppakken', 'E ingedrukt', 'Omstoten']; } }
    if (a.type === 'draai') return ['E', a.naam + (d.doel ? ' sluiten' : ' openen')]; if (a.type === 'schuif' || a.type === 'gordijn') return ['E', a.naam + (a.type === 'gordijn' ? (d.doel ? ' openschuiven' : ' dichtschuiven') : d.doel ? ' sluiten' : ' openen')];
    if (a.type === 'licht') return ['E', a.naam + (this.world.lampen[a.room].vast ? ' uit' : ' aan')]; if (a.type === 'zit') return a.spoel && this.player.zit ? ['E', 'Doorspoelen'] : ['E', a.plat ? 'Gaan liggen' : 'Gaan zitten']; return ['E', TEKST[a.type](this.stops.has(a), a)];
  }
  gekanteld(d) { return Math.abs(v.set(0, 1, 0).applyQuaternion(d.q).y) < .85 || v.set(0, 1, 0).applyQuaternion(d.q).y < 0; }

  // ---- E kort ----
  druk(f = this.richt()) {
    if (!this.vast && this.opd?.druk()) return; if (this.vast) return this.laatLos(); if (!f) return; if (this.opd?.deur(f.act)) return this.opd.einde(); const a = f.act, d = a.d, g = this.player.audio, p = f.p;
    if (a.type === 'draai' || a.type === 'schuif' || a.type === 'gordijn') return this.schakel(d);
    if (a.type === 'los') { if (a.groot) { if (this.gekanteld(d)) return this.rechtop(d); if (a.zit) return this.zit(a, p); return this.stoot(d, p); } if (a.wek && !d.gewekt) { d.gewekt = true; this.klink('bel', p); } return this.pak(d); }
    if (a.type === 'zit') { if (a.spoel && this.player.zit) return this.klink('spoel', p); return this.zit(a, p); }
    if (this.stroom === 0 && (a.type === 'tv' || a.type === 'radio' || (a.type === 'licht' && LAMPS.find(q => q.room === a.room)?.kl[2] >= .25))) { g?.knop(p); return this.net?.melding('Er is geen stroom', 1.5); }
    if (a.type === 'licht') { return this.zetLamp(a.room, this.world.lampen[a.room].vast ? 0 : 1, false, false, p); }
    if (a.type === 'raam') return this.klink('klap', p, .3, 'hout', 4), this.klink('kraak', p, .3, .06); if (a.type === 'slot') return this.klink('slot', p); if (a.type === 'klok') return this.klink('klok', p); if (a.type === 'muziek') return this.klink('snaar', p); if (a.type === 'ketel') return this.klink('bons', p); if (a.type === 'spoelen') return this.klink('spoel', p);
    if (a.type === 'bad') { if (this.net?.bezet(a.id + ':0')) return this.net.melding('Hier zit al iemand', 2); const b = a.box, c = b.getCenter(new THREE.Vector3()), lang = b.max.x - b.min.x > b.max.z - b.min.z; return this.player.gaZitten({ x: c.x - (lang ? .35 : 0), z: c.z - (lang ? 0 : .35), h: ROOMS[a.room].y + .3, yaw: lang ? -Math.PI / 2 : Math.PI, vloer: ROOMS[a.room].y, d: null, sleutel: a.id + ':0' }), this.klink('zit', p, 0); }
    if (a.type === 'kraan' || a.type === 'tv' || a.type === 'radio') { return this.zetAan(a, this.stops.has(a) ? 0 : 1, p); }
  }
  zetLamp(r, n, stil, meteen, p) { // stil = kwam van een andere speler
    const l = this.world.lampen[r], L = LAMPS.find(q => q.room === r), g = this.player.audio; if (!l || l.vast === n) return; l.vast = n; if (meteen) l.niveau = n; if (!stil) this.net?.lamp(r, n); if (!g || meteen) return; p ??= this.lampPlek(r); const k = L.kl[2] < .25; k && n ? g.lucifer(p) : k ? g.stof(p, .2) : g.knop(p); }
  lampPlek(r) { const a = this.world.house.acts.find(a => a.type === 'licht' && a.room === r), q = ROOMS[r]; return a?.box ? a.box.getCenter(new THREE.Vector3()).toArray() : [(q.x0 + q.x1) / 2, q.y + 1.2, (q.z0 + q.z1) / 2]; }
  zetAan(a, n, p, stil) { // kraan, televisie of radio
    const g = this.player.audio, s = this.stops.get(a); if (!!s === !!n) return; p ??= a.box ? a.box.getCenter(new THREE.Vector3()).toArray() : a.straal; const lus = () => g ? g.lus(a.straal || p, a.type === 'kraan' ? 'water' : a.type) : null; if (s) { s(); this.stops.delete(a); } else { let f = lus(); const stop = () => f?.(); this.stops.set(a, stop); } if (!stil) this.net?.aan(a, n); if (a.type !== 'kraan') g?.knop(p); else g?.kraak(p, .2, .03, 1.7); if (a.water) a.water.visible = !!n; if (a.type === 'tv') this.tvAan = !!n; }
  // ---- voorwerpen die een ander beweegt ----
  mag(d) { const N = this.net; if (!N) return true; if (N.zitOp(d)) { N.melding('Daar zit iemand op', 2); return false; } if (d.baasVast) { N.melding('Iemand anders heeft dit vast', 2); return false; } if (d.baas) { d.eist = this.t; this.vrij(d); } return true; }
  thuis() { for (const d of this.ding) if (d.p) d.thuis = [d.p.x, d.p.y, d.p.z, d.q.x, d.q.y, d.q.z, d.q.w]; }
  herstel() { if (this.vast) this.laatLos(); for (const d of this.ding) if (d.thuis) { d.eist = 0; this.vanBuiten(d, -1, [...d.thuis, 2], true); } }
  red(d) { // ongeldige waarden in de natuurkunde (NaN): terug naar de laatste goede plek of naar huis
    const t = d.goed || d.thuis; d.lijf.setLinvel({ x: 0, y: 0, z: 0 }, true); d.lijf.setAngvel({ x: 0, y: 0, z: 0 }, true); if (t) { d.lijf.setTranslation({ x: t[0], y: t[1], z: t[2] }, true); d.lijf.setRotation({ x: t[3], y: t[4], z: t[5], w: t[6] }, true); } }
  gezond() { for (const d of this.wakker) { const p = d.lijf.translation(), l = d.lijf.linvel(); if (Number.isFinite(p.x + p.y + p.z + l.x + l.y + l.z)) { const r = d.lijf.rotation(); (d.goed ??= [])[0] = p.x; d.goed[1] = p.y; d.goed[2] = p.z; d.goed[3] = r.x; d.goed[4] = r.y; d.goed[5] = r.z; d.goed[6] = r.w; } else this.red(d); } const P = this.player.pos; if (!Number.isFinite(P.x + P.y + P.z)) { const g = this.player.goed || [6.1, 0, 8.6]; P.set(g[0], g[1], g[2]); if (this.player.kn) this.player.kn.x = this.player.kn.z = 0; } else (this.player.goed ??= [])[0] = P.x, this.player.goed[1] = P.y, this.player.goed[2] = P.z; }
  raakSpelers() { // eigen vliegende dingen die tegen een robot botsen
    const pl = this.player, L = [[0, pl.pos, pl.crouch]]; if (this.net) for (const p of this.net.sp.values()) if (p.rij.length) L.push([p.id, p.st.pos, p.st.crouch]);
    for (const d of this.wakker) { if (d === this.vast || !d.lijf.isDynamic()) continue; const l = d.lijf.linvel(), v = Math.hypot(l.x, l.y, l.z); if (!Number.isFinite(v)) { this.red(d); continue; } if (v < 3) continue; const m = d.act.massa || 1, kracht = Math.min(60, m * v);
      for (const [id, q, cr] of L) { if (d.p.y < q.y || d.p.y > q.y + 1.75 - cr * .5 || Math.hypot(d.p.x - q.x, d.p.z - q.z) > .38 + Math.min(.3, Math.max(d.maat.x, d.maat.z) / 2)) continue; if (this.t - (d.raak || 0) < .5) continue; d.raak = this.t; if (d.gooier === id && this.t - d.gegooid < .4) continue;
        if (id) this.net.stuur({ t: 'raak', d: id, x: +l.x.toFixed(2), z: +l.z.toFixed(2), k: +kracht.toFixed(2) }); else pl.duw(l.x, l.z, kracht); this.klink('klap', d.p.toArray(), Math.min(1, kracht / 8), 'zacht', m); d.lijf.setLinvel({ x: l.x * .25, y: l.y * .25, z: l.z * .25 }, true); } } }
  // ---- grote dingen dragen: je armen rekken uit tot waar je het vastpakt; met meer spelers trek je samen ----
  groot(a) { const d = a.d; return a.groot || (d?.maat && Math.max(d.maat.x, d.maat.y, d.maat.z) > .75) || (a.massa || 0) > 7; }
  sleepBegin(d, p) { if (this.vast || this.player.zit || !d.p) return; if (this.net?.zitOp(d)) return this.net.melding('Daar zit iemand op', 2); const off = new THREE.Vector3().copy(p || d.p).sub(d.p).applyQuaternion(d.q.clone().invert()); this.sleep = { d, off, ver: klem(this.camera.position.distanceTo(p || d.p), .8, 1.9), zend: 0 }; if (!d.baas || !this.net?.sp.get(d.baas)?.rij.length) { if (d.baas) { d.eist = this.t; this.vrij(d); } this.los(d); this.net?.eis(d, 0); } d.lijf.setAngularDamping(3); this.klink('pak', d.p.toArray()); }
  sleepEind() { const s = this.sleep; this.sleep = null; if (s?.d.lijf.isDynamic()) s.d.lijf.setAngularDamping(.5); if (s) this.net?.stuur({ t: 'trek', d: s.d.act.id, o: [0, 0, 0], p: [0, 0, 0], los: 1 }); }
  trekVan(m) { const d = this.net?.acts.get(m.d)?.d; if (!d?.p) return; const T = d.treks ??= new Map(); if (m.los) T.delete(m.wie); else T.set(m.wie, { o: new THREE.Vector3(...m.o), p: new THREE.Vector3(...m.p), t: this.t }); }
  trekKracht(d, off, T, dt, deel) { const G = new THREE.Vector3().copy(off).applyQuaternion(d.q).add(d.p), w = d.lijf.angvel(), l = d.lijf.linvel(), r = new THREE.Vector3().subVectors(G, d.p), vg = new THREE.Vector3(w.x, w.y, w.z).cross(r).add(l), m = Math.min(d.act.massa || 1, 14) * deel, F = new THREE.Vector3().subVectors(T, G).multiplyScalar(m * 64).addScaledVector(vg, -m * 13); F.y += 9.81 * m * .5; if (F.length() > 170) F.setLength(170); d.lijf.applyImpulseAtPoint({ x: F.x * dt, y: F.y * dt, z: F.z * dt }, { x: G.x, y: G.y, z: G.z }, true); return T.distanceTo(G); }
  sleepUpdate(dt) { const s = this.sleep; if (s) { const d = s.d, c = this.camera, T = c.getWorldDirection(new THREE.Vector3()).multiplyScalar(s.ver).add(c.position); s.punt = new THREE.Vector3().copy(s.off).applyQuaternion(d.q).add(d.p);
      if (d.lijf.isDynamic() && !d.baas) { this.wakker.add(d); const hulp = [...(d.treks?.values() || [])].filter(x => this.t - x.t < .4).length; if (this.trekKracht(d, s.off, T, dt, 1 / (1 + hulp)) > 2.2) this.sleepEind(); }
      else if ((s.zend -= dt) < 0) { s.zend = 1 / 15; this.net?.stuur({ t: 'trek', d: d.act.id, o: s.off.toArray().map(x => +x.toFixed(3)), p: T.toArray().map(x => +x.toFixed(3)) }); if (s.punt.distanceTo(T) > 2.6) this.sleepEind(); }
      if (this.player.neer && this.sleep) this.sleepEind(); }
    for (const d of this.wakker) if (d.treks?.size && d.lijf.isDynamic() && !d.baas) for (const [w, x] of d.treks) { if (this.t - x.t > .4) { d.treks.delete(w); continue; } this.trekKracht(d, x.o, x.p, dt, 1 / (d.treks.size + (this.sleep?.d === d ? 1 : 0))); } }
  handPunt() { const h = this.vast; if (h) return [h.p, Math.min(.2, Math.min(h.maat.x, h.maat.z) / 2 + .03)]; if (this.sleep?.punt) return [this.sleep.punt, .06]; return [null, 0]; }
  vrij(d) { if (this.extern.delete(d)) d.lijf.setBodyType(RAPIER.RigidBodyType.Fixed, true); d.baas = 0; d.baasVast = false; }
  geefAf(d, wie, vast) { d.eist = 0; if (this.vast === d) this.laatLos(); this.wakker.delete(d); d.op = null; d.schom = 0; d.baas = wie; d.baasVast = !!vast; (d.rp ??= new THREE.Vector3()).copy(d.p); (d.rq ??= new THREE.Quaternion()).copy(d.q); d.eind = false; d.lijf.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); this.extern.add(d); }
  vanBuiten(d, wie, o, meteen) { // nieuwe stand van een andere speler; o = [plek, draaiing, 0 los | 1 vastgehouden | 2 ligt stil]
    if (d.eist && this.t - d.eist < 1.5) return; if (!this.extern.has(d)) this.geefAf(d, wie, 0); d.eist = 0; this.net?.mijn.delete(d); d.act.hangt = false; d.baas = wie; d.baasVast = o[7] === 1; d.eind = o[7] === 2; d.rp.set(o[0], o[1], o[2]); d.rq.set(o[3], o[4], o[5], o[6]).normalize(); if (meteen) { d.p.copy(d.rp); d.q.copy(d.rq); d.lijf.setTranslation(d.p, true); d.lijf.setRotation(d.q, true); this.beeld(d); } }
  volgExtern(dt) { const k = 1 - Math.exp(-dt * 16); for (const d of this.extern) { const ver = d.p.distanceToSquared(d.rp); if (ver > 9) d.p.copy(d.rp); else d.p.lerp(d.rp, k); d.q.slerp(d.rq, k); const klaar = d.eind && ver < 1e-6 && Math.abs(d.q.dot(d.rq)) > .999999; if (klaar) { d.p.copy(d.rp); d.q.copy(d.rq); } d.lijf.setNextKinematicTranslation(d.p); d.lijf.setNextKinematicRotation(d.q); this.beeld(d); if (klaar) { this.vrij(d); d.lijf.setTranslation(d.p, false); d.lijf.setRotation(d.q, false); if (this.world.maanramen.has(d.kamer)) this.maanVuil = .05; } } }
  // ---- E lang ----
  houd() { if (this.vast) return this.gooi(); const f = this.richt(); if (!f) return; const d = f.act.d; if (f.act.type === 'los') return this.stoot(d, f.p); this.druk(f); }
  klink(naam, p, ...x) { this.player.audio?.[naam](p, ...x); this.net?.geluid(naam, p, ...x); }
  schakel(d, stand, lijst) { const L = lijst || (d.act.deur ? this.deuren[d.act.deur] : d.act.paar ? this.ding.filter(k => k.act.paar === d.act.paar) : [d]), n = stand ?? (d.doel ? 0 : 1), g = this.player.audio, p = d.c.toArray(); for (const k of L) { k.doel = n; k.snel = 0; this.draait.add(k); } if (!lijst) this.net?.deuren(L, n); if (!g) return; if (d.act.type === 'schuif') g.lade(p, n); else if (d.act.type === 'gordijn') g.stof(p); else if (d.act.deur) g.deur(p, n); else g.kraak(p, .45, .06, 1.35); }
  zetDeur(id, t) { for (const d of this.deuren[id] || []) { d.doel = d.t = t; this.zetStand(d); } this.world.openheid[id] = t; }
  zetMeteen(d, n) { this.draait.delete(d); d.doel = d.t = n; this.zetStand(d); if (d.act.deur) this.world.openheid[d.act.deur] = n; }
  zetStand(d) {
    const a = d.act, t = d.t; if (a.type === 'schuif') m4.makeTranslation(a.as[0] * a.hoek * t, a.as[1] * a.hoek * t, a.as[2] * a.hoek * t); else if (a.type === 'gordijn') { const s = a.open + (a.dicht - a.open) * t; m4.makeScale(a.as === 0 ? s : 1, 1, a.as === 2 ? s : 1); } else m4.makeRotationAxis(v.set(...a.as).normalize(), a.hoek * t);
    d.M.multiplyMatrices(a.P0, m4).multiply(a.P0i); this.toon(d); d.mv = a.type === 'gordijn' ? 0 : Math.min(1, t * 4); if (a.type === 'gordijn') return; m5.multiplyMatrices(a.P0, m4).decompose(v, q, w); d.lijf.setNextKinematicTranslation(v); d.lijf.setNextKinematicRotation(q);
  }
  toon(d) { d.group.matrix.copy(d.M); d.group.matrixWorld.copy(d.M); for (const m of d.meshes) m.matrixWorldNeedsUpdate = true; d.group.updateMatrixWorld(true); d.vers = true; }
  wek(d, marge = .03) { const b = d.box.clone().applyMatrix4(d.M).expandByScalar(marge); for (const k of this.ding) { if (!k.p || k === d || k.act.hangt || k.schom || k.op || this.wakker.has(k) || k.p.distanceToSquared(d.p || d.c) > 9) continue; if (k.box.clone().applyMatrix4(k.M).intersectsBox(b)) this.maakLos(k); } }
  maakLos(d) { if (d.baas) return; this.net?.raakt(d); d.duur = 0; d.schom = 0; d.act.hangt = false; d.stil = 0; if (!d.lijf.isDynamic()) d.lijf.setBodyType(RAPIER.RigidBodyType.Dynamic, true); d.lijf.wakeUp(); this.wakker.add(d); }
  los(d) { this.maakLos(d); this.wek(d); }
  vastzetten(d) { d.lijf.setBodyType(RAPIER.RigidBodyType.Fixed, false); d.stil = 0; this.wakker.delete(d); if (this.world.maanramen.has(d.kamer)) this.maanVuil = .05; }
  pak(d) { if (!this.mag(d)) return; this.los(d); this.net?.eis(d, 1); this.vast = d; d.lijf.setGravityScale(0, true); d.lijf.setAngularDamping(6); for (const c of d.col) c.setCollisionGroups(groep(LOS, 0)); d.los = this.t + .4; d.houQ = this.camera.quaternion.clone().invert().multiply(d.q); const e = new THREE.Euler().setFromQuaternion(d.houQ, 'YXZ'); d.houYaw = new THREE.Quaternion().setFromAxisAngle(v.set(0, 1, 0), -this.player.yaw).multiply(d.q); d.ver = klem(.42 + Math.max(d.maat.x, d.maat.y, d.maat.z) * .75, .5, 1.15); this.klink('pak', d.p.toArray()); this.maanVuil = .3; }
  laatLos(zwaai) { const d = this.vast; if (!d) return; this.vast = null; if (d.los) { d.los = 0; for (const c of d.col) c.setCollisionGroups(groep(LOS, VAST | LOS | DEUR)); } d.lijf.setGravityScale(1, true); d.lijf.setAngularDamping(.5); d.gooier = 0; d.gegooid = this.t; const b = d.lijf.linvel(); if (!Number.isFinite(b.x + b.y + b.z)) b.x = b.y = b.z = 0; if (zwaai) { // loslaten tijdens een zwaai: het ding vliegt mee, lichte dingen verder dan zware
      const v = Math.hypot(b.x, b.y, b.z), max = klem(11 / Math.sqrt(Math.max(.4, d.act.massa || 1)), 2.5, 11), k = v > max ? max / v : 1, p = Number.isFinite((this.player.vel?.x || 0) + (this.player.vel?.z || 0)) ? this.player.vel || { x: 0, z: 0 } : { x: 0, z: 0 }; d.lijf.setLinvel({ x: b.x * k + (p.x || 0) * .6, y: b.y * k, z: b.z * k + (p.z || 0) * .6 }, true); if (v > 2.5) { this.player.audio?.gooi(); this.net?.geluid('gooi', d.p.toArray()); } }
    else d.lijf.setLinvel({ x: b.x * .4, y: Math.min(0, b.y * .4), z: b.z * .4 }, true); d.vrij = this.t + .5; return d; }
  gooi() { const d = this.laatLos(); if (!d) return; const k = this.camera.getWorldDirection(new THREE.Vector3()), s = klem(6.5 / Math.sqrt(Math.max(.5, d.act.massa || 1)), 1.6, 7); d.lijf.setLinvel({ x: k.x * s, y: k.y * s + 1.1, z: k.z * s }, true); d.lijf.setAngvel({ x: (Math.random() - .5) * 7, y: (Math.random() - .5) * 5, z: (Math.random() - .5) * 7 }, true); this.player.audio?.gooi(); this.net?.geluid('gooi', d.p.toArray()); }
  stoot(d, p) { // een duw op de plek waar je kijkt; zware dingen hoog genoeg om te kantelen
    if (!this.mag(d)) return; this.los(d); this.net?.eis(d, 0); const a = d.act, k = this.camera.getWorldDirection(new THREE.Vector3()); k.y = 0; k.normalize(); const ms = a.massa || 1, top = d.box.clone().applyMatrix4(d.M).max.y; if (a.groot) { const br = Math.max(.15, (Math.abs(k.x) * d.maat.x + Math.abs(k.z) * d.maat.z) / 2), h = d.maat.y, s = klem(Math.sqrt(2 * 9.81 * (Math.hypot(br, h / 2) - h / 2)) * 1.7, 1.1, 4); d.lijf.applyImpulse({ x: k.x * ms * s * .45, y: 0, z: k.z * ms * s * .45 }, true); const w0 = s / Math.hypot(br, h / 2); d.lijf.setAngvel({ x: k.z * w0 * 1.25, y: (Math.random() - .5) * .6, z: -k.x * w0 * 1.25 }, true); d.lijf.setLinvel({ x: k.x * w0 * h * .5, y: w0 * br * .5, z: k.z * w0 * h * .5 }, true); }
    else { const s = 1.9; d.lijf.applyImpulseAtPoint({ x: k.x * ms * s, y: ms * .35, z: k.z * ms * s }, { x: d.p.x, y: Math.min(top, d.p.y + d.maat.y * .3), z: d.p.z }, true); } this.klink('klap', p, .3, d.stof, ms);
  }
  rechtop(d) { if (!this.mag(d)) return; this.los(d); this.net?.eis(d, 0); d.lijf.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); v.set(0, 0, 1).applyQuaternion(d.q); const yaw = Math.atan2(v.x, v.z), h = floorAt(d.p.x, d.p.z, d.p.y - .3, 1) ?? ROOMS[d.kamer].y; d.op = { t: 0, p0: d.p.clone(), q0: d.q.clone(), p1: new THREE.Vector3(d.p.x, h + d.maat.y / 2 + .004 + (d.box.min.y - ROOMS[d.room].y > .02 ? 0 : 0), d.p.z), q1: new THREE.Quaternion().setFromAxisAngle(w.set(0, 1, 0), yaw) }; this.player.audio?.pak(d.p.toArray()); }
  zit(a, p) {
    const d0 = a.d; const los = a.type === 'los', P = los ? a.d.M.clone().multiply(a.P0) : a.plek, S = a.zit.map(([x, h, z], i) => Object.assign(new THREE.Vector3(x, h, z).applyMatrix4(P), { i })).filter(s => !this.net?.bezet(a.id + ':' + s.i)), s = S.sort((b, c) => Math.hypot(b.x - p[0], b.z - p[2]) - Math.hypot(c.x - p[0], c.z - p[2]))[0], k = new THREE.Vector3(0, 0, 1).transformDirection(P), yaw = Math.atan2(-k.x, -k.z), vloer = floorAt(this.player.pos.x, this.player.pos.z, this.player.pos.y, 1) ?? ROOMS[a.room].y;
    if (!s) return this.net?.melding('Hier zit al iemand', 2); if (los && d0?.baasVast) return; if (los) { a.d.schom = 0; this.wakker.add(a.d); } const o = this.player.pos.clone(); this.player.gaZitten({ x: s.x + k.x * .08, z: s.z + k.z * .08, h: a.plat ? s.y - .42 : s.y, yaw, vloer, op: o, plat: a.plat, d: los ? a.d : null, a, basis: los ? a.d.M.clone() : null, sleutel: a.id + ':' + s.i }); if (a.schommel) { a.d.schom = .07; if (a.d.lijf.isDynamic()) a.d.lijf.setBodyType(RAPIER.RigidBodyType.Fixed, true); a.d.schomM = a.d.M.clone(); } this.klink('zit', p, /bank|fauteuil|bed/i.test(a.naam || '') ? 0 : 1);
  }

  duwen() { for (const d of this.ding) if (d.duw && this.t - d.duw < .05 && d.act.groot && !d.schom && !d.op && !d.baas && !this.net?.zitOp(d)) { this.maakLos(d); const s = this.player, k = new THREE.Vector3(d.p.x - s.pos.x, 0, d.p.z - s.pos.z).normalize(), ms = d.act.massa || 5, l = d.lijf.linvel(); if (Math.hypot(l.x, l.z) < .45) d.lijf.applyImpulse({ x: k.x * ms * .16, y: 0, z: k.z * ms * .16 }, true); } }
  // laat alles één keer echt neerkomen; de uitkomst wordt in het huis ingebouwd (assets/rust.json)
  rusten() { for (const d of this.ding) if (d.p && !d.act.hangt && !d.act.spook) this.maakLos(d); for (let i = 0; i < 420; i++) this.W.step(); const uit = {}; let log = ''; for (const d of this.ding) if (d.p && !d.act.hangt && !d.act.spook) { const p = d.lijf.translation(), r = d.lijf.rotation(); d.M.compose(v.set(p.x, p.y, p.z), q.set(r.x, r.y, r.z, r.w), EEN).multiply(m4.makeTranslation(-d.c.x, -d.c.y, -d.c.z)); if (Math.hypot(p.x - d.c.x, p.z - d.c.z) > .6 || Math.abs(p.y - d.c.y) > .75) { log += `VERKEERD ${d.act.naam}@${d.room} van ${d.c.toArray().map(x => x.toFixed(2))} naar ${[p.x, p.y, p.z].map(x => x.toFixed(2))}\n`; continue; } uit[d.act.id] = { n: d.act.naam, m: d.M.elements.map(x => +x.toFixed(5)) }; const ver = Math.hypot(p.x - d.c.x, p.y - d.c.y, p.z - d.c.z), kan = Math.acos(klem(1 - 2 * (r.x * r.x + r.z * r.z), -1, 1)) * 57.3; if (ver > .06 || kan > 8) log += `${d.act.naam}@${d.room} van ${d.c.toArray().map(x => x.toFixed(2))} naar ${[p.x, p.y, p.z].map(x => x.toFixed(2))} kantel ${kan.toFixed(0)}\n`; } return [uit, log]; }
  // ---- zaklamp ----
  zaklamp(aan) { if (aan && performance.now() < (this.zakStuk || 0)) { this.player.audio?.knop(null); return; } this.zak = aan; this.player.audio?.knop(null); shared.zakOn.value = aan ? 1 : 0; this.world.zak.intensity = aan ? 15 : 0; this.zakRicht = null; }
  zakGloed() { return this.zak ? .16 : 0; }

  // ---- elk beeld ----
  update(dt, t) { this.dtNu = dt;
    this.t += dt; const { world, player, camera } = this, g = player.audio; if (g) { camera.updateMatrixWorld(); g.luister(camera); } if (this.eSinds && !this.eKlaar && performance.now() - this.eSinds > 330 && !(this.tikken && !this.punten?.prog)) { this.eKlaar = true; if (!this.tikken) this.houd(); }
    // deuren, kasten en lades
    for (const d of this.draait) {
      const a = d.act, duur = a.deur ? 1.25 : a.type === 'gordijn' ? 1.1 : a.type === 'schuif' ? .5 : .7; d.snel = Math.min(1, d.snel + dt * 4); const oud = d.t, r = Math.sign(d.doel - d.t), eind = Math.abs(d.doel - d.t), rem = klem(eind * 5 + .12, .12, 1); d.t = r > 0 ? Math.min(d.doel, d.t + dt / duur * 1.5 * d.snel * rem) : Math.max(d.doel, d.t - dt / duur * 1.5 * d.snel * rem); this.zetStand(d);
      if (a.deur && this.raakt(d, player.pos.x, player.pos.z, player.pos.y, STRAAL + .03) && !this.duwWeg(d)) { d.t = oud; d.snel = 0; this.zetStand(d); } if (a.deur) world.openheid[a.deur] = Math.max(...this.deuren[a.deur].map(k => Math.sin(Math.min(1, k.t) * 1.571)));
      if (a.deur) this.wekBij(d); if (d.t === d.doel) { this.draait.delete(d); if (!d.doel && g) { if (a.deur) g.dicht(d.c.toArray()); else if (a.type === 'draai') g.klap(d.c.toArray(), .35, 'hout', 2); } if (a.deur && this.deuren[a.deur][0] !== d) continue; if (a.type === 'gordijn' || a.deur) this.maanVuil = Math.max(this.maanVuil, .01); }
    }
    // speler als duwend lichaam
    const pp = player.pos; this.lijf.setNextKinematicTranslation({ x: pp.x, y: player.zit ? 60 : pp.y + .83, z: pp.z });
    if (player.speed > .05) for (const d of this.ding) if (d.p && !d.act.groot && !d.act.hangt && !this.wakker.has(d) && d !== this.vast) { const x = d.p.x - pp.x, z = d.p.z - pp.z, r = STRAAL + .06 + d.maat.x / 2 + d.maat.z / 2; if (x * x + z * z < r * r && d.p.y > pp.y - .05 && d.p.y - d.maat.y / 2 < pp.y + 1.5) { const b = d.box.clone().applyMatrix4(d.M), dx = pp.x - klem(pp.x, b.min.x, b.max.x), dz = pp.z - klem(pp.z, b.min.z, b.max.z); if (dx * dx + dz * dz < (STRAAL + .02) ** 2) this.los(d); } }
    // vastgehouden voorwerp volgt je blik
    if (this.vast) { const d = this.vast, b = d.lijf; if (d.los && this.t > d.los) { d.los = 0; for (const c of d.col) c.setCollisionGroups(groep(LOS, VAST | LOS | DEUR)); } camera.getWorldDirection(v); const o = camera.position, rechts = w.setFromMatrixColumn(camera.matrixWorld, 0); const hit = this.straal(o, v, d.ver + .1, b), ver = hit ? Math.max(.3, hit.t - .08) : d.ver; const X = o.x + v.x * ver + rechts.x * .1, Y = o.y + v.y * ver - .13, Z = o.z + v.z * ver + rechts.z * .1; const p = b.translation(), k = 14; let x = (X - p.x) * k, y = (Y - p.y) * k, z = (Z - p.z) * k; const l = Math.hypot(x, y, z), mx = 7; if (l > mx) { x *= mx / l; y *= mx / l; z *= mx / l; } if (!d.los && Math.hypot(X - p.x, Y - p.y, Z - p.z) > 1.6) this.laatLos(); else { b.setLinvel({ x, y, z }, true); q.setFromAxisAngle(w.set(0, 1, 0), player.yaw).multiply(d.houYaw); const e = q.multiply(d.q.clone().invert()); if (e.w < 0) e.set(-e.x, -e.y, -e.z, -e.w); b.setAngvel({ x: e.x * 16, y: e.y * 16, z: e.z * 16 }, true); this.wakker.add(d); } }
    this.duwen();
    // schommelstoelen
    for (const d of this.ding) if (d.schom) this.schommel(d, dt);
    // natuurkunde
    this.rest = Math.min(.05, this.rest + dt); let stap = 0; const bezig = this.wakker.size || this.extern.size || this.draait.size || player.speed > .05; while (this.rest >= 1 / 60) { this.rest -= 1 / 60; if (bezig) { for (const d of this.wakker) if (d.lijf.isDynamic()) { const l = d.lijf.linvel(); d.vOud.set(l.x, l.y, l.z); } this.W.step(); stap++; this.na(); } }
    for (const d of this.wakker) this.volg(d, dt); this.volgExtern(dt);
    if (this.maanVuil > 0 && (this.maanVuil -= dt) <= 0) { this.maanVuil = 0; world.maanSchaduw(); }
    this.lampen(t, dt); if (player.zit) { const z = player.zit; if (z.d && z.basis && z.a.schommel) { const k = new THREE.Matrix4().copy(z.d.M).multiply(m4.copy(z.basis).invert()); z.x0 ??= z.x; z.z0 ??= z.z; z.h0 ??= z.h; v.set(z.x0, z.h0, z.z0).applyMatrix4(k); z.x = v.x; z.z = v.z; z.h = v.y; } }
    // tekst op het scherm
    const f = player.locked ? this.richt() : null, T = this.tekst(f), s = T ? T.join('|') : ''; if (s !== this.hint) { this.hint = s; const h = $('hint'); if (h) { h.replaceChildren(); if (T) for (let i = 0; i < T.length; i += 2) { const a = document.createElement('kbd'), b = document.createElement('span'); a.textContent = T[i]; b.textContent = T[i + 1]; h.append(a, b); } h.classList.toggle('aan', !!T); $('punt')?.classList.toggle('raak', !!f); } }
    this.kijkt = f; this.water(dt, t); this.zakUpdate(dt);
  }
  wekBij(d) { const b = d.box.clone().applyMatrix4(d.M).expandByScalar(.05); for (const k of this.ding) if (k.p && !k.act.hangt && !k.schom && !this.wakker.has(k) && Math.abs(k.p.x - d.c.x) < 2.5 && Math.abs(k.p.z - d.c.z) < 2.5 && b.intersectsBox(k.box.clone().applyMatrix4(k.M))) this.maakLos(k); }
  na() { // geluid van botsingen: plotse verandering van snelheid
    for (const d of this.wakker) { if (!d.lijf.isDynamic() || d === this.vast) continue; const l = d.lijf.linvel(), dv = Math.hypot(l.x - d.vOud.x, l.y - d.vOud.y + .1635, l.z - d.vOud.z); if (dv > .55 && this.t - (d.klap || 0) > .09) { d.klap = this.t; this.klink('klap', d.p.toArray(), dv / (d.act.groot ? 2.4 : 4.5), d.stof, d.act.massa || 1); this.opd?.botst(d, dv); if (dv > 1.3) for (const k of this.ding) if (k.act.hangt && k.act.type === 'los' && k.p.distanceTo(d.p) < .5 + k.maat.length() / 3) this.los(k); } }
    this.gezond(); this.raakSpelers(); this.sleepUpdate(this.dtNu || 1 / 60);
  }
  volg(d, dt) { // stand uit de natuurkunde naar het beeld
    if (d.op) { const o = d.op; o.t = Math.min(1, o.t + dt / .75); const s = zacht(o.t); v.lerpVectors(o.p0, o.p1, s); v.y += Math.sin(s * Math.PI) * .12; d.lijf.setTranslation(v, true); d.lijf.setRotation(q.slerpQuaternions(o.q0, o.q1, s), true); if (o.t === 1) { d.op = null; d.lijf.setBodyType(RAPIER.RigidBodyType.Dynamic, true); d.lijf.setLinvel({ x: 0, y: 0, z: 0 }, true); d.lijf.setAngvel({ x: 0, y: 0, z: 0 }, true); this.klink('klap', d.p.toArray(), .3, d.stof, 8); } }
    const p = d.lijf.translation(), r = d.lijf.rotation(); if (p.y < -2.75 || p.y > 9.8 || p.z > 10 || (p.z < -.3 ? p.x < -9 || p.x > 23 || p.z < -30 || p.y < -1.8 : p.x < 0 || p.x > 13) || !isFinite(p.x)) { if (this.vast === d) this.laatLos(); d.lijf.setTranslation(d.c, true); d.lijf.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); d.lijf.setLinvel({ x: 0, y: 0, z: 0 }, true); d.lijf.setAngvel({ x: 0, y: 0, z: 0 }, true); return; }
    d.p.set(p.x, p.y, p.z); d.q.set(r.x, r.y, r.z, r.w); this.beeld(d);
    if (d !== this.vast && d.vrij && this.t > d.vrij && Math.hypot(p.x - this.player.pos.x, p.z - this.player.pos.z) > STRAAL + .1) { d.vrij = 0; for (const c of d.col) c.setCollisionGroups(groep(LOS, VAST | LOS | SPELER | DEUR)); }
    if (d === this.vast || d.op) return; const l = d.lijf.linvel(), an = d.lijf.angvel(), sn = Math.hypot(l.x, l.y, l.z); d.duur = sn > .4 ? 0 : (d.duur || 0) + dt; const soepel = 1 + Math.max(0, d.duur - 2) * .8; d.stil = sn < .035 * soepel && Math.hypot(an.x, an.y, an.z) < .12 * soepel ? d.stil + dt : 0; /* trilt het na, dan steeds sneller tevreden */ if (sn > .25) this.wek(d, .035); if (d.lijf.isSleeping() || d.stil > .7) return this.vastzetten(d);
  }
  beeld(d) { const p = d.p; d.M.compose(d.p, d.q, EEN).multiply(m4.makeTranslation(-d.c.x, -d.c.y, -d.c.z)); d.mv = Math.max(d.mv, Math.min(1, d.p.distanceTo(d.c) * 22 + (1 - Math.abs(d.q.w)) * 30)); this.toon(d); const k = roomAt(p.x, p.y, p.z); if (k !== d.kamer) { d.kamer = k; d.vis = [k]; for (const m of d.mats) m.envMap = this.world.env[k].e; }
    if (d.ci !== undefined) { const h = this.straal({ x: p.x, y: p.y, z: p.z }, { x: 0, y: -1, z: 0 }, 1.5, d.lijf), b = d.box.clone().applyMatrix4(d.M), hoog = h ? b.min.y - (p.y - h.t) : 9, rond = v.set(0, 1, 0).applyQuaternion(d.q).y < .985; this.world.contact.zet(d, d.M, h ? p.y - h.t + .002 : 0, rond, hoog < .07); }
  }
  schommel(d, dt) { // rolt over de gebogen poten; het middelpunt van die boog zit op hoogte R
    const R = 1.05, a = d.act; d.fase = (d.fase || 0) + dt * 2.15; d.schomA = (d.schomA || 0) + (d.schom - (d.schomA || 0)) * dt * .5; const h = Math.sin(d.fase) * d.schomA, P = (d.schomM || (d.schomM = d.M.clone())).clone().multiply(a.P0), T = new M4().makeTranslation(0, 0, h * R).multiply(new M4().makeTranslation(0, R, 0)).multiply(new M4().makeRotationX(h)).multiply(new M4().makeTranslation(0, -R, 0)); d.M.copy(P).multiply(T).multiply(a.P0.clone().invert());
    m4.copy(d.M).multiply(m5.makeTranslation(d.c.x, d.c.y, d.c.z)).decompose(d.p, d.q, w); d.lijf.setTranslation(d.p, false); d.lijf.setRotation(d.q, false); d.mv = Math.max(d.mv, Math.min(1, Math.abs(h) * 8)); this.toon(d); const ver = d.p.distanceTo(this.player.pos); if (this.player.audio && ver < 7 && Math.cos(d.fase) * (d.cosOud || 0) < 0) this.player.audio.kraak(d.p.toArray(), .45, .05, .7 + Math.random() * .2); d.cosOud = Math.cos(d.fase);
    if (a.spook && !(this.player.zit?.d === d) && ver < 1.5) d.schom = Math.max(0, d.schom - dt * .05) || .0001; else if (!a.spook && this.player.zit?.d !== d) { d.schom *= 1 - dt * .9; if (d.schom < .004) { d.schom = 0; d.lijf.setBodyType(RAPIER.RigidBodyType.Dynamic, true); } }
  }
  lampen(t, dt) {
    const { world } = this; for (const r in world.lampen) { const l = world.lampen[r], f = l.fl, vl = l.kl[2] < .25; let n = 1; l.s ??= r.charCodeAt(0) * 1.7 + r.charCodeAt(1);
      if (vl) n = 1 - f * .35 * (.5 + .5 * Math.sin(t * 7.1 + l.s) * Math.sin(t * 4.3 + l.s * 2)) - f * .12 * Math.sin(t * 13 + l.s); // kaars: rustig deinen
      else if (f > .03) { if (t > (l.dip || 0)) { l.dip = t + (1.2 + Math.random() * 14) / (f * 2 + .3); l.diep = .25 + Math.random() * .6 * Math.min(1, f * 1.6); l.dv = t; l.dd = .12 + Math.random() * .4 * f; } const x = (t - (l.dv ?? -9)) / (l.dd || .1); n = x < 1 ? 1 - l.diep * Math.sin(x * Math.PI) : 1 - .02 * f; } // versleten lamp: af en toe een zachte inzinking
      if (this.stroom === 0 && !vl) n = 0; else if (!vl && t < (this.flikker || 0)) n *= Math.random() < .55 ? 1 : .04; const doel = l.vast * n; l.niveau += (doel - l.niveau) * (dt > .5 ? 1 : 1 - Math.exp(-dt * (vl ? 9 : 16))); if (l.niveau < .001) l.niveau = 0; } world.kleuren(false);
  }
  // licht op losse dingen; alleen voor wat je kunt zien
  licht(zie, alles) {
    for (const d of this.ding) { if (!alles && !d.vis.some(r => zie.has(r))) continue; const C = (d.cube ??= new Float32Array(18)); if (d.mv > 0 && (alles || d.vers || ((this.tel = (this.tel || 0) + 1) % 4) === 0)) { v.copy(d.c).applyMatrix4(d.M); this.world.lichtOp(v.x, v.y, v.z, C, d.act.deur ? (d.t > .3 ? d.act.kant : d.kamer) : d.kamer); }
      for (const r in d.U) { const U = d.U[r], k = d.p ? d.kamer : r; neemOver(U, this.world.roomU[k]); U.mv.value = d.mv; if (d.act.type === 'gordijn') U.zon.value = 0; if (d.mv > 0) for (let i = 0; i < 6; i++) U.cube.value[i].set(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]); } d.vers = false; }
  }
  zakUpdate(dt) {
    const z = this.world.zak, c = this.camera, kP = shared.kaatsP.value, kC = shared.kaatsC.value; kC.set(0, 0, 0);
    if (this.zak) { c.getWorldDirection(v); this.zakRicht ??= v.clone(); this.zakRicht.lerp(v, 1 - Math.exp(-dt * 13)).normalize(); const r = w.setFromMatrixColumn(c.matrixWorld, 0); z.position.copy(c.position).addScaledVector(r, .16); z.position.y -= .16; z.target.position.copy(z.position).addScaledVector(this.zakRicht, 3).addScaledVector(r, -.12); z.target.updateMatrixWorld(); z.updateMatrixWorld(); z.shadow.needsUpdate = true; const h = this.straal(z.position, this.zakRicht, 12, this.vast?.lijf); if (h) { kP.copy(z.position).addScaledVector(this.zakRicht, h.t - .05); shared.kaatsN.value.set(h.n.x, h.n.y, h.n.z); kC.set(1, .9, .74).multiplyScalar(.55 / (1 + h.t * .12)); } }
    else if (this.tvAan) { const t = this.t, n = .5 + .3 * Math.sin(t * 9) * Math.sin(t * 5.3) + .12 * Math.sin(t * 17); kP.copy(this.tvP); shared.kaatsN.value.copy(this.tvN); kC.set(.5, .62, .8).multiplyScalar(.32 * n); }
    if (this.tvVlak) { this.tvVlak.visible = !!this.tvAan; this.tvVlak.material.uniforms.t.value = this.t; }
  }
  maakWater() { for (const a of this.world.house.acts) if (a.type === 'kraan') { const [x, y, z] = a.straal, h = this.straal({ x, y: y - .02, z }, { x: 0, y: -1, z: 0 }, 1.5), l = (h ? h.t : .3) + .02, g = new THREE.CylinderGeometry(.0052, .0036, l, 10, 12, true); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, lamp: this.world.roomU[a.room].lamp }, vertexShader: 'varying vec3 n,p; uniform float t; void main(){ p=position; vec3 q=position; q.xz*=1.+.22*sin(position.y*90.+t*40.)*sin(position.y*37.+t*23.); n=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }', fragmentShader: 'varying vec3 n,p; uniform vec3 lamp; uniform float t; void main(){ float f=pow(1.-abs(normalize(n).z),2.); float g=pow(max(0.,sin(p.y*130.+t*70.)),12.); gl_FragColor=vec4(lamp*(.1+.5*f+.5*g),.18+.5*f); }' })); m.position.set(x, y - l / 2, z); m.visible = false; m.renderOrder = 6; a.water = m; this.world.groups[a.room].add(m); } }
  water(dt, t) { for (const a of this.stops.keys()) if (a.water) a.water.material.uniforms.t.value = t % 60; }
  maakTv() { const a = this.world.house.acts.find(a => a.type === 'tv'); if (!a) return; const b = a.box, y = b.min.y + (b.max.y - b.min.y) * .5; // beeldbuis: ruis op het glas
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.335, .262, 12, 10), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; vec3 p=position; vec2 c=uv*2.-1.; p.z-=dot(c,c)*.012; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'varying vec2 u; uniform float t; float h(vec2 p){ p=fract(p*vec2(443.9,397.3)); p+=dot(p,p+19.2); return fract(p.x*p.y); } void main(){ vec2 c=u*2.-1.; float f=floor(t*24.); vec2 g=floor(u*vec2(230.,180.)); float n=h(g*.0117+f*.37); n=mix(n,h(vec2(g.y*.031,f*.13)),.18); float band=.75+.35*smoothstep(.0,.16,abs(fract(u.y+t*.21)-.5)); float e=smoothstep(1.,.86,pow(pow(abs(c.x),5.)+pow(abs(c.y),5.),.2)); gl_FragColor=vec4(vec3(.62,.75,.95)*n*n*band*1.7,e); }' }));
    m.position.set(b.min.x - .004, y, (b.min.z + b.max.z) / 2 - .075); m.rotation.y = -Math.PI / 2; m.renderOrder = 6; m.visible = false; this.tvVlak = m; this.tvP = new THREE.Vector3(b.min.x - .12, y, m.position.z); this.tvN = new THREE.Vector3(-1, 0, 0); this.world.groups[a.room].add(m); }
}
const TEKST = {
  licht: () => 'Lamp', zit: () => 'Gaan zitten', raam: () => 'Raam proberen', slot: () => 'Voordeur proberen', klok: () => 'Klok laten slaan', tv: aan => aan ? 'Televisie uit' : 'Televisie aan', radio: aan => aan ? 'Radio uit' : 'Radio aan', muziek: (s, a) => a.naam + ' aanslaan', kraan: aan => aan ? 'Kraan dichtdraaien' : 'Kraan opendraaien', bad: () => 'In bad gaan zitten', spoelen: () => 'Doorspoelen', ketel: () => 'Op de ketel kloppen',
};

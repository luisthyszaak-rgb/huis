// Effecten: vonken, rook, stof, donker monsterbloed, stroombogen die echt flikkeren, flitsen die de kamer even verlichten, en een schok in je beeld.
import * as THREE from 'three';
import { shared } from './shading.js';

const PUNT_VS = `attribute vec4 kl; attribute float grootte; varying vec4 vK; uniform float schaal;
void main(){ vK=kl; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=grootte*schaal/max(.05,-mv.z); gl_Position=projectionMatrix*mv; }`;
const PUNT_FS = `varying vec4 vK; uniform float zacht; void main(){ vec2 c=gl_PointCoord*2.-1.; float d=dot(c,c); if(d>1.) discard; float a=zacht>.5?(1.-d)*(1.-d):smoothstep(1.,.2,d); gl_FragColor=vec4(vK.rgb,vK.a*a); }`;
const LINT_VS = `attribute vec4 kl; varying vec4 vK; attribute float zij; varying float vZ; void main(){ vK=kl; vZ=zij; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const LINT_FS = `varying vec4 vK; varying float vZ; void main(){ float a=1.-abs(vZ); a=a*a; gl_FragColor=vec4(vK.rgb*(.6+1.4*a*a),vK.a*a); }`;
const V = () => new THREE.Vector3(), klem = (x, a, b) => Math.max(a, Math.min(b, x));

// een wolk losse deeltjes; add = optellend licht (vonken, vuur), anders gewone mengkleur (rook, bloed)
class Wolk {
  constructor(scene, n, add) {
    this.n = n; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.k = new Float32Array(n * 4); this.s = new Float32Array(n); this.L = new Float32Array(n); this.L0 = new Float32Array(n); this.g = new Float32Array(n); this.gr = new Float32Array(n); this.kl0 = new Float32Array(n * 4); this.i = 0;
    const geo = this.geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('kl', new THREE.BufferAttribute(this.k, 4).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('grootte', new THREE.BufferAttribute(this.s, 1).setUsage(THREE.DynamicDrawUsage));
    this.u = { schaal: { value: 400 }, zacht: { value: add ? 0 : 1 } };
    this.pts = new THREE.Points(geo, new THREE.ShaderMaterial({ vertexShader: PUNT_VS, fragmentShader: PUNT_FS, uniforms: this.u, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 7; scene.add(this.pts); this.actief = 0;
  }
  // één deeltje: plek, snelheid, kleur [r,g,b,a], grootte (m), leven (s), zwaartekracht (1 = vallen), groei per seconde
  zet(p, v, k, s, L, g = 1, gr = 0) { const i = this.i = (this.i + 1) % this.n, j = i * 3, q = i * 4; this.p[j] = p.x; this.p[j + 1] = p.y; this.p[j + 2] = p.z; this.v[j] = v.x; this.v[j + 1] = v.y; this.v[j + 2] = v.z; for (let c = 0; c < 4; c++) this.kl0[q + c] = this.k[q + c] = k[c]; this.s[i] = s; this.L[i] = this.L0[i] = L; this.g[i] = g; this.gr[i] = gr; this.actief = 3; }
  update(dt) {
    if (this.actief <= 0) return; let leeft = false;
    for (let i = 0; i < this.n; i++) { if (this.L[i] <= 0) continue; leeft = true; const j = i * 3, q = i * 4; this.L[i] -= dt; const t = Math.max(0, this.L[i] / this.L0[i]);
      this.v[j + 1] -= 9.8 * this.g[i] * dt; const sl = this.g[i] < .2 ? Math.exp(-dt * 2.2) : Math.exp(-dt * .6); this.v[j] *= sl; this.v[j + 2] *= sl; if (this.g[i] < .2) this.v[j + 1] *= sl;
      this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt;
      if (this.vloer !== undefined && this.p[j + 1] < this.vloer && this.v[j + 1] < 0) { this.p[j + 1] = this.vloer; this.v[j + 1] *= -.3; this.v[j] *= .5; this.v[j + 2] *= .5; }
      this.s[i] += this.gr[i] * dt; this.k[q + 3] = this.kl0[q + 3] * (this.add === false ? t : t * t); if (this.L[i] <= 0) this.k[q + 3] = 0; }
    if (!leeft) this.actief--; for (const a of ['position', 'kl', 'grootte']) this.geo.attributes[a].needsUpdate = true;
  }
}

// een stroomboog: een kartelig lint tussen twee punten dat steeds opnieuw springt, met zijtakjes
class Boog {
  constructor(scene, n = 14) {
    this.n = n; const m = n * 2; this.P = new Float32Array(m * 3); this.K = new Float32Array(m * 4); this.Z = new Float32Array(m); for (let i = 0; i < m; i++) this.Z[i] = i % 2 ? 1 : -1; const I = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('kl', new THREE.BufferAttribute(this.K, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('zij', new THREE.BufferAttribute(this.Z, 1)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: LINT_VS, fragmentShader: LINT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false; scene.add(this.mesh); this.L = 0; this.a = V(); this.b = V();
  }
  start(a, b, o) { this.a.copy(a); this.b.copy(b); this.L = o.leven ?? .2; this.dik = o.dik ?? .012; this.kar = o.kar ?? .12; this.kl = o.kleur ?? [.55, .75, 1.6]; this.sterk = o.sterk ?? 1; this.volg = o.volg || null; this.tik = 0; this.mesh.visible = true; }
  update(dt, cam) {
    if (this.L <= 0) { this.mesh.visible = false; return; } this.L -= dt; if (this.volg) { const r = this.volg(); if (r) { this.a.copy(r[0]); this.b.copy(r[1]); } } if ((this.tik -= dt) > 0 && this.L > 0) return; this.tik = .028 + Math.random() * .03;
    const n = this.n, d = V().subVectors(this.b, this.a), l = d.length(), u = V(), w = V(), c = V(), z = V(), oog = cam.position; if (l < 1e-4) return; d.divideScalar(l); u.set(Math.abs(d.y) < .9 ? 0 : 1, Math.abs(d.y) < .9 ? 1 : 0, 0).cross(d).normalize(); w.crossVectors(d, u);
    let ox = 0, oy = 0; const fl = .55 + Math.random() * .9;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), env = Math.sin(t * Math.PI); ox = ox * .45 + (Math.random() - .5) * this.kar * l * .5; oy = oy * .45 + (Math.random() - .5) * this.kar * l * .5; c.copy(this.a).addScaledVector(d, t * l).addScaledVector(u, ox * env * 2).addScaledVector(w, oy * env * 2);
      z.subVectors(oog, c).cross(d).normalize().multiplyScalar(this.dik * (.6 + Math.random() * .8)); const j = i * 6; this.P[j] = c.x + z.x; this.P[j + 1] = c.y + z.y; this.P[j + 2] = c.z + z.z; this.P[j + 3] = c.x - z.x; this.P[j + 4] = c.y - z.y; this.P[j + 5] = c.z - z.z;
      const a = this.sterk * fl * (this.L > 0 ? 1 : 0); for (const k of [i * 8, i * 8 + 4]) { this.K[k] = this.kl[0] * a; this.K[k + 1] = this.kl[1] * a; this.K[k + 2] = this.kl[2] * a; this.K[k + 3] = klem(a, 0, 1); } }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.kl.needsUpdate = true;
  }
}

// een draad (van het stroomgeweer of de harpoen): een doorhangende lijn
class Draad {
  constructor(scene, kleur = 0x222222) { this.n = 24; this.P = new Float32Array(this.n * 3); const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); this.lijn = new THREE.Line(g, new THREE.LineBasicMaterial({ color: kleur, transparent: true, opacity: .85 })); this.lijn.frustumCulled = false; this.lijn.visible = false; scene.add(this.lijn); }
  zet(a, b, zak = .06) { for (let i = 0; i < this.n; i++) { const t = i / (this.n - 1), j = i * 3; this.P[j] = a.x + (b.x - a.x) * t; this.P[j + 1] = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * zak; this.P[j + 2] = a.z + (b.z - a.z) * t; } this.geo.attributes.position.needsUpdate = true; this.lijn.visible = true; }
  punt(t, uit) { const i = Math.round(t * (this.n - 1)) * 3; return uit.set(this.P[i], this.P[i + 1], this.P[i + 2]); }
}

export class FX {
  constructor(scene, camera, renderer) {
    Object.assign(this, { scene, camera, renderer, t: 0, schok: 0, flitsen: [], expo: 1 }); this.vonk = new Wolk(scene, 700, true); this.rook = new Wolk(scene, 260, false); this.bogen = Array.from({ length: 24 }, () => new Boog(scene)); this.draden = []; this.kogels = [];
    this.vonk.add = true; this.rook.add = false;
  }
  draad(kleur) { const d = new Draad(this.scene, kleur); this.draden.push(d); return d; }
  boog(a, b, o = {}) { const B = this.bogen.find(x => x.L <= 0) || this.bogen[(this.bi = ((this.bi || 0) + 1) % this.bogen.length)]; B.start(a, b, o); return B; }
  // vonken die wegspatten en neerkomen (metaal, stroom)
  vonken(p, n, { kleur = [1.6, 1.0, .45], snel = 3, richt = null, leven = .5, grootte = .012, zwaar = 1 } = {}) { const v = V(), q = V(); for (let i = 0; i < n; i++) { v.set(Math.random() - .5, Math.random() * .8 - .2, Math.random() - .5).normalize().multiplyScalar(snel * (.3 + Math.random())); if (richt) v.addScaledVector(richt, snel * .8); this.vonk.zet(q.copy(p), v, [kleur[0], kleur[1], kleur[2], 1], grootte * (.6 + Math.random() * .8), leven * (.4 + Math.random() * .8), zwaar); } }
  stroomVonken(p, n = 8) { this.vonken(p, n, { kleur: [.8, 1.1, 2.2], snel: 2.4, leven: .35, grootte: .01 }); }
  // rook of stof: grijze pluimen die langzaam uitzetten
  pluim(p, n, { kleur = [.35, .33, .3, .35], snel = .5, richt = null, leven = 1.6, grootte = .12, groei = .35 } = {}) { const v = V(), q = V(); for (let i = 0; i < n; i++) { v.set(Math.random() - .5, Math.random() * .5, Math.random() - .5).multiplyScalar(snel); if (richt) v.addScaledVector(richt, snel * 1.5); this.rook.zet(q.copy(p).addScaledVector(v, .05), v, kleur, grootte * (.7 + Math.random() * .6), leven * (.6 + Math.random() * .7), -.03, groei); } }
  // donker, dik monsterbloed dat in druppels wegspat
  bloed(p, richt, n = 14) { const v = V(), q = V(); for (let i = 0; i < n; i++) { v.set(Math.random() - .5, Math.random() * .6, Math.random() - .5).multiplyScalar(1.6); if (richt) v.addScaledVector(richt, 1.4 + Math.random() * 1.5); this.rook.zet(q.copy(p), v, [.09, .05, .035, .95], .02 + Math.random() * .025, .5 + Math.random() * .5, 1, -.01); } }
  splinters(p, richt, stof = 'hout') { const k = stof === 'metaal' ? [.35, .33, .3, .9] : [.32, .22, .13, .9], v = V(), q = V(); for (let i = 0; i < 10; i++) { v.set(Math.random() - .5, Math.random() * .7, Math.random() - .5).multiplyScalar(2); if (richt) v.addScaledVector(richt, -1.2); this.rook.zet(q.copy(p), v, k, .012 + Math.random() * .01, .6, 1); } this.pluim(p, 3, { kleur: [.42, .4, .37, .22], grootte: .08, leven: 1, snel: .3 }); }
  // een korte felle lichtflits die muren en meubels echt verlicht (via het kaatslicht van het huis)
  flits(p, kleur, sterk, duur) { this.flitsen.push({ p: p.clone(), k: kleur, s: sterk, d: duur, t: 0 }); }
  schud(n) { this.schok = Math.min(1.2, this.schok + n); }
  // een snel kogeltje of pijltje dat je ziet vliegen; raak() als het iets raakt
  kogel(mesh, van, naar, snel, raak) { mesh.position.copy(van); mesh.lookAt(naar); this.scene.add(mesh); this.kogels.push({ mesh, van: van.clone(), naar: naar.clone(), l: van.distanceTo(naar), t: 0, snel, raak }); }
  update(dt) {
    this.t += dt; const h = this.renderer.domElement.height || 600; this.vonk.u.schaal.value = this.rook.u.schaal.value = h * .9;
    this.vonk.update(dt); this.rook.update(dt); for (const b of this.bogen) b.update(dt, this.camera);
    for (const k of [...this.kogels]) { k.t += dt * k.snel; const f = Math.min(1, k.t / k.l); k.mesh.position.lerpVectors(k.van, k.naar, f); if (f >= 1) { this.kogels.splice(this.kogels.indexOf(k), 1); k.raak?.(k.mesh); } }
    // flitsen: de felste telt; ze schrijven over het kaatslicht van de zaklamp heen
    let best = null, bs = 0; for (const f of [...this.flitsen]) { f.t += dt; if (f.t > f.d) { this.flitsen.splice(this.flitsen.indexOf(f), 1); continue; } const a = f.s * Math.pow(1 - f.t / f.d, 2) * (.75 + Math.random() * .5); if (a > bs) { bs = a; best = f; } }
    if (best) { shared.kaatsP.value.copy(best.p); shared.kaatsN.value.set(0, 0, 0); shared.kaatsC.value.set(best.k[0], best.k[1], best.k[2]).multiplyScalar(bs * 6); }
    // beeld schudt: kleine draaiing van de camera, na het bewegen van de speler
    if (this.schok > .001) { const s = this.schok * this.schok * .035, c = this.camera; c.rotateX((Math.random() - .5) * s); c.rotateY((Math.random() - .5) * s); c.rotateZ((Math.random() - .5) * s * 1.5); c.updateMatrixWorld(); this.schok *= Math.exp(-dt * 7); }
  }
}

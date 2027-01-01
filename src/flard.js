// Flarden: stukjes van wat Noor hier negen nachten geleden deed. Ze staat eerst als een bevroren schim in de kamer; raak je haar aan, dan speelt het zich om je heen opnieuw af.
// Elke flard in noor.js is een draaiboek (een generator). Wat het teruggeeft met yield is een aantal seconden, of een functie (dt) => klaar? Alles loopt op de speltijd, dus pauze is ook echt pauze.
import * as THREE from 'three';
import { Robot, OOG } from './robot.js';
import { Lijf as Luisteraar } from './monster.js';
import { SpinLijf } from './spin.js';
import { WezenLijf } from './wezens.js';
import { Bouw, Model, cil, cap, draai } from './vorm.js';
import { ROOMS, floorAt, roomAt } from './plan.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, klem = (x, a, b) => Math.max(a, Math.min(b, x)), hoek = a => Math.atan2(Math.sin(a), Math.cos(a)), naar = (v, d, dt, k) => v + (d - v) * (1 - Math.exp(-dt * k));

// Iets uit het verleden: lost op in vlekken, met een koude rand van licht. er = hoeveel ervan te zien is, gl = sterkte van de rand.
function verleden(m, u) {
  const oud = m.onBeforeCompile; m.onBeforeCompile = s => { oud(s); Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float er,gl,ft;').replace('#include <dithering_fragment>', `{ float fk=clamp((texture2D(vlek,vWp.xy*1.9+vec2(vWp.z*1.4,-ft*.05)).r*.65+texture2D(vlek,vWp.zy*6.3+ft*.03).g*.35-.28)/.44,0.,1.), fe=er*1.12-fk-smoothstep(.75,.3,length(vViewPosition))*1.2; if(fe<0.) discard;
 float fr=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.4), fb=smoothstep(.1,0.,fe)*step(er,.985); float fg=dot(gl_FragColor.rgb,vec3(.3,.59,.11)); gl_FragColor.rgb=mix(vec3(fg),gl_FragColor.rgb,.62)*.8+vec3(.5,.74,1.)*gl*(.05+fr*1.1+fb*1.6)*(.85+.15*sin(vWp.y*90.-ft*7.)); }
#include <dithering_fragment>`); };
  const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + '-flard'; m.needsUpdate = true;
}

// Spreken: een ketelstem die de klinkers van de zin echt langsgaat, zonder woorden. Geeft terug wanneer de mond open moet.
const KLINKER = { a: [760, 1250], e: [480, 1850], i: [330, 2250], o: [470, 860], u: [350, 1150] };
export function spreek(A, p, tekst, { hoog = 1, ver = 0, sterk = 1 } = {}) {
  const L = []; let t = .06; for (const w of tekst.toLowerCase().split(/[\s]+/)) { for (const k of w.match(/[aeiouy]+/g) || []) { L.push([t, .11 + Math.min(2, k.length - 1) * .04, k[0] === 'y' ? 'i' : k[0]]); t += .145 + Math.min(2, k.length - 1) * .035; } t += /[.!?…]/.test(w) ? .3 : /,/.test(w) ? .18 : .035; }
  if (A) { const c = A.c, u = A.plek(p, 1 + ver * 1.6), t0 = c.currentTime, vraag = /\?/.test(tekst); L.forEach(([a, d, k], i) => { const [f1, f2] = KLINKER[k], s = t0 + a, o = c.createOscillator(), m = c.createGain(), f = (205 + R() * 34 - i / L.length * 26 + (vraag && i > L.length - 3 ? 70 : 0)) * hoog; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.05, s); o.frequency.linearRampToValueAtTime(f * .95, s + d);
    m.gain.setValueAtTime(0, s); m.gain.linearRampToValueAtTime(.42 * sterk, s + .018); m.gain.setValueAtTime(.42 * sterk, s + d * .6); m.gain.linearRampToValueAtTime(0, s + d + .03); for (const [F, q, v] of [[f1, 6, 1.5], [f2, 9, .9], [2900, 5, .22]]) { const b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.frequency.value = F * (.9 + hoog * .1); b.Q.value = q; g.gain.value = v; o.connect(b).connect(g).connect(m); } m.connect(u); o.start(s); o.stop(s + d + .05); if (R() < .5) A.ruis(u, s - .025, .03, 5200, 3200, .07 * sterk, { type: 'bandpass', q: 1.5, aan: .004 }); }); }
  return { L, duur: t };
}

// wat Noor bij zich heeft
const DING = {
  pan: b => { b.zet(draai([[.001, 0], [.12, .004], [.135, .02], [.14, .11], [.146, .112]], 28), 'koper'); b.zet(cap(.012, .2), 'ijzer', 0, .1, .23, Math.PI / 2); },
  beker: b => { b.zet(draai([[.001, 0], [.034, .003], [.04, .05], [.043, .1], [.038, .1], [.034, .02], [.001, .015]], 22), 'porselein'); },
  knuppel: b => { b.zet(draai([[.001, 0], [.022, .004], [.022, .02], [.014, .04], [.015, .3], [.03, .56], [.034, .72], [.024, .77], [.001, .78]], 20), 'esdoorn'); },
};

class Wie { // iemand of iets in een flard
  constructor(F, x, z, y, graden = 0) { this.F = F; this.pos = V(x, y, z); this.yaw = this.lijfYaw = this.doelYaw = graden * Math.PI / 180; this.u = { er: { value: 0 }, gl: { value: .1 }, ft: F.ft }; this.er = 1; this.fase = 0; this.v = 0; this.gang = 0; }
  klaarzetten(mat) { this.mat = mat; verleden(mat, this.u); this.licht(); }
  // lopen langs de looproute, dus om de meubels heen en over de trap; aan het eind geeft hij true
  loop(x, z, { y = this.pos.y, snel = 1.35, recht = false, stil = false } = {}) {
    const doel = V(x, y, z), K = recht ? null : this.F.v.mon.weg(this.pos, doel), P = K?.length ? [...K.filter(k => Math.hypot(k.x - this.pos.x, k.z - this.pos.z) > .3).map(k => V(k.x, k.y, k.z)), doel] : [doel]; let i = 0;
    return dt => { let over = snel * dt; this.snel = snel; this.stil = stil; while (over > 0 && i < P.length) { const q = P[Math.min(P.length - 1, i)], dx = q.x - this.pos.x, dz = q.z - this.pos.z, d = Math.hypot(dx, dz); if (d > .02) this.doelYaw = Math.atan2(dx * this.voor, dz * this.voor); if (d <= over) { this.pos.x = q.x; this.pos.z = q.z; over -= d; i++; } else { this.pos.x += dx / d * over; this.pos.z += dz / d * over; over = 0; } } const h = floorAt(this.pos.x, this.pos.z, this.pos.y, .75); if (h !== null) this.pos.y = naar(this.pos.y, h, dt, 18); return i >= P.length; };
  }
  draai(x, z) { this.doelYaw = Math.atan2((x - this.pos.x) * this.voor, (z - this.pos.z) * this.voor); return .35; }
  stap(dt) { const o = this.oud ??= this.pos.clone(), v = Math.hypot(this.pos.x - o.x, this.pos.z - o.z) / Math.max(dt, .001); o.copy(this.pos); this.v = naar(this.v, Math.min(5, v), dt, 14); this.gang = naar(this.gang, Math.min(1, v / 1.2), dt, 8); this.yaw += hoek(this.doelYaw - this.yaw) * (1 - Math.exp(-dt * 9)); const F = this.F, f = F.echt ? this.er * 2.6 : F.bevroren && this === F.N ? .5 + Math.sin(F.t * 2.1) * .07 + (R() < .05 ? -.16 : 0) : this.er * (.93 + Math.sin(F.t * 1.7) * .03 - (R() < .02 ? .3 : 0)); this.u.er.value = naar(this.u.er.value, f, dt, F.bevroren ? 9 : 2.6); this.u.gl.value = F.echt ? 0 : .42 / F.expo * (F.bevroren ? 1.5 : 1); if (this.weg_ && this.u.er.value < .03) this.root.visible = false; }
  verdwijn() { this.er = 0; this.weg_ = true; return .9; }
}

export class RobotVroeger extends Wie {
  constructor(F, x, z, y, graden, kleur, kleren) { super(F, x, z, y, graden); this.voor = -1; const r = this.r = new Robot(F.v.scene, F.v.world, kleur); r.kleed(kleren); for (const m of [...r.meshes, ...r.kleren]) m.castShadow = false; this.root = r.root; this.hurkt = 0; this.hurk = 0; this.kijkP = 0; this.pitch = 0; this.omkijk = 0; this.kopYaw = 0; this.hand = null; this.D = null; this.klaarzetten(r.mat); }
  licht() { this.r.licht(this.pos.y); }
  voren(d = .34, h = .86, zij = 0) { const a = this.lijfYaw; return V(this.pos.x - Math.sin(a) * d + Math.cos(a) * zij, this.pos.y + h - this.hurk * .22, this.pos.z - Math.cos(a) * d - Math.sin(a) * zij); }
  // hand ergens naartoe: een vast punt, of een functie; null = laten hangen
  reik(p) { this.hand = p; return .3; }
  zeg(tekst, o = {}) { return this.F.zin(this, 'Noor', tekst, o); }
  // één arm kwijt; hij ligt op de grond of is al lang weg
  armWeg(los) { const s = this.r.stukLos('armL', los ? V(1.6, 1.8, .6) : V()); if (s && !los) s.pin = q => q.p.set(0, -60, 0); return s; }
  // vallen: het lijf kantelt achterover en blijft liggen
  val() { const D = this.D = { k: 0, slap: 0, kopP: 0, kopY: 0, kopR: 0, sluit: 0, hand: {}, voet: {}, plaats: R => { R.position.copy(this.pos); R.position.y += .27 * D.k; R.rotation.set(-D.k * Math.PI / 2, this.lijfYaw + Math.PI, 0, 'YXZ'); } }; return dt => { D.k = Math.min(1, D.k + dt * 2.6); D.slap = D.k; return D.k >= 1; }; }
  // opgetild worden, spartelend
  til(h) { const D = this.D = { h: 0, slap: 0, kopP: -.3, kopY: 0, kopR: 0, sluit: 0, hand: {}, voet: {}, plaats: R => { R.position.copy(this.pos); R.position.y += D.h; R.rotation.set(.12, this.lijfYaw + Math.PI, Math.sin(this.F.t * 19) * .05, 'YXZ'); this.fase = this.F.t * 17; this.gang = .8; D.kopR = Math.sin(this.F.t * 31) * .1; } }; return dt => { D.h = naar(D.h, h, dt, 3.4); return D.h > h * .93; }; }
  beeld(dt) {
    const oud = this.fase; if (!this.D) this.fase += this.v * dt / (.5 + this.v * .14) * Math.PI; if (this.F.bezig && !this.stil && !this.weg_ && Math.floor(oud / Math.PI) !== Math.floor(this.fase / Math.PI) && this.v > .3) this.F.A?.stap(this.v, this.pos.y < -1 ? 'steen' : ROOMS[roomAt(this.pos.x, this.pos.y + 1, this.pos.z)]?.opp || 'hout', this.hurk, this.pos.toArray());
    this.hurk = naar(this.hurk, this.hurkt, dt, 7); this.pitch = naar(this.pitch, this.kijkP, dt, 6); this.kopYaw = naar(this.kopYaw, this.omkijk, dt, 7); this.lijfYaw += hoek(this.yaw - this.lijfYaw) * (1 - Math.exp(-dt * 12)); const h = typeof this.hand === 'function' ? this.hand() : this.hand;
    // de mond gaat open op elke klinker
    let mond = 0; if (this.praat_) { this.praatT += dt; for (const [a, d] of this.praat_.L) if (this.praatT > a && this.praatT < a + d) mond = .75; if (this.praatT > this.praat_.duur) this.praat_ = null; } this.r.praat = this.mond ?? mond;
    this.r.pose(dt, { pos: this.pos, bodyYaw: this.lijfYaw, yaw: this.lijfYaw + this.kopYaw, pitch: this.pitch, crouch: this.hurk, zitT: this.zit ? 1 : 0, zitLijf: this.pos.y + (this.zit || 0), phase: this.fase, gait: this.gang, hand: h, handB: this.breed ?? .07, dood: this.D }); this.licht();
  }
  weg() { this.r.weg(); }
}

class WezenVroeger extends Wie {
  constructor(F, soort, x, z, y, graden) { super(F, x, z, y, graden); this.voor = 1; this.soort = soort; this.modus = 0; const { scene, world } = F.v; this.L = soort === 'luis' ? new Luisteraar(scene, world) : soort === 'spin' ? new SpinLijf(scene, world) : new WezenLijf(scene, world, soort); this.root = this.L.root; for (const m of [this.L.mesh]) m.castShadow = false; this.klaarzetten(this.L.mat || this.L.model.mat); this.u.er.value = 0; }
  licht() { this.L.licht(); }
  beeld(dt) { const oud = this.fase; this.fase += this.v * dt / .75 * Math.PI; if (this.soort === 'luis' && Math.floor(oud / Math.PI) !== Math.floor(this.fase / Math.PI) && this.v > .3) this.F.A?.monsterStap(this.pos.toArray(), this.modus === 2 ? 2 : 0); this.L.pose(dt, { pos: this.pos, yaw: this.yaw, fase: this.fase, gang: this.gang, modus: this.modus, v: this.v, sc: this.sc, luister: this.luister || null, beschenen: 1 }); if (this.zweef) this.root.position.y += this.zweef; this.licht(); }
  weg() { this.L.weg(); }
}

export class Flard {
  constructor(v, def) {
    Object.assign(this, { v, def, t: 0, ft: { value: 0 }, bevroren: true, bezig: false, klaar: false, W: [], D: [], wacht: 0 }); const [k, x, z, graden] = def.start, P = v.mis.zoek(k, x, z, .3) || { x, z, h: ROOMS[k].y }; this.y = ROOMS[k].y; this.kamer = k; if (def.echt) { /* een podium: spelers zonder eigen draaiboek, de regisseur stuurt ze */ this.echt = true; this.bevroren = false; return; }
    this.N = this.noor(P.x, P.z, graden); def.houding?.(this.N, this); if (def.eenArm) this.N.armWeg();
    this.plek = V(P.x, P.h + 1.05, P.z); this.punt = v.pnt.voeg({ p: this.plek, r: .5, max: 2.5, tekst: () => ['E', 'Noor aanraken'], druk: () => this.begin() });
  }
  get A() { return this.v.player.audio; } get expo() { return Math.max(.5, this.v.post?.out.material.uniforms.expo.value || 1); }
  noor(x, z, graden = 0, y = this.y) { const ik = this.v.net.kleur; return this.bij(new RobotVroeger(this, x, z, y, graden, ik === 1 ? 5 : 1, [3, 0, 0])); }
  // een robot die op jou lijkt
  jij(x, z, graden = 0, y = this.y) { return this.bij(new RobotVroeger(this, x, z, y, graden, this.v.net.kleur || 0, this.v.net.kl || this.v.player.kl || [0, 0, 0])); }
  wezen(soort, x, z, graden = 0, y = this.y) { return this.bij(new WezenVroeger(this, soort, x, z, y, graden)); }
  bij(w) { this.W.push(w); return w; }
  // een voorwerp: volgt een punt (functie) of ligt stil
  ding(naam, waar) { const b = new Bouw(); DING[naam](b); const m = new Model(this.v.world, b.geo(), { seed: .4 }); m.u = { er: { value: this.bevroren ? .5 : 0 }, gl: { value: .1 }, ft: this.ft }; m.mesh.castShadow = false; verleden(m.mat, m.u); m.waar = waar; m.er = 1; m.laat = p => { m.waar = null; m.mesh.position.copy(p); }; this.v.scene.add(m.mesh); this.D.push(m); return m; }
  // gooien: in een boog naar een plek
  boog(m, naarP, duur = .7, hoog = .7) { const a = m.mesh.position.clone(); m.waar = null; let t = 0; return dt => { t = Math.min(1, t + dt / duur); m.mesh.position.lerpVectors(a, naarP, t); m.mesh.position.y += Math.sin(t * Math.PI) * hoog; m.mesh.rotation.x += dt * 9; m.mesh.rotation.z += dt * 6; return t >= 1; }; }
  // de voordeur zoals hij toen openstond: koud licht van buiten
  poort() { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 0, 128); a.addColorStop(0, '#5f7ea8'); a.addColorStop(.55, '#a9c4e6'); a.addColorStop(1, '#dfeaf8'); g.fillStyle = a; g.fillRect(0, 0, 64, 128); g.fillStyle = '#0c1118'; for (const [x, w, h] of [[6, 5, 90], [17, 3, 74], [45, 4, 84], [56, 6, 96]]) { g.beginPath(); g.moveTo(x - w, 104); g.lineTo(x, 104 - h); g.lineTo(x + w, 104); g.fill(); }
    const m = this.deur = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.12), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false })); m.material.map.colorSpace = THREE.SRGBColorSpace; m.position.set(6.1, 1.07, 9.84); m.rotation.y = Math.PI; m.scale.x = .02; m.open = 1; this.v.scene.add(m); }
  klank(n, p, ...x) { return this.v.klank(n, p, ...x); }
  zin(w, wie, tekst, { hoog = 1, ver = 0, sterk = 1, p = null, na = .45 } = {}) { const s = spreek(this.A, (p || w.pos.clone().add(V(0, 1.4, 0))).toArray(), tekst, { hoog, ver, sterk }), d = Math.max(s.duur, .9 + tekst.length * .052) + na; if (w) { w.praat_ = s; w.praatT = 0; } this.v.zeg(`‘${tekst}’`, d + .3, wie); return d; }
  // een stem zonder lijf, ergens in huis
  stem(wie, tekst, p, o = {}) { return this.zin(null, wie, tekst, { p, ver: 1, ...o }); }
  begin() {
    if (!this.bevroren) return; this.bevroren = false; this.bezig = true; this.v.pnt.weg(this.punt); this.G = this.def.speel(this, this.N); this.klank('flitsKlik', this.plek); this.klank('noot', this.plek, 2); this.v.schud(.25); this.v.fx?.pluim(this.plek, 12, { kleur: [.5, .62, .8, .2], snel: .9, grootte: .2, leven: 1.8 }); document.getElementById('flardtijd').textContent = this.def.tijd; this.film = !this.def.mee; if (this.film) document.body.classList.add('flard'); this.v.les();
  }
  update(dt) {
    this.t += dt; this.ft.value = this.t; this.extra?.(dt); let d = dt;
    for (let n = 0; this.bezig && n < 20; n++) { if (typeof this.wacht === 'function') { if (!this.wacht(d)) break; } else if ((this.wacht -= d) > 0) break; d = 0; const r = this.G.next(); if (r.done) { this.bezig = false; this.uit(); } else this.wacht = Array.isArray(r.value) ? samen(r.value) : r.value ?? 0; }
    // het ding dat op jou leek, wordt langer dan een robot kan zijn
    if (this.groei) this.gr = naar(this.gr ?? 1, 1.42, dt, 1.6);
    if (this.deur) { const m = this.deur; m.scale.x = naar(m.scale.x, m.open ? 1 : .02, dt, m.open ? 2.2 : 14); m.position.x = 6.6 - m.scale.x / 2; m.material.opacity = klem(m.scale.x * 3 - .1, 0, 1) * .96; m.material.color.setScalar(Math.min(1.6, 1.1 / this.expo)); }
    for (const q of this.los || []) q.G.pose(dt, q.g, this.v.camera);
    for (const w of this.W) { w.stap(dt); if (w.root.visible) { w.beeld(dt); if (w === this.groei) { w.root.scale.set(1, this.gr, 1); w.root.updateMatrixWorld(true); } } }
    for (const m of this.D) { const p = m.waar?.(); if (p) { m.mesh.position.copy(p.p || p); if (p.q) m.mesh.quaternion.copy(p.q); } m.u.er.value = naar(m.u.er.value, this.bevroren ? .5 : this.echt ? m.er * 2.6 : m.er, dt, 3); m.u.gl.value = this.echt ? 0 : .42 / this.expo; m.mesh.visible = m.u.er.value > .03; m.licht(m.mesh.position.x, m.mesh.position.y + .1, m.mesh.position.z); }
    if (this.na !== undefined && (this.na -= dt) < 0) this.klaar = true;
  }
  uit() { this.extra = null; for (const q of this.los || []) q.g.st = 2; for (const w of this.W) w.verdwijn(); for (const m of this.D) m.er = 0; document.body.classList.remove('flard'); this.na = 1.1; }
  weg() { if (this.punt) this.v.pnt.weg(this.punt); this.extra = null; for (const q of this.los || []) q.G.weg(); this.los = []; if (this.deur) { this.deur.removeFromParent(); this.deur.geometry.dispose(); this.deur.material.map.dispose(); this.deur.material.dispose(); this.deur = null; } for (const w of this.W) w.weg(); for (const m of this.D) { m.weg(); m.mesh.geometry.dispose(); m.mat.dispose(); } this.W = []; this.D = []; this.bezig = false; document.body.classList.remove('flard'); }
}
// meer dingen tegelijk: klaar als alles klaar is
export function samen(L) { const S = L.map(x => typeof x === 'function' ? { f: x } : { s: x }); return dt => { let k = true; for (const q of S) { if (q.af) continue; if (q.f ? q.f(dt) : (q.s -= dt) <= 0) q.af = true; else k = false; } return k; }; }

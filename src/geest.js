// Geesten: alleen als de stroom uitvalt. Doorschijnende vrouwen in een lange jurk, met nat zwart haar voor hun gezicht.
// Ze zweven door muren naar je toe. Raken ze je aan, dan lig je neer. Schijn ze met je zaklamp in het gezicht: ze krijsen, trillen en vergaan.
import * as THREE from 'three';
import { roomAt } from './plan.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let geo = null;
function maakGeo() {
  const D = [], zet = (g, deel, m) => { g = g.toNonIndexed(); g.applyMatrix4(m); const n = g.attributes.position.count; g.setAttribute('deel', new THREE.BufferAttribute(new Float32Array(n).fill(deel), 1)); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'deel'].includes(a)) g.deleteAttribute(a); D.push(g); }, M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? V(...s) : V(s, s, s));
  // jurk: lang, rafelig, wordt onderaan doorzichtig (deel 0)
  zet(new THREE.LatheGeometry([[.001, .2], [.2, .25], [.24, .5], [.2, .9], [.16, 1.2], [.13, 1.32], [.07, 1.42], [.05, 1.47]].map(([r, y]) => new THREE.Vector2(r, y)), 28), 0, M());
  // hoofd, iets voorover (deel 1)
  zet(new THREE.SphereGeometry(.095, 20, 16), 1, M(0, 1.58, .02, .25, 0, 0, [1, 1.18, 1.05]));
  // armen hangen slap, handen met lange vingers (deel 2)
  for (const s of [1, -1]) { zet(new THREE.CapsuleGeometry(.032, .5, 4, 8), 2, M(s * .19, 1.15, .06, -.25, 0, s * .12)); for (let f = 0; f < 4; f++) zet(new THREE.CapsuleGeometry(.007, .07, 2, 4), 2, M(s * (.2 + f * .012 - .02), .82, .13 + f * .01, -.35, 0, s * .08)); }
  // haar: lange strengen voor het gezicht en over de schouders tot op de borst (deel 3)
  for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2, voor = Math.cos(a) > .2, l = voor ? .55 + Math.random() * .25 : .45 + Math.random() * .3, r = .085 + Math.random() * .012; zet(new THREE.PlaneGeometry(.035, l, 1, 8).translate(0, -l / 2, 0), 3, M(Math.sin(a) * r, 1.66, Math.cos(a) * r + .02, Math.cos(a) * .1, a, 0)); }
  const g = new THREE.BufferGeometry(), n = D.reduce((s, d) => s + d.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), Dl = new Float32Array(n); let o = 0;
  for (const d of D) { P.set(d.attributes.position.array, o * 3); N.set(d.attributes.normal.array, o * 3); Dl.set(d.attributes.deel.array, o); o += d.attributes.position.count; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('deel', new THREE.BufferAttribute(Dl, 1)); g.computeBoundingSphere(); return geo = g;
}
const VS = `attribute float deel; uniform float t, schok, val; varying vec3 vN, vV, vP; varying float vD, vY;
  float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
  void main(){ vec3 p = position; vD = deel; vY = p.y;
    float w = sin(t*1.7 + p.y*5.0)*.03 + sin(t*2.9 + p.y*11.0 + p.x*7.0)*.012;
    if (deel < .5) { float onder = clamp(1.0 - p.y/1.0, 0., 1.); p.x += w*onder*2.0; p.z += cos(t*1.3+p.y*4.0)*.04*onder; }
    if (deel > 2.5) { float l = clamp((1.66 - p.y)/.7, 0., 1.); p.x += sin(t*1.1 + p.y*6.0 + position.z*20.0)*.03*l; p.z += .02*l*sin(t*.8+position.x*30.0); }
    if (deel > 1.5 && deel < 2.5) p.z += (1.15 - p.y)*.35*val;
    p += (vec3(h(p+t), h(p.yzx-t), h(p.zxy+t*1.3)) - .5) * .06 * schok;
    vec4 w4 = modelMatrix * vec4(p, 1.); vP = w4.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w4.xyz); gl_Position = projectionMatrix * viewMatrix * w4; }`;
const FS = `uniform float t, sterk, schok, licht; varying vec3 vN, vV, vP; varying float vD, vY;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  float ruis(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
  void main(){ float fr = pow(1. - abs(dot(normalize(vN), vV)), 1.6), n = ruis(vP.xy*7. + vec2(0., t*.6)) * .6 + ruis(vP.zy*13. - t*.4) * .4;
    vec3 kl = mix(vec3(.55,.62,.7), vec3(.85,.9,1.), fr) * (.35 + n*.65);
    float a = (.08 + fr*.55) * (.6 + n*.5);
    if (vD > 2.5) { kl = vec3(.02,.02,.025); a = .85 * smoothstep(0., .25, 1.66 - vY + .02); } // haar: nat en zwart
    if (vD > .5 && vD < 1.5) { kl = vec3(.75,.78,.8)*(.5+n*.3); a = .35 + fr*.4; }
    if (vD < .5) a *= smoothstep(.15, .7, vY) * (.75 + .25*sin(vY*40. + t*3.));
    kl *= 1. + licht*2.5 + schok*1.5; a *= sterk * (1. + licht*.6);
    gl_FragColor = vec4(kl * sterk, clamp(a, 0., 1.)); }`;

export class Lijf {
  constructor(scene) {
    this.U = { t: { value: 0 }, sterk: { value: 0 }, schok: { value: 0 }, licht: { value: 0 }, val: { value: 0 } };
    this.mesh = new THREE.Mesh(geo || maakGeo(), new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this.t = Math.random() * 9; this.sterk = 0;
    // twee bleke ogen die tussen het haar door glinsteren
    this.ogen = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([.033, 1.6, .1, -.033, 1.6, .1], 3)), new THREE.PointsMaterial({ color: 0xcfe0ff, size: .018, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.mesh.add(this.ogen);
  }
  pose(dt, s, cam) {
    const t = this.t += dt, U = this.U, doel = s.st === 2 ? 0 : 1; this.sterk += (doel - this.sterk) * (1 - Math.exp(-dt * (s.st === 2 ? 2.2 : 1.5))); U.t.value = t; U.sterk.value = this.sterk * (.85 + Math.sin(t * 23) * Math.sin(t * 7) * .15);
    U.schok.value = s.st >= 1 ? 1 : 0; U.licht.value = s.st === 1 ? 1 : 0; U.val.value = Math.min(1, (U.val.value || 0) + dt * .3);
    this.mesh.position.set(s.pos.x, s.pos.y + Math.sin(t * 1.3) * .05 + (s.st === 2 ? (1 - this.sterk) * .6 : 0), s.pos.z); this.mesh.rotation.set(Math.sin(t * .9) * .04, s.yaw + (s.st ? (Math.random() - .5) * .3 : 0), Math.sin(t * .7) * .05);
    this.ogen.material.opacity = this.sterk * (s.st === 1 ? 1 : .6);
  }
  weg() { this.mesh.removeFromParent(); this.mesh.material.dispose(); }
}

export class Geesten {
  constructor(o) { Object.assign(this, o, { st: [], lijven: [], t: 0, volgende: 6, zend: 0, gelicht: new Map() }); }
  // vanuit de missies: is de stroom uit?
  actief() { return this.missie.stroom === 0 && (this.opd.fase === 'bezig' || this.opd.fase === 'gehaald'); }
  lees(m) { if (m.t === 'gs' && !this.mon.leider) { this.st.length = m.g.length; m.g.forEach((g, i) => { const o = this.st[i] ??= { pos: V(g[0], g[1], g[2]), yaw: g[3], st: g[4] }; o.doel = g; o.st = g[4]; }); } else if (m.t === 'gweg' && this.mon.leider) this.verban(m.i); }
  verban(i) { const s = this.st[i]; if (!s || s.st === 2) return; s.st = 2; s.weg = 1.6; const p = [s.pos.x, s.pos.y + 1.4, s.pos.z]; this.player.audio?.geestKrijs(p); this.net.geluid('geestKrijs', p); this.zendNu(); }
  zendNu() { this.zend = 0; this.net.stuur({ t: 'gs', g: this.st.map(s => [+s.pos.x.toFixed(2), +s.pos.y.toFixed(2), +s.pos.z.toFixed(2), +s.yaw.toFixed(2), s.st]) }); }
  update(dt) {
    this.t += dt; const A = this.actief(), M = this.mon, c = this.camera, g = this.player.audio;
    if (!A && this.st.length && M.leider) { for (const s of this.st) if (s.st !== 2) { s.st = 2; s.weg = 1.6; } }
    // de leider beweegt de geesten
    if (M.leider) {
      const S = M.spelers(); if (A && (this.volgende -= dt) < 0 && this.st.filter(s => s.st !== 2).length < Math.min(4, 1 + Math.floor((this.opd.nr || 1) / 2))) { this.volgende = 9 + Math.random() * 9; this.nieuw(S); }
      for (const s of [...this.st]) {
        if (s.st === 2) { if ((s.weg -= dt) < 0) this.st.splice(this.st.indexOf(s), 1); continue; }
        let best = null, bd = 1e9; for (const p of S) { const d = Math.hypot(p.pos.x - s.pos.x, p.pos.z - s.pos.z, (p.pos.y - s.pos.y) * 1.5); if (d < bd) { bd = d; best = p; } }
        if (!best) continue; const dx = best.pos.x - s.pos.x, dz = best.pos.z - s.pos.z, d = Math.hypot(dx, dz) || 1, snel = s.st === 1 ? .15 : bd < 4 ? .8 : 1.15; s.yaw = Math.atan2(dx, dz); s.pos.x += dx / d * snel * dt; s.pos.z += dz / d * snel * dt; s.pos.y += (best.pos.y - s.pos.y) * Math.min(1, dt * .8);
        if (s.st === 1 && this.t > (s.licht || 0)) s.st = 0;
        if (bd < .6 && s.st === 0 && !this.opd.neer.has(best.id) && (s.rust || 0) < this.t) { s.rust = this.t + 4; this.net.stuur({ t: 'pijn', d: best.id, s: 'geest' }); s.st = 2; s.weg = 1.6; }
      }
      if ((this.zend += dt) > .1) this.zendNu();
    } else for (const s of this.st) if (s.doel) { const k = 1 - Math.exp(-dt * 8); s.pos.x += (s.doel[0] - s.pos.x) * k; s.pos.y += (s.doel[1] - s.pos.y) * k; s.pos.z += (s.doel[2] - s.pos.z) * k; s.yaw = s.doel[3]; }
    // lijven
    while (this.lijven.length < this.st.length) this.lijven.push(new Lijf(this.scene)); while (this.lijven.length > this.st.length) this.lijven.pop().weg();
    const f = c.getWorldDirection(V()), zak = this.spel.zak;
    this.st.forEach((s, i) => { const L = this.lijven[i]; L.pose(dt, s, c); const v = V(s.pos.x - c.position.x, s.pos.y + 1.3 - c.position.y, s.pos.z - c.position.z), d = v.length();
      // fluisteren als ze dichtbij komt
      if (g && s.st === 0 && d < 7 && (L.fl = (L.fl || 0) - dt) < 0) { L.fl = 3 + Math.random() * 3; g.fluister([s.pos.x, s.pos.y + 1.5, s.pos.z]); }
      // zaklamp erop: na een kort moment vergaat ze
      if (zak && s.st !== 2 && d < 10 && v.dot(f) / d > .965 && !this.spel.muur(c.position, V(s.pos.x, s.pos.y + 1.3, s.pos.z), d)) { const n = (this.gelicht.get(i) || 0) + dt; this.gelicht.set(i, n); if (M.leider) { s.st = 1; s.licht = this.t + .25; } if (n > .9) { this.gelicht.set(i, 0); if (M.leider) this.verban(i); else this.net.stuur({ t: 'gweg', i }); this.fx?.schud(.3); this.fx?.pluim(V(s.pos.x, s.pos.y + 1, s.pos.z), 14, { kleur: [.6, .65, .7, .25], snel: .8, grootte: .25, leven: 2 }); } }
      else this.gelicht.set(i, Math.max(0, (this.gelicht.get(i) || 0) - dt * .5));
      if (s.st === 1 && Math.random() < dt * 6) { this.fx?.vonken(V(s.pos.x + (Math.random() - .5) * .4, s.pos.y + 1 + Math.random() * .7, s.pos.z + (Math.random() - .5) * .4), 2, { kleur: [.7, .8, 1.2], snel: .3, leven: .8, grootte: .008, zwaar: -.1 }); } });
  }
  // een nieuwe geest: ver van iedereen, liefst niet in je kamer
  nieuw(S) { const K = this.mon.kaart?.knopen; if (!K?.length) return; let best = null, bs = -1; for (let i = 0; i < 40; i++) { const k = K[Math.random() * K.length | 0], r = roomAt(k.x, k.y + 1, k.z); let d = 1e9; for (const p of S) d = Math.min(d, Math.hypot(k.x - p.pos.x, (k.y - p.pos.y) * 2, k.z - p.pos.z)); const sc = d > 8 && d < 18 ? 10 + Math.random() : d > 18 ? 5 : d; if (sc > bs && !S.some(p => roomAt(p.pos.x, p.pos.y + 1, p.pos.z) === r)) { bs = sc; best = k; } } if (!best) return; this.st.push({ pos: V(best.x, best.y, best.z), yaw: 0, st: 0 }); }
}

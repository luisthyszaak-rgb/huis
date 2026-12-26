// De spin: zo groot als een hond, harig, acht glimmende ogen. Ze blijft in één kamer, vaak tegen het plafond.
// Kom je te dicht of maak je lawaai in haar kamer, dan laat ze zich aan een draad zakken en springt ze. Stil gehurkt zit je veilig.
import * as THREE from 'three';
import { Bouw, Model, bol, cap, kegel, ring, cil } from './vorm.js';
import { ROOMS, roomAt, floorAt } from './plan.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), klem = (x, a, b) => Math.max(a, Math.min(b, x));
const POTEN = [0, 1, 2, 3], ZIJ = [['L', 1], ['R', -1]], DIJ = .3, SCH = .38;
export const BOT_SPIN = ['romp', 'achter', 'kL', 'kR', ...ZIJ.flatMap(([z]) => POTEN.flatMap(i => ['d' + z + i, 's' + z + i]))];
const BRUIN = [0x2a1d14, .7, 0, 0], DONKER = [0x120c08, .55, 0, 0], BAND = [0x6a4e32, .8, 0, 0], HAAR = [0x5a4632, .95, 0, 0], OOG = [0x050505, .04, .2, .35], TAND = [0x0a0706, .2, .3, 0], ROZE = [0x5a2a28, .5, 0, 0];
export const PLAT = new Set(['SAL', 'EET', 'KEU', 'BIB', 'SLP', 'KIN', 'BAD', 'LOG', 'K1', 'K2', 'OVL', 'HAL']); // kamers met een vlak plafond

let vorm = null;
function maakVorm() {
  const b = new Bouw(BOT_SPIN), z = (bot, st, g, x = 0, y = 0, zz = 0, rx = 0, ry = 0, rz = 0, s = 1) => b.zet(g, st, x, y, zz, rx, ry, rz, s, bot);
  // kopborststuk met ogen en gifkaken (vooruit = +z)
  z('romp', BRUIN, bol(.1, 18), 0, 0, 0, 0, 0, 0, [1.05, .62, 1.25]); z('romp', DONKER, bol(.07, 14), 0, .035, .07, 0, 0, 0, [1, .6, 1]);
  for (const [x, y, zz, r] of [[.026, .05, .125, .017], [-.026, .05, .125, .017], [.05, .055, .105, .009], [-.05, .055, .105, .009], [.014, .07, .108, .008], [-.014, .07, .108, .008], [.04, .07, .09, .007], [-.04, .07, .09, .007]]) z('romp', OOG, bol(r, 10), x, y, zz);
  for (const s of [1, -1]) {  z('romp', BRUIN, cap(.011, .07, 6), s * .055, -.015, .14, 1, 0, s * .5); }
  for (const s of [1, -1]) { z('k' + (s > 0 ? 'L' : 'R'), DONKER, cap(.026, .055, 10), 0, -.028, .012, .35); z('k' + (s > 0 ? 'L' : 'R'), TAND, kegel(.011, .075, 10), -s * .004, -.092, .03, Math.PI - .35, 0, s * .12); for (let i = 0; i < 9; i++) z('k' + (s > 0 ? 'L' : 'R'), HAAR, kegel(.0018, .03, 4), s * .012, -.02 - i * .005, .03, 1.3 + Math.random() * .5, 0, (Math.random() - .5)); for (let i = 0; i < 4; i++) z('romp', TAND, kegel(.004, .016, 5), s * (.008 + i * .007), -.045, .105, Math.PI); }
  for (let i = 0; i < 120; i++) { const a = Math.random() * 6.28, h = Math.random() * .9; z('romp', HAAR, kegel(.0016, .034, 4), Math.cos(a) * .1 * (1 - h * .4), .035 + h * .02, Math.sin(a) * .11, Math.random() - .5, 0, Math.random() - .5); }
  // achterlijf: groot en zwaar, met een licht patroon en haren
  z('achter', BRUIN, bol(.15, 20), 0, 0, -.12, 0, 0, 0, [1, .82, 1.4]); for (let i = 0; i < 5; i++) z('achter', BAND, bol(.03 - i * .003, 10), 0, .115 - i * .012, -.04 - i * .055, 0, 0, 0, [1.8, .35, 1]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) z('achter', BAND, bol(.016, 8), s * (.07 - i * .008), .095 - i * .02, -.06 - i * .06, 0, 0, 0, [1, .4, 1.4]);
  for (let i = 0; i < 230; i++) { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u); z('achter', HAAR, kegel(.0019, .045, 4), Math.cos(a) * r * .15, u * .12, -.12 + Math.sin(a) * r * .2, (Math.random() - .5) * 2, 0, (Math.random() - .5) * 2); }
  z('achter', ROZE, cap(.012, .02, 6), 0, -.02, -.32, 1.4);
  // poten: dij en scheen, langs -y vanaf het gewricht, met lichte ringen en haren
  for (const [Z] of ZIJ) for (const i of POTEN) {
    z('d' + Z + i, BRUIN, cap(.018 - i * .001, DIJ - .03, 8), 0, -DIJ / 2, 0); z('d' + Z + i, BAND, ring(.019, .005, 10), 0, -DIJ + .02, 0, Math.PI / 2); z('d' + Z + i, BRUIN, bol(.022, 10), 0, 0, 0);
    z('s' + Z + i, BRUIN, cap(.013, SCH * .6, 8), 0, -SCH * .3, 0); z('s' + Z + i, DONKER, cap(.008, SCH * .4, 6), 0, -SCH * .78, 0); z('s' + Z + i, BAND, ring(.014, .004, 10), 0, -SCH * .6, 0, Math.PI / 2); z('s' + Z + i, BRUIN, bol(.016, 8), 0, 0, 0); for (const q of [1, -1]) z('s' + Z + i, TAND, kegel(.0032, .024, 5), q * .005, -SCH + .004, .006, Math.PI - .5, 0, q * .3);
    for (let h = 0; h < 22; h++) { const y = -Math.random() * DIJ, a = Math.random() * 6.28; z('d' + Z + i, HAAR, kegel(.0015, .036, 4), Math.cos(a) * .017, y, Math.sin(a) * .017, Math.cos(a), 0, Math.sin(a)); }
    for (let h = 0; h < 16; h++) { const y = -Math.random() * SCH * .8, a = Math.random() * 6.28; z('s' + Z + i, HAAR, kegel(.0013, .03, 4), Math.cos(a) * .012, y, Math.sin(a) * .012, Math.cos(a), 0, Math.sin(a)); }
  }
  return vorm = b.geo();
}
const NEER = V(0, -1, 0), [A1, A2, A3, A4, A5, A6, A7] = Array.from({ length: 7 }, () => V());
function tak(b1, b2, a, e, knik, l1, l2) { // twee stukken van a naar e, knie richting knik
  const d = A1.subVectors(e, a), L = klem(d.length(), .03, l1 + l2 - .002); d.normalize(); const x = (L * L + l1 * l1 - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), k = A2.copy(knik).addScaledVector(d, -knik.dot(d)).normalize(), m = A3.copy(a).addScaledVector(d, x).addScaledVector(k, h);
  b1.position.copy(a); b1.quaternion.setFromUnitVectors(NEER, A4.subVectors(m, a).normalize()); b2.position.copy(m); b2.quaternion.setFromUnitVectors(NEER, A4.subVectors(e, m).normalize());
}

export class SpinLijf {
  constructor(scene, world, soort = 'spin') { // de broedmoeder en haar jongen zijn dezelfde soort, maar veel groter of kleiner
    this.soort = soort; this.maat = { spin: 1, broed: 2.5, jong: .42 }[soort]; this.world = world; this.model = new Model(world, vorm || maakVorm(), { skin: true, seed: .31 }); const B = this.bones = {}; for (const n of BOT_SPIN) { B[n] = new THREE.Bone(); B[n].name = n; }
    const root = this.root = new THREE.Group(); root.userData.robot = true; root.scale.setScalar(this.maat); scene.add(root); for (const n of BOT_SPIN) root.add(B[n]); for (const [n, x] of [['kL', .026], ['kR', -.026]]) { B.romp.add(B[n]); B[n].position.set(x, .002, .115); } this.skel = new THREE.Skeleton(BOT_SPIN.map(n => B[n]), BOT_SPIN.map(() => new THREE.Matrix4()));
    const m = this.mesh = this.model.mesh; m.bind(this.skel, new THREE.Matrix4()); m.frustumCulled = false; root.add(m);
    this.voet = Array.from({ length: 8 }, () => V()); this.t = Math.random() * 9; this.draad = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V(0, 1, 0)]), new THREE.LineBasicMaterial({ color: 0xbfb8aa, transparent: true, opacity: .55 })); this.draad.frustumCulled = false; this.draad.visible = false; scene.add(this.draad);
  }
  pose(dt, s) {
    const B = this.bones, R = this.root, t = this.t += dt, m = s.modus, v = s.v || 0; this.fase = (this.fase || 0) + Math.min(3.2, v / this.maat ** .6) * dt * 9;
    const op = s.boven > .5, lig = m === 4 || m === 6, schok = m === 5 || (m === 6 && (s.ligT ?? 9) < 1), sprong = m === 7 || m === 10 || (m === 8 && !s.sc), sleurt = m === 14 || (m === 8 && !!s.sc);
    this.rug = (this.rug || 0) + ((lig ? 1 : 0) - (this.rug || 0)) * (1 - Math.exp(-dt * 5));
    R.position.copy(s.pos); R.rotation.set(0, s.yaw, op ? Math.PI : 0, 'YXZ'); if (op) R.position.y += 0; // aan het plafond hangt ze ondersteboven
    if (this.rug > .01) { R.rotateZ(this.rug * Math.PI); R.position.y += this.rug * .2 * this.maat; }
    const h = .17 + (m === 2 ? -.02 : 0) + Math.sin(t * 2) * .006 - (lig ? .1 : 0), dreig = sprong || m === 9 || (m === 2 && s.dicht) ? 1 : 0; this.dr = (this.dr || 0) + (dreig - (this.dr || 0)) * (1 - Math.exp(-dt * 8));
    const tril = schok ? .03 : m === 3 ? .008 : 0, j = () => (Math.random() - .5) * tril * 2;
    B.romp.position.set(j(), h + this.dr * .08 + (sprong ? .1 : 0), .06 + this.dr * .04); B.romp.rotation.set(-this.dr * .45 + j() * 8, j() * 6, j() * 6); B.achter.position.set(j(), h + .03 + this.dr * .02, -.04); B.achter.rotation.set(.25 + this.dr * .25 + Math.sin(t * 1.3) * .03, j() * 5, 0); const pomp = 1 + Math.sin(t * (m === 8 ? 7 : 2.2)) * (m === 8 ? .05 : .018); B.achter.scale.set(pomp, pomp, 1); this.roept = Math.max(0, (this.roept || 0) - dt); { const k = this.dr * .7 + (sleurt ? .35 + Math.abs(Math.sin(t * 9)) * .5 : Math.max(0, Math.sin(t * 2.6) - .7) * Math.sin(t * 30) * .6); B.kL.rotation.set(-k * .9, 0, k * .35); B.kR.rotation.set(-k * .9 - Math.sin(t * 11) * .06, 0, -k * .35); } if (s.blikP && !op && !lig) { const q = klem(Math.atan2(Math.sin(Math.atan2(s.blikP.x - s.pos.x, s.blikP.z - s.pos.z) - s.yaw), Math.cos(Math.atan2(s.blikP.x - s.pos.x, s.blikP.z - s.pos.z) - s.yaw)), -.5, .5); this.ky = (this.ky || 0) + (q - (this.ky || 0)) * (1 - Math.exp(-dt * 6)); B.romp.rotation.y += this.ky; }
    R.updateMatrixWorld(true); B.romp.updateMatrixWorld(true);
    for (const [Z, sg] of ZIJ) for (const i of POTEN) {
      const heup = A5.set(sg * .07, 0, .05 - i * .04).applyMatrix4(B.romp.matrix), a = [.85, .35, -.2, -.75][i], k = i * 2 + (Z === 'L' ? 0 : 1), groep = (i + (Z === 'L' ? 0 : 1)) % 2, ph = this.fase + groep * Math.PI;
      const rx = sg * Math.cos(a) * .52, rz = Math.sin(a) * .5 + .05, slag = v > .05 ? Math.sin(ph) * .14 : 0, til = v > .05 ? Math.max(0, Math.cos(ph)) * .07 : 0;
      let voet = A6.set(rx, 0 + til, rz + slag);
      if (lig) { const kr = .5 + .5 * Math.sin(t * (m === 4 ? 3 : 18) + k); voet.set(sg * .12, h + .2 + kr * .05, .02 - i * .05); } // op de rug: poten krullen in en trappelen
      else if (i === 0 && this.dr > .1) voet.lerp(A7.set(sg * .18, h + .28, .35), this.dr); // voorpoten omhoog: dreigen
      else if (i === 1 && this.dr > .1) voet.lerp(A7.set(sg * .3, h + .1, .38), this.dr * .7);
      const los = op || lig || this.rug > .01 || this.dr > .4, V8 = this.pl ??= Array.from({ length: 8 }, () => ({ p: V(), van: V(), naar: V(), u: 1, ok: false })), F = V8[k];
      if (i === 0 && sleurt && s.sc?.r) { voet.copy(s.sc.r.root.position); voet.y += .25; R.worldToLocal(voet); voet.x += sg * (.1 + Math.sin(t * 8 + sg) * .07); voet.y += Math.abs(Math.cos(t * 8 + sg)) * .1; F.ok = false; }
      else if (los || !this.hulp || s.pos.distanceToSquared(this.hulp.spel.camera.position) > 150) F.ok = false;
      else { // elke poot staat echt ergens: op de vloer of tegen de muur, en verzet zich pas als hij te ver achterblijft
        const D = R.localToWorld(A7.set(rx, 0, rz)), ma = this.maat; if (!F.ok || F.p.distanceToSquared(D) > (1.1 * ma) ** 2) { F.ok = true; F.p.copy(D); F.naar.copy(D); F.u = 1; }
        const beurt = !V8.some((q, n) => n !== k && q.u < .6 && (((n >> 1) + (n & 1)) % 2) !== groep); if (F.u >= 1 && beurt && Math.hypot(F.p.x - D.x, F.p.z - D.z) > (.13 + (F.muur ? .1 : 0)) * ma) { F.van.copy(F.p); const h = R.localToWorld(A4.copy(heup)); D.x += Math.sin(s.yaw) * v * .09; D.z += Math.cos(s.yaw) * v * .09; const ri = V(D.x - h.x, 0, D.z - h.z), l = ri.length(); ri.multiplyScalar(1 / l); const w = this.hulp.spel.straal(h, ri, l); if (w && Math.abs(w.n.y) < .5) { F.naar.copy(h).addScaledVector(ri, w.t - .01); F.naar.y = s.pos.y + (.12 + (l - w.t) * .9) * 1; F.muur = true; } else { F.naar.copy(D); F.naar.y = floorAt(D.x, D.z, s.pos.y + .2, .7) ?? s.pos.y; F.muur = false; } F.u = 0; }
        if (F.u < 1) { F.u = Math.min(1, F.u + dt * (9 + v * 4) / ma ** .5); F.p.lerpVectors(F.van, F.naar, F.u * F.u * (3 - 2 * F.u)); F.p.y += Math.sin(F.u * Math.PI) * .09 * ma; } R.worldToLocal(voet.copy(F.p)); }
      voet.x += j(); voet.z += j();
      tak(B['d' + Z + i], B['s' + Z + i], heup, voet, A7.set(sg * .3, 1, 0), DIJ, SCH);
    }
    R.updateMatrixWorld(true);
    // draad naar het plafond als ze zakt of klimt
    const dr = s.draad; this.draad.visible = !!dr; if (dr) { const p = this.draad.geometry.attributes.position; p.setXYZ(0, s.pos.x, dr, s.pos.z); p.setXYZ(1, s.pos.x, s.pos.y + .25, s.pos.z); p.needsUpdate = true; }
    // ogen glimmen als er licht op valt
    this.model.gloed(.12 + (s.glim || 0) * 1.2);
  }
  licht() { const p = this.root.position; return this.model.licht(p.x, p.y + .2, p.z); }
  weg() { this.root.removeFromParent(); this.draad.removeFromParent(); this.model.mat.dispose(); }
}

// ---- het brein (alleen bij de leider) ----
export function plafond(r) { const R = ROOMS[r]; return R.y + R.h - .02; }
// ze sleept iemand achteruit naar de dichtstbijzijnde hoek. Levend (s.sleur) kun je je loswurmen; ben je neer, dan word je daar ingesponnen.
export function sleep(M, s, dt, spelers) {
  const K = roomAt(s.pos.x, s.pos.y + .8, s.pos.z), Q = ROOMS[s.kamer && s.soort === 'spin' ? s.kamer : K] || ROOMS.HAL, dood = !s.sleur, id = dood ? s.vangst : s.sleur.id, p = id === M.net.id ? M.player.pos : M.net.sp.get(id)?.st.pos; if (!p) { s.sleur = null; return false; }
  const T = dood ? s.greepT : (s.sleur.t += dt), h = s.hoekP ??= { x: s.pos.x < (Q.x0 + Q.x1) / 2 ? Q.x0 + 1 : Q.x1 - 1, z: s.pos.z < (Q.z0 + Q.z1) / 2 ? Q.z0 + 1 : Q.z1 - 1 }, d = Math.hypot(h.x - s.pos.x, h.z - s.pos.z); s.blik = id; s.v = 0; if (!dood) s.modus = 14;
  if (T > .45 && T < 3.2 && d > .15) { const st = Math.min(d, 1.9 * dt), x = s.pos.x + (h.x - s.pos.x) / d * st, z = s.pos.z + (h.z - s.pos.z) / d * st, y = s.soort === 'broed' ? M.vrij(x, z, s.pos.y) : floorAt(x, z, s.pos.y + .3, .6); if (y !== null) { s.pos.set(x, y, z); s.v = 1.9; } }
  const w = d > .3 && T < 3.2 ? Math.atan2(s.pos.x - h.x, s.pos.z - h.z) : Math.atan2(p.x - s.pos.x, p.z - s.pos.z); s.yaw += Math.atan2(Math.sin(w - s.yaw), Math.cos(w - s.yaw)) * Math.min(1, dt * 7); if (dood) { if (s.greep <= 0) s.hoekP = null; return true; }
  if (T > 3.6 || M.opd.neer.has(id)) { s.sleur = null; s.hoekP = null; s.modus = 0; s.blik = 0; s.rustTot = M.t + 7; s.bijtT = M.t + 4; if (!M.opd.neer.has(id)) { (M.gepakt ??= {})[id] = M.t + 4; M.net.stuur({ t: 'pijn', d: id, s: s.soort }); } } return true;
}
export function spinDenk(M, s, dt, spelers, oren) {
  const t = M.t, R = ROOMS[s.kamer]; if (!R) return; const binnen = p => roomAt(p.x, p.y + 1, p.z) === s.kamer || (Math.abs(p.y - R.y) < 1 && p.x > R.x0 - .5 && p.x < R.x1 + .5 && p.z > R.z0 - .5 && p.z < R.z1 + .5);
  s.boven ??= 0; s.v = 0; s.dicht = false;
  if (s.modus === 4) { if ((s.dood -= dt) < 0) M.st.splice(M.st.indexOf(s), 1); return; }
  if (s.schok > 0) { s.schok -= dt; s.modus = 5; if (s.boven > .5) { s.boven = 0; s.pos.y = floorAt(s.pos.x, s.pos.z, R.y + .3, 1) ?? R.y; s.draad = 0; } return; } // van het plafond af geschokt
  if (s.lig > 0) { s.lig -= dt; s.ligT = (s.ligT || 0) + dt; s.modus = 6; return; } s.ligT = 0;
  if (s.stun > 0) { s.stun -= dt; s.modus = 3; if (s.duw) { const k = Math.min(1, dt * 6), nx = s.pos.x + s.duw.x * k, nz = s.pos.z + s.duw.z * k; if (floorAt(nx, nz, s.pos.y + .2) !== null) { s.pos.x = nx; s.pos.z = nz; } s.duw.x *= 1 - k; s.duw.z *= 1 - k; } if (s.stun <= 0) { s.modus = 2; s.jaagTot = t + 6; } return; }
  if (s.greep > 0) { s.greep -= dt; s.greepT += dt; s.modus = 8; sleep(M, s, dt); if (s.greep <= 0) { s.vangst = 0; s.blik = 0; s.modus = 0; s.rustTot = t + 6; } return; } if (s.sleur && sleep(M, s, dt)) return; s.hoekP = null;
  // prooi: iemand in haar kamer die beweegt, of heel dichtbij; gehurkt en stil zie je haar wel, maar ziet zij jou niet
  let prooi = null, pd = 1e9; for (const p of spelers) { if (!binnen(p.pos)) continue; const d = Math.hypot(p.pos.x - s.pos.x, p.pos.z - s.pos.z), stil = p.cr > .5 && (p.v || 0) < .3; if ((d < 5.5 && !stil) || d < 1.4 || (s.modus === 2 && d < 8)) if (d < pd) { pd = d; prooi = p; } }
  for (const o of oren) if (o[3] > 3 && Math.hypot(o[0] - s.pos.x, o[2] - s.pos.z) < 4.5 && Math.abs(o[1] - R.y - 1) < 1.8 && !prooi) { const p = spelers.find(q => Math.hypot(q.pos.x - o[0], q.pos.z - o[2]) < 2 && binnen(q.pos)); if (p) { prooi = p; pd = Math.hypot(p.pos.x - s.pos.x, p.pos.z - s.pos.z); } }
  const vloer = floorAt(s.pos.x, s.pos.z, R.y + .3, 1) ?? R.y, top = plafond(s.kamer);
  if (s.sprong > 0) { s.sprong -= dt; s.modus = 7; const p = s.prooiP; if (p) { const dx = p.x - s.pos.x, dz = p.z - s.pos.z, d = Math.hypot(dx, dz); if (d > .2) { s.pos.x += dx / d * Math.min(d, dt * 4); s.pos.z += dz / d * Math.min(d, dt * 4); } } if (s.sprong <= 0) { const q = spelers.find(q => Math.hypot(q.pos.x - s.pos.x, q.pos.z - s.pos.z) < .8 && Math.abs(q.pos.y - s.pos.y) < 1.2); if (q && !M.opd.neer.has(q.id) && (M.gepakt?.[q.id] || 0) < t) { (M.gepakt ??= {})[q.id] = t + 3; M.net.stuur({ t: 'pijn', d: q.id, s: 'spin' }); s.terug = true; if ((M.opd.hp?.get(q.id) ?? 100) > 25) { s.sleur = { id: q.id, t: 0 }; return; } } s.rustTot = t + 7; s.modus = 0; s.terug = true; } return; }
  if (prooi && (s.rustTot || 0) < t) {
    s.jaagTot = t + 4;
    if (s.boven > .5 || s.draad) { // zakken aan de draad
      s.draad = top; s.modus = 1; s.pos.y = Math.max(vloer, s.pos.y - dt * 1.8); s.boven = s.pos.y > vloer + .6 ? 1 : 0; if (s.pos.y <= vloer + .6) { s.boven = 0; s.pos.y = vloer; s.draad = 0; M.player.audio?.spinSis([s.pos.x, s.pos.y, s.pos.z]); M.net.geluid('spinSis', [s.pos.x, s.pos.y, s.pos.z]); } return; }
    s.modus = 2; s.dicht = pd < 2; s.terug = false; if (pd < .75) { s.sprong = .35; s.prooiP = prooi.pos.clone(); return; }
    loop(s, prooi.pos, 2.5, dt, R); return;
  }
  if (s.modus === 2 && t < (s.jaagTot || 0)) return; // even blijven staan en loeren
  // terug naar huis, en weer omhoog als ze een plafond heeft
  const th = s.thuis; if (!th) return; const ver = Math.hypot(th.x - s.pos.x, th.z - s.pos.z);
  if (ver > .15) { s.modus = 0; loop(s, th, 1.1, dt, R); return; }
  if (th.boven && s.boven < .5) { s.draad = top; s.modus = 1; s.pos.y = Math.min(top - .01, s.pos.y + dt * .9); if (s.pos.y >= top - .05) { s.pos.y = top; s.boven = 1; s.draad = 0; s.modus = 0; } return; }
  s.modus = 0; if (Math.random() < dt * .15) s.yaw += (Math.random() - .5) * 1.5; // loeren
}
function loop(s, doel, snel, dt, R) {
  const dx = doel.x - s.pos.x, dz = doel.z - s.pos.z, d = Math.hypot(dx, dz); if (d < .05) return; const want = Math.atan2(dx, dz); s.yaw += Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw)) * Math.min(1, dt * 9);
  const st = Math.min(d, snel * dt), nx = klem(s.pos.x + dx / d * st, R.x0 + .2, R.x1 - .2), nz = klem(s.pos.z + dz / d * st, R.z0 + .2, R.z1 - .2), h = floorAt(nx, nz, s.pos.y + .3, .6);
  if (h !== null) { s.pos.x = nx; s.pos.z = nz; s.pos.y += (h - s.pos.y) * Math.min(1, dt * 12); s.v = st / dt; }
}

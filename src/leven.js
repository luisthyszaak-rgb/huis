// Wat een monster levend maakt: een hoofd dat jou volgt, handen die de muur zoeken, zich door een deur persen, en plots omkijken.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), klem = (x, a, b) => Math.max(a, Math.min(b, x)), R = Math.random;
const A = V(), B = V(), C = V(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), ID = new THREE.Quaternion();

// Nek en kop draaien naar s.blikP (een plek in de wereld). Bij omkijken (modus 13) gaat dat tot helemaal achterstevoren, met hapering en gekraak.
export function kopNaar(L, dt, s, { max = 1.3, snel = 8, kantel = 0 } = {}) {
  const k = L.bk ??= { y: 0, p: 0, k: 0, hap: 0, dy: 0, r: 0 }, P = s.sc?.mkop || s.blikP, b = L.bones, om = s.modus === 13 || s.omkijk; k.k += ((P ? 1 : 0) - k.k) * (1 - Math.exp(-dt * (P ? (om ? 12 : 5) : 2.5)));
  if (P) { b.nek.getWorldPosition(A); A.y += .15; L.root.worldToLocal(A); L.root.worldToLocal(B.copy(P)).sub(A); let y = Math.atan2(B.x, B.z), lim = om ? 2.95 : max; if (Math.abs(y) > 2.2 && k.y * y < 0 && Math.abs(k.y) > .7) y = Math.sign(k.y) * Math.PI; y = klem(y, -lim, lim); const p = klem(-Math.atan2(B.y, Math.hypot(B.x, B.z)), -.75, .75);
    if (om) { if ((k.hap -= dt) < 0) { k.hap = .07 + R() * .2; const d = y - k.y; k.dy = Math.abs(d) < .2 ? y : k.y + klem(d, -.75, .75) * (.55 + R() * .45); if (Math.abs(d) > .22) L.krak = 1; k.dr = Math.abs(y) > 1.6 ? (R() - .5) * .7 : 0; } } else { k.dy = y; k.dr = kantel; }
    k.y += (k.dy - k.y) * (1 - Math.exp(-dt * (om ? 20 : snel))); k.p += (p - k.p) * (1 - Math.exp(-dt * snel)); k.r += ((k.dr || 0) - k.r) * (1 - Math.exp(-dt * 6)); }
  else { k.y *= Math.exp(-dt * 2); k.r *= Math.exp(-dt * 3); }
  if (k.k < .01) return; b.romp.getWorldQuaternion(Q0); L.root.getWorldQuaternion(Q1); Q0.premultiply(Q1.invert()).invert(); Q1.setFromEuler(E.set(k.p, k.y, k.r, 'YXZ')); Q0.multiply(Q1); /* gewenste stand, gezien vanaf de romp */ Q2.copy(ID).slerp(Q0, .5); Q3.copy(Q2).invert().multiply(Q0); b.nek.quaternion.slerp(Q2, k.k); b.kop.quaternion.slerp(Q3, k.k); b.romp.updateMatrixWorld(true);
}

// Een hand zoekt steun aan een muur of deurpost, en blijft daar staan tot het lijf erlangs is. Geeft de plek terug, of null.
// sch = schouder in de wereld, sg = 1 links / -1 rechts, reik = lengte van de arm
export function tast(L, dt, s, Z, sg, sch, reik, { spel, klank, fx } = {}) {
  const T = (L.tst ??= {})[Z] ??= { k: 0, p: V(), n: V(), aan: false, wacht: R() * .3 }, sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), ga = (s.v || 0) > .2 || s.modus === 13; T.wacht -= dt;
  if (T.aan) { const dx = T.p.x - sch.x, dz = T.p.z - sch.z, voor = dx * sy + dz * cy, d = T.p.distanceTo(sch); if (voor < -.3 * reik || d > reik * 1.04 || s.modus > 13 || (s.modus > 2 && s.modus < 9 && s.modus !== 8)) { T.aan = false; T.wacht = .05 + R() * .12; } }
  else if (ga && T.wacht < 0 && spel) { T.wacht = .1 + R() * .1; const v = .75 + R() * .35, z = .75; A.set(cy * sg * z + sy * v, .12 + R() * .3, -sy * sg * z + cy * v).normalize(); const h = spel.straal(sch, A, reik * .96); if (h && h.t > .16 && Math.abs(h.n.y) < .4) { T.p.copy(sch).addScaledVector(A, h.t); T.n.set(h.n.x, h.n.y, h.n.z); T.p.addScaledVector(T.n, .035); T.aan = true; T.nieuw = true; klank?.('mWand', T.p, s.modus === 2 ? 1 : .55); if (R() < .5) fx?.pluim(T.p, 2, { kleur: [.3, .28, .25, .07], grootte: .05, snel: .25, leven: .9 }); } }
  T.k += ((T.aan ? 1 : 0) - T.k) * (1 - Math.exp(-dt * (T.aan ? 15 : 7))); return T.k > .01 ? T : null;
}
// vingers omhoog, palm tegen de muur
export function handOpMuur(hand, root, T, s, k) { B.set(Math.sin(s.yaw) * .35, 1, Math.cos(s.yaw) * .35).addScaledVector(T.n, -B.dot(T.n)).normalize(); C.copy(T.n).negate(); A.crossVectors(B.negate(), C).normalize(); M.makeBasis(A, B, C); Q1.setFromRotationMatrix(M); root.getWorldQuaternion(Q2).invert(); hand.quaternion.slerp(Q2.multiply(Q1), k); }

// Hoe krap is het hier? smal = muren aan beide kanten, laag = de bovenkant van een deur of een schuin dak boven zijn kop.
export function krap(L, dt, s, hoogte, spel) { const K = L.kr ??= { t: R() * .2, smal: 0, laag: 0, ds: 0, dl: 0 }; if ((K.t -= dt) < 0 && spel) { K.t = .13; const o = A.set(s.pos.x, s.pos.y + 1.25, s.pos.z), cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), l = spel.straal(o, B.set(cy, 0, -sy), 1.1)?.t ?? 1.1, r = spel.straal(o, B.set(-cy, 0, sy), 1.1)?.t ?? 1.1; K.ds = klem((1.75 - l - r) / .85, 0, 1); o.x += sy * .3; o.z += cy * .3; const u = spel.straal(o, B.set(0, 1, 0), 1.7)?.t ?? 1.7; K.dl = klem(hoogte + .06 - 1.25 - u, 0, .7); } K.smal += (K.ds - K.smal) * (1 - Math.exp(-dt * 6)); K.laag += (K.dl - K.laag) * (1 - Math.exp(-dt * 8)); return K; }

// ---- omkijken (alleen de leider): sta je achter hem terwijl hij bezig is, dan draait eerst alleen zijn hoofd. Hij staart. En dan komt hij. ----
const zicht = (m, s, p) => { A.set(s.pos.x, s.pos.y + 1.6, s.pos.z); B.set(p.pos.x, p.pos.y + (p.cr > .5 ? .7 : 1.3), p.pos.z); const l = A.distanceTo(B); return l < .6 || !m.spel.muur(A, B, l); };
export function staar(m, s, dt, spelers, bezig) {
  const t = m.t; if (s.staar > 0) { const p = spelers.find(q => q.id === s.blik); s.staar -= dt; if (!bezig) { s.v = 0; s.modus = 13; } s.omkijk = 1; const weg = !p || Math.hypot(p.pos.x - s.pos.x, p.pos.z - s.pos.z) > 9 || Math.abs(p.pos.y - s.pos.y) > 2; if (p && p.v > 1.9 && s.staar > .35 && !bezig) s.staar = .35; /* wie wegrent, haalt hem over */ if (s.staar > 0 && !weg) return !bezig; s.staar = 0; s.omkijk = 0; s.staarT = t + 13 + R() * 14; if (bezig) { s.erna = p?.id; return false; } s.modus = 1; if (p && !weg) {
      if (s.soort === 'luis' && p.v < .25 && !(p.praat > .05) && Math.hypot(p.pos.x - s.pos.x, p.pos.z - s.pos.z) > 1.7) { s.blik = 0; s.modus = 0; s.pad = null; s.afgeleid = t + 6; return false; } /* de Luisteraar is blind: bleef je doodstil, dan weet hij het niet zeker */ m.valAan(s, p); } else s.blik = 0; return false; }
  s.omkijk = 0; if (t < (s.staarT || 0) || (s.modus > 1 && s.modus !== 12 && !bezig) || (s.stT = (s.stT || 0) - dt) > 0) return false; s.stT = .2; let best = null; for (const p of spelers) { if (p.id === s.vangst) continue; const dx = p.pos.x - s.pos.x, dz = p.pos.z - s.pos.z, d = Math.hypot(dx, dz); if (d > 5.5 || d < .9 || Math.abs(p.pos.y - s.pos.y) > 1) continue; const h = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - s.yaw), Math.cos(Math.atan2(dx, dz) - s.yaw))); if (h < 1.75 || !zicht(m, s, p)) continue; best = p; break; }
  if (!best) { s.rugT = 0; return false; } s.rugT = (s.rugT || 0) + .2; if (s.rugT < .8 || R() > .22) return false; s.rugT = 0; s.blik = best.id; s.staar = 1.9 + R() * 1.6; return !bezig;
}

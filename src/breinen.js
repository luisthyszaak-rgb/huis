// Het gedrag van de monsters uit de hogere levels. Draait alleen bij de leider; de anderen krijgen plek en toestand door.
// modus: 0 dwalen, 1 zoeken, 2 jagen, 3 versuft, 4 dood, 5 schok, 6 ligt, 7 sprong (spin), 8 grijpt, 9 haalt uit / ademt in, 10 stormt / krijst, 11 stokstijf (paspop), 12 eet licht
import * as THREE from 'three';
import { ROOMS, roomAt, floorAt } from './plan.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), W1 = V(), W2 = V(), TAU = Math.PI * 2;
const hoekVerschil = (a, b) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
export const kamerVan = p => roomAt(p.x, p.y + 1, p.z);

// ziet s deze speler? Gehurkt en stil achter een meubel word je niet gezien. ver = hoe ver, hoek = halve blikhoek
function ziet(M, s, p, ver, hoek) {
  const dx = p.pos.x - s.pos.x, dy = p.pos.y - s.pos.y, dz = p.pos.z - s.pos.z, d = Math.hypot(dx, dy, dz); if (d > ver || Math.abs(dy) > 3.4) return 0;
  const stil = p.cr > .5 && (p.v || 0) < .3; if (d > 1.6 && s.modus !== 2 && hoekVerschil(s.yaw, Math.atan2(dx, dz)) > hoek) return 0; if (stil && s.modus !== 2 && d > ver * .45) return 0;
  const a = W1.set(s.pos.x, s.pos.y + 1.6, s.pos.z), b = W2.set(p.pos.x, p.pos.y + (p.cr > .5 ? .55 : 1.25), p.pos.z), l = a.distanceTo(b); if (l > .6 && M.spel.muur(a, b, l)) return 0; if (stil && d > 1.3 && M.spel.losTussen?.(a, b)) return 0; return d || .01;
}
// kijken kost een straal door het huis: niet elk beeld, maar zeven keer per seconde
function kijk(M, s, spelers, ver, hoek) {
  if ((s.kijkT || 0) > M.t) return s.gezien && spelers.find(p => p.id === s.gezien) || null; s.kijkT = M.t + .14; let best = null, bd = 1e9; for (const p of spelers) { const d = ziet(M, s, p, ver, hoek); if (d && d < bd) { bd = d; best = p; } }
  s.gezien = best ? best.id : 0; if (best) { s.laatst = best.pos.clone(); s.gezienT = M.t; } return best;
}
function hoort(M, s, gevoelig) { let best = null, bs = 1; for (const o of M.oren) { const d = Math.hypot(o[0] - s.pos.x, (o[1] - s.pos.y - 1) * 1.6, o[2] - s.pos.z), e = o[3] * 3 * gevoelig * (Math.abs(o[1] - s.pos.y - .8) > 2.2 ? .3 : 1) / (1 + d); if (e > bs) { bs = e; best = o; } } return best && V(best[0], best[1], best[2]); }
const afstand = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 2, a.z - b.z);
const geluid = (M, g, p, ...x) => { const q = [p.x, p.y + 1.2, p.z]; M.player.audio?.[g]?.(q, ...x); M.net.geluid(g, q, ...x); };
function dwaal(M, s, dt, snel, ver = 9) { s.modus = 0; if (!s.pad || s.pi >= s.pad.length) { s.rust = (s.rust || 0) + dt; if (s.rust > .6 + (s.rustL || 0)) { s.rust = 0; s.rustL = Math.random() * 2; M.willekeurig(s, ver); } } M.loop(s, dt, snel); }
// jagen op een speler die hij ziet; is die uit beeld, dan naar de laatste plek en daar even zoeken
function jaag(M, s, dt, spelers, snel, geheugen = 6) {
  const p = s.gezien && spelers.find(q => q.id === s.gezien); if (p) { s.modus = 2; M.naar(s, p.pos, .25); M.loop(s, dt, snel, p.pos); return true; }
  if (s.laatst && M.t - (s.gezienT || -99) < geheugen) { s.modus = M.t - s.gezienT < 2.5 ? 2 : 1; M.naar(s, s.laatst, .6); M.loop(s, dt, snel * .85); if (afstand(s.pos, s.laatst) < .8) { s.laatst = null; } return true; } s.laatst = null; return false;
}
function zoekGeluid(M, s, dt, snel, gevoelig) { const g = hoort(M, s, gevoelig); if (g) { s.spoor = g; s.spoorT = M.t + 9; } if (!s.spoor || M.t > s.spoorT) { s.spoor = null; return false; } s.modus = 1; M.naar(s, s.spoor, .8); M.loop(s, dt, snel); if (afstand(s.pos, s.spoor) < 1) s.spoor = null; return true; }

// ---- stormloop: uithalen, dan in een rechte lijn. Raakt hij een muur, dan is hij even van de wereld ----
function vrijeBaan(M, s, p) { const dx = p.x - s.pos.x, dz = p.z - s.pos.z, d = Math.hypot(dx, dz); if (Math.abs(p.y - s.pos.y) > .4) return false; let h = s.pos.y; for (let t = .3; t < d - .3; t += .3) { h = M.vrij(s.pos.x + dx / d * t, s.pos.z + dz / d * t, h); if (h === null) return false; } return true; }
function storm(M, s, dt, spelers, { snel = 6.2, ver = 8.5, wacht = 6, uithaal = .95 } = {}) {
  if (s.haal > 0) { s.haal -= dt; s.modus = 9; s.v = 0; const p = spelers.find(q => q.id === s.stormOp); if (p && s.haal > .3) { const w = Math.atan2(p.pos.x - s.pos.x, p.pos.z - s.pos.z); s.yaw += Math.atan2(Math.sin(w - s.yaw), Math.cos(w - s.yaw)) * Math.min(1, dt * 8); } if (s.haal <= 0) { s.storm = ver; geluid(M, 'storm', s.pos); } return true; }
  if (s.storm > 0) {
    s.modus = 10; const stap = Math.min(snel * dt, .25), x = s.pos.x + Math.sin(s.yaw) * stap, z = s.pos.z + Math.cos(s.yaw) * stap, h = M.vrij(x, z, s.pos.y); s.storm -= stap; M.deuren(s);
    if (h === null || Math.abs(h - s.pos.y) > .3) { s.storm = 0; s.stormT = M.t + wacht; s.stun = 2.6; s.duw = null; s.modus = 3; s.pad = null; geluid(M, 'bons', s.pos); if (s.pos.distanceTo(M.player.pos) < 9) M.fx?.schud(.6); M.fx?.pluim(V(s.pos.x + Math.sin(s.yaw) * .4, s.pos.y + 1.2, s.pos.z + Math.cos(s.yaw) * .4), 8, { snel: .8, grootte: .16 }); return true; }
    s.pos.set(x, h, z); s.v = snel; for (const p of spelers) if (Math.hypot(p.pos.x - x, p.pos.z - z) < .75 && Math.abs(p.pos.y - h) < 1 && M.pak(s, p)) { s.storm = 0; s.stormT = M.t + wacht; } if (s.storm <= 0) { s.storm = 0; s.stormT = M.t + wacht; s.pad = null; } return true;
  }
  const p = s.gezien && spelers.find(q => q.id === s.gezien); if (!p || M.t < (s.stormT || 0)) return false; const d = Math.hypot(p.pos.x - s.pos.x, p.pos.z - s.pos.z); if (d < 2.6 || d > ver || !vrijeBaan(M, s, p.pos)) return false;
  s.haal = uithaal; s.stormOp = p.id; s.pad = null; geluid(M, 'brul', s.pos); return true;
}

export const BREIN = {
  // De Lichtvreter: gaat op licht af, eet lampen leeg en ziet je alleen als je zaklamp brandt (of als je tegen hem aan loopt)
  licht(M, s, dt, spelers) {
    if (s.eet > 0) { s.eet -= dt; s.modus = 12; s.v = 0; if (s.eet <= 0) { const r = s.eetK, l = M.world.lampen[r]; if (l?.vast) { M.spel.zetLamp(r, 0, true); M.net.lamp(r, 0); geluid(M, 'vreet', s.pos); s.vol = Math.min(1, (s.vol || 0) + .34); } s.eetT = M.t + 14; } return; }
    const L = spelers.filter(p => p.zak > .5 || afstand(p.pos, s.pos) < 1.7), p = kijk(M, s, L, 15, Math.PI); if (p || (s.laatst && M.t - s.gezienT < 2.2)) { jaag(M, s, dt, L, 2.45 + (s.vol || 0) * .35, 2.2); return; } s.laatst = null; if (s.modus === 2) s.modus = 0;
    if (M.spel.stroom !== 0 && M.t > (s.eetT || 0)) { const hier = kamerVan(s.pos); if (!s.prooiK || !M.world.lampen[s.prooiK]?.vast) { let best = null, bd = 1e9; for (const r in M.world.lampen) { if (!M.world.lampen[r].vast || r === 'KT' || !ROOMS[r]) continue; const R = ROOMS[r], d = Math.hypot((R.x0 + R.x1) / 2 - s.pos.x, (R.y - s.pos.y) * 3, (R.z0 + R.z1) / 2 - s.pos.z); if (d < bd) { bd = d; best = r; } } s.prooiK = best; s.prooiT = M.t + 45; const n = best && M.plekIn(best); if (n) { s.pad = null; s.padT = 0; M.naar(s, n, 0); } if (!s.pad || !n) { s.prooiK = null; s.eetT = M.t + 12; } /* niets meer te eten: dan gaat hij dwalen */ } else if (M.t > s.prooiT) { s.prooiK = null; s.eetT = M.t + 12; }
      if (s.prooiK) { if (hier === s.prooiK && (!s.pad || s.pi >= s.pad.length - 2)) { s.eet = 3.2; s.eetK = s.prooiK; s.prooiK = null; geluid(M, 'fluister', s.pos); return; } s.modus = 1; if (!s.pad || s.pi >= s.pad.length) { s.pad = null; M.naar(s, M.plekIn(s.prooiK) || s.pos, 1); } M.loop(s, dt, 1.35); return; } }
    if (!zoekGeluid(M, s, dt, 1.2, .35)) dwaal(M, s, dt, .8);
  },
  // De Paspop: staat stokstijf zolang iemand naar haar kijkt. Kijk je weg, dan komt ze.
  pop(M, s, dt, spelers) {
    if ((s.blikT = (s.blikT || 0) - dt) < 0) { s.blikT = .06; s.bekeken = spelers.some(p => { const o = W1.set(p.pos.x, p.pos.y + (p.cr > .5 ? .9 : 1.5), p.pos.z), dx = s.pos.x - o.x, dy = s.pos.y + 1.1 - o.y, dz = s.pos.z - o.z, d = Math.hypot(dx, dy, dz); if (d > 16) return false; if (d > .9) { const cp = Math.cos(p.pitch || 0), c = (-Math.sin(p.yaw) * cp * dx + Math.sin(p.pitch || 0) * dy - Math.cos(p.yaw) * cp * dz) / d; if (c < .62) return false; } for (const h of [1.5, .7]) { W2.set(s.pos.x, s.pos.y + h, s.pos.z); const l = o.distanceTo(W2); if (l < .5 || !M.spel.muur(o, W2, l)) return true; } return false; }); }
    if (M.t < (s.losT || 0)) s.bekeken = false; /* wie haar slaat, breekt de betovering even */ if (s.bekeken) { s.modus = 11; s.v = 0; s.liep = 0; s.blik = 0; if ((s.moe = (s.moe || 0) + dt) > 5) { s.moe = 0; s.slaapT = M.t + 9; geluid(M, 'kraak', s.pos, .4, .05, .6); } return; } /* lang genoeg aangekeken: dan blijft ze een tijdje staan */ s.moe = Math.max(0, (s.moe || 0) - dt * .3);
    let best = null, bd = 13; for (const p of spelers) { const d = afstand(p.pos, s.pos); if (d < bd) { bd = d; best = p; } } s.modus = 11;
    if (best && M.t > (s.slaapT || 0)) { M.naar(s, best.pos, .3); M.loop(s, dt, bd < 4 ? 2.2 : 2.5, best.pos); } else if (M.t > (s.slaapT || 0)) { if (!s.pad || s.pi >= s.pad.length) { if ((s.rust = (s.rust || 0) + dt) > 3) { s.rust = 0; M.willekeurig(s, 12); } } M.loop(s, dt, 1.6); }
    s.liep = (s.liep || 0) + s.v * dt; s.blik = best && !s.bekeken ? best.id : 0; if (s.liep > .85) { s.liep = 0; s.houding = ((s.houding | 0) + 1 + (Math.random() * 4 | 0)) % 6; if (Math.random() < .5) geluid(M, 'kraak', s.pos, .5, .05, .8); }
  },
  // De Slager: ziet goed, loopt zwaar en stormt in een rechte lijn
  slager(M, s, dt, spelers) { if (storm(M, s, dt, spelers)) return; kijk(M, s, spelers, 11, 1.25); if (jaag(M, s, dt, spelers, 1.75, 7)) return; if (!zoekGeluid(M, s, dt, 1.4, .7)) dwaal(M, s, dt, .85, 12); },
  // De Schim: onzichtbaar, stil en geduldig; fel licht maakt hem traag
  schim(M, s, dt, spelers) { kijk(M, s, spelers, 9, 1.7); const k = (s.beschenen || 0) > .5 ? .45 : 1; if ((s.adem = (s.adem || 0) - dt) < 0) { s.adem = 4 + Math.random() * 3; geluid(M, 'hoest', s.pos, 0); } if (jaag(M, s, dt, spelers, 1.95 * k, 5)) return; if (!zoekGeluid(M, s, dt, 1.4 * k, .8)) dwaal(M, s, dt, .95, 12); },
  // De Broedmoeder: groot en log; zolang er eieren zijn komen er jongen bij en geneest ze
  broed(M, s, dt, spelers) {
    const eieren = M.eieren?.() || 0, jong = M.st.filter(q => q.soort === 'jong' && q.modus !== 4).length; if (eieren) s.hp = Math.min(M.maxHp(s), (s.hp ?? M.maxHp(s)) + dt * .12 * eieren);
    if (eieren && jong < 4 && (s.legT = (s.legT ?? 12) - dt) < 0) { s.legT = 13; s.leg = 1.2; M.jong(s); geluid(M, 'spinSis', s.pos); } if (s.leg > 0) { s.leg -= dt; s.modus = 9; s.v = 0; return; }
    if (storm(M, s, dt, spelers, { snel: 4.6, ver: 5, wacht: 7, uithaal: .8 })) return; kijk(M, s, spelers, 9, 1.8); if (jaag(M, s, dt, spelers, 1.6, 6)) return; if (!zoekGeluid(M, s, dt, 1.2, .8)) dwaal(M, s, dt, .7, 7);
  },
  // Spinnenjong: klein en snel; één beet maakt je traag, drie beten zijn te veel
  jong(M, s, dt, spelers) {
    if ((s.oud = (s.oud || 0) + dt) > 70) { s.modus = 4; s.dood ??= .1; return; } let best = null, bd = 9; for (const p of spelers) { const d = afstand(p.pos, s.pos); if (d < bd) { bd = d; best = p; } } if (!best || M.t < (s.bijtT || 0)) return dwaal(M, s, dt, 1.6, 4);
    s.modus = 2; s.dicht = bd < 1; M.naar(s, best.pos, .3); M.loop(s, dt, 2.35, best.pos); if (Math.hypot(best.pos.x - s.pos.x, best.pos.z - s.pos.z) < .55 && Math.abs(best.pos.y - s.pos.y) < .8) { s.bijtT = M.t + 2.4; s.pad = null; M.beet(best); }
  },
  // De Krijser: ademt in, en dan die schreeuw. Sla haar tijdens het inademen en hij komt er niet
  krijs(M, s, dt, spelers) {
    if (s.adem > 0) { s.adem -= dt; s.modus = 9; s.v = 0; if (s.adem <= 0) { s.gil = 1.7; geluid(M, 'krijsLang', s.pos); for (const p of spelers) if (afstand(p.pos, s.pos) < 10) { const a = W1.set(s.pos.x, s.pos.y + 1.5, s.pos.z), b = W2.set(p.pos.x, p.pos.y + 1.2, p.pos.z), l = a.distanceTo(b); if (l < .6 || !M.spel.muur(a, b, l)) M.tref(p, 2); } } return; }
    if (s.gil > 0) { s.gil -= dt; s.modus = 10; s.v = 0; return; } const p = kijk(M, s, spelers, 12, 1.4); if (p && M.t > (s.gilT || 0) && afstand(p.pos, s.pos) > 1.6) { s.gilT = M.t + 13; s.adem = 1.25; s.pad = null; geluid(M, 'sis', s.pos); return; }
    if (jaag(M, s, dt, spelers, 2.15, 6)) return; if (!zoekGeluid(M, s, dt, 1.6, .9)) dwaal(M, s, dt, 1, 12);
  },
  // De Dirigent: hoort elk hart. Na de lange toon staat hij in de kamer waar je was
  dirigent(M, s, dt, spelers) {
    if (s.toon > 0) { s.toon -= dt; s.modus = 9; s.v = 0; if (s.toon <= 0) { const daar = spelers.filter(p => kamerVan(p.pos) === s.toonK), n = M.plekIn(s.toonK, spelers.map(p => p.pos), 1.8); if (n) { s.pos.set(n.x, n.y, n.z); s.pad = null; if (daar[0]) s.yaw = Math.atan2(daar[0].pos.x - n.x, daar[0].pos.z - n.z); geluid(M, 'geestKrijs', s.pos); } s.toonT = M.t + 21; if (!daar.length) { s.stun = 2; s.modus = 3; } } return; }
    const L = spelers.filter(p => kamerVan(p.pos) !== kamerVan(s.pos)); s.toonT ??= M.t + 14; if (M.t > s.toonT && L.length) { const p = L[Math.random() * L.length | 0]; s.toonK = kamerVan(p.pos); if (s.toonK !== 'KT') { s.toon = 3.6; s.pad = null; geluid(M, 'dirigent', p.pos); return; } }
    kijk(M, s, spelers, 10, 1.5); if (jaag(M, s, dt, spelers, 1.85, 5)) return; let best = null, bd = 1e9; for (const p of spelers) { const d = afstand(p.pos, s.pos); if (d < bd) { bd = d; best = p; } } if (best) { s.modus = 1; M.naar(s, best.pos, 1.2); M.loop(s, dt, .95); } else dwaal(M, s, dt, .8);
  },
  // De Huisbaas: wordt sneller en kan meer met elk stuk van de sleutel dat jullie vinden
  baas(M, s, dt, spelers) {
    const n = M.woede?.() || 0; if (n >= 2 && s.toon > 0) return BREIN.dirigent(M, s, dt, spelers); if (n >= 1 && storm(M, s, dt, spelers, { snel: 5.4 + n * .35, wacht: 8 - n, uithaal: 1.05 - n * .08 })) return;
    if (n >= 2) { s.toonT ??= M.t + 10; const L = spelers.filter(p => kamerVan(p.pos) !== kamerVan(s.pos)); if (M.t > s.toonT && L.length && L.length === spelers.length) { const p = L[Math.random() * L.length | 0]; s.toonK = kamerVan(p.pos); if (s.toonK !== 'KT') { s.toon = 3.8; s.pad = null; geluid(M, 'dirigent', p.pos); return; } } }
    kijk(M, s, spelers, 12, 1.3); if (jaag(M, s, dt, spelers, 1.6 + n * .16, 6 + n)) return; if (zoekGeluid(M, s, dt, 1.5 + n * .1, 1)) return;
    if (n >= 3 && spelers.length) { s.modus = 1; M.naar(s, spelers[0].pos, 2); M.loop(s, dt, 1.45); return; } dwaal(M, s, dt, .95, 14);
  },
};

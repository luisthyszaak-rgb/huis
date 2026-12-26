// Besturing vanuit het oog: lopen, rennen, hurken, traplopen, botsen met muren, meubels en losse spullen, gaan zitten.
import * as THREE from 'three';
import { ROOMS, TUIN, floorAt, roomAt, opPad } from './plan.js';
import { Geluid } from './geluid.js';

export const R = .24, EYE = 1.46, HURK = .42; // straal van je lichaam, ooghoogte
const START = { x: 6.1, y: 0, z: 8.9, yaw: 0 };
// Trapleuningen: één doorlopende wand langs de trap, zodat je er niet in blijft haken. [x0,x1,z0,z1,y0,y1]
const LEUNING = [[6.77, 6.87, 3, 6.98, -2.6, 7.2], [6.79, 6.9, 2.9, 3, 0, 2.9], [7.79, 7.86, 3, 7, 6.2, 7.2], [6.77, 7.86, 6.98, 7.02, 6.2, 7.2]];
// Doodlopende spleten achter meubels waar je zijdelings klem kwam te zitten: dicht voor je lijf, niet voor voorwerpen. [x0,x1,z0,z1,vloer]
const DICHT = [[8.2, 8.32, 5.5, 6.9, 3.2], [1.76, 3.04, 7.7, 7.78, 0], [.24, .28, 6.4, 7.56, 0], [4.36, 5.04, 7.24, 7.36, 6.2], [11.96, 12.76, .58, .64, 3.2], [2.74, 2.8, 4.8, 6.08, 6.2], [7.48, 7.54, 9.16, 9.76, 0], [8.2, 8.24, 3.44, 3.96, 0], [-6.36, -5.84, -20.42, -20.34, -.2], [13.92, 14.04, -25.52, -25.28, -.3], /* standbeeld, vaten en houtstapel waar je doorheen liep: */ [.38, .7, 9.22, 9.6, 0], [9.2, 9.8, 1.65, 2.36, -2.6], [11.1, 11.32, .66, 1.05, -2.6]].map(([a, b, c, d, y]) => [a, b, c, d, y, y + 1.6]);
const HOEK = [15, 30, 45, 60, 75].flatMap(g => [g, -g]).map(g => [Math.cos(g * Math.PI / 180), Math.sin(g * Math.PI / 180)]);
export class Player {
  constructor(camera, el, boxes) { boxes.push(...LEUNING, ...DICHT.filter(b => b[2] > 0)); this.dichtTuin = DICHT.filter(b => b[2] < 0);
    Object.assign(this, { camera, el, boxes, los: [], pos: new THREE.Vector3(START.x, START.y, START.z), vel: new THREE.Vector3(), yaw: START.yaw, pitch: -.04, phase: 0, gait: 0, keys: new Set(), locked: false, crouch: 0, bodyYaw: START.yaw, ogen: START.y + EYE, zit: null, zitT: 0, speed: 0 });
    addEventListener('keydown', e => { this.keys.add(e.code); if (this.locked && /^(Arrow|Space|Control|Tab)/.test(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === el; if (this.locked && !on && !this.drag) { this.locked = false; this.keys.clear(); this.onUnlock?.(); } else if (on) this.locked = true; });
    let held = false; el.addEventListener('pointerdown', () => held = true); addEventListener('pointerup', () => held = false);
    addEventListener('mousemove', e => { if (!this.locked || (this.drag && !held)) return; const s = .0021; this.yaw -= Math.max(-150, Math.min(150, e.movementX)) * s; this.pitch = Math.max(-1.42, Math.min(1.42, this.pitch - Math.max(-150, Math.min(150, e.movementY)) * s)); });
    addEventListener('keydown', e => { if (e.code === 'Escape' && this.drag) { this.locked = this.drag = false; this.onUnlock?.(); } });
  }
  async lock() {
    this.audio ??= new Geluid(); this.audio.resume(); this.locked = true; this.drag = false;
    try { await this.el.requestPointerLock(); } catch { this.drag = true; } // geen muisvergrendeling mogelijk: slepen om te kijken
  }
  // Past een cirkel met straal R hier? Geeft de vloerhoogte terug, of null.
  free(x, z, y = this.pos.y) {
    const h = floorAt(x, z, y); if (h === null) return null;
    if (z < .6 && this.vak) { const L = this.vak[(Math.floor(z) + 32) * 40 + Math.floor(x) + 12]; for (const S of [L, this.leef]) if (S) for (const [a, b, c, d, e, f] of S) { if (e > h + 1.72 || f < h + .18) continue; const dx = x - Math.max(a, Math.min(b, x)), dz = z - Math.max(c, Math.min(d, z)); if (dx * dx + dz * dz < R * R) return null; } }
    if (z > -.6) for (const [a, b, c, d, e, f] of this.boxes) { if (e > h + 1.72 || f < h + .18) continue; const dx = x - Math.max(a, Math.min(b, x)), dz = z - Math.max(c, Math.min(d, z)); if (dx * dx + dz * dz < R * R) return null; }
    for (const o of this.los) if (o.raak(x, z, h, R)) return null;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; if (floorAt(x + Math.cos(a) * R, z + Math.sin(a) * R, h, .5) === null) return null; }
    if (roomAt(x, h + 1, z) === 'ZOL' || roomAt(x, h + 1, z) === 'ZAK') { if (h > 6 && 9.7 - Math.abs(x - 6.5) * .4545 - h < (this.crouch > .5 ? 1.2 : 1.72)) return null; }
    return h;
  }
  // botsblokken van de tuin, per vierkante meter gesorteerd zodat zoeken snel gaat
  tuin(L, leef) { this.leef = leef; this.vak = []; for (const b of [...L, ...this.dichtTuin]) for (let j = Math.floor(b[2] - R); j <= Math.floor(b[3] + R); j++) for (let i = Math.floor(b[0] - R); i <= Math.floor(b[1] + R); i++) { const k = (j + 32) * 40 + i + 12; (this.vak[k] ??= []).push(b); } }
  // geraakt door iets dat vliegt: achteruit geduwd, bij een harde klap omver
  duw(x, z, kracht) { if (!Number.isFinite(x + z + kracht)) return; kracht = Math.min(60, kracht); if (this.zit) this.staOp(); const k = this.kn ??= { x: 0, z: 0 }, v = Math.min(5.5, kracht * .55); const l = Math.hypot(x, z) || 1; k.x += x / l * v; k.z += z / l * v; if (kracht > 9 && !(this.omver > 0)) { this.omver = Math.min(2.6, 1 + kracht * .08); this.pitch = Math.min(1.2, this.pitch + .5); } }
  zet(x, z, y, yaw) { this.pos.set(x, floorAt(x, z, y, 1) ?? y, z); this.ogen = this.pos.y + EYE; this.yaw = this.bodyYaw = yaw; this.zit = null; this.zitT = 0; this.vel.set(0, 0, 0); }
  gaZitten(p) { this.zit = p; this.draai = 1.2; this.vel.set(0, 0, 0); this.zitVan = this.pos.clone(); this.zitYaw0 = this.yaw; }
  staOp() { if (!this.zit) return; const z = this.zit; this.zit = null; const c = [z.op, this.zitVan]; for (let r = .5; r < 1.4; r += .15) for (let i = 0; i < 16; i++) { const a = z.yaw + Math.PI + (i & 1 ? 1 : -1) * (i + 1 >> 1) * .39; c.push(new THREE.Vector3(z.x + Math.sin(a) * r, z.vloer, z.z + Math.cos(a) * r)); } for (const p of c) { if (!p) continue; const h = this.free(p.x, p.z, z.vloer); if (h !== null) { this.pos.set(p.x, h, p.z); return; } } this.pos.copy(this.zitVan); }
  update(dt) {
    const k = this.keys, has = (...c) => c.some(x => k.has(x)), on = this.locked && !this.bevroren; let f = 0, s = 0;
    if (on) { f = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown'); s = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'); if (this.stick && !f && !s) { f = this.stick.f; s = this.stick.s; } } // stick: telefoon
    const nu = performance.now(); if (this.gesleurd) { if (nu - this.gesleurd.t > 250) this.gesleurd = null; else { const q = f * 3 + s; if (q && q !== this.gesleurd.q) this.gesleurd.n++; this.gesleurd.q = q; f = s = 0; } } if (nu < (this.omkeerTot || 0)) { f = -f; s = -s; } if (nu < (this.dansTot || 0)) { f = 0; s = Math.sin(nu / 170) > 0 ? 1 : -1; this.yaw += Math.sin(nu / 340) * dt * 1.6; } if (this.zit && this.zitT > .85 && (f || s)) this.staOp();
    this.zitT += ((this.zit ? 1 : 0) - this.zitT) * (1 - Math.exp(-dt * 4.5)); if (!this.zit && this.zitT < .004) this.zitT = 0; if (this.omver > 0) this.omver -= dt; if (this.zit || this.neer || this.toeschouwer || this.omver > 0) f = s = 0;
    const cr = this.neer || this.omver > 0 ? 1 : on && !this.zit && (has('KeyC', 'ControlLeft') || this.hurkVast || (this.crouch > .4 && this.laag())) ? 1 : 0; this.crouch += (cr - this.crouch) * (1 - Math.exp(-dt * 9));
    const sp = (has('ShiftLeft', 'ShiftRight') || this.renVast || this.stick?.ren ? 2.6 : 1.4) * (1 - .5 * this.crouch) * (performance.now() < (this.snelTot || 0) ? 1.35 : 1) * (performance.now() < (this.traagTot || 0) ? .55 : 1) * (this.last || 1), l = Math.max(1, Math.hypot(f, s)), sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    const kn = this.kn ??= { x: 0, z: 0 }, kk = Math.exp(-dt * 3.2); kn.x *= kk; kn.z *= kk; const tx = (-sn * f + cs * s) / l * sp + kn.x, tz = (-cs * f - sn * s) / l * sp + kn.z, a = 1 - Math.exp(-dt * (f || s ? 7 : 10)); this.vel.x += (tx - this.vel.x) * a; this.vel.z += (tz - this.vel.z) * a;
    const ox = this.pos.x, oz = this.pos.z;
    if (!this.zit) {
      const st = Math.ceil(Math.hypot(this.vel.x, this.vel.z) * dt / .04) || 1;
      for (let i = 0; i < st; i++) { const nx = this.pos.x + this.vel.x * dt / st, nz = this.pos.z + this.vel.z * dt / st; const h = this.free(nx, nz); if (h !== null) { this.pos.x = nx; this.pos.z = nz; this.pos.y = h; } else if (!this.glij(nx - this.pos.x, nz - this.pos.z)) { this.vel.multiplyScalar(0); this.losmaken(); break; } }
    } else { const z = this.zit, t = 1 - Math.exp(-dt * 4.5); this.pos.x += (z.x - this.pos.x) * t; this.pos.z += (z.z - this.pos.z) * t; this.pos.y = z.vloer; }
    const v = this.zit ? 0 : Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-4); this.speed = v; const old = this.phase; this.phase += v * dt / (.5 + v * .14) * Math.PI; this.gait += (Math.min(1, v / 1.2) - this.gait) * (1 - Math.exp(-dt * 8));
    if (this.test) { this.phase = this.test; this.gait = 1; }
    if (Math.floor(old / Math.PI) !== Math.floor(this.phase / Math.PI) && v > .3) this.audio?.stap(v, this.surface(), this.crouch);
    // lichaam draait iets later mee dan je hoofd
    if (this.zit) { let d = this.zit.yaw - this.bodyYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.bodyYaw += d * (1 - Math.exp(-dt * 5)); let e = this.yaw - this.bodyYaw; e = Math.atan2(Math.sin(e), Math.cos(e)); if ((this.draai -= dt) > 0) this.yaw = this.bodyYaw + e * Math.exp(-dt * 4.5); else { this.yaw = this.bodyYaw + Math.max(-1.9, Math.min(1.9, e)); } }
    else { let d = this.yaw - this.bodyYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const lim = .7 - .65 * this.gait; if (Math.abs(d) > lim) this.bodyYaw += (d - Math.sign(d) * lim) * (1 - Math.exp(-dt * 9)); }
    if (dt >= 1 && !this.zit) this.bodyYaw = this.yaw;
    const bob = this.gait * .5, zy = this.zitT, doel = this.pos.y + (EYE - HURK * this.crouch) * (1 - zy) + (this.zit || zy ? (this.zitH ?? 1.2) * zy : 0); if (this.zit) this.zitH = this.zit.h - this.zit.vloer + (this.zit.plat ? .76 : .95);
    const dl = this.neer ? this.pos.y + .3 : this.gesleurd ? this.pos.y + .5 : this.omver > 0 ? this.pos.y + .42 : doel; this.ogen += (dl - this.ogen) * (dt >= 1 ? 1 : 1 - Math.exp(-dt * 14)); const y = this.ogen + Math.cos(this.phase * 2) * .017 * bob + Math.sin(performance.now() / 1700) * .0025, sway = Math.sin(this.phase) * .012 * bob;
    this.camera.position.set(this.pos.x + cs * sway, y, this.pos.z - sn * sway); this.camera.rotation.set(this.pitch, this.yaw, -sway * .22, 'YXZ');
    if (this.zit?.plat && !this.gelegen) { this.gelegen = true; this.pitch = .9; } if (!this.zit) this.gelegen = false;
  }
  // Loop je ergens tegenaan, dan glijd je er langs: van alle richtingen die vrij zijn neem je degene die het meest lijkt op waar je heen wilt.
  glij(dx, dz) {
    const l = Math.hypot(dx, dz); if (l < 1e-6) return true; const L = [[dx, 0, dx * dx / l], [0, dz, dz * dz / l]]; for (const [c, s] of HOEK) L.push([(dx * c - dz * s) * c, (dx * s + dz * c) * c, l * c * c]); L.sort((a, b) => b[2] - a[2]);
    for (const [x, z, w] of L) { if (w < l * .03) break; const h = this.free(this.pos.x + x, this.pos.z + z); if (h === null) continue; this.pos.x += x; this.pos.z += z; this.pos.y = h; const k = Math.hypot(this.vel.x, this.vel.z) / l; this.vel.x += (x * k - this.vel.x) * .5; this.vel.z += (z * k - this.vel.z) * .5; return true; }
    return this.free(this.pos.x, this.pos.z) !== null && !(this.vel.x *= .3, this.vel.z *= .3, false);
  }
  laag() { const { x, y, z } = this.pos; return y > 6 && 9.7 - Math.abs(x - 6.5) * .4545 - y < 1.72; }
  // Zit je ineens klem (er viel iets op je plek), dan schuif je naar de dichtstbijzijnde vrije plek.
  losmaken() { if (this.free(this.pos.x, this.pos.z) !== null) return; for (let r = .05; r < 1.2; r += .05) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, x = this.pos.x + Math.cos(a) * r, z = this.pos.z + Math.sin(a) * r, h = this.free(x, z); if (h !== null && roomAt(x, h + 1, z) === roomAt(this.pos.x, this.pos.y + 1, this.pos.z)) { this.pos.set(x, h, z); return; } } }
  surface() { const { x, y, z } = this.pos, r = roomAt(x, y + .3, z); if (r === 'TUIN') { const K = TUIN.kot; return x > K[0] && x < K[1] && z > K[2] && z < K[3] ? 'hout' : z > -.85 ? 'steen' : opPad(x, z) < .8 ? 'grind' : 'gras'; } if ((r === 'SAL' && x > 1.2 && x < 3.7 && z > 5.3 && z < 8.8) || (r === 'EET' && x > .8 && x < 4.2 && z > 1 && z < 3.4) || (r === 'BIB' && x > 9 && x < 12.2 && z > 6 && z < 8.4) || ((r === 'HAL' || r === 'OVL') && x > 5.6 && x < 6.6 && z > 2.6 && z < 8)) return 'kleed'; return x > 6.8 && x < 7.8 && z > 3 && z < 7 && r !== 'K1' ? 'trap' : ROOMS[r].opp; }
}

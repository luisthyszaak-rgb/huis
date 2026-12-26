// Dingen in het huis waar je met E iets mee doet buiten de gewone voorwerpen om: een kluis, een generator, een wapen op de grond...
// Elk punt: p (plek), r (hoe precies je moet mikken), tekst() en druk(), of houd (seconden E ingedrukt houden) met klaar().
import * as THREE from 'three';
const v = new THREE.Vector3(), f = new THREE.Vector3();

export class Punten {
  constructor({ spel, opd, player, camera }) {
    Object.assign(this, { spel, opd, player, camera, L: new Set(), nu: null, prog: 0, blok: false });
    spel.punten = this; const t = opd.tekst.bind(opd), d = opd.druk.bind(opd);
    opd.tekst = () => (!this.player.neer && this.tekst()) || t();
    opd.druk = () => (!this.player.neer && this.druk()) || d();
  }
  voeg(o) { o.r ??= .3; o.max ??= 2.1; this.L.add(o); return o; }
  weg(o) { this.L.delete(o); if (this.nu === o) this.nu = null; }
  kies() {
    const c = this.camera.position; this.camera.getWorldDirection(f); let best = null, bs = 1e9;
    for (const o of this.L) { if (o.aan && !o.aan()) continue; v.subVectors(o.p, c); const d = v.length(); if (d > o.max) continue; const voor = v.dot(f); if (voor < .1) continue; const zij = Math.sqrt(Math.max(0, d * d - voor * voor)); if (zij > o.r + d * .02) continue; const s = zij / d; if (s < bs && !(o.streng ? !this.spel.zietPunt(o.p) : d > .5 && this.spel.muur(c, o.p, d))) { bs = s; best = o; } }
    return best;
  }
  update(dt) {
    if (this.spel.vast || this.spel.sleep || this.player.zit || this.player.neer || !this.player.locked) { this.nu = null; this.prog = 0; return; }
    const o = this.nu = this.kies(), e = this.player.keys.has('KeyE'); if (!e) this.blok = false;
    if (o?.houd && e && !this.blok) { this.prog += dt; o.bezig?.(dt, this.prog / o.houd); if (this.prog >= o.houd) { this.prog = 0; this.blok = true; o.klaar?.(); } } else this.prog = 0;
  }
  tekst() { const o = this.nu; if (!o) return null; const T = o.tekst(); if (!T) return null; if (o.houd) { const n = Math.round(this.prog / o.houd * 10); return ['E ingedrukt houden', T[1] + (this.prog > 0 ? '  ' + '▮'.repeat(n) + '▯'.repeat(10 - n) : '')]; } return T; }
  druk() { const o = this.nu; if (!o || (o.aan && !o.aan())) return false; if (!o.houd) o.druk?.(); return true; }
}

// Meekijken: lig je neer (of ben je al buiten), dan volgt je camera een vriend die nog speelt. Je kijkt over zijn schouder mee en draait zelf rond.
// Je lichaam blijft liggen waar het ligt: je eigen kijkrichting wordt bewaard en tijdens het meekijken niet doorgestuurd.
import * as THREE from 'three';
import { MOBIEL } from './touch.js';
const $ = id => document.getElementById(id), hoek = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Toekijk {
  constructor({ net, opd, player, spel, camera, body }) {
    Object.assign(this, { net, opd, player, spel, camera, body, wie: 0, lijf: null, wacht: 0, oog: new THREE.Vector3(), afst: 1.4, hoogte: 0 }); const e = this.el = document.createElement('div'); e.id = 'mee-kijk'; e.innerHTML = `<button type="button" aria-label="Vorige speler">‹</button><div><b></b><span></span></div><button type="button" aria-label="Volgende speler">›</button>`; document.body.append(e);
    const [a, b] = e.querySelectorAll('button'); for (const [k, r] of [[a, -1], [b, 1]]) k.addEventListener('pointerdown', x => { x.preventDefault(); x.stopPropagation(); this.wissel(r); });
    addEventListener('keydown', x => { if (!this.wie || x.repeat || !player.locked) return; if (/^(ArrowRight|KeyD|Space|KeyE)$/.test(x.code)) this.wissel(1); if (/^(ArrowLeft|KeyA)$/.test(x.code)) this.wissel(-1); });
    addEventListener('pointerdown', x => { if (this.wie && player.locked && x.pointerType !== 'touch' && !e.contains(x.target)) this.wissel(1); });
  }
  lijst() { return [...this.net.sp.values()].filter(p => p.rij.length && !this.opd.neer.has(p.id) && !this.opd.buitenS?.has(p.id)).sort((a, b) => a.id - b.id); }
  wissel(r) { const L = this.lijst(); if (!L.length) return this.stop(); const i = L.findIndex(p => p.id === this.wie), p = L[(i + r + L.length * 2) % L.length]; if (p.id === this.wie) return; this.kies(p); }
  kies(p) { this.wie = p.id; this.net.kijkt = p.id; this.yaw = this.doelYaw = p.st.yaw; this.pitch = -.12; this.vers = true; this.toon(p); }
  toon(p) { const hp = this.opd.hp?.get(p.id) ?? 100, n = this.lijst().length; this.el.querySelector('b').textContent = p.naam; const t = `♥ ${hp}` + (n > 1 && !MOBIEL ? '  ·  klik of ← → voor de volgende' : ''); const s = this.el.querySelector('span'); if (s.textContent !== t) s.textContent = t; this.el.classList.toggle('een', n < 2); }
  stop() { if (!this.wie) return; this.wie = 0; this.net.kijkt = 0; this.body.head(false); document.body.classList.remove('kijkt-mee'); }
  // vóór de speler beweegt: je echte lichaam terugzetten; daarna de camera overnemen
  voor(dt) {
    const P = this.player, O = this.opd, mag = (P.neer || O.buitenIk) && (O.fase === 'bezig' || O.fase === 'gehaald'); P.toeschouwer = O.buitenIk && this.wie > 0;
    if (!mag) { this.wacht = 0; this.stop(); return; }
    this.wacht += dt; if (!this.wie) { if (this.wacht < 2.2 || O.dood?.bezig) return; const L = this.lijst(); if (!L.length) return; const q = P.pos; L.sort((a, b) => a.st.pos.distanceTo(q) - b.st.pos.distanceTo(q)); this.lijfYaw = P.yaw; this.lijfPitch = P.pitch; if (this.spel.zak) this.spel.zaklamp(false); this.kies(L[0]); this.body.head(true); document.body.classList.add('kijkt-mee'); }
    else { this.yaw = P.yaw; this.pitch = P.pitch; }
    P.yaw = this.lijfYaw; P.pitch = this.lijfPitch;
  }
  camera_(dt) {
    if (!this.wie) return; const p = this.net.sp.get(this.wie); if (!p || this.opd.neer.has(this.wie) || this.opd.buitenS?.has(this.wie)) { this.wissel(1); const q = this.net.sp.get(this.wie); if (!this.wie || !q || q === p) { this.stop(); return; } return this.camera_(dt); }
    if (!p.oog) return; const c = this.camera, d = hoek(this.doelYaw, p.st.yaw); this.doelYaw += d; this.yaw += d; this.pitch = Math.max(-1.1, Math.min(.9, this.pitch)); if (this.vers) this.oog.copy(p.oog); else this.oog.lerp(p.oog, 1 - Math.exp(-dt * 14));
    c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); c.position.copy(this.oog); c.updateMatrixWorld(); const r = new THREE.Vector3(.42, .12, 1.75).applyQuaternion(c.quaternion), l = r.length(); r.divideScalar(l); const h = this.spel.straal(this.oog, r, l + .2, null), doel = Math.max(0, Math.min(l, (h ? h.t : 9) - .2)); this.afst = this.vers || doel < this.afst ? doel : this.afst + (doel - this.afst) * (1 - Math.exp(-dt * 5)); this.vers = false;
    c.position.addScaledVector(r, this.afst); c.updateMatrixWorld(); this.net.dichtbij = this.afst < .55 ? this.wie : 0; if ((this.tt = (this.tt || 0) - dt) < 0) { this.tt = .4; this.toon(p); }
  }
  na() { if (!this.wie) { this.net.dichtbij = 0; return; } const P = this.player; this.lijfYaw = P.yaw; this.lijfPitch = P.pitch; P.yaw = this.yaw; P.pitch = this.pitch; }
}

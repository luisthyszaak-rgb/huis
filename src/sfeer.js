// Elk level voelt anders: kleur, mist, kapotte lampen, webben, bloed, paspoppen, en rode randen als er gevaar dichtbij is.
import * as THREE from 'three';
import { level } from './levels.js';
import { ROOMS, RID, roomAt } from './plan.js';
import { tex } from './missie.js';
import { WezenLijf } from './wezens.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), H = Math.PI / 2;

const webTex = () => tex(256, 256, (g, w) => { g.strokeStyle = 'rgba(215,212,205,.55)'; const S = []; for (let i = 0; i < 9; i++) { const a = i / 8 * H, l = w * (.8 + (i * 37 % 10) / 50); S.push([Math.cos(a) * l, Math.sin(a) * l]); g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(...S[i]); g.stroke(); } g.lineWidth = .9; for (let k = 1; k < 11; k++) for (let i = 0; i < 8; i++) { const f = k / 11 * (1 + ((i * 7 + k * 3) % 5) * .012), [a, b] = S[i], [c, d] = S[i + 1]; g.beginPath(); g.moveTo(a * f, b * f); g.quadraticCurveTo((a + c) / 2 * f * .9, (b + d) / 2 * f * .9, c * f, d * f); g.stroke(); } });
const bloedTex = n => tex(256, 256, g => { let z = n * 7919 + 13; const r = () => (z = z * 16807 % 2147483647) / 2147483647; g.fillStyle = 'rgba(62,6,4,.88)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(128 + (r() - .5) * 60, 128 + (r() - .5) * 60, 18 + r() * 36, 14 + r() * 28, r() * 3, 0, 7); g.fill(); } for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = 40 + r() * 80; g.beginPath(); g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1 + r() * 5, 0, 7); g.fill(); } if (n % 2) { g.lineWidth = 26; g.strokeStyle = 'rgba(58,6,4,.6)'; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + (r() - .5) * 80, 256); g.stroke(); } });

export class Sfeer {
  constructor(o) {
    Object.assign(this, o, { sleutel: '', L: level(1), decor: [], poppen: [], kapot: new Set(), t: 0, doelTint: new THREE.Color(1, 1, 1) }); const U = this.U = this.post.out.uniforms || this.post.out.material?.uniforms; this.tint = U?.tint?.value;
    // lampen die in dit level kapot zijn, doen het niet
    const zet = this.spel.zetLamp.bind(this.spel); this.spel.zetLamp = (r, n, stil, meteen, p) => { if (n && this.kapot.has(r)) { if (!stil) { this.player.audio?.knop(p || null); this.net.melding('Die lamp doet het niet meer', 1.5); } return; } return zet(r, n, stil, meteen, p); }; this.zetLamp = zet;
  }
  begin(nr) {
    const L = this.L = this.opd.verhaal?.sfeer || level(nr); for (const d of this.decor) { d.removeFromParent(); d.material.dispose(); } this.decor = []; for (const p of this.poppen) p.weg(); this.poppen = [];
    const oud = this.kapot; this.kapot = new Set(L.donker); for (const r of oud) if (!this.kapot.has(r) && this.basis?.[r]) this.zetLamp(r, 1, true, true); this.basis ??= Object.fromEntries(Object.entries(this.world.lampen).map(([r, l]) => [r, l.vast])); for (const r of this.kapot) if (this.world.lampen[r]) this.zetLamp(r, 0, true, true);
    const mis = window.spel.mis, zaad = mis?.zaad || .5; let z = Math.abs(zaad * 2147483646 | 0) + 5; const rnd = () => (z = z * 16807 % 2147483647) / 2147483647;
    const vlak = (g, m, kamer, p) => { const q = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...m })); this.world.groups[kamer].add(q); q.userData.p = p; this.decor.push(q); return q; };
    if (L.webben) { this.wt ??= webTex(); for (const r of RID) { if (['KT', 'ZOL', 'ZAK'].includes(r) || rnd() < .2) continue; const R = ROOMS[r]; for (const [x, sx] of [[R.x0, 1], [R.x1, -1]]) for (const [zz, sz] of [[R.z0, 1], [R.z1, -1]]) { if (rnd() < .45) continue; const s = .5 + rnd() * .5, y = R.y + R.h - .02, G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([x + sx * .02, y, zz + sz * .02, x + sx * s, y - .03, zz + sz * .03, x + sx * .03, y - s * .75, zz + sz * .03, x + sx * .03, y - .03, zz + sz * s, x + sx * .02, y, zz + sz * .02, x + sx * s, y - .03, zz + sz * .03], 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, .75, 1, 0, .25, .75, 1, 0, 1, 0, .25], 2)); vlak(G, { map: this.wt }, r, V(x + sx * .3, y - .3, zz + sz * .3)); } } }
    if (L.bloed) { this.bt ??= [0, 1, 2].map(bloedTex); for (const r of ['KEU', 'KEU', 'HAL', 'K1', 'K1', 'SAL', 'BAD', 'OVL', 'EET', 'K2', 'LOG']) { const P = mis?.zoek(r, 0, 0, .3, rnd); if (!P) continue; const s = .7 + rnd() * .8, q = vlak(new THREE.PlaneGeometry(s, s), { map: this.bt[rnd() * 3 | 0] }, r, V(P.x, P.h + .3, P.z)); q.rotation.set(-H, 0, rnd() * 6.283); q.position.set(P.x, P.h + .006 + this.decor.length * .0002, P.z); } }
    // roerloze paspoppen: decor, om je te laten twijfelen welke de echte is
    if (L.poppen) for (const r of ['SAL', 'SLP', 'BIB', 'LOG', 'ZOL']) { const P = mis?.zoek(r, 0, 0, .36, rnd); if (!P) continue; const p = new WezenLijf(this.scene, this.world, 'pop'); p.pose(.016, { pos: V(P.x, P.h, P.z), yaw: P.ry, modus: 11, houding: rnd() * 6 | 0 }); p.kamer = r; p.licht(); this.poppen.push(p); }
    this.lt = 0;
  }
  update(dt) {
    const O = this.opd, R = this.fx, c = this.camera.position; this.t += dt; const k = (O.verhaal ? 'v' + O.verhaal.h : '') + O.nr + ':' + (window.spel.mis?.zaad || 0) + ':' + O.tel; if (O.nr && O.fase !== 'wacht' && k !== this.sleutel) { this.sleutel = k; this.begin(O.nr); } if (!this.sleutel) return; const L = this.L;
    // decor krijgt het licht van de plek waar het hangt; paspoppen alleen tekenen als hun kamer in beeld kan zijn
    if ((this.lt -= dt) < 0) { this.lt = .35; const h = (p, k) => k.color.setScalar(.03 + (window.spel.mis?.helder(p.x, p.y, p.z) || 0) * .62); for (const d of this.decor) if (d.parent.visible && d.userData.p.distanceTo(c) < 12) h(d.userData.p, d.material); for (const p of this.poppen) { p.root.visible = this.world.groups[p.kamer].visible; if (p.root.visible) p.licht(); } }
    if (this.tint) { const T = this.tint, fl = O.verhaal?.fl?.bezig && O.verhaal.fl.film, kl = O.verhaal?.kleur, a = 1 - Math.exp(-dt * (fl || kl ? 3 : .8)), n = kl || (fl ? [.8, .93, 1.16] : L.tint); /* een flard uit het verleden is kouder */ T.x += (n[0] - T.x) * a; T.y += (n[1] - T.y) * a; T.z += (n[2] - T.z) * a; }
    if (L.onrust && Math.random() < dt * L.onrust * .05) this.spel.flikker = Math.max(this.spel.flikker || 0, this.spel.t + .25 + Math.random() * .9);
    if (L.mist && Math.random() < dt * L.mist * 9) { const a = Math.random() * 6.283, d = 2 + Math.random() * 3.4, p = V(c.x + Math.cos(a) * d, this.player.pos.y + .12 + Math.random() * .5, c.z + Math.sin(a) * d); if (roomAt(p.x, p.y + .3, p.z) === roomAt(c.x, c.y, c.z)) { const h = .05 + Math.min(1, window.spel.mis?.helder(p.x, p.y, p.z) || 0) * .5; /* mist geeft zelf geen licht */ R.pluim(p, 1, { kleur: [h, h * 1.06, h * 1.15, .02 + L.mist * .025], snel: .12, leven: 6, grootte: .85, groei: .25 }); } }
    // rode randen: pijn, uitgeschakeld, of een monster dat vlak bij je is en op je jaagt
    O.pijn = Math.max(0, (O.pijn || 0) - dt * .8); let gevaar = 0; if (!O.buitenIk) for (const s of this.mon.st || []) if ([2, 8, 9, 10].includes(s.modus)) { const d = s.pos.distanceTo(this.player.pos); if (d < 5) gevaar = Math.max(gevaar, (1 - d / 5) * (.35 + Math.sin(this.t * 7) * .1)); } const rood = Math.min(1, Math.max(O.pijn, gevaar, this.player.neer ? (O.dood?.bezig ? .15 : .7) : 0)); if (this.U) { this.U.rood.value += (rood - this.U.rood.value) * (1 - Math.exp(-dt * 6)); const wit = O.buitenIk ? 1 : 0; this.U.wit.value += (wit - this.U.wit.value) * (1 - Math.exp(-dt * (wit ? .9 : 4))); }
  }
}

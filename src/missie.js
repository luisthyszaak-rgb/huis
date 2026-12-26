// Verstopte opdrachten. Geen lijstje om af te vinken: je vindt ze door rond te kijken op plekken waar je niet zomaar komt.
// Elke ronde zijn er een paar actief. Ze zijn lastig omdat de monsters in de weg lopen. De beloning is geen geld,
// maar een wapen of een kostbaar voorwerp dat je nog naar de kist moet dragen.
// Valt de stroom uit, dan moet iemand in de stookkelder de generator maken, terwijl er geesten door het huis zweven.
import * as THREE from 'three';
import { Bouw, Model, cil, bol, blok, ring, kegel, cap, draai } from './vorm.js';
import { ROOMS, LAMPS, floorAt, roomAt } from './plan.js';
import { Geesten } from './geest.js';
import { WAPENS } from './wapen.js';
import { NIEUW, TIPS } from './opdrachten.js';
import { HOOFD, EXTRA, LEVELS } from './levels.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), H = Math.PI / 2, euro = n => '€ ' + Math.round(n).toLocaleString('nl-BE');
export function tex(w, h, teken) { const c = document.createElement('canvas'); c.width = w; c.height = h; teken(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
let VLAM = null; export const vlamTex = () => VLAM ??= tex(64, 128, (g, w, h) => { const r = g.createRadialGradient(w / 2, h * .62, 2, w / 2, h * .62, w * .5); r.addColorStop(0, 'rgba(255,250,220,1)'); r.addColorStop(.25, 'rgba(255,190,90,.9)'); r.addColorStop(.6, 'rgba(255,110,30,.35)'); r.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = r; g.beginPath(); g.ellipse(w / 2, h * .55, w * .45, h * .45, 0, 0, 7); g.fill(); });

// ---- een missie: model, interactiepunten, gedeelde stand ----
export class Missie {
  constructor(B, id) { this.B = B; this.id = id; this.punten = []; this.aan = false; this.s = {}; }
  get klaar() { return !!this.s.k; }
  punt(o) { const p = this.B.punten.voeg({ ...o, aan: () => this.aan && !this.B.player.neer && (!o.aan || o.aan()) }); this.punten.push(p); return p; }
  deel(s) { this.s = { ...this.s, ...s }; this.B.deel(this.id, this.s); }
  zet(s) { this.s = s || {}; }
  start(s) { this.aan = true; this.wacht = false; this.zet(s || {}); this.hint = false; }
  stop() { this.aan = false; }
  update() { }
  // één keer een korte zin als je het voor het eerst ziet
  zie(p, tekst, ver = 3.5) { if (this.hint || this.klaar || !this.aan) return; const c = this.B.camera.position, d = c.distanceTo(p); if (d > ver) return; const f = this.B.camera.getWorldDirection(V()); if (V().subVectors(p, c).normalize().dot(f) < .8 || this.B.spel.muur(c, p, d)) return; this.hint = true; this.B.net.melding(tekst, 5); }
  beloon(p) { this.B.net.stuur({ t: 'beloon', id: this.id, p: p.map(n => +n.toFixed(3)) }); }
}

export class Missies {
  constructor(o) {
    Object.assign(this, o, { M: {}, stand: {}, stroom: 1, glans: [], zaad: .5 }); this.opd.missies = this;
    this.geesten = new Geesten({ scene: this.scene, spel: this.spel, player: this.player, net: this.net, opd: this.opd, mon: this.mon, camera: this.camera, fx: this.fx, missie: this });
    const l = this.opd.lees.bind(this.opd); this.opd.lees = m => { if (m.t === 'mis') return this.M[m.id]?.zet(this.stand[m.id] = m.s); if (m.t === 'schat') return this.schat(m); if (m.t === 'stroom') return this.zetStroom(m.aan, m.wie); if (m.t === 'gs' || m.t === 'gweg') return this.geesten.lees(m); const r = l(m); if (m.t === 'ronde') this.ronde(m, true); return r; };
    const w = this.opd.welkom.bind(this.opd); this.opd.welkom = (R, m) => { const r = w(R, m); if (R) this.ronde(R, false); return r; };
    this.M.kluis = new Kluis(this, 'kluis'); this.M.kaarsen = new Kaarsen(this, 'kaarsen'); this.M.nest = new Nest(this, 'nest'); this.M.pop = new Pop(this, 'pop'); this.M.sleutels = new Sleutels(this, 'sleutels'); this.M.speeldoos = new Speeldoos(this, 'speeldoos'); this.M.generator = new Generator(this, 'generator'); for (const [id, C] of Object.entries(NIEUW(Missie))) this.M[id] = new C(this, id);
    for (const m of Object.values(this.M)) try { m.maak(); } catch (e) { console.error(e); }
  }
  // wat er in beeld staat: per opdracht één zin, met wat je ervoor krijgt
  tips() { const L = []; for (const [id, m] of Object.entries(this.M)) { if (!m.aan || id === 'generator') continue; let t = null; try { t = m.tip ?? TIPS[id]; } catch { } if (!t) continue; const i = HOOFD.indexOf(id), w = i >= 0 ? LEVELS[i].wapen : EXTRA[id]?.[1] ?? -1; L.push({ hoofd: i >= 0 || id === 'eieren', tekst: t + (id === 'eieren' || id === 'uit' ? '' : w > 0 && !this.opd.wapens?.vrij.has(w) ? `  →  ${WAPENS[w].naam.toLowerCase()}` : '  →  iets kostbaars'), klaar: m.klaar, id }); } if (!this.stroom) L.unshift({ hoofd: true, tekst: 'De stroom is weg: start de generator in de stookkelder' }); return L.filter(x => !x.klaar).sort((a, b) => b.hoofd - a.hoofd); }
  deel(id, s) { this.stand[id] = s; this.net.stuur({ t: 'mis', id, s }); }
  ronde(R, reset) {
    this.zaad = R.zaad || .5; if (reset) this.stand = {}; else this.stand = { ...(R.mstand || {}) }; const act = new Set(R.mis || []), bezig = R.fase === 'bezig' || R.fase === 'gehaald';
    for (const [id, m] of Object.entries(this.M)) { if (id === 'generator') continue; if (id === 'eieren') { bezig && R.msoort?.includes('broed') ? m.start(this.stand[id]) : m.stop(); continue; } if (bezig && act.has(id)) m.start(this.stand[id]); else m.stop(); }
    this.zetStroom(R.stroom ?? 1, null, true); this.M.generator.zet(this.stand.generator || {});
  }
  // ---- de stroom ----
  zetStroom(aan, wie, stil) {
    aan = aan ? 1 : 0; if (aan === this.stroom && stil) return; const was = this.stroom; this.stroom = this.spel.stroom = aan; const g = this.player.audio;
    if (!aan) { for (const a of [...this.spel.stops.keys()]) if (a.type === 'tv' || a.type === 'radio') this.spel.zetAan(a, 0, null, true); if (!stil) { g?.stroomUit(); this.fx.schud(.15); this.net.melding('De stroom is uitgevallen. Ergens in de stookkelder staat een generator…', 6); } this.M.generator.start(this.stand.generator); }
    else { this.M.generator.zet({ ...(this.stand.generator || {}), aan: 1 }); if (was === 0 && !stil) { g?.stroomAan(); this.spel.flikker = this.spel.t + 1.6; this.net.melding((wie ? wie + ' heeft' : 'Iemand heeft') + ' de generator gestart. Het licht is terug.', 4); } }
  }
  // ---- beloning van de server: een wapen ligt er al (via 'wapens'), of een kostbaar voorwerp ----
  schat(m) {
    if (m.wapen !== undefined) { this.net.melding(`Een ${WAPENS[m.wapen].naam.toLowerCase()}! Het ligt in het luikje vlak bij ${m.wie}.`, 5); this.player.audio?.kassa(null); return; }
    const d = this.net.acts.get(m.d)?.d; if (!d) return; this.opd.waarde.set(m.d, m.w); this.opd.basis.set(m.d, m.w); if (this.opd.weg.has(m.d)) this.opd.toonWeer(m.d); d.group.visible = true;
    const v = this.voet(d); this.spel.vanBuiten(d, -1, [m.p[0], m.p[1] + v + .004, m.p[2], ...d.thuis.slice(3), 2], true); this.glans.push({ p: V(...m.p), tot: performance.now() + 40000 });
    this.net.melding(`${m.wie} vond iets kostbaars (${euro(m.w)}). Breng het naar de kist!`, 5); this.player.audio?.kassa(null);
  }
  voet(d) { if (d.voetM !== undefined) return d.voetM; const p = d.p.clone(), q = d.q.clone(), B = new THREE.Box3(); d.group.position.set(...d.thuis.slice(0, 3)); d.group.quaternion.set(...d.thuis.slice(3)); d.group.updateMatrixWorld(true); B.setFromObject(d.group); const r = d.thuis[1] - B.min.y; d.group.position.copy(p); d.group.quaternion.copy(q); d.group.updateMatrixWorld(true); return d.voetM = r; }
  // ---- plekken zoeken (hetzelfde bij iedereen: geen willekeur, geen hurken) ----
  vrij(x, z, y, r = .3) { const h = floorAt(x, z, y); if (h === null || Math.abs(h - y) > .2) return null; for (const [a, b, c, d, e, f] of this.player.boxes) { if (e > h + 1.7 || f < h + .05) continue; if (x + r > a && x - r < b && z + r > c && z - r < d) return null; } for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; if (floorAt(x + Math.cos(a) * r, z + Math.sin(a) * r, h, .5) === null) return null; } if (h > 6 && 9.7 - Math.abs(x - 6.5) * .4545 - h < 1.5) return null; return h; }
  zoek(kamer, px, pz, r = .3, rnd) { const R = ROOMS[kamer]; for (let i = 0; i < 400; i++) { const a = i * 2.39996, d = Math.sqrt(i) * .12, x = rnd ? R.x0 + r + rnd() * (R.x1 - R.x0 - 2 * r) : px + Math.cos(a) * d, z = rnd ? R.z0 + r + rnd() * (R.z1 - R.z0 - 2 * r) : pz + Math.sin(a) * d; if (x < R.x0 + r || x > R.x1 - r || z < R.z0 + r || z > R.z1 - r) continue; const h = this.vrij(x, z, R.y, r); if (h !== null) return { x, z, h, ry: this.weg(x, z, h) }; } return null; }
  weg(x, z, h) { let bx = 0, bz = 0; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); if (this.vrij(x + c * .55, z + s * .55, h, .12) === null) { bx -= c; bz -= s; } } return bx || bz ? Math.atan2(bx, bz) : 0; } // kijkt van de muur weg
  blokkeer(x, z, h, sx, sz, hoog) { this.player.boxes.push([x - sx, x + sx, z - sz, z + sz, h, h + hoog]); }
  update(dt) {
    for (const m of Object.values(this.M)) if (m.aan || m.id === 'generator') try { m.update(dt); } catch (e) { console.error(e); }
    if ((this.tipT = (this.tipT || 0) - dt) < 0) { this.tipT = .5; const k = JSON.stringify(this.tips()); if (k !== this.tipK) { this.tipK = k; this.opd.toon(); } }
    this.geesten.update(dt); const nu = performance.now();
    this.glans = this.glans.filter(g => g.tot > nu); for (const g of this.glans) if (Math.random() < dt * 3 && g.p.distanceTo(this.camera.position) < 14) this.fx.vonken(V(g.p.x + (Math.random() - .5) * .3, g.p.y + .1 + Math.random() * .2, g.p.z + (Math.random() - .5) * .3), 2, { kleur: [1.4, 1.1, .5], snel: .2, leven: 1, grootte: .006, zwaar: -.05 });
  }
  helder(x, y, z) { const c = new Float32Array(18); this.world.lichtOp(x, y, z, c, roomAt(x, y, z)); let s = 0; for (const n of c) s += n; return Math.min(1.2, s / 18 * 1.6 + (this.spel.zak && this.camera.position.distanceTo(V(x, y, z)) < 5 ? .5 : 0)); }
}

// ================= De kluis in de slaapkamer =================
// Een zware kluis met drie cijferwielen. De code staat met bloed op een muur in de badkamer, maar je ziet hem alleen in het licht van je zaklamp.
class Kluis extends Missie {
  maak() {
    const B = this.B, P = B.zoek('SLP', 4.6, 9.55, .35); if (!P) return; this.P = P; const b = new Bouw();
    b.zet(blok(.56, .66, .48), 'groen', 0, .33, 0); b.zet(blok(.6, .04, .52), 'ijzer', 0, .02, 0); b.zet(blok(.6, .03, .52), 'ijzer', 0, .655, 0); for (const s of [-1, 1]) b.zet(cil(.02, .02, .58, 8), 'ijzer', s * .27, .34, .245);
    const deur = new Bouw(); deur.zet(blok(.5, .58, .05), 'groen', .25, 0, .025); deur.zet(blok(.44, .52, .01), 'ijzer', .25, 0, .052); deur.zet(cil(.05, .05, .02, 20), 'chroom', .25, .1, .06, H); deur.zet(cil(.012, .012, .1, 8), 'chroom', .25, .1, .07, 0, 0, H);
    for (let i = 0; i < 3; i++) deur.zet(cil(.028, .028, .035, 16), 'messing', .17 + i * .08, -.08, .065, H); deur.zet(blok(.3, .02, .01), 'goud', .25, .2, .06);
    const m = this.m = new Model(B.world, b.geo(), { seed: .41 }); m.plaats(P.x, P.h, P.z, P.ry, 'SLP'); this.deur = new THREE.Mesh(deur.geo(), m.mat); this.deur.position.set(-.25, .34, .245); m.mesh.add(this.deur); m.mesh.updateMatrixWorld(true); B.blokkeer(P.x, P.z, P.h, .32, .32, .7);
    this.cijfers = [0, 1, 2].map(i => { const t = tex(64, 64, () => { }), mat = new THREE.MeshBasicMaterial({ map: t, transparent: true }), me = new THREE.Mesh(new THREE.PlaneGeometry(.04, .04), mat); me.position.set(.17 + i * .08, -.08, .084); this.deur.add(me); return { t, mat, me }; });
    this.wielen = [0, 1, 2].map(i => this.punt({ p: new THREE.Vector3(), r: .035, max: 1.6, aan: () => !this.klaar, tekst: () => ['E', 'Cijferwiel draaien'], druk: () => this.draai(i) }));
    this.zetPunten();
  }
  zetPunten() { if (!this.m) return; this.m.mesh.updateMatrixWorld(true); this.wielen.forEach((w, i) => w.p.copy(this.cijfers[i].me.getWorldPosition(V()))); }
  start(s) { super.start(s); this.code = [0, 1, 2].map(i => Math.floor(this.B.zaad * [1000, 7919, 104729][i]) % 10); if (this.code.join('') === '000') this.code = [3, 7, 1]; this.maakCode(); this.toon(); }
  stop() { super.stop(); if (this.bloed) this.bloed.visible = false; }
  zet(s) { super.zet(s); this.toon(); }
  draai(i) { const w = [...(this.s.w || [0, 0, 0])]; w[i] = (w[i] + 1) % 10; this.B.player.audio?.kluisKlik(this.wielen[i].p.toArray()); const goed = w.every((n, j) => n === this.code[j]); this.deel({ w, k: goed ? 1 : 0 }); this.toon(); if (goed) { this.B.player.audio?.kluisOpen(this.wielen[1].p.toArray()); this.beloon(this.voor(.45)); } }
  voor(d) { const P = this.P; return [P.x + Math.sin(P.ry) * d, P.h + .01, P.z + Math.cos(P.ry) * d]; }
  toon() { if (!this.cijfers) return; const w = this.s.w || [0, 0, 0]; this.cijfers.forEach((c, i) => { const g = c.t.image.getContext('2d'); g.clearRect(0, 0, 64, 64); g.fillStyle = '#e8dcb8'; g.font = 'bold 46px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(w[i], 32, 34); c.t.needsUpdate = true; }); }
  // de code met bloed op een muur in de badkamer
  maakCode() { const B = this.B; if (!this.bloed) { const o = V(10.4, ROOMS.BAD.y + 1.45, 1.8); let best = null; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, d = V(Math.cos(a), 0, Math.sin(a)), h = B.spel.straal(o, d, 4, null); if (h && h.t > .9 && Math.abs(h.n.y) < .3 && (!best || h.t > best.t)) best = { t: h.t, n: V(h.n.x, 0, h.n.z).normalize(), p: o.clone().addScaledVector(d, h.t) }; } if (!best) return; this.bloedTex = tex(256, 128, () => { }); const me = this.bloed = new THREE.Mesh(new THREE.PlaneGeometry(.7, .35), new THREE.MeshBasicMaterial({ map: this.bloedTex, transparent: true, opacity: 0, depthWrite: false })); me.position.copy(best.p).addScaledVector(best.n, .012); me.lookAt(me.position.clone().add(best.n)); B.world.groups.BAD.add(me); }
    const g = this.bloedTex.image.getContext('2d'); g.clearRect(0, 0, 256, 128); g.fillStyle = 'rgba(110,8,4,.95)'; g.font = 'bold 84px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(128, 64); g.rotate(-.06); g.fillText(this.code.join(' '), 0, 0); g.restore(); for (let i = 0; i < 26; i++) { const x = 30 + Math.random() * 196, y = 70 + Math.random() * 20; g.fillRect(x, y, 3 + Math.random() * 3, 10 + Math.random() * 45); } this.bloedTex.needsUpdate = true; this.bloed.visible = true; }
  update(dt) {
    if (!this.m) return; const B = this.B, c = B.camera, open = this.klaar ? -1.9 : 0; this.deur.rotation.y += (open - this.deur.rotation.y) * (1 - Math.exp(-dt * 3)); if (Math.abs(open - this.deur.rotation.y) > .01) this.zetPunten();
    if ((this.ht = (this.ht || 0) - dt) < 0) { this.ht = .4; const h = B.helder(this.P.x, this.P.h + .4, this.P.z); for (const k of this.cijfers) k.mat.color.setScalar(.15 + h * .7); }
    this.zie(V(this.P.x, this.P.h + .4, this.P.z), 'Een oude kluis met drie cijferwielen. Ergens in huis staat de code…');
    if (this.bloed) { const v = V().subVectors(this.bloed.position, c.position), d = v.length(), f = c.getWorldDirection(V()), zien = B.spel.zak && d < 4.5 && v.dot(f) / d > .9 ? 1 : 0; this.bloed.material.opacity += (zien * .95 - this.bloed.material.opacity) * (1 - Math.exp(-dt * 4)); if (zien && !this.gezien && this.bloed.material.opacity > .7) { this.gezien = true; B.player.audio?.fluister(this.bloed.position.toArray()); } }
  }
}

// ================= Het kaarsenritueel in de kelder =================
// Vijf kaarsen in een cirkel op de vloer. Steek ze allemaal aan. Komt er een monster langs, dan waait alles uit.
class Kaarsen extends Missie {
  maak() {
    const B = this.B, P = B.zoek('K1', 7.4, 8.5, .75); if (!P) return; this.P = P;
    const pent = tex(256, 256, (g) => { g.strokeStyle = 'rgba(90,10,6,.9)'; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.stroke(); g.beginPath(); g.arc(128, 128, 100, 0, 7); g.stroke(); g.beginPath(); for (let i = 0; i <= 5; i++) { const a = -H + i * 4 * Math.PI / 5; g[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); } g.stroke(); });
    this.vloer = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: pent, transparent: true, depthWrite: false })); this.vloer.rotation.x = -H; this.vloer.position.set(P.x, P.h + .004, P.z); B.world.groups.K1.add(this.vloer);
    this.kaars = []; for (let i = 0; i < 5; i++) { const a = -H + i * 2 * Math.PI / 5, x = P.x + Math.cos(a) * .5, z = P.z + Math.sin(a) * .5, hoog = .12 + (i * 37 % 7) * .015, b = new Bouw(); b.zet(cil(.045, .05, .015, 14), 'ijzer', 0, .008, 0); b.zet(draai([[.001, 0], [.022, 0], [.022, hoog - .01], [.019, hoog], [.004, hoog + .005], [.001, hoog + .005]], 12), 'was', 0, .015, 0); for (let d = 0; d < 3; d++) b.zet(cap(.006, .03, 4), 'was', Math.cos(d * 2) * .022, .015 + hoog - .03 - d * .02, Math.sin(d * 2) * .022); b.zet(cil(.0015, .0015, .015, 4), 'zwart', 0, .015 + hoog + .01, 0);
      const m = new Model(B.world, b.geo(), { seed: i * .2 }); m.plaats(x, P.h, z, 0, 'K1'); const vl = new THREE.Sprite(new THREE.SpriteMaterial({ map: vlamTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); vl.scale.set(.035, .07, 1); vl.position.set(x, P.h + .015 + hoog + .045, z); vl.visible = false; B.world.groups.K1.add(vl);
      this.kaars.push({ m, vl, p: V(x, P.h + hoog * .6, z) }); this.punt({ p: V(x, P.h + hoog * .7, z), r: .07, max: 1.9, aan: () => !this.klaar && !(this.s.l || [])[i], tekst: () => ['E', 'Kaars aansteken'], druk: () => this.steek(i) }); }
  }
  zet(s) { super.zet(s); this.toon(); }
  stop() { super.stop(); this.zet({}); }
  steek(i) { const l = [...(this.s.l || [0, 0, 0, 0, 0])]; l[i] = 1; this.B.player.audio?.lucifer(this.kaars[i].p.toArray()); const alles = l.every(Boolean); this.deel({ l, k: alles ? 1 : 0 }); this.toon(); if (l.filter(Boolean).length === 3) this.B.player.audio?.fluister([this.P.x, this.P.h + 1, this.P.z]);
    if (alles) { const p = [this.P.x, this.P.h + .6, this.P.z]; this.B.player.audio?.geestKrijs(p); this.B.fx.flits(V(...p), [1.6, .6, .3], 2.5, .6); this.B.fx.pluim(V(this.P.x, this.P.h + .1, this.P.z), 20, { kleur: [.3, .1, .08, .3], snel: .6, grootte: .3, leven: 2.5 }); this.beloon([this.P.x, this.P.h + .01, this.P.z]); } }
  toon() { if (!this.kaars) return; const l = this.s.l || []; this.kaars.forEach((k, i) => k.vl.visible = !!l[i] && this.aan); }
  update(dt) {
    if (!this.kaars) return; const B = this.B, t = performance.now() / 1000, l = this.s.l || []; this.zie(V(this.P.x, this.P.h + .2, this.P.z), 'Vijf kaarsen in een cirkel op de vloer. Er hangt iets in de lucht…');
    let licht = 0; this.kaars.forEach((k, i) => { if (!k.vl.visible) return; licht++; const f = 1 + Math.sin(t * 13 + i) * .12 + Math.sin(t * 29 + i * 3) * .08; k.vl.scale.set(.035 * f, .07 * (2 - f), 1); });
    if (licht && Math.random() < dt * 4) B.fx.flits(V(this.P.x, this.P.h + .35, this.P.z), [1.5, .8, .35], .35 * licht, .25);
    if (this.vloer && (this.ht = (this.ht || 0) - dt) < 0) { this.ht = .4; this.vloer.material.color.setScalar(.15 + B.helder(this.P.x, this.P.h + .3, this.P.z) * .7 + licht * .08); }
    // een monster dat langs loopt blaast ze uit (de leider beslist)
    if (B.mon.leider && !this.klaar && l.some(Boolean)) for (const s of B.mon.st) if (s.modus !== 4 && s.modus !== 6 && Math.hypot(s.pos.x - this.P.x, s.pos.z - this.P.z) < 2.4 && Math.abs(s.pos.y - this.P.h) < 1.5) { this.deel({ l: [0, 0, 0, 0, 0], k: 0 }); this.toon(); const p = [this.P.x, this.P.h + .2, this.P.z]; B.player.audio?.kaarsUit(p); B.net.geluid('kaarsUit', p); break; }
    if (this.wasL !== licht) { if (this.wasL > licht && !licht) B.player.audio?.kaarsUit([this.P.x, this.P.h + .2, this.P.z]); this.wasL = licht; }
  }
}

// ================= Het spinnennest op de achterkamer =================
// Een cocon hangt aan draden. Een spin bewaakt hem. Snij hem open (E ingedrukt houden) zonder gebeten te worden.
class Nest extends Missie {
  maak() {
    const B = this.B, P = B.zoek('ZAK', 7.6, 9.1, .4); if (!P) return; this.P = P; const top = 9.7 - Math.abs(P.x - 6.5) * .4545, y = P.h + 1.25; this.top = top; const b = new Bouw();
    b.zet(draai([[.001, -.32], [.08, -.28], [.15, -.15], [.17, .02], [.14, .18], [.07, .3], [.01, .36]], 16), 'web'); for (let i = 0; i < 14; i++) b.zet(ring(.15 - Math.abs(i - 7) * .012, .006, 16), 'web', 0, -.25 + i * .04, 0, H + (Math.random() - .5) * .5, 0, (Math.random() - .5) * .4); b.zet(cil(.004, .004, top - y - .3, 4), 'web', 0, .3 + (top - y - .3) / 2, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, L = .9 + Math.random() * .5; const g = cil(.002, .002, L, 3); g.translate(0, L / 2, 0); b.zet(g, 'web', 0, .1, 0, Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1); }
    this.m = new Model(B.world, b.geo(), { seed: .7 }); this.m.plaats(P.x, y, P.z, 0, 'ZAK'); this.y = y;
    const w = new Bouw(); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r = .3 + Math.random() * .9; w.zet(cil(.003, .003, .8 + Math.random(), 3), 'web', P.x + Math.cos(a) * r - P.x, .2, Math.sin(a) * r, Math.random() * 1.4 - .7, 0, Math.random() * 1.4 - .7); } this.web = new Model(B.world, w.geo(), { seed: .3 }); this.web.plaats(P.x, P.h, P.z, 0, 'ZAK');
    this.punt({ p: V(P.x, y, P.z), r: .2, max: 1.8, houd: 4, aan: () => !this.klaar, tekst: () => ['E', 'Cocon opensnijden'], bezig: (dt, f) => this.snij(dt, f), klaar: () => this.open() });
  }
  start(s) { super.start(s); this.toon(); this.zetSpin(); }
  stop() { super.stop(); this.zetSpin(); }
  zet(s) { super.zet(s); this.toon(); this.zetSpin(); }
  zetSpin() { const M = this.B.mon; if (this.aan && !this.klaar && this.P) { M.nest = { kamer: 'ZAK', x: this.P.x, z: this.P.z }; M.extra = ['spin']; } else { M.nest = null; M.extra = []; } }
  snij(dt, f) { const B = this.B, p = V(this.P.x, this.y, this.P.z); if ((this.st = (this.st || 0) - dt) < 0) { this.st = .4; B.player.audio?.scheur(p.toArray()); B.net.geluid('scheur', p.toArray()); B.fx.pluim(p, 2, { kleur: [.8, .78, .72, .4], snel: .3, grootte: .03, leven: 1.2 }); } this.m.mesh.rotation.z = Math.sin(performance.now() / 40) * .05 * f; }
  open() { const B = this.B, p = V(this.P.x, this.y, this.P.z); B.fx.pluim(p, 18, { kleur: [.8, .78, .72, .45], snel: .7, grootte: .05, leven: 2 }); B.fx.bloed(p, V(0, -1, 0), 10); B.player.audio?.spinSis(p.toArray()); this.deel({ k: 1 }); this.toon(); this.zetSpin(); this.beloon([this.P.x, this.P.h + .01, this.P.z]); }
  toon() { if (this.m) this.m.mesh.visible = !this.klaar; }
  update() { if (this.P) this.zie(V(this.P.x, this.y, this.P.z), 'Een cocon, zo groot als een kind. Er zit iets in… en er is iets dat hem bewaakt.', 4.5); }
}

// ================= De pop =================
// Een porseleinen pop die giechelt. Pak haar drie keer: elke keer verdwijnt ze naar een andere kamer. Ze kijkt je aan als je wegkijkt.
const POPKAMER = ['KIN', 'SLP', 'LOG', 'BAD', 'OVL', 'BIB', 'SAL', 'EET', 'ZOL', 'ZAK', 'K1'];
class Pop extends Missie {
  maak() {
    const b = new Bouw(); b.zet(kegel(.1, .2, 14), 'rood', 0, .1, 0); b.zet(bol(.055, 16), 'porselein', 0, .26, 0); b.zet(bol(.058, 14), 'donkerhout', 0, .275, -.012, 0, 0, 0, [1, .9, 1]); for (const s of [1, -1]) { b.zet(bol(.011, 8), 'zwart', s * .02, .265, .048); b.zet(cap(.014, .11, 6), 'porselein', s * .07, .15, .02, .4, 0, s * .5); b.zet(cap(.016, .12, 6), 'porselein', s * .04, .03, .09, H, 0, 0); b.zet(cap(.006, .2, 4), 'donkerhout', s * .05, .2, -.04, .2, 0, s * .2); }
    b.zet(cap(.004, .012, 4), 'rood', 0, .24, .053, H); this.m = new Model(this.B.world, b.geo(), { seed: .9 }); this.punt({ p: V(), r: .18, max: 1.9, aan: () => !this.klaar && !!this.s.p, tekst: () => ['E', 'De pop pakken'], druk: () => this.pak() });
  }
  zet(s) { super.zet(s); this.toon(); }
  stop() { super.stop(); this.m?.weg(); }
  nieuwePlek(behalve) { const B = this.B; for (let i = 0; i < 20; i++) { const k = POPKAMER[Math.random() * POPKAMER.length | 0]; if (k === behalve) continue; const P = B.zoek(k, 0, 0, .25, Math.random); if (P) return { p: [+P.x.toFixed(2), +P.h.toFixed(2), +P.z.toFixed(2)], r: +(P.ry + Math.PI).toFixed(2), kamer: k }; } return null; }
  pak() { const B = this.B, n = (this.s.n || 0) + 1, p = this.s.p; B.player.audio?.giechel(p); B.net.geluid('giechel', p); if (n >= 3) { B.player.audio?.geestKrijs(p); B.fx.pluim(V(...p), 10, { kleur: [.5, .48, .45, .35], snel: .4, grootte: .1 }); this.deel({ n, k: 1, p: null }); this.m.weg(); this.beloon(p); return; }
    const L = this.nieuwePlek(this.s.kamer); if (L) { this.deel({ n, ...L }); B.net.melding(n === 1 ? 'Ze is weg… ergens anders in huis hoor je haar giechelen.' : 'Nog één keer…', 3); } }
  toon() { const s = this.s; if (!this.m) return; if (!this.aan || this.klaar || !s.p) { this.m.weg(); return; } const k = roomAt(s.p[0], s.p[1] + .3, s.p[2]); this.m.plaats(s.p[0], s.p[1], s.p[2], s.r || 0, k); this.punten[0].p.set(s.p[0], s.p[1] + .18, s.p[2]); }
  update(dt) {
    const B = this.B, s = this.s; if (this.aan && !this.klaar && !s.p && B.mon.leider && !this.wacht) { this.wacht = true; const P = B.zoek('KIN', 2.5, 2.2, .25); if (P) this.deel({ p: [+P.x.toFixed(2), +P.h.toFixed(2), +P.z.toFixed(2)], r: +(P.ry).toFixed(2), kamer: 'KIN', n: 0 }); this.toon(); }
    if (!s.p || this.klaar) return; const p = V(...s.p), c = B.camera, d = p.distanceTo(c.position);
    this.zie(V(p.x, p.y + .2, p.z), 'Een oude pop. Ze lijkt je aan te kijken.', 3);
    if (d < 10 && (this.gt = (this.gt || 0) - dt) < 0) { this.gt = 5 + Math.random() * 6; B.player.audio?.giechel([p.x, p.y + .25, p.z]); }
    // als je niet kijkt, draait ze haar hoofd naar jou
    const v = V().subVectors(p, c.position), kijk = v.dot(c.getWorldDirection(V())) / d > .6; if (!kijk && d < 7) { this.m.mesh.rotation.y = Math.atan2(c.position.x - p.x, c.position.z - p.z); this.m.mesh.updateMatrixWorld(); }
    if ((this.ht = (this.ht || 0) - dt) < 0) { this.ht = .5; this.m.licht(p.x, p.y + .3, p.z); }
  }
}

// ================= De sleutels op zolder =================
// Een kist met kettingen en drie hangsloten. De sleutels liggen verspreid; je ziet ze pas als je zaklamp erop valt.
class Sleutels extends Missie {
  maak() {
    const B = this.B, P = B.zoek('ZOL', 9.6, 1.0, .45); if (!P) return; this.P = P; const b = new Bouw(); b.zet(blok(.8, .42, .48), 'donkerhout', 0, .21, 0); for (const x of [-.36, 0, .36]) b.zet(blok(.04, .44, .5), 'ijzer', x, .22, 0); b.zet(cil(.24, .24, .8, 16, 1, false, 0, Math.PI), 'donkerhout', 0, .42, 0, 0, 0, H);
    this.kist = new Model(B.world, b.geo(), { seed: .2 }); this.kist.plaats(P.x, P.h, P.z, P.ry, 'ZOL'); B.blokkeer(P.x, P.z, P.h, .42, .42, .7);
    const k = new Bouw(); for (const s of [-.2, .2]) for (let i = 0; i < 12; i++) k.zet(ring(.026, .006, 8), 'ijzer', s, .05 + i * .05, .255, 0, i % 2 ? H : 0, 0);
    for (let s = -1; s <= 1; s++) { k.zet(blok(.06, .07, .03), 'messing', s * .25, .3, .26); k.zet(ring(.022, .006, 10, Math.PI), 'chroom', s * .25, .345, .26); } for (let i = 0; i < 16; i++) k.zet(ring(.026, .006, 8), 'ijzer', -.4 + i * .053, .64, 0, 0, i % 2 ? H : 0, 0);
    this.ketting = new THREE.Mesh(k.geo(), this.kist.mat); this.kist.mesh.add(this.ketting);
    this.sleutel = new Bouw().zet(ring(.014, .003, 12), 'messing', 0, .004, 0, H).zet(cil(.003, .003, .06, 6), 'messing', .044, .004, 0, 0, 0, H).zet(blok(.012, .004, .014), 'messing', .068, .004, .006).geo();
    this.mod = [0, 1, 2].map(i => new Model(B.world, this.sleutel, { seed: i * .3 }));
    this.mod.forEach((m, i) => this.punt({ p: V(), r: .1, max: 1.9, aan: () => !!this.s.p && !(this.s.g || [])[i], tekst: () => ['E', 'Sleutel oppakken'], druk: () => this.pak(i) }));
    this.punt({ p: V(P.x, P.h + .45, P.z), r: .35, max: 2, aan: () => !this.klaar, tekst: () => { const n = (this.s.g || []).filter(Boolean).length; return ['E', n >= 3 ? 'Sloten openmaken' : `Kist met kettingen (${n} van 3 sleutels)`]; }, druk: () => this.open() });
  }
  zet(s) { super.zet(s); this.toon(); }
  stop() { super.stop(); this.mod?.forEach(m => m.weg()); }
  pak(i) { const g = [...(this.s.g || [0, 0, 0])]; g[i] = 1; this.B.player.audio?.sleutel(this.s.p[i]); this.deel({ g }); this.toon(); const n = g.filter(Boolean).length; this.B.net.melding(n < 3 ? `Een sleutel (${n} van 3)` : 'Alle drie de sleutels. Nu de kist op zolder…', 3); }
  open() { if ((this.s.g || []).filter(Boolean).length < 3) { this.B.player.audio?.kettingen([this.P.x, this.P.h + .4, this.P.z]); return; } const p = [this.P.x, this.P.h + .4, this.P.z]; this.B.player.audio?.kettingen(p); this.B.net.geluid('kettingen', p); this.deel({ k: 1 }); this.toon(); const P = this.P; this.beloon([P.x + Math.sin(P.ry) * .55, P.h + .01, P.z + Math.cos(P.ry) * .55]); }
  toon() { if (!this.mod) return; const s = this.s; this.ketting.visible = !this.klaar; this.mod.forEach((m, i) => { const p = s.p?.[i]; if (!this.aan || !p || (s.g || [])[i]) return m.weg(); m.plaats(p[0], p[1], p[2], i * 2.1, roomAt(p[0], p[1] + .3, p[2])); this.punten[i].p.set(p[0], p[1] + .02, p[2]); }); }
  update(dt) {
    const B = this.B, s = this.s; if (!this.P) return; if (this.aan && !s.p && B.mon.leider && !this.wacht) { this.wacht = true; const L = ['ZOL', 'ZAK', 'LOG'].map(k => B.zoek(k, 0, 0, .15, Math.random)).map(P => P && [+P.x.toFixed(2), +P.h.toFixed(2), +P.z.toFixed(2)]); if (L.every(Boolean)) this.deel({ p: L, g: [0, 0, 0] }); this.toon(); }
    this.zie(V(this.P.x, this.P.h + .4, this.P.z), 'Een kist, dichtgebonden met kettingen. Drie hangsloten…');
    if (this.klaar) return;
    // glinsteren in het licht van je zaklamp
    if (s.p && B.spel.zak) { const c = B.camera, f = c.getWorldDirection(V()); s.p.forEach((p, i) => { if ((s.g || [])[i]) return; const v = V(p[0] - c.position.x, p[1] - c.position.y, p[2] - c.position.z), d = v.length(); if (d < 9 && v.dot(f) / d > .94 && Math.random() < dt * 6) B.fx.vonken(V(p[0], p[1] + .01, p[2]), 1, { kleur: [2, 1.7, .9], snel: .05, leven: .25, grootte: .006, zwaar: 0 }); }); }
  }
}

// ================= De speeldoos in de logeerkamer =================
// Kom je dichtbij, dan begint ze te spelen, en dat hoort elk monster in huis. Zet haar stil (E ingedrukt houden) voor er iets komt.
class Speeldoos extends Missie {
  maak() {
    const B = this.B, P = B.zoek('LOG', 12.4, 9.5, .3); if (!P) return; this.P = P; const b = new Bouw(); b.zet(blok(.4, .5, .4), 'donkerhout', 0, .25, 0); for (const s of [-1, 1]) for (const t of [-1, 1]) b.zet(cil(.02, .02, .5, 8), 'hout', s * .17, .25, t * .17);
    b.zet(blok(.22, .1, .15), 'donkerhout', 0, .55, 0); b.zet(blok(.226, .012, .156), 'goud', 0, .6, 0); b.zet(blok(.22, .13, .012), 'donkerhout', 0, .665, -.072, -.35); b.zet(bol(.004, 6), 'goud', 0, .56, .077);
    this.m = new Model(B.world, b.geo(), { seed: .5 }); this.m.plaats(P.x, P.h, P.z, P.ry, 'LOG'); B.blokkeer(P.x, P.z, P.h, .22, .22, .6);
    const d = new Bouw(); d.zet(cil(.012, .012, .006, 10), 'goud', 0, 0, 0); d.zet(cap(.004, .03, 4), 'porselein', 0, .025, 0); d.zet(bol(.006, 8), 'porselein', 0, .05, 0); d.zet(kegel(.014, .012, 10), 'wit', 0, .025, 0, Math.PI); d.zet(cap(.0018, .022, 3), 'porselein', .01, .05, 0, 0, 0, -1.2); d.zet(cap(.0018, .022, 3), 'porselein', -.01, .05, 0, 0, 0, 1.2);
    this.danser = new THREE.Mesh(d.geo(), this.m.mat); this.danser.position.set(0, .606, 0); this.m.mesh.add(this.danser);
    this.punt({ p: V(P.x, P.h + .58, P.z), r: .15, max: 1.9, houd: 3, aan: () => !this.klaar, tekst: () => ['E', 'De speeldoos stilzetten'], bezig: (dt) => { if (Math.random() < dt * 5) B.player.audio?.kluisKlik([P.x, P.h + .58, P.z]); }, klaar: () => this.stil() });
  }
  zet(s) { super.zet(s); if (!s?.a) this.speelt = 0; }
  stop() { super.stop(); this.speelt = 0; }
  stil() { const B = this.B, P = this.P, p = [P.x, P.h + .58, P.z]; this.deel({ a: 0, k: 1 }); this.speelt = 0; B.player.audio?.klap(p, .5, 'hout', .5); this.beloon([P.x + Math.sin(P.ry) * .4, P.h + .01, P.z + Math.cos(P.ry) * .4]); B.net.melding('In een geheim laatje lag iets…', 3); }
  update(dt) {
    if (!this.P) return; const B = this.B, P = this.P, p = V(P.x, P.h + .58, P.z), d = p.distanceTo(B.camera.position);
    if (!this.klaar && !this.s.a && d < 3.2 && Math.abs(B.camera.position.y - P.h - 1.4) < 1) { this.deel({ a: 1 }); B.net.melding('Een speeldoos begint vanzelf te spelen…', 3); }
    if (this.s.a && !this.klaar) { this.danser.rotation.y += dt * 2.2; if ((this.speelt -= dt) <= 0) this.speelt = (B.player.audio?.speeldoos(p.toArray(), 1) || 4.6) - .05; if (B.mon.leider && (this.lok = (this.lok || 0) - dt) < 0) { this.lok = 1.5; B.mon.hoor(p.toArray(), 4.5); } }
  }
}

// ================= De generator in de stookkelder =================
// Alleen als de stroom uitvalt: kap open, draden herstellen (E houden, vonken), en drie keer aan het koord trekken. Dat maakt lawaai.
class Generator extends Missie {
  maak() {
    const B = this.B, P = B.zoek('K2', 11.2, 6.3, .45); if (!P) return; this.P = P; const b = new Bouw();
    for (const s of [-1, 1]) { b.zet(cil(.018, .018, .7, 8), 'ijzer', s * .32, .04, 0, 0, 0, H); b.zet(cil(.018, .018, .45, 8), 'ijzer', s * .32, .26, -.2); b.zet(cil(.018, .018, .45, 8), 'ijzer', s * .32, .26, .2); b.zet(cil(.018, .018, .42, 8), 'ijzer', s * .32, .48, 0, H); }
    b.zet(blok(.36, .26, .3), 'verf', -.1, .2, 0); b.zet(cil(.11, .11, .28, 16), 'staal', .15, .2, 0, 0, 0, H); for (let i = 0; i < 8; i++) b.zet(cil(.115, .115, .008, 16), 'ijzer', .05 + i * .028, .2, 0, 0, 0, H);
    b.zet(cap(.12, .42, 12), 'verf', 0, .44, 0, 0, 0, H); b.zet(cil(.03, .03, .03, 10), 'zwart', -.08, .58, 0); b.zet(cil(.018, .02, .22, 8), 'roest', .3, .22, .16, H); b.zet(blok(.16, .1, .1), 'zwart', -.22, .22, .17); b.zet(blok(.05, .025, .025), 'zwart', .28, .3, -.18); b.zet(cil(.003, .003, .1, 4), 'zwart', .28, .33, -.14, H);
    this.m = new Model(B.world, b.geo(), { lak: 0xa02818, seed: .66 }); this.m.plaats(P.x, P.h, P.z, P.ry, 'K2'); B.blokkeer(P.x, P.z, P.h, .4, .4, .65);
    const k = new Bouw(); k.zet(blok(.3, .2, .012), 'verf', .15, 0, 0); k.zet(blok(.06, .02, .02), 'zwart', .25, 0, .012); this.kap = new THREE.Mesh(k.geo(), this.m.mat); this.kap.position.set(-.25, .2, .155); this.m.mesh.add(this.kap);
    const dr = new Bouw(); for (let i = 0; i < 4; i++) dr.zet(cil(.004, .004, .2, 4), ['rood', 'geel', 'blauw', 'zwart'][i], -.1 + (i - 1.5) * .03, .2, .148, 0, 0, (i - 1.5) * .3); this.draden = new THREE.Mesh(dr.geo(), this.m.mat); this.m.mesh.add(this.draden);
    const W = (x, y, z) => V(x, y, z).applyMatrix4(this.m.mesh.matrixWorld); this.W = W; this.m.mesh.updateMatrixWorld(true);
    this.punt({ p: W(-.1, .2, .2), r: .18, max: 1.9, aan: () => this.uit() && !this.s.d, tekst: () => ['E', 'De kap openmaken'], druk: () => { this.deel({ d: 1 }); B.player.audio?.klap(W(-.1, .2, .2).toArray(), .5, 'metaal', 1); } });
    this.punt({ p: W(-.1, .2, .2), r: .18, max: 1.9, houd: 3.5, aan: () => this.uit() && this.s.d && !this.s.f, tekst: () => ['E', 'De draden herstellen'], bezig: (dt) => this.vonk(dt), klaar: () => { this.deel({ f: 1 }); B.player.audio?.zap(W(-.1, .2, .2).toArray()); } });
    this.punt({ p: W(.28, .3, -.15), r: .12, max: 1.9, aan: () => this.uit() && this.s.f, tekst: () => ['E', 'Aan het koord trekken'], druk: () => this.trek() });
  }
  uit() { return this.B.stroom === 0 && !this.s.aan; }
  start(s) { this.aan = true; this.zet(s || {}); this.hint = false; }
  zet(s) { this.s = s || {}; if (this.s.aan && this.motor === undefined) { this.motor = this.B.player.audio?.motor(this.W(0, .3, 0).toArray()) || null; setTimeout(() => { this.motor?.(); this.motor = undefined; }, 9000); } }
  vonk(dt) { if (Math.random() < dt * 9) { const p = this.W(-.1 + (Math.random() - .5) * .1, .2, .17); this.B.fx.vonken(p, 5, { snel: 1.8 }); this.B.fx.flits(p, [1.2, .9, .6], .5, .05); if (Math.random() < .3) { this.B.player.audio?.zap(p.toArray()); this.B.fx.boog(p, p.clone().add(V((Math.random() - .5) * .1, .05, .03)), { leven: .06, dik: .003 }); } } }
  trek() { const B = this.B, n = (this.s.n || 0) + 1, p = this.W(.3, .22, .16); B.player.audio?.hoest(p.toArray(), n); B.net.geluid('hoest', p.toArray(), n); B.fx.pluim(p, 6 + n * 3, { kleur: [.2, .2, .2, .35], snel: .4, grootte: .1, leven: 2 }); this.ruk = .3;
    if (n >= 3) { this.deel({ n, aan: 1 }); B.net.stuur({ t: 'stroom', aan: 1 }); B.zetStroom(1, 'Jij'); this.beloon(this.W(0, 0, .6).toArray().map((v, i) => i === 1 ? this.P.h + .01 : v)); } else this.deel({ n }); }
  update(dt) {
    if (!this.P) return; const B = this.B, open = this.s.d && !this.s.aan ? -1.6 : 0; this.kap.rotation.y += (open - this.kap.rotation.y) * (1 - Math.exp(-dt * 4)); this.draden.visible = !!this.s.d;
    if (this.ruk > 0) { this.ruk -= dt; this.m.mesh.position.x = this.P.x + (Math.random() - .5) * .01; } if (this.s.aan && this.motor) this.m.mesh.position.y = this.P.h + Math.sin(performance.now() / 18) * .002;
    if (B.stroom === 0) this.zie(this.W(0, .3, 0), 'De generator. Kap open, draden herstellen, en dan aan het koord trekken.', 3.5);
    if (B.stroom === 0 && this.s.d && !this.s.f && Math.random() < dt * 1.5) { const p = this.W(-.1, .2, .17); B.fx.vonken(p, 2, { snel: 1 }); }
  }
}

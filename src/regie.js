// De regisseur: de gedeelde basis van het verhaal (verhaal.js) en de ontsnapping (ontsnap.js). Allebei spelen ze in het gewone huis, zonder buit of levels van de server.
// Een draaiboek is een generator. Wat het teruggeeft met yield is een aantal seconden, een functie (dt) => klaar?, een rijtje daarvan (tegelijk), of een taak { tekst, hoe, doel, klaar }.
// Alles loopt op de speltijd: pauze is ook echt pauze, en als je neergaat staat het draaiboek stil tot je weer bij bent.
import * as THREE from 'three';
import { ROOMS, roomAt } from './plan.js';
import { MOBIEL } from './touch.js';
import { Lijf as Geest } from './geest.js';
import { Flard, samen } from './flard.js';
export const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), euro = n => '€ ' + Math.round(n).toLocaleString('nl-BE'), A = MOBIEL ? 1 : 0;
// de knoppen, op de computer en op de telefoon
export const KNOP = { lopen: ['Z Q S D om te lopen, je muis om te kijken', 'Linkerduim om te lopen, rechterduim om te kijken'], kijk: ['Beweeg je muis', 'Veeg met je rechterduim'], licht: ['Druk op F', 'Open de tas rechts en kies de zaklamp'], e: ['Kijk ernaar en druk op E', 'Kijk ernaar en tik op de E-knop'], hurk: ['Houd C ingedrukt', 'Tik op de knop met het pijltje omlaag'], pak: ['Kijk ernaar en druk op E om het te pakken', 'Kijk ernaar en tik op Pak'], gooi: ['Pak het met E. Houd daarna E even ingedrukt om te gooien', 'Tik op Pak en daarna op Gooi'], leg: ['Houd het boven de kist en druk op E', 'Houd het boven de kist en tik op Leg neer'], sla: ['Druk op Q', 'Tik op de grote rode knop'], ren: ['Houd Shift ingedrukt', 'Tik op Ren'], houd: ['Houd E ingedrukt', 'Houd de E-knop ingedrukt'] };
export const hoe = k => KNOP[k][A];
export const VOORDEUR = V(6.1, 1.15, 9.8);

export class Regie {
  constructor(o) {
    Object.assign(this, { aan: false, h: 0, st: 0, L: [], figuren: [], kamer: 'HAL', zwart: null, fl: null, G: null, wacht: 0, taak: null, dingen: [], kleur: null }, o);
    const S = this.spel, g = S.gooi.bind(S); S.gooi = () => { if (S.vast && this.aan) this.gegooid = Math.max(.01, this.st); return g(); };
    // deuren die op slot zitten: wie nu de regie heeft, beslist
    if (!S.metSlot) { S.metSlot = true; const sch = S.schakel.bind(S); S.schakel = (d, stand, lijst) => { const id = d.act.deur, n = stand ?? (d.doel ? 0 : 1); if (id && n && !lijst && this.opd.verhaal?.deurDicht?.(id)) return; return sch(d, stand, lijst); }; }
    const door = () => { if (this.zwart && this.player.locked && performance.now() - this.zwart.t0 > 500) this.zwart.wacht = 0; }; addEventListener('pointerdown', door); addEventListener('keydown', e => { if (/^(KeyE|Space|Enter)$/.test(e.code)) door(); });
  }
  deurDicht(id) { if (id !== 'tuin') return false; this.net.melding('Aan de andere kant is een muur gemetseld', 3); this.klank('slot', this.spel.deuren[id]?.[0]?.c); return true; }
  get pauze() { return this.aan && !this.player.locked; }
  aanzetten(bezit = []) { this.aan = true; this.opd.verhaal = this; document.body.classList.add('verhaal'); this.net.begin = () => ({ v: 1, w: bezit }); }
  stop() { if (!this.aan) return; this.ruim(); this.aan = false; this.opd.verhaal = null; this.opd.el.textContent = ''; this.zwart = null; this.kleur = null; this.player.bevroren = false; this.player.last = 1; $('zwart').classList.remove('aan'); document.body.classList.remove('verhaal', 'flard', 'toen', 'dichtbij'); for (const id of ['les', 'zeg', 'pijl']) $(id).classList.remove('aan'); }
  ruim() { this.flardWeg(); this.L = []; this.taak = null; for (const f of this.figuren) f.lijf.weg(); this.figuren = []; this.fig = null; for (const d of this.dingen) this.dingWeg(d, true); this.dingen = []; this.mon.st = []; this.elk = null; }

  // ---- het draaiboek ----
  speel(G) { this.G = G; this.wacht = 0; }
  maakWacht(w) { return Array.isArray(w) ? samen(w.map(x => this.maakWacht(x))) : w && typeof w === 'object' ? this.zetTaak(w) : w ?? 0; }
  zetTaak(o) { let af = false; this.taak = o; o.t = 0; this.veiligHier(); this.les(); return dt => { if (af) return true; o.t += dt; o.elk?.(dt); if (!(o.klaar ? o.klaar() : true)) return false; af = true; if (this.taak === o) { this.taak = null; if (o.tekst) { $('les').classList.add('af'); clearTimeout(this.afT); this.afT = setTimeout(() => { $('les').classList.remove('af'); if (!this.taak) $('les').classList.remove('aan'); }, 900); this.player.audio?.toon?.(this.player.audio.plek(null, .16), this.player.audio.c.currentTime, .5, 523, 523, .05); } } return true; }; }
  verder(dt) { for (let n = 0; this.G && n < 30; n++) { if (typeof this.wacht === 'function') { if (!this.wacht(dt)) return; } else if ((this.wacht -= dt) > 0) return; dt = 0; const G = this.G, r = G.next(); if (this.G !== G) return; if (r.done) { this.G = null; this.afgelopen?.(); return; } this.wacht = this.maakWacht(r.value); } }
  veiligHier() { this.veilig = this.player.pos.clone(); this.veiligY = this.player.yaw; }
  update(dt) {
    if (!this.aan || this.pauze) return; if (this.zwart) return this.zwartVerder(dt);
    const p = this.player.pos; this.kamer = roomAt(p.x, p.y + 1, p.z); this.st += dt; for (const q of [...this.L]) if ((q.s -= dt) <= 0) { this.L.splice(this.L.indexOf(q), 1); q.f(); }
    for (const f of [...this.figuren]) { f.lijf.pose(dt, f, this.camera); if (f.st === 2 && (f.weg -= dt) < 0) { f.lijf.weg(); this.figuren.splice(this.figuren.indexOf(f), 1); if (this.fig === f) this.fig = null; } }
    this.fl?.update(dt); this.elk?.(dt); for (const d of [...this.dingen]) d.beeld?.(dt); if (this.player.neer) return; this.verder(dt); if (this.aan && !this.zwart) this.wijs(dt);
  }
  // ---- een ding dat je kunt pakken of gebruiken: een model met een E-punt ----
  // o: model (Model of null), p, kamer, ry, r, max, tekst (of functie), druk, houd, bezig, aan, blijft
  zetDing(o) { const d = { ...o, p: o.p.clone() }; if (d.model) { d.model.plaats(d.p.x, d.p.y - (o.dy || 0), d.p.z, o.ry || 0, o.kamer); d.model.mesh.visible = true; } if (o.tekst) d.punt = this.pnt.voeg({ p: d.p, r: o.r || .3, max: o.max || 2.1, houd: o.houd, streng: o.streng, aan: o.aan, tekst: () => { const t = typeof o.tekst === 'function' ? o.tekst() : o.tekst; return t ? ['E', t] : null; }, bezig: o.bezig, druk: () => this.gebruik(d), klaar: () => this.gebruik(d) }); this.dingen.push(d); return d; }
  gebruik(d) { if (d.weg) return; const r = d.druk?.(d); if (r !== false && !d.blijft) this.dingWeg(d); }
  dingWeg(d, alles) { if (!d || d.weg) return; d.weg = true; if (d.punt) this.pnt.weg(d.punt); if (d.model) { d.model.weg(); if (!d.houMat) { d.model.mesh.geometry.dispose(); d.model.mat.dispose(); } } if (!alles) this.dingen.splice(this.dingen.indexOf(d), 1); }
  straks(s, f) { this.L.push({ s, f }); }
  klank(n, p, ...x) { return this.player.audio?.[n]?.(p?.toArray ? p.toArray() : p, ...x); }
  schud(k) { this.fx?.schud(k); }
  achter(d) { const p = this.player.pos, y = this.player.yaw; return V(p.x + Math.sin(y) * d, p.y + 1.5, p.z + Math.cos(y) * d); }
  open(id) { return this.world.openheid[id] || 0; }
  sluit(id) { const D = this.spel.deuren[id]; if (D?.[0]?.doel) { this.spel.schakel(D[0], 0); this.klank('dicht', D[0].c, 1.6); } }
  tv() { return this.world.house.acts.find(a => a.type === 'tv'); } tvAan() { return this.spel.stops.has(this.tv()); } zetTv(n) { this.spel.zetAan(this.tv(), n); }
  stappenBoven() { for (let i = 0; i < 6; i++) this.straks(.2 + i * .52, () => this.klank('monsterStap', V(6.4, 3.3, 7 - i * .9), 1)); }
  ziet(p, k = .9) { const c = this.camera, v = V().subVectors(p, c.position), d = v.length(); return v.dot(c.getWorldDirection(V())) / d > k && !this.spel.muur(c.position, p, Math.max(.3, d)); }
  figuur(x, y, z, yaw) { this.figuurWeg(); const f = this.fig = { pos: V(x, y, z), yaw, st: 0, weg: 1.6, lijf: new Geest(this.scene) }; this.figuren.push(f); return f; }
  figuurWeg() { if (this.fig) { this.fig.st = 2; this.fig = null; } }
  ding(naam, kamer) { const d = this.spel.ding.find(d => d.p && d.act.naam === naam && d.kamer === kamer && !this.opd.weg.has(d.act.id)); return d?.p || null; }
  zetFlard(def) { this.flardWeg(); return this.fl = new Flard(this, def); }
  flardWeg() { this.fl?.weg(); this.fl = null; }
  zeg(t, s = 4, wie = '') { const e = $('zeg'); e.textContent = t; if (wie) { const b = document.createElement('b'); b.textContent = wie; e.prepend(b); } e.classList.add('aan'); clearTimeout(this.zegT); this.zegT = setTimeout(() => e.classList.remove('aan'), s * 1000); }
  les() { const s = this.taak, w = x => typeof x === 'function' ? x(this) : x || ''; if (!s?.tekst) { if (!$('les').classList.contains('af')) $('les').classList.remove('aan'); return; } $('les').classList.remove('af'); $('lestekst').textContent = w(s.tekst); $('leshoe').textContent = w(s.hoe); $('les').classList.add('aan'); }
  plek(k, x, z, r = .25) { return this.mis.zoek(k, x, z, r) || { x, z, h: ROOMS[k].y }; }
  bij(p, d = 1.5) { const q = this.player.pos; return Math.hypot(q.x - p.x, q.z - p.z) < d && Math.abs(q.y - (p.h ?? p.y)) < 1.7; }
  toon() { this.opd.el.textContent = ''; $('zij')?.replaceChildren(); this.wap?.toon(); $('neer')?.classList.toggle('aan', !!this.player.neer); }
  // een lichtje dat je de weg wijst: langs deuren en trappen, niet dwars door de muur
  wijs(dt) {
    const e = $('pijl'), s = this.taak, d = s && s.t > (s.na ?? 0) ? (typeof s.doel === 'function' ? s.doel(this) : s.doel) : null; if (!d) { e.classList.remove('aan'); return; } const c = this.camera, cp = c.position;
    if ((this.wt = (this.wt || 0) - dt) < 0 || this.wd !== d && !(this.wp && this.wd?.distanceToSquared?.(d) < .04)) { this.wt = .3; this.wd = d.clone(); let p = d.clone(), ver = cp.distanceTo(d); if (ver > .6 && this.spel.muur(cp, d, ver)) { const K = this.mon.weg(this.player.pos, V(d.x, d.y - .9, d.z)); if (K?.length > 1) { ver = 0; for (let i = 1; i < K.length; i++) ver += Math.hypot(K[i].x - K[i - 1].x, K[i].y - K[i - 1].y, K[i].z - K[i - 1].z); let b = K[Math.min(2, K.length - 1)]; for (let i = Math.min(K.length - 1, 34); i > 1; i--) { const q = V(K[i].x, K[i].y + 1.05, K[i].z), l = cp.distanceTo(q); if (l < .6 || !this.spel.muur(cp, q, l)) { b = K[i]; break; } } p = V(b.x, b.y + 1.05, b.z); } } this.wp = p; this.wv = ver; }
    const q = V().copy(this.wp).project(c), w = innerWidth, h = innerHeight, achter = q.z > 1; let x = achter ? -q.x : q.x, y = achter ? -1 : q.y; const rand = achter || Math.abs(x) > .9 || Math.abs(y) > .8; if (achter && Math.abs(x) < .9) x = x < 0 ? -.9 : .9; x = Math.max(-.9, Math.min(.9, x)); y = Math.max(-.62, Math.min(.72, y));
    e.style.transform = `translate(${(x * .5 + .5) * w}px,${(-y * .5 + .5) * h}px)`; e.classList.toggle('rand', rand); e.classList.add('aan'); const t = `${Math.max(1, Math.round(this.wv))} m`; if ($('pijlver').textContent !== t) $('pijlver').textContent = t;
  }
  // zwart beeld met zinnen, aan het begin en het einde
  donker(R, na) { this.zwart = { R, n: -1, wacht: .4, na, t0: performance.now() }; for (const i of ['les', 'pijl', 'zeg']) $(i).classList.remove('aan'); this.player.bevroren = true; $('zwarttekst').replaceChildren(); $('zwart').classList.add('aan'); }
  zwartVerder(dt) {
    for (const q of [...this.L]) if ((q.s -= dt) <= 0) { this.L.splice(this.L.indexOf(q), 1); q.f(); }
    const Z = this.zwart; if ((Z.wacht -= dt) > 0) return; Z.n++; Z.t0 = performance.now(); if (Z.n < Z.R.length) { const p = document.createElement('p'); p.textContent = Z.R[Z.n]; $('zwarttekst').append(p); Z.wacht = 1.8 + Z.R[Z.n].length * .045; return; }
    this.zwart = null; this.player.bevroren = false; $('zwart').classList.remove('aan'); Z.na?.();
  }
}

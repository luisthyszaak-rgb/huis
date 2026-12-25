// Klusjes die je onderweg tegenkomt. Kom je in de buurt van iets, dan verschijnt de klus.
// Klaar = melden aan de server (één keer per ronde voor het hele team); de beloning geldt voor iedereen.
import * as THREE from 'three';

const euro = n => '€ ' + Math.round(n).toLocaleString('nl-BE');
const BELONING = { geld: '', slaap: 'de monsters slapen 15 s', zicht: 'waardevolle spullen zie je 25 s door muren', snel: 'iedereen loopt 30 s sneller', op: 'wie neerligt, staat weer op' };
const KELDER = -1.2;

// soort: 'druk' telt keren dat je iets gebruikt (type, voorwaarde, aantal); 'ding' kijkt waar een voorwerp ligt; 'monster' kijkt naar de monsters
const KLUS = [
  { id: 'toilet', type: 'spoelen', tekst: 'Spoel het toilet door', n: 1 },
  { id: 'bad', type: 'bad', tekst: 'Ga even in bad liggen', n: 1 },
  { id: 'thee', type: 'ketel', tekst: 'Zet water op voor thee', n: 1 },
  { id: 'muziek', type: 'muziek', tekst: 'Speel 4 keer muziek', n: 4 },
  { id: 'tv', type: 'tv', tekst: 'Lok een monster naar de televisie (zet hem aan)', lok: 'tv' },
  { id: 'radio', type: 'radio', tekst: 'Lok een monster naar de radio (zet hem aan)', lok: 'radio' },
  { id: 'klok', type: 'klok', tekst: 'Wind de klok 3 keer op', n: 3 },
  { id: 'ramen', type: 'raam', tekst: 'Sluit 3 ramen tegen de tocht', n: 3 },
  { id: 'lampen', type: 'licht', tekst: 'Doe 5 lampen uit', n: 5, als: (a, s) => !s.world.lampen[a.room]?.vast },
  { id: 'handen', type: 'kraan', tekst: 'Was je handen (draai een kraan open)', n: 1, als: (a, s) => s.stops.has(a) },
  { id: 'lades', type: 'schuif', tekst: 'Doorzoek 6 lades en kastjes', n: 6 },
  { id: 'gordijnen', type: 'gordijn', tekst: 'Trek 4 gordijnen dicht of open', n: 4 },
  { id: 'badeend', ding: 'Badeend', tekst: 'Leg de badeend in het bad', bij: s => s.world.house.acts.find(a => a.type === 'bad')?.box, r: .9 },
  { id: 'wekker', ding: 'Wekker', tekst: 'Gooi de wekker vlak bij een monster', gooi: true },
  { id: 'gasmasker', ding: 'Gasmasker', tekst: 'Breng het gasmasker naar de kelder', kelder: true },
  { id: 'olifant', ding: 'Olifant', tekst: 'Leg de olifant in het ledikant', bijDing: 'Ledikant', r: 1.1 },
  { id: 'lantaarn', ding: 'Lantaarn', tekst: 'Zet een lantaarn bij de voordeur', voordeur: true },
  { id: 'verstop', monster: true, tekst: 'Zit 5 s gehurkt en stil met een monster vlakbij' },
  { id: 'kelder', monster: true, tekst: 'Lok een monster de kelder in', inKelder: true },
];
const BELOON = { toilet: 'geld', bad: 'geld', thee: 'op', muziek: 'geld', tv: 'slaap', radio: 'slaap', klok: 'snel', ramen: 'geld', lampen: 'zicht', handen: 'geld', lades: 'zicht', gordijnen: 'geld', badeend: 'geld', wekker: 'slaap', gasmasker: 'snel', olifant: 'geld', lantaarn: 'geld', verstop: 'snel', kelder: 'geld' };

export class Klussen {
  constructor({ spel, net, opd, mon, player }) {
    Object.assign(this, { spel, net, opd, mon, player, t: 0, gezien: new Set(), klaar: new Set(), tel: new Map(), gemeld: new Set(), tijd: new Map() });
    const o = opd.lees.bind(opd); opd.lees = m => { if (m.t === 'klus') return this.lees(m); if (m.t === 'ronde') this.reset(m.klus); return o(m); };
    const w = opd.welkom.bind(opd); opd.welkom = (R, m) => { if (R) this.reset(R.klus); return w(R, m); };
    const d = spel.druk.bind(spel); spel.druk = (f = spel.richt()) => { const r = d(f); try { if (f?.act) this.gebruik(f.act); } catch (e) { console.error(e); } return r; };
    this.el = document.createElement('div'); this.el.id = 'klus'; document.body.append(this.el);
    const st = document.createElement('style'); st.textContent = '#klus{position:fixed;right:16px;top:64px;max-width:300px;font:13px/1.45 system-ui,sans-serif;color:#d8d1c4;text-align:right;pointer-events:none;text-shadow:0 1px 3px #000}#klus b{display:block;color:#e8c37a;font-weight:600;margin-bottom:2px}#klus .klaar{color:#9fdc8a;opacity:.8}#klus .nieuw{animation:kl 1.2s}@keyframes kl{from{color:#ffe7a0;transform:translateX(-8px)}to{}}body:not(.speelt) #klus{display:none}';
    document.head.append(st);
  }
  reset(lijst) { this.gezien.clear(); this.klaar = new Set(lijst || []); this.tel.clear(); this.gemeld.clear(); this.tijd.clear(); this.toon(); }
  actief() { return this.opd.fase === 'bezig' || this.opd.fase === 'gehaald'; }
  // E gebruikt op iets
  gebruik(a) {
    if (!this.actief()) return;
    for (const k of KLUS) { if (k.type !== a.type || this.klaar.has(k.id)) continue; this.ontdek(k);
      if (k.lok) { if (this.spel.stops.has(a)) this.tijd.set(k.id, { t: this.t, a }); continue; }
      if (k.als && !k.als(a, this.spel)) continue; const n = (this.tel.get(k.id) || 0) + 1; this.tel.set(k.id, n); if (n >= k.n) this.gedaan(k); else this.toon(); }
  }
  ontdek(k) { if (this.gezien.has(k.id) || this.klaar.has(k.id)) return; this.gezien.add(k.id); this.nieuw = k.id; this.net.melding('Nieuwe klus: ' + k.tekst, 4); this.player.audio?.knop?.(); this.toon(); }
  gedaan(k) { if (this.gemeld.has(k.id) || this.klaar.has(k.id)) return; this.gemeld.add(k.id); this.net.stuur({ t: 'klus', id: k.id }); }
  lees(m) {
    const k = KLUS.find(k => k.id === m.id); if (!k) return; this.klaar.add(k.id); this.gezien.add(k.id);
    const b = m.soort, nu = performance.now(); if (b === 'slaap' && this.mon.leider) for (const s of this.mon.st) if (s.modus !== 4) { s.stun = Math.max(s.stun || 0, 15); s.modus = 3; s.pad = null; }
    if (b === 'zicht') this.opd.zichtTot = nu + 25000; if (b === 'snel') this.player.snelTot = nu + 30000;
    if (m.geld !== undefined) { this.opd.geld = m.geld; this.opd.toon(); }
    this.net.melding(`Klus gedaan door ${m.wie}: ${k.tekst}  ·  ` + [m.w ? '+' + euro(m.w) : '', BELONING[b]].filter(Boolean).join(', '), 5); this.player.audio?.kassa?.(); this.toon();
  }
  // voorwerpen en monsters vinden
  ding(naam) { return this.spel.ding.filter(d => d.act?.naam === naam && d.p && !this.opd.weg?.has(d.act.id)); }
  vast(naam) { return this.spel.world.house.acts.filter(a => a.naam === naam && a.box).map(a => a.box.getCenter(new THREE.Vector3())); } // meubels die niet bewegen
  monsters() { return (this.mon.st || []).filter(s => s.modus !== 4).map(s => s.pos); }
  plek(k) { // waar je de klus tegenkomt
    if (k.type) { let best = null, bd = 1e9; for (const a of this.spel.world.house.acts) if (a.type === k.type) { const c = a.box ? a.box.getCenter(V1) : a.straal ? V1.fromArray(a.straal) : null; if (!c) continue; const d = c.distanceToSquared(this.player.pos); if (d < bd) { bd = d; best = c.clone(); } } return best; }
    if (k.ding) { let best = null, bd = 1e9; for (const d of this.ding(k.ding)) { const q = d.p.distanceToSquared(this.player.pos); if (q < bd) { bd = q; best = d.p; } } return best; }
    return null;
  }
  update(dt) {
    this.t += dt; if (!this.actief() || !this.net.id) return; const P = this.player.pos;
    if ((this.tik = (this.tik || 0) + dt) < .25) return; const st = this.tik; this.tik = 0;
    for (const k of KLUS) {
      if (this.klaar.has(k.id) || this.gemeld.has(k.id)) continue;
      // ontdekken: in de buurt en op dezelfde verdieping
      if (!this.gezien.has(k.id)) { if (k.monster) { const m = this.monsters(); if (k.inKelder ? P.y < KELDER && m.length : m.some(q => q.distanceTo(P) < 8)) this.ontdek(k); continue; } const q = this.plek(k); if (q && Math.abs(q.y - P.y - .8) < 2 && Math.hypot(q.x - P.x, q.z - P.z) < 3) this.ontdek(k); continue; }
      // controleren
      if (k.lok) { const g = this.tijd.get(k.id); if (!g || !this.spel.stops.has(g.a)) continue; const c = g.a.box ? g.a.box.getCenter(V1) : V1.fromArray(g.a.straal); if (this.monsters().some(q => Math.hypot(q.x - c.x, q.z - c.z) < 4 && Math.abs(q.y - c.y) < 2.5)) this.gedaan(k); continue; }
      if (k.id === 'verstop') { const dicht = this.monsters().some(q => q.distanceTo(P) < 3.5), ok = dicht && this.player.crouch > .5 && (this.player.speed || 0) < .3 && !this.player.neer; const n = ok ? (this.tel.get(k.id) || 0) + st : 0; this.tel.set(k.id, n); if (n >= 5) this.gedaan(k); continue; }
      if (k.inKelder) { if (this.monsters().some(q => q.y < KELDER)) this.gedaan(k); continue; }
      if (k.ding) { const L = this.ding(k.ding); for (const d of L) {
        if (k.kelder && d.p.y < KELDER) return this.gedaan(k);
        if (k.voordeur && this.opd.kist && d.p.distanceTo(V1.set((this.opd.kist[0] + this.opd.kist[1]) / 2, d.p.y, (this.opd.kist[2] + this.opd.kist[3]) / 2)) < 2.2) return this.gedaan(k);
        if (k.bij) { const b = k.bij(this.spel)?.clone().expandByScalar(.15); if (b && b.containsPoint(d.p)) return this.gedaan(k); }
        if (k.bijDing) for (const e of [...this.ding(k.bijDing).map(e => e.p), ...this.vast(k.bijDing)]) if (e.distanceTo(d.p) < k.r) return this.gedaan(k);
        if (k.gooi && d.gegooid && this.spel.t - d.gegooid < 3 && d.gooier === 0 && this.monsters().some(q => Math.hypot(q.x - d.p.x, q.z - d.p.z) < 3 && Math.abs(q.y + 1 - d.p.y) < 2)) return this.gedaan(k);
      } }
    }
  }
  toon() {
    const L = KLUS.filter(k => this.gezien.has(k.id)), open = L.filter(k => !this.klaar.has(k.id)), klaar = L.filter(k => this.klaar.has(k.id));
    if (!L.length || !this.actief()) { this.el.replaceChildren(); return; }
    const kop = document.createElement('b'); kop.textContent = `Klusjes  ${klaar.length}/${KLUS.length}`;
    this.el.replaceChildren(kop, ...[...open.slice(-5), ...klaar.slice(-2)].map(k => { const e = document.createElement('div'), n = this.tel.get(k.id), b = BELOON[k.id]; e.textContent = (this.klaar.has(k.id) ? '✓ ' : '') + k.tekst + (k.n > 1 && n && !this.klaar.has(k.id) ? ` (${n}/${k.n})` : '') + (b === 'geld' ? '' : '  ★'); e.title = BELONING[b] || ''; e.className = this.klaar.has(k.id) ? 'klaar' : k.id === this.nieuw ? 'nieuw' : ''; return e; }));
  }
}
const V1 = new THREE.Vector3();

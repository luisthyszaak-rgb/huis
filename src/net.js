// Samen spelen: verbinding met de server, de andere robots, en alle voorwerpen, deuren en lampen gelijk houden.
// Wie iets aanraakt rekent de beweging uit en stuurt de stand door; bij de anderen volgt het voorwerp die stand.
import * as THREE from 'three';
import { Robot, KLEUREN, OOG } from './robot.js';
import { Stem } from './stem.js';
import { shared } from './shading.js';
import { roomAt, ROOMS } from './plan.js';
import { HURK } from './player.js';
const $ = id => document.getElementById(id), hoek = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t, r3 = x => Math.round(x * 1e3) / 1e3, r4 = x => Math.round(x * 1e4) / 1e4;

const VLOEREN = ['hout', 'trap', 'tegel', 'steen', 'kleed', 'gras', 'grind'];
export class Net {
  constructor({ scene, world, player, spel, body, camera }) { Object.assign(this, { scene, world, player, spel, body, camera, sp: new Map(), eigen: 0, id: 0, kleur: 0, naam: '', t: 0, zend: 0, klaar: false, acts: new Map(world.house.acts.map(a => [a.id, a])), mijn: new Set(), log: { in: 0, uit: 0 } }); spel.net = this; this.stem = new Stem(b => this.ws?.readyState === 1 && this.ws.bufferedAmount < 1e5 && this.ws.send(b)); this.stem.bij = () => { this.stuur({ t: 'mic', n: this.stem.stand === 'aan' && !this.stem.dicht }); this.toonLijst(); }; document.addEventListener('visibilitychange', () => { if (document.hidden) { if (spel.vast) spel.laatLos(); this.stuurDing(true); } this.stuur({ t: 'slaap', n: document.hidden }); }); }
  stuur(o) { if (this.ws?.readyState === 1 && (this.id || o.t === 'hoi')) this.ws.send(JSON.stringify(o)); }
  // waar het spel draait: de server van dit huis, je eigen venster, of de kamer van een vriend (zie kamer.js)
  lijn() { return new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); }
  verbind(naam, kleur) { this.naam = naam; this.kleur = kleur; if (this.ws && this.ws.readyState < 2) return; const ws = this.ws = this.lijn(); ws.binaryType = 'arraybuffer'; ws.onopen = () => ws.send(JSON.stringify({ t: 'hoi', naam: this.naam, kleur: this.kleur, kl: this.kl || [0, 0, 0], b: this.begin?.() || undefined })); ws.onmessage = e => { this.log.in += e.data.length ?? e.data.byteLength; if (typeof e.data === 'string') this.lees(JSON.parse(e.data)); else { const b = new Uint8Array(e.data); this.stem.ontvang(b[0], b.subarray(1), this.player.audio); } };
    ws.onclose = () => { if (ws !== this.ws) return; this.id = 0; for (const k of [...this.sp.keys()]) this.weg(k); for (const a of this.acts.values()) if (a.d?.baas) this.spel.vrij(a.d); if (this.vol || this.gestopt) return; this.mis = (this.mis || 0) + 1; if (this.opFout && (!this.ooit || this.mis > (this.maxMis ?? 4))) return this.opFout(ws.fout || 'De verbinding met de kamer is weg.'); this.melding('Verbinding kwijt. Opnieuw verbinden…', 0); setTimeout(() => !this.gestopt && this.verbind(this.naam, this.kleur), 2000); }; }

  lees(m) {
    const S = this.spel;
    if (m.t === 'welkom') { if (this.was) this.opd?.leeg(); this.was = this.ooit = true; this.mis = 0; this.id = m.id; this.kleur = m.kleur; this.body.kleur(m.kleur); this.melding('', 0); for (const p of m.spelers) this.erbij(p); this.alles(m); if (this.opd) this.opd.club = m.club || null; this.opd?.welkom(m.ronde, m); this.opd?.monsters?.welkom(m); this.klaar = true; if (document.hidden) this.stuur({ t: 'slaap', n: true }); this.stem.bij(); this.opWelkom?.(); }
    else if (m.t === 'vol') { this.vol = true; this.melding(`Het huis is vol (${m.max} spelers). Probeer het later opnieuw.`, 0); }
    else if (m.t === 'erbij') { this.erbij(m); this.melding(m.naam + ' is binnen'); }
    else if (m.t === 'weg') { const p = this.sp.get(m.id); if (p) this.melding(p.naam + ' is weg'); this.weg(m.id); }
    else if (m.t === 's') { for (const [id, z, ...s] of m.s) { const p = this.sp.get(id); if (p) this.stand(p, s, z); } }
    else if (m.t === 'o') for (const [k, ...o] of m.d) { const d = this.acts.get(k)?.d; if (d?.p) S.vanBuiten(d, m.wie, o); }
    else if (m.t === 'eig') { const d = this.acts.get(m.d)?.d; if (!d?.p) return; if (m.wie === this.id) { d.baas = 0; d.eist = 0; } else { this.mijn.delete(d); S.geefAf(d, m.wie, m.vast); } }
    else if (m.t === 'nee') for (const k of m.d) { const d = this.acts.get(k)?.d; if (d?.p) { this.mijn.delete(d); S.geefAf(d, d.baas || -1, 1); } }
    else if (m.t === 'over') for (const k of m.d) { const d = this.acts.get(k)?.d; if (!d?.p) continue; if (m.wie === this.id) { S.vrij(d); S.los(d); } else if (m.wie) d.baas = m.wie; else S.vrij(d); }
    else if (m.t === 'd') { const L = m.d.map(k => this.acts.get(k)?.d).filter(d => d && !d.p); if (L.length) S.schakel(L[0], m.n, L); }
    else if (m.t === 'l') S.zetLamp(m.r, m.n, true); else if (m.t === 'a') { const a = this.acts.get(m.d); if (a) S.zetAan(a, m.n, null, true); }
    else if (m.t === 'g') { const g = this.player.audio; if (!g || typeof g[m.g] !== 'function') return; if (m.g === 'gooi') g.gooi(m.p); else g[m.g](m.p, ...m.x); }
    else if (m.t === 'kl') this.sp.get(m.id)?.robot.kleed(m.kl);
    else if (m.t === 'mic') { const p = this.sp.get(m.id); if (p) { p.mic = m.n; this.toonLijst(); } }
    else this.opd?.lees(m);
  }
  alles(m) { // stand van het hele huis overnemen
    const S = this.spel; for (const [k, n] of m.doel) { const d = this.acts.get(k)?.d; if (d && !d.p) S.zetMeteen(d, n); } for (const [r, n] of m.lamp) S.zetLamp(r, n, true, true); for (const [k, n] of m.act) { const a = this.acts.get(k); if (a) S.zetAan(a, n, null, true); } const E = new Map(m.eig.map(e => [e[0], e])); for (const [k, ...o] of m.ding) { const d = this.acts.get(k)?.d; if (!d?.p) continue; const e = E.get(k); S.vanBuiten(d, e ? e[1] : -1, [...o, e ? e[2] : 2], true); } S.maanVuil = .05;
  }

  // ---- andere spelers ----
  erbij(m) { this.weg(m.id); const el = document.createElement('div'); el.className = 'naam'; el.textContent = m.naam; $('namen').append(el); const p = { id: m.id, naam: m.naam, kleur: m.kleur, mic: m.mic, robot: new Robot(this.scene, this.world, m.kleur), el, rij: [], nu: null, st: { pos: new THREE.Vector3(), yaw: 0, pitch: 0, bodyYaw: 0, crouch: 0, zitT: 0, zitLijf: 0, phase: 0, gait: 0, hand: null }, kamer: 'HAL', zak: 0, praat: 0 }; p.robot.root.visible = false; p.robot.kleed(m.kl); this.sp.set(m.id, p); if (m.s) this.stand(p, m.s, 0); this.toonLijst(); }
  weg(id) { const p = this.sp.get(id); if (!p) return; p.robot.weg(); p.el.remove(); this.stem.weg(id); this.sp.delete(id); this.toonLijst(); }
  stand(p, s, z) { const t = performance.now() / 1000; p.rij.push({ t, s }); if (p.rij.length > 12) p.rij.shift(); p.zitId = z || ''; }
  bezet(sleutel) { for (const p of this.sp.values()) if (p.zitId === sleutel) return p; return null; }
  zitOp(d) { for (const p of this.sp.values()) if (p.zitId && +p.zitId.split(':')[0] === d.act.id) return p; return null; }

  update(dt, zie) {
    const { player: pl, spel: S, camera } = this; this.t += dt; const nu = performance.now() / 1000 - .12, lichten = []; let voet = 0;
    for (const p of this.sp.values()) {
      const L = p.rij; if (!L.length) continue; let i = L.length - 1; while (i > 0 && L[i].t > nu) i--; const a = L[i], b = L[Math.min(i + 1, L.length - 1)], k = b.t > a.t ? Math.min(1, Math.max(0, (nu - a.t) / (b.t - a.t))) : 1, A = a.s, B = b.s, m = j => A[j] + (B[j] - A[j]) * k, st = p.st, spr = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) > 2.5, ox = st.pos.x, oz = st.pos.z;
      if (spr) st.pos.set(B[0], B[1], B[2]); else st.pos.set(m(0), m(1), m(2)); st.yaw = hoek(A[3], B[3], k); st.pitch = m(4); st.bodyYaw = hoek(A[5], B[5], k); st.crouch = m(6); st.zitT = m(7); st.zitLijf = B[7] > .01 ? B[8] : st.zitLijf; st.plat = B[9] > .5; p.zak = B[10]; const houdt = B[11] || B[13] ? this.acts.get(B[11] || B[13])?.d : null; st.hand = houdt?.p && houdt.p.distanceTo(st.pos) < 3 ? houdt.p : null; st.handB = houdt ? Math.min(.2, Math.min(houdt.maat.x, houdt.maat.z) / 2 + .03) : .07; p.surf = B[12];
      const v = spr || st.zitT > .5 ? 0 : Math.min(4, Math.hypot(st.pos.x - ox, st.pos.z - oz) / Math.max(dt, .001)), oud = st.phase; st.phase += v * dt / (.5 + v * .14) * Math.PI; st.gait += (Math.min(1, v / 1.2) - st.gait) * (1 - Math.exp(-dt * 8)); if (Math.floor(oud / Math.PI) !== Math.floor(st.phase / Math.PI) && v > .3) pl.audio?.stap(v, VLOEREN[p.surf] || 'hout', st.crouch, [st.pos.x, st.pos.y + .05, st.pos.z]);
      p.kamer = roomAt(st.pos.x, st.pos.y + .9, st.pos.z); const oog = p.oog ??= new THREE.Vector3(); oog.set(st.pos.x, st.zitT > .01 ? st.pos.y + (OOG - HURK * st.crouch) * (1 - st.zitT) + (st.zitLijf - st.pos.y + .95) * st.zitT : st.pos.y + OOG - HURK * st.crouch, st.pos.z); if (st.plat) oog.y = st.zitLijf + .76;
      const ver = oog.distanceTo(camera.position), inBeeld = !zie || zie.has(p.kamer) || zie.has(roomAt(st.pos.x, st.pos.y + .1, st.pos.z)); p.ver = ver; p.robot.root.visible = inBeeld && this.dichtbij !== p.id; p.geblokt = (this.tel = (this.tel || 0) + 1) % 5 && p.geblokt !== undefined ? p.geblokt : ver > 1 && S.muur(camera.position, oog, ver);
      const Rk = ROOMS[roomAt(camera.position.x, camera.position.y, camera.position.z)], groot = Rk ? (Rk.x1 - Rk.x0) * (Rk.z1 - Rk.z0) * Rk.h : 30; p.praat = this.stem.plaats(p.id, oog, ver, p.geblokt, dt, Math.abs(oog.y - camera.position.y), Math.min(.55, Math.max(.04, (groot - 30) / 160))); p.robot.praat = p.praat; if (inBeeld) { p.robot.pose(dt, st); p.robot.licht(st.pos.y); }
      if (p.zak > .5) { const d = new THREE.Vector3(-Math.sin(st.yaw) * Math.cos(st.pitch), Math.sin(st.pitch), -Math.cos(st.yaw) * Math.cos(st.pitch)), o = oog.clone().add(new THREE.Vector3(Math.cos(st.yaw) * .2, -.2, -Math.sin(st.yaw) * .2)); lichten.push({ o, d, ver }); }
      if (inBeeld && voet < 2 && !st.plat) { shared.pSph.value[4 + voet].set(st.pos.x, st.pos.y + .1, st.pos.z, .15); voet++; }
      // niet door elkaar heen lopen
      const dx = pl.pos.x - st.pos.x, dz = pl.pos.z - st.pos.z, af = Math.hypot(dx, dz); if (!pl.zit && st.zitT < .3 && af < .46 && Math.abs(pl.pos.y - st.pos.y) < 1) { const q = Math.min(.46 - af, dt * 1.6), ux = af > .01 ? dx / af : Math.cos(this.id), uz = af > .01 ? dz / af : Math.sin(this.id), h = pl.free(pl.pos.x + ux * q, pl.pos.z + uz * q); if (h !== null) pl.pos.set(pl.pos.x + ux * q, h, pl.pos.z + uz * q); }
      this.label(p, oog, inBeeld);
    }
    for (; voet < 2; voet++) shared.pSph.value[4 + voet].set(0, -9, 0, .01); lichten.sort((a, b) => a.ver - b.ver); for (let i = 0; i < 3; i++) { const l = lichten[i], P = shared.zP.value[i]; if (!l) { P.w = 0; continue; } P.set(l.o.x, l.o.y, l.o.z, Math.min(11, (S.straal(l.o, l.d, 11)?.t ?? 11) + .9)); shared.zD.value[i].copy(l.d); }
    if ((this.zend -= dt) <= 0) { this.zend = 1 / 18; this.stuurStand(); this.stuurDing(); } if ((this.lt = (this.lt || 0) - dt) < 0) { this.lt = .12; this.sprekers(); }
  }
  stuurStand() { const p = this.player, v = this.spel.vast, z = p.zit; this.stuur({ t: 's', s: [r3(p.pos.x), r3(p.pos.y), r3(p.pos.z), r3(p.yaw % 6.283185), r3(p.pitch), r3(p.bodyYaw % 6.283185), r3(p.crouch), r3(p.zitT), r3(z ? z.h : p.zitLijf || 0), z?.plat || (p.ligt && p.zitT > .05) ? 1 : 0, this.spel.zak ? 1 : 0, v ? v.act.id : 0, Math.max(0, VLOEREN.indexOf(p.surface())), this.spel.sleep?.d.act.id || 0], z: z?.sleutel || 0 }); }
  stuurDing(alles) { const S = this.spel, L = []; for (const d of this.mijn) { if (d.baas) { this.mijn.delete(d); continue; } const rust = !S.wakker.has(d) && !d.op && d !== S.vast; const p = d.p, q = d.q; L.push([d.act.id, r4(p.x), r4(p.y), r4(p.z), r4(q.x), r4(q.y), r4(q.z), r4(q.w), rust ? 2 : d === S.vast ? 1 : 0]); if (rust) this.mijn.delete(d); if (L.length >= 150) break; } if (L.length) this.stuur({ t: 'o', d: L }); }
  // ---- door spel.js aangeroepen ----
  raakt(d) { if (d.schom && !d.act.spook) return; this.mijn.add(d); }
  eis(d, vast) { this.stuur({ t: 'eis', d: d.act.id, vast: vast ? 1 : 0 }); }
  deuren(L, n) { this.stuur({ t: 'd', d: L.map(d => d.act.id), n }); }
  lamp(r, n) { this.stuur({ t: 'l', r, n }); }
  aan(a, n) { this.stuur({ t: 'a', d: a.id, n }); }
  geluid(g, p, ...x) { if (!this.sp.size) return; if (g === 'klap') { if (this.t - (this.lk || 0) < .04) return; this.lk = this.t; } p ??= this.camera.position.toArray(); this.stuur({ t: 'g', g, p: p.map(r3), x }); }

  // ---- scherm ----
  label(p, oog, inBeeld) { const v = W1.set(oog.x, oog.y + (p.st.plat ? .3 : .42), oog.z), e = p.el; const aan = inBeeld && this.kijkt !== p.id && !p.geblokt && p.ver < 14 && document.body.classList.contains('speelt'); if (aan) { v.project(this.camera); if (v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1) { e.style.transform = `translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; e.style.opacity = Math.min(1, 1.5 - p.ver / 12).toFixed(2); return; } } e.style.opacity = 0; }
  toonLijst() { const l = $('spelers'); if (!l) return; l.replaceChildren(); const rij = (naam, kleur, mic, id) => { const r = document.createElement('li'), b = document.createElement('i'), n = document.createElement('span'); const hp = id ? this.opd?.hp?.get(id) : undefined; b.style.background = '#' + KLEUREN[kleur][1].toString(16).padStart(6, '0'); n.textContent = naam; r.append(b, n); if (!mic) { const s = document.createElement('small'); s.textContent = 'mic uit'; r.append(s); } if (hp !== undefined && hp < 100) { const h = document.createElement('small'); h.textContent = hp ? '♥ ' + hp : 'uitgeschakeld'; r.append(h); } r.dataset.id = id; l.append(r); }; if (this.id) rij(this.naam + ' (jij)', this.kleur, this.stem.stand === 'aan' && !this.stem.dicht, 0); for (const p of this.sp.values()) rij(p.naam, p.kleur, p.mic, p.id); this.opLijst?.(); }
  sprekers() { for (const r of $('spelers')?.children || []) { const id = +r.dataset.id, n = id ? this.sp.get(id)?.praat || 0 : this.stem.niveau; r.classList.toggle('praat', n > .05); } }
  melding(t, s = 4) { const m = $('melding'); if (!m) return; m.textContent = t; m.classList.toggle('aan', !!t); clearTimeout(this.mt); if (t && s) this.mt = setTimeout(() => m.classList.remove('aan'), s * 1000); }
}
const W1 = new THREE.Vector3();

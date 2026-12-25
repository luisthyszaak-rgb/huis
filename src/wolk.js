// Accounts, klassement en clubs. Inloggen gaat via Google (Firebase Auth); bewaren in Firestore, rechtstreeks met fetch.
// Bewaard wordt alleen: je gekozen spelersnaam, kleur, hoe ver je bent en je clubs. Je e-mailadres en echte naam komen er nooit in.
import { CONFIG } from './wolkconfig.js';
const SDK = 'https://www.gstatic.com/firebasejs/12.6.0/', Q = new URLSearchParams(location.search);
// alleen op je eigen computer, voor tests: ?nepwolk=uid praat met tools/nepwolk.mjs
const NEP = ['localhost', '127.0.0.1'].includes(location.hostname) && Q.get('nepwolk'), PROJECT = NEP ? 'nep' : CONFIG?.projectId;
const DOCS = `projects/${PROJECT}/databases/(default)/documents`, BASIS = (NEP ? 'http://localhost:5198/v1/' : 'https://firestore.googleapis.com/v1/') + DOCS;

// ---- Firestore schrijft elk soort waarde voluit; hier heen en terug ----
export const naarF = v => v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v } : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(naarF) } } : { mapValue: { fields: velden(v) } };
export const velden = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, naarF(v)]));
export const vanF = f => 'integerValue' in f ? +f.integerValue : 'doubleValue' in f ? f.doubleValue : 'stringValue' in f ? f.stringValue : 'booleanValue' in f ? f.booleanValue : 'arrayValue' in f ? (f.arrayValue.values || []).map(vanF) : 'mapValue' in f ? uitVelden(f.mapValue.fields) : null;
export const uitVelden = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, vanF(v)]));
const doc = d => ({ ...uitVelden(d.fields), id: d.name.split('/').pop(), versie: d.updateTime });

export const netteNaam = s => String(s || '').normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
// precies zoals firestore.rules het narekent: die zet alleen A-Z om, geen letters met accenten
const sleutel = n => n.replace(/[A-Z]/g, c => c.toLowerCase()).replace(/[ .]/g, '_');
export const punten = s => Math.min(99, s.uit || 0) * 100000 + (s.hoogste || 1) * 1000 + Math.min(999, s.monsters || 0);
class Fout extends Error { constructor(code, t) { super(t); this.code = code; } }

export class Wolk {
  constructor() { this.aan = !!(CONFIG || NEP); this.uid = ''; this.ik = null; this.nieuw = false; this.clubs = []; this.bij = () => { }; this.laden = this.aan ? this.begin() : null; }
  async begin() {
    if (NEP) { this.auth = { signOut: async () => this.wie(null) }; if (!Q.has('uit')) await this.wie({ uid: NEP, getIdToken: async () => NEP }); return; }
    try { const [app, au] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js')]); this.au = au; this.auth = au.getAuth(app.initializeApp(CONFIG)); this.auth.languageCode = 'nl'; au.onAuthStateChanged(this.auth, u => this.wie(u)); } catch (e) { console.warn('inloggen niet beschikbaar', e); this.aan = false; this.bij(); }
  }
  async wie(u) {
    this.gebruiker = u; this.uid = u?.uid || ''; this.ik = null; this.nieuw = false; this.fout = ''; this.clubs = []; if (!u) return this.bij();
    try { const s = await this.lees('spelers/' + u.uid); if (this.uid !== u.uid) return; if (s) { this.ik = s; await this.haalClubs(); } else this.nieuw = true; } catch (e) { console.warn(e); this.fout = 'Je account laden lukt nu niet. Probeer het straks opnieuw.'; } this.bij();
  }
  async inloggen() {
    if (NEP) return this.wie({ uid: NEP, getIdToken: async () => NEP }); if (!this.auth) throw new Fout('laden', 'Inloggen is nog aan het laden. Probeer het zo nog eens.'); const p = new this.au.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    // Firebase opent zijn venster pas na even laden; Safari en telefoons houden het dan tegen. Daarom openen we het zelf, meteen bij de klik, en geven we het door.
    const b = Math.min(500, screen.availWidth), h = Math.min(640, screen.availHeight), open = window.open, v = open.call(window, '', '_blank', `width=${b},height=${h},left=${Math.max(0, (screen.availWidth - b) / 2)},top=${Math.max(0, (screen.availHeight - h) / 2)}`); if (!v) throw new Fout('blocked', 'Je browser hield het inlogvenster tegen. Sta pop-ups toe voor deze pagina en probeer opnieuw.');
    try { v.document.title = 'Inloggen'; v.document.body.style.cssText = 'font:18px system-ui;background:#161310;color:#efeae1;padding:2rem'; v.document.body.textContent = 'Google openen…'; } catch { }
    window.open = u => { window.open = open; if (v.closed) return null; v.location.href = u; return v; };
    try { await this.au.signInWithPopup(this.auth, p); } catch (e) { if (v.closed && /blocked/.test(e.code)) return; try { v.close(); } catch { } if (/closed-by-user|cancelled/.test(e.code)) return; throw new Fout(e.code, /blocked/.test(e.code) ? 'Je browser hield het inlogvenster tegen. Sta pop-ups toe en probeer opnieuw.' : /disallowed|not-supported/.test(e.code) ? 'Inloggen werkt niet in deze app. Open de link in Chrome of Safari.' : `Inloggen lukt nu niet (${String(e.code).replace('auth/', '')}). Probeer het zo nog eens.`); } finally { window.open = open; }
  }
  async uitloggen() { await this.stuurNu(); await (NEP ? this.auth.signOut() : this.au.signOut(this.auth)); }

  // ---- praten met Firestore ----
  async vraag(pad, o = {}) {
    const h = { 'content-type': 'application/json' }; if (this.gebruiker) h.authorization = 'Bearer ' + await this.gebruiker.getIdToken(); const r = await fetch(BASIS + pad, { method: o.m || 'GET', headers: h, body: o.b ? JSON.stringify(o.b) : undefined, keepalive: !!o.blijf });
    if (r.status === 404) return null; const j = await r.json().catch(() => ({})); if (!r.ok) throw new Fout(j.error?.status || r.status, j.error?.message || 'Fout ' + r.status); return j;
  }
  async lees(p) { const d = await this.vraag('/' + p); return d ? doc(d) : null; }
  // maak = mag nog niet bestaan; versie = alleen als niemand het intussen wijzigde
  schrijf(p, o, { maak, versie, blijf } = {}) { const q = Object.keys(o).map(k => 'updateMask.fieldPaths=' + k); if (maak) q.push('currentDocument.exists=false'); else if (versie) q.push('currentDocument.updateTime=' + encodeURIComponent(versie)); else q.push('currentDocument.exists=true'); return this.vraag(`/${p}?${q.join('&')}`, { m: 'PATCH', b: { fields: velden(o) }, blijf }); }
  wis(p) { return this.vraag('/' + p, { m: 'DELETE' }); }
  async zoek(q) { const r = await this.vraag(':runQuery', { m: 'POST', b: { structuredQuery: q } }); return (r || []).filter(x => x.document).map(x => doc(x.document)); }

  // ---- je speler ----
  async maakSpeler(naam, kleur, solo) {
    naam = netteNaam(naam); if (naam.length < 2) throw new Fout('kort', 'Kies een naam van minstens 2 letters.'); const k = sleutel(naam), klein = naam.toLowerCase().replace(/[ .]/g, '_'), [oud, lijkt] = await Promise.all([k, klein].map(x => this.lees('namen/' + encodeURIComponent(x)))); if ([oud, lijkt].some(x => x && x.uid !== this.uid)) throw new Fout('bezet', `De naam ${naam} is al van iemand anders. Kies een andere.`);
    if (!oud) try { await this.schrijf('namen/' + encodeURIComponent(k), { uid: this.uid }, { maak: true }); } catch (e) { throw /ALREADY|FAILED_PRE|409/.test(e.code) ? new Fout('bezet', `De naam ${naam} is net door iemand anders gekozen.`) : e; }
    const s = { naam, sleutel: k, kleur, hoogste: Math.max(1, solo?.nr || 1), uit: 0, monsters: 0, geld: 0, minuten: 0, wapens: solo?.w || [], solo: solo || null, sinds: Date.now(), laatst: Date.now() }; s.punten = punten(s); await this.schrijf('spelers/' + this.uid, s, { maak: true }); this.ik = { ...s, id: this.uid }; this.nieuw = false; this.bij();
  }
  async verwijder() { for (const c of [...this.clubs]) await this.verlaat(c); const k = this.ik?.sleutel; await this.wis('spelers/' + this.uid); if (k) await this.wis('namen/' + encodeURIComponent(k)); this.te = null; await (NEP ? this.auth.signOut() : this.au.signOut(this.auth)); }
  // wijzigingen aan je eigen speler: even opsparen en dan in één keer versturen
  zet(o) { if (!this.ik) return; let anders = false; for (const k in o) if (JSON.stringify(this.ik[k]) !== JSON.stringify(o[k])) { this.ik[k] = o[k]; (this.te ??= {})[k] = o[k]; anders = true; } if (!anders) return; const p = punten(this.ik); if (p !== this.ik.punten) this.ik.punten = this.te.punten = p; this.wacht ??= setTimeout(() => this.stuurNu(), 5000); }
  async stuurNu(blijf) { clearTimeout(this.wacht); this.wacht = null; const o = this.te; if (!o || !this.ik) return; this.te = null; o.laatst = Date.now(); try { await this.schrijf('spelers/' + this.uid, o, { blijf }); } catch (e) { console.warn('bewaren lukt niet', e); if (e.code !== 'PERMISSION_DENIED') { this.te = { ...o, ...this.te }; this.wacht ??= setTimeout(() => this.stuurNu(), 30000); } } }

  // ---- klassement ----
  async top() { if (this.lijst && Date.now() - this.lijstT < 45000) return this.lijst; this.lijst = await this.zoek({ from: [{ collectionId: 'spelers' }], orderBy: [{ field: { fieldPath: 'punten' }, direction: 'DESCENDING' }], limit: 50 }); this.lijstT = Date.now(); return this.lijst; }

  // ---- clubs: een kamer met een vaste code die bewaard blijft ----
  async haalClubs() { if (this.uid) this.clubs = (await this.zoek({ from: [{ collectionId: 'clubs' }], where: { fieldFilter: { field: { fieldPath: 'leden' }, op: 'ARRAY_CONTAINS', value: naarF(this.uid) } }, limit: 20 })).sort((a, b) => (b.laatst || 0) - (a.laatst || 0)); return this.clubs; }
  async maakClub(code, naam, stand) { naam = netteNaam(naam); if (naam.length < 2) throw new Fout('kort', 'Geef je club een naam van minstens 2 letters.'); const c = { naam, maker: this.uid, leden: [this.uid], namen: { [this.uid]: this.ik.naam }, nr: stand.nr, w: stand.w, g: stand.g, laatst: Date.now() }; await this.schrijf('clubs/' + code, c, { maak: true }); await this.haalClubs(); this.bij(); return { ...c, id: code }; }
  async ledenlijst(code, f) { for (let i = 0; i < 3; i++) { const c = await this.lees('clubs/' + code); if (!c) throw new Fout('weg', 'Deze club bestaat niet meer.'); const o = f(c); if (!o) return; try { return await this.schrijf('clubs/' + code, o, { versie: c.versie }); } catch (e) { if (e.code !== 'FAILED_PRECONDITION' || i === 2) throw e; } } }
  async wordLid(code) { await this.ledenlijst(code, c => { if (c.leden.includes(this.uid)) return null; if (c.leden.length >= 20) throw new Fout('vol', 'Deze club is vol (20 leden).'); return { leden: [...c.leden, this.uid], namen: { ...c.namen, [this.uid]: this.ik.naam } }; }); await this.haalClubs(); this.bij(); }
  // de maker heft de club op; een ander lid gaat er alleen zelf uit
  async verlaat(c) { if (c.maker === this.uid) await this.wis('clubs/' + c.id); else await this.ledenlijst(c.id, d => { const namen = { ...d.namen }; delete namen[this.uid]; return { leden: d.leden.filter(x => x !== this.uid), namen }; }); this.clubs = this.clubs.filter(x => x.id !== c.id); this.bij(); }
  bewaarClub(code, stand) { const c = this.clubs.find(x => x.id === code); if (!c || (c.nr === stand.nr && c.g === stand.g && JSON.stringify(c.w) === JSON.stringify(stand.w))) return; Object.assign(c, stand); this.schrijf('clubs/' + code, { ...stand, laatst: Date.now() }).catch(e => console.warn('club bewaren lukt niet', e)); }
}

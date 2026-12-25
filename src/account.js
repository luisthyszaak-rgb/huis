// Het account op het startscherm: inloggen, je spelersnaam, je clubs en het klassement. En tijdens het spel: bijhouden wat je bereikt.
import { Wolk } from './wolk.js';
import { AANTAL_LEVELS, LEVELS } from './levels.js';
import { WAPENS } from './wapen.js';
const $ = id => document.getElementById(id), el = (t, tekst, k) => { const e = document.createElement(t); if (tekst !== undefined) e.textContent = tekst; if (k) e.className = k; if (t === 'button') e.type = 'button'; return e; };
const euro = n => '€ ' + String(Math.round(n || 0)).replace(/\B(?=(\d{3})+$)/g, '.');

export function account({ net, opd, player, KLEUREN, spel }) {
  const W = new Wolk(), A = { wolk: W, spel, get ik() { return W.ik; } }; if (!W.aan) return A; $('account').hidden = false; $('toonklas').hidden = false;
  const fout = t => { $('accfout').textContent = t || ''; }, bezig = async (b, f) => { fout(''); b.disabled = true; try { await f(); } catch (e) { console.warn(e); fout(e.code === 'PERMISSION_DENIED' ? 'Dat mag nu niet. Log opnieuw in en probeer het nog eens.' : e.message && !/fetch|JSON/i.test(e.message) ? e.message : 'Dat lukt nu niet. Kijk of je internet hebt.'); } b.disabled = false; };

  // ---- inloggen en naam kiezen ----
  const toon = () => {
    const in_ = !!W.uid; $('inlog').hidden = in_; $('kiesnaam').hidden = !W.nieuw; $('wieben').hidden = !in_ || W.nieuw; $('wienaam').textContent = W.ik ? 'Ingelogd als ' + W.ik.naam : W.fout || 'Je account laden…'; $('weg').hidden = !W.ik; if (W.nieuw && !$('nieuwnaam').value) $('nieuwnaam').value = $('naam').value === 'Robot' ? '' : $('naam').value;
    $('naamrij').hidden = !!W.uid; if (W.ik) $('naam').value = W.ik.naam; clubs(); A.kamer(); spel.lijst();
  }; W.bij = toon;
  $('inlog').onclick = () => bezig($('inlog'), () => W.inloggen()); $('uitlog').onclick = () => bezig($('uitlog'), () => W.uitloggen());
  $('naamklaar').onclick = () => bezig($('naamklaar'), () => W.maakSpeler($('nieuwnaam').value, +spel.kleur() || 0, spel.gastStand())); $('nieuwnaam').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('naamklaar').click(); } };
  $('weg').onclick = () => { if (confirm(`Je account ${W.ik.naam} wissen? Je solospel, je plaats in het klassement en de clubs die jij maakte zijn dan voorgoed weg.`)) bezig($('weg'), () => W.verwijder()); };

  // ---- je clubs ----
  const clubs = () => { const d = $('clubs'); d.hidden = !W.ik || spel.binnen(); d.replaceChildren(); if (d.hidden) return; d.append(el('h2', 'Je clubs')); if (!W.clubs.length) d.append(el('p', 'Nog geen club. Maak een kamer voor je vrienden; daar kun je er een club van maken.', 'klein'));
    for (const c of W.clubs) { const r = el('div', undefined, 'club'), b = el('button'), x = el('button', c.maker === W.uid ? 'Opheffen' : 'Verlaten', 'stil'); b.append(el('b', c.naam), el('span', `Level ${c.nr}: ${LEVELS[c.nr - 1]?.naam || ''}`), el('span', c.leden.map(u => c.namen[u] || '?').join(', '))); b.onclick = () => bezig(b, () => spel.speelClub(c)); x.setAttribute('aria-label', x.textContent + ': ' + c.naam); x.onclick = () => { if (confirm(c.maker === W.uid ? `De club ${c.naam} opheffen? De voortgang van alle leden in deze club is dan weg.` : `Uit de club ${c.naam} gaan?`)) bezig(x, () => W.verlaat(c)); }; r.append(b, x); d.append(r); } };
  // in de kamer: er een club van maken, of lid worden
  A.kamer = () => { const c = opd.club || null, lid = c && W.clubs.some(x => x.id === c.id), host = spel.host(), D = $('clubvak'); D.hidden = !spel.binnen() || (!c && !host); if (D.hidden) return; $('clubtekst').textContent = c ? lid ? `Dit is jullie club ${c.naam}. Jullie voortgang wordt bewaard.` : W.ik ? `Dit is de club ${c.naam}. Word lid, dan staat hij voortaan op je startscherm.` : `Dit is de club ${c.naam}. Log in om lid te worden.` : W.ik ? 'Vaker samen spelen? Maak van deze kamer een club. Dan gaan jullie de volgende keer meteen verder.' : 'Log in om van deze kamer een club te maken.'; $('clubmaak').hidden = !!c || !W.ik; $('lidworden').hidden = !c || lid || !W.ik; };
  $('maakclub').onclick = () => bezig($('maakclub'), async () => { const c = await W.maakClub(spel.code(), $('clubnaam').value, spel.nu()); net.stuur({ t: 'club', c: c.id, n: c.naam }); }); $('clubnaam').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('maakclub').click(); } };
  $('lidworden').onclick = () => bezig($('lidworden'), () => W.wordLid(opd.club.id));

  // ---- klassement ----
  const rij = (s, n) => { const r = el('li', undefined, s.id === W.uid ? 'ik' : ''), k = el('i'); k.style.background = '#' + (KLEUREN[s.kleur]?.[1] ?? 0xcccccc).toString(16).padStart(6, '0'); const w = (s.wapens || []).map(i => WAPENS[i]?.naam).filter(Boolean), t = el('div'); const kop = el('div', undefined, 'kop'); kop.append(k, el('b', s.naam), el('span', s.uit ? `Ontsnapt${s.uit > 1 ? ` ${s.uit}×` : ''}` : `Level ${s.hoogste}`, 'lvl')); t.append(kop, el('p', [s.uit ? 'hoogste level ' + s.hoogste : '', `${s.monsters || 0} ${s.monsters === 1 ? 'monster' : 'monsters'} verslagen`, s.geld ? 'meeste geld ' + euro(s.geld) : '', s.minuten >= 60 ? `${Math.floor(s.minuten / 60)} uur gespeeld` : s.minuten ? `${s.minuten} min gespeeld` : ''].filter(Boolean).join(' · ')), el('p', w.length ? `${w.length} van de ${WAPENS.length - 1} wapens: ${w.join(', ')}` : 'Nog geen wapens gevonden', 'wap')); r.append(el('span', n, 'nr'), t); return r; };
  $('toonklas').onclick = async () => { const d = $('klassement'), L = $('klaslijst'), s = $('klasstand'); L.replaceChildren(); s.textContent = 'Klassement laden…'; d.showModal(); try { await W.stuurNu(); const T = await W.top(); s.textContent = T.length ? '' : 'Er staat nog niemand in. Log in en speel om de eerste te zijn.'; T.forEach((x, i) => L.append(rij(x, i + 1))); if (W.ik && !T.some(x => x.id === W.uid)) L.append(rij({ ...W.ik, id: W.uid }, '…')); } catch (e) { console.warn(e); s.textContent = 'Het klassement laden lukt nu niet. Kijk of je internet hebt.'; } };
  $('klasdicht').onclick = () => $('klassement').close(); $('klassement').onclick = e => { if (e.target === $('klassement')) $('klassement').close(); };

  // ---- bijhouden wat je bereikt, in elk spel: alleen, in een kamer en in een club ----
  A.stand = () => { if (!W.ik || opd.verhaal || !opd.nr || opd.fase === 'wacht') return; const w = new Set(W.ik.wapens); for (const i of opd.wapens?.vrij || []) if (i) w.add(i); W.zet({ hoogste: Math.max(W.ik.hoogste, Math.min(AANTAL_LEVELS, opd.nr)), geld: Math.max(W.ik.geld || 0, Math.min(1e6, opd.totaal || 0)), wapens: [...w].sort((a, b) => a - b), kleur: +spel.kleur() || 0 }); };
  const oud = opd.lees.bind(opd); opd.lees = m => { const r = oud(m); if (m.t === 'club') { opd.club = m.c ? { id: m.c, naam: m.n } : null; A.kamer(); if (opd.club && W.ik && !W.clubs.some(x => x.id === m.c)) net.melding(`Dit is nu de club ${m.n}. Pauzeer het spel om lid te worden.`, 7); } if (W.ik && !opd.verhaal) { if (m.t === 'verslagen') W.zet({ monsters: (W.ik.monsters || 0) + 1 }); if (m.t === 'fase' && m.fase === 'ontsnapt' && (m.buiten || []).includes(net.id)) { W.zet({ uit: (W.ik.uit || 0) + 1 }); W.stuurNu(); } } return r; };
  setInterval(() => { if (W.ik && player.locked && !document.hidden) W.zet({ minuten: (W.ik.minuten || 0) + 1 }); }, 60000); addEventListener('pagehide', () => W.stuurNu(true)); document.addEventListener('visibilitychange', () => document.hidden && W.stuurNu(true));
  toon(); return A;
}

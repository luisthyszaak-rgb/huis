// Startscherm: naam, kleur en microfoon; alleen spelen, een kamer maken of meedoen met een code. Plus de knoppen tijdens het spel.
import { solo, maakKamer, gastLijn, netteCode, goedeCode } from './kamer.js';
import { LEVELS, AANTAL_LEVELS } from './levels.js';
import { account } from './account.js';
import { Verhaal } from './verhaal.js';
const $ = id => document.getElementById(id), opslag = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };
export function begin({ net, player, opd, KLEUREN, KLEDING, verhaal }) {
  // los = de pagina staat ergens op internet zonder server van Huis; lokaal = de computer waar de app draait; anders = een vriend via de link
  const naam = $('naam'), kl = $('kleuren'), los = document.documentElement.dataset.los !== undefined, lokaal = !los && ['localhost', '127.0.0.1'].includes(location.hostname), vriend = !los && !lokaal;
  naam.value = opslag.get('naam') || ''; let kleur = +(opslag.get('kleur') ?? Math.floor(Math.random() * 8)) || 0, binnen = false, geplaatst = false, soort = '', kamer = null, eigen = null, club = null, acc = null;
  KLEUREN.forEach(([n, c], i) => { const l = document.createElement('label'), r = document.createElement('input'), s = document.createElement('span'); r.type = 'radio'; r.name = 'kleur'; r.value = i; r.checked = i === kleur; r.setAttribute('aria-label', n); s.style.background = '#' + c.toString(16).padStart(6, '0'); r.onchange = () => { kleur = i; net.body.kleur(i); }; l.append(r, s); l.title = n; kl.append(l); }); net.body.kleur(kleur);
  // kleding: meteen zichtbaar in de spiegel en bij de anderen, ook tijdens het spel
  const kast = net.kl = (opslag.get('kleding') || '0,0,0').split(',').map(x => +x || 0).slice(0, 3); ['hoed', 'gezicht', 'voeten'].forEach((s, i) => { const e = $('k' + i); KLEDING[s].forEach((n, j) => e.add(new Option(n, j))); e.value = kast[i] < KLEDING[s].length ? kast[i] : 0; kast[i] = +e.value; e.onchange = () => { kast[i] = +e.value; opslag.set('kleding', kast.join(',')); net.body.kleed(kast); net.stuur({ t: 'kl', kl: kast }); }; }); net.body.kleed(kast);
  const mic = () => { const s = net.stem, t = soort === 'verhaal' ? '' : s.stand === 'aan' ? s.dicht ? 'Microfoon uit (M)' : 'Microfoon aan (M)' : s.stand === 'fout' ? s.fout : s.stand === 'vraagt' ? 'Sta de microfoon toe…' : ''; $('mic').textContent = soort === 'solo' && s.stand === 'uit' ? '' : t; $('mic').classList.toggle('uit', !!t && (s.stand !== 'aan' || s.dicht)); $('micfout').textContent = s.stand === 'fout' ? s.fout : ''; }; const oud = net.stem.bij; net.stem.bij = () => { oud(); mic(); };
  net.opLijst = () => { $('aantal').textContent = net.id ? net.sp.size ? `${net.sp.size + 1} spelers in huis` : 'Je bent alleen in huis' : ''; if (net.sp.size && soort === 'solo' && net.stem.stand !== 'aan' && player.locked) { net.stem.start(); mic(); } };
  net.opWelkom = () => { if (club && soort === 'maak') net.stuur({ t: 'club', c: club.id, n: club.naam }); acc?.kamer?.(); kleur = net.kleur; $('kamerfout').textContent = ''; if (kl.children[kleur]) kl.children[kleur].firstChild.checked = true; if (geplaatst) return; geplaatst = true; for (let i = 0; i < 12; i++) { const k = (net.id - 1 + i) % 12, x = 6.1 + [0, -.5, .5][k % 3], z = 8.9 - Math.floor(k / 3) * .75; if (player.free(x, z, 0) !== null && ![...net.sp.values()].some(p => Math.hypot(p.st.pos.x - x, p.st.pos.z - z) < .4 || (p.rij.length && Math.hypot(p.rij.at(-1).s[0] - x, p.rij.at(-1).s[2] - z) < .4))) { player.zet(x, z, 0, 0); break; } } };

  // ---- verder waar je gebleven was ----
  // Alleen spelen heeft een eigen spel: van je account, of (zonder account) op dit toestel. Een kamer begint opnieuw, een club gaat verder waar die club was.
  const geldig = b => b && b.nr > 1 && b.nr <= AANTAL_LEVELS ? b : null, gast = () => { try { return geldig(JSON.parse(opslag.get('voortgang') || 'null')); } catch { return null; } };
  const stand = () => acc?.ik ? geldig(acc.ik.solo) : gast(), nu = () => ({ nr: opd.nr || 1, w: [...(opd.wapens?.vrij || [])].filter(n => n), g: Math.min(1e6, opd.totaal || 0) });
  const lijst = () => { const b = stand(), s = $('beginbij'), v = Verhaal.stand(), eerst = !b && !v?.klaar; /* wie nieuw is, begint met het verhaal */ $('verhaalvak').hidden = vriend; if (eerst) $('keuze').prepend($('verhaalvak')); else $('ga').after($('verhaalvak')); $('verhaal').classList.toggle('hoofd', eerst); $('ga').classList.toggle('hoofd', !eerst || vriend); $('verhaal').textContent = v && !v.klaar && v.h ? `Verhaal: verder bij hoofdstuk ${v.h + 1}` : v?.klaar ? 'Verhaal opnieuw spelen' : 'Verhaal spelen'; $('verhaaluitleg').textContent = v?.klaar ? 'Je hebt het verhaal uitgespeeld.' : v?.h ? `Je was bij ‘${v.naam}’.` : 'Noor ging hier vóór jou naar binnen. Volg wat ze deed, in zes hoofdstukken, en leer meteen hoe alles werkt.'; $('verhaalnieuw').hidden = !(v && !v.klaar && v.h); $('beginrij').hidden = !b || vriend; $('ga').textContent = vriend ? 'Naar binnen' : b ? 'Verder alleen spelen' : 'Alleen spelen'; s.replaceChildren(); if (!b) return; s.add(new Option(`Level ${b.nr}: ${LEVELS[b.nr - 1].naam} (waar je was)`, 'b')); s.add(new Option('Level 1: helemaal opnieuw', '')); }; lijst();
  const gewoon = () => club && soort === 'maak' ? { nr: club.nr, w: club.w, g: club.g } : soort !== 'solo' || vriend || $('beginrij').hidden || $('beginbij').value !== 'b' ? null : stand();
  net.begin = gewoon;
  net.bewaar = () => {
    if (soort === 'verhaal') return; // het verhaal bewaart zichzelf en telt niet mee voor je spel of het klassement
    if (!binnen || !net.id || !opd.nr || opd.fase === 'wacht') return; /* na het stoppen kan er nog een laat bericht komen: dat hoort nergens meer bij */ acc?.stand?.(); if (soort === 'mee' || vriend) return; const uit = opd.fase === 'ontsnapt', b = nu();
    if (soort === 'maak') { const c = opd.club?.id || club?.id; if (c && acc?.ik) acc.wolk.bewaarClub(c, uit ? { nr: 1, w: [], g: 0 } : b); return; }
    if (!acc?.ik) return opslag.set('voortgang', uit ? 'null' : JSON.stringify(b)); if (speler && speler !== acc.wolk.uid && acc.ik.solo?.nr > b.nr) return; speler = acc.wolk.uid; acc.wolk.zet({ solo: uit ? null : b }); // tijdens het spelen ingelogd: nooit een verder spel overschrijven
  };
  let speler = '';

  // ---- alleen, kamer of code ----
  const fout = t => { $('kamerfout').textContent = t || ''; }, toonKamer = () => {
    $('keuze').hidden = binnen; $('verder').hidden = $('stoppen').hidden = !binnen || vriend; $('verder').hidden = !binnen; $('kamer').hidden = !binnen || vriend || soort === 'verhaal'; const c = kamer?.code || (soort === 'mee' ? mee : '');
    acc?.kamer?.(); if (acc?.ik) $('clubs').hidden = binnen;
    $('kamertekst').textContent = club ? soort === 'mee' ? `Je speelt in de club ${club.naam}. Kamer` : `De club ${club.naam} is open. Vrienden die nog geen lid zijn, komen erbij met deze code:` : soort === 'mee' ? 'Je speelt mee in kamer' : kamer ? 'Je kamer is open. Geef deze code aan je vrienden:' : 'Je speelt alleen.'; $('kamercode').textContent = c; $('kopieer').hidden = !kamer; $('open').hidden = !!kamer || soort === 'mee';
  };
  let mee = '', tikker = null;
  const lijnThuis = () => lokaal ? net.constructor.prototype.lijn.call(net) : (eigen ??= solo()).lijn();
  const tik = () => { if (!tikker) try { tikker = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }))); tikker.onmessage = () => { if (document.hidden) eigen?.wereld?.stuurStanden(); }; } catch { } };
  // een club: wie eerst komt opent de kamer met de vaste code, de anderen komen erbij
  async function speelClub(c) {
    if (binnen) return; fout(''); const vers = await acc.wolk.lees('clubs/' + c.id); if (!vers) { await acc.wolk.haalClubs(); acc.wolk.bij(); throw Error('Deze club bestaat niet meer.'); } club = vers;
    try { kamer = await maakKamer(lijnThuis, { vast: c.id }); tik(); start('maak'); } catch (e) { if (e.message !== 'bezet') { club = null; throw Error('De club openen lukt niet: er is geen verbinding met internet.'); } $('codein').value = c.id; start('mee'); }
  }
  async function openKamer() {
    if (kamer || soort === 'mee') return; $('open').disabled = true; fout(''); $('open').textContent = 'Kamer openen…';
    try { kamer = await maakKamer(lijnThuis); tik(); if (soort === 'solo') soort = 'maak'; /* vanaf nu is het een kamer: je solospel blijft staan waar het was */ net.melding('Kamercode: ' + kamer.code + '. Geef hem aan je vrienden.', 12); } // ook als jouw venster even niet voor staat, blijft het spel van de anderen lopen
    catch (e) { fout(e.message === 'internet' ? 'Een kamer openen lukt niet: er is geen verbinding met internet. Alleen spelen gaat wel.' : 'Een kamer openen lukt nu niet. Probeer het zo nog eens.'); }
    $('open').disabled = false; $('open').textContent = 'Kamer openen voor vrienden'; toonKamer();
  }
  net.opFout = t => { if (club && /bestaat niet|gesloten|is weg/.test(t)) t = 'De speler bij wie de club open stond, is gestopt. Klik op je club om verder te spelen.'; kamer?.sluit(); kamer = null; club = null; opd.club = null; speler = ''; net.gestopt = true; net.ooit = false; binnen = false; geplaatst = false; soort = ''; verhaal.stop(); net.begin = gewoon; net.id = 0; naam.disabled = false; kl.disabled = false; player.unlock?.(); document.exitPointerLock?.(); $('start').classList.add('zichtbaar'); document.body.classList.remove('speelt'); net.melding('', 0); lijst(); toonKamer(); acc?.wolk?.bij?.(); fout(t); };
  // terug naar het begin zonder alles opnieuw te laden
  $('stoppen').onclick = () => { net.bewaar(); acc?.wolk?.stuurNu?.(); net.gestopt = true; const ws = net.ws; net.opFout(''); ws?.close(); if (eigen) setTimeout(() => { if (!binnen) { eigen?.stop(); eigen = null; } }, 200); if (acc?.ik) acc.wolk.haalClubs().then(() => acc.wolk.bij()).catch(() => { }); };
  let opnieuw = false; const start = welke => {
    fout(''); if (welke === 'mee') { mee = netteCode($('codein').value); if (!goedeCode(mee)) { fout('Vul de code van vijf tekens in die je vriend ziet.'); $('codein').focus(); return; } }
    const n = naam.value.trim().slice(0, 16) || 'Robot'; opslag.set('naam', n); opslag.set('kleur', kleur); document.activeElement?.blur(); player.lock(); $('start').classList.remove('zichtbaar'); document.body.classList.add('speelt');
    if (!binnen) { binnen = true; soort = welke; naam.disabled = true; kl.disabled = true; net.gestopt = false; net.mis = 0; net.maxMis = club ? 1 : 4; /* club: een ander lid kan hem meteen weer openen */ if (welke === 'verhaal') { const v = Verhaal.stand(); verhaal.start(v && !v.klaar && !opnieuw ? v.h : 0); } opnieuw = false; net.lijn = welke === 'verhaal' ? () => (eigen ??= solo()).lijn() : welke === 'mee' ? () => gastLijn(mee) : vriend ? net.constructor.prototype.lijn : lijnThuis; if (welke === 'mee') net.melding('Verbinden met kamer ' + mee + '…', 0); net.verbind(n, kleur); if (welke === 'maak' && !kamer) openKamer(); toonKamer(); acc?.kamer?.(); }
    if (net.stem.stand !== 'aan' && soort !== 'verhaal' && (soort !== 'solo' || kamer || vriend || net.sp.size)) { net.stem.start(); mic(); }
  };
  $('vorm').addEventListener('submit', e => { e.preventDefault(); const k = e.submitter?.value; start(binnen ? 'verder' : k === 'verhaal' ? k : document.activeElement === $('codein') && $('codein').value.trim() ? 'mee' : k || 'solo'); });
  $('verhaalnieuw').onclick = () => { opnieuw = true; start('verhaal'); }; verhaal.uitgespeeld = () => { $('stoppen').onclick(); $('verhaaluitleg').textContent = 'Je bent eruit. Nu ken je het huis: het echte spel heeft tien levels, met tien verschillende monsters.'; $('ga').focus(); };
  $('open').onclick = openKamer; $('kopieer').onclick = async () => { const t = los ? `Speel mee in mijn huis. Code: ${kamer.code}\n${location.origin}${location.pathname}#${kamer.code}` : kamer.code; try { await navigator.clipboard.writeText(t); $('kopieer').textContent = 'Gekopieerd'; } catch { $('kopieer').textContent = 'Kopiëren lukt niet: typ de code over'; } setTimeout(() => $('kopieer').textContent = 'Code kopiëren', 2500); };
  $('opnieuw').onclick = () => { net.stuur({ t: 'opnieuw' }); player.lock(); }; const h = netteCode(location.hash.slice(1)); if (goedeCode(h)) $('codein').value = h;
  if (vriend) { $('ga').textContent = 'Naar binnen'; $('maak').hidden = true; $('code').hidden = true; $('code').style.display = 'none'; $('beginrij').hidden = true; } toonKamer();
  acc = account({ net, opd, player, KLEUREN, spel: { lijst, kleur: () => kleur, gastStand: gast, binnen: () => binnen, host: () => binnen && !!kamer, code: () => kamer?.code, nu, speelClub } });

  player.onUnlock = () => { $('start').classList.toggle('zichtbaar', opd.fase !== 'ontsnapt'); document.body.classList.remove('speelt'); toonKamer(); if (deelAan) vraag(); };
  addEventListener('keydown', e => { if (!player.locked || e.repeat) return; if (e.code === 'KeyM') net.stem.stand === 'aan' ? net.stem.zetDicht(!net.stem.dicht) : net.stem.start(); if (e.code === 'Tab') $('spelers').classList.toggle('weg'); });
  // de link werkt alleen op de computer waar de app draait
  const knop = $('nodig'), uit = $('link'), st = $('deelstand'); let deelAan = false, bezig = 0; $('delen').hidden = !lokaal;
  const kopieer = async () => { try { await navigator.clipboard.writeText(uit.value); return true; } catch { uit.select(); try { return document.execCommand('copy'); } catch { return false; } } };
  let gekopieerd = false; const toon = d => { const was = deelAan; deelAan = d.stand === 'aan'; knop.disabled = d.stand === 'bezig'; knop.textContent = d.stand === 'bezig' ? 'Link maken…' : deelAan ? 'Link kopiëren' : 'Vrienden uitnodigen met een link'; uit.hidden = !deelAan; uit.value = d.link || ''; st.textContent = d.stand === 'fout' ? d.fout : d.stand === 'bezig' ? 'Je link wordt klaargezet…' : deelAan ? (d.vast ? 'Dit is je vaste link: hij blijft altijd dezelfde, zolang jouw spel open staat.' : 'De link werkt zolang jouw spel open staat.') : ''; if (deelAan && !was && !gekopieerd) kopieer().then(ok => { if (ok) { gekopieerd = true; st.textContent = d.vast ? 'Je vaste link is gekopieerd. Je vrienden kunnen hem altijd opnieuw gebruiken.' : 'Je link is gekopieerd: plak hem in een chat naar je vriend.'; } }); };
  const vraag = async (post) => { clearTimeout(bezig); try { const d = await (await fetch('/deel', post ? { method: 'POST', headers: { 'x-huis': '1' } } : {})).json(); toon(d); if (d.stand === 'bezig') bezig = setTimeout(vraag, 700); } catch { st.textContent = 'De server van het spel antwoordt niet.'; } };
  knop.onclick = async () => { if (!deelAan) return vraag(true); await kopieer(); st.textContent = 'Link gekopieerd. Stuur hem naar je vrienden.'; }; uit.onfocus = () => uit.select(); if (lokaal) vraag(true); /* de link meteen klaarzetten, dan hoef je niet te wachten */ net.opLijst(); mic();
}

// Het laadscherm: het huis van buiten, bij nacht. Elke kamer die klaar is krijgt licht achter het raam, en er loopt iemand rond die steeds dichter bij de deur komt.
// Alles wat beweegt doet de browser zelf (CSS), want tijdens het laden is de computer te druk om te tekenen.
const $ = id => document.getElementById(id);
const KAMER = ['HAL', 'SAL', 'EET', 'KEU', 'BIB', 'OVL', 'SLP', 'KIN', 'BAD', 'LOG', 'ZOL', 'ZAK', 'KT', 'K1', 'K2'], NAAM = ['de hal', 'de salon', 'de eetkamer', 'de keuken', 'de bibliotheek', 'de overloop', 'de slaapkamer', 'de kinderkamer', 'de badkamer', 'de logeerkamer', 'de zolder', 'de achterkamer', 'de keldertrap', 'de kelder', 'de stookkelder'];
// waar de gestalte staat: van de zolder naar de voordeur
const PAD = [[583, 248, 'ZOL'], [604, 372, 'OVL'], [468, 372, 'SLP'], [414, 508, 'SAL'], [629, 248, 'ZAK'], [740, 372, 'LOG'], [796, 508, 'KEU'], [400, 372, 'KIN'], [724, 508, 'BIB'], [605, 530, '']];
export function laadscherm(mobiel) {
  const TIPS = ['De Luisteraar is blind, maar hij hoort alles. Loop gebukt als hij dichtbij is.', 'Gooi iets naar de andere kant van de kamer. Hij gaat op het geluid af.', 'Paspoppen bewegen alleen als niemand kijkt.', 'Vazen breken al van een klein stootje. Leg ze voorzichtig in de kist.', 'Valt de stroom uit, dan komen de geesten. Schijn ze in het gezicht met je zaklamp.', 'De Slager stormt in een rechte lijn. Stap opzij en hij knalt tegen de muur.', 'Kijk ook omhoog. De Spin hangt aan het plafond.', 'De Lichtvreter ziet je niet in het donker. Doe je zaklamp uit.', 'Hoe verder van de voordeur, hoe meer de spullen waard zijn.', 'Klinkt er één lange toon? Ga dan meteen naar een andere kamer.', 'Speel met een koptelefoon. Dan hoor je waar hij loopt.', 'Nieuw hier? Begin met het verhaal: daarin leer je alles.', mobiel ? 'Duw de linkerknuppel helemaal naar voren om te rennen.' : 'Met de cijfers of het muiswiel wissel je van wapen.'].sort(() => Math.random() - .5);
  let n = 0, deel = 0; const ramen = {}; for (const r of document.querySelectorAll('#load .r')) ramen[r.dataset.r] = r;
  const tip = () => { const e = $('tip'); e.style.opacity = 0; setTimeout(() => { e.textContent = TIPS[n++ % TIPS.length]; e.style.opacity = 1; }, 500); }, klok = setInterval(tip, 6500);
  // de gestalte met de kaars: elke paar tellen een ander raam, en pas op het einde bij de voordeur
  let plek = -1; const wie = i => { if (i === plek) return; const e = $('wie'); ramen[PAD[plek]?.[2]]?.classList.remove('kaars'); plek = i; e.style.opacity = 0; setTimeout(() => { const [x, y, r] = PAD[i]; ramen[r]?.classList.add('kaars'); e.setAttribute('transform', `translate(${x} ${y}) scale(${r ? 1 : 2.4})`); e.style.opacity = 1; }, 850); };
  wie(0); let stap = 0; const loopt = setInterval(() => { if (deel < .9) wie(++stap % (PAD.length - 1)); }, 7000);
  // d = waar we zijn; de balk kruipt in zoveel seconden verder naar waar de volgende stap begint (dat loopt door, ook als de computer even vastzit)
  const zet = (d, naar = d, duur = 1) => { deel = Math.max(deel, d); const b = $('balk').firstElementChild; b.style.transition = `transform ${duur}s cubic-bezier(.15,.55,.5,1)`; b.style.transform = `scaleX(${Math.max(deel, naar)})`; $('balk').setAttribute('aria-valuenow', Math.round(deel * 100)); if (deel >= .9) wie(PAD.length - 1); };
  zet(.02, .06, 6);
  // hoever we zijn bij elke stap, gemeten op een gewone laptop: [begin, volgende, seconden]
  const STAP = { 'Meubels en materialen laden': [.05, .25, 30, 'De meubels neerzetten'], 'Licht plaatsen': [.26, .28, 3, 'De lampen ophangen'], 'Tuin aanleggen': [.28, .34, 8, 'De tuin aanleggen'], 'Materialen voorbereiden': [.34, .43, 12, 'De vloeren kraken al'], 'Tuin bekijken': [.89, .95, 9, 'De maan ophangen'], 'Uitzicht schilderen': [.95, .96, 2, 'De gordijnen openen'], 'Robots bouwen': [.96, .97, 2, 'Je lichaam maken'], 'Deuren en voorwerpen klaarzetten': [.97, .98, 3, 'De deuren op slot doen'], 'Beeld klaarzetten': [.98, 1, 4, 'Hij staat al bij de deur'] };
  return {
    zet(t) {
      const m = /\((\d+) van (\d+)\)/.exec(t); if (m) { const i = +m[1] - 1, k = i % KAMER.length, r = ramen[KAMER[k]], ronde1 = i < KAMER.length; r?.classList.add(ronde1 ? 'dof' : 'aan'); $('msg').textContent = (ronde1 ? 'Licht maken in ' : 'Kijken in ') + NAAM[k]; const d = ronde1 ? .43 + i * .016 : .67 + (i - 15) * .005; return i + 1 === +m[2] ? zet(d, .88, 22) : zet(d, d + (ronde1 ? .016 : .005), 2.5); }
      const s = STAP[t]; $('msg').textContent = s ? s[3] : t; if (s) zet(s[0], s[1], s[2]);
    },
    klaar() { clearInterval(klok); clearInterval(loopt); zet(1, 1, .3); $('load').classList.add('klaar'); },
    fout(t) { clearInterval(klok); clearInterval(loopt); $('msg').textContent = t || 'Het laden is niet gelukt. Kijk je internet na en probeer het opnieuw.'; $('load').classList.add('fout'); const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Opnieuw proberen'; b.style.cssText = 'display:block;margin:1rem auto 0;pointer-events:auto'; b.onclick = () => location.reload(); $('msg').append(b); },
  };
}

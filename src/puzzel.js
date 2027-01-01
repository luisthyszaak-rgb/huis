// Waar ligt alles in de ontsnapping? Elk spel anders, maar altijd oplosbaar: van tevoren wordt nagelopen of je er echt uit kunt. Zonder three.js, zodat tools/puzzeltest.mjs het in Node kan nakijken.
export const SPUL = { hamer: 'Klauwhamer', schaar: 'Betonschaar', zekering: 'Zekering', opwind: 'Opwindsleutel', hendel: 'Kraanwiel', hand: 'Houten hand', olie: 'Oliekan', ijs: 'Brok ijs, er zit iets in', sleutelboek: 'Sleutel met een rood boekje', sleutelbed: 'Sleutel met een blauw bedje', sleuteltje: 'Klein sleuteltje', voordeur: 'Gouden sleutel' };
// kamers die op slot zitten, en wat ze opent
export const OPSLOT = { BIB: 'sleutelboek', LOG: 'sleutelbed', K2: 'olie', ZAK: 'schaar' };
// toestellen waar iets in zit: waar ze staan en wat ze nodig hebben (de kluis gaat open met cijfers)
export const KAST = { speeldoos: ['KIN', 'opwind'], bad: ['BAD', 'hendel'], kist: ['SLP', 'sleuteltje'], pop: ['LOG', 'hand'], ketel: ['K2', 'ijs'], kluis: ['BIB', null] };
export const SLOTEN = ['planken', 'ketting', 'stroom', 'cijfers', 'gat'];
const OPEN = ['HAL', 'SAL', 'EET', 'KEU', 'OVL', 'SLP', 'KIN', 'BAD', 'ZOL', 'K1'], DICHT = Object.keys(OPSLOT), KLEIN = ['sleutelboek', 'sleutelbed', 'sleuteltje', 'opwind'];
export const maakRnd = z => { z = Math.abs(z | 0) % 2147483646 + 1; for (let i = 0; i < 5; i++) z = z * 16807 % 2147483647; return () => (z = z * 16807 % 2147483647) / 2147483647; };
const schud = (L, r) => { for (let i = L.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; };

// loopt het na zoals een speler het zou doen: geeft het aantal rondes zoeken, of 0 als je vast komt te zitten
export function loopNa(V) {
  const heb = new Set(), kamer = new Set(OPEN), open = new Set(); let n = 0, bij = true;
  while (bij) { bij = false; const nieuw = [];
    for (const [id, w] of Object.entries(V.waar)) if (!heb.has(id) && (w.kast ? open.has(w.kast) : kamer.has(w.kamer))) nieuw.push(id);
    for (const [k, i] of Object.entries(OPSLOT)) if (!kamer.has(k) && heb.has(i)) { kamer.add(k); bij = true; }
    for (const [k, [r, i]] of Object.entries(KAST)) if (!open.has(k) && kamer.has(r) && (i ? heb.has(i) : V.merk.every(m => kamer.has(m)))) { open.add(k); bij = true; }
    for (const i of nieuw) { heb.add(i); bij = true; } if (bij) n++; }
  return heb.size === Object.keys(SPUL).length && kamer.size === OPEN.length + DICHT.length ? n : 0;
}
// graad 1, 2, 3: hoe hoger, hoe minder er zomaar ligt
export function verdeel(zaad, graad = 1) {
  const r = maakRnd(zaad), los = [5, 4, 3][graad - 1] ?? 4, lang = [6, 8, 9][graad - 1] ?? 8; let best = null;
  for (let p = 0; p < 4000; p++) {
    const S = schud(Object.keys(SPUL).filter(i => i !== 'voordeur'), r), waar = { voordeur: { kast: 'kluis' } }, k = S.findIndex(i => KLEIN.includes(i)); waar[S.splice(k, 1)[0]] = { kast: 'ketel' };
    for (const c of ['speeldoos', 'bad', 'kist', 'pop']) waar[S.pop()] = { kast: c }; for (const kamer of schud([...OPEN], r).slice(0, los)) if (S.length) waar[S.pop()] = { kamer }; for (const kamer of schud([...DICHT], r)) if (S.length) waar[S.pop()] = { kamer };
    const V = { waar, merk: schud(['HAL', 'SAL', 'EET', 'KEU', 'OVL', 'SLP', 'KIN', 'BAD', 'LOG', 'K1'], r).slice(0, 3) }, n = loopNa(V); if (!n) continue; if (!best || n > best.rondes) best = { ...V, rondes: n }; if (n >= lang) break;
  }
  const cijfer = () => 1 + (r() * 9 | 0); best.kluis = [cijfer(), cijfer(), cijfer()]; best.code = [cijfer(), cijfer(), cijfer(), cijfer()];
  best.buit = schud([...OPEN, ...OPEN.slice(0, 4), ...DICHT, ...DICHT], r).map(kamer => ({ kamer, soort: ['geld', 'munten', 'juweel'][r() * 3 | 0], w: DICHT.includes(kamer) ? 40 + (r() * 6 | 0) * 10 : 15 + (r() * 6 | 0) * 5 })); best.scherf = schud([...OPEN.slice(4), ...DICHT], r).slice(0, 2); best.rnd = r; return best;
}

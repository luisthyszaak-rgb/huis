// Stappen, deuren en gekraak, berekend zoals ze in het echt ontstaan: een korte duw of een haperend scharnier brengt hout, steen of metaal aan het trillen.
// De trillingen liggen vast op hun eigen hoogte en sterven snel uit. Er zit nergens een glijdende toon in, want die klinkt als een tekenfilm.
// Dit bestand gebruikt geen geluidskaart: elke functie geeft een rij getallen terug (los te testen in node).
let T = new Float32Array(1); const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), PI2 = Math.PI * 2;

// trillingen: M = [hoogte in Hz, uitsterftijd in s, sterkte]; x = de kracht die erop werkt. Elke trilling krijgt precies de opgegeven sterkte, zodat de klankkleur klopt.
export function tril(x, sr, M, uit = new Float32Array(x.length), k = 1) {
  for (const [f, d, a] of M) { if (f > sr * .45) continue; const r = Math.exp(-6.9 / (d * 2.2 * sr)), b1 = 2 * r * Math.cos(PI2 * f / sr), b2 = -r * r; if (T.length < x.length) T = new Float32Array(x.length); let y1 = 0, y2 = 0, m = 1e-9; for (let i = 0; i < x.length; i++) { const y = x[i] + b1 * y1 + b2 * y2; y2 = y1; y1 = y; T[i] = y; if (y > m) m = y; else if (-y > m) m = -y; } const g = a * k / m; for (let i = 0; i < x.length; i++) uit[i] += T[i] * g; }
  return uit; }
// één duw: ms = hoe lang het contact duurt (kort = hard en scherp, lang = dof), ruw = hoeveel korrel erin zit
export function duw(x, sr, t, ms, k, ruw = .5) { const n = Math.max(2, ms / 1000 * sr | 0), s = t * sr | 0; for (let i = 0; i < n && s + i < x.length; i++) { if (s + i < 0) continue; const w = Math.sin(Math.PI * i / n); x[s + i] += k * w * (1 - ruw + ruw * R(-1.4, 1.4)); } }
// ruis tussen twee hoogtes met een eigen verloop: v(u) met u van 0 tot 1
export function ruis(uit, sr, t, duur, lo, hi, k, v) { const n = duur * sr | 0, s = t * sr | 0, a = 1 - Math.exp(-PI2 * hi / sr), b = 1 - Math.exp(-PI2 * lo / sr); let l1 = 0, l2 = 0, h1 = 0, h2 = 0; for (let i = 0; i < n && s + i < uit.length; i++) { const w = R(-1, 1); l1 += (w - l1) * a; l2 += (l1 - l2) * a; h1 += (l2 - h1) * b; h2 += (l2 - h1 - h2) * b; if (s + i >= 0) uit[s + i] += (l2 - h1 - h2) * k * v(i / n); } }
// dreun onder de lo Hz weg: die hoor je op een telefoon of laptop toch niet, en hij drukt de rest weg
const hoog = (d, sr, lo) => { const k = 1 - Math.exp(-PI2 * lo / sr); let a = 0, b = 0; for (let i = 0; i < d.length; i++) { a += (d[i] - a) * k; const y = d[i] - a; b += (y - b) * k; d[i] = y - b; } };
const klaar = (d, sr, piek = .8) => { let dc = 0, m = 0; const k = 1 - Math.exp(-PI2 * 28 / sr); for (let i = 0; i < d.length; i++) { dc += (d[i] - dc) * k; d[i] -= dc; m = Math.max(m, Math.abs(d[i])); } const f = Math.min(d.length, .02 * sr | 0); for (let i = 0; i < f; i++) d[d.length - 1 - i] *= i / f; if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= piek / m; return d; };
const afw = (M, p = .06) => M.map(([f, d, a]) => [f * R(1 - p, 1 + p), d * R(.85, 1.2), a * R(.7, 1.3)]);

// een houten vloer: planken op balken, met holte eronder
const VLOER = [[74, .07, .5], [112, .065, .8], [163, .055, 1], [238, .042, .9], [365, .034, .7], [540, .024, .5], [910, .015, .34], [1650, .009, .2], [2900, .005, .1]];
const TREDE = [[62, .1, .5], [96, .095, .9], [141, .08, 1], [214, .06, .9], [322, .045, .7], [498, .032, .5], [820, .02, .32], [1500, .011, .18], [2700, .006, .09]];
const TEGEL = [[105, .035, .6], [190, .03, .8], [330, .022, .8], [780, .013, .65], [1420, .01, .5], [2350, .007, .4], [3900, .005, .22]];
const STEEN = [[92, .04, .7], [150, .035, .9], [270, .026, .8], [520, .016, .5], [1100, .009, .34], [2300, .006, .2]];
const AARDE = [[70, .045, .7], [110, .035, 1], [175, .025, .7], [300, .015, .3]];
export function stap(sr, opp, gang = 0) { // gang 0 = wandelen, 1 = rennen
  const d = new Float32Array(sr * .5 | 0), x = new Float32Array(d.length), tn = gang ? .055 + R(.02) : .1 + R(.035), zool = (lo, hi, k) => { ruis(d, sr, .004, .05, lo, hi, k, u => (1 - u) ** 3); ruis(d, sr, tn * .35, tn * 1.1, lo, hi, k * .35, u => Math.sin(Math.PI * u) ** 2); ruis(d, sr, tn, .06, lo, hi, k * .7, u => (1 - u) ** 2.5); };
  if (opp === 'hout' || opp === 'trap') { duw(x, sr, .003, R(7, 11), 1, .25); duw(x, sr, tn, R(5, 8), R(.35, .55), .35); if (R() < .5) duw(x, sr, tn + R(.02, .05), 3, .16, .6); tril(x, sr, afw(opp === 'trap' ? TREDE : VLOER), d); zool(400, 2400, 1.1); }
  else if (opp === 'tegel') { duw(x, sr, .003, R(2.2, 3.4), 1, .5); duw(x, sr, tn, R(2, 3), R(.35, .6), .5); tril(x, sr, afw(TEGEL), d); zool(900, 5200, .5); }
  else if (opp === 'steen') { duw(x, sr, .003, R(4, 6), 1, .5); duw(x, sr, tn, R(3, 5), R(.4, .6), .6); tril(x, sr, afw(STEEN), d); zool(700, 4200, .7); for (let i = 0; i < 9; i++) duw(d, sr, R(.01, tn + .08), R(.4, 1.1), R(.06, .22), 1); }
  else if (opp === 'kleed') { duw(x, sr, .004, R(16, 22), 1, .12); duw(x, sr, tn, R(14, 20), R(.3, .45), .12); tril(x, sr, afw([[68, .055, .7], [104, .045, 1], [165, .032, .8], [280, .02, .4], [450, .012, .16]]), d); zool(200, 1100, .5); }
  else { const gr = opp === 'grind', n = gr ? 95 : 60; duw(x, sr, .004, R(16, 24), 1, .3); duw(x, sr, tn, R(12, 18), .45, .3); tril(x, sr, afw(AARDE), d, gr ? .5 : .42); // elk sprietje of steentje is een eigen klein tikje
    const y = new Float32Array(d.length); for (let i = 0; i < n; i++) { const voor = R() < .55, t = voor ? .004 + R() ** 1.8 * tn * .9 : tn + R() ** 1.6 * .13; duw(y, sr, t, gr ? R(.25, .9) : R(.5, 2.2), R(.1, 1) ** 2 * (voor ? 1 : .75), .8); } tril(y, sr, gr ? afw([[1150, .008, 1], [2100, .006, 1], [3300, .005, .8], [5200, .004, .5]], .2) : afw([[700, .006, .5], [1500, .005, .7], [2900, .004, .5]], .2), d, gr ? .5 : .24); ruis(d, sr, 0, tn + .16, gr ? 700 : 600, gr ? 5000 : 4200, gr ? .5 : .75, u => Math.sin(Math.PI * Math.min(1, u * 1.1)) ** 1.5); }
  const lo = { hout: 95, trap: 85, kleed: 150 }[opp]; if (lo) hoog(d, sr, lo); return klaar(d, sr);
}

// Gekraak: twee vlakken plakken aan elkaar en schieten los, telkens een tik. Hoe langer het plakt, hoe harder de tik.
// Het tempo dwaalt en stokt; het hout eromheen bepaalt de klank en verschuift niet mee.
const PANEEL = [[128, .03, .35], [196, .028, .6], [287, .026, .9], [402, .022, 1], [566, .019, .9], [813, .015, .75], [1140, .012, .6], [1690, .009, .42], [2480, .006, .25]];
export function kraak(sr, duur = 1.6, { traag = 27, snel = 125, stok = .4, korrel = .35 } = {}) {
  const n = duur * sr | 0, x = new Float32Array(n), d = new Float32Array(n); let t = .01, w = R(.2, .6), v = 0;
  while (t < duur - .05) { const u = t / duur; v += (R(-1, 1) - v * .5) * .16; w = Math.min(1, Math.max(0, w + v * .22)); const tempo = traag * (snel / traag) ** w, dt = 1 / tempo * R(.72, 1.32); t += dt; if (R() < stok * dt * 3) t += R(.05, .2); const env = Math.min(1, u * 7) * Math.min(1, (1 - u) * 4); duw(x, sr, t, R(.5, 1.4), env * Math.min(1.5, .25 + dt * 26) * R(.45, 1), .55); if (R() < .25) duw(x, sr, t + R(.002, .006), .5, env * .3, .8); }
  tril(x, sr, afw(PANEEL, .12), d); ruis(d, sr, 0, duur, 250, 1400, korrel, u => Math.min(1, u * 8) * Math.min(1, (1 - u) * 4) * (.6 + .4 * Math.sin(u * 23))); return klaar(d, sr);
}
const YZER = [[940, .035, .6], [1730, .03, .8], [2610, .024, .7], [3870, .018, .5], [5400, .012, .3]];
// klink omlaag, schoot los, en het zware blad komt met een schokje uit de sponning
export function klink(sr) { const d = new Float32Array(sr * .42 | 0), x = new Float32Array(d.length), h = new Float32Array(d.length); duw(x, sr, .004, .9, .4, .6); for (let i = 0; i < 5; i++) duw(x, sr, .02 + i * .011 + R(.004), .5, R(.05, .14), .8); const t = .1 + R(.03); duw(x, sr, t, .8, 1, .5); duw(x, sr, t + .017, .7, .45, .6); tril(x, sr, afw(YZER, .05), d, .22); duw(h, sr, t + .004, 5, 1, .3); duw(h, sr, t + .06, 7, .35, .4); tril(h, sr, afw([[84, .07, .7], [137, .06, 1], [221, .045, .9], [390, .028, .6], [720, .016, .35], [1300, .009, .18]]), d, .7); ruis(d, sr, .005, .09, 900, 4200, .2, u => Math.sin(Math.PI * u)); hoog(d, sr, 210); return klaar(d, sr); }
// een zware deur valt in het slot: het blad tegen de lijst, de schoot die inklikt, en alles wat even narammelt
export function dicht(sr) { const d = new Float32Array(sr * 1.1 | 0), x = new Float32Array(d.length), y = new Float32Array(d.length); duw(x, sr, .004, 6, 1, .3); duw(x, sr, .016 + R(.006), 5, .5, .4); tril(x, sr, afw([[47, .18, .6], [71, .16, .9], [108, .13, 1], [163, .1, 1], [246, .075, .8], [388, .05, .6], [640, .03, .4], [1180, .016, .24], [2200, .008, .12]]), d); ruis(d, sr, .002, .16, 120, 1800, 3, u => (1 - u) ** 4); duw(y, sr, .021, .8, 1, .5); duw(y, sr, .036, .7, .5, .6); for (let i = 0; i < 6; i++) duw(y, sr, .07 + i * R(.02, .034), .6, .2 * .7 ** i, .7); tril(y, sr, afw(YZER, .05), d, .16); return klaar(d, sr, .95); }
// tik van hout op hout (iets valt, een kast slaat dicht)
export function hout(sr) { const d = new Float32Array(sr * .3 | 0), x = new Float32Array(d.length); duw(x, sr, .002, R(1.6, 3), 1, .35); if (R() < .5) duw(x, sr, R(.03, .07), 2, R(.12, .3), .4); tril(x, sr, afw([[142, .07, .7], [233, .06, 1], [379, .045, .8], [610, .03, .5], [1010, .018, .3], [1840, .01, .16]], .1), d); return klaar(d, sr); }
// lade over houten lopers: schuren dat met het hout meetrilt, dan de tik tegen het eind
export function lade(sr) { const n = sr * .62 | 0, d = new Float32Array(n), x = new Float32Array(n); let g = 0; for (let i = 0; i < n * .75; i++) { const u = i / (n * .75); g += (R(.3, 1) - g) * .002; x[i] = R(-1, 1) * .06 * g * Math.sin(Math.PI * u ** .8) * (R() < .02 ? 4 : 1); } duw(x, sr, .44 + R(.02), 3.5, 1, .35); duw(x, sr, .485, 3, .3, .4); tril(x, sr, afw([[118, .045, .6], [190, .04, .9], [310, .03, 1], [520, .02, .7], [930, .012, .5], [1700, .008, .3]], .08), d); ruis(d, sr, 0, .44, 350, 2600, .9, u => Math.sin(Math.PI * u ** .8) * (.7 + .3 * Math.sin(u * 31))); return klaar(d, sr); }
// rammelen aan een deur die op slot zit
export function ramm(sr) { const d = new Float32Array(sr * .8 | 0), x = new Float32Array(d.length), y = new Float32Array(d.length); let t = .005; for (let i = 0; i < 4; i++) { const k = R(.6, 1); duw(x, sr, t, 5, k, .3); duw(y, sr, t + .003, .8, k, .5); duw(y, sr, t + .03, .7, k * .5, .6); t += R(.1, .16); } tril(x, sr, afw([[78, .07, .7], [126, .06, 1], [204, .045, .9], [350, .03, .7], [690, .015, .4], [1300, .009, .2]]), d); tril(y, sr, afw(YZER, .05), d, .25); return klaar(d, sr); }

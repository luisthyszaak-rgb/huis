// Het verhaal. Je zoekt Noor en vindt haar in stukken: haar oog, haar been, haar arm, haar stem, haar hart. In elk stuk zit nog een nacht.
// Pak je een stuk op, dan bén je haar: je ziet door haar ogen, je loopt met haar benen, en je maakt mee wat het huis met haar deed.
// Elk hoofdstuk is een draaiboek (zie regie.js). In het nu zoek je; tussen v.toen(...) en v.terug() zit je in haar herinnering.
import * as THREE from 'three';
import { ROOMS } from './plan.js';
import { MOBIEL } from './touch.js';
import { Flard, RobotVroeger, spreek } from './flard.js';
import { Regie, VOORDEUR, hoe, $ } from './regie.js';
import { maakDing } from './spullen.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, hoekNaar = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
const opslag = { lees() { try { return JSON.parse(localStorage.getItem('noor') || 'null'); } catch { return null; } }, zet(v) { try { localStorage.setItem('noor', JSON.stringify(v)); } catch { } } };
const DEUREN = ['sal', 'eet', 'keu', 'bib', 'schuif', 'kel', 'slp', 'kin', 'bad', 'log', 'zak', 'k2'], SCH = hoe('e');
const NACHT = { tint: [.86, .95, 1.1], mist: .1, donker: [], onrust: .3 };
const INTRO = ['02:31. Je telefoon trilt.', '‘Ik ben in dat oude huis aan de bosrand. De deur is dichtgevallen.’', '‘Kom me halen.’', 'Het is de stem van Noor. Ze is al negen nachten weg.'];
const SLOT = ['Boven je loopt het door het huis. Het heeft jouw gezicht al.', 'Vijf sloten op één deur. Noor heeft er negen nachten naar gezocht.', 'Zij kwam er alleen niet uit.', 'Maar jij bent niet alleen. Zij zit in jou.'];

const HOOFDSTUKKEN = [
  { naam: 'Haar oog', sfeer: NACHT, start: ['HAL', 6.2, 8.4, 0], *speel(v) {
    v.lampen([]); v.sluitAlles(); v.klank('dicht', VOORDEUR, 1.8); v.klank('slot', VOORDEUR); v.schud(.5); yield 1.4;
    v.zeg('De voordeur valt achter je in het slot.', 4); yield 2.6;
    yield { tekst: 'Doe je zaklamp aan', hoe: hoe('licht'), klaar: () => v.spel.zak };
    const P = v.plek('SAL', 2.6, 5.9), p = V(P.x, P.h, P.z); let stil = false, t = 0, oog = 0; v.doe('sal', 1); yield 1;
    v.elk = dt => { if (!stil && (t -= dt) < 0) { t = 2.6; v.klank('tril', p); } }; v.zeg('In de salon trilt een telefoon.', 4);
    const d = v.zetDing({ model: v.maak('oog'), p, kamer: 'SAL', ry: 1, r: .5, max: 2.6, tekst: 'Het oog oprapen', aan: () => stil, druk: () => { oog = 1; } });
    yield { tekst: 'Zoek de telefoon', hoe: hoe('lopen'), doel: p.clone().setY(P.h + .3), na: 8, klaar: () => v.bij(P, 2.2) };
    stil = true; v.flikker(1.2); v.klank('bons', p); yield .7; v.zeg('Er ligt geen telefoon. Er ligt een oog.', 4);
    yield { tekst: 'Raap het op', hoe: SCH, doel: p.clone().setY(P.h + .2), na: 5, klaar: () => oog };
    v.elk = null; v.zeg('Het kijkt terug.', 2); yield 1.6;

    yield* v.toen({ nacht: 1, tijd: '22:50', k: 'HAL', x: 6.2, z: 8.2, yaw: 0, lampen: 'alle', tint: [1.1, 1, .86], licht: false });
    v.zeg('Je kijkt door haar oog. Dit is Noor, negen nachten geleden.', 5); yield 3.4;
    yield v.praat('jij', 'Noor! Hier ben ik! In de keuken!', V(10, 1.5, 2)); yield v.denk('Daar ben je. Ik zoek je al een uur.');
    yield { tekst: 'Ga naar de stem', hoe: hoe('lopen'), doel: V(9.4, 1.1, 1.9), na: 7, klaar: () => v.kamer === 'KEU' };
    yield 1; yield v.denk('Hallo?'); v.lamp('KEU', 0); v.klank('schrik', v.achter(2)); yield .9; yield v.praat('jij', 'Nee. Hier.', V(2.5, 1.5, 2.2));
    yield v.denk('Maar… dat is aan de andere kant van de hal.'); const F = v.podium('HAL'), g = v.plek('HAL', 6.3, 8.9), J = F.jij(g.x, g.z, 0); J.u.er.value = 2.6; let gezien = 0;
    v.elk = dt => { J.draai(v.player.pos.x, v.player.pos.z); if (!gezien && v.ziet(J.pos.clone().setY(1.4), .86)) { gezien = 1; v.klank('noot', J.pos, 4); v.straks(.75, () => { v.lamp('HAL', 0); v.klank('stroomUit', null); }); v.straks(1.3, () => { J.root.visible = false; J.weg_ = true; v.lamp('HAL', 1); }); } };
    yield { tekst: 'Volg de stem naar de eetkamer', doel: V(3.7, 1.1, 2.05), na: 7, klaar: () => v.kamer === 'EET' && v.player.pos.x < 4.25 };
    v.elk = null; v.flardWeg(); v.sluit('eet'); v.lampen(['EET']); yield 1.6; yield v.denk('Er is hier niemand.'); yield 1.2;
    const F2 = v.podium('EET'), q = v.plekAchter(1.9), K = F2.jij(q.x, q.z, 0); K.u.er.value = 2.6; K.yaw = K.lijfYaw = K.doelYaw = hoekNaar(q, v.player.pos); yield v.praat('jij', 'Achter je.', V(q.x, 1.5, q.z));
    yield { tekst: 'Kijk om', hoe: hoe('kijk'), doel: V(q.x, 1.4, q.z), na: 5, klaar: () => v.ziet(K.pos.clone().setY(1.4), .8) };
    v.player.bevroren = true; yield .55; for (const [d, w] of [[1.25, .42], [.85, .26]]) { v.lamp('EET', 0); v.klank('knop', K.pos); yield .16; v.zetVoor(K, d); K.mond = w < .3 ? 1 : .4; v.lamp('EET', 1); yield w; }
    v.lamp('EET', 0); yield .22; v.schrik('jij'); yield .5; v.player.bevroren = false; yield* v.terug();
    v.zeg('Het oog past in jouw hoofd. Alsof het nooit van iemand anders was.', 5); yield 3.8; v.stappenBoven(); yield 3.2; } },

  { naam: 'Haar been', sfeer: NACHT, start: ['SAL', 3.6, 7.6, -1.6], *speel(v) {
    const P = v.plek('KIN', 2.4, 1.5), p = V(P.x, P.h, P.z); let pak = 0, t = 1; v.elk = dt => { if ((t -= dt) < 0) { t = 9; v.klank('speeldoos', p, .6); } };
    v.zetDing({ model: v.maak('voet'), p, kamer: 'KIN', ry: .6, r: .5, max: 2.6, tekst: 'Het been oprapen', druk: () => { pak = 1; } }); let eng = 0;
    yield { tekst: 'Boven speelt een muziekdoos', hoe: 'Zoek waar het vandaan komt', doel: p.clone().setY(P.h + .4), na: 14, elk: () => { if (!eng && v.kamer === 'OVL') { eng = 1; v.flikker(.8); v.straks(.5, () => v.schrik('noor', .16)); } }, klaar: () => v.kamer === 'KIN' };
    v.zeg('Een been, van de knie af. De schoen is nog netjes gestrikt.', 5); yield { tekst: 'Raap het op', hoe: SCH, doel: p.clone().setY(P.h + .3), na: 6, klaar: () => pak }; v.elk = null; yield .8;

    const S = v.plek('KIN', .75, 3.6); yield* v.toen({ nacht: 2, tijd: '03:12', k: 'KIN', x: S.x, z: S.z, yaw: -1.9, lampen: [], tint: [.72, .88, 1.16], licht: false }); v.lamp('OVL', 1);
    yield v.denk('Het loopt op de gang. Het ziet me niet. Het luistert.');
    yield { tekst: 'Maak je klein', hoe: hoe('hurk'), klaar: () => v.player.crouch > .6 }; yield* v.sluip(S);
    yield v.denk('Het is weg. De kelder. Daar is een raampje, beneden.'); v.redding = () => { v.mon.st = []; v.loper = v.mon.zet('luis', 'SLP', 3.6, 7.6); }; v.redding();
    v.elk = () => { const s = v.loper; if (s && !s.modus && !(s.pad && s.pi < s.pad.length)) { v.lt = !v.lt; v.mon.stuur(s, ...(v.lt ? ['OVL', 6, 8.6] : ['SLP', 3, 7])); } };
    yield { tekst: 'Sluip naar de kelder', hoe: MOBIEL ? 'Loop gehurkt: dan hoort het je niet' : 'Loop met C ingedrukt: dan hoort het je niet', doel: V(8.4, -1.6, 8.4), na: 10, klaar: () => v.kamer === 'K1' };
    v.mon.st = []; v.redding = v.elk = null; v.sluit('kel'); yield 1; yield v.denk('Geen raampje. Er is nooit een raampje geweest.'); yield .8;
    v.player.bevroren = true; v.klank('raakVlees', v.voeten()); v.schud(1); v.lamp('K1', 1); v.schrik('luis', .3); yield .5; const FK = v.podium('K1'), LK = FK.wezen('luis', v.player.pos.x, v.player.pos.z); v.grijpt(LK, 1.45, .95, 1.15); v.zeg('Iets heeft haar enkel vast.', 3); yield* v.trek('Trek je los', 2.6, 'kraak'); v.kijkNaar(null); v.flardWeg(); v.klank('scheur', v.voeten()); v.klank('breek', v.voeten()); v.schud(1.6); v.rood(1); yield .5; v.player.bevroren = false;
    yield* v.terug(); v.zeg('Je voelt het in je eigen been. Je hinkt.', 4); v.player.last = .82; yield 4; v.player.last = 1; v.zeg('Hoe wist het welke stem ze zou volgen?', 4); yield 3; } },

  { naam: 'Haar arm', sfeer: NACHT, start: ['OVL', 6, 2.4, 3.1], *speel(v) {
    const P = v.plek('K2', 10.6, 2.6, .35), p = V(P.x, P.h + .55, P.z); let pak = 0, t = .5; v.elk = dt => { if ((t -= dt) < 0) { t = 5.5; v.klank('klop', p); } };
    v.zetDing({ model: v.maak('arm'), p, kamer: 'K2', r: .5, max: 2.6, houd: 2, tekst: 'De arm lostrekken', bezig: (dt, k) => { if (R() < dt * 5) v.klank('kraak', p, .4, .1, 1.4); v.schud(.06 + k * .1); }, druk: () => { pak = 1; } });
    yield { tekst: 'Iemand klopt, onder de vloer', hoe: 'Ga naar beneden', doel: p, na: 14, klaar: () => v.kamer === 'K2' }; v.flikker(1); v.zeg('Een arm, hangend in draden. De vingers kloppen op de ketel.', 5);
    yield { tekst: 'Trek hem los', hoe: hoe('houd'), doel: p, na: 6, klaar: () => pak }; v.elk = null; v.klank('scheur', p); yield .7;

    yield* v.toen({ nacht: 3, tijd: '01:40', k: 'K1', x: 7.6, z: 8.6, yaw: -1.4, lampen: ['K1'], tint: [.95, 1, .84], licht: true, eenVoet: true });
    yield v.praat('jij', 'Noor… ik zit vast. Achter de ketel.', V(10.6, -1.4, 1.2)); yield v.denk('Volhouden! Ik kom!');
    yield { tekst: 'Ga naar de ketel', doel: V(P.x, P.h + 1, P.z), na: 7, klaar: () => v.kamer === 'K2' && v.player.pos.z < 4.8 };
    v.lampen([]); yield .6; const F = v.podium('K2'), spin = v.redSpin(F); v.klank('spinTik', V(P.x, .1, P.z)); yield v.denk('…Waar ben je?'); v.klank('druppel', v.achter(.5)); yield 1;
    yield v.praat('jij', 'Boven je.', V(v.player.pos.x, -.2, v.player.pos.z)); yield { tekst: 'Kijk omhoog', hoe: hoe('kijk'), klaar: () => v.player.pitch > .5 }; yield .25;
    v.klank('spinSis', v.player.pos); v.schud(.9); v.rood(.5); spin.val();
    yield { tekst: 'REN', hoe: hoe('ren'), doel: V(7.3, 1, 2.3), elk: dt => spin.jaag(dt), klaar: () => spin.vast || v.kamer === 'HAL' };
    v.player.bevroren = true; spin.grijp(); v.klank('spinSis', v.player.pos); v.schud(1.4); v.zeg('Het heeft haar arm.', 3); yield .4; yield* v.trek('Trek je los', 3.4, 'kettingen'); v.kijkNaar(null);
    v.klank('scheur', v.player.pos); v.klank('breek', v.player.pos); v.klank('krijsLang', v.player.pos); v.rood(1.4); v.schud(2); v.armAf(true); yield 1; v.zeg('Ze trok harder dan haar arm vastzat.', 4); yield 1.6; v.player.bevroren = false; yield* v.terug();
    v.zeg('De arm ligt in jouw hand. De vingers knijpen terug.', 5); yield 4;
    const W = v.plek('K1', 9.4, 8.2); v.net.stuur({ t: 'vh', leg: 0, p: [W.x, W.h + .05, W.z] }); v.klank('klap', V(W.x, W.h, W.z), .8, 'hout', 1); yield .6;
    yield { tekst: 'Er viel iets om, in de kelder', hoe: SCH, doel: V(W.x, W.h + .3, W.z), na: 5, klaar: () => v.wap.vrij.has(0) }; v.zeg('Het heeft je gehoord.', 3); v.klank('brul', V(7.3, 1, 5));
    v.redding = () => { v.mon.st = []; const s = v.mon.zet('luis', 'HAL', 6.3, 6); s.hp = 2; v.mon.stuur(s, 'K1', 8.4, 8.4); s.modus = 1; s.gehoord = v.mon.t; }; v.redding(); let n = 0, kom = 0, laag = 9, nu = null; // het blijft komen en geneest niet: anders zou je hier eeuwig staan wachten
    yield { tekst: 'Sla het neer', hoe: hoe('sla'), elk: dt => { n += dt; const s = v.mon.st[0]; if (!s) return; if (s !== nu) { nu = s; laag = s.hp; } laag = s.hp = Math.min(laag, s.hp); if ((kom -= dt) < 0 && s.modus < 2 && s.pos.distanceTo(v.player.pos) > 2.2) { kom = 1.6; s.modus = 1; s.gehoord = v.mon.t; v.mon.stuur(s, v.kamer === 'KT' ? 'K1' : v.kamer, v.player.pos.x, v.player.pos.z); } }, klaar: () => n > 2 && v.mon.st.every(s => s.modus === 4 || s.modus === 6 || s.lig > 0) };
    v.redding = null; yield 1.6; v.mon.st = []; v.flikker(1); v.zeg('Het blijft nooit lang liggen.', 4); yield 3; } },

  { naam: 'Haar stem', sfeer: NACHT, start: ['K1', 8.6, 8.4, 1.6], *speel(v) {
    const P = v.plek('BAD', 10.4, 1.9), p = V(P.x, P.h, P.z); let pak = 0, t = 1; v.elk = dt => { if ((t -= dt) < 0) { t = 7; v.klank('huil', p); } };
    v.zetDing({ model: v.maak('stem'), p, kamer: 'BAD', ry: .4, r: .5, max: 2.6, tekst: 'Het stemkastje oprapen', druk: () => { pak = 1; } });
    yield { tekst: 'Er huilt iemand', hoe: 'Boven, achter een deur', doel: p.clone().setY(P.h + .4), na: 14, elk: () => { if (!v.h1 && v.kamer === 'HAL') { v.h1 = 1; const F = v.podium('HAL'), N = F.noor(6.3, .9, 180); N.armWeg(); N.u.er.value = 2.6; v.klank('noot', N.pos, 4); v.straks(1.5, () => { v.flikker(.7); }); v.straks(2, () => v.flardWeg()); } }, klaar: () => v.kamer === 'BAD' }; v.h1 = 0;
    v.zeg('Er is niemand. Het gehuil komt uit een kastje, zo groot als je hand.', 5); yield { tekst: 'Raap het op', hoe: SCH, doel: p.clone().setY(P.h + .2), na: 6, klaar: () => pak }; v.elk = null; yield .8;

    yield* v.toen({ nacht: 5, tijd: '04:00', k: 'HAL', x: 6.4, z: 6.6, yaw: 0, lampen: ['EET'], tint: [1.06, .92, .74], licht: true, eenArm: true, eenVoet: true });
    const F = v.podium('EET'), ST = [[1.85, 1.28, 180], [2.95, 1.24, 180], [2, 3.02, 0], [3.3, 3.25, 0]], G = ST.map(([x, z, a], i) => { const r = F.bij(new RobotVroeger(F, x, z, 0, a, [2, 4, 6, 7][i], [i, 0, 0])); r.zit = .46; r.kijkP = -.75; r.u.er.value = 2.6; if (i % 2) r.armWeg(); return r; }); let praat = true, bt = 0;
    v.elk = dt => { if (praat && (bt -= dt) < 0) { bt = .8 + R() * .7; const r = G[R() * 4 | 0]; spreek(v.player.audio, r.pos.clone().setY(1.2).toArray(), ['ooa aoe', 'ie a oe', 'aa oo ie', 'oe oe'][R() * 4 | 0], { hoog: .6 + R() * .5, sterk: .3 }); } };
    yield v.denk('Stemmen. Er zijn mensen. Eindelijk.');
    yield { tekst: 'Ga naar de stemmen', doel: V(3.9, 1.1, 2.05), na: 6, klaar: () => v.kamer === 'EET' }; praat = false; v.kijkNaar(V(2.5, 1.05, 2.1), 2.5); yield 1.1; yield v.denk('Goedenavond?'); yield 1;
    for (let i = 0; i < 4; i++) { v.lamp('EET', 0); v.klank('knop', G[i].pos); yield .14; G[i].kijkP = 0; G[i].volg = true; G[i].kopYaw = G[i].omkijk = v.kopNaar(G[i]); v.lamp('EET', 1); yield i < 2 ? .9 : .5; }
    v.elk = () => { for (const r of G) if (r.volg) r.omkijk = v.kopNaar(r); }; yield v.praat('jij', 'Kom zitten, Noor. Er is nog één stoel.', V(.8, 1.2, 2.15)); v.kijkNaar(null); v.sluit('eet');
    yield { tekst: 'Loop naar de lege stoel', doel: V(.95, .9, 2.15), na: 5, klaar: () => v.player.pos.x < 1.75 || v.taak.t > 45 }; v.player.bevroren = true; v.kijkNaar(V(2.7, 1.1, 2.15), 4); for (const r of G) r.mond = 1;
    for (const [i, r] of G.entries()) v.straks(i * .35, () => spreek(v.player.audio, r.pos.clone().setY(1.2).toArray(), 'Kom me halen.', { hoog: 1.02 - i * .07, sterk: .9 })); v.zeg('‘Kom me halen.’', 4, 'Noor'); yield 3; v.denk('Dat is… mijn stem.'); yield 1.8;
    v.lampen([]); v.spel.zaklamp(false); v.klank('stroomUit', null); yield .5; for (const r of G) { r.weg_ = true; r.root.visible = false; } for (const r of G) v.klank('kraak', r.pos, .5, .12, .8); yield 1.6; v.klank('fluister', v.achter(.4)); yield 1.8; v.spel.zaklamp(true); v.klank('knop', v.player.pos); v.player.bevroren = false; yield .6; v.zeg('De stoelen zijn leeg.', 3);
    const F2 = v.podium('HAL'), rij = [[5.65, 1.3], [5.65, 3.6], [5.65, 5.3], [5.65, 7]].map(([x, z], i) => { const q = v.plek('HAL', x, z, .3), r = F2.bij(new RobotVroeger(F2, q.x, q.z, 0, -90, [2, 4, 6, 7][i], [i, 0, 0])); r.u.er.value = 2.6; r.mond = 1; if (i % 2) r.armWeg(); return r; }); v.doe('eet', 1);
    v.elk = () => { for (const r of rij) { r.omkijk = v.kopNaar(r); if (!r.zei && r.pos.distanceTo(v.player.pos) < 1.6) { r.zei = 1; spreek(v.player.audio, r.pos.clone().setY(1.5).toArray(), 'Noor.', { hoog: 1, sterk: .7 }); v.klank('fluister', r.pos); } } };
    yield { tekst: 'Verstop je in de badkamer', hoe: 'Ze doen niets. Ze kijken alleen', doel: V(8.7, 4.3, 1.7), na: 4, klaar: () => v.kamer === 'BAD' }; v.elk = null; v.flardWeg(); v.sluit('bad'); yield .7; for (let i = 0; i < 3; i++) v.straks(.5 + i * .9, () => { v.klank('klop', V(7.9, 4.4, 1.6), 3); v.schud(.15); });
    yield 2.6; yield v.denk('Het praat met de stem van iedereen die hier ooit riep.'); yield v.denk('Elk woord dat ik zeg, kan het gebruiken.'); yield v.denk('Dan zeg ik niets meer.');
    v.player.bevroren = true; yield* v.trek('Haal je stem eruit', 4.2, 'knetter'); v.klank('scheur', v.player.pos); v.klank('zap', v.player.pos); v.rood(1.2); v.schud(1.3); spreek(v.player.audio, v.player.pos.toArray(), 'aaaaaa', { hoog: .7, sterk: 1 }); yield 1.4; v.player.bevroren = false; yield* v.terug();
    v.zeg('Ze heeft het zelf gedaan. En het was te laat.', 5); yield 4.4; v.praat('Noor', 'Kom me halen.', V(6.4, 6.6, 3)); yield 3; } },

  { naam: 'Haar hart', sfeer: { ...NACHT, mist: .13, onrust: .8 }, start: ['BAD', 9, 1.9, 1.6], *speel(v) {
    const P = v.plek('ZOL', 4.2, 4.4), p = V(P.x, P.h, P.z); let pak = 0, t = .5, e = 0; const m = v.maak('hart'); v.elk = dt => { if ((t -= dt) < 0) { t = Math.max(.75, Math.min(1.5, .55 + v.player.pos.distanceTo(p) * .09)); v.klank('hartslag', null, .9); m.gloed(1.6); v.straks(.28, () => m.gloed(.3)); } };
    v.zetDing({ model: m, p, kamer: 'ZOL', ry: .3, r: .5, max: 2.6, tekst: 'Het hart oprapen', druk: () => { pak = 1; } });
    yield { tekst: 'Er klopt iets op zolder', hoe: 'Hoe dichterbij, hoe sneller', doel: p.clone().setY(P.h + .4), na: 14, elk: () => { if (e === 0 && v.kamer === 'OVL' && v.taak.t > 4) { e = 1; v.lamp('OVL', 0); v.straks(1.2, () => v.schrik('noor', .2)); } }, klaar: () => v.kamer === 'ZOL' && v.bij(P, 3) };
    yield { tekst: 'Raap het op', hoe: SCH, doel: p.clone().setY(P.h + .2), na: 6, klaar: () => pak }; v.zeg('Het is nog warm.', 3); yield 1.4;

    yield* v.toen({ nacht: 9, tijd: '02:24', k: 'OVL', x: 6, z: 8.6, yaw: 0, lampen: ['ZOL'], tint: [.8, .86, 1.08], licht: true, eenArm: true, eenVoet: true, last: .72 }); let h = 0; v.elk = dt => { if ((h -= dt) < 0) { h = 1.25; v.klank('hartslag', null, .55); } };
    v.zeg('Ze heeft geen stem meer. Ze heeft al vier nachten niets gezegd.', 5); yield 4; yield v.praat('jij', 'Noor? Ik ben het echt. Ik ben je komen halen.', V(6.5, 7.6, 3)); yield 1;
    v.zeg('Ze weet dat het liegt. Ze gaat toch.', 4); const F = v.podium('ZOL'), q = v.plek('ZOL', 2.3, 5.6, .35), J = F.jij(q.x, q.z, 90); J.u.er.value = 2.6; let raak = 0;
    yield { tekst: 'Ga naar boven', doel: V(q.x, q.h + 1.1, q.z), na: 5, klaar: () => v.kamer === 'ZOL' && v.bij(q, 3.4) }; v.elk = null; yield .8; v.zeg('Hij staat met zijn gezicht naar de muur.', 4);
    v.zetDing({ p: V(q.x, q.h + 1.15, q.z), r: .55, max: 1.9, tekst: 'Zijn schouder aanraken', druk: () => { raak = 1; } }); yield { tekst: 'Raak hem aan', hoe: SCH, doel: V(q.x, q.h + 1.25, q.z), na: 4, klaar: () => raak };
    v.player.bevroren = true; v.kijkNaar(V(q.x, q.h + 1.45, q.z), 3); yield .8; yield v.praat('jij', 'Daar ben je.', V(q.x, q.h + 1.5, q.z)); J.draai(v.player.pos.x, v.player.pos.z); yield .7; J.mond = .5; yield 1.1; v.lamp('ZOL', 0); F.groei = J; v.klank('kraak', J.pos, 1.6, .25, .5); v.kijkNaar(() => V(q.x, q.h + 1.45 * (F.gr || 1), q.z), 9); yield 1.5; J.mond = 1; yield v.praat('jij', 'Ik heb je stem al. Nu de rest nog.', V(q.x, q.h + 2, q.z), { hoog: .55 });
    v.klank('gegrepen', J.pos); v.zetVoor(J, .75); let up = 0; v.elk = dt => { up = Math.min(.75, up + dt * 1.3); v.camera.position.y += up; v.camera.rotation.z += Math.sin(v.st * 23) * .035; }; v.rood(3); v.schud(1.2); yield 2.1; v.klank('breek', v.player.pos); v.klank('scheur', v.player.pos); v.schud(2); v.zwartFlits(.5); v.zetVoor(J, 1.7); J.hurkt = 1; J.mond = null;
    v.kijkNaar(null); v.elk = () => { const c = v.camera; c.position.y = q.h + .17; c.rotation.set(.12, v.player.yaw, 1.25, 'YXZ'); }; v.player.last = 1; yield 1.6; v.zeg('Ze ligt op de grond. Ze ziet nog.', 4); yield 2.6; const tel = v.maak('telefoon'), hand = () => J.voren(.2, 1.34, .16); J.reik(hand); v.zetDing({ model: tel, p: hand(), kamer: 'ZOL', beeld: () => { const h = hand(); tel.mesh.position.copy(h); tel.mesh.rotation.set(1.3, J.lijfYaw, 0); } }); v.klank('tril', J.pos); yield 1.6;
    for (const s of ['Ik ben in dat oude huis aan de bosrand.', 'De deur is dichtgevallen.', 'Kom me halen.']) { yield v.praat('Noor', s, J.pos.clone().setY(q.h + 1.3), { wie: J }); yield .5; }
    v.zeg('Met haar stem. Naar jou.', 4); yield 2.6; v.zwartFlits(1); v.elk = null; yield* v.terug(); yield 1; v.zeg('Het hart klopt verder. Nu in jou.', 5); yield 4; } },

  { naam: 'Kom me halen', sfeer: { ...NACHT, mist: .12, onrust: 1 }, start: ['ZOL', 5, 4.4, -1.6], *speel(v) {
    v.lampen([]); yield v.praat('Noor', 'Je hebt me.', null, { hoog: 1, sterk: .5 }); yield .6; yield v.praat('Noor', 'Niet praten. Het staat onder ons.', null, { sterk: .5 }); yield .6;
    const P = v.plek('HAL', 6.3, 7.4), p = V(P.x, P.h, P.z); let op = 0, t = 0, e = 0; v.elk = dt => { if (!op && (t -= dt) < 0) { t = 3; v.klank('bel', p); } }; const tel = v.zetDing({ model: v.maak('telefoon'), p, kamer: 'HAL', ry: .4, r: .5, max: 2.6, tekst: 'Opnemen', druk: () => { op = 1; } });
    yield { tekst: 'Beneden gaat een telefoon', hoe: 'Het is de jouwe', doel: p.clone().setY(P.h + .3), na: 10, elk: () => { if (!e && v.kamer === 'OVL') { e = 1; for (const [i, d] of ['slp', 'kin', 'bad'].entries()) v.straks(.6 + i * .45, () => v.doe(d, 1)); v.straks(2.1, () => v.schrik('jij', .2)); } if (e === 1 && v.kamer === 'HAL') { e = 2; v.lamp('EET', 1); v.doe('eet', 1); v.zeg('In de eetkamer staan nu zes stoelen.', 4); } }, klaar: () => op };
    v.klank('knop', p); yield 1; yield v.praat('jij', 'Ik ben in dat oude huis aan de bosrand. De deur is dichtgevallen.', p); yield v.praat('jij', 'Kom me halen.', p); yield .7; v.zeg('Het is jouw stem. Iemand zegt: ik kom eraan.', 5); yield 3.6;
    for (let i = 0; i < 5; i++) { v.klank(['kettingen', 'slot', 'klap', 'zap', 'slot'][i], VOORDEUR, 1); v.schud(.35 + i * .1); yield .55; } v.zeg('Vijf sloten vallen op de voordeur.', 4); yield 1.6;
    const zet = () => { v.flardWeg(); const F = v.podium('HAL'), q = v.plek('HAL', 6.2, 1), J = v.J = F.jij(q.x, q.z, 180); J.u.er.value = 2.6; J.mond = 1; F.groei = J; F.gr = 1.4; v.jt = 0; return J; }; zet(); v.lamp('HAL', 1); v.klank('brul', v.J.pos); v.kijkNaar(V(v.J.pos.x, 1.9, v.J.pos.z), 5); v.player.bevroren = true; yield 1.5; v.player.bevroren = false; v.kijkNaar(null); v.praat('Noor', 'Ren! De kelder!', null, { sterk: .8 }); v.redding = () => { zet(); }; v.doe('kel', 1);
    let ga = 0; yield { tekst: 'REN. Naar de kelder', hoe: hoe('ren'), doel: V(7.3, .9, 2.6), elk: dt => { ga += dt; v.volg(v.J, dt, ga < 1.4 ? .5 : 2.15); if (v.J.pos.distanceTo(v.player.pos) < .85) { v.schrik('jij', .35); v.rood(1); v.player.zet(P.x, P.z + 1, 0, 0); ga = 0; zet(); v.zeg('Nee. Nog een keer. Sneller.', 3, 'Noor'); } }, klaar: () => v.kamer === 'KT' || v.kamer === 'K1' }; v.redding = null; v.flardWeg(); v.sluit('kel'); v.lampen([]); for (let i = 0; i < 4; i++) v.straks(.6 + i * .7, () => { v.klank('bons', V(7.3, 1, 2.9)); v.schud(.4 - i * .07); });
    yield { tekst: 'Verder naar beneden', doel: V(8.6, -1.6, 8.4), na: 3, klaar: () => v.kamer === 'K1' }; yield 2.4; yield v.praat('Noor', 'Er is een uitgang. Ik heb hem gezien.', null, { sterk: .5 }); yield v.praat('Noor', 'Ik weet alleen niet meer hoe hij opengaat.', null, { sterk: .5 }); yield 1.2; } },
];
export const AANTAL = HOOFDSTUKKEN.length;

export class Verhaal extends Regie {
  static stand() { const s = opslag.lees(); return s && Number.isInteger(s.h) ? { h: Math.max(0, Math.min(AANTAL - 1, s.h)), klaar: !!s.klaar, naam: HOOFDSTUKKEN[Math.max(0, Math.min(AANTAL - 1, s.h))].naam } : null; }
  static hoofdstukken = HOOFDSTUKKEN.map(h => h.naam);
  get H() { return HOOFDSTUKKEN[this.h]; } get sfeer() { return this.H.sfeer; }
  start(h = 0) { this.h = h; this.klaarV = false; this.inToen = null; this.aanzetten(h > 2 ? [0] : []); if (h === 0) { this.donker(INTRO); setTimeout(() => this.player.audio?.tril?.(null), 700); } }
  stop() { if (this.aan) this.weerIk(); super.stop(); $('rood').classList.remove('aan'); this.redding = null; }
  ronde() { const [k, x, z, yaw] = this.H.start, P = this.plek(k, x, z); this.player.zet(P.x, P.z, ROOMS[k].y, yaw); if (this.h > 0 && !this.spel.zak) this.spel.zaklamp(true); this.voorproef(); this.hoofdstuk(); }
  hoofdstuk() { const oud = opslag.lees(); opslag.zet({ h: this.h, klaar: !!oud?.klaar }); const L = this.L; this.ruim(); this.L = L; this.redding = null; this.kaart(); this.toon(); if (this.h) this.sluitAlles(); this.speel(this.H.speel(this)); }
  afgelopen() { if (this.h + 1 < AANTAL) { this.h++; return this.hoofdstuk(); } if (this.klaarV) return; this.klaarV = true; opslag.zet({ h: AANTAL - 1, klaar: true }); this.ruim(); this.donker(SLOT, () => this.uitgespeeld?.()); }
  // de eerste keer een lijf tekenen kost tijd: doe dat achter het zwarte beeld, niet midden in een schrik
  voorproef() { if (this.geproefd || !this.player.audio && !this.zwart) return; this.geproefd = true; const p = this.player.pos, y = this.player.yaw, F = this.proef = new Flard(this, { echt: 1, start: ['HAL', 0, 0] }); for (const f of [() => F.jij(p.x - Math.sin(y) * 2, p.z - Math.cos(y) * 2, 0, p.y), () => F.noor(p.x - Math.sin(y) * 2.4, p.z - Math.cos(y) * 2.4, 0, p.y), () => F.wezen('luis', p.x - Math.sin(y) * 3, p.z - Math.cos(y) * 3, 0, p.y), () => F.wezen('spin', p.x - Math.sin(y) * 2.6, p.z - Math.cos(y) * 2.6, 0, p.y)]) f().u.er.value = 2.6; this.proefT = this.zwart ? 4 : .05; }
  update(dt) { if (this.proef && !this.pauze) { this.proef.update(dt); if ((this.proefT -= dt) < 0) { this.proef.weg(); this.proef = null; } } if (this.aan && !this.pauze) { if (this.vis) { this.vis.F.update(dt); if ((this.vis.t -= dt) < 0) { this.vis.F.weg(); this.vis = null; document.body.classList.remove('dichtbij'); } } if (this.blik) this.richt(dt); } super.update(dt); }
  kaart() { const e = $('level'); e.replaceChildren(...[['small', `Hoofdstuk ${this.h + 1} van ${AANTAL}`], ['b', this.H.naam]].map(([t, s]) => { const x = document.createElement(t); x.textContent = s; return x; })); e.classList.add('aan'); clearTimeout(this.opd.lkT); this.opd.lkT = setTimeout(() => e.classList.remove('aan'), 4500); }
  toon() { super.toon(); this.opd.el.textContent = this.inToen ? '' : `Hoofdstuk ${this.h + 1} van ${AANTAL}: ${this.H.naam}`; this.opd.el.classList.remove('klaar'); }
  // neergegaan: in haar herinnering spoelt het terug, in het nu kom je bij
  weerBij() { if (!this.aan || !this.veilig) return; this.player.zet(this.veilig.x, this.veilig.z, this.veilig.y, this.veiligY); this.mon.st = []; this.redding?.(); if (this.inToen) { this.net.melding('', 0); this.zeg('Nee. Zo ging het niet.', 4, 'Noor'); this.pasAan(this.inToen); } }

  // ---- in haar herinnering, en terug ----
  *toen(o) {
    this.bewaar = { p: this.player.pos.clone(), yaw: this.player.yaw, zak: this.spel.zak }; this.player.bevroren = true; this.klank('noot', null, 5); this.klank('scheur', null); $('wit').classList.add('aan'); yield .55; this.inToen = o; const P = this.plek(o.k, o.x, o.z); this.player.zet(P.x, P.z, ROOMS[o.k].y, o.yaw); this.player.pitch = 0; this.sluitAlles();
    this.lampen(o.lampen === 'alle' ? Object.keys(this.world.lampen) : o.lampen); this.kleur = o.tint; if (this.spel.zak !== !!o.licht) this.spel.zaklamp(!!o.licht); this.pasAan(o); document.body.classList.add('toen'); $('flardtijd').textContent = `Nacht ${o.nacht}  ·  ${o.tijd}`; this.toon(); yield .7; $('wit').classList.remove('aan'); this.klank('klok', null); this.player.bevroren = false; yield 1;
  }
  pasAan(o) { const B = this.net.body, ik = this.net.kleur; B.kleur(ik === 1 ? 5 : 1); B.kleed([3, 0, 0]); this.player.last = o.last || (o.eenVoet ? .9 : 1); if (o.eenArm) this.armAf(); }
  armAf(vers) { const s = this.net.body.stukLos?.('armL', vers ? V(1.4, 1.6, .5) : V()); if (s && !vers) s.pin = q => q.p.set(0, -60, 0); this.armKwijt = true; }
  weerIk() { const B = this.net.body; if (this.armKwijt) { B.stukVast?.('armL'); this.armKwijt = false; } B.kleur(this.net.kleur); B.kleed(this.net.kl || [0, 0, 0]); this.inToen = null; this.kleur = null; this.blik = null; this.player.last = 1; document.body.classList.remove('toen', 'dichtbij'); $('wit').classList.remove('aan'); if (this.vis) { this.vis.F.weg(); this.vis = null; } if (this.proef) { this.proef.weg(); this.proef = null; } }
  *terug() { this.player.bevroren = true; this.klank('noot', null, 5); $('wit').classList.add('aan'); yield .6; this.flardWeg(); this.elk = this.redding = null; this.mon.st = []; for (const d of [...this.dingen]) this.dingWeg(d); this.weerIk(); const b = this.bewaar; this.player.zet(b.p.x, b.p.z, b.p.y, b.yaw); this.lampen([]); this.sluitAlles(); if (!this.spel.zak) this.spel.zaklamp(true); this.toon(); this.klank('hartslag', null, 1); yield .6; this.player.bevroren = false; yield 1.2; }

  // ---- hulpjes ----
  maak(n, o) { return maakDing(this.world, n, o); }
  lamp(r, n) { this.spel.zetLamp(r, n, true, true); } lampen(L) { for (const r of Object.keys(this.world.lampen)) this.lamp(r, L.includes(r) ? 1 : 0); }
  doe(id, n) { const D = this.spel.deuren[id]; if (D?.[0] && (D[0].doel ? 1 : 0) !== n) this.spel.schakel(D[0], n); } sluitAlles() { for (const id of DEUREN) if (this.spel.deuren[id]) this.spel.zetDeur(id, 0); }
  flikker(s) { this.spel.flikker = Math.max(this.spel.flikker || 0, this.spel.t + s); }
  podium(k) { return this.zetFlard({ echt: 1, start: [k, 0, 0] }); }
  voeten() { return this.player.pos.clone().add(V(0, .1, 0)); }
  // een vrije plek achter je, waar geen muur of deur tussen zit
  plekAchter(d, draai = 0) { const p = this.player.pos, y = this.player.yaw + draai, o = V(p.x, p.y + 1.4, p.z); for (const a of [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, 3]) for (const e of [d, d * .8, d * .62]) { const x = p.x + Math.sin(y + a) * e, z = p.z + Math.cos(y + a) * e, h = this.mis.vrij(x, z, p.y, .22); if (h !== null && !this.spel.muur(o, V(x, p.y + 1.4, z), e + .25)) return { x, z, h }; } return { x: p.x + Math.sin(y) * .7, z: p.z + Math.cos(y) * .7, h: p.y }; }
  // wie je vastgrijpt staat altijd aan een kant waar plaats is, en je kijkt ernaar. Met diep komt het uit de vloer
  grijpt(w, d, diep, hoog) { const q = this.plekAchter(d, Math.PI), p = this.player.pos; w.pos.set(q.x, p.y - diep, q.z); w.oud = w.pos.clone(); w.yaw = w.lijfYaw = w.doelYaw = w.voor < 0 ? hoekNaar(q, p) : hoekNaar(p, q); w.modus = 2; w.u.er.value = 2.6; this.kijkNaar(() => w.pos.clone().add(V(0, hoog, 0)), 7); }
  zetVoor(w, d) { const p = this.player.pos, y = this.player.yaw; w.pos.set(p.x - Math.sin(y) * d, p.y, p.z - Math.cos(y) * d); w.oud = w.pos.clone(); w.yaw = w.lijfYaw = w.doelYaw = w.voor < 0 ? y + Math.PI : y; }
  kopNaar(r) { const p = this.player.pos, a = Math.atan2(-(p.x - r.pos.x), -(p.z - r.pos.z)) - r.lijfYaw; return Math.max(-1.45, Math.min(1.45, Math.atan2(Math.sin(a), Math.cos(a)))); }
  denk(t) { this.zeg(t, 1.6 + t.length * .055, 'Noor'); return 1.1 + t.length * .05; }
  praat(wie, t, p, o = {}) { const jij = wie === 'jij', s = spreek(this.player.audio, p ? p.toArray() : null, t, { hoog: jij ? .8 : 1, ver: p ? .4 : 0, ...o }), d = Math.max(s.duur, .9 + t.length * .05) + .4; if (o.wie) { o.wie.praat_ = s; o.wie.praatT = 0; } this.zeg(`‘${t}’`, d + .4, jij ? ($('naam').value.trim() || 'Jij') : wie); return d; }
  rood(s = 1) { const e = $('rood'); e.classList.add('aan'); clearTimeout(this.roodT); this.roodT = setTimeout(() => e.classList.remove('aan'), s * 1000); }
  zwartFlits(s) { const e = $('dicht'); e.classList.add('aan'); clearTimeout(this.dichtT); this.dichtT = setTimeout(() => e.classList.remove('aan'), s * 1000); }
  // de camera langzaam naar iets toe draaien, alsof je niet anders kunt
  kijkNaar(p, k = 5) { this.blik = p ? { p, k } : null; }
  richt(dt) { const b = this.blik, q = typeof b.p === 'function' ? b.p() : b.p, c = this.camera.position, P = this.player, y = Math.atan2(-(q.x - c.x), -(q.z - c.z)), n = Math.atan2(q.y - c.y, Math.hypot(q.x - c.x, q.z - c.z)), a = 1 - Math.exp(-dt * b.k); P.yaw += Math.atan2(Math.sin(y - P.yaw), Math.cos(y - P.yaw)) * a; P.pitch += (Math.max(-1.2, Math.min(1.2, n)) - P.pitch) * a; }
  // een gezicht vlak voor je ogen, een oogwenk lang
  schrik(wie, t = .28) { if (this.vis) return; const F = new Flard(this, { echt: 1, start: ['HAL', 0, 0] }), y = this.player.pos.y, w = wie === 'noor' ? F.noor(0, 0, 0, y) : wie === 'jij' ? F.jij(0, 0, 0, y) : F.wezen(wie, 0, 0, 0, y); this.zetVoor(w, wie === 'luis' ? .8 : .56); w.u.er.value = 2.6; w.mond = 1; if (wie === 'noor') w.armWeg(); if (wie === 'luis') w.modus = 2; w.kijkP = .08; this.vis = { F, t }; document.body.classList.add('dichtbij'); this.klank('krijsLang', w.pos); this.klank('schrik', null); this.schud(1.1); }
  // E ingedrukt houden tot het losschiet
  *trek(tekst, s, geluid) { let k = 0, g = 0; yield { tekst, hoe: () => (MOBIEL ? 'Houd de E-knop ingedrukt  ' : 'Houd E ingedrukt  ') + Math.round(Math.min(1, k / s) * 100) + ' %', elk: dt => { const e = this.player.keys.has('KeyE'); k = Math.max(0, k + (e ? dt : -dt * .6)); if (e) { this.schud(.12 + k / s * .3); if ((g -= dt) < 0) { g = .55; this.klank(geluid, this.voeten(), .3, .1, 1.2); } } this.les(); }, klaar: () => k >= s }; }
  // de blinde komt binnen, buigt zich over je heen en gaat weer. Beweeg je, dan begint het opnieuw
  *sluip(S) {
    for (; ;) {
      const F = this.podium('KIN'), m = F.wezen('luis', 6.2, 2.05, -90); let fout = 0, t = 0; const p = this.player.pos, L = dt => { const d = m.pos.distanceTo(p), v = Math.hypot(this.player.vel.x, this.player.vel.z); if (d < 4.2 && (v > .25 || this.player.crouch < .5)) { if ((t += dt) > .35) fout = 1; } else t = Math.max(0, t - dt); if (Math.random() < dt * .4) this.klank('grom', m.pos); };
      const doe = w => { const f = typeof w === 'function' ? w : dt => (w -= dt) <= 0; return dt => { L(dt); return fout || f(dt); }; }, dx = 5.3 - S.x, dz = 2.05 - S.z, l = Math.hypot(dx, dz), N = [S.x + dx / l * .95, S.z + dz / l * .95]; this.zetTaakTekst('Beweeg niet', 'Blijf gehurkt en laat alles los');
      yield 1; this.doe('kin', 1); for (const w of [1.3, m.loop(3.6, 2.1, { snel: .8 }), 1.1, () => (m.luister = { y: .4, p: 0 }, true), 1.2, m.loop(N[0], N[1], { snel: .55 }), () => (m.draai(S.x, S.z), true), 1, () => { m.modus = 1; m.luister = { y: 0, p: .5 }; this.klank('grom', m.pos); return true; }, 2.6, () => { this.klank('fluister', m.pos); return true; }, 2.2, () => (m.modus = 0, m.luister = null, true), m.loop(4.6, 2.05, { snel: 1 }), m.loop(6.3, 2.4, { snel: 1.1 })]) { yield doe(w); if (fout) break; }
      if (!fout) { this.sluit('kin'); this.flardWeg(); this.les(); return; } m.modus = 2; this.klank('brul', m.pos); m.draai(p.x, p.z); yield m.loop(p.x, p.z, { snel: 5, recht: true }); this.flardWeg(); this.schrik('luis', .4); this.rood(.8); yield .5; this.zwartFlits(1.2); this.sluitAlles(); this.player.zet(S.x, S.z, ROOMS.KIN.y, -1.9); yield 1.3; this.zeg('Nee. Zo ging het niet.', 4, 'Noor'); yield { tekst: 'Maak je klein', hoe: hoe('hurk'), klaar: () => this.player.crouch > .6 };
    }
  }
  zetTaakTekst(a, b) { $('les').classList.remove('af'); $('lestekst').textContent = a; $('leshoe').textContent = b; $('les').classList.add('aan'); }
  // iemand uit een herinnering die achter je aan komt, langs deuren en trappen
  volg(w, dt, snel) { if ((this.jt = (this.jt || 0) - dt) < 0 || !w.pad) { this.jt = .35; const p = this.player.pos; w.pad = w.loop(p.x, p.z, { y: p.y, snel }); } w.pad(dt); if ((w.st = (w.st || 0) - dt) < 0) { w.st = .42; this.klank('monsterStap', w.pos, 2); } }
  redSpin(F) { const v = this, p = v.player.pos, m = F.wezen('spin', p.x, p.z); m.zweef = 2; m.root.visible = false; m.u.er.value = 2.6; const o = { m, vast: false, val() { m.pos.set(p.x - .1, p.y, p.z - 1.1); m.oud = m.pos.clone(); m.zweef = 1.6; m.modus = 2; let k = 0; F.extra = dt => { k += dt; m.root.visible = true; m.zweef = Math.max(0, 1.6 - k * 4); }; }, jaag(dt) { o.t = (o.t || 0) + dt; if (o.t < 1.1) return; v.volg(m, dt, o.t < 6 ? 2.1 : 2.9); if (m.pos.distanceTo(p) < .75 && o.t > 1.6) o.vast = true; if (Math.random() < dt * 3) v.klank('spinTik', m.pos); }, grijp() { v.grijpt(m, 1.05, 0, .4); } }; return o; }
}

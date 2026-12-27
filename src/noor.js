// Wat er met Noor gebeurde, in acht flarden. Ze is de robot die hier negen nachten vóór jou naar binnen ging.
// start = [kamer, x, z, kijkrichting in graden] (0 = noorden, 180 = naar de voordeur). speel = het draaiboek, zie flard.js.
import * as THREE from 'three';
import { Lijf as Geest } from './geest.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DEUR = V(6.1, 1.2, 9.85), KOU = [.55, .75, 1.2];
const inHand = (N, d = .36, h = .84) => () => N.voren(d, h);

export const FLARDEN = {
  // 1. Ze komt binnen, net als jij daarnet
  aankomst: { tijd: 'Negen nachten geleden, 02:47', start: ['HAL', 6, 3.6, 180], *speel(F, N) {
    yield .8; yield N.zeg('Hallo? Ik ben Noor. U had gebeld.'); N.omkijk = .8; yield .7; N.omkijk = -.7; yield .8; N.omkijk = 0;
    F.klank('klap', DEUR, 1, 'hout', 30); F.klank('slot', DEUR); F.v.schud(.3); N.draai(6.1, 9.8); yield .5; N.zeg('Nee. Nee, nee!'); yield N.loop(6.1, 9.1, { snel: 3 });
    N.reik(V(6.1, 1.1, 9.8)); for (let i = 0; i < 3; i++) { F.klank('klop', DEUR, 2); F.v.schud(.12); yield .75; } yield N.zeg('Doe open! Er zit iemand binnen!'); N.reik(null);
    for (let i = 0; i < 6; i++) { F.klank('monsterStap', V(6.4, 3.3, 7 - i * .9), 1); if (i === 1) { N.draai(6.2, 4); N.kijkP = .7; } yield .5; }
    N.hurkt = .5; yield N.zeg('Er loopt iemand boven.', { sterk: .5 }); yield N.zeg('Ik zoek een andere uitgang. Langs de salon.', { sterk: .5 }); N.kijkP = 0; N.hurkt = .3; yield N.loop(5.75, 7.75, { snel: 1.4 }); N.loop_ = 1; N.verdwijn(); yield N.loop(4.4, 7.75, { snel: 1.4, recht: true });
  } },
  // 2. Hoe je langs hem komt: je ziet het haar doen
  blind: { tijd: 'Negen nachten geleden, 03:05', start: ['SAL', 3.3, 6.4, -90], houding(N) { N.hurkt = N.hurk = 1; }, *speel(F, N) {
    const L = F.wezen('luis', 6, 7.75, -90); L.er = 0; N.hurkt = 1; N.draai(5.1, 7.75); F.klank('mKlik', L.pos, 12, .5); yield .5; L.er = 1; N.breed = .05; N.reik(() => N.voren(.2, 1.12)); // handen voor haar mond
    N.zeg('Stil. Niet bewegen.', { sterk: .3 }); yield L.loop(3.9, 7.9, { snel: 1.05, recht: true }); F.klank('mKlik', L.pos, 14, .5, .04); L.draai(N.pos.x, N.pos.z); L.luister = { y: 0, p: 0 }; yield 2.4; F.klank('mKlik', L.pos, 6, .5, .08); yield 1.4; L.luister = null;
    yield L.loop(1.4, 7.8, { snel: .9 }); L.draai(0, 7.8); yield .8; yield N.zeg('Hij ziet mij niet. Hij luistert.', { sterk: .3 });
    const b = F.ding('beker', inHand(N, .3, .95)); b.er = 1; N.reik(() => N.voren(.3, 1)); yield 1; N.draai(.9, 9.3); yield .4; F.klank('zwaai', N.pos); N.reik(null); yield F.boog(b, V(.8, .05, 9.4), .75, .9); b.er = 0; F.klank('breek', V(.8, .1, 9.4)); F.v.fx?.splinters?.(V(.8, .15, 9.4), null, 'metaal');
    L.modus = 2; F.klank('mStem', 'luis', V(1.2, 1.8, 8.6).toArray(), 1); yield [L.loop(1, 9, { snel: 3 }), .5]; yield N.zeg('Hij gaat naar het geluid. Nu.', { sterk: .3 }); yield N.loop(2.6, 5, { snel: 1.1 }); N.verdwijn(); yield N.loop(2.6, 3.8, { snel: 1.1, recht: true });
  } },
  // 3. De regel van het huis
  tol: { tijd: 'Negen nachten geleden, 03:31', start: ['KEU', 10.2, 1.9, 90], houding(N, F) { N.pan = F.ding('pan', inHand(N, .34, .86)); N.reik(() => N.voren(.34, .9)); }, *speel(F, N) {
    N.pan.er = 1; yield .6; yield N.zeg('Overal hangt een prijs boven.'); N.omkijk = .7; yield .6; yield N.zeg('Het huis wil betaald worden.'); N.omkijk = 0;
    const b = F.ding('beker', null); b.er = 1; b.laat(N.voren(.42, 1.02, .3)); yield .25; N.omkijk = .5; yield F.boog(b, N.voren(.5, .04, .5), .38, .02); b.er = 0; F.klank('breek', b.mesh.position); F.v.schud(.2); yield .5; yield N.zeg('Kapot. Dan is het niets meer waard.');
    N.omkijk = 0; yield N.zeg('Rustig, Noor. Heel houden, en in de kist bij de voordeur.'); yield N.loop(8.45, 1.65, { snel: 1.1 }); N.verdwijn(); N.pan.er = 0; yield N.loop(7.2, 1.65, { snel: 1.1, recht: true });
  } },
  // 4. De deur ging voor haar open. En toch ging ze terug
  drempel: { tijd: 'Negen nachten geleden, 04:10', start: ['HAL', 6.2, 8.2, 180], houding(N, F) { N.pan = F.ding('pan', inHand(N, .34, .86)); N.reik(() => N.voren(.34, .9)); }, *speel(F, N) {
    const K = F.v.opd.kist, k = V((K[0] + K[1]) / 2, .3, (K[2] + K[3]) / 2); N.pan.er = 1; yield N.zeg('Dit is het laatste. Alsjeblieft.'); N.draai(k.x, k.z); yield .5; N.kijkP = -.6; N.reik(k.clone().setY(.75)); yield F.boog(N.pan, k, .6, .1); F.klank('klap', k, .5, 'metaal', 1); yield .4; N.reik(null); N.kijkP = 0; F.klank('slotOpen', DEUR); N.draai(6.1, 9.8); yield 1.1;
    F.klank('deur', DEUR, 1); F.poort(); let t = 0; const licht = dt => { if ((t -= dt) < 0) { t = .1; F.v.fx?.flits(V(6.1, 1.5, 9.4), KOU, 1.1, .3); } return false; }; F.extra = licht; F.klank('huil', V(6, 2, 14)); yield N.loop(6.1, 9, { snel: 1.2 }); yield N.zeg('Hij is open. Ik ben eruit!'); yield .5;
    F.klank('fluister', V(7.3, -1, 5)); yield 1; F.stem('Een stem beneden', 'Noor! Wacht op mij!', V(7.3, -.6, 5), { hoog: .72, sterk: .7 }); yield 1.2; N.draai(7.3, 3); yield 1.6; yield N.zeg('Jij? Ben jij hier ook?'); N.omkijk = -2; yield .9; N.omkijk = 0; yield .5; yield N.zeg('Ik laat je niet achter. Ik kom!');
    yield N.loop(6.3, 5.6, { snel: 3.2 }); F.extra = null; F.deur.open = 0; F.klank('klap', DEUR, 1, 'hout', 30); F.klank('slot', DEUR); F.v.schud(.5); yield N.loop(7.2, 2.5, { snel: 3.2 }); N.verdwijn(); F.klank('dicht', V(7.3, 1, 2.9), 1.3);
  } },
  // 5. Er was niemand beneden
  stem: { tijd: 'Negen nachten geleden, 04:14', start: ['K2', 10.4, 4.6, 0], *speel(F, N) {
    yield .5; yield N.zeg('Waar ben je? Ik hoor je!'); N.omkijk = .9; yield .7; N.omkijk = -.9; yield .7; N.omkijk = 0; yield F.stem('Jouw stem', 'Hier, Noor. Kom dichterbij.', V(9, -1.4, .8), { hoog: .72, sterk: .8 }); yield N.loop(9.4, 2.6, { snel: 1.3 }); N.kijkP = 0; yield .6; yield N.zeg('Er is hier niemand.'); yield .8;
    const G = new Geest(F.v.scene), g = { pos: V(10.6, -2.6, 5.4), yaw: Math.PI, st: 0 }; F.los = [{ G, g }]; F.stem('Noors stem', 'Waar ben je? Ik hoor je!', V(10.6, -1.2, 5.4), { hoog: 1, sterk: .8 }); yield 2.6; N.hurkt = .4; yield N.zeg('Dat zei ik net. Dat is míjn stem.'); N.draai(10.6, 5.4); yield .5; F.klank('schrik', g.pos); F.v.schud(.4); g.st = 1; yield .7; yield N.zeg('Het doet ons na!'); g.st = 2; N.hurkt = 0; yield N.loop(10.45, 6.4, { snel: 3.4 }); N.verdwijn(); yield N.loop(10.45, 7.4, { snel: 3, recht: true });
  } },
  // 6. De spin. En wat ze voor jou achterliet
  arm: { tijd: 'Drie nachten geleden, 23:52', start: ['K1', 9.4, 8.5, 90], houding(N, F) { N.kn = F.ding('knuppel', knuppel(N, F)); N.reik(() => N.voren(.34, .8)); }, *speel(F, N) {
    N.kn.er = 1; const S = F.wezen('spin', 6, 8.5, 90); S.er = 0; F.klank('spinSis', S.pos); yield .6; S.er = 1; N.hurkt = .4; yield N.zeg('Kom maar. Kom maar op!'); S.modus = 2; yield S.loop(8.2, 8.5, { snel: 2.6, recht: true }); S.modus = 9;
    F.slag = 1; yield .25; F.klank('zwaai', N.pos); F.slag = 2; yield .2; F.klank('raakVlees', S.pos, 1); S.pos.x -= .35; F.v.schud(.3); F.slag = 0; yield .5; S.modus = 7; F.klank('spinSis', S.pos); yield S.loop(8.95, 8.5, { snel: 5, recht: true }); F.klank('mHap', N.pos, 3); F.v.schud(.7); N.armWeg(true); F.klank('mPlop', N.pos); F.v.fx?.vonken(N.voren(0, .9), 26, { snel: 3 }); N.zeg('Aah!', { hoog: 1.35 }); yield .8;
    F.slag = 1; yield .3; F.klank('zwaai', N.pos); F.slag = 2; yield .18; F.klank('raakVlees', S.pos, 1); F.klank('mHak', S.pos); F.v.schud(.6); S.modus = 4; F.slag = 0; yield 1.8; S.verdwijn(); N.hurkt = 1; yield N.zeg('Mijn arm…', { sterk: .6 }); yield .6; yield N.zeg('Met één hand heb ik hier niets meer aan.', { sterk: .6 });
    N.kijkP = -.5; const p = F.knPlek = N.voren(.55, 0); p.y = -2.57; N.reik(p.clone().setY(-2.2)); yield .5; N.kn.laat(p); N.kn.mesh.rotation.set(Math.PI / 2, 0, .4); F.klank('klap', p, .4, 'hout', 2); yield .5; N.reik(null); N.kijkP = 0; yield N.zeg('Voor wie er na mij komt.', { sterk: .7 }); N.hurkt = 0; yield N.loop(7.4, 7.5, { snel: 1 }); N.verdwijn();
  } },
  // 7. Ze weet dat het niet waar is, en gaat toch
  trap: { tijd: 'Vannacht, 01:58', start: ['OVL', 6.2, 7.9, 0], eenArm: true, houding(N) { N.kijkP = .4; }, *speel(F, N) {
    yield .5; yield F.stem('Jouw stem', 'Noor! Ik ben hier! Boven!', V(6.5, 7.4, 4), { hoog: .72 }); N.kijkP = 0; yield N.zeg('Ik weet dat jij het niet bent.'); N.draai(6.1, 9.8); yield 1; F.stem('Jouw stem', 'Laat me niet alleen.', V(6.5, 7.4, 4), { hoog: .72, sterk: .7 }); yield 2.4; N.draai(7.3, 6); N.kijkP = .4; yield .8; yield N.zeg('Maar als je het wél bent…', { sterk: .7 }); N.kijkP = .2;
    yield N.loop(7.3, 6.8, { snel: 1.1 }); yield N.loop(7.3, 3.2, { y: 6.2, snel: 1, recht: true }); N.verdwijn(); yield N.loop(6.6, 2.4, { y: 6.2, snel: 1, recht: true });
  } },
  // 8. Wat er op zolder stond, en wie jou belde
  laatste: { tijd: 'Vannacht, 02:31', start: ['ZOL', 5.2, 5, 60], eenArm: true, *speel(F, N) {
    const J = F.jij(2.9, 4, 90); J.er = 0; yield .3; J.er = 1; yield 1; yield N.zeg('Daar ben je. Ik zoek je al dagen.'); yield N.loop(3.75, 4.2, { snel: 1 }); N.draai(J.pos.x, J.pos.z); N.reik(() => J.pos.clone().add(V(.18, .95, 0))); yield .9; yield N.zeg('Kom. We gaan naar huis.', { sterk: .7 }); yield 1;
    J.draai(N.pos.x, N.pos.z); yield .9; J.kijkP = .3; J.mond = 1; N.reik(null); yield .5; F.klank('schrik', J.pos); F.v.schud(.6); F.groei = J; yield N.zeg('Jij bent niet…'); F.klank('mGil', J.pos.toArray(), 1.4, .6); J.breed = .12; J.reik(() => N.pos.clone().add(V(0, 1.02 + (N.D?.h || 0), 0))); yield N.til(.55); F.v.schud(.4); yield 1.3; F.klank('mNek', N.pos.toArray(), 1.4); yield .5; F.klank('mPlop', N.pos);
    const s = N.r.stukLos('kop', V(1.5, 1.4, .5)); if (s) s.w.set(3, 1, 4); F.v.fx?.vonken(N.voren(0, 1.4), 30, { snel: 3 }); F.v.schud(1); yield .5; J.reik(null); N.D.h = 0; yield N.val(); F.klank('klap', N.pos, 1, 'metaal', 1); yield 1.4;
    J.mond = undefined; J.draai(5.4, 5.4); yield 1; yield F.zin(J, 'Noors stem', 'Ik ben in dat oude huis aan de bosrand.', { ver: 1 }); yield F.zin(J, 'Noors stem', 'De deur is dichtgevallen. Kom me halen.', { ver: 1 }); yield .8;
  } },
};
// de knuppel in haar hand: rechtop, naar achteren, of midden in de slag
function knuppel(N, F) { const q = new THREE.Quaternion(), E = new THREE.Euler(), h = V(); let r = .3; return () => { const doel = F.slag === 1 ? 1 : F.slag === 2 ? -1.5 : -.25; r += (doel - r) * (F.slag === 2 ? .45 : .18); q.setFromEuler(E.set(r, N.lijfYaw, 0, 'YXZ')); h.copy(N.voren(.36, .78)); return { p: h, q }; }; }

// Op het eind staat ze nog één keer naast je, bij de voordeur
export const HELPT = { mee: true, tijd: '', start: ['HAL', 5.75, 9.25, 180], eenArm: true, houding(N) { N.reik(V(6, 1.15, 9.85)); }, *speel(F, N) { yield 60; } };

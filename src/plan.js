// Plattegrond van het huis: kamers, ramen, deuren, trappen, lampen en waar je mag lopen.
// Maten in meters; x = oost, z = zuid, y = omhoog. Begane grond ligt op y = 0.
const R = (x0, x1, z0, z1, y, h, naam, opp = 'hout') => ({ x0, x1, z0, z1, y, h, naam, opp });
export const ROOMS = {
  HAL: R(5.2, 7.8, 0, 10, 0, 2.9, 'Hal'),
  SAL: R(0, 5.05, 4.6, 10, 0, 2.9, 'Salon'),
  EET: R(0, 5.05, 0, 4.45, 0, 2.9, 'Eetkamer'),
  KEU: R(7.95, 13, 0, 4.2, 0, 2.9, 'Keuken', 'tegel'),
  BIB: R(7.95, 13, 4.35, 10, 0, 2.9, 'Bibliotheek'),
  OVL: R(5.2, 7.8, 0, 10, 3.2, 2.7, 'Overloop'),
  SLP: R(0, 5.05, 4.6, 10, 3.2, 2.7, 'Slaapkamer'),
  KIN: R(0, 5.05, 0, 4.45, 3.2, 2.7, 'Kinderkamer'),
  BAD: R(7.95, 13, 0, 3.6, 3.2, 2.7, 'Badkamer', 'tegel'),
  LOG: R(7.95, 13, 3.75, 10, 3.2, 2.7, 'Logeerkamer'),
  ZOL: R(1, 12, 0, 7.6, 6.2, 3.5, 'Zolder'),
  ZAK: R(1, 12, 7.75, 10, 6.2, 3.5, 'Achterkamer'),
  KT: R(6.86, 7.79, 3, 7, -2.6, 5.5, 'Keldertrap'),
  K1: R(5.2, 13, 7, 10, -2.6, 2.3, 'Kelder', 'steen'),
  K2: R(7.95, 13, 0, 6.85, -2.6, 2.3, 'Stookkelder', 'steen'),
};
export const RID = Object.keys(ROOMS);
// De tuin achter het huis: telt mee als kamer, maar zit niet in de vaste lichtberekening (daarom niet in de lijst hierboven).
export const TUIN = { x0: -9, x1: 23, z0: -30, z1: -.3, kot: [-7.6, -3, -20, -16.2], pad: [[7.3, -.6], [7.5, -4], [6.6, -8], [6.9, -13], [8.6, -18], [8.9, -24], [8, -30]], paden: [[[6.7, -9.5], [3.5, -12.5], [.5, -15.6], [-2.6, -17.6]], [[7.4, -15], [10.5, -16.6], [14.2, -18.2], [15.6, -20]], [[6.8, -11], [9.5, -11.6], [12, -11.4]]] };
Object.defineProperty(ROOMS, 'TUIN', { value: R(TUIN.x0, TUIN.x1, TUIN.z0, TUIN.z1, 0, 30, 'Tuin', 'gras'), enumerable: false });
const vloei = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function opPad(x, z) { let b = 1e9; for (const P of [TUIN.pad, ...TUIN.paden]) for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; }
let TH = null; const TN = [81, 76], TS = .4;
export function tuinY(x, z) { // hoogte van de grond, uit een raster
  if (!TH) { TH = new Float32Array(TN[0] * TN[1]); for (let j = 0; j < TN[1]; j++) for (let i = 0; i < TN[0]; i++) TH[j * TN[0] + i] = grondY(TUIN.x0 + i * TS, TUIN.z0 + j * TS); }
  const u = Math.min(TN[0] - 1.001, Math.max(0, (x - TUIN.x0) / TS)), v = Math.min(TN[1] - 1.001, Math.max(0, (z - TUIN.z0) / TS)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * TN[0] + i; return a + b < 1 ? TH[k] + (TH[k + 1] - TH[k]) * a + (TH[k + TN[0]] - TH[k]) * b : TH[k + TN[0] + 1] + (TH[k + TN[0]] - TH[k + TN[0] + 1]) * (1 - a) + (TH[k + 1] - TH[k + TN[0] + 1]) * (1 - b);
}
function grondY(x, z) {
  const K = TUIN.kot, bij = Math.hypot(Math.max(K[0] - x, 0, x - K[1]), Math.max(K[2] - z, 0, z - K[3])), vlak = vloei(2.5, 7, -z) * vloei(.2, 2.6, bij), b = Math.sin(x * .41 + 1.3) * Math.cos(z * .37) * .075 + Math.sin(x * .93 - z * .71) * .035 + Math.cos(x * .22 + z * .53 + 2) * .05;
  return -.17 + b * vlak * (.45 + .55 * vloei(.4, 1.6, opPad(x, z))) - .4 * vloei(1.15, .5, Math.hypot((x - 18.4) / 2.5, (z + 7.6) / 1.9));
}
export const NOK = { x: 6.5, knie: 1.0, top: 3.5 }; // dakvorm van de zolder

const el = 33 * Math.PI / 180, az = 128 * Math.PI / 180;
export const SUN = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)]; // richting naar de maan

// ramen: as van de muur, van-tot, hoogte, [binnenvlak, buitenvlak]
const Z0 = [0, -.3], Z1 = [10, 10.3], X0 = [0, -.3], X1 = [13, 13.3];
const W = (room, ax, a0, a1, y0, y1, p, o = {}) => ({ room, ax, a: [a0, a1], y: [ROOMS[room].y + y0, ROOMS[room].y + y1], p, ...o });
export const WINDOWS = [
  W('SAL', 'x', .75, 1.85, .65, 2.4, Z1), W('SAL', 'x', 3.15, 4.25, .65, 2.4, Z1), W('SAL', 'z', 6.5, 7.7, .65, 2.4, X0),
  W('EET', 'z', 1.6, 2.8, .8, 2.4, X0), W('EET', 'x', 1.9, 3.1, .8, 2.4, Z0),
  W('HAL', 'x', 5.75, 6.65, 1.1, 2.4, Z0), W('HAL', 'x', 5.6, 6.6, 2.3, 2.72, Z1, { boven: true }),
  W('KEU', 'x', 10.1, 11.4, 1.2, 2.3, Z0), W('KEU', 'z', 1.6, 2.7, 1.05, 2.3, X1),
  W('BIB', 'z', 6.5, 7.7, .8, 2.4, X1), W('BIB', 'x', 9.6, 10.8, .8, 2.4, Z1),
  W('OVL', 'x', 5.9, 7.1, .8, 2.3, Z1), W('OVL', 'x', 5.75, 6.65, .9, 2.2, Z0),
  W('SLP', 'x', 1.9, 3.1, .7, 2.3, Z1), W('SLP', 'z', 6.6, 7.8, .7, 2.3, X0),
  W('KIN', 'x', 1.85, 3.05, .8, 2.2, Z0), W('KIN', 'z', 1.3, 2.4, .8, 2.2, X0),
  W('BAD', 'x', 10.2, 11, 1.25, 2.1, Z0),
  W('LOG', 'x', 10, 11.2, .7, 2.2, Z1, { planken: true }), W('LOG', 'z', 5.5, 6.7, .7, 2.2, X1),
  W('ZOL', 'x', 5.95, 7.05, .8, 2.1, Z0), W('ZAK', 'x', 5.95, 7.05, .8, 2.1, Z1),
];

// deuren: sides = kamer aan de lage en hoge kant; naar = kant waar hij heen draait; schar = scharnier aan a0 of a1
const D = (id, sides, ax, a0, a1, p, naar, schar, o = {}) => ({ id, sides, ax, a: [a0, a1], p, y: [ROOMS[sides[naar]].y === -2.6 && sides[0] === 'HAL' ? 0 : ROOMS[sides[0]].y, (sides[0] === 'HAL' ? 0 : ROOMS[sides[0]].y) + (o.h || 2.1)], naar, schar, ...o });
const PW = [5.05, 5.2], PO = [7.8, 7.95];
export const DOORS = [
  D('sal', ['SAL', 'HAL'], 'z', 7.3, 8.2, PW, 0, 0), D('eet', ['EET', 'HAL'], 'z', 1.6, 2.5, PW, 0, 1),
  D('keu', ['HAL', 'KEU'], 'z', 1.2, 2.1, PO, 1, 1), D('bib', ['HAL', 'BIB'], 'z', 7.9, 8.8, PO, 1, 1),
  D('schuif', ['EET', 'SAL'], 'x', 1.8, 3.4, [4.45, 4.6], 1, 0, { dubbel: true, h: 2.25 }),
  D('kel', ['HAL', 'KT'], 'x', 6.9, 7.7, [2.9, 3], 0, 1),
  D('slp', ['SLP', 'OVL'], 'z', 7.3, 8.2, PW, 0, 1), D('kin', ['KIN', 'OVL'], 'z', 1.6, 2.5, PW, 0, 0),
  D('bad', ['OVL', 'BAD'], 'z', 1.2, 2.1, PO, 1, 0), D('log', ['OVL', 'LOG'], 'z', 7.9, 8.8, PO, 1, 1),
  D('zak', ['ZOL', 'ZAK'], 'x', 8.6, 9.5, [7.6, 7.75], 0, 1, { h: 2 }),
  D('k2', ['K2', 'K1'], 'x', 10, 10.9, [6.85, 7], 1, 1, { h: 2 }),
];
// de achterdeur naar de tuin: apart, want het huis is berekend zonder deze deur
export const TUINDEUR = D('tuin', ['TUIN', 'HAL'], 'x', 6.88, 7.72, [-.3, 0], 1, 1);
// vaste openingen: trapgaten en de voet van de keldertrap; [x0,x1,y0,y1,z0,z1]
export const GAT = [6.8, 7.8, 3, 7];
export const OPENINGS = [
  { id: 'trap1', sides: ['HAL', 'OVL'], box: [6.8, 7.8, 2.9, 3.2, 3, 7] },
  { id: 'trap2', sides: ['OVL', 'ZOL'], box: [6.8, 7.8, 5.9, 6.2, 3, 7] },
  { id: 'ktv', sides: ['KT', 'K1'], box: [6.86, 7.79, -2.6, -.3, 6.98, 7.02] },
];
export const PORTALS = [
  ...DOORS.map(d => ({ id: d.id, deur: d, sides: d.sides, box: d.ax === 'x' ? [...d.a, ...d.y, ...d.p] : [...d.p, ...d.y, ...d.a] })),
  ...OPENINGS,
  { id: 'tuin', deur: TUINDEUR, sides: TUINDEUR.sides, box: [...TUINDEUR.a, ...TUINDEUR.y, ...TUINDEUR.p] },
];
export const buren = r => PORTALS.filter(p => p.sides.includes(r)).map(p => p.sides[p.sides[0] === r ? 1 : 0]);

// Trappen: allemaal in dezelfde koker. Naar boven loop je naar het noorden (z wordt kleiner).
export const STAIRS = [
  { room: 'HAL', x: [6.8, 7.8], z0: 7, y0: 0, n: 17, rise: 3.2 / 17, run: .25 },
  { room: 'OVL', x: [6.8, 7.8], z0: 7, y0: 3.2, n: 17, rise: 3 / 17, run: .25 },
  { room: 'KT', x: [6.86, 7.79], z0: 6.89, y0: -2.6, n: 14, rise: 2.6 / 14, run: .28 },
];

// Waar je kunt lopen. y is een getal of een helling [z bij y0, y0, z bij y1, y1].
export const ZONES = [
  [5.2, 6.8, 0, 10, 0], [5.2, 7.8, 0, 2.9, 0], [5.2, 7.8, 7, 10, 0],
  [0, 5.05, 4.6, 10, 0], [0, 5.05, 0, 4.45, 0], [7.95, 13, 0, 4.2, 0], [7.95, 13, 4.35, 10, 0],
  [5.2, 6.8, 0, 10, 3.2], [5.2, 7.8, 0, 3, 3.2], [5.2, 7.8, 7, 10, 3.2],
  [0, 5.05, 4.6, 10, 3.2], [0, 5.05, 0, 4.45, 3.2], [7.95, 13, 0, 3.6, 3.2], [7.95, 13, 3.75, 10, 3.2],
  [2.5, 6.8, 0, 7.6, 6.2], [7.8, 10.5, 0, 7.6, 6.2], [2.5, 10.5, 0, 3, 6.2], [2.5, 10.5, 7, 7.6, 6.2], [2.5, 10.5, 7.75, 10, 6.2],
  [5.2, 13, 7, 10, -2.6], [7.95, 13, 0, 6.85, -2.6], [6.86, 7.79, 2.85, 3.25, 0], [6.86, 7.79, 6.85, 7.05, -2.6],
  [6.82, 7.79, 3, 7.02, [7, 0, 3, 3.2]], [6.82, 7.79, 3, 7.02, [7, 3.2, 3, 6.2]], [6.86, 7.79, 3.2, 6.9, [6.89, -2.6, 3.25, 0]],
  ...DOORS.map(d => { const [a, b] = d.ax === 'x' ? [d.a, [d.p[0] - .1, d.p[1] + .1]] : [[d.p[0] - .1, d.p[1] + .1], d.a]; return [...a, ...b, d.y[0]]; }),
  [6.88, 7.72, -.4, .1, 0], [6.5, 8.1, -.8, -.3, -.02], [TUIN.kot[0] + .1, TUIN.kot[1] - .1, TUIN.kot[2] + .1, TUIN.kot[3] - .1, -.04], [TUIN.x0, TUIN.x1, TUIN.z0, TUIN.z1, tuinY],
];
export function zoneY([x0, x1, z0, z1, y], z, x) { if (typeof y === 'number') return y; if (typeof y === 'function') return y(x, z); const t = Math.min(1, Math.max(0, (z - y[0]) / (y[2] - y[0]))); return y[1] + t * (y[3] - y[1]); }
// vloerhoogte onder een punt, dicht bij de huidige hoogte; null = daar kun je niet staan
export function floorAt(x, z, y, marge = .42) {
  if (z < -.8) { if (x < TUIN.x0 || x > TUIN.x1 || z < TUIN.z0) return null; const K = TUIN.kot, h = x > K[0] + .1 && x < K[1] - .1 && z > K[2] + .1 && z < K[3] - .1 ? -.04 : tuinY(x, z); return Math.abs(h - y) < marge ? h : null; }
  let best = null, bd = marge; for (const q of ZONES) { if (x < q[0] || x > q[1] || z < q[2] || z > q[3]) continue; const h = zoneY(q, z, x), d = Math.abs(h - y); if (d < bd) { bd = d; best = h; } } return best;
}
export function roomAt(x, y, z) { // y = hoogte van het punt zelf
  if (z < -.15) return 'TUIN';
  if (x > 6.84 && x < 7.81 && z > 2.95 && z < 7.02) { // trapkoker
    if (y < 2.9 - (z - 3) * .8 + .02) return 'KT'; return y < 3.1 ? 'HAL' : y < 6.1 ? 'OVL' : 'ZOL';
  }
  let best = null, bd = 1e9; for (const r of RID) { const q = ROOMS[r]; if (r === 'KT' || y < q.y - .28 || y > q.y + q.h + .12) continue; const dx = Math.max(q.x0 - x, 0, x - q.x1), dz = Math.max(q.z0 - z, 0, z - q.z1), d = dx + dz; if (d < bd) { bd = d; best = r; } } return best || 'HAL';
}

// Lampen: per kamer één groep lichtpunten. I = sterkte, kl = kleur, aan = begintoestand, fl = onrust (0 rustig .. 1 kapot)
const ring = (x, y, z, r, n) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.2832) * r, y, z + Math.sin(i / n * 6.2832) * r]);
const peer = [1, .66, .33], vlam = [1, .52, .18];
const L = (room, pts, I, kl, aan, fl) => ({ room, pts: pts.map(([x, y, z]) => [x, ROOMS[room].y + y, z]), I, kl, aan, fl });
export const LAMPS = [
  L('HAL', [...ring(6.2, 2.28, 8.5, .05, 4), [5.38, 1.95, 2.72], [5.4, 1.95, 2.72]], 5.2, peer, true, .12),
  L('SAL', ring(2.5, 2.46, 7.3, .3, 8), 4.2, peer, true, .05),
  L('EET', [[2.5, 1.6, 2.15], [2.42, 1.58, 2.2], [2.58, 1.58, 2.1], [2.5, 1.62, 2.25]], 2.6, vlam, true, .3),
  L('KEU', ring(10.6, 2.16, 2.1, .04, 4), 3.4, peer, true, .1),
  L('BIB', ring(10.75, 1.32, 6.75, .03, 4), 2.2, vlam, true, .2),
  L('OVL', [[5.38, 1.95, 2.95], [5.4, 1.95, 2.95], [5.38, 1.95, 8.85], [5.4, 1.95, 8.85]], 3.4, peer, true, .4),
  L('SLP', ring(2.72, 1.22, 4.95, .03, 4), 1.9, vlam, true, .2),
  L('KIN', ring(2.5, 2.0, 2.4, .04, 4), 2.6, peer, false, .25),
  L('BAD', ring(10.3, 2.02, 1.9, .04, 4), 3, [.92, .9, .62], true, .7),
  L('LOG', ring(10.5, 2.0, 6.8, .04, 4), 2.6, peer, false, .2),
  L('ZOL', ring(5.3, .62, 2.2, .04, 4), 3.4, vlam, true, .25),
  L('ZAK', ring(6.5, 2.2, 8.9, .04, 4), 1.8, peer, false, .5),
  L('KT', ring(7.32, 2.63, 6.2, .02, 2), .9, peer, true, .5),
  L('K1', [[9.2, 1.58, 8.5], [9.5, 1.58, 8.5], [9.8, 1.58, 8.5], [10.1, 1.58, 8.5]], 3.2, [.95, .86, .55], true, .45),
  L('K2', ring(10.4, 1.78, 3.4, .04, 4), 2.6, [1, .5, .22], false, .3),
];
// licht van buiten (per stof in de bake als één getal; kleur komt hier vandaan)
export const MAAN = { kleur: [.50, .70, 1.0], direct: 1.5, lucht: .16 };

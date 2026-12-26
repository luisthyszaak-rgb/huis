// Bouwt het hele huis: muren, trappen, ramen en alle meubels. Alles wat kan bewegen krijgt een 'act' (actie).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { verklein } from './zuinig.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { oudeMats, texturesReady, rnd } from './mats.js';
import { V, loft, bevelBox, twoSided, chartQuads } from './geo.js';
import { ROOMS, WINDOWS, DOORS, TUINDEUR, STAIRS, GAT, NOK, tuinY, TUIN } from './plan.js';
import { inrichten } from './inrichting.js';

const UP = V(0, 1, 0), M4 = THREE.Matrix4;
// Losse onderdelen van modellen: draai = scharnier, schuif = lade. piv = draaipunt als deel van de doos van het onderdeel.
const PARTS = {
  GothicCabinet_01: [{ rx: /_door\d/, m: 'draai' }], vintage_cabinet_01: [{ rx: /_door_\d/, m: 'draai' }], GothicCommode_01: [{ rx: /_door\d/, m: 'schuif', ver: .3 }],
  painted_wooden_cabinet: [{ rx: /_door_\d/, m: 'draai' }, { rx: /_drawer_\d/, m: 'schuif', ver: .26 }], painted_wooden_cabinet_02: [{ rx: /_door/, m: 'draai' }, { rx: /_drawer/, m: 'schuif', ver: .28 }],
  painted_wooden_nightstand: [{ rx: /_drawer/, m: 'schuif', ver: .24 }], vintage_wooden_drawer_01: [{ rx: /_drawer\d/, m: 'schuif', ver: .45, nul: true }],
  wooden_display_shelves_01: [{ rx: /_drawer_\d/, m: 'schuif', ver: .22, as: [1, 0, 0] }], treasure_chest: [{ rx: /_lid/, met: /_lock/, m: 'draai', as: [1, 0, 0], hoek: -1.35 }],
  wooden_crate_02: [{ rx: /_lid/, m: 'draai', as: [0, 0, 1], hoek: 1.9, piv: [0, 0, .5] }], wooden_crate_01: [{ rx: /_lid/, m: 'draai', as: [1, 0, 0], hoek: -1.9, piv: [.5, 0, 0] }],
  electric_stove: [{ rx: /^door_top/, m: 'draai', as: [1, 0, 0], hoek: 1.35 }, { rx: /^handle_bottom_attachment/, m: 'draai', as: [1, 0, 0], hoek: 1.35 }],
};
const MODELS = `Sofa_01 ArmChair_01 Rockingchair_01 GothicBed_01 old_bed_frame vintage_day_bed GothicCabinet_01 GothicCommode_01 ClassicConsole_01 ClassicNightstand_01 vintage_cabinet_01 painted_wooden_cabinet painted_wooden_cabinet_02 painted_wooden_nightstand painted_wooden_chair_01 painted_wooden_table WoodenTable_01 WoodenChair_01 SchoolDesk_01 SchoolChair_01 wooden_bookshelf_worn wooden_display_shelves_01 gothic_coffee_table gothic_statue Ottoman_01 vintage_wooden_drawer_01 treasure_chest vintage_grandfather_clock_01 Television_01 Chandelier_01 lantern_chandelier_01 vintage_oil_lamp brass_candleholders Lantern_01 industrial_wall_sconce marble_bust_01 mantel_clock_01 horse_statue_01 bull_head fancy_picture_frame_01 fancy_picture_frame_02 hanging_picture_frame_01 standing_picture_frame_01 old_gas_mask wheelchair_01 vintage_suitcase barrel_stove spinning_wheel_01 wooden_barrels_01 wine_barrel_01 wooden_crate_01 wooden_crate_02 cardboard_box_01 wooden_bucket_01 metal_tool_chest metal_toolbox hatchet crowbar_01 handsaw_wood wooden_ladder wooden_broom tea_set_01 brass_goblets brass_pot_01 wooden_stool_01 antique_ceramic_vase_01 brass_vase_01 brass_vase_03 rubber_duck_toy carved_wooden_elephant worn_metal_rack wicker_basket_02 can_rusted round_wooden_table_01 caged_hanging_light vintage_crutches_01 Ukulele_01 Camera_01 vintage_radio_transceiver bench_vice_01 vintage_microscope painted_wooden_shelves dining_table electric_stove wooden_cutting_board vintage_electric_kettle jug_01 pot_enamel_01 brass_pan_01 wine_bottles_01 wooden_bowl_01 ceramic_vase_01 ceramic_vase_03 alarm_clock_01 wall_clock ornate_mirror_01 wicker_basket_01`.split(/\s+/);

export async function buildHouse() {
  const M = oudeMats(), loader = new GLTFLoader(), models = {}, NAMEN = [...MODELS, 'garden_gnome', 'concrete_cat_statue', 'wooden_lantern_01', 'rusted_spade_01', 'picke_dirty_01', 'painted_wooden_bench', 'planter_pot_clay', 'rock_moss_set_02']; let k = 0;
  const load = async () => { while (k < NAMEN.length) { const n = NAMEN[k++]; models[n] = await verklein((await loader.loadAsync(`./assets/models/${n}/${n}.licht.gltf`)).scene); } };
  await Promise.all([...Array.from({ length: 6 }, load), texturesReady()]);
  const charts = [], items = [], colliders = [], blockers = [], glass = [], mirrors = [], acts = [];
  let act = null, basis = new M4(), kamer = 'HAL';

  // ---------- hulpfuncties ----------
  // Een actie: alles wat binnen fn gemaakt wordt hoort bij dit voorwerp. beweegt = los van het huis.
  function doe(spec, fn) { const was = act; spec.id = acts.length + 1; spec.room = kamer; acts.push(spec); act = spec; const r = fn(spec); act = was; return r; }
  // Alle maten binnen fn zijn t.o.v. de vloer van deze kamer (en evt. een punt met draaiing)
  function in_(room, fn, x = 0, z = 0, deg = 0, y = 0) { const b = basis, o = kamer; kamer = room; basis = new M4().makeTranslation(x, ROOMS[room].y + y, z).multiply(new M4().makeRotationY(deg * Math.PI / 180)); const r = fn(); basis = b; kamer = o; return r; }
  const lokaal = (fn, x, y, z, deg = 0) => { const b = basis; basis = b.clone().multiply(new M4().makeTranslation(x, y, z)).multiply(new M4().makeRotationY(deg * Math.PI / 180)); const r = fn(); basis = b; return r; };
  function panel(room, mat, o, u, v, w, h, { holes = [], dens = .06, uo = 0, vo = 0 } = {}) {
    charts.push({ room, mat, o, u, v, n: u.clone().cross(v), w, h, holes, uo, vo, nx: Math.max(2, Math.ceil(w / dens) + 1), ny: Math.max(2, Math.ceil(h / dens) + 1) });
  }
  let uvShift = 0;
  function boxUV(g, size) { // uv in echte meters, nerf in de lengterichting
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), s = new THREE.Box3().setFromBufferAttribute(p).getSize(V(0, 0, 0));
    const long = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2;
    for (let i = 0; i < p.count; i++) {
      const a = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], k = a.indexOf(Math.max(...a)), c = [p.getX(i), p.getY(i), p.getZ(i)];
      const o = [0, 1, 2].filter(j => j !== k); if (o[1] === long) o.reverse();
      uv[i * 2] = (c[o[0]] + uvShift) / size; uv[i * 2 + 1] = (c[o[1]] + uvShift * .37) / size;
    }
    uvShift += .173; g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
  }
  function collider(obj, pad = 0) { const b = new THREE.Box3().setFromObject(obj, true); colliders.push([b.min.x - pad, b.max.x + pad, b.min.z - pad, b.max.z + pad, b.min.y, b.max.y]); }
  const botsdoos = (x0, x1, z0, z1, y0 = 0, y1 = 2) => { const b = new THREE.Box3(V(x0, y0, z0), V(x1, y1, z1)).applyMatrix4(basis); colliders.push([b.min.x, b.max.x, b.min.z, b.max.z, b.min.y, b.max.y]); };
  function add(mat, geo, pos = [0, 0, 0], rot = [0, 0, 0], { collide = false, tess = .2, uv = false, geest = false } = {}) {
    if (uv) boxUV(geo, mat.userData.size || 1);
    const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.matrix.compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(1, 1, 1)).premultiply(basis); m.matrixWorld.copy(m.matrix); m.updateMatrixWorld(true);
    items.push({ mesh: m, room: kamer, tess, act, geest }); if (collide) collider(m); return m;
  }
  const box = (mat, [w, h, d], pos, { r = .004, seg = 2, rot = [0, 0, 0], ...o } = {}) =>
    add(mat, seg > 2 ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : bevelBox(w, h, d, Math.min(r, w / 2.5, h / 2.5, d / 2.5)), pos, rot, { uv: true, tess: Math.max(w, h, d) > 1 ? .4 : .28, ...o });
  const ray = new THREE.Raycaster();
  function rust(x, z, van) { // hoogte van het eerste oppervlak onder een punt (t.o.v. de kamervloer)
    const p = V(x, van, z).applyMatrix4(basis), vloer = ROOMS[kamer].y; ray.set(p, V(0, -1, 0)); ray.far = van + .3;
    const h = ray.intersectObjects(items.filter(i => i.room === kamer && !i.geest).map(i => i.mesh), false).find(h => h.face.normal.clone().transformDirection(h.object.matrixWorld).y > .5); return (h ? h.point.y : vloer) - vloer;
  }
  const op = h => ({ onder: h });
  const tinten = new Map();
  function kleur(mat, t) { const k = mat.uuid + t; if (!tinten.has(k)) { const c = mat.clone(); c.color.multiply(new THREE.Color(t)); tinten.set(k, c); } return tinten.get(k); }
  const rigid = m => { const p = V(0, 0, 0), q = new THREE.Quaternion(), s = V(0, 0, 0); m.decompose(p, q, s); return new M4().compose(p, q, V(1, 1, 1)); };
  // Zet een model neer. only = alleen dit losse onderdeel; prop = 'klein' (oppakken) of 'groot' (omstoten)
  function put(name, x, y, z, deg = 0, { s = 1, collide = false, pad = 0, tess = .34, only, tint, prop, massa, naam, rot, lig, edit, zit, vast, geest, hangt, ...extra } = {}) {
    let g = models[name].clone(true);
    if (only) { const h = new THREE.Group(), b = new THREE.Box3(), L = []; g.updateMatrixWorld(true); g.traverse(n => { if (only.test(n.name) && !L.some(p => { let q = n.parent; while (q) { if (q === p) return true; q = q.parent; } return false; })) L.push(n); }); L.forEach(n => { b.expandByObject(n, true); }); const c = b.getCenter(V(0, 0, 0)); L.forEach(n => { const w = n.matrixWorld.clone(); const q = n.clone(true); q.matrixAutoUpdate = false; q.matrix.copy(w).premultiply(new M4().makeTranslation(-c.x, -b.min.y, -c.z)); h.add(q); }); g = h; if (!L.length) throw Error(name + ': geen ' + only); }
    edit?.(g); if (tint) g.traverse(m => { if (m.isMesh) m.material = kleur(m.material, tint); });
    if (y.onder) y = rust(x, z, y.onder);
    const hold = new THREE.Group(); hold.matrixAutoUpdate = false; const e = new THREE.Euler(rot?.[0] || 0, deg * Math.PI / 180, rot?.[2] || 0, 'YXZ'); g.scale.setScalar(s); g.updateMatrix(); hold.add(g);
    const zet = yy => { hold.matrix.compose(V(x, yy, z), new THREE.Quaternion().setFromEuler(e), V(1, 1, 1)).premultiply(basis); hold.matrixWorldNeedsUpdate = true; hold.updateMatrixWorld(true); };
    zet(y); if (lig) { const b = new THREE.Box3().setFromObject(hold, true); zet(y + (y + ROOMS[kamer].y - b.min.y)); }
    const neem = (o, a) => o.traverse(m => { if (m.isMesh && m.visible) { m.updateMatrixWorld(true); items.push({ mesh: m, room: kamer, tess, model: name, act: a, geest }); } });
    const los = [];
    if (PARTS[name] && !vast) for (const p of PARTS[name]) {
      const N = []; g.traverse(n => { if (p.rx.test(n.name) && !(p.met && p.met.test(n.name)) && !N.some(q => { let r = n.parent; while (r) { if (r === q) return true; r = r.parent; } return false; })) N.push(n); });
      if (!N.length) throw Error(name + ': geen onderdeel ' + p.rx);
      for (const n of N) {
        if (p.m === 'draai' && !p.as) n.quaternion.identity(); if (p.nul) n.position.z = 0; n.updateMatrixWorld(true);
        const mee = [n]; if (p.met) g.traverse(q => { if (p.met.test(q.name)) mee.push(q); });
        const bb = new THREE.Box3(), inv = g.matrixWorld.clone().invert(); n.traverse(m => { if (m.isMesh) { m.geometry.computeBoundingBox(); bb.union(m.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld))); } });
        const o = V(0, 0, 0).setFromMatrixPosition(inv.clone().multiply(n.matrixWorld)), c = bb.getCenter(V(0, 0, 0)), sz = bb.getSize(V(0, 0, 0)); if (p.piv) o.set(...p.piv.map((f, i) => bb.min.getComponent(i) + f * sz.getComponent(i)));
        const P0 = rigid(g.matrixWorld.clone().multiply(new M4().makeTranslation(o.x, o.y, o.z))), as = p.as || (p.m === 'draai' ? [0, 1, 0] : [0, 0, 1]), hoek = p.hoek ?? (p.m === 'draai' ? 1.8 * Math.sign(o.x - c.x || 1) : p.ver * s);
        los.push([mee, { type: p.m, P0, as, hoek, naam: p.m === 'schuif' ? 'Lade' : p.as ? 'Deksel' : 'Kastdeur', beweegt: true }]);
      }
    }
    for (const [mee, spec] of los) { mee.forEach(n => { n.updateWorldMatrix(true, true); const w = n.matrixWorld.clone(); n.removeFromParent(); n.matrixAutoUpdate = false; n.matrix.copy(w); n.matrixWorld.copy(w); n.updateMatrixWorld(true); }); doe(spec, a => mee.forEach(n => neem(n, a))); }
    if (los.length && name === 'electric_stove') los.forEach(l => l[1].naam = 'Ovendeur');
    if (zit) zit = zit.map(([a, b]) => { const p = V(a, 1.0, b).applyMatrix4(hold.matrixWorld); ray.set(p, V(0, -1, 0)); ray.far = 1; const q = ray.intersectObject(hold, true)[0]; return [a, q ? 1 - q.distance : .45, b]; });
    if (prop) doe({ type: 'los', ...extra, hangt: !!hangt, groot: prop === 'groot', P0: rigid(hold.matrixWorld), massa: massa || (prop === 'groot' ? 9 : .6), naam: naam || name, beweegt: true, zit }, a => neem(hold, a));
    else if (zit) doe({ type: 'zit', ...extra, naam, zit, plek: hold.matrixWorld.clone() }, a => neem(hold, a));
    else neem(hold, act);
    if (collide && prop !== 'groot') collider(hold, pad); return hold;
  }
  const cyl = (a, b, h, s = 20) => new THREE.CylinderGeometry(a, b, h, s, 1);
  const tube = (pts, r, seg = 24, rs = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), seg, r, rs);
  const bol = r => new THREE.SphereGeometry(r, 18, 12);

  // ---------- afwerking per kamer ----------
  const O = 1.02; // hoogte van de lambrisering
  const AFW = {
    HAL: { vloer: M.vloerDonker, plafond: M.plafond, muur: [[M.lambris, 0, O], [M.behangRood, O, 9]], lijst: M.donkerHout, kroon: 1 }, SAL: { vloer: M.parket, plafond: M.plafond, muur: [[M.behangGroen, 0, 9]], lijst: M.donkerHout, kroon: 1 },
    EET: { vloer: M.parket, plafond: M.plafond, muur: [[M.lambris, 0, O], [M.behangBlauw, O, 9]], lijst: M.donkerHout, kroon: 1 }, KEU: { vloer: M.linoleum, plafond: M.plafond, muur: [[M.tegelK, 0, 1.5], [M.groenVerf, 1.5, 9]], lijst: M.deurVerf },
    BIB: { vloer: M.vloerDonker, plafond: M.plafond, muur: [[M.lambris, 0, O], [M.behangGroen, O, 9]], lijst: M.donkerHout, kroon: 1 }, OVL: { vloer: M.vloerDonker, plafond: M.plafond, muur: [[M.lambris, 0, O], [M.behangRood, O, 9]], lijst: M.donkerHout, kroon: 1 },
    SLP: { vloer: M.vloer, plafond: M.plafond, muur: [[M.behangBlauw, 0, 9]], lijst: M.deurVerf, kroon: 1 }, KIN: { vloer: M.vloer, plafond: M.plafond, muur: [[M.roze, 0, 9]], lijst: M.deurVerf },
    BAD: { vloer: M.badVloer, plafond: M.plafond, muur: [[M.tegel, 0, 1.6], [M.groenVerf, 1.6, 9]], lijst: M.deurVerf }, LOG: { vloer: M.vloer, plafond: M.plafond, muur: [[M.gips, 0, 9]], lijst: M.deurVerf },
    ZOL: { vloer: M.zolderVloer, plafond: M.dak, muur: [[M.baksteen, 0, 9]] }, ZAK: { vloer: M.zolderVloer, plafond: M.dak, muur: [[M.dak, 0, 9]] },
    KT: { vloer: M.beton, plafond: M.dak, muur: [[M.steen, 0, 9]] }, K1: { vloer: M.beton, plafond: M.dak, muur: [[M.steen, 0, 9]] }, K2: { vloer: M.beton, plafond: M.dak, muur: [[M.baksteen, 0, 9]] },
  };
  const openings = [...WINDOWS, ...DOORS, { ax: 'x', a: [6.86, 7.79], y: [-2.6, -.3], p: [7.0], kt: true }];
  function wand(r, ax, p, o, u, s, d, w, h, holesExtra = [], geenPlint = false) { // één muur, in banden op hoogte
    const q = ROOMS[r], a = AFW[r], y0 = o.y, n = u.clone().cross(UP);
    const holes = openings.filter(k => k.ax === ax && k.p.some(v => Math.abs(v - p) < .005) && k.y[0] < y0 + h && k.y[1] > y0).map(k => { const a0 = (k.a[0] - s) * d, b0 = (k.a[1] - s) * d; return [Math.min(a0, b0), Math.max(a0, b0), k.y[0] - y0, k.y[1] - y0]; }).filter(k => k[1] > .01 && k[0] < w - .01);
    for (const [m, b0, b1] of a.muur) { const t = Math.min(b1, h); if (t <= b0) continue; panel(r, m, o.clone().setY(y0 + b0), u, UP, w, t - b0, { holes: [...holes, ...holesExtra].map(k => [k[0], k[1], Math.max(0, k[2] - b0), Math.min(t - b0, k[3] - b0)]).filter(k => k[3] > 0 && k[2] < t - b0), uo: s, vo: b0 }); }
    if (!a.lijst || geenPlint) return;
    const strook = (mat, yy, hh, dd, laag) => { let c = 0; for (const [q0, q1] of [...holes.filter(k => k[2] < yy + hh / 2 && k[3] > yy - hh / 2).sort((a, b) => a[0] - b[0]).map(k => [k[0] - (laag ? .1 : .1), k[1] + .1]), [w, w]]) { if (q0 - c > .05) { const m = o.clone().addScaledVector(u, (c + q0) / 2).addScaledVector(n, dd / 2); box(mat, ax === 'x' ? [q0 - c, hh, dd] : [dd, hh, q0 - c], [m.x, yy, m.z], { r: .006, tess: .45 }); } c = q1; } };
    strook(a.lijst, .085, .17, .022, 1); if (a.muur.length > 1) strook(a.lijst, a.muur[0][2], .05, .035); if (a.kroon) { strook(a.lijst, h - .035, .07, .09); strook(a.lijst, h - .1, .06, .045); }
  }
  for (const [r, q] of Object.entries(ROOMS)) in_(r, () => {
    const { x0, x1, z0, z1, y, h } = q, W = x1 - x0, D = z1 - z0, a = AFW[r], schuin = r === 'ZOL' || r === 'ZAK';
    const gat = (r === 'OVL' || r === 'ZOL') ? [[GAT[0] - x0, GAT[1] - x0, z1 - GAT[3], z1 - GAT[2]]] : r === 'HAL' ? [[6.8 - x0, 7.8 - x0, z1 - 7, z1 - 2.9]] : [];
    if (r !== 'KT') panel(r, a.vloer, V(x0, y, z1), V(1, 0, 0), V(0, 0, -1), W, D, { uo: x0, vo: -z1, holes: gat });
    else { panel(r, a.vloer, V(x0, y, 7), V(1, 0, 0), V(0, 0, -1), W, 4, { uo: x0 }); }
    if (schuin) { // dakvlakken
      const run = NOK.x - x0, op_ = NOK.top - NOK.knie, l = Math.hypot(run, op_), sa = (f, t, oz) => {};
      panel(r, a.plafond, V(NOK.x, y + NOK.top, z0), V(0, 0, 1), V(-run / l, -op_ / l, 0), D, l, { dens: .09, uo: z0 }); panel(r, a.plafond, V(x1, y + NOK.knie, z0), V(0, 0, 1), V(-run / l, op_ / l, 0), D, l, { dens: .09, uo: z0 });
      for (const [p, o, u, s, d, w, hh] of [[z0, V(x0, y, z0), V(1, 0, 0), x0, 1, W, h], [z1, V(x1, y, z1), V(-1, 0, 0), x1, -1, W, h]]) wand(r, 'x', p, o, u, s, d, w, hh);
      for (const [p, o, u, s, d] of [[x0, V(x0, y, z1), V(0, 0, -1), z1, -1], [x1, V(x1, y, z0), V(0, 0, 1), z0, 1]]) wand(r, 'z', p, o, u, s, d, D, NOK.knie);
      for (let z = z0 + .35; z < z1 - .1; z += 1.12) for (const sg of [-1, 1]) { const hk = Math.atan2(op_, run); box(M.balk, [l + .1, .16, .09], [NOK.x + sg * run / 2, (NOK.knie + NOK.top) / 2 - .07, z], { rot: [0, 0, -sg * hk], tess: .5 }); if (sg > 0 && !(z > 2.8 && z < 3.4)) box(M.balk, [4.6, .14, .07], [NOK.x, 2.46, z + .085], { tess: .5 }); }
      box(M.balk, [.1, .2, D], [NOK.x, NOK.top - .12, (z0 + z1) / 2], { tess: .5 }); return;
    }
    if (r === 'KT') { // ruimte onder de trap: het plafond loopt mee met de treden
      panel(r, a.plafond, V(x0, y + h, 3), V(1, 0, 0), V(0, -.8, 1).normalize(), W, 4 * Math.hypot(1, .8), { dens: .09 });
      wand(r, 'x', 3.0, V(x0, 0, 3), V(1, 0, 0), x0, 1, W, 2.9); panel(r, M.steen, V(x0, y, 3.02), V(1, 0, 0), UP, W, 2.6, {});
      const trede = Array.from({ length: 16 }, (_, i) => [i * .25, (i + 1) * .25, 5.5 - i * .2, h + .01]); // boven de trap houdt de keldermuur op
      wand(r, 'z', x0, V(x0, y, 7), V(0, 0, -1), 7, -1, 4, h, trede.map(([a, b, c, d]) => [4 - b, 4 - a, c, d])); wand(r, 'z', x1, V(x1, y, 3), V(0, 0, 1), 3, 1, 4, h, trede); return;
    }
    const pg = r === 'HAL' || r === 'OVL' ? [[GAT[0] - x0, GAT[1] - x0, GAT[2] - z0, GAT[3] - z0]] : [];
    panel(r, a.plafond, V(x0, y + h, z0), V(1, 0, 0), V(0, 0, 1), W, D, { dens: .09, uo: x0, vo: z0, holes: pg });
    for (const [ax, p, o, u, s, d, w] of [['x', z0, V(x0, y, z0), V(1, 0, 0), x0, 1, W], ['x', z1, V(x1, y, z1), V(-1, 0, 0), x1, -1, W], ['z', x0, V(x0, y, z1), V(0, 0, -1), z1, -1, D], ['z', x1, V(x1, y, z0), V(0, 0, 1), z0, 1, D]]) {
      if (r === 'HAL' && p === x1) { // stukken muur voor en na de trap, en erboven
        wand(r, ax, p, o, u, s, d, 2.9, h); wand(r, ax, p, V(x1, y, 7), u, 7, 1, 3, h); const T = STAIRS[0], H_ = Array.from({ length: 16 }, (_, i) => [7 - (i + 1) * T.run - 2.9, 7 - i * T.run - 2.9, 0, Math.max(0, i * T.rise)]); wand(r, ax, p, V(x1, y, 2.9), u, 2.9, 1, 4.1, h, H_, true);
      } else wand(r, ax, p, o, u, s, d, w, h);
    }
    if (r === 'K1' || r === 'K2') for (let x = x0 + .5; x < x1; x += .95) if (!(r === 'K1' && x > 6.6 && x < 7.9 && 0)) box(M.balk, [.1, .16, D], [x, h - .08, (z0 + z1) / 2], { tess: .5 });
  });

  // ---------- trappen ----------
  in_('HAL', () => { // de wand onder de trap, met getrapte bovenkant, en de muur met de kelderdeur
    const T = STAIRS[0], H_ = []; for (let i = 0; i < 16; i++) { const top = (i + 1) * T.rise - .045; if (top < 2.9) H_.push([7 - (i + 1) * T.run - 2.9, 7 - i * T.run - 2.9, top, 2.9]); }
    panel('HAL', M.lambris, V(6.8, 0, 2.9), V(0, 0, 1), UP, 4.1, 2.9, { holes: H_, uo: 2.9 });
    wand('HAL', 'x', 2.9, V(7.8, 0, 2.9), V(-1, 0, 0), 7.8, -1, 1.0, 2.9);
  });
  for (const [y0, r] of [[2.9, 'HAL'], [5.9, 'OVL']]) { const [a, b, c, d] = GAT; // randen van de trapgaten
    panel(r, M.lambris, V(a, y0, d), V(0, 0, -1), UP, d - c, .3); panel(r, M.lambris, V(b, y0, c), V(0, 0, 1), UP, d - c, .3); panel(r, M.lambris, V(a, y0, c), V(1, 0, 0), UP, b - a, .3); panel(r, M.lambris, V(b, y0, d), V(-1, 0, 0), UP, b - a, .3); }
  panel('OVL', M.lambris, V(6.8, 5.9, 3), V(1, 0, 0), V(0, -.75, 1).normalize(), 1, 5, { dens: .09 }); // onderkant van de zoldertrap
  const spijl = (h, r = .019) => loft([[r, r, 0], [r, r, .08], [r * .55, r * .55, .1], [r * 1.1, r * 1.1, h * .3], [r * .5, r * .5, h * .72], [r * .9, r * .9, h * .78], [r * .6, r * .6, h]], 8);
  const paal = (x, y, z, h = 1.12) => { box(M.donkerHout, [.1, h, .1], [x, y + h / 2, z], { r: .01 }); box(M.donkerHout, [.135, .03, .135], [x, y + h + .012, z], { r: .01 }); add(M.donkerHout, bol(.055), [x, y + h + .075, z]); };
  for (const T of STAIRS) in_(T.room, () => {
    const [x0, x1] = T.x, W = x1 - x0, cx = (x0 + x1) / 2, y0 = T.y0 - ROOMS[T.room].y, hout = T.room === 'KT' ? M.plank : M.vloerDonker, L = (T.n - 1) * T.run;
    for (let i = 0; i < T.n; i++) { const y = y0 + (i + 1) * T.rise, z = T.z0 - i * T.run; if (i < T.n - 1) box(hout, [W - .004, .035, T.run + .032], [cx, y - .0175, z - T.run / 2 + .016], { r: .009 }); if (T.room !== 'KT') box(M.donkerHout, [W - .004, T.rise - .03, .018], [cx, y - T.rise / 2 - .018, z - .009], { r: .002 }); }
    if (T.room === 'KT') { box(hout, [W, .04, .27], [cx, 2.58, 3.125]); for (const x of [x0 + .03, x1 - .03]) box(M.balk, [.05, .24, Math.hypot(L, 2.4) + .1], [x, 1.12, 5.07], { rot: [Math.atan2(2.414, 3.64), 0, 0], tess: .5 });
      add(M.balk, tube([[x0 + .06, .95, 6.9], [x0 + .06, 3.4, 3.2]], .022)); return; }
    const sh = new THREE.Shape(), hel = T.rise / T.run; sh.moveTo(0, 0); for (let i = 0; i < T.n - 1; i++) { sh.lineTo(i * T.run, (i + 1) * T.rise - .036); sh.lineTo((i + 1) * T.run, (i + 1) * T.rise - .036); } sh.lineTo(L, L * hel - .34); sh.lineTo(.34 / hel, 0);
    const eg = new THREE.ExtrudeGeometry(sh, { depth: .035, bevelEnabled: false }); eg.rotateY(Math.PI / 2); add(M.donkerHout, eg, [x0 - .037, y0, T.z0], [0, 0, 0], { uv: true, tess: .45 });
    for (let i = 0; i < T.n - 1; i++) for (const f of [.28, .78]) add(M.donkerHout, spijl(.86 + (f - .5) * T.rise), [x0 + .035, y0 + (i + 1) * T.rise, T.z0 - (i + f) * T.run], [0, 0, 0], { tess: 1 });
    const rl = Math.hypot(L, L * hel); box(M.donkerHout, [.062, .055, rl], [x0 + .035, y0 + L * hel / 2 + T.rise * .5 + .93, T.z0 - L / 2], { rot: [Math.atan(hel), 0, 0], r: .02, tess: .5 }); paal(x0 + .035, y0, T.z0 + .06, 1.16);
  });
  const hek = (ax, p, a, b) => { const n = Math.round((b - a) / .13), P = t => ax === 'z' ? [p, 0, t] : [t, 0, p]; for (let i = 1; i < n; i++) add(M.donkerHout, spijl(.92), P(a + (b - a) * i / n), [0, 0, 0], { tess: 1 }); const c = P((a + b) / 2), l = b - a; box(M.donkerHout, ax === 'z' ? [.065, .055, l] : [l, .055, .065], [c[0], .945, c[2]], { r: .02, tess: .5 }); box(M.donkerHout, ax === 'z' ? [.07, .03, l] : [l, .03, .07], [c[0], .015, c[2]], { tess: .5 }); };
  in_('OVL', () => { hek('z', 6.755, 3.06, 6.94); paal(6.755, 0, 3.02); paal(6.755, 0, 6.98); });
  in_('ZOL', () => { hek('z', 6.755, 3.06, 6.94); hek('z', 7.845, 3.06, 6.94); hek('x', 7.04, 6.8, 7.8); for (const [x, z] of [[6.755, 3.02], [7.845, 3.02], [6.755, 7.04], [7.845, 7.04]]) paal(x, 0, z, 1.05); });

  // ---------- ramen en deuren ----------
  function reveal(room, q, mat, floorMat) { // dagkanten
    const [a0, a1] = q.a, [y0, y1] = q.y, p0 = Math.min(...q.p), p1 = Math.max(...q.p), d = p1 - p0, h = y1 - y0, L = a1 - a0;
    if (q.ax === 'x') {
      panel(room, mat, V(a0, y0, p1), V(0, 0, -1), UP, d, h); panel(room, mat, V(a1, y0, p0), V(0, 0, 1), UP, d, h);
      panel(room, floorMat, V(a0, y0, p1), V(1, 0, 0), V(0, 0, -1), L, d, { uo: a0, vo: -p1 }); panel(room, mat, V(a0, y1, p0), V(1, 0, 0), V(0, 0, 1), L, d);
    } else {
      panel(room, mat, V(p0, y0, a0), V(1, 0, 0), UP, d, h); panel(room, mat, V(p1, y0, a1), V(-1, 0, 0), UP, d, h);
      panel(room, floorMat, V(p0, y0, a1), V(1, 0, 0), V(0, 0, -1), d, L, { uo: p0, vo: -a1 }); panel(room, mat, V(p0, y1, a0), V(1, 0, 0), V(0, 0, 1), d, L);
    }
  }
  for (const w of WINDOWS) in_(w.room, () => {
    reveal(w.room, w, M.raam, M.raam); const Y = ROOMS[w.room].y, [a0, a1] = w.a, y0 = w.y[0] - Y, y1 = w.y[1] - Y, sg = Math.sign(w.p[1] - w.p[0]), pm = w.p[0] + sg * .17, X = w.ax === 'x', W = a1 - a0, H = y1 - y0;
    const at = (a, y, o = 0) => X ? [a, y, pm + sg * o] : [pm + sg * o, y, a], sz = (l, h, d) => X ? [l, h, d] : [d, h, l];
    doe({ type: 'raam', naam: 'Raam' }, () => {
      const B = (l, h, d, a, y, o) => box(M.raam, sz(l, h, d), at(a, y, o), { r: .005, tess: .45 });
      for (const e of [a0 + .025, a1 - .025]) B(.05, H, .1, e, (y0 + y1) / 2); for (const e of [y0 + .025, y1 - .025]) B(W, .05, .1, (a0 + a1) / 2, e);
      const ym = y0 + H * .5, schuif = !w.boven; if (schuif) { B(W - .06, .045, .07, (a0 + a1) / 2, ym); for (const yy of [y0 + H * .25, y0 + H * .75]) B(W - .08, .02, .028, (a0 + a1) / 2, yy); box(M.messing, sz(.06, .02, .03), at((a0 + a1) / 2, ym + .03, -.045)); }
      for (const f of [1 / 3, 2 / 3]) B(.02, H - .08, .028, a0 + W * f, (y0 + y1) / 2); for (const e of [a0 + .07, a1 - .07]) B(.05, H - .08, .05, e, (y0 + y1) / 2);
    });
    glass.push({ room: w.room, ax: w.ax, a: w.a, y: w.y, p: pm });
    const L = AFW[w.room].lijst || M.balk, q = w.p[0] - sg * .012; const K = (l, h, a, y, d = .026) => box(L, sz(l, h, d), X ? [a, y, q] : [q, y, a], { r: .005, tess: .45 });
    K(.09, H + .1, a0 - .045, (y0 + y1) / 2); K(.09, H + .1, a1 + .045, (y0 + y1) / 2); K(W + .24, .11, (a0 + a1) / 2, y1 + .055, .034); if (!w.boven) box(L, sz(W + .26, .035, .13), X ? [(a0 + a1) / 2, y0 - .015, w.p[0]] : [w.p[0], y0 - .015, (a0 + a1) / 2], { r: .01 });
    if (w.planken) for (const [yy, hk] of [[.3, .12], [.75, -.17], [1.12, .07]]) box(M.plank, sz(W + .34, .15, .024), X ? [(a0 + a1) / 2, y0 + yy, w.p[0] - sg * .045] : [w.p[0] - sg * .045, y0 + yy, (a0 + a1) / 2], { rot: X ? [0, 0, hk] : [hk, 0, 0] });
  });
  for (const d of DOORS) {
    const [r0, r1] = d.sides, vl = AFW[d.id === 'k2' ? 'K1' : r0].vloer, hout = d.id === 'kel' || d.id === 'k2' || d.id === 'zak'; reveal(d.sides[1 - d.naar], d, hout ? M.balk : M.donkerHout, vl);
    d.p.forEach((p, i) => in_(d.sides[i], () => { // deurlijsten
      const X = d.ax === 'x', [a0, a1] = d.a, yb = d.y[0] - ROOMS[d.sides[i]].y, h = d.y[1] - d.y[0], q = p + (i ? .011 : -.011), L = AFW[d.sides[i]].lijst || M.balk, P = (a, y) => X ? [a, yb + y, q] : [q, yb + y, a], S = (l, h, dd = .024) => X ? [l, h, dd] : [dd, h, l];
      if (d.id === 'kel' && i) return; const b = d.id === 'kel' ? .06 : .1; box(L, S(b, h), P(a0 - b / 2, h / 2), { r: .006, tess: .45 }); box(L, S(b, h), P(a1 + b / 2, h / 2), { r: .006, tess: .45 }); box(L, S(a1 - a0 + 2 * b + .04, .12, .034), P((a0 + a1) / 2, h + .06), { r: .008, tess: .45 });
    }));
    const kant = d.sides[d.naar], X = d.ax === 'x', vlak = d.p[d.naar] + (d.naar ? -.026 : .026), h = d.y[1] - d.y[0] - .012;
    in_(kant, () => { const yb = d.y[0] - ROOMS[kant].y;
      for (const schar of d.dubbel ? [0, 1] : [d.schar]) {
        const a = d.a[schar], w = (d.a[1] - d.a[0]) / (d.dubbel ? 2 : 1) - .008, deg = X ? (schar ? 180 : 0) : (schar ? 90 : -90), richt = d.naar ? 1 : -1; // richt: kant waar hij heen zwaait langs de as
        const P0 = basis.clone().multiply(new M4().makeTranslation(X ? a : vlak, yb + .008, X ? vlak : a)).multiply(new M4().makeRotationY(deg * Math.PI / 180));
        const test = V(Math.cos(.1), 0, -Math.sin(.1)).transformDirection(P0), zin = Math.sign(X ? test.z : test.x) === richt ? 1 : -1;
        doe({ type: 'draai', deur: d.id, sides: d.sides, nas: X ? 2 : 0, kant, P0, as: [0, 1, 0], hoek: zin * 1.62, naam: 'Deur', beweegt: true, breed: w }, () => { const b = basis; basis = P0.clone(); paneelDeur(w, h, hout ? 'plank' : AFW[kant].lijst === M.donkerHout ? 'hout' : 'verf'); basis = b; });
      } });
  }
  function paneelDeur(w, h, soort) { // deurblad vanaf het scharnier (x = 0) naar rechts
    if (soort === 'plank') { const n = 5; for (let i = 0; i < n; i++) box(M.plank, [w / n - .004, h, .032], [w / n * (i + .5), h / 2, 0], { r: .004, tess: .45 }); for (const y of [.35, h - .35]) for (const f of [-1, 1]) box(M.balk, [w - .06, .13, .02], [w / 2, y, f * .025], { r: .005 }); for (const y of [.35, h - .35]) box(M.ijzer, [w * .62, .04, .006], [w * .33, y, .039]); for (const f of [-1, 1]) { box(M.ijzer, [.03, .2, .012], [w - .09, 1, f * .05]); add(M.ijzer, tube([[w - .09, .93, f * .05], [w - .09, .95, f * .09], [w - .09, 1.05, f * .09], [w - .09, 1.07, f * .05]], .008)); } return; }
    const m = soort === 'hout' ? M.donkerHout : M.deurVerf, s = .115, xm = w / 2; box(m, [s, h, .042], [s / 2, h / 2, 0], { tess: .45 }); box(m, [s, h, .042], [w - s / 2, h / 2, 0], { tess: .45 }); const ys = [[0, .22], [.86, .16], [h - .13, .13]]; for (const [y, hh] of ys) box(m, [w - 2 * s + .004, hh, .042], [xm, y + hh / 2, 0], { tess: .45 }); box(m, [.09, h - .2, .0415], [xm, h / 2, 0], { tess: .45 });
    for (const [a, b] of [[.22, .86], [1.02, h - .13]]) for (const c of [(s + xm - .045) / 2, (w - s + xm + .045) / 2]) { const pw = xm - .045 - s; box(m, [pw, b - a, .014], [c, (a + b) / 2, 0], { tess: .45 }); for (const f of [-1, 1]) box(m, [pw - .075, b - a - .075, .012], [c, (a + b) / 2, f * .009], { r: .005 }); }
    for (const f of [-1, 1]) { box(M.messing, [.045, .2, .005], [w - .058, 1, f * .0235], { r: .002 }); add(M.messing, cyl(.011, .011, .05), [w - .058, 1.03, f * .047], [Math.PI / 2, 0, 0]); add(M.messing, loft([[.001, .001, -.024], [.02, .02, -.02], [.028, .028, 0], [.02, .02, .018], [.001, .001, .022]], 16), [w - .058, 1.03, f * .078], [Math.PI / 2, 0, 0]); box(M.zwart, [.006, .016, .0055], [w - .058, .95, f * .0235]); }
    for (const y of [.25, h - .25]) add(M.messing, cyl(.008, .008, .1, 10), [0, y, .022]);
  }
  in_('HAL', () => { // voordeur: op slot, je blijft binnen
    doe({ type: 'slot', naam: 'Voordeur' }, () => lokaal(() => paneelDeur(1.0, 2.2, 'hout'), 6.6, 0, 9.972, 180)); for (const x of [5.54, 6.66]) box(M.donkerHout, [.12, 2.28, .05], [x, 1.14, 9.97]); box(M.donkerHout, [1.24, .1, .06], [6.1, 2.25, 9.965]);
    for (const y of [.8, 1.45]) box(M.plank, [1.5, .16, .025], [6.1, y, 9.925], { rot: [0, 0, y > 1 ? .13 : -.08] });
    box(M.doek, [.95, .014, .55], [6.1, .007, 9.5], { r: .005 });
  });

  // ---------- meubels ----------
  const H = { M, V, doe, in_, lokaal, box, add, put, op, rust, cyl, tube, bol, loft, bevelBox, twoSided, rnd, botsdoos, mirrors, mirror(m) { const p = V(m.x, m.y, m.z).applyMatrix4(basis); const e = new THREE.Euler().setFromRotationMatrix(basis, 'YXZ'); mirrors.push({ ...m, room: kamer, x: p.x, y: p.y, z: p.z, ry: e.y + m.ry }); }, matrix: (x, y, z, deg = 0) => basis.clone().multiply(new M4().makeTranslation(x, y, z)).multiply(new M4().makeRotationY(deg * Math.PI / 180)), THREE, ROOMS };
  inrichten(H);

  // spinnenwebben in de hoeken
  for (const [r, q] of Object.entries(ROOMS)) { if (r === 'KT' || r === 'ZOL' || r === 'ZAK') continue; [[q.x0, q.z0, 1, 1], [q.x1, q.z0, -1, 1], [q.x1, q.z1, -1, -1], [q.x0, q.z1, 1, -1]].forEach(([x, z, a, b], i) => { if (rnd() < .3) return; in_(r, () => { const s = .35 + rnd() * .4, y = q.h - .02, g = new THREE.BufferGeometry(), c = V(x + a * .1, y, z + b * .1); g.setAttribute('position', new THREE.Float32BufferAttribute([c.x, c.y, c.z, x + a * s, y, z + b * .02, x + a * s * .5, y - s * .55, z + b * s * .5, x + a * .02, y - s * 1.1, z + b * .02], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, .98, 0, .7, .7, 0, .98], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); add(M.web, g, undefined, undefined, { geest: true, tess: .5 }); }); }); }

  // ---------- buitenschil: alleen voor schaduw en lichtberekening ----------
  const bb = (x0, y0, z0, x1, y1, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); blockers.push(g); };
  bb(-.3, -2.9, -.3, 13.3, -2.62, 10.3);
  for (const [ax, p0, p1, s0, s1, key, top] of [['x', -.3, -.02, -.3, 13.3, 0, 9.9], ['x', 10.02, 10.3, -.3, 13.3, 10, 9.9], ['z', -.3, -.02, -.02, 10.02, 0, 6.75], ['z', 13.02, 13.3, -.02, 10.02, 13, 6.75]]) {
    const holes = WINDOWS.filter(w => w.ax === ax && Math.abs(w.p[0] - key) < .01).map(w => [w.a[0] - s0 - .003, w.a[1] - s0 + .003, w.y[0] + 2.65 - .003, w.y[1] + 2.65 + .003]);
    for (const [a, b, c, d] of chartQuads({ w: s1 - s0, h: top + 2.65, holes })) ax === 'x' ? bb(s0 + a, c - 2.65, p0, s0 + b, d - 2.65, p1) : bb(p0, c - 2.65, s0 + a, p1, d - 2.65, s0 + b);
  }
  for (const sg of [-1, 1]) { const run = 7.1, hk = Math.atan2(2.5, 5.5), l = run / Math.cos(hk), g = new THREE.BoxGeometry(l, .1, 10.9); g.rotateZ(-sg * hk); g.translate(6.5 + sg * run / 2, 9.7 - run / 2 * Math.tan(hk) + .085, 5); blockers.push(g); }
  bb(-.02, 5.92, -.02, .98, 6.18, 10.02); bb(12.02, 5.92, -.02, 13.02, 6.18, 10.02);
  for (const [y0, y1] of [[2.94, 3.16], [5.94, 6.16]]) for (const [a, b, c, d] of [[-.2, 6.74, -.2, 10.2], [7.86, 13.2, -.2, 10.2], [6.74, 7.86, -.2, 2.86], [6.74, 7.86, 7.06, 10.2]]) bb(a, y0, c, b, y1, d); // vloeren laten geen maanlicht door
  const blocker = new THREE.Mesh(mergeGeometries(blockers), new THREE.MeshStandardMaterial({ color: 0xcfc8bb, side: THREE.DoubleSide, roughness: 1 }));
  // losse spullen liggen zoals de natuurkunde ze heeft neergelegd
  const rustpos = await fetch('./assets/rust.json').then(r => r.ok ? r.json() : {}).catch(() => ({})), gedaan = new Set();
  for (const it of items) { const a = it.act, q = a && a.type === 'los' && rustpos[a.id]; if (!q || q.n !== a.naam) continue; const D = new M4().fromArray(q.m); const w = D.clone().multiply(it.mesh.matrixWorld); it.mesh.removeFromParent(); it.mesh.matrixAutoUpdate = false; it.mesh.matrix.copy(w); it.mesh.matrixWorld.copy(w); if (!gedaan.has(a)) { gedaan.add(a); a.P0.premultiply(D); } }
  // ---------- tuin: deur en losse spullen, niet meegerekend in het vaste licht ----------
  const nVast = items.length, d = TUINDEUR;
  in_('HAL', () => { const [a0, a1] = d.a, h = d.y[1], w = a1 - a0 - .008, L = AFW.HAL.lijst; for (const x of [a0 - .05, a1 + .037]) box(L, [x < 7 ? .1 : .074, h, .024], [x, h / 2, .011], { r: .006 }); box(L, [a1 - a0 + .2, .12, .034], [(a0 + a1) / 2 - .012, h + .06, .011], { r: .008 });
    const P0 = basis.clone().multiply(new M4().makeTranslation(a1, .008, -.026)).multiply(new M4().makeRotationY(Math.PI)), test = V(Math.cos(.1), 0, -Math.sin(.1)).transformDirection(P0), zin = Math.sign(test.z) === 1 ? 1 : -1;
    doe({ type: 'draai', deur: 'tuin', sides: d.sides, nas: 2, kant: 'HAL', P0, as: [0, 1, 0], hoek: zin * 1.62, naam: 'Achterdeur', beweegt: true, breed: w }, () => { const b = basis; basis = P0.clone(); paneelDeur(w, h - .012, 'plank'); basis = b; }); });
  in_('TUIN', () => { const los = (m, x, z, deg, y, o) => put(m, x, tuinY(x, z) + y, z, deg, { prop: 'klein', ...o });
    for (const [x, z, deg] of [[-4.9, -25.2, 109], [-3.9, -28.1, 32], [-.9, -28, -40], [-.1, -25.6, -99], [-2.2, -23.4, 188], [5.6, -6.4, 150], [9.4, -14.6, 20]]) los('garden_gnome', x, z, deg, .004, { naam: 'Tuinkabouter', massa: 3, kabouter: true });
    for (const [x, z, deg] of [[9.35, -.62, 200], [16.05, -22.9, 20], [-1.0, -9.35, 60]]) los('concrete_cat_statue', x, z, deg, x < 0 ? .5 : .004, { naam: 'Stenen kat', massa: 2.5 });
    los('wooden_lantern_01', 14.9, -11.6, 30, .004, { naam: 'Houten lantaarn', massa: 1.2 }); los('wooden_lantern_01', 1.6, -26.2, 100, .004, { naam: 'Houten lantaarn', massa: 1.2 });
    los('brass_goblets', -7.24, -17.55, 40, .93, { naam: 'Offerbeker', massa: .5 }); los('Lantern_01', 20.2, -23.2, 10, .004, { naam: 'Lantaarn', massa: .8 });
    // alles hieronder kun je pakken, omstoten of meetrekken; 'groot' = je loopt er niet doorheen
    const plain = (color, roughness) => { const m = new THREE.MeshStandardMaterial({ color, roughness }); m.userData.size = 1; return m; }, G = { prop: 'groot' }, pomp = plain(0x8a4416, .55), steel = plain(0x4a4a22, .8), stenen = ['rock08', 'rock09', 'rock10', 'rock12'];
    for (const [x, z, a] of [[.0, -17.6, 0], [-.3, -17.95, 0], [5.9, -18.4, 1.4], [8.9, -1.0, 0], [9.3, -.9, 0], [5.7, -.95, 1.5], [15.2, -10.7, 0], [-1.9, -8.2, 0]]) los('planter_pot_clay', x, z, x * 57, .004, { ...G, s: 1.3, rot: [a, 0, 0], lig: !!a, naam: 'Bloempot', massa: 2.5 });
    for (const [x, z, s] of [[1.2, -18.5, 1.3], [2.1, -18.7, .8], [4.3, -18.6, 1.1], [1.7, -19.6, 1], [4.6, -20.5, 1.4], [.9, -21.4, .9], [3.9, -21.5, .7], [5, -19.5, .8]]) doe({ type: 'los', groot: true, P0: basis.clone().multiply(new M4().makeTranslation(x, tuinY(x, z) + .004, z)), massa: 2.2 * s, naam: 'Pompoen', beweegt: true }, () => lokaal(() => { const g = new THREE.SphereGeometry(.2 * s, 28, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), a = Math.atan2(Z, X), q = 1.03 - .1 * Math.pow(Math.abs(Math.cos(a * 5)), .5), pol = 1 - .28 * Math.exp(-(X * X + Z * Z) / (.003 * s * s)); p.setXYZ(i, X * q * 1.12, Y * .8 * pol, Z * q * 1.12); } g.computeVertexNormals(); add(pomp, g, [0, .155 * s, 0]); add(steel, tube([[0, 0, 0], [.01 * s, .05 * s, 0], [.04 * s, .085 * s, .01 * s]], .014 * s, 8, 6), [0, .265 * s, 0]); }, x, tuinY(x, z) + .004, z, x * 71));
    los('wheelchair_01', 5.05, -16.6, 137, .004, { ...G, naam: 'Rolstoel', zit: [[0, 0]], massa: 14 }); los('painted_wooden_bench', -1.2, -9.1, -115, .004, { ...G, s: 1.05, naam: 'Tuinbank', zit: [[-.35, 0], [.35, 0]], massa: 12 }); los('Rockingchair_01', -5.2, -27.2, 69, .004, { ...G, naam: 'Schommelstoel', zit: [[0, .02]], massa: 8 });
    const K = TUIN.kot, kot = (m, x, z, deg, y, o) => put(m, K[0] + x, -.03 + y, K[2] + z, deg, { prop: 'klein', ...o }); kot('rusted_spade_01', 1.3, .2, 6, .03, { ...G, s: 1.05, rot: [-.12, 0, .05], naam: 'Schop', massa: 2 }); kot('picke_dirty_01', 1.8, .21, 0, .03, { ...G, s: 1.1, rot: [-.13, 0, -.06], naam: 'Houweel', massa: 2.5 }); kot('wooden_bucket_01', 2.6, 2.7, 57, .004, { ...G, naam: 'Emmer', massa: 1.5 });
    los('wooden_bucket_01', 3.3, -14.1, 20, .004, { ...G, naam: 'Emmer', massa: 1.5 }); los('wooden_bucket_01', 6.0, -22.6, 80, .004, { ...G, naam: 'Emmer', massa: 1.5 }); los('wooden_crate_01', 4.4, -1.35, 12, .004, { ...G, vast: true, naam: 'Kist', massa: 6 }); los('wooden_crate_02', 10.6, -1.3, -8, .004, { ...G, vast: true, naam: 'Kist', massa: 6 }); los('metal_toolbox', -1.4, -16.6, 30, .004, { naam: 'Gereedschapskist', massa: 3 }); los('jug_01', 13.7, -11.9, 0, .004, { naam: 'Kan', massa: .8 });
    for (const [i, x, z, s] of [[0, 9.6, -5.2, .3], [1, 4.9, -10.2, .28], [2, 10.4, -12.6, .32], [3, 6.2, -14.9, .26], [0, 11.6, -20.4, .3], [1, 1.6, -12.7, .3], [2, 17.8, -13.4, .3], [3, -3.2, -12.4, .28]]) los('rock_moss_set_02', x, z, x * 40, .004, { only: new RegExp(stenen[i]), s, naam: 'Steen', massa: 2.2 }); });
  const extra = items.splice(nVast);
  return { M, models, extra, charts, items, colliders, glass, mirrors, blocker, acts };
}

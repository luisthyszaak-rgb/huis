// Zet het huis met het berekende licht in de scène: vaste delen per kamer, losse voorwerpen apart, maan, bos, glas, spiegels.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { buildHouse } from './house.js';
import { ROOMS, RID, SUN, LAMPS, MAAN, PORTALS, WINDOWS, roomAt } from './plan.js';
import { packCharts, chartMeshes, prepareItems } from './geo.js';
import { bakeify, shared, roomU, kamerU, neemOver, DMAX } from './shading.js';
import { maakContact } from './contact.js';
import { ROT, HDRI } from './sky.js';
import { maakTuin } from './tuin.js';
import { MOBIEL } from './touch.js'; // telefoon: veel kleinere buffers, anders loopt het geheugen vol en crasht de browser

const halfTable = new Float32Array(65536); for (let i = 0; i < 65536; i++) halfTable[i] = THREE.DataUtils.fromHalfFloat(i);
const wacht = () => new Promise(r => setTimeout(r, 20));

export async function buildWorld(scene, renderer, progress = () => {}) {
  progress('Meubels en materialen laden');
  const [house, meta, buf, hdr] = await Promise.all([buildHouse(), fetch('./assets/baked.json').then(r => r.json()), fetch(document.documentElement.dataset.los === undefined ? './assets/baked.bin' : './assets/baked.bin.gz').then(async r => { let b = new Uint8Array(await r.arrayBuffer()); if (b[0] === 31 && b[1] === 139 && document.documentElement.dataset.los !== undefined) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); if (!r.headers.get('x-schud') && document.documentElement.dataset.los === undefined) return b.buffer; const n = b.length / 2, u = new Uint8Array(b.length); for (let i = 0; i < n; i++) { u[2 * i] = b[i]; u[2 * i + 1] = b[n + i]; } return u.buffer; }) /* voor vrienden: bytes geschud, dat comprimeert beter */, new HDRLoader().loadAsync(HDRI + '_4k.hdr')]);
  progress('Licht plaatsen'); await wacht();
  const items = prepareItems(house.items), [AW, AH] = packCharts(house.charts), F = new Uint16Array(buf), AT = AW * AH;
  if (AW !== meta.AW || AH !== meta.AH || items.length !== meta.verts.length || items.some((it, i) => it.geo.attributes.position.count !== meta.verts[i])) throw Error('Het huis is veranderd sinds de laatste lichtberekening. Open /bake.html om het licht opnieuw te berekenen.');
  for (const [k, o] of [['bakeMap', 0], ['bakeDir', AT * 4]]) { const t = new THREE.DataTexture(F.subarray(o, o + AT * 4), AW, AH, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; shared[k].value = t; }
  let w = AT * 8;
  for (const it of items) {
    const n = it.geo.attributes.position.count, E = new Float32Array(n * 3), D = new Float32Array(n * 3), A = it.act?.beweegt ? new Float32Array(n) : null;
    for (let i = 0; i < n; i++, w += 7) { for (let k = 0; k < 3; k++) { E[i * 3 + k] = halfTable[F[w + k]]; D[i * 3 + k] = halfTable[F[w + 3 + k]]; } if (A) A[i] = halfTable[F[w + 6]]; }
    const T = it.mesh.geometry.userData.doek; if (T) { const h = n / 2; for (let i = 0; i < h * 3; i++) { const a = E[i], b = E[i + h * 3]; E[i] += b * T; E[i + h * 3] += a * T; } } // stof laat wat licht door
    it.E = E; it.D = D; it.A = A;
  }
  const probes = { grids: meta.grids, d: Float32Array.from(F.subarray(w), v => halfTable[v]) };

  // ---- achterdeur: gat in de noordmuur van de hal; dat kan nu pas, het vaste licht hoort bij de dichte muur ----
  for (const c of house.charts) if (c.room === 'HAL' && Math.abs(c.o.z) < .005 && c.n.z > .9 && c.u.x > .9 && c.o.y < 2.1) c.holes.push([6.88 - c.o.x, 7.72 - c.o.x, Math.max(0, -c.o.y), Math.min(c.h, 2.1 - c.o.y)]);
  { const L = prepareItems(house.extra), pr = new Float32Array(18), p = new THREE.Vector3(), nn = new THREE.Vector3(); for (const it of L) { const P = it.geo.attributes.position, N = it.geo.attributes.normal, n = P.count, E = it.E = new Float32Array(n * 3), D = it.D = new Float32Array(n * 3), M = it.mesh.matrixWorld; it.A = it.act?.beweegt ? new Float32Array(n).fill(.85) : null;
      for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i).applyMatrix4(M); nn.fromBufferAttribute(N, i).transformDirection(M); if (it.room === 'HAL') { probeAt(probes, 'HAL', p.x, p.y, Math.max(p.z, .12), pr); for (let k = 0; k < 3; k++) { const a = nn.getComponent(k), f = (k * 2 + (a > 0 ? 0 : 1)) * 3; for (let c = 0; c < 3; c++) E[i * 3 + c] += a * a * Math.max(0, pr[f + c]); } } else { E[i * 3] = .035 + .07 * (nn.y * .5 + .5); if (it.act?.deur) E[i * 3] *= .6; } for (let k = 0; k < 3; k++) D[i * 3 + k] = nn.getComponent(k) * .6; } }
    items.push(...L); house.items.push(...house.extra); }

  // ---- kamers: licht van de lampen en de openingen naar buurkamers ----
  const groups = {}, env = {}, lampen = Object.fromEntries(LAMPS.map(l => [l.room, { ...l, niveau: l.aan ? 1 : 0, vast: l.aan ? 1 : 0 }])), openheid = {}, deuren = {};
  for (const p of PORTALS) openheid[p.id] = p.deur ? 0 : 1; shared.maan.value.set(...MAAN.kleur).multiplyScalar(MAAN.direct);
  const maanramen = new Set(WINDOWS.filter(q => (q.ax === 'x' ? SUN[2] : SUN[0]) * Math.sign(q.p[1] - q.p[0]) > 0).map(q => q.room));
  for (const r of RID) {
    const q = ROOMS[r], U = roomU[r] = kamerU(); groups[r] = new THREE.Group(); groups[r].name = r; scene.add(groups[r]); U.probe.value.set((q.x0 + q.x1) / 2, q.y + 1.35, (q.z0 + q.z1) / 2); if (r === 'HAL' || r === 'OVL') U.probe.value.x = 6.1; if (r === 'KT') U.probe.value.y = .4; if (r === 'EET') U.probe.value.set(3.9, 1.5, 3.5); if (r === 'BIB') U.probe.value.set(9.5, 1.5, 8.5); // niet vlak naast een vlam
    U.bmin.value.set(q.x0, q.y, q.z0); U.bmax.value.set(q.x1, q.y + q.h, q.z1); U.zon.value = maanramen.has(r) ? 1 : 0;
    deuren[r] = PORTALS.filter(p => p.id !== 'tuin' && p.sides.includes(r)).map(p => ({ p, buur: p.sides[p.sides[0] === r ? 1 : 0] })); deuren[r].forEach(({ p, buur }, i) => { const b = p.box, area = [b[1] - b[0], b[3] - b[2], b[5] - b[4]].sort((a, c) => c - a); U.dP.value[i].set((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2, Math.sqrt(area[0] * area[1] * LAMPS.find(l => l.room === buur).I + .01)); });
  }
  // de tuin: geen lamp van zichzelf, wel de maan
  { const U = roomU.TUIN = kamerU(), q = ROOMS.TUIN; groups.TUIN = new THREE.Group(); groups.TUIN.name = 'TUIN'; scene.add(groups.TUIN); U.probe.value.set(4.5, 2, -11); U.bmin.value.set(q.x0 - 6, -.3, q.z0 - 8); U.bmax.value.set(q.x1 + 6, 26, 1); U.zon.value = 1; U.refE.value.copy(shared.maan.value).multiplyScalar(.09); deuren.TUIN = [{ p: PORTALS.find(p => p.id === 'tuin'), buur: 'HAL' }]; }
  let tuin = null;
  function kleuren(alles) { // lampstanden naar de shaders; alles = alle lampen vol aan
    for (const r of RID) { const l = lampen[r], n = alles ? 1 : l.niveau; roomU[r].lamp.value.set(...l.kl).multiplyScalar(n); roomU[r].gloed.value.set(...l.kl).multiplyScalar(n * 11 + .0); }
    for (const r of RID) deuren[r].forEach(({ p, buur }, i) => { if (i < DMAX) roomU[r].dC.value[i].copy(roomU[buur].lamp.value).multiplyScalar(openheid[p.id]); });
  }
  kleuren(true);
  // licht (rood, groen, blauw) op een punt, uit zes richtingen; room = kamer van dat punt
  const tmp = new Float32Array(18), sp = new THREE.Vector3();
  function lichtOp(x, y, z, out, room = roomAt(x, y, z)) {
    if (room === 'TUIN') { if (tuin) tuin.lichtOp(x, y, z, out); else out.fill(.02); return room; }
    probeAt(probes, room, x, y, z, tmp); const U = roomU[room], m = shared.maan.value, l = U.lamp.value; let sw = 1e-5; sp.set(0, 0, 0); for (let i = 0; i < DMAX; i++) { const p = U.dP.value[i]; if (!p.w) continue; let k = p.w / (.4 + (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2); k *= k; sp.addScaledVector(U.dC.value[i], k); sw += k; } sp.multiplyScalar(1 / sw);
    for (let f = 0; f < 18; f += 3) { const a = tmp[f], b = tmp[f + 1], c = tmp[f + 2]; out[f] = a * m.x + b * l.x + c * sp.x; out[f + 1] = a * m.y + b * l.y + c * sp.y; out[f + 2] = a * m.z + b * l.z + c * sp.z; } return room;
  }

  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const pm = new THREE.PMREMGenerator(renderer), leeg = pm.fromCubemap(new THREE.WebGLCubeRenderTarget(MOBIEL ? 64 : 256, { type: THREE.HalfFloatType }).texture).texture; // plaatsvervanger, zodat programma's maar één keer gemaakt worden
  const mats = new Map(), all = [];
  function matFor(src, room, mode, eigen, sleutel = '') {
    const k = src.uuid + room + mode + sleutel; if (mats.has(k)) return mats.get(k);
    const m = src.clone(); m.name = src.name; m.userData = { ...src.userData, room }; if (m.aoMap) m.aoMap.channel = 0; m.envMap = leeg;
    for (const t of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m[t]) m[t].anisotropy = 6;
    if (mode === 'glas') { m.transmission = 0; m.thickness = 0; m.transparent = true; m.opacity = .28; m.roughness = .05; m.depthWrite = false; mode = 'V'; }
    bakeify(m, room, mode, eigen); mats.set(k, m); all.push(m); return m;
  }
  for (const { mesh, room } of chartMeshes(house.charts, [AW, AH])) { mesh.material = matFor(mesh.material, room, 'L'); mesh.receiveShadow = mesh.castShadow = true; groups[room].add(mesh); }
  const batches = new Map(), dyn = new Map();
  for (const it of items) {
    const g = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) if (it.geo.attributes[a]) g.setAttribute(a, it.geo.attributes[a].clone()); // wereldcoördinaten
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    for (const a in g.attributes) { const q = g.attributes[a]; if (!(q.array instanceof Float32Array) || q.isInterleavedBufferAttribute) { const o = new Float32Array(q.count * q.itemSize); for (let i = 0; i < q.count; i++) for (let k = 0; k < q.itemSize; k++) o[i * q.itemSize + k] = q.getComponent(i, k); g.setAttribute(a, new THREE.BufferAttribute(o, q.itemSize)); } }
    g.setAttribute('bakeE', new THREE.BufferAttribute(it.E, 3)); g.setAttribute('bakeD', new THREE.BufferAttribute(it.D, 3)); if (it.A) g.setAttribute('ao', new THREE.BufferAttribute(it.A, 1));
    g.setIndex(new THREE.BufferAttribute(Uint32Array.from(it.geo.index.array), 1)); g.applyMatrix4(it.mesh.matrixWorld);
    if (it.mesh.matrixWorld.determinant() < 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) { const t = q[i]; q[i] = q[i + 1]; q[i + 1] = t; } }
    if (it.room === 'HAL' && !it.act) { g.computeBoundingBox(); const b = g.boundingBox; if (b.min.z < .1 && b.max.x > 6.79 && b.min.x < 7.76 && b.min.y < 2.1 && b.max.z < .4) { const k = knip(g, 6.785, 7.79); if (k) { it.bron.mesh = new THREE.Mesh(k, it.mesh.material); it.bron.mesh.matrixAutoUpdate = false; if (!k.index.count) continue; for (const a in k.attributes) g.setAttribute(a, k.attributes[a]); g.setIndex(k.index); } } }
    const src = it.mesh.material, glas = it.glass && src.name !== 'web', los = it.act?.beweegt ? it.act : null; let eigen, d = null;
    if (los) { d = dyn.get(los.id); if (!d) { dyn.set(los.id, d = { act: los, room: los.room, group: new THREE.Group(), U: {}, meshes: [], mats: [], vis: los.deur ? los.sides : [los.room] }); d.group.matrixAutoUpdate = false; scene.add(d.group); } eigen = d.U[it.room] ??= Object.assign(kamerU(), { cube: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, mv: { value: 0 } }); }
    const m = matFor(src, it.room, glas ? 'glas' : 'V', eigen, los ? los.id : it.act?.type === 'tv' ? 'tv' : ''), k = m.uuid; if (!batches.has(k)) batches.set(k, { m, room: it.room, glas, d, g: [], acts: [] }); const b = batches.get(k); b.g.push(g); b.acts.push({ act: it.act, n: g.index.count / 3 });
  }
  for (const b of batches.values()) {
    const me = new THREE.Mesh(b.g.length > 1 ? mergeGeometries(b.g) : b.g[0], b.m); me.castShadow = !b.glas && b.m.name !== 'gloei' && b.m.name !== 'web'; me.receiveShadow = true; me.renderOrder = b.glas || b.m.name === 'web' ? 5 : 0; me.userData.acts = b.acts;
    if (b.d) { b.d.group.add(me); b.d.meshes.push(me); b.d.mats.push(b.m); } else groups[b.room].add(me); b.g = null;
  }
  for (const it of items) { it.E = it.D = it.A = null; }
  const ding = [...dyn.values()]; for (const d of ding) { d.box = new THREE.Box3(); for (const m of d.meshes) { m.geometry.computeBoundingBox(); d.box.union(m.geometry.boundingBox); } }
  const contact = maakContact(ding); scene.add(contact.mesh);

  // ---- maan: schaduw wordt alleen opnieuw getekend als er iets bij een raam beweegt ----
  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(...MAAN.kleur), MAAN.direct), c = new THREE.Vector3(6.5, 4, 5); sun.position.copy(c).addScaledVector(new THREE.Vector3(...SUN), 24); sun.target.position.copy(c); sun.castShadow = true; sun.shadow.mapSize.set(MOBIEL ? 1024 : 4096, MOBIEL ? 1024 : 4096); sun.shadow.autoUpdate = false;
  Object.assign(sun.shadow.camera, { left: -8.6, right: 8.6, top: 8.6, bottom: -8.6, near: 6, far: 44 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .014; sun.shadow.radius = 1.4; scene.add(sun, sun.target);
  house.blocker.castShadow = true; house.blocker.material.colorWrite = false; house.blocker.material.depthWrite = false; scene.add(house.blocker);
  // ---- zaklamp ----
  const zak = new THREE.SpotLight(0xfff0d8, 0, 14, .46, .62, 1.7); zak.castShadow = true; zak.shadow.mapSize.set(MOBIEL ? 512 : 1024, MOBIEL ? 512 : 1024); zak.shadow.autoUpdate = false; zak.shadow.camera.near = .12; zak.shadow.bias = -.002; zak.shadow.normalBias = .01; zak.shadow.radius = 1.6; scene.add(zak, zak.target);

  // ---- tuin ----
  progress('Tuin aanleggen'); await wacht(); const noordRamen = []; tuin = await maakTuin({ scene, renderer, groep: groups.TUIN, house, groups });

  // ---- buiten: mistig bos bij maanlicht, op een grondvlak + koepel geprojecteerd zodat er parallax is ----
  hdr.minFilter = hdr.magFilter = THREE.LinearFilter; hdr.generateMipmaps = false;
  const buiten = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { t: { value: hdr }, rot: { value: ROT }, k: { value: meta.skyScale }, maan: shared.maan, zon: { value: new THREE.Vector3(...SUN) } },
    vertexShader: 'varying vec3 d; void main(){ vec4 q=modelMatrix*vec4(position,1.); d=q.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: `varying vec3 d; uniform sampler2D t; uniform float rot,k; uniform vec3 maan,zon; void main(){ vec3 r=normalize(d),o=cameraPosition-vec3(6.5,1.5,5.); const float R=19.;
      float b=dot(o,r),c=dot(o,o)-R*R; float s=-b+sqrt(max(0.,b*b-c)); if(r.y<0.){ float g=(-1.9-o.y)/r.y; if(g>0.) s=min(s,g); } vec3 q=normalize(o+r*s);
      float u=fract((atan(q.z,q.x)-rot)/6.2831853+.5); vec3 col=texture2D(t,vec2(u,asin(clamp(q.y,-1.,1.))/3.14159265+.5)).rgb; float l=dot(col,vec3(.3,.59,.11))*k; l=l*(.45+l*9.);
      float a=dot(r,zon); float halo=pow(max(a,0.),60.)*.05+pow(max(a,0.),900.)*.35; float schijf=smoothstep(.99982,.99988,a); float wolk=smoothstep(.0,.05,l);
      gl_FragColor=vec4(maan*(l+halo*wolk)+vec3(1.,.96,.86)*schijf*wolk*5.,1.); }` });
  for (const g of WINDOWS) { const L = g.a[1] - g.a[0] + .04, m = new THREE.Mesh(new THREE.PlaneGeometry(L, g.y[1] - g.y[0] + .04), buiten), mid = (g.a[0] + g.a[1]) / 2, y = (g.y[0] + g.y[1]) / 2; if (g.ax === 'x') m.position.set(mid, y, g.p[1]); else { m.position.set(g.p[1], y, mid); m.rotation.y = Math.PI / 2; } m.renderOrder = -10; groups[g.room].add(m); if (g.ax === 'x' && g.p[1] === -.3) noordRamen.push(m); }

  // alle kamers laten meedoen aan de maanschaduw, zonder ze te tekenen
  const nergens = new THREE.PerspectiveCamera(1, 1, .01, .02), klein = new THREE.WebGLRenderTarget(1, 1); nergens.position.set(0, 900, 0); nergens.updateMatrixWorld();
  function maanSchaduw() { const was = scene.children.map(o => o.visible); scene.children.forEach(o => { if (groups[o.name]) o.visible = maanramen.has(o.name); else o.visible = !o.userData.robot; }); ding.forEach(d => d.group.visible = d.vis.some(r => maanramen.has(r))); sun.shadow.needsUpdate = true; const rt = renderer.getRenderTarget(); renderer.setRenderTarget(klein); renderer.render(scene, nergens); renderer.setRenderTarget(rt); scene.children.forEach((o, i) => o.visible = was[i]); }
  scene.background = new THREE.Color(0, 0, 0); maanSchaduw();
  const toon = f => { for (const r of RID) groups[r].visible = f(r); groups.TUIN.visible = f('TUIN'); for (const d of ding) d.group.visible = d.vis.some(f); };

  // Eerst alles een zwarte weerspiegeling geven en in één keer de shaders maken (op de achtergrond). Zonder dit worden ze twee keer gemaakt: zonder en met weerspiegeling.
  { progress('Materialen voorbereiden'); await wacht(); const n = MOBIEL ? 64 : 256, zw = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType }), e = pm.fromCubemap(zw.texture).texture; for (const m of [...all, ...tuin.T.mats]) m.envMap = e; toon(() => true); const c = new THREE.PerspectiveCamera(70, 1, .1, 100), rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }); renderer.setRenderTarget(rt); await renderer.compileAsync(scene, c); renderer.setRenderTarget(null); rt.dispose(); zw.dispose(); }

  // ---- reflectieprobes per kamer, met alle lampen aan ----
  for (let pass = 0; pass < 2; pass++) for (const r of RID) { // twee rondes: reflecties in reflecties
    progress(`Reflecties maken (${pass * RID.length + RID.indexOf(r) + 1} van ${RID.length * 2})`); await wacht(); toon(k => k === r);
    const rt = new THREE.WebGLCubeRenderTarget(MOBIEL ? 64 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(.05, 80, rt); cam.position.copy(roomU[r].probe.value); scene.add(cam); cam.update(renderer, scene); scene.remove(cam);
    env[r]?.rt.dispose(); env[r] = { rt, e: pm.fromCubemap(rt.texture).texture }; for (const m of all) if (m.userData.room === r) m.envMap = env[r].e;
  }
  // tuin: weerspiegeling, en wat je door de noordramen van het huis ziet
  { progress('Tuin bekijken'); await wacht(); toon(k => k === 'TUIN'); tuin.update(.016, new THREE.Vector3(4.5, 2, -11), true); for (const q of tuin.gras) { q.visible = true; q.count = q.userData.n; } const sluit = r => { r.generateMipmaps = true; return r; }, mk = (n, p) => { const rt = sluit(new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter })), cam = new THREE.CubeCamera(.1, 100, rt); cam.position.copy(p); scene.add(cam); cam.update(renderer, scene); scene.remove(cam); return rt; };
    for (let i = 0; i < 2; i++) { const rt = mk(MOBIEL ? 64 : 256, roomU.TUIN.probe.value); env.TUIN?.rt.dispose(); env.TUIN = { rt, e: pm.fromCubemap(rt.texture).texture }; for (const m of [...all.filter(m => m.userData.room === 'TUIN'), ...tuin.T.mats]) m.envMap = env.TUIN.e; }
    progress('Uitzicht schilderen'); await wacht(); tuin.ruiten.visible = false; const uit = mk(MOBIEL ? 256 : 768, new THREE.Vector3(6.5, 3.6, -.9)), rm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { e: { value: uit.texture } }, vertexShader: 'varying vec3 w; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }', fragmentShader: 'varying vec3 w; uniform samplerCube e; void main(){ vec3 v=normalize(w-cameraPosition),a=vec3(-9.,-.2,-30.),b=vec3(23.,30.,-.2),p=vec3(6.5,3.6,-.9); vec3 t=max((b-w)/v,(a-w)/v); float s=min(min(t.x,t.y),t.z); vec3 h=w+v*max(0.,s)-p; gl_FragColor=vec4(textureCube(e,vec3(-h.x,h.y,h.z)).rgb,1.); }' }); for (const m of noordRamen) m.material = rm; }
  // gemiddeld licht per kamer, als referentie voor reflectiesterkte
  for (const r of RID) { const g = probes.grids[r], cu = new Float32Array(18), s = [0, 0, 0]; let n = 0; for (let k = 0; k < g.n[2]; k++) for (let i = 0; i < g.n[0]; i++) { lichtOp(g.o[0] + i * g.s[0], g.o[1] + g.s[1] * 1.5, g.o[2] + k * g.s[2], cu, r); for (let f = 0; f < 18; f++) s[f % 3] += cu[f]; n += 6; } roomU[r].refE.value.set(...s.map(v => Math.max(.03, v / n * .8))); }
  for (const d of ding) for (const r in d.U) neemOver(d.U[r], roomU[r]); kleuren(false);

  // ---- vensterglas: oud, met een zwakke spiegeling en stof ----
  const glassMat = {};
  for (const g of house.glass) {
    const L = g.a[1] - g.a[0], hh = g.y[1] - g.y[0], U = roomU[g.room]; glassMat[g.room] ??= new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { e: { value: env[g.room].rt.texture }, p: U.probe, a: U.bmin, b: U.bmax, lamp: U.lamp, maan: shared.maan, vlek: shared.vlek },
      vertexShader: 'varying vec3 w,n; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; n=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*q; }',
      fragmentShader: `varying vec3 w,n; uniform samplerCube e; uniform sampler2D vlek; uniform vec3 p,a,b,lamp,maan; void main(){ vec3 v=normalize(w-cameraPosition),N=normalize(n); if(dot(N,v)>0.)N=-N; float f=.05+.95*pow(1.-abs(dot(v,N)),5.); vec3 r=reflect(v,N); vec3 c=clamp(w,a+.01,b-.01); vec3 tm=max((b-c)/r,(a-c)/r); vec3 h=c+r*min(min(tm.x,tm.y),tm.z)-p;
        vec2 s=abs(n.x)>.5?w.zy:w.xy; float st=texture2D(vlek,s*.9).r*.6+texture2D(vlek,s*3.1).g*.4; st=.05+.3*smoothstep(.4,.75,st); gl_FragColor=vec4(textureCube(e,vec3(-h.x,h.y,h.z)).rgb*f*.8*min(lamp,1.)+st*(maan*.012+lamp*.02),st); }` });
    glassMat[g.room].blending = THREE.CustomBlending; glassMat[g.room].blendSrc = THREE.OneFactor; glassMat[g.room].blendDst = THREE.OneMinusSrcAlphaFactor;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(L, hh), glassMat[g.room]), mid = (g.a[0] + g.a[1]) / 2, y = (g.y[0] + g.y[1]) / 2; if (g.ax === 'x') m.position.set(mid, y, g.p); else { m.position.set(g.p, y, mid); m.rotation.y = Math.PI / 2; } m.renderOrder = 4; groups[g.room].add(m);
  }

  // ---- spiegels: oud zilver met vlekken ----
  const mirrorShader = { name: 'Spiegel', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, vlek: shared.vlek, ov: { value: 0 } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 u; varying vec2 q; void main(){ q=uv*2.-1.; u=textureMatrix*vec4(position,1.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D tDiffuse,vlek; uniform float ov; varying vec4 u; varying vec2 q; void main(){ float r=length(q); if(ov>.5&&r>1.) discard; float e=ov>.5?1.-r:min(1.-abs(q.x),1.-abs(q.y)); float v=texture2D(vlek,q*.7).r*.6+texture2D(vlek,q*2.3).g*.4; float s=smoothstep(.62,.78,v+.35*exp(-e*9.)); vec3 c=texture2DProj(tDiffuse,u).rgb; gl_FragColor=vec4(c*mix(vec3(.74,.76,.72),vec3(.16,.14,.1),s),1.); }' };
  const mirrors = house.mirrors.map(m => { const r = new Reflector(new THREE.PlaneGeometry(m.w, m.h), { textureWidth: MOBIEL ? 256 : 768, textureHeight: MOBIEL ? 256 : 768, shader: mirrorShader, multisample: MOBIEL ? 0 : 4 }); r.material.uniforms.vlek = shared.vlek; r.material.uniforms.ov.value = m.ovaal ? 1 : 0; r.position.set(m.x, m.y, m.z); r.rotation.y = m.ry; r.userData = m; groups[m.room].add(r); return r; });

  return { house, groups, probes, sun, zak, mirrors, env, mats: all, matFor, ding, dyn, lampen, openheid, deuren, kleuren, lichtOp, toon, maanSchaduw, maanramen, contact, roomU, tuin, noordRamen };
}

// Snijdt alles tussen x = a en x = b weg (plinten en lijsten waar de achterdeur komt). Geeft null als er niets te snijden viel.
function knip(g, a, b) {
  const A = Object.entries(g.attributes), I = g.index.array, uit = A.map(() => []), J = [], P = g.attributes.position; let raak = false, n = 0;
  const punt = v => A.map(([, q]) => Array.from({ length: q.itemSize }, (_, c) => q.getComponent(v, c))), kp = A.findIndex(([k]) => k === 'position'), half = (poly, x, sg) => { const o = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], dp = (p[kp][0] - x) * sg, dq = (q[kp][0] - x) * sg; if (dp >= 0) o.push(p); if (dp * dq < 0) { const t = dp / (dp - dq); o.push(p.map((e, j) => e.map((v, c) => v + (q[j][c] - v) * t))); } } return o; };
  for (let i = 0; i < I.length; i += 3) { const x = [P.getX(I[i]), P.getX(I[i + 1]), P.getX(I[i + 2])], y0 = Math.min(P.getY(I[i]), P.getY(I[i + 1]), P.getY(I[i + 2])), T = [punt(I[i]), punt(I[i + 1]), punt(I[i + 2])], L = Math.max(...x) <= a || Math.min(...x) >= b || y0 > 2.2 ? [T] : (raak = true, [half(T, a, -1), half(T, b, 1)]); for (const q of L) if (q.length > 2) { q.forEach(p => p.forEach((e, j) => uit[j].push(...e))); for (let k = 2; k < q.length; k++) J.push(n, n + k - 1, n + k); n += q.length; } }
  if (!raak) return null; const o = new THREE.BufferGeometry(); A.forEach(([k, q], j) => o.setAttribute(k, new THREE.BufferAttribute(new Float32Array(uit[j]), q.itemSize))); o.setIndex(new THREE.BufferAttribute(new Uint32Array(J), 1)); return o;
}

// Licht op een punt (zes richtingen, drie kanalen) uit het meetpuntenraster van een kamer.
export function probeAt(p, room, x, y, z, out) {
  const g = p.grids[room], [gx, gy, gz] = g.n, fx = Math.min(gx - 1.001, Math.max(0, (x - g.o[0]) / g.s[0])), fy = Math.min(gy - 1.001, Math.max(0, (y - g.o[1]) / g.s[1])), fz = Math.min(gz - 1.001, Math.max(0, (z - g.o[2]) / g.s[2])), i = fx | 0, j = fy | 0, k = fz | 0; let sw = 0; out.fill(0);
  for (let c = 0; c < 8; c++) {
    const a = c & 1, b = c >> 1 & 1, d = c >> 2, q = g.at * 3 + (((k + d) * gy + j + b) * gx + i + a) * 18; let ok = 1; for (let f = 0; f < 18; f += 3) if (p.d[q + f] < 0) { ok = 0; break; }
    const w = ((a ? fx - i : 1 - fx + i) * (b ? fy - j : 1 - fy + j) * (d ? fz - k : 1 - fz + k) + 1e-3) * ok; if (!w) continue; sw += w; for (let f = 0; f < 18; f++) out[f] += p.d[q + f] * w;
  }
  for (let f = 0; f < 18; f++) out[f] /= sw || 1; return out;
}

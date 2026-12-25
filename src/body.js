// Je eigen lichaam: MakeHuman-basismodel (CC0) met skelet. Kleding wordt uit het lichaam zelf gevormd.
import * as THREE from 'three';
import { bakeify, shared, roomU, kamerU, neemOver } from './shading.js';
import { bodyMats, rnd } from './mats.js';
import { SUN as SUN_, roomAt } from './plan.js';
const SUN = new THREE.Vector3(...SUN_), eigenU = Object.assign(kamerU(), { cube: { value: Array.from({ length: 6 }, () => new THREE.Vector3(.3, .3, .3)) } });
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const D = './assets/mens/', txt = f => fetch(D + f).then(r => r.text());
function parseObj(s) {
  const v = [], vt = [], F = []; let g = '';
  for (const l of s.split('\n')) { const p = l.trim().split(/\s+/); if (p[0] === 'v') v.push(+p[1], +p[2], +p[3]); else if (p[0] === 'vt') vt.push(+p[1], +p[2]); else if (p[0] === 'g') g = p[1]; else if (p[0] === 'f') F.push({ g, v: p.slice(1).map(q => q.split('/').map(n => n ? n - 1 : 0)) }); }
  return { v: Float32Array.from(v), vt, F };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function buildBody(scene, world) {
  const [obj, skel, wts, t1, t2, t3, eyeObj, eyeClo, eyeTex] = await Promise.all([txt('base.obj').then(parseObj), txt('default.mhskel').then(JSON.parse), txt('default_weights.mhw').then(JSON.parse), txt('caucasian-male-young.target'), txt('universal-male-young-averagemuscle-averageweight.target'), txt('male-young-averagemuscle-averageweight-idealproportions.target'), txt('high-poly.obj').then(parseObj), txt('high-poly.mhclo'), new THREE.TextureLoader().loadAsync(D + 'brown_eye.png')]);
  const X = obj.v, nv = X.length / 3;
  for (const [t, k] of [[t1, 1], [t2, 1], [t3, .6]]) for (const l of t.split('\n')) { const p = l.trim().split(/\s+/); if (p.length === 4 && p[0] !== '#' && !isNaN(p[0])) for (let i = 0; i < 3; i++) X[p[0] * 3 + i] += p[i + 1] * k; }
  // ogen meeplaatsen
  const ex = eyeObj.v; { const S = [1, 1, 1], L = eyeClo.split('\n'); let on = false, n = 0; for (const l of L) { const p = l.trim().split(/\s+/); const a = { x_scale: 0, y_scale: 1, z_scale: 2 }[p[0]]; if (a !== undefined) S[a] = Math.abs(X[p[1] * 3 + a] - X[p[2] * 3 + a]) / p[3]; if (p[0] === 'verts') { on = true; continue; } if (!on || !p[0] || isNaN(p[0])) continue; if (p.length >= 9) { for (let i = 0; i < 3; i++) ex[n * 3 + i] = X[p[0] * 3 + i] * p[3] + X[p[1] * 3 + i] * p[4] + X[p[2] * 3 + i] * p[5] + p[6 + i] * S[i]; } else for (let i = 0; i < 3; i++) ex[n * 3 + i] = X[p[0] * 3 + i]; n++; } }
  let lo = 1e9; for (const f of obj.F) if (f.g === 'body') for (const q of f.v) lo = Math.min(lo, X[q[0] * 3 + 1]);
  let eyeY = 0; for (let i = 1; i < ex.length; i += 3) eyeY += ex[i]; eyeY = eyeY / (ex.length / 3) - lo; const sc = 1.655 / eyeY;
  for (const A of [X, ex]) for (let i = 0; i < A.length; i += 3) { A[i] *= sc; A[i + 1] = (A[i + 1] - lo) * sc; A[i + 2] *= sc; }

  // ---- skelet ----
  const J = n => { const l = skel.joints[n], p = new THREE.Vector3(); for (const i of l) p.add(new THREE.Vector3(X[i * 3], X[i * 3 + 1], X[i * 3 + 2])); return p.multiplyScalar(1 / l.length); };
  const names = Object.keys(skel.bones), pos = {}, bones = {}, idx = {}; names.forEach((n, i) => { pos[n] = J(skel.bones[n].head); bones[n] = new THREE.Bone(); bones[n].name = n; idx[n] = i; });
  const root = new THREE.Group(); scene.add(root); for (const n of names) { const p = skel.bones[n].parent; bones[n].position.copy(pos[n]); if (p) { bones[n].position.sub(pos[p]); bones[p].add(bones[n]); } else root.add(bones[n]); }
  const SW = Array.from({ length: nv }, () => []); for (const b in wts.weights) if (idx[b] !== undefined) for (const [v, w] of wts.weights[b]) SW[v].push([idx[b], w]);
  SW.forEach(l => { l.sort((a, b) => b[1] - a[1]); l.length = Math.min(4, l.length); if (!l.length) l.push([idx.head, 1]); const s = l.reduce((a, b) => a + b[1], 0); l.forEach(q => q[1] /= s); });
  const dom = v => names[SW[v][0][0]];
  root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(names.map(n => bones[n]));

  // ---- lichaamsdelen indelen ----
  const bodyF = obj.F.filter(f => f.g === 'body'), C = (f, k) => f.v.reduce((s, q) => s + X[q[0] * 3 + k], 0) / f.v.length;
  const hip = pos['upperleg01.L'].y, shoulder = pos['upperarm01.L'], elbow = pos['lowerarm01.L'], neckY = pos.neck01.y;
  const along = f => { const s = C(f, 0) < 0 ? -1 : 1, d = elbow.clone().sub(shoulder), p = new THREE.Vector3(C(f, 0) * s, C(f, 1), C(f, 2)).sub(shoulder); return p.dot(d) / d.lengthSq(); };
  const kind = f => {
    const b = dom(f.v[0][0]), y = C(f, 1), ax = Math.abs(C(f, 0)), rand = neckY - .012 - (C(f, 2) - pos.neck01.z) * .62 + Math.max(0, ax - .05) * .1; // halslijn: voor lager dan achter
    if (ax < .13 && y > rand) return ['head'];
    if (/^(wrist|finger|metacarpal|lowerarm)/.test(b)) return ['skin'];
    if (/^(upperarm|shoulder)/.test(b) || (Math.abs(C(f, 0)) > shoulder.x && y > hip + .25)) { const a = along(f); return a > .72 ? ['skin'] : a > .6 ? ['skin', 'shirt'] : ['shirt']; }
    if (/^(foot|toe)/.test(b) || y < .1) return ['sock'];
    if (/^(upperleg|lowerleg|pelvis)/.test(b) || y < hip + .09) return y < .2 ? ['jeans', 'sock'] : y > hip - .06 ? ['jeans', 'shirt'] : ['jeans'];
    if (/^(neck|head|jaw|tongue|special|levator|oculi|orbi|oris|risor|tempo|eye)/.test(b)) return ['head'];
    if (y > rand - .07 && ax < .2) return ['shirt', 'collar'];
    return y > hip + .05 ? ['shirt', ...(y < hip + .12 ? ['jeans'] : [])] : ['shirt', 'jeans'];
  };
  const parts = { skin: [], shirt: [], jeans: [], sock: [], head: [], collar: [] }; for (const f of bodyF) for (const k of kind(f)) parts[k].push(f);

  function build(F, { sub = 0, smoothN = 0, off = () => 0, uvk = 1, hem = 0, disp }) {
    // uniek per positie rekenen, daarna uv's splitsen
    let P = [], W = [], Q = []; const m = new Map(); const gv = i => { let k = m.get(i); if (k === undefined) { k = P.length; P.push(new THREE.Vector3(X[i * 3], X[i * 3 + 1], X[i * 3 + 2])); W.push(SW[i]); m.set(i, k); } return k; };
    for (const f of F) { const q = f.v.map(([v, t]) => ({ p: gv(v), u: [obj.vt[t * 2], obj.vt[t * 2 + 1]] })); if (q.length === 3) q.push({ ...q[2] }); Q.push(q); }
    const mixW = l => { const a = new Map(); for (const w of l) for (const [b, x] of w) a.set(b, (a.get(b) || 0) + x / l.length); const r = [...a].sort((p, q) => q[1] - p[1]).slice(0, 4), s = r.reduce((x, y) => x + y[1], 0); return r.map(([b, x]) => [b, x / s]); };
    for (let s = 0; s < sub; s++) { const e = new Map(), N = []; const md = (a, b) => { const k = a.p < b.p ? a.p * 1e6 + b.p : b.p * 1e6 + a.p; let p = e.get(k); if (p === undefined) { p = P.length; P.push(P[a.p].clone().lerp(P[b.p], .5)); W.push(mixW([W[a.p], W[b.p]])); e.set(k, p); } return { p, u: [(a.u[0] + b.u[0]) / 2, (a.u[1] + b.u[1]) / 2] }; };
      for (const q of Q) { const [a, b, c, d] = q, ab = md(a, b), bc = md(b, c), cd = md(c, d), da = md(d, a), o = { p: P.length, u: [(a.u[0] + b.u[0] + c.u[0] + d.u[0]) / 4, (a.u[1] + b.u[1] + c.u[1] + d.u[1]) / 4] }; P.push(P[a.p].clone().add(P[b.p]).add(P[c.p]).add(P[d.p]).multiplyScalar(.25)); W.push(mixW(q.map(z => W[z.p]))); N.push([a, ab, o, da], [ab, b, bc, o], [o, bc, c, cd], [da, o, cd, d]); } Q = N; }
    const nb = P.map(() => new Set()), cnt = new Map(); for (const q of Q) for (let i = 0; i < 4; i++) { const a = q[i].p, b = q[(i + 1) % 4].p; if (a === b) continue; nb[a].add(b); nb[b].add(a); const k = Math.min(a, b) * 1e6 + Math.max(a, b); cnt.set(k, (cnt.get(k) || 0) + 1); }
    const border = new Set(); for (const [k, n] of cnt) if (n === 1) { border.add(Math.floor(k / 1e6)); border.add(k % 1e6); }
    for (let s = 0; s < smoothN; s++) P = P.map((p, i) => { const l = [...nb[i]].filter(j => !border.has(i) || border.has(j)); if (!l.length) return p; const c = new THREE.Vector3(); for (const j of l) c.add(P[j]); return p.clone().lerp(c.multiplyScalar(1 / l.length), .5); });
    for (let s = 0; s < (hem ? 24 : 0); s++) { const N2 = new Map(); for (const i of border) { const l = [...nb[i]].filter(j => border.has(j) && cnt.get(Math.min(i, j) * 1e6 + Math.max(i, j)) === 1); if (l.length) { const c = new THREE.Vector3(); l.forEach(j => c.add(P[j])); N2.set(i, P[i].clone().lerp(c.multiplyScalar(1 / l.length), .6)); } } for (const [i, p] of N2) P[i] = p; if (s % 4 === 3) P = P.map((p, i) => { if (border.has(i) || ![...nb[i]].some(j => border.has(j))) return p; const c = new THREE.Vector3(); nb[i].forEach(j => c.add(P[j])); return p.clone().lerp(c.multiplyScalar(1 / nb[i].size), .6); }); }
    const normals = () => { const n = P.map(() => new THREE.Vector3()), a = new THREE.Vector3(), b = new THREE.Vector3(); for (const q of Q) { a.subVectors(P[q[2].p], P[q[0].p]); b.subVectors(P[q[3].p], P[q[1].p]); a.cross(b); for (let i = 0; i < 4; i++) n[q[i].p].add(a); } return n.map(v => v.normalize()); };
    let N = normals(); const rest = P.map(p => p.clone()); P = P.map((p, i) => p.clone().addScaledVector(N[i], off(p, W[i], N[i]) + (disp ? disp(p, N[i]) : 0))); N = normals();
    const o = { p: [], n: [], u: [], si: [], sw: [], r: [], I: [] }, vm = new Map(); const put = (p, u, P2 = P[p], N2 = N[p], tag = '') => { const k = tag + p + ',' + u[0].toFixed(4) + ',' + u[1].toFixed(4); let i = vm.get(k); if (i === undefined) { i = o.p.length / 3; vm.set(k, i); o.p.push(P2.x, P2.y, P2.z); o.n.push(N2.x, N2.y, N2.z); o.u.push(u[0] * uvk, u[1] * uvk); o.r.push(rest[p].x, rest[p].y, rest[p].z); for (let j = 0; j < 4; j++) { o.si.push(W[p][j]?.[0] || 0); o.sw.push(W[p][j]?.[1] || 0); } } return i; };
    for (const q of Q) { const i = q.map(z => put(z.p, z.u)); o.I.push(i[0], i[1], i[2]); if (q[2].p !== q[3].p) o.I.push(i[0], i[2], i[3]); if (hem) for (let e = 0; e < 4; e++) { const a = q[e], b = q[(e + 1) % 4]; if (a.p === b.p || cnt.get(Math.min(a.p, b.p) * 1e6 + Math.max(a.p, b.p)) !== 1) continue; const inn = z => put(z.p, z.u, P[z.p].clone().addScaledVector(N[z.p], -hem), N[z.p], 'h'); const A = inn(a), B = inn(b); o.I.push(i[e], A, i[(e + 1) % 4], A, B, i[(e + 1) % 4]); } }
    const g = new THREE.BufferGeometry(), S = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); S('position', o.p, 3); S('normal', o.n, 3); S('uv', o.u, 2); S('rest', o.r, 3); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(o.si, 4)); S('skinWeight', o.sw, 4); g.setIndex(o.I); return g;
  }
  const wr = (p, a, b, c) => Math.sin(p.x * a + Math.sin(p.y * 13) * 1.6) * Math.sin(p.y * b + p.x * 9 + Math.sin(p.z * 17)) * Math.cos(p.z * c + p.y * 5);

  const meshes = [], B = bodyMats(), all = [];
  const add = (g, m, o = {}) => { bakeify(m, 'HAL', 'P', eigenU); const s = new THREE.SkinnedMesh(g, m); s.bind(skeleton, new THREE.Matrix4()); s.frustumCulled = false; s.receiveShadow = true; s.layers.enable(2); root.add(s); all.push(m); meshes.push(s); Object.assign(s, o); return s; };
  // huid: subtiele vlekken en poriën; lippen, wenkbrauwen en baardschaduw op basis van positie
  const eyeL = new THREE.Vector3(), n2 = ex.length / 6; for (let i = 0; i < ex.length; i += 3) if (ex[i] > 0) eyeL.add(new THREE.Vector3(ex[i], ex[i + 1], ex[i + 2])); eyeL.multiplyScalar(1 / n2);
  const mouth = new THREE.Vector3(); { let n = 0; for (const b of ['oris05', 'oris01']) { mouth.add(J(skel.bones[b].tail)); n++; } mouth.multiplyScalar(1 / n); mouth.x = 0; }
  function skinMat() {
    const m = new THREE.MeshPhysicalMaterial({ color: 0xc79c86, roughness: .54, specularIntensity: .7, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color(.5, .2, .13), side: THREE.DoubleSide }); bakeify(m, 'HAL', 'P', eigenU); const base = m.onBeforeCompile;
    m.userData.skin = true; m.userData.fix = () => { m.onBeforeCompile = s => { base(s); s.uniforms.eL = { value: eyeL }; s.uniforms.mo = { value: mouth };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rest;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vR; uniform vec3 eL,mo; float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <map_fragment>', `float q1=vn(vR*60.),q2=vn(vR*260.),q3=vn(vR*1500.); diffuseColor.rgb*=mix(vec3(.9,.8,.77),vec3(1.06,1.04,1.02),q1*.6+q2*.4); diffuseColor.rgb*=.93+.12*q3;
 vec3 r=vec3(abs(vR.x),vR.yz); if(r.y>eL.y-.2){ vec2 b=r.xy-eL.xy; float by=b.y-.0215+b.x*b.x*9.-b.x*.08; float br=smoothstep(.0052,.0015,abs(by))*smoothstep(-.026,-.018,b.x)*smoothstep(.029,.014,b.x)*step(eL.z-.03,r.z); br*=.55+.45*vn(vec3(vR.x*900.+vR.y*700.,vR.y*260.,3.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.02,.012),br*.9);
  vec2 l=(vR.xy-mo.xy)/vec2(.026,.0085); float li=smoothstep(1.1,.6,length(l))*step(eL.z-.03,r.z); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.13,.11),li*.62);
  float hl=eL.y+.066-smoothstep(-.03,-.07,r.z-eL.z)*.045-smoothstep(-.095,-.125,r.z-eL.z)*.08; float hh=smoothstep(-.012,.012,r.y-hl+(vn(vR*420.)-.5)*.012)*step(r.z,eL.z+.04)*(1.-smoothstep(.0,.004,r.x-.079)*step(r.y,eL.y+.02)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.013,.008),hh*.93);
  float ba=smoothstep(.0,-.03,vR.y-mo.y-.022)*smoothstep(-.095,-.06,vR.y-mo.y)*smoothstep(eL.z-.09,eL.z-.05,r.z); diffuseColor.rgb*=1.-ba*(.22+.18*q3)*(1.-li); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 { float e=.0006; float a=vn(vR*700.)+.6*vn(vR*1500.); vec3 gr=vec3(vn((vR+vec3(e,0,0))*700.)+.6*vn((vR+vec3(e,0,0))*1500.)-a,vn((vR+vec3(0,e,0))*700.)+.6*vn((vR+vec3(0,e,0))*1500.)-a,vn((vR+vec3(0,0,e))*700.)+.6*vn((vR+vec3(0,0,e))*1500.)-a); normal=normalize(normal-(gr-normal*dot(gr,normal))*.16); }`); };
      m.customProgramCacheKey = () => 'huid'; }; return m;
  }
  const sk = skinMat(), addSkin = g => { const s = add(g, sk); sk.userData.fix(); return s; };
  addSkin(build([...parts.skin, ...parts.collar], { sub: 1, smoothN: 1 }));
  add(build(parts.shirt, { sub: 1, smoothN: 9, uvk: 2.4 / .35, hem: .006, off: p => .011 + .016 * smooth(hip + .34, hip + .05, p.y) + .009 * smooth(shoulder.x + .04, shoulder.x + .16, Math.abs(p.x)), disp: p => .009 * wr(p, 17, 27, 21) * (1.25 - smooth(hip, hip + .42, p.y)) + .0025 * wr(p, 47, 61, 41) }), Object.assign(B.shirt, { side: THREE.DoubleSide }));
  add(build(parts.jeans, { sub: 1, smoothN: 16, uvk: 2.4 / .22, hem: .006, off: p => .012 + .022 * smooth(hip - .05, .25, p.y), disp: p => .009 * wr(p, 23, 37, 29) * (smooth(.45, .08, p.y) + .55 * smooth(.1, 0, Math.abs(p.y - .5))) + .0015 * wr(p, 57, 43, 51) }), Object.assign(B.jeans, { side: THREE.DoubleSide }));
  add(build(parts.sock, { sub: 1, smoothN: 46, uvk: 2.4 / .12, off: p => .011 }), B.sock);
  const headMeshes = [addSkin(build(parts.head, { sub: 1, smoothN: 1 }))];
  // kort haar: schil over de schedel
  const top = eyeL.y, hairF = parts.head.filter(f => { const y = C(f, 1), z = C(f, 2) - eyeL.z, x = Math.abs(C(f, 0)); return /^(head|neck|tempo|special|oculi)/.test(dom(f.v[0][0])) && y > top + .07 - smooth(-.035, -.07, z) * .035 - smooth(-.1, -.13, z) * .085; });
  const hm = new THREE.MeshStandardMaterial({ color: 0x1b120c, roughness: .62, side: THREE.DoubleSide }); { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#8080ff'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { const v = 128 + (rnd() - .5) * 170; g.strokeStyle = `rgba(${v},${128 + (rnd() - .5) * 60},225,.5)`; g.beginPath(); const x = rnd() * 512, y = rnd() * 512; g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 9, y + 26); g.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; hm.normalMap = t; hm.normalScale.set(1.6, 1.6); }
  headMeshes.push(add(build(hairF, { sub: 2, smoothN: 3, uvk: 9, hem: .012, off: p => .002 + .013 * smooth(top + .035, top + .1, p.y), disp: p => .0013 * Math.sin(p.x * 210 + p.z * 90 + Math.sin(p.y * 80) * 2) * Math.sin(p.z * 170 + p.y * 110) + .0008 * Math.sin(p.x * 520 + p.z * 340) }), hm));
  { // ogen
    const P = [], N = [], U = [], I = [], m = new Map(); for (const f of eyeObj.F) { if (f.v.every(([, t]) => eyeObj.vt[t * 2] > .86 && eyeObj.vt[t * 2 + 1] < .14)) continue; /* doorzichtig hoornvlies */ const i = f.v.map(([v, t]) => { const k = v + '/' + t; let j = m.get(k); if (j === undefined) { j = P.length / 3; m.set(k, j); P.push(ex[v * 3], ex[v * 3 + 1], ex[v * 3 + 2]); U.push(eyeObj.vt[t * 2], eyeObj.vt[t * 2 + 1]); } return j; }); for (let k = 2; k < i.length; k++) I.push(i[0], i[k - 1], i[k]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const n = P.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = idx.head; sw[i * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); eyeTex.colorSpace = THREE.SRGBColorSpace; headMeshes.push(add(g, new THREE.MeshStandardMaterial({ map: eyeTex, roughness: .08 })));
  }
  { const G = meshes.map(m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', m.geometry.attributes.position.clone()); g.setIndex(m.geometry.index.clone()); return g; }), bvh = new MeshBVH(mergeGeometries(G)), r = new THREE.Ray(), n = new THREE.Vector3(), K = 18;
    for (const m of meshes) { const p = m.geometry.attributes.position, q = m.geometry.attributes.normal, ao = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(q, i); let s = 0; for (let k = 0; k < K; k++) { const y = 1 - 2 * (k + .5) / K, a = k * 2.39996 + i, c = Math.sqrt(1 - y * y); r.direction.set(c * Math.cos(a), y, c * Math.sin(a)).multiplyScalar(.98).add(n).normalize(); r.origin.fromBufferAttribute(p, i).addScaledVector(n, .006); const h = bvh.raycastFirst(r, THREE.DoubleSide, 0, .35); if (h) s += 1 - h.distance / .35; } ao[i] = Math.max(.08, 1 - s / K * 1.05); } m.geometry.setAttribute('ao', new THREE.BufferAttribute(ao, 1)); } }
  headMeshes.forEach(m => m.visible = false);
  for (const m of all) { m.envMap = world.env.HAL.e; m.envMapIntensity = .9; }

  // ---- houding ----
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), XA = new THREE.Vector3(1, 0, 0), ZA = new THREE.Vector3(0, 0, 1), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  const restA = {}; for (const s of ['L', 'R']) restA[s] = { u: pos['lowerarm01.' + s].clone().sub(pos['upperarm01.' + s]).normalize(), l: pos['wrist.' + s].clone().sub(pos['lowerarm01.' + s]).normalize() };
  const rx = (n, a) => bones[n].quaternion.setFromAxisAngle(XA, a), ankle0 = pos['foot.L'].y;
  let crouchS = 0, zitS = 0;
  function pose(ph, g, cr, t) {
    for (const [s, sg, p] of [['L', 1, ph], ['R', -1, ph + Math.PI]]) {
      const sw = Math.sin(p) * g, lift = Math.max(0, Math.cos(p)) * g; const hipA = -sw * .42 - .05 * g - cr * 1.15, knee = lift * .75 + .08 * g + cr * 1.95 + .03; bones['upperleg01.' + s].quaternion.setFromAxisAngle(XA, hipA).multiply(q1.setFromAxisAngle(ZA, -sg * .07)); rx('lowerleg01.' + s, knee); rx('foot.' + s, -(hipA + knee) + (-sw * .18 + Math.max(0, -sw) * .5 * g) - .0);
      v1.set(sg * .16, -1, .05 + cr * .35).normalize(); q1.setFromUnitVectors(restA[s].u, v1); q2.setFromAxisAngle(XA, sw * .38 + Math.sin(t * .9 + sg) * .008); bones['upperarm01.' + s].quaternion.copy(q2.multiply(q1));
      // onderarm licht gebogen, t.o.v. bovenarm
      const inv = q1.clone().invert(); v2.set(-sg * .05, -1, .3 + cr * .5 + Math.max(0, -sw) * .3).normalize().applyQuaternion(inv); bones['lowerarm01.' + s].quaternion.setFromUnitVectors(restA[s].l, v2);
      for (let f = 2; f <= 5; f++) for (let k = 1; k <= 3; k++) { const b = `finger${f}-${k}.${s}`; const d = pos[`finger${f}-3.${s}`].clone().sub(pos[`finger${f}-1.${s}`]).normalize(), side = pos['finger2-1.' + s].clone().sub(pos['finger5-1.' + s]).normalize(); side.addScaledVector(d, -side.dot(d)).normalize(); bones[b].quaternion.setFromAxisAngle(side, -sg * (.07 + f * .02 + k * .02)); }
    }
    if (zitS > .002) for (const [s, sg] of [['L', 1], ['R', -1]]) { // zittend: bovenbenen vooruit, handen op de knieën
      const k = zitS, mix = (n, a, b = 0) => { q1.setFromAxisAngle(XA, a); if (b) q1.multiply(q2.setFromAxisAngle(ZA, b)); bones[n].quaternion.slerp(q1, k); }; mix('upperleg01.' + s, -1.5, -sg * .1); mix('lowerleg01.' + s, 1.45); mix('foot.' + s, .05);
      v1.set(sg * .1, -1, .42).normalize(); q1.setFromUnitVectors(restA[s].u, v1); bones['upperarm01.' + s].quaternion.slerp(q1, k); v2.set(-sg * .12, -.45, 1).normalize().applyQuaternion(q1.clone().invert()); q2.setFromUnitVectors(restA[s].l, v2); bones['lowerarm01.' + s].quaternion.slerp(q2, k);
    }
    rx('spine05', .02 + cr * .25); rx('spine03', cr * .15); rx('neck01', -.02 - cr * .2); bones.spine02.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.sin(ph) * .06 * g);
  }
  // ---- zonschaduw van de speler ----
  const rt = new THREE.WebGLRenderTarget(640, 640, { depthTexture: new THREE.DepthTexture(640, 640, THREE.UnsignedIntType) }), cam = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, .1, 7), over = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); cam.layers.set(2); shared.pShadow.value = rt.depthTexture;
  const cube = new Float32Array(18); let pl_y = 0; let room = '';
  return {
    root, bones, meshes,
    head(v) { headMeshes.forEach(m => m.visible = v); },
    update(dt, pl) {
      crouchS = pl.crouch; zitS = pl.zitT || 0; const lig = pl.zit?.plat || pl.ligt; pl.ligt = pl.zit?.plat || (pl.ligt && zitS > .05); root.visible = !lig; pose(pl.phase, pl.gait, crouchS, performance.now() / 1000); const a = pl.bodyYaw, back = .13 + .1 * crouchS; root.rotation.y = a + Math.PI; pl_y = pl.pos.y; root.position.set(pl.pos.x + Math.sin(a) * back, pl.pos.y, pl.pos.z + Math.cos(a) * back); root.updateMatrixWorld(true);
      let m = 9; for (const s of ['L', 'R']) m = Math.min(m, v1.setFromMatrixPosition(bones['foot.' + s].matrixWorld).y); root.position.y = pl.pos.y + ankle0 - (m - pl.pos.y); if (zitS > .002) { const h = v1.setFromMatrixPosition(bones['upperleg01.L'].matrixWorld).y - pl.pos.y; pl.zitLijf = pl.zit ? pl.zit.h : pl.zitLijf; root.position.y += ((pl.zitLijf + .1 - h) - root.position.y) * zitS; } root.updateMatrixWorld(true);
      const S = shared.pSph.value, set = (i, b, r, dy = 0) => { v1.setFromMatrixPosition(bones[b].matrixWorld); S[i].set(v1.x, v1.y + dy, v1.z, r); }; set(0, 'toe2-1.L', .062, .02); set(1, 'toe2-1.R', .062, .02); set(2, 'spine05', .17); set(3, 'lowerleg01.L', .1);
    },
    light() {
const p = root.position, y = pl_y + 1.05, r = world.lichtOp(p.x, y, p.z, cube, roomAt(p.x, y, p.z)); for (let i = 0; i < 6; i++) eigenU.cube.value[i].set(cube[i * 3], cube[i * 3 + 1], cube[i * 3 + 2]); neemOver(eigenU, roomU[r]);
      if (r !== room) { room = r; for (const m of all) m.envMap = world.env[r].e; }
    },
    shadow(renderer) {
      const c = v1.set(root.position.x, pl_y + .9, root.position.z); cam.position.copy(c).addScaledVector(SUN, 3); cam.lookAt(c); cam.updateMatrixWorld(); shared.pShadowM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const h = headMeshes[0].visible; this.head(true); shared.pOn.value = 0; scene.overrideMaterial = over; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); scene.overrideMaterial = null; this.head(h); shared.pOn.value = 1; renderer.setRenderTarget(null);
    },
  };
}

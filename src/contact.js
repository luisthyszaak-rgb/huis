// Contactschaduw onder losse voorwerpen: per voorwerp een kaartje van wat er vlak boven de vloer zit, getekend in één keer.
import * as THREE from 'three';
const C = 48, NX = 21, A = C * NX;
export function maakContact(ding) {
  const L = ding.filter(d => d.act.type === 'los' && !d.act.hangt), n = L.length, tex = new Uint8Array(A * A * 4).fill(255), veld = new Float32Array(C * C), tmp = new Float32Array(C * C), P = new Float32Array((n + 1) * 12), U = new Float32Array((n + 1) * 8), I = [];
  const schrijf = k => { const cx = k % NX * C, cy = (k / NX | 0) * C; for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const q = ((cy + y) * A + cx + x) * 4, rand = Math.min(x, y, C - 1 - x, C - 1 - y) / 5, v = 255 * (1 - .8 * Math.min(1, veld[y * C + x]) * Math.min(1, rand)); tex[q] = tex[q + 1] = tex[q + 2] = v; } };
  const uv = (i, k) => { const u = (k % NX * C + .5) / A, v = ((k / NX | 0) * C + .5) / A, s = (C - 1) / A; U.set([u, v, u + s, v, u + s, v + s, u, v + s], i * 8); };
  // algemene ronde vlek voor gekantelde voorwerpen
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) veld[y * C + x] = .75 * Math.exp(-(((x - C / 2) ** 2 + (y - C / 2) ** 2) / (C * C * .045))); schrijf(n);
  L.forEach((d, i) => {
    d.ci = i; const b = d.box, groot = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), m = Math.min(.14, .02 + groot * .18), w = b.max.x - b.min.x + 2 * m, l = b.max.z - b.min.z + 2 * m; d.contact = { x0: b.min.x - m, z0: b.min.z - m, w, l, y: b.min.y }; veld.fill(0); const sig = Math.min(.09, .012 + groot * .12);
    for (const me of d.meshes) { const p = me.geometry.attributes.position.array, q = me.geometry.index.array, stap = Math.max(1, q.length / 3 / 9000 | 0); for (let t = 0; t < q.length; t += 3 * stap) { const a = q[t] * 3, e = q[t + 1] * 3, c = q[t + 2] * 3; if (Math.min(p[a + 1], p[e + 1], p[c + 1]) > b.min.y + sig * 4) continue; const gr = Math.max(Math.hypot(p[a] - p[e], p[a + 2] - p[e + 2]) / w, Math.hypot(p[a] - p[c], p[a + 2] - p[c + 2]) / l) * C, N = Math.min(40, Math.ceil(gr * 1.6) + 1); for (let u = 0; u <= N; u++) for (let v = 0; v <= N - u; v++) { const s = u / N, r = v / N, o = 1 - s - r, X = ((p[a] * o + p[e] * s + p[c] * r) - d.contact.x0) / w * C | 0, Z = ((p[a + 2] * o + p[e + 2] * s + p[c + 2] * r) - d.contact.z0) / l * C | 0, h = p[a + 1] * o + p[e + 1] * s + p[c + 1] * r - b.min.y, k = Z * C + X; if (k >= 0 && k < C * C) veld[k] = Math.max(veld[k], Math.exp(-h / sig)); } } }
    for (let it = 0; it < 3; it++) { for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { let s = 0, c = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= C || Y >= C) continue; s += veld[Y * C + X]; c++; } tmp[y * C + x] = s / c; } veld.set(tmp); }
    schrijf(i); uv(i, i); I.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
  });
  const t = new THREE.DataTexture(tex, A, A); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(P, 3), ua = new THREE.BufferAttribute(U, 2); pa.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('uv', ua); g.setIndex(I);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, uniforms: { t: { value: t } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,v).rgb,1.); }' })); mesh.frustumCulled = false; mesh.renderOrder = 1;
  const v = new THREE.Vector3();
  // M = verplaatsing t.o.v. de beginstand; y = hoogte van de ondergrond
  function zet(d, M, y, rond = false, zicht = true) {
    const i = d.ci, c = d.contact; if (i === undefined) return; if (!zicht) { P.fill(0, i * 12, i * 12 + 12); pa.needsUpdate = true; return; } if (d.rond !== rond) { d.rond = rond; uv(i, rond ? n : i); ua.needsUpdate = true; }
    const r = Math.hypot(c.w, c.l) * .5; let mx, mz; if (rond) { v.copy(d.box.getCenter(v)).applyMatrix4(M); mx = v.x; mz = v.z; }
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([a, b], k) => { if (rond) v.set(mx + (a - .5) * r, 0, mz + (b - .5) * r); else { v.set(c.x0 + a * c.w, c.y, c.z0 + b * c.l); if (M) v.applyMatrix4(M); } P[i * 12 + k * 3] = v.x; P[i * 12 + k * 3 + 1] = y; P[i * 12 + k * 3 + 2] = v.z; }); pa.needsUpdate = true;
  }
  for (const d of L) zet(d, null, d.contact.y + (d.act.groot ? .013 : .002));
  return { mesh, zet };
}

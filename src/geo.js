// Geometrie-hulpjes: vlakken met lightmap, 'loften', tesselatie. Zelfde uitkomst in bake en game.
import * as THREE from 'three';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function chartQuads(c) {
  const snap = (a, m) => [...new Set(a.map(v => +Math.min(m, Math.max(0, v)).toFixed(4)))].sort((p, q) => p - q);
  const X = snap([0, c.w, ...c.holes.flatMap(q => [q[0], q[1]])], c.w), Y = snap([0, c.h, ...c.holes.flatMap(q => [q[2], q[3]])], c.h), o = [];
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) {
    const mx = (X[i] + X[i + 1]) / 2, my = (Y[j] + Y[j + 1]) / 2;
    if (!c.holes.some(q => mx > q[0] && mx < q[1] && my > q[2] && my < q[3])) o.push([X[i], X[i + 1], Y[j], Y[j + 1]]);
  }
  return o;
}
export function packCharts(charts) {
  const AW = 2048; let x = 0, y = 0, row = 0;
  for (const c of [...charts].sort((a, b) => b.ny - a.ny)) {
    const w = c.nx + 3, h = c.ny + 3;
    if (x + w > AW) { x = 0; y += row; row = 0; }
    c.ax = x + 1; c.ay = y + 1; x += w; row = Math.max(row, h);
  }
  return [AW, y + row];
}
export function chartMeshes(charts, [AW, AH]) {
  const G = new Map();
  for (const c of charts) {
    const k = c.room + c.mat.uuid;
    if (!G.has(k)) G.set(k, { room: c.room, mat: c.mat, p: [], n: [], uv: [], b: [], i: [] });
    const g = G.get(k), s = c.mat.userData.size, sg = c.u.x + c.u.z < 0 ? -1 : 1;
    for (const [x0, x1, y0, y1] of chartQuads(c)) {
      const b = g.p.length / 3;
      for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
        g.p.push(c.o.x + c.u.x * x + c.v.x * y, c.o.y + c.u.y * x + c.v.y * y, c.o.z + c.u.z * x + c.v.z * y);
        g.n.push(c.n.x, c.n.y, c.n.z); g.uv.push((c.uo * sg + x) / s, (c.vo + y) / s);
        g.b.push((c.ax + .5 + x / c.w * (c.nx - 1)) / AW, (c.ay + .5 + y / c.h * (c.ny - 1)) / AH);
      }
      g.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  return [...G.values()].map(g => {
    const q = new THREE.BufferGeometry(), A = (n, a, s) => q.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    A('position', g.p, 3); A('normal', g.n, 3); A('uv', g.uv, 2); A('bakeUv', g.b, 2); q.setIndex(g.i);
    return { mesh: new THREE.Mesh(q, g.mat), room: g.room };
  });
}

// Ringen [halfX, halfZ, y, macht, zOffset] aan elkaar verbinden: bad, wastafel, toilet.
export function loft(rings, N = 56) {
  const P = [], I = [], uv = [];
  rings.forEach(([a, b, y, n = 2, zo = 0], k) => {
    for (let i = 0; i <= N; i++) {
      const t = i / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      P.push(a * Math.sign(c) * Math.abs(c) ** (2 / n), y, b * Math.sign(s) * Math.abs(s) ** (2 / n) + zo); uv.push(i / N * 3, k / 6);
      if (k && i < N) { const q = k * (N + 1) + i; I.push(q - N - 1, q, q - N, q, q + 1, q - N); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let k = 0; k < rings.length; k++) { const a = k * (N + 1), b = a + N, s = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, s.x, s.y, s.z); n.setXYZ(b, s.x, s.y, s.z); }
  return g;
}

// Doek met een voor- en achterkant, elk met eigen licht.
export function twoSided(g, through = 0, d = .0012) {
  const n = g.attributes.position.count, N = g.attributes.normal, I = Array.from(g.index.array), o = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k], s = a.itemSize, v = new Float32Array(n * s * 2); for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) for (const b of [0, 1]) { let x = a.getComponent(i, c); if (k === 'position') x += N.getComponent(i, c) * (b ? -d : d); if (k === 'normal' && b) x = -x; v[(i + b * n) * s + c] = x; } o.setAttribute(k, new THREE.BufferAttribute(v, s)); }
  const J = []; for (let i = 0; i < I.length; i += 3) J.push(I[i] + n, I[i + 2] + n, I[i + 1] + n); o.setIndex([...I, ...J]); o.userData.doek = through; return o;
}

// Splitst lange zijden zodat licht per vertex fijn genoeg is; per zijde beslist, dus zonder kieren.
export function tessellate(geo, mat4, max) {
  const A = ['position', 'normal', 'uv'].filter(n => geo.attributes[n]).map(n => {
    const a = geo.attributes[n], o = []; for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) o.push(a.getComponent(i, k)); return { n, s: a.itemSize, o };
  });
  const P = A[0].o, e = mat4.elements, sc = Math.hypot(e[0], e[1], e[2]);
  let I = geo.index ? Array.from(geo.index.array) : [...Array(geo.attributes.position.count).keys()];
  for (let it = 0; it < 9; it++) {
    const mid = new Map(), O = []; let split = false;
    const md = (a, b) => {
      if (Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) * sc <= max) return -1;
      const k = a < b ? a * 4194304 + b : b * 4194304 + a; let m = mid.get(k);
      if (m === undefined) { m = P.length / 3; for (const t of A) for (let c = 0; c < t.s; c++) t.o.push((t.o[a * t.s + c] + t.o[b * t.s + c]) / 2); mid.set(k, m); }
      return m;
    };
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i], b = I[i + 1], c = I[i + 2], x = md(a, b), y = md(b, c), z = md(c, a), k = (x >= 0) + (y >= 0) * 2 + (z >= 0) * 4;
      if (k) split = true;
      if (k === 0) O.push(a, b, c); else if (k === 7) O.push(a, x, z, x, b, y, z, y, c, x, y, z);
      else if (k === 1) O.push(a, x, c, x, b, c); else if (k === 2) O.push(b, y, a, y, c, a); else if (k === 4) O.push(c, z, b, z, a, b);
      else if (k === 3) O.push(x, b, y, a, x, y, a, y, c); else if (k === 6) O.push(y, c, z, b, y, z, b, z, a); else O.push(a, x, z, c, z, x, c, x, b);
    }
    I = O; if (!split) break;
  }
  const g = new THREE.BufferGeometry(); for (const t of A) g.setAttribute(t.n, new THREE.Float32BufferAttribute(t.o, t.s));
  g.setIndex(I); if (!g.attributes.normal) g.computeVertexNormals(); return g;
}
export function prepareItems(items) {
  const uit = [], n = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0);
  for (const it of items) {
    const m = it.mesh, mt = m.material; m.updateMatrixWorld(true);
    it.bron = it; it.heavy = m.geometry.attributes.position.count > 15000;
    it.geo = tessellate(m.geometry, m.matrixWorld, it.heavy || m.geometry.userData.doek !== undefined ? 9 : it.tess);
    it.glass = !!(mt.transmission > 0 || (mt.transparent && !mt.alphaTest && mt.opacity < .95) || /glass/i.test(mt.name));
    if (!it.act?.deur) { uit.push(it); continue; }
    // een deurblad hoort aan elke kant bij een andere kamer: driehoeken splitsen op richting
    const I = it.geo.index.array, p = it.geo.attributes.position, G = [[], []], { sides, nas, kant } = it.act;
    for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(p, I[i]).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(p, I[i + 1]).applyMatrix4(m.matrixWorld).sub(a); c.fromBufferAttribute(p, I[i + 2]).applyMatrix4(m.matrixWorld).sub(a); n.crossVectors(b, c).normalize(); const v = n.getComponent(nas); G[v < -.3 ? 0 : v > .3 ? 1 : sides.indexOf(kant)].push(I[i], I[i + 1], I[i + 2]); }
    G.forEach((L, k) => {
      if (!L.length) return; const map = new Map(), J = L.map(v => { if (!map.has(v)) map.set(v, map.size); return map.get(v); }), g = new THREE.BufferGeometry(), keys = [...map.keys()];
      for (const t in it.geo.attributes) { const q = it.geo.attributes[t], o = new Float32Array(keys.length * q.itemSize); keys.forEach((v, i) => { for (let e = 0; e < q.itemSize; e++) o[i * q.itemSize + e] = q.getComponent(v, e); }); g.setAttribute(t, new THREE.BufferAttribute(o, q.itemSize)); }
      g.setIndex(J); uit.push({ ...it, room: sides[k], geo: g });
    });
  }
  return uit;
}

// Doos met afgeschuinde rand en vloeiende normalen: 44 driehoeken, ziet eruit als een afgeronde kant.
export function bevelBox(w, h, d, r) {
  const H = [w / 2, h / 2, d / 2], P = [], N = [], I = [], id = {};
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const t of [-1, 1]) for (const u of [-1, 1]) {
    const b = (a + 1) % 3, c = (a + 2) % 3, p = [0, 0, 0], n = [0, 0, 0]; p[a] = s * H[a]; p[b] = t * (H[b] - r); p[c] = u * (H[c] - r); n[a] = s;
    id[[a, s, t, u]] = P.length / 3; P.push(...p); N.push(...n);
  }
  const tri = (a, b, c) => { // juiste draairichting: normaal van het midden af
    const g = i => V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), A = g(a), n = g(b).sub(A).cross(g(c).sub(A)), m = V(0, 0, 0); for (const i of [a, b, c]) m.add(V(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]));
    n.dot(m) > 0 ? I.push(a, b, c) : I.push(a, c, b);
  };
  const quad = (a, b, c, e) => { tri(a, b, c); tri(a, c, e); };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3;
    for (const s of [-1, 1]) { quad(id[[a, s, -1, -1]], id[[a, s, 1, -1]], id[[a, s, 1, 1]], id[[a, s, -1, 1]]);
      for (const t of [-1, 1]) quad(id[[a, s, t, -1]], id[[a, s, t, 1]], id[[b, t, 1, s]], id[[b, t, -1, s]]); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id[[0, x, y, z]], id[[1, y, z, x]], id[[2, z, x, y]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}

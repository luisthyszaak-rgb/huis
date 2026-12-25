// Pathtracer voor het vaste licht. Elke worker pakt blokjes 'ontvangers' (lightmap-texels, vertices, meetpunten).
let S; const st = new Int32Array(128), hit = { t: 0, i: -1, back: false, u: 0, v: 0, x: 0, y: 0, z: 0 };
// zelf = nummer van het bewegende voorwerp waar de straal vertrekt; andere bewegende voorwerpen tellen niet mee
function trace(ox, oy, oz, dx, dy, dz, tmax, any, zelf) {
  const { nb, ni, tp, order, td } = S, ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let sp = 0, best = tmax, bi = -1, bk = false; st[sp++] = 0;
  while (sp) {
    const n = st[--sp], o = n * 6; let a = (nb[o] - ox) * ix, b = (nb[o + 3] - ox) * ix, lo = a < b ? a : b, hi = a < b ? b : a; a = (nb[o + 1] - oy) * iy; b = (nb[o + 4] - oy) * iy; lo = Math.max(lo, a < b ? a : b); hi = Math.min(hi, a < b ? b : a); a = (nb[o + 2] - oz) * iz; b = (nb[o + 5] - oz) * iz; lo = Math.max(lo, a < b ? a : b); hi = Math.min(hi, a < b ? b : a);
    if (hi < 0 || lo > hi * 1.0000004 || lo > best) continue; const c = ni[n * 2 + 1];
    if (c === 0) { const L = ni[n * 2], R = L + 1, lm = (nb[L * 6] + nb[L * 6 + 3] - nb[R * 6] - nb[R * 6 + 3]) * dx + (nb[L * 6 + 1] + nb[L * 6 + 4] - nb[R * 6 + 1] - nb[R * 6 + 4]) * dy + (nb[L * 6 + 2] + nb[L * 6 + 5] - nb[R * 6 + 2] - nb[R * 6 + 5]) * dz; if (lm < 0) { st[sp++] = R; st[sp++] = L; } else { st[sp++] = L; st[sp++] = R; } continue; }
    const f = ni[n * 2]; for (let k = f; k < f + c; k++) {
      const t = order[k]; if (td[t] !== 0 && td[t] !== zelf) continue;
      const q = t * 9, e1x = tp[q + 3], e1y = tp[q + 4], e1z = tp[q + 5], e2x = tp[q + 6], e2y = tp[q + 7], e2z = tp[q + 8], px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-14 && det < 1e-14) continue;
      const iv = 1 / det, tx = ox - tp[q], ty = oy - tp[q + 1], tz = oz - tp[q + 2], u = (tx * px + ty * py + tz * pz) * iv; if (u < -1e-6 || u > 1.000001) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * iv; if (v < -1e-6 || u + v > 1.000001) continue;
      const d = (e2x * qx + e2y * qy + e2z * qz) * iv; if (d > 1e-5 && d < best) { if (any) return true; best = d; bi = t; bk = det < 0; hit.u = u; hit.v = v; }
    }
  }
  if (any) return false; hit.t = best; hit.i = bi; hit.back = bk; return bi >= 0;
}
const sky = (dx, dy, dz) => { const { skyD, SW, SH, rot } = S; let u = (Math.atan2(dz, dx) - rot) / (2 * Math.PI) + .5; u -= Math.floor(u); return skyD[Math.min(SH - 1, (.5 - Math.asin(Math.max(-1, Math.min(1, dy))) / Math.PI) * SH | 0) * SW + Math.min(SW - 1, u * SW | 0)]; };
const c3 = [0, 0, 0];
function radiosity(E, o, mij) { // E * albedo op het geraakte punt uit de vorige ronde, kanalen gezien vanuit kamer 'mij'
  const { tr, ch, alb, tm } = S, i = hit.i, c = tr[i * 3 + 1]; if (tr[i * 3] === -1) { o[0] = o[1] = o[2] = 0; return; } let x, y, z; const al = alb[i];
  if (tr[i * 3] === -2) {
    const q = c * 14, X = hit.x - ch[q], Y = hit.y - ch[q + 1], Z = hit.z - ch[q + 2], nx = ch[q + 11], ny = ch[q + 12];
    const gx = Math.max(0, Math.min(nx - 1, Math.round((X * ch[q + 3] + Y * ch[q + 4] + Z * ch[q + 5]) / ch[q + 9] * (nx - 1)))), gy = Math.max(0, Math.min(ny - 1, Math.round((X * ch[q + 6] + Y * ch[q + 7] + Z * ch[q + 8]) / ch[q + 10] * (ny - 1)))), r = (ch[q + 13] + gy * nx + gx) * 3; x = E[r]; y = E[r + 1]; z = E[r + 2];
  } else {
    const a = tr[i * 3] * 3, b = c * 3, e = tr[i * 3 + 2] * 3, w = 1 - hit.u - hit.v; x = E[a] * w + E[b] * hit.u + E[e] * hit.v; y = E[a + 1] * w + E[b + 1] * hit.u + E[e + 1] * hit.v; z = E[a + 2] * w + E[b + 2] * hit.u + E[e + 2] * hit.v;
  }
  o[0] = x * al; if (tm[i] === mij) { o[1] = y * al; o[2] = z * al; } else { o[1] = 0; o[2] = (y + z) * al; }
}
const cdf = new Float64Array(20000), cix = new Float64Array(20000), pc = new Float64Array(32), wl = new Int32Array(32);
function shade(r, pass) {
  const { P, N, cnt, win, vpl, sun, tn, rr, rs, dicht, lampen } = S, E = pass.prev, O = pass.out, q = r * 3, f = cnt[r]; if (!f) { O[q] = O[q + 1] = O[q + 2] = -1; return; }
  const nx = N[q], ny = N[q + 1], nz = N[q + 2], ox = P[q] + nx * .003, oy = P[q + 1] + ny * .003, oz = P[q + 2] + nz * .003, mij = rr[r], zelf = rs[r], K = Math.max(4, Math.round(pass.K * f)), M = Math.max(3, Math.round(pass.M * f)), Z = Math.max(3, Math.round(pass.V * f));
  let h = (Math.imul(Math.round(P[q] * 2e4), 73856093) ^ Math.imul(Math.round(P[q + 1] * 2e4), 19349663) ^ Math.imul(Math.round(P[q + 2] * 2e4), 83492791) ^ Math.imul(pass.seed, 2654435761)) >>> 0; const rn = () => { h = Math.imul(h ^ h >>> 15, 2246822519) + 0x9e3779b9 >>> 0; h = (h ^ h >>> 13) >>> 0; return (h >>> 0) / 4294967296; }; rn();
  const sg = nz >= 0 ? 1 : -1, aa = -1 / (sg + nz), bb = nx * ny * aa, t1 = 1 + sg * nx * nx * aa, t2 = sg * bb, t3 = -sg * nx, b1 = bb, b2 = sg + ny * ny * aa, b3 = -ny;
  let e0 = 0, e1 = 0, e2 = 0, X = 0, Y = 0, Zz = 0, back = 0, eigen = 0; const add = (a, b, c, dx, dy, dz) => { e0 += a; e1 += b; e2 += c; const l = a * 1.2 + b + c * .6; X += l * dx; Y += l * dy; Zz += l * dz; };
  // ramen van deze kamer en de buurkamers
  const bu = dicht[mij]; let nw = 0, tot = 0;
  for (let k = 0; k < win.length; k += 10) {
    if (!bu.includes(win[k + 9])) continue; const dx = win[k] + win[k + 3] / 2 - ox, dy = win[k + 1] + win[k + 4] / 2 - oy, dz = win[k + 2] + win[k + 5] / 2 - oz, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), rad = Math.hypot(win[k + 3], win[k + 4], win[k + 5]) / 2, cs = (dx * nx + dy * ny + dz * nz) / d + rad / d, cw = Math.abs(dx * win[k + 6] + dz * win[k + 7]) / d;
    const p = cs > 0 ? win[k + 8] * Math.min(1, cs) * (cw + .05) / (d2 + .3) * (win[k + 9] === mij ? 1 : .25) : 0; if (p > 0) { pc[nw] = p; wl[nw++] = k; tot += p; }
  }
  for (let k = 0; k < nw; k++) pc[k] /= tot;
  const r1 = rn(), r2 = rn();
  for (let i = 0; i < K; i++) {
    const u = (i + r1) / K; let v = i * .6180339887498949 + r2; v -= Math.floor(v); const s = Math.sqrt(u), a = v * 6.283185307, lx = s * Math.cos(a), ly = s * Math.sin(a), lz = Math.sqrt(1 - u), dx = lx * t1 + ly * b1 + lz * nx, dy = lx * t2 + ly * b2 + lz * ny, dz = lx * t3 + ly * b3 + lz * nz;
    if (trace(ox, oy, oz, dx, dy, dz, 200, false, zelf)) {
      const I = hit.i, d = hit.t; if (hit.back && S.tb[I]) back++; if (zelf && S.td[I] === zelf && d < .7) eigen++; hit.x = ox + dx * d; hit.y = oy + dy * d; hit.z = oz + dz * d; radiosity(E, c3, mij); let m = c3[0];
      if (d < .5 && S.tr[I * 3] !== -1) { let gx = tn[I * 3], gy = tn[I * 3 + 1], gz = tn[I * 3 + 2]; if (gx * dx + gy * dy + gz * dz > 0) { gx = -gx; gy = -gy; gz = -gz; } const c = gx * sun[0] + gy * sun[1] + gz * sun[2]; if (c > 0 && !trace(hit.x + gx * .004, hit.y + gy * .004, hit.z + gz * .004, sun[0], sun[1], sun[2], 60, true, zelf)) m += c * S.alb[I]; }
      add(m / K, c3[1] / K, c3[2] / K, dx, dy, dz);
    } else if (lz > 1e-4) {
      let p2 = 0; for (let k = 0; k < nw; k++) { const w = wl[k], cw = dx * win[w + 6] + dz * win[w + 7]; if (cw <= 1e-5) continue; const t = ((win[w] - ox) * win[w + 6] + (win[w + 2] - oz) * win[w + 7]) / cw; if (t <= 0) continue; const hy = oy + dy * t, hx = ox + dx * t, hz = oz + dz * t; if (hy < win[w + 1] || hy > win[w + 1] + win[w + 4]) continue; const l = win[w + 3] ? (hx - win[w]) / win[w + 3] : (hz - win[w + 2]) / win[w + 5]; if (l < 0 || l > 1) continue; p2 = pc[k] * t * t / (cw * win[w + 8]); break; }
      add(sky(dx, dy, dz) * lz / (K * lz / Math.PI + M * p2), 0, 0, dx, dy, dz);
    }
  }
  if (zelf) S.AO[r] = 1 - eigen / K;
  if (back > K * .4) { O[q] = O[q + 1] = O[q + 2] = -1; return; }
  if (nw) {
    let k = 0, acc = pc[0]; const u0 = rn(), u1 = rn(), u2 = rn();
    for (let i = 0; i < M; i++) {
      const u = (i + u0) / M; while (u > acc && k < nw - 1) { k++; acc += pc[k]; } let a = i * .7548776662 + u1, b = i * .5698402910 + u2; a -= Math.floor(a); b -= Math.floor(b); const w = wl[k];
      let dx = win[w] + win[w + 3] * a - ox, dy = win[w + 1] + win[w + 4] * b - oy, dz = win[w + 2] + win[w + 5] * a - oz; const d = Math.hypot(dx, dy, dz); if (d < 1e-3) continue; dx /= d; dy /= d; dz /= d;
      const cx = dx * nx + dy * ny + dz * nz, cw = dx * win[w + 6] + dz * win[w + 7]; if (cx <= 1e-4 || cw <= 1e-4 || trace(ox, oy, oz, dx, dy, dz, 200, true, zelf)) continue;
      add(sky(dx, dy, dz) * cx / (K * cx / Math.PI + M * pc[k] * d * d / (cw * win[w + 8])), 0, 0, dx, dy, dz);
    }
  }
  // maanvlekken in deze kamer en de buurkamers
  let nv = 0; for (const b of bu) nv += vpl[b].length / 7;
  if (nv) {
    const stap = Math.max(1, nv / 2500), s0 = rn(); let acc = 0, n = 0;
    for (const b of bu) { const L = vpl[b], m = L.length / 7; for (let t = s0 * stap; t < m; t += stap) { const j = (t | 0) * 7, dx = L[j] - ox, dy = L[j + 1] - oy, dz = L[j + 2] - oz, d2 = dx * dx + dy * dy + dz * dz; if (d2 < .25) continue; const a = dx * nx + dy * ny + dz * nz, c = -(dx * L[j + 3] + dy * L[j + 4] + dz * L[j + 5]); if (a > 0 && c > 0) { acc += a * c / (d2 * d2) * L[j + 6]; cdf[n] = acc; cix[n++] = b * 1000000 + j; } } }
    if (acc > 0) { const u0 = rn(); let c = 0; for (let i = 0; i < Z; i++) { const tv = (i + u0) / Z * acc; while (c < n - 1 && cdf[c] < tv) c++; const L = vpl[Math.floor(cix[c] / 1000000)], j = cix[c] % 1000000; let dx = L[j] - ox, dy = L[j + 1] - oy, dz = L[j + 2] - oz; const d = Math.hypot(dx, dy, dz); dx /= d; dy /= d; dz /= d; if (trace(ox, oy, oz, dx, dy, dz, d - .006, true, zelf)) continue; add(acc * stap / (Math.PI * Z), 0, 0, dx, dy, dz); } }
  }
  // lampen rechtstreeks
  for (const l of lampen) {
    if (!bu.includes(l.room)) continue; const own = l.room === mij, I = l.I / l.pts.length;
    for (const p of l.pts) { let dx = p[0] - ox, dy = p[1] - oy, dz = p[2] - oz; const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2); if (d < 1e-3) continue; dx /= d; dy /= d; dz /= d; const c = dx * nx + dy * ny + dz * nz; if (c <= 0) continue; const e = I * c / Math.max(d2, .015); if (e < 2e-4 || trace(ox, oy, oz, dx, dy, dz, d - .004, true, zelf)) continue; add(0, own ? e : 0, own ? 0 : e, dx, dy, dz); }
  }
  const l = e0 * 1.2 + e1 + e2 * .6 || 1, D = S.D; O[q] = e0; O[q + 1] = e1; O[q + 2] = e2; D[q] = X / l; D[q + 1] = Y / l; D[q + 2] = Zz / l;
}
onmessage = ({ data: m }) => {
  if (m.scene) { S = m.scene; postMessage('klaar'); return; }
  if (m.makeVpl) { // maanlicht door de ramen volgen; punten per kamer
    const { sun, win, tn, alb, tm, dicht } = S, v = dicht.map(() => []);
    for (let w = 0; w < win.length; w += 10) {
      const cw = sun[0] * win[w + 6] + sun[2] * win[w + 7]; if (cw <= .02) continue; const n = Math.ceil(win[w + 8] * 500);
      for (let i = 0; i < n; i++) {
        const a = (i + .5) / n; let b = i * .6180339887; b -= Math.floor(b); const x = win[w] + win[w + 3] * a + sun[0] * 5, y = win[w + 1] + win[w + 4] * b + sun[1] * 5, z = win[w + 2] + win[w + 5] * a + sun[2] * 5; if (!trace(x, y, z, -sun[0], -sun[1], -sun[2], 60, false, 0) || S.tr[hit.i * 3] === -1) continue;
        const I = hit.i, t = hit.t - .003; let gx = tn[I * 3], gy = tn[I * 3 + 1], gz = tn[I * 3 + 2]; if (gx * sun[0] + gy * sun[1] + gz * sun[2] < 0) { gx = -gx; gy = -gy; gz = -gz; } v[tm[I]].push(x - sun[0] * t, y - sun[1] * t, z - sun[2] * t, gx, gy, gz, win[w + 8] * cw / n * alb[I]);
      }
    }
    postMessage({ vpl: v }); return;
  }
  if (m.setVpl) { S.vpl = m.setVpl; postMessage('klaar'); return; }
  const p = m.pass, R = S.R, A = S.ctr; for (;;) { const s = Atomics.add(A, 0, 128); if (s >= R) break; for (let r = s; r < Math.min(R, s + 128); r++) shade(r, p); } postMessage('klaar');
};

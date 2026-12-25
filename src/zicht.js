// Welke kamers zijn zichtbaar? Vanuit de kamer van de camera door alle openstaande deuren en trapgaten kijken.
import * as THREE from 'three';
import { PORTALS, RID } from './plan.js';
const bij = {}; for (const r of [...RID, 'TUIN']) bij[r] = PORTALS.filter(p => p.sides.includes(r));
const v = new THREE.Vector4(), pv = new THREE.Matrix4();
export function zichtbaar(camera, kamer, openheid) {
  camera.updateMatrixWorld(); pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const c = camera.position, zie = new Set([kamer]);
  const rect = (b, q) => { // schermrechthoek van een opening, doorsneden met q
    const bn = c.x > b[0] - .5 && c.x < b[1] + .5 && c.y > b[2] - .6 && c.y < b[3] + .6 && c.z > b[4] - .5 && c.z < b[5] + .5; if (bn) return q; let x0 = 9, x1 = -9, y0 = 9, y1 = -9, voor = 0, achter = 0;
    for (let i = 0; i < 8; i++) { v.set(b[i & 1], b[2 + (i >> 1 & 1)], b[4 + (i >> 2)], 1).applyMatrix4(pv); if (v.w < .03) { achter++; continue; } voor++; const x = v.x / v.w, y = v.y / v.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (!voor) return null; if (achter) return q; const o = [Math.max(q[0], x0), Math.min(q[1], x1), Math.max(q[2], y0), Math.min(q[3], y1)]; return o[0] < o[1] && o[2] < o[3] ? o : null;
  };
  const ga = (r, q, diep, pad) => { for (const p of bij[r]) { if (openheid[p.id] < .004) continue; const n = p.sides[p.sides[0] === r ? 1 : 0]; if (pad.includes(n)) continue; const o = rect(p.box, q); if (!o) continue; zie.add(n); if (diep < 5) ga(n, o, diep + 1, [...pad, n]); } };
  ga(kamer, [-1, 1, -1, 1], 0, [kamer]); return zie;
}

// Nachtlucht: een mistig dennenbos, 's nachts verlicht door de maan. Eén helderheidskanaal voor de lichtberekening.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
export const ROT = 2.1, SKY_E = .11, HDRI = './assets/hdri/misty_pines';
export async function bakeSky() {
  const t = await new HDRLoader().setDataType(THREE.FloatType).loadAsync(HDRI + '_1k.hdr'), W = t.image.width, D = t.image.data, SW = 256, SH = 128, o = new Float32Array(new SharedArrayBuffer(SW * SH * 4)), f = W / SW;
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) { let s = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) { const q = ((y * f + j) * W + x * f + i) * 4; s += D[q] * .3 + D[q + 1] * .59 + D[q + 2] * .11; } o[y * SW + x] = s / f / f; }
  let E = 0; for (let y = 0; y < SH / 2; y++) { const th = (y + .5) / SH * Math.PI; for (let x = 0; x < SW; x++) E += o[y * SW + x] * Math.cos(th) * Math.sin(th) * (Math.PI / SH) * (2 * Math.PI / SW); }
  const k = SKY_E / E; for (let i = 0; i < o.length; i++) o[i] *= k; return { skyD: o, SW, SH, rot: ROT, scale: k };
}

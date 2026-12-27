// Filmlaag: spiegelbeeld voor plassen en natte vloeren, en alles wat de lichtstralen in de lucht (post.js) moeten weten.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { LAMPS, ROOMS, buren } from './plan.js';
import { shared } from './shading.js';
import { MOBIEL } from './touch.js';

const TUINWATER = -.235, KELDERWATER = -2.6;
export class Film {
  constructor({ renderer, scene, world, post }) {
    Object.assign(this, { renderer, scene, world, post, n: 0, spiegel: !MOBIEL, vlak: null, leeg: shared.kT.value });
    this.lampen = LAMPS.map(l => { const p = l.pts || l.p, c = new THREE.Vector3(); for (const q of p) c.add(new THREE.Vector3(...q)); return { room: l.room, p: c.multiplyScalar(1 / p.length) }; });
    if (this.spiegel) { this.ref = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: 640, textureHeight: 360, multisample: 0, clipBias: .004 }); this.ref.rotation.x = -Math.PI / 2; this.inv = new THREE.Matrix4(); }
  }
  // welk water is in beeld? tuin en straat delen één vlak, de kelder heeft zijn eigen
  water(nu) { if (!this.spiegel || this.uit) return null; if (nu.r === 'TUIN') return TUINWATER; if (nu.zie.has('K1') || nu.zie.has('K2')) return nu.r === 'K1' || nu.r === 'K2' || nu.r === 'KT' ? KELDERWATER : null; return null; }
  // te zwaar: spiegelbeeld even uit; loopt het weer vlot, dan komt het terug (elke keer wat later, zodat het niet knippert)
  tempo(ms, schaal) { if (!this.uit) { this.traag = ms > 30 && schaal < .46 ? (this.traag || 0) + 1 : 0; if (this.traag > 8) { this.uit = true; this.traag = this.vlot = 0; this.keer = (this.keer || 0) + 1; } } else { this.vlot = ms < 24 && schaal > .6 ? (this.vlot || 0) + 1 : 0; if (this.vlot > 12 * this.keer) this.uit = false; } }
  maat(w, h) { this.ref?.getRenderTarget().setSize(Math.max(2, w * .5 | 0), Math.max(2, h * .5 | 0)); }
  voor(camera, nu, body) { // vóór het gewone beeld
    const w = this.water(nu), V = shared.kV.value; this.n++; if (w === null) { V.y = 0; this.vlak = null; return; }
    const vers = this.vlak !== w; this.vlak = w; V.x = w; if (camera.position.y <= w + .05) { V.y = 0; return; }
    if (vers || this.n % 2 === 0 || this.elk) { const R = this.ref, T = this.world.tuin, weg = []; V.y = 0; shared.kT.value = this.leeg; R.position.y = w; R.updateMatrixWorld(true); // tijdens het spiegelen zelf geen spiegeling lezen
      const berg = o => { if (o.visible) { o.visible = false; weg.push(o); } }; if (w === TUINWATER) { for (const q of T.gras) berg(q); for (const m of this.world.mirrors) berg(m); } berg(this.world.contact.mesh); body?.head(true);
      R.onBeforeRender(this.renderer, this.scene, camera); body?.head(false); for (const o of weg) o.visible = true;
      shared.kM.value.copy(R.material.uniforms.textureMatrix.value).multiply(this.inv.copy(R.matrixWorld).invert()); shared.kT.value = R.getRenderTarget().texture; }
    V.y = 1;
  }
  lucht(camera, nu, L) { // gegevens voor de lichtstralen
    const U = this.post.vol.material.uniforms, W = this.world, P = U.lP.value, C = U.lC.value, A = U.lA.value, B = U.lB.value; let i = 0;
    const kamers = nu.r === 'TUIN' ? [] : [nu.r, ...buren(nu.r).filter(r => r !== 'TUIN' && nu.zie.has(r))]; for (const r of kamers) for (const l of this.lampen) { if (l.room !== r || i >= P.length) continue; const n = W.lampen[r]?.niveau || 0; if (n < .02) continue; const q = ROOMS[r]; P[i].copy(l.p); C[i].copy(W.roomU[r].lamp.value); A[i].set(q.x0, q.y, q.z0); B[i].set(q.x1, q.y + q.h, q.z1); i++; }
    for (; i < P.length; i++) C[i].set(0, 0, 0);
    U.zon.value = nu.r !== 'TUIN' && [...nu.zie].some(r => W.maanramen.has(r)) ? 1 : 0; U.sS.value = W.sun.shadow.map?.depthTexture || null; U.sM.value.copy(W.sun.shadow.matrix);
    const z = W.zak, aan = z.intensity > 0 && z.shadow.map; U.zAan.value = aan ? z.intensity / 15 : 0; if (aan) { U.zS.value = z.shadow.map.depthTexture; U.zM.value.copy(z.shadow.matrix); U.zPos.value.copy(z.position); U.zRi.value.copy(z.target.position).sub(z.position).normalize(); }
    U.stof.value = (nu.r === 'TUIN' ? .75 : 1) * (1 + 1.1 * (L?.mist || 0));
  }
}

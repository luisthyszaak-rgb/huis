// Zuinig met geheugen: kleine voorwerpen krijgen kleinere texturen en uitgepakte afbeeldingen gaan weg zodra ze op de grafische kaart staan.
import * as THREE from 'three';
import { MOBIEL } from './touch.js';
const maat = new THREE.Vector3(), klein = async (t, n) => { const i = t.image; if (!i || i.width <= n || typeof ImageBitmap === 'undefined' || !(i instanceof ImageBitmap)) return; const b = await createImageBitmap(i, { resizeWidth: n, resizeHeight: Math.max(1, Math.round(i.height * n / i.width)), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); t.source.data = b; i.close(); };
// na het laden van een model: ruwheid/metaal op 512, en alles op 512 als het ding kleiner is dan zo'n 55 cm
export async function verklein(scene, grens = .55) {
  scene.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(scene).getSize(maat), kleinDing = Math.max(s.x, s.y, s.z) < grens, W = new Map();
  scene.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { const zet = (t, n) => { if (t) W.set(t.source, [t, Math.min(n, W.get(t.source)?.[1] ?? 9999)]); }; for (const k of ['map', 'normalMap']) zet(m[k], MOBIEL || kleinDing ? 512 : 1024); for (const k of ['roughnessMap', 'metalnessMap', 'aoMap']) zet(m[k], MOBIEL ? 256 : 512); } });
  for (const [t, n] of W.values()) try { await klein(t, n); } catch { }
  return scene;
}
// helemaal op het einde: alles naar de grafische kaart, dan de uitgepakte afbeeldingen uit het gewone geheugen
export function ruimOp(renderer, scene) {
  const T = new Set(); scene.traverse(o => { for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v?.isTexture) T.add(v); for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture) T.add(u.value); } });
  let n = 0; for (const t of T) if (t.source?.data instanceof ImageBitmap && t.source.data.width) renderer.initTexture(t); for (const t of T) { const b = t.source?.data; if (b instanceof ImageBitmap && b.width) { n += b.width * b.height * 4 / 1048576; b.close(); } } return Math.round(n);
}

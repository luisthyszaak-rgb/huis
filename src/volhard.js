// Slecht internet: valt een bestand van het huis weg, dan nog een paar keer proberen in plaats van het hele laden te stoppen.
import { ImageLoader } from 'three';
const KEER = 6, rust = k => new Promise(r => setTimeout(r, Math.min(8000, 500 * 2 ** k) * (.7 + Math.random() * .6)));
const echt = window.fetch.bind(window);
window.fetch = async (v, o) => {
  const url = typeof v === 'string' ? v : v?.url || '', methode = o?.method || v?.method || 'GET';
  if (methode !== 'GET' || !/\/assets\//.test(url)) return echt(v, o);
  for (let k = 0; ; k++) {
    try {
      const r = await echt(v instanceof Request ? v.clone() : v, o);
      if (r.status >= 500 || r.status === 429) { if (k < KEER) { await rust(k); continue; } return r; }
      if (!r.ok) return r;
      return new Response(await r.arrayBuffer(), { status: r.status, headers: r.headers }); // pas verder als alles binnen is
    } catch (e) { if (e?.name === 'AbortError' || k >= KEER) throw e; await rust(k); }
  }
};
const laad = ImageLoader.prototype.load;
ImageLoader.prototype.load = function (url, klaar, bezig, fout) {
  const probeer = k => laad.call(this, url, klaar, bezig, e => { if (k < KEER) rust(k).then(() => probeer(k + 1)); else fout?.(e); });
  return probeer(0);
};

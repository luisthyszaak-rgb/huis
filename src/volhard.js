// Slecht internet: valt een bestand van het huis weg, dan nog een paar keer proberen in plaats van het hele laden te stoppen.
import { ImageLoader } from 'three';
const KEER = 6, rust = k => new Promise(r => setTimeout(r, Math.min(8000, 500 * 2 ** k) * (.7 + Math.random() * .6)));
const echt = window.fetch.bind(window), STIL = 4000, TEGELIJK = 24;
// Soms valt de verbinding met de website stil als er veel tegelijk gevraagd wordt; de browser wacht dan eindeloos. Daarom: hooguit 24 tegelijk,
// en komt er vier seconden niets binnen (elke poging wat langer), dan opnieuw. Elke tweede poging gaat zonder inloggegevens: daar gebruikt de browser een andere verbinding voor.
let bezig = 0; const rij = [], plek = () => bezig < TEGELIJK ? (bezig++, Promise.resolve()) : new Promise(r => rij.push(r)), vrij = () => { const r = rij.shift(); if (r) r(); else bezig--; };
async function haal(v, o, k) {
  await plek(); const c = new AbortController(), van = o?.signal || v?.signal, stop = () => c.abort(); let t = setTimeout(stop, STIL * (1 + k)); van?.addEventListener('abort', stop);
  try { const r = await echt(v instanceof Request ? v.clone() : v, { ...o, signal: c.signal, ...(k % 2 ? { credentials: 'omit' } : {}) }); if (!r.ok || !r.body) return r;
    const l = r.body.getReader(), D = []; let n = 0; for (;;) { clearTimeout(t); t = setTimeout(stop, STIL * (1 + k)); const { done, value } = await l.read(); if (done) break; D.push(value); n += value.length; } const u = new Uint8Array(n); n = 0; for (const d of D) { u.set(d, n); n += d.length; }
    return new Response(u, { status: r.status, headers: r.headers }); // pas verder als alles binnen is
  } catch (e) { if (van?.aborted) e.gewild = true; throw e; } finally { clearTimeout(t); van?.removeEventListener('abort', stop); vrij(); }
}
window.fetch = async (v, o) => {
  const url = typeof v === 'string' ? v : v?.url || String(v || ''), methode = o?.method || v?.method || 'GET';
  if (methode !== 'GET' || !/\/assets\//.test(url)) return echt(v, o);
  for (let k = 0; ; k++) {
    try { const r = await haal(v, o, k); if ((r.status >= 500 || r.status === 429) && k < KEER) { await rust(k); continue; } return r; }
    catch (e) { if (e?.gewild || k >= KEER) throw e; await rust(k); }
  }
};
// losse plaatjes lopen langs dezelfde weg
const laad = ImageLoader.prototype.load;
ImageLoader.prototype.load = function (url, klaar, onderweg, fout) {
  if (!/^(\.|\/|http).*\/assets\//.test(url) && !/^\/?assets\//.test(url)) return laad.call(this, url, klaar, onderweg, fout);
  window.fetch(url).then(r => { if (!r.ok) throw Error(r.status + ' ' + url); return r.blob(); }).then(b => { const u = URL.createObjectURL(b); laad.call(this, u, m => { URL.revokeObjectURL(u); klaar?.(m); }, onderweg, fout); }).catch(e => { console.error('plaatje niet geladen', url); fout?.(e); });
};

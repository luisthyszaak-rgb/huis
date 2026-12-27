// Alleen spelen, of een kamer met een code. Er is geen eigen server nodig: wie de kamer maakt, houdt het spel bij,
// en de anderen zijn rechtstreeks met die computer verbonden (WebRTC). Alleen om elkaar te vinden wordt even
// een openbare 'telefooncentrale' gebruikt (PeerServer); daar gaat enkel de kamercode over, geen naam of spelgegevens.
import { Wereld } from './spelwereld.js';
import { DOORGEEF } from './doorgeef.js';

const CENTRALE = 'wss://0.peerjs.com/peerjs', VOOR = 'huis-spel-r1-', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LANG = 5, BROK = 15000;
// rechtstreeks als het kan; anders via de doorgeefserver, over udp en over tcp (sommige netwerken laten maar één van de twee door)
const turn = DOORGEEF.adres.trim().replace(/^turns?:/, '').replace(/\?.*$/, '');
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...(turn ? [{ urls: ['turn:' + turn, 'turn:' + turn + '?transport=tcp'], username: DOORGEEF.naam.trim(), credential: DOORGEEF.wachtwoord.trim() }] : [])] };
const willekeurig = (n, L) => Array.from(crypto.getRandomValues(new Uint32Array(n)), x => L[x % L.length]).join('');
export const maakCode = () => willekeurig(LANG, LETTERS);
export const netteCode = s => String(s || '').toUpperCase().replace(/O/g, '0').replace(/[^A-Z0-9]/g, '').slice(0, LANG);
export const goedeCode = s => s.length === LANG && [...s].every(c => LETTERS.includes(c));

// ---- een lijn binnen je eigen venster: ziet er voor het spel uit als een WebSocket ----
export function eigenLijn(wereld) {
  const c = { readyState: 0, bufferedAmount: 0, binaryType: 'arraybuffer' }; let open = true;
  const naar = d => queueMicrotask(() => { if (open) c.onmessage?.({ data: d }); });
  const dicht = () => { if (!open) return; open = false; c.readyState = 3; l.dicht?.(); queueMicrotask(() => c.onclose?.()); };
  const l = { get leeft() { return Date.now(); }, stuur: o => naar(typeof o === 'string' ? o : JSON.stringify(o)), bin: b => naar(b.slice().buffer), stop: () => setTimeout(dicht), kap: dicht, ping() { } };
  c.send = d => queueMicrotask(() => { if (!open) return; try { l.bericht?.(typeof d === 'string' ? 1 : 2, typeof d === 'string' ? d : new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d)); } catch (e) { console.error(e); } });
  c.close = dicht; wereld.aansluiten(l); queueMicrotask(() => { if (!open) return; c.readyState = 1; c.onopen?.(); }); return c;
}
export function solo() { let w = null; return { soort: 'solo', get wereld() { return w; }, lijn: () => eigenLijn(w ??= new Wereld()), stop() { w?.sluit(); w = null; } }; }

// een klok die blijft lopen als het venster op de achtergrond staat (gewone timers remt de browser dan af)
const tikkers = new Set(); let klokje = null;
function elkeSeconde(f) { tikkers.add(f); if (!klokje) { const t = () => { for (const g of [...tikkers]) g(); }; try { klokje = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),1000)'], { type: 'text/javascript' }))); klokje.onmessage = t; } catch { klokje = setInterval(t, 1000); } } return () => tikkers.delete(f); }
const pauze = ms => new Promise(j => { const eind = Date.now() + ms, stop = elkeSeconde(() => { if (Date.now() >= eind) { stop(); j(); } }); });

// ---- de telefooncentrale ----
// die laat alleen berichten door die er precies uitzien zoals die van PeerJS; anders verbreekt hij de lijn
const offer = (sdp, cid) => ({ sdp: { type: 'offer', sdp }, type: 'data', connectionId: cid, label: cid, reliable: true, serialization: 'binary' }), antwoord = (sdp, cid) => ({ sdp: { type: 'answer', sdp }, type: 'data', connectionId: cid }), kand = (k, cid) => ({ candidate: k, type: 'data', connectionId: cid });
const LEEG = { candidate: 'candidate:1 1 udp 1 127.0.0.1 9 typ host', sdpMid: '0', sdpMLineIndex: 0 }, sdpVan = p => typeof p?.sdp === 'string' ? p.sdp : p?.sdp?.sdp;
class Centrale {
  constructor(id) { this.id = id; this.token = willekeurig(12, 'abcdefghijklmnopqrstuvwxyz0123456789'); this.bezet = false; }
  open() {
    return new Promise((ja, nee) => {
      const ws = this.ws = new WebSocket(`${CENTRALE}?key=peerjs&id=${this.id}&token=${this.token}&version=1.5.4`); let klaar = false;
      const t = setTimeout(() => { if (!klaar) { klaar = true; this.ws = null; ws.close(); nee(Error('internet')); } }, 12000);
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'OPEN') { klaar = true; clearTimeout(t); this.leef(ws); return ja(); } if (m.type === 'ID-TAKEN') { klaar = true; clearTimeout(t); this.ws = null; ws.close(); return nee(Error('bezet')); } if (m.src === this.id) { this.echo = Date.now(); return; } this.op?.(m); };
      ws.onerror = () => { }; ws.onclose = () => { clearTimeout(t); if (!klaar) { klaar = true; return nee(Error('internet')); } if (this.ws === ws) this.kwijt(); };
    });
  }
  // hartslag, en elke 15 s een briefje aan onszelf: komt dat niet terug, dan is de lijn dood ook al lijkt hij open
  leef(ws) { let n = 0; this.echo = Date.now(); this.hart?.(); this.hart = elkeSeconde(() => { if (this.ws !== ws || ws.readyState !== 1) { if (this.ws === ws) this.kwijt(); return; } n++; if (n % 5 === 0) ws.send('{"type":"HEARTBEAT"}'); if (n % 15 === 0) this.stuur('CANDIDATE', this.id, kand(LEEG, 'dc_echo')); if (Date.now() - this.echo > 40000) this.kwijt(); }); }
  kwijt() { this.hart?.(); this.hart = null; const w = this.ws; this.ws = null; try { w?.close(); } catch { } if (!this.stil) this.weg?.(); }
  stuur(type, dst, payload) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ type, dst, payload })); }
  sluit() { this.stil = true; this.hart?.(); this.hart = null; this.ws?.close(); }
}

// grote berichten in brokken: '+' = er komt nog, '.' = laatste stuk
const zend = (k, s) => { for (let i = 0; i < s.length || !i; i += BROK) k.send((i + BROK < s.length ? '+' : '.') + s.slice(i, i + BROK)); };
const lezer = f => { let b = ''; return d => { b += d.slice(1); if (b.length > 2e6) b = ''; else if (d[0] === '.') { const s = b; b = ''; f(s); } }; };
const kandidaat = (pc, c, wacht) => { if (!pc.remoteDescription) return wacht.push(c); pc.addIceCandidate(c).catch(() => { }); };

// ---- een kamer maken: maakLijn() geeft voor elke gast een eigen lijn naar het spel ----
// vast = de code van een club: is die al in gebruik, dan speelt er al iemand van de club ('bezet')
export async function maakKamer(maakLijn, { bij, vast } = {}) {
  let code, c; for (let i = 0; ; i++) { code = vast || maakCode(); c = new Centrale(VOOR + code); try { await c.open(); break; } catch (e) { if (e.message !== 'bezet' || vast || i > 4) throw e; } }
  const gasten = new Map(); let open = true;
  const weg = src => { const g = gasten.get(src); if (!g) return; gasten.delete(src); g.lijn?.close(); try { g.pc.close(); } catch { } bij?.(gasten.size); };
  c.op = async m => {
    if (m.type === 'OFFER' && sdpVan(m.payload)) {
      const cid = m.payload.connectionId;
      weg(m.src); if (gasten.size >= 12) return; const pc = new RTCPeerConnection(ICE), g = { pc, wacht: [], lijn: null }; gasten.set(m.src, g);
      const t = setTimeout(() => { if (!g.lijn) weg(m.src); }, 30000);
      pc.onicecandidate = e => e.candidate && c.stuur('CANDIDATE', m.src, kand(e.candidate.toJSON(), cid));
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') weg(m.src); };
      pc.ondatachannel = e => {
        const k = e.channel; k.binaryType = 'arraybuffer'; if (k.label === 'stem') { g.stem = k; k.onmessage = q => g.lijn?.readyState === 1 && q.data instanceof ArrayBuffer && g.lijn.send(q.data); return; } if (k.label !== 'spel') return;
        clearTimeout(t); const l = g.lijn = maakLijn(), rij = []; l.binaryType = 'arraybuffer'; const lees = lezer(s => l.readyState === 1 ? l.send(s) : rij.push(s));
        l.onopen = () => { for (const s of rij.splice(0)) l.send(s); }; l.onclose = () => { try { k.close(); } catch { } setTimeout(() => weg(m.src), 500); };
        l.onmessage = q => { if (typeof q.data === 'string') { if (k.readyState !== 'open' || (k.bufferedAmount > 3e5 && /^\{"t":"(s|m|g|gs)"/.test(q.data))) return; zend(k, q.data); } else if (g.stem?.readyState === 'open' && g.stem.bufferedAmount < 1e5) g.stem.send(q.data); }; // loopt de lijn vol, dan standen overslaan
        k.onmessage = q => typeof q.data === 'string' && lees(q.data); k.onclose = () => weg(m.src); bij?.(gasten.size);
      };
      try { await pc.setRemoteDescription({ type: 'offer', sdp: sdpVan(m.payload) }); for (const k of g.wacht.splice(0)) pc.addIceCandidate(k).catch(() => { }); await pc.setLocalDescription(await pc.createAnswer()); c.stuur('ANSWER', m.src, antwoord(pc.localDescription.sdp, cid)); } catch (e) { console.warn('gast lukt niet', e); weg(m.src); }
    } else if (m.type === 'CANDIDATE' && m.payload?.candidate) { const g = gasten.get(m.src); if (g) kandidaat(g.pc, m.payload.candidate, g.wacht); }
  };
  // valt de centrale weg, dan spelen de gasten gewoon door; voor nieuwe gasten verbinden we opnieuw
  c.weg = async () => { for (let i = 0; open; i++) { await pauze(Math.min(20000, 1000 * 2 ** i)); if (!open) return; try { await c.open(); return; } catch { } } };
  return { code, _c: c, sluit() { open = false; c.sluit(); for (const s of [...gasten.keys()]) weg(s); } };
}

// ---- meedoen: geeft iets terug dat werkt als een WebSocket ----
export function gastLijn(code) {
  const c = { readyState: 0, binaryType: 'arraybuffer', fout: '', get bufferedAmount() { return (spel?.bufferedAmount || 0) + (stem?.bufferedAmount || 0); } }; let spel = null, stem = null, pc = null, s = null, dood = false, t = 0;
  const klaar = f => { if (dood) return; dood = true; if (f) c.fout = f; c.readyState = 3; clearTimeout(t); s?.sluit(); try { pc?.close(); } catch { } c.onclose?.(); };
  c.close = () => klaar(); c.send = d => { if (typeof d === 'string') { if (spel?.readyState === 'open') zend(spel, d); } else if (stem?.readyState === 'open') stem.send(d); };
  (async () => {
    s = new Centrale(VOOR + 'gast-' + willekeurig(14, 'abcdefghijklmnopqrstuvwxyz0123456789')); try { await s.open(); } catch { return klaar('Geen verbinding met internet.'); } if (dood) return s.sluit();
    const host = VOOR + code, wacht = [], cid = 'dc_' + willekeurig(12, 'abcdefghijklmnopqrstuvwxyz0123456789'); pc = new RTCPeerConnection(ICE); spel = pc.createDataChannel('spel', { ordered: true }); stem = pc.createDataChannel('stem', { ordered: false, maxRetransmits: 0 }); stem.binaryType = 'arraybuffer';
    const lees = lezer(d => c.onmessage?.({ data: d })); spel.onmessage = e => typeof e.data === 'string' && lees(e.data); stem.onmessage = e => c.onmessage?.({ data: e.data });
    spel.onopen = () => { clearTimeout(t); c.readyState = 1; c.onopen?.(); setTimeout(() => s.sluit(), 4000); }; spel.onclose = () => klaar('De kamer is gesloten.');
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') klaar('De verbinding lukt niet op dit netwerk.'); };
    pc.onicecandidate = e => e.candidate && s.stuur('CANDIDATE', host, kand(e.candidate.toJSON(), cid));
    s.op = async m => { if (m.type === 'EXPIRE') return klaar('Kamer ' + code + ' bestaat niet (meer).'); if (m.src !== host) return; if (m.type === 'ANSWER') { try { await pc.setRemoteDescription({ type: 'answer', sdp: sdpVan(m.payload) }); for (const k of wacht.splice(0)) pc.addIceCandidate(k).catch(() => { }); } catch { klaar('De verbinding lukt niet.'); } } else if (m.type === 'CANDIDATE' && m.payload?.candidate) kandidaat(pc, m.payload.candidate, wacht); };
    t = setTimeout(() => klaar(pc.remoteDescription ? 'De verbinding lukt niet op dit netwerk.' : 'Kamer ' + code + ' bestaat niet (meer).'), 25000);
    await pc.setLocalDescription(await pc.createOffer()); s.stuur('OFFER', host, offer(pc.localDescription.sdp, cid));
  })().catch(e => klaar('De verbinding lukt niet: ' + e.message));
  return c;
}

// Voicechat: microfoon -> Opus -> server -> anderen. Dichtbij klinkt een stem vol en uit de juiste richting; ver weg gedempt en galmend, maar altijd hoorbaar.
const WORKLET = `registerProcessor('mic',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(960);this.n=0}process(i){const c=i[0][0];if(c)for(let k=0;k<c.length;k++){this.b[this.n++]=c[k];if(this.n===960){this.port.postMessage(this.b,[this.b.buffer]);this.b=new Float32Array(960);this.n=0}}return true}})`;
const OPUS = { codec: 'opus', sampleRate: 48000, numberOfChannels: 1 };
export const kanStem = () => 'AudioEncoder' in window && 'AudioDecoder' in window && !!navigator.mediaDevices?.getUserMedia;

export class Stem {
  constructor(stuur) { Object.assign(this, { stuur, anderen: new Map(), dicht: false, niveau: 0, stil: 99, nr: 0, stand: 'uit', vloer: .004, fout: '' }); }
  async start() {
    if (this.stand === 'aan' || this.stand === 'vraagt') return; if (!kanStem()) { this.stand = 'fout'; this.fout = 'Deze browser ondersteunt de voicechat niet. Gebruik Chrome of Edge.'; return; } this.stand = 'vraagt';
    try {
      const s = this.bron = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }), c = this.mc = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' }); const u = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })); await c.audioWorklet.addModule(u); URL.revokeObjectURL(u);
      const n = new AudioWorkletNode(c, 'mic', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' }), z = c.createGain(); z.gain.value = 0; c.createMediaStreamSource(s).connect(n).connect(z).connect(c.destination); this.maakEnc(); n.port.onmessage = e => this.blok(e.data); s.getAudioTracks()[0].onended = () => { this.stand = 'fout'; this.fout = 'De microfoon is losgekoppeld.'; this.bij?.(); }; await c.resume(); this.stand = 'aan';
    } catch (e) { this.stand = 'fout'; this.fout = e.name === 'NotAllowedError' ? 'De microfoon is geblokkeerd. Sta hem toe bij het slotje in de adresbalk.' : e.name === 'NotFoundError' ? 'Er is geen microfoon gevonden.' : 'De microfoon start niet: ' + e.message; }
    this.bij?.();
  }
  maakEnc() { this.enc = new AudioEncoder({ output: k => { const b = new Uint8Array(k.byteLength + 4); new DataView(b.buffer).setUint32(0, this.nr++); k.copyTo(b.subarray(4)); this.stuur(b); }, error: () => { this.enc = null; } }); this.enc.configure({ ...OPUS, bitrate: 28000, opus: { application: 'voip', frameDuration: 20000, useinbandfec: true } }); this.tijd = 0; }
  blok(f) { // 20 ms geluid; alleen versturen als er echt gepraat wordt
    let s = 0; for (const x of f) s += x * x; const r = Math.sqrt(s / f.length); this.vloer += (Math.min(r, .02) - this.vloer) * (r < this.vloer ? .08 : .0015); const praat = r > Math.max(.006, this.vloer * 2.6); this.stil = praat ? 0 : this.stil + 1; const aan = !this.dicht && this.stil < 22; this.niveau = aan ? Math.min(1, r * 9) : 0; const vorig = this.vorig; this.vorig = f; if (!aan) { this.liep = false; return; } if (!this.enc) this.maakEnc(); if (this.enc.encodeQueueSize > 8) return;
    const zend = d => { const a = new AudioData({ format: 'f32', sampleRate: 48000, numberOfFrames: 960, numberOfChannels: 1, timestamp: this.tijd, data: d }); this.tijd += 20000; this.enc.encode(a); a.close(); }; if (!this.liep && vorig) zend(vorig); this.liep = true; zend(f);
  }
  zetDicht(v) { this.dicht = v; this.bij?.(); }

  // ---- stemmen van anderen ----
  erbij(id, g) { // keten: bron -> klank (afstand) -> richting -> uit, met galm
    const c = g.c, b = c.createBiquadFilter(), v = c.createGain(), p = c.createPanner(), q = c.createGain(), an = c.createAnalyser(); an.fftSize = 512; b.type = 'lowpass'; b.frequency.value = 12000; p.panningModel = 'HRTF'; p.rolloffFactor = 0; q.gain.value = .1; an.connect(b).connect(v).connect(p); p.connect(g.stemUit); v.connect(q).connect(g.galm); const a = { c, b, v, p, q, an, t: 0, d: new Float32Array(512), niveau: 0, laatst: -1 }; this.anderen.set(id, a); return a;
  }
  weg(id) { const a = this.anderen.get(id); if (!a) return; try { a.dec?.close(); } catch { } a.v.disconnect(); a.p.disconnect(); a.q.disconnect(); this.anderen.delete(id); }
  ontvang(id, buf, g) {
    if (!g || g.c.state !== 'running' || !('AudioDecoder' in window)) return; const a = this.anderen.get(id) || this.erbij(id, g), nr = new DataView(buf.buffer, buf.byteOffset).getUint32(0);
    if (!a.dec || a.dec.state === 'closed') { a.dec = new AudioDecoder({ output: d => this.speel(a, d), error: () => { a.dec = null; } }); a.dec.configure(OPUS); } a.laatst = nr; a.dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: nr * 20000, duration: 20000, data: buf.subarray(4) }));
  }
  speel(a, d) { // kleine buffer tegen haperingen; loopt de vertraging op, dan iets overslaan
    const c = a.c, n = d.numberOfFrames, b = c.createBuffer(1, n, d.sampleRate); d.copyTo(b.getChannelData(0), { planeIndex: 0, format: 'f32-planar' }); d.close(); const nu = c.currentTime; if (a.t < nu + .005) a.t = nu + .07; else if (a.t > nu + .4) return; const s = c.createBufferSource(); s.buffer = b; s.connect(a.an); s.start(a.t); a.t += n / b.sampleRate; a.gespeeld = (a.gespeeld || 0) + 1;
  }
  // afstand in meter, muren = kun je elkaar niet zien
  // ver weg, achter muren of op een andere verdieping hoor je iemand niet meer
  plaats(id, p, ver, muur, dt, dy = 0, echo = .1) { const a = this.anderen.get(id); if (!a) return 0; const t = a.c.currentTime; a.p.positionX.setTargetAtTime(p.x, t, .03); a.p.positionY.setTargetAtTime(p.y, t, .03); a.p.positionZ.setTargetAtTime(p.z, t, .03); const eff = ver * (muur ? 1.9 : 1) * (dy > 2 ? 1.7 : 1) + (muur ? 1.5 : 0), weg = Math.min(1, Math.max(0, (17 - eff) / 7)); a.v.gain.setTargetAtTime(1.25 / (1 + Math.max(0, ver - 1.5) * .16) * (muur ? .6 : 1) * weg * weg, t, .08); a.b.frequency.setTargetAtTime(Math.max(2600, (muur ? 5200 : 12000) / (1 + Math.max(0, ver - 3) * .06)), t, .1); a.q.gain.setTargetAtTime(Math.min(.7, echo + ver * .02 + (muur ? .1 : 0)), t, .1);
    a.an.getFloatTimeDomainData(a.d); let s = 0; for (const x of a.d) s += x * x; const r = Math.min(1, Math.sqrt(s / 512) * 7); a.niveau += (r - a.niveau) * (1 - Math.exp(-dt * (r > a.niveau ? 40 : 14))); return a.niveau; }
}

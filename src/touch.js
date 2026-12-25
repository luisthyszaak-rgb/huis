// Telefoonmodus: links een stuurknuppel om te lopen, rechts slepen om te kijken, en knoppen voor de toetsen.
// Aan op een aanraakscherm, of met ?mobiel in de link.
export const MOBIEL = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('mobiel');

const toets = (code, op) => dispatchEvent(new KeyboardEvent(op ? 'keyup' : 'keydown', { code, key: code, bubbles: true }));
const tik = code => { toets(code); setTimeout(() => toets(code, true), 60); };
const muis = op => dispatchEvent(new PointerEvent(op ? 'pointerup' : 'pointerdown', { button: 0, pointerType: 'mouse', bubbles: true }));

export function telefoon({ player, spel }) {
  if (!MOBIEL) return; document.body.classList.add('mobiel');
  // geen muisvergrendeling op een telefoon: het scherm zelf is de besturing
  const oud = player.lock.bind(player); player.el.requestPointerLock = () => Promise.resolve();
  player.lock = async () => { await oud(); player.drag = false; try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { } };
  const stop = () => { if (!player.locked) return; player.locked = false; player.stick = null; player.keys.clear(); player.onUnlock?.(); try { document.fullscreenElement && document.exitFullscreen(); } catch { } };

  const laag = document.createElement('div'); laag.id = 'tik'; laag.innerHTML = `
    <div id="tLinks"><div id="tStok"><div id="tKnop"></div></div></div><div id="tRechts"></div>
    <button id="tMenu" aria-label="Menu">☰</button>
    <div id="tKnoppen">
      <button data-k="pak" class="groot">Pak<br><small>gooi</small></button>
      <button data-k="KeyE" class="groot">E<br><small>gebruik</small></button>
      <button data-k="hurk">Hurk</button><button data-k="ren">Ren</button>
      <button data-k="KeyQ">Slaan</button><button data-k="wapen">Wapen</button>
      <button data-k="KeyF">Lamp</button><button data-k="KeyM">Micro</button>
    </div>`;
  document.body.append(laag);
  const st = document.createElement('style'); st.textContent = `
    #tik{display:none;position:fixed;inset:0;z-index:5;touch-action:none;user-select:none;-webkit-user-select:none}
    body.mobiel.speelt #tik{display:block}
    #tLinks{position:absolute;left:0;top:0;bottom:0;width:42%}#tRechts{position:absolute;right:0;top:0;bottom:0;width:58%}
    #tStok{position:absolute;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:2px solid rgba(255,240,215,.35);background:rgba(20,18,16,.25);display:none}
    #tKnop{position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;background:rgba(255,240,215,.45)}
    #tKnoppen{position:absolute;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(4,58px);gap:8px;direction:rtl}
    #tKnoppen button,#tMenu{direction:ltr;width:58px;height:58px;border-radius:50%;border:2px solid rgba(255,240,215,.35);background:rgba(20,18,16,.45);color:#efe6d6;font:600 12px/1.1 system-ui,sans-serif;padding:0;touch-action:none}
    #tKnoppen .groot{width:58px;height:58px;font-size:17px}#tKnoppen small{font-size:9px;font-weight:400;opacity:.8}
    #tKnoppen button.aan{background:rgba(200,160,90,.6)}#tKnoppen button:active{background:rgba(255,240,215,.3)}
    #tMenu{position:absolute;left:max(12px,env(safe-area-inset-left));top:12px;width:44px;height:44px;font-size:20px}
    body.mobiel #hint,body.mobiel .hint{font-size:13px}
    body.mobiel #start .kaart,body.mobiel #vorm{max-width:92vw}
    #tMenu{top:118px!important}
    body.mobiel #wapen{bottom:150px!important}
    body.mobiel #melding{top:30vh!important}
    body.mobiel #zij{left:66px;top:62px;bottom:auto;width:34vw;font-size:11px;gap:.15rem}body.mobiel #zij .hoofd{font-size:12px}body.mobiel #zij .extra:nth-of-type(n+5){display:none}body.mobiel #level b{font-size:1.7rem}
    @media (max-height:500px){#start{padding:.5rem!important;place-items:start center!important}#start h1{font-size:1.5rem!important;margin:.2rem 0 .4rem!important}#start label,#start legend{font-size:.85rem}#start input,#start select,#start button{padding-top:.35rem!important;padding-bottom:.35rem!important}}
    @media (max-height:500px){#tKnoppen{grid-template-columns:repeat(4,50px);gap:6px}#tKnoppen button{width:50px;height:50px}}`;
  document.head.append(st);
  const $ = id => document.getElementById(id);

  // lopen: de stuurknuppel verschijnt waar je duim neerkomt; helemaal naar de rand = rennen
  const stok = $('tStok'), knop = $('tKnop'); let lid = null, ox = 0, oy = 0; const R = 50;
  $('tLinks').addEventListener('pointerdown', e => { if (lid !== null) return; lid = e.pointerId; ox = e.clientX; oy = e.clientY; stok.style.left = ox + 'px'; stok.style.top = oy + 'px'; stok.style.display = 'block'; e.target.setPointerCapture?.(e.pointerId); beweeg(e); });
  const beweeg = e => { if (e.pointerId !== lid) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } knop.style.transform = `translate(${dx}px,${dy}px)`; const m = Math.min(1, l / R); player.stick = { f: -dy / R, s: dx / R, ren: m > .96 && -dy / R > .7 }; if (Math.abs(player.stick.f) < .12) player.stick.f = 0; if (Math.abs(player.stick.s) < .12) player.stick.s = 0; };
  const los = e => { if (e.pointerId !== lid) return; lid = null; stok.style.display = 'none'; knop.style.transform = ''; player.stick = null; };
  $('tLinks').addEventListener('pointermove', beweeg); $('tLinks').addEventListener('pointerup', los); $('tLinks').addEventListener('pointercancel', los);

  // kijken: slepen met een vinger
  const vinger = new Map(), GEV = .0055;
  $('tRechts').addEventListener('pointerdown', e => { vinger.set(e.pointerId, [e.clientX, e.clientY]); e.target.setPointerCapture?.(e.pointerId); });
  $('tRechts').addEventListener('pointermove', e => { const v = vinger.get(e.pointerId); if (!v || !player.locked) return; const dx = e.clientX - v[0], dy = e.clientY - v[1]; v[0] = e.clientX; v[1] = e.clientY; player.yaw -= dx * GEV; player.pitch = Math.max(-1.42, Math.min(1.42, player.pitch - dy * GEV)); });
  const weg = e => vinger.delete(e.pointerId); $('tRechts').addEventListener('pointerup', weg); $('tRechts').addEventListener('pointercancel', weg);

  // knoppen
  for (const b of laag.querySelectorAll('#tKnoppen button')) {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture?.(e.pointerId);
      if (k === 'pak') return muis(false);
      if (k === 'KeyE') return toets('KeyE');
      if (k === 'hurk') { player.hurkVast = !player.hurkVast; b.classList.toggle('aan', player.hurkVast); return; }
      if (k === 'ren') { player.renVast = !player.renVast; b.classList.toggle('aan', player.renVast); return; }
      if (k === 'wapen') { spel.wap?.volgende(1); return; }
      tik(k); });
    b.addEventListener('pointerup', e => { e.preventDefault(); e.stopPropagation(); if (k === 'pak') muis(true); if (k === 'KeyE') toets('KeyE', true); });
    b.addEventListener('pointercancel', () => { if (k === 'pak') muis(true); if (k === 'KeyE') toets('KeyE', true); });
  }
  $('tMenu').addEventListener('pointerdown', e => { e.preventDefault(); stop(); });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && player.locked && player.wasVol) stop(); player.wasVol = !!document.fullscreenElement; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  addEventListener('contextmenu', e => e.preventDefault());
}

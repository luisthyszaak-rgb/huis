// Telefoonmodus: links een stuurknuppel om te lopen, rechts slepen om te kijken, en knoppen onder je rechterduim.
// Hoe vaker je een knop nodig hebt, hoe groter en hoe dichter bij je duim. Alles wat je zelden gebruikt zit in de tas.
// Aan op een aanraakscherm, of met ?mobiel in de link.
export const MOBIEL = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('mobiel');

const toets = (code, op) => dispatchEvent(new KeyboardEvent(op ? 'keyup' : 'keydown', { code, key: code, bubbles: true }));
const tik = code => { toets(code); setTimeout(() => toets(code, true), 60); };
const teken = { // eenvoudige lijntekeningen, zodat je een knop herkent zonder te lezen
  slaan: '<path d="M4 20l9-9M12 6l6 6M14 4l6 6-3 3-6-6z"/>', hand: '<path d="M8 12V5.5a1.5 1.5 0 013 0V11m0-6.5a1.5 1.5 0 013 0V11m0-5a1.5 1.5 0 013 0V14a7 7 0 01-7 7c-3 0-4.500-1.500-6-4.500L3.500 13a1.600 1.600 0 012.700-1.600L8 13.500"/>', duw: '<path d="M3 12h11m-4-5l5 5-5 5M20 4v16"/>', gooi: '<path d="M3 18C6 8 12 5 19 8m0 0l-5-3m5 3l-3 5"/>',
  ren: '<circle cx="15" cy="4.500" r="2"/><path d="M5 11l4-4 5 2-3 5 4 3-1 5M11 14l-3 4H4M14 9l2 3h4"/>', hurk: '<path d="M12 4v11m-5-5l5 5 5-5M5 20h14"/>', tas: '<path d="M6 9a6 6 0 0112 0v10a2 2 0 01-2 2H8a2 2 0 01-2-2zM9 4.500a3 3 0 016 0M6 14h12M10 14v2h4v-2"/>', lamp: '<path d="M4 9h9l4-3v12l-4-3H4zM20 9l2-1M20 12h2M20 15l2 1"/>', mic: '<path d="M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM6 11a6 6 0 0012 0M12 17v4"/>', pauze: '<path d="M8 5v14M16 5v14"/>', groep: '<circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0112 0M16 5.500a3 3 0 010 5.500M17 14a6 6 0 014 5"/>' };
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${teken[n]}</svg>`;

export function telefoon({ player, spel }) {
  if (!MOBIEL) return; document.body.classList.add('mobiel'); const S = spel.spel, opd = spel.net.opd; S.tikken = true; // korte of lange druk op E doet hetzelfde: duwen heeft een eigen knop
  // geen muisvergrendeling op een telefoon: het scherm zelf is de besturing
  const oud = player.lock.bind(player); player.el.requestPointerLock = () => Promise.resolve();
  player.lock = async () => { await oud(); player.drag = false; try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { } };
  const stop = () => { if (!player.locked) return; tas(false); player.locked = false; player.stick = null; player.keys.clear(); player.onUnlock?.(); try { document.fullscreenElement && document.exitFullscreen(); } catch { } };

  const laag = document.createElement('div'); laag.id = 'tik'; laag.innerHTML = `
    <div id="tLinks"><div id="tStok"><div id="tKnop"></div></div></div><div id="tRechts"></div>
    <div id="tKnoppen">
      <button data-k="slaan" aria-label="Slaan">${svg('slaan')}<span>Slaan</span></button>
      <button data-k="e" aria-label="Pakken of gebruiken">${svg('hand')}<span>Pak / E</span></button>
      <button data-k="duw" aria-label="Duwen of gooien"><i class="d">${svg('duw')}</i><i class="g">${svg('gooi')}</i><span>Duw</span></button>
      <button data-k="ren" aria-label="Rennen">${svg('ren')}<span>Ren</span></button>
      <button data-k="hurk" aria-label="Hurken">${svg('hurk')}</button>
      <button data-k="tas" aria-label="Tas openen" aria-expanded="false">${svg('tas')}</button>
    </div>
    <div id="tTas" role="dialog" aria-label="Tas" hidden><div class="rij">
      <button data-t="KeyF">${svg('lamp')}<span>Zaklamp</span></button><button data-t="KeyM">${svg('mic')}<span>Microfoon</span></button><button data-t="Tab">${svg('groep')}<span>Spelers</span></button><button data-t="pauze">${svg('pauze')}<span>Pauze</span></button>
    </div><p>Wapens</p><div class="wapens"></div></div>`;
  document.body.append(laag);
  const st = document.createElement('style'); st.textContent = `
    #tik{--u:clamp(.8px,.262vmin,1.15px);--r:max(10px,env(safe-area-inset-right));--b:max(10px,env(safe-area-inset-bottom));display:none;position:fixed;inset:0;z-index:5;touch-action:none;user-select:none;-webkit-user-select:none}
    body.mobiel.speelt #tik{display:block}
    #tLinks{position:absolute;left:0;top:0;bottom:0;width:42%}#tRechts{position:absolute;right:0;top:0;bottom:0;width:58%}
    #tStok{position:absolute;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:2px solid rgba(255,240,215,.35);background:rgba(20,18,16,.25);display:none}
    #tKnop{position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;background:rgba(255,240,215,.45)}
    #tik button{color:#efe6d6;padding:0;touch-action:none;font:600 11px/1.1 system-ui,sans-serif}
    #tik svg{width:46%;height:auto;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    #tKnoppen button{position:absolute;width:calc(var(--m)*var(--u));height:calc(var(--m)*var(--u));right:calc(var(--r) + var(--x)*var(--u));bottom:calc(var(--b) + var(--y)*var(--u));border-radius:50%;border:1.5px solid rgba(255,240,215,.32);background:rgba(20,18,16,.5);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;transition:background .1s,border-color .15s}
    #tKnoppen i{display:contents}#tKnoppen .g{display:none}#tKnoppen .vol .g{display:contents}#tKnoppen .vol .d{display:none}
    #tKnoppen [data-k=slaan]{--m:98;--x:0;--y:0;background:rgba(96,26,20,.55);border-color:rgba(255,190,170,.45);font-size:13px}
    #tKnoppen [data-k=e]{--m:86;--x:106;--y:0;font-size:12px}
    #tKnoppen [data-k=duw]{--m:64;--x:84;--y:92}
    #tKnoppen [data-k=ren]{--m:64;--x:200;--y:4}
    #tKnoppen [data-k=hurk]{--m:50;--x:20;--y:106}
    #tKnoppen [data-k=tas]{--m:50;--x:20;--y:172}
    #tKnoppen .kan{border-color:#ffd98a;background:rgba(120,88,30,.6)}
    #tKnoppen button.aan{background:rgba(200,160,90,.62)}#tKnoppen button.in{background:rgba(255,240,215,.38)}
    #tTas{position:absolute;right:calc(var(--r) + 84*var(--u));bottom:calc(var(--b) + 6px);width:min(21rem,calc(100vw - 110px));max-height:calc(100vh - 28px);overflow:auto;touch-action:pan-y;box-sizing:border-box;padding:12px;border-radius:10px;background:rgba(16,14,12,.93);border:1px solid rgba(255,240,215,.25)}#tTas[hidden]{display:none}
    #tTas p{margin:10px 0 6px;font:600 12px system-ui,sans-serif;color:#d5cdbf}
    #tTas .rij{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}#tTas .rij button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;height:66px;border-radius:8px;background:#2a2621;border:1.5px solid transparent;font-weight:500}#tTas .rij svg{width:26px}
    #tTas .wapens{display:grid;grid-template-columns:1fr 1fr;gap:8px}#tTas .wapens button{min-height:44px;border-radius:8px;background:#2a2621;border:1.5px solid transparent;font-size:13px;font-weight:500}
    #tTas button.aan{border-color:#ffd98a;background:#4a3a1c}
    body.kijkt-mee #tKnoppen,body.kijkt-mee #tTas{display:none}
    body.mobiel #hint{bottom:auto;top:calc(50% + 30px);font-size:13px}body.mobiel #hint kbd{display:none}body.mobiel #hint kbd+span~kbd+span{display:none}
    body.mobiel #start .kaart,body.mobiel #vorm{max-width:92vw}body.mobiel #wapen{display:none}
    body.mobiel #melding{top:27vh!important;left:calc(32vw + 24px);right:calc(var(--mr,0px) + 90px);padding:0}
    body.mobiel #zij{left:12px;top:12px;bottom:auto;width:32vw;font-size:11px;gap:.15rem}body.mobiel #zij .hoofd{font-size:12px}body.mobiel #zij .extra:nth-of-type(n+4){display:none}body.mobiel #level b{font-size:1.7rem}
    body.mobiel #spelers{left:auto;right:12px;top:34px}body.mobiel #opdracht{font-size:12px;top:8px;padding:4px 10px}body.mobiel #leven{top:37px}
    @media (orientation:portrait){body.mobiel #melding{left:0;right:0;top:36vh!important;padding:0 8vw}body.mobiel #zij{top:62px;width:52vw}body.mobiel #spelers{top:62px}}
    @media (max-height:500px){#start{padding:.5rem!important;place-items:start center!important}#start h1{font-size:1.5rem!important;margin:.2rem 0 .4rem!important}#start label,#start legend{font-size:.85rem}#start input,#start select,#start button{padding-top:.35rem!important;padding-bottom:.35rem!important}}`;
  document.head.append(st);
  const $ = id => document.getElementById(id), knopje = k => laag.querySelector(`#tKnoppen [data-k=${k}]`);

  // lopen: de stuurknuppel verschijnt waar je duim neerkomt; helemaal naar voren duwen = rennen
  const stok = $('tStok'), knop = $('tKnop'); let lid = null, ox = 0, oy = 0; const R = 50;
  $('tLinks').addEventListener('pointerdown', e => { if (lid !== null) return; tas(false); lid = e.pointerId; ox = e.clientX; oy = e.clientY; stok.style.left = ox + 'px'; stok.style.top = oy + 'px'; stok.style.display = 'block'; e.target.setPointerCapture?.(e.pointerId); beweeg(e); });
  const beweeg = e => { if (e.pointerId !== lid) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } knop.style.transform = `translate(${dx}px,${dy}px)`; const m = Math.min(1, l / R); player.stick = { f: -dy / R, s: dx / R, ren: m > .96 && -dy / R > .7 }; if (Math.abs(player.stick.f) < .12) player.stick.f = 0; if (Math.abs(player.stick.s) < .12) player.stick.s = 0; };
  const renUit = () => { player.renVast = false; knopje('ren').classList.remove('aan'); };
  const los = e => { if (e.pointerId !== lid) return; lid = null; stok.style.display = 'none'; knop.style.transform = ''; player.stick = null; renUit(); };
  $('tLinks').addEventListener('pointermove', beweeg); $('tLinks').addEventListener('pointerup', los); $('tLinks').addEventListener('pointercancel', los);

  // kijken: slepen met een vinger, ook als die vinger op een knop begon (zo kun je slaan en meedraaien)
  const vinger = new Map(), GEV = .0055;
  const kijk = e => { const v = vinger.get(e.pointerId); if (!v || !player.locked) return; const dx = e.clientX - v[0], dy = e.clientY - v[1]; if (v[2] && !v[3]) { if (Math.hypot(dx, dy) < 9) return; v[3] = 1; v[0] = e.clientX; v[1] = e.clientY; return; } v[0] = e.clientX; v[1] = e.clientY; player.yaw -= dx * GEV; player.pitch = Math.max(-1.42, Math.min(1.42, player.pitch - dy * GEV)); };
  const weg = e => vinger.delete(e.pointerId), Z = $('tRechts');
  Z.addEventListener('pointerdown', e => { tas(false); vinger.set(e.pointerId, [e.clientX, e.clientY]); Z.setPointerCapture?.(e.pointerId); }); Z.addEventListener('pointermove', kijk); Z.addEventListener('pointerup', weg); Z.addEventListener('pointercancel', weg);

  // knoppen
  const groot = f => f && f.act.type === 'los' && S.groot(f.act) && f.act.d?.p; let sleep = false, duwT = 0;
  const neer = { slaan: () => tik('KeyQ'),
    // E: iets zwaars houd je vast zolang je duim erop blijft; al de rest is één tik
    e: () => { const f = S.vast ? null : S.richt(); if (groot(f) && !f.act.zit && !S.gekanteld(f.act.d) && !S.punten?.nu) { S.sleepBegin(f.act.d, f.p); sleep = !!S.sleep; if (sleep) return; } toets('KeyE'); },
    // duwen: tik = omstoten of gooien; vasthouden op een stoel of tafel = verslepen
    duw: () => { if (S.vast) return S.gooi(); const f = S.richt(); if (!f || f.act.type !== 'los') { S.schouder?.(); return; } if (groot(f)) duwT = setTimeout(() => { duwT = 0; S.sleepBegin(f.act.d, f.p); sleep = !!S.sleep; }, 260); else S.stoot(f.act.d, f.p); },
    ren: () => { player.renVast = !player.renVast; if (player.renVast && player.hurkVast) neer.hurk(); knopje('ren').classList.toggle('aan', player.renVast); },
    hurk: () => { player.hurkVast = !player.hurkVast; if (player.hurkVast) renUit(); knopje('hurk').classList.toggle('aan', player.hurkVast); },
    tas: () => tas($('tTas').hidden) };
  const op = { e: () => { if (sleep) { sleep = false; S.sleepEind(); } else toets('KeyE', true); }, duw: () => { if (duwT) { clearTimeout(duwT); duwT = 0; const f = S.richt(); if (f?.act.type === 'los') S.stoot(f.act.d, f.p); } if (sleep) { sleep = false; S.sleepEind(); } } };
  for (const b of laag.querySelectorAll('#tKnoppen button')) { const k = b.dataset.k, uit = e => { if (!b.classList.contains('in')) return; e.preventDefault(); b.classList.remove('in'); weg(e); op[k]?.(); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!player.locked) return; b.setPointerCapture?.(e.pointerId); b.classList.add('in'); vinger.set(e.pointerId, [e.clientX, e.clientY, 1, 0]); if (k !== 'tas') tas(false); neer[k](); }); b.addEventListener('pointermove', kijk); b.addEventListener('pointerup', uit); b.addEventListener('pointercancel', uit); }

  // de tas: zaklamp, microfoon, spelers, pauze en je wapens
  function tas(aan) { const t = $('tTas'); if (t.hidden === !aan) return; t.hidden = !aan; knopje('tas').classList.toggle('aan', aan); knopje('tas').setAttribute('aria-expanded', aan); if (aan) vul(); }
  const vul = () => { const w = spel.wap; laag.querySelector('.wapens').replaceChildren(...(w ? w.lijst() : []).map(i => { const b = document.createElement('button'); b.type = 'button'; b.textContent = w.naam(i) + (w.rest(i) < 1e6 ? ` · ${w.rest(i)}×` : ''); b.className = i === w.keus ? 'aan' : ''; b.addEventListener('click', () => { w.kies(i); tas(false); }); return b; })); laag.querySelector('[data-t=KeyF]').classList.toggle('aan', !!S.zak); laag.querySelector('[data-t=KeyM]').classList.toggle('aan', spel.net.stem.stand === 'aan' && !spel.net.stem.dicht); laag.querySelector('[data-t=Tab]').classList.toggle('aan', !$('spelers').classList.contains('weg')); };
  for (const b of laag.querySelectorAll('[data-t]')) b.addEventListener('click', () => { const t = b.dataset.t; if (t === 'pauze') return stop(); tik(t); if (t === 'KeyF') tas(false); else setTimeout(vul, 120); });

  // de knoppen zeggen wat ze nu doen
  setInterval(() => { if (!player.locked) return; const f = S.kijkt, vast = !!S.vast, pt = S.punten?.nu, red = !player.neer && opd.wie?.(), e = knopje('e'), d = knopje('duw'); const zet = (b, t) => { const s = b.querySelector('span'); if (s.textContent !== t) s.textContent = t; };
    zet(e, red ? 'Help' : vast ? 'Leg neer' : pt ? pt.houd ? 'Houd vast' : pt.pak ? 'Pak' : 'Gebruik' : f ? groot(f) && !f.act.zit ? 'Til op' : f.act.type === 'los' && !f.act.groot ? 'Pak' : f.act.type === 'draai' || f.act.type === 'schuif' ? 'Open' : 'Gebruik' : 'Pak / E'); e.classList.toggle('kan', !!(red || vast || pt || f)); zet(d, vast ? 'Gooi' : 'Duw'); d.classList.toggle('vol', vast); d.classList.toggle('kan', vast || f?.act.type === 'los'); const w = spel.wap; if (w) zet(knopje('slaan'), w.soort() === 'schiet' ? 'Schiet' : 'Slaan'); if (!$('tTas').hidden && player.neer) tas(false); }, 120);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && player.locked && player.wasVol) stop(); player.wasVol = !!document.fullscreenElement; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  addEventListener('contextmenu', e => e.preventDefault());
}

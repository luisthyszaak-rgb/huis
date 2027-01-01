import * as THREE from 'three';
import './volhard.js';
import { ruimOp } from './zuinig.js';
import { buildWorld } from './world.js';
import { ROOMS, roomAt, buren } from './plan.js';
import { Post } from './post.js';
import { Film } from './film.js';
import { Player } from './player.js';
import { buildBody, Robot, KLEUREN, KLEDING } from './robot.js';
import { zichtbaar } from './zicht.js';
import { Spel } from './spel.js';
import { Net } from './net.js';
import { begin } from './scherm.js';
import { Opdracht } from './opdracht.js';
import { Monsters } from './monster.js';
import { Wapens } from './wapen.js';
import { Missies } from './missie.js';
import { Bergplekken } from './bergplek.js';
import { FX } from './fx.js';
import { Punten } from './punt.js';
import { Sfeer } from './sfeer.js';
import { Toekijk } from './toekijk.js';
import { Dood } from './dood.js';
import { telefoon, MOBIEL } from './touch.js';
import { Verhaal } from './verhaal.js';
import { Ontsnap } from './ontsnap.js';
import { beurs } from './beurs.js';
import { laadscherm } from './laden.js';

const q = new URLSearchParams(location.search), $ = id => document.getElementById(id), TEST = q.has('shots') || q.has('test') || q.has('e2e');
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
// valt de grafische kaart weg (te weinig geheugen), dan niet met een zwart scherm blijven zitten
$('c').addEventListener('webglcontextlost', () => { if (TEST) return; document.exitPointerLock?.(); const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-content:center;gap:1rem;text-align:center;background:#12110f;color:#efeae1;padding:1.5rem'; d.innerHTML = '<p style="margin:0;max-width:26rem">Het beeld viel weg: je toestel had te weinig grafisch geheugen. Sluit andere vensters en laad het spel opnieuw. Je level is bewaard.</p>'; const b = document.createElement('button'); b.textContent = 'Opnieuw laden'; b.onclick = () => location.reload(); d.append(b); document.body.append(d); });
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(64, 1, .04, 100), post = new Post(renderer);
const laad = laadscherm(MOBIEL), msg = t => { laad.zet(t); (window.laadlog ??= []).push([performance.now() | 0, t]); };
let film = null, scale = MOBIEL ? .5 : .7, expo = 1, dbg = 0, dbgY = 1.1, now = { r: 'HAL', n: 0, zie: new Set() };
function resize(w = innerWidth, h = innerHeight) { const dpr = Math.min(devicePixelRatio, 1.5) * scale, W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr)); renderer.setPixelRatio(1); renderer.setSize(W, H, false); post.size(W, H); film?.maat(W, H); camera.aspect = w / h; camera.updateProjectionMatrix(); }

try {
  const world = await buildWorld(scene, renderer, msg);
  msg('Robots bouwen'); const body = await buildBody(scene, world, 0);
  const player = new Player(camera, $('c'), world.house.colliders);
  msg('Deuren en voorwerpen klaarzetten'); const spel = await Spel.maak(scene, world, player, camera, renderer); let net = null, mon = null, wap = null, mis = null, mee = null, dood = null, vh = null, pnt = null, fx = null, sfeer = null; const pop = []; // pop = robots op testfoto's
  for (const m of world.mirrors) { // hoofd is alleen in de spiegel zichtbaar; spiegels spiegelen elkaar niet
    const f = m.onBeforeRender, K = m.userData.room; m.onBeforeRender = (r, s, c) => {
      if (c !== camera) return; const far = m.position.distanceTo(c.position) > 2.5; if (far && now.n % 3) return; // ver weg: minder vaak verversen
      const zie = new Set([K, ...buren(K).filter(b => world.deuren[K].some(d => d.buur === b && world.openheid[d.p.id] > .01))]); world.toon(k => zie.has(k)); body.head(true); const o = world.mirrors.filter(k => k !== m && k.visible); o.forEach(k => k.visible = false); const sc = world.contact.mesh.visible; f.call(m, r, s, c); world.contact.mesh.visible = sc; o.forEach(k => k.visible = true); world.toon(k => now.zie.has(k)); body.head(false);
    };
  }
  film = new Film({ renderer, scene, world, post });
  const cube = new Float32Array(18), kijk = new THREE.Vector3();
  // tuin: alles wat daar leeft of beweegt; ctx = wat de plekken over jou mogen weten
  const zv = new THREE.Vector3(), pvm = new THREE.Matrix4(), ctx = { p: player.pos, richting: new THREE.Vector3(), ren: false, ziet: (p, h) => { zv.set(p.x, p.y + h, p.z).applyMatrix4(pvm); return zv.z < 1 && zv.z > -1 && Math.abs(zv.x) < 1.12 && Math.abs(zv.y) < 1.25 && !spel.muur(camera.position, new THREE.Vector3(p.x, p.y + h, p.z), Math.max(.3, camera.position.distanceTo(p) - .4)); }, klank: (n, p, ...x) => player.audio?.[n]?.([p.x, p.y, p.z], ...x), schud: k => fx?.schud(k) };
  const buiten = (dt, r) => { const T = world.tuin, in_ = r === 'TUIN', zie = in_ || now.zie.has('TUIN'), hal = world.lampen.HAL; T.lampen[T.lampen.length - 1].I = 1.5; T.lampen[T.lampen.length - 1].niveau = world.openheid.tuin * hal.niveau; for (const m of world.noordRamen) m.visible = !in_; const A = player.audio; if (A) { A.wind ??= A.buiten(); const k = in_ ? T.inKot(camera.position) ? .5 : 1 : zie ? .35 : 0; if (k !== A.windK) A.wind(A.windK = k); if (k && (T.roep = (T.roep ?? 6) - dt) < 0) { T.roep = 9 + Math.random() * 20; const a = Math.random() * 6.28, q = [7 + Math.cos(a) * 24, 6, -15 + Math.sin(a) * 22], n = Math.random(); A[n < .45 ? 'uil' : n < .7 ? 'raaf' : n < .85 ? 'huil' : 'kraak'](q, ...(n < .85 ? [] : [1.2, .5, .5])); } } T.update(dt, camera.position, zie); if (!zie) return; pvm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); camera.getWorldDirection(ctx.richting); ctx.ren = player.speed > 1.9; T.mijnGraf(net?.naam || 'JIJ'); if (dt < .3) for (const f of T.bezig) f(dt, ctx); };
  const exposure = () => { // ogen wennen aan het licht, maar donker blijft donker
    const p = camera.position, d = camera.getWorldDirection(kijk), r0 = now.r; let s = 0; for (const a of [.4, 1.5, 2.8]) { let x = p.x, y = p.y, z = p.z; for (let t = 0; t < a; t += .25) { const nx = p.x + d.x * t, ny = p.y + d.y * t, nz = p.z + d.z * t; const r = roomAt(nx, ny, nz); if (!now.zie.has(r) || (ROOMS[r].y - .3 > ny || ny > ROOMS[r].y + ROOMS[r].h)) break; x = nx; y = ny; z = nz; } const kr = world.lichtOp(x, y, z, cube); let l = kr === 'TUIN' ? .16 * world.tuin.maanDeel : 0; for (let i = 0; i < 18; i += 3) l += cube[i] * .3 + cube[i + 1] * .59 + cube[i + 2] * .11; s += Math.log(l / 6 + .012 + spel.zakGloed()); } return Math.min(11, 1.75 / Math.pow(Math.exp(s / 3), .66)) * (r0 === 'TUIN' ? world.tuin.inKot(p) ? .8 : .4 : 1); // buiten blijft het nacht
  };
  function frame(dt, t) {
    mee?.voor(dt); player.update(dt); mee?.camera_(dt); dood?.update(dt); dood?.camera_(dt); spel.update(dt, t); const [hp, hr] = spel.handPunt(); body.update(dt, player, hp, hr || undefined); body.light();
    if (dbg) { const a = player.bodyYaw; camera.position.set(player.pos.x - Math.sin(a) * dbg, player.pos.y + dbgY, player.pos.z - Math.cos(a) * dbg); camera.lookAt(body.root.position.x, player.pos.y + dbgY - .1, body.root.position.z); body.head(true); }
    camera.updateMatrixWorld(); const r = roomAt(camera.position.x, camera.position.y, camera.position.z); now = { r, n: now.n + 1, zie: zichtbaar(camera, r, world.openheid) }; world.toon(k => now.zie.has(k)); buiten(dt, r); spel.licht(now.zie); net?.update(dt, now.zie); vh?.update(dt); if (!vh?.pauze) mon?.update(dt, now.zie); pnt?.update(dt); if (!vh?.pauze) mis?.update(dt); wap?.update(dt); fx?.update(dt); sfeer?.update(dt); for (const b of pop) { b.r.praat = b.praat; b.r.pose(dt, b); b.r.licht(b.pos.y); }
    const e = exposure(); expo += (e - expo) * (dt > .5 ? 1 : 1 - Math.exp(-dt * (e < expo ? 2.6 : .9))); renderer.info.reset(); if (world.maanramen.has(r) || r === 'TUIN') body.shadow(renderer); film.voor(camera, now, body); film.lucht(camera, now, sfeer?.L); post.render(scene, camera, expo, t); mee?.na();
  }

  if (q.has('e2e')) { scale = 1; Object.defineProperty(window, 'devicePixelRatio', { value: 1 }); resize(960, 540); const foto = async n => { for (let i = 0; i < 3; i++) frame(.6, i); for (let i = 0; i < 3; i++) frame(1 / 60, 3); const blob = await new Promise(r => $('c').toBlob(r)); await fetch(`/save/shots/${n}.png`, { method: 'POST', body: blob }); };
    if (q.has('taferelen')) await (await import('/tools/taferelen.js')).taferelen({ player, world, spel, camera, foto, alleen: q.get('taferelen') }); await (await import('/tools/e2e.js')).test({ player, world, spel, camera }); }
  else if (q.has('shots')) { scale = 1; // testfoto's: ?shots=naam:kamer,x,z,yaw,pitch,hurk,dbg,dbgY;...&zak=1&aan=KIN,LOG&open=sal,bib
    const W = +(q.get('w') || 1280), Hh = +(q.get('h') || 720); Object.defineProperty(window, 'devicePixelRatio', { value: 1 }); resize(W, Hh); let log = ''; if (q.has('rust')) { const [a, b] = spel.rusten(); await fetch('/save/shots/rust.txt', { method: 'POST', body: JSON.stringify(a) }); await fetch('/save/shots/rustlog.txt', { method: 'POST', body: b || 'geen' }); } for (const r of (q.get('aan') || '').split(',')) if (world.lampen[r]) world.lampen[r].vast = world.lampen[r].niveau = 1; for (const r of (q.get('uit') || '').split(',')) if (world.lampen[r]) world.lampen[r].vast = world.lampen[r].niveau = 0; for (const d of (q.get('open') || '').split(',')) if (d) spel.zetDeur(d, 1); if (q.get('zak')) spel.zaklamp(true);
    for (const s of (q.get('robots') || '').split(';')) if (s) { const [k, K, x, z, yaw, gait = 0, praat = 0, phase = 0, crouch = 0, zit = 0] = s.split(',').map((x, i) => i === 1 ? x : +x), R = ROOMS[K]; pop.push({ r: new Robot(scene, world, k), praat, pos: new THREE.Vector3(x, R.y, z), yaw: yaw * Math.PI / 180, bodyYaw: yaw * Math.PI / 180, pitch: 0, crouch, zitT: zit ? 1 : 0, zitLijf: R.y + zit, gait, phase, hand: null }); }
    for (const s of q.get('shots').split(';')) {
      const [name, v] = s.split(':'), p = v.split(','), R = ROOMS[p[0]], [x, z, yaw, pitch = 0, hurk = 0] = p.slice(1).map(Number); player.zet(x, z, R.y, yaw * Math.PI / 180); player.pitch = pitch * Math.PI / 180; player.crouch = hurk; player.test = 0; dbg = Number(p[6] || 0); dbgY = Number(p[7] || 1.1); player.locked = true; if (hurk) player.keys.add('KeyC'); else player.keys.clear();
      frame(1, 1); frame(1 / 60, 1); frame(1 / 60, 1); const gl = renderer.getContext(), px = new Uint8Array(4), N = 8; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t0 = performance.now(); for (let i = 0; i < N; i++) { frame(1 / 60, i); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } const ms = (performance.now() - t0) / N;
      if (q.has('prof')) { const meet = (n, f, k = 12) => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const a = performance.now(); for (let i = 0; i < k; i++) f(i); const c = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); log += `   ${n}: cpu ${((c - a) / k).toFixed(1)} totaal ${((performance.now() - a) / k).toFixed(1)}\n`; };
        const beeld = () => post.render(scene, camera, expo, 0); meet('speler', () => player.update(.016)); meet('spel', () => spel.update(.016, 1)); meet('natuurkunde', () => spel.W.step()); meet('maanschaduw huis', () => world.maanSchaduw(), 3); log += `   wakker: ${[...spel.wakker].map(d => d.act.naam + '@' + d.kamer + ' ' + d.p.distanceTo(d.c).toFixed(3)).join(', ')}\n`; meet('lichaam', () => body.update(.016, player)); meet('lichaamslicht', () => body.light()); meet('losse dingen licht', () => spel.licht(now.zie)); meet('belichting', exposure); meet('zicht', () => zichtbaar(camera, now.r, world.openheid)); meet('maanschaduw lichaam', () => body.shadow(renderer)); meet('beeld', beeld);
        body.root.visible = false; meet('beeld zonder lichaam', beeld); for (const d of world.ding) d.group.visible = false; meet('+ zonder losse dingen', beeld); for (const m of world.mirrors) m.visible = false; meet('+ zonder spiegels', beeld); world.contact.mesh.visible = false; world.groups[p[0]].children.forEach(o => { if (o.material?.defines?.BAKE_V !== undefined) o.visible = false; }); meet('+ alleen muren', beeld); world.toon(() => false); meet('+ niets (nabewerking)', beeld); body.root.visible = true; for (const m of world.mirrors) m.visible = true; world.contact.mesh.visible = true; world.groups[p[0]].children.forEach(o => o.visible = true); }
      log += `${name}: ${ms.toFixed(1)} ms, ${renderer.info.render.calls} calls, ${(renderer.info.render.triangles / 1e3).toFixed(0)}k tri, belichting ${expo.toFixed(2)}, ziet ${[...now.zie]}\n`; const blob = await new Promise(r => $('c').toBlob(r)); await fetch(`/save/shots/${name}.png`, { method: 'POST', body: blob });
    }
    const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); log += x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; await fetch('/save/shots/done.txt', { method: 'POST', body: log });
  } else {
    resize(); addEventListener('resize', () => resize()); window.spel = { player, world, renderer, body, camera, spel, frame, film, post, get nu() { return now; }, get schaal() { return scale; } };
    msg('Beeld klaarzetten'); await renderer.compileAsync?.(scene, camera); frame(1, 0); window.spel.vrij = ruimOp(renderer, scene); laad.klaar(); $('start').classList.add('zichtbaar');
    const meld = t => { try { if ((meld.n = (meld.n || 0) + 1) <= 20) net?.stuur({ t: 'fout', m: String(t).slice(0, 1500) }); } catch { } }; addEventListener('error', e => meld((e.error?.stack || e.message) + ' @' + e.filename + ':' + e.lineno)); addEventListener('unhandledrejection', e => meld('belofte: ' + (e.reason?.stack || e.reason)));
    net = window.spel.net = new Net({ scene, world, player, spel, body, camera }); spel.thuis(); const opd = new Opdracht({ scene, world, player, spel, net, camera }); fx = new FX(scene, camera, renderer); pnt = new Punten({ spel, opd, player, camera }); mon = window.spel.mon = new Monsters({ scene, world, player, spel, net, opd, fx, camera }); wap = window.spel.wap = new Wapens({ scene, world, player, spel, net, opd, mon, camera, fx, punten: pnt }); dood = window.spel.dood = new Dood({ scene, world, player, spel, net, opd, mon, camera, fx, body }); mis = window.spel.mis = new Missies({ scene, world, player, spel, net, opd, mon, camera, fx, punten: pnt }); wap.berg = new Bergplekken({ world, player, spel, opd, punten: pnt }); sfeer = window.spel.sfeer = new Sfeer({ scene, world, player, spel, net, opd, mon, camera, post, fx }); { const o = { scene, world, player, spel, net, opd, mon, mis, wap, fx, camera, pnt, post }; window.spel.vh = new Verhaal(o); window.spel.uit = new Ontsnap(o); window.spel.beurs = beurs; vh = { get nu() { return opd.verhaal; }, get pauze() { return opd.verhaal?.pauze; }, update(dt) { opd.verhaal?.update(dt); } }; } begin({ net, player, spel, opd, KLEUREN, KLEDING, verhaal: window.spel.vh, ontsnap: window.spel.uit }); mee = window.spel.mee = new Toekijk({ net, opd, player, spel, camera, body }); dood.mee = mee; telefoon({ player, spel: window.spel });
    let last = performance.now(), acc = 0, n = 0; const loop = t => { const dt = Math.min(.05, (t - last) / 1000), raw = t - last; last = t; if (q.has('test')) { requestAnimationFrame(loop); if (q.get('test') !== 'loop') return; }
      if (raw < 200) { acc += raw; n++; } if (n >= 20) { const ms = acc / n; acc = n = 0; film.tempo(ms, scale); const s = ms > 27 ? Math.max(.42, scale * Math.max(.75, Math.sqrt(23 / ms))) : ms < 17.5 && scale < 1 ? Math.min(1, scale * 1.06) : scale; if (Math.abs(s - scale) > .01) { scale = s; resize(); } } if (!q.has('test')) requestAnimationFrame(loop); try { frame(dt, t / 1000); } catch (e) { const k = String(e.message); if (!(loop.fout ??= new Set()).has(k)) { loop.fout.add(k); console.error(e); meld('beeld: ' + e.stack); } } };
    requestAnimationFrame(loop);
  }
} catch (e) { console.error(e); laad.fout(e.message); if (TEST) fetch('/save/shots/done.txt', { method: 'POST', body: 'FOUT ' + e.stack }); }

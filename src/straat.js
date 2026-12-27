// De straat achter de tuinpoort: nat asfalt, een rij oude gevels, lantaarns, hekken, een neonbord en een auto met de lichten nog aan.
// Alles staat er door een paar regels code: elk soort onderdeel (steen, raam, spijl, lamp) is één tekenopdracht met honderden kopieën.
import * as THREE from 'three';
import { shared, tuinGL } from './shading.js';
import { MOBIEL } from './touch.js';

export const STRAAT = { x0: -46, x1: 60, stoep: -30.15, weg: [-41, -34.8], gevel: -42.9, y: -.3 };
const { x0, x1, stoep, weg, gevel, y: Y } = STRAAT, P = 11, LAMP = [[1.5, -34.45], [7, -41.35]], LH = 4.35; // lantaarns: om de P meter, twee rijen
const brandt = (rij, k) => rij ? ((k - 1) % 4 + 4) % 4 !== 0 : ((k % 3) + 3) % 3 !== 0;
const NEON = [12.4, 4.6, gevel + .55], AUTO = [3.4, -36.3]; // auto kijkt naar het oosten

// licht van de straat zelf, per punt uitgerekend
const kop = `
uniform vec3 sNeon,sAuto; float gStr=0.;
vec3 sPunt(vec3 L,vec3 p,vec3 n,float bereik){ vec3 l=L-p; float a2=dot(l,l),f=max(0.,1.-a2/(bereik*bereik)); return vec3((max(0.,dot(n,l)/sqrt(a2+1e-5))*.92+.08)*f*f/(a2+.5)); }
vec3 straatL(vec3 p,vec3 n){ vec3 s=vec3(0.);
  for(int r=0;r<2;r++){ float ox=r==0?${LAMP[0][0].toFixed(2)}:${LAMP[1][0].toFixed(2)},z=r==0?${LAMP[0][1]}:${LAMP[1][1]},k=floor((p.x-ox)/${P}.+.5); for(int j=-1;j<2;j++){ float K=k+float(j),aan=r==0?step(.5,mod(K,3.)):step(.5,mod(K-1.,4.)); if(aan>.5) s+=vec3(1.,.6,.27)*7.5*sPunt(vec3(ox+K*${P}.,${(LH - .55).toFixed(2)},z),p,n,11.); } }
  s+=sNeon*3.2*sPunt(vec3(${NEON[0]},${NEON[1]},${(NEON[2] + .5).toFixed(2)}),p,n,10.);
  for(int i=0;i<2;i++){ vec3 l=p-vec3(${(AUTO[0] + 2.15).toFixed(2)},.36,${AUTO[1]}+(i==0?-.55:.55)); float a=length(l); vec3 d=l/a; float c=dot(d,normalize(vec3(1.,-.045,0.))); s+=sAuto*3.4*pow(smoothstep(.8,1.,c),2.)*(max(0.,-dot(n,d))*.9+.1)/(a*a*.35+1.)*smoothstep(26.,8.,a); }
  return s; }`;
const licht = s => s.replace('irradiance+=bE;', 'irradiance+=bE+straatL(vWp,wN);');
// afbeelding op wereldmaat, zodat een kopie van een blok in elke afmeting klopt
const wereldUv = m => `{ vec3 sp=(instanceMatrix*vec4(position,1.)).xyz, sn=abs(mat3(instanceMatrix)*normal); vec2 u=sn.y>max(sn.x,sn.z)?sp.xz:sn.x>sn.z?sp.zy:sp.xy; u/=${m.toFixed(2)}; vMapUv=u; vNormalMapUv=u; vRoughnessMapUv=u; }`;

export function maakStraat(W) {
  const { T, M4 } = W, U = { sNeon: { value: new THREE.Vector3() }, sAuto: { value: new THREE.Vector3() } }; let z = 90217; const r = () => (z = z * 16807 % 2147483647) / 2147483647; // eigen toeval: de tuin zelf blijft precies zoals hij was
  const opt = (sleutel, o = {}) => ({ sleutel: 'str' + sleutel, ao: '1.', ...o, uniforms: { ...U, ...o.uniforms }, kop: kop + (o.kop || ''), frag: s => licht(o.frag ? o.frag(s) : s) });
  const scan = (naam, size, color, sleutel, o = {}) => T.scan(naam, { size, color, ...o, opt: opt(sleutel, { vert: wereldUv(size) }) });
  const doos = new THREE.BoxGeometry(1, 1, 1), lijst = {}, tel = { n: 0 };
  const zet = (soort, x, y, zz, w, h, d, kl, rot) => { const L = lijst[soort] ??= { M: [], C: [] }, m = new M4().compose(new THREE.Vector3(x, y, zz), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(w, h, d)); L.M.push(m); L.C.push(new THREE.Color(kl ?? 0xffffff)); tel.n++; };
  const groep = new THREE.Group(); groep.name = 'straat'; T.groep.add(groep);
  const kopie = (soort, g, mat) => { const L = lijst[soort]; if (!L) return; const q = new THREE.InstancedMesh(g, mat, L.M.length); L.M.forEach((m, i) => { q.setMatrixAt(i, m); q.setColorAt(i, L.C[i]); }); q.computeBoundingSphere(); q.receiveShadow = true; groep.add(q); return q; };

  // ---- wegdek ----
  const grond = (za, zb, y, naam, size, color, sleutel, frag, kop2) => { const g = new THREE.PlaneGeometry(x1 - x0, zb - za, 1, 1); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (za + zb) / 2); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / size, -p.getZ(i) / size); const m = T.scan(naam, { color, size, opt: opt(sleutel, { frag, kop: kop2 }) }), q = new THREE.Mesh(g, m); q.receiveShadow = true; groep.add(q); return q; };
  // asfalt: grof, donker, overal vochtig en in de kuilen staan plassen die spiegelen
  const nat = (kuil, basis) => s => s.replace('#include <map_fragment>', `{ vec2 g=vWp.xz; vec3 a=texture2D(map,vMapUv).rgb,b=texture2D(map,vMapUv*3.7+.4).rgb; float v1=texture2D(vlek,g*.045+.13).r,v2=texture2D(vlek,g*.21).g,v3=texture2D(vlek,g*1.9).r; float spoor=min(abs(abs(g.y+36.3)-.75),abs(abs(g.y+39.5)-.75));
      gStr=smoothstep(${kuil},${kuil}+.13,v1*.62+v2*.3+v3*.08+.07*exp(-spoor*spoor*9.)); vec3 c=mix(a,b,.55); c*=${basis}; c*=.75+.5*v2; diffuseColor.rgb*=c*mix(1.,.42,gStr); }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.34,.55,texture2D(roughnessMap,vRoughnessMapUv).g),.05,gStr);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(mix(normal,nonPerturbedNormal,gStr*.94));')
    .replace('#include <opaque_fragment>', 'outgoingLight=natSpiegel(outgoingLight,totalDiffuse,reflectedLight.directSpecular,reflectedLight.indirectSpecular,vWp,normal,mix(.42,1.,gStr),(1.-gStr)*.022);\n#include <opaque_fragment>');
  grond(weg[0], weg[1], Y, 'concrete_floor_damaged_01', 3.1, 0x5a5d63, 'weg', nat(.5, '.62'));
  grond(weg[1] + .14, stoep, Y + .13, 'mossy_cobblestone', 1.9, 0x8e8c88, 'stoep', nat(.6, '.8')); grond(gevel - .2, weg[0] - .14, Y + .13, 'mossy_cobblestone', 1.9, 0x8e8c88, 'stoep', nat(.6, '.8'));
  for (let x = x0; x < x1; x += 1) for (const s of [weg[1] + .07, weg[0] - .07]) zet('steen', x + .5, Y + .04, s, .985, .2, .15, r() < .5 ? 0x8f8d86 : 0x7c7a75);
  for (let x = x0; x < x1; x += 3.4) if (r() > .16) zet('verf', x, Y + .002, -37.9, 1.5, .006, .11, 0x8c8a80);
  for (const [x, s] of [[-3, -36.6], [9.6, -39.2], [20, -36.4]]) zet('ijzer', x, Y + .001, s, .7, .012, .7, 0x6a6a6a);

  // ---- gevels: elk huis is een recept (breedte, verdiepingen, soort top); de stenen, ramen en lijsten volgen daaruit ----
  const ramen = [], KL = [0xb08a78, 0x9a8f86, 0x8a6a5c, 0xa39a8c, 0x7d7470, 0xa87f6a]; let x = x0 + 1, i = 0;
  while (x < x1 - 6) {
    const b = 5.4 + r() * 2.6, vd = 2 + (r() * 2.4 | 0), hv = 2.9 + r() * .4, H = vd * hv + .5, kl = KL[r() * KL.length | 0], cx = x + b / 2, vz = gevel - r() * .25, top = i % 3, dp = 7, k = b > 6.6 ? 3 : 2, dood = r() < .2;
    zet('muur', cx, H / 2 + Y - .2, vz - dp / 2, b, H + .4, dp, kl); zet('steen', cx, Y + .42, vz + .03, b, .62, .1, 0x86827a); zet('steen', cx, H + Y - .06, vz + .07, b + .06, .2, .26, 0x9a948a);
    if (top === 0) { const n = 5; for (let j = 0; j < n; j++) { const w = b * (1 - (j + 1) / (n + .6)); zet('muur', cx, H + Y + .32 + j * .62, vz - .17, w, .64, .34, kl); zet('steen', cx, H + Y + .67 + j * .62, vz - .17, w + .12, .08, .44, 0x9a948a); } ramen.push([cx, H + Y + 1.05, vz + .012, .7, 1.05, r() < .15]); } // trapgevel
    const hd = top === 1 ? .95 : .72, dl = b / 2 / Math.cos(hd); if (top !== 2) for (const s of [-1, 1]) zet('lei', cx + s * b / 4, H + Y + b / 4 * Math.tan(hd) - .04, vz - dp / 2 - (top === 0 ? .2 : -.12), dl + .12, .1, dp, 0x77797f, [0, 0, -s * hd]);
    if (top === 1) { const n = 9; for (let j = 0; j < n; j++) { const h = b / 2 * Math.tan(hd) / n; zet('muur', cx, H + Y + h * (j + .5), vz - .15, b * (1 - (j + .75) / n), h + .02, .3, kl); } ramen.push([cx, H + Y + .95, vz + .012, .75, 1, r() < .2]); } // puntgevel
    if (top === 2) { zet('steen', cx, H + Y + .28, vz + .02, b + .1, .5, .3, 0x8d877d); for (let j = 0; j < b / .42 - 1; j++) zet('steen', x + .25 + j * .42, H + Y - .28, vz + .1, .12, .3, .2, 0x9a948a); }
    zet('muur', x + .7 + r() * (b - 1.4), H + Y + (top === 2 ? .9 : b / 2 * Math.tan(hd) * .8), vz - 2.4, .7, 2.6, .6, kl); // schoorsteen
    const deur = r() * k | 0, stap = b / k; for (let v = 0; v < vd; v++) for (let j = 0; j < k; j++) { const mx = x + stap * (j + .5); if (v === 0 && j === deur) { zet('hout', mx, Y + 1.32, vz + .02, .98, 2.2, .07, [0x4a2a20, 0x26332c, 0x2a2f3a, 0x3a3026][r() * 4 | 0]); for (const s of [-1, 1]) zet('steen', mx + s * .58, Y + 1.35, vz + .05, .16, 2.4, .14, 0x9a948a); zet('steen', mx, Y + 2.62, vz + .05, 1.4, .18, .18, 0x9a948a); zet('steen', mx, Y + .2, vz + .3, 1.3, .16, .6, 0x8a867e); ramen.push([mx, Y + 2.86, vz + .02, .9, .28, r() < .3]); continue; }
      const w = Math.min(1.15, stap * .52), h = v ? 1.75 - v * .1 : 1.7, my = Y + v * hv + 1.85; ramen.push([mx, my, vz + .012, w, h, !dood && r() < .24]); zet('steen', mx, my - h / 2 - .07, vz + .07, w + .3, .12, .24, 0x9a948a); zet('steen', mx, my + h / 2 + .11, vz + .03, w + .34, .22, .14, 0x9a948a); if (dood && r() < .7) for (let q = 0; q < 3; q++) zet('hout', mx + (r() - .5) * .1, my - h * .3 + q * h * .3, vz + .07, w + .25, .17, .03, 0x7a6f62, [0, 0, (r() - .5) * .3]); }
    zet('ijzer', x + .04, H / 2 + Y, vz + .09, .09, H, .09, 0x6a5648); x += b + (r() < .12 ? 1.3 : .015); i++;
  }
  // ---- hekjes voor de gevels: honderden spijlen ----
  for (let a = x0; a < x1; a += 9.3) { const n = MOBIEL ? 24 : 46, l = 5.6; if (Math.abs(a + l / 2 - NEON[0]) < 4) continue; for (let j = 0; j < n; j++) { zet('ijzer', a + l * j / n, Y + .68, gevel + .62, .022, 1.02 + (j % 6 ? 0 : .14), .022, 0x3a3a3c); } for (const h of [.32, 1.06]) zet('ijzer', a + l / 2, Y + h, gevel + .62, l, .035, .03, 0x3a3a3c); }
  // ---- lantaarns ----
  const lampen = []; LAMP.forEach(([ox, lz], rij) => { for (let k = Math.ceil((x0 - ox) / P); ox + k * P < x1; k++) { const lx = ox + k * P, aan = brandt(rij, k), s = rij ? 1 : -1; zet('paal', lx, Y + .35, lz, .2, .7, .2, 0x3c3e40); zet('paal', lx, Y + LH / 2 + .2, lz, .09, LH - .1, .09, 0x3c3e40); zet('ijzer', lx, Y + LH + .22, lz + s * .22, .05, .05, .5, 0x3c3e40); zet('kap', lx, Y + LH + .16, lz + s * .42, .44, .2, .44, 0x303234); lampen.push([lx, Y + LH + .03, lz + s * .42, aan]); } });

  const steen = scan('concrete_moss', 1.3, 0xffffff, 'steen'), ijzer = scan('rusty_metal_02', .9, 0xffffff, 'ijzer', { metalness: .3 });
  kopie('muur', doos, scan('worn_brick_wall', 1.7, 0xffffff, 'muur', { ns: 1.2 })); kopie('steen', doos, steen); kopie('ijzer', doos, ijzer); kopie('hout', doos, scan('weathered_brown_planks', 1.1, 0xffffff, 'hout')); kopie('lei', doos, scan('roof_slates_02', 2.2, 0xffffff, 'lei')); kopie('verf', doos, scan('damaged_plaster', 1.3, 0xffffff, 'verf'));
  kopie('paal', new THREE.CylinderGeometry(.5, .62, 1, 10), ijzer); kopie('kap', new THREE.CylinderGeometry(.22, .5, 1, 14, 1, true), T.scan('rusty_metal_02', { color: 0xffffff, metalness: .3, side: THREE.DoubleSide, opt: opt('kap', { vert: wereldUv(.9) }) }));

  // ---- ramen: één vlak, per kopie een eigen kleur licht, gordijn en flikkering ----
  const VS = 'attribute vec4 eigen; varying vec4 e; varying vec3 w; varying vec2 u; void main(){ u=uv; e=eigen; vec4 q=instanceMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }';
  const plat = (L, fs, o = {}, U2 = {}) => { const g = new THREE.PlaneGeometry(1, 1), q = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: { ...shared, ...U, ...U2 }, vertexShader: VS, fragmentShader: `varying vec4 e; varying vec3 w; varying vec2 u; uniform vec3 sNeon,sAuto; ${tuinGL}\n${fs}`, ...o }), L.length), m = new M4(); const E = new Float32Array(L.length * 4); L.forEach((a, i) => { m.makeScale(a[3], a[4], 1); m.setPosition(a[0], a[1], a[2]); q.setMatrixAt(i, m); E.set(a[5], i * 4); }); g.setAttribute('eigen', new THREE.InstancedBufferAttribute(E, 4)); q.computeBoundingSphere(); groep.add(q); tel.n += L.length; return q; };
  plat(ramen.map(a => { const s = r(), kl = a[5] ? s < .18 ? [.35, .55, 1] : s < .4 ? [1, .72, .36] : [1, .56, .22] : [0, 0, 0], st = a[5] ? .55 + r() * .8 : 0; return [...a.slice(0, 5), [kl[0] * st, kl[1] * st, kl[2] * st, r()]]; }), `
    void main(){ vec3 v=normalize(w-cameraPosition); float kozijn=max(max(step(abs(u.x-.5)*2.,.055),step(abs(u.y-.62)*2.,.045)),max(step(.93,abs(u.x-.5)*2.),step(.95,abs(u.y-.5)*2.)));
      float tv=e.b>e.r?.55+.45*texture2D(vlek,vec2(tTijd*.21,e.w)).r*1.4:1.-.12*step(.93,texture2D(vlek,vec2(tTijd*.05,e.w)).g); float pl=sin(u.x*38.+sin(u.x*13.+e.w*30.)*2.)*.5+.5, open=.12+.3*fract(e.w*17.), gord=smoothstep(open,open+.03,abs(u.x-.5));
      vec3 bin=e.rgb*tv*(.6+.9*exp(-dot(u-vec2(.5,.7),u-vec2(.5,.7))*5.)); bin=mix(bin*1.5,bin*vec3(.62,.5,.42)*(.5+.5*pl),gord); float f=.05+.95*pow(1.-abs(v.z),5.); vec3 lucht=maan*(.05+.12*texture2D(vlek,vec2(v.x*.4+e.w,v.y*.7)).r);
      vec3 c=mix(bin+lucht*(f+.12),maan*.03+e.rgb*.03,kozijn); gl_FragColor=vec4(tMist(c,w),1.); }`);

  // ---- lichtkegels en gloed: licht dat in de nevel hangt ----
  const brand = lampen.filter(l => l[3]), GL = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 9.4, 4) }), brand.length); brand.forEach((l, i) => GL.setMatrixAt(i, new M4().makeTranslation(l[0], l[1], l[2]))); GL.computeBoundingSphere(); groep.add(GL); tel.n += brand.length;
  const kegelM = (kl, sterk) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...shared, kl, sterk: { value: sterk } }, vertexShader: 'varying vec3 w,n; varying float h; void main(){ h=uv.y; mat4 m=modelMatrix;\n#ifdef USE_INSTANCING\n m=m*instanceMatrix;\n#endif\n vec4 q=m*vec4(position,1.); w=q.xyz; n=normalize(mat3(m)*normal); gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: 'varying vec3 w,n; varying float h; uniform vec3 kl; uniform float sterk; uniform sampler2D vlek; uniform float tTijd; void main(){ vec3 v=normalize(cameraPosition-w); float r=abs(dot(normalize(n),v)); float st=.65+.7*texture2D(vlek,w.xy*.12+vec2(tTijd*.012,-tTijd*.006)).r; float a=pow(r,2.6)*h*h*sterk*st*smoothstep(.6,2.4,distance(cameraPosition,w)); gl_FragColor=vec4(kl*a,1.); }' });
  { const g = new THREE.CylinderGeometry(.2, 2.3, LH, 28, 1, true); g.translate(0, -LH / 2, 0); const q = new THREE.InstancedMesh(g, kegelM({ value: new THREE.Vector3(1, .6, .28) }, .26), brand.length); brand.forEach((l, i) => q.setMatrixAt(i, new M4().makeTranslation(l[0], l[1], l[2]))); q.computeBoundingSphere(); q.renderOrder = 7; groep.add(q); }

  // ---- neonbord: buizen, in de R zit slecht contact ----
  { const c = document.createElement('canvas'); c.width = 768; c.height = 192; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 768, 192); g.font = '700 132px "Trebuchet MS",sans-serif'; g.textBaseline = 'middle'; g.lineJoin = 'round'; let px = 70; const grens = []; for (const l of 'HOTEL') { const w = g.measureText(l).width; grens.push(px / 768); g.strokeStyle = 'rgba(255,0,0,.55)'; g.lineWidth = 13; g.strokeText(l, px, 98); g.strokeStyle = '#f00'; g.lineWidth = 7; g.strokeText(l, px, 98); g.globalCompositeOperation = 'lighter'; g.strokeStyle = '#0f0'; g.lineWidth = 3; g.strokeText(l, px, 98); g.globalCompositeOperation = 'source-over'; px += w + 26; } const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    const B = [3.6, .9], q = new THREE.Mesh(new THREE.PlaneGeometry(...B), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: t }, aan: U.neon = { value: 1 }, stuk: U.stuk = { value: 1 }, ...U }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform sampler2D t; uniform float aan,stuk; void main(){ vec4 c=texture2D(t,u); float a=aan*(u.x>${grens[2].toFixed(3)}&&u.x<${grens[3].toFixed(3)}?stuk:1.); gl_FragColor=vec4((vec3(1.,.07,.05)*c.r*c.r*9.+vec3(1.,.62,.5)*c.g*9.)*a+vec3(.03,.012,.01)*c.r,c.r*.9); }` })); q.position.set(NEON[0], NEON[1], NEON[2] - .3); q.renderOrder = 6; groep.add(q);
    const bord = new THREE.Mesh(new THREE.BoxGeometry(B[0] + .1, B[1] + .1, .1), T.kaal(0x101113, .4, { opt: opt('bord') })); bord.position.set(NEON[0], NEON[1], NEON[2] - .37); groep.add(bord); for (const s of [-1.4, 1.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .5), bord.material); p.position.set(NEON[0] + s, NEON[1] + .3, NEON[2] - .55); groep.add(p); } }

  // ---- auto met de koplampen nog aan; er zit niemand in ----
  { const G = new THREE.Group(); G.position.set(AUTO[0], Y, AUTO[1]); const extr = (pts, w, b) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map(p => new THREE.Vector2(...p))); const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 60 }); g.translate(0, 0, -(w - 2 * b) / 2); return g; };
    const lak = T.kaal(0x1c2a2c, .22, { metalness: .55, opt: opt('lak') }), glas = T.kaal(0x04070a, .06, { opt: opt('glas') }), rub = T.kaal(0x0c0c0c, .85, { opt: opt('rub') }), chr = T.kaal(0x9a9a98, .2, { metalness: 1, opt: opt('chr') }), mesh = (g, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.receiveShadow = true; G.add(q); return q; };
    mesh(extr([[-2.1, .36], [-2.16, .62], [-2.0, .8], [-1.3, .86], [0, .88], [1.0, .86], [1.8, .8], [2.08, .66], [2.1, .4], [1.4, .3], [0, .28], [-1.4, .3], [-2.1, .36]], 1.66, .14), lak); mesh(extr([[-1.45, .84], [-1.1, 1.2], [-.7, 1.36], [0, 1.4], [.5, 1.33], [.95, .98], [1.12, .84], [0, .82], [-1.45, .84]], 1.42, .16), glas); mesh(extr([[-1.0, 1.28], [-.7, 1.4], [0, 1.44], [.45, 1.37], [.52, 1.32], [0, 1.36], [-1.0, 1.28]], 1.3, .06), lak);
    for (const wx of [-1.32, 1.36]) for (const s of [-1, 1]) { const w = mesh(new THREE.TorusGeometry(.24, .1, 12, 26), rub, wx, .32, s * .74); mesh(new THREE.CylinderGeometry(.17, .17, .06, 18).rotateX(Math.PI / 2), chr, wx, .32, s * .8); mesh(new THREE.CylinderGeometry(.36, .36, .05, 24).rotateX(Math.PI / 2), T.kaal(0x020202, .9, { opt: opt('rub') }), wx, .36, s * .765); }
    for (const bx of [-2.14, 2.12]) mesh(new THREE.CapsuleGeometry(.055, 1.5, 6, 12).rotateX(Math.PI / 2), chr, bx, .46, 0); mesh(new THREE.BoxGeometry(.03, .16, .7), chr, 2.13, .64, 0); mesh(new THREE.BoxGeometry(2.6, .025, 1.7), chr, -.05, .6, 0);
    const kop_ = new THREE.MeshBasicMaterial({ color: 0xffffff }), rood = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, .06, .03) }); U.kop_ = kop_; for (const s of [-.55, .55]) { const l = mesh(new THREE.SphereGeometry(.105, 16, 10), kop_, 2.06, .66, s); l.scale.x = .5; mesh(new THREE.TorusGeometry(.11, .018, 8, 22).rotateY(Math.PI / 2), chr, 2.08, .66, s); mesh(new THREE.BoxGeometry(.03, .09, .16), rood, -2.15, .66, s * 1.15); const c = mesh(new THREE.CylinderGeometry(.09, 1.25, 7, 24, 1, true).rotateZ(Math.PI / 2).translate(3.5, 0, 0), kegelM(U.sAuto, .15), 2.1, .66, s); c.rotation.z = -.03; c.renderOrder = 7; }
    groep.add(G); }

  W.straat = { groep, aantal: tel.n, update(t) { const h = v => { const q = Math.sin(v * 127.1) * 43758.5453; return q - Math.floor(q); }, f = Math.floor(t * 14), n = h(Math.floor(t / 7.3)) < .35 && h(f) < .45 ? .12 : 1; U.neon.value = n * (.94 + .06 * h(f + 9)); U.stuk.value = h(Math.floor(t * 9) + 3) < .5 + .4 * Math.sin(t * .7) ? 1 : .06; U.sNeon.value.set(1, .09, .06).multiplyScalar(U.neon.value * (.8 + .2 * U.stuk.value)); const a = h(Math.floor(t / 11) + 40) < .3 && h(f + 77) < .3 ? .25 : 1; U.sAuto.value.set(1, .86, .62).multiplyScalar(a); U.kop_.color.setRGB(13 * a, 11 * a, 7.6 * a); } };
  W.straat.update(1);
}

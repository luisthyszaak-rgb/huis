// Koppelt het vooraf berekende licht aan three's PBR-materialen. Elk punt heeft drie lichtkanalen:
// maan/lucht, de lamp van de kamer en licht uit andere kamers. De kleur en sterkte daarvan komen per beeld van de kamer.
import * as THREE from 'three';
import { TUIN, SUN } from './plan.js';
import { MOBIEL } from './touch.js';

const dummy = new THREE.DataTexture(new Float32Array([.5, .5, .5, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType); dummy.needsUpdate = true;
const vec = (n, C, ...a) => Array.from({ length: n }, () => new C(...a));
export const DMAX = 6;
// vlekkenpatroon dat nergens herhaalt zoals de muurtextuur
function vlekken() { const n = 256, d = new Uint8Array(n * n * 4), g = []; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 2; k++) for (let o = 0; o < 5; o++) { const m = 4 << o; g.push({ k, m, a: .5 ** o, v: Float32Array.from({ length: m * m }, r) }); } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const t = [0, 0]; for (const { k, m, a, v } of g) { const X = x / n * m, Y = y / n * m, i = X | 0, j = Y | 0, e = v => v * v * (3 - 2 * v), u = e(X - i), w = e(Y - j), q = (a, b) => v[(b % m) * m + a % m]; t[k] += a * ((q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - w) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * w); } const i = (y * n + x) * 4; d[i] = t[0] / 1.94 * 255; d[i + 1] = t[1] / 1.94 * 255; d[i + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
export const shared = {
  bakeMap: { value: dummy }, bakeDir: { value: dummy }, vlek: { value: vlekken() },
  pShadow: { value: null }, pShadowM: { value: new THREE.Matrix4() }, pOn: { value: 0 }, pSph: { value: vec(6, THREE.Vector4, 0, -9, 0, .01) },
  zP: { value: vec(3, THREE.Vector4, 0, 0, 0, 0) }, zD: { value: vec(3, THREE.Vector3, 0, 0, 1) }, // zaklampen van anderen: plek + reikwijdte, richting
  maan: { value: new THREE.Vector3(.5, .7, 1) }, zakOn: { value: 0 },
  // tuin: maanschaduw, tijd (wind, mist), lantaarns [plek, bereik; min = alleen in het kot], dikte van de mist, het kot
  tS: { value: dummy }, tM: { value: new THREE.Matrix4() }, tTijd: { value: 0 }, tL: { value: vec(5, THREE.Vector4, 0, -90, 0, 1) }, tC: { value: vec(5, THREE.Vector3) }, tDik: { value: 1 }, tKot: { value: new THREE.Vector4(...TUIN.kot) }, tZon: { value: new THREE.Vector3(...SUN) },
  // spiegelende plassen: beeld van onder het water, projectie, [hoogte van het water, aan]
  kT: { value: dummy }, kM: { value: new THREE.Matrix4() }, kV: { value: new THREE.Vector2(0, 0) },
  kaatsP: { value: new THREE.Vector3(0, -50, 0) }, kaatsN: { value: new THREE.Vector3(0, 1, 0) }, kaatsC: { value: new THREE.Vector3() },
};
export const kamerU = () => ({ probe: { value: new THREE.Vector3() }, bmin: { value: new THREE.Vector3() }, bmax: { value: new THREE.Vector3() }, refE: { value: new THREE.Vector3(1, 1, 1) }, lamp: { value: new THREE.Vector3() }, gloed: { value: new THREE.Vector3() }, zon: { value: 1 }, dP: { value: vec(DMAX, THREE.Vector4, 0, 0, 0, 0) }, dC: { value: vec(DMAX, THREE.Vector3) } });
export const roomU = {}; // kamer -> uniforms
export function neemOver(a, b) { for (const k of ['probe', 'bmin', 'bmax', 'refE', 'lamp', 'gloed']) a[k].value.copy(b[k].value); a.zon.value = b.zon.value; for (let i = 0; i < DMAX; i++) { a.dP.value[i].copy(b.dP.value[i]); a.dC.value[i].copy(b.dC.value[i]); } }

const spill = `uniform vec4 dP[${DMAX}]; uniform vec3 dC[${DMAX}];
vec3 spillC(vec3 p){ vec3 s=vec3(0.); float w=1e-5; for(int i=0;i<${DMAX};i++){ vec3 d=dP[i].xyz-p; float k=dP[i].w/(.4+dot(d,d)); k*=k; s+=k*dC[i]; w+=k; } return s/w; }`;
const head = `
varying vec3 vWp;
uniform sampler2D pShadow,vlek; uniform mat4 pShadowM; uniform float pOn; uniform vec4 pSph[6],zP[3]; uniform vec3 zD[3];
uniform vec3 probe,bmin,bmax,refE,lamp,gloed,maan,kaatsP,kaatsN,kaatsC; uniform float zon,zakOn;
uniform sampler2D tS; uniform mat4 tM; uniform float tTijd,tDik; uniform vec4 tL[5],tKot; uniform vec3 tC[5],tZon;
uniform sampler2D kT; uniform mat4 kM; uniform vec2 kV;
// natte vloer: spiegelbeeld uit kT, sterker naarmate je er vlakker overheen kijkt; ruw = uitgesmeerd zoals op nat asfalt
vec3 natSpiegel(vec3 uit,vec3 dif,vec3 ds,vec3 is,vec3 p,vec3 nv,float nat,float ruw){
  if(kV.y<.5||nat<.01) return uit; vec3 V=normalize(cameraPosition-p),n=normalize((vec4(nv,0.)*viewMatrix).xyz); vec4 u=kM*vec4(p.x,kV.x,p.z,1.); vec2 q=u.xy/u.w+n.xz*vec2(.05,.09)*min(1.,2./u.w+.2);
  vec3 k=texture2D(kT,q).rgb; if(ruw>.001){ float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5; k*=.28; for(int i=1;i<4;i++){ float s=(float(i)+j)*ruw; k+=(texture2D(kT,q+vec2(j*ruw*.5,s)).rgb+texture2D(kT,q+vec2(-j*ruw*.5,-s)).rgb)*.12; } }
  float f=.05+.95*pow(1.-clamp(V.y,0.,1.),3.6); return mix(uit,dif*(1.-f*.7)+ds+k*f,nat); }
#ifdef BAKE_L
${spill}
centroid varying vec2 vBuv; uniform sampler2D bakeMap,bakeDir;
#elif !defined(BAKE_T)
varying vec3 vSp;
#endif
#ifdef BAKE_V
centroid varying vec3 vBE; centroid varying vec3 vBD;
#endif
#if defined(BAKE_P)||defined(DYN)
uniform vec3 cube[6]; varying float vAo;
#endif
#ifdef DYN
uniform float mv;
#endif
#ifdef BAKE_P
#define BI .012
#else
#define BI .004
#endif
float playerSun(vec3 p){
  if(pOn<.5) return 1.;
  vec3 c=(pShadowM*vec4(p,1.)).xyz*.5+.5; if(any(lessThan(c,vec3(.01)))||any(greaterThan(c,vec3(.99)))) return 1.;
  float s=0.; for(int y=0;y<2;y++)for(int x=0;x<2;x++) s+=step(c.z-BI,texture2D(pShadow,c.xy+(vec2(x,y)-.5)*.003).r);
  return s*.25;
}
float playerAO(vec3 p,vec3 n){ float a=1.;
  for(int i=0;i<6;i++){ vec3 d=pSph[i].xyz-p; float l=max(length(d),pSph[i].w); a*=1.-.85*clamp(dot(n,d)/l*.6+.4,0.,1.)*pow(pSph[i].w/l,2.); } return a; }
// ---- tuin ----
float inKot(vec3 p){ return p.y<2.9&&p.x>tKot.x&&p.x<tKot.y&&p.z>tKot.z&&p.z<tKot.w?1.:0.; }
float tDiep(vec3 p,float b){ vec3 c=(tM*vec4(p,1.)).xyz*.5+.5; float in_=step(max(abs(c.x-.5),abs(c.y-.5)),.498); return mix(1.,step(c.z-b,textureLod(tS,c.xy,0.).r),in_); }
float tKorrel(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); }
float tMaan(vec3 p){ vec3 c=(tM*vec4(p,1.)).xyz*.5+.5; float in_=step(max(abs(c.x-.5),abs(c.y-.5)),.498);
  float a=tKorrel()*6.283,s=0.; vec2 r=vec2(cos(a),sin(a))*.0011; c.z-=.0007;
  s+=step(c.z,textureLod(tS,c.xy+r*.28,0.).r); s+=step(c.z,textureLod(tS,c.xy-r*.5,0.).r); r=vec2(-r.y,r.x); s+=step(c.z,textureLod(tS,c.xy+r*.64,0.).r); s+=step(c.z,textureLod(tS,c.xy-r*.76,0.).r); r=vec2(r.x+r.y,r.y-r.x)*.707; s+=step(c.z,textureLod(tS,c.xy+r*.87,0.).r); s+=step(c.z,textureLod(tS,c.xy-r*.95,0.).r); return mix(1.,s/6.,in_); }
vec3 tEen(vec4 L,vec3 C,vec3 p,vec3 n,float k){ vec3 l=L.xyz-p; float a2=dot(l,l),r=abs(L.w)+.001; l/=sqrt(a2+1e-6); float f=max(0.,1.-a2/(r*r)); return C*(max(0.,dot(n,l))*.88+.12)*f*f/(a2+.06)*((L.w<0.)==(k>.5)?1.:0.); }
vec3 tLamp(vec3 p,vec3 n){ float k=inKot(p); return tEen(tL[0],tC[0],p,n,k)+tEen(tL[1],tC[1],p,n,k)+tEen(tL[2],tC[2],p,n,k)+tEen(tL[3],tC[3],p,n,k)+tEen(tL[4],tC[4],p,n,k); }
vec3 tLucht(vec3 p,vec3 n){ return maan*mix(.03,.115,n.y*.5+.5)*(1.-.93*inKot(p))+tLamp(p,n); }
float tDampen(vec3 q){ float w=textureLod(vlek,q.xz*.021+vec2(tTijd*.0021,tTijd*.0013),0.).r*.6+textureLod(vlek,q.xz*.071-vec2(tTijd*.0043,-tTijd*.002),0.).g*.4; return (.009+.15*smoothstep(.36,.74,w)*exp(-max(0.,q.y+.2)*1.5))*tDik*(1.-.85*inKot(q)); }
vec3 tGloed(vec4 L,vec3 C,vec3 o,vec3 d,float a,float b,float ko){ vec3 l=L.xyz-o; float t=dot(l,d),dd=sqrt(max(.0016,dot(l,l)-t*t)); return C*.0062*tDik*(atan((b-t)/dd)-atan((a-t)/dd))/dd*max(0.,1.-dd/4.)*((L.w<0.&&ko<.5)||L.w==0.?0.:1.); }
vec3 tMist(vec3 col,vec3 p){
  vec3 o=cameraPosition,d=p-o; float L=length(d); d/=L; float a=0.,b=min(L,60.); if(o.z>-.3) a=(o.z+.3)/max(1e-4,-d.z); if(p.z>-.3) b=min(b,(-.3-o.z)/max(1e-4,d.z)); if(b<=a) return col;
  float c=dot(d,tZon),fase=.35+2.6*pow(max(0.,c*.5+.5),7.),T=1.,j=tKorrel(); vec3 zij=vec3(0.);
#ifdef TMIST
  float st=(b-a)/float(TMIST); for(int i=0;i<TMIST;i++){ vec3 q=o+d*(a+st*(float(i)+j)); float e=exp(-tDampen(q)*st); zij+=T*(1.-e)*maan*(.014+.07*fase*mix(.35,1.,tDiep(q,.0009))*(1.-inKot(q))); T*=e; }
  float ko=inKot(o); zij+=tGloed(tL[0],tC[0],o,d,a,b,ko)+tGloed(tL[1],tC[1],o,d,a,b,ko)+tGloed(tL[2],tC[2],o,d,a,b,ko)+tGloed(tL[3],tC[3],o,d,a,b,ko);
#else
  vec3 q=o+d*mix(a,b,.6); T=exp(-tDampen(q)*(b-a)); zij=(1.-T)*maan*(.014+.045*fase);
#endif
  return col*T+zij; }
`;
// zelfde mist en licht voor losse shaders (lucht, ruiten)
export const tuinGL = '\n#define TMIST 5\nuniform sampler2D vlek,tS; uniform vec3 maan; uniform mat4 tM; uniform float tTijd,tDik; uniform vec4 tL[5],tKot; uniform vec3 tC[5],tZon;\n' + head.slice(head.indexOf('// ---- tuin ----'));
const maps = `
#if defined( RE_IndirectDiffuse )
 vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz), wG=normalize((vec4(nonPerturbedNormal,0.)*viewMatrix).xyz);
 vec3 bK=vec3(0.); vec3 bD=wG*.66;
 #ifdef BAKE_V
  bK=vBE; bD=gl_FrontFacing?vBD:vec3(0.);
 #endif
 #ifdef BAKE_L
  bK=texture2D(bakeMap,vBuv).rgb; bD=texture2D(bakeDir,vBuv).rgb; vec3 vSp=spillC(vWp);
 #endif
 #if defined(BAKE_P)||defined(DYN)
  vec3 q=wN*wN; vec3 pK=max(vec3(0.),q.x*(wN.x>0.?cube[0]:cube[1])+q.y*(wN.y>0.?cube[2]:cube[3])+q.z*(wN.z>0.?cube[4]:cube[5]))*vAo;
 #endif
 #ifdef BAKE_P
  vec3 bE=pK; bD=vec3(0.);
 #elif defined(BAKE_T)
  vec3 bE=tLucht(vWp,wN)*tAo*playerAO(vWp,wG); bD=vec3(0.);
 #else
  bK=max(bK,vec3(0.)); vec3 bE=bK.x*maan+bK.y*lamp+bK.z*vSp;
  #ifdef DYN
   bE=mix(bE,pK,mv); bD*=1.-mv;
  #endif
  bE*=playerAO(vWp,wG);
 #endif
 bE*=clamp((.5+dot(bD,wN))/max(.3,.5+dot(bD,wG)),.1,1.9);
 irradiance+=bE;
 for(int i=0;i<3;i++){ if(zP[i].w<=0.) break; vec3 l=zP[i].xyz-vWp; float a2=dot(l,l), a=sqrt(a2); if(a>zP[i].w) continue; l/=a; float c=-dot(l,zD[i]); irradiance+=vec3(1.,.9,.74)*15.*smoothstep(.896,.985,c)*max(0.,dot(wN,l))*smoothstep(zP[i].w,zP[i].w-.5,a)/(a2+.12); }
 { vec3 kd=kaatsP-vWp; float k2=dot(kd,kd)+.25; kd=normalize(kd); irradiance+=kaatsC*(.25+.75*max(0.,dot(wN,kd)))*(.15+.85*max(0.,-dot(kaatsN,kd)))/k2; }
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
 vec3 rv=reflect(-geometryViewDir,normal); rv=normalize(mix(rv,normal,pow4(material.roughness)));
 rv=normalize((vec4(rv,0.)*viewMatrix).xyz);
 vec3 t1=(bmax-vWp)/rv, t2=(bmin-vWp)/rv, tm=max(t1,t2); float tt=max(0.,min(min(tm.x,tm.y),tm.z));
 vec3 bp=vWp+rv*tt-probe;
 vec3 so=clamp(bE/refE,0.,1.); vec3 so2=mix(sqrt(so),so,material.roughness);
 radiance+=textureLod(envMap,envMapRotation*normalize(bp),roughnessToMip(material.roughness)).rgb*envMapIntensity*so2;
 #ifdef USE_CLEARCOAT
  clearcoatRadiance+=getIBLRadiance(geometryViewDir,geometryClearcoatNormal,material.clearcoatRoughness)*so2;
 #endif
#endif
`;
// vuil: grote vlekken, donkerder onderaan de muur en in de hoeken van het plafond
const vuil = `#include <color_fragment>
#ifdef VUIL
 { vec3 a=abs(vGn); vec2 p=a.y>.6?vWp.xz:a.x>a.z?vWp.zy:vWp.xy; vec2 v1=texture2D(vlek,p*.13).rg, v2=texture2D(vlek,p*.47+.31).rg; float m=smoothstep(.42,.72,v1.r*.62+v2.g*.38);
   float r=a.y>.6?min(min(vWp.x-bmin.x,bmax.x-vWp.x),min(vWp.z-bmin.z,bmax.z-vWp.z)):min(vWp.y-bmin.y,(bmax.y-vWp.y)*1.3); float e=exp(-max(0.,r)*(3.2+v2.r*3.))*(.35+v1.g);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.46,.38),clamp((m*.62+e*.75)*VUIL,0.,1.)); }
#endif
`;
const spot = THREE.ShaderChunk.lights_fragment_begin.replace(/(#if \( NUM_DIR_LIGHTS > 0 \)[\s\S]*?)(RE_Direct\()/, '$1 directLight.color*=playerSun(vWp);\n#if defined(BAKE_P)||defined(DYN)\n if(vWp.z<-.3) directLight.color*=tMaan(vWp);\n#endif\n$2')
  // maan en zaklamp alleen uitrekenen waar ze kunnen schijnen
  .replace('directionalLight = directionalLights[ i ];', 'if(zon<.5) break;\n directionalLight = directionalLights[ i ];').replace('spotLight = spotLights[ i ];', 'if(zakOn<.5) break;\n spotLight = spotLights[ i ];')
  .replace(/#pragma unroll_loop_start\s*(for \( int i = 0; i < NUM_(DIR|SPOT)_LIGHTS)/g, '$1').replace(/UNROLLED_LOOP_INDEX/g, '0').replace(/\[ i \]/g, '[ 0 ]');
const schaduw = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/, 'shadow=0.; for(int y=0;y<4;y++)for(int x=0;x<4;x++) shadow+=texture(shadowMap,vec3(shadowCoord.xy+(vec2(x,y)-1.5)*texelSize*shadowRadius,shadowCoord.z)); shadow*=.0625;');
const spotT = spot.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]*;/, 'directLight.color*=tMaan(vWp+nonPerturbedWereld()*.03);');
if (spotT === spot) console.error('tuin: maanlicht niet gevonden in de shader');
// mode: 'T' tuin: alles wordt per punt uitgerekend; opt = { vert, frag, kop, ao, wind, sleutel }
// mode: 'L' lightmap, 'V' per vertex, 'P' meetpunten (lichaam). eigen = uniforms van een bewegend voorwerp
export function bakeify(mat, room, mode, eigen) {
  const v = mat.userData.vuil; mat.defines = { ...mat.defines, ['BAKE_' + mode]: '' }; if (mode === 'T') mat.defines.TMIST = MOBIEL ? 3 : 4; if (eigen && mode === 'V') mat.defines.DYN = ''; if (v && mode !== 'P') mat.defines.VUIL = v.toFixed(2);
  const gl = mat.name === 'gloei', kelder = mode === 'L' && (room === 'K1' || room === 'K2'), T = mode === 'T' ? { ao: 'mix(.45,1.,smoothstep(-.2,.55,vWp.y))', ...eigen } : null; if (T) eigen = null;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, eigen || roomU[room]); if (T?.uniforms) Object.assign(s.uniforms, T.uniforms);
    if (T) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float tTijd,wSterk,wHoog;\n' + (T.vkop || '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (T.vert || ''));
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vWp;
#ifdef VUIL
varying vec3 vGn;
#endif
#ifdef BAKE_V
attribute vec3 bakeE; attribute vec3 bakeD; centroid varying vec3 vBE; centroid varying vec3 vBD;
#endif
#ifdef BAKE_L
attribute vec2 bakeUv; centroid varying vec2 vBuv;
#elif !defined(BAKE_T)
${spill}
varying vec3 vSp;
#endif
#if defined(BAKE_P)||defined(DYN)
attribute float ao; varying float vAo;
#endif`).replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
vWp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
#else
vWp=(modelMatrix*vec4(transformed,1.)).xyz;
#endif
#ifdef VUIL
vGn=objectNormal;
#endif
#ifdef BAKE_V
vBE=bakeE; vBD=bakeD;
#endif
#ifdef BAKE_L
vBuv=bakeUv;
#elif !defined(BAKE_T)
vSp=spillC(vWp);
#endif
#if defined(BAKE_P)||defined(DYN)
vAo=ao;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', schaduw).replace('#include <common>', '#include <common>\n' + head + (v ? '\n#ifdef VUIL\nvarying vec3 vGn;\n#endif\n' : ''))
      .replace('#include <color_fragment>', vuil).replace('#include <lights_fragment_begin>', T ? spotT : spot).replace('#include <lights_fragment_maps>', maps).replace('#include <fog_fragment>', 'if(cameraPosition.z<-.3||vWp.z<-.3) gl_FragColor.rgb=tMist(gl_FragColor.rgb,vWp);');
    if (T) { s.fragmentShader = s.fragmentShader.replace('#include <common>\n', '#include <common>\nfloat tAo=1.;\n').replace('void main() {', (T.kop || '') + '\n#define nonPerturbedWereld() normalize((vec4(nonPerturbedNormal,0.)*viewMatrix).xyz)\nvoid main() {\n tAo=' + T.ao + ';\n'); if (T.frag) s.fragmentShader = T.frag(s.fragmentShader); }
    // kelder: de vloer is lek, in de laagtes staat water
    if (kelder) s.fragmentShader = s.fragmentShader.replace('void main() {', 'float kPlas=0.;\nvoid main() {').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if(vWp.y<-2.57){ float w=texture2D(vlek,vWp.xz*.083+.37).r*.7+texture2D(vlek,vWp.xz*.34).g*.3; float d=smoothstep(.42,.54,w); kPlas=smoothstep(.49,.55,w); diffuseColor.rgb*=mix(1.,.42,d); roughnessFactor=mix(roughnessFactor,.32,d*.8); roughnessFactor=mix(roughnessFactor,.05,kPlas); }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if(kPlas>0.){ vec2 g=vWp.xz*1.3; float t=tTijd*.03,h=texture2D(vlek,g+t).r; vec2 r=vec2(texture2D(vlek,g+vec2(.02,0.)+t).r-h,texture2D(vlek,g+vec2(0.,.02)+t).r-h)*.35; normal=normalize(mix(normal,(viewMatrix*vec4(normalize(vec3(r.x,1.,r.y)),0.)).xyz,kPlas)); }')
      .replace('#include <opaque_fragment>', 'if(kPlas>0.) outgoingLight=natSpiegel(outgoingLight,totalDiffuse,reflectedLight.directSpecular,reflectedLight.indirectSpecular,vWp,normal,kPlas,0.);\n#include <opaque_fragment>');
    if (gl) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=gloed;');
  };
  mat.customProgramCacheKey = () => (kelder ? 'plas' : '') + 'bake' + mode + (T?.sleutel || '') + !!eigen + (v ? v.toFixed(2) : '') + gl;
  return mat;
}

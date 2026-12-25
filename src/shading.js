// Koppelt het vooraf berekende licht aan three's PBR-materialen. Elk punt heeft drie lichtkanalen:
// maan/lucht, de lamp van de kamer en licht uit andere kamers. De kleur en sterkte daarvan komen per beeld van de kamer.
import * as THREE from 'three';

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
#ifdef BAKE_L
${spill}
centroid varying vec2 vBuv; uniform sampler2D bakeMap,bakeDir;
#else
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
`;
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
const spot = THREE.ShaderChunk.lights_fragment_begin.replace(/(#if \( NUM_DIR_LIGHTS > 0 \)[\s\S]*?)(RE_Direct\()/, '$1 directLight.color*=playerSun(vWp);\n$2')
  // maan en zaklamp alleen uitrekenen waar ze kunnen schijnen
  .replace('directionalLight = directionalLights[ i ];', 'if(zon<.5) break;\n directionalLight = directionalLights[ i ];').replace('spotLight = spotLights[ i ];', 'if(zakOn<.5) break;\n spotLight = spotLights[ i ];')
  .replace(/#pragma unroll_loop_start\s*(for \( int i = 0; i < NUM_(DIR|SPOT)_LIGHTS)/g, '$1').replace(/UNROLLED_LOOP_INDEX/g, '0').replace(/\[ i \]/g, '[ 0 ]');
const schaduw = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/, 'shadow=0.; for(int y=0;y<4;y++)for(int x=0;x<4;x++) shadow+=texture(shadowMap,vec3(shadowCoord.xy+(vec2(x,y)-1.5)*texelSize*shadowRadius,shadowCoord.z)); shadow*=.0625;');
// mode: 'L' lightmap, 'V' per vertex, 'P' meetpunten (lichaam). eigen = uniforms van een bewegend voorwerp
export function bakeify(mat, room, mode, eigen) {
  const v = mat.userData.vuil; mat.defines = { ...mat.defines, ['BAKE_' + mode]: '' }; if (eigen && mode === 'V') mat.defines.DYN = ''; if (v && mode !== 'P') mat.defines.VUIL = v.toFixed(2);
  const gl = mat.name === 'gloei';
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, eigen || roomU[room]);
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
#else
${spill}
varying vec3 vSp;
#endif
#if defined(BAKE_P)||defined(DYN)
attribute float ao; varying float vAo;
#endif`).replace('#include <project_vertex>', `#include <project_vertex>
vWp=(modelMatrix*vec4(transformed,1.)).xyz;
#ifdef VUIL
vGn=objectNormal;
#endif
#ifdef BAKE_V
vBE=bakeE; vBD=bakeD;
#endif
#ifdef BAKE_L
vBuv=bakeUv;
#else
vSp=spillC(vWp);
#endif
#if defined(BAKE_P)||defined(DYN)
vAo=ao;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', schaduw).replace('#include <common>', '#include <common>\n' + head + (v ? '\n#ifdef VUIL\nvarying vec3 vGn;\n#endif\n' : ''))
      .replace('#include <color_fragment>', vuil).replace('#include <lights_fragment_begin>', spot).replace('#include <lights_fragment_maps>', maps);
    if (gl) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=gloed;');
  };
  mat.customProgramCacheKey = () => 'bake' + mode + !!eigen + (v ? v.toFixed(2) : '') + gl;
  return mat;
}

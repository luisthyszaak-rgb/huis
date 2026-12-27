// Camera-afwerking: HDR met MSAA, lichtstralen in de lucht, gloed om alles wat zelf licht geeft, filmische tonemapping, kleurcorrectie, korrel en vignet.
import * as THREE from 'three';
import { MOBIEL } from './touch.js';
import { shared } from './shading.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mk = (fs, u) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false }));
export class Post {
  constructor(renderer) {
    this.r = renderer; const rt = (s = 0, diep = s > 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: s, depthBuffer: diep });
    this.main = rt(MOBIEL ? 0 : 4, true); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.stralen = rt(); this.mips = Array.from({ length: 6 }, () => rt());
    this.down = mk(`varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(float x,float y){ vec3 c=texture2D(t,v+px*vec2(x,y)).rgb; if(first<=0.) return c; float m=max(c.r,max(c.g,c.b))+1e-5; /* alleen wat feller is dan een verlichte muur gaat gloeien; heel fel wordt afgetopt */ float e=m*first; return c/m*smoothstep(.9,3.2,e)*min(e,1.+8.*(1.-exp(-e*.12))); }
      void main(){ gl_FragColor=vec4(s(0.,0.)*.25+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.))*.0625,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = mk(`varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c+=texture2D(t,v+px*vec2(x,y)).rgb*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor=vec4(c/16.*.9,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.up.material.blending = THREE.AdditiveBlending; this.up.material.transparent = true;
    this.vol = mk(`varying vec2 v; uniform sampler2D d,vlek; uniform highp sampler2DShadow sS,zS; uniform mat4 iP,cM,sM,zM; uniform float zon,zAan,stof,tTijd,tel; uniform vec3 oog,maan,naarMaan,zPos,zRi,lP[LN],lC[LN],lA[LN],lB[LN]; uniform vec4 zP[3]; uniform vec3 zD[3];
      float kegel(vec3 l,vec3 r,float a2){ return smoothstep(.885,.99,dot(l,r)/sqrt(a2+1e-6))/(a2+1.5); }
      void main(){ vec4 q=iP*vec4(v*2.-1.,texture2D(d,v).r*2.-1.,1.); vec3 r=(cM*vec4(q.xyz/q.w,1.)).xyz-oog; float L=length(r); r/=L; float ver=L; L=min(L,12.); vec3 s=vec3(0.); float st=L/float(STAP), j=fract(52.9829189*fract(dot(gl_FragCoord.xy+tel*5.588,vec2(.06711056,.00583715))));
        float fm=.3+1.7*pow(max(0.,dot(r,naarMaan)*.5+.5),5.); bool lz=zAan>0.||zP[0].w>0.;
        if(zon>.5||lz) for(int i=0;i<STAP;i++){ vec3 p=oog+r*st*(float(i)+j); float w=.45+1.1*texture2D(vlek,vec2(p.x*.16+p.y*.09+tTijd*.006,p.z*.16-p.y*.11)).r;
          if(zon>.5&&p.z>.02&&p.y>.02){ vec3 c=(sM*vec4(p,1.)).xyz; if(all(greaterThan(c,vec3(.002)))&&all(lessThan(c,vec3(.998)))) s+=maan*.022*fm*w*texture(sS,vec3(c.xy,c.z-.0012)); }
          if(zAan>0.){ vec3 l=p-zPos; float a2=dot(l,l),k=kegel(l,zRi,a2); if(k>.001){ vec4 c=zM*vec4(p,1.); s+=vec3(1.,.9,.74)*zAan*.0065*k*w*texture(zS,vec3(c.xy/c.w,c.z/c.w-.002)); } }
          for(int k=0;k<3;k++){ if(zP[k].w<=0.) break; vec3 l=p-zP[k].xyz; float a2=dot(l,l); if(a2<zP[k].w*zP[k].w) s+=vec3(1.,.9,.74)*.05*w*kegel(l,zD[k],a2); } }
        s*=st;
        // lampen: gloed in de lucht van hun eigen kamer, exact uitgerekend langs de kijklijn
        for(int i=0;i<LN;i++){ if(lC[i].r<=0.) continue; vec3 a=(lA[i]-oog)/r,b=(lB[i]-oog)/r,mi=min(a,b),ma=max(a,b); float t0=max(0.,max(mi.x,max(mi.y,mi.z))),t1=min(ver,min(ma.x,min(ma.y,ma.z))); if(t1<=t0) continue; vec3 l=lP[i]-oog; float t=dot(l,r),dd=sqrt(max(.05,dot(l,l)-t*t)); s+=lC[i]*.0034*(atan((t1-t)/dd)-atan((t0-t)/dd))/dd*max(0.,1.-dd/3.2); }
        gl_FragColor=vec4(s*stof,1.); }`.replace(/STAP/g, MOBIEL ? '6' : '12').replace(/LN/g, '4'), { d: { value: this.main.depthTexture }, vlek: shared.vlek, sS: { value: null }, zS: { value: null }, iP: { value: new THREE.Matrix4() }, cM: { value: new THREE.Matrix4() }, sM: { value: new THREE.Matrix4() }, zM: { value: new THREE.Matrix4() }, zon: { value: 0 }, zAan: { value: 0 }, stof: { value: 1 }, tel: { value: 0 }, tTijd: shared.tTijd, oog: { value: new THREE.Vector3() }, maan: shared.maan, naarMaan: shared.tZon, zPos: { value: new THREE.Vector3() }, zRi: { value: new THREE.Vector3() }, zP: shared.zP, zD: shared.zD, ...Object.fromEntries(['lP', 'lC', 'lA', 'lB'].map(k => [k, { value: Array.from({ length: 4 }, () => new THREE.Vector3()) }])) });
    this.out = mk(`varying vec2 v; uniform sampler2D t,b,s; uniform float expo,time,asp,rood,wit; uniform vec3 tint; uniform vec2 px,sx;
      // kleurcorrectie zoals in een film: koele schaduwen, warme lichten, iets meer contrast; heel donker blijft leesbaar
      vec3 kleur(vec3 c){ float l=dot(c,vec3(.2126,.7152,.0722)); float d=1.-smoothstep(.0,.22,l),h=smoothstep(.16,.7,l); c*=mix(vec3(1.),vec3(.84,1.01,1.17),d*.75); c*=mix(vec3(1.),vec3(1.07,1.,.9),h*.8);
        float n=max(l,1e-5),k=n*mix(1.,smoothstep(-.05,.42,n)*1.17,.72*smoothstep(.012,.09,n)); k=mix(k,1.-(1.-n)*(1.-n*.12),smoothstep(.45,1.,n)); c*=k/n; l=dot(c,vec3(.2126,.7152,.0722)); return max(vec3(0.),l+(c-l)*mix(1.1,.96,d)); }
      // AgX (Troy Sobotka), basisbenadering met lichte contrastcurve
      vec3 curve(vec3 x){ vec3 x2=x*x,x4=x2*x2; return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232; }
      vec3 agx(vec3 c){ const mat3 a=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104), i=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
        c=a*max(c,0.); c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); c=curve(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,0.),vec3(.97)); c=l+(c-l)*.93; return pow(max(i*c,0.),vec3(2.2)); }
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 rk=(v-.5)*dot(v-.5,v-.5)*.0075; vec3 c=vec3(texture2D(t,v-rk).r,texture2D(t,v).g,texture2D(t,v+rk).b); vec3 n=texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb;
        vec3 sh=c+(c-n*.25)*.22; c=clamp(sh,c*.8,c*1.25); c+=(texture2D(s,v+sx*vec2(.7,.3)).rgb+texture2D(s,v+sx*vec2(-.3,.7)).rgb+texture2D(s,v+sx*vec2(-.7,-.3)).rgb+texture2D(s,v+sx*vec2(.3,-.7)).rgb)*.25; vec3 gl=texture2D(b,v).rgb; c*=expo; c+=gl*vec3(1.08,.97,.9)*.055;
        vec2 q=(v-.5)*vec2(asp,1.); c*=1.-.34*smoothstep(.25,1.15,length(q)); c*=tint; c=kleur(agx(c)); c=mix(c,vec3(c.r*.9+.05,c.g*.35,c.b*.33),rood*smoothstep(.2,1.,length(q))); c=mix(c,vec3(.8,.86,.9),wit); c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
        float g=h(gl_FragCoord.xy+fract(time)*vec2(917.,431.))-.5; float l=dot(c,vec3(.333)); c+=g*.02*(1.-l*.7); gl_FragColor=vec4(c,1.); }`, { t: { value: this.main.texture }, b: { value: this.mips[0].texture }, s: { value: this.stralen.texture }, sx: { value: new THREE.Vector2() }, expo: { value: 1 }, time: { value: 0 }, asp: { value: 1 }, tint: this.tint = { value: new THREE.Vector3(1, 1, 1) }, rood: this.rood = { value: 0 }, wit: this.wit = { value: 0 }, px: { value: new THREE.Vector2() } });
  }
  size(w, h) { if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.main.setSize(w, h); this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); { const f = MOBIEL ? 3 : 2, a = Math.max(2, w / f | 0), b = Math.max(2, h / f | 0); this.stralen.setSize(a, b); this.out.material.uniforms.sx.value.set(1 / a, 1 / b); } this.out.material.uniforms.asp.value = w / h; this.out.material.uniforms.px.value.set(1 / w, 1 / h); }
  render(scene, camera, expo, time) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera); const ac = r.autoClear; r.autoClear = false;
    { const u = this.vol.material.uniforms; u.iP.value.copy(camera.projectionMatrixInverse); u.cM.value.copy(camera.matrixWorld); u.oog.value.setFromMatrixPosition(camera.matrixWorld); u.tel.value = (u.tel.value + 1) % 8; r.setRenderTarget(this.stralen); this.vol.render(r); }
    let src = this.main; this.mips.forEach((m, i) => { const u = this.down.material.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : expo; r.setRenderTarget(m); this.down.render(r); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const u = this.up.material.uniforms; u.t.value = this.mips[i].texture; u.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); r.setRenderTarget(this.mips[i - 1]); this.up.render(r); }
    const u = this.out.material.uniforms; u.expo.value = expo; u.time.value = time; r.setRenderTarget(null); this.out.render(r); r.autoClear = ac;
  }
}

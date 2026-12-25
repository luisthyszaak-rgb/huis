import * as THREE from 'three';
import { MOBIEL } from './touch.js';
const TL = new THREE.TextureLoader(), cache = {}, pending = [];
const wrap = t => { t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8; return t; };
export const texturesReady = () => Promise.all(pending);
export function load(name, kind, tint){
  const k=name+kind+(tint?'t':''); if(cache[k]) return cache[k];
  const t = wrap(new THREE.Texture()); if(kind==='Diffuse') t.colorSpace=THREE.SRGBColorSpace;
  pending.push(TL.loadAsync(`./assets/tex/${name}_${kind}.jpg`).then(s=>{
    let im=s.image; const mx=kind==='arm'?(MOBIEL?256:512):MOBIEL?512:1024; if(im.width>mx){ const c=document.createElement('canvas'); c.width=mx; c.height=Math.round(im.height*mx/im.width); const g=c.getContext('2d',{willReadFrequently:true}); g.imageSmoothingQuality='high'; g.drawImage(im,0,0,c.width,c.height); im=c; }
    if(tint){ // maak neutraal: alleen het patroon blijft, de kleur komt uit het materiaal
      const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(im,0,0); const d=g.getImageData(0,0,c.width,c.width), a=d.data; let m=0;
      for(let i=0;i<a.length;i+=4){ m+=a[i]=.3*a[i]+.59*a[i+1]+.11*a[i+2]; } m/=a.length/4;
      for(let i=0;i<a.length;i+=4){ const v=Math.min(255,Math.max(0,225+(a[i]-m)*(tint===true?1:tint)*225/Math.max(m,60))); a[i]=a[i+1]=a[i+2]=v; } g.putImageData(d,0,0); im=c; }
    t.image=im; t.needsUpdate=true; }));
  return cache[k]=t;
}
// Materiaal uit een gescande texture. size = afmeting van de tegel in meters.
function scan(name,{size=1,tint=false,color=0xffffff,rough=1,ns=1,map=true,...o}={}){
  const m=new THREE.MeshStandardMaterial({color,roughness:rough,...o}); if(map) m.map=load(name,'Diffuse',tint);
  m.normalMap=load(name,'nor_gl'); m.normalScale.set(ns,ns); m.roughnessMap=load(name,'arm'); m.userData.size=size; return m; }
const plain=(color,roughness,o={})=>{const m=new THREE.MeshStandardMaterial({color,roughness,...o}); m.userData.size=1; return m};

function canvasTex(w,h,draw,srgb){ const c=document.createElement('canvas'); c.width=w;c.height=h; const g=c.getContext('2d'); draw(g,w,h); const t=wrap(new THREE.CanvasTexture(c)); if(srgb)t.colorSpace=THREE.SRGBColorSpace; return t; }
let seed=7; export const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
function heightToNormal(src,s){ const w=src.width,h=src.height,a=src.getContext('2d').getImageData(0,0,w,h).data,o=new ImageData(w,h),H=(x,y)=>a[(((y+h)%h)*w+(x+w)%w)*4]/255;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){ const dx=(H(x-1,y)-H(x+1,y))*s,dy=(H(x,y+1)-H(x,y-1))*s,l=1/Math.hypot(dx,dy,1),i=(y*w+x)*4; o.data[i]=(dx*l*.5+.5)*255;o.data[i+1]=(dy*l*.5+.5)*255;o.data[i+2]=(l*.5+.5)*255;o.data[i+3]=255; }
  const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(o,0,0);return wrap(new THREE.CanvasTexture(c)); }
// Witte wandtegels met voeg; elke tegel heeft een iets andere tint en stand.
function tiles(nx,ny,size,col,grout){
  const W=1024,cw=W/nx,ch=W/ny,G=4; const cells=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)cells.push([i,j,rnd(),rnd(),rnd()]);
  const off=j=>nx!==ny&&j%2?cw/2:0;
  const each=(g,f)=>cells.forEach(([i,j,a,b,c])=>{for(const s of[0,-W]){const x=i*cw+off(j)+s,y=j*ch; f(g,x+G/2,y+G/2,cw-G,ch-G,a,b,c)}});
  const map=canvasTex(W,W,g=>{g.fillStyle=grout;g.fillRect(0,0,W,W);each(g,(g,x,y,w,h,a)=>{g.fillStyle=`hsl(${col[0]} ${col[1]}% ${col[2]+a*2.5}%)`;g.beginPath();g.roundRect(x,y,w,h,3);g.fill()})},true);
  const hc=document.createElement('canvas');hc.width=hc.height=W;const hg=hc.getContext('2d');hg.fillStyle='#000';hg.fillRect(0,0,W,W);
  each(hg,(g,x,y,w,h,a,b)=>{const q=g.createLinearGradient(x,y,x+w,y+h);q.addColorStop(0,`rgb(${150+a*40},0,0)`);q.addColorStop(1,`rgb(${150+b*40},0,0)`);g.fillStyle='#500';g.beginPath();g.roundRect(x,y,w,h,5);g.fill();g.fillStyle=q;g.beginPath();g.roundRect(x+3,y+3,w-6,h-6,5);g.fill()});
  const rm=canvasTex(W,W,g=>{g.fillStyle='rgb(255,235,0)';g.fillRect(0,0,W,W);each(g,(g,x,y,w,h,a)=>{g.fillStyle=`rgb(255,${28+a*22},0)`;g.fillRect(x,y,w,h)})});
  const m=new THREE.MeshStandardMaterial({map,normalMap:heightToNormal(hc,1.6),roughnessMap:rm}); m.userData.size=size; return m; }
const quartz=()=>{ const t=canvasTex(1024,1024,(g,w)=>{g.fillStyle='#d9d6cf';g.fillRect(0,0,w,w);for(let i=0;i<26000;i++){const v=150+rnd()*100;g.fillStyle=`rgba(${v},${v-3},${v-10},${.12+rnd()*.35})`;const s=.6+rnd()*2.4;g.fillRect(rnd()*w,rnd()*w,s,s)}},true); const m=new THREE.MeshStandardMaterial({map:t,roughness:.28}); m.userData.size=.8; return m; };
export function art(kind){ // abstracte prints voor in de lijsten
  return canvasTex(720,1000,(g,w,h)=>{ g.fillStyle='#ece5d8';g.fillRect(0,0,w,h);
    const P=kind?['#33474e','#c9b79c','#b4673f','#8a9a8b']:['#b4673f','#d9b48a','#2f3b3f','#a7ab94'];
    if(kind){ g.fillStyle=P[1];g.beginPath();g.arc(w*.58,h*.3,130,0,7);g.fill(); for(let k=0;k<5;k++){g.fillStyle=P[(k+2)%4];g.globalAlpha=.88;g.beginPath();g.moveTo(60,h-60);for(let x=60;x<=w-60;x+=6)g.lineTo(x,h*(.5+k*.085)+Math.sin(x/90+k*1.7)*38+Math.sin(x/37+k)*9);g.lineTo(w-60,h-60);g.fill()} }
    else { g.globalAlpha=.93; [[.36,.33,150,210,0],[.62,.5,170,150,1],[.4,.7,190,120,2],[.7,.24,70,70,3]].forEach(([x,y,a,b,c])=>{g.fillStyle=P[c];g.beginPath();g.ellipse(w*x,h*y,a,b,c*.5+.3,0,7);g.fill()}); g.strokeStyle='#2b2b29';g.lineWidth=3;g.beginPath();g.moveTo(w*.2,h*.85);g.bezierCurveTo(w*.7,h*.7,w*.2,h*.4,w*.8,h*.12);g.stroke(); }
    g.globalAlpha=.06; for(let i=0;i<16000;i++){g.fillStyle=rnd()>.5?'#000':'#fff';g.fillRect(rnd()*w,rnd()*h,2,2)} },true); }

const ruis=(g,w,h,n,a,f)=>{for(let i=0;i<n;i++){const r=f*(.2+rnd()),x=rnd()*w,y=rnd()*h,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba('+a+','+(.02+rnd()*.07)+')');q.addColorStop(1,'rgba('+a+',0)');for(const dx of[-w,0,w])for(const dy of[-h,0,h]){if(x+dx+r<0||x+dx-r>w||y+dy+r<0||y+dy-r>h)continue;g.save();g.translate(dx,dy);g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r);g.restore()}}};
// Victoriaans behang: gedrukt damastpatroon, verkleurd en met loslatende banen
function behang(grond,druk,acc){ const W=1536,m=scan('decrepit_wallpaper',{size:2.4,ns:.9}); m.map=canvasTex(W,W,g=>{ g.fillStyle=grond;g.fillRect(0,0,W,W); const n=6,c=W/n;
  const blad=(x,y,s,r,k)=>{g.save();g.translate(x,y);g.rotate(r);g.scale(s,s);g.beginPath();g.moveTo(0,0);g.bezierCurveTo(26*k,-18,30*k,-56,0,-84);g.bezierCurveTo(-12*k,-56,-10*k,-24,0,0);g.fill();g.restore()};
  for(let j=-1;j<=n;j++)for(let i=-1;i<=n;i++){const x=(i+.5+(j&1)*.5)*c,y=(j+.5)*c;g.globalAlpha=.6;g.fillStyle=druk;
   for(const k of[-1,1]){for(let t=0;t<5;t++)blad(x,y+52-t*22,1-.1*t,k*(1.95-t*.38),k);blad(x,y-24,.95,k*.25,k);g.beginPath();g.ellipse(x+k*58,y+70,9,19,k*.6,0,7);g.fill();blad(x+k*20,y+98,.62,k*2.5,k)}
   g.fillStyle=acc;g.globalAlpha=.5;g.beginPath();g.ellipse(x,y-18,9,25,0,0,7);g.fill();for(const k of[-1,1]){g.beginPath();g.arc(x+k*36,y-66,5,0,7);g.fill()}g.beginPath();g.arc(x,y+78,7,0,7);g.fill();}
  g.globalAlpha=1;for(let i=0;i<4;i++){g.fillStyle='rgba(20,12,6,.35)';g.fillRect(i*W/4,0,2,W)}
  ruis(g,W,W,150,'40,24,10',230);ruis(g,W,W,60,'190,170,130',200);for(let i=0;i<70;i++){const x=rnd()*W,y=rnd()*W*.4,l=120+rnd()*600,q=g.createLinearGradient(0,y,0,y+l);q.addColorStop(0,'rgba(44,28,12,'+(.08+rnd()*.14)+')');q.addColorStop(1,'rgba(44,28,12,0)');g.fillStyle=q;g.fillRect(x,y,5+rnd()*28,l)}
  g.globalAlpha=.05;for(let i=0;i<30000;i++){g.fillStyle=rnd()>.5?'#000':'#fff';g.fillRect(rnd()*W,rnd()*W,2,2)} },true); m.userData.size=2.6;m.userData.vuil=1;return m; }
function perzisch(a,b,c){ return canvasTex(1024,1536,(g,w,h)=>{ g.fillStyle=a;g.fillRect(0,0,w,h); const rand=(d,dk,col)=>{g.fillStyle=col;g.fillRect(d,d,w-2*d,dk);g.fillRect(d,h-d-dk,w-2*d,dk);g.fillRect(d,d,dk,h-2*d);g.fillRect(w-d-dk,d,dk,h-2*d)};
  rand(22,10,c);rand(40,96,b);rand(144,8,c); const bl=(x,y,r,k)=>{for(let p=0;p<8;p++){const t=p/8*6.283;g.fillStyle=p&1?c:k;g.beginPath();g.ellipse(x+Math.cos(t)*r*.55,y+Math.sin(t)*r*.55,r*.42,r*.2,t,0,7);g.fill()}g.fillStyle=a;g.beginPath();g.arc(x,y,r*.2,0,7);g.fill()};
  for(let i=0;i<11;i++){const x=88+i*(w-176)/10;bl(x,88,30,a);bl(x,h-88,30,a)}for(let i=1;i<16;i++){const y=88+i*(h-176)/16;bl(88,y,30,a);bl(w-88,y,30,a)}
  for(let j=0;j<15;j++)for(let i=0;i<9;i++)bl(205+i*77+(j&1?38:0)-19,215+j*79,17,b);
  for(let k=5;k>0;k--){g.fillStyle=k&1?b:k===4?c:a;g.beginPath();for(let i=0;i<=72;i++){const t=i/72*6.283,r=k*54*(1+.12*Math.cos(t*8));g.lineTo(w/2+Math.cos(t)*r,h/2+Math.sin(t)*r*1.45)}g.fill()}bl(w/2,h/2,48,b);
  for(let i=0;i<46000;i++){const v=rnd();g.fillStyle=v>.5?'rgba(0,0,0,.1)':'rgba(220,200,160,.07)';g.fillRect(rnd()*w,rnd()*h,1,5)} ruis(g,w,h,110,'30,20,12',200);ruis(g,w,h,60,'150,130,100',150); },true); }
// verbleekte portretten waarvan het gezicht net niet klopt
function portret(k){ return canvasTex(720,1000,(g,w,h)=>{ const q=g.createRadialGradient(w*.5,h*.42,60,w/2,h/2,640);q.addColorStop(0,'#8d7a58');q.addColorStop(.6,'#4a3c28');q.addColorStop(1,'#17110a');g.fillStyle=q;g.fillRect(0,0,w,h);
  const fig=(x,y,s,dame)=>{g.save();g.translate(x,y);g.scale(s,s);g.filter='blur(5px)';g.fillStyle='#14100b';g.beginPath();g.moveTo(-210,560);g.bezierCurveTo(-200,250,-130,190,-46,170);g.lineTo(46,170);g.bezierCurveTo(130,190,200,250,210,560);g.fill();
   g.fillStyle='#1a130c';g.beginPath();g.ellipse(0,-8,dame?112:92,dame?138:116,0,0,7);g.fill();g.fillStyle='#b09a74';g.beginPath();g.ellipse(0,20,70,102,0,0,7);g.fill();g.fillRect(-30,90,60,86);g.fillStyle=dame?'#6b5a42':'#c9b894';g.beginPath();g.moveTo(-50,170);g.lineTo(0,250);g.lineTo(50,170);g.fill();
   g.filter='blur(9px)';g.fillStyle='#0c0805';for(const d of[-1,1]){g.beginPath();g.ellipse(d*29,4,20,16,0,0,7);g.fill()}g.fillStyle='rgba(30,16,8,.75)';g.beginPath();g.ellipse(0,78,26,k===2?20:7,0,0,7);g.fill();g.fillStyle='rgba(60,42,24,.5)';g.fillRect(-7,6,14,50);g.restore()};
  if(k===1){fig(250,420,.86,false);fig(490,500,.8,true)}else if(k===2)fig(360,470,.9,true);else if(k===3){fig(220,470,.62,true);fig(500,470,.62,true);fig(360,610,.5,true)}else fig(360,420,1.05,false);
  g.filter='none';ruis(g,w,h,60,'12,8,4',190);g.strokeStyle='rgba(225,205,165,.16)';for(let i=0;i<40;i++){g.lineWidth=.5+rnd();g.beginPath();let x=rnd()*w,y=rnd()*h;g.moveTo(x,y);for(let j=0;j<7;j++)g.lineTo(x+=(rnd()-.5)*60,y+=(rnd()-.4)*60);g.stroke()}g.globalAlpha=.08;for(let i=0;i<16000;i++){g.fillStyle=rnd()>.5?'#000':'#fff';g.fillRect(rnd()*w,rnd()*h,2,2)} },true); }
const web=()=>canvasTex(512,512,(g,w)=>{g.clearRect(0,0,w,w);g.strokeStyle='rgba(205,205,200,.5)';const n=15,P=[];for(let i=0;i<=n;i++){const t=i/n*Math.PI/2;P.push([Math.cos(t),Math.sin(t)]);g.lineWidth=.8;g.beginPath();g.moveTo(0,0);g.lineTo(P[i][0]*w,P[i][1]*w);g.stroke()}for(let r=26;r<500;r+=13+rnd()*13){g.lineWidth=.4+rnd()*.6;for(let i=0;i<n;i++){if(rnd()<.16)continue;const a=P[i],b=P[i+1],m=.9+rnd()*.05;g.beginPath();g.moveTo(a[0]*r,a[1]*r);g.quadraticCurveTo((a[0]+b[0])/2*r*m,(a[1]+b[1])/2*r*m,b[0]*r,b[1]*r);g.stroke()}}g.globalAlpha=.05;g.fillStyle='#ccc';g.beginPath();g.arc(0,0,330,0,2);g.lineTo(0,0);g.fill();},true);
const vuil=(m,v=1)=>{m.userData.vuil=v;return m};

const doek=k=>{const t=TL.load(`./assets/tex/portret${k}.png`);t.colorSpace=THREE.SRGBColorSpace;return t};
export function oudeMats(){ return {
  behangRood:behang('#55332a','#2c1613','#84693c'), behangGroen:behang('#4d5a48','#26332a','#8c8254'), behangBlauw:behang('#5f6670','#39424f','#9a8a68'),
  roze:vuil(scan('peeling_painted_wall',{size:2.6,tint:.85,color:0xa58a80})), groenVerf:vuil(scan('peeling_painted_wall',{size:2.4,tint:1,color:0x7f8f7c})), gips:vuil(scan('damaged_plaster',{size:3,color:0xd8cdbb}),.8),
  steen:vuil(scan('old_stone_wall',{size:2.4,color:0x9c968a,ns:1.3}),.7), baksteen:vuil(scan('worn_brick_wall',{size:2.2,color:0xa09588,ns:1.2}),.6), beton:vuil(scan('concrete_floor_damaged_01',{size:3,color:0xc8c0b4}),.6),
  plafond:vuil(scan('painted_plaster_wall',{size:2.6,map:false,color:0xb5aa94,ns:.6}),1.5), dak:vuil(scan('weathered_brown_planks',{size:2.2,color:0xa89c8e,ns:1.2}),.5),
  vloer:vuil(scan('wood_floor_worn',{size:2.2,tint:.55,color:0x7d6a58,ns:1.1}),.8), vloerDonker:vuil(scan('dark_wooden_planks',{size:2,color:0xd2b79c,ns:1.1}),.6), parket:vuil(scan('rectangular_parquet',{size:1.9,tint:.45,color:0x7d6751,ns:1}),.8), zolderVloer:vuil(scan('old_wood_floor',{size:2.4,color:0xd0bda6,ns:1.2}),.6),
  linoleum:vuil(scan('floor_tiles_06',{size:2.4,color:0xa89a84}),1.2), badVloer:vuil(scan('worn_tile_floor',{size:1.9,color:0xd5d2c4}),.6), tegel:vuil(tiles(5,10,1,[48,20,74],'#5c5242'),1.3), tegelK:vuil(tiles(8,8,.96,[60,14,68],'#574d3c'),1.3),
  lambris:vuil(scan('wood_cabinet_worn_long',{size:1.5,color:0x94705a,rough:.85}),.5), balk:scan('rough_wood',{size:1.3,color:0x83715f,ns:1.3}), donkerHout:scan('dark_wood',{size:1.1,tint:1.1,color:0x654c3e,rough:.8}), bruinHout:scan('wood_cabinet_worn_long',{size:1.1,color:0x8a6348,rough:.85}),
  raam:vuil(scan('rough_wood',{size:.7,tint:.9,color:0x9d9684,ns:.7}),.6), deurVerf:scan('rough_wood',{size:.9,tint:.45,color:0x8f897a,ns:.4,rough:.75}), kast:scan('rough_wood',{size:.8,tint:.5,color:0x4c5a4e,ns:.45,rough:.8}), plank:scan('weathered_brown_planks',{size:1.2,color:0xa08a74,ns:1.2}),
  steel:plain(0x8d8a84,.42,{metalness:1}), chroom:plain(0xa9a6a0,.25,{metalness:1}), messing:plain(0x8a6a38,.42,{metalness:1}), zwart:plain(0x131211,.6), ijzer:scan('rusty_metal_02',{size:.6,tint:1,color:0x4d3a30,rough:1}), roest:scan('rusty_metal_02',{size:.7,color:0x9c7357,rough:1}),
  porselein:vuil(plain(0xc9c2b0,.18),1.4), email:vuil(plain(0xbdb6a2,.3),1.2), steenWit:vuil(plain(0xa8a192,.5),1), plastic:plain(0xb8b09c,.5), touw:plain(0x2a2520,.9), as:plain(0x3a3734,1), water:plain(0x9fb0b4,.05,{transparent:true,opacity:.35}),
  gordijn:scan('rough_linen',{size:.5,tint:1,color:0x6d5f4c,side:THREE.DoubleSide}), gordijnRood:scan('quatrefoil_jacquard_fabric',{size:.5,tint:1,color:0x4a1715,side:THREE.DoubleSide}), matras:vuil(scan('rough_linen',{size:.5,tint:.8,color:0xa99f88}),2), kussen:vuil(scan('rough_linen',{size:.5,tint:.8,color:0xb3a992}),1.6), doek:scan('terry_cloth',{size:.3,tint:1,color:0x7b6a5c}),
  tapijt1:Object.assign(new THREE.MeshStandardMaterial({map:perzisch('#3f1512','#16202c','#8c7444'),roughness:1}),{}), tapijt2:new THREE.MeshStandardMaterial({map:perzisch('#1f2a24','#4a231a','#86754e'),roughness:1}), loper:new THREE.MeshStandardMaterial({map:perzisch('#4a1a14','#231511','#7d6336'),roughness:1}),
  boek:[0x4a1f18,0x1e2c24,0x22293a,0x3d2c18,0x57452c,0x2a2320].map(c=>scan('rough_linen',{size:.25,tint:.8,color:c})), papier:plain(0xb9a985,.95),
  portret:[0,1,2,3].map(k=>new THREE.MeshStandardMaterial({map:doek(k),roughness:.42})), web:Object.assign(new THREE.MeshStandardMaterial({map:web(),transparent:true,depthWrite:false,side:THREE.DoubleSide,roughness:1,color:0x9a978f}),{name:'web'}),
  gloei:Object.assign(new THREE.MeshStandardMaterial({color:0x000000,emissive:0xffffff,roughness:1}),{name:'gloei'}), was:plain(0xc9bb97,.5), roet:vuil(plain(0x1d1a18,1),1), kool:plain(0x161514,.55), kap:vuil(plain(0x3f4b42,.4),1), radiator:vuil(plain(0x9a9383,.5),1.2), laken:vuil(scan('rough_linen',{size:.6,tint:.8,color:0xaaa392,side:THREE.DoubleSide}),1.2), deken:scan('floral_jacquard',{size:.6,tint:1,color:0x5a3a34,side:THREE.DoubleSide}),
  speelgoed:[0x8a2f24,0x2f4f6b,0xb08a3a,0x3f5b3c].map(c=>scan('rough_wood',{size:.3,tint:.5,color:c,ns:.4})),
}; }

export function makeMats(){ return {
  wall:scan('painted_plaster_wall',{size:2.2,map:false,color:0xebe7df,ns:.35,rough:1}),
  wallBed:scan('painted_plaster_wall',{size:2.2,map:false,color:0xb4bab0,ns:.35,rough:1}),
  ceil:scan('painted_plaster_wall',{size:2.6,map:false,color:0xf2f1ee,ns:.25,rough:1}),
  floor:scan('laminate_floor_02',{size:1.9,rough:.8,ns:.8,color:0xfffaf4}),
  bathFloor:Object.assign(scan('floor_tiles_06',{size:2.4,rough:.75}),{color:new THREE.Color(1.7,1.7,1.72)}),
  bathWall:tiles(5,10,1,[45,12,90],'#b9b5ad'), splash:tiles(8,8,.8,[95,9,80],'#c8c4ba'),
  trim:plain(0xeeebe4,.42), frame:plain(0x2b2d2e,.45), door:plain(0xe9e6de,.4), frontDoor:scan('dark_wood',{size:1.1,tint:1.2,color:0x7a5a42,rough:.9}),
  cab:plain(0x55635a,.48), cabW:plain(0xe7e3da,.45), quartz:quartz(), oak:scan('laminate_floor_02',{size:1.5,color:0xf0d0a8,rough:.8,ns:.4}),
  walnut:scan('dark_wood',{size:1,color:0xa98c7a,rough:.9}),
  steel:plain(0xc9cacb,.28,{metalness:1}), chrome:plain(0xe6e6e8,.07,{metalness:1}), brass:plain(0xc39a58,.3,{metalness:1}), black:plain(0x111213,.35), screen:plain(0x050506,.12),
  lampGlass:plain(0xf4f1ea,.3,{emissive:0xffd9a8,emissiveIntensity:3.2}),
  porcelain:plain(0xf0eeea,.1), plastic:plain(0xeceae5,.35),
  curtain:scan('rough_linen',{size:.5,tint:1,color:0xd6cbb9,side:THREE.DoubleSide}), duvet:scan('rough_linen',{size:.6,tint:.8,color:0xe9e4da}), duvetB:scan('waffle_pique_cotton',{size:.35,tint:1,color:0x7c8a80}),
  pillow:scan('rough_linen',{size:.5,tint:.8,color:0xf0ece4}), headboard:scan('poly_wool_herringbone',{size:.4,tint:1,color:0x8c8172}),
  rug:scan('curly_teddy_natural',{size:.55,tint:.9,color:0xd9cdb9,ns:1.4}), towel:scan('terry_cloth',{size:.3,tint:1,color:0xb9876a}), mat:scan('terry_cloth',{size:.3,tint:1,color:0xd8d3c8}),
  art0:new THREE.MeshStandardMaterial({map:art(0),roughness:.85}), art1:new THREE.MeshStandardMaterial({map:art(1),roughness:.85}),
}; }
export const bodyMats=()=>({
  jeans:scan('rough_linen',{size:.22,tint:.9,color:0x39424f,ns:1.2}), shirt:scan('cotton_jersey',{size:.35,tint:.6,color:0x6f7470,ns:1}), sock:scan('cotton_jersey',{size:.12,tint:.6,color:0xc9c6bf,ns:1.5}),
});

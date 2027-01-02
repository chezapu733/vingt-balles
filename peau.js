/* Habillage des personnages : matières (peau, tissu, cuir, métal, œil), contre-jour, vent, puis de près
   seulement : maillage subdivisé, cheveux en mèches, paupières, bouche et expressions (morph targets) */
'use strict';
(()=>{
const T=THREE;
const VENT={value:0},LODV=new T.Vector3(),OEIL=new T.Vector3();
const clamp01=v=>v<0?0:v>1?1:v,lisse=(a,b,x)=>{const t=clamp01((x-a)/((b-a)||1e-9));return t*t*(3-2*t);},gauss=v=>Math.exp(-v*v);
/* ---------- textures fabriquées : cuir martelé (à grain) et couture ---------- */
function alea(s){return()=>(s=(s*16807)%2147483647)/2147483647;}
function normales(h,w,ht,force){const c=document.createElement('canvas');c.width=w;c.height=ht;const g=c.getContext('2d'),d=g.createImageData(w,ht);
 const H=(x,y)=>h[((y+ht)%ht)*w+(x+w)%w];
 for(let y=0;y<ht;y++)for(let x=0;x<w;x++){const nx=-(H(x+1,y)-H(x-1,y))*force,ny=-(H(x,y+1)-H(x,y-1))*force,l=Math.hypot(nx,ny,1),i=(y*w+x)*4;
  d.data[i]=(nx/l*.5+.5)*255;d.data[i+1]=(ny/l*.5+.5)*255;d.data[i+2]=(1/l*.5+.5)*255;d.data[i+3]=255;}
 g.putImageData(d,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=false;t.anisotropy=4;return t;}
function texCuir(){const N=256,K=22,r=alea(11),pts=[];for(let j=0;j<K;j++)for(let i=0;i<K;i++)pts.push([(i+r()*.9)/K*N,(j+r()*.9)/K*N]);
 const h=new Float32Array(N*N),cell=N/K;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const ci=Math.floor(x/cell),cj=Math.floor(y/cell);let a=1e9,b=1e9;
  for(let dj=-2;dj<=2;dj++)for(let di=-2;di<=2;di++){const i=(ci+di+K)%K,j=(cj+dj+K)%K,p=pts[j*K+i];let dx=p[0]-x,dy=p[1]-y;dx-=Math.round(dx/N)*N;dy-=Math.round(dy/N)*N;const d=Math.hypot(dx,dy);if(d<a){b=a;a=d;}else if(d<b)b=d;}
  /* grains bombés séparés par des sillons */
  h[y*N+x]=lisse(0,cell*.42,b-a)*.8+.2*gauss(a/cell*1.6)+r()*.06;}
 return normales(h,N,N,2.2);}
/* une période de couture : u le long du fil, v en travers (sillon, puis point bombé) */
function texCouture(){const W=64,H=64,h=new Float32Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=(y+.5)/H-.5,u=(x+.5)/W,sillon=1-.7*gauss(v/.16),fil=u>.14&&u<.86?Math.sqrt(Math.max(0,1-(v/.11)**2))*lisse(.14,.26,u)*lisse(.86,.74,u):0;h[y*W+x]=sillon+fil*.9;}
 return normales(h,W,H,3.5);}
function texMeches(){const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d'),r=alea(7);g.lineCap='round';
 for(let col=0;col<4;col++)for(let i=0;i<17;i++){const x0=col*64+8+r()*48,fin=70+r()*56,dx=(r()-.5)*18,v=185+r()*70|0;
  let px=x0,py=0;for(let k=1;k<=6;k++){const u=k/6,x=x0+dx*u*u+(r()-.5)*2,y=fin*u;g.strokeStyle=`rgb(${v},${v},${v})`;g.lineWidth=3.4*(1-u*.75);g.beginPath();g.moveTo(px,py);g.lineTo(x,y);g.stroke();px=x;py=y;}}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}
/* ---------- matériau ---------- */
const MATS={};let UNI;
const CONTREJOUR=`{vec3 Ve=normalize(vViewPosition);float fres=pow(1.-clamp(abs(dot(normal,Ve)),0.,1.),3.);
 vec3 ciel=vec3(.5,.6,.8),soleil=vec3(0.);
 #if NUM_HEMI_LIGHTS>0
 ciel=hemisphereLights[0].skyColor;
 #endif
 #if NUM_DIR_LIGHTS>0
 soleil=directionalLights[0].color;
 #endif
 reflectedLight.indirectDiffuse+=fres*(ciel*.11+soleil*.018);`;
function materiau(cle){if(MATS[cle])return MATS[cle];const low=G.save.quality==='low';
 if(!UNI){const faces=new T.TextureLoader().load(G.PERSOS.atlas);faces.anisotropy=4;UNI={uFaces:{value:faces},uCuir:{value:texCuir()},uCouture:{value:texCouture()},uVent:VENT};}
 const m=new (low?T.MeshLambertMaterial:T.MeshStandardMaterial)(low?{vertexColors:true}:{vertexColors:true,roughness:1,metalness:0,envMapIntensity:.6});
 m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,UNI);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 surf;attribute vec3 poil;attribute vec2 vis;uniform float uVent;varying vec4 vSurf;varying vec3 vPoil,vRest,vRestN;varying vec2 vVis;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
vSurf=surf;vPoil=poil;vVis=vis;vRest=position;vRestN=normal;
if(surf.z>.5&&surf.z<6.5&&surf.w>0.){float ph=uVent*3.1+position.y*14.+position.x*9.;
 transformed+=objectNormal*surf.w*(.55+.45*sin(ph))*.013+vec3(sin(uVent*1.7+position.y*6.),0.,cos(uVent*1.3+position.y*5.))*surf.w*.006;}`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D uFaces,uCuir,uCouture;varying vec4 vSurf;varying vec3 vPoil,vRest,vRestN;varying vec2 vVis;
float grain(vec3 p){return fract(sin(dot(floor(p),vec3(12.99,78.23,37.72)))*43758.5453);}
float doux(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(grain(i),grain(i+vec3(1,0,0)),f.x),mix(grain(i+vec3(0,1,0)),grain(i+vec3(1,1,0)),f.x),f.y),mix(mix(grain(i+vec3(0,0,1)),grain(i+vec3(1,0,1)),f.x),mix(grain(i+vec3(0,1,1)),grain(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 relief_(vec3 p,vec3 n,vec3 mapN,vec2 uv,vec2 dx,vec2 dy){vec3 q0=dFdx(p),q1=dFdy(p);vec3 a=cross(q1,n),b=cross(n,q0),Tg=a*dx.x+b*dy.x,Bt=a*dx.y+b*dy.y;float k=max(dot(Tg,Tg),dot(Bt,Bt));float s=k==0.?0.:inversesqrt(k);return normalize(mat3(Tg*s,Bt*s,n)*mapN);}
/* distance à la couture (x) et position le long du fil (y), en mètres */
vec2 couture(float t){if(t>11.5){float a=abs(abs(vRest.x)-.128),b=abs(vRest.y-vSurf.w);return a<b?vec2(abs(vRest.x)-.128,vRest.y):vec2(vRest.y-vSurf.w,vRest.x);}
 if(t>10.5)return vec2(abs(vRest.y-vSurf.w)-.0085,atan(vRest.x,vRest.z)*.15);
 float a=vRest.y-vSurf.w,b=vRest.z-.115;return abs(a)<abs(b)?vec2(a,vRest.z+abs(vRest.x)):vec2(b,vRest.x);}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
float tis=floor(vSurf.z+.5);float filK=0.;
{float t=tis;float px=length(fwidth(vRest));
 if(vVis.x>=0.){vec3 f=texture2D(uFaces,vVis).rgb;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.84,.5,.53),f.r);diffuseColor.rgb=mix(diffuseColor.rgb,vPoil,min(1.,f.g));diffuseColor.rgb*=f.b;}
 if(t<.5){if(vVis.x>=0.)diffuseColor.rgb*=.96+.08*doux(vRest*140.);}
 else if(t<6.5){float fin=clamp(1.-px*170.,0.,1.),moy=clamp(1.-px*45.,0.,1.);
  if(t>5.5){diffuseColor.rgb*=1.+(doux(vec3(vRest.x*260.,vRest.y*38.,vRest.z*260.))-.5)*.55*clamp(1.-px*110.,.25,1.);}
  else{diffuseColor.rgb*=1.+(grain(vRest*330.)-.5)*.16*fin+(doux(vRest*22.)-.5)*.14*moy;
   if(t>1.5&&t<2.5){diffuseColor.rgb*=1.+(doux(vec3(vRest.x*420.,vRest.y*60.,vRest.z*420.))-.5)*.28*fin+(doux(vRest*9.)-.45)*.3;}
   if(t>2.5&&t<3.5){float r=step(.5,fract(vRest.y*24.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66),r*.55);}
   if(t>3.5&&t<4.5){float a=step(.62,fract(vRest.y*15.)),b=step(.62,fract((vRest.x+vRest.z*.6)*15.));diffuseColor.rgb*=1.-.34*(a+b);diffuseColor.rgb+=vec3(.12)*a*b;}
   if(t>4.5){float y=vRest.y-vPoil.x;if((abs(y+.2)<.018||abs(y+.29)<.018))diffuseColor.rgb=vec3(.62,.66,.68);}}}
 else if((t>8.5&&t<9.5)||t>10.5){vec2 c=couture(t);filK=step(abs(c.x),.0017)*step(.18,fract(c.y*150.))*step(fract(c.y*150.),.82)*clamp(1.-px*300.,0.,1.);
  diffuseColor.rgb*=1.+(doux(vRest*60.)-.5)*.22-.28*step(abs(c.x),.0035);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*2.2+vec3(.16,.12,.07),filK);}}`)
   .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
`+CONTREJOUR+`
 if(tis<.5){
  #if NUM_DIR_LIGHTS>0
  /* diffusion sous la peau : la lumière déborde en rouge dans l'ombre et traverse les parties fines */
  vec3 Ld=directionalLights[0].direction;float nl=dot(normal,Ld),w=max(0.,(nl+.65)/1.65)-max(0.,nl);
  reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.28,.14)*soleil*w*.11;
  reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.22,.1)*soleil*vSurf.w*(.05+.35*pow(max(0.,dot(Ve,-Ld)),3.));
  #endif
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.025,.006,.003)*(1.+3.*vSurf.w);}
 else if(tis<5.5){reflectedLight.directSpecular*=.3;reflectedLight.indirectSpecular*=.4;}
 else if(tis>7.5&&tis<8.5){vec3 Rr=reflect(-Ve,normal);float g1=pow(max(0.,dot(Rr,normalize(vec3(-.28,.26,.92)))),70.),g2=pow(max(0.,dot(Rr,normalize(vec3(.3,-.1,.95)))),160.);
  reflectedLight.indirectSpecular+=(ciel+soleil*.3)*(g1*3.+g2*1.2)+ciel*.12*fres;}
 else if(tis>9.5&&tis<10.5){vec3 Rr=reflect(-Ve,normal);float b=.18+.55*smoothstep(-.1,.8,Rr.y)+2.4*pow(max(0.,dot(Rr,normalize(vec3(.5,.5,.7)))),24.)+1.2*pow(max(0.,dot(Rr,normalize(vec3(-.8,.2,.55)))),40.);
  reflectedLight.indirectSpecular+=diffuseColor.rgb*(ciel+soleil*.35)*b;}
}`);
  if(!low)sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(vSurf.x,.75,filK);').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=vSurf.y;')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec3 an=abs(vRestN);vec2 uv=an.x>max(an.y,an.z)?vRest.zy:(an.y>an.z?vRest.xz:vRest.xy);uv*=11.;vec2 dx=dFdx(uv),dy=dFdy(uv);
 float cuir=(tis>8.5&&tis<9.5)||tis>10.5?1.:0.;vec2 c=cuir>0.?couture(tis):vec2(1.,0.);vec2 uc=vec2(c.y*150.,c.x/.012+.5),cx=dFdx(uc),cy=dFdy(uc);
 if(cuir>0.){vec3 mN=textureGrad(uCuir,uv,dx,dy).xyz*2.-1.;mN.xy*=.8;normal=relief_(-vViewPosition,normal,normalize(mN),uv,dx,dy);
  if(abs(c.x)<.0058){vec3 sN=texture2D(uCouture,uc).xyz*2.-1.;normal=relief_(-vViewPosition,normal,sN,uc,cx,cy);}}}`);};
 m.customProgramCacheKey=()=>'peau'+(low?1:0);return MATS[cle]=m;}
let MECHES;
function matMeches(){if(MECHES)return MECHES;const low=G.save.quality==='low';
 MECHES=new (low?T.MeshLambertMaterial:T.MeshStandardMaterial)(Object.assign({vertexColors:true,map:texMeches(),alphaTest:.34,side:T.DoubleSide},low?{}:{roughness:.55,metalness:0,envMapIntensity:.4}));
 MECHES.onBeforeCompile=sh=>{sh.uniforms.uVent=VENT;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float vent;uniform float uVent;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\n{float ph=uVent*3.3+position.y*22.+position.x*31.+position.z*17.;transformed+=vent*vec3(sin(ph)*.009,.002*sin(ph*1.7),cos(ph*.8)*.007);}');
  sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+CONTREJOUR+'}').replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;');};
 MECHES.customProgramCacheKey=()=>'meches'+(low?1:0);return MECHES;}
/* ---------- subdivision (triangles coupés en quatre, arrondis d'après les normales) ---------- */
function subdiviser(src){const at=src.attributes,P=at.position.array,N=at.normal.array,I=src.index.array,n=at.position.count;
 /* normale commune à tous les sommets d'un même point : les deux côtés d'une couture bougent ensemble */
 const ids=new Map(),w=new Int32Array(n),somme=[];
 for(let i=0;i<n;i++){const k=Math.round(P[i*3]*2e3)+','+Math.round(P[i*3+1]*2e3)+','+Math.round(P[i*3+2]*2e3);let j=ids.get(k);if(j===undefined){j=somme.length;ids.set(k,j);somme.push([0,0,0]);}w[i]=j;const s=somme[j];s[0]+=N[i*3];s[1]+=N[i*3+1];s[2]+=N[i*3+2];}
 for(const s of somme){const l=Math.hypot(s[0],s[1],s[2])||1;s[0]/=l;s[1]/=l;s[2]/=l;}
 const milieux=new Map(),paires=[];let m=n;const J=new Uint32Array(I.length*4);let o=0;
 const mil=(a,b)=>{const k=a<b?a*131072+b:b*131072+a;let v=milieux.get(k);if(v===undefined){v=m++;milieux.set(k,v);paires.push(a,b);}return v;};
 for(let i=0;i<I.length;i+=3){const a=I[i],b=I[i+1],c=I[i+2],ab=mil(a,b),bc=mil(b,c),ca=mil(c,a);for(const v of[a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca])J[o++]=v;}
 const out=new T.BufferGeometry();
 for(const nom in at){const A=at[nom],k=A.itemSize,B=new A.array.constructor(m*k);B.set(A.array);out.setAttribute(nom,new T.BufferAttribute(B,k));}
 const Q=out.attributes.position.array,M=out.attributes.normal.array,SI=out.attributes.skinIndex.array,SW=out.attributes.skinWeight.array;
 for(let p=0;p<paires.length;p+=2){const a=paires[p],b=paires[p+1],v=n+p/2;
  for(const nom in at){const B=out.attributes[nom].array,k=at[nom].itemSize;if(nom==='skinIndex'||nom==='skinWeight')continue;for(let j=0;j<k;j++)B[v*k+j]=(B[a*k+j]+B[b*k+j])/2;}
  const l=Math.hypot(M[v*3],M[v*3+1],M[v*3+2])||1;M[v*3]/=l;M[v*3+1]/=l;M[v*3+2]/=l;
  const na=somme[w[a]],nb=somme[w[b]];
  if(na[0]*nb[0]+na[1]*nb[1]+na[2]*nb[2]>.25){let x=0,y=0,z=0;for(const[s,q]of[[na,a],[nb,b]]){const d=(Q[v*3]-P[q*3])*s[0]+(Q[v*3+1]-P[q*3+1])*s[1]+(Q[v*3+2]-P[q*3+2])*s[2];x+=d*s[0];y+=d*s[1];z+=d*s[2];}
   Q[v*3]-=x*.38;Q[v*3+1]-=y*.38;Q[v*3+2]-=z*.38;}
  const os={};for(const q of[a,b])for(let j=0;j<4;j++){const p_=SW[q*4+j];if(p_>0)os[SI[q*4+j]]=(os[SI[q*4+j]]||0)+p_/2;}
  const l4=Object.entries(os).sort((x,y)=>y[1]-x[1]).slice(0,4),tot=l4.reduce((s,e)=>s+e[1],0)||1;
  for(let j=0;j<4;j++){SI[v*4+j]=l4[j]?+l4[j][0]:0;SW[v*4+j]=l4[j]?l4[j][1]/tot:0;}}
 out.setIndex(new T.BufferAttribute(J,1));return out;}
/* ---------- paupières, bouche ouverte et expressions (de près) ---------- */
const EXPR=['sourire','peur','colere','clignement','parole'];
function visage(geo,info){const f=info.face;if(!f)return geo;const[ex,ey,ez,er,sl,mz]=f,peau=info.peau,hw=.0245;
 const at=geo.attributes,n=at.position.count,X={},idx=Array.from(geo.index.array),noms=Object.keys(at);
 const plus=[],ajout=(p,nr,col,rug,tis,d)=>{plus.push({p,nr,col,rug,tis,d});return n+plus.length-1;};
 /* paupières : rangées cachées dans l'œil au repos, rabattues par-dessus pour cligner */
 for(const s of[-1,1]){const W_=7,H_=4,g=[];
  for(let k=0;k<H_;k++)for(let i=0;i<W_;i++){const a=(i/(W_-1)-.5)*2.3,u=k/(H_-1),e0=.5+u*.5,e1=-.52+u*1.6;
   const pt=(e,r)=>[s*ex+r*Math.cos(e)*Math.sin(a),ey+r*Math.sin(e),ez+r*Math.cos(e)*Math.cos(a)],p=pt(e0,er*.72),q=pt(e1,er*1.1+(Math.abs(a)<.9?0:-er*.08));
   g.push(ajout(p,[Math.cos(e1)*Math.sin(a),Math.sin(e1),Math.cos(e1)*Math.cos(a)],k===0?{r:peau.r*.25,g:peau.g*.2,b:peau.b*.2}:peau,.5,0,{clignement:[q[0]-p[0],q[1]-p[1],q[2]-p[2]]}));}
  for(let k=0;k<H_-1;k++)for(let i=0;i<W_-1;i++){const a=g[k*W_+i],b=g[k*W_+i+1],c=g[(k+1)*W_+i+1],d=g[(k+1)*W_+i];idx.push(a,b,c,a,c,d);}}
 /* intérieur de la bouche : plat au repos */
 {const S=10,c=[],sombre={r:.025,g:.004,b:.006};
  for(let i=0;i<=S;i++){const u=i/S*2-1,x=u*hw*.78,h=1-u*u,z=mz-.0005-.006*u*u;
   c.push(ajout([x,sl,z],[0,0,1],sombre,.9,1,{parole:[0,.0012*h,0],peur:[0,.001*h,0]}));c.push(ajout([x,sl,z],[0,0,1],sombre,.9,1,{parole:[0,-.0078*h,0],peur:[0,-.0052*h,0]}));}
  for(let i=0;i<S;i++){const a=c[i*2],b=c[i*2+1],d=c[i*2+2],e=c[i*2+3];idx.push(a,b,e,a,e,d);}}
 const m=n+plus.length,out=new T.BufferGeometry();
 for(const nom of noms){const A=at[nom],k=A.itemSize,B=new A.array.constructor(m*k);B.set(A.array);out.setAttribute(nom,new T.BufferAttribute(B,k));}
 for(const e of EXPR)X[e]=new Float32Array(m*3);
 plus.forEach((q,j)=>{const v=n+j,set=(nom,vals)=>{const A=out.attributes[nom];if(A)for(let i=0;i<A.itemSize;i++)A.array[v*A.itemSize+i]=vals[i]||0;};
  set('position',q.p);set('normal',q.nr);set('color',[q.col.r,q.col.g,q.col.b]);set('surf',[q.rug,0,q.tis,0]);set('poil',[0,0,0]);set('vis',[-1,-1]);set('skinIndex',[1,0,0,0]);set('skinWeight',[1,0,0,0]);
  for(const e in q.d)X[e].set(q.d[e],v*3);});
 /* déformations de la peau du visage */
 const P=at.position.array,Su=at.surf.array,V=at.vis.array;
 for(let i=0;i<n;i++){if(Su[i*4+2]!==0||V[i*2]<0)continue;const x=P[i*3],y=P[i*3+1],z=P[i*3+2];if(z<ez-.045||y<sl-.08||y>ey+.06||Math.abs(x)>.075)continue;
  const ax=Math.abs(x),s=x<0?-1:1,coin=gauss((ax-hw*.95)/.011)*gauss((y-sl)/.012),joue=gauss((ax-.036)/.017)*gauss((y-sl-.022)/.015),
   sourcil=gauss((y-ey-.022)/.011)*lisse(.066,.04,ax),interne=gauss((y-ey-.02)/.011)*gauss((ax-.012)/.015),
   machoire=y<sl-.0004?lisse(sl-.075,sl-.042,y)*lisse(.052,.018,ax):0,levreHaut=y>=sl-.0004?gauss((y-sl-.005)/.006)*lisse(hw,hw*.4,ax):0;
  const d=(e,a,b,c)=>{X[e][i*3]+=a;X[e][i*3+1]+=b;X[e][i*3+2]+=c;};
  d('sourire',s*.0042*coin,.006*coin+.0032*joue+.001*levreHaut,-.0022*coin+.0018*joue);
  d('peur',-s*.001*interne,(.0062+.0025*interne)*sourcil-.0056*machoire,.0006*sourcil);
  d('colere',-s*.0028*interne,-.0068*interne+.0012*sourcil*lisse(.02,.045,ax)-.0045*coin-.0012*levreHaut,.0012*interne);
  d('parole',0,-.0082*machoire+.001*levreHaut,-.0012*machoire);}
 out.setIndex(idx);out.morphAttributes.position=EXPR.map(e=>{const a=new T.BufferAttribute(X[e],3);a.name=e;return a;});out.morphTargetsRelative=true;return out;}
/* ---------- cheveux en mèches ---------- */
function meches(geo,info){const at=geo.attributes,P=at.position.array,N=at.normal.array,K=at.color.array,SI=at.skinIndex.array,SW=at.skinWeight.array,liste=info.poils;if(!liste||!liste.length)return null;
 const st=info.style,[hr,hc]=info.tete,r=alea(31+st),pris=new Map(),pos=[],nor=[],uv=[],col=[],si=[],sw=[],vent=[],I=[];
 const L=[.034,.075,.105,.036,.026,0,.068,.02][st]||.04,pas=st===7?.019:.0145,longue=st===1||st===2||st===6;let nb=0;
 /* ordre brassé : sinon le quota s'épuise sur le dessus du crâne avant d'arriver aux longueurs */
 const ordre=liste.slice();for(let i=ordre.length-1;i>0;i--){const j=r()*(i+1)|0,a=ordre[i];ordre[i]=ordre[j];ordre[j]=a;}
 for(const v of ordre){if(nb>=300)break;const x=P[v*3],y=P[v*3+1],z=P[v*3+2];
  const cx=Math.floor(x/pas),cy=Math.floor(y/pas),cz=Math.floor(z/pas);let libre=true;
  for(let a=-1;a<2&&libre;a++)for(let b=-1;b<2&&libre;b++)for(let c=-1;c<2&&libre;c++){const q=pris.get((cx+a)+','+(cy+b)+','+(cz+c));if(q&&Math.hypot(q[0]-x,q[1]-y,q[2]-z)<pas*.82)libre=false;}
  if(!libre)continue;
  let nx=N[v*3],ny=N[v*3+1],nz=N[v*3+2];
  /* seulement la face extérieure de la coiffure */
  if(nx*x+ny*(y-hc[1])+nz*(z-hc[2])<.0)continue;
  pris.set(cx+','+cy+','+cz,[x,y,z]);nb++;
  let dx,dy,dz;const devant=z>hc[2]+hr[2]*.45&&y>hc[1]+hr[1]*.2;
  if(st===0){dx=.25;dy=-.15;dz=-1;}else if(st===3){dx=-x;dy=hc[1]+.075-y;dz=hc[2]-hr[2]-z;}else if(st===4){dx=nx;dy=ny+.5;dz=nz;}else if(st===7){dx=r()-.5;dy=r()-.5;dz=r()-.5;}
  else if(devant){dx=x<.012?-1:1;dy=-.35;dz=-.55;}else if(ny>.75){dx=x*8;dy=-.4;dz=(z-hc[2])*6-.2;}else{dx=0;dy=-1;dz=0;}
  const pr=dx*nx+dy*ny+dz*nz;dx-=nx*pr;dy-=ny*pr;dz-=nz*pr;let l=Math.hypot(dx,dy,dz);if(l<.15){dx=0;dy=-1;dz=.2;l=1.02;}dx/=l;dy/=l;dz/=l;
  let tx=ny*dz-nz*dy,ty=nz*dx-nx*dz,tz=nx*dy-ny*dx;const lt=Math.hypot(tx,ty,tz)||1,larg=(st===7?.008:.0085)*(.8+r()*.5)/lt;tx*=larg;ty*=larg;tz*=larg;
  /* au-dessus des yeux, la mèche suit la rondeur du crâne au lieu de partir tout droit */
  const ov=(a,b,c)=>Math.hypot(a/hr[0],(b-hc[1])/hr[1],(c-hc[2])/hr[2]),e0=ov(x,y,z);
  const long=L*(.75+r()*.55),col4=(r()*4|0)*.25,teinte=.85+r()*.65*(r()<.25?1:.4),base=pos.length/3;
  for(let k=0;k<3;k++){const u=[-.22,.3,.82][k],lift=[.001,.0055+r()*.003,.0042][k]*(st===0||st===3?.6:1),chute=longue&&k===2?.008:0,j=(k===2?(r()-.5)*.008:0);
   let px=x+dx*long*u+tx*j*40,py=y+dy*long*u-chute,pz=z+dz*long*u;const e=k===2?.72:1;
   if(st!==4&&py>hc[1]){const q=e0/(ov(px,py,pz)||1);px*=q;py=hc[1]+(py-hc[1])*q;pz=hc[2]+(pz-hc[2])*q;}
   px+=nx*lift;py+=ny*lift;pz+=nz*lift;
   for(const s of[-1,1]){pos.push(px+tx*s*e,py+ty*s*e,pz+tz*s*e);nor.push(nx,ny,nz);uv.push(col4+(s<0?.004:.246),[1,.56,.03][k]);
    col.push(K[v*3]*teinte,K[v*3+1]*teinte,K[v*3+2]*teinte);for(let c=0;c<4;c++){si.push(SI[v*4+c]);sw.push(SW[v*4+c]);}vent.push([0,.3,1][k]*(longue?1:.18));}}
  for(let k=0;k<2;k++){const a=base+k*2;I.push(a,a+1,a+3,a,a+3,a+2);}}
 const out=new T.BufferGeometry(),set=(n,a,k,C)=>out.setAttribute(n,new T.BufferAttribute(new (C||Float32Array)(a),k));
 set('position',pos,3);set('normal',nor,3);set('uv',uv,2);set('color',col,3);set('skinIndex',si,4,Uint16Array);set('skinWeight',sw,4);set('vent',vent,1);out.setIndex(I);return out;}
/* ---------- expression voulue d'après ce que fait le personnage ---------- */
const PEUR=new Set(['hitHead','hitSide','hitBody','zap','fall']),RAGE=new Set(['jab','cross','hook','kick','swing','shoot','boom','taunt','fist']),JOIE=new Set(['victory','wavehi']);
function vouloir(ch,t){const a=ch.act&&ch.act.name,e=ch.etat,f=ch.force&&t<ch.force.fin?ch.force.nom:'';
 const peur=f==='peur'||(!f&&(PEUR.has(a)||ch.flashT>0||e==='panic'||e==='cower'||e==='handsup')),colere=f==='colere'||(!f&&!peur&&(RAGE.has(a)||ch.guard>0||e==='aim')),
  joie=f==='sourire'||(!f&&!peur&&!colere&&(JOIE.has(a)||e==='cheer'||e==='dance'||e==='wave')),parle=f==='parole'||e==='talk'||e==='sittalk'||e==='call';
 if(ch.prochain===undefined)ch.prochain=t+1+Math.random()*3;if(t>ch.prochain+.16)ch.prochain=t+2+Math.random()*3.5;
 const cligne=f==='clignement'||a==='fall'?1:t>ch.prochain?1:0;
 return[joie?1:0,peur?1:0,colere?1:0,cligne,parle&&!peur?Math.min(1,Math.abs(Math.sin(t*9.5)*.75+Math.sin(t*3.7)*.35)):0];}
/* ---------- niveaux de détail ---------- */
const PRES=new Set();
function habiller(ch,skin,moyen,info){const bas=G.save.quality==='low',loin=bas?10:20,pres=bas?4.5:7,MAX=bas?1:3;
 let fin=null,cheveux=null,geoFin=null,geoM=null,lo=null,vu=0;
 skin.material=materiau('moyen');skin.userData.peau=1;
 const creer=()=>{const sub=subdiviser(moyen);geoM=meches(moyen,info);geoFin=visage(sub,info);if(geoFin!==sub)sub.dispose();
  fin=new T.SkinnedMesh(geoFin,materiau('fin'));fin.userData.peau=1;fin.bind(skin.skeleton,skin.bindMatrix);fin.boundingSphere=skin.boundingSphere;fin.visible=false;fin.onBeforeRender=suivi;ch.group.add(fin);
  if(geoM){cheveux=new T.SkinnedMesh(geoM,matMeches());cheveux.userData.ombre=false;cheveux.receiveShadow=true;cheveux.bind(skin.skeleton,skin.bindMatrix);cheveux.boundingSphere=skin.boundingSphere;cheveux.visible=false;ch.group.add(cheveux);}
  if(ch.flashT>0){fin.userData.mat=fin.material;fin.material=skin.material;}};
 const liberer=()=>{if(!fin)return;ch.group.remove(fin);geoFin.dispose();if(cheveux){ch.group.remove(cheveux);geoM.dispose();}fin=cheveux=geoFin=geoM=null;};
 const montrer=v=>{fin.visible=v;skin.visible=!v;if(cheveux)cheveux.visible=v;if(v)PRES.add(ch);else PRES.delete(ch);};
 function suivi(r,s,cam){const t=performance.now()/1000;VENT.value=t;
  /* positions affichées des deux côtés : le relief soulève les personnages comme la caméra ; le reflet du sol ne compte pas */
  LODV.setFromMatrixPosition(skin.matrixWorld);OEIL.setFromMatrixPosition(cam.matrixWorld);if(OEIL.y<LODV.y-.6)return;
  const d=LODV.distanceTo(OEIL),moi=G.game&&G.game.me===ch,seuil=moi?(bas?10:13):pres;/* le héros, vu d'environ 9 m, reste détaillé */
  if(fin&&fin.visible){if(d>seuil+1.2){montrer(false);return;}
   const v=vouloir(ch,t),I=fin.morphTargetInfluences,dt=Math.min(.1,t-vu);vu=t;for(let i=0;i<v.length;i++)I[i]+=(v[i]-I[i])*Math.min(1,dt*(i===3?40:i===4?22:9));return;}
  if(d<seuil){if(!moi&&PRES.size>=MAX){for(const c of PRES)if(!c.group.parent||!c.group.visible)PRES.delete(c);if(PRES.size>=MAX)return;}if(!fin)creer();montrer(true);vu=t;return;}
  if(d>25)liberer();
  const far=d>(lo&&skin.geometry===lo?loin-1.5:loin);
  if(far){if(!lo)lo=info.alleger(moyen,.036);skin.geometry=lo;}else skin.geometry=moyen;}
 skin.onBeforeRender=suivi;
 /* l'état de la posture en cours, noté sans toucher à l'animation */
 const anim=ch.anim;ch.anim=(dt,state,speed)=>{ch.etat=state;return anim(dt,state,speed);};
 /* expression imposée : sourire, peur, colere, clignement, parole, neutre */
 ch.express=(nom,sec,net)=>{ch.force={nom,fin:performance.now()/1000+(sec||2)};if(net){if(!fin)creer();montrer(true);fin.morphTargetInfluences.fill(0);const i=EXPR.indexOf(nom);if(i>=0)fin.morphTargetInfluences[i]=1;vu=performance.now()/1000;}};
 const dispose=ch.dispose;ch.dispose=()=>{PRES.delete(ch);if(geoFin)geoFin.dispose();if(geoM)geoM.dispose();if(lo)lo.dispose();if(fin)ch.group.remove(fin);if(cheveux)ch.group.remove(cheveux);dispose();};}
G.peau={habiller,materiau,subdiviser};
})();

/* La fontaine des Éléphants à sa vraie taille (~18,7 m) : modèle de tools/fontaine.py (assets/fontaine.bin),
   eau du bassin, jets des trompes et collisions. */
'use strict';
/* hauteur du sol sous un décor : à rebrancher sur le relief (G.CARTE.alt) quand il existe */
G.solY=G.solY||((x,z)=>G.CARTE&&G.CARTE.alt?G.CARTE.alt(x,z):0);
G.fontaine=(()=>{
const T=THREE,parts={};
const lin=new Float32Array(256).map((_,i)=>Math.pow(i/255,2.2));
/* rugosité, métal : pierre, fonte, ivoire, dorure, drap de bronze, bronze */
const MAT=[[.82,0],[.42,.45],[.32,0],[.28,.85],[.5,.55],[.4,.6]];
function lire(buf){const n=new DataView(buf).getUint32(0,true),tete=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n)));let o=4+n;
 for(const p of tete.parts){const v=p.nv,pos=new Int16Array(buf.slice(o,o+=v*6)),nm=new Int8Array(buf.slice(o,o+=v*4)),c=new Uint8Array(buf,o,v*3);o+=v*3;if((o-4-n)&1)o++;const idx=new Uint16Array(buf.slice(o,o+=p.ni*2));
  parts[p.nom]={v,pos,nm,c,idx};}}
/* le socle une fois, l'éléphant quatre fois, le tout en un seul maillage */
function geometrie(){const poses=[['socle',null]];for(let k=0;k<4;k++)poses.push(['elephant',new T.Matrix4().makeRotationY(k*Math.PI/2).multiply(new T.Matrix4().makeTranslation(0,1.72,1.55))]);
 let nv=0,ni=0;for(const[n]of poses){nv+=parts[n].v;ni+=parts[n].idx.length;}
 const P=new Float32Array(nv*3),N=new Float32Array(nv*3),C=new Float32Array(nv*3),R=new Float32Array(nv*2),I=new Uint32Array(ni),a=new T.Vector3(),b=new T.Vector3();let v0=0,i0=0;
 for(const[nom,m]of poses){const s=parts[nom];for(let i=0;i<s.v;i++){a.fromArray(s.pos,i*3).multiplyScalar(.001);b.set(s.nm[i*4],s.nm[i*4+1],s.nm[i*4+2]).normalize();if(m){a.applyMatrix4(m);b.transformDirection(m);}
    const k=(v0+i)*3;a.toArray(P,k);b.toArray(N,k);C[k]=lin[s.c[i*3]];C[k+1]=lin[s.c[i*3+1]];C[k+2]=lin[s.c[i*3+2]];const mat=MAT[s.nm[i*4+3]];R[(v0+i)*2]=mat[0];R[(v0+i)*2+1]=mat[1];}
  for(let i=0;i<s.idx.length;i++)I[i0+i]=v0+s.idx[i];v0+=s.v;i0+=s.idx.length;}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('color',new T.BufferAttribute(C,3));g.setAttribute('aMat',new T.BufferAttribute(R,2));g.setIndex(new T.BufferAttribute(I,1));return g;}
/* grain de la pierre et de la fonte */
function matiere(){const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0});
 m.onBeforeCompile=sh=>{sh.vertexShader='attribute vec2 aMat;varying vec2 vMat;varying vec3 vP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMat=aMat;vP=position;');
  sh.fragmentShader=`varying vec2 vMat;varying vec3 vP;
  float fh(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}
  float fn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1)),f.x),f.y),f.z);}
  `+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat grain=fn(vP*9.)*.6+fn(vP*27.)*.4,tache=fn(vP*1.3);diffuseColor.rgb*=(.86+.22*grain)*(.9+.2*tache);')
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vMat.x+(grain-.5)*.18,.05,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=vMat.y;');};
 m.customProgramCacheKey=()=>'fontaine';return G.render.suivre(m,1.1);}
/* eau du bassin : rides en cercles autour des quatre jets */
function eau(){const m=new T.MeshStandardMaterial({color:'#2f8f9a',roughness:.18,metalness:.15,transparent:true,opacity:.86});
 m.onBeforeCompile=sh=>{sh.uniforms.uTime=G.render.U.uTime;sh.vertexShader='varying vec2 vE;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvE=position.xz;');
  sh.fragmentShader='uniform float uTime;varying vec2 vE;\n'+sh.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
  {vec2 g=vec2(0.);for(int i=0;i<4;i++){float a=float(i)*1.5708;vec2 d=vE-vec2(sin(a),cos(a))*6.4;float l=max(length(d),.05);g+=d/l*cos(l*9.-uTime*7.)*.16*exp(-l*.55);}
   g+=vec2(sin(vE.x*3.1+uTime*1.7)+sin(vE.y*4.3-uTime*1.3),cos(vE.y*2.7+uTime*1.9)+sin((vE.x+vE.y)*3.7+uTime))*.035;
   normal=normalize((viewMatrix*vec4(normalize(vec3(-g.x,1.,-g.y)),0.)).xyz);}`);};
 m.customProgramCacheKey=()=>'eauFontaine';return G.render.suivre(m,.9);}
/* l'eau qui sort des trompes : quatre arcs dans un seul maillage */
function jets(){const p=[],u=[],idx=[],N=18,S=6;
 for(let k=0;k<4;k++){const a=k*Math.PI/2,s=Math.sin(a),c=Math.cos(a),base=p.length/3;
  for(let j=0;j<=N;j++){const t=j/N,r=4.72+1.7*t,y=2.6+.9*t-2.66*t*t,e=.045+.09*t;for(let i=0;i<S;i++){const b=i/S*6.2832,rr=r+Math.sin(b)*e*.4,l=Math.cos(b)*e;p.push(s*rr+c*l,y+Math.sin(b)*e,c*rr-s*l);u.push(t,i/S);}}
  for(let j=0;j<N;j++)for(let i=0;i<S;i++){const x=base+j*S+i,y=base+j*S+(i+1)%S;idx.push(x,y,x+S,y,y+S,x+S);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(idx);
 return new T.Mesh(g,new T.ShaderMaterial({uniforms:{uTime:G.render.U.uTime,uNight:G.render.U.uNight},transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float uTime,uNight;varying vec2 v;void main(){float s=.5+.5*sin(v.x*46.-uTime*16.+sin(v.y*12.57)*2.);gl_FragColor=vec4(vec3(.72,.86,.95)*(1.-.6*uNight),(.38+.4*s)*(1.-v.x*.35));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));}
function build(K,x,z){if(!parts.socle)return false;const y=G.solY(x,z),g=new T.Group();g.position.set(x,y,z);g.name='fontaine';
 g.add(new T.Mesh(geometrie(),matiere()));
 const o=new T.Mesh(new T.RingGeometry(3.3,7.9,64,1),eau());o.geometry.rotateX(-Math.PI/2);o.geometry.translate(0,.84,0);o.userData.ombre=false;o.receiveShadow=true;g.add(o,jets());K.scene.add(g);
 const rond=(r,n)=>[[...Array(n)].flatMap((_,i)=>{const a=i/n*6.2832;return[x+Math.cos(a)*r,z+Math.sin(a)*r];})];
 K.addPoly(rond(9.15,24),1.08,'fontaine').sol=y;K.addPoly(rond(4.9,8),18,'monument').sol=y;return true;}
return{lire,build};
})();

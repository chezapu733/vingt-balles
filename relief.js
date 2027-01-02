/* Relief du paysage : bosses jouables (collines boisées, plage), collines et rochers au loin,
   arbres des versants, touffes d'herbe autour du joueur, translucidité des feuillages.
   Les routes, les lieux et les collisions ne changent pas : le relief jouable reste sous 45 cm
   et s'annule autour des chaussées. */
G.relief=(()=>{
const T=THREE;
/* ---------- bruit ---------- */
const h2=(x,y)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967295;};
const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);const a=h2(i,j),b=h2(i+1,j),c=h2(i,j+1),d=h2(i+1,j+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;};
const lisse=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const crete=(x,y)=>{let s=0,a=.55,p=1;for(let i=0;i<4;i++){const r=1-Math.abs(vn(x,y)*2-1);s+=r*r*a*p;p=clamp(r*1.6,0,1);x=x*2.07+11.3;y=y*2.07+5.7;a*=.5;}return s;};

/* ---------- relief jouable ---------- */
/* chaussées, estrade et clairière : aucune bosse */
const PLATS=[[652,130,668,300],[250,122,668,138],[242,130,258,300],[644,94,676,122]];
let lieux=[];
const distRect=(x,z,r)=>Math.hypot(Math.max(r[0]-x,0,x-r[2]),Math.max(r[1]-z,0,z-r[3]));
function libre(x,z){let d;
 if(z<288&&x>6&&x<1590)d=Math.min(288-z,x-6,1590-x,z-1);
 else if(z>1331&&z<1457&&x>6&&x<1476)d=Math.min(z-1331,1457-z,x-6,1476-x);
 else return 0;
 for(const r of PLATS)if(d>0)d=Math.min(d,distRect(x,z,r));
 for(const l of lieux)if(d>0)d=Math.min(d,Math.hypot(x-l.x,z-l.z)-8);
 return d;}
/* Chambéry : le centre est presque plat, le sol jouable reste à zéro ; les montagnes sont en toile de fond (ville.js) */
function H(){return 0;}

/* ---------- ce qui bouge : posé sur le terrain à l'affichage, sans toucher aux coordonnées du jeu ---------- */
/* o est un objet placé dans la ville avec une hauteur comptée depuis le sol ; « incline » : il prend la pente (véhicules) */
const HAUT=new T.Vector3(0,1,0),Q=new T.Quaternion(),NQ=new T.Vector3(),R1=new T.Matrix4(),R2=new T.Matrix4();
function suivre(o,incline){o.userData.suit=1;o.updateMatrixWorld=function(force){let a=this.parent,ville=false;for(;a;a=a.parent){if(a.userData.suit)return T.Object3D.prototype.updateMatrixWorld.call(this,force);if(a.userData.ville)ville=true;}
  if(!ville)return T.Object3D.prototype.updateMatrixWorld.call(this,force);
  if(this.matrixAutoUpdate)this.updateMatrix();const m=this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix),e=m.elements,x=e[12],z=e[14];
  if(incline){const n=G.carte.normale(x,z);Q.setFromUnitVectors(HAUT,NQ.set(n[0],n[1],n[2]));const y=e[13];m.premultiply(R1.makeTranslation(-x,-y,-z)).premultiply(R2.makeRotationFromQuaternion(Q)).premultiply(R1.makeTranslation(x,y,z));}
  m.elements[13]+=G.carte.alt(x,z);this.matrixWorldNeedsUpdate=false;for(const c of this.children)c.updateMatrixWorld(true);};return o;}
/* altitude du sol lue par les matières (les effets qui dépendent de la hauteur au-dessus du trottoir) */
let texSol=null;
function texAlt(){if(texSol)return texSol;/* au pas de 2,5 m, pour que les murs de la butte du château restent nets */
 const N=641,alt=G.carte.alt,d=new Uint16Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++)d[j*N+i]=T.DataUtils.toHalfFloat(alt(i*2.5,j*2.5));
 texSol=new T.DataTexture(d,N,N,T.RedFormat,T.HalfFloatType);texSol.magFilter=texSol.minFilter=T.LinearFilter;texSol.needsUpdate=true;return texSol;}

/* ---------- matières : brume des lointains et translucidité ---------- */
const BRUME={uBrumeC:{value:new T.Color('#a9bfd6')},uBrumeK:{value:.0016}};
const VERT_MONDE='varying vec3 vMonde;\n';
const MONDE=`#include <begin_vertex>
 {vec4 wp=vec4(transformed,1.);
 #ifdef USE_INSTANCING
  wp=instanceMatrix*wp;
 #endif
 vMonde=(modelMatrix*wp).xyz;}`;
const HAZE=`#include <opaque_fragment>
 {float d=length(vMonde-cameraPosition);gl_FragColor.rgb=mix(gl_FragColor.rgb,uBrumeC,clamp(1.-exp(-max(0.,d-70.)*uBrumeK),0.,.93));}`;
/* le soleil traverse les feuilles et l'herbe vues à contre-jour */
const TRANS=`#include <emissivemap_fragment>
 {vec3 V=normalize(vMonde-cameraPosition);float dos=pow(max(dot(V,uSunD),0.),3.)*(1.-uNight);
 totalEmissiveRadiance+=diffuseColor.rgb*uSunC*(vec3(1.25,1.2,.45)*dos*.6+.035*(1.-uNight));}`;
function habiller(mat,o){const U=G.render.U;mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uSunD:U.uSunD,uSunC:U.uSunC,uNight:U.uNight,uTime:U.uTime},BRUME,o.uniforms||{});
  sh.vertexShader=VERT_MONDE+(o.vs||'')+sh.vertexShader.replace('#include <begin_vertex>',(o.vent||'#include <begin_vertex>')+MONDE.replace('#include <begin_vertex>',''));
  let f=sh.fragmentShader;if(o.trans)f=f.replace('#include <emissivemap_fragment>',TRANS);if(o.haze)f=f.replace('#include <opaque_fragment>',HAZE);
  if(o.recto)f=f.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);nonPerturbedNormal=normal;');
  for(const[a,b]of o.f||[])f=f.replace('#include <'+a+'>',b);
  sh.fragmentShader=VERT_MONDE+'uniform vec3 uSunD,uSunC,uBrumeC;uniform float uNight,uBrumeK;\n'+(o.fs||'')+f;};
 mat.customProgramCacheKey=()=>o.cle;return mat;}
/* feuillages de la ville (world.js) : même normale des deux côtés et lumière qui traverse */
function feuillage(mat,cle){const loin=cle==='loin';return habiller(mat,{cle:'feuille'+cle,trans:true,recto:true,uniforms:{uVent:G.render.U.uVent},vs:'uniform float uTime,uVent;\n',
 /* géométries en coordonnées du monde : la houle suit la position, les petites feuilles frémissent en plus */
 vent:`#include <begin_vertex>
  {float w=uTime*1.6+position.x*.23+position.z*.17,a=uVent*${loin?'uv.y*uv.y*.16':'.055'};transformed.x+=(sin(w)+.4*sin(w*2.7+position.y))*a;transformed.z+=sin(w*.8+1.7)*a*.7;
   ${loin?'':'transformed.y+=sin(uTime*6.+position.x*5.1+position.y*4.3+position.z*3.7)*.018*uVent;'}}`});}

/* ---------- collines lointaines ---------- */
function L(x,z){const dn=-z,dw=-x-90,e=Math.max(dn,dw);if(e<=0)return x<0&&z>0?-4:0;
 let h=lisse(0,70,e)*(5+16*vn(x/55,z/55))+lisse(50,430,e)*(30+135*crete(x/340+4,z/340))+(crete(x/48,z/48+9)-.45)*13*lisse(8,110,e);
 if(z>1250)h*=1-lisse(1250,1500,z)*.75;return Math.max(-4,h);}
function grille(xs,zs){const p=[],n=[],idx=[],nx=xs.length;
 for(const z of zs)for(const x of xs){const h=L(x,z);p.push(x,h-.05,z);const e=4,gx=(L(x+e,z)-L(x-e,z))/(2*e),gz=(L(x,z+e)-L(x,z-e))/(2*e),l=Math.hypot(gx,1,gz);n.push(-gx/l,1/l,-gz/l);}
 for(let j=0;j+1<zs.length;j++)for(let i=0;i+1<nx;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;idx.push(a,c,b,b,c,d);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(idx);g.computeBoundingSphere();return g;}
const suite=(a,b,pas)=>{const o=[];for(let v=a;v<b;v+=pas)o.push(v);o.push(b);return o;};
/* photo -> texture répétée (repli uni si le fichier manque) */
function photo(nom,repli,srgb){const im=G.assets.img(nom);let src=im;if(!src){src=document.createElement('canvas');src.width=src.height=4;const g=src.getContext('2d');g.fillStyle=repli;g.fillRect(0,0,4,4);}
 const t=new T.Texture(src);if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.needsUpdate=true;return t;}
function matTerrain(roche){const m=new T.MeshStandardMaterial({roughness:.93,metalness:0,fog:false});
 return habiller(m,{cle:'colline'+roche,haze:true,uniforms:{tC:{value:photo('colline','#66704a',true)},tR:{value:photo('roche','#77706a',true)},tN:{value:photo('roche_nor','#8080ff')}},
  vs:'varying vec3 vNw;\n',vent:`#include <begin_vertex>
   {vec3 nn=normal;
   #ifdef USE_INSTANCING
    nn=mat3(instanceMatrix)*nn;
   #endif
   vNw=normalize(mat3(modelMatrix)*nn);}`,
  fs:'uniform sampler2D tC,tR,tN;varying vec3 vNw;\n',
  f:[['color_fragment',`
   vec3 nw=normalize(vNw),w3=pow(abs(nw),vec3(4.));w3/=w3.x+w3.y+w3.z;vec3 q=vMonde/15.;
   vec3 roc=texture2D(tR,q.zy).rgb*w3.x+texture2D(tR,q.xz).rgb*w3.y+texture2D(tR,q.xy).rgb*w3.z;
   float gros=texture2D(tR,vMonde.xz/173.).g*2.2;
   vec3 herbe=texture2D(tC,vMonde.xz/13.).rgb*vec3(.5,.95,.42)*(.55+.9*texture2D(tC,vMonde.zx/97.).g*1.6);
   float pente=${roche?'1.':'clamp(smoothstep(.9,.66,nw.y)+smoothstep(75.,150.,vMonde.y+gros*30.)*.8,0.,1.)'};
   diffuseColor.rgb=mix(herbe,roc*(.65+.55*gros),pente);
   float neige=${roche?'0.':'smoothstep(132.,170.,vMonde.y+gros*34.)*.7*smoothstep(.45,.75,nw.y)'};
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.85,.9),neige);`],
  ['normal_fragment_maps',`{vec2 nm=texture2D(tN,vMonde.xz/15.).rg*2.-1.,nm2=texture2D(tN,vec2(vMonde.x+vMonde.z,vMonde.y)/11.).rg*2.-1.;
   vec3 wn=normalize(normalize(vNw)+vec3(nm.x+nm2.x*.6,nm2.y*.5,-nm.y)*pente*(1.-neige*.8));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`]]});}
function rocher(detail,graine){const g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.55+vn(x*1.7+graine,y*1.7+z*.9)*.65+vn(z*4+graine,x*4-y*2)*.22;p.setXYZ(i,x*k*1.15,y*k*.8,z*k);}
 g.computeVertexNormals();return g;}
function poser(mesh,i,x,y,z,sx,sy,sz,ry){const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),ry),new T.Vector3(sx,sy,sz));mesh.setMatrixAt(i,m);}
function lointain(scene){const niv=G.qualite.niveau,fin=niv==='high',R=rng(515),groupe=[];
 const mt=matTerrain(false);G.render.suivre(mt,.7);
 const Z=[-760,-650,-560,-480,-410,-350,-300,-256,-218,-184,-154,-128,-106,-87,-70,-55,-42,-31,-21,-13,-6,0];
 for(const g of[grille(suite(-760,2260,fin?13:24),Z),grille([-700,-590,-490,-400,-330,-272,-228,-194,-167,-145,-127,-112,-100,-90],suite(0,1520,fin?16:30)),grille([-90,-60,-30,-6,6],suite(0,1462,60))]){
  const m=new T.Mesh(g,mt);m.userData.ombre=false;m.matrixAutoUpdate=false;scene.add(m);groupe.push(m);}
 /* rochers : au pied des collines et aux deux bouts de la plage */
 const mr=matTerrain(true);G.render.suivre(mr,.8);
 for(let v=0;v<3;v++){const spots=[];
  for(let k=0;k<(fin?60:28);k++){const x=-60+R()*1720,z=-3-Math.pow(R(),2)*70,s=.8+Math.pow(R(),3)*4.2;spots.push([x,L(x,z)+s*.15,z,s]);}
  for(let k=0;k<(fin?16:8);k++){const est=k%2,x=est?1400+R()*75:8+R()*240,z=1466+R()*14,s=.6+R()*1.7;spots.push([x,-1.25+R()*.3,z,s]);}
  const im=new T.InstancedMesh(rocher(fin?2:1,v*7.3),mr,spots.length);spots.forEach((s,i)=>poser(im,i,s[0],s[1],s[2],s[3],s[3],s[3],R()*6.3));
  im.userData.ombre=false;im.castShadow=fin;im.receiveShadow=true;im.computeBoundingSphere();scene.add(im);}
 /* forêt des versants : deux photos d'arbre croisées */
 const g=new T.BufferGeometry(),p=[],n=[],u=[],idx=[];for(let k=0;k<2;k++){const dx=k?0:.5,dz=k?.5:0,o=p.length/3;
  for(const[a,b]of[[0,0],[1,0],[1,1],[0,1]]){const e=a*2-1;p.push(dx*e,b,dz*e);n.push(k?e*.4:0,.9,k?0:e*.4);u.push(a,b);}idx.push(o,o+1,o+2,o,o+2,o+3);}
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(idx);
 const ma=habiller(new T.MeshStandardMaterial({map:photo('arbre','#35502c',true),alphaTest:.4,side:T.DoubleSide,roughness:1,fog:false}),{cle:'versant',haze:true,trans:true,recto:true});G.render.suivre(ma,.6);
 const N=niv==='high'?2600:niv==='mid'?1100:600,im=new T.InstancedMesh(g,ma,N),c=new T.Color();let i=0;
 for(let k=0;k<N*5&&i<N;k++){const ouest=R()<.22,x=ouest?-92-Math.pow(R(),1.6)*260:-120+R()*1850,z=ouest?R()*1400:-4-Math.pow(R(),1.5)*240,h=L(x,z);
  if(h>95||vn(x/70,z/70)<.42||Math.abs(L(x+3,z)-h)>3.2||Math.abs(L(x,z+3)-h)>3.2)continue;const s=6+R()*6;
  poser(im,i,x,h-.6,z,s*.78,s,s*.78,R()*6.3);c.setRGB(.55+R()*.35,.66+R()*.3,.5+R()*.25);im.setColorAt(i,c);i++;}
 im.count=i;im.userData.ombre=false;im.computeBoundingSphere();scene.add(im);}

/* ---------- touffes d'herbe autour du joueur ---------- */
let herbe=null,cx=1e9,cz=1e9,pres=null,carres=[],interdits=[],rayon=0;
const PAS=.78;
function touffe(){const R=rng(31),p=[],n=[],c=[],bas=new T.Color('#3d4a1c'),haut=new T.Color('#b9b864');
 for(let k=0;k<7;k++){const a=R()*6.283,r=R()*.22,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.16+R()*.22,w=.018+R()*.016,pa=R()*6.283,pl=.04+R()*.13,ox=Math.cos(pa+1.57)*w,oz=Math.sin(pa+1.57)*w;
  p.push(x-ox,0,z-oz,x+ox,0,z+oz,x+Math.cos(pa)*pl,h,z+Math.sin(pa)*pl);
  for(const t of[bas,bas,haut])c.push(t.r,t.g,t.b);for(let i=0;i<3;i++)n.push(Math.cos(pa)*.3,.95,Math.sin(pa)*.3);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g;}
function herbes(scene,rects,proches,non){interdits=non||[];carres=rects;pres=proches;const N=G.qualite.profil.herbe;cx=1e9;
 if(herbe){scene.remove(herbe);herbe.dispose();herbe=null;}
 if(!N)return;
 const m=habiller(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.9}),{cle:'herbe',trans:true,recto:true,
  vent:`#include <begin_vertex>
   {vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.);float v=sin(uTime*1.7+ip.x*.35+ip.z*.22)*.6+sin(uTime*3.9+ip.x*1.1-ip.z*.8)*.25;transformed.x+=v*transformed.y*.22;transformed.z+=v*transformed.y*.12;}`,
  vs:'uniform float uTime;\n'});
 G.render.suivre(m,.7);herbe=new T.InstancedMesh(touffe(),m,N);herbe.userData.ombre=false;herbe.receiveShadow=true;herbe.frustumCulled=false;herbe.count=0;rayon=Math.sqrt(N/Math.PI)*PAS*1.3;scene.add(herbe);G.render.sansReflet.push(herbe);}
function herbeIci(x,z){const C=G.carte;return C.sol(x,z)===C.SOL.herbe&&C.sol(x+.6,z+.6)===C.SOL.herbe&&C.sol(x-.6,z-.6)===C.SOL.herbe?.05:-1;}
function update(px,pz){const c=BRUME.uBrumeC.value;if(!herbe||Math.hypot(px-cx,pz-cz)<2.5)return;cx=px;cz=pz;
 const n=Math.ceil(rayon/PAS),i0=Math.round(px/PAS),j0=Math.round(pz/PAS),N=herbe.instanceMatrix.count,m=new T.Matrix4(),q=new T.Quaternion(),Y=new T.Vector3(0,1,0),po=new T.Vector3(),sc=new T.Vector3(),col=new T.Color();let k=0;
 for(let j=j0-n;j<=j0+n&&k<N;j++)for(let i=i0-n;i<=i0+n&&k<N;i++){const x=(i+h2(i,j)-.5)*PAS,z=(j+h2(j+91,i)-.5)*PAS,d=Math.hypot(x-px,z-pz);if(d>rayon)continue;
  const y=herbeIci(x,z);if(y<0)continue;
  let pris=false;for(const b of pres(x,z,.3))if(x>b.x0-.2&&x<b.x1+.2&&z>b.z0-.2&&z<b.z1+.2&&b.h>.3&&(!b.p||G.world.dedans(b,x,z,.2))){pris=true;break;}if(pris)continue;
  const a=h2(i+7,j+3),s=(.7+a*.75)*(1-lisse(rayon*.7,rayon,d))*(vn(x/4.3,z/4.3)*1.1+.4);
  m.compose(po.set(x,y-.02+G.carte.alt(x,z),z),q.setFromAxisAngle(Y,a*6.283),sc.set(s,s,s));herbe.setMatrixAt(k,m);
  const t=vn(x/11,z/11);col.setRGB(.8+t*.5,.9+t*.2,.8+a*.3);herbe.setColorAt(k,col);k++;}
 herbe.count=k;herbe.instanceMatrix.needsUpdate=true;if(herbe.instanceColor)herbe.instanceColor.needsUpdate=true;}
/* couleur et densité de la brume des lointains, d'après celle de la scène */
function brume(fog){BRUME.uBrumeC.value.copy(fog.color);BRUME.uBrumeK.value=.85/fog.far;}
return{H,suivre,texAlt,init:l=>{lieux=l;},lointain,herbes,update,brume,feuillage,refaire:()=>{cx=1e9;},L};})();

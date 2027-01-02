/* La ville : collisions, briques de maillage, matériaux, ciel et météo. Le plan (Chambéry) est dans carte.js,
   son habillage dans ville.js et monuments.js. Unités = mètres. x vers l'est, z vers le sud. */
'use strict';
G.world=(()=>{
const T=THREE,SIZE=1600,HALF=3.5,SIDE=2.6,CA=G.carte;
/* eau : sous les ponts, on est à pied sec (isWater) ; les bateaux, eux, passent dessous (eauBateau) */
const isWater=(x,z)=>CA.sol(x,z)===CA.SOL.eau;
const riviere=new Uint8Array(SIZE*SIZE);for(const r of CA.C.riviere)CA.remplir(r.map(CA.metres),1,riviere,SIZE,1);
const eauBateau=(x,z)=>x>=0&&z>=0&&x<SIZE&&z<SIZE&&riviere[(z|0)*SIZE+(x|0)]===1;
const district=CA.district,DNAME=CA.DNAME;

/* ---------- collisions : volumes alignés (x0…z1) ou polygones (p : contours, trous compris) ---------- */
const boxes=[],CELL=40,grid=new Map(),ladders=[];
function ranger(b){boxes.push(b);for(let i=Math.floor(b.x0/CELL);i<=Math.floor(b.x1/CELL);i++)for(let j=Math.floor(b.z0/CELL);j<=Math.floor(b.z1/CELL);j++){const k=i*1000+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b);}return b;}
function addBox(x0,z0,x1,z1,h,tag){return ranger({x0,z0,x1,z1,h,tag});}
function addPoly(p,h,tag){let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(const r of p)for(let i=0;i<r.length;i+=2){x0=Math.min(x0,r[i]);x1=Math.max(x1,r[i]);z0=Math.min(z0,r[i+1]);z1=Math.max(z1,r[i+1]);}return ranger({x0,z0,x1,z1,h,tag,p});}
/* le point (x,z) est-il dans l'emprise du volume, à la marge m près ? */
function dedans(b,x,z,m){m=m||0;if(!(x>b.x0-m&&x<b.x1+m&&z>b.z0-m&&z<b.z1+m))return false;return!b.p||CA.dansPoly(b.p,x,z)||(m>0&&CA.bord(b.p,x,z).d<m);}
/* Hauteurs vues du sol au point (x,z), comme le y du joueur. Un volume posé sur le terrain (sans « sol ») le suit ;
   un bâtiment a un plancher à altitude fixe (sol). « y0 » : dessous d'un volume en surplomb (étages sur arcades). */
const alt=(x,z)=>CA.alt?CA.alt(x,z):0;
const haut=(b,x,z)=>b.sol===undefined?b.h:b.sol+b.h-alt(x,z);
const bas=(b,x,z)=>b.y0===undefined?-1e9:b.sol===undefined?b.y0:b.sol+b.y0-alt(x,z);
/* le volume gêne-t-il un corps dont les pieds sont à y ? */
/* un muret (mouvement.js) arrête même s'il est bas : il faut sauter */
const bloque=(b,x,z,y)=>haut(b,x,z)>y+(b.tag==='muret'?.12:.55)&&(b.y0===undefined||bas(b,x,z)<y+1.7);

function near(x,z,r){const out=new Set();for(let i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++)for(let j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++){const l=grid.get(i*1000+j);if(l)for(const b of l)out.add(b);}return out;}
/* hauteur du sol sous un point, pour un corps dont les pieds sont à y */
function ground(x,z,y,r){let h=G.relief.H(x,z);const m=r||.25;for(const b of near(x,z,2)){const t=haut(b,x,z);if(t<=y+(b.tag==='muret'?.1:.55)&&t>h&&dedans(b,x,z,m))h=t;}return h;}
/* aucun mur à moins de m mètres (m = 0 : le point n'est dans aucun volume) */
function libre(x,z,m,y){m=m||0;y=y||0;for(const b of near(x,z,m+.1)){if(x<=b.x0-m||x>=b.x1+m||z<=b.z0-m||z>=b.z1+m||!bloque(b,x,z,y))continue;
  if(b.p){if(CA.dansPoly(b.p,x,z)||m>0&&CA.bord(b.p,x,z).d<m)return false;}
  else{const dx=Math.max(b.x0-x,0,x-b.x1),dz=Math.max(b.z0-z,0,z-b.z1);if(dx*dx+dz*dz<m*m||!dx&&!dz)return false;}}return true;}
/* une passe : repousse un cercle hors des volumes qui le gênent ; renvoie le dernier touché */
function repousser(o,r,y){let hit=null;for(const b of near(o.x,o.z,r+1)){if(!bloque(b,o.x,o.z,y))continue;
  if(b.p){if(o.x<=b.x0-r||o.x>=b.x1+r||o.z<=b.z0-r||o.z>=b.z1+r)continue;const q=CA.bord(b.p,o.x,o.z),in_=CA.dansPoly(b.p,o.x,o.z);if(!in_&&q.d>=r-1e-6)continue;
   const d=q.d||1e-4,s=in_?-1:1;o.x=q.x+(o.x-q.x)/d*r*s;o.z=q.z+(o.z-q.z)/d*r*s;hit=b;continue;}
  const qx=clamp(o.x,b.x0,b.x1),qz=clamp(o.z,b.z0,b.z1);let dx=o.x-qx,dz=o.z-qz,d=Math.hypot(dx,dz);
  if(d>=r-1e-6)continue;if(d<1e-4){const l=o.x-b.x0,rr=b.x1-o.x,t=o.z-b.z0,u=b.z1-o.z,m=Math.min(l,rr,t,u);if(m===l)o.x=b.x0-r;else if(m===rr)o.x=b.x1+r;else if(m===t)o.z=b.z0-r;else o.z=b.z1+r;}
  else{o.x=qx+dx/d*r;o.z=qz+dz/d*r;}hit=b;}return hit;}
/* Repousse un cercle hors des volumes ; renvoie le volume touché. Avec « de » (la position de départ), le trajet est
   parcouru par petits pas et le centre ne peut jamais franchir un mur : ni coin entre deux maisons, ni fente. */
function collide(o,r,y,de){y=y||0;let hit=null;
 const passes=q=>{for(let i=0;i<3;i++){const h=repousser(q,r,y);if(!h)break;hit=h;}return q;};
 if(!de){passes(o);return hit;}
 const dx=o.x-de.x,dz=o.z-de.z,d=Math.hypot(dx,dz);
 if(d>12){passes(o);return hit;}
 const m=r*.6,n=Math.max(1,Math.ceil(d/Math.min(.2,m)));let x=de.x,z=de.z,ok=libre(x,z,m,y);
 for(let i=0;i<n;i++){const sx=dx/n,sz=dz/n;let q=passes({x:x+sx,z:z+sz});
  if(ok){const bon=p=>Math.hypot(p.x-x,p.z-z)<=d/n+r&&libre(p.x,p.z,m,y);
   if(!bon(q)){/* bloqué : glisser le long d'un axe, sinon rester */const a=passes({x:x+sx,z}),b=passes({x,z:z+sz});q=bon(a)?a:bon(b)?b:{x,z};}}
  else ok=libre(q.x,q.z,m,y);
  x=q.x;z=q.z;}
 o.x=x;o.z=z;return hit;}
/* pris dans un volume (apparition, ancienne sauvegarde) : le point libre le plus proche */
function sortir(o,r,y){if(libre(o.x,o.z,0,y))return o;for(let d=.5;d<60;d+=.5)for(let k=0;k<24;k++){const a=k*.2618,x=o.x+Math.cos(a)*d,z=o.z+Math.sin(a)*d;if(libre(x,z,r,y)&&!isWater(x,z)){o.x=x;o.z=z;return o;}}return o;}
/* segment libre entre deux points à hauteur y */
function clear(ax,az,bx,bz,y){const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/1.5);for(let i=1;i<n;i++){const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n;for(const b of near(x,z,.1))if(haut(b,x,z)>y&&bas(b,x,z)<y&&dedans(b,x,z))return false;}return true;}

/* ---------- graphe des rues : celui de la carte ---------- */
const{nodes,adj,nearestNode,route}=CA;

/* ---------- lieux nommés : identifiants inchangés, placés sur la carte (nx,nz : normale de la façade) ---------- */
const PLACES={};
{const P=(id,name,icon,color)=>{const l=CA.C.lieux[id];PLACES[id]={id,name,icon,color:color||'#2f6bff',x:l.x,z:l.z,nx:l.nx,nz:l.nz,mx:l.mx,mz:l.mz,l:l.l,ang:Math.atan2(l.nx,l.nz),eau:l.eau};};
 P('chezzo','Chez Zo','🏠','#ff7a45');P('studio','Studio rue Basse','🔑','#19b37a');P('epicerie','Épicerie Mamie Lou','🛒','#19b37a');P('basket','Terrain de basket','🏀');P('armurerie','Armurerie « Le Cran »','🔫','#8a2b2b');P('dart','Le Bar des Flèches','🎯','#b8572b');
 P('pizza','Slice City','🍕','#e8313f');P('banque','Banque Crédit Orbital','🏦','#23c4d8');P('kross','Tour Kross','🕴️','#8b5cf6');P('bijou','Bijouterie Éclat','💎','#ffd166');P('musee','Musée Lumen','🏛️','#e9e9ee');P('loft','Loft des Halles','🔑','#19b37a');P('penthouse','Penthouse Zénith','🔑','#ffd166');P('arcade','Arcade Pixel','🕹️','#ff4fa3');P('club','Club Ultraviolet','🪩','#8b5cf6');P('police','Commissariat','🚓','#2f6bff');
 P('hopital','Hôpital','🏥','#f2f3f8');P('taxi','Jaune Express (taxis)','🚕','#ffb000');P('zip','Zip! Livraisons','📦','#19b37a');P('concess','Concession auto','🚘','#2f6bff');P('kebab','Kebab de la Leysse','🥙','#b8572b');P('qg','Le QG','🚩','#e8313f');P('lot','Terrain à vendre','🏗️');
 P('entrepot','Entrepôt 9','🏭','#8a8f9f');P('kart','Karting Turbo Piste','🏎️');P('marina','Marina Marlin','⛵','#23c4d8');P('contrebande','Le Ponton 13','🕶️','#444a5c');P('villa','Villa des coteaux','🔑','#19b37a');P('gare','Gare de Chambéry','🚆','#ffd166');P('belvedere','Le Belvédère','🌄','#19b37a');}

/* ---------- construction des maillages ---------- */
function Builder(){this.p=[];this.n=[];this.c=[];this.u=[];}
const C=new Map();const col=h=>{let c=C.get(h);if(!c){c=new T.Color(h);C.set(h,c);}return c;};
Builder.prototype.quad=function(a,b,c,d,n,color,uv){let P=[a,b,c,a,c,d];if(this.sol)P=P.map(p=>[p[0],p[1]+CA.dy(p[0],p[2]),p[2]]);const U=uv?[uv[0],uv[1],uv[2],uv[0],uv[2],uv[3]]:null;for(let i=0;i<6;i++){this.p.push(P[i][0],P[i][1],P[i][2]);this.n.push(n[0],n[1],n[2]);this.c.push(color.r,color.g,color.b);this.u.push(U?U[i][0]:0,U?U[i][1]:0);}};
/* boîte posée ; tile : taille en mètres d'une répétition de texture sur les murs */
Builder.prototype.box=function(x0,y0,z0,x1,y1,z1,color,tile,top){const w=x1-x0,d=z1-z0,h=y1-y0,U=(len)=>tile?len/tile:0,V=tile?h/tile:0;
 const uv=len=>[[0,0],[U(len),0],[U(len),V],[0,V]];
 this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],color,uv(w));this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],color,uv(w));
 this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],color,uv(d));this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],color,uv(d));
 if(top!==false)this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],color);};
Builder.prototype.flat=function(x0,z0,x1,z1,y,color,tile){this.quad([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],[0,1,0],color,tile?[[x0/tile,-z1/tile],[x1/tile,-z1/tile],[x1/tile,-z0/tile],[x0/tile,-z0/tile]]:null);};
const TPL=new Map();
/* ajoute une géométrie three.js transformée */
Builder.prototype.geo=function(g,m,color){let t=TPL.get(g);if(!t){const ng=g.index?g.toNonIndexed():g;t={p:ng.attributes.position.array,n:ng.attributes.normal.array};TPL.set(g,t);}
 const v=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(m),y0=this.sol?CA.dy(m.elements[12],m.elements[14]):0;for(let i=0;i<t.p.length;i+=3){v.set(t.p[i],t.p[i+1],t.p[i+2]).applyMatrix4(m);this.p.push(v.x,v.y+y0,v.z);v.set(t.n[i],t.n[i+1],t.n[i+2]).applyMatrix3(nm).normalize();this.n.push(v.x,v.y,v.z);this.c.push(color.r,color.g,color.b);this.u.push(0,0);}};
Builder.prototype.build=function(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.computeBoundingSphere();return g;};
const mtx=(x,y,z,sx,sy,sz,ry,rx,rz)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx||0,ry||0,rz||0,'YXZ')),new T.Vector3(sx,sy,sz));

/* texture dessinée sur une toile (aussi utilisée par d'autres fichiers) */
function canvas(w,h,draw,repeat){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;}t.anisotropy=4;return t;}
let scene,renderer,mats,chunks=new Map(),lampPts=[],signs=[],signMat,water,rain,lampGlow,shadowBoxes=[],trunks=[];
const herbeRects=[],herbeNon=[];
/* bâtiments : pour afficher les façades en relief (modules Blender) près du joueur */
const builds=[],CACHE=new Uint8Array(64*64*4);let curB=null,curK=0,hideTex=null;
const CH=200;
const RU=G.render.U;
const U=Object.assign({uAlt:{value:null},uTex:{value:null},uNor:{value:null},uGT:{value:null},uGN:{value:null},uInt:{value:null},uLight:{value:null},uAO:{value:null},uHide:{value:null}},RU);
const LY={};G.tex.LAYERS.forEach((n,i)=>LY[n]=i);
function chunk(x,z){const k=Math.floor(x/CH)+','+Math.floor(z/CH);let c=chunks.get(k);if(!c){c={cx:(Math.floor(x/CH)+.5)*CH,cz:(Math.floor(z/CH)+.5)*CH,b:{},w:{},m:{}};chunks.set(k,c);}return c;}
/* un seul maillage « ville » par quartier : couche de texture, graine, lueur et occlusion par sommet */
function City(){Builder.call(this);this.i=[];this.k=[];}
City.prototype=Object.create(Builder.prototype);City.prototype.sol=true;
City.prototype.face=function(a,b,c,d,n,color,uv,layer,seed,glow,ao){const A=ao||[1,1,1,1],O=[0,1,2,0,2,3];
 /* hors des maisons, une longue pièce est coupée en tronçons pour suivre la pente */
 if(CA.fixe===null){const long=(p,q)=>Math.hypot(q[0]-p[0],q[2]-p[2])>6,mi=(p,q)=>p.map((v,i)=>(v+q[i])/2),U=uv||[[0,0],[0,0],[0,0],[0,0]];
  if(long(a,b)){const m=mi(a,b),k=mi(d,c),um=mi(U[0],U[1]),uk=mi(U[3],U[2]),am=(A[0]+A[1])/2,ak=(A[3]+A[2])/2;this.face(a,m,k,d,n,color,[U[0],um,uk,U[3]],layer,seed,glow,[A[0],am,ak,A[3]]);this.face(m,b,c,k,n,color,[um,U[1],U[2],uk],layer,seed,glow,[am,A[1],A[2],ak]);return;}
  if(long(a,d)){const m=mi(a,d),k=mi(b,c),um=mi(U[0],U[3]),uk=mi(U[1],U[2]),am=(A[0]+A[3])/2,ak=(A[1]+A[2])/2;this.face(a,b,k,m,n,color,[U[0],U[1],uk,um],layer,seed,glow,[A[0],A[1],ak,am]);this.face(m,k,c,d,n,color,[um,uk,U[2],U[3]],layer,seed,glow,[am,ak,A[2],A[3]]);return;}}this.quad(a,b,c,d,n,color,uv);for(const k of O){this.i.push(layer,seed,glow,A[k]);this.k.push(curK);}};
City.prototype.build=function(){const g=Builder.prototype.build.call(this);g.setAttribute('aInfo',new T.Float32BufferAttribute(this.i,4));g.setAttribute('aB',new T.Float32BufferAttribute(this.k,1));return g;};
const cityOf=(c,key)=>c.b[key]||(c.b[key]=new City());
const DESAT=new Map();
function soft(color,k){const key=color.getHex()+':'+k;let c=DESAT.get(key);if(!c){const l=color.r*.3+color.g*.55+color.b*.15;c=color.clone();c.r=lerp(c.r,l,k);c.g=lerp(c.g,l,k);c.b=lerp(c.b,l,k);DESAT.set(key,c);}return c;}
/* boîte dans le maillage ville ; uv en mètres / s */
function cbox(b,x0,y0,z0,x1,y1,z1,color,o){const L=o.layer||0,s=o.s||4,sd=o.seed||0,gl=o.glow||0,w=x1-x0,d=z1-z0,h=y1-y0,uv=l=>[[0,0],[l/s,0],[l/s,h/s],[0,h/s]],ao=o.ao?[o.ao,o.ao,1,1]:null;
 const U2=o.fit?()=>[[0,0],[1,0],[1,1],[0,1]]:uv;
 b.face([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],color,U2(w),L,sd,gl,ao);b.face([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],color,U2(w),L,sd,gl,ao);
 b.face([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],color,U2(d),L,sd,gl,ao);b.face([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],color,U2(d),L,sd,gl,ao);
 if(o.top!==false)b.face([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],color,[[x0/4,z1/4],[x1/4,z1/4],[x1/4,z0/4],[x0/4,z0/4]],L,sd,gl);}
/* les quatre murs d'un étage ou d'un groupe d'étages : une texture = une fenêtre.
   « layer » peut être une fonction (travée, graine) -> couche, pour varier les devantures */
function walls(b,x0,z0,x1,z1,y0,y1,color,layer,bay,floor,seed,ao,pts){const nf=Math.max(1,Math.round((y1-y0)/floor)),fh=(y1-y0)/nf,A=ao?[ao,ao,1,1]:null,fn=typeof layer==='function';
 const side=(ax,az,bx,bz,n)=>{const len=Math.hypot(bx-ax,bz-az),nb=Math.max(1,Math.round(len/bay)),bw=len/nb,tx=(bx-ax)/len,tz=(bz-az)/len,sd=seed+n[0]*.31+n[2]*.17;
  const P=(k,y)=>[ax+tx*k*bw,y,az+tz*k*bw],quad=(k0,k1,L)=>b.face(P(k0,y0),P(k1,y0),P(k1,y1),P(k0,y1),n,color,[[k0,0],[k1,0],[k1,nf],[k0,nf]],L,sd,0,A),
   travee=(k,L)=>{if(curB&&curK)for(let f=0;f<nf;f++)curB.bays.push({L,x:ax+tx*k*bw,y:y0+f*fh+CA.dy(ax,az),z:az+tz*k*bw,tx,tz,nx:n[0],nz:n[2],bw,fh,k,f,color,seed:sd,a0:ao?lerp(ao,1,f/nf):1,a1:ao?lerp(ao,1,(f+1)/nf):1});};
  /* les tours n'ont pas de module en relief : leurs murs restent affichés de près */
  curK=curB&&layer!==LY.plain&&layer!==LY.tverre&&layer!==LY.tpierre&&layer!==LY.tbande?curB.id:0;
  if(fn)for(let k=0;k<nb;k++){const L=layer(k,sd);quad(k,k+1,L);travee(k,L);}
  else{quad(0,nb,layer);for(let k=0;k<nb;k++)travee(k,layer);}
  curK=0;};
 if(pts)for(let i=0;i<(pts.length===2?1:pts.length);i++){const[ax,az]=pts[i],[bx,bz]=pts[(i+1)%pts.length],l=Math.hypot(bx-ax,bz-az)||1;side(ax,az,bx,bz,[-(bz-az)/l,0,(bx-ax)/l]);}
 else{side(x0,z1,x1,z1,[0,0,1]);side(x1,z0,x0,z0,[0,0,-1]);side(x1,z1,x1,z0,[1,0,0]);side(x0,z0,x0,z1,[-1,0,0]);}}
/* devanture d'une travée : boutique verte, boutique rouge ou rideau baissé */
const devanture=(k,seed)=>{const r=Math.abs(Math.sin(seed*91.7+k*12.9898)*43758.5453)%1;return r<.46?LY.shop:r<.84?LY.shop2:LY.shutter;};
const AWN=['#a8403a','#2f5d8a','#2f7a55','#b9842f','#6a4a86','#3b3f4a'];
/* ce que renvoie B(x,z,genre) : même vocabulaire qu'avant, rangé dans les maillages fusionnés */
/* couleur d'origine -> [teinte qui multiplie la photo, matière : 0 asphalte, 1 dalles, 2 herbe, 3 sable, 5 béton] */
const GROUND={'#8d93a6':['#e4e4e8',0],'#4f9a48':['#d9e6c8',2],'#6fae52':['#eef2dc',2],'#79a860':['#e8eada',2],'#eed39a':['#ffe6b4',3],'#565e7a':['#d4d6dc',1],'#8b8f9c':['#e0e0e2',5],'#7d7f88':['#c9c8c4',5],
 '#c2603e':['#ff9a70',5],'#3c4152':['#b4b8c4',0],'#e6d2a8':['#fff0d2',1],'#777f9c':['#dcdfe8',1],'#b9bcc4':['#dcd9d3',1]};
function wrapper(c,kind){
 if(kind==='ground'||kind==='side'||kind==='mark'){const b=c.b.gnd||(c.b.gnd=Object.assign(new Builder(),{s:[],sol:true}));
  return{flat(x0,z0,x1,z1,y,color){let cc=color,sf=4;if(kind!=='mark'){const m=GROUND['#'+color.getHexString()];if(m){cc=col(m[0]);sf=m[1];}else{cc=col('#ffffff');sf=0;}}else y=Math.max(y,.04);
    b.flat(x0,z0,x1,z1,y,cc);for(let i=0;i<6;i++)b.s.push(sf);if(sf===2)herbeRects.push([x0,z0,x1,z1,y]);},
   /* collines boisées et plage : une grille qui suit les bosses (relief.js) */
   relief(x0,z0,x1,z1,color){const m=GROUND['#'+color.getHexString()],cc=col(m[0]),H=G.relief.H,pas={low:8,mid:5,high:3.6}[G.qualite.niveau]||5,nx=Math.max(1,Math.ceil((x1-x0)/pas)),nz=Math.max(1,Math.ceil((z1-z0)/pas)),dx=(x1-x0)/nx,dz=(z1-z0)/nz;
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=x0+i*dx,c=a+dx,e=z0+j*dz,f=e+dz;b.quad([a,H(a,f),f],[c,H(c,f),f],[c,H(c,e),e],[a,H(a,e),e],[0,1,0],cc);
     for(let k=b.p.length-18;k<b.p.length;k+=3){const x=b.p[k],z=b.p[k+2],gx=(H(x+1.2,z)-H(x-1.2,z))/2.4,gz=(H(x,z+1.2)-H(x,z-1.2))/2.4,l=Math.hypot(gx,1,gz);b.n[k]=-gx/l;b.n[k+1]=1/l;b.n[k+2]=-gz/l;}
     for(let k=0;k<6;k++)b.s.push(m[1]);}},
   quad(P,n,color,sf){color=col('#ffffff');if(sf===4)sf=6;b.quad(P[0],P[1],P[2],P[3],n,color);for(let i=0;i<6;i++)b.s.push(sf);}};}
 const b=cityOf(c,'city'),glow=kind==='neon'?1:0;
 return{
  box(x0,y0,z0,x1,y1,z1,color,tile,top,o){cbox(b,x0,y0,z0,x1,y1,z1,color,Object.assign({top:top!==false,glow},o||{}));},
  flat(x0,z0,x1,z1,y,color,layer){b.face([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],[0,1,0],color,[[x0/6,-z1/6],[x1/6,-z1/6],[x1/6,-z0/6],[x0/6,-z0/6]],layer||0,0,glow);},
  quad(P0,P1,P2,P3,n,color,layer){const l=Math.hypot(P1[0]-P0[0],P1[2]-P0[2])/3,h=Math.hypot(P3[1]-P0[1],P3[2]-P0[2],P3[0]-P0[0])/3;b.face(P0,P1,P2,P3,n,color,[[0,0],[l,0],[l,h],[0,h]],layer||0,0,glow);},
  geo(g,m,color){const n0=b.p.length/3;Builder.prototype.geo.call(b,g,m,color);for(let i=b.p.length/3-n0;i>0;i--){b.i.push(0,0,glow,1);b.k.push(0);}}};}
const B=(x,z,kind)=>{const c=chunk(x,z);return c.w[kind]||(c.w[kind]=wrapper(c,kind));};

/* ---------- matériaux ---------- */
const NOISE_GLSL=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
`;
/* greffe sur MeshStandardMaterial : ombres, brume et ambiance HDR restent celles de three.js */
function greffe(mat,key,o){mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
  sh.vertexShader=o.vs+'\nvarying vec3 vW;varying vec3 vN;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vN=normal;\n'+o.vb).replace('#include <project_vertex>','#include <project_vertex>\n'+(o.vp||''));
  let f=sh.fragmentShader;for(const[chunk,code]of o.f)f=f.replace('#include <'+chunk+'>',code);
  sh.fragmentShader='precision highp sampler2DArray;uniform sampler2D uAlt;uniform float uNight,uWet,uTime,uReflK;uniform sampler2D uLight;varying vec3 vW;varying vec3 vN;\n'+NOISE_GLSL+o.fs+G.render.SKY_GLSL+f;};
 mat.customProgramCacheKey=()=>key;return mat;}
const HIDE_VS='attribute float aB;uniform sampler2D uHide;',HIDE_VP='if(aB>.5){int k=int(aB+.5);if(texelFetch(uHide,ivec2(k%64,k/64),0).r>.5)gl_Position=vec4(2.,2.,2.,1.);}';
function cityMat(){return greffe(new T.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:1}),'city',{
 vs:HIDE_VS+'attribute vec4 aInfo;varying vec2 vT;varying vec4 vI;',vb:'vT=uv;vI=aInfo;',vp:HIDE_VP,
 fs:'uniform sampler2DArray uTex,uNor;uniform sampler2D uInt;varying vec2 vT;varying vec4 vI;',
 f:[['color_fragment',`
  float lay=floor(vI.x+.5);vec3 u3=vec3(vT,lay);vec4 tx=texture(uTex,u3),nx=texture(uNor,u3);
  float glass=smoothstep(.35,.65,nx.b)*step(vI.z,.5);
  diffuseColor.rgb=tx.rgb*mix(vec3(1.),vColor*1.32,tx.a)*vI.w;
  vec3 Nw=normalize(vN),Tw=abs(Nw.y)>.9?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),Nw)),Bw=cross(Nw,Tw),V=normalize(vW-cameraPosition);
  vec3 lueur=vec3(0.);
  if(glass>.01){
   float shop=(abs(lay-7.)<.5||abs(lay-13.)<.5||abs(lay-12.)<.5)?1.:0.,tour=(abs(lay-4.)<.5||lay>15.5)?1.:0.;
   vec2 cell=floor(vT)+floor(vI.y*97.)*vec2(7.,13.);float h1=h21(cell),h2=h21(cell+31.7);
   /* pièce derrière la vitre : une boîte dans laquelle on projette une photo d'intérieur */
   vec2 sz=shop>.5?vec2(4.2,3.6):vec2(3.1,tour>.5?3.4:3.),p=fract(vT);
   vec3 d=vec3(dot(V,Tw)/sz.x,dot(V,Bw)/sz.y,max(-dot(V,Nw),.04)/sz.x);
   vec3 t3=vec3((d.x>0.?1.-p.x:-p.x)/(abs(d.x)<1e-4?1e-4:d.x),(d.y>0.?1.-p.y:-p.y)/(abs(d.y)<1e-4?1e-4:d.y),.85/d.z);
   vec3 hit=vec3(p,0.)+d*min(t3.x,min(t3.y,t3.z));
   vec2 iu=clamp((hit.xy-.5)/(1.+hit.z*.95)+.5,.01,.99);
   float n=floor(h2*7.99)+(shop>.5?0.:8.);vec2 at=vec2(mod(n,4.),floor(n/4.));
   vec3 room=textureGrad(uInt,vec2((at.x+iu.x)*.25,1.-(at.y+1.-iu.y)*.25),dFdx(vT)*.18,dFdy(vT)*.18).rgb*(1.-.35*hit.z);
   float ratio=shop>.5?.86:.2+.25*fract(vI.y*7.13),eclat=shop>.5?1.:.35+1.1*h21(cell+7.7);
   if(tour>.5){ /* les bureaux s'allument par étages entiers, et par rangées de voisins */
    float et=floor(vT.y),on=step(.74,h21(vec2(et,floor(vI.y*53.))));h1=mix(h21(vec2(floor(vT.x/3.)+floor(vI.y*97.)*7.,et)),h21(cell),on);ratio=mix(.09,.86,on);eclat=.45+.3*h21(cell+7.7);h2=mix(h2,fract(vI.y*11.3+floor(et/3.)*.37),.85);}
   float lit=step(1.-ratio,h1)*uNight;
   vec3 warm=h2<.72?vec3(1.25,.92,.62):h2<.86?vec3(1.3,.75,.42):vec3(.75,.9,1.2);
   lueur=room*mix(shop>.5?.55:.09,.035,uNight)*(1.-tour*.7)+room*warm*lit*eclat*(shop>.5?2.1:tour>.5?.85:1.35);
   lueur+=vec3(.004,.006,.014)*uNight*(.6+1.6*smoothstep(0.,90.,vW.y));
   /* reflet du ciel et des immeubles d'en face */
   vec3 R=reflect(V,Nw);vec3 ref=skyDir(R);float an=atan(R.z,R.x),toits=.04+.22*vn(vec2(an*7.,3.))+.1*vn(vec2(an*19.,8.));
   ref=mix(ref,mix(vec3(.035,.033,.035),uHor*.3,.45),(1.-smoothstep(toits-.04,toits+.04,R.y))*.85);
   float fr=pow(1.-clamp(dot(-V,Nw),0.,1.),4.),F=tour>.5?(lay>15.5&&lay<16.5?.36:.2)+.6*fr:.09+.8*fr;
   lueur+=ref*F*(1.-lit*.75);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.008,.012),glass);lueur*=glass;
  }
  if(vI.z>.5)diffuseColor.rgb=vec3(0.);`],
 ['roughnessmap_fragment','float roughnessFactor=mix(mix(nx.a,.45,uWet*.5),.55,glass);'],
 ['normal_fragment_maps',`{vec2 nm=nx.rg*2.-1.;vec3 w=normalize(Tw*nm.x+Bw*nm.y+Nw*sqrt(max(.05,1.-dot(nm,nm))));normal=normalize((viewMatrix*vec4(w,0.)).xyz);}`],
 ['emissivemap_fragment',`
  totalEmissiveRadiance+=lueur;
  /* la lumière de la rue remonte sur les façades : elles ne disparaissent pas dans le noir */
  totalEmissiveRadiance+=diffuseColor.rgb*uNight*(vec3(.05,.065,.12)+vec3(.2,.13,.08)*exp(-max(0.,vW.y-texture2D(uAlt,(vW.xz/2.5+.5)/641.).r)/11.))*(1.-step(.5,vI.z));
  totalEmissiveRadiance+=diffuseColor.rgb*texture2D(uLight,vW.xz/1600.).rgb*uNight*2.6*(1.-smoothstep(1.5,7.5,vW.y-texture2D(uAlt,(vW.xz/2.5+.5)/641.).r));
  if(vI.z>.5)totalEmissiveRadiance=vI.z<1.5?vColor*(.5+3.2*uNight):vColor*(.25+7.*uNight);`]]});}
/* sol : matières par sommet (aSurf) — 0 bitume, 1 grandes dalles, 2 herbe, 3 sable, 4 peinture, 5 béton, 6 bordure, 7 caniveau,
   8 pavés de centre ancien. Le temps sec garde des plaques mouillées (uMouille) : flaques nettes qui reflètent, halo humide, reste mat. */
function groundMat(){return greffe(new T.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:1}),'ground',{
 vs:'attribute float aSurf;varying float vS;varying vec4 vR;uniform mat4 uReflM;',vb:'vS=aSurf;vR=uReflM*vec4(vW,1.);',
 fs:`uniform sampler2DArray uGT,uGN;uniform sampler2D uAO,uRefl;uniform float uMouille;varying float vS;varying vec4 vR;
 float fbm3(vec2 p){return vn(p)*.55+vn(p*2.7+19.)*.3+vn(p*7.1+3.)*.15;}
 /* appareillage de dalles ou de pavés : renvoie (distance au joint en m, tirage de la dalle) et la pente du chanfrein */
 vec2 dalle(vec2 p,vec2 taille,float decale,out vec2 pente){float r=floor(p.y/taille.y);p.x+=taille.x*decale*mod(r,2.)+(h21(vec2(r,3.))-.5)*decale*.3;vec2 id=vec2(floor(p.x/taille.x),r),f=vec2(fract(p.x/taille.x),fract(p.y/taille.y))*taille;
  vec2 d=min(f,taille-f);float m=min(d.x,d.y);pente=vec2(d.x<d.y?(f.x<taille.x*.5?-1.:1.):0.,d.x<d.y?0.:(f.y<taille.y*.5?-1.:1.));return vec2(m,h21(id+7.));}`,
 f:[['color_fragment',`
  float s=floor(vS+.5),lay=s<.5?0.:s<1.5?4.:s<2.5?2.:s<3.5?3.:s<4.5?0.:s<5.5?4.:s<6.5?1.:s<7.5?0.:4.;
  vec2 g=vW.xz/(lay<.5?4.2:lay<1.5?3.:lay<2.5?2.4:lay<3.5?3.4:2.6);
  vec4 t=texture(uGT,vec3(g,lay),-.4),nr=texture(uGN,vec3(g,lay),-.3);
  float px=max(length(fwidth(vW.xz)),.004);
  /* bitume : la photo est décalée au hasard par grandes zones pour casser le motif */
  if(s<.5){float l=vn(vW.xz*.09)*8.,ia=floor(l),k=smoothstep(.25,.75,l-ia);vec2 oa=fract(sin(vec2(3.,7.)*ia)*43.7),ob=fract(sin(vec2(3.,7.)*(ia+1.))*43.7),dx=dFdx(g),dy=dFdy(g);
   t=mix(textureGrad(uGT,vec3(g+oa,lay),dx,dy),textureGrad(uGT,vec3(g+ob,lay),dx,dy),k);
   nr=mix(textureGrad(uGN,vec3(g+oa,lay),dx,dy),textureGrad(uGN,vec3(g+ob,lay),dx,dy),k);
   vec3 moy=textureLod(uGT,vec3(g,lay),7.).rgb;t.rgb=mix(moy,t.rgb,1.15);}
  float big=vn(vW.xz*.071)*.6+vn(vW.xz*.31)*.4;
  diffuseColor.rgb=t.rgb*vColor*(.8+.42*big);
  float joint=0.,tir=.5;vec2 pente=vec2(0.);
  if(s<.5){ /* enrobé sombre, reprises plus noires, fissures colmatées, traces de roues */
   diffuseColor.rgb*=mix(.92,.56,uWet)*(.9+.2*vn(vW.xz*.19+5.));
   vec2 pc=floor(vW.xz/vec2(2.3,3.7)+vec2(vn(vW.xz*.05)*2.));diffuseColor.rgb*=1.-.22*step(.91,h21(pc+2.));
   float fis=abs(fbm3(vW.xz*.55+vec2(vn(vW.xz*3.)*.25))-.5);joint=(1.-smoothstep(.003,.003+px*.6,fis))*smoothstep(.45,.6,vn(vW.xz*.13+4.));diffuseColor.rgb*=1.-mix(.14,.45,uWet)*joint;}
  if(s>8.5){ /* dalles claires de la vue de départ, alignées sur la rue */
   vec2 q=vec2(dot(vW.xz,vec2(.786,-.618)),dot(vW.xz,vec2(.618,.786))+.7),r=dalle(q,vec2(1.2,1.2),0.,pente);tir=r.y;joint=1.-smoothstep(.012,.012+px,r.x);
   float grain=dot(t.rgb,vec3(.33))/max(dot(textureLod(uGT,vec3(g,lay),7.).rgb,vec3(.33)),.01);
   diffuseColor.rgb=vec3(.40,.365,.30)*(.9+.2*tir)*(.9+.2*big)*mix(1.,grain,.3);diffuseColor.rgb*=mix(1.,.55,joint*clamp(.014/px,.35,1.));
   pente*=0.;nr.rg=mix(nr.rg,vec2(.5),.8);}
  else if((s>.5&&s<1.5)||(s>7.5)){ /* grandes dalles de pierre (trottoir) ou pavés (centre ancien) */
   bool pave=s>7.5;vec2 r=dalle(vW.xz,pave?vec2(.34,.22):vec2(1.22,.92),pave?.5:.37,pente);tir=r.y;
   float jw=pave?.012:.011;joint=1.-smoothstep(jw,jw+px,r.x);
   vec3 moy=textureLod(uGT,vec3(g,lay),7.).rgb;float gris=dot(moy,vec3(.33));
   diffuseColor.rgb=mix(vec3(gris),mix(moy,t.rgb,.75),.55)*(pave?vec3(.70,.66,.62):vec3(.82,.80,.77))*(.8+.36*tir)*(.84+.3*big)*mix(1.,clamp(dot(t.rgb,vec3(.33))/max(gris,.01),.6,1.4),.35);
   diffuseColor.rgb*=1.-.3*smoothstep(.55,.75,fbm3(vW.xz*1.7+tir*30.));
   diffuseColor.rgb*=mix(1.,.42,joint*clamp(.012/px,.35,1.));
   pente*=(1.-smoothstep(jw,jw+.035,r.x))*.55*clamp(.02/px,0.,1.);nr.rg=mix(nr.rg,vec2(.5),.45);}
  if(s>5.5&&s<6.5){float j=1.-smoothstep(.008,.008+px,abs(fract((vW.x+vW.z)*.8)-.5)/.8);diffuseColor.rgb=vec3(.25,.24,.228)*(.8+.4*vn(vW.xz*2.3+vW.y*5.))*(1.-.45*j)*(.9+.2*big);nr.rg=mix(nr.rg,vec2(.5),.7);}
  if(s>6.5&&s<7.5){diffuseColor.rgb=t.rgb*.2*(.7+.5*vn(vW.xz*5.));}
  if(s>3.5&&s<4.5){float use=smoothstep(.3,.82,fbm3(vW.xz*1.4));diffuseColor.rgb=mix(vColor*(.42+1.2*t.r),t.rgb*.45,use*.75);}
  if(s>2.5&&s<3.5)diffuseColor.rgb=mix(vec3(.55,.37,.19),t.rgb*vColor,.62)*(.9+.2*big);
  vec3 cuit=texture2D(uAO,vW.xz/1600.).rgb;diffuseColor.rgb*=(1.-cuit.r*.42);
  /* plaques d'eau : contour net, liseré humide autour */
  float dur=step(s,1.5)+step(3.5,s);dur=min(dur,1.);
  float mo=max(uWet,uMouille)*(s>2.5&&s<3.5?.3:s>1.5&&s<2.5?.4:1.);
  float nf=vn(vW.xz*vec2(.34,.2))*.6+vn(vW.xz*1.05+11.)*.28+vn(vW.xz*3.7)*.12+(s<.5?.012:s>6.5&&s<7.5?.12:0.)+joint*.025-(tir-.5)*.05+uWet*.07;
  float pud=smoothstep(.65,.668,nf)*mo*dur,hum=max(smoothstep(.5,.65,nf),uWet*.8)*mo;
  diffuseColor.rgb*=1.-.3*hum;diffuseColor.rgb*=1.-.5*pud;`],
 ['roughnessmap_fragment',`float roughnessFactor=clamp(nr.b*1.05,.62,1.);if(s>.5&&s<1.5||s>7.5)roughnessFactor=.62+.25*tir;
  roughnessFactor=mix(roughnessFactor,.3,hum*(.55+.45*vn(vW.xz*2.1)));roughnessFactor=mix(roughnessFactor,.03,pud);`],
 ['normal_fragment_maps',`
  vec2 nm=(nr.rg*2.-1.)*(1.-pud)*(1.-hum*.35)*.9+pente*(1.-pud);vec3 wn=vec3(nm.x,sqrt(max(.1,1.-dot(nm,nm))),-nm.y);
  if(pud>.01&&uWet>.3){for(int i=0;i<2;i++){vec2 q=vW.xz*(i==0?2.3:3.1)+float(i)*7.3,id=floor(q),c=fract(q)-.5-(vec2(h21(id),h21(id+5.))-.5)*.5;float a=fract(uTime*1.3+h21(id+9.)),r=length(c),w=sin((r-a*.45)*48.)*smoothstep(.06,0.,abs(r-a*.45))*(1.-a);wn.xz+=c/max(r,.01)*w*.35*pud;}}
  /* rides du sable laissées par le vent */
  if(s>2.5&&s<3.5){float a=vW.x*.9+vW.z*.35+vn(vW.xz*.23)*9.,b=vn(vW.xz*.09);wn.xz+=vec2(.9,.35)*cos(a*3.4)*.34*smoothstep(.25,.65,b)*(1.-hum);wn.xz+=(vec2(vn(vW.xz*.8),vn(vW.zx*.8+5.))-.5)*.55;}
  wn=normalize(wn+vec3(vN.x,0.,vN.z)/max(vN.y,.5));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`],
 ['emissivemap_fragment',`
  vec3 V=normalize(vW-cameraPosition);float fres=.02+.98*pow(1.-clamp(-V.y,0.,1.),5.);
  vec3 lum=texture2D(uLight,vW.xz/1600.).rgb;
  vec3 doux=lum/(1.+lum*2.1);totalEmissiveRadiance+=((diffuseColor.rgb+.006)*doux*3.+diffuseColor.rgb*vec3(.2,.25,.42))*uNight;
  /* traînées des néons et des vitrines sur le bitume mouillé */
  if(hum>.02){vec2 dh=normalize(V.xz+1e-4);vec3 st=vec3(0.);for(int i=1;i<5;i++)st+=texture2D(uLight,(vW.xz+dh*float(i)*2.6+(vec2(vn(vW.xz*3.),vn(vW.zx*3.))-.5)*.9)/1600.).rgb*(1.-float(i)*.17);
   st/=2.3;totalEmissiveRadiance+=st*st*uNight*hum*(.2+fres)*(.3+.7*pud)*(uReflK>.5?.14:.9);}`],
 /* la nuit, le reflet d'ambiance d'un sol mouillé formait une nappe blanche au bout de la rue */
 ['lights_fragment_end',`#include <lights_fragment_end>
  reflectedLight.indirectSpecular*=(1.-uNight*mix(.5,.94,hum))*(1.-pud*.85);`],
 ['opaque_fragment',`
  if(hum>.02){float k=clamp(pud*(.14+fres*2.1)+(hum-pud)*fres*.55,0.,.93);
   vec3 rf;
   if(uReflK>.5){vec2 ru=vR.xy/vR.w+wn.xz*.04+(vec2(vn(vW.xz*7.),vn(vW.zx*7.))-.5)*.02*(1.-pud);
    float fl=(1.-pud)*.012+.0006;rf=texture2D(uRefl,ru).rgb*.4+(texture2D(uRefl,ru+vec2(0.,fl)).rgb+texture2D(uRefl,ru-vec2(0.,fl)).rgb)*.19+(texture2D(uRefl,ru+vec2(0.,fl*2.6)).rgb+texture2D(uRefl,ru-vec2(0.,fl*2.6)).rgb)*.11;}
   else{vec3 R=reflect(V,wn);float an=atan(R.z,R.x),toits=.05+.3*vn(vec2(an*5.,3.))+.12*vn(vec2(an*17.,8.));
    rf=mix(skyDir(R),vec3(.16,.12,.09)*(1.-uNight*.8),1.-smoothstep(toits-.04,toits+.04,R.y));}
   rf/=1.+rf*.22;outgoingLight=mix(outgoingLight,rf,k);}
  #include <opaque_fragment>`]]});}
/* à combien de mètres de la berge est chaque point d'eau (pour la couleur et l'écume) */
function berges(){const n=800,d=new Uint8Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++)d[j*n+i]=eauBateau(i*2+1,j*2+1)?255:0;
 const v=(i,j)=>i<0||j<0||i>=n||j>=n?255:d[j*n+i],PAS=36;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(d[j*n+i])d[j*n+i]=Math.min(255,v(i-1,j)+PAS,v(i,j-1)+PAS,v(i-1,j-1)+50,v(i+1,j-1)+50);
 for(let j=n-1;j>=0;j--)for(let i=n-1;i>=0;i--)if(d[j*n+i])d[j*n+i]=Math.min(d[j*n+i],v(i+1,j)+PAS,v(i,j+1)+PAS,v(i+1,j+1)+50,v(i-1,j+1)+50);
 const t=new T.DataTexture(d,n,n,T.RedFormat);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;}
function waterMat(){const m=new T.ShaderMaterial({fog:true,uniforms:Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog),{uBerge:{value:berges()},uN:{value:G.tex.water()},uTime:RU.uTime,uSunD:RU.uSunD,uSunC:RU.uSunC,uNight:RU.uNight,uSkyA:RU.uSkyA,uSkyB:RU.uSkyB,uSkyK:RU.uSkyK,uSkyRot:RU.uSkyRot,uDore:RU.uDore,uSoleil:RU.uSoleil,uSkyTint:RU.uSkyTint,uHor:RU.uHor,uEau:RU.uEau,uEauM:RU.uEauM,uEauK:RU.uEauK}),
 vertexShader:'varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){vW=(modelMatrix*vec4(position,1.)).xyz;vec4 mvPosition=viewMatrix*vec4(vW,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
 fragmentShader:`uniform sampler2D uN;uniform float uTime,uNight,uEauK;uniform sampler2D uEau,uBerge;uniform mat4 uEauM;uniform vec3 uSunD,uSunC;varying vec3 vW;
 ${G.render.SKY_GLSL}
 #include <fog_pars_fragment>
 void main(){vec2 p=vW.xz;float uT=uTime;
  vec4 a=texture2D(uN,p/23.+uT*vec2(.021,.013)),b=texture2D(uN,p/9.3+uT*vec2(-.027,.019)),c=texture2D(uN,p/71.-uT*vec2(.006,.004)),e=texture2D(uN,p/3.1+uT*vec2(.043,-.031));
  vec2 g=(a.rg-.5)*.62+(b.rg-.5)*.48+(c.rg-.5)*.75+(e.rg-.5)*.24;vec3 n=normalize(vec3(-g.x,1.,-g.y)),V=normalize(cameraPosition-vW),r=reflect(-V,n);r.y=abs(r.y)+.01;
  float f=.02+.98*pow(1.-clamp(dot(n,V),0.,1.),5.);
  /* distance à la berge */
  float dc=texture2D(uBerge,p/1600.).r*14.;
  vec3 deep=mix(vec3(.002,.03,.052),vec3(.03,.17,.15),exp(-dc/11.))*(1.-.8*uNight);
  vec3 miroir=skyDir(r)*.92;
  if(uEauK>.5){vec4 q=uEauM*vec4(vW,1.);vec2 ru=q.xy/q.w+g*vec2(.045,.11);miroir=texture2D(uEau,clamp(ru,.002,.998)).rgb;f=max(f,.16);}
  vec3 col=mix(deep,miroir*vec3(.72,.86,.96),clamp(f,0.,.76));
  float s=max(dot(r,uSunD),0.);col+=uSunC*(pow(s,500.)*7.+pow(s,60.)*.16)*(1.-.6*uNight);
  float wave=sin(dc*2.4-uT*1.8+c.b*9.)*.5+.5;
  float foam=smoothstep(.55,.95,b.b+wave*.35)*smoothstep(4.5,.3,dc)+smoothstep(.9,.0,dc+(a.b-.5)*1.6);
  col=mix(col,vec3(.65,.7,.7)*(1.-.8*uNight),clamp(foam,0.,.9)*(.55+.45*e.b));
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
 }`});return m;}
/* cuit vu de dessus : lumières colorées de la nuit (lampadaires, vitrines, néons) et ombres de contact */
function lightmap(){const P=G.qualite.profil,S=P.carte,k=S/SIZE;
 const toile=()=>{const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,S,S);return[c,g];};
 const halo=(g,x,z,r,rgb,a)=>{const X=x*k,Z=z*k,R=r*k,gr=g.createRadialGradient(X,Z,0,X,Z,R);gr.addColorStop(0,'rgba('+rgb+','+a+')');gr.addColorStop(.45,'rgba('+rgb+','+a*.4+')');gr.addColorStop(1,'rgba('+rgb+',0)');g.fillStyle=gr;g.fillRect(X-R,Z-R,R*2,R*2);};
 const[lc,l]=toile();l.globalCompositeOperation='lighter';
 for(let i=0;i<lampPts.length;i+=3)halo(l,lampPts[i],lampPts[i+2],17,'255,176,100',.95);
 for(const p of G.bati.lueurs)halo(l,p[0],p[1],6,'255,190,120',.5);
 for(const s of signs){const c=new T.Color(s.color),rgb=[c.r,c.g,c.b].map(v=>Math.round(Math.sqrt(v)*255)).join(',');halo(l,s.x+Math.sin(s.ry)*2.5,s.z+Math.cos(s.ry)*2.5,8+s.w*.5,rgb,.55);}
 for(const b of builds){let n=0;for(const t of b.bays)if(t.f===0&&(t.L===LY.shop||t.L===LY.shop2||t.L===LY.lobby)){if((n++)%2)continue;halo(l,t.x+t.tx*t.bw*.5+t.nx*1.6,t.z+t.tz*t.bw*.5+t.nz*1.6,6.5,'255,196,130',.46);}}
 const[ac,a]=toile();a.globalCompositeOperation='lighter';
 /* forme floue : on la dessine hors champ et on ne garde que son ombre */
 const soft2=(color,blur,path)=>{a.save();a.shadowColor=color;a.shadowBlur=blur*k;a.shadowOffsetX=S*2;a.translate(-S*2,0);a.fillStyle='#000';a.beginPath();path();a.fill();a.restore();};
 const contour=(b,dx,dz)=>{for(const r of b.p||[[b.x0,b.z0,b.x1,b.z0,b.x1,b.z1,b.x0,b.z1]]){for(let i=0;i<r.length;i+=2)a[i?'lineTo':'moveTo']((r[i]+dx)*k,(r[i+1]+dz)*k);a.closePath();}};
 /* un seul remplissage flou par famille : avec des milliers de bâtiments, un par un prendrait des dizaines de secondes */
 soft2('rgba(255,0,0,.9)',3.5,()=>{for(const b of shadowBoxes)contour(b,0,0);});
 soft2('rgba(255,0,0,.55)',2,()=>{for(const t of trunks){a.moveTo((t.x+1.7*t.s)*k,t.z*k);a.arc(t.x*k,t.z*k,1.7*t.s*k,0,6.3);}});
 if(!P.ombre)soft2('rgba(255,0,0,.6)',2.5,()=>{for(const b of shadowBoxes){const h=Math.min(16,b.h);contour(b,h*.35,-h*.25);}});
 const tx=c=>{const t=new T.CanvasTexture(c);t.flipY=false;return t;};U.uLight.value=tx(lc);U.uAO.value=tx(ac);}
/* toutes les enseignes : une seule image et un seul maillage */
function buildSigns(){const cells=new Map();for(const s of signs){const k=s.text+'|'+s.color;if(!cells.has(s.text))cells.set(s.text,{i:cells.size,color:s.color,text:s.text});s.cell=cells.get(s.text);}
 const tex=canvas(2048,2048,g=>{for(const c of cells.values()){g.save();g.translate((c.i%4)*512,Math.floor(c.i/4)*128);g.fillStyle='#15151a';g.fillRect(0,0,512,128);g.strokeStyle='#3a3b42';g.lineWidth=8;g.strokeRect(4,4,504,120);
   g.font='700 68px "Trebuchet MS",system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.shadowColor=c.color;g.shadowBlur=26;g.fillStyle=c.color;g.fillText(c.text,256,68,460);g.shadowBlur=8;g.fillText(c.text,256,68,460);g.shadowBlur=0;g.globalAlpha=.55;g.fillStyle='#fff';g.fillText(c.text,256,68,460);g.restore();}});
 tex.anisotropy=8;
 const b=new Builder(),white=col('#ffffff');for(const s of signs){const c=s.cell,u0=(c.i%4)/4,u1=u0+.25,v1=1-Math.floor(c.i/4)/16,v0=v1-1/16,cs=Math.cos(s.ry),sn=Math.sin(s.ry),hw=s.w/2,hh=s.w/8,
   P=(a,dy)=>[s.x+cs*a,s.y+dy,s.z-sn*a];b.quad(P(-hw,-hh),P(hw,-hh),P(hw,hh),P(-hw,hh),[sn,0,cs],white,[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]);}
 signMat=new T.MeshBasicMaterial({map:tex});scene.add(new T.Mesh(b.build(),signMat));}

function sign(x,y,z,ry,w,text,color){signs.push({x,y:y+CA.dy(x,z),z,ry,w,text,color});}

const HOUSE_C=['#e6dcc6','#d8c09a','#c99f86','#e8e4da','#bdb4a4','#d9b49c','#b4bdb6','#dcc39b','#a98f80','#cfd3d6'],ROOF_C=['#e8d8cc','#d8c0b0','#b9a9a4','#c8bcae','#f0e0d0'];
const TOWER_C=['#aac4ee','#c9b3ff','#9fe0e8','#ffc2e0','#b8c2d8','#8fa8d8'],NEON=['#ff2fa0','#23e6ff','#ffd166','#8cff70','#b56bff','#ff6a3d'];
const WORDS=['NOVA','SUSHI 24','CYBERIA','ÉLEC+','MIAM','ZÉRO','HOLO','RAMEN','PIXEL','WATT','ORBITAL','LUNE BLEUE','KAIZO','NYX','PICO','BRUMO','SPHÈRE','TOKI'];

/* maillages à part : mobilier (atlas), feuillages et arbres lointains (images détourées) */
const lot0=()=>({p:[],n:[],u:[],c:[],i:[]});
const lot=(c,key)=>c.m[key]||(c.m[key]=lot0());
/* ajoute un modèle du kit, tourné de ry, à l'échelle s */
function pose(c,key,mesh,x,y,z,s,ry,color,dome){if(!mesh)return;y+=CA.dy(x,z);const L=lot(c,key),cs=Math.cos(ry),sn=Math.sin(ry),n0=L.p.length/3,P=mesh.p,N=mesh.n;
 for(let i=0;i<P.length;i+=3){const px=P[i]*s,py=P[i+1]*s,pz=P[i+2]*s;L.p.push(x+px*cs+pz*sn,y+py,z-px*sn+pz*cs);
  let nx=N[i],ny=N[i+1],nz=N[i+2];if(dome){const ax=P[i],ay=P[i+1]-3.4,az=P[i+2],l=Math.hypot(ax,ay,az)||1,bx=ax/l,by=ay/l+.35,bz=az/l,m=Math.hypot(bx,by,bz)||1;nx=bx/m;ny=by/m;nz=bz/m;}
  L.n.push(nx*cs+nz*sn,ny,-nx*sn+nz*cs);L.c.push(color.r,color.g,color.b);}
 for(let i=0;i<mesh.u.length;i++)L.u.push(mesh.u[i]);for(const i of mesh.i)L.i.push(n0+i);}
/* deux photos d'arbre croisées : pour la forêt, vue de loin */
function croix(c,x,z,s,color,a){const L=lot(c,'loin'),h=7.6*s,w=h*.66/2,y0=CA.dy(x,z);for(let k=0;k<2;k++){const an=a+k*1.571,dx=Math.cos(an)*w,dz=Math.sin(an)*w,n0=L.p.length/3;
  for(const[u,v]of[[0,0],[1,0],[1,1],[0,1]]){const e=u*2-1;L.p.push(x+dx*e,y0+v*h-.15,z+dz*e);L.n.push(-Math.sin(an)*.35+Math.cos(an)*e*.5,.8,Math.cos(an)*.35+Math.sin(an)*e*.5);L.c.push(color.r,color.g,color.b);L.u.push(u,v);}
  L.i.push(n0,n0+1,n0+2,n0,n0+2,n0+3);}}
/* palme : une nervure arquée et deux rangées de folioles qui retombent */
let PALME=null;
function palmier(){if(PALME)return PALME;const R=rng(77),p=[],n=[],u=[],idx=[];let o=0;
 const tri=(a,b,c)=>{for(const q of[a,b,c]){p.push(q[0],q[1],q[2]);n.push(0,1,0);u.push(0,0);idx.push(o++);}};
 for(let f=0;f<11;f++){const a=f/11*6.283+R()*.4,L=2.7+R()*1.1,leve=.55+R()*.75,cs=Math.cos(a),sn=Math.sin(a);
  const sp=t=>[cs*L*t,leve*t*1.9-t*t*(1.9+R()*.05),sn*L*t];
  for(let k=1;k<15;k++){const t=k/15,q=sp(t),q2=sp(t+.055),l=.72*Math.sin(Math.min(1,t*.9+.1)*3.14)+.12;
   for(const c of[-1,1])tri(q,q2,[q2[0]-sn*c*l+cs*l*.45,q2[1]-l*.42,q2[2]+cs*c*l+sn*l*.45]);
   tri(q,q2,[q[0],q[1]+.05,q[2]]);}}
 return PALME={p,n,u,i:idx};}
function tree(x,z,s,type,R,loin){const b=B(x,z,'plain'),c=chunk(x,z);trunks.push({x,z,s});if(type==='palm'){for(let i=0;i<4;i++)b.geo(GEO.cyl,mtx(x+i*i*.08*s,(1+i*1.7)*s,z,(.5-i*.06)*s,1.8*s,(.5-i*.06)*s),col(i%2?'#a9764a':'#8f5f3a'));
  pose(c,'palme',palmier(),x+1.3*s,7.35*s,z,s,(x*7.3+z)%6.283,col('#ffffff'));b.geo(GEO.ico,mtx(x+1.3*s,7.3*s,z,.8*s,.8*s,.8*s),col('#6a4424'));}
 else{const pine=type==='pine',t=pine?['#8fb0a0','#a0bca8','#86a496'][Math.floor(R()*3)]:['#ffffff','#e6f0c8','#d8e8d8','#f4ecc0'][Math.floor(R()*(R()<.12?4:3))],a=R()*6.283,kit=G.assets.kit;
  if(!pine&&!loin&&G.bati.pret)G.bati.objet('platane',x,z,{y:0,ry:a,s:s*1.06,c:t});
  else if(!kit||loin)croix(c,x,z,s*(pine?1.12:1.05),col(t),a);
  else{pose(c,'mob',kit.a_tronc,x,0,z,s*1.08,a,col('#ffffff'));pose(c,'veg',kit.a_feuilles,x,0,z,s*1.08,a,col(t),true);}}
 addBox(x-.3,z-.3,x+.3,z+.3,4);}
/* mobilier de rue : posé contre les façades et au pied des lampadaires (sans collision) */
const Rm=rng(9137);
function meuble(nom,x,z,ry,s){const k=G.assets.kit;if(k)pose(chunk(x,z),'mob',k['m_'+nom],x,.06,z,s||1,ry,col('#ffffff'));}
function meubles(ix0,iz0,ix1,iz1){const NOMS=['painted_wooden_bench','metal_trash_can','utility_box_02','planter_box_01','planter_box_01','fire_hydrant'];
 for(const[ax,az,dx,dz,ry]of[[ix0,iz0+.45,1,0,Math.PI],[ix0,iz1-.45,1,0,0],[ix0+.45,iz0,0,1,-Math.PI/2],[ix1-.45,iz0,0,1,Math.PI/2]]){const len=dx?ix1-ix0:iz1-iz0;
  for(let u=5+Rm()*9;u<len-4;u+=13+Rm()*19)meuble(NOMS[Rm()*NOMS.length|0],ax+dx*u,az+dz*u,ry+(Rm()-.5)*.15);}}

let GEO;
const COULEURS_AUTO=['#c8ccd2','#23262d','#e9e9ec','#8a2b2b','#1f4e8c','#2f6b55','#c9a227','#6b7078'];
/* téléphone : une voiture à l'arrêt est allégée en regroupant les sommets voisins (même face, même teinte) par petites cases */
function alleger(L,v0,i0,pas){const cle=new Map(),vers=[],p=[],n=[],c=[],sh=[];
 for(let k=v0;k<L.p.length/3;k++){const a=k*3,nx=L.n[a],ny=L.n[a+1],nz=L.n[a+2],ax=Math.abs(nx),ay=Math.abs(ny),az=Math.abs(nz),face=ax>ay&&ax>az?(nx>0?0:1):ay>az?(ny>0?2:3):(nz>0?4:5),
   id=Math.round(L.p[a]/pas)+','+Math.round(L.p[a+1]/pas)+','+Math.round(L.p[a+2]/pas)+','+face+','+Math.round(L.c[a]*12)+','+Math.round(L.c[a+1]*12)+','+Math.round(L.c[a+2]*12);
  let j=cle.get(id);if(j===undefined){j=v0+sh.length;cle.set(id,j);p.push(L.p[a],L.p[a+1],L.p[a+2]);n.push(nx,ny,nz);c.push(L.c[a],L.c[a+1],L.c[a+2]);sh.push(L.s[k]);}vers[k-v0]=j;}
 const tri=[];for(let k=i0;k<L.i.length;k+=3){const a=vers[L.i[k]-v0],b=vers[L.i[k+1]-v0],d=vers[L.i[k+2]-v0];if(a!==b&&b!==d&&a!==d)tri.push(a,b,d);}
 L.p.length=L.n.length=L.c.length=v0*3;L.s.length=v0;L.i.length=i0;
 for(const[src,dst]of[[p,L.p],[n,L.n],[c,L.c],[sh,L.s],[tri,L.i]])for(let k=0;k<src.length;k++)dst.push(src[k]);}
/* voiture garée : le modèle Blender, fondu dans un seul maillage par quartier */
function garee(x,z,ang,F,modele,teinte){const c=chunk(x,z),id=modele||['puce','puce','ampere','ampere','bison','cargo','fauve','raijin'][F()*8|0],coul=teinte||COULEURS_AUTO[F()*COULEURS_AUTO.length|0];
 {const s=Math.sin(ang),k=Math.cos(ang),r=[];for(const[u,v]of[[-1,-2.2],[1,-2.2],[1,2.2],[-1,2.2]])r.push(x+k*u+s*v,z-s*u+k*v);addPoly([r],1.4,'garee');}
 if(!G.MODELS||!G.MODELS[id])return;const v=G.vehicles.make({id,type:'car',color:coul,name:'',shape:{l:4.2,w:1.85,h:.7,cab:[-.3,2.1,.65]}},coul);
 const g=v.group;g.position.set(x,.08,z);g.rotation.y=ang;g.updateMatrixWorld(true);const L=c.voit||(c.voit={p:[],n:[],c:[],s:[],i:[]}),P=new T.Vector3(),N=new T.Matrix3(),v0=L.p.length/3,i0=L.i.length,niv=G.qualite.niveau;
 /* on garde les sommets partagés du modèle (index) : quatre à six fois moins de mémoire qu'en les dépliant */
 g.traverse(o=>{const geo=o.isMesh&&o.geometry,vitre=geo&&o.material.transparent&&o.material.opacity>.3&&o.material.roughness<.2;if(!geo||(!geo.attributes.color&&!vitre)||!geo.attributes.normal||(o.material.transparent&&!o.material.depthWrite&&o.material.roughness>.2))return;
  const pos=geo.attributes.position,nor=geo.attributes.normal,col_=geo.attributes.color,sh=geo.attributes.shine,ix=geo.index,n0=L.p.length/3;N.getNormalMatrix(o.matrixWorld);
  for(let i=0;i<pos.count;i++){P.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);L.p.push(P.x,P.y,P.z);P.fromBufferAttribute(nor,i).applyMatrix3(N).normalize();L.n.push(P.x,P.y,P.z);if(vitre){/* vitres d'une voiture à l'arrêt : sombres et lisses, fondues avec la carrosserie */L.c.push(.02,.028,.042);L.s.push(.45);}else{L.c.push(col_.getX(i),col_.getY(i),col_.getZ(i));L.s.push(sh?sh.getX(i):.12);}}
  const nb=ix?ix.count:pos.count;for(let k=0;k<nb;k++)L.i.push(n0+(ix?ix.getX(k):k));});
 if(niv!=='high')alleger(L,v0,i0,niv==='mid'?.11:.16);for(let k=v0*3;k<L.p.length;k+=3)L.p[k+1]+=CA.dy(L.p[k],L.p[k+2]);}
/* les maillages fixes de la ville pèsent lourd : normales sur 4 octets, couleurs sur 6 au lieu de 12 chacune */
function serrer(g){const a=g.attributes;
 if(a.normal&&a.normal.array instanceof Float32Array){const s=a.normal.array,n=a.normal.count,d=new Int8Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<3;k++)d[i*4+k]=Math.round(clamp(s[i*3+k],-1,1)*127);g.setAttribute('normal',new T.BufferAttribute(d,4,true));}
 if(a.color&&a.color.array instanceof Float32Array){const s=a.color.array,d=new Uint16Array(s.length);for(let i=0;i<s.length;i++)d[i]=Math.round(clamp(s[i],0,1)*65535);g.setAttribute('color',new T.BufferAttribute(d,3,true));}
 return g;}
function lampadaire(x,z,ry){meuble('street_lamp_01',x,z,ry);const b=B(x,z,'plain');b.box(x-.11,4.72,z-.11,x+.11,5.08,z+.11,col('#ffd9a0'),0,true,{glow:2});lampPts.push(x,4.92+CA.dy(x,z),z);addBox(x-.12,z-.12,x+.12,z+.12,5.6);}
/* le même, en trois volumes, pour les téléphones : il y en a plus de mille */
function lampeSimple(x,z,ry){const c=chunk(x,z),b=cityOf(c,'det'),noir=col('#2b2f37'),o={s:2};cbox(b,x-.07,0,z-.07,x+.07,4.75,z+.07,noir,o);cbox(b,x-.2,5.08,z-.2,x+.2,5.2,z+.2,noir,o);const p=B(x,z,'plain');p.box(x-.11,4.72,z-.11,x+.11,5.08,z+.11,col('#ffd9a0'),0,true,{glow:2});lampPts.push(x,4.92+CA.dy(x,z),z);addBox(x-.12,z-.12,x+.12,z+.12,5.6);}
/* clôture en panneaux : un segment droit */
function panneaux(x0,z0,x1,z1,h,color,solide){const b=B((x0+x1)/2,(z0+z1)/2,'plain'),l=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(l/2.5)),dx=(x1-x0)/n,dz=(z1-z0)/n,poteau=col('#43474f');
 for(let i=0;i<=n;i++){const x=x0+dx*i,z=z0+dz*i;b.box(x-.05,0,z-.05,x+.05,h+.12,z+.05,poteau);}
 for(let i=0;i<n;i++){const ax=x0+dx*i,az=z0+dz*i,bx=ax+dx,bz=az+dz;
  if(solide)b.box(Math.min(ax,bx)-.02,.15,Math.min(az,bz)-.02,Math.max(ax,bx)+.02,h,Math.max(az,bz)+.02,color);
  else{for(const y of[h*.45,h])b.box(Math.min(ax,bx)-.025,y-.05,Math.min(az,bz)-.025,Math.max(ax,bx)+.025,y,Math.max(az,bz)+.025,color);
   for(let k=1;k<8;k++){const x=ax+(bx-ax)*k/8,z=az+(bz-az)*k/8;b.box(x-.018,.05,z-.018,x+.018,h,z+.018,color);}}}
 addBox(Math.min(x0,x1)-.08,Math.min(z0,z1)-.08,Math.max(x0,x1)+.08,Math.max(z0,z1)+.08,h);}
/* ---------- initialisation ---------- */
/* images en textures three.js */
function photo(nom,repli,lin){const im=G.assets.img(nom);let t;if(im)t=new T.Texture(im);else{const c=document.createElement('canvas');c.width=c.height=4;const g=c.getContext('2d');g.fillStyle=repli;g.fillRect(0,0,4,4);t=new T.Texture(c);}
 if(!lin)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.needsUpdate=true;return t;}
function geoLot(L){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(L.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(L.n,3));g.setAttribute('color',new T.Float32BufferAttribute(L.c,3));g.setAttribute('uv',new T.Float32BufferAttribute(L.u,2));g.setIndex(new T.BufferAttribute(new Uint32Array(L.i),1));g.computeBoundingSphere();return g;}
function init(sc,rd){scene=sc;renderer=rd;
 GEO={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,7),cyl14:new T.CylinderGeometry(.5,.5,1,14),cone:new T.ConeGeometry(.5,1,7),peak:new T.ConeGeometry(.5,1,7),ico:new T.IcosahedronGeometry(.5,1),dome:new T.SphereGeometry(.5,10,5,0,6.283,0,1.571),ring:new T.TorusGeometry(.45,.06,5,12)};
 G.render.init(scene,renderer);
 const P=G.qualite.profil,F=G.tex.facades(P.facPx),S=G.tex.ground(G.qualite.niveau==='mid'?768:P.solPx); /* sol plus net sur téléphone (+21 Mo) */
 sc.userData.ville=true;U.uAlt.value=G.relief.texAlt();U.uTex.value=F.coul;U.uNor.value=F.nor;U.uGT.value=S.coul;U.uGN.value=S.nor;U.uInt.value=photo('interieurs','#6a5a48');U.uInt.value.wrapS=U.uInt.value.wrapT=T.ClampToEdgeWrapping;
 hideTex=new T.DataTexture(CACHE,64,64,T.RGBAFormat);hideTex.needsUpdate=true;U.uHide.value=hideTex;
 mats={city:G.render.suivre(cityMat()),ground:G.render.suivre(groundMat()),
  mob:G.render.suivre(new T.MeshStandardMaterial({map:photo('mobilier','#4a4a4e'),normalMap:photo('mobilier_nor','#8080ff',true),roughnessMap:photo('mobilier_rugo','#a0a0a0',true),vertexColors:true,roughness:1,metalness:.12})),
  veg:G.render.suivre(new T.MeshStandardMaterial({map:photo('feuilles','#4a6a3a'),vertexColors:true,alphaTest:.45,side:T.DoubleSide,roughness:.8}),.8),
  loin:G.render.suivre(new T.MeshStandardMaterial({map:photo('arbre','#4a6a3a'),vertexColors:true,alphaTest:.4,side:T.DoubleSide,roughness:.95}),.8)};
 /* les cartes de feuilles gardent la même normale des deux côtés (sinon l'envers est noir) */
 mats.palme=G.render.suivre(new T.MeshStandardMaterial({color:'#4f7a2c',vertexColors:true,side:T.DoubleSide,roughness:.6}),.8);
 for(const k of['veg','loin','palme'])G.relief.feuillage(mats[k],k);
 G.relief.init(Object.values(PLACES));
 const K={T,B,chunk,scene,addBox,addPoly,col,garee,lampadaire,rect:(x,z,a,w,d)=>{const s=Math.sin(a),c=Math.cos(a),r=[];for(const[u,v]of[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]])r.push(x+c*u+s*v,z-s*u+c*v);return[r];}};
 G.rue.poser(K);
 const ville=G.ville.build({U,scene,T,B,chunk,cityOf,cbox,walls,devanture,col,soft,tree,meuble,lampadaire,lampeSimple,panneaux,sign,garee,addBox,addPoly,GEO,mtx,LY,rng,builds,boxes,PLACES,herbeRects,herbeNon,greffe,
  city:(b)=>{curB=b;},get niveau(){return G.qualite.niveau;}});
 G.bati.finir(scene);
 for(const b of boxes)if(b.tag!=='bord'&&b.y0===undefined&&b.h>2.3&&b.x1-b.x0>2&&b.z1-b.z0>2)shadowBoxes.push(b);
 lightmap();
 const prof=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});prof.onBeforeCompile=sh=>{sh.uniforms.uHide=U.uHide;sh.vertexShader=HIDE_VS+'\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+HIDE_VP);};prof.customProgramCacheKey=()=>'profVille';
 chunks.forEach(c=>{c.group=new T.Group();const add=(geo,mat,porte,dans)=>{const m=new T.Mesh(serrer(geo),mat);m.matrixAutoUpdate=false;m.userData.ombre=false;m.castShadow=porte;m.receiveShadow=true;(dans||c.group).add(m);return m;};
  if(c.b.city)add(c.b.city.build(),mats.city,true).customDepthMaterial=prof;if(c.b.det)c.det=add(c.b.det.build(),mats.city,true);
  for(const k in c.b)if(k[0]==='~'){const m=add(c.b[k].build(),mats.city,false),s=m.geometry.boundingSphere||(m.geometry.computeBoundingSphere(),m.geometry.boundingSphere);m.visible=false;m.name='creux';creux.push([m,s.center.x,s.center.z]);}
  if(c.b.gnd){const s=c.b.gnd.s,m=add(c.b.gnd.build(),mats.ground,false);m.geometry.setAttribute('aSurf',new T.Float32BufferAttribute(s,1));G.render.sansReflet.push(m);}
  c.proche=new T.Group();c.group.add(c.proche);
  if(c.m.mob)add(geoLot(c.m.mob),mats.mob,true,c.proche);if(c.m.veg)add(geoLot(c.m.veg),mats.veg,true);if(c.m.loin)add(geoLot(c.m.loin),mats.loin,true);if(c.m.palme)add(geoLot(c.m.palme),mats.palme,true);
  if(c.voit){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(c.voit.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(c.voit.n,3));g.setAttribute('color',new T.Float32BufferAttribute(c.voit.c,3));g.setAttribute('shine',new T.Float32BufferAttribute(c.voit.s,1));g.setIndex(new T.BufferAttribute(new Uint32Array(c.voit.i),1));g.computeBoundingSphere();
   /* sur téléphone, les voitures garées ne projettent pas d'ombre (leurs triangles seraient dessinés deux fois) */
   c.autos=add(g,G.render.voiture(),G.qualite.niveau==='high');c.autos.userData.ombre=true;delete c.voit;}
  delete c.b;delete c.w;delete c.m;scene.add(c.group);});
 buildSigns();
 G.render.lampes=lampPts;ville.apres(scene);G.relief.herbes(scene,herbeRects,near,herbeNon);
 /* eau */
 const wm=waterMat();water=new T.Mesh(ville.eau(),wm);water.position.y=-1.1;scene.add(water);G.render.sansReflet.push(water);
 
/* halos des lampadaires */
 const dot=canvas(64,64,g=>{const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.2,'rgba(255,255,255,.3)');gr.addColorStop(.6,'rgba(255,255,255,.06)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);});
 const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(lampPts,3));lampGlow=new T.Points(lg,new T.PointsMaterial({map:dot,size:2.6,color:0xffb870,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}));scene.add(lampGlow);
 const rp=new Float32Array(700*6);const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(rp,3));rain=new T.LineSegments(rg,new T.LineBasicMaterial({color:0x9fb6d8,transparent:true,opacity:.28,depthWrite:false}));rain.frustumCulled=false;rain.visible=false;scene.add(rain);
 rain.userData.drops=Array.from({length:700},()=>[Math.random()*50-25,Math.random()*22,Math.random()*50-25]);
 G.ambiance&&G.ambiance.init(scene);
}

let weather='clair',weatherT=80,night=0,image=0;
/* ---------- façades en relief autour du joueur (modules Blender posés travée par travée) ---------- */
const LARGE={home:[3,2.8],home2:[3,2.8],stone:[3.1,3.1],brick:[3.1,3.1],office:[3.1,3.1],shop:[4.2,3.6],shop2:[4.2,3.6],shutter:[4.2,3.6],lobby:[3.4,4.6],glass:[3,3.4]};
function relief(b){const kit=G.assets.kit,p=[],n=[],c=[],u=[],info=[],id=[];
 for(const t of b.bays){const nom=G.tex.LAYERS[t.L],m=kit['f_'+nom],W=LARGE[nom],tx=t.tx,tz=t.tz,nx=t.nx,nz=t.nz;
  const put=(lx,ly,lz,ax,ay,az,uu,vv)=>{p.push(t.x+tx*lx*t.bw+nx*lz,t.y+ly*t.fh,t.z+tz*lx*t.bw+nz*lz);n.push(tx*ax+nx*az,ay,tz*ax+nz*az);c.push(t.color.r,t.color.g,t.color.b);u.push(t.k+uu,t.f+vv);info.push(t.L,t.seed,0,lerp(t.a0,t.a1,clamp(ly,0,1)));id.push(0);};
  if(m&&W)for(const i of m.i)put(m.p[i*3]/W[0],m.p[i*3+1]/W[1],m.p[i*3+2],m.n[i*3],m.n[i*3+1],m.n[i*3+2],m.u[i*2],m.u[i*2+1]);
  else for(const[a,d]of[[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]])put(a,d,0,0,0,1,a,d);}
 const g=new T.BufferGeometry();const at=(k,v,s)=>g.setAttribute(k,new T.Float32BufferAttribute(v,s));at('position',p,3);at('normal',n,3);at('color',c,3);at('uv',u,2);at('aInfo',info,4);at('aB',id,1);g.computeBoundingSphere();
 const mesh=new T.Mesh(serrer(g),mats.city);mesh.matrixAutoUpdate=false;mesh.userData.ombre=false;mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);return mesh;}
let premier=true;
/* relief des murs texturés (ville.js) : seulement autour du joueur */
const creux=[];
function detail(px,pz){for(const[m,x,z]of creux)m.visible=Math.hypot(x-px,z-pz)<({low:34,mid:46,high:62}[G.qualite.niveau]||46);if(!G.assets.kit)return;const R=G.qualite.profil.relief;let change=false;
 const d=b=>Math.hypot(Math.max(b.x0-px,0,px-b.x1),Math.max(b.z0-pz,0,pz-b.z1));
 const poser=(b,v)=>{CACHE[b.id*4]=v?255:0;change=true;};
 for(const b of builds)if(b.mesh&&d(b)>R*1.3){scene.remove(b.mesh);b.mesh.geometry.dispose();b.mesh=null;poser(b,false);}
 const pres=builds.filter(b=>!b.mesh&&b.bays.length&&d(b)<R).sort((a,b)=>d(a)-d(b));
 /* un bâtiment à la fois pour ne pas faire d'à-coups ; tout d'un coup à la première image ou après un saut */
 for(const b of pres.slice(0,premier||pres.length>6?40:1)){b.mesh=relief(b);poser(b,true);}
 premier=false;if(change)hideTex.needsUpdate=true;}
function update(dt,time,cam,px,pz){
 night=time<5.5||time>21?1:time<7?(7-time)/1.5:time>18.5?(time-18.5)/2.5:0;night=clamp(night,0,1);
 weatherT-=dt;if(weatherT<=0){const r=Math.random();weather=r<.62?'clair':r<.8?'nuages':r<.93?'pluie':'brume';weatherT=90+Math.random()*120;}
 const c=cam.position||cam;
 G.render.ambiance(dt,time,cam,px,pz,weather,night);
 G.ville.update(cam,night,scene.fog);G.bati.maj(cam);G.habit.maj(px,pz);G.pano.maj(px,pz);G.ambiance&&G.ambiance.update(dt,time,cam,px,pz,night,weather);
 G.relief.brume(scene.fog);G.relief.update(px,pz);
 lampGlow.material.opacity=night*.7;lampGlow.visible=night>.02;
 if(signMat)signMat.color.setScalar(.8+1.5*night);
 const mp=G.render.meteo.pluie,wet=mp>.01;
 rain.visible=wet;if(wet){rain.material.opacity=.28*Math.min(1,mp*1.6);rain.geometry.setDrawRange(0,Math.ceil(700*mp)*2);const p=rain.geometry.attributes.position.array,D=rain.userData.drops;for(let j=0;j<700;j++){const d=D[j];d[1]-=dt*26;if(d[1]<0){d[1]+=22;d[0]=Math.random()*50-25;d[2]=Math.random()*50-25;}const o=j*6;p[o]=c.x+d[0];p[o+1]=c.y-10+d[1];p[o+2]=c.z+d[2];p[o+3]=p[o]+.05;p[o+4]=p[o+1]+.8;p[o+5]=p[o+2];}rain.geometry.attributes.position.needsUpdate=true;}
 /* on n'affiche que les quartiers proches */
 const P=G.qualite.profil;chunks.forEach(q=>{const dx=Math.abs(q.cx-px),dz=Math.abs(q.cz-pz),portee=G.render.portee||600,loin=G.qualite.niveau==='high'?portee+120:portee*.7+60;q.group.visible=dx<loin&&dz<loin;
  const pres=Math.hypot(Math.max(dx-CH/2,0),Math.max(dz-CH/2,0))<P.mobilier;if(q.det)q.det.visible=pres;q.proche.visible=pres;if(q.autos)q.autos.visible=Math.hypot(Math.max(dx-CH/2,0),Math.max(dz-CH/2,0))<P.autos;});
 if((image++%6)===0||premier)detail(px,pz);}

/* image de la carte (nord en haut) */
let mapImg=null;
function mapImage(){if(mapImg)return mapImg;const S=1600,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');g.scale(S/SIZE,S/SIZE);
 const tracer=a=>{g.beginPath();for(const r of a){for(let i=0;i<r.length;i+=2)g[i?'lineTo':'moveTo'](r[i],r[i+1]);g.closePath();}},
  TON=[,'#767a4a','#eef0fa','#b9bccb','#d2cab8','#a9a78a','#5d7a3c','#6a6660','#2f6fb0'];
 g.fillStyle=TON[1];g.fillRect(0,0,SIZE,SIZE);
 for(const lot of CA.tuiles)for(const q of lot){tracer(q.anneaux);g.fillStyle=g.strokeStyle=TON[q.code];g.fill('evenodd');g.lineWidth=.8;g.stroke();}
 for(const b of boxes){if(!b.p)continue;tracer(b.p);g.fillStyle=b.tag==='monument'?'#b08a3e':'rgba(36,40,16,.5)';g.fill('evenodd');}
 return mapImg=c;}
return{SIZE,HALF,SIDE,init,update,isWater,eauBateau,district,DNAME,boxes,addBox,addPoly,dedans,near,ground,collide,clear,libre,sortir,haut,bas,ladders,nodes,adj,nearestNode,route,PLACES,sol:CA.sol,proche:CA.proche,PT:CA.PT,mapImage,Builder,mtx,col,canvas,
 get night(){return night},get weather(){return weather},setWeather(w){weather=w;weatherT=200;}};
})();

/* La ville : plan, collisions, maillages, ciel et météo. Unités = mètres. x vers l'est, z vers le sud. */
'use strict';
G.world=(()=>{
const T=THREE,SIZE=1600,HALF=8,SIDE=4.5;
const XS=[120,250,380,520,660,800,940,1080,1220,1360],ZS=[300,420,540,660,840,960,1080,1200,1320];
const inSea=(x,z)=>z>1462||(x>1478&&z>880)||x>1590||x<6;
const onRoadX=x=>XS.some(q=>Math.abs(q-x)<HALF+SIDE),onRoadZ=z=>ZS.some(q=>Math.abs(q-z)<HALF+SIDE);
const isWater=(x,z)=>inSea(x,z)||(z>728&&z<772&&!onRoadX(x));
function district(x,z){if(z<288)return'forest';if(z>1330)return'beach';if(x>1090&&z>790)return'port';if(x>1090)return'indus';if(x<515&&z<1200)return'quartier';if(x>515&&x<1090&&z<730)return'neon';return'mixte';}
const DNAME={forest:'Collines boisées',beach:'La Plage',port:'Le Port',indus:'Zone industrielle',quartier:'Le Quartier',neon:'Centre Néon',mixte:'Les Docks Neufs'};

/* ---------- collisions ---------- */
const boxes=[],CELL=40,grid=new Map(),ladders=[];
let silence=false;
function addBox(x0,z0,x1,z1,h,tag){if(silence)return null;const b={x0,z0,x1,z1,h,tag};boxes.push(b);for(let i=Math.floor(x0/CELL);i<=Math.floor(x1/CELL);i++)for(let j=Math.floor(z0/CELL);j<=Math.floor(z1/CELL);j++){const k=i*1000+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b);}return b;}
function near(x,z,r){const out=new Set();for(let i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++)for(let j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++){const l=grid.get(i*1000+j);if(l)for(const b of l)out.add(b);}return out;}
/* hauteur du sol sous un point, pour un corps dont les pieds sont à y */
function ground(x,z,y,r){let h=G.relief.H(x,z);const m=r||.25;for(const b of near(x,z,2))if(x>b.x0-m&&x<b.x1+m&&z>b.z0-m&&z<b.z1+m&&b.h<=y+.55&&b.h>h)h=b.h;return h;}
/* repousse un cercle hors des volumes plus hauts que y ; renvoie le volume touché */
function collide(o,r,y){let hit=null;for(const b of near(o.x,o.z,r+1)){if(b.h<=y+.55)continue;const qx=clamp(o.x,b.x0,b.x1),qz=clamp(o.z,b.z0,b.z1);let dx=o.x-qx,dz=o.z-qz,d=Math.hypot(dx,dz);
  if(d>=r)continue;if(d<1e-4){const l=o.x-b.x0,rr=b.x1-o.x,t=o.z-b.z0,u=b.z1-o.z,m=Math.min(l,rr,t,u);if(m===l)o.x=b.x0-r;else if(m===rr)o.x=b.x1+r;else if(m===t)o.z=b.z0-r;else o.z=b.z1+r;}
  else{o.x=qx+dx/d*r;o.z=qz+dz/d*r;}hit=b;}return hit;}
/* segment libre entre deux points à hauteur y */
function clear(ax,az,bx,bz,y){const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/1.5);for(let i=1;i<n;i++){const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n;for(const b of near(x,z,.1))if(x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&b.h>y)return false;}return true;}

/* ---------- graphe des rues ---------- */
const nodes=[],adj=[];
const nid=(i,j)=>j*XS.length+i;
ZS.forEach((z,j)=>XS.forEach((x,i)=>{nodes.push({x,z});adj.push([]);}));
const link=(a,b)=>{adj[a].push(b);adj[b].push(a);};
ZS.forEach((z,j)=>XS.forEach((x,i)=>{if(i+1<XS.length)link(nid(i,j),nid(i+1,j));if(j+1<ZS.length)link(nid(i,j),nid(i,j+1));}));
/* la route du nord monte dans les collines */
const north=nodes.length;nodes.push({x:660,z:130});adj.push([]);link(north,nid(4,0));
const nwest=nodes.length;nodes.push({x:250,z:130});adj.push([]);link(nwest,north);link(nwest,nid(1,0));
const nearestNode=(x,z)=>{let b=0,bd=1e18;nodes.forEach((n,i)=>{const d=(n.x-x)**2+(n.z-z)**2;if(d<bd){bd=d;b=i;}});return b;};
function route(ax,az,bx,bz){const s=nearestNode(ax,az),t=nearestNode(bx,bz),from=new Array(nodes.length).fill(-1),D=new Array(nodes.length).fill(1e12),done=new Set();D[t]=0;
 for(;;){let u=-1,best=1e12;for(let i=0;i<nodes.length;i++)if(!done.has(i)&&D[i]<best){best=D[i];u=i;}if(u<0||u===s)break;done.add(u);
  for(const v of adj[u]){const d=D[u]+Math.hypot(nodes[u].x-nodes[v].x,nodes[u].z-nodes[v].z);if(d<D[v]){D[v]=d;from[v]=u;}}}
 const out=[];for(let n=s;n>=0;n=from[n]){out.push(nodes[n]);if(n===t)break;}out.push({x:bx,z:bz});return out;}

/* ---------- plan : lieux nommés ---------- */
/* bloc (i,j) : entre XS[i],XS[i+1] et ZS[j],ZS[j+1]. side : façade donnant sur la rue ('s' sud, 'n', 'e', 'o') */
const PLACES={},reserved={};
function place(id,name,icon,i,j,opt){const o=opt||{},x0=XS[i]+HALF+SIDE,x1=XS[i+1]-HALF-SIDE,z0=ZS[j]+HALF+SIDE,z1=ZS[j+1]-HALF-SIDE,q=o.q||0;
 const w=(x1-x0)/2,d=(z1-z0)/2,lx=x0+(q%2)*w,lz=z0+(q>1?d:0),lot={x0:lx,z0:lz,x1:lx+w,z1:lz+d};
 const south=q>1,door={x:(lot.x0+lot.x1)/2,z:south?lot.z1+2.2:lot.z0-2.2};
 reserved[i+','+j+','+q]=Object.assign({id,name,icon},o);PLACES[id]={id,name,icon,x:door.x,z:door.z,lot,south,color:o.color||'#2f6bff'};}
/* quartier */
place('chezzo','Chez Zo','🏠',1,3,{q:0,kind:'house',color:'#ff7a45'});
place('studio','Studio rue Basse','🔑',0,2,{q:2,kind:'flats',color:'#19b37a'});
place('epicerie','Épicerie Mamie Lou','🛒',1,1,{q:1,kind:'shop',color:'#19b37a'});
place('basket','Terrain de basket','🏀',2,2,{q:2,kind:'court'});
place('armurerie','Armurerie « Le Cran »','🔫',0,4,{q:1,kind:'shop',color:'#8a2b2b'});
place('dart','Le Bar des Flèches','🎯',2,4,{q:3,kind:'shop',color:'#b8572b'});
/* centre néon */
place('pizza','Slice City','🍕',3,2,{q:2,kind:'shop',color:'#e8313f'});
place('banque','Banque Crédit Orbital','🏦',4,1,{q:3,kind:'tower',color:'#23c4d8'});
place('kross','Tour Kross','🕴️',5,0,{q:2,kind:'tower',color:'#8b5cf6'});
place('bijou','Bijouterie Éclat','💎',5,2,{q:1,kind:'shop',color:'#ffd166'});
place('musee','Musée Lumen','🏛️',4,0,{q:2,kind:'shop',color:'#e9e9ee'});
place('loft','Loft des Néons','🔑',3,0,{q:3,kind:'flats',color:'#19b37a'});
place('penthouse','Penthouse Zénith','🔑',6,1,{q:2,kind:'tower',color:'#ffd166'});
place('arcade','Arcade Pixel','🕹️',4,2,{q:2,kind:'shop',color:'#ff4fa3'});
place('club','Club Ultraviolet','🪩',6,2,{q:3,kind:'shop',color:'#8b5cf6'});
place('police','Commissariat','🚓',6,0,{q:2,kind:'flats',color:'#2f6bff'});
/* mixte */
place('hopital','Hôpital','🏥',4,5,{q:0,kind:'flats',color:'#f2f3f8'});
place('taxi','Jaune Express (taxis)','🚕',3,4,{q:1,kind:'shop',color:'#ffb000'});
place('zip','Zip! Livraisons','📦',5,4,{q:0,kind:'shop',color:'#19b37a'});
place('concess','Concession auto','🚘',5,6,{q:1,kind:'show',color:'#2f6bff'});
place('kebab','Kebab du canal','🥙',3,4,{q:0,kind:'shop',color:'#b8572b'});
place('qg','Le QG','🚩',2,6,{q:2,kind:'shop',color:'#e8313f'});
place('lot','Terrain à vendre','🏗️',4,6,{q:3,kind:'court'});
/* industrie, port, plage */
place('entrepot','Entrepôt 9','🏭',7,1,{q:2,kind:'hangar',color:'#8a8f9f'});
place('kart','Karting Turbo Piste','🏎️',8,2,{q:0,kind:'track'});
place('marina','Marina Marlin','⛵',8,6,{q:3,kind:'shop',color:'#23c4d8'});
place('contrebande','Le Ponton 13','🕶️',8,7,{q:3,kind:'hangar',color:'#444a5c'});
place('villa','Villa de la plage','🔑',1,7,{q:2,kind:'house',color:'#19b37a'});
/* départ, sur le trottoir de la gare routière */
PLACES.gare={id:'gare',name:'Gare routière',icon:'🚌',x:392.5,z:700,color:'#ffd166'};
PLACES.belvedere={id:'belvedere',name:'Le Belvédère',icon:'🌄',x:660,z:118,color:'#19b37a'};

/* ---------- construction des maillages ---------- */
function Builder(){this.p=[];this.n=[];this.c=[];this.u=[];}
const C=new Map();const col=h=>{let c=C.get(h);if(!c){c=new T.Color(h);C.set(h,c);}return c;};
Builder.prototype.quad=function(a,b,c,d,n,color,uv){const P=[a,b,c,a,c,d],U=uv?[uv[0],uv[1],uv[2],uv[0],uv[2],uv[3]]:null;for(let i=0;i<6;i++){this.p.push(P[i][0],P[i][1],P[i][2]);this.n.push(n[0],n[1],n[2]);this.c.push(color.r,color.g,color.b);this.u.push(U?U[i][0]:0,U?U[i][1]:0);}};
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
 const v=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(m);for(let i=0;i<t.p.length;i+=3){v.set(t.p[i],t.p[i+1],t.p[i+2]).applyMatrix4(m);this.p.push(v.x,v.y,v.z);v.set(t.n[i],t.n[i+1],t.n[i+2]).applyMatrix3(nm).normalize();this.n.push(v.x,v.y,v.z);this.c.push(color.r,color.g,color.b);this.u.push(0,0);}};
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
const U=Object.assign({uTex:{value:null},uNor:{value:null},uGT:{value:null},uGN:{value:null},uInt:{value:null},uLight:{value:null},uAO:{value:null},uHide:{value:null}},RU);
const LY={};G.tex.LAYERS.forEach((n,i)=>LY[n]=i);
function chunk(x,z){if(silence)return{cx:x,cz:z,b:{},w:{},m:{}};const k=Math.floor(x/CH)+','+Math.floor(z/CH);let c=chunks.get(k);if(!c){c={cx:(Math.floor(x/CH)+.5)*CH,cz:(Math.floor(z/CH)+.5)*CH,b:{},w:{},m:{}};chunks.set(k,c);}return c;}
/* un seul maillage « ville » par quartier : couche de texture, graine, lueur et occlusion par sommet */
function City(){Builder.call(this);this.i=[];this.k=[];}
City.prototype=Object.create(Builder.prototype);
City.prototype.face=function(a,b,c,d,n,color,uv,layer,seed,glow,ao){const A=ao||[1,1,1,1],O=[0,1,2,0,2,3];this.quad(a,b,c,d,n,color,uv);for(const k of O){this.i.push(layer,seed,glow,A[k]);this.k.push(curK);}};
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
   travee=(k,L)=>{if(curB&&curK)for(let f=0;f<nf;f++)curB.bays.push({L,x:ax+tx*k*bw,y:y0+f*fh,z:az+tz*k*bw,tx,tz,nx:n[0],nz:n[2],bw,fh,k,f,color,seed:sd,a0:ao?lerp(ao,1,f/nf):1,a1:ao?lerp(ao,1,(f+1)/nf):1});};
  /* les tours n'ont pas de module en relief : leurs murs restent affichés de près */
  curK=curB&&layer!==LY.plain&&layer!==LY.tverre&&layer!==LY.tpierre&&layer!==LY.tbande?curB.id:0;
  if(fn)for(let k=0;k<nb;k++){const L=layer(k,sd);quad(k,k+1,L);travee(k,L);}
  else{quad(0,nb,layer);for(let k=0;k<nb;k++)travee(k,layer);}
  curK=0;};
 if(pts)for(let i=0;i<pts.length;i++){const[ax,az]=pts[i],[bx,bz]=pts[(i+1)%pts.length],l=Math.hypot(bx-ax,bz-az)||1;side(ax,az,bx,bz,[-(bz-az)/l,0,(bx-ax)/l]);}
 else{side(x0,z1,x1,z1,[0,0,1]);side(x1,z0,x0,z0,[0,0,-1]);side(x1,z1,x1,z0,[1,0,0]);side(x0,z0,x0,z1,[-1,0,0]);}}
/* devanture d'une travée : boutique verte, boutique rouge ou rideau baissé */
const devanture=(k,seed)=>{const r=Math.abs(Math.sin(seed*91.7+k*12.9898)*43758.5453)%1;return r<.46?LY.shop:r<.84?LY.shop2:LY.shutter;};
const AWN=['#a8403a','#2f5d8a','#2f7a55','#b9842f','#6a4a86','#3b3f4a'];
/* enveloppe d'un bâtiment, selon la demande de building() */
function shell(c,x0,y0,z0,x1,y1,z1,color,kind,tile){const b=cityOf(c,'city'),d=cityOf(c,'det'),seed=((x0*.137+z0*.071)%1+1)%1,h=y1-y0;
 if(kind==='glass'){if(y0===0&&y1<=6){walls(b,x0,z0,x1,z1,0,y1,soft(color,.55),LY.lobby,3.4,y1,seed,.8);b.face([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],col('#8a8d94'),[[0,0],[6,0],[6,6],[0,6]],LY.gravel,0,0);}
   else{walls(b,x0,z0,x1,z1,y0,y1,soft(color,.55),LY.glass,3,3.4,seed,.85);if(y0>0)for(const x of[x0,x1])for(const z of[z0,z1])cbox(b,x-.35,y0,z-.35,x+.35,y1+1.4,z+.35,soft(color,.7),{});}return;}
 if(kind==='indus'){walls(b,x0,z0,x1,z1,0,y1,soft(color,.35),LY.indus,6,y1,seed,.7);return;}
 const cc=soft(color,.12);
 if(tile===7){walls(b,x0,z0,x1,z1,0,y1,cc,seed<.5?LY.home:LY.home2,3,2.8,seed,.8);for(const x of[x0,x1])for(const z of[z0,z1])cbox(b,x-.12,0,z-.12,x+.12,y1,z+.12,col('#d9d4c9'),{ao:.7});return;}
 const style=[LY.home,LY.stone,LY.brick,LY.office,LY.home2,LY.stone][Math.floor(seed*97)%6],gh=Math.min(3.6,h),wc=cc;
 walls(b,x0,z0,x1,z1,0,gh,soft(cc,.3),devanture,4.2,gh,seed,.8);
 if(h>gh+1.5)walls(b,x0,z0,x1,z1,gh,h,wc,style,3.1,3.1,seed,.94);
 cbox(b,x0-.14,gh-.1,z0-.14,x1+.14,gh+.12,z1+.14,col('#cfcac0'),{});if(h>8)cbox(b,x0-.32,h-.34,z0-.32,x1+.32,h-.06,z1+.32,col('#d8d2c6'),{});
 /* stores des boutiques */
 const R=rng(Math.floor(seed*7919)+11);
 for(const[ax,az,bx,bz,nx,nz]of[[x0,z1,x1,z1,0,1],[x1,z0,x0,z0,0,-1],[x1,z1,x1,z0,1,0],[x0,z0,x0,z1,-1,0]]){const len=Math.hypot(bx-ax,bz-az),nb=Math.max(1,Math.round(len/4.2)),bw=len/nb,tx=(bx-ax)/len,tz=(bz-az)/len;
  for(let k=0;k<nb;k++){if(R()>.34||devanture(k,seed+nx*.31+nz*.17)===LY.shutter)continue;const u0=k*bw+.15,u1=(k+1)*bw-.15,ac=col(AWN[R()*AWN.length|0]),y=gh-.7,p=[ax+tx*u0,az+tz*u0],q=[ax+tx*u1,az+tz*u1],uv=[[0,0],[1,0],[1,1],[0,1]],n=[nx*.5,.86,nz*.5];
   d.face([p[0]+nx*1,y-.45,p[1]+nz*1],[q[0]+nx*1,y-.45,q[1]+nz*1],[q[0],y+.2,q[1]],[p[0],y+.2,p[1]],n,ac,uv,0,0,0);d.face([p[0]+nx*1,y-.68,p[1]+nz*1],[q[0]+nx*1,y-.68,q[1]+nz*1],[q[0]+nx*1,y-.45,q[1]+nz*1],[p[0]+nx*1,y-.45,p[1]+nz*1],[nx,0,nz],soft(ac,.2),uv,0,0,0);}}}
/* ce que renvoie B(x,z,genre) : même vocabulaire qu'avant, rangé dans les maillages fusionnés */
/* couleur d'origine -> [teinte qui multiplie la photo, matière : 0 asphalte, 1 dalles, 2 herbe, 3 sable, 5 béton] */
const GROUND={'#8d93a6':['#e4e4e8',0],'#4f9a48':['#d9e6c8',2],'#6fae52':['#eef2dc',2],'#79a860':['#e8eada',2],'#eed39a':['#ffe6b4',3],'#565e7a':['#d4d6dc',1],'#8b8f9c':['#e0e0e2',5],'#7d7f88':['#c9c8c4',5],
 '#c2603e':['#ff9a70',5],'#3c4152':['#b4b8c4',0],'#e6d2a8':['#fff0d2',1],'#777f9c':['#dcdfe8',1],'#b9bcc4':['#dcd9d3',1]};
function wrapper(c,kind){
 if(kind==='ground'||kind==='side'||kind==='mark'){const b=c.b.gnd||(c.b.gnd=Object.assign(new Builder(),{s:[]}));
  return{flat(x0,z0,x1,z1,y,color){let cc=color,sf=4;if(kind!=='mark'){const m=GROUND['#'+color.getHexString()];if(m){cc=col(m[0]);sf=m[1];}else{cc=col('#ffffff');sf=0;}}else y=Math.max(y,.04);
    b.flat(x0,z0,x1,z1,y,cc);for(let i=0;i<6;i++)b.s.push(sf);if(sf===2)herbeRects.push([x0,z0,x1,z1,y]);},
   /* collines boisées et plage : une grille qui suit les bosses (relief.js) */
   relief(x0,z0,x1,z1,color){const m=GROUND['#'+color.getHexString()],cc=col(m[0]),H=G.relief.H,pas={low:8,mid:5,high:3.6}[G.qualite.niveau]||5,nx=Math.max(1,Math.ceil((x1-x0)/pas)),nz=Math.max(1,Math.ceil((z1-z0)/pas)),dx=(x1-x0)/nx,dz=(z1-z0)/nz;
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=x0+i*dx,c=a+dx,e=z0+j*dz,f=e+dz;b.quad([a,H(a,f),f],[c,H(c,f),f],[c,H(c,e),e],[a,H(a,e),e],[0,1,0],cc);
     for(let k=b.p.length-18;k<b.p.length;k+=3){const x=b.p[k],z=b.p[k+2],gx=(H(x+1.2,z)-H(x-1.2,z))/2.4,gz=(H(x,z+1.2)-H(x,z-1.2))/2.4,l=Math.hypot(gx,1,gz);b.n[k]=-gx/l;b.n[k+1]=1/l;b.n[k+2]=-gz/l;}
     for(let k=0;k<6;k++)b.s.push(m[1]);}},
   quad(P,n,color,sf){color=col('#ffffff');if(sf===4)sf=6;b.quad(P[0],P[1],P[2],P[3],n,color);for(let i=0;i<6;i++)b.s.push(sf);}};}
 if(kind==='glass'||kind==='home'||kind==='indus')return{box(x0,y0,z0,x1,y1,z1,color,tile){shell(c,x0,y0,z0,x1,y1,z1,color,kind,tile);}};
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
  sh.fragmentShader='precision highp sampler2DArray;uniform float uNight,uWet,uTime,uReflK;uniform sampler2D uLight;varying vec3 vW;varying vec3 vN;\n'+NOISE_GLSL+o.fs+G.render.SKY_GLSL+f;};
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
  totalEmissiveRadiance+=diffuseColor.rgb*uNight*(vec3(.05,.065,.12)+vec3(.2,.13,.08)*exp(-max(0.,vW.y)/11.))*(1.-step(.5,vI.z));
  totalEmissiveRadiance+=diffuseColor.rgb*texture2D(uLight,vW.xz/1600.).rgb*uNight*2.6*(1.-smoothstep(1.5,7.5,vW.y));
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
  vec4 t=texture(uGT,vec3(g,lay)),nr=texture(uGN,vec3(g,lay));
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
   diffuseColor.rgb*=.56*(.86+.3*vn(vW.xz*.19+5.));
   vec2 pc=floor(vW.xz/vec2(2.3,3.7)+vec2(vn(vW.xz*.05)*2.));diffuseColor.rgb*=1.-.22*step(.91,h21(pc+2.));
   float fis=abs(fbm3(vW.xz*.55+vec2(vn(vW.xz*3.)*.25))-.5);joint=(1.-smoothstep(.003,.003+px*.6,fis))*smoothstep(.45,.6,vn(vW.xz*.13+4.));diffuseColor.rgb*=1.-.45*joint;}
  if((s>.5&&s<1.5)||(s>7.5)){ /* grandes dalles de pierre (trottoir) ou pavés (centre ancien) */
   bool pave=s>7.5;vec2 r=dalle(vW.xz,pave?vec2(.34,.22):vec2(1.22,.92),pave?.5:.37,pente);tir=r.y;
   float jw=pave?.012:.011;joint=1.-smoothstep(jw,jw+px,r.x);
   vec3 moy=textureLod(uGT,vec3(g,lay),7.).rgb;float gris=dot(moy,vec3(.33));
   diffuseColor.rgb=mix(vec3(gris),mix(moy,t.rgb,.75),.55)*(pave?vec3(.64,.65,.68):vec3(.74,.79,.88))*(.8+.36*tir)*(.84+.3*big);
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
  wn=normalize(wn);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`],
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
function waterMat(){const m=new T.ShaderMaterial({fog:true,uniforms:Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog),{uN:{value:G.tex.water()},uTime:RU.uTime,uSunD:RU.uSunD,uSunC:RU.uSunC,uNight:RU.uNight,uSkyA:RU.uSkyA,uSkyB:RU.uSkyB,uSkyK:RU.uSkyK,uSkyRot:RU.uSkyRot,uDore:RU.uDore,uSoleil:RU.uSoleil,uSkyTint:RU.uSkyTint,uHor:RU.uHor,uEau:RU.uEau,uEauM:RU.uEauM,uEauK:RU.uEauK}),
 vertexShader:'varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){vW=(modelMatrix*vec4(position,1.)).xyz;vec4 mvPosition=viewMatrix*vec4(vW,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
 fragmentShader:`uniform sampler2D uN;uniform float uTime,uNight,uEauK;uniform sampler2D uEau;uniform mat4 uEauM;uniform vec3 uSunD,uSunC;varying vec3 vW;
 ${G.render.SKY_GLSL}
 #include <fog_pars_fragment>
 void main(){vec2 p=vW.xz;float uT=uTime;
  vec4 a=texture2D(uN,p/23.+uT*vec2(.021,.013)),b=texture2D(uN,p/9.3+uT*vec2(-.027,.019)),c=texture2D(uN,p/71.-uT*vec2(.006,.004)),e=texture2D(uN,p/3.1+uT*vec2(.043,-.031));
  vec2 g=(a.rg-.5)*.62+(b.rg-.5)*.48+(c.rg-.5)*.75+(e.rg-.5)*.24;vec3 n=normalize(vec3(-g.x,1.,-g.y)),V=normalize(cameraPosition-vW),r=reflect(-V,n);r.y=abs(r.y)+.01;
  float f=.02+.98*pow(1.-clamp(dot(n,V),0.,1.),5.);
  /* distance à la côte */
  float dc=1e3;if(p.y>1461.&&p.x<1478.)dc=p.y-1462.;if(p.y>727.&&p.y<773.&&p.x>5.&&p.x<1479.)dc=min(p.y-728.,772.-p.y);
  if(p.x<7.&&p.y>0.&&p.y<1462.)dc=min(dc,6.-p.x);if(p.x>1477.&&p.y>879.&&p.y<1462.)dc=min(dc,p.x-1478.);if(p.x>1589.&&p.y<881.)dc=min(dc,p.x-1590.);dc=max(dc,0.);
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
 for(const b of shadowBoxes)soft2('rgba(255,0,0,.9)',3.5,()=>a.rect((b.x0-.7)*k,(b.z0-.7)*k,(b.x1-b.x0+1.4)*k,(b.z1-b.z0+1.4)*k));
 for(const t of trunks)soft2('rgba(255,0,0,.55)',2,()=>a.arc(t.x*k,t.z*k,1.7*t.s*k,0,6.3));
 if(!P.ombre)for(const b of shadowBoxes){const h=Math.min(30,b.h),dx=h*.5,dz=-h*.35;soft2('rgba(255,0,0,.7)',2.5,()=>{[[b.x0,b.z1],[b.x0,b.z0],[b.x0+dx,b.z0+dz],[b.x1+dx,b.z0+dz],[b.x1+dx,b.z1+dz],[b.x1,b.z1]].forEach((p,i)=>a[i?'lineTo':'moveTo'](p[0]*k,p[1]*k));});}
 const tx=c=>{const t=new T.CanvasTexture(c);t.flipY=false;return t;};U.uLight.value=tx(lc);U.uAO.value=tx(ac);}
/* toutes les enseignes : une seule image et un seul maillage */
function buildSigns(){const cells=new Map();for(const s of signs){const k=s.text+'|'+s.color;if(!cells.has(s.text))cells.set(s.text,{i:cells.size,color:s.color,text:s.text});s.cell=cells.get(s.text);}
 const tex=canvas(2048,2048,g=>{for(const c of cells.values()){g.save();g.translate((c.i%4)*512,Math.floor(c.i/4)*128);g.fillStyle='#15151a';g.fillRect(0,0,512,128);g.strokeStyle='#3a3b42';g.lineWidth=8;g.strokeRect(4,4,504,120);
   g.font='700 68px "Trebuchet MS",system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.shadowColor=c.color;g.shadowBlur=26;g.fillStyle=c.color;g.fillText(c.text,256,68,460);g.shadowBlur=8;g.fillText(c.text,256,68,460);g.shadowBlur=0;g.globalAlpha=.55;g.fillStyle='#fff';g.fillText(c.text,256,68,460);g.restore();}});
 tex.anisotropy=8;
 const b=new Builder(),white=col('#ffffff');for(const s of signs){const c=s.cell,u0=(c.i%4)/4,u1=u0+.25,v1=1-Math.floor(c.i/4)/16,v0=v1-1/16,cs=Math.cos(s.ry),sn=Math.sin(s.ry),hw=s.w/2,hh=s.w/8,
   P=(a,dy)=>[s.x+cs*a,s.y+dy,s.z-sn*a];b.quad(P(-hw,-hh),P(hw,-hh),P(hw,hh),P(-hw,hh),[sn,0,cs],white,[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]);}
 signMat=new T.MeshBasicMaterial({map:tex});scene.add(new T.Mesh(b.build(),signMat));}

function sign(x,y,z,ry,w,text,color){signs.push({x,y,z,ry,w,text,color});}

const HOUSE_C=['#e6dcc6','#d8c09a','#c99f86','#e8e4da','#bdb4a4','#d9b49c','#b4bdb6','#dcc39b','#a98f80','#cfd3d6'],ROOF_C=['#e8d8cc','#d8c0b0','#b9a9a4','#c8bcae','#f0e0d0'];
const TOWER_C=['#aac4ee','#c9b3ff','#9fe0e8','#ffc2e0','#b8c2d8','#8fa8d8'],NEON=['#ff2fa0','#23e6ff','#ffd166','#8cff70','#b56bff','#ff6a3d'];
const WORDS=['NOVA','SUSHI 24','CYBERIA','ÉLEC+','MIAM','ZÉRO','HOLO','RAMEN','PIXEL','WATT','ORBITAL','LUNE BLEUE','KAIZO','NYX','PICO','BRUMO','SPHÈRE','TOKI'];

/* maillages à part : mobilier (atlas), feuillages et arbres lointains (images détourées) */
const lot0=()=>({p:[],n:[],u:[],c:[],i:[]});
const lot=(c,key)=>c.m[key]||(c.m[key]=lot0());
/* ajoute un modèle du kit, tourné de ry, à l'échelle s */
function pose(c,key,mesh,x,y,z,s,ry,color,dome){if(!mesh)return;const L=lot(c,key),cs=Math.cos(ry),sn=Math.sin(ry),n0=L.p.length/3,P=mesh.p,N=mesh.n;
 for(let i=0;i<P.length;i+=3){const px=P[i]*s,py=P[i+1]*s,pz=P[i+2]*s;L.p.push(x+px*cs+pz*sn,y+py,z-px*sn+pz*cs);
  let nx=N[i],ny=N[i+1],nz=N[i+2];if(dome){const ax=P[i],ay=P[i+1]-3.4,az=P[i+2],l=Math.hypot(ax,ay,az)||1,bx=ax/l,by=ay/l+.35,bz=az/l,m=Math.hypot(bx,by,bz)||1;nx=bx/m;ny=by/m;nz=bz/m;}
  L.n.push(nx*cs+nz*sn,ny,-nx*sn+nz*cs);L.c.push(color.r,color.g,color.b);}
 for(let i=0;i<mesh.u.length;i++)L.u.push(mesh.u[i]);for(const i of mesh.i)L.i.push(n0+i);}
/* deux photos d'arbre croisées : pour la forêt, vue de loin */
function croix(c,x,z,s,color,a){const L=lot(c,'loin'),h=7.6*s,w=h*.66/2;for(let k=0;k<2;k++){const an=a+k*1.571,dx=Math.cos(an)*w,dz=Math.sin(an)*w,n0=L.p.length/3;
  for(const[u,v]of[[0,0],[1,0],[1,1],[0,1]]){const e=u*2-1;L.p.push(x+dx*e,v*h-.15,z+dz*e);L.n.push(-Math.sin(an)*.35+Math.cos(an)*e*.5,.8,Math.cos(an)*.35+Math.sin(an)*e*.5);L.c.push(color.r,color.g,color.b);L.u.push(u,v);}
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
function tree(x,z,s,type,R){const b=B(x,z,'plain'),c=chunk(x,z);trunks.push({x,z,s});if(type==='palm'){for(let i=0;i<4;i++)b.geo(GEO.cyl,mtx(x+i*i*.08*s,(1+i*1.7)*s,z,(.5-i*.06)*s,1.8*s,(.5-i*.06)*s),col(i%2?'#a9764a':'#8f5f3a'));
  pose(c,'palme',palmier(),x+1.3*s,7.35*s,z,s,(x*7.3+z)%6.283,col('#ffffff'));b.geo(GEO.ico,mtx(x+1.3*s,7.3*s,z,.8*s,.8*s,.8*s),col('#6a4424'));}
 else{const pine=type==='pine',t=pine?['#8fb0a0','#a0bca8','#86a496'][Math.floor(R()*3)]:['#ffffff','#e6f0c8','#d8e8d8','#f4ecc0'][Math.floor(R()*(R()<.12?4:3))],a=R()*6.283,kit=G.assets.kit;
  if(!pine&&z>=292&&x>=108&&x<=1380&&G.bati.pret){if(!silence)G.bati.objet('platane',x,z,{y:0,ry:a,s:s*1.06,c:t});}
  else if(!kit||z<292||x<108||x>1380)croix(c,x,z,s*(pine?1.12:1.05),col(t),a);
  else{pose(c,'mob',kit.a_tronc,x,0,z,s*1.08,a,col('#ffffff'));pose(c,'veg',kit.a_feuilles,x,0,z,s*1.08,a,col(t),true);}}
 addBox(x-.3,z-.3,x+.3,z+.3,4);}
/* mobilier de rue : posé contre les façades et au pied des lampadaires (sans collision) */
const Rm=rng(9137);
function meuble(nom,x,z,ry,s){const k=G.assets.kit;if(k&&!G.rue.reserve(x,z))pose(chunk(x,z),'mob',k['m_'+nom],x,.06,z,s||1,ry,col('#ffffff'));}
function meubles(ix0,iz0,ix1,iz1){const NOMS=['painted_wooden_bench','metal_trash_can','utility_box_02','planter_box_01','planter_box_01','fire_hydrant'];
 for(const[ax,az,dx,dz,ry]of[[ix0,iz0+.45,1,0,Math.PI],[ix0,iz1-.45,1,0,0],[ix0+.45,iz0,0,1,-Math.PI/2],[ix1-.45,iz0,0,1,Math.PI/2]]){const len=dx?ix1-ix0:iz1-iz0;
  for(let u=5+Rm()*9;u<len-4;u+=13+Rm()*19)meuble(NOMS[Rm()*NOMS.length|0],ax+dx*u,az+dz*u,ry+(Rm()-.5)*.15);}}

let GEO;
/* ---------- tours : socle vitré, fût en retraits successifs, couronnement et toiture encombrée ----------
   Trois familles (mur-rideau, pierre à trumeaux, bandeaux blancs). Leur dessin vient d'un tirage à part,
   pour ne rien changer au plan de la ville ; l'emprise au sol et la collision restent celles d'avant. */
const octo=(x0,z0,x1,z1,c)=>c>0?[[x0+c,z1],[x1-c,z1],[x1,z1-c],[x1,z0+c],[x1-c,z0],[x0+c,z0],[x0,z0+c],[x0,z1-c]]:[[x0,z1],[x1,z1],[x1,z0],[x0,z0]];
/* dalle horizontale sur un contour convexe, tournée vers le haut */
function dalle(b,pts,y,color,layer){let cx=0,cz=0;for(const p of pts){cx+=p[0]/pts.length;cz+=p[1]/pts.length;}
 for(let i=0;i<pts.length;i++){const a=pts[i],c=pts[(i+1)%pts.length];b.face([cx,y,cz],[a[0],y,a[1]],[c[0],y,c[1]],[cx,y,cz],[0,1,0],color,[[cx/6,cz/6],[a[0]/6,a[1]/6],[c[0]/6,c[1]/6],[cx/6,cz/6]],layer,0,0);}}
/* corniche : bandeau débordant sur le contour, avec son dessus et son dessous */
function corniche(b,pts,y,h,out,color){let cx=0,cz=0;for(const p of pts){cx+=p[0]/pts.length;cz+=p[1]/pts.length;}
 const e=pts.map(([x,z])=>[x+Math.sign(x-cx)*out,z+Math.sign(z-cz)*out]);
 walls(b,0,0,0,0,y,y+h,color,LY.plain,3,3,.5,0,e);dalle(b,e,y+h,color,LY.plain);
 for(let i=0;i<e.length;i++){const j=(i+1)%e.length;b.face([pts[i][0],y,pts[i][1]],[e[i][0],y,e[i][1]],[e[j][0],y,e[j][1]],[pts[j][0],y,pts[j][1]],[0,-1,0],color,[[0,0],[1,0],[1,1],[0,1]],LY.plain,0,0);}}
function tour(x0,z0,x1,z1,h,base,nc,nc2){const c=chunk((x0+x1)/2,(z0+z1)/2),b=cityOf(c,'city'),S=rng(Math.floor(x0*31+z0*17)+5),seed=S(),
  mx=(x0+x1)/2,mz=(z0+z1)/2,w=x1-x0,d=z1-z0,type=S()*3|0,petit=Math.min(w,d),
  TEINTES=[['#9fc0e6','#8fd0cf','#b9c6d8','#c7ae8c','#7f9fd0'],['#d8ccb4','#c2a48a','#b7b4ac','#e6dfd0','#a88f7c'],['#e8e4da','#d9d3c4','#cfd6dd','#e2d2c0','#f0ede6']][type],
  cc=col(TEINTES[S()*TEINTES.length|0]),layer=[LY.tverre,LY.tpierre,LY.tbande][type],trim=col(['#9aa3ad','#d8d0c0','#e9e6de'][type]),sombre=col('#3c4048'),metal=col('#8d929a');
 /* socle : hall vitré, auvent, toiture-terrasse */
 walls(b,x0,z0,x1,z1,0,base,soft(cc,.5),LY.lobby,3.4,base,seed,.78);
 corniche(b,octo(x0,z0,x1,z1,0),base-.15,.55,.3,trim);dalle(b,octo(x0,z0,x1,z1,0),base+.4,col('#8a8d90'),LY.gravel);
 for(const[px,pz,ex,ez]of[[mx,z1+.6,2.6,.7],[mx,z0-.6,2.6,.7]])cbox(b,px-ex,3.55,pz-ez,px+ex,3.75,pz+ez,sombre,{});
 /* fût : un à trois volumes de plus en plus étroits */
 const i0=1.6,pas=Math.min(1.7,(petit/2-i0-3.2)/2),n=pas>.5?(h>62?3:h>44?2:1):1,chan=S()<.5?Math.min(3.2,petit*.13):0,
  cuts=n===3?[base+.4,h*(.52+S()*.1),h*(.8+S()*.07),h]:n===2?[base+.4,h*(.62+S()*.16),h]:[base+.4,h];
 let pts,ix0,iz0,ix1,iz1;
 for(let k=0;k<n;k++){const e=i0+pas*k,y0=cuts[k],y1=cuts[k+1];ix0=x0+e;iz0=z0+e*(1+(type===1?0:S()*.25));ix1=x1-e;iz1=z1-e;
  pts=octo(ix0,iz0,ix1,iz1,chan&&Math.min(ix1-ix0,iz1-iz0)>chan*3?chan:0);
  walls(b,0,0,0,0,y0,y1,cc,layer,3.1,3.4,seed+k*.19,k?.96:.86,pts);
  corniche(b,pts,y1-.3,k===n-1?.5:.75,type===1?.45:.22,trim);dalle(b,pts,y1+(k===n-1?.2:.45),col('#777a7e'),LY.gravel);
  if(type===1&&!chan)for(const x of[ix0,ix1])for(const z of[iz0,iz1])cbox(b,x-.45,y0,z-.45,x+.45,y1+.9,z+.45,soft(cc,.3),{ao:.85});}
 /* couronnement */
 const iw=ix1-ix0,id=iz1-iz0,cx=(ix0+ix1)/2,cz=(iz0+iz1)/2;
 if(type===0){ /* lames verticales ajourées et cadre métallique */
  for(let i=0;i<pts.length;i++){const[ax,az]=pts[i],[bx,bz]=pts[(i+1)%pts.length],l=Math.hypot(bx-ax,bz-az),m=Math.max(1,Math.round(l/1.55));for(let k=0;k<m;k++){const x=ax+(bx-ax)*k/m,z=az+(bz-az)*k/m;cbox(b,x-.09,h+.2,z-.09,x+.09,h+3.4,z+.09,metal,{});}}
  corniche(b,pts,h+3.4,.28,.14,metal);}
 else if(type===1){ /* attique en retrait et flèche */
  const at=octo(ix0+1.3,iz0+1.3,ix1-1.3,iz1-1.3,0);walls(b,0,0,0,0,h+.2,h+3.6,cc,LY.tpierre,3.1,3.4,seed+.5,.9,at);corniche(b,at,h+3.6,.5,.5,trim);dalle(b,at,h+4.3,col('#777a7e'),LY.gravel);
  cbox(b,cx-1.2,h+3.6,cz-1.2,cx+1.2,h+6.4,cz+1.2,soft(cc,.3),{});cbox(b,cx-.22,h+6.4,cz-.22,cx+.22,h+11.5,cz+.22,metal,{});}
 else{ /* garde-corps plein et édicule débordant */
  corniche(b,pts,h+.2,.9,.05,trim);cbox(b,cx-iw*.28,h+.2,cz-id*.28,cx+iw*.18,h+3.2,cz+id*.14,soft(cc,.4),{});cbox(b,cx-iw*.32,h+3.2,cz-id*.32,cx+iw*.22,h+3.45,cz+id*.18,sombre,{});}
 /* toiture : climatiseurs, réservoir, antenne et son feu rouge */
 const toit=type===1?h+4.3:h+.3;
 for(let k=0;k<4;k++){const ax=cx+(S()-.5)*(iw-3.6),az=cz+(S()-.5)*(id-3.6),sx=.5+S()*.7,sz=.4+S()*.5;if(type===1&&(Math.abs(ax-cx)<2.4&&Math.abs(az-cz)<2.4))continue;cbox(b,ax-sx,toit,az-sz,ax+sx,toit+.7+S()*.5,az+sz,metal,{});}
 if(type!==1){const g=B(mx,mz,'plain'),ax=cx+iw*.22,az=cz-id*.24;g.geo(GEO.cyl14,mtx(ax,toit+2.1,az,2.3,2.2,2.3),col('#9b8f7c'));g.geo(GEO.cone,mtx(ax,toit+3.55,az,2.5,.7,2.5),col('#5b5f66'));for(const[u,v]of[[-.8,-.8],[.8,-.8],[-.8,.8],[.8,.8]])cbox(b,ax+u-.07,toit,az+v-.07,ax+u+.07,toit+1,az+v+.07,sombre,{});}
 const ht=type===1?h+11.5:toit+5+S()*3,ax=type===1?cx:cx-iw*.22,az=type===1?cz:cz+id*.2;if(type!==1)cbox(b,ax-.07,toit,az-.07,ax+.07,ht,az+.07,metal,{});
 cbox(b,ax-.16,ht,az-.16,ax+.16,ht+.32,az+.16,col('#ff3524'),{glow:2});
 /* la signature néon de la ville : filet au socle, liseré au sommet, parfois une arête */
 const neon=B(mx,mz,'neon');neon.box(x0-.33,base-.02,z0-.33,x1+.33,base+.08,z1+.33,nc2,0,false);
 if(S()<.65)for(let i=0;i<pts.length;i++){const[ax,az]=pts[i],[bx,bz]=pts[(i+1)%pts.length],l=Math.hypot(bx-ax,bz-az),nx=-(bz-az)/l*.3,nz=(bx-ax)/l*.3,y=h-.62;
  b.face([ax+nx,y,az+nz],[bx+nx,y,bz+nz],[bx+nx,y+.16,bz+nz],[ax+nx,y+.16,az+nz],[nx*3.33,0,nz*3.33],nc,[[0,0],[1,0],[1,1],[0,1]],0,0,1);}
 if(S()<.4){const p=pts[S()*pts.length|0];neon.box(p[0]-.14,base+.4,p[1]-.14,p[0]+.14,h-.4,p[1]+.14,nc);}
}
/* construit « pour rien » : les tirages au sort restent les mêmes, rien n'est posé (la rue de référence prend la place) */
function muet(){const n=[ladders.length,trunks.length,builds.length,lampPts.length,signs.length];silence=true;return()=>{ladders.length=n[0];trunks.length=n[1];builds.length=n[2];lampPts.length=n[3];signs.length=n[4];silence=false;};}
function building(lot,kind,colorOverride,R){curB={id:builds.length+1,x0:lot.x0,z0:lot.z0,x1:lot.x1,z1:lot.z1,bays:[],mesh:null};builds.push(curB);
 /* devant les commerces et les immeubles : un parvis dallé jusqu'au trottoir (les maisons gardent leur jardin) */
 if(kind==='shop'||kind==='flats'||kind==='tower'){herbeNon.push([lot.x0,lot.z0,lot.x1,lot.z1]);B((lot.x0+lot.x1)/2,(lot.z0+lot.z1)/2,'side').flat(lot.x0,lot.z0,lot.x1,lot.z1,.062,col('#b9bcc4'),4);}
 const h=shape(lot,kind,colorOverride,R);curB=null;return h;}
/* ---------- silhouettes : toits encombrés, combles, oriels, balcons, tourelles d'angle.
   Tirage à part (le plan de la ville ne bouge pas) ; rien ne change au sol ni dans les collisions. ---------- */
const BRIQUES=['#8d5443','#a0624a','#7a4a3c'],ZINC=['#8b949c','#6f7780','#9aa0a4','#7c6a62'];
function cheminee(p,x,y,z,S){const br=col(BRIQUES[S()*3|0]),w=.35+S()*.45,hh=.9+S()*1.1;p.box(x-w,y,z-.28,x+w,y+hh,z+.28,br);p.box(x-w-.08,y+hh,z-.36,x+w+.08,y+hh+.12,z+.36,col('#b9b2a6'));
 for(let k=-1;k<=1;k++)if(Math.abs(k*.3)<w)p.geo(GEO.cyl,mtx(x+k*.3,y+hh+.36,z,.22,.5,.22),col('#b8663f'));}
function toiture(x0,z0,x1,z1,h,S,plat,style){const mx=(x0+x1)/2,mz=(z0+z1)/2,w=x1-x0,d=z1-z0,p=B(mx,mz,'plain'),pierre=col('#d5d0c6'),metal=col('#8d929a'),sombre=col('#353941');
 const comble=!plat&&style!=='moderne'&&S()<.62;
 if(comble){ /* combles brisés en zinc, avec leurs lucarnes */
  const zc=col(ZINC[S()*ZINC.length|0]),a=.15,e=Math.min(1.5,w*.14),hc=2.2+S()*.9,y=h+.3,P=[[x0+a,y,z1-a],[x1-a,y,z1-a],[x1-a,y,z0+a],[x0+a,y,z0+a]],Q=[[x0+a+e,y+hc,z1-a-e],[x1-a-e,y+hc,z1-a-e],[x1-a-e,y+hc,z0+a+e],[x0+a+e,y+hc,z0+a+e]],
   N=[[0,.55,.83],[.83,.55,0],[0,.55,-.83],[-.83,.55,0]];
  for(let k=0;k<4;k++){const j=(k+1)%4;p.quad(P[k],P[j],Q[j],Q[k],N[k],zc,LY.tiles);}
  p.quad(Q[0],Q[1],Q[2],Q[3],[0,1,0],col('#777a7e'),LY.gravel);
  for(const[k,nx,nz]of[[0,0,1],[1,1,0],[2,0,-1],[3,-1,0]]){const A=P[k],Bb=P[(k+1)%4],l=Math.hypot(Bb[0]-A[0],Bb[2]-A[2]),n=Math.max(1,Math.floor((l-2)/3.4));
   for(let i=0;i<n;i++){const t=(i+.5)/n,x=A[0]+(Bb[0]-A[0])*t-nx*.55,z=A[2]+(Bb[2]-A[2])*t-nz*.55,tx=Math.abs(nz),tz=Math.abs(nx);
    p.box(x-.6*tx-.45*(1-tx),y+.25,z-.6*tz-.45*(1-tz),x+.6*tx+.45*(1-tx),y+1.6,z+.6*tz+.45*(1-tz),pierre);
    p.box(x+nx*.46-.38*tx-.02*(1-tx),y+.45,z+nz*.46-.38*tz-.02*(1-tz),x+nx*.46+.38*tx+.02*(1-tx),y+1.42,z+nz*.46+.38*tz+.02*(1-tz),col('#22303f'));
    p.box(x-.72*tx-.55*(1-tx),y+1.6,z-.72*tz-.55*(1-tz),x+.72*tx+.55*(1-tx),y+1.76,z+.72*tz+.55*(1-tz),zc);}}
  for(let k=0,n=2+(S()*3|0);k<n;k++)cheminee(p,x0+e+1+S()*(w-2*e-2),y+hc,z0+e+1+S()*(d-2*e-2),S);
  return;}
 /* toit-terrasse : grande corniche saillante, souches de cheminées en pignon (elles se voient de la rue) */
 corniche(cityOf(chunk(mx,mz),'det'),octo(x0,z0,x1,z1,0),h-.5,.47,.42+S()*.2,pierre);
 {const br=col(BRIQUES[S()*3|0]);for(const[ex,s]of[[x0+.34,-1],[x1-.34,1]]){if(S()<.25)continue;const lz=mz-d*(.12+S()*.22),l=.8+S()*.9,hh=1.5+S()*1.3;
   p.box(ex-.3,h,lz-l,ex+.3,h+hh,lz+l,br);p.box(ex-.38,h+hh,lz-l-.08,ex+.38,h+hh+.14,lz+l+.08,pierre);for(let z=lz-l+.3;z<lz+l-.1;z+=.48)p.geo(GEO.cyl,mtx(ex,h+hh+.4,z,.24,.52,.24),col('#b8663f'));}}
 const lx=mx+(S()-.5)*(w-7),lz=mz+(S()-.5)*(d-7);p.box(lx-1.3,h,lz-1.6,lx+1.3,h+2.4,lz+1.6,col('#b4aea2'));p.box(lx-1.45,h+2.4,lz-1.75,lx+1.45,h+2.56,lz+1.75,sombre);p.box(lx-.5,h,lz+1.6,lx+.5,h+1.95,lz+1.66,col('#4c5560'));
 for(let k=0,n=2+(S()*4|0);k<n;k++){const x=x0+1.6+S()*(w-3.2),z=z0+1.6+S()*(d-3.2),t=S();
  if(t<.35){const sx=.5+S()*.6;p.box(x-sx,h,z-.45,x+sx,h+.75,z+.45,metal);p.geo(GEO.cyl,mtx(x,h+.8,z,.6,.08,.6),sombre);}
  else if(t<.6)cheminee(p,x,h,z,S);
  else if(t<.75){p.box(x-1,h,z-.6,x+1,h+.3,z+.6,pierre);p.box(x-.92,h+.3,z-.52,x+.92,h+.55,z+.52,col('#6f93a8'));}
  else if(t<.9){p.box(x-.05,h,z-.05,x+.05,h+2.6+S()*2,z+.05,metal);for(let y=1.6;y<2.7;y+=.35)p.box(x-.55,h+y,z-.02,x+.55,h+y+.04,z+.02,metal);}
  else{p.geo(GEO.cyl14,mtx(x,h+1.5,z,1.9,1.7,1.9),col('#9b8f7c'));p.geo(GEO.cone,mtx(x,h+2.6,z,2.1,.55,2.1),col('#5b5f66'));for(const[u,v]of[[-.6,-.6],[.6,-.6],[-.6,.6],[.6,.6]])p.box(x+u-.06,h,z+v-.06,x+u+.06,h+.7,z+v+.06,sombre);}}}
/* avancées sur la façade : oriels sur deux ou trois étages, balcons filants, tourelle d'angle */
function saillies(x0,z0,x1,z1,h,S,color){const mx=(x0+x1)/2,mz=(z0+z1)/2,p=B(mx,mz,'plain'),gh=3.6,pierre=col('#d8d2c6'),fer=col('#24262c');
 if(h<6)return;
 if(S()<.65){ /* chaînes d'angle en pierre : les arêtes du volume se lisent */ const q=cityOf(chunk(mx,mz),'det');for(const[cx,cz]of[[x0,z0],[x0,z1],[x1,z0],[x1,z1]]){for(let y=gh+.15,i=0;y<h-.55;y+=.52,i++){const e=i%2?.26:.42;cbox(q,cx-(cx===x0?.12:e),y,cz-(cz===z0?.12:e),cx+(cx===x1?.12:e),y+.46,cz+(cz===z1?.12:e),pierre,{ao:.92});}}}
 if(h<9)return;const faces=[[x0,z1,x1,z1,0,1],[x1,z0,x0,z0,0,-1],[x1,z1,x1,z0,1,0],[x0,z0,x0,z1,-1,0]],t=S();
 const bloc=(ax,az,tx,tz,nx,nz,u0,u1,o0,o1,y0,y1,c,o)=>{const X=[ax+tx*u0+nx*o0,ax+tx*u1+nx*o1,ax+tx*u0+nx*o1,ax+tx*u1+nx*o0],Z=[az+tz*u0+nz*o0,az+tz*u1+nz*o1,az+tz*u0+nz*o1,az+tz*u1+nz*o0];cbox(cityOf(chunk(mx,mz),'det'),Math.min(...X),y0,Math.min(...Z),Math.max(...X),y1,Math.max(...Z),c,o||{});};
 for(const[ax,az,bx,bz,nx,nz]of faces){if(S()<.45)continue;const len=Math.hypot(bx-ax,bz-az),tx=(bx-ax)/len,tz=(bz-az)/len,nb=Math.max(1,Math.round(len/3.1)),bw=len/nb,ne=Math.floor((h-gh-.6)/3.1);if(ne<2)continue;
  if(t<.42){ /* oriels */ for(let k=1;k<nb-1;k+=3){const u=k*bw+.15,y0=gh+.55,y1=gh+Math.min(ne,2+(S()*2|0))*((h-gh)/ne);
     bloc(ax,az,tx,tz,nx,nz,u,u+bw-.3,0,.55,y0,y1,soft(color,.2),{layer:LY.home2,fit:1});bloc(ax,az,tx,tz,nx,nz,u-.15,u+bw-.15,0,.68,y0-.3,y0,pierre);bloc(ax,az,tx,tz,nx,nz,u-.15,u+bw-.15,0,.68,y1,y1+.22,pierre);}}
  else if(t<.78){ /* balcons et garde-corps */ for(let e=1;e<ne;e+=2){const y=gh+e*((h-gh)/ne);bloc(ax,az,tx,tz,nx,nz,.5,len-.5,0,.62,y-.1,y+.04,pierre);bloc(ax,az,tx,tz,nx,nz,.5,len-.5,.56,.6,y+.98,y+1.04,fer);
      for(let u=.55;u<len-.5;u+=.42)bloc(ax,az,tx,tz,nx,nz,u,u+.03,.565,.595,y+.04,y+.98,fer);}}}
 if(t>=.78){ /* tourelle d'angle coiffée */ const cx=S()<.5?x0:x1,cz=S()<.5?z0:z1,r=1.35,y1=h+1.8;
   const pts=[];for(let i=0;i<8;i++){const a=-(i+.5)/8*6.2832;pts.push([cx+Math.cos(a)*r,cz+Math.sin(a)*r]);}
   walls(cityOf(chunk(mx,mz),'det'),0,0,0,0,gh+.4,y1,soft(color,.1),LY.stone,1.1,3.1,.3,.95,pts);
   p.geo(GEO.cyl,mtx(cx,gh+.15,cz,r*2.3,.55,r*2.3),pierre);p.geo(GEO.cyl,mtx(cx,y1+.1,cz,r*2.35,.3,r*2.35),pierre);p.geo(GEO.cone,mtx(cx,y1+1.55,cz,r*2.4,2.8,r*2.4),col(ZINC[S()*ZINC.length|0]));p.box(cx-.04,y1+2.8,cz-.04,cx+.04,y1+4,cz+.04,fer);}}
function shape(lot,kind,colorOverride,R){const g=1.2,x0=lot.x0+g,z0=lot.z0+g,x1=lot.x1-g,z1=lot.z1-g,mx=(x0+x1)/2,mz=(z0+z1)/2,w=x1-x0,d=z1-z0;
 if(kind==='tower'){const h=34+R()*46,base=5;if(!colorOverride)pick(TOWER_C,R);const nc=col(pick(NEON,R)),nc2=col(pick(NEON,R));
  tour(x0,z0,x1,z1,h,base,nc,nc2);addBox(x0,z0,x1,z1,h);return h;}
 if(kind==='house'){const h=4.6+R()*2,c=colorOverride?soft(col(colorOverride),.62).clone().lerp(col('#d9d2c2'),.45):col(pick(HOUSE_C,R)),hx0=x0+3,hx1=x1-3,hz0=z0+3,hz1=z1-3;B(mx,mz,'home').box(hx0,0,hz0,hx1,h,hz1,c,7,false);
  const rc=col(pick(ROOF_C,R)),p=B(mx,mz,'plain'),zm=(hz0+hz1)/2,rh=2.8,o=.6,n=new T.Vector3(0,(hz1-hz0)/2,rh).normalize();
  p.quad([hx0-o,h,hz1+o],[hx1+o,h,hz1+o],[hx1+o,h+rh,zm],[hx0-o,h+rh,zm],[0,n.y,n.z],rc,LY.tiles);p.quad([hx1+o,h,hz0-o],[hx0-o,h,hz0-o],[hx0-o,h+rh,zm],[hx1+o,h+rh,zm],[0,n.y,-n.z],rc,LY.tiles);
  p.quad([hx1,h,hz1],[hx1,h,hz0],[hx1,h+rh,zm],[hx1,h+rh,zm],[1,0,0],c);p.quad([hx0,h,hz0],[hx0,h,hz1],[hx0,h+rh,zm],[hx0,h+rh,zm],[-1,0,0],c);
  p.box(mx-.7,0,hz1-.05,mx+.7,2.4,hz1+.12,col('#6b3f2a'));p.box(mx-.7,0,hz0-.12,mx+.7,2.4,hz0+.05,col('#6b3f2a'));
  {const S=rng(Math.floor(x0*7+z0*3)+1);cheminee(p,hx0+1+S()*2,h+1.2,zm+(S()-.5),S);if(S()<.6)cheminee(p,hx1-1-S()*2,h+1.2,zm+(S()-.5),S);}
  addBox(hx0,hz0,hx1,hz1,h+1.4);tree(x0+1.2,z0+1.2,.6,'oak',R);return h;}
 if(kind==='hangar'){const h=9+R()*5,c=col(colorOverride||pick(['#c9ccd6','#d98b5f','#8fa9c4','#b3b89a'],R));B(mx,mz,'indus').box(x0,0,z0,x1,h,z1,c,9,false);const p=B(mx,mz,'plain');p.box(x0-.4,h,z0-.4,x1+.4,h+.6,z1+.4,col('#5a6074'));
  {const n=Math.max(2,Math.round(w/7)),pw=(w-.6)/n,zc=col('#8b929c'),verre=col('#31465c');
   for(let k=0;k<n;k++){const a=x0+.3+k*pw,e=a+pw,y=h+.6,t=y+2.1;p.quad([a,y,z1-.4],[e,t,z1-.4],[e,t,z0+.4],[a,y,z0+.4],[-.6,.8,0],zc,LY.container);p.quad([e,y,z1-.4],[e,y,z0+.4],[e,t,z0+.4],[e,t,z1-.4],[1,0,0],verre);
    for(const[z,nz]of[[z1-.4,1],[z0+.4,-1]])p.quad([a,y,z],[e,y,z],[e,t,z],[e,t,z],[0,0,nz],zc);}
   for(let k=0;k<3;k++)p.geo(GEO.cyl,mtx(x0+w*(.2+k*.3),h+1.4,z0-.05+d*.5,.9,1.6,.9),col('#a7adb5'));}p.box(mx-4,0,z1-.05,mx+4,5,z1+.15,col('#3a3f52'));p.box(mx-4,0,z0-.15,mx+4,5,z0+.05,col('#3a3f52'));addBox(x0,z0,x1,z1,h+.6);return h;}
 /* immeubles et boutiques */
 const h=kind==='shop'||kind==='show'?5.5+(kind==='show'?1:R()*3):9+R()*13,c=colorOverride?soft(col(colorOverride),.62).clone().lerp(col('#d9d2c2'),.45):col(pick(HOUSE_C,R));
 const wallKind=kind==='show'?'glass':'home';
 B(mx,mz,wallKind).box(x0,0,z0,x1,h,z1,kind==='show'?col('#bcd8ff'):c,kind==='show'?12:11,false);
 const p=B(mx,mz,'plain');p.flat(x0,z0,x1,z1,h,col('#7d8088'),LY.gravel);p.box(x0-.25,h-.1,z0-.25,x1+.25,h+.55,z0+.25,col('#d5d0c6'));p.box(x0-.25,h-.1,z1-.25,x1+.25,h+.55,z1+.25,col('#d5d0c6'));p.box(x0-.25,h-.1,z0,x0+.25,h+.55,z1,col('#d5d0c6'));p.box(x1-.25,h-.1,z0,x1+.25,h+.55,z1,col('#d5d0c6'));
 addBox(x0,z0,x1,z1,h);
 /* échelle jusqu'au toit */
 const echelle=(kind==='flats'&&h<18)||(kind==='shop'&&R()<.45),S=rng(Math.floor(x0*13+z0*29)+3);
 if(wallKind==='home'){toiture(x0,z0,x1,z1,h,S,echelle,h>16&&S()<.3?'moderne':'ancien');saillies(x0,z0,x1,z1,h,S,c);}
 if(echelle){const lx=x1+.15,lz=mz+d*.2;for(let y=.4;y<h+.4;y+=.45)p.box(lx,y,lz-.35,lx+.12,y+.08,lz+.35,col('#ffc62e'));p.box(lx,0,lz-.42,lx+.14,h+1,lz-.32,col('#8a8f9f'));p.box(lx,0,lz+.32,lx+.14,h+1,lz+.42,col('#8a8f9f'));ladders.push({x:x1+.8,z:lz,top:h,tx:x1-1.4,tz:lz});}
 return h;}

/* ---------- les grands quais du canal ne restent pas vides : immeubles bas, squares, parkings, chantiers.
   Tirage à part (le plan d'avant ne bouge pas), rien sur la chaussée ni à moins de 6 m d'un point de mission. ---------- */
function pointsDeJeu(){const out=[[398,700],...Object.values(PLACES).map(p=>[p.x,p.z])],vus=new Set();
 const voir=(o,n)=>{if(!o||typeof o!=='object'||n>6||vus.has(o))return;vus.add(o);
  if(Array.isArray(o)){if(o.length===2&&typeof o[0]==='number'&&typeof o[1]==='number'){out.push([o[0],o[1]]);return;}}else if(typeof o.x==='number'&&typeof o.z==='number')out.push([o.x,o.z]);
  for(const k in o){const d=Object.getOwnPropertyDescriptor(o,k);if(d&&'value'in d)voir(d.value,n+1);}};
 const s=G.story||{};for(const k of['MAIN','TEAM','PEOPLE','CHAPTERS','DEFIS','JOBS'])voir(s[k],0);return out;}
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
 addBox(x-1.15,z-2.3,x+1.15,z+2.3,1.4);
 if(!G.MODELS||!G.MODELS[id])return;const v=G.vehicles.make({id,type:'car',color:coul,name:'',shape:{l:4.2,w:1.85,h:.7,cab:[-.3,2.1,.65]}},coul);
 const g=v.group;g.position.set(x,.08,z);g.rotation.y=ang;g.updateMatrixWorld(true);const L=c.voit||(c.voit={p:[],n:[],c:[],s:[],i:[]}),P=new T.Vector3(),N=new T.Matrix3(),v0=L.p.length/3,i0=L.i.length,niv=G.qualite.niveau;
 /* on garde les sommets partagés du modèle (index) : quatre à six fois moins de mémoire qu'en les dépliant */
 g.traverse(o=>{const geo=o.isMesh&&o.geometry,vitre=geo&&o.material.transparent&&o.material.opacity>.3&&o.material.roughness<.2;if(!geo||(!geo.attributes.color&&!vitre)||!geo.attributes.normal||(o.material.transparent&&!o.material.depthWrite&&o.material.roughness>.2))return;
  const pos=geo.attributes.position,nor=geo.attributes.normal,col_=geo.attributes.color,sh=geo.attributes.shine,ix=geo.index,n0=L.p.length/3;N.getNormalMatrix(o.matrixWorld);
  for(let i=0;i<pos.count;i++){P.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);L.p.push(P.x,P.y,P.z);P.fromBufferAttribute(nor,i).applyMatrix3(N).normalize();L.n.push(P.x,P.y,P.z);if(vitre){/* vitres d'une voiture à l'arrêt : sombres et lisses, fondues avec la carrosserie */L.c.push(.02,.028,.042);L.s.push(.45);}else{L.c.push(col_.getX(i),col_.getY(i),col_.getZ(i));L.s.push(sh?sh.getX(i):.12);}}
  const nb=ix?ix.count:pos.count;for(let k=0;k<nb;k++)L.i.push(n0+(ix?ix.getX(k):k));});
 if(niv!=='high')alleger(L,v0,i0,niv==='mid'?.11:.16);}
/* les maillages fixes de la ville pèsent lourd : normales sur 4 octets, couleurs sur 6 au lieu de 12 chacune */
function serrer(g){const a=g.attributes;
 if(a.normal&&a.normal.array instanceof Float32Array){const s=a.normal.array,n=a.normal.count,d=new Int8Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<3;k++)d[i*4+k]=Math.round(clamp(s[i*3+k],-1,1)*127);g.setAttribute('normal',new T.BufferAttribute(d,4,true));}
 if(a.color&&a.color.array instanceof Float32Array){const s=a.color.array,d=new Uint16Array(s.length);for(let i=0;i<s.length;i++)d[i]=Math.round(clamp(s[i],0,1)*65535);g.setAttribute('color',new T.BufferAttribute(d,3,true));}
 return g;}
function lampadaire(x,z,ry){if(silence)return;G.bati.objet('lampadaire',x,z,{ry});lampPts.push(x,3.86,z);addBox(x-.12,z-.12,x+.12,z+.12,4.6);}
/* clôture en panneaux : un segment droit */
function panneaux(x0,z0,x1,z1,h,color,solide){const b=B((x0+x1)/2,(z0+z1)/2,'plain'),l=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(l/2.5)),dx=(x1-x0)/n,dz=(z1-z0)/n,poteau=col('#43474f');
 for(let i=0;i<=n;i++){const x=x0+dx*i,z=z0+dz*i;b.box(x-.05,0,z-.05,x+.05,h+.12,z+.05,poteau);}
 for(let i=0;i<n;i++){const ax=x0+dx*i,az=z0+dz*i,bx=ax+dx,bz=az+dz;
  if(solide)b.box(Math.min(ax,bx)-.02,.15,Math.min(az,bz)-.02,Math.max(ax,bx)+.02,h,Math.max(az,bz)+.02,color);
  else{for(const y of[h*.45,h])b.box(Math.min(ax,bx)-.025,y-.05,Math.min(az,bz)-.025,Math.max(ax,bx)+.025,y,Math.max(az,bz)+.025,color);
   for(let k=1;k<8;k++){const x=ax+(bx-ax)*k/8,z=az+(bz-az)*k/8;b.box(x-.018,.05,z-.018,x+.018,h,z+.018,color);}}}
 addBox(Math.min(x0,x1)-.08,Math.min(z0,z1)-.08,Math.max(x0,x1)+.08,Math.max(z0,z1)+.08,h);}
function quais(F){const pts=pointsDeJeu(),touche=(r,m)=>pts.some(p=>p[0]>r.x0-m&&p[0]<r.x1+m&&p[1]>r.z0-m&&p[1]<r.z1+m);
 for(let j=0;j+1<ZS.length;j++)for(let i=0;i+1<XS.length;i++){const x0=XS[i]+HALF+SIDE,x1=XS[i+1]-HALF-SIDE,z0=ZS[j]+HALF,z1=ZS[j+1]-HALF;if(!(z0<728&&z1>772))continue;
  for(const nord of[true,false]){const w=(x1-x0)/3,rue=nord?z0+SIDE:z1-SIDE,sens=nord?1:-1,prof=nord?725-8.5-rue:rue-(775+8.5);
   for(let k=0;k<3;k++){const a=x0+k*w+.6,b=a+w-1.2,z=(d)=>rue+sens*d,rect={x0:a,x1:b,z0:Math.min(z(0),z(prof)),z1:Math.max(z(0),z(prof))},mx=(a+b)/2,mz=(rect.z0+rect.z1)/2,
     occupe=touche(rect,6),t=F(),genre=occupe?'parvis':t<.42?'immeubles':t<.66?'square':t<.86?'parking':'chantier',rendu=G.rue.reserve(mx,mz)?muet():null;
    const sol=(x0_,d0,x1_,d1,y,c)=>(c!=='#6fae52'&&herbeNon.push([x0_,Math.min(z(d0),z(d1)),x1_,Math.max(z(d0),z(d1))]),B((x0_+x1_)/2,z((d0+d1)/2),'ground').flat(x0_,Math.min(z(d0),z(d1)),x1_,Math.max(z(d0),z(d1)),y,col(c),18));
    if(genre==='immeubles'){const l=(b-a)/2,pr=Math.min(22,prof-8);
     for(let q=0;q<2;q++){const lot={x0:a+q*l,x1:a+q*l+l,z0:Math.min(z(0),z(pr)),z1:Math.max(z(0),z(pr))};building(lot,F()<.5?'shop':'flats',null,F);}
     sol(a,pr,b,prof,.07,'#6fae52');for(let n=0;n<4;n++)tree(a+4+n*(b-a-8)/3,z(prof-3-F()*3),.7+F()*.3,'oak',F);meuble('metal_trash_can',a+2,z(pr+1.4),F()*6,1);meuble('utility_box_02',b-2,z(pr+.8),nord?0:Math.PI,1);}
    else if(genre==='square'){sol(a,0,b,prof,.07,'#6fae52');sol(mx-2,0,mx+2,prof,.085,'#e6d2a8');sol(a,prof/2-2,b,prof/2+2,.09,'#e6d2a8');
     const p=B(mx,z(prof/2),'plain'),cz=z(prof/2);p.geo(GEO.cyl14,mtx(mx,.35,cz,6.4,.7,6.4),col('#cfc9bb'));p.geo(GEO.cyl14,mtx(mx,.72,cz,5.4,.06,5.4),col('#3f8fb0'));p.geo(GEO.cyl14,mtx(mx,1.3,cz,.8,1.3,.8),col('#cfc9bb'));p.geo(GEO.cyl14,mtx(mx,2,cz,2.2,.18,2.2),col('#cfc9bb'));addBox(mx-3,cz-3,mx+3,cz+3,.72);
     for(const[u,v]of[[.12,.14],[.3,.3],[.76,.16],[.9,.4],[.14,.72],[.32,.9],[.7,.78],[.88,.86]])tree(a+(b-a)*u+(F()-.5)*2,z(prof*v),.75+F()*.45,'oak',F);
     for(const[u,v,ry]of[[-5,prof/2-3,0],[5,prof/2-3,0],[-5,prof/2+3,Math.PI],[5,prof/2+3,Math.PI]])meuble('painted_wooden_bench',mx+u,z(v),nord?ry:ry+Math.PI,1);
     for(const u of[a+3,b-3])meuble('planter_box_01',u,z(1),0,1.3);lampadaire(mx-3.2,z(6),0);lampadaire(mx+3.2,z(prof-6),Math.PI);}
    else if(genre==='parking'){const pr=Math.min(26,prof);sol(a,0,b,pr,.07,'#3c4152');const blanc=col('#e4e7ec'),n=Math.floor((b-a-3)/2.9),dec=(b-a-n*2.9)/2,max={low:2,mid:3,high:10}[G.qualite.niveau]||3;let nb=0;
     for(const rang of[[2,7],[pr-7,pr-2]]){for(let c=0;c<=n;c++){const x=a+dec+c*2.9;B(x,z(rang[0]),'mark').flat(x-.06,Math.min(z(rang[0]),z(rang[1])),x+.06,Math.max(z(rang[0]),z(rang[1])),.09,blanc);}
      for(let c=0;c<n;c++)if(F()<.7&&nb<max){garee(a+dec+c*2.9+1.45,z((rang[0]+rang[1])/2),(F()<.5?0:Math.PI)+(F()-.5)*.06,F);nb++;}}
     const e=mx-5,f=mx+5;for(let x=a+1;x<b-1;x+=2.4)if(x+1<e||x-1>f){meuble('concrete_road_barrier',x,z(.4),0,1);addBox(x-.95,z(.4)-.25,x+.95,z(.4)+.25,.83);}
     panneaux(a,z(pr),b,z(pr),1.1,col('#5a6068'));lampadaire(a+2,z(pr/2),0);lampadaire(b-2,z(pr/2),Math.PI);
     if(prof-pr>5){sol(a,pr,b,prof,.075,'#6fae52');for(let n2=0;n2<3;n2++)tree(a+6+n2*(b-a-12)/2,z((pr+prof)/2),.8,'oak',F);}}
    else if(genre==='chantier'){sol(a,0,b,prof,.07,'#eed39a');const metal=col('#5f7f5a'),gris=col('#b9b5ac'),p=B(mx,mz,'plain'),jaune=col('#f2b21e');
     panneaux(a,z(.5),mx-4,z(.5),2,metal,true);panneaux(mx+4,z(.5),b,z(.5),2,metal,true);panneaux(a,z(.5),a,z(prof),2,metal,true);panneaux(b,z(.5),b,z(prof),2,metal,true);panneaux(a,z(prof),b,z(prof),2,metal,true);
     /* squelette de béton : poteaux, dalles, aciers en attente */
     const bx0=a+4,bx1=mx+6,d0=prof*.36,d1=prof*.82,et=2+(F()*3|0),zz0=Math.min(z(d0),z(d1)),zz1=Math.max(z(d0),z(d1));
     for(let n2=1;n2<=et;n2++){const y=n2*3.1;p.box(bx0,y-.25,zz0,n2===et?mx-1:bx1,y,zz1,gris);}
     for(let x=bx0;x<=bx1+.1;x+=(bx1-bx0)/3)for(const zz of[zz0+.2,(zz0+zz1)/2,zz1-.2]){const haut=x>mx-1?(et-1)*3.1:et*3.1;p.box(x-.2,0,zz-.2,x+.2,haut,zz+.2,gris);for(const o of[-.1,.1])p.box(x+o-.02,haut,zz+o-.02,x+o+.02,haut+.7,zz+o+.02,col('#6a4632'));addBox(x-.25,zz-.25,x+.25,zz+.25,haut);}
     /* grue, conteneur, tas de sable */
     const gx=b-7,gz=z(prof*.62);for(const[u,v]of[[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]])p.box(gx+u-.08,0,gz+v-.08,gx+u+.08,24,gz+v+.08,jaune);for(let y=1;y<24;y+=2){p.box(gx-.75,y,gz-.75,gx+.75,y+.1,gz-.65,jaune);p.box(gx-.75,y+1,gz+.65,gx+.75,y+1.1,gz+.75,jaune);p.box(gx-.75,y,gz-.75,gx-.65,y+.1,gz+.75,jaune);p.box(gx+.65,y+1,gz-.75,gx+.75,y+1.1,gz+.75,jaune);}
     p.box(gx-24,24,gz-.45,gx+7,24.9,gz+.45,jaune);p.box(gx+4,22.6,gz-.9,gx+7,24,gz+.9,col('#8d9298'));p.box(gx-1,22.8,gz-1,gx+1,24,gz+1,col('#e9e9e4'));p.box(gx-18,15,gz-.03,gx-17.94,24,gz+.03,col('#222633'));p.box(gx-19,14.4,gz-.6,gx-17,15,gz+.6,gris);addBox(gx-1,gz-1,gx+1,gz+1,24);
     const cx=b-13,cz=z(8);p.box(cx,0,cz-1.3,cx+7,2.7,cz+1.3,soft(col(F()<.5?'#2f7fd9':'#d9483b'),.25),0,true,{layer:LY.container,fit:1,ao:.75});addBox(cx,cz-1.3,cx+7,cz+1.3,2.7);
     for(const[u,v,s]of[[a+6,9,4.5],[a+11,7,3],[mx+10,prof-6,5]]){p.geo(GEO.cone,mtx(u,s*.2,z(v),s,s*.4,s),col('#c2a878'));addBox(u-s*.25,z(v)-s*.25,u+s*.25,z(v)+s*.25,s*.25);}
     for(let x=mx-3.5;x<mx+4;x+=2.4)meuble('concrete_road_barrier',x,z(3.5),0,1);lampadaire(mx-5,z(2),0);}
    else{/* un point de mission : on laisse la place libre, sans volume ; le dallage rejoint les trottoirs */sol(a-.6,0,b+.6,prof,.07,'#b9bcc4');for(const u of[a+2,b-2])meuble('planter_box_01',u,z(1),0,1.2);}
    if(rendu)rendu();}}}}

/* gare routière : abri vitré, banc à lattes et car aux angles arrondis */
function gare(){const p=B(398,717,'plain'),n=B(398,717,'neon'),metal=col('#2b2f37'),clair=col('#c9ccd1'),bois=col('#8a5a34'),verre=col('#5d7584');
 for(const z of[713.6,717,720.4])p.box(398.05,0,z-.06,398.17,2.75,z+.06,metal);
 p.box(395.3,2.75,713.2,398.5,2.86,720.8,metal);p.box(395.26,2.78,713.16,398.54,2.82,720.84,clair);p.box(395.5,2.86,713.4,398.3,2.94,720.6,col('#3a3f48'));
 for(const[a,b]of[[713.66,716.94],[717.06,720.34]]){p.box(398.09,.35,a,398.13,.45,b,metal);p.box(398.09,2.35,a,398.13,2.45,b,metal);p.box(398.09,.45,(a+b)/2-.02,398.13,2.35,(a+b)/2+.02,metal);p.box(398.1,.45,a,398.12,.95,b,verre);}
 for(let k=0;k<3;k++)p.box(397.3+k*.17,.46,714.3,397.43+k*.17,.5,719.7,bois);for(let k=0;k<2;k++)p.box(397.86,.66+k*.2,714.3,397.9,.8+k*.2,719.7,bois);
 for(const z of[714.5,717,719.5])p.box(397.35,0,z-.04,397.9,.46,z+.04,metal);
 sign(398,3.25,717,-Math.PI/2,3.4,'GARE ROUTIÈRE','#23c4d8');
 addBox(397.3,713.5,398.2,720.5,2.9);
 /* le car */
 const bx=423,bz=699,L=11,prof=(z0,z1,y0,y1,r)=>{const s=new T.Shape();s.moveTo(z0+r,y0);s.lineTo(z1-r,y0);s.quadraticCurveTo(z1,y0,z1,y0+r);s.lineTo(z1,y1-r*2);s.quadraticCurveTo(z1,y1,z1-r*2,y1);s.lineTo(z0+r,y1);s.quadraticCurveTo(z0,y1,z0,y1-r);s.lineTo(z0,y0+r);s.quadraticCurveTo(z0,y0,z0+r,y0);return s;};
 const coque=new T.ExtrudeGeometry(prof(.1,L-.1,.55,3.1,.35),{depth:2.64,bevelEnabled:true,bevelSize:.1,bevelThickness:.14,bevelSegments:3,curveSegments:6});coque.rotateY(-Math.PI/2);
 p.geo(coque,mtx(bx+2.82,0,bz,1,1,1),col('#e2a21c'));
 const vitre=col('#121c27'),joint=col('#1a1c20'),rouge=col('#b4232f');
 for(const[x0,x1]of[[bx-.05,bx+.01],[bx+2.99,bx+3.05]]){p.box(x0,1.66,bz+.55,x1,2.72,bz+L-.55,vitre);for(let z=bz+1.85;z<bz+L-1;z+=1.3)p.box(x0-.004,1.66,z,x1+.004,2.72,z+.09,col('#e2a21c'));p.box(x0,1.3,bz+.25,x1,1.48,bz+L-.25,rouge);p.box(x0,.56,bz+.3,x1,.86,bz+L-.3,joint);}
 /* portes, pare-brise, lunette, phares */
 p.box(bx-.07,.62,bz+L-2.1,bx-.03,2.72,bz+L-.9,joint);p.box(bx-.09,.75,bz+L-2,bx-.06,2.62,bz+L-1.53,vitre);p.box(bx-.09,.75,bz+L-1.47,bx-.06,2.62,bz+L-1,vitre);
 p.box(bx+.25,1.35,bz+L+.01,bx+2.75,2.75,bz+L+.07,vitre);p.box(bx+.4,1.9,bz-.07,bx+2.6,2.65,bz-.01,vitre);p.box(bx+.12,.56,bz+L,bx+2.88,.9,bz+L+.1,joint);p.box(bx+.12,.56,bz-.1,bx+2.88,.9,bz,joint);
 for(const x of[bx+.3,bx+2.35]){p.box(x,.98,bz+L+.02,x+.35,1.14,bz+L+.09,col('#fff4d6'),0,true,{glow:1});p.box(x,1.02,bz-.09,x+.35,1.16,bz-.02,col('#d7303c'),0,true,{glow:1});}
 p.box(bx+.5,3.1,bz+2.5,bx+2.5,3.34,bz+6,col('#b9bec5'));n.box(bx+.7,2.84,bz+L+.02,bx+2.3,3.02,bz+L+.09,col('#8cff70'));
 for(const z of[bz+2.1,bz+L-3])for(const[x,s]of[[bx+.14,-1],[bx+2.86,1]]){p.geo(GEO.cyl14,mtx(x,.55,z,1.1,.42,1.1,0,0,Math.PI/2),col('#14151a'));p.geo(GEO.cyl14,mtx(x+s*.215,.55,z,.6,.03,.6,0,0,Math.PI/2),col('#a9adb4'));p.geo(GEO.cyl14,mtx(x+s*.235,.55,z,.18,.03,.18,0,0,Math.PI/2),col('#3a3d44'));}
 addBox(bx,bz,bx+3,bz+L,3.4);}
/* la plage : promenade en planches, cabines, parasols avec serviettes, postes de secours, filets */
function plage(F){const pts=pointsDeJeu(),libre=(x,z,m)=>!pts.some(p=>Math.abs(p[0]-x)<m&&Math.abs(p[1]-z)<m),TEINTES_P=['#c8453f','#2f62b8','#d99a1e','#238a68','#c95a8e','#3b8fa6'],blanc=col('#e8e4da'),bois=col('#a07a52'),sombre=col('#5d4632');
 const teinte=()=>col(TEINTES_P[F()*TEINTES_P.length|0]);
 /* cabines rayées, par petits groupes, le long du haut de la plage */
 for(let x=60;x<1440;x+=96)if(libre(x+5,1348,14)){const p=B(x+1,1346,'plain');for(let k=0;k<4;k++){const a=x+k*2.7,c=teinte(),z=1346;p.box(a,0,z,a+2.2,2.3,z+2,blanc);for(let s=.15;s<2;s+=.55)p.box(a+s,0,z+2,a+s+.27,2.3,z+2.03,c);p.box(a+.7,0,z+2.03,a+1.5,1.8,z+2.07,sombre);p.geo(GEO.cone,mtx(a+1.1,2.75,z+1,3,.9,2.8,Math.PI/4),c);addBox(a,z,a+2.2,z+2,2.3);}}
 /* serviettes et transats sous des parasols */
 for(let x=34;x<1460;x+=8.5){for(let rang=0;rang<2;rang++){const xx=x+F()*4,z=1366+rang*38+F()*24;if(F()<.45||!libre(xx,z,9))continue;const p=B(xx,z,'plain'),c=teinte();
   p.box(xx-.03,0,z-.03,xx+.03,2.15,z+.03,blanc);p.geo(GEO.cone,mtx(xx,2.2,z,2.5,.55,2.5),c);p.geo(GEO.cone,mtx(xx,2.34,z,1.2,.3,1.2),blanc);
   for(const s of[-1,1]){const tx=xx+s*1.15,tc=teinte();p.box(tx-.42,.05,z-.6,tx+.42,.085,z+1.2,tc);p.box(tx-.42,.052,z-.2,tx+.42,.09,z+.05,blanc);if(F()<.4){p.box(tx-.36,.09,z-.75,tx+.36,.3,z+.55,blanc);p.box(tx-.36,.3,z-.75,tx+.36,.6,z-.55,blanc);}}}}
 /* postes de secours et filets de volley */
 for(let x=130;x<1420;x+=230)if(libre(x,1425,10)){const p=B(x,1425,'plain'),rouge=col('#c23b30');for(const a of[-.9,.9])for(const b of[-.9,.9])p.box(x+a-.08,0,1425+b-.08,x+a+.08,2.4,1425+b+.08,bois);p.box(x-1.2,2.3,1423.8,x+1.2,2.45,1426.2,bois);p.box(x-1,2.45,1424,x+1,3.9,1425.2,blanc);p.box(x-1.3,3.9,1423.7,x+1.3,4.05,1426.3,rouge);p.box(x-.6,2.9,1425.2,x+.6,3.5,1425.23,col('#20242e'));for(let k=0;k<6;k++)p.box(x-.4,k*.4,1426.2+(5-k)*.18,x+.4,k*.4+.08,1426.45+(5-k)*.18,bois);addBox(x-1.1,1423.9,x+1.1,1426.1,2.4);}
 for(let x=190;x<1400;x+=310)if(libre(x,1384,12)){const p=B(x,1384,'plain');for(const z of[1380,1388]){p.box(x-.06,0,z-.06,x+.06,2.5,z+.06,sombre);addBox(x-.1,z-.1,x+.1,z+.1,2.5);}for(let y=1.5;y<=2.4;y+=.18)p.box(x-.008,y,1380,x+.008,y+.015,1388,blanc);for(let z=1380.4;z<1388;z+=.4)p.box(x-.006,1.5,z,x+.006,2.4,z+.012,blanc);}
 /* touffes d'oyats et petits galets près de la route */
 for(let x=24;x<1460;x+=5){const z=1337+F()*7;if(F()<.5||!libre(x,z,5))continue;B(x,z,'plain').geo(GEO.cone,mtx(x,.18,z,.5+F()*.6,.4+F()*.5,.5+F()*.6),col(F()<.5?'#7d8a4e':'#a39a62'));}}

function buildCity(){
 const R=rng(2077);
 /* sol : un grand plan d'asphalte, puis les blocs par-dessus */
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){const x0=i*CH,z0=j*CH,x1=Math.min(SIZE,x0+CH),z1=Math.min(1462,z0+CH);if(z1<=z0)continue;
  const cuts=[];{const Z=[z0,z1,...[288,728,772,1330].filter(v=>v>z0&&v<z1)].sort((m,n)=>m-n);for(let k=0;k+1<Z.length;k++)if(!(Z[k]>=728&&Z[k+1]<=772))cuts.push([Z[k],Z[k+1]]);}
  for(const[a,b]of cuts){if(b<=a)continue;const lim=(a>=880||b>880)&&x1>1478?1478:x1;if(lim<=x0)continue;
   const d=district(x0+CH/2,(a+b)/2),g=B(x0+1,a+1,'ground');const bb=(x0<1478&&Math.abs(b-1462)<1)?1459:b;if(d==='forest'||d==='beach')g.relief(x0,a,lim,bb,col(d==='forest'?'#4f9a48':'#eed39a'));else g.flat(x0,a,lim,bb,0,col('#8d93a6'),24);}}
 /* canal : quais et ponts */
 for(let x=0;x<SIZE;x+=40){const p=B(x+1,750,'plain');if(!onRoadX(x+20)){p.box(x,-2,725.5,x+40,.25,728,col('#c8c2b4'));p.box(x,-2,772,x+40,.25,774.5,col('#c8c2b4'));}}
 XS.forEach(x=>{const g=B(x,750,'ground'),p=B(x,750,'plain');g.flat(x-HALF-SIDE,728,x+HALF+SIDE,772,.02,col('#8d93a6'),24);for(const s of[-1,1]){const ex=x+s*(HALF+SIDE-.4);p.box(ex-.25,0,728,ex+.25,1.1,772,col('#e0d9c8'));addBox(ex-.25,728,ex+.25,772,1.1);p.box(x+s*5-1,-4,748,x+s*5+1,0,752,col('#8f8a80'));}});
 /* routes : marquages et trottoirs */
 const white=col('#eef1f7'),yellow=col('#ffcf3a'),curb=col('#c9c5bd');
 const spanX=[[XS[0]-HALF,XS[XS.length-1]+HALF]];
 ZS.forEach(z=>{for(let i=0;i+1<XS.length;i++){const a=XS[i]+HALF,b=XS[i+1]-HALF,p=B((a+b)/2,z,'mark');
   for(let x=a+10;x<b-10;x+=6)p.flat(x,z-.12,x+3,z+.12,.03,yellow);for(let k=-6;k<=6;k+=2){p.flat(a+1,z+k-.45,a+4.5,z+k+.45,.03,white);p.flat(b-4.5,z+k-.45,b-1,z+k+.45,.03,white);}}});
 XS.forEach(x=>{for(let j=0;j+1<ZS.length;j++){const a=ZS[j]+HALF,b=ZS[j+1]-HALF,p=B(x,(a+b)/2,'mark');
   for(let z=a+10;z<b-10;z+=6){if(z>722&&z<775&&false)continue;p.flat(x-.12,z,x+.12,z+3,.035,yellow);}for(let k=-6;k<=6;k+=2){p.flat(x+k-.45,a+1,x+k+.45,a+4.5,.035,white);p.flat(x+k-.45,b-4.5,x+k+.45,b-1,.035,white);}}});
 /* route du nord */
 {const g=B(660,200,'ground');g.flat(652,130,668,300,.04,col('#8d93a6'),24);B(460,130,'ground').flat(250,122,668,138,.045,col('#8d93a6'),24);B(250,200,'ground').flat(242,130,258,300,.04,col('#8d93a6'),24);
  for(let z=140;z<290;z+=6){B(660,z,'mark').flat(659.88,z,660.12,z+3,.07,yellow);B(250,z,'mark').flat(249.88,z,250.12,z+3,.07,yellow);}for(let x=262;x<650;x+=6)B(x,130,'mark').flat(x,129.88,x+3,130.12,.07,yellow);}
 /* blocs */
 for(let j=0;j+1<ZS.length;j++)for(let i=0;i+1<XS.length;i++){
  const x0=XS[i]+HALF,x1=XS[i+1]-HALF,z0=ZS[j]+HALF,z1=ZS[j+1]-HALF,canal=z0<728&&z1>772;
  const parts=canal?[[z0,725],[775,z1]]:[[z0,z1]];
  for(const[pa,pb]of parts){
   const d=district((x0+x1)/2,(pa+pb)/2),p=B((x0+x1)/2,(pa+pb)/2,'side'),sideC=col(d==='beach'?'#e6d2a8':d==='neon'?'#777f9c':'#b9bcc4');
   /* trottoir en anneau */
   p.flat(x0,pa,x1,pa+SIDE,.06,sideC,4);p.flat(x0,pb-SIDE,x1,pb,.06,sideC,4);p.flat(x0,pa+SIDE,x0+SIDE,pb-SIDE,.06,sideC,4);p.flat(x1-SIDE,pa+SIDE,x1,pb-SIDE,.06,sideC,4);
   const ix0=x0+SIDE,ix1=x1-SIDE,iz0=pa+SIDE,iz1=pb-SIDE;if(iz1-iz0<6)continue;
   {const cu=col('#c2bfb8'),g=B((x0+x1)/2,(pa+pb)/2,'side'),H=.12,E=.28;
     for(const[a,b,c2,d2]of[[x0,pa,x1,pa+E],[x0,pb-E,x1,pb],[x0,pa+E,x0+E,pb-E],[x1-E,pa+E,x1,pb-E]]){g.quad([[a,H,d2],[c2,H,d2],[c2,H,b],[a,H,b]],[0,1,0],cu,4);
      g.quad([[a,0,d2],[c2,0,d2],[c2,H,d2],[a,H,d2]],[0,0,1],cu,4);g.quad([[c2,0,b],[a,0,b],[a,H,b],[c2,H,b]],[0,0,-1],cu,4);g.quad([[c2,0,d2],[c2,0,b],[c2,H,b],[c2,H,d2]],[1,0,0],cu,4);g.quad([[a,0,b],[a,0,d2],[a,H,d2],[a,H,b]],[-1,0,0],cu,4);}
     const mk=B((x0+x1)/2,(pa+pb)/2,'mark'),ln=col('#c9cbd0'),dk=col('#2e3036');
     mk.flat(x0+2,pa-.55,x1-2,pa-.4,.04,ln);mk.flat(x0+2,pb+.4,x1-2,pb+.55,.04,ln);mk.flat(x0-.55,pa+2,x0-.4,pb-2,.04,ln);mk.flat(x1+.4,pa+2,x1+.55,pb-2,.04,ln);
     for(let x=x0+14;x<x1-10;x+=37){mk.flat(x,pa-3.4,x+.9,pa-2.5,.045,dk);mk.flat(x+11,pb+2.2,x+11.9,pb+3.1,.045,dk);}}
   const floorC=col(d==='quartier'?'#6fae52':d==='neon'?'#565e7a':d==='port'?'#8b8f9c':d==='indus'?'#7d7f88':'#79a860');
   B((x0+x1)/2,(pa+pb)/2,'ground').flat(ix0,iz0,ix1,iz1,.05,floorC,18);
   if(canal){for(let x=ix0+4;x<ix1-3;x+=11)tree(x,pa<750?iz1-3:iz0+3,.8,'oak',R);continue;}
   const w=(ix1-ix0)/2,dp=(iz1-iz0)/2;
   for(let q=0;q<4;q++){
    const lot={x0:ix0+(q%2)*w,z0:iz0+(q>1?dp:0),x1:ix0+(q%2)*w+w,z1:iz0+(q>1?dp:0)+dp},res=reserved[i+','+j+','+q],mx=(lot.x0+lot.x1)/2,mz=(lot.z0+lot.z1)/2;
    const rendu=G.rue.reserve(mx,mz)&&!(res&&res.kind==='court')?muet():null;try{const pl=B(mx,mz,'plain');
    if(res){
     if(res.kind==='court'){if(res.id==='basket'){const x0c=Math.max(lot.x0+3,G.rue.terrain),xc=(x0c+lot.x1-3)/2,dc=(lot.x1-3-x0c)/2;B(mx,mz,'ground').flat(x0c,lot.z0+3,lot.x1-3,lot.z1-3,.08,col('#c2603e'),18);for(const s of[-1,1]){const hx=xc+s*(dc-2);pl.box(hx-.12,0,mz-.12,hx+.12,3.2,mz+.12,col('#5a6074'));pl.box(hx-s*.3-.08,2.7,mz-1,hx-s*.3+.08,4,mz+1,col('#ffffff'));pl.geo(GEO.ring,mtx(hx-s*.85,3.05,mz,1,1,1,0,Math.PI/2),col('#ff6a14'));addBox(hx-.2,mz-.2,hx+.2,mz+.2,4);}B(mx,mz,'mark').flat(xc-.08,lot.z0+4,xc+.08,lot.z1-4,.1,white);}
       else{for(let x=lot.x0+2;x<lot.x1-2;x+=3){pl.box(x,0,lot.z0+2,x+.2,1.2,lot.z0+2.2,col('#ff6a14'));pl.box(x,0,lot.z1-2.2,x+.2,1.2,lot.z1-2,col('#ff6a14'));}pl.box(mx-6,0,mz-3,mx-2,2.4,mz+3,col('#e8b23a'));addBox(mx-6,mz-3,mx-2,mz+3,2.4);}}
     else if(res.kind==='track'){B(mx,mz,'ground').flat(lot.x0+1,lot.z0+1,lot.x1-1,lot.z1-1,.08,col('#3c4152'),10);}
     else{const h=building(lot,res.kind,res.color&&res.kind!=='tower'&&res.kind!=='flats'?res.color:null,R);const P=PLACES[res.id],s=P.south?1:-1,wall=P.south?lot.z1-1.2:lot.z0+1.2;
       const inset=res.kind==='house'?3:res.kind==='tower'?0:0;const zz=wall-s*inset+s*.3;pl.box(mx-1.3,0,wall-s*inset-.1,mx+1.3,2.8,wall-s*inset+.14,col('#20242e'));pl.box(mx-1,.1,wall-s*inset-.16,mx-.06,2.5,wall-s*inset+.19,col('#4a6478'));pl.box(mx+.06,.1,wall-s*inset-.16,mx+1,2.5,wall-s*inset+.19,col('#4a6478'));
       sign(mx,res.kind==='house'?3.9:4.4,zz,P.south?0:Math.PI,Math.min(w-4,12),res.name,res.color||'#23e6ff');
       pl.box(mx-2.4,3,zz-.6,mx+2.4,3.2,zz+.6,col(res.color||'#23c4d8'));
       if(res.kind==='house')P.z=wall-s*inset+s*1.8;}
     continue;}
    if(d==='quartier'){if(R()<.12){for(let k=0;k<4;k++)tree(lot.x0+4+R()*(w-8),lot.z0+4+R()*(dp-8),.8+R()*.4,'oak',R);}else building(lot,R()<.6?'house':'flats',null,R);}
    else if(d==='neon'){if(R()<.1){for(let k=0;k<3;k++)tree(mx-6+k*6,mz,.9,'oak',R);pl.geo(GEO.cyl,mtx(mx,.5,mz+5,5,1,5),col('#d5cfc2'));pl.geo(GEO.cyl,mtx(mx,1.05,mz+5,4.2,.1,4.2),col('#3fbdf0'));addBox(mx-2.5,mz+2.5,mx+2.5,mz+7.5,1);}
      else{const h=building(lot,R()<.72?'tower':'flats',null,R);const face=q>1?1:-1,z=q>1?lot.z1-1.2:lot.z0+1.2;
       if(R()<.55)sign(mx,6.5+R()*Math.min(14,h-10),z+face*(h>30?-1.7:.3),face>0?0:Math.PI,9+R()*5,pick(WORDS,R),pick(NEON,R));
       /* enseigne en drapeau, visible depuis la rue */
       if(R()<.6){const ex=q%2?lot.x1-1.2:lot.x0+1.2,out=q%2?1:-1,txt=pick(WORDS,R),nc=pick(NEON,R),y=5+R()*3,px=ex+out*(h>30?-.2:1.9);for(const ry of[0,Math.PI]){const s=sign(px,y,mz+(ry?-.06:.06),ry,3.6,txt,nc);}B(px,mz,'plain').box(Math.min(ex-out*(h>30?2:0),px),y+.55,mz-.05,Math.max(ex-out*(h>30?2:0),px),y+.65,mz+.05,col('#2b2f45'));}}}
    else if(d==='indus'){if(R()<.22){for(let k=0;k<2;k++){const cx=mx-7+k*14;pl.geo(GEO.cyl14,mtx(cx,6,mz,10,12,10),col('#d8d4c8'));pl.geo(GEO.dome,mtx(cx,12,mz,10,5,10),col('#c2503f'));addBox(cx-4.5,mz-4.5,cx+4.5,mz+4.5,12);}}
      else{building(lot,'hangar',null,R);if(R()<.3){pl.geo(GEO.cyl,mtx(lot.x1-4,12,lot.z0+4,2.6,24,2.6),col('#b5584a'));pl.geo(GEO.cyl,mtx(lot.x1-4,23,lot.z0+4,2.8,2,2.8),col('#f2f2ee'));}}}
    else if(d==='port'){if(R()<.55){const CC=['#d9483b','#2f7fd9','#e8b02e','#38a169','#8e5bd0','#e9e9e4'];for(let r=0;r<3;r++)for(let s=0;s<2;s++){if(R()<.35)continue;const cx=lot.x0+4+s*13,cz=lot.z0+3+r*7;if(cx+11>lot.x1||cz+5>lot.z1)continue;const n=1+(R()<.4?1:0);for(let k=0;k<n;k++){const cc=col(pick(CC,R));pl.box(cx,k*2.6,cz,cx+11,k*2.6+2.55,cz+4.4,soft(cc,.25),0,true,{layer:LY.container,fit:1,ao:.75});}addBox(cx,cz,cx+11,cz+4.4,n*2.6);}}else building(lot,'hangar',null,R);}
    else{if(R()<.18){for(let k=0;k<5;k++)tree(lot.x0+3+R()*(w-6),lot.z0+3+R()*(dp-6),.8+R()*.5,'oak',R);pl.box(mx-2,.3,mz-.4,mx+2,.55,mz+.4,col('#8a5a34'));addBox(mx-2,mz-.4,mx+2,mz+.4,.55);}else building(lot,R()<.5?'shop':'flats',null,R);}
    }finally{if(rendu)rendu();}
   }
   /* lampadaires */
   for(let x=ix0+6;x<ix1;x+=34)for(const[z,s]of[[pa+1.2,-1],[pb-1.2,1]]){
    lampadaire(x,z,s>0?0:Math.PI);
    if(Rm()<.4)meuble(Rm()<.5?'fire_hydrant':'metal_trash_can',x+1.6+Rm(),z+s*.1,Rm()*6,.95);
    if(Rm()<.5)meuble('water_manhole_cover',x+8+Rm()*8,s<0?pa-2.5:pb+2.5,Rm()*6,1.25);}
   if(!canal)meubles(ix0,iz0,ix1,iz1);
   /* caisses et murets à escalader dans les ruelles */
   if(!canal&&R()<.6){const cx=ix0+w-1.2,cz=iz0+4+R()*(iz1-iz0-8),pl=B(cx,cz,'plain');pl.box(cx,0,cz,cx+1.3,1.2,cz+1.3,col('#c99455'),0,true,{layer:LY.planks,s:1.3});pl.box(cx,0,cz+1.5,cx+1.3,2.3,cz+2.8,col('#b37e42'),0,true,{layer:LY.planks,s:1.3});addBox(cx,cz,cx+1.3,cz+1.3,1.2);addBox(cx,cz+1.5,cx+1.3,cz+2.8,2.3);}
  }}
 /* quais autour de la ville et pente de la plage */
 {const stone=col('#aaa49a'),wet=col('#55534e'),quay=(a,b,c2,d2)=>{const p=B((a+c2)/2,(b+d2)/2,'plain');p.box(a,-.9,b,c2,.06,d2,stone);p.box(a,-3,b,c2,-.9,d2,wet);};
  for(let z=0;z<1462;z+=60)quay(5.4,z,6,Math.min(1462,z+60));for(let z=0;z<880;z+=60)quay(1590,z,1590.6,Math.min(880,z+60));for(let z=880;z<1462;z+=60)quay(1478,z,1478.6,Math.min(1462,z+60));for(let x=1478;x<1590;x+=56)quay(x,880,Math.min(1590,x+56),880.6);
  for(let x=6;x<1478;x+=46){const e=Math.min(1478,x+46),g=B(x+1,1461,'side');g.quad([[x,-1.05,1464],[e,-1.05,1464],[e,0,1459],[x,0,1459]],[0,.98,.2],col('#b59f76'),3);g.quad([[x,-3,1468],[e,-3,1468],[e,-1.05,1464],[x,-1.05,1464]],[0,.9,.44],col('#8f7f60'),3);}}
 /* plage et ville basse */
 for(let x=20;x<1470;x+=17){const z=1352+R()*92;if(Math.abs(x-PLACES.villa.x)<25)continue;if(R()<.55)tree(x,z,.9+R()*.3,'palm',R);else{const pl=B(x,z,'plain');pl.geo(GEO.cyl,mtx(x,1.2,z,.12,2.4,.12),col('#f2f2ee'));pl.geo(GEO.cone,mtx(x,2.5,z,3.6,.9,3.6),col(pick(['#e8313f','#2f6bff','#ffb000','#19b37a','#ff4fa3'],R)));pl.box(x+1,.08,z-.5,x+3,.18,z+.6,col(pick(['#ffffff','#23c4d8','#ff8a3d'],R)));}}
 /* bande ouest et collines */
 for(let k=0;k<620;k++){const x=14+R()*1560,z=14+R()*270;if(Math.abs(x-660)<16||Math.abs(x-250)<16||(Math.abs(z-130)<15&&x>230&&x<690)||dist(x,z,660,112)<22)continue;tree(x,z,.8+R()*.9,R()<.6?'pine':'oak',R);}
 for(let k=0;k<200;k++){const x=14+R()*88,z=300+R()*1020;tree(x,z,.8+R()*.5,'oak',R);}
 for(let k=0;k<50;k++){const x=1384+R()*90,z=300+R()*420;tree(x,z,.8+R()*.5,'pine',R);}
 {const p=B(660,110,'plain');p.box(648,0,100,672,.35,116,col('#b9936a'),0,true,{layer:LY.planks});for(let x=648;x<=672;x+=4)p.box(x-.1,0,100,x+.1,1.3,100.2,col('#8a6a48'));p.box(648,1.2,100,672,1.35,100.2,col('#8a6a48'));}
 gare();
 G.rue.poser({B,col,addBox,lampadaire,lampPts,garee,herbeNon,scene,canvas,tree});
 quais(rng(4242));
 plage(rng(5151));
 /* grues et bateaux décoratifs */
 for(const[cx,cz]of[[1466,940],[1466,1080],[1466,1240]]){const p=B(cx,cz,'plain'),y=col('#f4b21e');for(const[a,b]of[[-4,-4],[4,-4],[-4,4],[4,4]])p.box(cx+a-.5,0,cz+b-.5,cx+a+.5,26,cz+b+.5,y);p.box(cx-6,26,cz-6,cx+6,28,cz+6,y);p.box(cx-4,28,cz-1,cx+38,29,cz+1,y);p.box(cx+28,18,cz-.1,cx+28.2,28,cz+.1,col('#222633'));p.box(cx+25,15.5,cz-2,cx+31,18,cz+2,col('#2f7fd9'));addBox(cx-4.5,cz-4.5,cx+4.5,cz+4.5,26);}
 /* circuit de karting */
 {const P=PLACES.kart.lot,cx=(P.x0+P.x1)/2,cz=(P.z0+P.z1)/2,p=B(cx,cz,'plain'),rx=(P.x1-P.x0)/2-5,rz=(P.z1-P.z0)/2-5;for(let k=0;k<30;k++){const a=k/30*6.283;p.geo(GEO.cyl,mtx(cx+Math.cos(a)*rx*.45,.5,cz+Math.sin(a)*rz*.45,1.2,1,1.2),col(k%2?'#e8313f':'#ffffff'));}addBox(cx-rx*.45,cz-rz*.45,cx+rx*.45,cz+rz*.45,1);
  PLACES.kart.x=cx;PLACES.kart.z=P.z0-2.5;PLACES.kart.track={cx,cz,rx:rx*.75,rz:rz*.75};sign(cx,4,P.z1,Math.PI,14,'TURBO PISTE','#ff2fa0');}
 }

/* ---------- initialisation ---------- */
/* images en textures three.js */
function photo(nom,repli,lin){const im=G.assets.img(nom);let t;if(im)t=new T.Texture(im);else{const c=document.createElement('canvas');c.width=c.height=4;const g=c.getContext('2d');g.fillStyle=repli;g.fillRect(0,0,4,4);t=new T.Texture(c);}
 if(!lin)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.needsUpdate=true;return t;}
function geoLot(L){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(L.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(L.n,3));g.setAttribute('color',new T.Float32BufferAttribute(L.c,3));g.setAttribute('uv',new T.Float32BufferAttribute(L.u,2));g.setIndex(new T.BufferAttribute(new Uint32Array(L.i),1));g.computeBoundingSphere();return g;}
function init(sc,rd){scene=sc;renderer=rd;
 GEO={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,7),cyl14:new T.CylinderGeometry(.5,.5,1,14),cone:new T.ConeGeometry(.5,1,7),peak:new T.ConeGeometry(.5,1,7),ico:new T.IcosahedronGeometry(.5,1),dome:new T.SphereGeometry(.5,10,5,0,6.283,0,1.571),ring:new T.TorusGeometry(.45,.06,5,12)};
 G.render.init(scene,renderer);
 const P=G.qualite.profil,F=G.tex.facades(P.facPx),S=G.tex.ground(P.solPx);
 U.uTex.value=F.coul;U.uNor.value=F.nor;U.uGT.value=S.coul;U.uGN.value=S.nor;U.uInt.value=photo('interieurs','#6a5a48');U.uInt.value.wrapS=U.uInt.value.wrapT=T.ClampToEdgeWrapping;
 hideTex=new T.DataTexture(CACHE,64,64,T.RGBAFormat);hideTex.needsUpdate=true;U.uHide.value=hideTex;
 mats={city:G.render.suivre(cityMat()),ground:G.render.suivre(groundMat()),
  mob:G.render.suivre(new T.MeshStandardMaterial({map:photo('mobilier','#4a4a4e'),normalMap:photo('mobilier_nor','#8080ff',true),roughnessMap:photo('mobilier_rugo','#a0a0a0',true),vertexColors:true,roughness:1,metalness:.12})),
  veg:G.render.suivre(new T.MeshStandardMaterial({map:photo('feuilles','#4a6a3a'),vertexColors:true,alphaTest:.45,side:T.DoubleSide,roughness:.8}),.8),
  loin:G.render.suivre(new T.MeshStandardMaterial({map:photo('arbre','#4a6a3a'),vertexColors:true,alphaTest:.4,side:T.DoubleSide,roughness:.95}),.8)};
 /* les cartes de feuilles gardent la même normale des deux côtés (sinon l'envers est noir) */
 mats.palme=G.render.suivre(new T.MeshStandardMaterial({color:'#4f7a2c',vertexColors:true,side:T.DoubleSide,roughness:.6}),.8);
 for(const k of['veg','loin','palme'])G.relief.feuillage(mats[k],k);
 G.relief.init(Object.values(PLACES));
 buildCity();
 G.bati.finir(scene);
 for(const b of boxes)if(b.h>2.3&&b.x1-b.x0>2&&b.z1-b.z0>2)shadowBoxes.push(b);
 lightmap();
 const prof=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});prof.onBeforeCompile=sh=>{sh.uniforms.uHide=U.uHide;sh.vertexShader=HIDE_VS+'\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+HIDE_VP);};prof.customProgramCacheKey=()=>'profVille';
 chunks.forEach(c=>{c.group=new T.Group();const add=(geo,mat,porte,dans)=>{const m=new T.Mesh(serrer(geo),mat);m.matrixAutoUpdate=false;m.userData.ombre=false;m.castShadow=porte;m.receiveShadow=true;(dans||c.group).add(m);return m;};
  if(c.b.city)add(c.b.city.build(),mats.city,true).customDepthMaterial=prof;if(c.b.det)c.det=add(c.b.det.build(),mats.city,true);
  if(c.b.gnd){const s=c.b.gnd.s,m=add(c.b.gnd.build(),mats.ground,false);m.geometry.setAttribute('aSurf',new T.Float32BufferAttribute(s,1));G.render.sansReflet.push(m);}
  c.proche=new T.Group();c.group.add(c.proche);
  if(c.m.mob)add(geoLot(c.m.mob),mats.mob,true,c.proche);if(c.m.veg)add(geoLot(c.m.veg),mats.veg,true);if(c.m.loin)add(geoLot(c.m.loin),mats.loin,true);if(c.m.palme)add(geoLot(c.m.palme),mats.palme,true);
  if(c.voit){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(c.voit.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(c.voit.n,3));g.setAttribute('color',new T.Float32BufferAttribute(c.voit.c,3));g.setAttribute('shine',new T.Float32BufferAttribute(c.voit.s,1));g.setIndex(new T.BufferAttribute(new Uint32Array(c.voit.i),1));g.computeBoundingSphere();
   /* sur téléphone, les voitures garées ne projettent pas d'ombre (leurs triangles seraient dessinés deux fois) */
   c.autos=add(g,G.render.voiture(),G.qualite.niveau==='high');c.autos.userData.ombre=true;delete c.voit;}
  delete c.b;delete c.w;delete c.m;scene.add(c.group);});
 buildSigns();
 G.render.lampes=lampPts;G.relief.lointain(scene);G.relief.herbes(scene,herbeRects,near,herbeNon);
 /* eau */
 const wm=waterMat();water=new T.Mesh(new T.PlaneGeometry(4800,4800),wm);water.rotation.x=-Math.PI/2;water.position.set(800,-1.1,800);scene.add(water);G.render.sansReflet.push(water);
 
/* halos des lampadaires */
 const dot=canvas(64,64,g=>{const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.2,'rgba(255,255,255,.3)');gr.addColorStop(.6,'rgba(255,255,255,.06)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);});
 const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(lampPts,3));lampGlow=new T.Points(lg,new T.PointsMaterial({map:dot,size:2.6,color:0xffb870,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}));scene.add(lampGlow);
 const rp=new Float32Array(700*6);const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(rp,3));rain=new T.LineSegments(rg,new T.LineBasicMaterial({color:0x9fb6d8,transparent:true,opacity:.28,depthWrite:false}));rain.frustumCulled=false;rain.visible=false;scene.add(rain);
 rain.userData.drops=Array.from({length:700},()=>[Math.random()*50-25,Math.random()*22,Math.random()*50-25]);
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
function detail(px,pz){if(!G.assets.kit)return;const R=G.qualite.profil.relief;let change=false;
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
 const wet=weather==='pluie',c=cam.position||cam;
 G.render.ambiance(dt,time,cam,px,pz,weather,night);G.bati.maj(cam);
 G.relief.brume(scene.fog);G.relief.update(px,pz);
 lampGlow.material.opacity=night*.7;lampGlow.visible=night>.02;
 if(signMat)signMat.color.setScalar(.8+1.5*night);
 rain.visible=wet;if(wet){const p=rain.geometry.attributes.position.array,D=rain.userData.drops;for(let j=0;j<700;j++){const d=D[j];d[1]-=dt*26;if(d[1]<0){d[1]+=22;d[0]=Math.random()*50-25;d[2]=Math.random()*50-25;}const o=j*6;p[o]=c.x+d[0];p[o+1]=c.y-10+d[1];p[o+2]=c.z+d[2];p[o+3]=p[o]+.05;p[o+4]=p[o+1]+.8;p[o+5]=p[o+2];}rain.geometry.attributes.position.needsUpdate=true;}
 /* on n'affiche que les quartiers proches */
 const P=G.qualite.profil;chunks.forEach(q=>{const dx=Math.abs(q.cx-px),dz=Math.abs(q.cz-pz),loin=scene.fog.far+120;q.group.visible=dx<loin&&dz<loin;
  const pres=Math.hypot(Math.max(dx-CH/2,0),Math.max(dz-CH/2,0))<P.mobilier;if(q.det)q.det.visible=pres;q.proche.visible=pres;if(q.autos)q.autos.visible=Math.hypot(Math.max(dx-CH/2,0),Math.max(dz-CH/2,0))<P.autos;});
 if((image++%6)===0||premier)detail(px,pz);}

/* image de la carte (nord en haut) */
let mapImg=null;
function mapImage(){if(mapImg)return mapImg;const S=800,k=S/SIZE,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');g.scale(k,k);
 g.fillStyle='#1d5f8f';g.fillRect(0,0,SIZE,SIZE);const R=(x,z,w,h,f)=>{g.fillStyle=f;g.fillRect(x,z,w,h);};
 R(6,0,1472,1462,'#3b415e');R(1478,0,112,880,'#3b415e');R(6,0,1584,288,'#2f6b45');R(6,1330,1472,132,'#cdb27c');R(520,300,560,430,'#4a3f78');R(20,300,490,880,'#5a5a3e');R(1090,300,280,430,'#55545c');R(1090,790,385,530,'#44566e');
 R(0,728,SIZE,44,'#1d5f8f');
 g.fillStyle='#c9d1e6';XS.forEach(x=>g.fillRect(x-HALF,ZS[0]-HALF,HALF*2,ZS[ZS.length-1]-ZS[0]+HALF*2));ZS.forEach(z=>g.fillRect(XS[0]-HALF,z-HALF,XS[XS.length-1]-XS[0]+HALF*2,HALF*2));
 g.fillRect(652,130,16,170);g.fillRect(242,130,16,170);g.fillRect(250,122,418,16);
 g.fillStyle='rgba(12,14,30,.55)';for(const b of boxes){if(b.x1-b.x0>5)g.fillRect(b.x0,b.z0,b.x1-b.x0,b.z1-b.z0);}
 return mapImg=c;}
/* fond sombre de la minicarte */
let miniImg=null;
function miniImage(){if(miniImg)return miniImg;const S=1024,k=S/SIZE,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');g.scale(k,k);const R=(x,z,w,h,f)=>{g.fillStyle=f;g.fillRect(x,z,w,h);};
 R(0,0,SIZE,SIZE,'#24445a');R(6,0,1472,1462,'#36404b');R(1478,0,112,880,'#36404b');R(6,0,1584,288,'#2c4438');R(6,1330,1472,132,'#6b6450');R(0,728,SIZE,44,'#24445a');
 const routes=(l,f)=>{g.fillStyle=f;XS.forEach(x=>g.fillRect(x-l,ZS[0]-HALF,l*2,ZS[ZS.length-1]-ZS[0]+HALF*2));ZS.forEach(z=>g.fillRect(XS[0]-HALF,z-l,XS[XS.length-1]-XS[0]+HALF*2,l*2));g.fillRect(660-l,130,l*2,170);g.fillRect(250-l,130,l*2,170);g.fillRect(250,130-l,418,l*2);};
 routes(HALF+SIDE,'#4a5663');routes(HALF,'#66737f');
 g.fillStyle='#232c36';for(const b of boxes)if(b.x1-b.x0>2&&b.z1-b.z0>2&&b.h>2)g.fillRect(b.x0,b.z0,b.x1-b.x0,b.z1-b.z0);
 return miniImg=c;}
return{SIZE,HALF,SIDE,XS,ZS,init,update,miniImage,isWater,district,DNAME,boxes,addBox,near,ground,collide,clear,ladders,nodes,adj,nearestNode,route,PLACES,mapImage,Builder,mtx,col,canvas,
 get night(){return night},get weather(){return weather},setWeather(w){weather=w;weatherT=200;}};
})();

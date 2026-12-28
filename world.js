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
function addBox(x0,z0,x1,z1,h,tag){const b={x0,z0,x1,z1,h,tag};boxes.push(b);for(let i=Math.floor(x0/CELL);i<=Math.floor(x1/CELL);i++)for(let j=Math.floor(z0/CELL);j<=Math.floor(z1/CELL);j++){const k=i*1000+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b);}return b;}
function near(x,z,r){const out=new Set();for(let i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++)for(let j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++){const l=grid.get(i*1000+j);if(l)for(const b of l)out.add(b);}return out;}
/* hauteur du sol sous un point, pour un corps dont les pieds sont à y */
function ground(x,z,y,r){let h=0;const m=r||.25;for(const b of near(x,z,2))if(x>b.x0-m&&x<b.x1+m&&z>b.z0-m&&z<b.z1+m&&b.h<=y+.55&&b.h>h)h=b.h;return h;}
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
let scene,renderer,mats,chunks=new Map(),lampPts=[],signs=[],signMat,water,hemi,sun,sky,stars,rain,lampGlow,shadowBoxes=[],trunks=[];
const CH=200;
const U={uTex:{value:null},uDet:{value:null},uLight:{value:null},uNight:{value:0},uWet:{value:0},uSun:{value:1},uTop:{value:new THREE.Color()},uHor:{value:new THREE.Color()}};
const LY={};G.tex.LAYERS.forEach((n,i)=>LY[n]=i);
function chunk(x,z){const k=Math.floor(x/CH)+','+Math.floor(z/CH);let c=chunks.get(k);if(!c){c={cx:(Math.floor(x/CH)+.5)*CH,cz:(Math.floor(z/CH)+.5)*CH,b:{},w:{}};chunks.set(k,c);}return c;}
/* un seul maillage « ville » par quartier : couche de texture, graine, lueur et occlusion par sommet */
function City(){Builder.call(this);this.i=[];}
City.prototype=Object.create(Builder.prototype);
City.prototype.face=function(a,b,c,d,n,color,uv,layer,seed,glow,ao){const A=ao||[1,1,1,1],O=[0,1,2,0,2,3];this.quad(a,b,c,d,n,color,uv);for(const k of O)this.i.push(layer,seed,glow,A[k]);};
City.prototype.build=function(){const g=Builder.prototype.build.call(this);g.setAttribute('aInfo',new T.Float32BufferAttribute(this.i,4));return g;};
const cityOf=(c,key)=>c.b[key]||(c.b[key]=new City());
const DESAT=new Map();
function soft(color,k){const key=color.getHex()+':'+k;let c=DESAT.get(key);if(!c){const l=color.r*.3+color.g*.55+color.b*.15;c=color.clone();c.r=lerp(c.r,l,k);c.g=lerp(c.g,l,k);c.b=lerp(c.b,l,k);DESAT.set(key,c);}return c;}
/* boîte dans le maillage ville ; uv en mètres / s */
function cbox(b,x0,y0,z0,x1,y1,z1,color,o){const L=o.layer||0,s=o.s||4,sd=o.seed||0,gl=o.glow||0,w=x1-x0,d=z1-z0,h=y1-y0,uv=l=>[[0,0],[l/s,0],[l/s,h/s],[0,h/s]],ao=o.ao?[o.ao,o.ao,1,1]:null;
 const U2=o.fit?()=>[[0,0],[1,0],[1,1],[0,1]]:uv;
 b.face([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],color,U2(w),L,sd,gl,ao);b.face([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],color,U2(w),L,sd,gl,ao);
 b.face([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],color,U2(d),L,sd,gl,ao);b.face([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],color,U2(d),L,sd,gl,ao);
 if(o.top!==false)b.face([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],color,[[x0/4,z1/4],[x1/4,z1/4],[x1/4,z0/4],[x0/4,z0/4]],L,sd,gl);}
/* les quatre murs d'un étage ou d'un groupe d'étages : une texture = une fenêtre */
function walls(b,x0,z0,x1,z1,y0,y1,color,layer,bay,floor,seed,ao){const nf=Math.max(1,Math.round((y1-y0)/floor)),A=ao?[ao,ao,1,1]:null;
 const side=(ax,az,bx,bz,n)=>{const len=Math.hypot(bx-ax,bz-az),nb=Math.max(1,Math.round(len/bay));b.face([ax,y0,az],[bx,y0,bz],[bx,y1,bz],[ax,y1,az],n,color,[[0,0],[nb,0],[nb,nf],[0,nf]],layer,seed+n[0]*.31+n[2]*.17,0,A);};
 side(x0,z1,x1,z1,[0,0,1]);side(x1,z0,x0,z0,[0,0,-1]);side(x1,z1,x1,z0,[1,0,0]);side(x0,z0,x0,z1,[-1,0,0]);}
/* appuis de fenêtre et balcons en relief (visibles de près seulement) */
function relief(d,x0,z0,x1,z1,y0,y1,color,bay,floor,style,seed){const nf=Math.max(1,Math.round((y1-y0)/floor)),fh=(y1-y0)/nf,R=rng(Math.floor(seed*9973)+3),trim=col('#e4e0d8'),iron=col('#2b2e36');
 for(const[ax,az,bx,bz,nx,nz]of[[x0,z1,x1,z1,0,1],[x1,z0,x0,z0,0,-1],[x1,z1,x1,z0,1,0],[x0,z0,x0,z1,-1,0]]){const len=Math.hypot(bx-ax,bz-az),nb=Math.max(1,Math.round(len/bay)),bw=len/nb,tx=(bx-ax)/len,tz=(bz-az)/len;
  const slab=(u0,u1,y,th,dep,c)=>{const p=[ax+tx*u0,az+tz*u0],q=[ax+tx*u1,az+tz*u1],p2=[p[0]+nx*dep,p[1]+nz*dep],q2=[q[0]+nx*dep,q[1]+nz*dep],uv=[[0,0],[1,0],[1,1],[0,1]];
   d.face([p2[0],y,p2[1]],[q2[0],y,q2[1]],[q2[0],y+th,q2[1]],[p2[0],y+th,p2[1]],[nx,0,nz],c,uv,0,0,0,[.85,.85,1,1]);d.face([p2[0],y+th,p2[1]],[q2[0],y+th,q2[1]],[q[0],y+th,q[1]],[p[0],y+th,p[1]],[0,1,0],c,uv,0,0,0);d.face([p[0],y,p[1]],[q[0],y,q[1]],[q2[0],y,q2[1]],[p2[0],y,p2[1]],[0,-1,0],c,uv,0,0,0,[.55,.55,.55,.55]);};
  for(let f=0;f<Math.min(nf,4);f++)for(let k=0;k<nb;k++){const u=k*bw,y=y0+f*fh;if(style===LY.stone){if(f===1&&k===0){slab(.15,len-.15,y+.03*fh,.1,.55,trim);slab(.2,len-.2,y+fh*.32,.06,.55,iron);}}
    else{slab(u+bw*.27,u+bw*.73,y+fh*.19,.09,.16,trim);if(R()<.07)slab(u+bw*.62,u+bw*.9,y+fh*.02,.45,.3,col('#c9ccd1'));else if(style===LY.home&&f>0&&R()<.1){slab(u+bw*.1,u+bw*.9,y+.04,.12,.7,trim);slab(u+bw*.1,u+bw*.9,y+.95,.07,.7,iron);}}}}}
const AWN=['#a8403a','#2f5d8a','#2f7a55','#b9842f','#6a4a86','#3b3f4a'];
/* enveloppe d'un bâtiment, selon la demande de building() */
function shell(c,x0,y0,z0,x1,y1,z1,color,kind,tile){const b=cityOf(c,'city'),d=cityOf(c,'det'),seed=((x0*.137+z0*.071)%1+1)%1,h=y1-y0;
 if(kind==='glass'){if(y0===0&&y1<=6){walls(b,x0,z0,x1,z1,0,y1,soft(color,.55),LY.lobby,3.4,y1,seed,.8);b.face([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],col('#8a8d94'),[[0,0],[6,0],[6,6],[0,6]],LY.gravel,0,0);}
   else{walls(b,x0,z0,x1,z1,y0,y1,soft(color,.55),LY.glass,3,3.4,seed,.85);if(y0>0)for(const x of[x0,x1])for(const z of[z0,z1])cbox(b,x-.35,y0,z-.35,x+.35,y1+1.4,z+.35,soft(color,.7),{});}return;}
 if(kind==='indus'){walls(b,x0,z0,x1,z1,0,y1,soft(color,.35),LY.indus,6,y1,seed,.7);return;}
 const cc=soft(color,.34);
 if(tile===7){walls(b,x0,z0,x1,z1,0,y1,cc,LY.home,3,2.8,seed,.75);relief(d,x0,z0,x1,z1,0,y1,cc,3,2.8,LY.home,seed);for(const x of[x0,x1])for(const z of[z0,z1])cbox(b,x-.12,0,z-.12,x+.12,y1,z+.12,col('#d9d4c9'),{ao:.7});return;}
 const style=[LY.home,LY.stone,LY.brick,LY.office][Math.floor(seed*97)%4],gh=Math.min(3.6,h),wc=style===LY.brick?soft(cc.clone().multiply(col('#d9a58c')),.1):cc;
 walls(b,x0,z0,x1,z1,0,gh,soft(cc,.3),LY.shop,4.2,gh,seed,.72);
 if(h>gh+1.5){walls(b,x0,z0,x1,z1,gh,h,wc,style,3.1,3.1,seed,.92);relief(d,x0,z0,x1,z1,gh,h,wc,3.1,3.1,style,seed);}
 cbox(b,x0-.22,gh-.12,z0-.22,x1+.22,gh+.18,z1+.22,col('#cfcac0'),{});
 /* stores des boutiques */
 const R=rng(Math.floor(seed*7919)+11);
 for(const[ax,az,bx,bz,nx,nz]of[[x0,z1,x1,z1,0,1],[x1,z0,x0,z0,0,-1],[x1,z1,x1,z0,1,0],[x0,z0,x0,z1,-1,0]]){const len=Math.hypot(bx-ax,bz-az),nb=Math.max(1,Math.round(len/4.2)),bw=len/nb,tx=(bx-ax)/len,tz=(bz-az)/len;
  for(let k=0;k<nb;k++){if(R()>.4)continue;const u0=k*bw+.15,u1=(k+1)*bw-.15,ac=col(AWN[R()*AWN.length|0]),y=gh-.7,p=[ax+tx*u0,az+tz*u0],q=[ax+tx*u1,az+tz*u1],uv=[[0,0],[1,0],[1,1],[0,1]],n=[nx*.5,.86,nz*.5];
   d.face([p[0]+nx*1,y-.45,p[1]+nz*1],[q[0]+nx*1,y-.45,q[1]+nz*1],[q[0],y+.2,q[1]],[p[0],y+.2,p[1]],n,ac,uv,0,0,0);d.face([p[0]+nx*1,y-.68,p[1]+nz*1],[q[0]+nx*1,y-.68,q[1]+nz*1],[q[0]+nx*1,y-.45,q[1]+nz*1],[p[0]+nx*1,y-.45,p[1]+nz*1],[nx,0,nz],soft(ac,.2),uv,0,0,0);}}}
/* ce que renvoie B(x,z,genre) : même vocabulaire qu'avant, rangé dans les maillages fusionnés */
const GROUND={'#8d93a6':['#6c6e75',0],'#4f9a48':['#4d7a3c',2],'#6fae52':['#62904a',2],'#79a860':['#6f8c4e',2],'#eed39a':['#dcc497',3],'#565e7a':['#8d8f97',1],'#8b8f9c':['#7d8088',0],'#7d7f88':['#74757c',0],
 '#c2603e':['#a8583c',0],'#3c4152':['#3f4248',0],'#e6d2a8':['#d8c6a0',1],'#777f9c':['#9a9ca6',1],'#b9bcc4':['#adaca8',1]};
function wrapper(c,kind){
 if(kind==='ground'||kind==='side'||kind==='mark'){const b=c.b.gnd||(c.b.gnd=Object.assign(new Builder(),{s:[]}));
  return{flat(x0,z0,x1,z1,y,color){let cc=color,sf=4;if(kind!=='mark'){const m=GROUND['#'+color.getHexString()];if(m){cc=col(m[0]);sf=m[1];}else sf=0;}else y=Math.max(y,.04);
    b.flat(x0,z0,x1,z1,y,cc);for(let i=0;i<6;i++)b.s.push(sf);},
   quad(P,n,color,sf){b.quad(P[0],P[1],P[2],P[3],n,color);for(let i=0;i<6;i++)b.s.push(sf);}};}
 if(kind==='glass'||kind==='home'||kind==='indus')return{box(x0,y0,z0,x1,y1,z1,color,tile){shell(c,x0,y0,z0,x1,y1,z1,color,kind,tile);}};
 const b=cityOf(c,'city'),glow=kind==='neon'?1:0;
 return{
  box(x0,y0,z0,x1,y1,z1,color,tile,top,o){cbox(b,x0,y0,z0,x1,y1,z1,color,Object.assign({top:top!==false,glow},o||{}));},
  flat(x0,z0,x1,z1,y,color,layer){b.face([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],[0,1,0],color,[[x0/6,-z1/6],[x1/6,-z1/6],[x1/6,-z0/6],[x0/6,-z0/6]],layer||0,0,glow);},
  quad(P0,P1,P2,P3,n,color,layer){const l=Math.hypot(P1[0]-P0[0],P1[2]-P0[2])/3,h=Math.hypot(P3[1]-P0[1],P3[2]-P0[2],P3[0]-P0[0])/3;b.face(P0,P1,P2,P3,n,color,[[0,0],[l,0],[l,h],[0,h]],layer||0,0,glow);},
  geo(g,m,color){const n0=b.p.length/3;Builder.prototype.geo.call(b,g,m,color);for(let i=b.p.length/3-n0;i>0;i--)b.i.push(0,0,glow,1);}};}
const B=(x,z,kind)=>{const c=chunk(x,z);return c.w[kind]||(c.w[kind]=wrapper(c,kind));};

/* ---------- matériaux ---------- */
const NOISE_GLSL='float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}';
const SKY_REFL='vec3 skyRefl(vec3 r){vec3 c=mix(uHor,uTop,smoothstep(0.,.55,r.y));return r.y<0.?c*.4:c;}';
function patch(mat,vs,vb,fs,colorCode,emitCode,outCode,key){mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
  sh.vertexShader=vs+'\nvarying vec3 vW;varying vec3 vN;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vN=normal;\n'+vb);
  sh.fragmentShader='uniform float uNight,uWet,uSun;uniform vec3 uTop,uHor;uniform sampler2D uLight;varying vec3 vW;varying vec3 vN;\n'+fs+NOISE_GLSL+SKY_REFL+'\n'+sh.fragmentShader
   .replace('#include <color_fragment>',colorCode).replace('#include <emissivemap_fragment>',emitCode).replace('#include <opaque_fragment>',outCode+'\n#include <opaque_fragment>');};
 mat.customProgramCacheKey=()=>key;return mat;}
function cityMat(){return patch(new T.MeshLambertMaterial({vertexColors:true}),
 'attribute vec4 aInfo;varying vec2 vT;varying vec4 vI;','vT=uv;vI=aInfo;',
 'precision highp sampler2DArray;uniform sampler2DArray uTex;varying vec2 vT;varying vec4 vI;',
 `float lay=floor(vI.x+.5);vec4 tx=texture(uTex,vec3(vT,lay));
  float glass=smoothstep(.7,.92,tx.a),keep=smoothstep(.15,.4,tx.a);
  vec3 tint=mix(mix(vColor,vec3(1.),keep),mix(vColor,vec3(1.),.6),glass);
  diffuseColor.rgb=tx.rgb*tint*vI.w;
  vec2 cell=floor(vT)+floor(vI.y*97.)*vec2(7.,13.);float h1=h21(cell),h2=h21(cell+31.7);
  float ratio=abs(lay-7.)<.5?.7:abs(lay-12.)<.5?.28:abs(lay-6.)<.5?.05:.07+.13*fract(vI.y*7.13);
  float lit=step(1.-ratio,h1)*glass*uNight;
  if(glass>0.&&h2<.3&&abs(lay-7.)>.5)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.04,glass*step(fract(vT.y),.45+h2));
  vec4 lm=texture2D(uLight,vW.xz/1600.);
  diffuseColor.rgb*=1.-lm.b*.22*uSun*(1.-smoothstep(2.,14.,vW.y));
  if(vI.z>.5)diffuseColor.rgb=vec3(0.);`,
 `#include <emissivemap_fragment>
  vec3 warm=h2<.8?mix(vec3(1.,.55,.2),vec3(1.,.78,.45),h1):vec3(.55,.7,.95);
  totalEmissiveRadiance+=warm*lit*(.35+.5*h2)*(.6+.8*tx.r)*(abs(lay-12.)<.5?.4:abs(lay-7.)<.5?.75:1.);
  totalEmissiveRadiance+=diffuseColor.rgb*lm.g*uNight*1.6*(1.-smoothstep(1.,7.,vW.y));
  if(vI.z>.5)totalEmissiveRadiance=vI.z<1.5?vColor*(.7+.55*uNight):vColor*(.25+1.5*uNight);`,
 `if(glass>0.){vec3 V=normalize(vW-cameraPosition),nn=normalize(vN);float f=.1+.7*pow(1.-clamp(dot(-V,nn),0.,1.),3.);outgoingLight=mix(outgoingLight,skyRefl(reflect(V,nn)),glass*f*(1.-lit));}`,'city');}
function groundMat(){return patch(new T.MeshLambertMaterial({vertexColors:true}),
 'attribute float aSurf;varying float vS;varying vec2 vG;','vS=aSurf;{float s=floor(aSurf+.5);vG=vW.xz/(s<.5?7.:s<1.5?5.2:s<2.5?6.:s<3.5?9.:7.);}',
 'uniform sampler2D uDet;varying float vS;varying vec2 vG;',
 `float s=floor(vS+.5);vec4 det=texture2D(uDet,vG),mac=texture2D(uDet,vW.xz/61.+.37),mac2=texture2D(uDet,vW.zx/17.+.11);
  float d=s<.5?det.r:s<1.5?det.g:s<2.5?det.b:s<3.5?det.a:mix(.5,det.r,.55);
  float big=1.+(mac.b-.5)*.55+(mac2.b-.5)*(s>1.5&&s<2.5?.5:.18);
  diffuseColor.rgb=vColor*(d*2.)*(s>3.5?1.:big);
  vec4 lm=texture2D(uLight,vW.xz/1600.);
  diffuseColor.rgb*=(1.-lm.r*.5)*(1.-lm.b*.3*uSun);
  float wet=uWet*(s>2.5&&s<3.5?.4:1.),pud=smoothstep(.5,.62,mac2.b)*wet;
  diffuseColor.rgb*=1.-.38*wet;`,
 `#include <emissivemap_fragment>
  totalEmissiveRadiance+=(diffuseColor.rgb+.02)*lm.g*uNight*vec3(1.,.72,.4)*3.;`,
 `if(wet>0.){vec3 V=normalize(vW-cameraPosition);float f=.04+.96*pow(1.-clamp(-V.y,0.,1.),4.);outgoingLight=mix(outgoingLight,skyRefl(reflect(V,vec3(0.,1.,0.)))*.9+vec3(1.,.7,.35)*lm.g*uNight*.8,clamp(f*(.35+.6*pud),0.,.85)*wet);}`,'ground');}
function waterMat(){const m=new T.ShaderMaterial({fog:true,uniforms:Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog),{uN:{value:G.tex.water()},uT:{value:0},uSunD:{value:new T.Vector3(0,1,0)},uSunC:{value:new T.Color()},uTop:U.uTop,uHor:U.uHor,uNight:U.uNight}),
 vertexShader:'varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){vW=(modelMatrix*vec4(position,1.)).xyz;vec4 mvPosition=viewMatrix*vec4(vW,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
 fragmentShader:`uniform sampler2D uN;uniform float uT,uNight;uniform vec3 uSunD,uSunC,uTop,uHor;varying vec3 vW;
 #include <fog_pars_fragment>
 ${SKY_REFL}
 void main(){vec2 p=vW.xz;
  vec4 a=texture2D(uN,p/23.+uT*vec2(.021,.013)),b=texture2D(uN,p/9.3+uT*vec2(-.027,.019)),c=texture2D(uN,p/71.-uT*vec2(.006,.004));
  vec2 g=(a.rg-.5)*.55+(b.rg-.5)*.4+(c.rg-.5)*.6;vec3 n=normalize(vec3(-g.x,1.,-g.y)),V=normalize(cameraPosition-vW),r=reflect(-V,n);r.y=abs(r.y);
  float f=.03+.97*pow(1.-clamp(dot(n,V),0.,1.),4.);
  /* distance à la côte */
  float dc=1e3;if(p.y>1461.&&p.x<1478.)dc=p.y-1462.;if(p.y>727.&&p.y<773.&&p.x>5.&&p.x<1479.)dc=min(p.y-728.,772.-p.y);
  if(p.x<7.&&p.y>0.&&p.y<1462.)dc=min(dc,6.-p.x);if(p.x>1477.&&p.y>879.&&p.y<1462.)dc=min(dc,p.x-1478.);if(p.x>1589.&&p.y<881.)dc=min(dc,p.x-1590.);dc=max(dc,0.);
  vec3 deep=mix(vec3(.004,.045,.075),vec3(.03,.17,.18),exp(-dc/9.))*(1.-.75*uNight);
  vec3 col=mix(deep,skyRefl(r),clamp(f,0.,.9));
  float s=max(dot(r,uSunD),0.);col+=uSunC*(pow(s,220.)*2.2+pow(s,30.)*.12)*(1.-.7*uNight);
  float wave=sin(dc*2.4-uT*1.8+c.b*9.)*.5+.5;
  float foam=smoothstep(.55,.95,b.b+wave*.35)*smoothstep(4.5,.3,dc)+smoothstep(.9,.0,dc+(a.b-.5)*1.6);
  col=mix(col,vec3(.75,.82,.85)*(1.-.7*uNight),clamp(foam,0.,.9));
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
 }`});return m;}
/* ombres et lumières cuites dans une carte vue de dessus : R contact, V lampadaires, B ombres portées */
function lightmap(){const S=G.save.quality==='low'?1024:2048,k=S/SIZE;
 const layer=draw=>{const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');draw(g);return c;};
 /* forme floue : on la dessine hors champ et on ne garde que son ombre */
 const soft2=(g,color,blur,path)=>{g.save();g.shadowColor=color;g.shadowBlur=blur*k;g.shadowOffsetX=S*2;g.translate(-S*2,0);g.fillStyle='#000';g.beginPath();path();g.fill();g.restore();};
 const contact=layer(g=>{for(const b of shadowBoxes)soft2(g,'rgba(255,0,0,.85)',3.5,()=>g.rect((b.x0-.7)*k,(b.z0-.7)*k,(b.x1-b.x0+1.4)*k,(b.z1-b.z0+1.4)*k));
  for(const t of trunks)soft2(g,'rgba(255,0,0,.55)',2,()=>g.arc(t.x*k,t.z*k,1.7*t.s*k,0,6.3));});
 const lamps=layer(g=>{g.globalCompositeOperation='lighter';for(let i=0;i<lampPts.length;i+=3){const x=lampPts[i]*k,y=lampPts[i+2]*k,r=11*k,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(0,235,0,1)');gr.addColorStop(.45,'rgba(0,110,0,1)');gr.addColorStop(1,'rgba(0,0,0,1)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);}});
 const cast=layer(g=>{for(const b of shadowBoxes){const l=Math.min(30,b.h),dx=l*.6,dz=-l*.42;
   soft2(g,'rgba(0,0,255,.9)',2.5,()=>{const P=[[b.x0,b.z1],[b.x0,b.z0],[b.x0+dx,b.z0+dz],[b.x1+dx,b.z0+dz],[b.x1+dx,b.z1+dz],[b.x1,b.z1]];P.forEach((p,i)=>g[i?'lineTo':'moveTo'](p[0]*k,p[1]*k));});}
  for(const t of trunks)soft2(g,'rgba(0,0,255,.7)',2,()=>g.ellipse((t.x+2.2*t.s)*k,(t.z-1.5*t.s)*k,2.2*t.s*k,1.7*t.s*k,-.6,0,6.3));});
 const out=layer(g=>{g.fillStyle='#000';g.fillRect(0,0,S,S);g.globalCompositeOperation='lighter';for(const c of[contact,lamps,cast])g.drawImage(c,0,0);});
 const t=new T.CanvasTexture(out);t.flipY=false;return t;}
/* toutes les enseignes : une seule image et un seul maillage */
function buildSigns(){const cells=new Map();for(const s of signs){const k=s.text+'|'+s.color;if(!cells.has(s.text))cells.set(s.text,{i:cells.size,color:s.color,text:s.text});s.cell=cells.get(s.text);}
 const tex=canvas(2048,2048,g=>{for(const c of cells.values()){g.save();g.translate((c.i%4)*512,Math.floor(c.i/4)*128);g.fillStyle='#12101f';g.fillRect(0,0,512,128);g.strokeStyle=c.color;g.lineWidth=7;g.strokeRect(10,10,492,108);
   g.shadowColor=c.color;g.shadowBlur=18;g.fillStyle=c.color;g.font='800 66px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(c.text,256,68,460);g.shadowBlur=0;g.fillStyle='rgba(255,255,255,.6)';g.fillText(c.text,256,68,460);g.restore();}});
 const b=new Builder(),white=col('#ffffff');for(const s of signs){const c=s.cell,u0=(c.i%4)/4,u1=u0+.25,v1=1-Math.floor(c.i/4)/16,v0=v1-1/16,cs=Math.cos(s.ry),sn=Math.sin(s.ry),hw=s.w/2,hh=s.w/8,
   P=(a,dy)=>[s.x+cs*a,s.y+dy,s.z-sn*a];b.quad(P(-hw,-hh),P(hw,-hh),P(hw,hh),P(-hw,hh),[sn,0,cs],white,[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]);}
 signMat=new T.MeshBasicMaterial({map:tex});scene.add(new T.Mesh(b.build(),signMat));}

function sign(x,y,z,ry,w,text,color){signs.push({x,y,z,ry,w,text,color});}

const HOUSE_C=['#ffb4a2','#ffd6a5','#a9def9','#c8f2b0','#e4c1f9','#f9e79f','#f4a582','#9ad1d4'],ROOF_C=['#b5452f','#35506b','#6d3b7a','#2f6b55','#c06a2b'];
const TOWER_C=['#aac4ee','#c9b3ff','#9fe0e8','#ffc2e0','#b8c2d8','#8fa8d8'],NEON=['#ff2fa0','#23e6ff','#ffd166','#8cff70','#b56bff','#ff6a3d'];
const WORDS=['NOVA','SUSHI 24','CYBERIA','ÉLEC+','MIAM','ZÉRO','HOLO','RAMEN','PIXEL','WATT','ORBITAL','LUNE BLEUE','KAIZO','NYX','PICO','BRUMO','SPHÈRE','TOKI'];

function tree(x,z,s,type,R){const b=B(x,z,'plain');trunks.push({x,z,s});if(type==='palm'){for(let i=0;i<4;i++)b.geo(GEO.cyl,mtx(x+i*i*.08*s,(1+i*1.7)*s,z,(.5-i*.06)*s,1.8*s,(.5-i*.06)*s),col(i%2?'#a9764a':'#8f5f3a'));
  const tx=x+1.3*s;for(let k=0;k<7;k++){const a=k/7*6.283;b.geo(GEO.box,mtx(tx+Math.cos(a)*1.7*s,7.4*s,z+Math.sin(a)*1.7*s,3.6*s,.12,.9*s,-a,0,-.35),col('#37a34a'));}b.geo(GEO.ico,mtx(tx,7.4*s,z,.9*s,.9*s,.9*s),col('#7a4a25'));}
 else if(type==='pine'){b.geo(GEO.cyl,mtx(x,1*s,z,.6*s,2*s,.6*s),col('#6b4a30'));b.geo(GEO.cone,mtx(x,3.8*s,z,4*s,4.6*s,4*s),col('#29573f'));b.geo(GEO.cone,mtx(x,6.2*s,z,2.9*s,3.8*s,2.9*s),col('#356a4a'));}
 else{const c=['#3f7d44','#558f3c','#3a7558','#74983c','#d98aa8'][Math.floor(R()*(R()<.12?5:4))];b.geo(GEO.cyl,mtx(x,1.3*s,z,.55*s,2.6*s,.55*s),col('#6b4a30'));b.geo(GEO.ico,mtx(x,3.8*s,z,3.8*s,3.3*s,3.8*s,R()*6),col(c));b.geo(GEO.ico,mtx(x+.8*s,5.1*s,z-.4*s,2.2*s,2*s,2.2*s),col(c));}
 addBox(x-.3,z-.3,x+.3,z+.3,4);}

let GEO;
function building(lot,kind,colorOverride,R){const g=1.2,x0=lot.x0+g,z0=lot.z0+g,x1=lot.x1-g,z1=lot.z1-g,mx=(x0+x1)/2,mz=(z0+z1)/2,w=x1-x0,d=z1-z0;
 if(kind==='tower'){const h=34+R()*46,c=col(colorOverride||pick(TOWER_C,R)),base=5;B(mx,mz,'glass').box(x0,0,z0,x1,base,z1,c,12);B(mx,mz,'glass').box(x0+2,base,z0+2,x1-2,h,z1-2,c,12,false);
  B(mx,mz,'plain').box(x0+2,h,z0+2,x1-2,h+.8,z1-2,col('#39415c'));B(mx,mz,'plain').box(mx-3,h+.8,mz-3,mx+3,h+4,mz+3,col('#4b5578'));
  const nc=col(pick(NEON,R));const nb=B(mx,mz,'neon');nb.box(x0+1.8,h-1,z0+1.8,x1-1.8,h-.4,z1-1.8,nc,0,false);nb.box(x0+1.8,base,z1-2.05,x0+2.3,h,z1-1.85,nc);nb.box(x1-2.3,base,z0+1.85,x1-1.8,h,z0+2.05,nc);
  nb.box(x0-.05,base-.5,z0-.05,x1+.05,base-.2,z1+.05,col(pick(NEON,R)),0,false);
  addBox(x0,z0,x1,z1,h);return h;}
 if(kind==='house'){const h=4.6+R()*2,c=col(colorOverride||pick(HOUSE_C,R)),hx0=x0+3,hx1=x1-3,hz0=z0+3,hz1=z1-3;B(mx,mz,'home').box(hx0,0,hz0,hx1,h,hz1,c,7,false);
  const rc=col(pick(ROOF_C,R)),p=B(mx,mz,'plain'),zm=(hz0+hz1)/2,rh=2.8,o=.6,n=new T.Vector3(0,(hz1-hz0)/2,rh).normalize();
  p.quad([hx0-o,h,hz1+o],[hx1+o,h,hz1+o],[hx1+o,h+rh,zm],[hx0-o,h+rh,zm],[0,n.y,n.z],rc,LY.tiles);p.quad([hx1+o,h,hz0-o],[hx0-o,h,hz0-o],[hx0-o,h+rh,zm],[hx1+o,h+rh,zm],[0,n.y,-n.z],rc,LY.tiles);
  p.quad([hx1,h,hz1],[hx1,h,hz0],[hx1,h+rh,zm],[hx1,h+rh,zm],[1,0,0],c);p.quad([hx0,h,hz0],[hx0,h,hz1],[hx0,h+rh,zm],[hx0,h+rh,zm],[-1,0,0],c);
  p.box(mx-.7,0,hz1-.05,mx+.7,2.4,hz1+.12,col('#6b3f2a'));p.box(mx-.7,0,hz0-.12,mx+.7,2.4,hz0+.05,col('#6b3f2a'));
  addBox(hx0,hz0,hx1,hz1,h+1.4);tree(x0+1.2,z0+1.2,.6,'oak',R);return h;}
 if(kind==='hangar'){const h=9+R()*5,c=col(colorOverride||pick(['#c9ccd6','#d98b5f','#8fa9c4','#b3b89a'],R));B(mx,mz,'indus').box(x0,0,z0,x1,h,z1,c,9,false);const p=B(mx,mz,'plain');p.box(x0-.4,h,z0-.4,x1+.4,h+.6,z1+.4,col('#5a6074'));
  for(let k=0;k<3;k++)p.box(x0+4+k*(w-8)/3,h+.6,mz-2,x0+4+k*(w-8)/3+3,h+2,mz+2,col('#767d92'));p.box(mx-4,0,z1-.05,mx+4,5,z1+.15,col('#3a3f52'));p.box(mx-4,0,z0-.15,mx+4,5,z0+.05,col('#3a3f52'));addBox(x0,z0,x1,z1,h+.6);return h;}
 /* immeubles et boutiques */
 const h=kind==='shop'||kind==='show'?5.5+(kind==='show'?1:R()*3):9+R()*13,c=col(colorOverride||pick(HOUSE_C,R));
 const wallKind=kind==='show'?'glass':'home';
 B(mx,mz,wallKind).box(x0,0,z0,x1,h,z1,kind==='show'?col('#bcd8ff'):c,kind==='show'?12:11,false);
 const p=B(mx,mz,'plain');p.flat(x0,z0,x1,z1,h,col('#7d8088'),LY.gravel);p.box(mx+w*.18,h,mz-d*.3,mx+w*.18+1.8,h+.9,mz-d*.3+1.2,col('#b9bec6'));p.box(mx-w*.3,h,mz+d*.2,mx-w*.3+.1,h+3.2,mz+d*.2+.1,col('#4b5266'));p.box(x0-.25,h-.1,z0-.25,x1+.25,h+.55,z0+.25,col('#d5d0c6'));p.box(x0-.25,h-.1,z1-.25,x1+.25,h+.55,z1+.25,col('#d5d0c6'));p.box(x0-.25,h-.1,z0,x0+.25,h+.55,z1,col('#d5d0c6'));p.box(x1-.25,h-.1,z0,x1+.25,h+.55,z1,col('#d5d0c6'));
 p.box(mx-1.5,h,mz-1.5,mx+1.5,h+1.6,mz+1.5,col('#8a90a6'));
 addBox(x0,z0,x1,z1,h);
 /* échelle jusqu'au toit */
 if((kind==='flats'&&h<18)||(kind==='shop'&&R()<.45)){const lx=x1+.15,lz=mz+d*.2;for(let y=.4;y<h+.4;y+=.45)p.box(lx,y,lz-.35,lx+.12,y+.08,lz+.35,col('#ffc62e'));p.box(lx,0,lz-.42,lx+.14,h+1,lz-.32,col('#8a8f9f'));p.box(lx,0,lz+.32,lx+.14,h+1,lz+.42,col('#8a8f9f'));ladders.push({x:x1+.8,z:lz,top:h,tx:x1-1.4,tz:lz});}
 return h;}

function buildCity(){
 const R=rng(2077);
 /* sol : un grand plan d'asphalte, puis les blocs par-dessus */
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){const x0=i*CH,z0=j*CH,x1=Math.min(SIZE,x0+CH),z1=Math.min(1462,z0+CH);if(z1<=z0)continue;
  const cuts=[];{const Z=[z0,z1,...[288,728,772,1330].filter(v=>v>z0&&v<z1)].sort((m,n)=>m-n);for(let k=0;k+1<Z.length;k++)if(!(Z[k]>=728&&Z[k+1]<=772))cuts.push([Z[k],Z[k+1]]);}
  for(const[a,b]of cuts){if(b<=a)continue;const lim=(a>=880||b>880)&&x1>1478?1478:x1;if(lim<=x0)continue;
   const d=district(x0+CH/2,(a+b)/2),g=B(x0+1,a+1,'ground');g.flat(x0,a,lim,(x0<1478&&Math.abs(b-1462)<1)?1459:b,0,col(d==='forest'?'#4f9a48':d==='beach'?'#eed39a':'#8d93a6'),24);}}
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
    const lot={x0:ix0+(q%2)*w,z0:iz0+(q>1?dp:0),x1:ix0+(q%2)*w+w,z1:iz0+(q>1?dp:0)+dp},res=reserved[i+','+j+','+q],mx=(lot.x0+lot.x1)/2,mz=(lot.z0+lot.z1)/2,pl=B(mx,mz,'plain');
    if(res){
     if(res.kind==='court'){if(res.id==='basket'){B(mx,mz,'ground').flat(lot.x0+3,lot.z0+3,lot.x1-3,lot.z1-3,.08,col('#c2603e'),18);for(const s of[-1,1]){const hx=mx+s*(w/2-5);pl.box(hx-.12,0,mz-.12,hx+.12,3.2,mz+.12,col('#5a6074'));pl.box(hx-s*.3-.08,2.7,mz-1,hx-s*.3+.08,4,mz+1,col('#ffffff'));pl.geo(GEO.ring,mtx(hx-s*.85,3.05,mz,1,1,1,0,Math.PI/2),col('#ff6a14'));addBox(hx-.2,mz-.2,hx+.2,mz+.2,4);}B(mx,mz,'mark').flat(mx-.08,lot.z0+4,mx+.08,lot.z1-4,.1,white);}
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
   }
   /* lampadaires */
   for(let x=ix0+6;x<ix1;x+=34)for(const[z,s]of[[pa+1.2,-1],[pb-1.2,1]]){const pl=B(x,z,'plain');pl.box(x-.09,0,z-.09,x+.09,5.6,z+.09,col('#4b5266'));pl.box(x-.25,5.5,z+s*1.1-.25,x+.25,5.8,z+s*.1+.25,col('#4b5266'));pl.box(x-.2,5.42,z+s*1-.2,x+.2,5.5,z+s*1+.2,col('#ffe0a0'),0,true,{glow:2});lampPts.push(x,5.35,z+s*1);addBox(x-.12,z-.12,x+.12,z+.12,5.6);}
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
 /* gare routière : abri, banc et bus */
 {const p=B(398,706,'plain'),n=B(398,706,'neon');for(const z of[702.5,709.5])for(const x of[394.2,397])p.box(x-.08,0,z-.08,x+.08,2.9,z+.08,col('#4b5266'));p.box(393.6,2.9,702,397.6,3.1,710,col('#23c4d8'));p.box(397,0,702.5,397.15,2.2,709.5,col('#9fd8ee'));p.box(395.8,.35,703.5,396.7,.55,708.5,col('#8a5a34'));addBox(397,702.5,397.2,709.5,2.9);
  const bx=402,bz=690;p.box(bx,0.6,bz,bx+3,3.4,bz+11,col('#ffb000'));p.box(bx-.03,1.8,bz+.6,bx+3.03,2.8,bz+10.4,col('#1c2b45'));p.box(bx-.05,1.1,bz,bx+3.05,1.35,bz+11,col('#e8313f'));for(const z of[bz+2,bz+9])for(const x of[bx+.1,bx+2.9])p.geo(GEO.cyl14,mtx(x,.55,z,1.1,.4,1.1,0,0,Math.PI/2),col('#16171d'));n.box(bx+.4,3.05,bz+11,bx+2.6,3.3,bz+11.05,col('#8cff70'));addBox(bx,bz,bx+3,bz+11,3.4);}
 /* montagnes au loin (au nord et à l'ouest) */
 const far=new Builder();for(let k=0;k<26;k++){const north=k<16,x=north?-200+k*130+R()*60:-260-R()*150,z=north?-230-R()*160:(k-16)*150,h=120+R()*190,r=130+R()*120;far.geo(GEO.peak,mtx(x,h/2-5,z,r*2,h,r*2,R()*6),col(k%3?'#4f648f':'#5f76a3'));far.geo(GEO.peak,mtx(x,h*.82-5,z,r*2*.36,h*.36,r*2*.36,R()*6),col('#c9d6f0'));}
 /* grues et bateaux décoratifs */
 for(const[cx,cz]of[[1466,940],[1466,1080],[1466,1240]]){const p=B(cx,cz,'plain'),y=col('#f4b21e');for(const[a,b]of[[-4,-4],[4,-4],[-4,4],[4,4]])p.box(cx+a-.5,0,cz+b-.5,cx+a+.5,26,cz+b+.5,y);p.box(cx-6,26,cz-6,cx+6,28,cz+6,y);p.box(cx-4,28,cz-1,cx+38,29,cz+1,y);p.box(cx+28,18,cz-.1,cx+28.2,28,cz+.1,col('#222633'));p.box(cx+25,15.5,cz-2,cx+31,18,cz+2,col('#2f7fd9'));addBox(cx-4.5,cz-4.5,cx+4.5,cz+4.5,26);}
 /* circuit de karting */
 {const P=PLACES.kart.lot,cx=(P.x0+P.x1)/2,cz=(P.z0+P.z1)/2,p=B(cx,cz,'plain'),rx=(P.x1-P.x0)/2-5,rz=(P.z1-P.z0)/2-5;for(let k=0;k<30;k++){const a=k/30*6.283;p.geo(GEO.cyl,mtx(cx+Math.cos(a)*rx*.45,.5,cz+Math.sin(a)*rz*.45,1.2,1,1.2),col(k%2?'#e8313f':'#ffffff'));}addBox(cx-rx*.45,cz-rz*.45,cx+rx*.45,cz+rz*.45,1);
  PLACES.kart.x=cx;PLACES.kart.z=P.z0-2.5;PLACES.kart.track={cx,cz,rx:rx*.75,rz:rz*.75};sign(cx,4,P.z1,Math.PI,14,'TURBO PISTE','#ff2fa0');}
 return far;}

/* ---------- initialisation ---------- */
function init(sc,rd){scene=sc;renderer=rd;
 GEO={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,7),cyl14:new T.CylinderGeometry(.5,.5,1,14),cone:new T.ConeGeometry(.5,1,7),peak:new T.ConeGeometry(.5,1,7),ico:new T.IcosahedronGeometry(.5,1),dome:new T.SphereGeometry(.5,10,5,0,6.283,0,1.571),ring:new T.TorusGeometry(.45,.06,5,12)};
 U.uTex.value=G.tex.facades();U.uDet.value=G.tex.ground();
 const L=o=>new T.MeshLambertMaterial(Object.assign({vertexColors:true},o));
 mats={city:cityMat(),ground:groundMat()};
 const far=buildCity();
 for(const b of boxes)if(b.h>2.3&&b.x1-b.x0>2&&b.z1-b.z0>2)shadowBoxes.push(b);
 U.uLight.value=lightmap();
 chunks.forEach(c=>{c.group=new T.Group();const add=(bd,mat)=>{const m=new T.Mesh(bd.build(),mat);m.matrixAutoUpdate=false;c.group.add(m);return m;};
  if(c.b.city)add(c.b.city,mats.city);if(c.b.det)c.det=add(c.b.det,mats.city);
  if(c.b.gnd){const s=c.b.gnd.s,m=add(c.b.gnd,mats.ground);m.geometry.setAttribute('aSurf',new T.Float32BufferAttribute(s,1));}
  delete c.b;delete c.w;scene.add(c.group);});
 buildSigns();
 const fm=new T.Mesh(far.build(),L({fog:false}));scene.add(fm);
 /* eau */
 const wm=waterMat();water=new T.Mesh(new T.PlaneGeometry(4800,4800),wm);water.rotation.x=-Math.PI/2;water.position.set(800,-1.1,800);scene.add(water);
 /* halos des lampadaires */
 const dot=canvas(64,64,g=>{const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.35)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);});
 const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(lampPts,3));lampGlow=new T.Points(lg,new T.PointsMaterial({map:dot,size:3.2,color:0xffc878,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}));scene.add(lampGlow);
 /* ciel */
 hemi=new T.HemisphereLight(0xcfe2ff,0x6a5c48,1.3);sun=new T.DirectionalLight(0xffefd0,2.6);sun.position.set(-.5,.8,.35);scene.add(hemi,sun);
 scene.fog=new T.Fog(0xbfe0ff,120,620);
 sky=new T.Mesh(new T.SphereGeometry(900,24,14),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{top:U.uTop,hor:U.uHor,sunC:{value:new T.Color()},sunD:wm.uniforms.uSunD,t:{value:0},cloud:{value:.5},night:U.uNight},
  vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:`uniform vec3 top,hor,sunC,sunD;uniform float t,cloud,night;varying vec3 d;
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float fbm(vec2 p){return n(p)*.52+n(p*2.3)*.27+n(p*5.1)*.14+n(p*11.)*.07;}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,y),.7));float s=max(dot(v,sunD),0.);
   c+=sunC*pow(s,6.)*.18*(1.-night)*(1.-smoothstep(0.,.5,y));
   vec2 u=v.xz/(y+.16)*1.5+vec2(t*.004,0.);float k=fbm(u),m=smoothstep(.6-cloud*.3,.86-cloud*.22,k);
   vec3 cl=mix(mix(hor,vec3(1.),.65)+sunC*.12,hor*.82,smoothstep(.62,.92,k))*(1.-.6*night);
   c=mix(c,cl,m*smoothstep(.015,.14,y)*.92);
   c+=sunC*(smoothstep(.99935,.99965,s)*1.2+pow(s,90.)*.35)*(1.-m*.8);
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`}));
 sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
 const sp=[];const R=rng(3);for(let i=0;i<500;i++){const a=R()*6.283,e=.08+R()*1.4;sp.push(Math.cos(a)*Math.cos(e)*850,Math.sin(e)*850,Math.sin(a)*Math.cos(e)*850);}
 const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(sp,3));stars=new T.Points(sg,new T.PointsMaterial({color:0xe4ecff,size:1.6,sizeAttenuation:false,fog:false,transparent:true,opacity:0,depthWrite:false}));scene.add(stars);
 const rp=new Float32Array(700*6);const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(rp,3));rain=new T.LineSegments(rg,new T.LineBasicMaterial({color:0xaecbff,transparent:true,opacity:.5}));rain.frustumCulled=false;rain.visible=false;scene.add(rain);
 rain.userData.drops=Array.from({length:700},()=>[Math.random()*50-25,Math.random()*22,Math.random()*50-25]);
}

/* heures clés : [heure, haut, horizon, lumière ciel, soleil, intensité] */
const DAY=[[0,'#050814','#1b2140','#56689c','#8fa4e0',.55],[5,'#111a3c','#4a3c5e','#6c70a8','#b0a0e0',.6],[7,'#4f77b8','#f2b08c','#e8cfc8','#ffbe85',2],[10,'#3f78c4','#b9d3ea','#cfe0f5','#fff0d4',2.7],[16,'#3a74c0','#c3d8ea','#d0e0f2','#ffe6bc',2.6],[19,'#35427a','#ee9470','#e6bcb4','#ff9a50',1.9],[21,'#0c1130','#3a3260','#6a6aa8','#a89ce8',.65],[24,'#050814','#1b2140','#56689c','#8fa4e0',.55]];
let weather='clair',weatherT=80,night=0;
const ca=new T.Color(),cb=new T.Color();
function update(dt,time,cam,px,pz){
 let i=0;while(time>DAY[i+1][0])i++;const a=DAY[i],b=DAY[i+1],k=(time-a[0])/(b[0]-a[0]);
 const mix=(n,out)=>out.set(a[n]).lerp(cb.set(b[n]),k);
 night=time<5.5||time>21?1:time<7?(7-time)/1.5:time>18.5?(time-18.5)/2.5:0;night=clamp(night,0,1);
 weatherT-=dt;if(weatherT<=0){const r=Math.random();weather=r<.62?'clair':r<.8?'nuages':r<.93?'pluie':'brume';weatherT=90+Math.random()*120;}
 const wet=weather==='pluie',fog=weather==='brume';
 const SU=sky.material.uniforms;mix(1,SU.top.value);mix(2,SU.hor.value);mix(4,SU.sunC.value);if(wet||fog){SU.top.value.lerp(ca.set(night>.5?'#12151f':'#66707f'),.75);SU.hor.value.lerp(ca.set(night>.5?'#232736':'#98a0ac'),.75);}
 SU.t.value+=dt;SU.cloud.value+=(({clair:.25,nuages:.8,pluie:1,brume:.6})[weather]-SU.cloud.value)*Math.min(1,dt*.3);U.uWet.value+=((wet?1:0)-U.uWet.value)*Math.min(1,dt*(wet?.6:.12));
 const ang=(time-6)/12*Math.PI;SU.sunD.value.set(-Math.cos(ang)*.8,Math.max(.06,Math.sin(ang)*.7),-.5).normalize();
 mix(3,hemi.color);hemi.intensity=lerp(1.35,1.8,night);U.uSun.value=(1-night)*(wet||fog?.25:1);water.material.uniforms.uSunC.value.copy(SU.sunC.value).multiplyScalar(wet||fog?.15:1);water.material.uniforms.uT.value=SU.t.value;if(renderer)renderer.toneMappingExposure=lerp(.95,1.2,night);mix(4,sun.color);sun.intensity=lerp(a[5],b[5],k)*(wet||fog?.55:1);
 scene.fog.color.copy(SU.hor.value);scene.fog.near=fog?30:wet?70:170;scene.fog.far=fog?220:wet?420:660;
 U.uNight.value=night;lampGlow.material.opacity=night*.6;stars.material.opacity=night*(wet||fog?0:.9);
 if(signMat)signMat.color.setScalar(.72+.33*night);
 sky.position.set(cam.x,0,cam.z);stars.position.copy(sky.position);
 rain.visible=wet;if(wet){const p=rain.geometry.attributes.position.array,D=rain.userData.drops;for(let j=0;j<700;j++){const d=D[j];d[1]-=dt*26;if(d[1]<0){d[1]+=22;d[0]=Math.random()*50-25;d[2]=Math.random()*50-25;}const o=j*6;p[o]=cam.x+d[0];p[o+1]=cam.y-10+d[1];p[o+2]=cam.z+d[2];p[o+3]=p[o]+.06;p[o+4]=p[o+1]+.9;p[o+5]=p[o+2];}rain.geometry.attributes.position.needsUpdate=true;}
 /* on n'affiche que les quartiers proches */
 const near2=G.save.quality==='low'?150:250;chunks.forEach(c=>{const dx=Math.abs(c.cx-px),dz=Math.abs(c.cz-pz);c.group.visible=dx<scene.fog.far+120&&dz<scene.fog.far+120;if(c.det)c.det.visible=dx<near2&&dz<near2;});
}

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
return{SIZE,HALF,SIDE,XS,ZS,init,update,isWater,district,DNAME,boxes,addBox,near,ground,collide,clear,ladders,nodes,adj,nearestNode,route,PLACES,mapImage,Builder,mtx,col,canvas,
 get night(){return night},get weather(){return weather},setWeather(w){weather=w;weatherT=200;}};
})();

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

/* ---------- textures ---------- */
function canvas(w,h,draw,repeat){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;}t.anisotropy=4;return t;}
/* façades : 4 x 4 fenêtres par tuile ; renvoie la carte de couleur et la carte des lumières de nuit */
function facade(kind){const R=rng(kind==='glass'?11:kind==='home'?23:41),S=256,CS=64,lit=[];
 const map=canvas(S,S,g=>{g.fillStyle=kind==='glass'?'#9fb4d0':kind==='home'?'#e9e2da':'#b9bcc4';g.fillRect(0,0,S,S);
  for(let k=0;k<1500;k++){g.fillStyle=R()<.5?'rgba(255,255,255,.14)':'rgba(30,30,50,.12)';g.fillRect(R()*S,R()*S,2,kind==='brick'?1:3);}
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){const x=i*CS,y=j*CS;
   if(kind==='glass'){const gr=g.createLinearGradient(x,y,x+CS,y+CS);gr.addColorStop(0,'#5d86b8');gr.addColorStop(.5,'#2c4a73');gr.addColorStop(1,'#1a2d4a');g.fillStyle=gr;g.fillRect(x+3,y+3,CS-6,CS-9);g.fillStyle='rgba(255,255,255,.18)';g.beginPath();g.moveTo(x+8,y+54);g.lineTo(x+30,y+6);g.lineTo(x+40,y+6);g.lineTo(x+18,y+54);g.fill();}
   else if(kind==='home'){g.fillStyle='#fdfbf6';g.fillRect(x+13,y+12,38,42);g.fillStyle='#3d5a80';g.fillRect(x+16,y+15,15,36);g.fillRect(x+33,y+15,15,36);g.fillStyle='rgba(255,255,255,.3)';g.fillRect(x+17,y+16,5,34);g.fillStyle='#8a7f76';g.fillRect(x+10,y+54,44,5);if(R()<.3){g.fillStyle=R()<.5?'#c9503f':'#3f8c6a';g.fillRect(x+16,y+15,32,8+R()*10);}}
   else{g.fillStyle='#5b6070';g.fillRect(x+8,y+16,48,26);g.fillStyle='#2b3346';g.fillRect(x+10,y+18,44,22);g.fillStyle='rgba(255,255,255,.2)';g.fillRect(x+10,y+28,44,2);g.fillStyle='rgba(0,0,0,.18)';g.fillRect(x,y+60,CS,3);}
   if(R()<(kind==='glass'?.34:kind==='home'?.22:.16))lit.push([x,y]);}},true);
 const glow=canvas(S,S,g=>{g.fillStyle='#000';g.fillRect(0,0,S,S);const cols=kind==='glass'?['#ffe9b0','#7fe6ff','#ff8fd0','#d9e6ff']:['#ffd98a','#ffe9b0','#ffc56b','#bfe0ff'];
  lit.forEach(([x,y])=>{g.fillStyle=cols[Math.floor(R()*cols.length)];if(kind==='glass')g.fillRect(x+4,y+4,CS-8,CS-12);else if(kind==='home')g.fillRect(x+16,y+15,32,36);else g.fillRect(x+10,y+18,44,22);});},true);
 return{map,glow};}
function signTexture(text,color){return canvas(512,128,g=>{g.clearRect(0,0,512,128);g.fillStyle='rgba(12,10,28,.82)';g.fillRect(0,0,512,128);g.strokeStyle=color;g.lineWidth=8;g.strokeRect(10,10,492,108);
 g.shadowColor=color;g.shadowBlur=22;g.fillStyle=color;g.font='900 68px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,68,460);g.fillStyle='rgba(255,255,255,.75)';g.shadowBlur=0;g.fillText(text,256,68,460);});}

let scene,mats,chunks=new Map(),lampPts=[],signMats=[],waterTex,hemi,sun,sky,stars,rain,lampGlow,neonMats=[];
const CH=200;
function chunk(x,z){const k=Math.floor(x/CH)+','+Math.floor(z/CH);let c=chunks.get(k);if(!c){c={cx:(Math.floor(x/CH)+.5)*CH,cz:(Math.floor(z/CH)+.5)*CH,b:{}};chunks.set(k,c);}return c;}
const B=(x,z,kind)=>{const c=chunk(x,z);return c.b[kind]||(c.b[kind]=new Builder());};

function sign(x,y,z,ry,w,text,color){const m=new T.MeshBasicMaterial({map:signTexture(text,color)});const s=new T.Mesh(new T.PlaneGeometry(w,w/4),m);s.position.set(x,y,z);s.rotation.y=ry;scene.add(s);signMats.push(m);}

const HOUSE_C=['#ffb4a2','#ffd6a5','#a9def9','#c8f2b0','#e4c1f9','#f9e79f','#f4a582','#9ad1d4'],ROOF_C=['#b5452f','#35506b','#6d3b7a','#2f6b55','#c06a2b'];
const TOWER_C=['#aac4ee','#c9b3ff','#9fe0e8','#ffc2e0','#b8c2d8','#8fa8d8'],NEON=['#ff2fa0','#23e6ff','#ffd166','#8cff70','#b56bff','#ff6a3d'];
const WORDS=['NOVA','SUSHI 24','CYBERIA','ÉLEC+','MIAM','ZÉRO','HOLO','RAMEN','PIXEL','VOLT','ORBITAL','LUNE BLEUE','KAIZO','NYX','PICO','BRUMO','SPHÈRE','TOKI'];

function tree(x,z,s,type,R){const b=B(x,z,'plain');if(type==='palm'){for(let i=0;i<4;i++)b.geo(GEO.cyl,mtx(x+i*i*.08*s,(1+i*1.7)*s,z,(.5-i*.06)*s,1.8*s,(.5-i*.06)*s),col(i%2?'#a9764a':'#8f5f3a'));
  const tx=x+1.3*s;for(let k=0;k<7;k++){const a=k/7*6.283;b.geo(GEO.box,mtx(tx+Math.cos(a)*1.7*s,7.4*s,z+Math.sin(a)*1.7*s,3.6*s,.12,.9*s,-a,0,-.35),col('#37a34a'));}b.geo(GEO.ico,mtx(tx,7.4*s,z,.9*s,.9*s,.9*s),col('#7a4a25'));}
 else if(type==='pine'){b.geo(GEO.cyl,mtx(x,1*s,z,.6*s,2*s,.6*s),col('#6b4a30'));b.geo(GEO.cone,mtx(x,3.8*s,z,4*s,4.6*s,4*s),col('#1f6b46'));b.geo(GEO.cone,mtx(x,6.2*s,z,2.9*s,3.8*s,2.9*s),col('#2a8054'));}
 else{const c=['#2f9e48','#48b23f','#2a8f62','#7cbc36','#ff8fc2'][Math.floor(R()*(R()<.12?5:4))];b.geo(GEO.cyl,mtx(x,1.3*s,z,.55*s,2.6*s,.55*s),col('#6b4a30'));b.geo(GEO.ico,mtx(x,3.8*s,z,3.8*s,3.3*s,3.8*s,R()*6),col(c));b.geo(GEO.ico,mtx(x+.8*s,5.1*s,z-.4*s,2.2*s,2*s,2.2*s),col(c));}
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
  p.quad([hx0-o,h,hz1+o],[hx1+o,h,hz1+o],[hx1+o,h+rh,zm],[hx0-o,h+rh,zm],[0,n.y,n.z],rc);p.quad([hx1+o,h,hz0-o],[hx0-o,h,hz0-o],[hx0-o,h+rh,zm],[hx1+o,h+rh,zm],[0,n.y,-n.z],rc.clone().multiplyScalar(.8));
  p.quad([hx1,h,hz1],[hx1,h,hz0],[hx1,h+rh,zm],[hx1,h+rh,zm],[1,0,0],c);p.quad([hx0,h,hz0],[hx0,h,hz1],[hx0,h+rh,zm],[hx0,h+rh,zm],[-1,0,0],c);
  p.box(mx-.7,0,hz1-.05,mx+.7,2.4,hz1+.12,col('#6b3f2a'));p.box(mx-.7,0,hz0-.12,mx+.7,2.4,hz0+.05,col('#6b3f2a'));
  addBox(hx0,hz0,hx1,hz1,h+1.4);tree(x0+1.2,z0+1.2,.6,'oak',R);return h;}
 if(kind==='hangar'){const h=9+R()*5,c=col(colorOverride||pick(['#c9ccd6','#d98b5f','#8fa9c4','#b3b89a'],R));B(mx,mz,'indus').box(x0,0,z0,x1,h,z1,c,9,false);const p=B(mx,mz,'plain');p.box(x0-.4,h,z0-.4,x1+.4,h+.6,z1+.4,col('#5a6074'));
  for(let k=0;k<3;k++)p.box(x0+4+k*(w-8)/3,h+.6,mz-2,x0+4+k*(w-8)/3+3,h+2,mz+2,col('#767d92'));p.box(mx-4,0,z1-.05,mx+4,5,z1+.15,col('#3a3f52'));p.box(mx-4,0,z0-.15,mx+4,5,z0+.05,col('#3a3f52'));addBox(x0,z0,x1,z1,h+.6);return h;}
 /* immeubles et boutiques */
 const h=kind==='shop'||kind==='show'?5.5+(kind==='show'?1:R()*3):9+R()*13,c=col(colorOverride||pick(HOUSE_C,R));
 const wallKind=kind==='show'?'glass':'home';
 B(mx,mz,wallKind).box(x0,0,z0,x1,h,z1,kind==='show'?col('#bcd8ff'):c,kind==='show'?12:11,false);
 const p=B(mx,mz,'plain');p.flat(x0,z0,x1,z1,h,col('#50576e'));p.box(x0-.25,h-.1,z0-.25,x1+.25,h+.55,z0+.25,col('#e8e4dc'));p.box(x0-.25,h-.1,z1-.25,x1+.25,h+.55,z1+.25,col('#e8e4dc'));p.box(x0-.25,h-.1,z0,x0+.25,h+.55,z1,col('#e8e4dc'));p.box(x1-.25,h-.1,z0,x1+.25,h+.55,z1,col('#e8e4dc'));
 p.box(mx-1.5,h,mz-1.5,mx+1.5,h+1.6,mz+1.5,col('#8a90a6'));
 addBox(x0,z0,x1,z1,h);
 /* échelle jusqu'au toit */
 if((kind==='flats'&&h<18)||(kind==='shop'&&R()<.45)){const lx=x1+.15,lz=mz+d*.2;for(let y=.4;y<h+.4;y+=.45)p.box(lx,y,lz-.35,lx+.12,y+.08,lz+.35,col('#ffc62e'));p.box(lx,0,lz-.42,lx+.14,h+1,lz-.32,col('#8a8f9f'));p.box(lx,0,lz+.32,lx+.14,h+1,lz+.42,col('#8a8f9f'));ladders.push({x:x1+.8,z:lz,top:h,tx:x1-1.4,tz:lz});}
 return h;}

function buildCity(){
 const R=rng(2077);
 /* sol : un grand plan d'asphalte, puis les blocs par-dessus */
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){const x0=i*CH,z0=j*CH,x1=Math.min(SIZE,x0+CH),z1=Math.min(1462,z0+CH);if(z1<=z0)continue;
  const cuts=(z0<772&&z1>728)?[[z0,728],[772,z1]]:[[z0,z1]];
  for(const[a,b]of cuts){if(b<=a)continue;const lim=(a>=880||b>880)&&x1>1478?1478:x1;if(lim<=x0)continue;
   const d=district(x0+CH/2,(a+b)/2),g=B(x0+1,a+1,'ground');g.flat(x0,a,lim,b,0,col(d==='forest'?'#4f9a48':d==='beach'?'#eed39a':'#8d93a6'),24);}}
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
       const inset=res.kind==='house'?3:res.kind==='tower'?0:0;const zz=wall-s*inset+s*.3;pl.box(mx-1.3,0,wall-s*inset-.1,mx+1.3,2.8,wall-s*inset+.14,col('#141829'));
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
    else if(d==='port'){if(R()<.55){const CC=['#d9483b','#2f7fd9','#e8b02e','#38a169','#8e5bd0','#e9e9e4'];for(let r=0;r<3;r++)for(let s=0;s<2;s++){if(R()<.35)continue;const cx=lot.x0+4+s*13,cz=lot.z0+3+r*7;if(cx+11>lot.x1||cz+5>lot.z1)continue;const n=1+(R()<.4?1:0);for(let k=0;k<n;k++){const cc=col(pick(CC,R));pl.box(cx,k*2.6,cz,cx+11,k*2.6+2.55,cz+4.4,cc);for(let u=cx+.8;u<cx+10.5;u+=1.4)pl.box(u,k*2.6+.2,cz-.05,u+.5,k*2.6+2.35,cz+4.45,cc.clone().multiplyScalar(.8));}addBox(cx,cz,cx+11,cz+4.4,n*2.6);}}else building(lot,'hangar',null,R);}
    else{if(R()<.18){for(let k=0;k<5;k++)tree(lot.x0+3+R()*(w-6),lot.z0+3+R()*(dp-6),.8+R()*.5,'oak',R);pl.box(mx-2,.3,mz-.4,mx+2,.55,mz+.4,col('#8a5a34'));addBox(mx-2,mz-.4,mx+2,mz+.4,.55);}else building(lot,R()<.5?'shop':'flats',null,R);}
   }
   /* lampadaires */
   for(let x=ix0+6;x<ix1;x+=34)for(const[z,s]of[[pa+1.2,-1],[pb-1.2,1]]){const pl=B(x,z,'plain');pl.box(x-.09,0,z-.09,x+.09,5.6,z+.09,col('#4b5266'));pl.box(x-.25,5.5,z+s*1.1-.25,x+.25,5.8,z+s*.1+.25,col('#4b5266'));B(x,z,'neon').box(x-.2,5.42,z+s*1-.2,x+.2,5.5,z+s*1+.2,col('#ffe9b0'));lampPts.push(x,5.35,z+s*1);addBox(x-.12,z-.12,x+.12,z+.12,5.6);}
   /* caisses et murets à escalader dans les ruelles */
   if(!canal&&R()<.6){const cx=ix0+w-1.2,cz=iz0+4+R()*(iz1-iz0-8),pl=B(cx,cz,'plain');pl.box(cx,0,cz,cx+1.3,1.2,cz+1.3,col('#c99455'));pl.box(cx,0,cz+1.5,cx+1.3,2.3,cz+2.8,col('#b37e42'));addBox(cx,cz,cx+1.3,cz+1.3,1.2);addBox(cx,cz+1.5,cx+1.3,cz+2.8,2.3);}
  }}
 /* plage et ville basse */
 for(let x=20;x<1470;x+=17){const z=1352+R()*92;if(Math.abs(x-PLACES.villa.x)<25)continue;if(R()<.55)tree(x,z,.9+R()*.3,'palm',R);else{const pl=B(x,z,'plain');pl.geo(GEO.cyl,mtx(x,1.2,z,.12,2.4,.12),col('#f2f2ee'));pl.geo(GEO.cone,mtx(x,2.5,z,3.6,.9,3.6),col(pick(['#e8313f','#2f6bff','#ffb000','#19b37a','#ff4fa3'],R)));pl.box(x+1,.08,z-.5,x+3,.18,z+.6,col(pick(['#ffffff','#23c4d8','#ff8a3d'],R)));}}
 /* bande ouest et collines */
 for(let k=0;k<620;k++){const x=14+R()*1560,z=14+R()*270;if(Math.abs(x-660)<16||Math.abs(x-250)<16||(Math.abs(z-130)<15&&x>230&&x<690)||dist(x,z,660,112)<22)continue;tree(x,z,.8+R()*.9,R()<.6?'pine':'oak',R);}
 for(let k=0;k<200;k++){const x=14+R()*88,z=300+R()*1020;tree(x,z,.8+R()*.5,'oak',R);}
 for(let k=0;k<50;k++){const x=1384+R()*90,z=300+R()*420;tree(x,z,.8+R()*.5,'pine',R);}
 {const p=B(660,110,'plain');p.box(648,0,100,672,.35,116,col('#b9936a'));for(let x=648;x<=672;x+=4)p.box(x-.1,0,100,x+.1,1.3,100.2,col('#8a6a48'));p.box(648,1.2,100,672,1.35,100.2,col('#8a6a48'));}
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
function init(sc){scene=sc;
 GEO={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,7),cyl14:new T.CylinderGeometry(.5,.5,1,14),cone:new T.ConeGeometry(.5,1,7),peak:new T.ConeGeometry(.5,1,7),ico:new T.IcosahedronGeometry(.5,1),dome:new T.SphereGeometry(.5,10,5,0,6.283,0,1.571),ring:new T.TorusGeometry(.45,.06,5,12)};
 const gl=facade('glass'),ho=facade('home'),ind=facade('indus');
 const noise=(seed,base,dots)=>canvas(256,256,g=>{const R=rng(seed);g.fillStyle=base;g.fillRect(0,0,256,256);for(let k=0;k<dots;k++){g.fillStyle=R()<.5?'rgba(255,255,255,.16)':'rgba(20,20,35,.11)';const s=1+R()*2;g.fillRect(R()*256,R()*256,s,s);}for(let k=0;k<20;k++){const x=R()*256,y=R()*256,r=12+R()*30,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,R()<.5?'rgba(255,255,255,.09)':'rgba(30,30,50,.06)');gr.addColorStop(1,'rgba(128,128,128,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);}},true);
 const tiles=canvas(128,128,g=>{g.fillStyle='#a9a6a0';g.fillRect(0,0,128,128);for(let i=0;i<2;i++)for(let j=0;j<2;j++){g.fillStyle=(i+j)%2?'#e6e3dd':'#dbd7d0';g.fillRect(i*64+2,j*64+2,61,61);}},true);
 const L=o=>new T.MeshLambertMaterial(Object.assign({vertexColors:true},o));
 const wall=f=>L({map:f.map,emissiveMap:f.glow,emissive:0xffffff,emissiveIntensity:0});
 mats={glass:wall(gl),home:wall(ho),indus:wall(ind),plain:L({}),ground:L({map:noise(5,'#d4d4d8',2400),polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:4}),side:L({map:tiles,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),
  mark:L({polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,emissive:0x222222}),neon:new T.MeshBasicMaterial({vertexColors:true})};
 const far=buildCity();
 chunks.forEach(c=>{c.group=new T.Group();for(const k in c.b){const m=new T.Mesh(c.b[k].build(),mats[k]);m.matrixAutoUpdate=false;c.group.add(m);}delete c.b;scene.add(c.group);});
 const fm=new T.Mesh(far.build(),new T.MeshLambertMaterial({vertexColors:true,fog:false}));scene.add(fm);
 /* eau */
 waterTex=canvas(256,256,g=>{const R=rng(9);g.fillStyle='#cfe3ee';g.fillRect(0,0,256,256);g.lineCap='round';for(let k=0;k<140;k++){const x=R()*230,y=R()*256,l=8+R()*24;g.strokeStyle=R()<.6?'rgba(255,255,255,.9)':'rgba(90,140,180,.6)';g.lineWidth=2+R()*2;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+l/2,y-5,x+l,y);g.stroke();}},true);
 waterTex.repeat.set(120,120);const water=new T.Mesh(new T.PlaneGeometry(4800,4800),new T.MeshLambertMaterial({map:waterTex,color:0x2a9fd0,emissive:0x07202e}));water.rotation.x=-Math.PI/2;water.position.set(800,-1.1,800);scene.add(water);
 /* halos des lampadaires */
 const dot=canvas(64,64,g=>{const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.3,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);});
 const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(lampPts,3));lampGlow=new T.Points(lg,new T.PointsMaterial({map:dot,size:5,color:0xffd890,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}));scene.add(lampGlow);
 /* ciel */
 hemi=new T.HemisphereLight(0xcfe2ff,0x55503f,1.6);sun=new T.DirectionalLight(0xffefd0,1.8);sun.position.set(-.5,.8,.35);scene.add(hemi,sun);
 scene.fog=new T.Fog(0xbfe0ff,120,620);
 sky=new T.Mesh(new T.SphereGeometry(900,24,14),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new T.Color()},hor:{value:new T.Color()},sunC:{value:new T.Color()},sunD:{value:new T.Vector3()},t:{value:0},cloud:{value:.5}},
  vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:'uniform vec3 top,hor,sunC,sunD;uniform float t,cloud;varying vec3 d;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){vec3 v=normalize(d);vec3 c=mix(hor,top,smoothstep(0.,.45,v.y));vec2 u=v.xz/(max(v.y,0.)+.18)*1.6+vec2(t*.004,0.);float k=n(u)*.6+n(u*2.7)*.3+n(u*6.)*.1;c=mix(c,mix(hor,vec3(1.),.55),smoothstep(.62-cloud*.3,.85-cloud*.25,k)*smoothstep(.02,.16,v.y)*.85);float s=max(dot(v,sunD),0.);c+=sunC*(smoothstep(.9985,.9992,s)+pow(s,24.)*.22);gl_FragColor=vec4(c,1.);}'}));
 sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
 const sp=[];const R=rng(3);for(let i=0;i<500;i++){const a=R()*6.283,e=.08+R()*1.4;sp.push(Math.cos(a)*Math.cos(e)*850,Math.sin(e)*850,Math.sin(a)*Math.cos(e)*850);}
 const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(sp,3));stars=new T.Points(sg,new T.PointsMaterial({color:0xe4ecff,size:1.6,sizeAttenuation:false,fog:false,transparent:true,opacity:0,depthWrite:false}));scene.add(stars);
 const rp=new Float32Array(700*6);const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(rp,3));rain=new T.LineSegments(rg,new T.LineBasicMaterial({color:0xaecbff,transparent:true,opacity:.5}));rain.frustumCulled=false;rain.visible=false;scene.add(rain);
 rain.userData.drops=Array.from({length:700},()=>[Math.random()*50-25,Math.random()*22,Math.random()*50-25]);
}

/* heures clés : [heure, haut, horizon, lumière ciel, soleil, intensité] */
const DAY=[[0,'#05071a','#2a1f55','#6f7ad8','#9fb4ff',.55],[5,'#0d1138','#4a2f6b','#7d7ad0','#c0a8ff',.6],[7,'#5b7fd6','#ffb08a','#ffd8c8','#ffc48a',1.4],[10,'#2f7ae6','#bfe0ff','#d8ecff','#fff2d2',1.85],[16,'#3577dd','#cfe4ff','#d8ecff','#ffeac0',1.75],[19,'#3b2b78','#ff8f6b','#ffd0c4','#ffa45c',1.3],[21,'#0e0f34','#5a2a78','#8a7ae0','#b9a0ff',.65],[24,'#05071a','#2a1f55','#6f7ad8','#9fb4ff',.55]];
let weather='clair',weatherT=80,night=0;
const ca=new T.Color(),cb=new T.Color();
function update(dt,time,cam,px,pz){
 let i=0;while(time>DAY[i+1][0])i++;const a=DAY[i],b=DAY[i+1],k=(time-a[0])/(b[0]-a[0]);
 const mix=(n,out)=>out.set(a[n]).lerp(cb.set(b[n]),k);
 night=time<5.5||time>21?1:time<7?(7-time)/1.5:time>18.5?(time-18.5)/2.5:0;night=clamp(night,0,1);
 weatherT-=dt;if(weatherT<=0){const r=Math.random();weather=r<.62?'clair':r<.8?'nuages':r<.93?'pluie':'brume';weatherT=90+Math.random()*120;}
 const wet=weather==='pluie',fog=weather==='brume';
 const U=sky.material.uniforms;mix(1,U.top.value);mix(2,U.hor.value);mix(4,U.sunC.value);if(wet||fog){U.top.value.lerp(ca.set(night>.5?'#141828':'#6c7890'),.65);U.hor.value.lerp(ca.set(night>.5?'#2a2c44':'#9aa4b8'),.65);}
 U.t.value+=dt;U.cloud.value+=(({clair:.25,nuages:.8,pluie:1,brume:.6})[weather]-U.cloud.value)*Math.min(1,dt*.3);
 const ang=(time-6)/12*Math.PI;U.sunD.value.set(-Math.cos(ang)*.8,Math.max(.06,Math.sin(ang)*.7),-.5).normalize();
 mix(3,hemi.color);hemi.intensity=lerp(1.65,1.5,night);mix(4,sun.color);sun.intensity=lerp(a[5],b[5],k)*(wet||fog?.55:1);
 scene.fog.color.copy(U.hor.value);scene.fog.near=fog?30:wet?70:150;scene.fog.far=fog?220:wet?420:640;
 mats.glass.emissiveIntensity=night*.95;mats.home.emissiveIntensity=night*.85;mats.indus.emissiveIntensity=night*.7;
 lampGlow.material.opacity=night*.85;stars.material.opacity=night*(wet||fog?0:.9);
 const nm=.62+.38*night;mats.neon.color.setScalar(nm);for(const m of signMats)m.color.setScalar(.75+.25*night);
 sky.position.set(cam.x,0,cam.z);stars.position.copy(sky.position);
 waterTex.offset.x=(waterTex.offset.x+dt*.012)%1;waterTex.offset.y=(waterTex.offset.y+dt*.007)%1;
 rain.visible=wet;if(wet){const p=rain.geometry.attributes.position.array,D=rain.userData.drops;for(let j=0;j<700;j++){const d=D[j];d[1]-=dt*26;if(d[1]<0){d[1]+=22;d[0]=Math.random()*50-25;d[2]=Math.random()*50-25;}const o=j*6;p[o]=cam.x+d[0];p[o+1]=cam.y-10+d[1];p[o+2]=cam.z+d[2];p[o+3]=p[o]+.06;p[o+4]=p[o+1]+.9;p[o+5]=p[o+2];}rain.geometry.attributes.position.needsUpdate=true;}
 /* on n'affiche que les quartiers proches */
 chunks.forEach(c=>{c.group.visible=Math.abs(c.cx-px)<scene.fog.far+120&&Math.abs(c.cz-pz)<scene.fog.far+120;});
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

/* La vie de la rue : feux tricolores (que le trafic respecte), vent, drapeaux, pigeons, feuilles, échappement,
   éclaboussures, reflets des lumières sur le sol mouillé, halos de nuit. En qualité « Fluide », seuls les feux restent.
   Appelé par world.js (init puis update à chaque image) ; game.js ne demande que arret(voiture). */
'use strict';
G.ambiance=(()=>{
const T=THREE;
let scene=null,CA=null,temps=0;
const beau=()=>G.qualite.niveau!=='low';
const alea=(a,b)=>a+Math.random()*(b-a);
function soudure(liste){ /* fond des boîtes colorées en une seule géométrie */
 const p=[],n=[],c=[];for(const[w,h,d,x,y,z,coul]of liste){const g=new T.BoxGeometry(w,h,d).toNonIndexed(),P=g.attributes.position,N=g.attributes.normal,k=new T.Color(coul);
  for(let i=0;i<P.count;i++){p.push(P.getX(i)+x,P.getY(i)+y,P.getZ(i)+z);n.push(N.getX(i),N.getY(i),N.getZ(i));c.push(k.r,k.g,k.b);}g.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g;}
function tache(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
 r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.18,'rgba(255,255,255,.45)');r.addColorStop(.55,'rgba(255,255,255,.09)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new T.CanvasTexture(c);}
const solide=(x,z,r)=>{for(const b of G.world.near(x,z,r+.2))if(b.h>.5&&b.y0===undefined&&G.world.dedans(b,x,z,r))return true;return false;};

/* ---------- feux tricolores ---------- */
/* cycle de 24 s tiré de l'heure du jeu (1 h = 60 s, donc 1440 s par jour, multiple de 24) : l'hôte et
   l'invité, qui partagent l'heure, voient la même couleur */
const CYCLE=24,carrefours=[],feux=[];
let lampesF=null,halosF=null,etatVu=-1;
function etat(j,groupe){const h=G.game?G.game.state.time:0,t=((h*60+j.dec+(groupe?12:0))%CYCLE+CYCLE)%CYCLE;return t<9?2:t<11?1:0;} /* 2 vert, 1 orange, 0 rouge */
function trouver(){const N=CA.nodes,vois=N.map(()=>[]);
 for(const e of CA.aretes){if(!(e.c<=3||e.c===5))continue;vois[e.a].push({n:e.b,e,entrant:!e.sens});vois[e.b].push({n:e.a,e,entrant:true});}
 /* les nœuds de jonction proches forment un même carrefour (ronds-points, îlots) */
 const jonc=[];vois.forEach((l,i)=>{if(l.length>2&&l.some(v=>v.e.c<=2))jonc.push(i);});
 const pris=new Set(),groupes=[];
 for(const s of jonc){if(pris.has(s))continue;const g=[s];pris.add(s);for(let k=0;k<g.length;k++)for(const t of jonc)if(!pris.has(t)&&dist(N[g[k]].x,N[g[k]].z,N[t].x,N[t].z)<18&&dist(N[s].x,N[s].z,N[t].x,N[t].z)<30){pris.add(t);g.push(t);}groupes.push(g);}
 const cands=[];
 for(const g of groupes){let x=0,z=0;for(const i of g){x+=N[i].x;z+=N[i].z;}x/=g.length;z/=g.length;
  const R=13+Math.max(0,...g.map(i=>dist(N[i].x,N[i].z,x,z)))*.6,vu=new Set(g),file=[...g],app=[];
  /* on s'éloigne du centre le long des rues : le point où l'on sort du rayon R est la ligne d'arrêt */
  for(let k=0;k<file.length&&k<120;k++){const a=file[k];for(const v of vois[a]){if(vu.has(v.n))continue;const A=N[a],B=N[v.n];
     if(dist(B.x,B.z,x,z)<R){vu.add(v.n);file.push(v.n);continue;}
     const dx=B.x-A.x,dz=B.z-A.z,l=Math.hypot(dx,dz)||1,fx=A.x-x,fz=A.z-z,b=(fx*dx+fz*dz)/l,u=clamp((-b+Math.sqrt(Math.max(0,b*b-fx*fx-fz*fz+R*R)))/l,0,1),
      q={x:A.x+dx*u,z:A.z+dz*u,dx:-dx/l,dz:-dz/l,w:v.e.w,c:v.e.c,entrant:v.entrant};
     const j=app.find(p=>p.dx*q.dx+p.dz*q.dz>.85);if(!j)app.push(q);else if(q.entrant&&!j.entrant)Object.assign(j,q);else if(q.c<j.c&&q.entrant===j.entrant)Object.assign(j,q);}}
  if(app.length<3||app.filter(p=>p.c<=2).length<2)continue;
  const axe=app.slice().sort((a,b)=>a.c-b.c||b.w-a.w)[0];for(const p of app)p.g=Math.abs(p.dx*axe.dx+p.dz*axe.dz)>.65?0:1;
  if(!app.some(p=>p.g===0&&p.entrant)||!app.some(p=>p.g===1&&p.entrant))continue;
  cands.push({x,z,app:app.filter(p=>p.entrant),score:app.reduce((s,p)=>s+p.w+(4-p.c)*3,0)});}
 cands.sort((a,b)=>b.score-a.score);
 for(const c of cands){if(carrefours.length>=24)break;if(carrefours.some(o=>dist(o.x,o.z,c.x,c.z)<85))continue;c.dec=(carrefours.length*7)%CYCLE;carrefours.push(c);}}
function poserFeux(){trouver();
 const trait={p:[],n:[],i:[]};
 for(const j of carrefours)for(const a of j.app){
  /* poteau à droite de la chaussée (sens de marche), hors de la route et des murs */
  const rx=-a.dz,rz=a.dx;let o=clamp(a.w/2,2,7)+.45,x=0,z=0,ok=false;
  for(let k=0;k<9&&!ok;k++,o+=.5){x=a.x+rx*o;z=a.z+rz*o;const s=CA.sol(x,z);ok=s!==CA.SOL.route&&s!==CA.SOL.eau&&!solide(x,z,.25);}
  if(ok){feux.push({x,y:CA.alt(x,z),z,ang:Math.atan2(-a.dx,-a.dz),j,g:a.g});G.world.addBox(x-.09,z-.09,x+.09,z+.09,3.4);}
  /* ligne d'arrêt sur la voie de droite */
  const larg=clamp(a.w/2,2,5),n0=trait.p.length/3;
  if(CA.sol(a.x+rx*larg*.5,a.z+rz*larg*.5)!==CA.SOL.route)continue;
  for(const[u,v]of[[.15,-.18],[larg,-.18],[larg,.18],[.15,.18]]){const px=a.x+rx*u+a.dx*v,pz=a.z+rz*u+a.dz*v;trait.p.push(px,CA.alt(px,pz)+.052,pz);trait.n.push(0,1,0);}
  trait.i.push(n0,n0+2,n0+1,n0,n0+3,n0+2);}
 if(trait.i.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(trait.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(trait.n,3));g.setIndex(trait.i);
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color:'#dfe2e6',roughness:.7,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));m.receiveShadow=true;m.userData.ombre=false;scene.add(m);}
 if(!feux.length)return;
 const corps=soudure([[.24,.12,.24,0,.06,0,'#20242a'],[.11,2.7,.11,0,1.4,0,'#3b4048'],[.34,.95,.22,0,3.12,0,'#14161a'],
  ...[3.42,3.12,2.82].map(y=>[.24,.03,.13,0,y+.115,.16,'#14161a'])]);
 const poteaux=new T.InstancedMesh(corps,new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.35}),feux.length);
 lampesF=new T.InstancedMesh(new T.CircleGeometry(.105,10),new T.MeshBasicMaterial({fog:true}),feux.length*3);
 const m=new T.Matrix4(),q=new T.Quaternion(),Y=new T.Vector3(0,1,0),un=new T.Vector3(1,1,1),p=new T.Vector3();
 feux.forEach((f,i)=>{q.setFromAxisAngle(Y,f.ang);m.compose(p.set(f.x,f.y,f.z),q,un);poteaux.setMatrixAt(i,m);
  for(let k=0;k<3;k++){m.compose(p.set(f.x+Math.sin(f.ang)*.116,f.y+3.42-k*.3,f.z+Math.cos(f.ang)*.116),q,un);lampesF.setMatrixAt(i*3+k,m);lampesF.setColorAt(i*3+k,new T.Color(0,0,0));}});
 poteaux.userData.ombre=false;poteaux.receiveShadow=true;lampesF.userData.ombre=false;poteaux.computeBoundingSphere();lampesF.computeBoundingSphere();
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(feux.length*3),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(feux.length*3),3));
 halosF=new T.Points(g,new T.PointsMaterial({map:tache(),size:1.5,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.4}));halosF.frustumCulled=false;
 scene.add(poteaux,lampesF,halosF);}
const ALLUME=[new T.Color(4,.12,.06),new T.Color(3.6,1.5,.05),new T.Color(.12,3.2,1.4)],ETEINT=[new T.Color(.07,.008,.006),new T.Color(.07,.045,.004),new T.Color(.004,.05,.03)];
function majFeux(night){if(!lampesF)return;
 let cle=0;for(let i=0;i<carrefours.length;i++)cle=(cle*31+etat(carrefours[i],0)*3+etat(carrefours[i],1))>>>0;
 halosF.material.opacity=.22+night*.55;halosF.visible=beau();if(cle===etatVu)return;etatVu=cle;
 const P=halosF.geometry.attributes.position,C=halosF.geometry.attributes.color;
 feux.forEach((f,i)=>{const e=etat(f.j,f.g),k=2-e; /* case 0 = rouge (en haut), 1 = orange, 2 = vert */
  for(let c=0;c<3;c++)lampesF.setColorAt(i*3+c,c===k?ALLUME[c]:ETEINT[c]);
  P.setXYZ(i,f.x+Math.sin(f.ang)*.18,f.y+3.42-k*.3,f.z+Math.cos(f.ang)*.18);const a=ALLUME[k];C.setXYZ(i,a.r/4,a.g/4,a.b/4);});
 lampesF.instanceColor.needsUpdate=true;P.needsUpdate=C.needsUpdate=true;}
/* vitesse permise à une voiture du trafic d'après les feux : Infinity si aucun feu rouge devant elle */
function arret(c){let permis=Infinity;const fx=Math.sin(c.ang),fz=Math.cos(c.ang),demi=(c.v&&c.v.len||4)/2;
 for(const j of carrefours){if(Math.abs(j.x-c.x)>70||Math.abs(j.z-c.z)>70)continue;
  for(const a of j.app){if(fx*a.dx+fz*a.dz<.75)continue;const rx=a.x-c.x,rz=a.z-c.z,reste=rx*a.dx+rz*a.dz;
   if(reste<demi-1.2||reste>45||Math.abs(rx*a.dz-rz*a.dx)>clamp(a.w/2,3,6)+.5)continue;
   const e=etat(j,a.g);if(e===2||e===1&&reste-demi<c.speed*c.speed/22)continue;
   permis=Math.min(permis,Math.max(0,(reste-demi-.4)*1.1));}}
 return permis;}

/* ---------- drapeaux ---------- */
function drapeaux(){const W=G.world,PT=G.CARTE.pts;
 const can=document.createElement('canvas');can.width=384;can.height=84;const g=can.getContext('2d');
 /* Savoie, France, Europe */
 g.fillStyle='#c8102e';g.fillRect(0,0,128,84);g.fillStyle='#fff';g.fillRect(52,0,24,84);g.fillRect(0,30,128,24);
 ['#002654','#ffffff','#ce1126'].forEach((k,i)=>{g.fillStyle=k;g.fillRect(128+i*42.7,0,43,84);});
 g.fillStyle='#003399';g.fillRect(256,0,128,84);g.fillStyle='#ffcc00';for(let i=0;i<12;i++){const a=i/12*6.283;g.beginPath();g.arc(320+Math.cos(a)*24,42+Math.sin(a)*24,3.4,0,6.283);g.fill();}
 const tex=new T.CanvasTexture(can);tex.colorSpace=T.SRGBColorSpace;
 const lieux=[];const pt=k=>{const v=PT[k];if(!v)return null;return typeof v[0]==='number'?v:v[0];};
 for(const k of['chateau','saintleger','halles']){const v=pt(k);if(v)lieux.push(v);}
 if(W.PLACES.gare)lieux.push([W.PLACES.gare.x+5,W.PLACES.gare.z+7]);
 const p=[],uv=[],poids=[],phase=[],idx=[],mats=[];
 lieux.forEach(([cx,cz],li)=>{let x=null,z=0;for(let r=2;r<16&&x===null;r+=1.5)for(let a=0;a<6.28;a+=.5){const X=cx+Math.cos(a)*r,Z=cz+Math.sin(a)*r,s=CA.sol(X,Z);if(s!==CA.SOL.route&&s!==CA.SOL.eau&&!solide(X,Z,2.2)){x=X;z=Z;break;}}
  if(x===null)return;
  for(let m=0;m<3;m++){const X=x+m*1.7,Z=z,y=CA.alt(X,Z);mats.push([X,y,Z]);W.addBox(X-.07,Z-.07,X+.07,Z+.07,6.4);
   const n0=p.length/3,NX=10,NY=4;for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const u=i/NX,v=j/NY;p.push(X+.05+u*1.45,y+5.35+v*.95,Z);uv.push((m+u*.996+.002)/3,v);poids.push(u);phase.push(li*2+m*.9);}
   for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const a=n0+j*(NX+1)+i,b=a+NX+1;idx.push(a,a+1,b+1,a,b+1,b);}}});
 if(!mats.length)return;
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('aPoids',new T.Float32BufferAttribute(poids,1));geo.setAttribute('aPhase',new T.Float32BufferAttribute(phase,1));geo.setIndex(idx);geo.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({map:tex,side:T.DoubleSide,roughness:.85});
 mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uTime:G.render.U.uTime,uVent:G.render.U.uVent});
  sh.vertexShader='uniform float uTime,uVent;attribute float aPoids,aPhase;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   {float w=uTime*(3.+uVent*3.)-aPoids*7.+aPhase;transformed.z+=sin(w)*aPoids*(.09+.08*uVent)+sin(w*1.9+position.y*3.)*aPoids*.04;
    transformed.y-=aPoids*aPoids*.38*max(0.,1.-uVent);}`);};
 mat.customProgramCacheKey=()=>'drapeau';const d=new T.Mesh(geo,mat);d.userData.ombre=false;scene.add(d);
 const hampe=new T.InstancedMesh(new T.CylinderGeometry(.035,.055,6.4,6),new T.MeshStandardMaterial({color:'#c3c7cd',roughness:.35,metalness:.7}),mats.length),M=new T.Matrix4();
 mats.forEach(([x,y,z],i)=>hampe.setMatrixAt(i,M.makeTranslation(x,y+3.2,z)));hampe.userData.ombre=false;hampe.computeBoundingSphere();scene.add(hampe);}

/* ---------- pigeons ---------- */
const NP=10,pig=[];let pigeons=null,volee=null,pigT=0,centre={x:-999,z:-999};
function creerPigeons(){const p=[],n=[],c=[],aile=[],idx=[];
 const ajout=(g,coul,M)=>{const q=g.toNonIndexed();if(M)q.applyMatrix4(M);const P=q.attributes.position,N=q.attributes.normal,k=new T.Color(coul);for(let i=0;i<P.count;i++){p.push(P.getX(i),P.getY(i),P.getZ(i));n.push(N.getX(i),N.getY(i),N.getZ(i));c.push(k.r,k.g,k.b);aile.push(0);}};
 const M=new T.Matrix4(),boule=new T.IcosahedronGeometry(1,0);
 ajout(boule,'#6d737e',M.makeScale(.085,.08,.15).setPosition(0,.13,0));ajout(boule,'#44545c',M.makeScale(.05,.052,.055).setPosition(0,.23,.12));
 ajout(boule,'#d58a4a',M.makeScale(.012,.012,.028).setPosition(0,.23,.185));ajout(new T.BoxGeometry(.08,.015,.13),'#3c414b',M.makeTranslation(0,.12,-.18));
 for(const s of[-1,1]){const A=[[s*.06,.17,.08],[s*.31,.17,-.04],[s*.06,.17,-.1]];for(const o of[[0,1,2],[0,2,1]])for(const i of o){p.push(...A[i]);n.push(0,1,0);const k=new T.Color(i===1?'#3b404a':'#7c828e');c.push(k.r,k.g,k.b);aile.push(i===1?1:0);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('aAile',new T.Float32BufferAttribute(aile,1));
 volee=new T.InstancedBufferAttribute(new Float32Array(NP*2),2);g.setAttribute('aVol',volee);
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.7});
 mat.onBeforeCompile=sh=>{sh.uniforms.uTime=G.render.U.uTime;sh.vertexShader='uniform float uTime;attribute float aAile;attribute vec2 aVol;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  {if(aVol.x<.5){transformed.x*=mix(1.,.32,aAile);transformed.y-=aAile*.06;transformed.z-=aAile*.07;}
   else{float b=sin(uTime*23.+aVol.y);transformed.y+=aAile*b*.17;transformed.x*=1.-aAile*.12*abs(b);}}`);};
 mat.customProgramCacheKey=()=>'pigeon';pigeons=new T.InstancedMesh(g,mat,NP);pigeons.frustumCulled=false;pigeons.userData.ombre=false;pigeons.count=0;scene.add(pigeons);}
const place=(x,z)=>{const s=CA.sol(x,z);return(s===CA.SOL.pieton||s===CA.SOL.trottoir||s===CA.SOL.herbe||s===CA.SOL.cour)&&!solide(x,z,.4);};
function nouvelleVolee(px,pz,cam){const f=new T.Vector3();cam.getWorldDirection(f);const a0=Math.atan2(f.x,f.z);
 for(let k=0;k<14;k++){const a=a0+alea(-1,1),d=alea(11,30),x=px+Math.sin(a)*d,z=pz+Math.cos(a)*d;if(!place(x,z))continue;
  pig.length=0;for(let i=0;i<NP*3&&pig.length<NP;i++){const X=x+alea(-2.2,2.2),Z=z+alea(-2.2,2.2);if(place(X,Z))pig.push({x:X,z:Z,y:0,vx:0,vy:0,vz:0,a:alea(0,6.28),vol:0,t:alea(0,3),ph:alea(0,6.28),att:0});}
  centre={x,z};return;}}
function menace(x,z,r){const gm=G.game;for(const c of gm.cars)if(Math.abs(c.speed||0)>2&&dist(c.x,c.z,x,z)<r+3)return c;const P=gm.P;if(!P.car&&dist(P.x,P.z,x,z)<r)return P;for(const n of gm.peds)if(!n.distant&&dist(n.x,n.z,x,z)<1.6&&n.speed>0)return n;return null;}
function majPigeons(dt,px,pz,cam,ok){if(!pigeons)return;
 pigT-=dt;const loin=dist(centre.x,centre.z,px,pz)>55,partis=pig.length&&pig.every(q=>q.y>14);
 if(pigT<=0&&ok&&(loin||partis||!pig.length)){pigT=partis?alea(9,20):2.5;if(loin||partis||!pig.length){if(partis)pig.length=0;nouvelleVolee(px,pz,cam);}}
 if(!ok){pigeons.count=0;return;}
 const m=new T.Matrix4(),q_=new T.Quaternion(),e=new T.Euler(),p=new T.Vector3(),un=new T.Vector3(1.15,1.15,1.15);let i=0;
 const alerte=pig.some(q=>q.vol>0);
 for(const q of pig){if(!q.vol){const m_=menace(q.x,q.z,alerte?9:5);if(m_||alerte&&Math.random()<dt*6){const s=m_||{x:px,z:pz},a=Math.atan2(q.x-s.x,q.z-s.z)+alea(-.7,.7);q.vol=1;q.a=a;q.vx=Math.sin(a)*alea(3,5.5);q.vz=Math.cos(a)*alea(3,5.5);q.vy=alea(2.6,4.4);
       if(!alerte&&G.fx.puff)for(let k=0;k<3;k++)G.fx.puff(q.x,.15,q.z,alea(-1,1),.5,alea(-1,1),.08,.4,[.65,.62,.55],.25,.6);}
    else{q.t-=dt;if(q.t<=0){q.t=alea(.6,3);q.att=Math.random()<.5?0:1;q.a+=alea(-1.3,1.3);}
     if(q.att){const X=q.x+Math.sin(q.a)*.22*dt,Z=q.z+Math.cos(q.a)*.22*dt;if(place(X,Z)){q.x=X;q.z=Z;}else q.a+=3.14;}}}
  else{q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=q.vy*dt;q.vy=Math.max(1.2,q.vy-dt*.9);q.a=Math.atan2(q.vx,q.vz);}
  if(q.y>30)continue;
  const picore=!q.vol&&!q.att&&Math.sin(temps*9+q.ph*5)>.55?.55:0;
  q_.setFromEuler(e.set(q.vol?-.3:picore,q.a,0,'YXZ'));m.compose(p.set(q.x,CA.alt(q.x,q.z)+.07+q.y,q.z),q_,un);pigeons.setMatrixAt(i,m);volee.setXY(i,q.vol,q.ph);i++;}
 pigeons.count=i;pigeons.visible=i>0;pigeons.instanceMatrix.needsUpdate=true;volee.needsUpdate=true;}

/* ---------- pluie : ronds dans les flaques, et traînées des lumières sur le sol mouillé ---------- */
const NR=70,NT=28;let ronds=null,rondsA=null,rondT=[],traines=null,lumieres=[],lumT=0;
function creerPluie(){const g=new T.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);rondsA=new T.InstancedBufferAttribute(new Float32Array(NR),1);g.setAttribute('aAge',rondsA);
 const mat=new T.ShaderMaterial({uniforms:{night:G.render.U.uNight},transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,
  vertexShader:'attribute float aAge;varying float vA;varying vec2 q;void main(){vA=aAge;q=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float night;varying float vA;varying vec2 q;void main(){float r=length(q);float a=smoothstep(.13,0.,abs(r-.25-vA*.7))*(1.-vA)*.5;if(a<.01)discard;gl_FragColor=vec4(mix(vec3(.75,.82,.95),vec3(.3,.34,.5),night),a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 ronds=new T.InstancedMesh(g,mat,NR);ronds.frustumCulled=false;ronds.userData.ombre=false;ronds.visible=false;scene.add(ronds);rondT=Array.from({length:NR},()=>({x:0,y:0,z:0,t:Math.random()}));
 /* traînée : un long reflet posé au sol entre la lumière et le spectateur, haché par les rides de l'eau */
 const h=new T.PlaneGeometry(1,1,1,6);h.rotateX(-Math.PI/2);h.translate(0,0,.5);
 const mt=new T.ShaderMaterial({uniforms:{k:{value:0},uTime:G.render.U.uTime},transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8,side:T.DoubleSide,
  vertexShader:'varying vec2 q;varying vec3 vC,vW;void main(){q=uv;vC=instanceColor;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`uniform float k,uTime;varying vec2 q;varying vec3 vC,vW;
   float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   void main(){float x=abs(q.x-.5)*2.,l=1.-q.y;float ride=n(vW.xz*vec2(3.1,3.7)+uTime*.9),flaque=n(vW.xz*.45);
    float a=pow(max(0.,1.-x),1.7)*smoothstep(0.,.25,l)*smoothstep(1.,.7,l)*(.3+1.1*smoothstep(.3,.75,ride))*(.25+.95*smoothstep(.25,.7,flaque));
    gl_FragColor=vec4(vC*a*k,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
 traines=new T.InstancedMesh(h,mt,NT);for(let i=0;i<NT;i++)traines.setColorAt(i,new T.Color());traines.frustumCulled=false;traines.userData.ombre=false;traines.count=0;traines.visible=false;scene.add(traines);
 (G.render.sansReflet||[]).push(ronds,traines);}
function majPluie(dt,px,pz,cam,night,meteo){if(!ronds)return;const U=G.render.U,mouille=U.uWet.value;
 ronds.visible=G.render.meteo.pluie>.25;
 if(ronds.visible){const f=new T.Vector3();cam.getWorldDirection(f);const m=new T.Matrix4();
  rondT.forEach((r,i)=>{r.t+=dt*2.4;if(r.t>=1){r.t%=1;r.x=px+f.x*7+alea(-11,11);r.z=pz+f.z*7+alea(-11,11);const s=CA.sol(r.x,r.z);
     r.y=s===CA.SOL.herbe||s===CA.SOL.eau||solide(r.x,r.z,.1)?-50:CA.alt(r.x,r.z)+(s===CA.SOL.route?.04:s===CA.SOL.trottoir?.15:.09);}
   const e=.16+.3*((i*37%10)/10);ronds.setMatrixAt(i,m.makeScale(e,1,e).setPosition(r.x,r.y,r.z));rondsA.setX(i,r.t);});
  ronds.instanceMatrix.needsUpdate=true;rondsA.needsUpdate=true;}
 const force=mouille*clamp(night*1.25,0,1);traines.visible=force>.03;if(!traines.visible)return;traines.material.uniforms.k.value=.42*force;
 const c=cam.position;lumT-=dt;
 if(lumT<=0){lumT=.4;const l=[],L=G.render.lampes||[];const f=new T.Vector3();cam.getWorldDirection(f);
  const voir=(x,z,coul)=>{const dx=x-c.x,dz=z-c.z,d=dx*dx+dz*dz;if(d<42*42&&d>9&&dx*f.x+dz*f.z>0)l.push([d,x,z,coul]);};
  for(let i=0;i<L.length;i+=3)voir(L[i],L[i+2],0);for(const p of G.bati.lueurs)voir(p[0],p[1],1);
  l.sort((a,b)=>a[0]-b[0]);lumieres=l.slice(0,NT);
  const col=new T.Color();lumieres.forEach((q,i)=>{traines.setColorAt(i,col.setRGB(1,q[3]?.76:.56,q[3]?.48:.22));});traines.instanceColor.needsUpdate=true;}
 const m=new T.Matrix4(),X=new T.Vector3(),Y=new T.Vector3(0,1,0),Z=new T.Vector3();
 lumieres.forEach(([,x,z],i)=>{let dx=c.x-x,dz=c.z-z;const d=Math.hypot(dx,dz)||1;dx/=d;dz/=d;const l=Math.min(11,d*.65),y0=CA.alt(x,z)+.17,y1=CA.alt(x+dx*l,z+dz*l)+.17;
  m.makeBasis(X.set(dz*.75,0,-dx*.75),Y,Z.set(dx*l,y1-y0,dz*l)).setPosition(x,y0,z);traines.setMatrixAt(i,m);});
 traines.count=lumieres.length;traines.instanceMatrix.needsUpdate=true;}

/* ---------- flammes d'échappement des grosses cylindrées, fumée au démarrage ---------- */
const NF=8;let flammes=null,fumT=0,pasT=0;const vitesses=new WeakMap();
function creerFlammes(){const g=new T.ConeGeometry(.5,1,8,1,true);g.rotateX(-Math.PI/2);g.translate(0,0,-.5);
 const mat=new T.ShaderMaterial({uniforms:{uTime:G.render.U.uTime},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:'varying float vL;void main(){vL=-position.z;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float uTime;varying float vL;void main(){vec3 c=mix(vec3(.5,.7,3.5),vec3(3.5,1.1,.12),smoothstep(0.,.45,vL));float a=(1.-smoothstep(.35,1.,vL))*(.75+.25*sin(uTime*60.+vL*20.));gl_FragColor=vec4(c*a,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 flammes=new T.InstancedMesh(g,mat,NF);flammes.frustumCulled=false;flammes.userData.ombre=false;flammes.count=0;flammes.visible=false;scene.add(flammes);}
function majMoteurs(dt){if(!flammes)return;const gm=G.game,P=gm.P,m=new T.Matrix4(),q=new T.Quaternion(),Y=new T.Vector3(0,1,0),p=new T.Vector3(),s=new T.Vector3();let n=0;fumT-=dt;
 for(const c of gm.cars){if(c!==P.car&&!c.pris)continue;if(c.def.type!=='car')continue;
  const v=Math.abs(c.speed||0),avant=vitesses.get(c);const acc=avant===undefined||dt<=0?0:(v-avant)/dt;vitesses.set(c,v);
  const fx=Math.sin(c.ang),fz=Math.cos(c.ang),L=c.v.len/2;
  /* échappement visible au pied levé du départ */
  if(c===P.car&&fumT<=0&&v<14&&acc>1.5&&G.fx.puff&&!c.def.elec){fumT=.07;G.fx.puff(c.x-fx*(L+.05)+fz*.45,.34,c.z-fz*(L+.05)-fx*.45,-fx*1.4+alea(-.3,.3),.35,-fz*1.4+alea(-.3,.3),.14,.75,[.55,.56,.6],.22,.9);}
  if(!c.def.power)continue;
  if(acc<-5&&v>18)c.flT=.28;c.flT=Math.max(0,(c.flT||0)-dt);
  const force=c.flT>0?(Math.random()<.65?1:0):v>30&&acc>-.5?clamp((v-30)/14,0,1)*(.6+Math.random()*.4):0;
  if(force<=.05)continue;q.setFromAxisAngle(Y,c.ang);
  for(const cote of[-1,1]){if(n>=NF)break;m.compose(p.set(c.x-fx*(L-.05)+fz*.5*cote,(c.y||0)+.38+CA.alt(c.x,c.z),c.z-fz*(L-.05)-fx*.5*cote),q,s.set(.17,.17,.35+force*.75*(.7+Math.random()*.5)));flammes.setMatrixAt(n++,m);}}
 flammes.count=n;flammes.visible=n>0;if(n)flammes.instanceMatrix.needsUpdate=true;}
/* pas dans l'eau quand il pleut */
function majPas(dt,meteo){const P=G.game.P;pasT-=dt;if(pasT>0||G.render.meteo.pluie<.4||P.car||P.ride||P.y>.3||P.y<-.1||!(P.speed>1.2)||!G.fx.puff)return;pasT=P.speed>4?.17:.34;
 for(let i=0;i<(P.speed>4?5:2);i++)G.fx.puff(P.x+alea(-.15,.15),.1,P.z+alea(-.15,.15),alea(-1.1,1.1),alea(.7,1.7),alea(-1.1,1.1),.05,.13,[.9,.94,1],.5,.3,9);}

/* ---------- feuilles qui se détachent dans le vent, halos larges des lampadaires ---------- */
let feuT=0,voile=null;
function majFeuilles(dt,px,pz,cam,vent){if(!G.fx.leaf)return;feuT-=dt;if(feuT>0)return;feuT=.5/Math.max(.25,vent);
 const f=new T.Vector3();cam.getWorldDirection(f);
 for(let k=0;k<6;k++){const x=px+f.x*8+alea(-14,14),z=pz+f.z*8+alea(-14,14),arbre=[...G.world.near(x,z,1.5)].find(b=>b.h===4&&b.x1-b.x0<.7);
  if(!arbre)continue;G.fx.leaf((arbre.x0+arbre.x1)/2+alea(-1.6,1.6),alea(3.2,5),(arbre.z0+arbre.z1)/2+alea(-1.6,1.6),vent*alea(.8,2.4),alea(-.3,.5),vent*alea(.2,1.2));return;}}
function creerVoile(){const L=G.render.lampes;if(!L)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(L,3));
 voile=new T.Points(g,new T.PointsMaterial({map:tache(),size:7.5,color:0xffa458,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}));voile.visible=false;scene.add(voile);(G.render.sansReflet||[]).push(voile);}

/* ---------- fond de sécurité sous le sol ---------- */
/* Les sols de la carte laissent par endroits des fentes entre deux polygones : on y voyait le ciel à travers la rue et au
   pied des immeubles. Un fond 25 cm dessous, absent de la rivière, les bouche. Au-delà de la distance d'affichage, c'est lui
   qu'on voit : il prend les couleurs du paysage (bois sur les coteaux, prés, toits et rues en ville). Un morceau par 200 m. */
function poserFond(){const C=20,N=160,mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0});
 const teinte=h=>new T.Color(h),BOIS=['#2f4a24','#3d5a2a','#4a6230'].map(teinte),PRE=['#5e7336','#6d7c3e'].map(teinte),VILLE=['#6e625a','#8a5a46','#77706a','#9a8a78','#5f5b55'].map(teinte);
 const hasard=(i,j)=>{const v=Math.sin(i*127.1+j*311.7)*43758.5;return v-Math.floor(v);};
 const couleur=(i,j)=>{const x=i*10,z=j*10,h=hasard(i,j);if(CA.alt(x,z)>22+hasard(j>>2,i>>2)*10)return BOIS[h*3|0];return CA.sol(x,z)===CA.SOL.herbe?PRE[h*2|0]:VILLE[h*5|0];};
 const eau=(x,z)=>{for(let j=0;j<=4;j++)for(let i=0;i<=4;i++){const s=CA.sol(x+i*2.5,z+j*2.5);if(s===CA.SOL.eau)return true;}return false;};
 /* hauteur du fond : le plus bas du terrain autour du sommet, pour ne jamais dépasser au pied d'un mur de soutènement */
 const bas=new Map(),fond=(x,z)=>{const k=x*4096+z;let v=bas.get(k);if(v===undefined){v=1e9;for(let a=-10;a<=10;a+=2.5)for(let b=-10;b<=10;b+=2.5)v=Math.min(v,CA.alt(x+a,z+b));bas.set(k,v-=.25);}return v;};
 for(let J=0;J<N;J+=C)for(let I=0;I<N;I+=C){const p=[],n=[],co=[];
  for(let j=J;j<J+C;j++)for(let i=I;i<I+C;i++){const x=i*10,z=j*10;if(eau(x,z))continue;
   const a=[x,fond(x,z),z],b=[x+10,fond(x+10,z),z],c=[x,fond(x,z+10),z+10],d=[x+10,fond(x+10,z+10),z+10];
   for(const v of[a,c,b,b,c,d]){p.push(...v);n.push(0,1,0);const k=couleur(Math.round(v[0]/10),Math.round(v[2]/10));co.push(k.r,k.g,k.b);}}
  if(!p.length)continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(co,3));g.computeBoundingSphere();
  const m=new T.Mesh(g,mat);m.receiveShadow=true;m.userData.ombre=false;m.matrixAutoUpdate=false;m.renderOrder=1;scene.add(m);(G.render.sansReflet||[]).push(m);}}

/* ---------- mise en place et image par image ---------- */
const objets=[];
function init(sc){scene=sc;CA=G.carte;const avant=sc.children.length;poserFeux();
 drapeaux();creerPigeons();creerPluie();creerFlammes();creerVoile();objets.push(...sc.children.slice(avant));poserFond();}
let rafale=0;
function update(dt,time,cam,px,pz,night,meteo){if(!scene||!cam.getWorldDirection)return;temps+=dt;const U=G.render.U,b=beau();
 /* le vent forcit avec la pluie, par rafales */
 const N_=G.render.meteo,base=lerp(lerp(meteo==='nuages'?.8:.45,1.25,N_.pluie),.18,N_.brume);rafale+=((base*(1+.45*Math.sin(temps*.31)*Math.sin(temps*.13+2)))-rafale)*Math.min(1,dt*.6);
 U.uVent.value=b?rafale:0;
 majFeux(night);
 if(voile){const k=b?night*lerp(lerp(.16,.3,G.render.meteo.pluie),.42,G.render.meteo.brume):0;voile.material.opacity=k;voile.visible=k>.01;}
 if(!G.game||!G.game.P)return;
 if(!b){if(pigeons)pigeons.count=0;if(ronds)ronds.visible=false;if(traines)traines.visible=false;if(flammes)flammes.visible=false;return;}
 majPigeons(dt,px,pz,cam,night<.7&&G.render.meteo.pluie<.1);
 majPluie(dt,px,pz,cam,night,meteo);
 if(dt>0){majMoteurs(dt);majPas(dt,meteo);majFeuilles(dt,px,pz,cam,rafale);}}
return{init,update,arret,carrefours,feux,etat,objets};
})();

/* La foule du centre : passants sur les trottoirs et aux passages piétons, à deux, assis, au téléphone,
   qui réagissent au joueur, à la pluie et à la police. game.js garde le déplacement, les coups et la fuite. */
'use strict';
G.foule=(()=>{
const T=THREE,W=()=>G.world,GM=()=>G.game;
const R=(a,b)=>a+Math.random()*(b-a),one=a=>a[Math.floor(Math.random()*a.length)];
const raining=()=>W().weather==='pluie';

/* ---------- combien de monde ---------- */
function count(){const q=G.save.quality,touch=window.matchMedia&&matchMedia('(pointer:coarse)').matches;
 const base=q==='low'?14:q==='mid'?(touch?20:26):touch?26:34;
 return Math.round(base*(W().night>.6?.55:1)*(raining()?.7:1));}
const viewDist=()=>G.save.quality==='low'?90:130;

/* ---------- pâtés de maisons : chaque passant a sa file sur le trottoir (distance à la chaussée) ---------- */
function rectOf(i,j,inset){const X=W().XS,Z=W().ZS,H=W().HALF;return{i,j,inset,x0:X[i]+H+inset,x1:X[i+1]-H-inset,z0:Z[j]+H+inset,z1:Z[j+1]-H-inset};}
function blockAt(x,z){const X=W().XS,Z=W().ZS;let i=0,j=0;while(i<X.length-2&&X[i+1]<x)i++;while(j<Z.length-2&&Z[j+1]<z)j++;return[i,j];}
const corner=(r,k)=>[[r.x0,r.z0],[r.x1,r.z0],[r.x1,r.z1],[r.x0,r.z1]][k];
const nextLeg=n=>(n.leg+(n.dir||1)+4)%4;
const dry=(x,z)=>!W().isWater(x,z);
function free(x,z,r){if(!dry(x,z))return false;const q={x,z};W().collide(q,r,0);return Math.hypot(q.x-x,q.z-z)<.05;}

/* ---------- accessoires : banc, parapluie, téléphone et sacs (dans la main, voir actors.js) ---------- */
let LIT,BENCH,CANOPY,STICK,UMB;
const lit=()=>LIT||(LIT=new T.MeshLambertMaterial({vertexColors:true}));
function bench(){if(!BENCH){const B=new (W().Builder)(),box=new T.BoxGeometry(1,1,1),M=(x,y,z,sx,sy,sz,rx)=>W().mtx(x,y,z,sx,sy,sz,0,rx||0),C=h=>W().col(h);
  for(const z of[.09,-.05,-.19])B.geo(box,M(0,.47,z,1.7,.04,.125),C('#8a5c36'));
  for(const y of[.66,.83])B.geo(box,M(0,y,-.3-(y-.66)*.12,1.7,.12,.035,-.12),C('#8a5c36'));
  for(const x of[-.74,.74]){B.geo(box,M(x,.23,.09,.05,.46,.07),C('#2b2d33'));B.geo(box,M(x,.45,-.24,.05,.9,.06,-.1),C('#2b2d33'));B.geo(box,M(x,.43,-.06,.05,.04,.36),C('#2b2d33'));}
  BENCH=B.build();}return new T.Mesh(BENCH,lit());}
const UMBC=['#1c1d24','#23345e','#8e2430','#1f5e52','#d9a62e','#d8d9de'];
function umbrella(){if(!CANOPY){CANOPY=new T.ConeGeometry(.6,.22,10,1,true);STICK=new T.CylinderGeometry(.011,.011,.86,6);UMB=UMBC.map(c=>new T.MeshLambertMaterial({color:c,side:T.DoubleSide}));}
 const g=new T.Group(),top=new T.Mesh(CANOPY,one(UMB)),st=new T.Mesh(STICK,UMB[0]);top.position.set(.1,2.12,.16);st.position.set(.19,1.73,.33);st.rotation.set(-.2,0,.09);g.add(top,st);return g;}
function weatherGear(n){const need=raining()&&n.brolly&&(n.state==='walk'||n.state==='cross'||n.state==='pause'||n.state==='chat');
 if(need&&!n.umb){n.umb=umbrella();n.ch.group.add(n.umb);}
 if(n.umb)n.umb.visible=need;n.ch.umbrella=need;}
/* les bancs restent là tant que le joueur n'est pas loin */
const benches=[];
function sweep(P){for(let i=benches.length-1;i>=0;i--){const b=benches[i];if(dist(b.position.x,b.position.z,P.x,P.z)>150){GM().scene.remove(b);benches.splice(i,1);}}}

/* ---------- arrivée d'un passant ---------- */
function habits(n){const old=n.ch.look.face===3;n.dir=Math.random()<.5?1:-1;n.speed=old?R(.8,1.05):R(1.15,1.7);n.brolly=Math.random()<.6;n.bag=Math.random()<.14?'sac':'';}
/* un banc contre les façades, face à la rue */
function seatDown(g,i,j){const r=rectOf(i,j,4.05),side=Math.floor(Math.random()*4),a=corner(r,side),b=corner(r,(side+1)%4),u=R(.12,.88),x=a[0]+(b[0]-a[0])*u,z=a[1]+(b[1]-a[1])*u;
 const out=[[0,-1],[1,0],[0,1],[-1,0]][side],ang=Math.atan2(out[0],out[1]),ex=out[1],ez=-out[0];
 if(![-.8,0,.8].every(k=>free(x+ex*k,z+ez*k,.34))||benches.some(b=>dist(b.position.x,b.position.z,x,z)<6))return false;
 const prop=bench();prop.position.set(x,W().ground(x,z,1),z);prop.rotation.y=ang;g.scene.add(prop);benches.push(prop);
 const two=Math.random()<.35,rect=rectOf(i,j,R(1.4,2.6));
 for(const k of two?[-.4,.4]:[R(-.35,.35)]){const n=g.addPed(x+ex*k,z+ez*k,{rect,state:'sit'});habits(n);n.city=true;n.ang=ang;n.t=R(25,80);n.leg=side;n.bag='';if(Math.random()<.3)n.ch.style='phone';else n.mateTalk=two&&Math.random()<.6;}
 return true;}
function spawn(g,anywhere){const P=g.P;for(let k=0;k<14;k++){const a=Math.random()*6.283,d=anywhere?8+Math.random()*80:26+Math.random()*75,x=P.x+Math.cos(a)*d,z=P.z+Math.sin(a)*d;
  if(x<120||x>1360||z<300||z>1320)continue;
  /* on n'apparaît pas sous les yeux du joueur */
  if(!anywhere&&d<55&&Math.abs(wrap(Math.atan2(x-P.x,z-P.z)-g.camYaw()))<1.15)continue;
  const[i,j]=blockAt(x,z),rect=rectOf(i,j,R(1.2,3.2)),leg=Math.floor(Math.random()*4),A=corner(rect,leg),B=corner(rect,(leg+1)%4),u=Math.random();
  const px=A[0]+(B[0]-A[0])*u,pz=A[1]+(B[1]-A[1])*u;if(!free(px,pz,.3))continue;
  const kind=Math.random(),dry_=!raining(),day=W().night<=.6;
  if(kind<.14&&dry_&&seatDown(g,i,j))return;
  const n=g.addPed(px,pz,{rect});habits(n);n.city=true;n.leg=n.dir>0?(leg+1)%4:leg;
  const l=Math.hypot(B[0]-A[0],B[1]-A[1])||1,dx=(B[0]-A[0])/l,dz=(B[1]-A[1])/l;
  const mate=(off,sx)=>{const mx=px+dx*off-dz*sx,mz=pz+dz*off+dx*sx;if(!free(mx,mz,.3))return null;const m=g.addPed(mx,mz,{rect});habits(m);m.city=true;m.leg=n.leg;m.dir=n.dir;return m;};
  if(kind<.24){/* discussion, parfois à trois */const m=mate(1.05,0);if(m){n.state=m.state='chat';n.ang=Math.atan2(dx,dz);m.ang=Math.atan2(-dx,-dz);n.phase=0;m.phase=Math.PI;n.t=m.t=R(15,45);m.buddy=n;
     if(Math.random()<.25){const q=mate(.52,.85);if(q){q.state='chat';q.ang=Math.atan2(dz,-dx);q.phase=1.6;q.t=n.t;q.buddy=n;}}}}
  else if(kind<.34){/* côte à côte */const m=mate(0,.7);if(m){m.buddy=n;m.speed=n.speed;}}
  else if(kind<.36&&dry_&&day){n.state='pause';n.pose='dance';n.t=R(12,30);}
  else if(kind<.46){n.ch.style='phone';}
  else if(kind<.53){n.ch.style='call';}
  else if(kind<.62){n.state='pause';n.pose=one(['shop','shop','call','phone','hips','cross']);n.t=R(6,22);
   if(n.pose==='shop'){/* devant une vitrine, tourné vers les façades */const r=rectOf(i,j,1);const e=[n.x-r.x0,r.x1-n.x,n.z-r.z0,r.z1-n.z],m=e.indexOf(Math.min(...e));n.ang=Math.atan2([1,-1,0,0][m],[0,0,1,-1][m]);}}
  return;}}

/* ---------- traverser au passage piéton, depuis un coin ---------- */
function tryCross(n){const r=n.rect,k=n.leg,X=W().XS.length,Z=W().ZS.length;
 const ways=[[k===0||k===3?-1:1,0,[1,0,3,2][k]],[0,k<2?-1:1,[3,2,1,0][k]]];if(Math.random()<.5)ways.reverse();
 for(const[di,dj,nk]of ways){const i=r.i+di,j=r.j+dj;if(i<0||j<0||i>X-2||j>Z-2)continue;const q=rectOf(i,j,r.inset),a=corner(r,k),b=corner(q,nk);
  if(![0,.25,.5,.75,1].every(u=>dry(lerp(a[0],b[0],u),lerp(a[1],b[1],u))))continue;
  n.state='cross';n.cross={from:a,to:b,rect:q,leg:nk,go:false,wait:0};return true;}
 return false;}
/* une voiture arrive-t-elle sur le passage dans les deux secondes ? */
function carComing(c){const[ax,az]=c.from,[bx,bz]=c.to,dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1;
 for(const k of GM().cars){const v=Math.abs(k.speed);if(v<2.5||dist(k.x,k.z,ax,az)>45)continue;const fx=Math.sin(k.ang)*k.speed,fz=Math.cos(k.ang)*k.speed;
  for(let t=0;t<=2.4;t+=.3){const x=k.x+fx*t,z=k.z+fz*t,u=clamp(((x-ax)*dx+(z-az)*dz)/l2,0,1);if(Math.hypot(x-ax-dx*u,z-az-dz*u)<2.4)return true;}}
 return false;}

/* ---------- réactions ---------- */
const turnTo=(n,x,z)=>n.ang=Math.atan2(x-n.x,z-n.z);
function halt(n,pose,t,x,z){n.state='pause';n.pose=pose;n.t=t;if(x!==undefined)turnTo(n,x,z);}
function react(n,dt,d,g){const P=g.P,clock=g.state.clock;
 if(n.state==='sit'||n.state==='cross')return;
 /* bousculade */
 if(d<.66&&!P.car&&P.speed>1.2&&clock>(n.bumpT||0)){n.bumpT=clock+5;const l=d||1;n.kx=(n.x-P.x)/l*3.2;n.kz=(n.z-P.z)/l*3.2;n.ch.play(P.speed>4?'hitSide':'hitHead');halt(n,'idle',P.speed>4?3.5:1.8,P.x,P.z);n.angry=P.speed>4;return;}
 /* le joueur fait le spectacle */
 if(P.emote&&d<9&&!P.car&&clock>(n.showT||0)){n.showT=clock+20;if(Math.random()<.7){halt(n,one(['film','cheer','idle','film']),R(4,8),P.x,P.z);if(n.pose==='idle')n.ch.play('wavehi');return;}}
 /* arme à la main : on s'écarte */
 const w=G.save.weapon;if(!P.car&&d<3.2&&w&&w!=='poings'&&w!=='batte'&&P.punch>0&&clock>(n.gunT||0)){n.gunT=clock+8;n.state='flee';n.panic=true;n.t=5;return;}
 /* une intervention de police attire les curieux à distance */
 if(clock>(n.copT||0)){n.copT=clock+1+Math.random();for(const c of g.peds){if(c.role!=='cop'||c.state==='down')continue;const e=dist(c.x,c.z,n.x,n.z);if(e>16||c.state!=='chase')continue;n.copT=clock+12;
   if(e<5){n.state='flee';n.panic=true;n.t=4;}else halt(n,one(['film','cross','film','idle']),R(3,7),c.x,c.z);return;}}}

/* ---------- ce que fait un passant à chaque image : renvoie la cible, la vitesse et la pose ---------- */
const OUT={tx:null,tz:null,sp:0,st:'idle'};
function act(n,dt,d){const g=GM(),P=g.P,o=OUT;o.tx=o.tz=null;o.sp=0;o.st='idle';
 const s=n.state;if(s!=='walk'&&s!=='pause'&&s!=='chat'&&s!=='sit'&&s!=='cross')return null;
 if(s==='walk'&&!n.rect)return null;
 if(n.dir===undefined){/* promeneurs des autres quartiers : gardent leur allure */const v=n.speed;habits(n);n.dir=1;n.speed=v;}
 if(d<30)react(n,dt,d,g);
 const rain=raining(),haste=rain&&!n.brolly?1.45:1;
 if(n.state==='walk'){const b=n.buddy;
  /* après une fuite, on adopte le trottoir où l'on se trouve plutôt que de retraverser n'importe où */
  if(n.city){const q=n.rect;if(n.x<q.x0-6||n.x>q.x1+6||n.z<q.z0-6||n.z>q.z1+6){const[i,j]=blockAt(n.x,n.z),r=rectOf(i,j,q.inset);let best=0;for(let k=1;k<4;k++)if(dist(n.x,n.z,...corner(r,k))<dist(n.x,n.z,...corner(r,best)))best=k;n.rect=r;n.leg=best;}}
  if(b&&b.state==='walk'&&g.peds.includes(b)&&dist(n.x,n.z,b.x,b.z)<6){/* reste à sa hauteur */const tx=b.x+Math.cos(b.ang)*.72+Math.sin(b.ang)*.9,tz=b.z-Math.sin(b.ang)*.72+Math.cos(b.ang)*.9,gap=dist(n.x,n.z,b.x+Math.cos(b.ang)*.72,b.z-Math.sin(b.ang)*.72);
   o.tx=tx;o.tz=tz;o.sp=clamp(b.speed*haste+(gap-.25)*.7,.5,2.4);n.leg=b.leg;n.rect=b.rect;n.dir=b.dir;o.st='walk';return o;}
  if(b&&b.state==='pause'&&dist(n.x,n.z,b.x,b.z)<2.2){turnTo(n,b.x,b.z);o.st=Math.sin(g.state.clock*.8)>0?'talk':'idle';return o;}
  const c=corner(n.rect,n.leg);o.tx=c[0];o.tz=c[1];o.sp=(n.jog||n.speed)*haste;
  if(dist(n.x,n.z,o.tx,o.tz)<.8){if(!(n.city&&n.rect.i!==undefined&&Math.random()<.34&&tryCross(n)))n.leg=nextLeg(n);}
  /* contourne les autres et le joueur plutôt que de leur rentrer dedans */
  if(d<45){const fx=Math.sin(n.ang),fz=Math.cos(n.ang);let push=0;
   const avoid=(x,z)=>{const dx=x-n.x,dz=z-n.z,al=dx*fx+dz*fz,si=dx*fz-dz*fx;if(al>0&&al<1.5&&Math.abs(si)<.65)push+=si>0?-1:1;};
   for(const m of g.peds)if(m!==n&&m!==n.buddy&&m.buddy!==n&&m.state!=='down'&&Math.abs(m.x-n.x)<1.6&&Math.abs(m.z-n.z)<1.6)avoid(m.x,m.z);
   if(!P.car)avoid(P.x,P.z);
   if(push){const k=clamp(push,-1,1)*1.1*dt;g.stepPed(n,n.x+fz*k,n.z-fx*k);}
   if(!P.car&&d<.75)o.sp=0;}
  if(d<60&&!rain&&Math.random()<dt*.016)halt(n,one(['phone','call','hips','idle','idle','cross','shop']),R(3,8));
  if(n.state==='pause'&&n.pose==='idle')n.ch.play(one(['lookaround','stretch','scratch','kickstone']));
  o.st='walk';return o;}
 if(n.state==='cross'){const c=n.cross;if(!c){n.state='walk';return o;}
  if(!c.go){c.wait+=dt;turnTo(n,c.to[0],c.to[1]);if(c.wait>.6&&(c.wait>9||!carComing(c))){c.go=true;c.wait=0;}return o;}
  /* bloqué en route : on reprend sa balade */
  if((c.wait+=dt)>30){n.state='walk';n.cross=null;return o;}
  o.tx=c.to[0];o.tz=c.to[1];o.sp=Math.max(n.speed,1.35)*haste*(dist(n.x,n.z,c.from[0],c.from[1])>4?1.1:1);
  if(dist(n.x,n.z,o.tx,o.tz)<.8){n.rect=c.rect;n.leg=c.leg;n.leg=nextLeg(n);n.cross=null;n.state='walk';}
  o.st='walk';return o;}
 n.t-=dt;
 if(n.state==='sit'){o.st=n.ch.style==='phone'?'sitphone':n.mateTalk?'sittalk':'sit';if(n.t<=0||rain){n.state='walk';}return o;}
 if(n.state==='pause'){o.st=n.pose||'idle';if(n.t<=0||rain&&n.pose==='dance')n.state='walk';return o;}
 /* discussion */
 o.st=Math.sin(g.state.clock*.9+(n.phase||0))>.1?'talk':'idle';if(Math.random()<dt*.05&&!n.ch.busy())n.ch.play(one(['scratch','lookaround','point']));
 if(n.t<=0||rain&&Math.random()<dt*.2){n.state='walk';if(n.buddy)n.buddy.dir=n.dir;}
 return o;}
return{count,viewDist,spawn,act,sweep,weatherGear,blockAt,rectOf};
})();

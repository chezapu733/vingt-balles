/* La foule du centre : passants sur les trottoirs et aux passages piétons, à deux, assis, au téléphone,
   qui réagissent au joueur, à la pluie et à la police. game.js garde le déplacement, les coups et la fuite. */
'use strict';
G.foule=(()=>{
const T=THREE,W=()=>G.world,GM=()=>G.game;
const R=(a,b)=>a+Math.random()*(b-a),one=a=>a[Math.floor(Math.random()*a.length)];
const raining=()=>G.render.meteo.pluie>.3;

/* ---------- combien de monde ---------- */
function count(){const q=G.save.quality,touch=window.matchMedia&&matchMedia('(pointer:coarse)').matches;
 const base=q==='low'?14:q==='mid'?(touch?20:26):touch?26:34;
 const P=GM()&&GM().P,centre=P&&G.carte.district(P.x,P.z)==='centre'?1.2:1;
 return Math.round(centre*base*(W().night>.6?.55:1)*(raining()?.7:1));}
const viewDist=()=>G.save.quality==='low'?90:130;

/* ---------- les trottoirs : chaque passant longe une rue de a vers b, d'un côté (s), et choisit la suivante (c) ---------- */
const CA=G.carte,nd=i=>CA.nodes[i];
const droite=(a,b)=>{const A=nd(a),B=nd(b),dx=B.x-A.x,dz=B.z-A.z,l=Math.hypot(dx,dz)||1;return[-dz/l,dx/l];};
/* écart à l'axe : sur le trottoir d'une rue, n'importe où dans une allée piétonne */
function ecart(a,b,r){const e=CA.arete(a,b);return r.s*(e.c<=4?e.w/2+.5+r.p*1.4:r.p*Math.max(0,e.w/2-.5));}
function choisir(a,b){const o=CA.adjP[b].filter(n=>n!==a);return o.length?one(o):a;}
/* le bout de la rue en cours, au coin avec la suivante */
function coin(r){const B=nd(r.b),n1=droite(r.a,r.b),o=ecart(r.a,r.b,r);if(r.c===r.a)return[B.x+n1[0]*o,B.z+n1[1]*o];const n2=droite(r.b,r.c),k=Math.max(.6,1+n1[0]*n2[0]+n1[1]*n2[1]),m=(o+ecart(r.b,r.c,r))/2;return[B.x+(n1[0]+n2[0])/k*m,B.z+(n1[1]+n2[1])/k*m];}
function rue(a,b){const r={a,b,c:0,s:Math.random()<.5?1:-1,p:Math.random()};r.c=choisir(a,b);return r;}
function pointSur(r,u){const A=nd(r.a),B=nd(r.b),n=droite(r.a,r.b),o=ecart(r.a,r.b,r);return[A.x+(B.x-A.x)*u+n[0]*o,A.z+(B.z-A.z)*u+n[1]*o];}
function rattacher(n){const p=CA.proche(n.x,n.z,()=>true);if(!p)return;const A=nd(p.e.a),B=nd(p.e.b),sens=Math.sin(n.ang)*(B.x-A.x)+Math.cos(n.ang)*(B.z-A.z)>0,r=rue(sens?p.e.a:p.e.b,sens?p.e.b:p.e.a),d=droite(r.a,r.b);r.s=(n.x-p.x)*d[0]+(n.z-p.z)*d[1]<0?-1:1;n.rue=r;n.city=true;}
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
/* les bancs sont ceux de la carte : ils restent en place */
function sweep(){}
/* ---------- arrivée d'un passant ---------- */
function habits(n){const old=n.ch.look.face===3;n.speed=old?R(.8,1.05):R(1.15,1.7);n.brolly=Math.random()<.6;n.bag=Math.random()<.14?'sac':'';}
/* assis sur un vrai banc */
function seatDown(g,x,z){const L=CA.C.bancs;for(let k=0;k<L.length;k++){const b=L[(k*7+(x|0))%L.length],bx=b[0]/10,bz=b[1]/10,a=b[2];if(dist(bx,bz,x,z)>30||g.peds.some(n=>n.state==='sit'&&dist(n.x,n.z,bx,bz)<2))continue;
  const ex=Math.cos(a),ez=-Math.sin(a),two=Math.random()<.35;
  for(const u of two?[-.4,.4]:[R(-.35,.35)]){const n=g.addPed(bx+ex*u,bz+ez*u,{state:'sit'});habits(n);n.city=true;n.ang=a;n.t=R(25,80);n.bag='';if(Math.random()<.3)n.ch.style='phone';else n.mateTalk=two&&Math.random()<.6;}
  return true;}return false;}
function spawn(g,anywhere){const P=g.P;for(let k=0;k<14;k++){const a=Math.random()*6.283,d=anywhere?8+Math.random()*80:26+Math.random()*75,x=P.x+Math.sin(a)*d,z=P.z+Math.cos(a)*d;
  if(x<10||x>1590||z<10||z>1590)continue;
  /* on n'apparaît pas sous les yeux du joueur */
  if(!anywhere&&d<55&&Math.abs(wrap(a-g.camYaw()))<1.15)continue;
  const q=CA.proche(x,z,()=>true);if(!q||q.d>18)continue;
  const sens=Math.random()<.5,r=rue(sens?q.e.a:q.e.b,sens?q.e.b:q.e.a),u=sens?q.t:1-q.t;let[px,pz]=pointSur(r,u);if(!free(px,pz,.3)){r.p=0;[px,pz]=pointSur(r,u);if(!free(px,pz,.3))continue;}
  const kind=Math.random(),dry_=!raining(),day=W().night<=.6;
  if(kind<.14&&dry_&&seatDown(g,px,pz))return;
  const n=g.addPed(px,pz,{});habits(n);n.city=true;n.rue=r;
  const A=nd(r.a),B=nd(r.b),l=Math.hypot(B.x-A.x,B.z-A.z)||1,dx=(B.x-A.x)/l,dz=(B.z-A.z)/l;n.ang=Math.atan2(dx,dz);
  const mate=(off,sx)=>{const mx=px+dx*off-dz*sx,mz=pz+dz*off+dx*sx;if(!free(mx,mz,.3))return null;const m=g.addPed(mx,mz,{});habits(m);m.city=true;m.rue=Object.assign({},r);m.ang=n.ang;return m;};
  if(kind<.24){/* discussion, parfois à trois */const m=mate(1.05,0);if(m){n.state=m.state='chat';m.ang=Math.atan2(-dx,-dz);n.phase=0;m.phase=Math.PI;n.t=m.t=R(15,45);m.buddy=n;
     if(Math.random()<.25){const q2=mate(.52,.85);if(q2){q2.state='chat';q2.ang=Math.atan2(dz,-dx);q2.phase=1.6;q2.t=n.t;q2.buddy=n;}}}}
  else if(kind<.34){/* côte à côte */const m=mate(0,.7);if(m){m.buddy=n;m.speed=n.speed;}}
  else if(kind<.36&&dry_&&day){n.state='pause';n.pose='dance';n.t=R(12,30);}
  else if(kind<.46){n.ch.style='phone';}
  else if(kind<.53){n.ch.style='call';}
  else if(kind<.62){n.state='pause';n.pose=one(['shop','shop','call','phone','hips','cross']);n.t=R(6,22);
   if(n.pose==='shop'){/* devant une vitrine, tourné vers les façades */const o=droite(r.a,r.b);n.ang=Math.atan2(o[0]*r.s,o[1]*r.s);}}
  return;}}

/* ---------- traverser : passer sur le trottoir d'en face au coin ---------- */
function tryCross(n){const r=n.rue,e=CA.arete(r.b,r.c);if(!e||e.c>4||e.l<6)return false;
 const B=nd(r.b),C=nd(r.c),dx=(C.x-B.x)/e.l,dz=(C.z-B.z)/e.l,d=droite(r.b,r.c),o=e.w/2+1,u=Math.min(3,e.l/2),a=[B.x+dx*u+d[0]*o*r.s,B.z+dz*u+d[1]*o*r.s],b=[B.x+dx*u-d[0]*o*r.s,B.z+dz*u-d[1]*o*r.s];
 if(![0,.25,.5,.75,1].every(k=>free(lerp(a[0],b[0],k),lerp(a[1],b[1],k),.2))||dist(n.x,n.z,a[0],a[1])>9)return false;
 const next={a:r.b,b:r.c,c:0,s:-r.s,p:r.p};next.c=choisir(next.a,next.b);n.state='cross';n.cross={from:a,to:b,next,go:false,wait:0};return true;}
/* une voiture arrive-t-elle sur le passage dans les deux secondes ? */
function carComing(c){const[ax,az]=c.from,[bx,bz]=c.to,dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1;
 for(const k of GM().cars){const v=Math.abs(k.speed);if(v<2.5||dist(k.x,k.z,ax,az)>45)continue;const fx=Math.sin(k.ang)*k.speed,fz=Math.cos(k.ang)*k.speed;
  for(let t=0;t<=2.4;t+=.3){const x=k.x+fx*t,z=k.z+fz*t,u=clamp(((x-ax)*dx+(z-az)*dz)/l2,0,1);if(Math.hypot(x-ax-dx*u,z-az-dz*u)<2.4)return true;}}
 return false;}

/* ---------- réactions ---------- */
const turnTo=(n,x,z)=>n.ang=Math.atan2(x-n.x,z-n.z);
function halt(n,pose,t,x,z){n.state='pause';n.pose=pose;n.t=t;if(x!==undefined)turnTo(n,x,z);}
function react(n,dt,d,g,P){const clock=g.state.clock;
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
function act(n,dt,d,J){const g=GM(),P=J||g.P,o=OUT;o.tx=o.tz=null;o.sp=0;o.st='idle';
 const s=n.state;if(s!=='walk'&&s!=='pause'&&s!=='chat'&&s!=='sit'&&s!=='cross')return null;
 if(s==='walk'&&!n.rue){rattacher(n);if(!n.rue)return null;}
 if(n.brolly===undefined){const v=n.speed;habits(n);n.speed=v;}
 if(d<30)react(n,dt,d,g,P);
 const rain=raining(),haste=rain&&!n.brolly?1.45:1;
 if(n.state==='walk'){const b=n.buddy;
  /* après une fuite, on adopte la rue où l'on se trouve */
  {const r=n.rue,A=nd(r.a),B=nd(r.b),dx=B.x-A.x,dz=B.z-A.z,t=clamp(((n.x-A.x)*dx+(n.z-A.z)*dz)/(dx*dx+dz*dz||1),0,1);if(Math.hypot(n.x-A.x-dx*t,n.z-A.z-dz*t)>14)rattacher(n);}
  if(b&&b.state==='walk'&&g.peds.includes(b)&&dist(n.x,n.z,b.x,b.z)<6){/* reste à sa hauteur */const tx=b.x+Math.cos(b.ang)*.72+Math.sin(b.ang)*.9,tz=b.z-Math.sin(b.ang)*.72+Math.cos(b.ang)*.9,gap=dist(n.x,n.z,b.x+Math.cos(b.ang)*.72,b.z-Math.sin(b.ang)*.72);
   o.tx=tx;o.tz=tz;o.sp=clamp(b.speed*haste+(gap-.25)*.7,.5,2.4);if(b.rue)n.rue=Object.assign({},b.rue);o.st='walk';return o;}
  if(b&&b.state==='pause'&&dist(n.x,n.z,b.x,b.z)<2.2){turnTo(n,b.x,b.z);o.st=Math.sin(g.state.clock*.8)>0?'talk':'idle';return o;}
  const r=n.rue,c=coin(r);o.tx=c[0];o.tz=c[1];o.sp=(n.jog||n.speed)*haste;
  const A=nd(r.a),B=nd(r.b),dc=dist(n.x,n.z,o.tx,o.tz),passe=(n.x-o.tx)*(B.x-A.x)+(n.z-o.tz)*(B.z-A.z)>0;
  /* bloqué contre un mur : on tente l'axe de la rue, puis on fait demi-tour */
  if((n.tb=(n.tb||0)+dt)>2.5){if(n.ou&&dist(n.x,n.z,n.ou[0],n.ou[1])<.6){if(r.p>0&&!n.coince){r.p=0;n.coince=true;}else{const t=r.a;r.a=r.b;r.b=t;r.c=choisir(r.a,r.b);r.s=-r.s;n.coince=false;}}n.tb=0;n.ou=[n.x,n.z];}
  if(dc<.9||passe&&dc<5){if(!(CA.adjP[r.b].length>2&&Math.random()<.3&&tryCross(n))){r.a=r.b;r.b=r.c;r.c=choisir(r.a,r.b);}}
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
  if(dist(n.x,n.z,o.tx,o.tz)<.8){n.rue=c.next;n.cross=null;n.state='walk';}
  o.st='walk';return o;}
 n.t-=dt;
 if(n.state==='sit'){o.st=n.ch.style==='phone'?'sitphone':n.mateTalk?'sittalk':'sit';if(n.t<=0||rain){n.state='walk';}return o;}
 if(n.state==='pause'){o.st=n.pose||'idle';if(n.t<=0||rain&&n.pose==='dance')n.state='walk';return o;}
 /* discussion */
 o.st=Math.sin(g.state.clock*.9+(n.phase||0))>.1?'talk':'idle';if(Math.random()<dt*.05&&!n.ch.busy())n.ch.play(one(['scratch','lookaround','point']));
 if(n.t<=0||rain&&Math.random()<dt*.2)n.state='walk';
 return o;}
return{count,viewDist,spawn,act,sweep,weatherGear,rattacher};
})();

/* Cœur du jeu : joueur, véhicules, passants, trafic, police, combat, caméra */
'use strict';
G.game=(()=>{
const T=THREE,WD=()=>G.world,S=()=>G.save,ui=()=>G.ui;
const state={running:false,paused:false,time:9,wanted:0,unseen:0,arrest:0,clock:0,points:0,mode:'',zone:{x:0,z:0,r:60},detect:0,lostSight:0,starAt:-99,shotAt:-99,respond:0,hitstop:0};
const P={x:G.CARTE.pts.depart[0],y:0,z:G.CARTE.pts.depart[1],ang:2.237,vy:0,mode:'foot',car:null,speed:0,hp:100,cool:0,punch:0,climb:null,dead:false,hurtT:99};
const input={mx:0,my:0,gas:0,brake:0,left:0,right:0,steer:0,jump:false,attack:false,held:{}};
const cam={yaw:2.237,pitch:.121,drag:9,dist:8.25};
let scene,camera,renderer,meCh,cars=[],peds=[],tracers=[],fx=[];
const FWD=a=>[Math.sin(a),Math.cos(a)];
/* altitude du terrain : les hauteurs du jeu (y) sont comptées depuis le sol */
const alt=(x,z)=>G.carte.alt?G.carte.alt(x,z):0;

/* ---------- à plusieurs : l'invité recopie le monde de l'hôte (monde.js), l'hôte tient compte de tous les joueurs ---------- */
const invite=()=>!!(G.net&&G.net.invite),SEUL=[],autres=()=>G.monde?G.monde.autres():SEUL;
const joueurs=()=>[P,...autres()];
/* le joueur le plus proche d'un point (en solo : toujours soi) */
function cible(x,z){const o=autres();if(!o.length)return P;let b=P,bd=P.dead?1e9:dist(P.x,P.z,x,z);for(const j of o){if(j.dead)continue;const d=dist(j.x,j.z,x,z);if(d<bd){bd=d;b=j;}}return b;}
const ecartJ=(x,z)=>{let d=dist(x,z,P.x,P.z);for(const j of autres())d=Math.min(d,dist(x,z,j.x,j.z));return d;};

/* ---------- fabrique ---------- */
function addCar(defOrId,x,z,ang,opt){const o=opt||{},def=Object.assign({},typeof defOrId==='string'?G.veh(defOrId):defOrId,o.def||{});
 const v=G.vehicles.make(def,o.color||def.color);const c={v,def,x,z,y:def.type==='boat'?-.85:0,ang:ang||0,vx:0,vz:0,speed:0,color:o.color||def.color,kind:o.kind||'parked',hp:100,path:null,cool:0,owned:!!o.owned,driver:null};
 v.group.position.set(x,c.y,z);v.group.rotation.y=c.ang;scene.add(v.group);if(o.driver){c.driver=o.driver;seat(c,o.driver);}cars.push(c);return c;}
function seat(c,ch){ch.engin=c.def.type;G.monter.installer(ch,c.v,c.def,0);}
/* où va le personnage quand il descend : suivi en direct, la descente s'interrompt s'il repart */
const arrivee=()=>{const x0=P.x,z0=P.z;return{get x(){return P.x;},get z(){return P.z;},y:()=>P.y,a:()=>P.ang,parti:()=>dist(P.x,P.z,x0,z0)>.35||!!P.car||!!P.ride||P.dead};};
function removeCar(c){const i=cars.indexOf(c);if(i>=0)cars.splice(i,1);c.v.dispose();if(P.car===c){P.car=null;P.mode='foot';scene.add(meCh.group);meCh.group.visible=true;}}
function addPed(x,z,opt){const o=opt||{},look=o.look||G.chars.random(),ch=G.chars.make(look);
 const n={ch,x,z,y:0,ang:Math.random()*6.28,hp:o.hp||60,max:o.hp||60,role:o.role||'civil',state:o.state||'walk',speed:o.speed||1.3+Math.random()*.5,t:0,cool:Math.random(),name:o.name,sx:x,sz:z,rect:o.rect||null,leg:Math.floor(Math.random()*4),gun:!!o.gun,id:o.id};
 ch.group.add(G.chars.shadow(.9,.9));ch.group.position.set(x,0,z);if(n.gun)ch.setWeapon('pistolet');scene.add(ch.group);peds.push(n);return n;}
function removePed(n){const i=peds.indexOf(n);if(i>=0)peds.splice(i,1);n.ch.dispose();}

/* ---------- foule et trafic ---------- */
const spawnCivil=(anywhere,J)=>{if(!invite())G.foule.spawn({P:J||P,peds,scene,addPed,camYaw:()=>J&&J!==P?J.ang:cam.yaw},anywhere);};
/* les passants réagissent à ce qu'ils voient */
function scare(x,z,range,kind){if(invite())G.monde.peur(x,z,range,kind);for(const n of peds){if(n.distant||n.role!=='civil'||n.state==='down'||n.state==='getup'||dist(n.x,n.z,x,z)>range)continue;const r=Math.random();n.ch.style='';
  if(kind==='gun'){if(r<.68){n.state='flee';n.panic=true;n.t=8;}else{n.state='cower';n.t=6+r*3;}}
  else{if(n.state==='flee'||n.state==='cower')continue;n.ang=Math.atan2(x-n.x,z-n.z);if(r<.35){n.state='pause';n.pose='film';n.t=5+r*8;}else if(r<.55){n.state='pause';n.pose='cross';n.t=5;}else if(r<.68){n.state='pause';n.pose='cheer';n.t=4;}else{n.state='flee';n.panic=false;n.t=4;}}}}
/* voie de droite : d'autant plus loin de l'axe que la rue est large */
function laneTarget(a,b){const A=WD().nodes[a],B=WD().nodes[b],e=G.carte.arete(a,b);let dx=B.x-A.x,dz=B.z-A.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const o=e.sens?.3:clamp(e.w*.25,1,2.8),r=Math.min(3,l*.3);return{x:B.x-dz*o-dx*r,z:B.z+dx*o-dz*r,sx:A.x-dz*o,sz:A.z+dx*o,dx,dz,l};}
const TRAFFIC=['puce','cargo','ampere','bison','puce','ampere','fauve','zig','tanto'];
const suite=(a,b)=>{const t=G.carte.adjT[b],o=t.filter(n=>n!==a);return o.length?pick(o):t.length?t[0]:a;};
function spawnTraffic(anywhere,J){if(invite())return;const O=J||P,nodes=WD().nodes,L_=G.carte.trafic;for(let k=0;k<30;k++){const i=pick(L_),n=nodes[i],d=dist(n.x,n.z,O.x,O.z);
  if(anywhere?d>220||d<20:d<90||d>210)continue;const j=pick(G.carte.adjT[i]),L=laneTarget(i,j),u=Math.random()*.8,x=lerp(L.sx,L.x,u),z=lerp(L.sz,L.z,u);
  if(autres().length&&ecartJ(x,z)<(anywhere?20:85))continue;
  if(cars.some(c=>dist(c.x,c.z,x,z)<12))continue;const taxi=Math.random()<.12,id=taxi?'ampere':pick(TRAFFIC);
  const c=addCar(id,x,z,Math.atan2(L.dx,L.dz),{kind:'traffic',color:taxi?'#ffb000':pick(['#e9e9ee','#2f6bff','#e8313f','#19b37a','#8b5cf6','#23c4d8','#20222c','#ff8a3d']),def:taxi?{taxi:true}:{}});
  const ch=G.chars.make(G.chars.random());seat(c,ch);c.driver=ch;if(c.def.type!=='car')ch.anim(1,'ride');c.from=i;c.to=j;c.next=suite(i,j);return;}}
/* suit la ligne de sa voie en visant quelques mètres devant */
function driveTraffic(c,dt){let L=laneTarget(c.from,c.to),u=(c.x-L.sx)*L.dx+(c.z-L.sz)*L.dz,reste=(L.x-c.x)*L.dx+(L.z-c.z)*L.dz;
 if(c.next===undefined)c.next=suite(c.from,c.to);
 if(reste<2.5){c.from=c.to;c.to=c.next;c.next=suite(c.from,c.to);c.turning=true;L=laneTarget(c.from,c.to);u=(c.x-L.sx)*L.dx+(c.z-L.sz)*L.dz;reste=(L.x-c.x)*L.dx+(L.z-c.z)*L.dz;}
 const vise=clamp(u,0,L.l)+Math.max(3.5,c.speed*.55);let tx=L.sx+L.dx*vise,tz=L.sz+L.dz*vise,virage=0;
 if(c.next!==c.from){const M=laneTarget(c.to,c.next);virage=Math.abs(wrap(Math.atan2(M.dx,M.dz)-Math.atan2(L.dx,L.dz)));if(vise>L.l){const k=Math.min(vise-L.l,M.l);tx=M.sx+M.dx*k;tz=M.sz+M.dz*k;}}
 const want=Math.atan2(tx-c.x,tz-c.z),d=wrap(want-c.ang);c.ang=wrap(c.ang+clamp(d,-3.4*dt,3.4*dt));
 let target=Math.abs(d)>.5?3.5:virage>.6&&reste<12?5:G.carte.arete(c.from,c.to).w>7?11:8;const[fx_,fz]=FWD(c.ang);
 const ahead=(x,z,r)=>{const dx=x-c.x,dz=z-c.z,al=dx*fx_+dz*fz,side=Math.abs(dx*fz-dz*fx_);return al>0&&al<r&&side<2;};
 for(const j of joueurs())if(!j.car&&!j.ride&&ahead(j.x,j.z,9))target=0;for(const o of cars)if(o!==c&&ahead(o.x,o.z,8+c.speed*.4)){target=Math.min(target,Math.max(0,(dist(o.x,o.z,c.x,c.z)-6)*1.2));break;}
 for(const n of peds)if(n.state!=='down'&&ahead(n.x,n.z,6)){target=0;break;}
 /* feu rouge ou orange devant : on s'arrête à la ligne, sans que l'attente passe pour un blocage */
 const feu=G.ambiance?G.ambiance.arret(c):Infinity;
 c.stuck=target<.5&&feu===Infinity?(c.stuck||0)+dt:0;if(c.stuck>6){target=5;if(c.stuck>9)c.stuck=0;}target=Math.min(target,feu);
 c.speed+=clamp(target-c.speed,-14*dt,6*dt);const[a,b]=FWD(c.ang);c.x+=a*c.speed*dt;c.z+=b*c.speed*dt;}

/* ---------- police ---------- */
function witnesses(J=P){return peds.some(n=>n.state!=='down'&&n.role!=='enemy'&&dist(n.x,n.z,J.x,J.z)<28)||cars.some(c=>c.kind==='police'&&dist(c.x,c.z,J.x,J.z)<45);}
const wet=(x,z)=>WD().isWater(x,z);
const swimming=(J=P)=>!J.car&&J.y<-.2&&wet(J.x,J.z);
/* points nécessaires pour 1, 2, 3, 4, 5 étoiles */
const THRESH=[0,10,45,100,180,300],STAR_GAP=8;
const zoneAt=(x,z)=>{state.zone.x=x;state.zone.z=z;state.zone.r=45+state.wanted*20;};
function policeSees(){let close=1e9;for(const J of joueurs()){if(J.dead&&J!==P)continue;const d=voit(J);if(d<close){close=d;state.vu=J;}}return close;}
function voit(P){let close=1e9;const vis=swimming(P)?.45:P.y>3?.4:1,eye=Math.max(1.2,P.y+1.2);
 const test=(x,z,range)=>{const d=dist(x,z,P.x,P.z);if(d<range*vis&&d<close&&WD().clear(x,z,P.x,P.z,eye))close=d;};
 for(const c of cars)if(c.kind==='police')test(c.x,c.z,24+state.wanted*2);
 for(const n of peds)if(n.role==='cop'&&n.state!=='down'){const d=dist(n.x,n.z,P.x,P.z);if(d<6||Math.abs(wrap(Math.atan2(P.x-n.x,P.z-n.z)-n.ang))<1.5)test(n.x,n.z,22);}
 return close;}
function spotted(){state.onSite=true;if(state.mode!=='chase'){state.mode='chase';ui().toast('👁️ Repéré !','bad');G.audio.play('lose');for(const n of peds)if(n.role==='cop'&&n.state!=='down')n.ch.play('point');}state.lostSight=0;state.unseen=0;state.detect=1.2;const J=state.vu||P;zoneAt(J.x,J.z);}
/* un délit rapporte des points ; les étoiles montent par paliers, une à la fois */
function crime(points,label,needWitness,J){if(invite()){if(label)G.crime(label);G.monde.crime(points,label,needWitness);return;}
 J=J||P;if(label){if(J===P)G.crime(label);else G.monde.delit(J,label);}if(needWitness&&!witnesses(J))return;
 state.points=Math.min(state.points+points,THRESH[Math.min(5,state.wanted+1)]);
 if(state.wanted<5&&state.points>=THRESH[state.wanted+1]&&(!state.wanted||state.clock-state.starAt>=STAR_GAP)){state.wanted++;state.starAt=state.clock;G.audio.play('lose');
  if(state.wanted===1){state.mode='search';state.detect=0;state.unseen=0;state.respond=4;state.onSite=false;state.waiting=0;ui().toast('🚨 '+(label||'Délit signalé')+' : la police vient fouiller le secteur','bad');}else ui().toast('🚨 '+'★'.repeat(state.wanted),'bad');}
 if(!state.wanted)return;if(state.mode!=='chase'){zoneAt(J.x,J.z);state.unseen=0;}else state.zone.r=45+state.wanted*20;
 if(policeSees()<1e9)spotted();G.persist();}
/* alerte imposée par une mission */
function raise(n,J){if(invite())return G.monde.alerte(n);J=J||P;state.wanted=n;state.points=THRESH[n];state.starAt=state.clock;state.mode='search';state.detect=0;state.unseen=0;state.respond=2;state.onSite=false;state.waiting=0;zoneAt(J.x,J.z);G.audio.play('lose');}
function setWanted(n){if(n)return raise(n);if(invite()&&state.wanted)G.monde.calme();state.block=null;state.copT=0;state.wanted=0;state.points=0;state.mode='';state.unseen=0;state.detect=0;state.arrest=0;if(invite())return; /* les patrouilles sont à l'hôte */
 cars.filter(c=>c.kind==='police').forEach(c=>{c.kind='traffic';removeCar(c);});peds.filter(n=>n.role==='cop').forEach(removePed);}
function spawnCop(){const nodes=WD().nodes,Z=state.zone;let best=null;for(let k=0;k<200&&!best;k++){const n=nodes[pick(G.carte.trafic)],dz=dist(n.x,n.z,Z.x,Z.z);if(dz>Z.r+10&&dz<Z.r+75&&ecartJ(n.x,n.z)>70)best=n;}if(!best)best=nodes[WD().nearestNode(Z.x+Z.r+90,Z.z+60)];
 /* à partir de 4 étoiles, une arrivée sur deux est un fourgon d'intervention */
 state.spawned=(state.spawned||0)+1;const c=makeCopCar(state.wanted>=4&&state.spawned%2===0,best.x,best.z);c.ang=Math.atan2(Z.x-c.x,Z.z-c.z);return c;}
function makeCopCar(van,x,z){const c=addCar(van?'cargo':'ampere',x,z,0,{kind:'police',color:van?'#1d2b55':'#f2f3f8',def:{police:true,vmax:van?36:40}});c.path=[];c.repath=0;c.goal=null;c.crew=van?3:2;return c;}
/* agents à pied présents en même temps, au plus, selon les étoiles */
const FOOT_MAX=[0,2,3,4,6,7],REINFORCE=[0,16,14,12,9,8];
const footCops=()=>peds.filter(n=>n.role==='cop'&&n.state!=='down');
function addCop(x,z,car){const n=addPed(x,z,{role:'cop',state:state.mode==='chase'?'chase':'search',look:Object.assign(G.chars.random(),{outfit:'cop',acc:0,hair:5}),speed:5.4+Math.random()*.4,hp:state.wanted>=4?110:90,gun:state.wanted>=4});n.car=car;n.cool=.8+Math.random();return n;}
/* suit un point en restant sur l'axe de la rue (jamais dans les murs) */
function rail(c,tx,tz,speed,dt){const dx=tx-c.x,dz=tz-c.z,d=Math.hypot(dx,dz);if(d<.01)return 0;const m=Math.min(d,speed*dt);c.x+=dx/d*m;c.z+=dz/d*m;c.ang=wrap(c.ang+clamp(wrap(Math.atan2(dx,dz)-c.ang),-8*dt,8*dt));return d-m;}
function roadPoint(x,z){const p=WD().proche(x,z);return[p.x,p.z];}
function roadPath(c,tx,tz){const[gx,gz]=roadPoint(tx,tz),path=WD().route(c.x,c.z,gx,gz);
 while(path.length>1&&Math.hypot(path[1].x-c.x,path[1].z-c.z)<=Math.hypot(path[1].x-path[0].x,path[1].z-path[0].z)+.5)path.shift();return path;}
function dropCop(c){const room=FOOT_MAX[state.wanted]*(S().quality==='low'?.7:1)-footCops().length;let k=Math.min(c.crew||2,Math.ceil(room));if(k<=0)return;const[a,b]=FWD(c.ang);
 for(const[side,back]of[[1,0],[-1,0],[1,-1.6],[-1,-1.6]]){if(k<=0)break;const x=c.x+b*2*side+a*back,z=c.z-a*2*side+b*back;if(wet(x,z))continue;const q={x,z};WD().collide(q,.35,0);if(wet(q.x,q.z))continue;c.dropped=true;addCop(q.x,q.z,c);k--;}}
/* équipage sorti : la voiture reste garée ; si le joueur file, ils remontent, et une voiture vide finit par laisser la place à des renforts */
function copCarUpdate(c,dt){const J=cible(c.x,c.z),d=dist(c.x,c.z,J.x,J.z),mine=peds.filter(n=>n.car===c&&n.state!=='down');
 if(!mine.length){if(!c.spent)state.copT=Math.max(state.copT||0,REINFORCE[state.wanted]);c.spent=(c.spent||0)+dt;if((c.spent>5&&d>55)||c.spent>25)removeCar(c);return;}
 c.spent=0;if(J.car&&Math.abs(J.speed)>6&&d>35&&mine.every(n=>ecartJ(n.x,n.z)>25)){mine.forEach(removePed);c.dropped=false;c.repath=0;}}
/* barrage : deux voitures en travers, avec un passage au milieu */
function roadblock(){for(const J of joueurs())barrage(J);}
function barrage(P){if(state.wanted<4||!P.car||P.car.def.type==='boat'||P.car.def.type==='kart'||Math.abs(P.speed)<9||state.block||state.clock<(state.blockT||0))return;
 const w=WD(),f=FWD(P.car.ang),r=w.proche(P.x+f[0]*95,P.z+f[1]*95,e=>e.c<=3);if(!r||r.d>22)return;
 const ux=Math.sin(r.ang),uz=Math.cos(r.ang),al=ux*f[0]+uz*f[1];if(Math.abs(al)<.82||dist(r.x,r.z,P.x,P.z)<60)return;
 const dir=Math.sign(al),dx=ux*dir,dz=uz*dir,demi=r.e.w/2,pt=(o,a)=>[r.x-dz*o+dx*a,r.z+dx*o+dz*a];
 for(const o of[-demi,demi]){const[x,z]=pt(o,0);if(wet(x,z))return;}
 for(const k of[...cars])if(k.kind==='traffic'&&dist(k.x,k.z,r.x,r.z)<14)removeCar(k);
 const list=[];for(const o of[-1,1]){const[x,z]=pt(o*(demi+.3),0);const c=makeCopCar(false,x,z);c.ang=Math.atan2(-dz,dx);c.block=true;c.dropped=true;list.push(c);addCop(...pt(o*(demi+1.2),3),c);}
 state.block={x:r.x,z:r.z,dx,dz,cars:list};ui().toast('🚧 Barrage droit devant !','bad');G.audio.play('lose');}
function blockUpdate(){const b=state.block;if(!b)return;const P=cible(b.x,b.z),d=dist(b.x,b.z,P.x,P.z),past=(P.x-b.x)*b.dx+(P.z-b.z)*b.dz;
 if(d>160||past>55||state.wanted<3||(!P.car&&d>70)){for(const c of b.cars)if(cars.includes(c)&&c.kind==='police'){peds.filter(n=>n.car===c).forEach(removePed);removeCar(c);}state.block=null;state.blockT=state.clock+18;}}
function drivePolice(c,dt){const P=cible(c.x,c.z),d=dist(c.x,c.z,P.x,P.z),chase=state.mode==='chase',Z=state.zone;
 if(c.block){c.speed=0;return;}if(c.dropped){c.speed=0;copCarUpdate(c,dt);return;}
 const see=chase&&d<75&&!swimming(P)&&WD().clear(c.x,c.z,P.x,P.z,1.2);
 let target=chase?clamp(15+state.wanted*3.5,0,32):11;
 const ox=c.x,oz=c.z;
 if(see&&d<42){/* à vue : droit sur le joueur, sans jamais quitter la terre ferme */const df=wrap(Math.atan2(P.x-c.x,P.z-c.z)-c.ang);c.ang+=clamp(df,-3.2*dt,3.2*dt);target*=1-Math.min(.7,Math.abs(df)*.55);if(!P.car&&d<15)target=0;if(P.car&&d<6)target=Math.min(target,Math.abs(P.speed)+2);
  c.speed+=clamp(target-c.speed,-30*dt,11*dt);const[a,b]=FWD(c.ang),nx=c.x+a*c.speed*dt,nz=c.z+b*c.speed*dt,ahead=c.v.len/2+.6;
  if(wet(nx+a*ahead,nz+b*ahead)||wet(nx,nz))c.speed=0;else{const q={x:nx,z:nz},hit=WD().collide(q,1.3,0,c);c.x=q.x;c.z=q.z;if(hit)c.speed*=.6;}c.path=[];c.repath=0;c.goal=null;}
 else{c.repath-=dt;
  if(chase){c.goal=null;if(c.repath<=0||!c.path.length){c.repath=2;c.path=roadPath(c,Z.x,Z.z);}}
  else if(!c.goal||dist(c.x,c.z,c.goal[0],c.goal[1])<6||c.repath<=0){/* patrouille dans la zone */c.repath=14;const a=Math.random()*6.283,r=Math.sqrt(Math.random())*Z.r;c.goal=roadPoint(Z.x+Math.cos(a)*r,Z.z+Math.sin(a)*r);c.path=roadPath(c,c.goal[0],c.goal[1]);}
  const n=c.path[0],last=c.path.length===1;if(last&&(dist(c.x,c.z,n.x,n.z)<2.5||!WD().clear(c.x,c.z,n.x,n.z,1.2))){target=0;if(!chase)c.repath=Math.min(c.repath,2);}
  c.speed+=clamp(target-c.speed,-30*dt,11*dt);if(rail(c,n.x,n.z,c.speed,dt)<1.5&&!last)c.path.shift();}
 /* pas les unes dans les autres : la dernière arrivée attend derrière */
 const me=cars.indexOf(c);if(cars.some((o,i)=>i<me&&o.kind==='police'&&dist(o.x,o.z,c.x,c.z)<5&&dist(o.x,o.z,c.x,c.z)<dist(o.x,o.z,ox,oz))){c.x=ox;c.z=oz;c.speed=0;}
 /* les agents descendent : près du joueur en poursuite, ailleurs dans la zone pendant la fouille (jamais sur lui) */
 c.inZone=!chase&&dist(c.x,c.z,Z.x,Z.z)<Z.r*.9?(c.inZone||0)+dt:0;
 if(state.wanted&&(chase?Math.abs(c.speed)<3.5&&(!P.car&&d<50||P.car&&Math.abs(P.speed)<3&&d<30):d>24&&c.inZone>3))dropCop(c);}
function policeUpdate(dt){blockUpdate();if(!state.wanted){state.arrest=0;state.points=Math.max(0,state.points-dt*.5);return;}
 const Z=state.zone,have=cars.filter(c=>c.kind==='police'&&!c.block),want=[0,1,2,2,3,4][state.wanted];
 state.respond-=dt;state.copT=(state.copT||0)-dt;if(state.respond<=0&&have.filter(c=>!c.spent).length<want&&have.length<want+2&&state.copT<=0){spawnCop();state.copT=4;}
 /* les agents semés loin derrière abandonnent */
 for(const n of[...peds])if(n.role==='cop'&&ecartJ(n.x,n.z)>115)removePed(n);
 if(state.mode==='chase')roadblock();
 have.forEach(c=>{if(!c.conduit&&ecartJ(c.x,c.z)>330&&dist(c.x,c.z,Z.x,Z.z)>Z.r+170)removeCar(c);});
 const close=policeSees(),any=close<1e9;
 if(state.mode==='chase'){if(any){state.lostSight=0;zoneAt(P.x,P.z);}else{state.lostSight+=dt;if(state.lostSight>4){state.mode='search';state.detect=0;state.unseen=0;ui().toast('🔍 Ils t\'ont perdu de vue : ils fouillent le secteur');}}}
 else{if(any){state.detect+=dt*(close<9?3:1);if(state.detect>=1.2)spotted();}else{state.detect=Math.max(0,state.detect-dt);
   /* le décompte part quand une patrouille est sur place, ou tout de suite si on quitte la zone (deux fois plus vite) */
   state.waiting=(state.waiting||0)+dt;if(!state.onSite&&(state.waiting>22||have.some(c=>dist(c.x,c.z,Z.x,Z.z)<Z.r+10)))state.onSite=true;
   state.unseen+=dt*(joueurs().every(j=>dist(j.x,j.z,Z.x,Z.z)>Z.r)?2:state.onSite?1:0);if(state.unseen>searchTime()){setWanted(0);ui().toast('😎 Tu les as semés','good');G.audio.play('win');G.story.emit('lost');return;}}}
 const pris=state.mode==='chase'&&joueurs().find(J=>!J.dead&&(peds.some(p=>p.role==='cop'&&p.state!=='down'&&dist(p.x,p.z,J.x,J.z)<2.4)||(J.car&&cars.some(c=>c.kind==='police'&&dist(c.x,c.z,J.x,J.z)<4.6)))&&!swimming(J)&&!(J.iframes>0)&&Math.abs(J.speed)<1.8&&J.y<1);
 if(pris){state.arrest+=dt;if(state.arrest>1.7)busted(pris);}else state.arrest=Math.max(0,state.arrest-dt*2);}
const searchTime=()=>14+state.wanted*5;
function busted(J){if(J&&J!==P){setWanted(0);G.monde.arrete(J);return;}const fine=Math.min(S().money,Math.round(40*state.wanted+S().money*.08));S().money-=fine;G.crime('Arrestation');setWanted(0);G.labo&&G.labo.busted();exitCar(true);const q=WD().PLACES.police;tp(q.x,q.z);G.story.emit('fail','Arrêté par la police');ui().banner('ARRÊTÉ','Amende : '+euro(fine),'bad');G.audio.play('lose');G.persist();}
function hurt(d){if(P.dead)return;P.hp-=d;P.hurtT=0;ui().flash();if(!P.car&&!P.ride&&!swimming()&&!P.climb){meCh.flash(.1);if(!P.pending)meCh.play(Math.random()<.5?'hitHead':'hitSide',.4);ui().shake(.15);G.audio.play('oof');}if(P.hp<=0){P.dead=true;P.pending=null;if(!P.car&&!P.rag){const f=FWD(P.ang);if(!G.mouv.renverser(-f[0]*2.6,-f[1]*2.6,1.5))meCh.play('fall');}const fee=Math.min(S().money,Math.round(50+S().money*.06));S().money-=fee;G.story.emit('fail','Tu es tombé K.O.');ui().banner('K.O.','Frais d\'hôpital : '+euro(fee),'bad');
  setTimeout(()=>{setWanted(0);exitCar(true);const q=WD().PLACES.hopital;tp(q.x,q.z);meCh.stop();P.hp=100;P.dead=false;G.persist();},1800);}}

/* ---------- joueur ---------- */
function tp(x,z){if(P.ride)descendre(true);P.rag=null;if(meCh)meCh.stop();const q={x,z};WD().sortir(q,.35,0);x=q.x;z=q.z;P.x=x;P.z=z;P.y=0;P.vy=0;P.climb=null;meCh.group.position.set(x,0,z);}
function makeMe(){if(meCh)meCh.dispose();meCh=G.chars.make(S().look||G.chars.DEF);meCh.setWeapon(S().weapon);meCh.shadow=G.chars.shadow(.95,.95);meCh.group.add(meCh.shadow);meCh.group.position.set(P.x,P.y,P.z);meCh.group.rotation.y=P.ang;scene.add(meCh.group);if(P.car){const c=P.car;seat(c,meCh);meCh.shadow.visible=false;}return meCh;}
/* ce que déclenche la prise d'un véhicule par le joueur J (conducteur éjecté, délit) */
function vol(c,J){if(c.kind==='traffic'||c.kind==='ambient'||(c.kind==='parked'&&!c.owned&&!c.free)){if(c.driver){const d=c.driver;d.group.visible=true;scene.add(d.group);d.dispose();c.driver=null;const n=addPed(c.x+2,c.z+1,{state:'flee'});n.t=8;crime(14,'Vol de véhicule avec violence',false,J);}else crime(10,'Vol de véhicule',true,J);}
 if(c.kind==='police'){c.def.police=true;crime(40,'Vol d\'un véhicule de police',false,J);}}
function enterCar(c){if(P.car||P.ride||P.dead||P.rag||c.pris)return;
 /* chez un invité, c'est l'hôte qui fait sortir le conducteur et compte le délit */
 if(c.distant){if(c.driver){c.driver.dispose();c.driver=null;}c.distant=false;G.monde.prise(c);}else vol(c,P);
 c.kind='player';c.conduit=true;P.car=c;P.mode='drive';P.climb=null;const depuis={x:P.x,y:P.y,z:P.z};seat(c,meCh);if(dist(depuis.x,depuis.z,c.x,c.z)<c.v.len/2+4.5)G.monter.entrer(meCh,c.v,c.def,depuis);meCh.shadow.visible=false;P.driven=null;cam.cur=undefined;cam.revT=0;cam.al=0;cam.side=0;cam.drag=9;cam.yaw=c.ang;G.audio.play('door');G.story.emit('enter',c);}
function exitCar(silent){const c=P.car;if(!c){if(P.ride)descendre(silent);return;}const[a,b]=FWD(c.ang),w_=WD(),e=c.v.wid/2+.8,l=c.v.len/2+.8;
 /* à gauche, à droite, derrière, devant : le premier côté libre, sans mur entre la voiture et lui */
 const cotes=[[b*e,-a*e],[-b*e,a*e],[-a*l,-b*l],[a*l,b*l]].map(([u,v])=>[c.x+u,c.z+v]);
 const ok=cotes.find(([u,v])=>w_.libre(u,v,.35,0)&&!w_.isWater(u,v)&&[.25,.5,.75].every(k=>w_.libre(c.x+(u-c.x)*k,c.z+(v-c.z)*k,0,0)));
 let x,z;if(ok)[x,z]=ok;else{const q={x:c.x,z:c.z};if(c.def.type!=='boat')w_.sortir(q,.45,0);else{q.x=cotes[0][0];q.z=cotes[0][1];w_.collide(q,.45,0);}x=q.x;z=q.z;}
 if(c.def.type==='boat'){/* à quai si possible */for(let r=1.5;r<9;r+=1){let found=false;for(let k=0;k<12;k++){const u=c.x+Math.cos(k*.524)*r,w=c.z+Math.sin(k*.524)*r;if(!WD().isWater(u,w)){x=u;z=w;found=true;break;}}if(found)break;}}
 P.car=null;P.mode='foot';c.speed=0;c.vx=c.vz=0;c.kind=c.owned?'parked':'parked';c.free=true;scene.add(meCh.group);meCh.group.visible=true;meCh.shadow.visible=true;P.x=x;P.z=z;P.y=0;P.vy=0;meCh.lean=0;meCh.stop();if(!silent){G.audio.play('door');if(dist(x,z,c.x,c.z)<c.v.len/2+3)G.monter.sortir(meCh,c.v,c.def,0,arrivee());}G.story.emit('exit',c);if(invite())G.monde.laisse(c);}
/* passager du véhicule d'un autre joueur : il conduit, on suit */
function monter(id){if(P.car||P.ride||P.dead||P.climb||P.rag)return;const veh=G.monde.vehicule(id);if(!veh)return;
 P.ride={id,veh};P.mode='pass';P.emote=null;P.pending=null;P.punch=0;P.vy=0;meCh.stop();meCh.lean=0;meCh.shadow.visible=false;const depuis={x:P.x,y:P.y,z:P.z};G.monde.moiAssis(meCh,veh);G.monter.entrer(meCh,veh.v,veh.def,depuis);cam.drag=9;cam.yaw=veh.ang;G.audio.play('door');}
function descendre(silent){const r=P.ride;if(!r)return;const c=G.monde.vehicule(r.id)||r.veh;P.ride=null;P.mode='foot';const[a,b]=FWD(c.ang);
 /* de l'autre côté que le conducteur */
 const q={x:c.x-b*(c.v.wid/2+.8),z:c.z+a*(c.v.wid/2+.8)};WD().collide(q,.45,0);let x=q.x,z=q.z;
 if(wet(x,z)){for(let R=1.5,ok=false;R<9&&!ok;R++)for(let k=0;k<12&&!ok;k++){const u=c.x+Math.cos(k*.524)*R,w=c.z+Math.sin(k*.524)*R;if(!wet(u,w)){x=u;z=w;ok=true;}}}
 const rang=meCh.siege?meCh.siege.rang:1;scene.add(meCh.group);meCh.group.visible=true;meCh.shadow.visible=true;P.x=x;P.z=z;P.y=0;P.vy=0;P.speed=0;meCh.stop();meCh.group.position.set(x,0,z);meCh.group.rotation.set(0,0,0);if(!silent){G.audio.play('door');if(dist(x,z,c.x,c.z)<c.v.len/2+3)G.monter.sortir(meCh,c.v,c.def,rang,arrivee());}}
function passager(dt){const veh=G.monde.vehicule(P.ride.id);if(!veh){descendre();return;}P.ride.veh=veh;P.x=veh.x;P.z=veh.z;P.y=0;P.ang=veh.ang;P.speed=veh.speed;G.monde.moiAssis(meCh,veh);meCh.anim(dt,G.monde.pose(veh),Math.abs(veh.speed));}
function drive(c,dt){const d=c.def,boat=d.type==='boat',gas=input.gasK||input.gas||0,brk=input.brakeK||input.brake||0;
 if(c!==P.driven||c.yawRate===undefined){P.driven=c;G.phys.reset(c);if(!c.vx&&!c.vz&&c.speed){const[a,b]=FWD(c.ang);c.vx=a*c.speed;c.vz=b*c.speed;}c.speed=0;cam.revT=0;}
 if(d.type==='kart'&&!d.grip)Object.assign(d,{grip:22,mass:220});
 const vmax=d.vmax*(G.story.hasPerk('tuning')?1.1:1);
 const easy=G.save.conduite!=='sportive';
 const r=G.phys.step(c,{th:gas-brk,st:input.steer||0,brake:brk>0,vmax,easy},cars,dt),vf=r.vf,sp=Math.hypot(c.vx,c.vz);
 /* chocs contre le décor : ce qui compte est la vitesse perpendiculaire à l'obstacle */
 if(r.impact>5){if(c.cool<=0){c.cool=.35;G.audio.play('crash');G.fx.burst(r.ix,boat?-.4:.7,r.iz,boat?3:8);G.fx.vibrate(Math.min(90,20+3*r.impact|0));
     ui().shake(Math.min(.6,.1+r.impact*.022));const dur=easy?27:20;if(r.impact>dur)hurt((r.impact-dur)*1.2);}}
 else if(r.impact>1.8&&c.cool<=0){c.cool=.3;G.audio.play('bump');G.fx.vibrate(15);}
 /* chocs contre les autres véhicules */
 for(const h of r.hits){const o=h.o;if(h.speed>8&&o.cool<=0){o.cool=1;G.audio.play('crash');ui().shake(Math.min(.5,.15+h.closing*.02));G.fx.burst(h.x,boat?-.3:.8,h.z,8);G.fx.vibrate(Math.min(80,25+3*h.closing|0));
    if(o.kind==='police')crime(8,'Percuter la police',false);G.story.emit('ram',o);}
  else if(h.closing>2&&o.cool<=0){o.cool=.5;G.audio.play('bump');}
  if(o.distant&&h.closing>1)G.monde.pousse(o);}
 if(!boat){
  if(WD().isWater(c.x,c.z)){ui().toast('💦 Plouf.');G.audio.play('splash');const w=c;exitCar(true);P.x=w.x;P.z=w.z;const owned=w.owned;if(invite())G.monde.coule(w);removeCar(w);G.story.emit('sunk',w);if(owned)ui().toast('Ton véhicule sera repêché. Redemande-le au garage.');return;}
  const off=Math.max(0,c.v.len/2-Math.min(1.05,c.v.wid/2+.05))*(vf<0?-1:1),[nx,nz]=FWD(c.ang);
  if(sp>6)for(const n of peds){if(n.state==='down'||n.carCd>state.clock)continue;if(dist(n.x,n.z,c.x+nx*off,c.z+nz*off)<1.4){n.carCd=state.clock+1.2;knock(n,sp*4,{kx:c.vx*.75,kz:c.vz*.75,up:Math.min(6,sp*.3),react:'hitBody'});ui().shake(.2);G.audio.play('kick');G.fx.vibrate(30);
    if(n.role==='civil')crime(15,'Piéton renversé',false);else if(n.role==='cop')crime(30,'Agent renversé',false);c.vx*=.85;c.vz*=.85;}}}
 const beta=Math.abs(c.beta),braking=brk>0&&vf>.5;
 c.slip=boat?0:sp>5?clamp(clamp((beta-.12)/.4,0,1)+(braking&&sp>13?.3:0),0,1):0;
 if(c.slip>.15){c.buzz=(c.buzz||0)-dt;if(c.buzz<=0){c.buzz=.13;G.fx.vibrate(7);}}
 G.fx.vehicle(c,{braking,launch:gas>.9&&d.power&&vf>=0,surf:r.surf},dt);
 c.gas=vf>=-.5?gas:brk;
 c.speed=sp*Math.sign(vf||1);P.speed=c.speed;P.x=c.x;P.z=c.z;P.ang=c.ang;P.y=0;}

/* assiette du véhicule : la moto se penche dans le virage, la caisse roule et plonge un peu, le bateau déjauge */
function pose(c,dt){const t=c.def.type,g=c.v.group,k=Math.min(1,dt*8),mine=c===P.car;let roll=0,pitch=0;
 g.rotation.order='YXZ';
 if(t==='moto'||t==='scooter'){const rate=mine?c.yawRate||0:wrap(c.ang-(c.lastAng===undefined?c.ang:c.lastAng))/Math.max(dt,.001);c.lastAng=c.ang;
  roll=Math.abs(c.speed)>1.5?clamp(-Math.atan(c.speed*rate/9.81),-.7,.7):0;if(mine)pitch=-clamp((c.aLong||0)*.006,-.05,.1);}
 else if(mine&&t==='car'){roll=clamp((c.aLat||0)*.0035,-.06,.06);pitch=-clamp((c.aLong||0)*.0028,-.035,.035);}
 else if(t==='boat'){const u=clamp(Math.abs(c.speed)/c.def.vmax,0,1),s=state.clock;pitch=-.09*clamp((u-.25)/.35,0,1)+Math.sin(s*1.9+c.z)*.015;roll=(mine?-(c.yawRate||0)*u*.3:0)+Math.sin(s*1.3+c.x)*.025;
  c.y=-.85+Math.sin(s*1.6+c.x)*.06+Math.sin(s*3.1+c.z)*.025+clamp(u-.25,0,.5)*.22;}
 g.rotation.z+=(roll-g.rotation.z)*k;g.rotation.x+=(pitch-g.rotation.x)*k;}

/* ---------- son du monde : ce que le joueur entend ---------- */
let seaK=0,seaT=0;
function soundState(dt){const c=P.car||(P.ride&&P.ride.veh),w=WD(),di=w.district(P.x,P.z);
 seaT-=dt;if(seaT<=0){seaT=.5;let n=0;for(let i=0;i<8;i++)for(const r of[14,34])if(w.isWater(P.x+Math.cos(i*.785)*r,P.z+Math.sin(i*.785)*r))n++;seaK=clamp(n/8,0,1);}
 const near=[];for(const k of cars){if(k===c||P.ride&&k.pris===P.ride.id||Math.abs(k.speed)<1)continue;const dd=dist(k.x,k.z,P.x,P.z);if(dd<45)near.push({d:dd,pan:((k.z-P.z)*Math.sin(cam.yaw)-(k.x-P.x)*Math.cos(cam.yaw))/Math.max(4,dd),v:k.speed,kind:k.def.type});}
 near.sort((a,b)=>a.d-b.d);
 return{engine:c?clamp(Math.abs(c.speed)/c.def.vmax,0,1):null,gas:c?c.gas||0:0,kind:c?c.def.type:null,id:c?c.def.id:null,electric:!!(c&&c.def.elec),speed:c?c.speed:0,slip:c?c.slip||0:0,near:near.slice(0,3),
  siren:state.wanted?(state.mode==='chase'?1:.35)*clamp(1-Math.min(...cars.filter(k=>k.kind==='police').map(k=>dist(k.x,k.z,P.x,P.z)),200)/160,0,1):0,
  tense:state.wanted>0||peds.some(n=>n.role==='enemy'&&n.state==='chase'),
  amb:{city:di==='neon'?1:di==='forest'?.08:di==='beach'?.2:.6,nature:di==='forest'||di==='beach',rain:G.render.meteo.pluie,sea:seaK,night:w.night>.6}};}

function onFoot(dt){const w=WD();
 if(P.rag){input.jump=false;G.mouv.aTerre(P,meCh,dt);return;}
 if(P.climb&&P.climb.mv){input.jump=false;G.mouv.avancer(P,meCh,dt);return;}
 if(P.climb){const k=P.climb;k.t+=dt;if(k.phase==='up'){P.x=k.x;P.z=k.z;P.y=Math.min(k.top,P.y+dt*3.6);if(P.y>=k.top){k.phase='over';k.t=0;}}
  else if(k.phase==='down'){P.x=k.x;P.z=k.z;P.y=Math.max(0,P.y-dt*4.2);if(P.y<=0)P.climb=null;}
  else{const u=Math.min(1,k.t/.35);P.x=lerp(k.x,k.tx,u);P.z=lerp(k.z,k.tz,u);P.y=k.top+Math.sin(u*Math.PI)*.35;if(u>=1){P.y=k.top;P.climb=null;}}
  P.vy=0;meCh.anim(dt,'climb');return;}
 const water=w.isWater(P.x,P.z),swim=water&&P.y<-.2,depart={x:P.x,z:P.z};
 let mx=input.mx,my=input.my;const m=Math.min(1,Math.hypot(mx,my));let sp=0;
 if(m>.12&&!P.dead){const f=FWD(cam.yaw),dx=f[0]*-my+-f[1]*mx,dz=f[1]*-my+f[0]*mx,l=Math.hypot(dx,dz)||1;
  P.emote=null;sp=swim?2.6*m:m>.82?(G.story.hasPerk('cardio')?8:6.6):2.2+m*1.2;const want=Math.atan2(dx,dz);P.ang=wrap(P.ang+clamp(wrap(want-P.ang),-13*dt,13*dt));
  P.x+=dx/l*sp*dt;P.z+=dz/l*sp*dt;P.x=clamp(P.x,3,w.SIZE-3);P.z=clamp(P.z,3,w.SIZE-3);}
 if(P.punch>0)P.punch-=dt;
 if(P.dead){meCh.anim(dt,'idle');return;}
 for(const c of cars){if(c.def.type==='boat')continue;const d=dist(c.x,c.z,P.x,P.z),min=c.v.wid/2+.45;if(d<min&&d>.01&&P.y<1.2){P.x=c.x+(P.x-c.x)/d*min;P.z=c.z+(P.z-c.z)/d*min;}}
 /* les murs en dernier : une voiture ne pousse jamais le joueur à travers */
 const q={x:P.x,z:P.z};w.collide(q,.32,Math.max(0,P.y),depart);if(!w.libre(q.x,q.z,0,Math.max(0,P.y)))w.sortir(q,.32,Math.max(0,P.y));P.x=q.x;P.z=q.z;
 let floor=w.ground(P.x,P.z,P.y);if(floor<=0&&w.isWater(P.x,P.z))floor=-2.25;
 /* sortir de l'eau */
 if(swim&&!w.isWater(P.x,P.z)){P.y=0;P.vy=0;floor=Math.max(0,floor);}
 const grounded=P.y<=floor+.02&&P.vy<=0;
 if(input.jump&&!P.dead){input.jump=false;
  /* un obstacle devant : saut enjambé, passement avec les mains ou escalade (mouvement.js) */
  if(grounded&&!swim){const k=G.mouv.franchir(P);if(k){P.climb=k;return;}}
  if(grounded&&!swim){P.vy=6.6;G.audio.play('jump');}}
 if(swim){P.y+=(-2.25-P.y)*Math.min(1,dt*8);P.vy=0;}
 else{P.vy-=19*dt;P.y+=P.vy*dt;if(P.y<=floor){if(floor<-1){if(P.vy<-3)G.audio.play('splash');}else if(P.vy<-5){meCh.play(P.vy<-11?'landHard':(P.speed||0)>2.5?'landRun':'land');G.audio.play('land');}if(P.vy<-17&&floor>=-1){hurt((-P.vy-17)*5);if(!P.dead)meCh.play('landHard');}P.y=floor;P.vy=0;}}
 P.speed=sp;const reel=dt>0?Math.min(sp,dist(depart.x,depart.z,P.x,P.z)/dt):sp;
 let st=swim?'swim':!grounded&&Math.abs(P.y-floor)>.25?'jump':reel>4.5?'run':reel>.2?'walk':'idle',arg=reel;
 if(P.punch>0&&!G.weapon(S().weapon).melee)st='aim';
 /* gestes choisis, mains en l'air, petites manies à l'arrêt */
 if(P.emote){if(swim||!grounded||P.punch>0)P.emote=null;else st=P.emote;}
 if(state.arrest>.25&&sp<.2&&!swim)st='handsup';
 if(st==='idle'&&!meCh.busy()&&P.punch<=0){P.idleT=(P.idleT||0)+dt;if(P.idleT>7){P.idleT=0;meCh.play(pick(['lookaround','stretch','scratch','kickstone']));}}else if(st!=='idle'){P.idleT=0;if(meCh.act&&['lookaround','stretch','scratch','kickstone'].includes(meCh.act.name))meCh.stop();}
 const turn=wrap(P.ang-(P.lastAng===undefined?P.ang:P.lastAng))/Math.max(dt,.001);P.lastAng=P.ang;meCh.lean=sp>3?clamp(turn*.05,-.22,.22):0;
 meCh.vy=P.vy;meCh.anim(dt,st,arg);
 if(sp>2&&grounded){P.stepT=(P.stepT||0)-dt*sp;if(P.stepT<0){P.stepT=2.4;G.audio.play('step');}}}

/* ---------- combat ---------- */
/* encaisser : recul, réaction, chute */
function knock(n,dmg,o,J){o=o||{};J=J||P;if(n.hidden)return;if(n.distant){G.monde.choc(n,dmg,o);return;}if(n.state!=='down'&&n.state!=='getup')n.base=n.state;n.hp-=dmg;n.windup=0;hideTell(n);
 /* renverser une connaissance reste un délit */
 if(o.up&&n.role==='story'&&!(n.crimeAt>state.clock)){n.crimeAt=state.clock+5;crime(12,'Piéton renversé',false,J);}const dx=n.x-J.x,dz=n.z-J.z,l=Math.hypot(dx,dz)||1,power=o.power||3;
 n.kx=o.kx!==undefined?o.kx:dx/l*power;n.kz=o.kz!==undefined?o.kz:dz/l*power;if(o.up){n.ky=o.up;}n.pend=null;n.react=o.stun?.9:.45;n.cool=Math.max(n.cool,o.stun?1.4:.8);n.ch.flash(.12);
 if(n.hp<=0){if(n.state!=='down'){n.state='down';n.t=9;n.react=0;n.ang=Math.atan2(-n.kx,-n.kz)||n.ang;n.kx*=1.5;n.kz*=1.5;n.ch.guard=0;n.ch.owner=n;n.ch.pousse=[n.kx*(o.up?1:.7),n.kz*(o.up?1:.7),o.up||1.5];n.ch.play('fall');G.audio.play('ko');G.story.emit('ko',n);}}
 else{n.ch.play(o.react||pick(['hitHead','hitSide']));n.barT=3;if(n.role==='civil'){n.state='flee';n.t=7;n.panic=true;n.ch.style='';}}}
function target(range,cone){let best=null,bs=1e9;for(const n of peds){if(n.state==='down'||n.role==='story')continue;const d=dist(n.x,n.z,P.x,P.z);if(d>range)continue;const a=Math.abs(wrap(Math.atan2(n.x-P.x,n.z-P.z)-P.ang));if(n.hidden)continue;const hostile=n.role==='enemy'||(n.role==='cop'&&state.wanted);
  if(!hostile&&a>cone)continue;const s=d+a*4-(hostile?12:0);if(s<bs&&WD().clear(P.x,P.z,n.x,n.z,P.y+1.2)){bs=s;best=n;}}return best;}
const COMBO=['jab','cross','hook','kick'];
function attack(){if(P.car||P.ride||P.cool>0||P.dead||P.rag||P.climb||swimming())return;const w=G.weapon(S().weapon);
 const t=target(w.melee?w.range+.9:w.range,w.melee?1.3:.6);if(t)P.ang=Math.atan2(t.x-P.x,t.z-P.z);
 if(w.melee){let move='swing';if(w.id==='poings'){P.combo=state.clock-(P.comboAt||0)<.9?((P.combo||0)+1)%4:0;move=COMBO[P.combo];}P.comboAt=state.clock;
  const dur=move==='swing'?.55:move==='kick'?.56:move==='hook'?.44:.35;meCh.play(move,dur);P.cool=move==='swing'?w.cd:dur*.92;P.punch=dur;P.act=move;P.actN=(P.actN||0)+1;
  /* le coup porte au moment où le bras ou la jambe arrive */P.pending={t:dur*(move==='swing'?.5:.42),w,move};
  if(t&&dist(t.x,t.z,P.x,P.z)>1.3){P.kx=(t.x-P.x)*2.2;P.kz=(t.z-P.z)*2.2;}G.audio.play('whoosh');return;}
 P.cool=w.cd;P.punch=.45;P.act=w.id==='pompe'?'boom':'shoot';P.actN=(P.actN||0)+1;meCh.play(P.act);
 G.audio.play(w.id==='taser'?'taser':w.id==='pompe'?'pump':'shot');const f=FWD(P.ang),ex=t?t.x:P.x+f[0]*w.range,ez=t?t.z:P.z+f[1]*w.range;tracer(P.x+f[0]*.8,P.y+1.3,P.z+f[1]*.8,ex,1.2,ez,w.id==='taser'?0x66e0ff:0xffe08a);spark(P.x+f[0]*.95,P.y+1.3,P.z+f[1]*.95,.7);
 if(!w.stun){if(state.clock-state.shotAt>3){state.shotAt=state.clock;crime(state.wanted?8:10,'Coups de feu en ville',true);scare(P.x,P.z,35,'gun');}}
 if(t){hitPed(t,w.dmg,w);if(w.id==='pompe')for(const n of peds)if(n!==t&&n.state!=='down'&&dist(n.x,n.z,t.x,t.z)<2.5)hitPed(n,w.dmg*.5,w);}}
/* moment de l'impact d'un coup au corps à corps */
function strike(){const{w,move}=P.pending;P.pending=null;const f=FWD(P.ang);let best=null,bd=1e9;
 for(const n of peds){if(n.state==='down'||n.role==='story'||n.hidden)continue;const d=dist(n.x,n.z,P.x,P.z);if(d>w.range+(move==='kick'?.25:0)||Math.abs(P.y-n.y)>1.4)continue;if(Math.abs(wrap(Math.atan2(n.x-P.x,n.z-P.z)-P.ang))>1.2)continue;if(d<bd){bd=d;best=n;}}
 if(best){const riposte=P.counter>0?1.8:1;P.counter=0;hitPed(best,w.dmg*(move==='kick'?1.4:move==='hook'?1.2:1)*riposte,w,move);}}
function hitPed(n,dmg,w,move,J){J=J||P;const moi=J===P;
 /* copie d'un passant de l'hôte : on montre le choc, l'hôte applique le coup */
 if(n.distant){spark(lerp(n.x,P.x,.25),n.y+1.5,lerp(n.z,P.z,.25),1.1);if(w.melee){G.audio.play(move==='kick'||move==='swing'?'kick':'punch');state.hitstop=.07;ui().shake(.14);}G.monde.coup(n,dmg,w.id,move);return;}
 if(moi&&G.net&&G.net.hit)G.net.hit(n.id,dmg);const was=n.state,melee=!!w.melee;
 const react=w.stun?'zap':move==='kick'?'hitBody':move==='jab'?'hitHead':move==='cross'?'hitHead':'hitSide';
 spark(lerp(n.x,P.x,.25),n.y+(move==='kick'?1.05:1.55),lerp(n.z,P.z,.25),move==='kick'||move==='swing'?1.5:1.1);
 knock(n,dmg,{react,stun:w.stun,power:w.stun?.5:move==='kick'?6.5:move==='swing'?6:move==='hook'?4.5:melee?2.8:4},J);
 if(melee&&moi){G.audio.play(move==='kick'||move==='swing'?'kick':'punch');state.hitstop=.07;ui().shake(move==='kick'||move==='swing'?.28:.14);if(navigator.vibrate)try{navigator.vibrate(move==='kick'?40:18);}catch(e){}}
 const ko=n.state==='down'&&was!=='down';
 if(melee&&state.clock-(state.scareAt||-9)>2.5){state.scareAt=state.clock;const victim=n.state,vt=n.t;scare(n.x,n.z,13,'fight');n.state=victim;n.t=vt;}
 if(n.role==='civil'){if(!melee){if(!n.hitBefore)crime(22,'Tir sur un civil',false,J);}else if(!n.hitBefore)crime(10,'Agression',true,J);else crime(ko?8:2,null,true,J);}
 else if(n.role==='cop')crime(ko?20:n.hitBefore?5:30,n.hitBefore?null:'Agression sur agent',false,J);
 else if(n.role==='enemy'&&n.state!=='down')n.state='chase';
 n.hitBefore=true;}
/* éclats d'impact et barres de vie */
let sparkTex;const sparks=[];
function spark(x,y,z,size){if(!sparkTex){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.translate(64,64);g.fillStyle='#fff3b0';g.strokeStyle='#ff7a1a';g.lineWidth=6;g.beginPath();for(let i=0;i<16;i++){const a=i*Math.PI/8,r=i%2?22:i%4?44:60;g.lineTo(Math.cos(a)*r,Math.sin(a)*r);}g.closePath();g.fill();g.stroke();sparkTex=new T.CanvasTexture(c);}
 const sp=new T.Sprite(new T.SpriteMaterial({map:sparkTex,transparent:true,depthWrite:false,depthTest:false}));sp.position.set(x,y,z);sp.material.rotation=Math.random()*6;scene.add(G.relief.suivre(sp));sparks.push({sp,t:0,size});}
function sparksUpdate(dt){for(let i=sparks.length-1;i>=0;i--){const e=sparks[i];e.t+=dt;const u=e.t/.18;if(u>=1){scene.remove(e.sp);e.sp.material.dispose();sparks.splice(i,1);continue;}const k=e.size*(.35+u*.8);e.sp.scale.set(k,k,1);e.sp.material.opacity=1-u*u;}}
function healthBar(n,dt){if(n.barT>0){n.barT-=dt;if(!n.bar){const c=document.createElement('canvas');c.width=64;c.height=10;n.bar=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));n.bar.scale.set(.9,.14,1);n.bar.position.y=2.2;n.ch.group.add(n.bar);n.barHp=null;}
   if(n.barHp!==n.hp){n.barHp=n.hp;const c=n.bar.material.map.image,g=c.getContext('2d');g.clearRect(0,0,64,10);g.fillStyle='rgba(10,8,25,.8)';g.fillRect(0,0,64,10);g.fillStyle='#ff3b5c';g.fillRect(2,2,60*clamp(n.hp/(n.max||60),0,1),6);n.bar.material.map.needsUpdate=true;}}
 if(n.bar)n.bar.visible=n.barT>0&&n.state!=='down';}
function tracer(x,y,z,x2,y2,z2,color){const g=new T.BufferGeometry().setFromPoints([new T.Vector3(x,y,z),new T.Vector3(x2,y2,z2)]);const l=new T.Line(g,new T.LineBasicMaterial({color,transparent:true}));l.position.y=alt(x,z);scene.add(l);tracers.push({l,t:.09});}

/* esquive (avec une direction) ou parade (sans bouger) */
function dodge(){if(P.car||P.ride||P.dead||P.rag||P.climb||swimming()||P.dodgeCd>0)return;const mx=input.mx,my=input.my,m=Math.hypot(mx,my);P.pending=null;P.punch=0;P.emote=null;
 if(m>.25){const f=FWD(cam.yaw),dx=f[0]*-my-f[1]*mx,dz=f[1]*-my+f[0]*mx,l=Math.hypot(dx,dz)||1;P.kx=dx/l*24;P.kz=dz/l*24;P.iframes=.5;P.ang=Math.atan2(dx,dz);meCh.play('dodge',.45);G.audio.play('whoosh');P.dodgeCd=.8;}
 else{P.parry=.55;meCh.stop();meCh.guard=.9;G.audio.play('click');P.dodgeCd=.75;}}
/* coup annoncé : un « ! » au-dessus de la tête, un trait de visée pour les tireurs */
let tellTex;
function showTell(n){if(!tellTex){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.fillStyle='#ff2f4f';g.beginPath();g.arc(32,32,28,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=5;g.stroke();g.fillStyle='#fff';g.font='900 44px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText('!',32,35);tellTex=new T.CanvasTexture(c);}
 if(!n.tell){n.tell=new T.Sprite(new T.SpriteMaterial({map:tellTex,transparent:true,depthWrite:false,depthTest:false}));n.tell.scale.set(.55,.55,1);n.tell.position.y=2.55;n.ch.group.add(n.tell);}
 n.tell.visible=true;if(n.gun){if(!n.laser){n.laser=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0,1.35,.5),new T.Vector3(0,1.2,1)]),new T.LineBasicMaterial({color:0xff2040,transparent:true,opacity:.7}));n.laser.frustumCulled=false;n.ch.group.add(n.laser);}n.laser.visible=true;}}
function hideTell(n){if(n.tell)n.tell.visible=false;if(n.laser)n.laser.visible=false;}
/* le coup arrive : esquivé, paré ou encaissé */
function blow(n,dmg,J){if(J&&J!==P){G.monde.frappe(J,n,dmg);return;}if(P.iframes>0){if(state.clock-(state.dodgedAt||-9)>1){state.dodgedAt=state.clock;ui().toast('💨 Esquivé','good');}P.counter=1.4;return;}
 if(P.parry>0&&!n.gun){P.counter=1.6;P.parry=0;P.cool=0;n.react=1.3;n.cool=2;n.ch.play('hitHead');n.ch.flash(.2);spark(lerp(n.x,P.x,.5),n.y+1.5,lerp(n.z,P.z,.5),1.6);G.audio.play('punch');state.hitstop=.09;ui().toast('🛡️ Parade ! Riposte','good');return;}
 spark(lerp(P.x,n.x,.25),P.y+1.45,lerp(P.z,n.z,.25),1);G.audio.play('punch');hurt(dmg);}
/* deux assaillants frappent, les autres tournent autour et prennent à revers ; deux ou trois tireurs au plus */
function squad(){const foes=peds.filter(n=>!n.distant&&n.state==='chase'&&(n.role==='enemy'||n.role==='cop')).map(n=>[(n.role==='cop'?ecartJ(n.x,n.z):dist(n.x,n.z,P.x,P.z))-(n.windup>0||n.pend>0?50:0),n]).sort((a,b)=>a[0]-b[0]);let m=0,g=0,k=0;
 const guns=state.wanted>=5?3:2;for(const[,n]of foes){const armed=n.gun&&(n.role==='enemy'||state.wanted>=4);if(armed){n.lead=g++<guns;}else{n.lead=m++<2;if(!n.lead)n.flank=k++;}}}
/* contourne un mur qui barre la route */
function around(n,a){const w=WD(),free=q=>w.clear(n.x,n.z,n.x+Math.sin(q)*2.4,n.z+Math.cos(q)*2.4,n.y+.7)&&!wet(n.x+Math.sin(q)*1.6,n.z+Math.cos(q)*1.6);
 if((n.turnT||0)<state.clock){if(free(a))return a;n.side=n.side||(Math.random()<.5?1:-1);n.turnT=state.clock+.55;for(const k of[.8,1.5,2.2])for(const s of[n.side,-n.side])if(free(a+k*s)){n.side=s;n.turn=k*s;return a+k*s;}n.turn=Math.PI;return a+Math.PI;}
 const q=a+(n.turn||0);return free(q)?q:a;}

/* ---------- passants ---------- */
/* déplacement à pied : ni dans les murs ni sur l'eau */
function stepPed(n,x,z){const dx=x-n.x,dz=z-n.z,l=Math.hypot(dx,dz);if(l<1e-4)return true;if(wet(x+dx/l*.35,z+dz/l*.35)||wet(x,z))return false;const q={x,z},hit=WD().collide(q,.3,0,n);if(!wet(q.x,q.z)){n.x=q.x;n.z=q.z;}return hit?'wall':true;}
function pedUpdate(n,dt){
 /* J : le joueur auquel ce passant a affaire ; d : sa distance ; dl : distance à ma caméra */
 const J=n.role==='civil'||n.role==='cop'?cible(n.x,n.z):P,w=WD(),d=dist(n.x,n.z,J.x,J.z),dl=J===P?d:dist(n.x,n.z,P.x,P.z);
 /* recul après un choc */
 if(n.kx||n.kz){if(!stepPed(n,n.x+n.kx*dt,n.z+n.kz*dt))n.kx=n.kz=0;const f=Math.exp(-(n.ky>0?1:7)*dt);n.kx*=f;n.kz*=f;if(Math.abs(n.kx)+Math.abs(n.kz)<.15)n.kx=n.kz=0;}
 if(n.ky){n.air=(n.air||0)+n.ky*dt;n.ky-=19*dt;if(n.air<=0){n.air=0;n.ky=0;}}
 /* un personnage masqué par une mission (le porteur de Bernard) le reste */
 if(!n.ch.group.visible&&n.shown!==false)n.hidden=true;
 const place=()=>{n.y=w.ground(n.x,n.z,n.y+.3);n.ch.group.position.set(n.x,n.y+(n.air||0),n.z);n.ch.group.rotation.y=n.ang;n.shown=n.ch.group.visible=!n.hidden&&dl<G.foule.viewDist();};
 healthBar(n,dt);
 /* qui regarde qui */
 const curious=n.state!=='down'&&n.state!=='flee'&&(n.role==='cop'?state.mode==='chase'&&d<20:n.role==='enemy'?n.state==='chase':n.state!=='chat'&&d<(n.role==='story'?12:6)),rel=curious?wrap(Math.atan2(J.x-n.x,J.z-n.z)-n.ang):9;n.ch.lookAt=Math.abs(rel)<1.9?rel:null;
 if(n.state==='down'){n.t-=dt;if(n.ch.rag){n.kx=n.kz=n.ky=n.air=0;}place();n.ch.anim(dt,'idle');
  if((n.role==='civil'&&!n.keep)||n.role==='story'){if(n.t<=(n.role==='story'?6:4)){n.state='getup';n.t=1.6;n.hp=n.role==='story'?n.max:25;n.kx=n.kz=0;n.ch.play('getup');}}else if(n.t<=0&&!n.keep)removePed(n);return;}
 if(n.state==='getup'){n.t-=dt;place();n.ch.anim(dt,'idle');if(n.t<=0){if(n.role==='story'){n.state=n.base&&n.base!=='flee'?n.base:'stand';if(n.pid)n.ch.play('fist');}else{n.state='flee';n.panic=false;n.t=6;}}return;}
 if(n.react>0){n.react-=dt;place();n.ch.anim(dt,'idle');return;}
 let sp=0,tx=null,tz=null,st='idle';
 if((n.role==='civil'||n.pid)&&n.state!=='flee'&&d<60)for(const k of cars){if(Math.abs(k.speed)<5||state.clock<(n.dodgeAt||0))continue;const dx=n.x-k.x,dz=n.z-k.z,l=Math.hypot(dx,dz);if(l>7)continue;const f=FWD(k.ang),sg=Math.sign(k.speed),ahead=(dx*f[0]+dz*f[1])*sg,side=dx*f[1]-dz*f[0];if(ahead<0||Math.abs(side)>2.6)continue;n.dodgeAt=state.clock+4;
   if(n.role!=='civil'){const way=side>=0?1:-1;n.kx=f[1]*way*8;n.kz=-f[0]*way*8;n.ky=3.2;n.react=.55;n.ch.play('dodge');n.angry=true;}else if(Math.random()<.6){/* bond sur le côté puis poing levé */const way=side>=0?1:-1;n.kx=f[1]*way*7.5;n.kz=-f[0]*way*7.5;n.ky=3.2;n.react=.55;n.ch.play('dodge');n.state='pause';n.pose='idle';n.t=2.2;n.angry=true;n.ang=Math.atan2(k.x-n.x,k.z-n.z);}else{n.state='flee';n.panic=true;n.t=2.5;}break;}
 if(n.angry&&!(n.react>0)){n.angry=false;n.ch.play('fist');}
 const F=n.role==='civil'?G.foule.act(n,dt,d,J):null;if(F){tx=F.tx;tz=F.tz;sp=F.sp;st=F.st;}
 else if(n.role==='cop'){if(state.mode==='chase'&&!swimming(J))n.state='chase';else{n.state='search';if(dist(n.x,n.z,state.zone.x,state.zone.z)>170&&d>90){removePed(n);return;}}}
 if(F){}
 else if(n.state==='search'){/* les agents ratissent la zone */if(!n.goal||dist(n.x,n.z,n.goal.x,n.goal.z)<1.5||(n.goalT-=dt)<0){const a=Math.random()*6.283,r=Math.sqrt(Math.random())*Math.min(30,state.zone.r);n.goal={x:state.zone.x+Math.cos(a)*r,z:state.zone.z+Math.sin(a)*r};n.goalT=8;}tx=n.goal.x;tz=n.goal.z;sp=2.4;}
 else if(n.state==='pause'){n.t-=dt;st=n.pose||'idle';if(n.t<=0)n.state='walk';}
 else if(n.state==='cower'){n.t-=dt;st='cower';if(n.t<=0){n.state='flee';n.panic=true;n.t=5;}}
 else if(n.state==='defile'){const q=G.rue.defile(n);tx=q[0];tz=q[1];sp=n.speed;}
 else if(n.state==='flee'){n.t-=dt;tx=n.x+(n.x-J.x);tz=n.z+(n.z-J.z);sp=5;if(n.t<=0)n.state='walk';}
 else if(n.state==='chase'){if(!n.taunted){n.taunted=true;if(n.role==='enemy')n.ch.play('taunt');}
  const armed=n.gun&&(n.role==='enemy'||state.wanted>=4),fights=n.role==='enemy'||armed,see=w.clear(n.x,n.z,J.x,J.z,1.4);
  let wp=armed?(n.lead?13:17):n.role==='cop'?1.2:1.35,gx=J.x,gz=J.z,flank=false;
  if(!armed&&!n.lead&&d<12&&see){/* à revers, en attendant son tour */const a=J.ang+Math.PI+(n.flank%2?-1:1)*(.7+Math.floor(n.flank/2)*.9);gx=J.x+Math.sin(a)*3.1;gz=J.z+Math.cos(a)*3.1;wp=.6;flank=true;}
  if(n.windup>0){n.windup-=dt;n.ang=Math.atan2(J.x-n.x,J.z-n.z);st=armed?'aim':'idle';if(!armed)n.ch.guard=1;
   if(armed&&n.laser){const p=n.laser.geometry.attributes.position;p.setXYZ(1,0,1.2,d);p.needsUpdate=true;}
   if(n.windup<=0){hideTell(n);if(armed){n.ch.play('shoot');G.audio.play('shot');const hit=see&&!(J.iframes>0)&&Math.random()<(J.car?.25:.65)-Math.min(.35,J.speed*.055);tracer(n.x,n.y+1.35,n.z,J.x+(hit?0:(Math.random()-.5)*3),J.y+1.1,J.z+(hit?0:(Math.random()-.5)*3),0xff9060);if(hit)blow(n,J.car?5:9,J);}
     else if(!J.car){const m=pick(['jab','cross','hook','kick']);n.ch.play(m);n.pend=m==='kick'?.24:.18;G.audio.play('whoosh');}}}
  else if(dist(n.x,n.z,gx,gz)>wp||!see){tx=gx;tz=gz;sp=n.role==='cop'?n.speed:n.speed||4.2;if(flank&&d<5)sp=Math.min(sp,3.2);}
  else{n.ang=Math.atan2(J.x-n.x,J.z-n.z);n.cool-=dt;if(fights){st=armed?'aim':'idle';if(!armed)n.ch.guard=1;
     if(n.cool<=0&&n.lead&&!flank&&!J.dead&&!swimming(J)&&(armed||!J.car&&Math.abs(J.y-n.y)<1.5)){n.windup=armed?.75:.5;n.cool=armed?1.6+Math.random():1.1+Math.random()*.8;showTell(n);}}}
  if(n.role==='enemy'&&d>60)n.state='stand';}
 else if(n.state==='follow'){const t=n.goal;if(t&&dist(n.x,n.z,t.x,t.z)>1){tx=t.x;tz=t.z;sp=n.speed;}}
 else if(n.state==='run'){/* fuyard de mission */if(!n.goal||dist(n.x,n.z,n.goal.x,n.goal.z)<2){const a=Math.random()*6.28;n.goal={x:n.home.x+Math.cos(a)*14,z:n.home.z+Math.sin(a)*14};}
   if(d<9){tx=n.x*2-J.x;tz=n.z*2-J.z;if(dist(tx,tz,n.home.x,n.home.z)>30){tx=n.goal.x;tz=n.goal.z;}}else{tx=n.goal.x;tz=n.goal.z;}sp=d<9?n.speed:n.speed*.4;}
 else if(n.role==='enemy'&&d<(n.aggro||16)&&w.clear(n.x,n.z,J.x,J.z,1.4))n.state='chase';
 else if(n.role==='story'&&n.pid&&dist(n.x,n.z,n.sx,n.sz)>.7){tx=n.sx;tz=n.sz;sp=1.8;}
 else if(n.role==='story'){n.ang=d<14?Math.atan2(J.x-n.x,J.z-n.z):n.face;st=n.wants&&d<30&&d>4?'wave':'idle';if(st==='idle'&&d<40&&!n.ch.busy()&&Math.random()<dt*.12)n.ch.play(pick(['lookaround','scratch','stretch','wavehi','kickstone']));}
 else if(n.role==='enemy'&&n.state==='stand')st='cross';
 /* un bonjour en passant */
 if(n.role==='civil'&&(n.state==='walk'||n.state==='pause')&&d<3.5&&!n.greeted&&!state.wanted&&!J.car&&J.speed<3&&Math.random()<dt*.35){n.greeted=true;n.ch.play('wavehi');}
 if(n.role==='cop'&&n.state==='search'&&(n.radio=(n.radio||0)-dt)<0){if(n.radio<-2.6)n.radio=5+Math.random()*6;else{st='radio';sp=0;}}
 if(sp>0&&tx!==null){st='idle';let a=Math.atan2(tx-n.x,tz-n.z);if(n.state==='chase'||n.state==='follow')a=around(n,a);n.ang=a;const r=stepPed(n,n.x+Math.sin(a)*sp*dt,n.z+Math.cos(a)*sp*dt);
  if(r===true)st=sp>3.5?'run':'walk';else if(r==='wall'){st=sp>3.5?'run':'walk';if(n.state==='walk'&&Math.random()<.02)n.leg=(n.leg+1)%4;if(n.state==='search')n.goalT-=dt*4;}else{st='idle';if(n.state==='walk')n.leg=(n.leg+1)%4;if(n.state==='search')n.goal=null;}
  if(n.state==='flee'&&n.panic&&st!=='idle')st='panic';}
 if(n.role==='cop'&&state.arrest>.2&&d<3.2){st='aim';n.ang=Math.atan2(J.x-n.x,J.z-n.z);}
 if(n.pend>0){n.pend-=dt;if(n.pend<=0&&!J.car&&dist(n.x,n.z,J.x,J.z)<2&&Math.abs(J.y-n.y)<1.5)blow(n,n.role==='cop'?6:8,J);}
 if(n.state!=='chase'&&n.windup>0){n.windup=0;hideTell(n);}
 G.foule.weatherGear(n);
 /* ce que tient la main ; au loin, l'animation est calculée moins souvent */
 if(n.role==='civil'){const tel=st==='phone'||st==='call'||st==='film'||st==='sitphone'||st==='walk'&&(n.ch.style==='phone'||n.ch.style==='call');n.ch.setWeapon(tel?'tel':n.ch.umbrella?'':n.bag||'');}
 n.st=st;place();n.anT=(n.anT||0)+dt;n.anN=(n.anN||0)+1;if((dl<75||st!=='walk')&&(n.anN%(dl>60?4:dl>32?2:1)===0||n.ch.act||n.role!=='civil')){n.ch.anim(Math.min(n.anT,.1),st,sp);n.anT=0;}}

/* ---------- boucle ---------- */
let popT=0;
function populate(dt){popT-=dt;if(popT>0)return;popT=.35;
 const quality=S().quality==='low'?.55:1,wantP=G.foule.count(),wantC=Math.round((WD().night>.6?8:13)*quality),J=joueurs();
 for(const n of[...peds])if((n.role==='civil')&&ecartJ(n.x,n.z)>135)removePed(n);
 G.foule.sweep(P);
 for(const c of[...cars]){if(c.pris)continue;const d=ecartJ(c.x,c.z);if(c.kind==='traffic'&&d>240)removeCar(c);else if(c.kind==='parked'&&c.free&&!c.owned&&!c.mission&&d>(c.conduit?450:200))removeCar(c);}
 for(const j of J)G.rue.foule({P:j,peds,addPed});
 /* à plusieurs, chacun a sa foule et son trafic autour de lui, avec un plafond commun */
 const seul=J.length===1,civils=peds.filter(n=>n.role==='civil'),trafic=cars.filter(c=>c.kind==='traffic');
 const quotaP=seul?wantP:Math.ceil(wantP*.85);let libres=seul?1e9:wantP*Math.min(J.length,3)+24-civils.length;
 for(const j of J){const ici=seul?civils.length:civils.filter(n=>dist(n.x,n.z,j.x,j.z)<110).length;for(let k=quotaP-ici;k>0&&k>quotaP-ici-12&&libres>0;k-=4,libres-=4)spawnCivil(false,j);}
 for(const j of J){const ici=seul?trafic.length:trafic.filter(c=>dist(c.x,c.z,j.x,j.z)<220).length;if(ici<wantC&&(seul||trafic.length<wantC*Math.min(J.length,3)))spawnTraffic(false,j);}}

/* la ville vit : véhicules, passants, police, arrivées et départs */
function vivre(dt){
 for(const c of[...cars]){c.cool-=dt;const copie=c.distant||c.pris;if(c!==P.car&&!copie)G.phys.coast(c,dt);
  if(copie){/* placée par monde.js */}
  else if(c.kind==='traffic')driveTraffic(c,dt);else if(c.kind==='police')drivePolice(c,dt);else if(c.kind==='mission'){G.story.drive(c,dt);}
  else if(c.kind==='parked'&&Math.abs(c.speed)>0){c.speed*=Math.exp(-3*dt);}
  pose(c,dt);
  if(!Number.isFinite(c.y))c.y=c.def.type==='boat'?-.85:0;
  if(c===P.car||P.ride&&P.ride.veh===c){c.v.group.visible=true;if(!c.v.group.parent)scene.add(c.v.group);}
  /* les pneus posés sur la chaussée (au-dessus du sol de jeu de quelques centimètres), sans à-coup sur les bordures */
  if(c.def.type==='car'){const h=G.mouv.sol(c.x,c.z);c.gy=c.gy===undefined?h:c.gy+(h-c.gy)*Math.min(1,dt*12);}
  c.v.group.position.set(c.x,c.y+(c.gy||0),c.z);c.v.group.rotation.y=c.ang;G.vehicles.roll(c.v,c.speed,c===P.car?input.steer||0:0,dt);
  if(c.kind!=='player'||copie)c.v.group.visible=dist(c.x,c.z,P.x,P.z)<300;}
 squad();for(const n of[...peds])if(!n.distant)pedUpdate(n,dt);
 if(!invite()){policeUpdate(dt);populate(dt);}}
/* l'hôte est en dialogue, en pause ou dans un local : la ville continue pour les autres, sans le toucher */
function mondeSeul(dt){state.clock+=dt;state.time=(state.time+dt/60)%24;P.iframes=Math.max(P.iframes||0,.3);vivre(dt);}

/* caméra : suit un mélange du cap et de la trajectoire (la glisse se voit), reste en place pour une marche arrière courte */
const smooth=(k,dt)=>1-Math.exp(-k*dt);
function cameraUpdate(dt){const c=P.car||(P.ride&&P.ride.veh);cam.drag+=dt;
 /* une valeur non finie resterait à jamais dans les lissages : on repart propre */
 if(!Number.isFinite(cam.yaw))cam.yaw=c?c.ang:P.ang||0;if(!Number.isFinite(cam.pitch))cam.pitch=.121;if(!Number.isFinite(cam.cur))cam.cur=undefined;if(!Number.isFinite(cam.fov))cam.fov=undefined;if(!Number.isFinite(cam.side))cam.side=0;
 let tx=P.x,ty=(c?c.y:P.y)+1.55,tz=P.z,d=cam.dist,pitch=cam.pitch,side=0,k=0;
 if(c){const sp=Math.hypot(c.vx,c.vz),[a,b]=FWD(c.ang),vf=c.vx*a+c.vz*b,calme=G.save.conduite!=='sportive';
  cam.revT=vf<-4?(cam.revT||0)+dt:vf>1||sp<1?0:cam.revT||0;
  cam.al=lerp(cam.al||0,c.aLong||0,smooth(5,dt));
  d=4.5+c.v.len*1.1+sp*.035+(calme?0:clamp(cam.al*.11,-.8,.9));ty=c.y+1.5;
  if(cam.drag>1.4){let aim=c.ang;if(cam.revT>2)aim=c.ang+Math.PI;else if(!calme&&sp>4&&vf>0)aim=c.ang+wrap(Math.atan2(c.vx,c.vz)-c.ang)*.6;
   const df=wrap(aim-cam.yaw);cam.yaw=wrap(cam.yaw+df*smooth((cam.revT>2?2.6:calme?3.4:4.8)*(sp<1?.5:1),dt));pitch=cam.pitch=lerp(cam.pitch,.25,smooth(2,dt));}
  side=calme?0:(input.steer||0)*clamp(vf/22,0,1)*.9;k=clamp(sp/56,0,1)*(calme?.35:1);}
 else if(cam.drag>1.2&&P.speed>.5&&!P.climb){const df=wrap(P.ang-cam.yaw);if(Math.abs(df)<2.3)cam.yaw=wrap(cam.yaw+df*Math.min(1,dt*1.1));}
 if(!c&&P.y<-1)ty=-.3;
 cam.side=lerp(cam.side||0,side,smooth(4,dt));
 const f=FWD(cam.yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 /* ty et y sont comptés depuis le sol sous la cible ; ecart ramène au sol sous la caméra (pentes) */
 const w_=WD(),a0=alt(tx,tz),dans=(x,z,y,m)=>{const e=a0-alt(x,z),yy=y+e;if(yy<.25)return null;for(const b of w_.near(x,z,m+.1)){const t=w_.haut(b,x,z);if(t>1.4&&yy<t+.3&&yy>w_.bas(b,x,z)-.3&&w_.dedans(b,x,z,m))return b;}return null;};
 let use=d;for(let s=.2;s<=d;s+=.25){const x=tx-f[0]*cp*s,z=tz-f[1]*cp*s,y=ty+sp*s;if(a0-alt(x,z)+y<.25||dans(x,z,y,s<1?.15:.3)){use=Math.max(.25,s-.35);break;}}
 cam.cur=cam.cur===undefined?use:use<cam.cur?use:lerp(cam.cur,use,Math.min(1,dt*4));const u=cam.cur;
 /* secousses douces (pas de bruit image par image) : chocs, et léger tremblement à très grande vitesse */
 cam.t=(cam.t||0)+dt;const sh=ui().shakeAmt(),am=sh*sh*.9+Math.max(0,k-.55)*.07,t=cam.t,
  jx=(Math.sin(t*113)+Math.sin(t*71+1.7))*.5*am,jy=(Math.sin(t*97+4)+Math.sin(t*59))*.5*am;
 let camx=tx-f[0]*cp*u-f[1]*jx,camz=tz-f[1]*cp*u+f[0]*jx,camy=Math.max(ty+sp*u,.4-(P.y<-1?.8:0));
 let lift=Math.max(0,3-u)*1.15;while(lift>.05&&dans(camx,camz,camy+lift,.3))lift-=.3;camy+=Math.max(0,lift);
 /* trop près d'un mur : on s'en écarte, sans passer au travers ; s'il n'y a pas la place (ruelle), le plan avant de la
    caméra se rapproche pour ne jamais entamer la façade : on ne voit pas à travers les bâtiments */
 const th=Math.tan(camera.fov*Math.PI/360),coin=Math.sqrt(1+th*th*(1+camera.aspect*camera.aspect)),voulu=Math.min(.85,.3*coin+.15);
 const murs=()=>{const out=[],yy0=camy+a0-alt(camx,camz);for(const b of w_.near(camx,camz,voulu)){const t=w_.haut(b,camx,camz);if(t<1.4||yy0>t+.4||yy0<w_.bas(b,camx,camz)-.35)continue;
   if(b.p){if(G.carte.dansPoly(b.p,camx,camz))continue;const q=G.carte.bord(b.p,camx,camz);if(q.d<voulu)out.push(q);}
   else{const x=clamp(camx,b.x0,b.x1),z=clamp(camz,b.z0,b.z1),d=Math.hypot(camx-x,camz-z);if(d<voulu&&d>0)out.push({x,z,d});}}return out;};
 for(let i=0;i<2;i++)for(const q of murs()){const d=Math.hypot(camx-q.x,camz-q.z);if(d<.01||d>=voulu)continue;const nx=q.x+(camx-q.x)/d*voulu,nz=q.z+(camz-q.z)/d*voulu;if(!dans(nx,nz,camy,.05)){camx=nx;camz=nz;}}
 let dmin=9;for(const q of murs())dmin=Math.min(dmin,Math.hypot(camx-q.x,camz-q.z));
 const pres=clamp((dmin-.14)/coin,.04,.3);if(Math.abs(camera.near-pres)>.008){camera.near=pres;camera.updateProjectionMatrix();}
 camera.position.set(camx,camy+a0+jy,camz);
 /* mur juste derrière : la caméra est montée, elle regarde alors le personnage et non devant lui */
 const pr=c?0:clamp((2.4-u)/1.8,0,1),av=1.2*(1-pr);
 camera.lookAt(tx+f[0]*av-f[1]*cam.side,a0+ty+(c?-.15:lerp(.9,-.35,pr)),tz+f[1]*av+f[0]*cam.side);
 const fov=c?60+22*Math.pow(k,1.1):50;cam.fov=lerp(cam.fov||camera.fov,fov,smooth(3.5,dt));if(Math.abs(camera.fov-cam.fov)>.1){camera.fov=cam.fov;camera.updateProjectionMatrix();}
 G.fx.speedLines(camera,c?clamp((Math.abs(c.speed)-24)/28,0,1):0,dt);G.fx.update(dt,camera);}

function update(dt){
 /* à l'intérieur d'un local de la Combine, la ville attend */
 if(G.labo&&G.labo.inside){G.laboInt.step(dt);return;}
 if(state.hitstop>0){state.hitstop-=dt;dt*=.2;}
 state.clock+=dt;state.time=(state.time+dt/60)%24;G.vehicles.ambient(WD().night);
 if(P.cool>0)P.cool-=dt;P.hurtT+=dt;if(P.hurtT>7&&P.hp<100&&!P.dead)P.hp=Math.min(100,P.hp+dt*3);
 if(P.iframes>0)P.iframes-=dt;if(P.parry>0)P.parry-=dt;if(P.dodgeCd>0)P.dodgeCd-=dt;if(P.counter>0)P.counter-=dt;
 if(input.dodge){input.dodge=false;dodge();}
 if(input.attack||input.held.attack){input.attack=false;if(!(P.parry>0))attack();}
 if(P.pending){P.pending.t-=dt;if(P.pending.t<=0)strike();}
 if(P.kx||P.kz){if(!P.car&&!P.ride&&!P.climb){const x=P.x+P.kx*dt,z=P.z+P.kz*dt;if(!wet(x,z)){const q={x,z};WD().collide(q,.32,Math.max(0,P.y),P);P.x=q.x;P.z=q.z;}}const f=Math.exp(-12*dt);P.kx*=f;P.kz*=f;if(Math.abs(P.kx)+Math.abs(P.kz)<.2)P.kx=P.kz=0;}
 sparksUpdate(dt);
 if(P.ride)passager(dt);else if(P.car)drive(P.car,dt);else onFoot(dt);
 if(P.ride){}else if(!P.car){meCh.group.position.set(P.x,P.y,P.z);meCh.group.rotation.y=P.ang;meCh.shadow.visible=P.y<.5&&P.y>-.5;}
 else{meCh.lean=lerp(meCh.lean,input.steer||0,Math.min(1,dt*8));meCh.anim(dt,P.car.def.type==='car'||P.car.def.type==='kart'?'sit':P.car.def.type==='boat'?'idle':'ride',Math.abs(P.car.speed));}
 if(!invite())G.events&&G.events.update(dt);
 vivre(dt);
 for(let i=tracers.length-1;i>=0;i--){const t=tracers[i];t.t-=dt;if(t.t<=0){scene.remove(t.l);t.l.geometry.dispose();tracers.splice(i,1);}}
 G.story.update(dt);
 G.labo&&G.labo.update(dt);
 cameraUpdate(dt);
 G.audio.update(soundState(dt));
}

function init(sc,cm,rd){scene=sc;camera=cm;renderer=rd;G.fx.init(scene,renderer);G.laboInt&&G.laboInt.attach(renderer,scene);G.mouv.init(scene);makeMe();}
/* véhicules posés dans le monde */
function seedVehicles(){const L=WD().PLACES,park=(id,x,z,a,opt)=>addCar(id,x,z,a,opt);
 const g=WD().PT.garage;park('zig',g.zig[0],g.zig[1],Math.PI/2,{owned:true,color:'#ff7a45'});park('puce',g.puce[0],g.puce[1],Math.PI/2);park('tanto',g.tanto[0],g.tanto[1],Math.PI/2);
 g.bateaux.forEach(([x,z],i)=>park(i===2?'eclair':'tetard',x,z,Math.PI/2,{color:['#e8313f','#2f6bff','#ffb000','#19b37a','#8b5cf6'][i%5]}));}

function emote(name){if(P.car||P.ride){ui().toast('Descends d\'abord du véhicule');return;}if(swimming()||P.climb||P.dead)return;P.emote=name;cam.yaw=wrap(P.ang+Math.PI);cam.drag=0;}
function celebrate(){if(!P.car&&!P.dead&&!swimming())meCh.play('victory');for(const n of peds)if(n.role==='story'&&dist(n.x,n.z,P.x,P.z)<12)n.ch.play('victory');}
/* pendant un dialogue (jeu en pause) les personnages continuent de vivre */
function talk(dt,who){if(!P.car&&!P.ride){meCh.lookAt=null;meCh.anim(dt,who==='moi'?'talk':'idle');}for(const n of peds){if(n.state==='down'||dist(n.x,n.z,P.x,P.z)>14)continue;if(n.role==='story'){n.ang=Math.atan2(P.x-n.x,P.z-n.z);n.ch.group.rotation.y=n.ang;n.ch.lookAt=0;n.ch.anim(dt,who==='moi'?'idle':'talk');}else n.ch.anim(dt,n.state==='chat'?'talk':'idle');}}
function remoteHit(id,d){const n=peds.find(p=>p.id===id);if(n&&n.state!=='down')knock(n,d);}
return{monter,descendre,mondeSeul,vol,hitPed,knock,busted,blow,tracer,stepPed,dodge,emote,celebrate,talk,scare,crime,raise,policeSees,searchTime,strike,rail,roadPath,remoteHit,state,P,input,cam,init,update,addCar,removeCar,addPed,removePed,enterCar,exitCar,setWanted,hurt,tp,makeMe,attack,target,seedVehicles,seat,spawnCivil,spawnTraffic,
 get cars(){return cars},get peds(){return peds},get me(){return meCh},get camera(){return camera},get scene(){return scene}};
})();

/* Monde partagé en ligne : l'hôte fait vivre passants, voitures, police, heure et météo ;
   les invités en reçoivent des instantanés compacts (autour d'eux seulement) et lui envoient leurs actions.
   Gère aussi les places passager. En solo, rien de tout cela ne s'exécute. */
'use strict';
G.monde=(()=>{
const GM=()=>G.game,N=()=>G.net,W=()=>G.world;
const PAS=.1,RP=105,RC=175,PRES=45; /* secondes entre deux envois ; rayons passants et voitures ; « tout près » */
const ST=['idle','walk','run','panic','sit','sittalk','sitphone','talk','call','shop','hips','phone','radio','film','cross','cower','handsup','cheer','dance','aim','wave','sitfloor','pushup','jump'];
const ACT=['','jab','cross','hook','kick','swing','shoot','boom','hitHead','hitSide','hitBody','zap','fall','getup','land','dodge','wavehi','lookaround','stretch','scratch','kickstone','point','fist','taunt','reach','victory','landHard','landRun'];
const ARME=['','tel','sac','pistolet'],KIND=['parked','traffic','police','player','ambient'],MODE=['','search','chase'];
const VIDE=[];
let seq=0,loc=0,tick_=0,envoiT=0,proxys=VIDE,purge=false,recuT=0,muet=false,polVu=0;
const suivi=new Map();      /* hôte : ce que chaque invité connaît déjà */
const peds=new Map(),cars=new Map(); /* invité : copies par numéro */
const num=v=>Number.isFinite(v)?v:0;
const nid=e=>e.nid||(e.nid=seq=seq%32000+1);
const invite=()=>!!N().invite;
const pedPartage=n=>n.role==='civil'||n.role==='cop';
const carPartage=c=>!c.mission&&c.kind!=='mission'&&c.def.id!=='kart';
const auto=id=>GM().cars.find(c=>c.nid===id);

/* ---------- véhicules des joueurs et places ---------- */
/* ce que conduit le joueur « id » (moi compris), ou null */
function vehicule(id){const P=GM().P;let c=null,p=null;
 if(id===N().id){c=P.car;if(!c)return null;}else{p=N().players.get(id);if(!p||!p.seen||!p.veh||p.pass)return null;c=p.cn?auto(p.cn):null;}
 const v=c?c.v:p.vm,def=c?c.def:p.vm&&p.vm.def;if(!v||!def||def.type==='kart')return null;
 const s=p?p.s:c.speed,a=p?p.a:c.ang,x=p?p.x:c.x,y=p?p.y:c.y,z=p?p.z:c.z;
 return{id,x,y,z,ang:a,speed:s,vx:Math.sin(a)*s,vz:Math.cos(a)*s,aLong:0,def,v};}
const places=def=>def.type==='car'||def.type==='boat'?3:def.type==='kart'?0:1;
/* les passagers d'un conducteur, dans un ordre identique chez tout le monde */
function passagers(id){const l=[];if(GM().P.ride&&GM().P.ride.id===id)l.push(N().id);N().players.forEach(p=>{if(p.pass===id)l.push(p.id);});return l.sort();}
const pose=veh=>veh.def.type==='car'?'sit':veh.def.type==='boat'?'idle':'ride';
function asseoirPassager(ch,veh,id){G.monter.installer(ch,veh.v,veh.def,1+Math.max(0,passagers(veh.id).indexOf(id)));}
function moiAssis(ch,veh){asseoirPassager(ch,veh,N().id);}
function debout(p){if(p.ch.siege)p.ch.siege=null,G.monter.lever(p.ch);if(p.ch.group.parent!==p.root){p.root.add(p.ch.group);p.ch.group.position.set(0,0,0);p.ch.group.rotation.set(0,0,0);p.ch.group.visible=true;}}
function sansModele(p){if(p.vm){debout(p);p.vm.dispose();p.vm=null;p.vmId='';}}
/* un véhicule que l'hôte ne partage pas (mission, pas encore adopté) reste garé là où l'autre l'a laissé :
   sans cela il s'évaporait dès qu'il en descendait */
let fantomes=[];
function garer(p){if(!p.vm||p.vmId==='kart'||!p.dern){sansModele(p);return;}const g=p.vm.group,d=p.dern;oublier(p.id);debout(p);GM().scene.add(g);g.position.set(d.x,d.y,d.z);g.rotation.set(0,d.a,0);
 fantomes.push({id:p.id,v:p.vm,vmId:p.vmId,x:d.x,z:d.z,t:0});p.vm=null;p.vmId='';}
function oublier(id){fantomes=fantomes.filter(f=>{if(f.id!==id)return true;f.v.dispose();return false;});}
function reprendreFantome(p){const i=fantomes.findIndex(f=>f.id===p.id&&f.vmId===p.veh);if(i<0)return null;const[f]=fantomes.splice(i,1);f.v.group.position.set(0,0,0);f.v.group.rotation.set(0,0,0);return f.v;}
function trierFantomes(dt){if(!fantomes.length)return;const P=GM().P;fantomes=fantomes.filter(f=>{f.t+=dt;
  const garde=N().active()&&N().players.has(f.id)&&f.t<900&&dist(f.x,f.z,P.x,P.z)<320&&!GM().cars.some(c=>c.def.id===f.vmId&&dist(c.x,c.z,f.x,f.z)<1.5);
  if(!garde)f.v.dispose();return garde;});}
/* où dessiner un autre joueur : à pied, au volant d'une voiture du monde, d'un véhicule à lui, ou passager */
function placer(p){const avant=p.assis;situer(p);const sg=p.ch.siege,dans=(p.veh||p.pass)&&sg&&p.ch.group.parent===sg.v.group;
 p.assis=dans?{v:sg.v,def:sg.def,rang:sg.rang}:null;
 /* les mêmes gestes de montée et de descente que chez lui */
 if(dans&&!avant&&p.pied&&dist(p.pied.x,p.pied.z,p.x,p.z)<sg.v.len/2+4.5)G.monter.entrer(p.ch,sg.v,sg.def,p.pied);
 else if(!p.veh&&!p.pass&&avant&&avant.v.group.parent){const x0=p.tx,z0=p.tz;G.monter.sortir(p.ch,avant.v,avant.def,avant.rang,{get x(){return p.x;},get z(){return p.z;},y:()=>p.y,a:()=>p.a,parti:()=>dist(p.tx,p.tz,x0,z0)>.6||!!p.veh||!!p.pass});}
 if(!p.veh&&!p.pass&&p.seen)p.pied={x:p.x,y:p.y,z:p.z};else p.pied=null;}
function situer(p){
 if(p.pass){sansModele(p);const veh=vehicule(p.pass);if(!veh){debout(p);return;}p.x=p.tx=veh.x;p.y=p.ty=veh.y;p.z=p.tz=veh.z;p.a=p.ta=veh.ang;asseoirPassager(p.ch,veh,p.id);return;}
 if(!p.veh){garer(p);debout(p);return;}
 p.dern={x:p.x,y:p.y,z:p.z,a:p.a};
 const c=p.cn?auto(p.cn):null;let v;
 if(c){sansModele(p);oublier(p.id);p.dern=null;v=c.v;}else{if(p.vm&&p.vmId!==p.veh)sansModele(p);if(!p.vm){const f=reprendreFantome(p);if(f){p.vm=f;p.vmId=p.veh;p.root.add(f.group);}}if(!p.vm){p.vm=G.vehicles.make(p.veh==='kart'?{type:'kart',color:'#23c4d8'}:G.veh(p.veh));p.vmId=p.veh;p.root.add(p.vm.group);}v=p.vm;}
 G.monter.installer(p.ch,v,v.def,0);}
/* « Monter avec … » */
function actions(out){const P=GM().P;if(P.car||P.ride||P.y>1.5)return;
 N().each(j=>{const veh=vehicule(j.id);if(!veh||Math.abs(veh.speed)>=4)return;const d=dist(veh.x,veh.z,P.x,P.z),boat=veh.def.type==='boat';
  if(d<(boat?6.5:veh.v.len/2+2.2)&&passagers(j.id).length<places(veh.def))out.push({label:'Monter avec '+j.name,icon:boat?'⛵':veh.def.type==='car'?'🚗':'🛵',d:d-4,run:()=>GM().monter(j.id)});});}

/* ---------- hôte : les autres joueurs vus par le monde (cibles de la police, du trafic, de la foule) ---------- */
function majProxys(){if(!N().hote){proxys=VIDE;return;}const l=[];
 N().each(p=>{if(!p.seen)return;const q=p.proxy||(p.proxy={id:p.id,distant:true,iframes:0});q.x=p.x;q.y=p.y;q.z=p.z;q.ang=p.a;q.speed=p.s;q.dead=p.dead;
  q.car=p.pass?(vehicule(p.pass)&&(p.pass===N().id?GM().P.car:auto(N().players.get(p.pass).cn))||null):p.veh?(p.cn&&auto(p.cn)||{def:p.vm?p.vm.def:{type:'car'},ang:p.a}):null;l.push(q);});
 proxys=l;}

/* ---------- voitures conduites par un autre joueur : elles suivent ses nouvelles ---------- */
function conducteurs(){const P=GM().P,pris=new Map();N().each(p=>{if(p.seen&&p.veh&&p.cn&&!p.pass)pris.set(p.cn,p);});
 for(const c of GM().cars){const p=c.nid&&c!==P.car?pris.get(c.nid):null;
  if(p){c.pris=p.id;if(N().hote){c.kind='player';c.kvx=c.kvz=c.kr=0;}if(c.driver){c.driver.dispose();c.driver=null;}c.x=c.tx=p.x;c.y=c.ty=p.y;c.z=c.tz=p.z;c.ang=c.ta=p.a;c.speed=c.ts=p.s;c.vx=c.vz=0;c.v.group.position.set(c.x,c.y,c.z);c.v.group.rotation.y=c.ang;}
  else if(c.pris){c.pris=null;liberer(c);}}}
function liberer(c){c.speed=0;c.ts=0;c.vx=c.vz=0;if(N().hote&&c.kind==='player'){c.kind='parked';c.free=true;}}
function parti(id){suivi.delete(id);for(const c of GM().cars)if(c.pris===id){c.pris=null;liberer(c);}}

/* ---------- hôte : instantanés ---------- */
const I=v=>Math.max(-32767,Math.min(32767,Math.round(v)));
function recPed(n){const ch=n.ch,a=ch.act;if(a!==n.actRef){n.actRef=a;if(a)n.actSeq=((n.actSeq||0)+1)&1023;}
 const st=Math.max(0,ST.indexOf(n.st||'idle')),act=a?Math.max(0,ACT.indexOf(a.name)):0,bas=n.state==='down'||n.state==='getup'?1:0,arme=Math.max(0,ARME.indexOf(ch.weapon==='poings'?'':ch.weapon));
 return[n.nid,I(n.x*20),I(n.z*20),I((n.y+(n.air||0))*20),I(wrap(n.ang)*5000),st|act<<5|bas<<10|(n.hidden?1:0)<<11|(ch.umbrella?1:0)<<12|arme<<13,n.actSeq||0];}
const recCar=c=>[c.nid,I(c.x*20),I(c.z*20),I(c.y*20),I(wrap(c.ang)*5000),I(c.speed*100),Math.max(0,KIND.indexOf(c.kind))|(c.driver?8:0)|(c.owned?16:0)|(c.free?32:0)];
const descPed=n=>[n.nid,n.ch.look,n.role,n.gun?1:0];
const descCar=c=>({n:c.nid,id:c.def.id,c:c.color,police:c.def.police?1:0,taxi:c.def.taxi?1:0,dl:c.driver?c.driver.look:null});
/* ajoute à « out » ce qui a changé pour cet invité, dans son rayon d'intérêt */
function trier(list,connu,J,rayon,ok,rec,desc,neufs,partis,out){const vus=new Set();
 for(const e of list){if(!ok(e))continue;const d=dist(e.x,e.z,J.x,J.z),deja=e.nid&&connu.has(e.nid);if(d>rayon+(deja?20:0))continue;
  nid(e);vus.add(e.nid);if(deja&&d>PRES&&tick_%3)continue;
  const r=rec(e),k=r.join();if(!deja)neufs.push(desc(e));if(connu.get(e.nid)!==k){connu.set(e.nid,k);out.push(...r);}}
 for(const id of connu.keys())if(!vus.has(id)){connu.delete(id);partis.push(id);}}
function envoyer(){tick_++;const gm=GM(),st=gm.state;
 for(const J of proxys){let s=suivi.get(J.id);if(!s){s={p:new Map(),c:new Map(),pol:'',t:''};suivi.set(J.id,s);}
  const np=[],rp=[],P=[],nc=[],rc=[],C=[];
  trier(gm.peds,s.p,J,RP,pedPartage,recPed,descPed,np,rp,P);
  trier(gm.cars,s.c,J,RC,c=>carPartage(c)&&c.pris!==J.id,recCar,descCar,nc,rc,C);
  /* celle qu'il vient de prendre reste chez lui : la lui retirer la ferait disparaître s'il redescend avant ce message */
  for(let i=rc.length-1;i>=0;i--)if(gm.cars.some(c=>c.nid===rc[i]&&c.pris===J.id))rc.splice(i,1);
  const m={k:'m'};
  if(P.length)m.P=new Int16Array(P).buffer;if(C.length)m.C=new Int16Array(C).buffer;
  if(np.length)m.np=np;if(rp.length)m.rp=rp;if(nc.length)m.nc=nc;if(rc.length)m.rc=rc;
  const hw=st.time.toFixed(1)+W().weather;if(s.t!==hw){s.t=hw;m.h=+st.time.toFixed(2);m.w=W().weather;}
  const Z=st.zone,pol=[st.wanted,MODE.indexOf(st.mode),Math.round(Z.x),Math.round(Z.z),Math.round(Z.r),Math.round(st.unseen),+st.arrest.toFixed(1),+st.detect.toFixed(1),st.onSite?1:0],k=pol.join();if(s.pol!==k){s.pol=k;m.pol=pol;}
  /* même vide, un envoi par seconde dit à l'invité que l'hôte est là */
  if(Object.keys(m).length>1||tick_%10===0)N().envoyerA(J.id,m);}}

/* ---------- invité : appliquer ---------- */
function debut(){suivi.clear();peds.clear();cars.clear();purge=true;recuT=performance.now();muet=false;polVu=0;}
/* on enlève le monde fabriqué localement : celui de l'hôte le remplace */
function purger(){const gm=GM(),P=gm.P;gm.setWanted(0);purge=false; /* tant que purge est vrai, rien ne part chez l'hôte */
 for(const n of[...gm.peds])if(pedPartage(n)&&!n.distant)gm.removePed(n);
 for(const c of[...gm.cars])if(carPartage(c)&&!c.distant){if(c===P.car){c.nid=0;c.loc=0;}else gm.removeCar(c);}}
const entiers=d=>{const u=d.buffer?new Uint8Array(d.buffer,d.byteOffset,d.byteLength):new Uint8Array(d);return new Int16Array(u.slice().buffer);};
function cible(e,x,y,z,a,maintenant){const dt=(maintenant-(e.rt||0))/1000;
 if(e.rt&&dt>0&&dt<.8){e.vxr=(x-e.tx)/dt;e.vzr=(z-e.tz)/dt;}else{e.vxr=e.vzr=0;}e.tx=x;e.ty=y;e.tz=z;e.ta=a;e.rt=maintenant;}
function instantane(m){if(!invite())return;const gm=GM(),st=gm.state,P=gm.P,t=performance.now();if(purge)purger();recuT=t;if(muet){muet=false;G.ui.toast('✅ L\'hôte est de retour','good');}
 for(const id of m.rp||VIDE){const n=peds.get(id);if(n){gm.removePed(n);peds.delete(id);}}
 for(const id of m.rc||VIDE){const c=cars.get(id);if(c){if(c!==P.car&&!c.pris){gm.removeCar(c);cars.delete(id);}}}
 const neufP=new Map((m.np||VIDE).map(d=>[d[0],d])),neufC=new Map((m.nc||VIDE).map(d=>[d.n,d]));
 if(m.P){const a=entiers(m.P);for(let i=0;i+6<a.length;i+=7){const id=a[i],x=a[i+1]/20,z=a[i+2]/20,y=a[i+3]/20,ang=a[i+4]/5000,code=a[i+5];let n=peds.get(id);
   if(!n||!gm.peds.includes(n)){const d=neufP.get(id)||n&&n.desc;if(!d)continue;n=gm.addPed(x,z,{look:d[1],role:d[2]==='cop'?'cop':'civil',gun:!!d[3]});n.desc=d;n.nid=id;n.distant=true;n.x=x;n.y=y;n.z=z;n.ang=ang;n.seq=a[i+6];peds.set(id,n);}
   cible(n,x,y,z,ang,t);n.st=ST[code&31]||'idle';const act=ACT[code>>5&31];if(act&&a[i+6]!==n.seq)n.ch.play(act);else if(!act&&n.ch.act&&n.ch.act.name==='fall')n.ch.stop();n.seq=a[i+6];
   n.state=code>>10&1?'down':n.role==='cop'&&st.mode==='chase'?'chase':'walk';n.hidden=!!(code>>11&1);n.brolly=!!(code>>12&1);n.arme=ARME[code>>13&3]||'';}}
 if(m.C){const a=entiers(m.C);for(let i=0;i+6<a.length;i+=7){const id=a[i],x=a[i+1]/20,z=a[i+2]/20,y=a[i+3]/20,ang=a[i+4]/5000,s=a[i+5]/100,f=a[i+6],kind=KIND[f&7]||'parked';let c=cars.get(id);
   if(!c||!gm.cars.includes(c)){const d=neufC.get(id)||c&&c.desc;if(!d||d.id==='kart'||!G.VEHICLES.some(v=>v.id===d.id))continue;const def={};if(d.police)def.police=true;if(d.taxi)def.taxi=true;
    c=gm.addCar(d.id,x,z,ang,{kind,color:d.c,def});c.desc=d;c.nid=id;c.distant=true;c.y=y;cars.set(id,c);
    if(d.dl&&f&8){const ch=G.chars.make(d.dl);gm.seat(c,ch);c.driver=ch;if(c.def.type!=='car')ch.anim(1,'ride');}}
   if(c===P.car||c.pris)continue;cible(c,x,y,z,ang,t);c.ts=s;c.kind=kind;c.owned=!!(f&16);c.free=!!(f&32);if(!(f&8)&&c.driver){c.driver.dispose();c.driver=null;}}}
 if(m.h!=null){if(Math.abs(st.time-m.h)>.02)st.time=num(m.h);/* serré : les feux tricolores se lisent sur cette heure */if(m.w!==W().weather&&['clair','nuages','pluie','brume'].includes(m.w))W().setWeather(m.w);}
 /* la météo de l'invité ne tire jamais au sort de son côté */
 else if(Math.random()<.05)W().setWeather(W().weather);
 if(m.pol){const[w,mo,x,z,r,unseen,arrest,detect,on]=m.pol.map(num),mode=MODE[mo]||'';
  if(w>st.wanted){G.ui.toast(st.wanted?'🚨 '+'★'.repeat(w):'🚨 La police vous recherche','bad');G.audio.play('lose');}
  else if(!w&&polVu){G.ui.toast('😎 La police a lâché l\'affaire','good');}
  if(mode==='chase'&&st.mode!=='chase'&&st.wanted)G.ui.toast('👁️ Repéré !','bad');
  const seme=st.wanted&&!w;polVu=w;st.wanted=w;st.mode=mode;st.zone.x=x;st.zone.z=z;st.zone.r=r;st.unseen=unseen;st.arrest=arrest;st.detect=detect;st.onSite=!!on;if(seme)G.story.emit('lost');}}

/* mouvement continu des copies entre deux instantanés */
function lisser(e,dt,t){const age=Math.min(.3,(t-e.rt)/1000),vieux=t-e.rt>450,x=e.tx+(vieux?0:e.vxr*age),z=e.tz+(vieux?0:e.vzr*age),k=Math.min(1,dt*12);
 if(Math.hypot(x-e.x,z-e.z)>8){e.x=e.tx;e.z=e.tz;e.y=e.ty;e.ang=e.ta;return 0;}
 const ox=e.x,oz=e.z;e.x=lerp(e.x,x,k);e.z=lerp(e.z,z,k);e.y=lerp(e.y,e.ty,k);e.ang=wrap(e.ang+wrap(e.ta-e.ang)*k);return dt>0?Math.hypot(e.x-ox,e.z-oz)/dt:0;}
function animer(dt){const gm=GM(),P=gm.P,t=performance.now(),vue=G.foule.viewDist();
 for(const c of cars.values()){if(c===P.car||c.pris||!c.distant||c.rt===undefined)continue;lisser(c,dt,t);c.speed=c.ts||0;c.v.group.position.set(c.x,c.y,c.z);c.v.group.rotation.y=c.ang;}
 for(const n of peds.values()){const v=lisser(n,dt,t),d=dist(n.x,n.z,P.x,P.z),ch=n.ch;n.sp=lerp(n.sp||0,v,Math.min(1,dt*5));
  ch.group.position.set(n.x,n.y,n.z);ch.group.rotation.y=n.ang;ch.group.visible=!n.hidden&&d<vue;ch.lookAt=null;
  G.foule.weatherGear(n);if(n.arme!=='pistolet'||n.role==='civil')ch.setWeapon(n.arme||'');
  n.anT=(n.anT||0)+dt;n.anN=(n.anN||0)+1;if(ch.group.visible&&(n.anN%(d>60?4:d>32?2:1)===0||ch.act)){ch.anim(Math.min(n.anT,.1),n.st||'idle',n.sp);n.anT=0;}}}

/* voitures nées chez l'invité (garage, prêt) : l'hôte les adopte pour que tout le monde les voie */
function adopter(){const P=GM().P;for(const c of GM().cars){if(c.distant||c.nid||c.loc||!carPartage(c))continue;c.loc=++loc;
  action('adopte',{loc:c.loc,id:c.def.id,c:c.color,x:c.x,z:c.z,a:c.ang,own:c.owned?1:0,conduit:c===P.car?1:0});}}

function tick(dt){trierFantomes(dt);if(!N().active()){proxys=VIDE;return;}
 if(invite()){if(!purge){adopter();animer(dt);if(!muet&&performance.now()-recuT>5000){muet=true;G.ui.toast('⏳ L\'hôte ne répond plus…','bad');}}conducteurs();N().each(placer);return;}
 majProxys();conducteurs();N().each(placer);
 if(!proxys.length)return;envoiT-=dt;if(envoiT>0)return;envoiT=Math.max(envoiT+PAS,0);envoyer();}
const doitTourner=()=>!!N().hote&&N().players.size>0;

/* fin de partie en ligne : l'invité retrouve sa ville à lui, sans écran figé */
function fin(etaitInvite){const gm=GM();if(!gm||!gm.scene)return;for(const f of fantomes)f.v.dispose();fantomes=[];suivi.clear();proxys=VIDE;purge=false;
 if(gm.P.ride)gm.descendre(true);
 for(const c of gm.cars)if(c.pris){c.pris=null;if(c.kind==='player'){c.kind='parked';c.free=true;}c.speed=0;}
 if(!etaitInvite)return;const P=gm.P;
 for(const n of[...gm.peds])if(n.distant)gm.removePed(n);
 for(const c of[...gm.cars]){if(c===P.car){c.distant=false;c.nid=0;c.loc=0;c.kind='player';}else if(c.distant||c.nid){gm.removeCar(c);}}
 peds.clear();cars.clear();gm.setWanted(0);gm.seedVehicles();if(gm.state.running){for(let i=0;i<12;i++)gm.spawnCivil(true);for(let i=0;i<7;i++)gm.spawnTraffic(true);}}

/* ---------- actions de l'invité ---------- */
function action(t,o){if(invite()&&!purge)N().envoyer(Object.assign({k:'a',t},o));}
const coup=(n,d,w,mv)=>action('coup',{n:n.nid,d,w,m:mv||''});
const choc=(n,d,o)=>action('choc',{n:n.nid,d,o:{kx:o.kx,kz:o.kz,up:o.up,react:o.react,power:o.power,stun:o.stun}});
function pousse(c){if(!c.nid)return;action('pousse',{n:c.nid,x:c.kvx||0,z:c.kvz||0,r:c.kr||0});c.kvx=c.kvz=c.kr=0;}
const prise=c=>action('prise',{n:c.nid});
function laisse(c){if(!invite()||!c.nid)return;c.distant=true;c.tx=c.x;c.ty=c.y;c.tz=c.z;c.ta=c.ang;c.ts=0;c.vxr=c.vzr=0;c.rt=performance.now();cars.set(c.nid,c);action('laisse',{n:c.nid,x:c.x,y:c.y,z:c.z,a:c.ang});}
function coule(c){if(!invite()||!c.nid)return;cars.delete(c.nid);action('coule',{n:c.nid});}
const crime=(p,l,w)=>action('crime',{p,l:l||'',w:w?1:0});
const alerte=v=>action('alerte',{v});
const calme=()=>action('calme',{});
const peur=(x,z,r,kind)=>action('peur',{x,z,r,kind});

/* ---------- hôte : recevoir une action ---------- */
function recevoir(from,m){const gm=GM(),p=N().players.get(from);if(!p||!N().hote||!p.seen)return;
 const J=p.proxy||(p.proxy={id:from,distant:true,iframes:0,x:p.x,y:p.y,z:p.z,ang:p.a,speed:0,car:null});
 const ped=()=>gm.peds.find(n=>n.nid===m.n&&pedPartage(n)&&dist(n.x,n.z,J.x,J.z)<70),car=()=>gm.cars.find(c=>c.nid===m.n&&carPartage(c));
 switch(m.t){
  case'coup':{const n=ped(),w=G.weapon(String(m.w));if(n&&w&&n.state!=='down')gm.hitPed(n,clamp(num(m.d),0,200),w,String(m.m),J);break;}
  case'choc':{const n=ped(),o=m.o||{};if(n&&n.state!=='down')gm.knock(n,clamp(num(m.d),0,300),{kx:clamp(num(o.kx),-40,40),kz:clamp(num(o.kz),-40,40),up:clamp(num(o.up),0,8),react:'hitBody',power:num(o.power)||3},J);break;}
  case'pousse':{const c=car();if(c&&c!==gm.P.car&&!c.pris){c.kvx=clamp(num(m.x),-30,30);c.kvz=clamp(num(m.z),-30,30);c.kr=clamp(num(m.r),-6,6);}break;}
  case'prise':{const c=car();let autre=!c||c===gm.P.car;if(c&&c.pris&&c.pris!==from)autre=true;if(autre){N().envoyerA(from,{k:'f',t:'ejecte',n:m.n});break;}gm.vol(c,J);c.kind='player';c.pris=from;p.cn=c.nid;p.veh=c.def.id;break;}
  case'laisse':{const c=car();if(c&&c.pris===from){c.x=num(m.x);c.y=num(m.y);c.z=num(m.z);c.ang=num(m.a);c.pris=null;p.cn=0;p.veh=null;liberer(c);c.v.group.position.set(c.x,c.y,c.z);c.v.group.rotation.y=c.ang;}break;}
  case'coule':{const c=car();if(c&&c!==gm.P.car){p.cn=0;gm.removeCar(c);}break;}
  case'adopte':{if(!G.VEHICLES.some(v=>v.id===m.id)||gm.cars.length>90)break;const c=gm.addCar(m.id,num(m.x),num(m.z),num(m.a),{kind:m.conduit?'player':'parked',color:/^#[0-9a-f]{6}$/i.test(m.c)?m.c:undefined,owned:!!m.own});c.free=true;c.invite=from;nid(c);
    if(m.conduit){c.pris=from;p.cn=c.nid;p.veh=c.def.id;}N().envoyerA(from,{k:'f',t:'adopte',loc:m.loc,n:c.nid,id:c.def.id,c:c.color});break;}
  case'crime':gm.crime(clamp(num(m.p),0,60),String(m.l).slice(0,40)||null,!!m.w,J);break;
  case'alerte':gm.raise(clamp(Math.round(num(m.v)),1,5),J);break;
  case'calme':gm.setWanted(0);break;
  case'peur':if(dist(num(m.x),num(m.z),J.x,J.z)<40)gm.scare(num(m.x),num(m.z),clamp(num(m.r),0,40),m.kind==='gun'?'gun':'fight');break;}}
/* ---------- hôte vers invité ---------- */
const frappe=(J,n,d)=>N().envoyerA(J.id,{k:'f',t:'frappe',n:n.nid||0,d,gun:n.gun?1:0});
const arrete=J=>N().envoyerA(J.id,{k:'f',t:'arrete'});
const delit=(J,l)=>N().envoyerA(J.id,{k:'f',t:'delit',l});
function effet(m){if(!invite())return;const gm=GM(),P=gm.P;
 if(m.t==='frappe'){const n=peds.get(m.n),d=clamp(num(m.d),0,30);if(m.gun){G.audio.play('shot');if(n)gm.tracer(n.x,n.y+1.35,n.z,P.x,P.y+1.1,P.z,0xff9060);}if(n)gm.blow(n,d);else gm.hurt(d);}
 else if(m.t==='arrete')gm.busted();
 else if(m.t==='delit')G.crime(String(m.l).slice(0,40));
 else if(m.t==='ejecte'){if(P.car&&P.car.nid===m.n){const c=P.car;gm.exitCar(true);c.distant=true;G.ui.toast('Quelqu\'un était déjà au volant','bad');}}
 else if(m.t==='adopte'){const c=gm.cars.find(c=>c.loc===m.loc);if(!c)return;c.nid=m.n;c.desc={n:m.n,id:m.id,c:m.c};cars.set(c.nid,c);if(c!==P.car){c.distant=true;c.tx=c.x;c.ty=c.y;c.tz=c.z;c.ta=c.ang;c.rt=performance.now();c.vxr=c.vzr=0;}}}

/* hôte dont la page passe en arrière-plan (autre appli) : la ville continue au ralenti pour les invités */
let dernier=Date.now();
setInterval(()=>{const now=Date.now(),e=Math.min(1,(now-dernier)/1000);dernier=now;
 if(!document.hidden||!GM()||!GM().state.running||!N()||!doitTourner())return;
 for(let t=0;t<e;t+=.1){GM().mondeSeul(.1);N().tick(.1);}},250);

return{tick,autres:()=>proxys,vehicule,pose,moiAssis,actions,parti,debut,fin,doitTourner,instantane,recevoir,effet,placer,debout,nid,carPartage,
 coup,choc,pousse,prise,laisse,coule,crime,alerte,calme,peur,frappe,arrete,delit};
})();

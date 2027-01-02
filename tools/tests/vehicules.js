/* Véhicules à deux : aucun véhicule ne disparaît en descendant (avec latence), montée / descente vues par l'autre, interruption.
   Lancer : serveur http du jeu (PORT, défaut 8765) et serveur PeerJS local (PEER, défaut 9000 : peer-serveur.js), puis node vehicules.js */
const {chromium}=require('playwright');
const save=(name,g,extra)=>Object.assign({look:{g,skin:2,hair:g==='f'?6:0,hairC:0,top:g==='f'?7:2,pants:0,shoes:0,acc:0,outfit:''},name,money:500,debt:5000,veh:[],homes:{},shops:{},weapons:['poings'],weapon:'poings',story:0,tuto:1,flags:{},record:{},secrets:[],jobs:0,best:{},time:13,quality:process.env.Q||'low',music:false,sound:false,steer:'arrows',gang:name==='Sam'?'Les Cafetières':''},extra||{});
const PORT=process.env.PORT||8765,PEER=+(process.env.PEER||9000);
async function lib(){const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-features=WebRtcHideLocalIpsWithMdns','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 const errs=[];
 const mk=async(name,g,extra)=>{const c=await b.newContext({viewport:{width:480,height:240},serviceWorkers:'block'});
  await c.addInitScript(([s,port])=>{localStorage.setItem('vingt_balles_v1',s);
   const R=window.RTCPeerConnection;window.__pcs=[];window.RTCPeerConnection=class extends R{constructor(...a){super(...a);window.__pcs.push(this);}};
   addEventListener('DOMContentLoaded',()=>{const P=window.Peer;window.Peer=class extends P{constructor(id){const cfg={host:'127.0.0.1',port:port,path:'/',secure:false};if(typeof id==='string')super(id,cfg);else super(cfg);}};});},[JSON.stringify(save(name,g,extra)),PEER]);
  const p=await c.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message+' | '+(e.stack||'').split('\n').slice(1,3).join(' ')));p.on('console',m=>{if(m.type()==='error')errs.push(name+': '+m.text().slice(0,250));});
  await p.goto('http://127.0.0.1:'+PORT+'/index.html');await p.waitForSelector('#title:not(.off)',{timeout:180000});
  /* pas de dessin : les deux jeux tournent en temps réel */
  await p.evaluate(()=>{window.__frame=G.render.frame;G.render.frame=()=>{};});
  await p.click('#tplay');await p.waitForFunction(()=>G.game.state.running,null,{timeout:60000});return p;};
  const octets=p=>p.evaluate(async()=>{let s=0,r=0;for(const pc of window.__pcs){if(pc.connectionState!=='connected')continue;(await pc.getStats()).forEach(x=>{if(x.type==='data-channel'){s+=x.bytesSent;r+=x.bytesReceived;}});}return[s,r];});
 return{b,mk,errs,octets};};
async function disparition(L){const{mk,errs}=L;
 const A=await mk('Sam','m'),B=await mk('Lina','f');const w=ms=>A.waitForTimeout(ms);let ko=0;const ok=(c,t)=>{console.log((c?'ok  ':'KO  ')+t);if(!c)ko++;};
 await A.evaluate(()=>G.net.create());await A.waitForFunction(()=>G.net.code&&!G.net.busy,null,{timeout:30000});
 const code=await A.evaluate(()=>G.net.code);await B.evaluate(c=>G.net.join(c),code);await B.waitForFunction(()=>G.net.invite,null,{timeout:30000});await w(5000);
 const p0=await A.evaluate(()=>({x:G.game.P.x,z:G.game.P.z}));await B.evaluate(p=>G.game.tp(p.x+3,p.z+3),p0);await w(5000);
 /* 1. l'invité monte et redescend aussitôt, plusieurs types */
 for(const type of['car','scooter']){
  const bp=await B.evaluate(()=>({x:G.game.P.x,z:G.game.P.z}));await A.evaluate(([p,t])=>{const c=G.game.addCar(t==='car'?'puce':'zig',p.x+2.5,p.z,0,{kind:'parked'});c.free=true;},[bp,type]);await w(1500);
  await B.evaluate(t=>{const g=G.game,P=g.P,c=g.cars.filter(c=>c.def.type===t&&c.nid&&!c.pris&&c.kind==='parked').sort((a,b)=>Math.hypot(a.x-P.x,a.z-P.z)-Math.hypot(b.x-P.x,b.z-P.z))[0];window.__c=c;if(!c)return;g.tp(c.x+2,c.z);if(!window.__lag){window.__lag=1;const f=G.monde.instantane;G.monde.instantane=m=>setTimeout(()=>f(m),600);}g.enterCar(c);setTimeout(()=>g.exitCar(true),350);},type);
  await w(3000);const r=await B.evaluate(()=>{const c=window.__c;if(!c)return null;return{liste:G.game.cars.includes(c),copies:G.game.cars.filter(k=>k.nid===c.nid).length,vis:c.v.group.visible&&!!c.v.group.parent};});
  ok(r&&r.liste&&r.copies===1&&r.vis,`invité ${type} : monter puis descendre aussitôt -> même véhicule toujours là ${JSON.stringify(r)}`);
  await B.evaluate(()=>{const g=G.game;if(window.__c&&g.cars.includes(window.__c))g.enterCar(window.__c);});await w(2000);
  const q=await B.evaluate(()=>({car:G.game.P.car===window.__c,cam:[G.debug.camera.position.x,G.debug.camera.position.y,G.debug.camera.position.z].every(Number.isFinite),d:Math.hypot(G.debug.camera.position.x-G.game.P.x,G.debug.camera.position.z-G.game.P.z)}));
  ok(q.car&&q.cam&&q.d<20,`invité ${type} : remonté, caméra saine ${JSON.stringify(q)}`);
  await B.evaluate(()=>G.game.exitCar(true));await w(1500);}
 /* 2. l'hôte descend d'un véhicule non partagé (mission) : l'invité le voit toujours */
 await A.evaluate(()=>{const g=G.game,P=g.P;const c=g.addCar('ampere',P.x-2.5,P.z,0,{kind:'parked'});c.mission=true;c.free=true;window.__m=c;g.enterCar(c);});await w(2500);
 const pos=await A.evaluate(()=>({x:window.__m.x,z:window.__m.z}));
 await A.evaluate(()=>G.game.exitCar(true));await w(2500);
 const vu=p=>p.evaluate(q=>{let n=0;G.game.scene.traverse(o=>{if(o.userData.suit&&o.children.some(k=>k.isMesh&&k.geometry.userData.shared)){const e=o.matrixWorld.elements;if(o.visible&&Math.hypot(e[12]-q.x,e[14]-q.z)<2.5)n++;}});return n;},pos);
 await B.evaluate(()=>{window.__frame&&0;});
 await B.evaluate(()=>G.game.scene.updateMatrixWorld(true));
 const n1=await vu(B);ok(n1>=1,'hôte descendu de sa voiture de mission : l\'invité la voit toujours garée');
 await A.evaluate(()=>G.game.enterCar(window.__m));await w(2500);
 const r2=await B.evaluate(()=>{const p=[...G.net.players.values()][0];return{veh:p.veh,vm:!!p.vm,dans:p.vm&&p.ch.group.parent===p.vm.group};});
 ok(r2.vm&&r2.dans,'hôte remonté : l\'invité le revoit au volant '+JSON.stringify(r2));
 await B.evaluate(()=>G.game.scene.updateMatrixWorld(true));const n2=await vu(B);ok(n2===n1,'pas de double chez l\'invité ('+n1+' puis '+n2+')');
 return ko;}
async function animations(L){const{mk,errs}=L;
 const A=await mk('Sam','m'),B=await mk('Lina','f');const w=ms=>A.waitForTimeout(ms);let ko=0;const ok=(c,t)=>{console.log((c?'ok  ':'KO  ')+t);if(!c)ko++;};
 await A.evaluate(()=>G.net.create());await A.waitForFunction(()=>G.net.code&&!G.net.busy,null,{timeout:30000});
 const code=await A.evaluate(()=>G.net.code);await B.evaluate(c=>G.net.join(c),code);await B.waitForFunction(()=>G.net.invite,null,{timeout:30000});await w(5000);
 const p0=await A.evaluate(()=>({x:G.game.P.x,z:G.game.P.z}));
 for(const type of['ampere','tanto','tetard']){
  const boat=type==='tetard';
  const q=boat?await A.evaluate(()=>{const b=G.CARTE.pts.garage.bateaux[1];return{x:b[0],z:b[1]};}):p0;
  await A.evaluate(([q,t])=>{G.game.tp(q.x,q.z);const c=G.game.addCar(t,q.x+(t==='tetard'?0:2.4),q.z,0,{kind:'parked'});c.free=true;window.__c=c;},[q,type]);
  await B.evaluate(q=>G.game.tp(q.x+4,q.z+1),q);await w(3000);
  /* l'invité regarde l'hôte monter : on note si l'animation s'est jouée chez lui */
  await B.evaluate(()=>{window.__vu={in:0,out:0};clearInterval(window.__iv);window.__iv=setInterval(()=>{const p=[...G.net.players.values()][0];for(const ch of G.monter.actifs)if(ch===p.ch)window.__vu[ch.trans.sens>0?'in':'out']=1;},40);});
  await A.evaluate(()=>{const c=window.__c,P=G.game.P;P.x=c.x-c.v.wid/2-.8;P.z=c.z;P.y=0;G.game.enterCar(c);});await w(2500);
  const r1=await B.evaluate(()=>{const p=[...G.net.players.values()][0];return{assis:!!p.ch.siege,vis:p.ch.group.visible,vu:window.__vu.in};});
  ok(r1.assis&&r1.vis&&r1.vu,type+' : l\'invité voit l\'hôte monter puis assis '+JSON.stringify(r1));
  await B.evaluate(()=>{const v=G.monde.vehicule('h');const P=G.game.P;P.x=v.x+v.v.wid/2+.9;P.z=v.z;P.y=0;G.game.monter('h');});await w(2500);
  const r2=await A.evaluate(()=>{const p=[...G.net.players.values()][0];return{assis:!!p.ch.siege,vis:p.ch.group.visible,rang:p.ch.siege&&p.ch.siege.rang,dans:p.ch.group.parent===window.__c.v.group};});
  const r3=await B.evaluate(()=>{const m=G.game.me;return{ride:!!G.game.P.ride,rang:m.siege&&m.siege.rang,vis:m.group.visible};});
  ok(r2.assis&&r2.dans&&r2.rang===1&&r3.ride&&r3.rang===1,type+' : passager assis à sa place des deux côtés '+JSON.stringify([r2,r3]));
  await B.evaluate(()=>G.game.exitCar());await w(1800);await A.evaluate(()=>G.game.exitCar());await w(2500);
  const r4=await B.evaluate(()=>{const p=[...G.net.players.values()][0],m=G.game.me;return{vu:window.__vu.out,autre:!p.ch.siege&&p.ch.group.parent===p.root&&p.ch.group.position.length()<.01,moi:!m.siege&&!!m.group.parent&&m.group.visible&&Math.abs(m.body.position.x)<1e-6,act:G.monter.actifs.size};});
  ok(r4.vu&&r4.autre&&r4.moi&&!r4.act,type+' : descentes vues, personnages remis debout '+JSON.stringify(r4));
  await A.evaluate(()=>G.game.removeCar(window.__c));await w(1000);}
 /* interrompre : monter et redescendre en 100 ms, puis partir en courant */
 await A.evaluate(()=>{G.game.tp(window.__c.x,window.__c.z);});
 await A.evaluate(([p])=>{G.game.tp(p.x,p.z);const c=G.game.addCar('puce',p.x+2.4,p.z,0,{kind:'parked'});c.free=true;window.__c=c;G.game.enterCar(c);setTimeout(()=>{G.game.exitCar();G.game.input.my=1;},100);},[p0]);await w(1500);
 const r5=await A.evaluate(()=>{G.game.input.my=0;const m=G.game.me;return{car:!!G.game.P.car,act:G.monter.actifs.size,porte:!!window.__c.v.porte,debout:!m.siege&&m.group.visible};});
 ok(!r5.car&&!r5.act&&!r5.porte&&r5.debout,'interruption : tout est remis en place '+JSON.stringify(r5));
 return ko;}
(async()=>{let ko=0;for(const test of[disparition,animations]){const L=await lib();ko+=await test(L);if(L.errs.length){console.log('ERREURS:',L.errs.join('\n'));ko++;}await L.b.close();}
 console.log(ko?'ECHECS : '+ko:'tout est ok');process.exit(ko?1:0);})().catch(e=>{console.error(e);process.exit(1);});

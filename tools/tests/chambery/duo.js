/* Les trois missions à deux jouées pour de vrai : deux navigateurs, une partie en ligne, chacun son rôle.
   Serveur du jeu sur PORT (8795 par défaut) ; serveur PeerJS local sur PEER (9000), voir ../peer-serveur.js. */
const{chromium}=require('playwright');const PORT=process.env.PORT||8795,PEER=+(process.env.PEER||9000);
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-features=WebRtcHideLocalIpsWithMdns']});const errs=[];let rate=0;
const check=(n,ok,x)=>{console.log((ok?'ok    ':'ECHEC ')+n+(x!==undefined?' · '+x:''));if(!ok)rate++;};
const mk=async(name,g)=>{const c=await b.newContext({viewport:{width:640,height:300},serviceWorkers:'block'});await c.addInitScript(([n,g,port])=>{localStorage.setItem('vingt_balles_v1',JSON.stringify({look:{g,skin:2,hair:0,hairC:0,top:2,pants:0,shoes:0,acc:0,outfit:''},name:n,money:100,debt:5000,veh:[],homes:{},shops:{},weapons:['poings'],weapon:'poings',story:0,flags:{},record:{},secrets:[],jobs:0,best:{},time:13,music:false,tuto:1}));
   addEventListener('DOMContentLoaded',()=>{const P=window.Peer;window.Peer=class extends P{constructor(id){const cfg={host:'127.0.0.1',port,path:'/',secure:false};if(typeof id==='string')super(id,cfg);else super(cfg);}};});},[name,g,PEER]);
  const p=await c.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(name+': '+m.text().slice(0,200));});await p.goto(`http://127.0.0.1:${PORT}/index.html`);await p.waitForSelector('#title:not(.off)',{timeout:120000});await p.click('#tplay');await p.waitForTimeout(500);await p.evaluate(()=>{G.render.frame=()=>{};});return p;};
const A=await mk('Sam','m'),B=await mk('Lina','f'),ev=(p,f,a)=>p.evaluate(f,a),sleep=ms=>A.waitForTimeout(ms);
const run=(p,n)=>p.evaluate(n=>{for(let i=0;i<n;i++)G.debug.step(1/30);},n);
const sync=async(k=5)=>{for(let i=0;i<k;i++){await run(A,4);await run(B,4);await sleep(90);}};
const talk=async p=>{for(let i=0;i<60;i++){if(await p.evaluate(()=>{const d=document.querySelector('#dlg');if(d.classList.contains('off'))return true;const b=d.querySelector('.ch button');if(b)b.click();else d.click();return false;}))return;await sleep(15);}};
await talk(A);await talk(B);
await ev(A,()=>G.net.create());await sleep(2500);const code=await ev(A,()=>G.net.code);await ev(B,c=>G.net.join(c),code);await sleep(3000);await sync();
check('les deux joueurs sont en partie',await ev(A,()=>G.net.players.size===1)&&await ev(B,()=>G.net.players.size===1),code);
const etat=p=>ev(p,()=>{const c=G.story.cur;return c?{i:c.i,t:c.s.t,qui:c.s.qui||'',role:c.role,passager:!!c.s.passager,heure:Math.round(c.t),obj:document.querySelector('#obj').textContent,but:!!G.story.goal()}:null;});
const aller=(p,at,voiture)=>ev(p,([at,voiture])=>{const g=G.game,q=typeof at==='string'?[G.world.PLACES[at].x,G.world.PLACES[at].z]:at;if(voiture&&g.P.car){g.P.car.x=q[0];g.P.car.z=q[1];g.P.car.vx=g.P.car.vz=0;g.P.car.speed=0;g.P.x=q[0];g.P.z=q[1];}else{if(g.P.car||g.P.ride)g.exitCar(true);g.tp(q[0],q[1]);}},[at,voiture]);
for(const id of await ev(A,()=>G.story.TEAM.filter(m=>m.duo).map(m=>m.id))){
 console.log('--- '+id);await ev(A,()=>{G.story.abort();if(G.game.P.car)G.game.exitCar(true);G.game.setWanted(0);});await ev(B,()=>{G.story.abort();if(G.game.P.car||G.game.P.ride)G.game.exitCar(true);});await sync();
 const argent=[await ev(A,()=>G.save.money),await ev(B,()=>G.save.money)];await ev(A,id=>G.story.startTeam(id),id);await sync();
 let a=await etat(A),bb=await etat(B);check('lancée chez les deux, rôles différents',!!a&&!!bb&&a.role==='A'&&bb.role==='B');
 let dernier=-1,tours=0;
 while(tours++<40){a=await etat(A);bb=await etat(B);if(!a&&!bb)break;if(!a||!bb){await sync(8);a=await etat(A);bb=await etat(B);if(!a&&!bb)break;if(!a||!bb){check('les deux avancent ensemble',false,JSON.stringify([a,bb]));break;}}
  if(a.i!==bb.i){await sync(6);continue;}
  const s=await ev(A,()=>{const s=G.story.cur.s;return{t:s.t,at:s.at,types:s.types,time:s.time}});
  if(a.i!==dernier){dernier=a.i;console.log(`     étape ${a.i} ${s.t}\n       A : ${a.obj}\n       B : ${bb.obj}`);
   if(s.t==='go'&&a.passager)check('à l’aveugle : seul le passager a la balise (si prévu)',bb.but&&(!a.but||id!=='t_voltige'),`A ${a.but} B ${bb.but}`);}
  if(s.t==='talk'){await talk(A);await talk(B);}
  else if(s.t==='go'){if(a.passager){await aller(A,s.at,true);}else{await aller(A,s.at,!!await ev(A,()=>!!G.game.P.car));}}
  else if(s.t==='franchir'){/* seul l'acrobate peut valider */
   for(let k=0;k<s.types.length;k++){await ev(B,k=>{const g=G.game,t=G.story.cur.s.types[k],u={saut:-8,passe:-13,escalade:-18.5}[t],q=G.rue.P(u+1,7),o=G.rue.P(0,0),f=G.rue.P(1,0);if(g.P.car||g.P.ride)g.exitCar(true);g.tp(q[0],q[1]);g.P.ang=Math.atan2(o[0]-f[0],o[1]-f[1]);g.input.mx=g.input.my=0;g.input.jump=true;},k);await run(B,110);await run(A,20);}}
  else if(s.t==='embarque'){await ev(A,()=>{const g=G.game;if(!g.P.car){const c=g.cars.filter(c=>c.def.type==='car'&&c.free&&c.kind==='parked').sort((x,y)=>Math.hypot(x.x-g.P.x,x.z-g.P.z)-Math.hypot(y.x-g.P.x,y.z-g.P.z))[0]||g.addCar('puce',g.P.x+3,g.P.z,0,{owned:true});g.enterCar(c);}});await sync(3);
    const bouton=await ev(B,()=>{const g=G.game,o=[...G.net.players.values()][0];g.tp(o.x+2,o.z+1);G.debug.step(1/30);const x=G.story.context().find(x=>/^Monter avec/.test(x.label));if(!x)return null;x.run();return x.label;});check('bouton « Monter avec » côté passager',!!bouton,bouton);}
  else if(s.t==='deux'){const pts=await ev(A,()=>G.story.cur.data.pts);check('les deux interrupteurs sont bien séparés',Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1])>6,Math.round(Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1]))+' m');
    await aller(A,pts[0]);await sync(30);check('seul, l’interrupteur ne suffit pas',(await etat(A)).i===a.i);await aller(B,pts[1]);await sync(30);}
  else if(s.t==='hold'){await aller(A,s.at);await ev(B,()=>{for(const n of G.story.cur.data.list||[]){G.game.remoteHit(n.id,999);G.net.hit(n.id,999);}});await sync(3);await ev(A,()=>{for(const n of G.story.cur&&G.story.cur.data.list||[])G.game.remoteHit(n.id,999);G.game.P.hp=100;});await run(A,30*11);}
  else if(s.t==='heat'){await sleep(500);}
  else if(s.t==='escape'){await sync(3);await ev(A,()=>G.game.setWanted(0));await ev(B,()=>G.game.setWanted(0));}
  else{check('type inconnu',false,s.t);break;}
  await sync(6);}
 await talk(A);await talk(B);await sync(3);
 const fin=[await ev(A,()=>G.save.money),await ev(B,()=>G.save.money)];check('terminée et payée aux deux',!await etat(A)&&!await etat(B)&&fin[0]>argent[0]&&fin[1]>argent[1],fin.map((m,i)=>'+'+(m-argent[i])).join(' / '));}
check('aucune erreur',!errs.length,errs.slice(0,5).join('\n'));console.log(rate?rate+' ECHEC(S)':'TOUT PASSE');await b.close();process.exit(rate?1:0);})();

/* fait avancer l'étape en cours, quelle que soit la mission */
const PILOTE=`window.etape=async(c,m,choix,fins,log)=>{const g=G.game,S=G.story,P=g.P,s=c.s,d=c.data,PL=G.world.PLACES;const tick=n=>{for(let i=0;i<n;i++)G.debug.step(1/30);},sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const talk=async()=>{for(let i=0;i<60;i++){const dl=document.querySelector('#dlg');if(dl.classList.contains('off'))return;const bs=[...dl.querySelectorAll('.ch button')];if(bs.length)bs[Math.min(choix,bs.length-1)].click();else dl.click();await sleep(5);}};
 const at=s.at?(typeof s.at==='string'?[PL[s.at].x,PL[s.at].z]:s.at):null;P.hp=100;
    if(s.t==='go'){if(s.passager&&!P.car)g.enterCar(g.addCar('puce',at[0],at[1],0,{owned:true}));if(s.veh==='mission'){if(P.car!==c.missionCar){log.push(m.id+': pas dans la voiture de mission');log.push('STOP');return;}}else if(s.veh&&!P.car){g.enterCar(g.addCar('puce',at[0],at[1],0,{owned:true}));}if(P.car){P.car.x=at[0];P.car.z=at[1];P.car.vx=P.car.vz=0;}else g.tp(at[0],at[1]);tick(3);}
    else if(s.t==='talk'){if(at){if(P.car)g.exitCar(true);g.tp(at[0],at[1]);tick(2);const a=S.context().find(a=>a.label==='Parler');if(!a){log.push(m.id+': pas de bouton Parler');log.push('STOP');return;}a.run();}else tick(2);await sleep(10);
      if(s.choice&&s.choice.key==='end'){for(let i=0;i<40;i++){const bs=document.querySelectorAll('#dlg .ch button');if(bs.length){bs[fins].click();break;}document.querySelector('#dlg').click();await sleep(5);}}else await talk();await sleep(10);}
    else if(s.t==='embarque'){if(!P.car){g.enterCar(g.addCar('puce',P.x+3,P.z,0,{owned:true}));}tick(3);}
    /* les murs sont vraiment franchis : face à l'obstacle, bouton Sauter */
    else if(s.t==='franchir'){if(P.car)g.exitCar(true);const i=s.types.findIndex((t,k)=>!d.vu[k]);if(i>=0){const u={saut:-8,passe:-13,escalade:-18.5}[s.types[i]],q=G.rue.P(u+1,7);g.tp(q[0],q[1]);{const o=G.rue.P(0,0),f=G.rue.P(1,0);P.ang=Math.atan2(o[0]-f[0],o[1]-f[1]);}g.input.mx=g.input.my=0;g.input.jump=true;tick(100);if(!d.vu[i]){log.push(m.id+': obstacle '+s.types[i]+' pas franchi');log.push('STOP');return;}}tick(100);}
    else if(s.t==='deux'){if(P.car)g.exitCar(true);const i=d.fait[0]?1:0,q=d.pts[i];g.tp(q[0],q[1]);tick(Math.ceil(s.time*30)+4);}
    else if(s.t==='pick'){const it=d.items.find(i=>!i.got);if(P.car){P.car.x=it.x;P.car.z=it.z;}else g.tp(it.x,it.z);tick(2);}
    else if(s.t==='chicken'){if(P.car)g.exitCar(true);g.tp(d.n.x,d.n.z);tick(2);}
    else if(s.t==='follow'){if(!P.car){g.enterCar(g.addCar('puce',d.c.x-20,d.c.z,0,{owned:true}));}const trace=[];for(let k=0;k<30*240&&S.cur&&S.cur.s===s;k++){const dc=d.c,l=trace[trace.length-1];if(!l||Math.hypot(l[0]-dc.x,l[1]-dc.z)>1)trace.push([dc.x,dc.z]);let i=trace.length-1,L=0;while(i>0&&L<26){L+=Math.hypot(trace[i][0]-trace[i-1][0],trace[i][1]-trace[i-1][1]);i--;}const q=L<26?[dc.x-Math.sin(dc.ang)*24,dc.z-Math.cos(dc.ang)*24]:trace[i];if(!P.car)g.enterCar(g.addCar('puce',q[0],q[1],0,{owned:true}));if(G.world.isWater(q[0],q[1])){q[0]=dc.x;q[1]=dc.z;}P.car.x=q[0];P.car.z=q[1];P.car.vx=P.car.vz=0;G.debug.step(1/30);}if(S.cur&&S.cur.s===s){log.push(m.id+': filature jamais finie');log.push('STOP');return;}}
    else if(s.t==='chase'){S.emit('ram',d.c);tick(3);}
    else if(s.t==='fight'){if(P.car)g.exitCar(true);for(const n of d.list)g.remoteHit(n.id,999);tick(3);}
    else if(s.t==='spy'){if(P.car)g.exitCar(true);for(const gg of d.guards){gg.n.x=2000;}g.tp(at[0],at[1]);tick(30);}
    else if(s.t==='hold'){if(P.car)g.exitCar(true);g.tp(at[0],at[1]);if(d.list)for(const n of d.list)g.remoteHit(n.id,999);tick(30);}
    else if(s.t==='park'){if(P.car)g.exitCar(true);g.addCar('puce',at[0],at[1],0,{owned:true});tick(5);}
    else if(s.t==='pickup'){if(!P.car)g.enterCar(g.addCar('puce',at[0],at[1],0,{owned:true}));P.car.x=at[0];P.car.z=at[1];P.car.vx=P.car.vz=0;P.speed=0;tick(3);}
    else if(s.t==='steal'){g.enterCar(d.c);tick(3);}
    else if(s.t==='heat'){await sleep(400);tick(2);}
    else if(s.t==='escape'){g.setWanted(0);tick(2);}
    else{log.push('type inconnu '+s.t);log.push('STOP');return;}
};`;
require('./h.js')(async h=>{await h.play();await h.run(.5);/* pas de rendu : le test ne regarde que la logique, et swiftshader est très lent */const prepare=async()=>{await h.p.evaluate(()=>{G.render.frame=()=>{};});await h.p.addScriptTag({content:PILOTE});};await prepare();
 /* 2. toute l'histoire en pilotage automatique, avec les deux fins */
 const parcours=async(fin,choix)=>h.p.evaluate(async([fin,choix])=>{const g=G.game,S=G.story,P=g.P,log=[];const tick=n=>{for(let i=0;i<n;i++)G.debug.step(1/30);};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const talk=async()=>{for(let i=0;i<60;i++){const d=document.querySelector('#dlg');if(d.classList.contains('off'))return;const bs=[...d.querySelectorAll('.ch button')];if(bs.length)bs[Math.min(choix,bs.length-1)].click();else d.click();await sleep(5);}};
  const fins=fin==='expose'?0:1;S.abort();Object.assign(G.save,{story:0,flags:{},cp:{},active:'',money:30000,debt:3000,penal:0,ech:0,late:0,rep:0,milieu:0});
  for(let k=0;k<60;k++){const m=S.nextMain();if(!m)break;const before=G.save.story;g.setWanted(0);if(P.car)g.exitCar(true);await talk();S.start(m,{skip:true});await sleep(10);let guard=0,lastI=-1;
   while(S.cur&&guard++<400){const c=S.cur,s=c.s,d=c.data,PL=G.world.PLACES;const at=s.at?(typeof s.at==='string'?[PL[s.at].x,PL[s.at].z]:s.at):null;g.P.hp=100;
    await window.etape(c,m,choix,fins,log);if(log.length&&log[log.length-1]==='STOP'){log.pop();break;}
    if(c.i!==lastI){lastI=c.i;guard=0;}}
   await sleep(20);await talk();await sleep(20);
   if(G.save.story<=before){log.push(m.id+' BLOQUÉE à l’étape '+(S.cur?S.cur.i+' '+S.cur.s.t:'(ratée)'));S.abort();break;}else log.push(m.id);}
  return{fin,log:log.join(' '),reste:S.nextMain()?S.nextMain().id:'rien',flags:JSON.stringify(G.save.flags),money:G.save.money,debt:G.save.debt};},[fin,choix]);
 console.log(JSON.stringify(await parcours('expose',0)));
 console.log(JSON.stringify(await parcours('take',1)));
 /* reprises : échec au casse après les 300 €, puis rechargement de la page */
 const cp=await h.p.evaluate(async()=>{const S=G.story,g=G.game,sleep=ms=>new Promise(r=>setTimeout(r,ms));S.abort();const i=S.MAIN.findIndex(m=>m.id==='casse');Object.assign(G.save,{story:i,flags:{heist:'soft'},cp:{},active:'',money:1000,debt:5000});
  G.save.cp.casse={i:2,x:762,z:410};S.start(S.MAIN[i],{skip:true});await sleep(10);S.emit('fail','test');await sleep(50);const apres={cur:!!S.cur,cp:G.save.cp.casse.i,argent:G.save.money};await sleep(2800);for(let k=0;k<30;k++){const b=document.querySelector('#dlg .ch button');if(b){b.click();break;}document.querySelector('#dlg').click();await sleep(10);}await sleep(30);
  G.game.setWanted(0);for(let k=0;k<30;k++)G.debug.step(1/30);G.persist();return{apres,repris:S.cur&&S.cur.m.id+' étape '+S.cur.i,argent:G.save.money,actif:G.save.active};});
 console.log('reprise après échec:',JSON.stringify(cp));
 await h.p.reload();await h.p.waitForSelector('#title:not(.off)',{timeout:200000});await h.play();await prepare();await h.run(1);
 console.log('après rechargement:',await h.p.evaluate(()=>G.story.cur?G.story.cur.m.id+' étape '+G.story.cur.i:'aucune mission'));
 await h.p.evaluate(()=>G.story.abort());
 /* 3. boulots */
 const jobs=await h.p.evaluate(async()=>{const g=G.game,S=G.story,out=[];const sleep=ms=>new Promise(r=>setTimeout(r,ms));for(const id in S.JOBS){try{for(let k=0;k<4;k++){if(g.P.car)g.exitCar(true);S.startJob(id);for(let i=0;i<60;i++)G.debug.step(1/30);await sleep(5);const n=S.cur?S.cur.m.steps.length:0;S.abort();g.setWanted(0);}out.push(id+' ok');}catch(e){out.push(id+' ERREUR '+e.message);}}return out;});
 console.log(jobs.join(', '));
 /* toutes les missions d'équipe, en solo, jouées étape par étape (les dialogues sont touchés jusqu'au bout) */
 const ids=await h.p.evaluate(()=>G.story.TEAM.map(m=>m.id));
 for(const t of ids){console.log(t,await h.p.evaluate(async t=>{const S=G.story,g=G.game,sleep=ms=>new Promise(r=>setTimeout(r,ms)),log=[];const avant=G.save.money,talk=async()=>{for(let i=0;i<80;i++){const d=document.querySelector('#dlg');if(d.classList.contains('off'))return;const b=d.querySelector('.ch button');if(b)b.click();else d.click();await sleep(5);}};
   S.abort();g.setWanted(0);if(g.P.car)g.exitCar(true);await talk();await S.startTeam(t);let guard=0,lastI=-1,etapes=0;
   while(S.cur&&guard++<500){const c=S.cur;if(c.s.t==='talk'){for(let i=0;i<3;i++)G.debug.step(1/30);await sleep(10);await talk();await sleep(10);}else await window.etape(c,c.m,0,0,log);if(log.includes('STOP'))break;if(c.i!==lastI){lastI=c.i;guard=0;etapes++;}}
   await sleep(20);await talk();return S.cur?'BLOQUÉE étape '+S.cur.i+' '+S.cur.s.t+' '+log.join(' '):`terminée (${etapes} étapes, +${G.save.money-avant} €)`;},t));}
 /* défis du jour et de la semaine */
 console.log('défis:',await h.p.evaluate(()=>{const D=G.defis,s=G.save;let jour=new Date(2027,0,4,12).getTime();D.clock=()=>jour;s.dj=null;const a=D.duJour().map(q=>q.k),m0=s.money;for(const q of D.duJour())D.compte(q.k,q.n);const gagne=s.money-m0,t=s.dj.tampons;D.compte(D.duJour()[0].k,D.duJour()[0].n);const deux=s.money-m0;
  jour+=86400e3;const b=D.duJour().map(q=>q.k),neuf=Object.keys(s.dj.c).length;for(let i=0;i<8;i++){jour+=86400e3;for(const q of D.duJour())D.compte(q.k,q.n);}const sem=D.deSemaine();jour+=7*86400e3;D.compte(sem.k,0);const remis=!s.dj.paye.s&&Object.keys(s.dj.w).length<=1;D.clock=Date.now;
  G.ui.app('defi');const texte=document.querySelector('#pbody').textContent;G.ui.close();return{jour1:a,jour2:b,gagne,pasDeuxFois:deux===gagne,tampons:t,tamponsApres:s.dj.tampons,neufAuLendemain:neuf===0,semaineRemise:remis,panneau:texte.slice(0,160)};}));
 /* ancienne partie déjà terminée : le chapitre 7 s'ouvre, le jeu libre reste ouvert */
 console.log('ancienne partie finie:',await h.p.evaluate(()=>{const S=G.story;S.abort();const i=S.MAIN.findIndex(m=>m.id==='dede1');Object.assign(G.save,{story:i,flags:{end:'take'},cp:{},active:''});return{suite:S.nextMain().id,chapitre:S.chapter(),titre:S.CHAPTERS[S.chapter()],libre:G.histoireFinie()};}));
});

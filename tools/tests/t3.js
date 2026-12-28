require('./h.js')(async h=>{await h.play();await h.run(.5);
 /* 1. points atteignables */
 const bad=await h.p.evaluate(()=>{const W=G.world,out=[];const blocked=(x,z,n)=>{const q={x,z};W.collide(q,.35,0);if(Math.hypot(q.x-x,q.z-z)>.05)out.push(n+' dans un mur '+x.toFixed(0)+','+z.toFixed(0));};const wet=(x,z,n)=>{if(W.isWater(x,z))out.push(n+' dans l’eau '+x.toFixed(0)+','+z.toFixed(0));};
  for(const id in W.PLACES){const p=W.PLACES[id];blocked(p.x,p.z,'lieu '+id);wet(p.x,p.z,'lieu '+id);}
  for(const m of[...G.story.MAIN,...G.story.TEAM])for(const s of m.steps){const list=s.items||(Array.isArray(s.at)?[s.at]:[]).concat(s.from?[s.from]:[]).concat(s.to?[s.to]:[]);for(const[x,z]of list){blocked(x,z,m.id+':'+s.t);if(!['pick'].includes(s.t))wet(x,z,m.id+':'+s.t);}}
  for(const c of G.game.cars)if(c.kind==='parked'){const q={x:c.x,z:c.z};if(c.def.type!=='boat'){W.collide(q,1,0);if(Math.hypot(q.x-c.x,q.z-c.z)>.3)out.push('garé dans un mur '+c.def.id+' '+c.x.toFixed(0)+','+c.z.toFixed(0));wet(c.x,c.z,'garé '+c.def.id);}else if(!W.isWater(c.x,c.z))out.push('bateau à sec '+c.x.toFixed(0)+','+c.z.toFixed(0));}
  for(const l of W.ladders){const q={x:l.x,z:l.z};W.collide(q,.3,0);if(Math.hypot(q.x-l.x,q.z-l.z)>.4)out.push('échelle bouchée '+l.x.toFixed(0)+','+l.z.toFixed(0));}
  return out;});
 console.log('ATTEIGNABLE:',bad.join(' ; ')||'ok');
 /* 2. toute l'histoire en pilotage automatique */
 const res=await h.p.evaluate(async()=>{const g=G.game,S=G.story,P=g.P,log=[];const tick=(n)=>{for(let i=0;i<n;i++)G.debug.step(1/30);};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const talk=async()=>{for(let i=0;i<40;i++){const d=document.querySelector('#dlg');if(d.classList.contains('off'))return;const b=d.querySelector('.ch button');if(b)b.click();else d.click();await sleep(5);}};
  G.save.money=20000;G.save.debt=3000;
  for(const m of S.MAIN){const before=G.save.story;g.setWanted(0);if(P.car)g.exitCar(true);S.start(m,{skip:true});await sleep(10);let guard=0,lastI=-1;
   while(S.cur&&guard++<400){const c=S.cur,s=c.s,d=c.data,PL=G.world.PLACES;const at=s.at?(typeof s.at==='string'?[PL[s.at].x,PL[s.at].z]:s.at):null;g.P.hp=100;
    if(s.t==='go'){if(s.veh&&!P.car){const car=g.addCar('puce',at[0],at[1],0,{owned:true});g.enterCar(car);}if(P.car){P.car.x=at[0];P.car.z=at[1];P.car.vx=P.car.vz=0;}else g.tp(at[0],at[1]);if(c.i>0&&!P.car)g.setWanted(0);tick(3);}
    else if(s.t==='talk'){if(at){if(P.car)g.exitCar(true);g.tp(at[0],at[1]);tick(2);const a=S.context().find(a=>a.label==='Parler');if(!a){log.push(m.id+': pas de bouton Parler');break;}a.run();}else tick(2);await sleep(10);await talk();await sleep(10);}
    else if(s.t==='pick'){const it=d.items.find(i=>!i.got);if(P.car){P.car.x=it.x;P.car.z=it.z;}else g.tp(it.x,it.z);tick(2);}
    else if(s.t==='chicken'){if(P.car)g.exitCar(true);g.tp(d.n.x,d.n.z);tick(2);}
    else if(s.t==='follow'){if(!P.car){const car=g.addCar('puce',d.c.x-20,d.c.z,0,{owned:true});g.enterCar(car);}for(let k=0;k<30*120&&S.cur&&S.cur.s===s;k++){P.car.x=d.c.x-Math.sin(d.c.ang)*24;P.car.z=d.c.z-Math.cos(d.c.ang)*24;P.car.vx=P.car.vz=0;G.debug.step(1/30);}if(S.cur&&S.cur.s===s){log.push(m.id+': filature jamais finie, reste '+d.path.length);break;}}
    else if(s.t==='chase'){S.emit('ram',d.c);tick(3);}
    else if(s.t==='fight'){if(P.car)g.exitCar(true);for(const n of d.list)g.remoteHit(n.id,999);tick(3);}
    else if(s.t==='spy'){if(P.car)g.exitCar(true);for(const gg of d.guards){gg.n.x=2000;}g.tp(at[0],at[1]);tick(30);}
    else if(s.t==='hold'){if(P.car)g.exitCar(true);g.tp(at[0],at[1]);tick(30);}
    else if(s.t==='park'){if(P.car)g.exitCar(true);g.addCar('puce',at[0],at[1],0,{owned:true});tick(5);}
    else if(s.t==='steal'){g.enterCar(d.c);tick(3);}
    else if(s.t==='heat'){await sleep(400);tick(2);}
    else if(s.t==='escape'){g.setWanted(0);tick(2);}
    else{log.push('type inconnu '+s.t);break;}
    if(c.i!==lastI){lastI=c.i;guard=0;}}
   await sleep(20);await talk();await sleep(20);
   if(G.save.story!==before+1){log.push(m.id+' BLOQUÉE à l’étape '+(S.cur?S.cur.i+' '+S.cur.s.t:'(ratée)'));S.abort();break;}else log.push(m.id+' ok');}
  return{log,money:G.save.money,flags:G.save.flags,story:G.save.story,debt:G.save.debt};});
 console.log(JSON.stringify(res));
 /* 3. boulots */
 const jobs=await h.p.evaluate(async()=>{const g=G.game,S=G.story,out=[];const sleep=ms=>new Promise(r=>setTimeout(r,ms));for(const id in S.JOBS){try{for(let k=0;k<4;k++){if(g.P.car)g.exitCar(true);S.startJob(id);for(let i=0;i<60;i++)G.debug.step(1/30);await sleep(5);const n=S.cur?S.cur.m.steps.length:0;S.abort();g.setWanted(0);}out.push(id+' ok');}catch(e){out.push(id+' ERREUR '+e.message);}}return out;});
 console.log(jobs.join(', '));
 for(const t of['t_entrepot','t_banque','t_caisses']){await h.p.evaluate(t=>{G.story.startTeam(t,true);},t);await h.run(1);await h.p.evaluate(()=>{const n=G.story.cur.m.steps.length;G.story.syncStep(n);});await h.run(.5);console.log(t,await h.p.evaluate(()=>G.story.cur?'reste en cours':'terminée'));}
});

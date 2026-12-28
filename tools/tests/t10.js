require('./h.js')(async h=>{await h.play();await h.run(.5);const p=h.p;const ev=(f,a)=>p.evaluate(f,a);
 /* première mission avec les vrais boutons */
 await ev(()=>{const n=G.game.peds.find(n=>n.pid==='zo');G.game.tp(n.x+1.5,n.z);});await h.run(.4);console.log('bouton:',await p.textContent('#bAct'));await p.tap('#bAct');
 for(let i=0;i<10;i++){await p.click('#dlg',{timeout:800}).catch(()=>{});await p.waitForTimeout(120);}await h.run(.3);
 console.log('mission:',await ev(()=>G.story.cur&&G.story.cur.m.title),'| objectif:',await p.textContent('#obj'));
 /* jouer la poursuite au volant, sans téléportation : la voiture prêtée suit Varga */
 await ev(()=>{G.story.abort();const m=G.story.MAIN.find(m=>m.id==='traitre');G.save.story=G.story.MAIN.indexOf(m);G.game.tp(660,540);G.story.start(m,{skip:true});});await h.run(1);
 console.log('voiture prêtée à',await ev(()=>Math.round(Math.min(...G.game.cars.filter(c=>c.free&&c.def.id==='ampere').map(c=>Math.hypot(c.x-G.game.P.x,c.z-G.game.P.z)))))+' m');
 const r=await ev(()=>{const g=G.game,P=g.P;g.enterCar(g.cars.find(c=>c.free&&c.def.id==='ampere'));let t=0,path=[],re=0;const d=G.story.cur.data;
  for(;t<240*30&&G.story.cur&&G.story.cur.s.t==='chase';t++){const c=P.car,v=d.c;P.hp=100;if(!c)break;const dd=Math.hypot(v.x-c.x,v.z-c.z);
   if(--re<=0||!path.length){re=30;path=g.roadPath(c,v.x,v.z);}while(path.length>1&&Math.hypot(path[0].x-c.x,path[0].z-c.z)<2)path.shift();const bx=c.x,bz=c.z;if(dd<20){g.rail(c,v.x,v.z,24,1/30);}else g.rail(c,path[0].x,path[0].z,22,1/30);c.vx=c.vz=0;if(dd<5&&!(t%45))G.story.emit('ram',v);
   g.input.gas=1;g.input.brake=0;g.setWanted(0);G.debug.step(1/30);if(t%150===0)(window.__log=window.__log||[]).push(Math.round(c.x)+','+Math.round(c.z)+'>'+Math.round(v.x)+','+Math.round(v.z)+'['+path.slice(0,3).map(n=>Math.round(n.x)+':'+Math.round(n.z)).join(' ')+']');}
  return{trace:(window.__log||[]).join(' '),banniere:document.querySelector('#banner').textContent,dist:Math.round(Math.hypot(d.c.x-P.x,d.c.z-P.z)),eau:G.world.isWater(P.x,P.z),secondes:Math.round(t/30),etape:G.story.cur?G.story.cur.s.t:'-',hits:d.hits};});
 console.log('poursuite:',JSON.stringify(r));
 await ev(()=>{G.story.abort();G.game.exitCar(true);G.save.money=60000;G.game.tp(G.world.PLACES.lot.x,G.world.PLACES.lot.z);G.ui.openPlace('lot');});await p.locator('#pbody .btn',{hasText:'Ouvrir'}).first().tap();await p.fill('#askIn','Chez Sam');await p.tap('#askOk');console.log('commerce:',await ev(()=>JSON.stringify(G.save.own)));
});

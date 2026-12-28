require('./h.js')(async h=>{await h.play();await h.run(.5);const p=h.p,ev=(f,a)=>p.evaluate(f,a);
 const R=async(n,f)=>console.log(n,JSON.stringify(await ev(f)));
 await R('foule',()=>{const g=G.game;g.tp(700,540);for(const n of[...g.peds])g.removePed(n);const seen={};for(let i=0;i<40;i++)g.spawnCivil(true);for(let i=0;i<40*30;i++){G.debug.step(1/30);if(i%15===0)for(const n of g.peds){if(n.role!=='civil')continue;const k=n.state==='pause'?'pause:'+n.pose:n.state;seen[k]=(seen[k]||0)+1;if(n.ch.style==='phone'&&n.state==='walk')seen.marcheTel=(seen.marcheTel||0)+1;}}return seen;});
 await R('bagarre_temoins',()=>{const g=G.game,P=g.P;g.setWanted(0);for(const n of[...g.peds])g.removePed(n);for(const c of[...g.cars])g.removeCar(c);g.tp(700,540);
   const v=g.addPed(701.1,540,{role:'civil',state:'stand',hp:14});const w=[];for(let i=0;i<14;i++){const n=g.addPed(697+i*.6,534+(i%3),{role:'civil',state:'stand'});n.rect=null;w.push(n);}P.ang=Math.PI/2;P.cool=0;g.attack();for(let i=0;i<20;i++)G.debug.step(1/30);
   const r={victime:v.state,temoins:{}};for(const n of w){const k=n.state==='pause'?n.pose:n.state;r.temoins[k]=(r.temoins[k]||0)+1;}window.__v=v;return r;});
 await R('releve',()=>{const g=G.game,v=__v;const log=[v.state];for(let s=0;s<14;s++){for(let i=0;i<30;i++)G.debug.step(1/30);if(log[log.length-1]!==v.state)log.push(v.state+'@'+(s+1)+'s');}return{log,present:g.peds.includes(v),pv:v.hp};});
 await R('coup_de_feu',()=>{const g=G.game;g.setWanted(0);for(const n of[...g.peds])g.removePed(n);g.tp(700,540);const w=[];for(let i=0;i<12;i++){w.push(g.addPed(695+i,534,{role:'civil',state:'stand'}));}g.scare(700,540,35,'gun');const r={};for(const n of w)r[n.state]=(r[n.state]||0)+1;return r;});
 await R('esquive',()=>{const g=G.game;g.setWanted(0);for(const n of[...g.peds])g.removePed(n);for(const c of[...g.cars])g.removeCar(c);g.tp(640,520);let dodge=0,flee=0,hit=0;
   for(let k=0;k<20;k++){const n=g.addPed(700,540,{role:'civil',state:'stand'});const c=g.addCar('puce',690,540,Math.PI/2,{kind:'mission'});c.speed=14;const drive=G.story.drive;G.story.drive=(cc,dt)=>{cc.x+=14*dt;};for(let i=0;i<45;i++){G.debug.step(1/30);if(n.ch.act&&n.ch.act.name==='dodge'){dodge++;break;}if(n.state==='flee'){flee++;break;}}G.story.drive=drive;g.removePed(n);g.removeCar(c);}return{bond:dodge,fuite:flee,sur:20};});
 await R('policier',()=>{const g=G.game;g.setWanted(0);for(const n of[...g.peds])g.removePed(n);g.tp(700,540);g.crime(10,'Test',false);const c=g.addPed(706,540,{role:'cop',state:'search',speed:5.6,hp:90});c.ang=-Math.PI/2;let pointe=false;for(let i=0;i<90;i++){G.debug.step(1/30);if(c.ch.act&&c.ch.act.name==='point')pointe=true;}let mains=false;for(let i=0;i<200&&g.state.wanted;i++){G.debug.step(1/30);if(Math.abs(g.me.armL.rotation.x+2.9)<.4)mains=true;}return{pointe,mainsEnLair:mains,arrete:!g.state.wanted};});
 /* menu Gestes au doigt */
 await ev(()=>{const g=G.game;g.setWanted(0);for(const n of[...g.peds])g.removePed(n);for(const c of[...g.cars])g.removeCar(c);g.tp(700,540);g.P.hp=100;document.querySelector('#hud').style.display='';});
 await p.waitForTimeout(3600);
 await p.tap('#bPhone');await p.waitForTimeout(300);await p.getByText('Gestes').tap();await p.waitForTimeout(300);await h.shot('m_gestes');await p.getByText('Danser').tap();await p.waitForTimeout(200);
 await R('danse',()=>{const g=G.game;for(let i=0;i<45;i++)G.debug.step(1/30);const e=g.P.emote;G.debug.render();return{emote:e,brasG:+g.me.armL.rotation.x.toFixed(2)};});
 await h.shot('m_danse');
 await R('arret',()=>{const g=G.game;g.input.jump=true;for(let i=0;i<40;i++)G.debug.step(1/30);return{emote:g.P.emote};});
 /* dialogue : les personnages bougent pendant que le jeu est en pause */
 await ev(()=>{G.ui.dialog([{who:'zo',text:'Alors, ce boulot ?'},{who:'moi',text:'Tranquille.'}]);window.__a=[G.game.me.armR.rotation.x];});
 await p.waitForTimeout(1500);await p.tap('#dlg');await p.tap('#dlg');await p.waitForTimeout(1200);
 await R('dialogue',()=>({parle:G.ui.speaker,brasBouge:+Math.abs(G.game.me.armR.rotation.x-__a[0]).toFixed(2)}));
});

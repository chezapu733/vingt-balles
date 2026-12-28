require('./h.js')(async h=>{await h.play();await h.run(.5);const p=h.p;const ev=(f,a)=>p.evaluate(f,a);
 await p.tap('#bPhone');await p.waitForTimeout(300);await h.shot('m_phone');
 for(const id of['msg','jobs','bank','immo','gar','rec','set','obj']){await ev(id=>G.ui.app(id),id);await p.waitForTimeout(80);if(id==='msg')await h.shot('n_msg');}
 await ev(()=>G.ui.app('map'));await p.waitForTimeout(300);await h.shot('o_map');
 await ev(()=>G.ui.app('net'));await p.waitForTimeout(100);await h.shot('o2_net');
 for(const id of['concess','armurerie','chezzo','studio','lot','police','qg','kebab','marina','epicerie','dart','basket','kart','hopital']){await ev(id=>G.ui.openPlace(id),id);await p.waitForTimeout(40);if(id==='concess')await h.shot('p_concess');if(id==='chezzo'){await p.locator('#pbody .btn',{hasText:'Me changer'}).tap();await h.run(.2);await h.shot('q_look');}}
 /* achat */
 await ev(()=>{G.save.money=5000;G.ui.openPlace('armurerie');});await p.locator('#pbody .btn',{hasText:'80 €'}).tap();console.log('achat batte:',await ev(()=>G.save.weapons.join(',')+' argent '+G.save.money));
 await ev(()=>G.ui.openPlace('studio'));await p.locator('#pbody .btn',{hasText:'Acheter'}).tap();console.log('studio:',await ev(()=>JSON.stringify(G.save.homes)+' revenu '+G.story.income()));
 /* mini-jeux */
 await ev(()=>{G.ui.close();G.ui.openPlace('basket');});await p.locator('#pbody .btn',{hasText:'Jouer'}).tap();await p.waitForTimeout(600);await h.shot('r_basket');await p.tap('#mgx');await p.waitForTimeout(1200);
 await ev(()=>G.ui.openPlace('dart'));await p.locator('#pbody .btn',{hasText:'Jouer'}).tap();await p.waitForTimeout(500);await h.shot('s_dart');for(let i=0;i<3;i++){await p.tap('#mgc');await p.waitForTimeout(150);}await p.waitForTimeout(2200);console.log('après fléchettes: mg caché',await ev(()=>document.querySelector('#mg').classList.contains('off')),'argent',await ev(()=>G.save.money),'pause',await ev(()=>G.game.state.paused));
 /* karting */
 await ev(()=>{G.game.tp(G.world.PLACES.kart.x,G.world.PLACES.kart.z);G.ui.openPlace('kart');});await p.locator('#pbody .btn',{hasText:'Démarrer'}).tap();await h.run(3.5);await h.shot('t_kart');
 await ev(()=>{const t=G.world.PLACES.kart.track;window.__f=()=>{const c=G.game.P.car;if(!c)return;const a=Math.atan2(c.z-t.cz,c.x-t.cx),b=Math.atan2((c.z-t.cz)/t.rz,(c.x-t.cx)/t.rx)-.45,tx=t.cx+Math.cos(b)*t.rx,tz=t.cz+Math.sin(b)*t.rz;let d=Math.atan2(tx-c.x,tz-c.z)-c.ang;while(d>Math.PI)d-=6.283;while(d<-Math.PI)d+=6.283;G.game.input.gas=Math.abs(c.speed)<14?1:0;G.game.input.right=d<-.08?1:0;G.game.input.left=d>.08?1:0;};});
 for(let k=0;k<40;k++){await ev(()=>{for(let i=0;i<30;i++){window.__f&&window.__f();G.debug.step(1/30);}});if(await ev(()=>!G.game.P.car))break;}
 console.log('karting:',await ev(()=>JSON.stringify(G.save.best)+' '+document.querySelector('#banner').textContent));
 /* sauvegarde */
 await h.run(6);await p.reload();await p.waitForSelector('#title:not(.off)',{timeout:60000});console.log('rechargé:',await ev(()=>({bouton:document.querySelector('#tplay').textContent,armes:G.save.weapons,homes:Object.keys(G.save.homes)})));
});

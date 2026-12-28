require('./h.js')(async h=>{await h.play();await h.run(.5);const p=h.p;const ev=(f,a)=>p.evaluate(f,a);
 /* marche au joystick (vrai toucher) */
 const before=await ev(()=>[G.game.P.x,G.game.P.z]);
 const cdp=await p.context().newCDPSession(p);const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((q,i)=>({x:q[0],y:q[1],id:q[2]||1}))});
 await touch('touchStart',[[100,290]]);await touch('touchMove',[[100,220]]);await h.run(1.5);await touch('touchEnd',[]);
 const after=await ev(()=>[G.game.P.x,G.game.P.z,G.game.input.my]);console.log('joystick: déplacement',Math.hypot(after[0]-before[0],after[1]-before[1]).toFixed(1),'m, relâché my=',after[2]);
 /* saut */
 await p.tap('#bJump');await h.run(.25);console.log('saut y=',await ev(()=>G.game.P.y.toFixed(2)));await h.run(1);
 /* conduite */
 await ev(()=>{const g=G.game;g.tp(520,700);g.P.ang=Math.PI;const c=g.addCar('fauve',520,690,Math.PI,{owned:true});g.enterCar(c);});await h.run(.3);
 const gas=await p.locator('#bGas').boundingBox();await touch('touchStart',[[gas.x+40,gas.y+40]]);await h.run(3);
 console.log('voiture:',await ev(()=>({kmh:Math.round(G.game.P.car.speed*3.6),z:Math.round(G.game.P.car.z),gas:G.game.input.gas})));await h.shot('i_conduite');
 const R=await p.locator('#bR').boundingBox();const a0=await ev(()=>G.game.P.car.ang);await touch('touchStart',[[gas.x+40,gas.y+40,1],[R.x+40,R.y+40,2]]);await h.run(.5);const a1=await ev(()=>G.game.P.car.ang);console.log('virage droite, delta angle',(a1-a0).toFixed(2),'(négatif = droite)');await touch('touchEnd',[]);
 /* inclinaison */
 await ev(()=>{const fire=(b,g)=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:b,gamma:g,alpha:0}));Object.defineProperty(screen.orientation,'angle',{get:()=>90,configurable:true});for(let i=0;i<20;i++)fire(20,-45);});await h.run(.5);
 console.log('inclinaison:',await ev(()=>({steer:+G.game.input.steer.toFixed(2),fleches:!document.querySelector('#bL').classList.contains('off')})));
 /* police */
 await ev(()=>{const g=G.game;g.exitCar(true);g.tp(700,540);g.setWanted(3);});await h.run(10,'G.game.P.hp=100');
 console.log('police:',await ev(()=>({stars:G.game.state.wanted,voitures:G.game.cars.filter(c=>c.kind==='police').length,agents:G.game.peds.filter(n=>n.role==='cop').length,dmin:Math.round(Math.min(...G.game.cars.filter(c=>c.kind==='police').map(c=>Math.hypot(c.x-G.game.P.x,c.z-G.game.P.z))))})));await h.shot('j_police');
 await h.run(8);console.log('après 8 s immobile:',await ev(()=>({stars:G.game.state.wanted,x:Math.round(G.game.P.x),z:Math.round(G.game.P.z),money:G.save.money,casier:G.save.record,hp:Math.round(G.game.P.hp),mort:G.game.P.dead})));await p.waitForTimeout(2200);await h.run(1);
 /* combat */
 await ev(()=>{const g=G.game;g.setWanted(0);g.tp(700,540);g.P.hp=100;const n=g.addPed(701.5,540,{role:'enemy',state:'stand',hp:40});n.id='test';window.__n=n;g.P.ang=Math.PI/2;});await h.run(.3);
 console.log('bouton attaque visible:',await p.isVisible('#bHit'));for(let i=0;i<4;i++){await ev(()=>G.game.attack());await h.run(.5);}console.log('ennemi:',await ev(()=>window.__n.state+' hp='+window.__n.hp));
 /* nage et grimpe */
 await ev(()=>{const g=G.game;g.tp(600,724);g.P.ang=0;g.cam.yaw=0;g.input.my=-1;});await h.run(3);console.log('nage:',await ev(()=>({y:+G.game.P.y.toFixed(2),eau:G.world.isWater(G.game.P.x,G.game.P.z),z:Math.round(G.game.P.z)})));await h.shot('k_nage');
 await h.run(14);console.log('sortie de l’eau:',await ev(()=>({y:+G.game.P.y.toFixed(2),z:Math.round(G.game.P.z)})));
 await ev(()=>{const g=G.game;g.input.my=0;const l=G.world.ladders[3];g.tp(l.x,l.z);window.__l=l;});await h.run(.3);await p.tap('#bAct');await h.run(6);console.log('échelle: y=',await ev(()=>G.game.P.y.toFixed(1)),'toit=',await ev(()=>window.__l.top.toFixed(1)));await h.shot('l_toit');
});

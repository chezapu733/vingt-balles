require('./h.js')(async h=>{await h.play();await h.run(.5);const p=h.p;const ev=(f,a)=>p.evaluate(f,a);
 /* bande d'images des coups, vue de côté */
 await ev(()=>{const g=G.game;g.tp(700,540);for(const n of[...g.peds])g.removePed(n);for(const c of[...g.cars])if(Math.hypot(c.x-700,c.z-540)<60)g.removeCar(c);window.__n=g.addPed(701.4,540,{role:'enemy',state:'stand',hp:400,look:G.story.PEOPLE.rico.look});__n.ang=-Math.PI/2;__n.aggro=0;__n.keep=true;g.P.ang=Math.PI/2;g.P.hp=100;
   window.__cam=()=>{const c=g.camera;c.fov=42;c.updateProjectionMatrix();c.position.set(701.1,1.7,546.8);c.lookAt(701.2,.95,540);G.debug.render();};
   window.__shots=[];window.__grab=()=>{__cam();const src=G.debug.renderer.domElement,k=document.createElement('canvas');k.width=300;k.height=225;k.getContext('2d').drawImage(src,src.width/2-200,src.height/2-150,400,300,0,0,300,225);__shots.push(k);};});
 const res=await ev(()=>{const g=G.game,out=[];const P=g.P;document.querySelector('#hud').style.display='none';
  for(const mv of['jab','cross','hook','kick']){const n=__n;n.x=701.4;n.z=540;n.hp=400;n.state='stand';n.react=0;n.pend=0;n.cool=99;n.kx=n.kz=0;n.ang=-Math.PI/2;n.ch.stop();P.x=700;P.z=540;P.ang=Math.PI/2;P.cool=0;P.pending=null;P.comboAt=g.state.clock;P.combo=['jab','cross','hook','kick'].indexOf(mv)-1;if(mv==='jab')P.comboAt=-99;
   const hp=n.hp;g.attack();const dur={jab:.35,cross:.35,hook:.44,kick:.56}[mv];let f=0,hitAt=null;const marks=[0,.42,.55,.95];let m=0;for(let t=0;t<dur+.2;t+=1/60){G.debug.step(1/60);n.cool=99;if(hitAt===null&&n.hp<hp)hitAt=+t.toFixed(2);if(m<4&&t>=marks[m]*dur+(m>0?.04:0)){__grab();m++;}}
   while(m<4){__grab();m++;}out.push(mv+': touché à '+hitAt+'s, dégâts '+Math.round(hp-n.hp));}
  /* chute K.O. */
  const n=__n;n.x=701.4;n.z=540;n.hp=5;n.state='stand';n.ch.stop();n.react=0;P.x=700;P.ang=Math.PI/2;P.cool=0;P.comboAt=-99;g.attack();let s=0;for(const at of[.2,.45,.75,1.4]){while(s<at){G.debug.step(1/60);s+=1/60;}__grab();}out.push('ko: '+n.state);
  const big=document.createElement('canvas');big.width=1200;big.height=225*5;const x=big.getContext('2d');__shots.forEach((c,i)=>x.drawImage(c,(i%4)*300,Math.floor(i/4)*225));window.__sheet=big.toDataURL('image/png');return out;});
 console.log(res.join(' | '));require('fs').writeFileSync('x_coups.png',Buffer.from((await ev(()=>__sheet)).split(',')[1],'base64'));
});

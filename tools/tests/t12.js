require('./h.js')(async h=>{await h.play();await h.run(.5);const p=h.p;const ev=(f,a)=>p.evaluate(f,a);
 const step=`const run=s=>{for(let i=0;i<s*30;i++)G.debug.step(1/30);};const clean=()=>{const g=G.game;g.setWanted(0);for(const n of[...g.peds])g.removePed(n);for(const c of[...g.cars])g.removeCar(c);g.P.hp=100;g.P.dead=false;};`;
 await ev(s=>{window.__lib=s;},step);
 const R=async(name,body)=>console.log(name,JSON.stringify(await ev(b=>{eval(window.__lib.replace(/const /g,'var '));return eval('(()=>{'+b+'})()');},body)));
 /* 1. montée des étoiles : bagarre de rue */
 await R('etoiles',`clean();const g=G.game,P=g.P;g.tp(700,540);const log=[];
  const hit=(k)=>{const n=g.addPed(P.x+1.1,P.z,{role:'civil',state:'stand',hp:200});n.keep=true;P.ang=Math.PI/2;for(let i=0;i<k;i++){n.x=P.x+1.1;n.z=P.z;n.state='stand';n.react=0;P.cool=0;g.attack();run(.6);log.push(Math.round(g.state.clock)+'s:'+g.state.wanted+'★('+g.state.points+')');}g.removePed(n);};
  hit(1);hit(3);hit(1);hit(1);hit(3);return log;`);
 /* 2. délit puis fouille : pas d'arrivée directe */
 await R('fouille',`clean();const g=G.game,P=g.P;g.tp(700,540);g.crime(10,'Test',false);const start={mode:g.state.mode,zone:Math.round(g.state.zone.r),cars:g.cars.filter(c=>c.kind==='police').length};
  run(3);const at3=g.cars.filter(c=>c.kind==='police').length;run(3);const pc=g.cars.filter(c=>c.kind==='police');const d6=pc.map(c=>Math.round(Math.hypot(c.x-P.x,c.z-P.z)));return{start,policeA3s:at3,policeA6s:pc.length,distances:d6,mode:g.state.mode};`);
 /* 3. on s'éloigne : on les sème */
 await R('fuite',`const g=G.game;g.tp(250,1200);let t=0;for(;t<60&&g.state.wanted;t+=1)run(1);return{semesEn:t,reste:g.state.wanted};`);
 /* 4. on reste planté sous le nez d'une voiture : repéré */
 await R('repere',`clean();const g=G.game,P=g.P;g.tp(700,540);g.crime(10,'Test',false);const c=g.addCar('ampere',712,540,-Math.PI/2,{kind:'police',color:'#f2f3f8',def:{police:true,vmax:40}});c.path=[];c.repath=0;run(.5);const a=g.state.mode;run(1.5);return{apres05s:a,apres2s:g.state.mode};`);
 /* 5. eau : nageur au milieu du canal, voitures et agents lancés vers lui */
 await R('eau',`clean();const g=G.game,P=g.P,W=G.world;const x=700,z=750;const res={canal:W.isWater(x,z),berge:W.isWater(x,722)};g.tp(x,z);P.y=-2.25;g.state.wanted=3;g.state.mode='chase';g.state.points=100;g.state.zone.x=x;g.state.zone.z=z;
  const cars=[];for(const[cx,cz,a]of[[700,715,0],[706,785,Math.PI],[692,716,0]]){const c=g.addCar('ampere',cx,cz,a,{kind:'police',color:'#fff',def:{police:true,vmax:40}});c.path=[];c.repath=0;cars.push(c);}
  const cops=[];for(const[cx,cz]of[[702,720],[697,781],[705,724]]){const n=g.addPed(cx,cz,{role:'cop',state:'chase',speed:5.6,hp:90,gun:false});cops.push(n);}
  let dansEau=0,sub=0;for(let i=0;i<20*30;i++){P.x=x;P.z=z;P.y=-2.25;g.state.mode='chase';g.state.lostSight=0;g.state.unseen=0;G.debug.step(1/30);for(const c of g.cars)if(c.kind==='police'&&W.isWater(c.x,c.z))dansEau++;for(const n of g.peds)if(n.role==='cop'&&W.isWater(n.x,n.z))dansEau++;}
  res.imagesDansEau=dansEau;res.agents=cops.map(n=>[Math.round(n.x),Math.round(n.z)]);res.voitures=cars.map(c=>[Math.round(c.x),Math.round(c.z)]);res.arrete=g.state.wanted===0;return res;`);
 /* 6. coup qui projette vers l'eau : le PNJ reste au bord */
 await R('recul',`clean();const g=G.game,P=g.P,W=G.world;let z=722;while(!W.isWater(700,z+.5))z+=.25;g.tp(700,z-1.6);const n=g.addPed(700,z-.5,{role:'enemy',state:'stand',hp:999});n.aggro=0;P.ang=0;P.cool=0;P.comboAt=-99;for(let i=0;i<4;i++){P.cool=0;g.attack();run(.7);}return{bord:z,pnj:+n.z.toFixed(2),mouille:W.isWater(n.x,n.z),joueurMouille:W.isWater(P.x,P.z)};`);
 /* 7. arrestation toujours possible sur la terre ferme */
 await R('arrestation',`clean();const g=G.game,P=g.P;g.tp(700,540);g.state.wanted=2;g.state.mode='chase';g.state.points=45;g.state.zone.x=700;g.state.zone.z=540;g.addPed(704,540,{role:'cop',state:'chase',speed:5.6,hp:90});let t=0;for(;t<15&&g.state.wanted;t+=.5)run(.5);return{arreteEn:t,x:Math.round(P.x),z:Math.round(P.z)};`);
 /* capture du HUD en fouille */
 await ev(()=>{const g=G.game;g.tp(700,540);g.setWanted(0);g.crime(10,'Vol de véhicule',false);for(let i=0;i<60;i++)G.debug.step(1/30);document.querySelector('#hud').style.display='';G.debug.render();});
 await p.waitForTimeout(600);await h.shot('hud_fouille');
});

require('./h.js')(async h=>{await h.play();await h.run(.3);const p=h.p,ev=(f,a)=>p.evaluate(f,a);
 const info=await ev(()=>{const g=G.game;g.tp(700,540);for(const n of[...g.peds])g.removePed(n);for(const c of[...g.cars])g.removeCar(c);
   g.addCar('ampere',696,548,2.4,{color:'#f2f3f8',def:{police:true}});g.addCar('ampere',704,548,-2.4,{color:'#ffcc00',def:{taxi:true}});const c=g.addCar('fauve',700,540,0,{kind:'parked',owned:true});g.enterCar(c);g.cam.yaw=0;
   for(let i=0;i<20;i++){g.input.steer=1;g.input.gas=1;G.debug.step(1/30);}const w=g.P.car.v.wheels;const r={braquage:+w.find(q=>q.front).pivot.rotation.y.toFixed(2),rotation:+w[0].spin.rotation.x.toFixed(2),arriere:w.find(q=>!q.front).pivot.rotation.y};g.input.steer=0;g.input.gas=0;g.P.car.speed=0;
   const cam=g.camera;g.state.paused=true;cam.fov=45;cam.updateProjectionMatrix();cam.position.set(g.P.x+1,3.2,g.P.z-7);cam.lookAt(g.P.x,1,g.P.z+4);G.debug.render();return r;});
 console.log('roues',JSON.stringify(info));await h.shot('y_police');
 await ev(()=>{const g=G.game;g.state.paused=false;g.state.time=23;g.exitCar(true);for(const c of[...g.cars])g.removeCar(c);g.tp(660,500);g.addCar('raijin',660,492,2.4,{});g.addCar('ampere',664,486,.8,{});g.cam.yaw=Math.PI;g.cam.pitch=.3;for(let i=0;i<30;i++){G.debug.step(1/30);}G.debug.render();});await h.shot('y_nuit');
 console.log('charge',JSON.stringify(await ev(()=>{const g=G.game,R=G.debug.renderer;g.state.time=13;g.tp(660,540);for(let i=0;i<14;i++)g.spawnTraffic(true);for(let i=0;i<60;i++)G.debug.step(1/30);G.debug.render();return{voitures:g.cars.length,appels:R.info.render.calls,triangles:R.info.render.triangles};})));
});

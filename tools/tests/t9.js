require('./h.js')(async h=>{await h.play();await h.run(.5);const p=h.p;const ev=(f,a)=>p.evaluate(f,a);
 /* les personnages de près */
 await ev(()=>{const g=G.game;g.tp(700,540);for(const n of[...g.peds])g.removePed(n);['zo','malik','yuki','lou','varga','rico','nox','kross'].forEach((id,i)=>{const n=g.addPed(696.5+i*1.0,536,{role:'story',state:'stand',look:G.story.PEOPLE[id].look});n.face=0;n.keep=true;});for(const c of[...g.cars])if(Math.hypot(c.x-700,c.z-536)<40)g.removeCar(c);});
 await h.run(.6);await ev(()=>{G.game.state.paused=true;const c=G.game.camera;G.game.me.group.visible=false;c.fov=42;c.updateProjectionMatrix();c.position.set(700,1.55,541.6);c.lookAt(700,1,536);G.debug.render();document.querySelector('#hud').style.display='none';});await p.screenshot({path:'w_persos.png'});
 await ev(()=>{const c=G.game.camera;c.position.set(697.2,1.75,537.9);c.lookAt(697.4,1.45,536);G.debug.render();});await p.screenshot({path:'w_gros.png'});
 await ev(()=>{G.game.state.paused=false;G.game.me.group.visible=true;document.querySelector("#hud").style.display="";G.world.setWeather('pluie');G.game.state.time=23;});await h.look(660,480,Math.PI,.2);await h.shot('w_pluie');
 /* dos à un mur */
 await ev(()=>{G.world.setWeather('clair');G.game.state.time=12;const P=G.world.PLACES.pizza;G.game.tp(P.x,P.z);});const P=await ev(()=>G.world.PLACES.pizza);await h.look(P.x+3,P.z,0,.3);await h.shot('w_mur');
});

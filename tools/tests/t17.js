require('./h.js')(async h=>{await h.play();await h.run(.5);const ev=(f,a)=>h.p.evaluate(f,a);
 console.log(await ev(()=>{const g=G.game,out=[];g.setWanted(0);for(const n of[...g.peds])g.removePed(n);for(const c of[...g.cars])g.removeCar(c);g.tp(700,540);g.state.starAt=-99;g.crime(10,'Test',false);const c=g.addPed(704,540,{role:'cop',state:'search',speed:5.6,hp:90});c.ang=-Math.PI/2;
  for(let i=0;i<200&&g.state.wanted;i++){G.debug.step(1/30);if(i%8===0)out.push([i,g.state.mode,c.state,+Math.hypot(c.x-g.P.x,c.z-g.P.z).toFixed(1),+g.state.arrest.toFixed(2),+g.P.speed.toFixed(1),+g.me.armL.rotation.x.toFixed(2),g.me.act&&g.me.act.name,+g.P.y.toFixed(2)].join(' '));}return out.join('\n');}));
});

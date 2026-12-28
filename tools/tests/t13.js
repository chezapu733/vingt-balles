require('./h.js')(async h=>{await h.play();await h.run(.5);const ev=(f,a)=>h.p.evaluate(f,a);
 const out=await ev(()=>{const g=G.game,P=g.P,res=[];const run=s=>{for(let i=0;i<s*30;i++)G.debug.step(1/30);};
  const clean=()=>{g.setWanted(0);for(const n of[...g.peds])g.removePed(n);for(const c of[...g.cars])g.removeCar(c);P.hp=100;P.dead=false;};
  /* on reste dans la rue après un délit : la patrouille vient, fouille, puis on est pris ou on les sème */
  for(const[x,z,pts]of[[700,540,10],[455,660,10],[940,840,10],[700,540,45],[520,960,45]]){clean();g.tp(x,z);S=G.save;const t0=g.state.clock;g.state.starAt=-99;g.crime(pts===45?10:pts,'Test',false);if(pts===45){g.state.starAt=-99;g.crime(35,null,false);}
   let onSite=null,spotted=null,t=0;for(;t<90&&g.state.wanted;t+=.5){run(.5);if(onSite===null&&g.state.onSite)onSite=t;if(spotted===null&&g.state.mode==='chase')spotted=t;}
   res.push(`${x},${z} : surPlace=${onSite}s repéré=${spotted}s fin=${t}s ${Math.abs(P.x-x)>5?'ARRÊTÉ':g.state.wanted?'toujours':'semés'}`);}
  return res;});
 console.log(out.join('\n'));
 await ev(()=>{const g=G.game;g.setWanted(0);for(const n of[...g.peds])g.removePed(n);g.tp(700,540);g.crime(10,'Vol de véhicule',false);for(let i=0;i<20;i++)G.debug.step(1/30);G.debug.render();});
 await h.p.waitForTimeout(3600);await h.shot('hud_fouille');
});

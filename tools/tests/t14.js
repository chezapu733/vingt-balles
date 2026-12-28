require('./h.js')(async h=>{await h.play();await h.run(.5);const ev=(f,a)=>h.p.evaluate(f,a);
 const out=await ev(()=>{const g=G.game,P=g.P,res=[];
  const clean=()=>{g.setWanted(0);for(const n of[...g.peds])g.removePed(n);for(const c of[...g.cars])g.removeCar(c);P.hp=100;P.dead=false;};
  for(const pts of[1,2])for(const[x,z,dx,dz]of[[700,540,1,0],[700,540,0,1],[455,660,-1,0],[940,840,0,-1],[520,960,1,0]]){clean();g.tp(x,z);g.state.starAt=-99;g.crime(10,'Test',false);if(pts===2){g.state.starAt=-99;g.crime(35,null,false);}
   let t=0,vu=0,run=0;for(;t<90&&g.state.wanted;t+=1/30){if(t>1&&run<220){P.x+=dx*5.5/30;P.z+=dz*5.5/30;run+=5.5/30;}P.speed=run<220&&t>1?5.5:0;G.debug.step(1/30);if(g.state.mode==='chase')vu=1;if(Math.hypot(P.x-x,P.z-z)>300)break;}
   res.push(`${pts}★ ${x},${z} : ${g.state.wanted?'toujours recherché':Math.hypot(P.x-x,P.z-z)>300?'arrêté':'semés'} en ${t.toFixed(0)}s${vu?' (repéré en route)':''}`);}
  return res;});
 console.log(out.join('\n'));
});

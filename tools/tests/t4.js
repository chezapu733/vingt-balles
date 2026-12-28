require('./h.js')(async h=>{await h.play();await h.run(.5);
 const r=await h.p.evaluate(async()=>{const g=G.game,S=G.story,sleep=ms=>new Promise(r=>setTimeout(r,ms));const out=[];const o=G.ui.banner;const b=document.querySelector('#banner');
  G.save.story=6;S.start(S.MAIN[6],{skip:true});await sleep(20);const d=S.cur.data;out.push('guards '+d.guards.length);const at=G.world.PLACES.kross;for(const gg of d.guards)gg.n.x=2000;g.tp(at.x,at.z);
  for(let i=0;i<30*12&&S.cur;i++){G.debug.step(1/30);}out.push(S.cur?'en cours i='+S.cur.i+' prog='+d.prog:'fini: '+b.textContent+' story='+G.save.story+' hp='+g.P.hp);
  const free=[[1150,420],[1160,720],[1150,900],[140,1150],[780,1260],[870,660]].map(([x,z])=>{const q={x,z};G.world.collide(q,.5,0);return [x,z,Math.hypot(q.x-x,q.z-z)<.05&&!G.world.isWater(x,z)];});return{out,free};});
 console.log(JSON.stringify(r));});
